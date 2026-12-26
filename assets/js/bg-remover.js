/* FalPDF Background Remover.
   Real on-device segmentation: ISNet via @imgly/background-removal +
   ONNX Runtime Web. High detail = fp16 model (~84 MB first download),
   Faster = quantized model (~42 MB). WebGPU is used when the device
   offers it, with automatic CPU fallback. JS bundles are vendored
   locally; model + WASM download once from the library CDN on first
   use, then cache. The photo itself never leaves the device.
   Alpha refinement: a smoothstep curve (115→238) on the model alpha.
   Measured on our samples it removes the semi-transparent background
   haze the raw model leaves (cat transparent area 12% → 18%, dog
   74% → 76%) while keeping fur/hair strands.
   Adaptive second pass: when the subject fills/crops at the frame edges
   the model can fail to detect it at all (Raja's Avia shoe close-up:
   most of the shoe removed, semi-transparent alpha 19.8%). Padding the
   photo with a 25% gray margin (zoom-out) fixes that case perfectly,
   but breaks others (cat: keeps everything), so it runs ONLY when
   pass-1 alpha stats look like a detection failure (semi > 12% or
   opaque < 12%), and the better-scoring result wins. Normal photos
   never trigger it and are unchanged. */
import { removeBackground, preload } from '../vendor/bg-removal/background-removal.mjs';

const $ = (s) => document.querySelector(s);
let sourceFile = null, resultBlob = null, bgChoice = 'transparent';
let quality = 'medium'; // 'medium' = high detail, 'small' = faster
let running = false, preloadedFor = '';

const MODEL_MB = { medium: '~84 MB', small: '~42 MB' };

function fmtSize(n) {
  return n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB';
}
function setProgress(pct, label) {
  $('#progress-wrap').hidden = false;
  $('#progress-bar').style.width = Math.round(Math.min(1, Math.max(0, pct)) * 100) + '%';
  $('#progress-label').textContent = label;
}
function showError(msg) {
  const e = $('#tool-error'); e.hidden = false; e.textContent = msg;
  $('#progress-wrap').hidden = true;
}
function deviceChoice() {
  return navigator.gpu ? 'gpu' : 'cpu';
}
function baseConfig(extra) {
  const config = Object.assign({
    model: quality,
    device: deviceChoice(),
    output: { format: 'image/png', quality: 1 }
  }, extra || {});
  if (window.__FAL_BG_PUBLIC_PATH__) config.publicPath = window.__FAL_BG_PUBLIC_PATH__;
  return config;
}
/* Start the model download on user intent so processing starts sooner. */
function preloadModel() {
  const key = quality + ':' + deviceChoice();
  if (preloadedFor === key) return;
  preloadedFor = key;
  try {
    const p = preload(baseConfig());
    if (p && p.catch) p.catch(() => { preloadedFor = ''; });
  } catch (e) { preloadedFor = ''; }
}

/* Letterbox to square before the model: the library stretches the photo
   to a square input, which badly distorts portrait/landscape subjects and
   made the model keep blurred background as "subject" (Raja's cat sample:
   left background chunk alpha ~199 direct, ~0 letterboxed). Padding with
   neutral gray preserves aspect; we crop back after. */
let letterbox = null;
async function prepareInput(file, margin = 0) {
  const bmp = await createImageBitmap(file);
  const size = Math.round(Math.max(bmp.width, bmp.height) * (1 + 2 * margin));
  letterbox = { x: Math.round((size - bmp.width) / 2), y: Math.round((size - bmp.height) / 2), w: bmp.width, h: bmp.height };
  if (margin === 0 && bmp.width === bmp.height) return file;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, size, size);
  ctx.drawImage(bmp, letterbox.x, letterbox.y);
  const type = /\.png$/i.test(file.name) ? 'image/png' : 'image/jpeg';
  const blob = await new Promise((r) => canvas.toBlob(r, type, 0.95));
  return new File([blob], file.name, { type });
}

/* Alpha refinement curve + fringe cleanup (see header note), cropping the
   letterbox/margin padding back off in the same pass. Also returns alpha
   stats ({transparent, opaque, semi} in %) counted in the same pixel
   loop — the adaptive second pass uses them to detect a failed subject
   detection and to pick the better of the two results. */
async function refineAlpha(blob) {
  const bmp = await createImageBitmap(blob);
  const crop = letterbox && (bmp.width !== letterbox.w || bmp.height !== letterbox.h)
    ? letterbox : { x: 0, y: 0, w: bmp.width, h: bmp.height };
  const canvas = document.createElement('canvas');
  canvas.width = crop.w; canvas.height = crop.h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bmp, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data, LO = 115, HI = 238, span = HI - LO;
  let transparent = 0, opaque = 0;
  for (let i = 0; i < d.length; i += 4) {
    let t = (d[i + 3] - LO) / span;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const a = Math.round(t * t * (3 - 2 * t) * 255);
    d[i + 3] = a;
    if (a === 0) { d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; transparent++; }
    else if (a === 255) opaque++;
  }
  ctx.putImageData(img, 0, 0);
  const total = canvas.width * canvas.height;
  const stats = {
    transparent: transparent / total * 100,
    opaque: opaque / total * 100,
    semi: 100 - transparent / total * 100 - opaque / total * 100
  };
  const out = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  return { blob: out, stats };
}

