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
   never trigger it and are unchanged.
   White-background candidate: for white-desk/white-wall scenes the model
   may keep only part of the subject (Raja's hands-on-laptop photo: hands
   kept, silver laptop removed; on his device the result was completely
   empty). When the photo border is mostly near-white, a classical
   border flood-fill candidate (remove only the near-white region that
   touches the edges) competes on score — it keeps the whole laptop.
   Empty-result guard: a near-empty result is never shown as success.
   Fallbacks (gentler alpha curve from the raw output, CPU retry if the
   GPU path produced it, the other model, no-letterbox) run first; if
   everything still fails, an honest error is shown instead. The same
   guard covers the opposite degenerate case (nothing removed at all)
   and a solid-colour composite: Raja's portrait on the live site came
   back as a solid red rectangle — an empty alpha result composited
   over the default custom colour #E5322D, presented as success. The
   white-background candidate must also win by a clear margin: on that
   portrait it beat the model by 0.3 score points while eating a chunk
   of the man's cheek (near-white skin flood-filled as background). */
import { removeBackground, preload } from '../vendor/bg-removal/background-removal.mjs';

const $ = (s) => document.querySelector(s);

/* Polish: header shadow on scroll + scroll reveal for below-fold sections
   (content visible by default without JS; skipped for reduced motion). */
{
  const header = $('.site-header');
  if (header) {
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
  if ('IntersectionObserver' in window &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const els = [...document.querySelectorAll('.section-head,.tool-card,.faq,.feature-card,.wide-card')]
      .filter(el => el.getBoundingClientRect().top > window.innerHeight * .92);
    els.forEach((el, i) => {
      el.classList.add('reveal-init');
      el.style.transitionDelay = (Math.min(i % 4, 3) * 70) + 'ms';
    });
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { const t = en.target; t.classList.add('in'); io.unobserve(t); setTimeout(() => { t.classList.remove('reveal-init', 'in'); t.style.transitionDelay = ''; }, 950); }
      });
    }, { threshold: .12 });
    els.forEach(el => io.observe(el));
  }
}
let sourceFile = null, resultBlob = null, resultStats = null, bgChoice = 'transparent', outputName = null;
let refreshToken = 0;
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
/* navigator.gpu can exist with no usable adapter (headless, blocked GPU,
   some Android WebViews); asking the library for 'gpu' then can return
   empty/garbage alpha instead of throwing, which is how an empty result
   reached Raja as a solid-colour rectangle. Resolve the adapter first
   and only claim GPU when one really answers. */
let resolvedDevice = null;
async function ensureDevice() {
  if (resolvedDevice) return resolvedDevice;
  resolvedDevice = 'cpu';
  if (navigator.gpu && navigator.gpu.requestAdapter) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) resolvedDevice = 'gpu';
    } catch (e) { /* stay on CPU */ }
  }
  return resolvedDevice;
}
function baseConfig(extra) {
  const config = Object.assign({
    model: quality,
    device: deviceChoice(),
    output: { format: 'image/png', quality: 1 }
  }, extra || {});
  if (extra && extra.model) config.model = extra.model;
  if (window.__FAL_BG_PUBLIC_PATH__) config.publicPath = window.__FAL_BG_PUBLIC_PATH__;
  return config;
}
/* Start the model download on user intent so processing starts sooner. */
async function preloadModel() {
  const device = await ensureDevice();
  const key = quality + ':' + device;
  if (preloadedFor === key) return;
  preloadedFor = key;
  try {
    const p = preload(baseConfig({ device }));
    if (p && p.catch) p.catch(() => { preloadedFor = ''; });
  } catch (e) { preloadedFor = ''; }
}

/* Letterbox to square before the model: the library stretches the photo
   to a square input, which badly distorts portrait/landscape subjects and
   made the model keep blurred background as "subject" (Raja's cat sample:
   left background chunk alpha ~199 direct, ~0 letterboxed). Padding with
   neutral gray preserves aspect; we crop back after. */
