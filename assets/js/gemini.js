// FalPDF — shared Gemini client (Google Gemini API, gemini-3.5-flash-lite).
// No API key is embedded anywhere in this file or in the site. The visitor's
// own key (if they enter one) is stored only in their browser (localStorage
// 'falpdf_gemini_key'), or the site can be pointed at a Cloudflare Worker
// proxy (localStorage 'falpdf_gemini_proxy') which adds the key server-side.
// Nothing is ever sent to Gemini unless the visitor clicks an AI action in
// a tool. Every tool keeps its offline behaviour as the fallback.
(function () {
  'use strict';

  var MODEL = 'gemini-3.5-flash-lite';
  var BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
  var KEY_SETTING = 'falpdf_gemini_key';
  var PROXY_SETTING = 'falpdf_gemini_proxy';
  var AI_STUDIO_URL = 'https://aistudio.google.com/apikey';
  var MAX_TEXT_CHARS = 50000;   // hard cap on text sent to Gemini per request
  var WARN_TEXT_CHARS = 20000;  // warn above this many characters
  var MAX_MEDIA_BYTES = 12 * 1024 * 1024; // 12 MB per image/audio file

  function lsGet(k) { try { return window.localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) { /* ignore */ } }

  function getKey() { return lsGet(KEY_SETTING).trim(); }
  function getProxy() { return lsGet(PROXY_SETTING).trim(); }

  // 'proxy' | 'key' | 'none'
  function getKeyStatus() {
    if (getProxy()) return 'proxy';
    if (getKey()) return 'key';
    return 'none';
  }
  function isConfigured() { return getKeyStatus() !== 'none'; }

  // Redact anything that looks like an API key from a message, so a key can
  // never leak into the UI, a log or an error string. (Built from parts so
  // no key-like literal appears in this source file.)
  var KEY_RE = new RegExp('AI' + 'za' + '[0-9A-Za-z_\\-]{10,}', 'g');
  function redact(s) { return String(s == null ? '' : s).replace(KEY_RE, '[key removed]'); }

  function friendlyError(status, bodyText) {
    var m = '';
    try {
      var j = JSON.parse(redact(bodyText || ''));
      if (j && j.error && j.error.message) m = String(j.error.message);
    } catch (e) { /* not JSON — ignore */ }
    if (status === 429) return 'Gemini is busy or the daily quota is reached. Please wait a minute and try again.';
    if (status === 400) return 'Gemini could not use that request. ' + (m ? 'Google says: ' + m : 'Try shorter text or a smaller file.');
    if (status === 401 || status === 403) return 'Your Gemini key was rejected (invalid, restricted, or not enabled for this API). Check the key in AI settings — it must be a key from Google AI Studio.';
    if (status === 404) return 'That Gemini model is not available for this key. The site will try the default model instead.';
    if (status) return 'Gemini returned an error (HTTP ' + status + '). ' + (m ? 'Google says: ' + m : 'Please try again.');
    return 'Could not reach Gemini. Check your internet connection and try again.';
  }

  // Text size guard: warn above 20,000 chars, hard-cap at 50,000.
  // Returns { text, note } where note is '' or an honest warning.
  function prepareText(text) {
    var t = String(text == null ? '' : text);
    if (t.length > MAX_TEXT_CHARS) {
      return { text: t.slice(0, MAX_TEXT_CHARS), note: 'Your text was shortened to 50,000 characters for the AI request.' };
    }
    if (t.length > WARN_TEXT_CHARS) {
      return { text: t, note: 'That is a long text (' + t.length.toLocaleString() + ' characters) — the AI request may be slow.' };
    }
    return { text: t, note: '' };
  }

  // Media size guard for images/audio. Returns '' or an honest error string.
  function checkMedia(file) {
    if (!file) return 'Choose a file first.';
    if (file.size > MAX_MEDIA_BYTES) {
      return 'That file is too large for Gemini (' + (file.size / 1048576).toFixed(1) + ' MB — the limit here is 12 MB). Try a smaller file, or use the offline tool instead.';
    }
    return '';
  }

  // Read a File into { mimeType, data } (base64, no data: prefix) for inlineData.
  function fileToMedia(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var url = String(reader.result || '');
        var comma = url.indexOf(',');
        if (comma < 0) { reject(new Error('Could not read that file.')); return; }
        resolve({ mimeType: file.type || 'application/octet-stream', data: url.slice(comma + 1) });
      };
      reader.onerror = function () { reject(new Error('Could not read that file.')); };
      reader.readAsDataURL(file);
    });
  }

  function extractText(data) {
    try {
      var parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      if (parts && parts.length) {
        var out = parts.map(function (p) { return p.text || ''; }).join('').trim();
        if (out) return out;
      }
      if (typeof data.text === 'string' && data.text.trim()) return data.text.trim(); // proxy shape
    } catch (e) { /* fall through */ }
    return '';
  }

  // opts: { prompt, media, model } — media is { mimeType, data } (base64).
  // Resolves with the reply text, or rejects with an Error whose message is
  // already user-friendly (err.status holds the HTTP status when known).
  function generate(opts) {
    opts = opts || {};
    var prompt = String(opts.prompt || '');
    var model = opts.model || MODEL;
    var media = opts.media || null;
    var proxy = getProxy();
    var key = getKey();
    if (!proxy && !key) {
      var e0 = new Error('AI mode is not set up yet. Enter your free Gemini key in AI settings, or set a proxy address.');
      e0.code = 'not-configured';
      return Promise.reject(e0);
    }

    var controller = null, timer = null;
    try {
      if (typeof AbortController !== 'undefined') {
        controller = new AbortController();
        timer = setTimeout(function () { try { controller.abort(); } catch (e) { /* ignore */ } }, 60000);
      }
    } catch (e) { controller = null; }

    function done() { if (timer) clearTimeout(timer); }

    function callOnce(useModel) {
      if (proxy) {
        return fetch(proxy, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: prompt, media: media }),
          signal: controller ? controller.signal : undefined
        });
      }
      var parts = [];
      if (media) parts.push({ inlineData: { mimeType: media.mimeType, data: media.data } });
      parts.push({ text: prompt });
      return fetch(BASE + useModel + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ parts: parts }] }),
        signal: controller ? controller.signal : undefined
      });
    }

    return callOnce(model).then(function (resp) {
      if (resp.status === 404 && model !== MODEL) {
        // The named model is retired/unavailable — retry once with the default.
        return callOnce(MODEL);
      }
      return resp;
    }).then(function (resp) {
      if (!resp.ok) {
        return resp.text().then(function (t) {
          done();
          var err = new Error(friendlyError(resp.status, t));
          err.status = resp.status;
          throw err;
        });
      }
      return resp.json().then(function (data) {
        done();
        var text = extractText(data);
        if (!text) throw new Error('Gemini returned an empty reply. Please try again.');
        return text;
      });
    }).catch(function (err) {
      done();
      if (err && err.status) throw err; // already a friendly Gemini error
      if (err && err.name === 'AbortError') throw new Error('Gemini took too long to reply. Check your connection and try again.');
      throw new Error('Could not reach Gemini. Check your internet connection and try again.');
    });
  }

  /* ------------------------- settings UI ------------------------- */

  function modeText() {
    var s = getKeyStatus();
    if (s === 'proxy') return 'AI (Gemini) is ready via the site proxy — your text, image or audio is sent to Google Gemini when you use an AI action.';
    if (s === 'key') return 'AI (Gemini) is ready with your key — your text, image or audio is sent to Google Gemini when you use an AI action.';
    return 'Offline mode — nothing leaves your browser. Set up Gemini below to use AI mode.';
  }

  // HTML for the per-tool settings box. `prefix` is the tool slug.
  function settingsHTML(prefix) {
    return '<div class="gemini-box" id="' + prefix + '-gemini-box">' +
      '<button type="button" class="btn small ghost gemini-toggle" id="' + prefix + '-gemini-toggle" aria-expanded="false">AI (Gemini) settings</button>' +
      '<div class="gemini-panel" id="' + prefix + '-gemini-panel" hidden>' +
      '<p class="status">AI mode sends the text, image or audio you submit to Google\u2019s Gemini API. Your key (if you enter one) is stored only in this browser — never on FalPDF\u2019s servers. No account or signup is needed.</p>' +
      '<label for="' + prefix + '-gemini-key">Your Gemini API key</label>' +
      '<input type="password" id="' + prefix + '-gemini-key" placeholder="Paste your key from Google AI Studio" autocomplete="off" spellcheck="false">' +
      '<p class="status"><a href="' + AI_STUDIO_URL + '" target="_blank" rel="noopener">Get a free key from Google AI Studio</a></p>' +
      '<label for="' + prefix + '-gemini-proxy">Proxy URL (optional — use this instead of a key)</label>' +
      '<input type="url" id="' + prefix + '-gemini-proxy" placeholder="https://your-worker.workers.dev" autocomplete="off" spellcheck="false">' +
      '<div class="row gemini-actions"><button type="button" class="btn small" id="' + prefix + '-gemini-save">Save AI settings</button>' +
      '<button type="button" class="btn small secondary" id="' + prefix + '-gemini-remove">Remove key</button></div>' +
      '<p class="status" id="' + prefix + '-gemini-status" role="status"></p>' +
      '</div>' +
      '<p class="status gemini-mode" id="' + prefix + '-gemini-mode"></p>' +
      '</div>';
  }

  function $(id) { return document.getElementById(id); }

  function refreshMode(prefix) {
    var m = $(prefix + '-gemini-mode');
    if (m) m.textContent = modeText();
  }

  function bindSettings(prefix) {
    var toggle = $(prefix + '-gemini-toggle');
    var panel = $(prefix + '-gemini-panel');
    var keyInput = $(prefix + '-gemini-key');
    var proxyInput = $(prefix + '-gemini-proxy');
    var saveBtn = $(prefix + '-gemini-save');
    var removeBtn = $(prefix + '-gemini-remove');
    var statusEl = $(prefix + '-gemini-status');
    if (!toggle || !panel) return;
    refreshMode(prefix);
    if (keyInput) keyInput.value = getKey();
    if (proxyInput) proxyInput.value = getProxy();
    toggle.addEventListener('click', function () {
      var open = panel.hidden;
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open && keyInput) keyInput.focus();
    });
    function say(msg, ok) {
      if (statusEl) {
        statusEl.textContent = msg;
        statusEl.className = 'status ' + (ok === false ? 'error' : ok === true ? 'ok' : '');
      }
    }
    if (saveBtn) saveBtn.addEventListener('click', function () {
      var k = keyInput ? keyInput.value.trim() : '';
      var p = proxyInput ? proxyInput.value.trim() : '';
      if (p && !/^https:\/\/[^\s]+$/.test(p) && !/^http:\/\/localhost(:\d+)?(\/.*)?$/.test(p) && !/^http:\/\/127\.0\.0\.1(:\d+)?(\/.*)?$/.test(p)) {
        say('That proxy URL does not look right — it must start with https:// (or http://localhost for testing).', false);
        return;
      }
      if (k) lsSet(KEY_SETTING, k); else lsDel(KEY_SETTING);
      if (p) lsSet(PROXY_SETTING, p); else lsDel(PROXY_SETTING);
      refreshMode(prefix);
      say(getKeyStatus() === 'none'
        ? 'AI settings cleared — the tool is back to offline mode.'
        : 'AI settings saved in this browser. AI mode is ready.', true);
    });
    if (removeBtn) removeBtn.addEventListener('click', function () {
      lsDel(KEY_SETTING);
      if (keyInput) keyInput.value = '';
      refreshMode(prefix);
      say('Your Gemini key was removed from this browser.', true);
    });
  }

  // Open the settings panel for a tool and point the visitor at the key field.
  // Called only when the visitor clicks an AI action without Gemini set up.
  function needSetup(prefix) {
    var panel = $(prefix + '-gemini-panel');
    var toggle = $(prefix + '-gemini-toggle');
    var keyInput = $(prefix + '-gemini-key');
    if (panel && panel.hidden) {
      panel.hidden = false;
      if (toggle) toggle.setAttribute('aria-expanded', 'true');
    }
    if (keyInput) keyInput.focus();
    refreshMode(prefix);
  }

  window.FalPDFGemini = {
    MODEL: MODEL,
    KEY_SETTING: KEY_SETTING,
    PROXY_SETTING: PROXY_SETTING,
    AI_STUDIO_URL: AI_STUDIO_URL,
    MAX_TEXT_CHARS: MAX_TEXT_CHARS,
    WARN_TEXT_CHARS: WARN_TEXT_CHARS,
    MAX_MEDIA_BYTES: MAX_MEDIA_BYTES,
    getKey: getKey,
    getProxy: getProxy,
    getKeyStatus: getKeyStatus,
    isConfigured: isConfigured,
    redact: redact,
    prepareText: prepareText,
    checkMedia: checkMedia,
    fileToMedia: fileToMedia,
    generate: generate,
    settingsHTML: settingsHTML,
    bindSettings: bindSettings,
    needSetup: needSetup,
    refreshMode: refreshMode,
    modeText: modeText
  };
})();