/* Lower is better: lots of semi-transparent alpha means the model was
   unsure (ghosting/haze); almost no opaque subject means it removed the
   subject; almost nothing transparent means it kept the background. */
function scoreResult(stats) {
  return stats.semi + Math.max(0, 10 - stats.opaque) * 2 + (stats.transparent < 2 ? 50 : 0);
}

async function composite(blob, background) {
  if (background === 'transparent') return blob;
  const bmp = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width; canvas.height = bmp.height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0);
  return new Promise((r) => canvas.toBlob(r, 'image/png'));
}

async function refreshDownload() {
  if (!resultBlob) return;
  const bg = bgChoice === 'transparent' ? 'transparent' : bgChoice === 'white' ? '#ffffff' : $('#bg-color').value;
  const out = await composite(resultBlob, bg);
  const a = $('#download-btn');
  a.href = URL.createObjectURL(out);
  a.download = sourceFile.name.replace(/\.[^.]+$/, '') + '-no-background.png';
  a.textContent = '⬇ Download PNG (' + fmtSize(out.size) + ')';
  const after = $('#after-img');
  after.src = URL.createObjectURL(out);
  after.parentElement.className = 'ba-box' + (bg === 'transparent' ? ' checker' : '');
}

/* One removal pass. margin = 0 is the normal letterboxed input;
   margin = 0.25 is the adaptive wider view (see header note).
   wide=true only changes the progress wording/bar range for pass 2. */
async function runOnce(device, margin, wide) {
  const config = baseConfig({
    device,
    progress: (key, current, total) => {
      if (key.startsWith('fetch')) {
        const pct = total ? current / total : 0;
        setProgress((wide ? 0.5 : 0.02) + pct * (wide ? 0.2 : 0.53),
          'Downloading the removal model… ' + fmtSize(current) + (total ? ' of ' + fmtSize(total) + ' (' + Math.round(pct * 100) + '%)' : ''));
      } else if (key.startsWith('compute')) {
        const pct = total ? current / total : 0;
        setProgress((wide ? 0.7 : 0.58) + pct * (wide ? 0.28 : 0.4),
          (wide ? 'Subject was hard to detect — trying a wider view… ' : 'Removing background on your device… ') + Math.round(pct * 100) + '%');
      }
    }
  });
  const out = await removeBackground(await prepareInput(sourceFile, margin), config);
  if (!out || !out.size) throw new Error('The removal model returned an empty result. Please try a different photo.');
  return refineAlpha(out);
}

/* A pass with WebGPU when offered and automatic CPU fallback. */
async function runPass(margin, wide) {
  try {
    return await runOnce(deviceChoice(), margin, wide);
  } catch (e) {
    if (deviceChoice() !== 'gpu') throw e;
    /* WebGPU unavailable/failed on this device: retry on CPU. */
    setProgress(wide ? 0.52 : 0.05, 'Graphics acceleration unavailable here — continuing on CPU…');
    return runOnce('cpu', margin, wide);
  }
}

