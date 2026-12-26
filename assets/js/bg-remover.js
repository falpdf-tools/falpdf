/* FalPDF Background Remover + editor (erase/restore brushes, zoom/pan,
   undo/redo, colour + image backgrounds, PNG/JPG export — see editor
   section below; the removal pipeline itself is unchanged).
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

/* ===================== Background Remover editor =====================
   After the automatic removal, the cut-out lives in a full-resolution
   working canvas (RGB + alpha at the original photo's exact size).
   Erase paints alpha toward 0; Restore paints the original photo back
   (alpha toward 255, RGB toward the original pixels), so parts the
   model wrongly removed can be recovered too. Undo/redo store alpha
   snapshots only (RGB only ever moves toward the original, so alpha
   alone restores a state exactly), capped by total bytes. Downloads
   are composited from the edited canvas at original resolution:
   PNG keeps transparency when selected; JPG always gets a background
   (white when Transparent is selected, and the button says so). */
let ed = null;
const HISTORY_BYTE_CAP = 96 * 1024 * 1024; /* undo+redo alpha snapshots */
let refreshTimer = 0, refreshPending = false, downloadUrls = [];

function bgColour() {
  if (bgChoice === 'white') return '#ffffff';
  if (bgChoice === 'black') return '#000000';
  if (bgChoice === 'custom') return $('#bg-color').value;
  return null; /* transparent or image */
}
function brushDiameterPx() {
  return ed ? Math.max(2, ed.brushPct / 100 * Math.min(ed.W, ed.H)) : 0;
}
function checkerPattern(ctx) {
  if (ed.checker) return ed.checker;
  const c = document.createElement('canvas'); c.width = c.height = 22;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 22, 22);
  x.fillStyle = '#E3E5EB'; x.fillRect(0, 0, 11, 11); x.fillRect(11, 11, 11, 11);
  ed.checker = ctx.createPattern(c, 'repeat');
  return ed.checker;
}
/* Background image rectangle in original-image coordinates. Base scale
   is "cover"; ed.bgScale is a % multiplier on it, offsets are % of the
   photo size from centre. Contain is just the scale that fits it all. */
function bgImageRect() {
  if (!ed || !ed.bgBmp) return null;
  const cover = Math.max(ed.W / ed.bgBmp.width, ed.H / ed.bgBmp.height);
  const s = cover * ed.bgScale / 100;
  const w = ed.bgBmp.width * s, h = ed.bgBmp.height * s;
  return { x: (ed.W - w) / 2 + ed.bgX / 100 * ed.W, y: (ed.H - h) / 2 + ed.bgY / 100 * ed.H, w, h };
}
/* Draw the selected background inside the image rectangle whose top-left
   is (ox,oy) at ss screen px per image px. mode overrides bgChoice
   (JPG export forces 'white' when Transparent is selected). */
function drawBackground(ctx, ox, oy, ss, mode) {
  const m = mode || bgChoice;
  const w = ed.W * ss, h = ed.H * ss;
  if (m === 'transparent' || (m === 'image' && !ed.bgBmp)) {
    ctx.save();
    ctx.beginPath(); ctx.rect(ox, oy, w, h); ctx.clip();
    ctx.translate(ox, oy);
    ctx.fillStyle = checkerPattern(ctx);
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return;
  }
  if (m === 'image') {
    const r = bgImageRect();
    ctx.save();
    ctx.beginPath(); ctx.rect(ox, oy, w, h); ctx.clip();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ox, oy, w, h);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(ed.bgBmp, ox + r.x * ss, oy + r.y * ss, r.w * ss, r.h * ss);
    ctx.restore();
    return;
  }
  ctx.fillStyle = m === 'white' ? '#ffffff' : m === 'black' ? '#000000' : $('#bg-color').value;
  ctx.fillRect(ox, oy, w, h);
}

function clampPan() {
  if (!ed || !ed.geom) return;
  const { boxW, boxH, ss } = ed.geom;
  const maxX = Math.max(0, (ed.W * ss - boxW) / 2 + boxW * 0.35);
  const maxY = Math.max(0, (ed.H * ss - boxH) / 2 + boxH * 0.35);
  ed.panX = Math.min(maxX, Math.max(-maxX, ed.panX));
  ed.panY = Math.min(maxY, Math.max(-maxY, ed.panY));
}