async function prepareInput(file, margin = 0, useLetterbox = true) {
  const bmp = await createImageBitmap(file);
  const box = { x: 0, y: 0, w: bmp.width, h: bmp.height };
  if (!useLetterbox) return { file, box };
  const size = Math.round(Math.max(bmp.width, bmp.height) * (1 + 2 * margin));
  box.x = Math.round((size - bmp.width) / 2);
  box.y = Math.round((size - bmp.height) / 2);
  if (margin === 0 && bmp.width === bmp.height) return { file, box };
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, size, size);
  ctx.drawImage(bmp, box.x, box.y);
  const type = /\.png$/i.test(file.name) ? 'image/png' : 'image/jpeg';
  const blob = await new Promise((r) => canvas.toBlob(r, type, 0.95));
  return { file: new File([blob], file.name, { type }), box };
}

/* Alpha refinement curve + fringe cleanup (see header note), cropping the
   letterbox/margin padding back off in the same pass. Also returns alpha
   stats ({transparent, opaque, semi} in %) counted in the same pixel
   loop — the adaptive second pass uses them to detect a failed subject
   detection and to pick the better of the two results. */
async function refineAlpha(blob, box, curve) {
  const bmp = await createImageBitmap(blob);
  const crop = box && (bmp.width !== box.w || bmp.height !== box.h)
    ? box : { x: 0, y: 0, w: bmp.width, h: bmp.height };
  const canvas = document.createElement('canvas');
  canvas.width = crop.w; canvas.height = crop.h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bmp, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const LO = curve ? curve[0] : 115, HI = curve ? curve[1] : 238, span = HI - LO;
  let transparent = 0, opaque = 0;
  for (let i = 0; i < d.length; i += 4) {
    let a = d[i + 3];
    if (curve !== null) {
      let t = (a - LO) / span;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      a = Math.round(t * t * (3 - 2 * t) * 255);
    }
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
   unsure (ghosting/haze); a tiny opaque area means most of the subject
   was removed (hands-only laptop case: opaque 9.2% must lose to the
   white-background candidate's 47.7%); almost nothing transparent means
   it kept the background; almost everything transparent means empty. */
function scoreResult(stats) {
  return stats.semi + Math.max(0, 25 - stats.opaque) * 1.5 +
    (stats.transparent < 2 ? 100 : 0) + (stats.transparent > 97 ? 50 : 0);
}
function isNearEmpty(stats) {
  return stats.opaque < 2 || stats.transparent > 97;
}
/* Degenerate in either direction: subject gone (near-empty) or nothing
   removed at all (all-opaque). Neither may be shown as success. */
function isDegenerate(stats) {
  return isNearEmpty(stats) || stats.transparent < 1;
}

/* Classical white-background candidate: when the photo border is mostly
   near-white (white desk / wall / product backdrop), flood-fill the
   near-white region touching the edges and remove only that. This keeps
   silver/white subjects the model treats as background (laptop on a
   white desk). Analysis runs on a downscaled copy for speed; the mask
   is feathered and applied at full resolution. Returns null when the
   border is not mostly near-white. */
async function whiteBackgroundCandidate(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const small = document.createElement('canvas');
  small.width = w; small.height = h;
  const sctx = small.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(bmp, 0, 0, w, h);
  const data = sctx.getImageData(0, 0, w, h).data;
  const nearWhite = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const mx = Math.max(data[i], data[i + 1], data[i + 2]);
    const mn = Math.min(data[i], data[i + 1], data[i + 2]);
    nearWhite[p] = (mx > 218 && mx - mn < 30) ? 1 : 0;
  }
  let borderWhite = 0, borderTotal = 0;
  for (let x = 0; x < w; x++) { borderWhite += nearWhite[x] + nearWhite[(h - 1) * w + x]; borderTotal += 2; }
  for (let y = 0; y < h; y++) { borderWhite += nearWhite[y * w] + nearWhite[y * w + w - 1]; borderTotal += 2; }
  const borderFrac = borderWhite / borderTotal;
  if (borderFrac < 0.4) return null;
  /* Flood fill from every border pixel through near-white pixels. */
  const bg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qh = 0, qt = 0;
  const push = (p) => { if (nearWhite[p] && !bg[p]) { bg[p] = 1; queue[qt++] = p; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (qh < qt) {
    const p = queue[qh++], x = p % w, y = (p / w) | 0;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (y > 0) push(p - w);
    if (y < h - 1) push(p + w);
  }
  const mask = document.createElement('canvas');
  mask.width = w; mask.height = h;
  const mctx = mask.getContext('2d');
  const mimg = mctx.createImageData(w, h);
  let transparent = 0, opaque = 0;
  for (let p = 0; p < w * h; p++) {
    const a = bg[p] ? 0 : 255;
    mimg.data[p * 4 + 3] = a;
    if (a === 0) transparent++; else opaque++;
  }
  mctx.putImageData(mimg, 0, 0);
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width; canvas.height = bmp.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bmp, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  try { ctx.filter = 'blur(1px)'; } catch (e) { /* feather optional */ }
  ctx.drawImage(mask, 0, 0, bmp.width, bmp.height);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  /* Measure stats on a feathered copy of the mask, like the real output. */
  const feather = document.createElement('canvas');
  feather.width = w; feather.height = h;
  const fctx = feather.getContext('2d', { willReadFrequently: true });
  try { fctx.filter = 'blur(1px)'; } catch (e) { /* feather optional */ }
  fctx.drawImage(mask, 0, 0);
  const fdata = fctx.getImageData(0, 0, w, h).data;
  let fTransparent = 0, fOpaque = 0;
  for (let i = 3; i < fdata.length; i += 4) {
    if (fdata[i] === 0) fTransparent++;
    else if (fdata[i] === 255) fOpaque++;
  }
  const total = w * h;
  const stats = {
    transparent: fTransparent / total * 100,
    opaque: fOpaque / total * 100,
    semi: 100 - fTransparent / total * 100 - fOpaque / total * 100
  };
  return { blob, stats, kind: 'white-background', borderWhite: Math.round(borderFrac * 100) };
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

/* Fraction of pixels exactly matching a #rrggbb colour, sampled small.
   A composite that comes back ~100% background colour while the cut-out
   itself has a real subject means compositing failed (the solid red
   rectangle Raja saw); that output must never reach preview/download. */
async function colourFraction(blob, hex) {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, 160 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  let match = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (Math.abs(d[i] - r) < 6 && Math.abs(d[i + 1] - g) < 6 && Math.abs(d[i + 2] - b) < 6) match++;
  }
  return match / (w * h) * 100;
}

async function refreshDownload() {
  if (!resultBlob) return;
  const token = ++refreshToken;
  const bg = bgChoice === 'transparent' ? 'transparent' : bgChoice === 'white' ? '#ffffff' : $('#bg-color').value;
  let out = await composite(resultBlob, bg);
  if (token !== refreshToken) return; /* a newer mode click superseded us */
  if (bg !== 'transparent' && resultStats && resultStats.opaque > 5) {
    const frac = await colourFraction(out, bg).catch(() => 0);
    if (token !== refreshToken) return;
    if (frac > 99.5) {
      /* Solid-colour composite: fall back to the transparent cut-out and
         say so, instead of showing/downloading a blank rectangle. */
      bgChoice = 'transparent';
      document.querySelectorAll('[data-bg]').forEach((x) => x.classList.toggle('active', x.dataset.bg === 'transparent'));
      $('#bg-color-wrap').hidden = true;
      out = resultBlob;
      showError('That background colour could not be applied on this device, so the transparent version is shown instead. Your cut-out itself is fine.');
    }
  }
  if (!outputName) outputName = sourceFile.name.replace(/\.[^.]+$/, '') + '-no-background.png';
  const a = $('#download-btn');
  a.href = URL.createObjectURL(out);
  a.download = outputName;
  const fn = $('#result-filename');
  if (fn) fn.textContent = outputName;
  a.textContent = '⬇ Download PNG (' + fmtSize(out.size) + ')';
  const after = $('#after-img');
  after.src = URL.createObjectURL(out);
  after.parentElement.className = 'ba-box' + (bgChoice === 'transparent' ? ' checker' : '');
}

/* One model pass. opts: {margin, letterbox, model, label, base, span}
   base/span map download+compute progress into the overall bar so each
   attempt's progress stays honest and monotonic. Returns the refined
   result plus the raw model output, so gentler-curve retries are free. */
async function runOnce(device, opts) {
  const o = Object.assign({ margin: 0, letterbox: true, model: quality, label: 'Removing background on your device… ', base: 0.02, span: 0.96 }, opts || {});
  const config = baseConfig({
    device,
    model: o.model,
    progress: (key, current, total) => {
      if (key.startsWith('fetch')) {
        const pct = total ? current / total : 0;
        setProgress(o.base + pct * o.span * 0.55,
          'Downloading the removal model… ' + fmtSize(current) + (total ? ' of ' + fmtSize(total) + ' (' + Math.round(pct * 100) + '%)' : ''));
      } else if (key.startsWith('compute')) {
        const pct = total ? current / total : 0;
        setProgress(o.base + o.span * (0.55 + pct * 0.45), o.label + Math.round(pct * 100) + '%');
      }
    }
  });
  const prepared = await prepareInput(sourceFile, o.margin, o.letterbox);
  const out = await removeBackground(prepared.file, config);
  if (!out || !out.size) throw new Error('The removal model returned an empty result.');
  const refined = await refineAlpha(out, prepared.box);
  return Object.assign(refined, { raw: out, box: prepared.box, device, model: o.model, kind: o.kind || 'model' });
}

/* A pass with WebGPU when a real adapter answers, CPU otherwise, and
   automatic CPU fallback if the GPU pass throws. */
async function runPass(opts) {
  const device = await ensureDevice();
  try {
    return await runOnce(device, opts);
  } catch (e) {
    if (device !== 'gpu') throw e;
    resolvedDevice = 'cpu';
    setProgress((opts && opts.base) || 0.05, 'Graphics acceleration unavailable here — continuing on CPU…');
    return runOnce('cpu', opts);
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
  const attempts = [];
  let modelPasses = 0;
  const consider = (candidate) => {
    if (!candidate) return null;
    candidate.score = scoreResult(candidate.stats);
    attempts.push({ kind: candidate.kind, stats: candidate.stats, score: candidate.score });
    return candidate;
  };
  try {
    let best = consider(await runPass({ kind: 'model', base: 0.02, span: 0.9 }));
    let modelRaw = best;
    modelPasses++;
    const firstStats = best.stats;
    let secondStats = null;

    /* White-desk/wall scenes: cheap classical candidate, no model time.
       It must win by a clear margin (>2 score points): on Raja's portrait
       it edged out the model 2.9 vs 3.2 while flood-filling near-white
       skin and eating part of his cheek. Genuine rescues win big
       (laptop-hands 5.8 vs 28.1, silver laptop 1.7 vs 5.6). */
    let whiteCandidate = null;
    try {
      whiteCandidate = await whiteBackgroundCandidate(sourceFile);
      if (whiteCandidate) {
        consider(whiteCandidate);
        if (whiteCandidate.score < best.score - 2) best = whiteCandidate;
      }
    } catch (e) { /* candidate is optional */ }

    if (best.stats.semi > 12 || best.stats.opaque < 12) {
      /* Subject detection looks failed (subject cropped at frame edges):
         retry with a wider, zoomed-out view; better score wins. */
      setProgress(0.93, 'Subject was hard to detect — trying a wider view…');
      try {
        const second = consider(await runPass({
          kind: 'wider-view', margin: 0.25, base: 0.93, span: 0.06,
          label: 'Subject was hard to detect — trying a wider view… '
        }));
        modelPasses++;
        secondStats = second.stats;
        if (second.score < best.score) best = second;
      } catch (e) { /* keep current best */ }
    }

    /* Degenerate guard: never present an empty PNG (or an untouched
       photo) as success. Walk the fallback chain until something
       plausible appears. */
    if (isDegenerate(best.stats)) {
      setProgress(0.97, 'That result looks empty — trying another approach…');
      /* The margin rule may have held back a usable white-background
         candidate; against a degenerate model result it wins outright. */
      if (whiteCandidate && !isDegenerate(whiteCandidate.stats) && whiteCandidate.score < best.score) {
        best = whiteCandidate;
      }
      const rawSource = modelRaw && modelRaw.raw ? modelRaw : null;
      const fallbacks = [];
      if (rawSource) {
        fallbacks.push(async () => {
          const gentle = await refineAlpha(rawSource.raw, rawSource.box, [40, 200]);
          return Object.assign(gentle, { kind: 'gentler-curve', raw: rawSource.raw, box: rawSource.box });
        });
        fallbacks.push(async () => {
          const rawAlpha = await refineAlpha(rawSource.raw, rawSource.box, null);
          return Object.assign(rawAlpha, { kind: 'raw-alpha', raw: rawSource.raw, box: rawSource.box });
        });
      }
      if (modelRaw && modelRaw.device === 'gpu') {
        /* The GPU path produced the degenerate result (it can return
           empty alpha without throwing): retry the same pass on CPU and
           stop trusting GPU for the rest of the session. */
        fallbacks.push(async () => { modelPasses++; resolvedDevice = 'cpu'; return runOnce('cpu', { kind: 'cpu-retry', base: 0.97, span: 0.02, label: 'Retrying on CPU… ' }); });
      }
      fallbacks.push(async () => {
        modelPasses++;
        const other = quality === 'medium' ? 'small' : 'medium';
        return runPass({ kind: 'alternate-model', model: other, base: 0.97, span: 0.02, label: 'Trying the other quality model… ' });
      });
      fallbacks.push(async () => {
        modelPasses++;
        return runPass({ kind: 'no-letterbox', letterbox: false, base: 0.98, span: 0.015, label: 'Trying without letterbox… ' });
      });
      for (const step of fallbacks) {
        if (!isDegenerate(best.stats)) break;
        try {
          const candidate = consider(await step());
          if (candidate && candidate.score < best.score) best = candidate;
        } catch (e) { /* try the next fallback */ }
      }
    }

    window.__falBgLastRun = {
      passes: modelPasses,
      first: firstStats,
      second: secondStats,
      chosen: best.kind === 'wider-view' ? 'second' : best.kind,
      attempts
    };
    if (isDegenerate(best.stats) || best.stats.opaque < 1.5) {
      resultBlob = null; resultStats = null;
      $('#result').hidden = true;
      showError('We could not detect a clear subject in this photo, so no background was removed. ' +
        'Try a photo where the subject stands out from the background, or crop closer to the subject and try again. ' +
        'Your photo was not uploaded anywhere.');
      return;
    }
    setProgress(0.99, 'Refining edges…');
    resultBlob = best.blob; resultStats = best.stats;
    setProgress(1, 'Done');
    $('#result').hidden = false;
    await refreshDownload();
    $('#progress-wrap').hidden = true;
    requestAnimationFrame(() => $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  } catch (e) {
    window.__falBgLastRun = { passes: modelPasses, attempts, chosen: 'error' };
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
    sourceFile = file; resultBlob = null; resultStats = null; outputName = null;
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

  /* Result page: rename, convert another, adjust settings. */
  const renameBtn = $('#rename-btn');
  if (renameBtn) {
    renameBtn.addEventListener('click', () => {
      const box = $('#rename-box'), input = $('#rename-input');
      box.hidden = false;
      input.value = outputName || '';
      input.focus(); input.select();
    });
    const saveRename = () => {
      const input = $('#rename-input');
      let name = input.value.trim().replace(/[\\/:*?"<>|]/g, '-');
      $('#rename-box').hidden = true;
      if (!name) return;
      if (!/\.png$/i.test(name)) name += '.png';
      outputName = name;
      $('#result-filename').textContent = name;
      $('#download-btn').download = name;
    };
    $('#rename-save').addEventListener('click', saveRename);
    $('#rename-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') saveRename(); });
  }
  const anotherBtn = $('#convert-another');
  if (anotherBtn) {
    anotherBtn.addEventListener('click', () => {
      sourceFile = null; resultBlob = null; resultStats = null; outputName = null;
      $('#result').hidden = true;
      $('#before-wrap').hidden = true;
      $('#file-label').textContent = 'or drop image here / paste (Ctrl+V)';
      $('#process-btn').disabled = true;
      $('#tool-error').hidden = true;
      $('#tool-shell').classList.remove('has-files');
      const zone = $('#drop-zone');
      zone.scrollIntoView({ behavior: 'smooth', block: 'center' });
      zone.focus({ preventScroll: true });
    });
  }
  const adjustBtn = $('#adjust-settings');
  if (adjustBtn) {
    adjustBtn.addEventListener('click', () => {
      $('#tool-shell').classList.remove('has-files');
      document.querySelector('.tool-hero').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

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