async function run() {
  if (!sourceFile || running) return;
  running = true;
  $('#tool-error').hidden = true;
  const btn = $('#process-btn');
  btn.disabled = true; btn.textContent = 'Removing…';
  setProgress(0.02, 'Preparing… first use downloads the ' +
    (quality === 'medium' ? 'high-detail' : 'faster') + ' model (' + MODEL_MB[quality] + '), after that it is cached.');
  try {
    let best = await runPass(0, false);
    const diag = { passes: 1, first: best.stats, second: null, chosen: 'first' };
    if (best.stats.semi > 12 || best.stats.opaque < 12) {
      /* Subject detection looks failed (e.g. subject cropped at the
         frame edges): retry once with a wider, zoomed-out view and
         keep whichever result scores better. */
      setProgress(0.5, 'Subject was hard to detect — trying a wider view…');
      try {
        const second = await runPass(0.25, true);
        diag.passes = 2;
        diag.second = second.stats;
        if (scoreResult(second.stats) < scoreResult(best.stats)) {
          best = second;
          diag.chosen = 'second';
        }
      } catch (e) {
        /* Wider view failed: keep the first result rather than
           failing the whole removal. */
      }
    }
    window.__falBgLastRun = diag;
    setProgress(0.99, 'Refining edges…');
    resultBlob = best.blob;
    setProgress(1, 'Done');
    $('#result').hidden = false;
    await refreshDownload();
    $('#progress-wrap').hidden = true;
    requestAnimationFrame(() => $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  } catch (e) {
    showError('Background removal failed: ' + (e.message || e) +
      ' — check your internet connection for the first model download, then try again. Your photo was not uploaded anywhere.');
  } finally {
    running = false;
    btn.disabled = !sourceFile;
    btn.textContent = 'Remove Background';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const zone = $('#drop-zone'), input = $('#file-input');
  zone.addEventListener('click', () => input.click());
  zone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
  });
  /* Preload on intent: hovering/focusing/touching upload or samples. */
  const intent = () => preloadModel();
  ['pointerenter', 'focus', 'touchstart'].forEach((ev) => {
    zone.addEventListener(ev, intent, { passive: true });
    document.querySelectorAll('[data-sample]').forEach((b) => b.addEventListener(ev, intent, { passive: true }));
  });

  const accept = async (file) => {
    if (!file) return false;
    if (!/\.(jpe?g|png|webp)$/i.test(file.name)) { showError('Please choose a JPG, PNG or WebP image.'); return false; }
    if (file.size > 50 * 1048576) { showError('That image is larger than 50 MB. Please use a smaller one.'); return false; }
    sourceFile = file; resultBlob = null;
    $('#tool-error').hidden = true;
    $('#result').hidden = true;
    $('#before-img').src = URL.createObjectURL(file);
    $('#before-wrap').hidden = false;
    $('#file-label').textContent = file.name + ' (' + fmtSize(file.size) + ')';
    $('#process-btn').disabled = false;
    const shell = $('#tool-shell');
    if (shell) shell.classList.add('has-files');
    preloadModel();
    run(); /* removal starts automatically, no extra click */
    return true;
  };
  input.addEventListener('change', () => { accept(input.files[0]); input.value = ''; });
  ['dragover', 'dragenter'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('dragging'); }));
  ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('dragging'); }));
  zone.addEventListener('drop', (e) => accept(e.dataTransfer.files[0]));

  /* Paste with Ctrl+V: a copied image file or screenshot. */
  document.addEventListener('paste', (e) => {
    const dt = e.clipboardData;
    if (!dt) return;
    let file = null;
    if (dt.files && dt.files.length) file = dt.files[0];
    else if (dt.items) {
      for (const item of dt.items) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
            file = new File([blob], 'pasted-image.' + ext, { type: blob.type });
          }
          break;
        }
      }
    }
    if (file && /\.(jpe?g|png|webp)$/i.test(file.name)) { e.preventDefault(); accept(file); }
  });

  /* Sample thumbnails: load the real sample photo and process it. */
  document.querySelectorAll('[data-sample]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const name = btn.dataset.sample;
      try {
        setProgress(0.01, 'Loading sample photo…');
        const url = new URL('../img/samples/' + name, import.meta.url);
        const res = await fetch(url);
        if (!res.ok) throw new Error('sample could not be loaded (' + res.status + ')');
        const blob = await res.blob();
        const file = new File([blob], 'sample-' + name, { type: blob.type || 'image/jpeg' });
        $('#progress-wrap').hidden = true;
        await accept(file);
      } catch (e) {
        showError('The sample photo could not be loaded: ' + (e.message || e));
      }
    });
  });

  /* Before/after compare slider. */
  document.querySelectorAll('.compare').forEach((box) => {
    const range = box.querySelector('.compare-range');
    if (!range) return;
    const apply = () => box.style.setProperty('--pos', range.value + '%');
    range.addEventListener('input', apply);
    apply();
  });

  /* Quality choice: high detail (default) or faster/smaller download. */
  document.querySelectorAll('[data-quality]').forEach((b) => {
    b.addEventListener('click', () => {
      if (quality === b.dataset.quality) return;
      quality = b.dataset.quality;
      document.querySelectorAll('[data-quality]').forEach((x) => x.classList.toggle('active', x === b));
      $('#model-note').textContent = quality === 'medium'
        ? 'First use downloads the high-detail model (~84 MB) once, then it is cached. Faster quality downloads ~42 MB.'
        : 'First use downloads the faster model (~42 MB) once, then it is cached. High detail downloads ~84 MB.';
      preloadModel();
      if (sourceFile && !running) run();
    });
  });

  $('#process-btn').addEventListener('click', run);
  document.querySelectorAll('[data-bg]').forEach((b) => {
    b.addEventListener('click', () => {
      bgChoice = b.dataset.bg;
      document.querySelectorAll('[data-bg]').forEach((x) => x.classList.toggle('active', x === b));
      $('#bg-color-wrap').hidden = bgChoice !== 'custom';
      refreshDownload();
    });
  });
  $('#bg-color').addEventListener('input', refreshDownload);
  window.__falToolReady = true;
});