function renderEditor() {
  if (!ed) return;
  const viewport = $('#editor-viewport'), canvas = $('#editor-canvas');
  const toolbar = document.querySelector('.editor-toolbar');
  const availW = Math.max(200, (toolbar ? toolbar.clientWidth : viewport.parentElement.clientWidth));
  const maxH = window.innerWidth <= 820 ? 420 : 560;
  const fit = Math.min(availW / ed.W, maxH / ed.H);
  const boxW = Math.max(160, Math.round(ed.W * fit)), boxH = Math.max(120, Math.round(ed.H * fit));
  if (viewport.style.width !== boxW + 'px') viewport.style.width = boxW + 'px';
  if (viewport.style.height !== boxH + 'px') viewport.style.height = boxH + 'px';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(boxW * dpr) || canvas.height !== Math.round(boxH * dpr)) {
    canvas.width = Math.round(boxW * dpr); canvas.height = Math.round(boxH * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const ss = (boxW / ed.W) * ed.zoom;
  ed.geom = { boxW, boxH, ss, ox: 0, oy: 0 };
  clampPan();
  const drawW = ed.W * ss, drawH = ed.H * ss;
  const ox = (boxW - drawW) / 2 + ed.panX, oy = (boxH - drawH) / 2 + ed.panY;
  ed.geom.ox = ox; ed.geom.oy = oy;
  ctx.fillStyle = '#EAECF0'; ctx.fillRect(0, 0, boxW, boxH);
  drawBackground(ctx, ox, oy, ss);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(ed.workCanvas, ox, oy, drawW, drawH);
  const line = $('#editor-compare-line');
  const showCompare = ed.compare > 0;
  if (showCompare) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, boxW * ed.compare / 100, boxH); ctx.clip();
    ctx.drawImage(ed.origCanvas, ox, oy, drawW, drawH);
    ctx.restore();
    line.style.left = ed.compare + '%';
  }
  line.hidden = !showCompare;
  $('#editor-before-pill').hidden = !showCompare;
  $('#editor-after-pill').hidden = !showCompare;
  $('#zoom-label').textContent = Math.round(ed.zoom * 100) + '%';
  const cursor = $('#brush-cursor');
  if (!cursor.hidden) {
    const d = brushDiameterPx() * ss;
    cursor.style.width = d + 'px'; cursor.style.height = d + 'px';
  }
}

