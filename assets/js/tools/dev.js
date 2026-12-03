// FalPDF — Developer & Internet tools (category: dev)
// All processing happens in the browser. No API keys. No data leaves the device.
// Registered via window.FALPDF.register({slug, name, category, desc, render}).
(function () {
  'use strict';

  // ---------- shared helpers ----------
  function $(id) { return document.getElementById(id); }

  function copyText(text, statusEl, ctx, okMsg) {
    if (!text) { ctx.toast(statusEl, 'Nothing to copy yet.', false); return; }
    function done() { ctx.toast(statusEl, okMsg || 'Copied to clipboard.', true); }
    function fail() { ctx.toast(statusEl, 'Copy failed — select the text and copy it manually.', false); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done, fail); });
    } else { fallbackCopy(text, done, fail); }
  }
  function fallbackCopy(text, done, fail) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      if (ok) done(); else fail();
    } catch (e) { fail(); }
  }

  function download(ctx, statusEl, text, name, type, emptyMsg) {
    if (!text) { ctx.toast(statusEl, emptyMsg || 'Nothing to download yet.', false); return; }
    ctx.downloadText(text, name, type || 'text/plain');
    ctx.toast(statusEl, 'File is ready to download: ' + name + ' — rename it below and click Download.', true);
  }

  // ---------- 1. JSON Formatter ----------
  FALPDF.register({
    slug: 'json-formatter', name: 'JSON Formatter', category: 'dev',
    desc: 'Format and beautify JSON',
    render: function (body, ctx) {
      body.innerHTML =
        '<label for="json-formatter-input">Paste JSON</label>' +
        '<textarea id="json-formatter-input" rows="10" style="width:100%" placeholder=\'{"name":"FalPDF","tools":50}\'></textarea>' +
        '<div style="margin:8px 0"><label for="json-formatter-indent">Indent: </label>' +
        '<select id="json-formatter-indent"><option value="2">2 spaces</option><option value="4">4 spaces</option><option value="tab">Tab</option></select> ' +
        '<button id="json-formatter-format" type="button">Format</button> ' +
        '<button id="json-formatter-minify" type="button">Minify</button> ' +
        '<button id="json-formatter-copy" type="button">Copy</button> ' +
        '<button id="json-formatter-download" type="button">Download .json</button></div>' +
        '<label for="json-formatter-output">Formatted JSON</label>' +
        '<textarea id="json-formatter-output" rows="10" style="width:100%" readonly placeholder="Formatted JSON will appear here."></textarea>' +
        '<p class="status" id="json-formatter-status" role="status"></p>';
      var st = $('json-formatter-status');
      function parseInput() {
        var raw = $('json-formatter-input').value;
        if (!raw.trim()) { ctx.toast(st, 'Paste some JSON first.', false); return null; }
        try { return JSON.parse(raw); }
        catch (e) { ctx.toast(st, 'Invalid JSON: ' + e.message, false); return null; }
      }
      $('json-formatter-format').addEventListener('click', function () {
        var obj = parseInput(); if (obj === null) return;
        var ind = $('json-formatter-indent').value;
        $('json-formatter-output').value = JSON.stringify(obj, null, ind === 'tab' ? '\t' : parseInt(ind, 10));
        ctx.toast(st, 'JSON formatted.', true);
      });
      $('json-formatter-minify').addEventListener('click', function () {
        var obj = parseInput(); if (obj === null) return;
        $('json-formatter-output').value = JSON.stringify(obj);
        ctx.toast(st, 'JSON minified.', true);
      });
      $('json-formatter-copy').addEventListener('click', function () {
        copyText($('json-formatter-output').value, st, ctx, 'Formatted JSON copied.');
      });
      $('json-formatter-download').addEventListener('click', function () {
        download(ctx, st, $('json-formatter-output').value, 'formatted.json', 'application/json', 'Format or minify some JSON first.');
      });
    }
  });

  // ---------- 2. JSON Validator ----------
  FALPDF.register({
    slug: 'json-validator', name: 'JSON Validator', category: 'dev',
    desc: 'Check if JSON is valid',
    render: function (body, ctx) {
      body.innerHTML =
        '<label for="json-validator-input">Paste JSON to check</label>' +
        '<textarea id="json-validator-input" rows="10" style="width:100%" placeholder=\'{"ok":true}\'></textarea>' +
        '<div style="margin:8px 0"><button id="json-validator-check" type="button">Validate</button> ' +
        '<button id="json-validator-sample" type="button">Load sample valid JSON</button> ' +
        '<button id="json-validator-clear" type="button">Clear</button></div>' +
        '<div id="json-validator-result" aria-live="polite"></div>' +
        '<p class="status" id="json-validator-status" role="status"></p>';
      var st = $('json-validator-status');
      $('json-validator-check').addEventListener('click', function () {
        var raw = $('json-validator-input').value;
        var res = $('json-validator-result');
        if (!raw.trim()) { ctx.toast(st, 'Paste some JSON first.', false); res.innerHTML = ''; return; }
        try {
          JSON.parse(raw);
          res.innerHTML = '<p><strong>Valid JSON.</strong> The text parses cleanly.</p>';
          ctx.toast(st, 'Valid JSON.', true);
        } catch (e) {
          var msg = e.message || String(e);
          var detail = '';
          var m = msg.match(/position (\d+)/);
          if (m) {
            var pos = parseInt(m[1], 10);
            var before = raw.slice(0, pos);
            var line = before.split('\n').length;
            var col = pos - before.lastIndexOf('\n');
            detail = '<p>Position: character ' + pos + ' (line ' + line + ', column ' + col + ').</p>';
          }
          res.innerHTML = '<p><strong>Invalid JSON.</strong></p><p>' + ctx.esc(msg) + '</p>' + detail;
          ctx.toast(st, 'Invalid JSON: ' + msg, false);
        }
      });
      $('json-validator-sample').addEventListener('click', function () {
        $('json-validator-input').value = '{\n  "name": "FalPDF",\n  "tools": 50,\n  "free": true,\n  "categories": ["pdf", "image", "dev"]\n}';
        ctx.toast(st, 'Sample valid JSON loaded — click Validate to check it.', true);
      });
      $('json-validator-clear').addEventListener('click', function () {
        $('json-validator-input').value = ''; $('json-validator-result').innerHTML = '';
        ctx.toast(st, 'Cleared.', true);
      });
    }
  });

  // ---------- 3. Base64 Encoder / Decoder ----------
  function b64EncodeUnicode(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function b64DecodeUnicode(b64) {
    var bin = atob(b64.replace(/\s+/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  FALPDF.register({
    slug: 'base64-encoder-decoder', name: 'Base64 Encoder / Decoder', category: 'dev',
    desc: 'Encode and decode Base64',
    render: function (body, ctx) {
      body.innerHTML =
        '<label for="base64-encoder-decoder-input">Text or Base64</label>' +
        '<textarea id="base64-encoder-decoder-input" rows="6" style="width:100%" placeholder="Type text to encode, or Base64 to decode. Unicode (e.g. اردو, emoji) is supported."></textarea>' +
        '<div style="margin:8px 0"><button id="base64-encoder-decoder-encode" type="button">Encode</button> ' +
        '<button id="base64-encoder-decoder-decode" type="button">Decode</button> ' +
        '<button id="base64-encoder-decoder-copy" type="button">Copy result</button> ' +
        '<button id="base64-encoder-decoder-download" type="button">Download .txt</button></div>' +
        '<label for="base64-encoder-decoder-output">Result</label>' +
        '<textarea id="base64-encoder-decoder-output" rows="6" style="width:100%" readonly placeholder="Result will appear here."></textarea>' +
        '<p class="status" id="base64-encoder-decoder-status" role="status"></p>';
      var st = $('base64-encoder-decoder-status');
      $('base64-encoder-decoder-encode').addEventListener('click', function () {
        var v = $('base64-encoder-decoder-input').value;
        if (!v) { ctx.toast(st, 'Type something to encode first.', false); return; }
        try { $('base64-encoder-decoder-output').value = b64EncodeUnicode(v); ctx.toast(st, 'Encoded to Base64.', true); }
        catch (e) { ctx.toast(st, 'Encoding failed: ' + e.message, false); }
      });
      $('base64-encoder-decoder-decode').addEventListener('click', function () {
        var v = $('base64-encoder-decoder-input').value.trim();
        if (!v) { ctx.toast(st, 'Paste Base64 to decode first.', false); return; }
        try { $('base64-encoder-decoder-output').value = b64DecodeUnicode(v); ctx.toast(st, 'Decoded from Base64.', true); }
        catch (e) { ctx.toast(st, 'Invalid Base64: ' + e.message, false); }
      });
      $('base64-encoder-decoder-copy').addEventListener('click', function () {
        copyText($('base64-encoder-decoder-output').value, st, ctx, 'Result copied.');
      });
      $('base64-encoder-decoder-download').addEventListener('click', function () {
        download(ctx, st, $('base64-encoder-decoder-output').value, 'base64-result.txt', 'text/plain', 'Encode or decode something first.');
      });
    }
  });

  // ---------- 4. URL Encoder / Decoder ----------
  FALPDF.register({
    slug: 'url-encoder-decoder', name: 'URL Encoder / Decoder', category: 'dev',
    desc: 'Encode and decode URLs',
    render: function (body, ctx) {
      body.innerHTML =
        '<label for="url-encoder-decoder-input">Text or URL</label>' +
        '<textarea id="url-encoder-decoder-input" rows="4" style="width:100%" placeholder="https://example.com/search?q=hello world&lang=en"></textarea>' +
        '<div style="margin:8px 0"><button id="url-encoder-decoder-encode" type="button">Encode (encodeURIComponent)</button> ' +
        '<button id="url-encoder-decoder-decode" type="button">Decode</button> ' +
        '<button id="url-encoder-decoder-encode-full" type="button">Encode full URL (encodeURI)</button> ' +
        '<button id="url-encoder-decoder-copy" type="button">Copy result</button></div>' +
        '<label for="url-encoder-decoder-output">Result</label>' +
        '<textarea id="url-encoder-decoder-output" rows="4" style="width:100%" readonly placeholder="Result will appear here."></textarea>' +
        '<p class="status" id="url-encoder-decoder-status" role="status"></p>';
      var st = $('url-encoder-decoder-status');
      function run(fn, label) {
        var v = $('url-encoder-decoder-input').value;
        if (!v) { ctx.toast(st, 'Type a URL or some text first.', false); return; }
        try { $('url-encoder-decoder-output').value = fn(v); ctx.toast(st, label + ' done.', true); }
        catch (e) { ctx.toast(st, 'Could not ' + label.toLowerCase() + ': ' + e.message, false); }
      }
      $('url-encoder-decoder-encode').addEventListener('click', function () { run(encodeURIComponent, 'Encoded'); });
      $('url-encoder-decoder-decode').addEventListener('click', function () { run(decodeURIComponent, 'Decoded'); });
      $('url-encoder-decoder-encode-full').addEventListener('click', function () { run(encodeURI, 'Full URL encoded'); });
      $('url-encoder-decoder-copy').addEventListener('click', function () {
        copyText($('url-encoder-decoder-output').value, st, ctx, 'Result copied.');
      });
    }
  });

  // ---------- 5. QR Code Generator ----------
  FALPDF.register({
    slug: 'qr-code-generator', name: 'QR Code Generator', category: 'dev',
    desc: 'Create QR codes for text or links',
    render: function (body, ctx) {
      body.innerHTML =
        '<label for="qr-code-generator-input">Text or link</label>' +
        '<input id="qr-code-generator-input" type="text" style="width:100%" placeholder="https://falpdf.com" value="https://falpdf.com">' +
        '<div style="margin:8px 0"><label for="qr-code-generator-size">Size: </label>' +
        '<select id="qr-code-generator-size"><option value="200">200 × 200</option><option value="300" selected>300 × 300</option><option value="400">400 × 400</option></select> ' +
        '<label for="qr-code-generator-dark">Dark: </label><input id="qr-code-generator-dark" type="color" value="#000000"> ' +
        '<label for="qr-code-generator-light">Light: </label><input id="qr-code-generator-light" type="color" value="#ffffff"> ' +
        '<button id="qr-code-generator-generate" type="button">Generate QR code</button> ' +
        '<button id="qr-code-generator-download" type="button">Download PNG</button></div>' +
        '<div id="qr-code-generator-output" style="margin:12px 0"></div>' +
        '<p class="status" id="qr-code-generator-status" role="status"></p>';
      var st = $('qr-code-generator-status');
      $('qr-code-generator-generate').addEventListener('click', function () {
        var text = $('qr-code-generator-input').value.trim();
        if (!text) { ctx.toast(st, 'Type some text or a link first.', false); return; }
        var size = parseInt($('qr-code-generator-size').value, 10);
        ctx.toast(st, 'Loading QR library…');
        ctx.loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js').then(function () {
          if (typeof QRCode === 'undefined') { ctx.toast(st, 'QR library failed to load — check your connection and try again.', false); return; }
          var out = $('qr-code-generator-output');
          out.innerHTML = '';
          new QRCode(out, {
            text: text, width: size, height: size,
            colorDark: $('qr-code-generator-dark').value,
            colorLight: $('qr-code-generator-light').value,
            correctLevel: QRCode.CorrectLevel.M
          });
          ctx.toast(st, 'QR code generated.', true);
        }).catch(function () {
          ctx.toast(st, 'Could not load the QR library (CDN offline or blocked). Check your connection and try again.', false);
        });
      });
      $('qr-code-generator-download').addEventListener('click', function () {
        var out = $('qr-code-generator-output');
        var canvas = out.querySelector('canvas');
        var img = out.querySelector('img');
        function offer(blob) {
          ctx.downloadBlob(blob, 'qr-code.png');
          ctx.toast(st, 'QR code is ready — rename it below and click Download.', true);
        }
        if (canvas && canvas.toBlob) { canvas.toBlob(function (b) { b ? offer(b) : ctx.toast(st, 'Could not create the QR image.', false); }, 'image/png'); return; }
        var dataUrl = null;
        if (canvas) { try { dataUrl = canvas.toDataURL('image/png'); } catch (e) { /* fall through */ } }
        if (!dataUrl && img && img.src) dataUrl = img.src;
        if (!dataUrl) { ctx.toast(st, 'Generate a QR code first.', false); return; }
        fetch(dataUrl).then(function (r) { return r.blob(); }).then(offer, function () { ctx.toast(st, 'Could not create the QR image.', false); });
      });
    }
  });

  // ---------- 6. QR Code Scanner ----------
  FALPDF.register({
    slug: 'qr-code-scanner', name: 'QR Code Scanner', category: 'dev',
    desc: 'Scan QR codes from camera or image',
    render: function (body, ctx) {
      body.innerHTML =
        '<p><strong>Upload an image:</strong></p>' +
        '<input id="qr-code-scanner-file" type="file" accept="image/*">' +
        '<p style="margin-top:12px"><strong>Or use your camera:</strong></p>' +
        '<div style="margin:8px 0"><button id="qr-code-scanner-start" type="button">Start camera</button> ' +
        '<button id="qr-code-scanner-stop" type="button" disabled>Stop camera</button></div>' +
        '<video id="qr-code-scanner-video" playsinline muted style="max-width:100%;display:none;background:#000"></video>' +
        '<canvas id="qr-code-scanner-canvas" style="display:none"></canvas>' +
        '<div style="margin:8px 0"><button id="qr-code-scanner-copy" type="button">Copy decoded text</button></div>' +
        '<label for="qr-code-scanner-result">Decoded text</label>' +
        '<textarea id="qr-code-scanner-result" rows="4" style="width:100%" readonly placeholder="Decoded QR content will appear here."></textarea>' +
        '<p class="status" id="qr-code-scanner-status" role="status"></p>';
      var st = $('qr-code-scanner-status');
      var stream = null, rafId = null, scanning = false;

      function ensureJsQR() {
        return ctx.loadScript('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js').then(function () {
          if (typeof jsQR === 'undefined') throw new Error('jsQR did not load');
        });
      }
      function decodeFromCanvas(canvas) {
        var c = canvas.getContext('2d');
        var data = c.getImageData(0, 0, canvas.width, canvas.height);
        var code = jsQR(data.data, data.width, data.height);
        if (code && code.data) {
          $('qr-code-scanner-result').value = code.data;
          ctx.toast(st, 'QR code decoded.', true);
          return true;
        }
        return false;
      }
      function stopCamera() {
        scanning = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
        var v = $('qr-code-scanner-video'); v.pause(); v.style.display = 'none'; v.srcObject = null;
        $('qr-code-scanner-start').disabled = false;
        $('qr-code-scanner-stop').disabled = true;
      }

      $('qr-code-scanner-file').addEventListener('change', function () {
        var file = this.files && this.files[0];
        if (!file) return;
        ctx.toast(st, 'Loading QR decoder…');
        ensureJsQR().then(function () {
          var reader = new FileReader();
          reader.onload = function () {
            var img = new Image();
            img.onload = function () {
              var canvas = $('qr-code-scanner-canvas');
              canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
              canvas.getContext('2d').drawImage(img, 0, 0);
              if (!decodeFromCanvas(canvas)) ctx.toast(st, 'No QR code found in that image.', false);
            };
            img.onerror = function () { ctx.toast(st, 'Could not read that image file.', false); };
            img.src = reader.result;
          };
          reader.onerror = function () { ctx.toast(st, 'Could not read that file.', false); };
          reader.readAsDataURL(file);
        }).catch(function () {
          ctx.toast(st, 'Could not load the QR decoder (CDN offline or blocked). Check your connection and try again.', false);
        });
      });

      $('qr-code-scanner-start').addEventListener('click', function () {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          ctx.toast(st, 'Camera is not supported in this browser.', false); return;
        }
        ctx.toast(st, 'Loading QR decoder…');
        ensureJsQR().then(function () {
          return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        }).then(function (s) {
          stream = s;
          var v = $('qr-code-scanner-video');
          v.srcObject = s; v.style.display = 'block'; v.play();
          $('qr-code-scanner-start').disabled = true;
          $('qr-code-scanner-stop').disabled = false;
          scanning = true;
          ctx.toast(st, 'Camera on — point it at a QR code.', true);
          var canvas = $('qr-code-scanner-canvas');
          var c = canvas.getContext('2d');
          (function tick() {
            if (!scanning) return;
            if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
              canvas.width = v.videoWidth; canvas.height = v.videoHeight;
              c.drawImage(v, 0, 0, canvas.width, canvas.height);
              if (decodeFromCanvas(canvas)) { stopCamera(); return; }
            }
            rafId = requestAnimationFrame(tick);
          })();
        }).catch(function (err) {
          var msg = (err && err.name === 'NotAllowedError')
            ? 'Camera access was denied. Allow camera permission in your browser and try again.'
            : (err && err.name === 'NotFoundError')
              ? 'No camera was found on this device.'
              : 'Could not start the camera or load the decoder: ' + (err && err.message ? err.message : String(err));
          ctx.toast(st, msg, false);
        });
      });
      $('qr-code-scanner-stop').addEventListener('click', function () {
        stopCamera(); ctx.toast(st, 'Camera stopped.', true);
      });
      $('qr-code-scanner-copy').addEventListener('click', function () {
        copyText($('qr-code-scanner-result').value, st, ctx, 'Decoded text copied.');
      });
    }
  });

  // ---------- 7. Password Generator ----------
  FALPDF.register({
    slug: 'password-generator', name: 'Password Generator', category: 'dev',
    desc: 'Generate strong random passwords',
    render: function (body, ctx) {
      body.innerHTML =
        '<label for="password-generator-length">Length: <span id="password-generator-length-val">16</span></label>' +
        '<input id="password-generator-length" type="range" min="8" max="64" value="16" style="width:100%">' +
        '<div style="margin:8px 0">' +
        '<label><input id="password-generator-upper" type="checkbox" checked> Uppercase (A–Z)</label><br>' +
        '<label><input id="password-generator-lower" type="checkbox" checked> Lowercase (a–z)</label><br>' +
        '<label><input id="password-generator-numbers" type="checkbox" checked> Numbers (0–9)</label><br>' +
        '<label><input id="password-generator-symbols" type="checkbox" checked> Symbols (!@#$…)</label><br>' +
        '<label><input id="password-generator-no-ambiguous" type="checkbox"> Exclude ambiguous characters (I, l, 1, O, 0)</label>' +
        '</div>' +
        '<div style="margin:8px 0"><button id="password-generator-generate" type="button">Generate password</button> ' +
        '<button id="password-generator-generate5" type="button">Generate 5 at once</button> ' +
        '<button id="password-generator-copy" type="button">Copy</button></div>' +
        '<label for="password-generator-output">Password(s)</label>' +
        '<textarea id="password-generator-output" rows="6" style="width:100%" readonly placeholder="Your password will appear here."></textarea>' +
        '<div id="password-generator-strength" style="margin:8px 0"><div id="password-generator-strength-bar" style="height:10px;width:0%;background:#2e7d32"></div>' +
        '<p id="password-generator-strength-label">Strength: —</p></div>' +
        '<p class="status" id="password-generator-status" role="status"></p>';
      var st = $('password-generator-status');
      $('password-generator-length').addEventListener('input', function () {
        $('password-generator-length-val').textContent = this.value;
      });
      function randomIndex(n) {
        // Unbiased index via crypto.getRandomValues with rejection sampling.
        var arr = new Uint32Array(1);
        var limit = Math.floor(4294967296 / n) * n;
        var x;
        do { window.crypto.getRandomValues(arr); x = arr[0]; } while (x >= limit);
        return x % n;
      }
      function buildPassword(len) {
        var upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lower = 'abcdefghijklmnopqrstuvwxyz',
            nums = '0123456789', syms = '!@#$%^&*()-_=+[]{};:,.<>?/~';
        if ($('password-generator-no-ambiguous').checked) {
          upper = upper.replace(/[IO]/g, ''); lower = lower.replace(/l/g, '');
          nums = nums.replace(/[01]/g, '');
        }
        var pool = '', required = [];
        if ($('password-generator-upper').checked) { pool += upper; required.push(upper); }
        if ($('password-generator-lower').checked) { pool += lower; required.push(lower); }
        if ($('password-generator-numbers').checked) { pool += nums; required.push(nums); }
        if ($('password-generator-symbols').checked) { pool += syms; required.push(syms); }
        if (!pool) return null;
        var chars = [];
        for (var i = 0; i < required.length; i++) chars.push(required[i][randomIndex(required[i].length)]);
        while (chars.length < len) chars.push(pool[randomIndex(pool.length)]);
        // Fisher–Yates shuffle with crypto randomness.
        for (var j = chars.length - 1; j > 0; j--) {
          var k = randomIndex(j + 1);
          var tmp = chars[j]; chars[j] = chars[k]; chars[k] = tmp;
        }
        return chars.join('');
      }
      function strength(len, types) {
        var score = Math.min(100, Math.round(len * 1.2 + types * 12));
        var label = score < 35 ? 'Weak' : score < 60 ? 'Fair' : score < 80 ? 'Strong' : 'Very strong';
        $('password-generator-strength-bar').style.width = score + '%';
        $('password-generator-strength-bar').style.background = score < 35 ? '#c62828' : score < 60 ? '#ef6c00' : score < 80 ? '#f9a825' : '#2e7d32';
        $('password-generator-strength-label').textContent = 'Strength: ' + label + ' (' + score + '/100)';
      }
      function generate(count) {
        if (!window.crypto || !window.crypto.getRandomValues) {
          ctx.toast(st, 'Secure random generation is not available in this browser.', false); return;
        }
        var len = parseInt($('password-generator-length').value, 10);
        var types = ['upper', 'lower', 'numbers', 'symbols'].filter(function (t) { return $('password-generator-' + t).checked; }).length;
        if (types === 0) { ctx.toast(st, 'Tick at least one character type (uppercase, lowercase, numbers or symbols).', false); return; }
        var out = [];
        for (var i = 0; i < count; i++) out.push(buildPassword(len));
        $('password-generator-output').value = out.join('\n');
        strength(len, types);
        ctx.toast(st, count === 1 ? 'Password generated.' : count + ' passwords generated.', true);
      }
      $('password-generator-generate').addEventListener('click', function () { generate(1); });
      $('password-generator-generate5').addEventListener('click', function () { generate(5); });
      $('password-generator-copy').addEventListener('click', function () {
        copyText($('password-generator-output').value, st, ctx, 'Password copied.');
      });
    }
  });

  // ---------- 8. UUID Generator ----------
  function uuidV4Fallback() {
    var bytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (var i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant
    function hex(n) { return ('0' + n.toString(16)).slice(-2); }
    var h = []; for (var i = 0; i < 16; i++) h.push(hex(bytes[i]));
    return h[0] + h[1] + h[2] + h[3] + '-' + h[4] + h[5] + '-' + h[6] + h[7] + '-' + h[8] + h[9] + '-' + h[10] + h[11] + h[12] + h[13] + h[14] + h[15];
  }
  FALPDF.register({
    slug: 'uuid-generator', name: 'UUID Generator', category: 'dev',
    desc: 'Generate UUIDs (v4)',
    render: function (body, ctx) {
      body.innerHTML =
        '<div style="margin:8px 0"><label for="uuid-generator-count">How many? </label>' +
        '<select id="uuid-generator-count"><option value="1">1</option><option value="5" selected>5</option><option value="10">10</option></select> ' +
        '<button id="uuid-generator-generate" type="button">Generate UUIDs</button> ' +
        '<button id="uuid-generator-copy" type="button">Copy all</button> ' +
        '<button id="uuid-generator-download" type="button">Download .txt</button></div>' +
        '<label for="uuid-generator-output">UUIDs (v4)</label>' +
        '<textarea id="uuid-generator-output" rows="10" style="width:100%" readonly placeholder="UUIDs will appear here."></textarea>' +
        '<p class="status" id="uuid-generator-status" role="status"></p>';
      var st = $('uuid-generator-status');
      $('uuid-generator-generate').addEventListener('click', function () {
        var n = parseInt($('uuid-generator-count').value, 10);
        var out = [];
        for (var i = 0; i < n; i++) {
          out.push(window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : uuidV4Fallback());
        }
        $('uuid-generator-output').value = out.join('\n');
        ctx.toast(st, n + ' UUID' + (n === 1 ? '' : 's') + ' generated.', true);
      });
      $('uuid-generator-copy').addEventListener('click', function () {
        copyText($('uuid-generator-output').value, st, ctx, 'UUIDs copied.');
      });
      $('uuid-generator-download').addEventListener('click', function () {
        download(ctx, st, $('uuid-generator-output').value, 'uuids.txt', 'text/plain', 'Generate some UUIDs first.');
      });
    }
  });

  // ---------- 9. HTML Previewer ----------
  FALPDF.register({
    slug: 'html-previewer', name: 'HTML Previewer', category: 'dev',
    desc: 'Preview HTML code live',
    render: function (body, ctx) {
      body.innerHTML =
        '<p>Your HTML runs in a sandboxed iframe with <code>sandbox=""</code> and <code>srcdoc</code> — <strong>scripts cannot run</strong>, so previews are safe. Only markup and styles are rendered.</p>' +
        '<label for="html-previewer-input">HTML code</label>' +
        '<textarea id="html-previewer-input" rows="10" style="width:100%" placeholder="&lt;h1&gt;Hello&lt;/h1&gt;&lt;p&gt;Type HTML and click Run preview.&lt;/p&gt;"></textarea>' +
        '<div style="margin:8px 0"><button id="html-previewer-run" type="button">Run preview</button> ' +
        '<button id="html-previewer-download" type="button">Download .html</button> ' +
        '<button id="html-previewer-clear" type="button">Clear</button></div>' +
        '<iframe id="html-previewer-frame" title="HTML preview" sandbox="" srcdoc="" style="width:100%;height:320px;border:1px solid #ccc;background:#fff"></iframe>' +
        '<p class="status" id="html-previewer-status" role="status"></p>';
      var st = $('html-previewer-status');
      $('html-previewer-run').addEventListener('click', function () {
        var code = $('html-previewer-input').value;
        if (!code.trim()) { ctx.toast(st, 'Type some HTML first.', false); return; }
        $('html-previewer-frame').srcdoc = code;
        ctx.toast(st, 'Preview updated (scripts are blocked by the sandbox).', true);
      });
      $('html-previewer-download').addEventListener('click', function () {
        download(ctx, st, $('html-previewer-input').value, 'preview.html', 'text/html', 'Type some HTML first.');
      });
      $('html-previewer-clear').addEventListener('click', function () {
        $('html-previewer-input').value = '';
        $('html-previewer-frame').srcdoc = '';
        ctx.toast(st, 'Cleared.', true);
      });
    }
  });

  // ---------- 10. Colour Picker / HEX Converter ----------
  function hexToRgb(hex) {
    hex = hex.replace(/^#/, '');
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var n = parseInt(hex, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function rgbToHex(r, g, b) {
    function h(n) { return ('0' + n.toString(16)).slice(-2); }
    return '#' + h(r) + h(g) + h(b);
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), h, s, l = (max + min) / 2;
    if (max === min) { h = s = 0; }
    else {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function isValidHex(v) { return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v.trim()); }
  function normaliseHex(v) {
    v = v.trim().replace(/^#/, '');
    if (v.length === 3) v = v[0] + v[0] + v[1] + v[1] + v[2] + v[2];
    return '#' + v.toLowerCase();
  }
  FALPDF.register({
    slug: 'color-picker-hex-converter', name: 'Colour Picker & HEX Converter', category: 'dev',
    desc: 'Pick colours and convert HEX/RGB/HSL',
    render: function (body, ctx) {
      body.innerHTML =
        '<div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start">' +
        '<div><label for="color-picker-hex-converter-color">Pick a colour</label><br>' +
        '<input id="color-picker-hex-converter-color" type="color" value="#0f766e" style="width:80px;height:48px;padding:0;border:none"></div>' +
        '<div><label>Live swatch</label><br><div id="color-picker-hex-converter-swatch" style="width:120px;height:48px;border:1px solid #999;background:#0f766e"></div></div>' +
        '</div>' +
        '<div style="margin:12px 0"><label for="color-picker-hex-converter-hex">HEX</label> ' +
        '<input id="color-picker-hex-converter-hex" type="text" value="#0f766e" style="width:110px"> ' +
        '<button id="color-picker-hex-converter-hex-to-rgb" type="button">HEX → RGB</button> ' +
        '<button id="color-picker-hex-converter-hex-to-hsl" type="button">HEX → HSL</button> ' +
        '<button id="color-picker-hex-converter-copy-hex" type="button">Copy HEX</button></div>' +
        '<div style="margin:12px 0"><label>RGB</label> ' +
        'R <input id="color-picker-hex-converter-r" type="number" min="0" max="255" value="15" style="width:64px"> ' +
        'G <input id="color-picker-hex-converter-g" type="number" min="0" max="255" value="118" style="width:64px"> ' +
        'B <input id="color-picker-hex-converter-b" type="number" min="0" max="255" value="110" style="width:64px"> ' +
        '<button id="color-picker-hex-converter-rgb-to-hex" type="button">RGB → HEX</button> ' +
        '<button id="color-picker-hex-converter-copy-rgb" type="button">Copy RGB</button></div>' +
        '<div style="margin:12px 0"><label for="color-picker-hex-converter-hsl">HSL</label> ' +
        '<input id="color-picker-hex-converter-hsl" type="text" readonly value="hsl(174, 77%, 26%)" style="width:180px"> ' +
        '<button id="color-picker-hex-converter-copy-hsl" type="button">Copy HSL</button> ' +
        '<button id="color-picker-hex-converter-random" type="button">Random colour</button></div>' +
        '<p class="status" id="color-picker-hex-converter-status" role="status"></p>';
      var st = $('color-picker-hex-converter-status');
      function rgbString() {
        return 'rgb(' + $('color-picker-hex-converter-r').value + ', ' + $('color-picker-hex-converter-g').value + ', ' + $('color-picker-hex-converter-b').value + ')';
      }
      function hslString() { return $('color-picker-hex-converter-hsl').value; }
      function syncFromHex(hex, msg) {
        var rgb = hexToRgb(hex);
        var hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
        $('color-picker-hex-converter-color').value = hex;
        $('color-picker-hex-converter-hex').value = hex;
        $('color-picker-hex-converter-r').value = rgb.r;
        $('color-picker-hex-converter-g').value = rgb.g;
        $('color-picker-hex-converter-b').value = rgb.b;
        $('color-picker-hex-converter-hsl').value = 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)';
        $('color-picker-hex-converter-swatch').style.background = hex;
        if (msg) ctx.toast(st, msg, true);
      }
      function readRgb() {
        var r = parseInt($('color-picker-hex-converter-r').value, 10);
        var g = parseInt($('color-picker-hex-converter-g').value, 10);
        var b = parseInt($('color-picker-hex-converter-b').value, 10);
        if ([r, g, b].some(function (n) { return isNaN(n) || n < 0 || n > 255; })) return null;
        return { r: r, g: g, b: b };
      }
      $('color-picker-hex-converter-color').addEventListener('input', function () {
        syncFromHex(this.value);
      });
      $('color-picker-hex-converter-hex').addEventListener('change', function () {
        if (!isValidHex(this.value)) { ctx.toast(st, 'That is not a valid HEX colour (use e.g. #0f766e or #abc).', false); return; }
        syncFromHex(normaliseHex(this.value), 'Colour updated from HEX.');
      });
      $('color-picker-hex-converter-hex-to-rgb').addEventListener('click', function () {
        var v = $('color-picker-hex-converter-hex').value;
        if (!isValidHex(v)) { ctx.toast(st, 'Enter a valid HEX colour first (e.g. #0f766e).', false); return; }
        syncFromHex(normaliseHex(v), 'Converted HEX → RGB: ' + rgbString());
      });
      $('color-picker-hex-converter-hex-to-hsl').addEventListener('click', function () {
        var v = $('color-picker-hex-converter-hex').value;
        if (!isValidHex(v)) { ctx.toast(st, 'Enter a valid HEX colour first (e.g. #0f766e).', false); return; }
        syncFromHex(normaliseHex(v), 'Converted HEX → HSL: ' + hslString());
      });
      $('color-picker-hex-converter-rgb-to-hex').addEventListener('click', function () {
        var rgb = readRgb();
        if (!rgb) { ctx.toast(st, 'Enter R, G and B values from 0 to 255.', false); return; }
        syncFromHex(rgbToHex(rgb.r, rgb.g, rgb.b), 'Converted RGB → HEX: ' + rgbToHex(rgb.r, rgb.g, rgb.b));
      });
      $('color-picker-hex-converter-copy-hex').addEventListener('click', function () {
        copyText($('color-picker-hex-converter-hex').value, st, ctx, 'HEX copied: ' + $('color-picker-hex-converter-hex').value);
      });
      $('color-picker-hex-converter-copy-rgb').addEventListener('click', function () {
        copyText(rgbString(), st, ctx, 'RGB copied: ' + rgbString());
      });
      $('color-picker-hex-converter-copy-hsl').addEventListener('click', function () {
        copyText(hslString(), st, ctx, 'HSL copied: ' + hslString());
      });
      $('color-picker-hex-converter-random').addEventListener('click', function () {
        var bytes = new Uint8Array(3);
        if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
        else for (var i = 0; i < 3; i++) bytes[i] = Math.floor(Math.random() * 256);
        syncFromHex(rgbToHex(bytes[0], bytes[1], bytes[2]), 'Random colour picked.');
      });
    }
  });

})();
