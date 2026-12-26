/* FalPDF Background Remover.
   Real on-device segmentation: ISNet (quantized) via @imgly/background-removal
   + ONNX Runtime Web. JS bundles are vendored locally; the model (~44 MB) and
   WASM runtime download once from the library CDN on first use, then cache.
   The photo itself never leaves the device. */
import { removeBackground } from '../vendor/bg-removal/background-removal.mjs';

const $ = (s) => document.querySelector(s);
let sourceFile = null, resultBlob = null, bgChoice = 'transparent';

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

async function run() {
  if (!sourceFile) return;
  $('#tool-error').hidden = true;
  $('#process-btn').disabled = true;
  setProgress(0.02, 'Preparing the removal model… first use downloads it (~44 MB), after that it is cached.');
  try {
    const config = {
      model: 'small',
      progress: (key, current, total) => {
        if (key.startsWith('fetch')) {
          setProgress(0.02 + (total ? current / total : 0) * 0.55,
            'Downloading the removal model… ' + fmtSize(current) + (total ? ' of ' + fmtSize(total) : ''));
        } else if (key.startsWith('compute')) {
          setProgress(0.6 + (total ? current / total : 0) * 0.38, 'Removing background on your device…');
        }
      },
      output: { format: 'image/png', quality: 1 }
    };
    if (window.__FAL_BG_PUBLIC_PATH__) config.publicPath = window.__FAL_BG_PUBLIC_PATH__;
    const out = await removeBackground(sourceFile, config);
    if (!out || !out.size) throw new Error('The removal model returned an empty result. Please try a different photo.');
    resultBlob = out;
    setProgress(1, 'Done');
    $('#result').hidden = false;
    await refreshDownload();
    $('#progress-wrap').hidden = true;
  } catch (e) {
    showError('Background removal failed: ' + (e.message || e) +
      ' — check your internet connection for the first model download, then try again. Your photo was not uploaded anywhere.');
  } finally {
    $('#process-btn').disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const zone = $('#drop-zone'), input = $('#file-input');
  zone.addEventListener('click', () => input.click());
  zone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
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
        if (await accept(file)) run();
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