function updateEditorButtons() {
  const has = !!ed;
  $('#undo-btn').disabled = !has || !ed.undoStack.length;
  $('#redo-btn').disabled = !has || !ed.redoStack.length;
  $('#reset-edits-btn').disabled = !has || !ed.edited;
  document.querySelectorAll('[data-tool]').forEach((b) => {
    const active = has && ed.tool === b.dataset.tool;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  const viewport = $('#editor-viewport');
  if (viewport) viewport.classList.toggle('tool-pan', has && ed.tool === 'pan');
  const brushVal = $('#brush-size-val');
  if (brushVal) brushVal.textContent = has ? Math.round(brushDiameterPx()) + ' px' : '';
}

function currentAlpha() {
  const d = ed.workData.data, a = new Uint8ClampedArray(ed.W * ed.H);
  for (let i = 3, p = 0; i < d.length; i += 4, p++) a[p] = d[i];
  return a;
}
function trimHistory() {
  const bytes = () => ed.undoStack.concat(ed.redoStack)
    .reduce((n, a) => n + a.byteLength, 0);
  while (bytes() > HISTORY_BYTE_CAP && ed.undoStack.length > 1) ed.undoStack.shift();
  while (bytes() > HISTORY_BYTE_CAP && ed.redoStack.length > 1) ed.redoStack.shift();
}
function pushHistory() {
  if (!ed) return;
  ed.undoStack.push(currentAlpha());
  ed.redoStack = [];
  trimHistory();
  updateEditorButtons();
}
function applyAlpha(alpha) {
  const d = ed.workData.data;
  for (let i = 3, p = 0; i < d.length; i += 4, p++) d[i] = alpha[p];
  ed.workCtx.putImageData(ed.workData, 0, 0);
  ed.edited = true;
  renderEditor(); updateEditorButtons(); scheduleRefresh();
}
function editorUndo() {
  if (!ed || !ed.undoStack.length) return;
  ed.redoStack.push(currentAlpha());
  applyAlpha(ed.undoStack.pop());
}
function editorRedo() {
  if (!ed || !ed.redoStack.length) return;
  ed.undoStack.push(currentAlpha());
  applyAlpha(ed.redoStack.pop());
}
function editorResetEdits() {
  if (!ed) return;
  pushHistory();
  ed.workData = ed.autoCtx.getImageData(0, 0, ed.W, ed.H);
  ed.workCtx.putImageData(ed.workData, 0, 0);
  ed.edited = false;
  renderEditor(); updateEditorButtons(); scheduleRefresh();
}

/* One soft-edged brush stamp in image coordinates. */
function brushStamp(cx, cy, mode) {
  const r = brushDiameterPx() / 2;
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(ed.W - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(ed.H - 1, Math.ceil(cy + r));
  if (x1 < x0 || y1 < y0) return;
  const d = ed.workData.data, o = ed.origData.data;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > r) continue;
      const t = dist / r;
      let s = 1;
      if (t > 0.7) { const u = (t - 0.7) / 0.3; s = 1 - u * u * (3 - 2 * u); }
      const i = (y * ed.W + x) * 4;
      if (mode === 'erase') {
        d[i + 3] = Math.round(d[i + 3] * (1 - s));
      } else { /* restore original photo */
        d[i] = Math.round(d[i] + (o[i] - d[i]) * s);
        d[i + 1] = Math.round(d[i + 1] + (o[i + 1] - d[i + 1]) * s);
        d[i + 2] = Math.round(d[i + 2] + (o[i + 2] - d[i + 2]) * s);
        d[i + 3] = Math.round(d[i + 3] + (255 - d[i + 3]) * s);
      }
    }
  }
  ed.workCtx.putImageData(ed.workData, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  ed.edited = true;
}
function brushStrokeTo(x, y, mode, last) {
  const step = Math.max(1, brushDiameterPx() / 6);
  const dist = Math.hypot(x - last.x, y - last.y);
  const n = Math.max(1, Math.ceil(dist / step));
  for (let k = 1; k <= n; k++) {
    brushStamp(last.x + (x - last.x) * k / n, last.y + (y - last.y) * k / n, mode);
  }
  return { x, y };
}

async function initEditor() {
  const origBmp = await createImageBitmap(sourceFile);
  const resultBmp = await createImageBitmap(resultBlob);
  const W = origBmp.width, H = origBmp.height;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const origCanvas = mk(), autoCanvas = mk(), workCanvas = mk();
  origCanvas.getContext('2d').drawImage(origBmp, 0, 0);
  /* The pipeline returns the original size; drawing into W×H also guards
     the exact-original-resolution promise if a fallback ever differed. */
  autoCanvas.getContext('2d').drawImage(resultBmp, 0, 0, W, H);
  const autoCtx = autoCanvas.getContext('2d', { willReadFrequently: true });
  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  workCtx.drawImage(autoCanvas, 0, 0);
  const keepBg = ed ? { bgBmp: ed.bgBmp, bgName: ed.bgName, bgScale: ed.bgScale, bgX: ed.bgX, bgY: ed.bgY } : null;
  ed = {
    W, H, origCanvas, autoCanvas, workCanvas, autoCtx, workCtx,
    origData: origCanvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H),
    workData: workCtx.getImageData(0, 0, W, H),
    tool: 'erase', brushPct: Number($('#brush-size').value) || 12,
    zoom: 1, panX: 0, panY: 0, compare: 0, edited: false,
    undoStack: [], redoStack: [], geom: null, checker: null, spacePan: false,
    bgBmp: keepBg ? keepBg.bgBmp : null, bgName: keepBg ? keepBg.bgName : '',
    bgScale: keepBg ? keepBg.bgScale : 100, bgX: keepBg ? keepBg.bgX : 0, bgY: keepBg ? keepBg.bgY : 0
  };
  $('#compare-slider').value = 0;
  $('#result-resolution').textContent =
    'Original resolution: ' + W + ' × ' + H + ' px — downloads keep this exact size.';
  syncBgControls();
  renderEditor();
  updateEditorButtons();
}

