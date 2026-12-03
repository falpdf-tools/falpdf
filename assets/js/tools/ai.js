// FalPDF — AI & Productivity tools (category 'ai').
// All processing is local in the browser unless a tool says otherwise.
// No API keys, no signup. Uses window.FALPDF.register / window.FALPDF.ctx.
(function () {
  'use strict';
  var FALPDF = window.FALPDF;
  if (!FALPDF || typeof FALPDF.register !== 'function') return;

  function el(id) { return document.getElementById(id); }
  function val(id) { var n = el(id); return n ? n.value : ''; }
  function setVal(id, v) { var n = el(id); if (n) n.value = v; }
  function statusEl(id) { return el(id); }
  function say(id, msg, ok) {
    var s = statusEl(id);
    if (s) { s.textContent = msg; s.className = 'status ' + (ok === false ? 'error' : ok === true ? 'ok' : ''); }
  }
  function copyText(text, statusId, okMsg) {
    if (!text) { say(statusId, 'Nothing to copy yet.', false); return; }
    function done() { say(statusId, okMsg || 'Copied to clipboard.', true); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { say(statusId, 'Copy failed — select the text and copy it manually.', false); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else { fallback(); }
  }
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function wordCount(s) {
    s = String(s || '').trim();
    return s ? s.split(/\s+/).length : 0;
  }
  var G = window.FalPDFGemini || null;
  // Per-tool Gemini settings box HTML + wiring. The box carries the honest
  // mode line ("AI (Gemini) ... sent to Google Gemini" vs "Offline mode -
  // nothing leaves your browser") next to the action buttons.
  function geminiBox(slug) { return G ? G.settingsHTML(slug) : ''; }
  function bindGemini(slug) { if (G) G.bindSettings(slug); }
  // True when Gemini is ready; otherwise opens AI settings, explains, and
  // returns false so the caller keeps its offline path.
  function geminiReady(slug, statusId, offlineHint) {
    if (!G) { say(statusId, 'Gemini is not available on this page. ' + (offlineHint || ''), false); return false; }
    if (!G.isConfigured()) {
      G.needSetup(slug);
      say(statusId, 'AI mode needs a Gemini key first - enter it in AI (Gemini) settings above. ' + (offlineHint || ''), false);
      return false;
    }
    return true;
  }
  function sentenceList(text) {
    // Split on sentence-ending punctuation followed by space/capital, keeping the punctuation.
    var parts = String(text || '').replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [];
    return parts.map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });
  }

  /* ------------------------------------------------------------------ */
  /* 1. ai-prompt-generator                                              */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'ai-prompt-generator',
    name: 'AI Prompt Generator',
    category: 'ai',
    desc: 'Generate ready-made AI prompts',
    render: function (body, ctx) {
      body.innerHTML =
        '<div class="row"><label for="ai-prompt-generator-topic">Topic</label>' +
        '<input id="ai-prompt-generator-topic" type="text" placeholder="e.g. starting a small bakery in Dubai" style="width:100%"></div>' +
        '<div class="row"><label for="ai-prompt-generator-task">Task type</label>' +
        '<select id="ai-prompt-generator-task"><option value="write">Write</option><option value="summarise">Summarise</option><option value="code">Code</option><option value="explain">Explain</option></select> ' +
        '<label for="ai-prompt-generator-tone">Tone</label>' +
        '<select id="ai-prompt-generator-tone"><option value="professional">Professional</option><option value="friendly">Friendly</option><option value="funny">Funny</option></select> ' +
        '<label for="ai-prompt-generator-length">Output length</label>' +
        '<select id="ai-prompt-generator-length"><option value="short">Short</option><option value="medium" selected>Medium</option><option value="long">Long / detailed</option></select></div>' +
        geminiBox('ai-prompt-generator') +
        '<div class="row"><button class="btn" id="ai-prompt-generator-generate">Generate 3 prompts</button> ' +
        '<button class="btn" id="ai-prompt-generator-gemini">Generate with Gemini (AI)</button> ' +
        '<button class="btn secondary" id="ai-prompt-generator-copy">Copy</button> ' +
        '<button class="btn secondary" id="ai-prompt-generator-download">Download .txt</button> ' +
        '<button class="btn secondary" id="ai-prompt-generator-clear">Clear</button></div>' +
        '<div class="row"><label for="ai-prompt-generator-output">Generated prompts</label>' +
        '<textarea id="ai-prompt-generator-output" rows="14" style="width:100%" placeholder="Your 3 prompt templates will appear here."></textarea></div>' +
        '<p class="status" id="ai-prompt-generator-status" role="status"></p>';

      bindGemini('ai-prompt-generator');
      var TONE = {
        professional: 'Use a professional, clear and precise tone. Avoid slang.',
        friendly: 'Use a warm, friendly and encouraging tone, as if talking to a helpful friend.',
        funny: 'Use a light, witty tone with a little humour, but keep the facts accurate.'
      };
      var LENGTH = {
        short: 'Keep the answer short — under 150 words, in bullet points where possible.',
        medium: 'Give a medium-length answer of about 250-400 words, with clear headings.',
        long: 'Give a long, detailed answer with headings, examples and a step-by-step breakdown.'
      };
      var TASK = {
        write: 'Write original, well-structured text on this topic.',
        summarise: 'Summarise the key points of this topic, keeping only what matters most.',
        code: 'Write clean, working code for this task, with comments explaining each part, and show how to use it.',
        explain: 'Explain this topic simply, as if to a curious beginner, using an everyday example.'
      };

      el('ai-prompt-generator-generate').addEventListener('click', function () {
        var topic = val('ai-prompt-generator-topic').trim();
        var tone = val('ai-prompt-generator-tone');
        var task = val('ai-prompt-generator-task');
        var length = val('ai-prompt-generator-length');
        if (!topic) { say('ai-prompt-generator-status', 'Enter a topic first.', false); el('ai-prompt-generator-topic').focus(); return; }
        var taskText = TASK[task] || TASK.write;
        var p1 = 'PROMPT 1 — Direct\n' +
          'You are an expert assistant. ' + taskText + '\nTopic: ' + topic + '\n' +
          TONE[tone] + ' ' + LENGTH[length];
        var p2 = 'PROMPT 2 — Step by step\n' +
          'Act as an expert in this subject. Break the work into steps and do them one at a time.\n' +
          'Topic: ' + topic + '\nStep 1: Give a one-sentence overview. Step 2: ' + taskText + ' Step 3: End with 3 practical tips or next steps.\n' +
          TONE[tone] + ' ' + LENGTH[length];
        var p3 = 'PROMPT 3 — With context and output format\n' +
          'Context: I need help with "' + topic + '". My audience is a general reader with no specialist knowledge.\n' +
          'Task: ' + taskText + '\nOutput format: start with a short summary, then the main answer with headings, then a "Key takeaways" list.\n' +
          TONE[tone] + ' ' + LENGTH[length];
        setVal('ai-prompt-generator-output', p1 + '\n\n' + p2 + '\n\n' + p3);
        say('ai-prompt-generator-status', 'Generated 3 prompts. Copy one, or download them all.', true);
      });
      el('ai-prompt-generator-gemini').addEventListener('click', function () {
        var topic = val('ai-prompt-generator-topic').trim();
        if (!topic) { say('ai-prompt-generator-status', 'Enter a topic first.', false); el('ai-prompt-generator-topic').focus(); return; }
        if (!geminiReady('ai-prompt-generator', 'ai-prompt-generator-status', 'The offline templates below still work.')) return;
        var prompt = 'You are an expert prompt engineer. Write 3 ready-to-use AI prompts on this topic: ' + topic +
          '. Task type: ' + val('ai-prompt-generator-task') + '. Tone: ' + val('ai-prompt-generator-tone') +
          '. Length: ' + val('ai-prompt-generator-length') +
          '. Number the prompts 1, 2, 3 and make each one self-contained. Return only the 3 prompts.';
        var btn = el('ai-prompt-generator-gemini');
        btn.disabled = true;
        say('ai-prompt-generator-status', 'Asking Gemini... (AI mode - your topic is sent to Google Gemini.)');
        G.generate({ prompt: prompt }).then(function (text) {
          setVal('ai-prompt-generator-output', text);
          say('ai-prompt-generator-status', 'Generated with Gemini (AI mode).', true);
        }).catch(function (err) {
          say('ai-prompt-generator-status', 'Gemini could not generate prompts: ' + err.message + ' The offline templates still work - click "Generate 3 prompts".', false);
        }).finally(function () { btn.disabled = false; });
      });
      el('ai-prompt-generator-copy').addEventListener('click', function () {
        copyText(val('ai-prompt-generator-output'), 'ai-prompt-generator-status', 'Prompts copied to clipboard.');
      });
      el('ai-prompt-generator-download').addEventListener('click', function () {
        var t = val('ai-prompt-generator-output');
        if (!t.trim()) { say('ai-prompt-generator-status', 'Generate prompts first — there is nothing to download.', false); return; }
        ctx.downloadText(t, 'ai-prompts.txt', 'text/plain');
        say('ai-prompt-generator-status', 'ai-prompts.txt is ready to download — rename it below and click Download.', true);
      });
      el('ai-prompt-generator-clear').addEventListener('click', function () {
        setVal('ai-prompt-generator-topic', ''); setVal('ai-prompt-generator-output', '');
        say('ai-prompt-generator-status', 'Cleared.', true);
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* 2. prompt-organizer — localStorage 'falpdf_prompts'                */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'prompt-organizer',
    name: 'Prompt Organizer',
    category: 'ai',
    desc: 'Save and organise your prompts in this browser',
    render: function (body, ctx) {
      body.innerHTML =
        '<p class="status">Saved only in this browser (localStorage). Nothing is uploaded.</p>' +
        '<div class="row"><label for="prompt-organizer-title">Title</label>' +
        '<input id="prompt-organizer-title" type="text" placeholder="e.g. Blog intro prompt" style="width:100%"></div>' +
        '<div class="row"><label for="prompt-organizer-tag">Tag</label>' +
        '<input id="prompt-organizer-tag" type="text" placeholder="e.g. writing" style="width:100%"></div>' +
        '<div class="row"><label for="prompt-organizer-text">Prompt text</label>' +
        '<textarea id="prompt-organizer-text" rows="4" style="width:100%" placeholder="Paste or type the prompt here."></textarea></div>' +
        '<div class="row"><button class="btn" id="prompt-organizer-add">Save prompt</button> ' +
        '<button class="btn secondary" id="prompt-organizer-export">Export JSON</button> ' +
        '<button class="btn secondary" id="prompt-organizer-clearall">Delete all</button></div>' +
        '<div class="row"><label for="prompt-organizer-search">Search</label>' +
        '<input id="prompt-organizer-search" type="text" placeholder="Search titles and text..." style="width:100%"> ' +
        '<label for="prompt-organizer-filter">Filter by tag</label> ' +
        '<select id="prompt-organizer-filter"><option value="">All tags</option></select></div>' +
        '<div id="prompt-organizer-list"></div>' +
        '<p class="status" id="prompt-organizer-status" role="status"></p>';

      var KEY = 'falpdf_prompts';
      function load() {
        try { var v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; }
        catch (e) { return []; }
      }
      function save(list) {
        try { localStorage.setItem(KEY, JSON.stringify(list)); return true; }
        catch (e) { say('prompt-organizer-status', 'Could not save — browser storage is unavailable or full.', false); return false; }
      }
      function renderList() {
        var list = load();
        var q = val('prompt-organizer-search').trim().toLowerCase();
        var tag = val('prompt-organizer-filter');
        var tags = [];
        list.forEach(function (p) { if (p.tag && tags.indexOf(p.tag) < 0) tags.push(p.tag); });
        var sel = el('prompt-organizer-filter');
        var cur = sel.value;
        sel.innerHTML = '<option value="">All tags</option>' + tags.map(function (t) {
          return '<option value="' + escHtml(t) + '"' + (t === cur ? ' selected' : '') + '>' + escHtml(t) + '</option>';
        }).join('');
        var shown = list.filter(function (p) {
          var okTag = !tag || p.tag === tag;
          var okQ = !q || (p.title + ' ' + p.text + ' ' + (p.tag || '')).toLowerCase().indexOf(q) >= 0;
          return okTag && okQ;
        });
        var box = el('prompt-organizer-list');
        if (!list.length) { box.innerHTML = '<p class="status">No saved prompts yet. Add one above.</p>'; return; }
        if (!shown.length) { box.innerHTML = '<p class="status">No saved prompts match that search or tag.</p>'; return; }
        box.innerHTML = '<p class="status">' + shown.length + ' of ' + list.length + ' saved prompt(s).</p>' + shown.map(function (p) {
          return '<div class="output" style="margin-bottom:10px"><strong>' + escHtml(p.title) + '</strong>' +
            (p.tag ? ' <span class="badge">' + escHtml(p.tag) + '</span>' : '') +
            '<br><span style="white-space:pre-wrap">' + escHtml(p.text) + '</span>' +
            '<br><small>' + escHtml(p.created || '') + '</small><br>' +
            '<button class="btn secondary" data-copy="' + p.id + '">Copy</button> ' +
            '<button class="btn secondary" data-del="' + p.id + '">Delete</button></div>';
        }).join('');
        box.querySelectorAll('[data-copy]').forEach(function (b) {
          b.addEventListener('click', function () {
            var p = load().find(function (x) { return String(x.id) === b.getAttribute('data-copy'); });
            if (p) copyText(p.text, 'prompt-organizer-status', 'Prompt copied.');
          });
        });
        box.querySelectorAll('[data-del]').forEach(function (b) {
          b.addEventListener('click', function () {
            var id = b.getAttribute('data-del');
            var next = load().filter(function (x) { return String(x.id) !== id; });
            if (save(next)) { renderList(); say('prompt-organizer-status', 'Prompt deleted.', true); }
          });
        });
      }
      el('prompt-organizer-add').addEventListener('click', function () {
        var title = val('prompt-organizer-title').trim();
        var text = val('prompt-organizer-text').trim();
        var tag = val('prompt-organizer-tag').trim();
        if (!title || !text) { say('prompt-organizer-status', 'Enter both a title and the prompt text.', false); return; }
        var list = load();
        list.unshift({ id: Date.now(), title: title, text: text, tag: tag, created: new Date().toLocaleString() });
        if (save(list)) {
          setVal('prompt-organizer-title', ''); setVal('prompt-organizer-text', ''); setVal('prompt-organizer-tag', '');
          renderList(); say('prompt-organizer-status', 'Prompt saved in this browser.', true);
        }
      });
      el('prompt-organizer-export').addEventListener('click', function () {
        var list = load();
        if (!list.length) { say('prompt-organizer-status', 'Nothing to export — no saved prompts yet.', false); return; }
        ctx.downloadText(JSON.stringify(list, null, 2), 'falpdf-prompts.json', 'application/json');
        say('prompt-organizer-status', 'Exported ' + list.length + ' prompt(s) as falpdf-prompts.json.', true);
      });
      el('prompt-organizer-clearall').addEventListener('click', function () {
        if (!load().length) { say('prompt-organizer-status', 'Nothing to delete.', false); return; }
        if (!window.confirm('Delete all saved prompts in this browser?')) return;
        try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
        renderList(); say('prompt-organizer-status', 'All saved prompts deleted.', true);
      });
      el('prompt-organizer-search').addEventListener('input', renderList);
      el('prompt-organizer-filter').addEventListener('change', renderList);
      renderList();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 3. prompt-formatter                                                 */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'prompt-formatter',
    name: 'Prompt Formatter',
    category: 'ai',
    desc: 'Structure messy prompts into a clean format',
    render: function (body, ctx) {
      body.innerHTML =
        '<div class="row"><label for="prompt-formatter-input">Messy prompt</label>' +
        '<textarea id="prompt-formatter-input" rows="8" style="width:100%" placeholder="Paste a messy prompt here, e.g. write a blog about Dubai in a friendly tone for beginners, about 300 words, no jargon..."></textarea></div>' +
        '<div class="row"><button class="btn" id="prompt-formatter-format">Format prompt</button> ' +
        '<button class="btn secondary" id="prompt-formatter-copy">Copy</button> ' +
        '<button class="btn secondary" id="prompt-formatter-download">Download .txt</button> ' +
        '<button class="btn secondary" id="prompt-formatter-clear">Clear</button></div>' +
        '<div class="row"><label for="prompt-formatter-output">Clean, structured prompt</label>' +
        '<textarea id="prompt-formatter-output" rows="12" style="width:100%" placeholder="The structured Role / Task / Context / Output / Constraints version will appear here."></textarea></div>' +
        '<p class="status" id="prompt-formatter-status" role="status"></p>';

      el('prompt-formatter-format').addEventListener('click', function () {
        var raw = val('prompt-formatter-input').trim();
        if (!raw) { say('prompt-formatter-status', 'Paste a prompt first.', false); return; }
        // If the user already wrote section labels, pull them out; otherwise split the text.
        var sections = { Role: '', Task: '', Context: '', Output: '', Constraints: '' };
        var found = false;
        ['Role', 'Task', 'Context', 'Output', 'Constraints'].forEach(function (name) {
          var re = new RegExp('^\\s*' + name + '\\s*[:\\-]\\s*(.+)$', 'im');
          var m = raw.match(re);
          if (m) { sections[name] = m[1].trim(); found = true; }
        });
        if (!found) {
          var sents = sentenceList(raw);
          sections.Task = sents.length ? sents[0] : raw;
          sections.Context = sents.length > 1 ? sents.slice(1).join(' ') : 'No extra context given.';
          sections.Role = 'You are an expert assistant.';
          // Guess output / constraints from keywords in the text.
          var lower = raw.toLowerCase();
          if (/bullet/.test(lower)) sections.Output = 'Bullet-point list.';
          else if (/table/.test(lower)) sections.Output = 'A table.';
          else if (/(\d+)\s*words/.test(lower)) sections.Output = 'About ' + raw.match(/(\d+)\s*words/)[1] + ' words, with headings.';
          else sections.Output = 'Clear, well-structured text with headings.';
          var cons = [];
          if (/no jargon|simple|beginner/.test(lower)) cons.push('Use simple language, no jargon.');
          if (/friendly/.test(lower)) cons.push('Friendly tone.');
          if (/professional|formal/.test(lower)) cons.push('Professional tone.');
          if (/short|brief|concise/.test(lower)) cons.push('Keep it concise.');
          sections.Constraints = cons.length ? cons.join(' ') : 'Stick to the facts; do not invent details.';
        } else {
          if (!sections.Role) sections.Role = 'You are an expert assistant.';
          if (!sections.Output) sections.Output = 'Clear, well-structured text with headings.';
          if (!sections.Constraints) sections.Constraints = 'Stick to the facts; do not invent details.';
          if (!sections.Context) sections.Context = 'No extra context given.';
        }
        var out = 'Role: ' + sections.Role + '\n\nTask: ' + sections.Task + '\n\nContext: ' + sections.Context +
          '\n\nOutput: ' + sections.Output + '\n\nConstraints: ' + sections.Constraints;
        setVal('prompt-formatter-output', out);
        say('prompt-formatter-status', 'Formatted into Role / Task / Context / Output / Constraints.', true);
      });
      el('prompt-formatter-copy').addEventListener('click', function () {
        copyText(val('prompt-formatter-output'), 'prompt-formatter-status', 'Formatted prompt copied.');
      });
      el('prompt-formatter-download').addEventListener('click', function () {
        var t = val('prompt-formatter-output');
        if (!t.trim()) { say('prompt-formatter-status', 'Format a prompt first — there is nothing to download.', false); return; }
        ctx.downloadText(t, 'formatted-prompt.txt', 'text/plain');
        say('prompt-formatter-status', 'formatted-prompt.txt is ready to download — rename it below and click Download.', true);
      });
      el('prompt-formatter-clear').addEventListener('click', function () {
        setVal('prompt-formatter-input', ''); setVal('prompt-formatter-output', '');
        say('prompt-formatter-status', 'Cleared.', true);
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* 4. markdown-editor — small safe Markdown subset, no library        */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'markdown-editor',
    name: 'Markdown Editor',
    category: 'ai',
    desc: 'Write Markdown with live preview',
    render: function (body, ctx) {
      body.innerHTML =
        '<div class="row"><label for="markdown-editor-input">Markdown</label>' +
        '<textarea id="markdown-editor-input" rows="12" style="width:100%" placeholder="# My title&#10;&#10;Write **bold**, *italic* and `code` here.&#10;&#10;- one&#10;- two&#10;&#10;[FalPDF](https://falpdf.com)"></textarea></div>' +
        '<div class="row"><button class="btn secondary" id="markdown-editor-download-md">Download .md</button> ' +
        '<button class="btn secondary" id="markdown-editor-download-html">Download .html</button> ' +
        '<button class="btn secondary" id="markdown-editor-copy-html">Copy HTML</button> ' +
        '<button class="btn secondary" id="markdown-editor-clear">Clear</button></div>' +
        '<div class="row"><label>Live preview</label><div class="output" id="markdown-editor-preview" style="min-height:120px"></div></div>' +
        '<p class="status" id="markdown-editor-status" role="status"></p>';

      function inlineMd(text) {
        // text is already HTML-escaped; apply inline markup.
        return text
          .replace(/`([^`]+)`/g, '<code>$1</code>')
          .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
          .replace(/__([^_]+)__/g, '<strong>$1</strong>')
          .replace(/\*([^*]+)\*/g, '<em>$1</em>')
          .replace(/_([^_]+)_/g, '<em>$1</em>')
          .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
      }
      function mdToHtml(md) {
        // Fenced code blocks first, held aside so nothing inside them is parsed.
        var blocks = [];
        var safe = escHtml(String(md || ''));
        safe = safe.replace(/```([a-z]*)\n([\s\S]*?)```/g, function (m, lang, code) {
          blocks.push('<pre><code>' + code.replace(/^\n|\n$/g, '') + '</code></pre>');
          return '\u0000' + (blocks.length - 1) + '\u0000';
        });
        var lines = safe.split('\n');
        var html = '', inList = false, inPara = false;
        function closeList() { if (inList) { html += '</ul>'; inList = false; } }
        function closePara() { if (inPara) { html += '</p>'; inPara = false; } }
        lines.forEach(function (line) {
          var blockMatch = line.match(/^\u0000(\d+)\u0000$/);
          var h = line.match(/^(#{1,6})\s+(.*)$/);
          var li = line.match(/^\s*[-*]\s+(.*)$/);
          if (blockMatch) { closeList(); closePara(); html += blocks[+blockMatch[1]]; return; }
          if (h) { closeList(); closePara(); html += '<h' + h[1].length + '>' + inlineMd(h[2]) + '</h' + h[1].length + '>'; return; }
          if (li) {
            closePara();
            if (!inList) { html += '<ul>'; inList = true; }
            html += '<li>' + inlineMd(li[1]) + '</li>'; return;
          }
          if (!line.trim()) { closeList(); closePara(); return; }
          if (!inPara) { closeList(); html += '<p>'; inPara = true; }
          else { html += '<br>'; }
          html += inlineMd(line);
        });
        closeList(); closePara();
        return html || '<p class="status">Nothing to preview yet.</p>';
      }
      function updatePreview() {
        el('markdown-editor-preview').innerHTML = mdToHtml(val('markdown-editor-input'));
      }
      el('markdown-editor-input').addEventListener('input', updatePreview);
      el('markdown-editor-download-md').addEventListener('click', function () {
        var t = val('markdown-editor-input');
        if (!t.trim()) { say('markdown-editor-status', 'Write some Markdown first.', false); return; }
        ctx.downloadText(t, 'document.md', 'text/markdown');
        say('markdown-editor-status', 'document.md is ready to download — rename it below and click Download.', true);
      });
      el('markdown-editor-download-html').addEventListener('click', function () {
        var t = val('markdown-editor-input');
        if (!t.trim()) { say('markdown-editor-status', 'Write some Markdown first.', false); return; }
        var htmlDoc = '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Markdown export — FalPDF</title>\n' +
          '<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:2em auto;padding:0 1em;line-height:1.6}pre{background:#f4f4f4;padding:1em;overflow:auto}code{background:#f4f4f4;padding:0 .3em}</style>\n</head>\n<body>\n' +
          mdToHtml(t) + '\n</body>\n</html>';
        ctx.downloadText(htmlDoc, 'document.html', 'text/html');
        say('markdown-editor-status', 'document.html is ready to download — rename it below and click Download.', true);
      });
      el('markdown-editor-copy-html').addEventListener('click', function () {
        var t = val('markdown-editor-input');
        if (!t.trim()) { say('markdown-editor-status', 'Write some Markdown first.', false); return; }
        copyText(mdToHtml(t), 'markdown-editor-status', 'Preview HTML copied.');
      });
      el('markdown-editor-clear').addEventListener('click', function () {
        setVal('markdown-editor-input', ''); updatePreview();
        say('markdown-editor-status', 'Cleared.', true);
      });
      updatePreview();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 5. text-summarizer — extractive, word-frequency, offline           */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'text-summarizer',
    name: 'Text Summarizer',
    category: 'ai',
    desc: 'Summarise text locally, no API',
    render: function (body, ctx) {
      body.innerHTML =
        '<p class="status">Extractive summary, done entirely in your browser — no model, no upload. It picks the most important sentences from your own text.</p>' +
        geminiBox('text-summarizer') +
        '<div class="row"><label for="text-summarizer-input">Text to summarise</label>' +
        '<textarea id="text-summarizer-input" rows="9" style="width:100%" placeholder="Paste a long paragraph or article here..."></textarea></div>' +
        '<div class="row"><label for="text-summarizer-count">Summary length: <span id="text-summarizer-count-label">3</span> sentence(s)</label> ' +
        '<input id="text-summarizer-count" type="range" min="1" max="5" step="1" value="3"></div>' +
        '<div class="row"><button class="btn" id="text-summarizer-go">Summarise</button> ' +
        '<button class="btn" id="text-summarizer-gemini">Summarise with Gemini (AI)</button> ' +
        '<button class="btn secondary" id="text-summarizer-copy">Copy summary</button> ' +
        '<button class="btn secondary" id="text-summarizer-download">Download .txt</button> ' +
        '<button class="btn secondary" id="text-summarizer-clear">Clear</button></div>' +
        '<div class="row"><label for="text-summarizer-output">Summary</label>' +
        '<textarea id="text-summarizer-output" rows="6" style="width:100%" readonly placeholder="Your summary will appear here."></textarea></div>' +
        '<p class="status" id="text-summarizer-status" role="status"></p>';

      bindGemini('text-summarizer');
      var STOP = {};
      ('a,an,the,and,or,but,if,then,else,when,at,by,for,with,about,against,between,into,through,during,before,after,above,below,to,from,up,down,in,out,on,off,over,under,again,further,once,here,there,all,any,both,each,few,more,most,other,some,such,no,nor,not,only,own,same,so,than,too,very,can,will,just,should,now,is,am,are,was,were,be,been,being,have,has,had,having,do,does,did,doing,would,could,shall,may,might,must,i,you,he,she,it,we,they,me,him,her,us,them,my,your,his,its,our,their,this,that,these,those,who,whom,which,what,whose,how,why,as,of,per,via,also,one,two,first,second').split(',').forEach(function (w) { STOP[w] = true; });

      el('text-summarizer-count').addEventListener('input', function () {
        el('text-summarizer-count-label').textContent = val('text-summarizer-count');
      });
      function doOffline() {
        var text = val('text-summarizer-input').trim();
        if (!text) { say('text-summarizer-status', 'Paste some text first.', false); return; }
        var sents = sentenceList(text);
        if (sents.length === 0) { say('text-summarizer-status', 'Could not find any sentences in that text.', false); return; }
        // Dedupe identical sentences first (a repeated sentence in the input
        // used to be picked twice and shown 3× in the summary).
        var seen = {};
        sents = sents.filter(function (s) {
          var k = s.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
          if (seen[k]) return false;
          seen[k] = true;
          return true;
        });
        var n = Math.min(parseInt(val('text-summarizer-count'), 10) || 3, sents.length);
        // Word frequencies, ignoring stopwords.
        var freq = {};
        sents.forEach(function (s) {
          s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).forEach(function (w) {
            if (w && !STOP[w]) freq[w] = (freq[w] || 0) + 1;
          });
        });
        var scored = sents.map(function (s, i) {
          var score = 0;
          s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).forEach(function (w) {
            if (w && !STOP[w]) score += freq[w] || 0;
          });
          // Slight preference for earlier sentences and for medium-length ones.
          score += Math.max(0, 2 - i * 0.2);
          return { i: i, s: s, score: score };
        });
        var top = scored.slice().sort(function (a, b) { return b.score - a.score; }).slice(0, n)
          .sort(function (a, b) { return a.i - b.i; });
        var summary = top.map(function (x) { return x.s; }).join(' ');
        setVal('text-summarizer-output', summary);
        say('text-summarizer-status', 'Offline summary: original ' + wordCount(text) + ' words, ' + sents.length + ' sentences. Summary: ' + wordCount(summary) + ' words, ' + top.length + ' sentence(s).', true);
      }
      el('text-summarizer-go').addEventListener('click', doOffline);
      el('text-summarizer-gemini').addEventListener('click', function () {
        var text = val('text-summarizer-input').trim();
        if (!text) { say('text-summarizer-status', 'Paste some text first.', false); return; }
        if (!geminiReady('text-summarizer', 'text-summarizer-status', 'The offline summary below still works.')) return;
        var prep = G.prepareText(text);
        var n = Math.min(parseInt(val('text-summarizer-count'), 10) || 3, 5);
        var prompt = 'Summarise the following text in exactly ' + n + ' sentence(s). Keep only the most important points, in the same language as the text. Do not add facts that are not in the text.\n\nText:\n' + prep.text;
        var btn = el('text-summarizer-gemini');
        btn.disabled = true;
        say('text-summarizer-status', 'Asking Gemini... (AI mode - your text is sent to Google Gemini.)' + (prep.note ? ' ' + prep.note : ''));
        G.generate({ prompt: prompt }).then(function (reply) {
          setVal('text-summarizer-output', reply);
          say('text-summarizer-status', 'Summary by Gemini (AI mode). Original: ' + wordCount(text) + ' words. Summary: ' + wordCount(reply) + ' words.', true);
        }).catch(function (err) {
          say('text-summarizer-status', 'Gemini could not summarise: ' + err.message + ' Falling back to the offline summary.', false);
          doOffline();
        }).finally(function () { btn.disabled = false; });
      });
      el('text-summarizer-copy').addEventListener('click', function () {
        copyText(val('text-summarizer-output'), 'text-summarizer-status', 'Summary copied.');
      });
      el('text-summarizer-download').addEventListener('click', function () {
        var t = val('text-summarizer-output');
        if (!t.trim()) { say('text-summarizer-status', 'Summarise something first.', false); return; }
        ctx.downloadText(t, 'summary.txt', 'text/plain');
        say('text-summarizer-status', 'summary.txt is ready to download — rename it below and click Download.', true);
      });
      el('text-summarizer-clear').addEventListener('click', function () {
        setVal('text-summarizer-input', ''); setVal('text-summarizer-output', '');
        say('text-summarizer-status', 'Cleared.', true);
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* 6. text-rewriter — local rule-based paraphrase helpers             */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'text-rewriter',
    name: 'Text Rewriter',
    category: 'ai',
    desc: 'Rewrite text with local paraphrase helpers',
    render: function (body, ctx) {
      body.innerHTML =
        '<p class="status">Local rules only — not a neural model. It swaps words from a built-in dictionary, fixes tone and can reorder sentences. Results are a starting point, not a perfect paraphrase.</p>' +
        geminiBox('text-rewriter') +
        '<div class="row"><label for="text-rewriter-input">Original text</label>' +
        '<textarea id="text-rewriter-input" rows="8" style="width:100%" placeholder="Paste the text you want to rewrite..."></textarea></div>' +
        '<div class="row"><label for="text-rewriter-mode">Style</label>' +
        '<select id="text-rewriter-mode"><option value="formal">Formal</option><option value="casual">Casual</option><option value="shorter">Shorter</option><option value="longer">Longer</option></select> ' +
        '<label><input type="checkbox" id="text-rewriter-reorder"> Reorder sentences</label></div>' +
        '<div class="row"><button class="btn" id="text-rewriter-go">Rewrite</button> ' +
        '<button class="btn" id="text-rewriter-gemini">Rewrite with Gemini (AI)</button> ' +
        '<button class="btn secondary" id="text-rewriter-copy">Copy</button> ' +
        '<button class="btn secondary" id="text-rewriter-download">Download .txt</button> ' +
        '<button class="btn secondary" id="text-rewriter-clear">Clear</button></div>' +
        '<div class="row"><label for="text-rewriter-output">Rewritten text</label>' +
        '<textarea id="text-rewriter-output" rows="8" style="width:100%" readonly placeholder="The rewritten version will appear here."></textarea></div>' +
        '<p class="status" id="text-rewriter-status" role="status"></p>';

      bindGemini('text-rewriter');
      var SYN = { // generic synonym swaps (applied in every mode)
        big: 'large', small: 'tiny', fast: 'quick', happy: 'pleased', sad: 'unhappy',
        good: 'excellent', bad: 'poor', important: 'significant', help: 'assist',
        start: 'begin', end: 'finish', show: 'demonstrate', use: 'utilise',
        get: 'obtain', make: 'create', very: 'extremely', really: 'truly'
      };
      var FORMAL = {
        "can't": 'cannot', "won't": 'will not', "don't": 'do not', "doesn't": 'does not',
        "isn't": 'is not', "aren't": 'are not', "it's": 'it is', "that's": 'that is',
        'gonna': 'going to', 'wanna': 'want to', 'kinda': 'somewhat', 'lots of': 'many',
        'a lot': 'a great deal', 'cool': 'impressive', 'awesome': 'excellent',
        'kids': 'children', 'guys': 'people', 'stuff': 'items', 'yeah': 'yes'
      };
      var CASUAL = {
        cannot: "can't", 'will not': "won't", 'do not': "don't", 'does not': "doesn't",
        'is not': "isn't", 'are not': "aren't", 'it is': "it's", 'that is': "that's",
        'utilise': 'use', 'obtain': 'get', 'assist': 'help', 'demonstrate': 'show',
        'significant': 'important', 'excellent': 'great', 'children': 'kids'
      };
      var FILLER = ['actually', 'basically', 'just', 'really', 'very', 'quite', 'literally', 'in fact'];
      function swapWords(text, dict) {
        Object.keys(dict).forEach(function (key) {
          var re = new RegExp('\\b' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi');
          text = text.replace(re, function (match) {
            var rep = dict[key];
            if (/^[A-Z]/.test(match)) rep = rep.charAt(0).toUpperCase() + rep.slice(1);
            return rep;
          });
        });
        return text;
      }
      function doOffline() {
        var text = val('text-rewriter-input').trim();
        if (!text) { say('text-rewriter-status', 'Paste some text first.', false); return; }
        var mode = val('text-rewriter-mode');
        var out = text;
        if (mode === 'formal') { out = swapWords(out, FORMAL); out = swapWords(out, SYN); }
        else if (mode === 'casual') { out = swapWords(out, CASUAL); }
        else if (mode === 'shorter') {
          out = swapWords(out, SYN);
          FILLER.forEach(function (f) {
            out = out.replace(new RegExp('\\b' + f + '\\b\\s*', 'gi'), '');
          });
          // Drop the weakest sentence if there are more than two.
          var s = sentenceList(out);
          if (s.length > 2) {
            var shortest = s.reduce(function (a, b) { return a.length <= b.length ? a : b; });
            out = s.filter(function (x) { return x !== shortest; }).join(' ');
          }
        } else if (mode === 'longer') {
          out = swapWords(out, SYN);
          var sents = sentenceList(out);
          out = sents.map(function (s) {
            return s + ' In other words, this point matters because it shapes how the reader understands the whole idea.';
          }).join(' ');
        }
        if (el('text-rewriter-reorder').checked) {
          var parts = sentenceList(out);
          if (parts.length > 1) {
            // Move the last sentence to the front — a simple, visible reorder.
            out = [parts[parts.length - 1]].concat(parts.slice(0, -1)).join(' ');
          }
        }
        out = out.replace(/\s+([,.!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
        setVal('text-rewriter-output', out);
        if (out === text) {
          // Honest message instead of silently returning the input unchanged
          // (no synonym matched): the user should know nothing changed.
          say('text-rewriter-status', 'No words changed — the local rules found no synonyms for this text. Try different wording, or use Rewrite with Gemini (AI).', false);
          return;
        }
        say('text-rewriter-status', 'Rewritten offline in ' + mode + ' style using local word swaps' +
          (el('text-rewriter-reorder').checked ? ' with sentences reordered' : '') +
          '. Original: ' + wordCount(text) + ' words. Rewritten: ' + wordCount(out) + ' words.', true);
      }
      el('text-rewriter-go').addEventListener('click', doOffline);
      el('text-rewriter-gemini').addEventListener('click', function () {
        var text = val('text-rewriter-input').trim();
        if (!text) { say('text-rewriter-status', 'Paste some text first.', false); return; }
        if (!geminiReady('text-rewriter', 'text-rewriter-status', 'The offline rewrite below still works.')) return;
        var mode = val('text-rewriter-mode');
        var prep = G.prepareText(text);
        var prompt = 'Rewrite the following text in a ' + mode + ' style. Keep the meaning and facts the same; do not add new information. Return only the rewritten text.' +
          (el('text-rewriter-reorder').checked ? ' Reorder the sentences so the most important point comes first.' : '') +
          '\n\nText:\n' + prep.text;
        var btn = el('text-rewriter-gemini');
        btn.disabled = true;
        say('text-rewriter-status', 'Asking Gemini... (AI mode - your text is sent to Google Gemini.)' + (prep.note ? ' ' + prep.note : ''));
        G.generate({ prompt: prompt }).then(function (reply) {
          setVal('text-rewriter-output', reply);
          say('text-rewriter-status', 'Rewritten with Gemini (AI mode) in ' + mode + ' style. Original: ' + wordCount(text) + ' words. Rewritten: ' + wordCount(reply) + ' words.', true);
        }).catch(function (err) {
          say('text-rewriter-status', 'Gemini could not rewrite: ' + err.message + ' Falling back to the offline rewrite.', false);
          doOffline();
        }).finally(function () { btn.disabled = false; });
      });
      el('text-rewriter-copy').addEventListener('click', function () {
        copyText(val('text-rewriter-output'), 'text-rewriter-status', 'Rewritten text copied.');
      });
      el('text-rewriter-download').addEventListener('click', function () {
        var t = val('text-rewriter-output');
        if (!t.trim()) { say('text-rewriter-status', 'Rewrite something first.', false); return; }
        ctx.downloadText(t, 'rewritten-text.txt', 'text/plain');
        say('text-rewriter-status', 'rewritten-text.txt is ready to download — rename it below and click Download.', true);
      });
      el('text-rewriter-clear').addEventListener('click', function () {
        setVal('text-rewriter-input', ''); setVal('text-rewriter-output', '');
        say('text-rewriter-status', 'Cleared.', true);
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* 7. text-translator — MyMemory API, honest offline fallback         */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'text-translator',
    name: 'Text Translator',
    category: 'ai',
    desc: 'Translate text (free API fallback, no key)',
    render: function (body, ctx) {
      body.innerHTML =
        '<p class="status">Translates English text using the free MyMemory API (no key, no signup). Translation needs internet. If you are offline, a small built-in English-Urdu word list is offered instead — clearly labelled, and only for Urdu.</p>' +
        geminiBox('text-translator') +
        '<div class="row"><label for="text-translator-input">English text</label>' +
        '<textarea id="text-translator-input" rows="6" style="width:100%" placeholder="e.g. Hello, thank you very much. How are you?"></textarea></div>' +
        '<div class="row"><label for="text-translator-lang">Translate to</label>' +
        '<select id="text-translator-lang"><option value="ur">Urdu</option><option value="es">Spanish</option><option value="fr">French</option><option value="de">German</option><option value="ar">Arabic</option><option value="en">English</option></select> ' +
        '<button class="btn" id="text-translator-go">Translate</button> ' +
        '<button class="btn" id="text-translator-gemini">Translate with Gemini (AI)</button> ' +
        '<button class="btn secondary" id="text-translator-offline">Offline word lookup (Urdu)</button> ' +
        '<button class="btn secondary" id="text-translator-copy">Copy</button> ' +
        '<button class="btn secondary" id="text-translator-clear">Clear</button></div>' +
        '<div class="row"><label for="text-translator-output">Translation</label>' +
        '<textarea id="text-translator-output" rows="6" style="width:100%" readonly placeholder="The translation will appear here."></textarea></div>' +
        '<p class="status" id="text-translator-status" role="status"></p>';

      bindGemini('text-translator');
      var LANG_NAMES = { ur: 'Urdu', es: 'Spanish', fr: 'French', de: 'German', ar: 'Arabic', en: 'English' };
      // Small built-in English -> Urdu dictionary (offline fallback, Urdu only).
      var URDU = {
        hello: 'ہیلو', hi: 'ہیلو', 'thank you': 'شکریہ', thanks: 'شکریہ', please: 'براہ کرم',
        yes: 'جی ہاں', no: 'نہیں', good: 'اچھا', 'good morning': 'صبح بخیر', 'good night': 'شب بخیر',
        how: 'کیسے', are: 'ہیں', you: 'آپ', i: 'میں', love: 'محبت', friend: 'دوست',
        water: 'پانی', food: 'کھانا', house: 'گھر', book: 'کتاب', school: 'اسکول',
        today: 'آج', tomorrow: 'کل', welcome: 'خوش آمدید', sorry: 'معاف کیجیے', help: 'مدد',
        happy: 'خوش', sad: 'اداس', big: 'بڑا', small: 'چھوٹا', beautiful: 'خوبصورت',
        morning: 'صبح', night: 'رات', day: 'دن', time: 'وقت', money: 'پیسہ', work: 'کام'
      };
      function offlineUrdu(text) {
        var lower = ' ' + text.toLowerCase().replace(/[^a-z\s]/g, ' ') + ' ';
        var out = text;
        // Multi-word phrases first so "thank you" beats "thank" + "you".
        Object.keys(URDU).sort(function (a, b) { return b.length - a.length; }).forEach(function (phrase) {
          var re = new RegExp('\\b' + phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi');
          out = out.replace(re, URDU[phrase]);
        });
        return out;
      }
      function offlineLookup() {
        var text = val('text-translator-input').trim();
        if (!text) { say('text-translator-status', 'Enter some English text first.', false); return; }
        var translated = offlineUrdu(text);
        setVal('text-translator-output', translated);
        var matched = Object.keys(URDU).filter(function (w) {
          return new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(text);
        });
        say('text-translator-status', 'Offline fallback — word-by-word, English-Urdu dictionary only, not a full translation. ' +
          (matched.length ? 'Matched words: ' + matched.join(', ') + '. Words not in the dictionary were left in English.' : 'No words matched the small built-in dictionary.'), true);
      }
      el('text-translator-offline').addEventListener('click', offlineLookup);
      function doMyMemory(text, lang) {
        say('text-translator-status', 'Translating to ' + (LANG_NAMES[lang] || lang) + ' via MyMemory...');
        var url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=en|' + lang;
        fetch(url).then(function (resp) {
          if (!resp.ok) throw new Error('HTTP ' + resp.status);
          return resp.json();
        }).then(function (data) {
          var t = data && data.responseData && data.responseData.translatedText;
          if (!t || t === 'QUERY LENGTH LIMIT EXCEEDED' || /MYMEMORY WARNING/i.test(t)) {
            throw new Error('MyMemory returned no usable translation.');
          }
          setVal('text-translator-output', t);
          var note = data.responseStatus === 429 ? ' (MyMemory rate limit — try a shorter text later.)' : '';
          say('text-translator-status', 'Translated to ' + (LANG_NAMES[lang] || lang) + ' via MyMemory.' + note, true);
        }).catch(function () {
          if (lang === 'ur') {
            // Honest offline fallback for Urdu only, clearly labelled.
            var translated = offlineUrdu(text);
            setVal('text-translator-output', translated);
            say('text-translator-status', 'Translation needs internet — MyMemory API unreachable. Showing the offline fallback instead: word-by-word, English-Urdu dictionary only, not a full translation.', false);
          } else {
            setVal('text-translator-output', '');
            say('text-translator-status', 'Translation needs internet — MyMemory API unreachable', false);
          }
        });
      }
      function doGemini(text, lang) {
        var prep = G.prepareText(text);
        say('text-translator-status', 'Translating to ' + (LANG_NAMES[lang] || lang) + ' with Gemini (AI mode)...' + (prep.note ? ' ' + prep.note : ''));
        G.generate({ prompt: 'Translate the following English text into ' + (LANG_NAMES[lang] || lang) + '. Return only the translation, no explanation.\n\nText:\n' + prep.text }).then(function (t) {
          setVal('text-translator-output', t);
          say('text-translator-status', 'Translated to ' + (LANG_NAMES[lang] || lang) + ' with Gemini (AI mode).', true);
        }).catch(function (err) {
          say('text-translator-status', 'Gemini could not translate: ' + err.message + ' Trying MyMemory instead.', false);
          doMyMemory(text, lang);
        });
      }
      el('text-translator-go').addEventListener('click', function () {
        var text = val('text-translator-input').trim();
        var lang = val('text-translator-lang');
        if (!text) { say('text-translator-status', 'Enter some English text first.', false); return; }
        if (lang === 'en') {
          setVal('text-translator-output', text);
          say('text-translator-status', 'Target language is English, so the text is unchanged.', true);
          return;
        }
        if (G && G.isConfigured()) { doGemini(text, lang); return; }
        doMyMemory(text, lang);
      });
      el('text-translator-gemini').addEventListener('click', function () {
        var text = val('text-translator-input').trim();
        var lang = val('text-translator-lang');
        if (!text) { say('text-translator-status', 'Enter some English text first.', false); return; }
        if (lang === 'en') {
          setVal('text-translator-output', text);
          say('text-translator-status', 'Target language is English, so the text is unchanged.', true);
          return;
        }
        if (!geminiReady('text-translator', 'text-translator-status', 'The MyMemory translation below still works.')) return;
        doGemini(text, lang);
      });
      el('text-translator-copy').addEventListener('click', function () {
        copyText(val('text-translator-output'), 'text-translator-status', 'Translation copied.');
      });
      el('text-translator-clear').addEventListener('click', function () {
        setVal('text-translator-input', ''); setVal('text-translator-output', '');
        say('text-translator-status', 'Cleared.', true);
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* 8. ai-response-formatter                                            */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'ai-response-formatter',
    name: 'AI Response Formatter',
    category: 'ai',
    desc: 'Clean up messy AI output',
    render: function (body, ctx) {
      body.innerHTML =
        '<div class="row"><label for="ai-response-formatter-input">Paste AI output</label>' +
        '<textarea id="ai-response-formatter-input" rows="9" style="width:100%" placeholder="Paste messy AI output here — extra blank lines, broken bullets, ALL CAPS headings..."></textarea></div>' +
        '<div class="row"><label><input type="checkbox" id="ai-response-formatter-strip-fences"> Strip markdown code fences (```) when cleaning</label></div>' +
        geminiBox('ai-response-formatter') +
        '<div class="row"><button class="btn" id="ai-response-formatter-blank">Remove extra blank lines</button> ' +
        '<button class="btn" id="ai-response-formatter-bullets">Fix bullet formatting</button> ' +
        '<button class="btn" id="ai-response-formatter-headings">Convert to Markdown headings</button> ' +
        '<button class="btn" id="ai-response-formatter-all">Clean all</button> ' +
        '<button class="btn" id="ai-response-formatter-gemini">Clean with Gemini (AI)</button></div>' +
        '<div class="row"><button class="btn secondary" id="ai-response-formatter-copy">Copy</button> ' +
        '<button class="btn secondary" id="ai-response-formatter-download">Download .txt</button> ' +
        '<button class="btn secondary" id="ai-response-formatter-clear">Clear</button></div>' +
        '<div class="row"><label for="ai-response-formatter-output">Cleaned output</label>' +
        '<textarea id="ai-response-formatter-output" rows="9" style="width:100%" readonly placeholder="The cleaned-up version will appear here."></textarea></div>' +
        '<p class="status" id="ai-response-formatter-status" role="status"></p>';

      bindGemini('ai-response-formatter');
      function currentText() { return val('ai-response-formatter-input'); }
      function applyResult(text, msg) {
        setVal('ai-response-formatter-input', text);
        setVal('ai-response-formatter-output', text);
        say('ai-response-formatter-status', msg, true);
      }
      function guard() {
        if (!currentText().trim()) { say('ai-response-formatter-status', 'Paste some AI output first.', false); return false; }
        return true;
      }
      function stripFencesIfChecked(t) {
        if (!el('ai-response-formatter-strip-fences').checked) return t;
        return t.replace(/^```[a-z]*\s*$/gim, '').replace(/^```\s*$/gm, '');
      }
      function removeBlankLines(t) {
        t = stripFencesIfChecked(t);
        return t.replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '').replace(/[ \t]+$/gm, '');
      }
      function fixBullets(t) {
        t = stripFencesIfChecked(t);
        return t.split('\n').map(function (line) {
          var trimmed = line.trim();
          if (/^[-*•]\s*/.test(trimmed)) return '- ' + trimmed.replace(/^[-*•]\s*/, '');
          if (/^\d+[.)]\s+/.test(trimmed)) return trimmed; // keep numbered lists as-is
          if (/^[a-z]\)\s+/i.test(trimmed)) return '- ' + trimmed.replace(/^[a-z]\)\s+/i, '');
          return line;
        }).join('\n').replace(/\n{3,}/g, '\n\n');
      }
      function toHeadings(t) {
        t = stripFencesIfChecked(t);
        return t.split('\n').map(function (line) {
          var trimmed = line.trim();
          // ALL-CAPS short lines become ## headings; "Title:" lines become ## too.
          if (/^[A-Z][A-Z0-9 ,&'’\-:]{3,60}$/.test(trimmed) && !/[.!?]$/.test(trimmed) && trimmed.indexOf('- ') !== 0) {
            return '## ' + trimmed.charAt(0) + trimmed.slice(1).toLowerCase();
          }
          if (/^[A-Z][A-Za-z0-9 ,&'’\-]{3,50}:$/.test(trimmed)) {
            return '## ' + trimmed.replace(/:$/, '');
          }
          return line;
        }).join('\n');
      }
      el('ai-response-formatter-blank').addEventListener('click', function () {
        if (!guard()) return;
        applyResult(removeBlankLines(currentText()), 'Extra blank lines removed. ' + (el('ai-response-formatter-strip-fences').checked ? 'Code fences stripped.' : ''));
      });
      el('ai-response-formatter-bullets').addEventListener('click', function () {
        if (!guard()) return;
        applyResult(fixBullets(currentText()), 'Bullet formatting fixed — bullets now use "- " consistently.');
      });
      el('ai-response-formatter-headings').addEventListener('click', function () {
        if (!guard()) return;
        applyResult(toHeadings(currentText()), 'ALL-CAPS lines and "Title:" lines converted to Markdown (##) headings.');
      });
      el('ai-response-formatter-all').addEventListener('click', function () {
        if (!guard()) return;
        var t = toHeadings(fixBullets(removeBlankLines(currentText())));
        applyResult(t, 'Cleaned: blank lines removed, bullets fixed, headings converted' + (el('ai-response-formatter-strip-fences').checked ? ', code fences stripped' : '') + '.');
      });
      el('ai-response-formatter-gemini').addEventListener('click', function () {
        if (!guard()) return;
        if (!geminiReady('ai-response-formatter', 'ai-response-formatter-status', 'The offline cleaning buttons above still work.')) return;
        var prep = G.prepareText(currentText());
        var btn = el('ai-response-formatter-gemini');
        btn.disabled = true;
        say('ai-response-formatter-status', 'Asking Gemini... (AI mode - your text is sent to Google Gemini.)' + (prep.note ? ' ' + prep.note : ''));
        G.generate({ prompt: 'Clean up the following AI-generated text: remove extra blank lines, fix bullet formatting, turn ALL-CAPS lines into Markdown headings, and tidy spacing. Keep all the content and meaning. Return only the cleaned text.\n\nText:\n' + prep.text }).then(function (text) {
          applyResult(text, 'Cleaned with Gemini (AI mode).');
        }).catch(function (err) {
          say('ai-response-formatter-status', 'Gemini could not clean the text: ' + err.message + ' Use the offline cleaning buttons instead.', false);
        }).finally(function () { btn.disabled = false; });
      });
      el('ai-response-formatter-copy').addEventListener('click', function () {
        copyText(val('ai-response-formatter-output') || currentText(), 'ai-response-formatter-status', 'Cleaned output copied.');
      });
      el('ai-response-formatter-download').addEventListener('click', function () {
        var t = val('ai-response-formatter-output') || currentText();
        if (!t.trim()) { say('ai-response-formatter-status', 'Nothing to download — paste and clean some text first.', false); return; }
        ctx.downloadText(t, 'cleaned-ai-output.txt', 'text/plain');
        say('ai-response-formatter-status', 'cleaned-ai-output.txt is ready to download — rename it below and click Download.', true);
      });
      el('ai-response-formatter-clear').addEventListener('click', function () {
        setVal('ai-response-formatter-input', ''); setVal('ai-response-formatter-output', '');
        say('ai-response-formatter-status', 'Cleared.', true);
      });
    }
  });
})();
