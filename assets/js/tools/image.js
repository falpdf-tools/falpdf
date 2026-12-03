// FalPDF — Image & Design tools (10 tools). All processing is client-side
// via Canvas. No uploads, no API keys. Your files stay in your browser — except AI tools, which send content to Google Gemini only when you use them.
(function () {
  'use strict';
  var FALPDF = window.FALPDF;
  if (!FALPDF || typeof FALPDF.register !== 'function') return;

  /* ---------- shared helpers ---------- */
  function fmtBytes(n) {
    if (!isFinite(n) || n == null) return '—';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }
  function isImage(f) { return !!(f && f.type && f.type.indexOf('image/') === 0); }
  function loadImageFromFile(file) {
    return new Promise(function (res, rej) {
      if (!isImage(file)) { rej(new Error('Please choose an image file (PNG, JPG, WebP, GIF or BMP).')); return; }
      var url = URL.createObjectURL(file);
      var img = new Image();
      // Do NOT revoke the blob URL in onload: Chrome can re-fetch the image
      // URL after load (e.g. when it is drawn to a canvas), and the revoke
      // logged "blob:… :: net::ERR_FILE_NOT_FOUND" in the console. The URL
      // only aliases the user's File (already held in memory) and is freed
      // when the page is left, so keeping it costs nothing.
      img.onload = function () { res(img); };
      img.onerror = function () { rej(new Error('Could not read that image file. It may be corrupt or an unsupported format.')); };
      img.src = url;
    });
  }
  function baseName(name) { return String(name || 'image').replace(/\.[^/.]+$/, '') || 'image'; }
  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (res, rej) {
      canvas.toBlob(function (b) {
        if (b) res(b);
        else rej(new Error('This browser could not encode an image as ' + type + '. Try another format.'));
      }, type, quality);
    });
  }
  function drawIntoCanvas(img, w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  function previewImg(el, img) {
    el.src = img.src;
    el.style.display = 'block';
    el.style.maxWidth = '100%';
    el.style.height = 'auto';
  }
  function privacyLine() {
    return '<p class="privacy">Your files stay in your browser — except AI tools, which send content to Google Gemini only when you use them.</p>';
  }
  function statusHtml(id) { return '<p class="status" id="' + id + '" role="status"></p>'; }
  // Minimal 24-bit BMP encoder (canvas.toBlob does not support BMP in browsers).
  function encodeBMP(canvas) {
    var w = canvas.width, h = canvas.height;
    var data = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    var rowSize = Math.floor((24 * w + 31) / 32) * 4;
    var pixelSize = rowSize * h;
    var buf = new ArrayBuffer(54 + pixelSize);
    var dv = new DataView(buf);
    dv.setUint8(0, 0x42); dv.setUint8(1, 0x4D);           // 'BM'
    dv.setUint32(2, 54 + pixelSize, true);                 // file size
    dv.setUint32(10, 54, true);                            // pixel offset
    dv.setUint32(14, 40, true);                            // header size
    dv.setInt32(18, w, true); dv.setInt32(22, h, true);
    dv.setUint16(26, 1, true); dv.setUint16(28, 24, true);
    dv.setUint32(34, pixelSize, true);
    var o = 54;
    for (var y = h - 1; y >= 0; y--) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        dv.setUint8(o++, data[i + 2]); dv.setUint8(o++, data[i + 1]); dv.setUint8(o++, data[i]);
      }
      o += rowSize - w * 3; // row padding
    }
    return new Blob([buf], { type: 'image/bmp' });
  }

  /* ---------- 1. image-compressor ---------- */
  FALPDF.register({
    slug: 'image-compressor', name: 'Image Compressor', category: 'image',
    desc: 'Compress images without uploading',
    render: function (body, ctx) {
      body.innerHTML = privacyLine()
        + '<label>Choose an image <input type="file" id="image-compressor-file" accept="image/*"></label>'
        + '<p><label>Quality: <input type="range" id="image-compressor-quality" min="0.1" max="1" step="0.05" value="0.8"> <span id="image-compressor-quality-val">0.80</span></label></p>'
        + '<p><label>Output format: <select id="image-compressor-format">'
        + '<option value="image/jpeg">JPEG (smallest for photos)</option>'
        + '<option value="image/webp">WebP (smallest overall)</option>'
        + '<option value="image/png">PNG (lossless — quality slider has no effect)</option>'
        + '</select></label></p>'
        + '<p><button id="image-compressor-go" type="button">Compress image</button> '
        + '<button id="image-compressor-dl" type="button" disabled>Download compressed image</button></p>'
        + '<p id="image-compressor-info" class="status"></p>'
        + '<img id="image-compressor-preview" alt="Compressed preview" style="display:none;max-width:100%;height:auto;border:1px solid #ccc;">'
        + statusHtml('image-compressor-status');
      var img = null, file = null, resultBlob = null, resultName = 'compressed.jpg';
      var statusEl = document.getElementById('image-compressor-status');
      var q = document.getElementById('image-compressor-quality');
      q.addEventListener('input', function () {
        document.getElementById('image-compressor-quality-val').textContent = Number(q.value).toFixed(2);
      });
      document.getElementById('image-compressor-file').addEventListener('change', function (e) {
        file = e.target.files[0];
        resultBlob = null;
        document.getElementById('image-compressor-dl').disabled = true;
        if (!file) return;
        loadImageFromFile(file).then(function (im) {
          img = im;
          previewImg(document.getElementById('image-compressor-preview'), im);
          document.getElementById('image-compressor-info').textContent =
            'Original: ' + fmtBytes(file.size) + ' — ' + im.naturalWidth + ' x ' + im.naturalHeight + ' px';
          ctx.toast(statusEl, 'Image loaded. Choose quality and format, then press Compress image.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      document.getElementById('image-compressor-go').addEventListener('click', function () {
        if (!img || !file) { ctx.toast(statusEl, 'Please choose an image first.', false); return; }
        var format = document.getElementById('image-compressor-format').value;
        var quality = parseFloat(q.value);
        // Very large images: downscale in steps so the browser can handle
        // them. Browsers cap canvas memory; above ~50 megapixels we halve
        // the dimensions until under the cap and say so in the info line.
        var w = img.naturalWidth, h = img.naturalHeight, stepped = false;
        while (w * h > 50000000 && w > 1 && h > 1) { w = Math.floor(w / 2); h = Math.floor(h / 2); stepped = true; }
        var canvas = drawIntoCanvas(img, w, h);
        if (format === 'image/jpeg') {
          var c2 = document.createElement('canvas');
          c2.width = canvas.width; c2.height = canvas.height;
          var g = c2.getContext('2d');
          g.fillStyle = '#ffffff'; g.fillRect(0, 0, c2.width, c2.height);
          g.drawImage(canvas, 0, 0);
          canvas = c2;
        }
        canvasToBlob(canvas, format, quality).then(function (blob) {
          resultBlob = blob;
          var ext = format === 'image/jpeg' ? 'jpg' : format === 'image/webp' ? 'webp' : 'png';
          resultName = baseName(file.name) + '-compressed.' + ext;
          var saved = file.size > 0 ? Math.round((1 - blob.size / file.size) * 100) : 0;
          document.getElementById('image-compressor-info').textContent =
            'Original: ' + fmtBytes(file.size) + '  →  Compressed: ' + fmtBytes(blob.size)
            + (saved >= 0 ? '  (' + saved + '% smaller)' : '  (' + Math.abs(saved) + '% larger — try a lower quality or WebP)')
            + (stepped ? '  Note: the image was very large, so it was downscaled in steps to ' + w + ' x ' + h + ' px to fit in the browser.' : '');
          document.getElementById('image-compressor-preview').src = URL.createObjectURL(blob);
          document.getElementById('image-compressor-dl').disabled = false;
          ctx.toast(statusEl, 'Compressed. Download the result below.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      document.getElementById('image-compressor-dl').addEventListener('click', function () {
        if (resultBlob) ctx.downloadBlob(resultBlob, resultName);
      });
    }
  });

  /* ---------- 2. image-resizer ---------- */
  FALPDF.register({
    slug: 'image-resizer', name: 'Image Resizer', category: 'image',
    desc: 'Resize images by width/height or %',
    render: function (body, ctx) {
      body.innerHTML = privacyLine()
        + '<label>Choose an image <input type="file" id="image-resizer-file" accept="image/*"></label>'
        + '<p><label>Width (px): <input type="number" id="image-resizer-w" min="1" max="8000" value="" placeholder="e.g. 800"></label> '
        + '<label>Height (px): <input type="number" id="image-resizer-h" min="1" max="8000" value="" placeholder="e.g. 600"></label></p>'
        + '<p><label><input type="checkbox" id="image-resizer-keep" checked> Keep aspect ratio</label></p>'
        + '<p><label>Scale: <input type="range" id="image-resizer-pct" min="10" max="200" step="5" value="100"> <span id="image-resizer-pct-val">100%</span></label></p>'
        + '<p id="image-resizer-orig" class="status"></p>'
        + '<p><button id="image-resizer-go" type="button">Resize image</button> '
        + '<button id="image-resizer-dl" type="button" disabled>Download resized image</button></p>'
        + '<p id="image-resizer-info" class="status"></p>'
        + '<img id="image-resizer-preview" alt="Resized preview" style="display:none;max-width:100%;height:auto;border:1px solid #ccc;">'
        + statusHtml('image-resizer-status');
      var img = null, file = null, resultBlob = null, resultName = 'resized.png';
      var statusEl = document.getElementById('image-resizer-status');
      var wEl = document.getElementById('image-resizer-w'), hEl = document.getElementById('image-resizer-h');
      var pctEl = document.getElementById('image-resizer-pct');
      function ratio() { return img ? img.naturalWidth / img.naturalHeight : 1; }
      wEl.addEventListener('input', function () {
        if (img && document.getElementById('image-resizer-keep').checked && wEl.value > 0) {
          hEl.value = Math.max(1, Math.round(wEl.value / ratio()));
        }
      });
      hEl.addEventListener('input', function () {
        if (img && document.getElementById('image-resizer-keep').checked && hEl.value > 0) {
          wEl.value = Math.max(1, Math.round(hEl.value * ratio()));
        }
      });
      pctEl.addEventListener('input', function () {
        document.getElementById('image-resizer-pct-val').textContent = pctEl.value + '%';
        if (img) {
          wEl.value = Math.max(1, Math.round(img.naturalWidth * pctEl.value / 100));
          hEl.value = Math.max(1, Math.round(img.naturalHeight * pctEl.value / 100));
        }
      });
      document.getElementById('image-resizer-file').addEventListener('change', function (e) {
        file = e.target.files[0];
        resultBlob = null;
        document.getElementById('image-resizer-dl').disabled = true;
        if (!file) return;
        loadImageFromFile(file).then(function (im) {
          img = im;
          wEl.value = im.naturalWidth; hEl.value = im.naturalHeight;
          pctEl.value = 100;
          document.getElementById('image-resizer-pct-val').textContent = '100%';
          document.getElementById('image-resizer-orig').textContent =
            'Original: ' + im.naturalWidth + ' x ' + im.naturalHeight + ' px (' + fmtBytes(file.size) + ')';
          previewImg(document.getElementById('image-resizer-preview'), im);
          ctx.toast(statusEl, 'Image loaded. Set a width, height or percentage, then press Resize image.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      document.getElementById('image-resizer-go').addEventListener('click', function () {
        if (!img || !file) { ctx.toast(statusEl, 'Please choose an image first.', false); return; }
        var w = parseInt(wEl.value, 10), h = parseInt(hEl.value, 10);
        if (!w || !h || w < 1 || h < 1) { ctx.toast(statusEl, 'Enter a valid width and height (at least 1 px).', false); return; }
        var canvas = drawIntoCanvas(img, w, h);
        canvasToBlob(canvas, 'image/png').then(function (blob) {
          resultBlob = blob;
          resultName = baseName(file.name) + '-' + w + 'x' + h + '.png';
          document.getElementById('image-resizer-info').textContent =
            'Resized to ' + w + ' x ' + h + ' px — ' + fmtBytes(blob.size) + ' (PNG).';
          document.getElementById('image-resizer-preview').src = URL.createObjectURL(blob);
          document.getElementById('image-resizer-dl').disabled = false;
          ctx.toast(statusEl, 'Resized. Download the result below.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      document.getElementById('image-resizer-dl').addEventListener('click', function () {
        if (resultBlob) ctx.downloadBlob(resultBlob, resultName);
      });
    }
  });

  /* ---------- 3. image-cropper ---------- */
  FALPDF.register({
    slug: 'image-cropper', name: 'Image Cropper', category: 'image',
    desc: 'Crop an image by dragging a rectangle',
    render: function (body, ctx) {
      body.innerHTML = privacyLine()
        + '<label>Choose an image <input type="file" id="image-cropper-file" accept="image/*"></label>'
        + '<p class="status">Drag on the image to select a crop area (mouse or touch). Or type exact numbers below and press "Use numbers as selection".</p>'
        + '<canvas id="image-cropper-canvas" style="display:none;max-width:100%;border:1px solid #999;touch-action:none;cursor:crosshair;"></canvas>'
        + '<p><label>X: <input type="number" id="image-cropper-x" min="0" value="0" style="width:80px"></label> '
        + '<label>Y: <input type="number" id="image-cropper-y" min="0" value="0" style="width:80px"></label> '
        + '<label>Width: <input type="number" id="image-cropper-cropw" min="1" value="0" style="width:80px"></label> '
        + '<label>Height: <input type="number" id="image-cropper-croph" min="1" value="0" style="width:80px"></label> '
        + '<button id="image-cropper-apply-nums" type="button">Use numbers as selection</button></p>'
        + '<p><button id="image-cropper-go" type="button">Crop image</button> '
        + '<button id="image-cropper-dl" type="button" disabled>Download cropped image</button></p>'
        + '<p id="image-cropper-info" class="status"></p>'
        + '<canvas id="image-cropper-out" style="display:none;max-width:100%;border:1px solid #999;"></canvas>'
        + statusHtml('image-cropper-status');
      var img = null, file = null, resultBlob = null, resultName = 'cropped.png';
      var statusEl = document.getElementById('image-cropper-status');
      var canvas = document.getElementById('image-cropper-canvas');
      var g = canvas.getContext('2d');
      var scale = 1, rect = null, dragging = false, startX = 0, startY = 0;
      function toDisplay(nat) { return nat * scale; }
      function toNatural(disp) { return disp / scale; }
      function draw() {
        if (!img) return;
        g.clearRect(0, 0, canvas.width, canvas.height);
        g.drawImage(img, 0, 0, canvas.width, canvas.height);
        if (rect && rect.w > 0 && rect.h > 0) {
          g.fillStyle = 'rgba(0,0,0,0.35)';
          g.fillRect(0, 0, canvas.width, rect.y);
          g.fillRect(0, rect.y + rect.h, canvas.width, canvas.height - rect.y - rect.h);
          g.fillRect(0, rect.y, rect.x, rect.h);
          g.fillRect(rect.x + rect.w, rect.y, canvas.width - rect.x - rect.w, rect.h);
          g.strokeStyle = '#ff0000'; g.lineWidth = 2;
          g.strokeRect(rect.x, rect.y, rect.w, rect.h);
        }
      }
      function syncInputs() {
        if (!rect) return;
        document.getElementById('image-cropper-x').value = Math.round(toNatural(rect.x));
        document.getElementById('image-cropper-y').value = Math.round(toNatural(rect.y));
        document.getElementById('image-cropper-cropw').value = Math.round(toNatural(rect.w));
        document.getElementById('image-cropper-croph').value = Math.round(toNatural(rect.h));
      }
      function pos(e) {
        var r = canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      }
      canvas.addEventListener('pointerdown', function (e) {
        if (!img) return;
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        var p = pos(e);
        dragging = true; startX = p.x; startY = p.y;
        rect = { x: p.x, y: p.y, w: 0, h: 0 };
        draw();
      });
      canvas.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var p = pos(e);
        rect = {
          x: Math.min(startX, p.x), y: Math.min(startY, p.y),
          w: Math.abs(p.x - startX), h: Math.abs(p.y - startY)
        };
        draw(); syncInputs();
      });
      canvas.addEventListener('pointerup', function () {
        dragging = false;
        if (rect) {
          rect.x = Math.max(0, Math.min(rect.x, canvas.width - 1));
          rect.y = Math.max(0, Math.min(rect.y, canvas.height - 1));
          rect.w = Math.min(rect.w, canvas.width - rect.x);
          rect.h = Math.min(rect.h, canvas.height - rect.y);
        }
        draw(); syncInputs();
      });
      document.getElementById('image-cropper-file').addEventListener('change', function (e) {
        file = e.target.files[0];
        resultBlob = null; rect = null;
        document.getElementById('image-cropper-dl').disabled = true;
        document.getElementById('image-cropper-out').style.display = 'none';
        if (!file) return;
        loadImageFromFile(file).then(function (im) {
          img = im;
          var maxW = 640;
          scale = Math.min(1, maxW / im.naturalWidth);
          canvas.width = Math.round(im.naturalWidth * scale);
          canvas.height = Math.round(im.naturalHeight * scale);
          canvas.style.display = 'block';
          document.getElementById('image-cropper-x').value = 0;
          document.getElementById('image-cropper-y').value = 0;
          document.getElementById('image-cropper-cropw').value = im.naturalWidth;
          document.getElementById('image-cropper-croph').value = im.naturalHeight;
          draw();
          ctx.toast(statusEl, 'Image loaded (' + im.naturalWidth + ' x ' + im.naturalHeight + ' px). Drag a rectangle to select the crop area.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      document.getElementById('image-cropper-apply-nums').addEventListener('click', function () {
        if (!img) { ctx.toast(statusEl, 'Please choose an image first.', false); return; }
        var x = parseInt(document.getElementById('image-cropper-x').value, 10) || 0;
        var y = parseInt(document.getElementById('image-cropper-y').value, 10) || 0;
        var w = parseInt(document.getElementById('image-cropper-cropw').value, 10) || 0;
        var h = parseInt(document.getElementById('image-cropper-croph').value, 10) || 0;
        x = Math.max(0, Math.min(x, img.naturalWidth - 1));
        y = Math.max(0, Math.min(y, img.naturalHeight - 1));
        w = Math.max(1, Math.min(w, img.naturalWidth - x));
        h = Math.max(1, Math.min(h, img.naturalHeight - y));
        rect = { x: toDisplay(x), y: toDisplay(y), w: toDisplay(w), h: toDisplay(h) };
        draw(); syncInputs();
        ctx.toast(statusEl, 'Selection set from numbers: ' + x + ', ' + y + ', ' + w + ' x ' + h + ' px.', true);
      });
      function doCrop() {
        if (!img || !file) { ctx.toast(statusEl, 'Please choose an image first.', false); return; }
        var sx, sy, sw, sh;
        if (rect && rect.w > 2 && rect.h > 2) {
          sx = Math.round(toNatural(rect.x)); sy = Math.round(toNatural(rect.y));
          sw = Math.round(toNatural(rect.w)); sh = Math.round(toNatural(rect.h));
        } else {
          sx = parseInt(document.getElementById('image-cropper-x').value, 10) || 0;
          sy = parseInt(document.getElementById('image-cropper-y').value, 10) || 0;
          sw = parseInt(document.getElementById('image-cropper-cropw').value, 10) || 0;
          sh = parseInt(document.getElementById('image-cropper-croph').value, 10) || 0;
        }
        sx = Math.max(0, Math.min(sx, img.naturalWidth - 1));
        sy = Math.max(0, Math.min(sy, img.naturalHeight - 1));
        sw = Math.max(1, Math.min(sw, img.naturalWidth - sx));
        sh = Math.max(1, Math.min(sh, img.naturalHeight - sy));
        var out = document.getElementById('image-cropper-out');
        out.width = sw; out.height = sh;
        out.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        out.style.display = 'block';
        document.getElementById('image-cropper-info').textContent =
          'Cropped to ' + sw + ' x ' + sh + ' px from (' + sx + ', ' + sy + ').';
        canvasToBlob(out, 'image/png').then(function (blob) {
          resultBlob = blob;
          resultName = baseName(file.name) + '-cropped.png';
          document.getElementById('image-cropper-dl').disabled = false;
          ctx.toast(statusEl, 'Cropped. Download the result below.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      }
      document.getElementById('image-cropper-go').addEventListener('click', doCrop);
      document.getElementById('image-cropper-dl').addEventListener('click', function () {
        if (resultBlob) ctx.downloadBlob(resultBlob, resultName);
      });
    }
  });

  /* ---------- 4. background-remover ---------- */
  FALPDF.register({
    slug: 'background-remover', name: 'Background Remover', category: 'image',
    desc: 'Remove image background locally',
    render: function (body, ctx) {
      body.innerHTML = privacyLine()
        + '<label>Choose an image <input type="file" id="background-remover-file" accept="image/*"></label>'
        + '<p><button id="background-remover-ai" type="button">Remove background with AI model</button></p>'
        + '<p class="status">AI mode downloads the segmentation model (~40MB, first time only) and runs it in your browser. It needs an internet connection the first time. If it cannot load, no fake result is shown — use the colour remover below instead.</p>'
        + '<p><label>Background colour: <input type="color" id="background-remover-color" value="#ffffff"></label> '
        + '<label>Tolerance: <input type="range" id="background-remover-tol" min="0" max="150" step="5" value="40"> <span id="background-remover-tol-val">40</span></label> '
        + '<button id="background-remover-chroma" type="button">Remove this colour (colour-key)</button></p>'
        + '<p id="background-remover-mode" class="status">Mode: none yet — choose AI or colour-key above.</p>'
        + '<img id="background-remover-preview" alt="Original image" style="display:none;max-width:100%;height:auto;border:1px solid #ccc;">'
        + '<canvas id="background-remover-out" style="display:none;max-width:100%;background-image:linear-gradient(45deg,#ccc 25%,transparent 25%),linear-gradient(-45deg,#ccc 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#ccc 75%),linear-gradient(-45deg,transparent 75%,#ccc 75%);background-size:20px 20px;background-position:0 0,0 10px,10px -10px,-10px 0;"></canvas>'
        + '<p><button id="background-remover-dl" type="button" disabled>Download result (PNG, transparent)</button></p>'
        + statusHtml('background-remover-status');
      var img = null, file = null, resultBlob = null, resultName = 'no-background.png';
      var statusEl = document.getElementById('background-remover-status');
      var modeEl = document.getElementById('background-remover-mode');
      var outCanvas = document.getElementById('background-remover-out');
      var tolEl = document.getElementById('background-remover-tol');
      tolEl.addEventListener('input', function () {
        document.getElementById('background-remover-tol-val').textContent = tolEl.value;
      });
      document.getElementById('background-remover-file').addEventListener('change', function (e) {
        file = e.target.files[0];
        resultBlob = null;
        document.getElementById('background-remover-dl').disabled = true;
        outCanvas.style.display = 'none';
        modeEl.textContent = 'Mode: none yet — choose AI or colour-key above.';
        if (!file) return;
        loadImageFromFile(file).then(function (im) {
          img = im;
          previewImg(document.getElementById('background-remover-preview'), im);
          ctx.toast(statusEl, 'Image loaded (' + im.naturalWidth + ' x ' + im.naturalHeight + ' px). Pick AI or colour-key removal.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      function finishResult(canvas, modeLabel) {
        outCanvas.width = canvas.width; outCanvas.height = canvas.height;
        outCanvas.getContext('2d').drawImage(canvas, 0, 0);
        outCanvas.style.display = 'block';
        modeEl.textContent = 'Mode: ' + modeLabel;
        canvasToBlob(outCanvas, 'image/png').then(function (blob) {
          resultBlob = blob;
          resultName = baseName(file.name) + '-no-bg.png';
          document.getElementById('background-remover-dl').disabled = false;
          ctx.toast(statusEl, 'Done — ' + modeLabel + '. Download the transparent PNG below.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      }
      // --- AI path: lazy @xenova/transformers segmentation ---
      document.getElementById('background-remover-ai').addEventListener('click', function () {
        if (!img || !file) { ctx.toast(statusEl, 'Please choose an image first.', false); return; }
        ctx.toast(statusEl, 'Downloading model (~40MB, first time only) — this can take a minute. Please wait…', true);
        modeEl.textContent = 'Mode: AI model loading…';
        var CDN = 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2';
        ctx.loadScript(CDN).catch(function () { /* script-tag load may not expose a global; dynamic import below is the real attempt */ })
          .then(function () {
            var transformers = window.transformers || window.Transformers;
            var attempt = transformers && transformers.pipeline
              ? Promise.resolve(transformers)
              : import(CDN).then(function (m) { return m; });
            return attempt.then(function (mod) {
              var pipeline = mod.pipeline || (mod.default && mod.default.pipeline);
              var env = mod.env || (mod.default && mod.default.env);
              if (typeof pipeline !== 'function') throw new Error('The transformers library loaded but did not expose a segmentation pipeline.');
              if (env) { env.allowLocalModels = false; }
              ctx.toast(statusEl, 'Model library loaded. Downloading the segmentation model (~40MB, first time only)…', true);
              return pipeline('image-segmentation', 'Xenova/modnet');
            });
          })
          .then(function (segmenter) {
            var srcCanvas = drawIntoCanvas(img, img.naturalWidth, img.naturalHeight);
            return segmenter(srcCanvas.toDataURL('image/png')).then(function (output) {
              var list = Array.isArray(output) ? output : [output];
              if (!list.length || !list[0].mask) throw new Error('The model returned no segmentation mask.');
              var entry = list[0];
              for (var i = 0; i < list.length; i++) {
                var lbl = String(list[i].label || '').toLowerCase();
                if (lbl.indexOf('foreground') >= 0 || lbl.indexOf('person') >= 0) { entry = list[i]; break; }
              }
              var mask = entry.mask;
              var mw = mask.width, mh = mask.height, maskData;
              if (mask.toCanvas) {
                var mc = mask.toCanvas();
                maskData = mc.getContext('2d').getImageData(0, 0, mw, mh).data;
                // toCanvas gives RGBA; take the red channel as the mask value.
                var grey = new Uint8Array(mw * mh);
                for (var p = 0; p < mw * mh; p++) grey[p] = maskData[p * 4];
                maskData = grey;
              } else if (mask.data) {
                maskData = mask.data.length === mw * mh ? mask.data : mask.data;
              } else {
                throw new Error('The model returned a mask in an unexpected format.');
              }
              var canvas = drawIntoCanvas(img, img.naturalWidth, img.naturalHeight);
              var g2 = canvas.getContext('2d');
              var imageData = g2.getImageData(0, 0, canvas.width, canvas.height);
              var px = imageData.data;
              // Mask may be a different size than the image; sample nearest.
              for (var y = 0; y < canvas.height; y++) {
                for (var x = 0; x < canvas.width; x++) {
                  var mi = Math.min(mh - 1, Math.floor(y * mh / canvas.height)) * mw
                    + Math.min(mw - 1, Math.floor(x * mw / canvas.width));
                  var mv = maskData.length === mw * mh ? maskData[mi] : maskData[mi * 4];
                  px[(y * canvas.width + x) * 4 + 3] = mv;
                }
              }
              g2.putImageData(imageData, 0, 0);
              finishResult(canvas, 'AI segmentation (Xenova/modnet via @xenova/transformers, run locally in your browser)');
            });
          })
          .catch(function (err) {
            modeEl.textContent = 'Mode: AI failed — no AI result was produced. Use the colour-key remover below.';
            ctx.toast(statusEl, 'AI background removal failed: ' + (err && err.message ? err.message : 'model could not be loaded (offline or CDN blocked).') + ' Nothing was faked — try the colour-key remover below.', false);
          });
      });
      // --- Chroma-key fallback: always works offline ---
      document.getElementById('background-remover-chroma').addEventListener('click', function () {
        if (!img || !file) { ctx.toast(statusEl, 'Please choose an image first.', false); return; }
        var hex = document.getElementById('background-remover-color').value;
        var tol = parseInt(tolEl.value, 10);
        var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
        var canvas = drawIntoCanvas(img, img.naturalWidth, img.naturalHeight);
        var g2 = canvas.getContext('2d');
        var imageData = g2.getImageData(0, 0, canvas.width, canvas.height);
        var px = imageData.data;
        var removed = 0;
        for (var i = 0; i < px.length; i += 4) {
          var d = Math.sqrt((px[i] - r) * (px[i] - r) + (px[i + 1] - g) * (px[i + 1] - g) + (px[i + 2] - b) * (px[i + 2] - b));
          if (d <= tol) { px[i + 3] = 0; removed++; }
        }
        g2.putImageData(imageData, 0, 0);
        var pct = Math.round(removed / (px.length / 4) * 100);
        finishResult(canvas, 'Colour-key removal (fallback — no AI model used). Removed ' + pct + '% of pixels matching ' + hex + ' within tolerance ' + tol + '. Increase tolerance if edges remain, decrease it if parts of the subject disappear.');
      });
      document.getElementById('background-remover-dl').addEventListener('click', function () {
        if (resultBlob) ctx.downloadBlob(resultBlob, resultName);
      });
    }
  });

  /* ---------- 5. image-format-converter ---------- */
  FALPDF.register({
    slug: 'image-format-converter', name: 'Image Format Converter', category: 'image',
    desc: 'Convert between PNG, JPG, WebP, BMP',
    render: function (body, ctx) {
      body.innerHTML = privacyLine()
        + '<label>Choose an image <input type="file" id="image-format-converter-file" accept="image/*"></label>'
        + '<p><label>Convert to: <select id="image-format-converter-target">'
        + '<option value="image/png">PNG</option><option value="image/jpeg">JPG</option>'
        + '<option value="image/webp">WebP</option><option value="image/bmp">BMP</option>'
        + '</select></label> '
        + '<label>Quality (JPG/WebP): <input type="range" id="image-format-converter-quality" min="0.1" max="1" step="0.05" value="0.92"> <span id="image-format-converter-quality-val">0.92</span></label></p>'
        + '<p><button id="image-format-converter-go" type="button">Convert format</button> '
        + '<button id="image-format-converter-dl" type="button" disabled>Download converted image</button></p>'
        + '<p id="image-format-converter-info" class="status"></p>'
        + '<img id="image-format-converter-preview" alt="Converted preview" style="display:none;max-width:100%;height:auto;border:1px solid #ccc;">'
        + statusHtml('image-format-converter-status');
      var img = null, file = null, resultBlob = null, resultName = 'converted.png';
      var statusEl = document.getElementById('image-format-converter-status');
      var q = document.getElementById('image-format-converter-quality');
      q.addEventListener('input', function () {
        document.getElementById('image-format-converter-quality-val').textContent = Number(q.value).toFixed(2);
      });
      document.getElementById('image-format-converter-file').addEventListener('change', function (e) {
        file = e.target.files[0];
        resultBlob = null;
        document.getElementById('image-format-converter-dl').disabled = true;
        if (!file) return;
        loadImageFromFile(file).then(function (im) {
          img = im;
          previewImg(document.getElementById('image-format-converter-preview'), im);
          document.getElementById('image-format-converter-info').textContent =
            'Loaded: ' + file.name + ' (' + (file.type || 'unknown type') + ', ' + fmtBytes(file.size) + ', ' + im.naturalWidth + ' x ' + im.naturalHeight + ' px)';
          ctx.toast(statusEl, 'Image loaded. Pick a target format and press Convert format.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      document.getElementById('image-format-converter-go').addEventListener('click', function () {
        if (!img || !file) { ctx.toast(statusEl, 'Please choose an image first.', false); return; }
        var target = document.getElementById('image-format-converter-target').value;
        var quality = parseFloat(q.value);
        var canvas = drawIntoCanvas(img, img.naturalWidth, img.naturalHeight);
        if (target === 'image/jpeg') {
          var c2 = document.createElement('canvas');
          c2.width = canvas.width; c2.height = canvas.height;
          var g = c2.getContext('2d');
          g.fillStyle = '#ffffff'; g.fillRect(0, 0, c2.width, c2.height);
          g.drawImage(canvas, 0, 0);
          canvas = c2;
        }
        var done = function (blob) {
          resultBlob = blob;
          var ext = target === 'image/jpeg' ? 'jpg' : target === 'image/webp' ? 'webp' : target === 'image/bmp' ? 'bmp' : 'png';
          resultName = baseName(file.name) + '.' + ext;
          document.getElementById('image-format-converter-info').textContent =
            'Converted: ' + (file.type || 'image') + ' → ' + target + ' — ' + fmtBytes(blob.size) + '.';
          document.getElementById('image-format-converter-dl').disabled = false;
          ctx.toast(statusEl, 'Converted. Download the result below.', true);
        };
        if (target === 'image/bmp') {
          try { done(encodeBMP(canvas)); }
          catch (err) { ctx.toast(statusEl, 'BMP encoding failed: ' + err.message, false); }
        } else {
          canvasToBlob(canvas, target, quality).then(done).catch(function (err) { ctx.toast(statusEl, err.message, false); });
        }
      });
      document.getElementById('image-format-converter-dl').addEventListener('click', function () {
        if (resultBlob) ctx.downloadBlob(resultBlob, resultName);
      });
    }
  });

  /* ---------- 6. image-to-webp ---------- */
  FALPDF.register({
    slug: 'image-to-webp', name: 'Image to WebP', category: 'image',
    desc: 'Convert images to WebP',
    render: function (body, ctx) {
      body.innerHTML = privacyLine()
        + '<label>Choose an image <input type="file" id="image-to-webp-file" accept="image/*"></label>'
        + '<p><label>Quality: <input type="range" id="image-to-webp-quality" min="0.1" max="1" step="0.05" value="0.85"> <span id="image-to-webp-quality-val">0.85</span></label></p>'
        + '<p><button id="image-to-webp-go" type="button">Convert to WebP</button> '
        + '<button id="image-to-webp-dl" type="button" disabled>Download .webp</button></p>'
        + '<p id="image-to-webp-info" class="status"></p>'
        + '<img id="image-to-webp-preview" alt="WebP preview" style="display:none;max-width:100%;height:auto;border:1px solid #ccc;">'
        + statusHtml('image-to-webp-status');
      var img = null, file = null, resultBlob = null, resultName = 'converted.webp';
      var statusEl = document.getElementById('image-to-webp-status');
      var q = document.getElementById('image-to-webp-quality');
      q.addEventListener('input', function () {
        document.getElementById('image-to-webp-quality-val').textContent = Number(q.value).toFixed(2);
      });
      document.getElementById('image-to-webp-file').addEventListener('change', function (e) {
        file = e.target.files[0];
        resultBlob = null;
        document.getElementById('image-to-webp-dl').disabled = true;
        if (!file) return;
        loadImageFromFile(file).then(function (im) {
          img = im;
          previewImg(document.getElementById('image-to-webp-preview'), im);
          document.getElementById('image-to-webp-info').textContent =
            'Original: ' + fmtBytes(file.size) + ' — ' + im.naturalWidth + ' x ' + im.naturalHeight + ' px';
          ctx.toast(statusEl, 'Image loaded. Press Convert to WebP.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      document.getElementById('image-to-webp-go').addEventListener('click', function () {
        if (!img || !file) { ctx.toast(statusEl, 'Please choose an image first.', false); return; }
        var canvas = drawIntoCanvas(img, img.naturalWidth, img.naturalHeight);
        canvasToBlob(canvas, 'image/webp', parseFloat(q.value)).then(function (blob) {
          if (blob.type !== 'image/webp') {
            ctx.toast(statusEl, 'This browser did not produce a WebP file (it returned ' + (blob.type || 'an unknown type') + '). Try another browser.', false);
            return;
          }
          resultBlob = blob;
          resultName = baseName(file.name) + '.webp';
          var saved = file.size > 0 ? Math.round((1 - blob.size / file.size) * 100) : 0;
          document.getElementById('image-to-webp-info').textContent =
            'Original: ' + fmtBytes(file.size) + '  →  WebP: ' + fmtBytes(blob.size)
            + (saved >= 0 ? '  (' + saved + '% smaller)' : '  (' + Math.abs(saved) + '% larger)');
          document.getElementById('image-to-webp-preview').src = URL.createObjectURL(blob);
          document.getElementById('image-to-webp-dl').disabled = false;
          ctx.toast(statusEl, 'Converted to WebP. Download the result below.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      document.getElementById('image-to-webp-dl').addEventListener('click', function () {
        if (resultBlob) ctx.downloadBlob(resultBlob, resultName);
      });
    }
  });

  /* ---------- 7. webp-to-png ---------- */
  FALPDF.register({
    slug: 'webp-to-png', name: 'WebP to PNG', category: 'image',
    desc: 'Convert WebP images to PNG',
    render: function (body, ctx) {
      body.innerHTML = privacyLine()
        + '<label>Choose a WebP image <input type="file" id="webp-to-png-file" accept="image/webp,image/*"></label>'
        + '<p><button id="webp-to-png-go" type="button">Convert to PNG</button> '
        + '<button id="webp-to-png-dl" type="button" disabled>Download .png</button></p>'
        + '<p id="webp-to-png-info" class="status"></p>'
        + '<img id="webp-to-png-preview" alt="PNG preview" style="display:none;max-width:100%;height:auto;border:1px solid #ccc;">'
        + statusHtml('webp-to-png-status');
      var img = null, file = null, resultBlob = null, resultName = 'converted.png';
      var statusEl = document.getElementById('webp-to-png-status');
      document.getElementById('webp-to-png-file').addEventListener('change', function (e) {
        file = e.target.files[0];
        resultBlob = null;
        document.getElementById('webp-to-png-dl').disabled = true;
        if (!file) return;
        loadImageFromFile(file).then(function (im) {
          img = im;
          previewImg(document.getElementById('webp-to-png-preview'), im);
          document.getElementById('webp-to-png-info').textContent =
            'Loaded: ' + file.name + ' (' + (file.type || 'unknown type') + ', ' + fmtBytes(file.size) + ', ' + im.naturalWidth + ' x ' + im.naturalHeight + ' px)';
          if (file.type && file.type !== 'image/webp') {
            ctx.toast(statusEl, 'Note: this file is ' + file.type + ', not WebP — it will still be converted to PNG.', true);
          } else {
            ctx.toast(statusEl, 'WebP image loaded. Press Convert to PNG.', true);
          }
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      document.getElementById('webp-to-png-go').addEventListener('click', function () {
        if (!img || !file) { ctx.toast(statusEl, 'Please choose a WebP image first.', false); return; }
        var canvas = drawIntoCanvas(img, img.naturalWidth, img.naturalHeight);
        canvasToBlob(canvas, 'image/png').then(function (blob) {
          resultBlob = blob;
          resultName = baseName(file.name) + '.png';
          document.getElementById('webp-to-png-info').textContent =
            'Converted to PNG: ' + fmtBytes(blob.size) + ' — ' + img.naturalWidth + ' x ' + img.naturalHeight + ' px (transparency preserved).';
          document.getElementById('webp-to-png-preview').src = URL.createObjectURL(blob);
          document.getElementById('webp-to-png-dl').disabled = false;
          ctx.toast(statusEl, 'Converted to PNG. Download the result below.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      document.getElementById('webp-to-png-dl').addEventListener('click', function () {
        if (resultBlob) ctx.downloadBlob(resultBlob, resultName);
      });
    }
  });

  /* ---------- 8. screenshot-to-pdf ---------- */
  FALPDF.register({
    slug: 'screenshot-to-pdf', name: 'Screenshot to PDF', category: 'image',
    desc: 'Turn screenshots/images into a PDF',
    render: function (body, ctx) {
      body.innerHTML = privacyLine()
        + '<label>Choose screenshots / images (you can select several) <input type="file" id="screenshot-to-pdf-files" accept="image/*" multiple></label>'
        + '<p class="status">Each image becomes one page in the PDF, in the order listed below.</p>'
        + '<div id="screenshot-to-pdf-list"></div>'
        + '<p><button id="screenshot-to-pdf-go" type="button">Create PDF</button></p>'
        + '<p id="screenshot-to-pdf-info" class="status"></p>'
        + statusHtml('screenshot-to-pdf-status');
      var files = [];
      var statusEl = document.getElementById('screenshot-to-pdf-status');
      document.getElementById('screenshot-to-pdf-files').addEventListener('change', function (e) {
        files = Array.prototype.slice.call(e.target.files || []).filter(isImage);
        var list = document.getElementById('screenshot-to-pdf-list');
        var bad = (e.target.files || []).length - files.length;
        if (!files.length) {
          list.innerHTML = '';
          ctx.toast(statusEl, 'Please choose at least one image file.', false);
          return;
        }
        list.innerHTML = files.map(function (f, i) {
          return '<p>' + (i + 1) + '. ' + ctx.esc(f.name) + ' (' + fmtBytes(f.size) + ')</p>';
        }).join('');
        document.getElementById('screenshot-to-pdf-info').textContent = files.length + ' image(s) ready — each will be one PDF page.'
          + (bad ? ' (' + bad + ' non-image file(s) ignored.)' : '');
        ctx.toast(statusEl, files.length + ' image(s) selected. Press Create PDF.', true);
      });
      document.getElementById('screenshot-to-pdf-go').addEventListener('click', function () {
        if (!files.length) { ctx.toast(statusEl, 'Please choose at least one image first.', false); return; }
        ctx.toast(statusEl, 'Loading jsPDF library…', true);
        ctx.loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js').then(function () {
          if (!window.jspdf || !window.jspdf.jsPDF) throw new Error('jsPDF loaded but did not expose window.jspdf.jsPDF.');
          var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
          var pageW = 210, pageH = 297, margin = 10;
          var maxW = pageW - margin * 2, maxH = pageH - margin * 2;
          var chain = Promise.resolve();
          files.forEach(function (f, idx) {
            chain = chain.then(function () {
              return loadImageFromFile(f).then(function (im) {
                var canvas = drawIntoCanvas(im, im.naturalWidth, im.naturalHeight);
                var dataUrl = canvas.toDataURL('image/jpeg', 0.92);
                // Convert px to mm at 96 dpi, then fit inside the page.
                var wMm = im.naturalWidth * 25.4 / 96;
                var hMm = im.naturalHeight * 25.4 / 96;
                var fit = Math.min(maxW / wMm, maxH / hMm, 1);
                wMm *= fit; hMm *= fit;
                if (idx > 0) doc.addPage('a4', 'portrait');
                doc.addImage(dataUrl, 'JPEG', (pageW - wMm) / 2, (pageH - hMm) / 2, wMm, hMm);
                document.getElementById('screenshot-to-pdf-info').textContent =
                  'Added page ' + (idx + 1) + ' of ' + files.length + ': ' + f.name;
              });
            });
          });
          return chain.then(function () {
            var blob = doc.output('blob');
            ctx.downloadBlob(blob, 'screenshots.pdf');
            document.getElementById('screenshot-to-pdf-info').textContent =
              'PDF created: ' + files.length + ' page(s), ' + fmtBytes(blob.size) + ' — ready as screenshots.pdf.';
            ctx.toast(statusEl, 'PDF is ready — rename it below and click Download.', true);
          });
        }).catch(function (err) {
          ctx.toast(statusEl, 'Could not create the PDF: ' + (err && err.message ? err.message : 'jsPDF failed to load (you may be offline).') + ' No file was produced.', false);
        });
      });
    }
  });

  /* ---------- 9. image-color-picker ---------- */
  FALPDF.register({
    slug: 'image-color-picker', name: 'Image Color Picker', category: 'image',
    desc: 'Pick colours from any image',
    render: function (body, ctx) {
      body.innerHTML = privacyLine()
        + '<label>Choose an image <input type="file" id="image-color-picker-file" accept="image/*"></label>'
        + '<p class="status">Click anywhere on the image to read that pixel\u2019s colour.</p>'
        + '<canvas id="image-color-picker-canvas" style="display:none;max-width:100%;border:1px solid #999;cursor:crosshair;"></canvas>'
        + '<p><span id="image-color-picker-swatch" style="display:inline-block;width:48px;height:48px;border:1px solid #999;vertical-align:middle;background:#ffffff;"></span> '
        + '<strong id="image-color-picker-hex">#FFFFFF</strong> <span id="image-color-picker-rgb">rgb(255, 255, 255)</span> '
        + '<span id="image-color-picker-pos"></span></p>'
        + '<p><button id="image-color-picker-copy-hex" type="button">Copy HEX</button> '
        + '<button id="image-color-picker-copy-rgb" type="button">Copy RGB</button></p>'
        + '<h3>Last 5 picked colours</h3><div id="image-color-picker-history"><p class="status">No colours picked yet.</p></div>'
        + statusHtml('image-color-picker-status');
      var img = null;
      var current = { hex: '#FFFFFF', rgb: 'rgb(255, 255, 255)' };
      var history = [];
      var statusEl = document.getElementById('image-color-picker-status');
      var canvas = document.getElementById('image-color-picker-canvas');
      var g = canvas.getContext('2d');
      function toHex(v) { var h = v.toString(16); return h.length === 1 ? '0' + h : h; }
      function copyText(text, label) {
        function done() { ctx.toast(statusEl, label + ' copied: ' + text, true); }
        function fallback() {
          var ta = document.createElement('textarea');
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); done(); }
          catch (e) { ctx.toast(statusEl, 'Copy failed — here is the value: ' + text, false); }
          ta.remove();
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(fallback);
        } else fallback();
      }
      function renderHistory() {
        var box = document.getElementById('image-color-picker-history');
        if (!history.length) { box.innerHTML = '<p class="status">No colours picked yet.</p>'; return; }
        box.innerHTML = history.map(function (c, i) {
          return '<p><button type="button" data-i="' + i + '" style="background:' + c.hex + ';width:28px;height:28px;border:1px solid #999;vertical-align:middle;cursor:pointer;" title="Click to copy ' + c.hex + '"></button> '
            + '<strong>' + c.hex + '</strong> ' + c.rgb + '</p>';
        }).join('');
        box.querySelectorAll('button[data-i]').forEach(function (b) {
          b.addEventListener('click', function () {
            var c = history[parseInt(b.getAttribute('data-i'), 10)];
            if (c) copyText(c.hex, 'HEX');
          });
        });
      }
      function setCurrent(r, gg, b, x, y) {
        current.hex = ('#' + toHex(r) + toHex(gg) + toHex(b)).toUpperCase();
        current.rgb = 'rgb(' + r + ', ' + gg + ', ' + b + ')';
        document.getElementById('image-color-picker-swatch').style.background = current.hex;
        document.getElementById('image-color-picker-hex').textContent = current.hex;
        document.getElementById('image-color-picker-rgb').textContent = current.rgb;
        document.getElementById('image-color-picker-pos').textContent = x != null ? 'at (' + x + ', ' + y + ')' : '';
        history.unshift({ hex: current.hex, rgb: current.rgb });
        history = history.slice(0, 5);
        renderHistory();
        ctx.toast(statusEl, 'Picked ' + current.hex + ' ' + current.rgb + '.', true);
      }
      document.getElementById('image-color-picker-file').addEventListener('change', function (e) {
        var file = e.target.files[0];
        if (!file) return;
        loadImageFromFile(file).then(function (im) {
          img = im;
          var scale = Math.min(1, 800 / im.naturalWidth);
          canvas.width = Math.round(im.naturalWidth * scale);
          canvas.height = Math.round(im.naturalHeight * scale);
          canvas.style.display = 'block';
          g.drawImage(im, 0, 0, canvas.width, canvas.height);
          ctx.toast(statusEl, 'Image loaded (' + im.naturalWidth + ' x ' + im.naturalHeight + ' px). Click the image to pick a colour.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      canvas.addEventListener('click', function (e) {
        if (!img) { ctx.toast(statusEl, 'Please choose an image first.', false); return; }
        var r = canvas.getBoundingClientRect();
        var x = Math.floor((e.clientX - r.left) * canvas.width / r.width);
        var y = Math.floor((e.clientY - r.top) * canvas.height / r.height);
        x = Math.max(0, Math.min(x, canvas.width - 1));
        y = Math.max(0, Math.min(y, canvas.height - 1));
        var d = g.getImageData(x, y, 1, 1).data;
        setCurrent(d[0], d[1], d[2], Math.round(x / canvas.width * img.naturalWidth), Math.round(y / canvas.height * img.naturalHeight));
      });
      document.getElementById('image-color-picker-copy-hex').addEventListener('click', function () { copyText(current.hex, 'HEX'); });
      document.getElementById('image-color-picker-copy-rgb').addEventListener('click', function () { copyText(current.rgb, 'RGB'); });
    }
  });

  /* ---------- 10. social-media-image-resizer ---------- */
  FALPDF.register({
    slug: 'social-media-image-resizer', name: 'Social Media Image Resizer', category: 'image',
    desc: 'Resize images for Instagram, Facebook, X, YouTube',
    render: function (body, ctx) {
      var PRESETS = [
        { label: 'Instagram Post — 1080 x 1080', w: 1080, h: 1080 },
        { label: 'Instagram Story — 1080 x 1920', w: 1080, h: 1920 },
        { label: 'Facebook Post — 1200 x 630', w: 1200, h: 630 },
        { label: 'X Post — 1600 x 900', w: 1600, h: 900 },
        { label: 'YouTube Thumbnail — 1280 x 720', w: 1280, h: 720 },
        { label: 'LinkedIn Post — 1200 x 627', w: 1200, h: 627 }
      ];
      body.innerHTML = privacyLine()
        + '<label>Choose an image <input type="file" id="social-media-image-resizer-file" accept="image/*"></label>'
        + '<p><label>Preset: <select id="social-media-image-resizer-preset">'
        + PRESETS.map(function (p, i) { return '<option value="' + i + '">' + p.label + '</option>'; }).join('')
        + '</select></label></p>'
        + '<p><label>Fit: <select id="social-media-image-resizer-fit">'
        + '<option value="cover">Cover — fill the frame, crop the edges</option>'
        + '<option value="contain">Contain — fit the whole image, fill the rest with a colour</option>'
        + '</select></label> '
        + '<label>Background colour (contain mode): <input type="color" id="social-media-image-resizer-bg" value="#000000"></label></p>'
        + '<p><button id="social-media-image-resizer-go" type="button">Resize image</button> '
        + '<button id="social-media-image-resizer-dl" type="button" disabled>Download resized image</button></p>'
        + '<p id="social-media-image-resizer-info" class="status"></p>'
        + '<canvas id="social-media-image-resizer-out" style="display:none;max-width:100%;border:1px solid #999;"></canvas>'
        + statusHtml('social-media-image-resizer-status');
      var img = null, file = null, resultBlob = null, resultName = 'social.png';
      var statusEl = document.getElementById('social-media-image-resizer-status');
      document.getElementById('social-media-image-resizer-file').addEventListener('change', function (e) {
        file = e.target.files[0];
        resultBlob = null;
        document.getElementById('social-media-image-resizer-dl').disabled = true;
        document.getElementById('social-media-image-resizer-out').style.display = 'none';
        if (!file) return;
        loadImageFromFile(file).then(function (im) {
          img = im;
          ctx.toast(statusEl, 'Image loaded (' + im.naturalWidth + ' x ' + im.naturalHeight + ' px). Pick a preset and press Resize image.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      document.getElementById('social-media-image-resizer-go').addEventListener('click', function () {
        if (!img || !file) { ctx.toast(statusEl, 'Please choose an image first.', false); return; }
        var preset = PRESETS[parseInt(document.getElementById('social-media-image-resizer-preset').value, 10)];
        var fit = document.getElementById('social-media-image-resizer-fit').value;
        var bg = document.getElementById('social-media-image-resizer-bg').value;
        var out = document.getElementById('social-media-image-resizer-out');
        out.width = preset.w; out.height = preset.h;
        var g2 = out.getContext('2d');
        if (fit === 'cover') {
          var s = Math.max(preset.w / img.naturalWidth, preset.h / img.naturalHeight);
          var dw = img.naturalWidth * s, dh = img.naturalHeight * s;
          g2.drawImage(img, (preset.w - dw) / 2, (preset.h - dh) / 2, dw, dh);
        } else {
          g2.fillStyle = bg; g2.fillRect(0, 0, preset.w, preset.h);
          var s2 = Math.min(preset.w / img.naturalWidth, preset.h / img.naturalHeight);
          var dw2 = img.naturalWidth * s2, dh2 = img.naturalHeight * s2;
          g2.drawImage(img, (preset.w - dw2) / 2, (preset.h - dh2) / 2, dw2, dh2);
        }
        out.style.display = 'block';
        canvasToBlob(out, 'image/png').then(function (blob) {
          resultBlob = blob;
          resultName = baseName(file.name) + '-' + preset.w + 'x' + preset.h + '.png';
          document.getElementById('social-media-image-resizer-info').textContent =
            'Resized for ' + preset.label + ' (' + fit + ' mode) — ' + fmtBytes(blob.size) + ' (PNG).';
          document.getElementById('social-media-image-resizer-dl').disabled = false;
          ctx.toast(statusEl, 'Resized. Download the result below.', true);
        }).catch(function (err) { ctx.toast(statusEl, err.message, false); });
      });
      document.getElementById('social-media-image-resizer-dl').addEventListener('click', function () {
        if (resultBlob) ctx.downloadBlob(resultBlob, resultName);
      });
    }
  });
})();