function resetEditorForNewFile() {
  ed = null;
  refreshToken++; /* invalidate any in-flight download export */
  clearTimeout(refreshTimer);
  bgChoice = 'transparent';
  document.querySelectorAll('[data-bg]').forEach((x) => x.classList.toggle('active', x.dataset.bg === 'transparent'));
  $('#bg-color-wrap').hidden = true;
  $('#bg-image-controls').hidden = true;
  $('#bg-image-name').textContent = '';
  $('#compare-slider').value = 0;
  $('#zoom-label').textContent = '100%';
  $('#result-resolution').textContent = 'Original resolution';
  updateEditorButtons();
}

function syncBgControls() {
  if (!ed) return;
  const scale = $('#bg-image-scale');
  scale.min = 5;
  scale.value = Math.round(ed.bgScale);
  $('#bg-image-x').value = Math.round(ed.bgX);
  $('#bg-image-y').value = Math.round(ed.bgY);
  $('#bg-image-scale-val').textContent = Math.round(ed.bgScale) + '%';
  $('#bg-image-x-val').textContent = Math.round(ed.bgX);
  $('#bg-image-y-val').textContent = Math.round(ed.bgY);
  $('#bg-image-name').textContent = ed.bgName || '';
}

function setBackground(choice) {
  if (choice === 'image' && !(ed && ed.bgBmp)) {
    $('#bg-image-input').click(); /* switch only once an image is loaded */
    return false;
  }
  bgChoice = choice;
  document.querySelectorAll('[data-bg]').forEach((x) => x.classList.toggle('active', x.dataset.bg === choice));
  $('#bg-color-wrap').hidden = choice !== 'custom';
  $('#bg-image-controls').hidden = choice !== 'image';
  renderEditor();
  refreshDownload();
  return true;
}

async function exportBlob(format) {
  const canvas = document.createElement('canvas');
  canvas.width = ed.W; canvas.height = ed.H;
  const ctx = canvas.getContext('2d');
  if (format === 'jpg') {
    drawBackground(ctx, 0, 0, 1, bgChoice === 'transparent' ? 'white' : bgChoice);
  } else if (bgChoice !== 'transparent') {
    drawBackground(ctx, 0, 0, 1);
  }
  ctx.drawImage(ed.workCanvas, 0, 0);
  return new Promise((r) => canvas.toBlob(r, format === 'jpg' ? 'image/jpeg' : 'image/png', 0.92));
}

function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshPending = true;
  refreshTimer = setTimeout(() => refreshDownload(), 300);
}

function setZoomAt(zoom, sx, sy) {
  if (!ed || !ed.geom) return;
  const z = Math.min(10, Math.max(1, zoom));
  const { boxW, boxH, ss, ox, oy } = ed.geom;
  const ix = (sx - ox) / ss, iy = (sy - oy) / ss;
  const ss2 = (boxW / ed.W) * z;
  ed.zoom = z;
  ed.panX = (sx - ix * ss2) - (boxW - ed.W * ss2) / 2;
  ed.panY = (sy - iy * ss2) - (boxH - ed.H * ss2) / 2;
  if (z === 1) { ed.panX = 0; ed.panY = 0; }
  renderEditor();
}
function resetView() {
  if (!ed) return;
  ed.zoom = 1; ed.panX = 0; ed.panY = 0;
  renderEditor();
}
function setTool(tool) {
  if (!ed) return;
  ed.tool = tool;
  $('#brush-cursor').hidden = tool === 'pan';
  updateEditorButtons();
}

/* Small public API over the same functions the UI uses (also handy for
   automated checks). Coordinates are fractions of the photo size. */
window.__falBgEditor = {
  getState: () => ed ? {
    width: ed.W, height: ed.H, tool: ed.tool, brushPct: ed.brushPct,
    brushPx: Math.round(brushDiameterPx()), zoom: ed.zoom,
    panX: Math.round(ed.panX), panY: Math.round(ed.panY),
    compare: ed.compare, background: bgChoice, edited: ed.edited,
    undoDepth: ed.undoStack.length, redoDepth: ed.redoStack.length,
    hasBgImage: !!ed.bgBmp, bgScale: ed.bgScale, bgX: ed.bgX, bgY: ed.bgY
  } : null,
  alphaAt: (fx, fy) => {
    if (!ed) return null;
    const x = Math.min(ed.W - 1, Math.max(0, Math.round(fx * ed.W)));
    const y = Math.min(ed.H - 1, Math.max(0, Math.round(fy * ed.H)));
    return ed.workData.data[(y * ed.W + x) * 4 + 3];
  },
  brushAt: async (fx, fy, mode) => {
    if (!ed) return false;
    pushHistory();
    brushStamp(fx * ed.W, fy * ed.H, mode || ed.tool);
    renderEditor(); updateEditorButtons();
    await refreshDownload();
    return true;
  },
  setTool, setBackground, resetView,
  setBrush: (pct) => { if (ed) { ed.brushPct = pct; $('#brush-size').value = pct; updateEditorButtons(); renderEditor(); } },
  setZoom: (z) => { if (ed && ed.geom) setZoomAt(z, ed.geom.boxW / 2, ed.geom.boxH / 2); },
  panBy: (dx, dy) => { if (ed) { ed.panX += dx; ed.panY += dy; renderEditor(); } },
  setCompare: (v) => { if (ed) { ed.compare = v; $('#compare-slider').value = v; renderEditor(); } },
  setBgTransform: (scale, x, y) => {
    if (!ed) return;
    ed.bgScale = scale; ed.bgX = x; ed.bgY = y;
    syncBgControls(); renderEditor(); scheduleRefresh();
  },
  undo: editorUndo, redo: editorRedo, resetEdits: editorResetEdits,
  exportBlob: (format) => ed ? exportBlob(format || 'png') : null
};

async function refreshDownload() {
  if (!resultBlob) return;
  const token = ++refreshToken;
  if (!ed) {
    /* Editor not initialised (should not happen after a result): keep the
       plain composite download rather than failing. */
    const bg = bgChoice === 'transparent' ? 'transparent' : bgColour() || 'transparent';
    const out = await composite(resultBlob, bg);
    if (token !== refreshToken) return;
    if (!outputName) outputName = sourceFile.name.replace(/\.[^.]+$/, '') + '-no-background.png';
    const a = $('#download-btn');
    a.href = URL.createObjectURL(out);
    a.download = outputName;
    a.textContent = '⬇ Download PNG (' + fmtSize(out.size) + ')';
    $('#after-img').src = URL.createObjectURL(out);
    return;
  }
  let png = await exportBlob('png');
  if (token !== refreshToken) return; /* a newer change superseded us */
  const colour = bgColour();
  if (colour && !ed.edited && resultStats && resultStats.opaque > 5) {
    const frac = await colourFraction(png, colour).catch(() => 0);
    if (token !== refreshToken) return;
    if (frac > 99.5) {
      /* Solid-colour composite: fall back to the transparent cut-out and
         say so, instead of showing/downloading a blank rectangle. (Skipped
         once the user has edited — erasing everything on purpose is theirs.) */
      bgChoice = 'transparent';
      document.querySelectorAll('[data-bg]').forEach((x) => x.classList.toggle('active', x.dataset.bg === 'transparent'));
      $('#bg-color-wrap').hidden = true;
      $('#bg-image-controls').hidden = true;
      png = await exportBlob('png');
      if (token !== refreshToken) return;
      showError('That background colour could not be applied on this device, so the transparent version is shown instead. Your cut-out itself is fine.');
    }
  }
  const jpg = await exportBlob('jpg');
  if (token !== refreshToken) return;
  if (!outputName) outputName = sourceFile.name.replace(/\.[^.]+$/, '') + '-no-background.png';
  const jpgName = outputName.replace(/\.png$/i, '.jpg');
  const pngLabel = bgChoice === 'transparent' ? 'Download PNG (transparent)'
    : bgChoice === 'image' ? 'Download PNG (with background image)'
    : 'Download PNG (with background)';
  const jpgLabel = bgChoice === 'transparent' ? 'Download JPG (white background)'
    : 'Download JPG (with background)';
  const a = $('#download-btn'), aj = $('#download-jpg-btn');
  const urls = [URL.createObjectURL(png), URL.createObjectURL(jpg), URL.createObjectURL(png)];
  a.href = urls[0]; a.download = outputName;
  a.textContent = '⬇ ' + pngLabel + ' (' + fmtSize(png.size) + ')';
  aj.href = urls[1]; aj.download = jpgName;
  aj.textContent = '⬇ ' + jpgLabel + ' (' + fmtSize(jpg.size) + ')';
  const fn = $('#result-filename');
  if (fn) fn.textContent = outputName;
  $('#after-img').src = urls[2];
  downloadUrls.forEach((u) => URL.revokeObjectURL(u));
  downloadUrls = urls;
  renderEditor();
  updateEditorButtons();
  refreshPending = false;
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
    await initEditor();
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
    resetEditorForNewFile();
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
      $('#download-jpg-btn').download = name.replace(/\.png$/i, '.jpg');
    };
    $('#rename-save').addEventListener('click', saveRename);
    $('#rename-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') saveRename(); });
  }
  const anotherBtn = $('#convert-another');
  if (anotherBtn) {
    anotherBtn.addEventListener('click', () => {
      sourceFile = null; resultBlob = null; resultStats = null; outputName = null;
      resetEditorForNewFile();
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

  ['#download-btn', '#download-jpg-btn'].forEach((sel) => {
    $(sel).addEventListener('click', async (e) => {
      if (!refreshPending) return;
      e.preventDefault(); /* regenerate first so the file includes the last edit */
      clearTimeout(refreshTimer);
      try { await refreshDownload(); } catch (err) { /* fall through to existing file */ }
      refreshPending = false;
      $(sel).click();
    });
  });
  $('#process-btn').addEventListener('click', run);
  document.querySelectorAll('[data-bg]').forEach((b) => {
    b.addEventListener('click', () => setBackground(b.dataset.bg));
  });
  $('#bg-color').addEventListener('input', () => { renderEditor(); scheduleRefresh(); });

  /* ---- editor controls ---- */
  document.querySelectorAll('[data-tool]').forEach((b) => {
    b.addEventListener('click', () => setTool(b.dataset.tool));
  });
  $('#brush-size').addEventListener('input', (e) => {
    if (!ed) return;
    ed.brushPct = Number(e.target.value);
    updateEditorButtons(); renderEditor();
  });
  $('#undo-btn').addEventListener('click', editorUndo);
  $('#redo-btn').addEventListener('click', editorRedo);
  $('#reset-edits-btn').addEventListener('click', editorResetEdits);
  $('#zoom-in-btn').addEventListener('click', () => {
    if (ed && ed.geom) setZoomAt(ed.zoom * 1.3, ed.geom.boxW / 2, ed.geom.boxH / 2);
  });
  $('#zoom-out-btn').addEventListener('click', () => {
    if (ed && ed.geom) setZoomAt(ed.zoom / 1.3, ed.geom.boxW / 2, ed.geom.boxH / 2);
  });
  $('#zoom-reset-btn').addEventListener('click', resetView);
  $('#compare-slider').addEventListener('input', (e) => {
    if (!ed) return;
    ed.compare = Number(e.target.value);
    renderEditor();
  });
  document.addEventListener('keydown', (e) => {
    if (!ed || $('#result').hidden) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) editorRedo(); else editorUndo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault(); editorRedo();
    } else if (e.key === ' ' && tag !== 'BUTTON') {
      ed.spacePan = true; e.preventDefault();
    }
  });
  document.addEventListener('keyup', (e) => {
    if (ed && e.key === ' ') ed.spacePan = false;
  });
  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(renderEditor);
  });

  /* Background image upload + positioning. */
  $('#bg-image-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file || !ed) return;
    if (!/\.(jpe?g|png|webp)$/i.test(file.name)) { showError('Please choose a JPG, PNG or WebP background image.'); return; }
    if (file.size > 50 * 1048576) { showError('That background image is larger than 50 MB. Please use a smaller one.'); return; }
    try {
      ed.bgBmp = await createImageBitmap(file);
      ed.bgName = file.name;
      ed.bgScale = 100; ed.bgX = 0; ed.bgY = 0; /* cover, centred */
      $('#tool-error').hidden = true;
      syncBgControls();
      setBackground('image');
    } catch (err) {
      showError('That background image could not be read: ' + (err.message || err));
    }
  });
  const bgSlider = (id, key, valId, suffix) => {
    $(id).addEventListener('input', (e) => {
      if (!ed) return;
      ed[key] = Number(e.target.value);
      $(valId).textContent = Math.round(ed[key]) + suffix;
      renderEditor(); scheduleRefresh();
    });
  };
  bgSlider('#bg-image-scale', 'bgScale', '#bg-image-scale-val', '%');
  bgSlider('#bg-image-x', 'bgX', '#bg-image-x-val', '');
  bgSlider('#bg-image-y', 'bgY', '#bg-image-y-val', '');
  $('#bg-cover-btn').addEventListener('click', () => {
    if (!ed) return;
    ed.bgScale = 100; ed.bgX = 0; ed.bgY = 0;
    syncBgControls(); renderEditor(); scheduleRefresh();
  });
  $('#bg-contain-btn').addEventListener('click', () => {
    if (!ed || !ed.bgBmp) return;
    const cover = Math.max(ed.W / ed.bgBmp.width, ed.H / ed.bgBmp.height);
    const contain = Math.min(ed.W / ed.bgBmp.width, ed.H / ed.bgBmp.height);
    ed.bgScale = Math.max(5, contain / cover * 100); ed.bgX = 0; ed.bgY = 0;
    syncBgControls(); renderEditor(); scheduleRefresh();
  });

  /* Editor viewport: brush strokes, pan drag, wheel zoom, pinch zoom. */
  {
    const viewport = $('#editor-viewport');
    const cursor = $('#brush-cursor');
    const pointers = new Map();
    let stroke = null, panDrag = null, pinch = null;
    const screenPos = (e) => {
      const r = viewport.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const imagePos = (s) => ({
      x: (s.x - ed.geom.ox) / ed.geom.ss,
      y: (s.y - ed.geom.oy) / ed.geom.ss
    });
    const showCursor = (s) => {
      if (!ed || ed.tool === 'pan') { cursor.hidden = true; return; }
      const d = brushDiameterPx() * ed.geom.ss;
      cursor.style.width = d + 'px'; cursor.style.height = d + 'px';
      cursor.style.left = s.x + 'px'; cursor.style.top = s.y + 'px';
      cursor.hidden = false;
    };
    viewport.addEventListener('pointerdown', (e) => {
      if (!ed || !ed.geom) return;
      e.preventDefault();
      viewport.setPointerCapture(e.pointerId);
      const s = screenPos(e);
      pointers.set(e.pointerId, s);
      if (pointers.size === 2) {
        if (stroke) { stroke = null; scheduleRefresh(); }
        panDrag = null;
        const [a, b] = [...pointers.values()];
        pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, zoom: ed.zoom };
        cursor.hidden = true;
        return;
      }
      showCursor(s);
      if (ed.tool === 'pan' || e.button === 1 || ed.spacePan) {
        panDrag = { start: s, panX: ed.panX, panY: ed.panY };
        viewport.classList.add('panning');
      } else if (e.button === 0 || e.pointerType === 'touch' || e.pointerType === 'pen') {
        pushHistory();
        const p = imagePos(s);
        brushStamp(p.x, p.y, ed.tool);
        stroke = { mode: ed.tool, last: p };
        renderEditor(); updateEditorButtons();
      }
    });
    viewport.addEventListener('pointermove', (e) => {
      if (!ed || !ed.geom) return;
      const s = screenPos(e);
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, s);
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (pinch.dist > 0) setZoomAt(pinch.zoom * dist / pinch.dist, mid.x, mid.y);
        ed.panX += mid.x - pinch.mid.x;
        ed.panY += mid.y - pinch.mid.y;
        pinch.mid = mid;
        renderEditor();
        return;
      }
      showCursor(s);
      if (panDrag) {
        ed.panX = panDrag.panX + (s.x - panDrag.start.x);
        ed.panY = panDrag.panY + (s.y - panDrag.start.y);
        renderEditor();
      } else if (stroke) {
        stroke.last = brushStrokeTo(imagePos(s).x, imagePos(s).y, stroke.mode, stroke.last);
        renderEditor();
      }
    });
    const endPointer = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (stroke && pointers.size === 0) {
        stroke = null;
        updateEditorButtons();
        scheduleRefresh(); /* downloads now include the stroke */
      }
      if (panDrag && pointers.size === 0) {
        panDrag = null;
        viewport.classList.remove('panning');
      }
      if (e.pointerType !== 'mouse') cursor.hidden = true;
    };
    viewport.addEventListener('pointerup', endPointer);
    viewport.addEventListener('pointercancel', endPointer);
    viewport.addEventListener('pointerleave', () => { if (!pointers.size) cursor.hidden = true; });
    viewport.addEventListener('wheel', (e) => {
      if (!ed || !ed.geom) return;
      e.preventDefault();
      const s = screenPos(e);
      setZoomAt(ed.zoom * Math.exp(-e.deltaY * 0.0015), s.x, s.y);
      showCursor(s);
    }, { passive: false });
    viewport.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  window.__falToolReady = true;
});
