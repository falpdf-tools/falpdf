// FalPDF — premium SPA shell (redesign 2026-12-02)
// Registry + routing preserved. Tool logic lives in assets/js/tools/*.js —
// this file only wraps it in the new UI. No backend, no auth, no build step.
window.FALPDF = window.FALPDF || {};
(function(){
  var tools = [];
  var CATS = {
    'ai': 'AI & Productivity', 'pdf': 'PDF & Document', 'image': 'Image & Design',
    'dev': 'Developer & Internet', 'personal': 'Personal Utilities', 'ai-features': 'Local AI Features'
  };
  // PDF sub-categories used in the All Tools directory (real tools only)
  var PDF_SUBS = {
    'organize': { label: 'Organize PDF', slugs: ['pdf-merger','pdf-splitter','pdf-page-organizer','pdf-page-numbering'] },
    'optimize': { label: 'Optimize PDF', slugs: ['pdf-compressor'] },
    'to-pdf':   { label: 'Convert to PDF', slugs: ['jpg-to-pdf','document-converter','screenshot-to-pdf'] },
    'from-pdf': { label: 'Convert from PDF', slugs: ['pdf-to-jpg','pdf-to-text'] },
    'edit':     { label: 'Edit PDF', slugs: ['pdf-watermark','word-counter','text-diff-checker'] },
    'security': { label: 'Security & Protection', slugs: [] }
  };
  var POPULAR_PDF = ['pdf-merger','pdf-splitter','pdf-compressor','pdf-to-jpg','jpg-to-pdf','pdf-page-organizer'];
  var POPULAR = ['pdf-merger','pdf-compressor','image-compressor','qr-code-generator','password-generator','jpg-to-pdf','word-counter','json-formatter'];
  // Clean-URL aliases for the brief's names (only where a real tool exists)
  var ALIASES = { 'merge-pdf':'pdf-merger', 'split-pdf':'pdf-splitter', 'compress-pdf':'pdf-compressor' };
  window.FALPDF.CATS = CATS; window.FALPDF.ALIASES = ALIASES;
  window.FALPDF.register = function(t){ if(t && t.slug && typeof t.render === 'function') tools.push(t); };
  window.FALPDF.tools = tools;

  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function bySlug(s){ for(var i=0;i<tools.length;i++) if(tools[i].slug===s) return tools[i]; return null; }
  var loadedScripts = {};
  function loadScript(src){
    if(loadedScripts[src]) return loadedScripts[src];
    loadedScripts[src] = new Promise(function(res,rej){
      var s=document.createElement('script'); s.src=src; s.onload=function(){res();}; s.onerror=function(){rej(new Error('Failed to load '+src));}; document.head.appendChild(s);
    });
    return loadedScripts[src];
  }
  function downloadBlob(blob, name){
    var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 800);
    toast('Download started — ' + name, 'success');
  }
  function downloadText(text, name, type){ downloadBlob(new Blob([text],{type:type||'text/plain'}), name); }
  function toast(el, msg, ok){
    if(!el) return; el.textContent = msg; el.className = 'status ' + (ok===false?'error':ok===true?'ok':'');
  }
  window.FALPDF.ctx = { loadScript: loadScript, downloadBlob: downloadBlob, downloadText: downloadText, toast: toast, esc: esc };

  /* ---------- Toasts (global, honest: only on real events) ---------- */
  function showToast(msg, kind){
    var root=document.getElementById('toast-root'); if(!root) return;
    var t=document.createElement('div'); t.className='toast'+(kind?' '+kind:''); t.textContent=msg; root.appendChild(t);
    setTimeout(function(){ if(t.parentNode) t.parentNode.removeChild(t); }, 4200);
  }
  window.FALPDF.toast = showToast;

  /* ---------- Theme ---------- */
  function applyTheme(theme){
    document.documentElement.setAttribute('data-theme', theme);
    try{ localStorage.setItem('falpdf-theme', theme); }catch(e){}
    var btn=document.getElementById('theme-toggle');
    if(btn) btn.setAttribute('aria-label', theme==='dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }
  function initTheme(){
    var saved=null; try{ saved=localStorage.getItem('falpdf-theme'); }catch(e){}
    var theme = saved || ((window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light');
    applyTheme(theme);
  }
  function toggleTheme(){
    var cur=document.documentElement.getAttribute('data-theme')==='dark' ? 'light' : 'dark';
    applyTheme(cur);
  }

  /* ---------- Recently used (localStorage, in-browser only) ---------- */
  function getRecent(){ try{ return JSON.parse(localStorage.getItem('falpdf-recent')||'[]'); }catch(e){ return []; } }
  function pushRecent(slug){
    try{
      var r=getRecent().filter(function(s){return s!==slug;}); r.unshift(slug); r=r.slice(0,6);
      localStorage.setItem('falpdf-recent', JSON.stringify(r));
    }catch(e){}
  }

  /* ---------- Icons (inline SVG, no emoji, no stock images) ---------- */
  var TINTS = {
    'pdf':        ['#EEEAFE','#7057F5'],
    'ai':         ['#E7F3FF','#1D4ED8'],
    'image':      ['#E5F8EF','#0F766E'],
    'dev':        ['#FFF0EC','#C2410C'],
    'personal':   ['#FFF7DC','#92400E'],
    'ai-features':['#EEEAFE','#7057F5']
  };
  function tintStyle(cat){ var t=TINTS[cat]||TINTS.pdf; return 'style="--tint:'+t[0]+';--tint-ink:'+t[1]+'"'; }
  function docIcon(){
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h6"/></svg>';
  }
  function iconFor(t){
    var s=t.slug;
    var wrap=function(inner){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+inner+'</svg>'; };
    var doc='<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>';
    if(s==='pdf-merger') return wrap('<rect x="2" y="7" width="9" height="12" rx="2"/><rect x="13" y="5" width="9" height="12" rx="2"/><path d="M11 13h2"/>');
    if(s==='pdf-splitter') return wrap('<path d="M12 3v18"/><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 9v6"/>');
    if(s==='pdf-compressor') return wrap(doc+'<path d="M12 11v6M9 14l3 3 3-3"/>');
    if(s==='pdf-to-jpg'||s==='image-to-webp'||s==='webp-to-png'||s==='image-format-converter') return wrap('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M3 17l5-5 4 4 3-3 6 6"/>');
    if(s==='jpg-to-pdf'||s==='screenshot-to-pdf') return wrap('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M3 17l5-5 4 4 3-3 6 6"/><path d="M12 12h.01"/>');
    if(s==='pdf-page-organizer') return wrap('<rect x="4" y="3" width="12" height="16" rx="2"/><path d="M16 8h3a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2H8"/>');
    if(s==='pdf-to-text'||s==='word-counter') return wrap(doc+'<path d="M9 13h6M9 17h4"/>');
    if(s==='pdf-page-numbering') return wrap(doc+'<path d="M9 13h6"/><circle cx="15" cy="17" r="2.4"/><path d="M14.4 17h1.2"/>');
    if(s==='pdf-watermark') return wrap(doc+'<path d="M12 21s-4.5-4.6-4.5-8a4.5 4.5 0 0 1 9 0c0 3.4-4.5 8-4.5 8z"/>');
    if(s==='text-diff-checker') return wrap('<path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3"/><path d="M12 8v8M8 12h8"/>');
    if(s==='document-converter') return wrap(doc+'<path d="M4 12h16M12 4v16"/>');
    if(s==='image-compressor') return wrap('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 12h8M8 16h5"/>');
    if(s==='image-resizer'||s==='social-media-image-resizer') return wrap('<rect x="3" y="5" width="14" height="14" rx="2"/><path d="M17 8h4v4M21 8l-7 7"/>');
    if(s==='image-cropper') return wrap('<path d="M6 2v16a2 2 0 0 0 2 2h14M2 6h16a2 2 0 0 1 2 2v14"/><rect x="7" y="7" width="10" height="10" rx="1"/>');
    if(s==='background-remover') return wrap('<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>');
    if(s==='image-color-picker'||s==='color-picker-hex-converter') return wrap('<circle cx="12" cy="12" r="9"/><path d="M12 12l5-5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>');
    if(s==='qr-code-generator'||s==='qr-code-scanner') return wrap('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM21 14v7h-7"/>');
    if(s==='password-generator') return wrap('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="16" r="1.4" fill="currentColor"/>');
    if(s==='json-formatter'||s==='json-validator') return wrap('<path d="M8 4c-2 0-3 1.5-3 3v2c0 1 .5 2 1.5 2S5 12 5 13v2c0 1.5 1 3 3 3M16 4c2 0 3 1.5 3 3v2c0 1-.5 2-1.5 2S19 12 19 13v2c0 1.5-1 3-3 3"/>');
    if(s==='base64-encoder-decoder'||s==='url-encoder-decoder') return wrap('<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7L12.5 19"/>');
    if(s==='uuid-generator') return wrap('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h.01M11 14h.01M15 14h.01"/>');
    if(s==='html-previewer') return wrap('<path d="M8 6l-6 6 6 6M16 6l6 6-6 6"/>');
    if(s==='ai-prompt-generator'||s==='prompt-formatter'||s==='ai-response-formatter') return wrap('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>');
    if(s==='prompt-organizer') return wrap('<path d="M4 6h16M4 12h10M4 18h7"/><circle cx="19" cy="16" r="2.4"/>');
    if(s==='markdown-editor') return wrap(doc+'<path d="M9 13h6M9 17h6"/>');
    if(s==='text-summarizer') return wrap('<path d="M4 6h16M4 10h16M4 14h10M4 18h7"/>');
    if(s==='text-rewriter') return wrap('<path d="M17 3l4 4L8 20H4v-4z"/><path d="M14 6l4 4"/>');
    if(s==='text-translator') return wrap('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z"/>');
    if(s==='local-ai-chat') return wrap('<path d="M21 12a9 9 0 1 1-4.5-7.8"/><path d="M8 12h8M8 15h5"/>');
    if(s==='audio-to-text') return wrap('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>');
    if(s==='speech-to-text') return wrap('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>');
    if(s==='image-to-text') return wrap('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h6M7 13h10M7 17h4"/>');
    if(s==='ai-image-description') return wrap('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M3 17l5-5 4 4 3-3 6 6"/><path d="M17 7h.01"/>');
    if(s==='age-calculator'||s==='date-difference-calculator') return wrap('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>');
    if(s==='percentage-calculator'||s==='discount-calculator') return wrap('<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>');
    if(s==='emi-calculator') return wrap('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>');
    if(s==='unit-converter') return wrap('<path d="M4 9h13l-3-3M20 15H7l3 3"/>');
    if(s==='time-zone-converter') return wrap('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
    if(s==='pomodoro-timer') return wrap('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>');
    if(s==='text-case-converter') return wrap('<path d="M5 18L9 6l4 12M6.5 14h5M14 18l2.5-6 2.5 6M15 16h3"/>');
    if(s==='typing-speed-tester') return wrap('<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>');
    return wrap(doc);
  }
  function toolIllustration(t){
    // Larger version of the tool icon inside a soft document composition
    return '<div class="tool-ico" '+tintStyle(t.category)+'>'+iconFor(t)+'</div>';
  }

  /* ---------- Cards & grids ---------- */
  function card(t){
    return '<a class="card reveal in" href="#/'+esc(t.slug)+'" '+tintStyle(t.category)+'>'
      + '<span class="badge">'+esc(CATS[t.category]||t.category)+'</span>'
      + '<span class="tool-ico">'+iconFor(t)+'</span>'
      + '<h3>'+esc(t.name)+'<span class="arrow" aria-hidden="true">&rarr;</span></h3>'
      + '<p>'+esc(t.desc||'')+'</p></a>';
  }
  function heroArt(){
    return '<svg viewBox="0 0 860 320" role="img" aria-label="PDF documents being merged, compressed and organised" fill="none">'
    + '<defs><linearGradient id="hg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7057F5"/><stop offset="1" stop-color="#2563EB"/></linearGradient>'
    + '<linearGradient id="hg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38BDF8"/><stop offset="1" stop-color="#2563EB"/></linearGradient></defs>'
    + '<rect x="60" y="70" width="180" height="220" rx="16" fill="#FFFFFF" stroke="#E7E7EF" stroke-width="1.5" transform="rotate(-8 150 180)"/>'
    + '<rect x="330" y="50" width="200" height="240" rx="16" fill="#FFFFFF" stroke="#E7E7EF" stroke-width="1.5"/>'
    + '<rect x="620" y="80" width="180" height="210" rx="16" fill="#FFFFFF" stroke="#E7E7EF" stroke-width="1.5" transform="rotate(8 710 185)"/>'
    + '<path d="M360 90h140M360 120h140M360 150h100" stroke="#7057F5" stroke-width="7" stroke-linecap="round" opacity=".85"/>'
    + '<path d="M360 190h140" stroke="#E7E7EF" stroke-width="7" stroke-linecap="round"/>'
    + '<rect x="360" y="215" width="110" height="34" rx="17" fill="#EEEAFE"/><text x="415" y="238" text-anchor="middle" font-family="Inter,sans-serif" font-size="14" font-weight="700" fill="#7057F5">PDF</text>'
    + '<g class="float-slow"><rect x="90" y="40" width="150" height="46" rx="12" fill="url(#hg1)"/><text x="165" y="69" text-anchor="middle" font-family="Inter,sans-serif" font-size="14" font-weight="700" fill="#fff">merged.pdf ✓</text></g>'
    + '<g class="float-slow2"><rect x="610" y="30" width="170" height="46" rx="12" fill="url(#hg2)"/><text x="695" y="59" text-anchor="middle" font-family="Inter,sans-serif" font-size="14" font-weight="700" fill="#fff">2.4 MB → 800 KB</text></g>'
    + '<g><circle cx="430" cy="285" r="26" fill="#E5F8EF"/><path d="M420 285l7 7 13-14" stroke="#0F766E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>'
    + '<circle cx="120" cy="300" r="10" fill="#FFF7DC"/><circle cx="760" cy="290" r="8" fill="#FFF0EC"/><circle cx="290" cy="24" r="7" fill="#E7F3FF"/>'
    + '</svg>';
  }

  /* ---------- Homepage ---------- */
  function homeHTML(){
    var popular = POPULAR_PDF.map(bySlug).filter(Boolean).map(card).join('');
    var all = tools.map(card).join('');
    var recent = getRecent().map(bySlug).filter(Boolean);
    var recentHTML = recent.length ? '<h2 class="section-title">Recently used</h2><div class="grid">'+recent.map(card).join('')+'</div>' : '';
    var chips = '<button class="chip active" data-cat="all">All tools</button>' + Object.keys(CATS).map(function(c){ return '<button class="chip" data-cat="'+c+'">'+esc(CATS[c])+'</button>'; }).join('');
    var features = [
      ['#EEEAFE','#7057F5','100% in your browser','Files are processed on your device. Nothing is uploaded to a server — ever.'],
      ['#E7F3FF','#1D4ED8','No signup, no cost','Every tool is free to use. No account, no email, no API key required.'],
      ['#E5F8EF','#0F766E','55 tools in one place','PDF, image, AI, developer and everyday utilities — all in a single workspace.'],
      ['#FFF0EC','#C2410C','Fast and lightweight','Static pages that load instantly, with libraries fetched only when a tool needs them.'],
      ['#FFF7DC','#92400E','Light &amp; dark modes','A comfortable theme for day and night, with your choice remembered.'],
      ['#EEEAFE','#7057F5','Honest about limits','Tools that need a download or a camera say so plainly instead of pretending to work.']
    ].map(function(f){
      return '<div class="feature reveal in"><div class="f-ico" style="background:'+f[0]+';color:'+f[1]+'">'+docIcon()+'</div><h3>'+f[2]+'</h3><p>'+f[3]+'</p></div>';
    }).join('');
    var faqs = [
      ['Are my files uploaded anywhere?','No. Every tool runs in your browser. Your files never leave your device — there is no server processing them.'],
      ['Do I need an account?','No. There is no login system and no signup. The Login / Sign Up buttons simply explain that no account is needed.'],
      ['Is FalPDF really free?','Yes. All 55 tools are free. The site is hosted free on GitHub Pages and has no paid tier.'],
      ['Which PDF tools are available?','PDF Merger, Splitter, Compressor, PDF to JPG, JPG to PDF, Page Organizer, PDF to Text, Page Numbering, Watermark, Word Counter, Text Diff Checker and Document Converter. Protect PDF, Unlock PDF and PDF to Word are not available in this version.'],
      ['Why do some AI tools download a model?','Local AI features run a small model in your browser on first use. That download can be large, so each of those tools also offers a labelled offline fallback.'],
      ['Does it work on mobile?','Yes. The site is responsive — the hero stacks to one column, cards stack, and upload areas go full-width on small screens.']
    ].map(function(f){
      return '<details class="faq-item"><summary>'+f[0]+'</summary><p>'+f[1]+'</p></details>';
    }).join('');
    return ''
    + '<section class="hero" id="home"><span class="hero-eyebrow"><span class="dot"></span> 55 free tools &middot; No signup &middot; 100% in your browser</span>'
    + '<h1>Everything You Need to <span class="grad">Work With PDFs.</span></h1>'
    + '<p class="lead">Convert, edit, compress, merge, and organize your PDFs with powerful tools designed to make your work easier.</p>'
    + '<div class="hero-ctas"><a class="btn" href="#/tools">Explore All Tools</a><a class="btn secondary" href="#/pdf-merger">Get Started</a></div>'
    + '<div class="hero-stats"><span><b>55</b> tools</span><span><b>12</b> PDF tools</span><span><b>0</b> uploads to a server</span><span><b>$0</b> forever</span></div>'
    + '<div class="hero-art">'+heroArt()+'</div>'
    + '<div style="margin-top:26px"><input id="q" class="search" type="text" placeholder="Search tools — try &quot;merge pdf&quot; or &quot;qr&quot;..." aria-label="Search tools"></div>'
    + '<div><span class="privacy">Your files never leave your browser — processing happens on your device.</span></div></section>'
    + '<section class="section" id="popular"><div class="section-head"><div><p class="kicker">Most loved</p><h2 class="section-title">Popular PDF Tools</h2><p class="section-sub">The PDF tools people reach for first — merge, split, compress and convert.</p></div></div><div class="grid">'+popular+'</div></section>'
    + '<section class="section" id="tools"><div class="section-head"><div><p class="kicker">Directory</p><h2 class="section-title">All Tools (<span id="count">'+tools.length+'</span>)</h2><p class="section-sub">Search or filter the complete directory. PDF tools are grouped by what they do.</p></div></div>'
    + '<div class="filters" id="filters">'+chips+'</div>'
    + '<div class="subfilters" id="subfilters" hidden></div>'
    + '<div class="grid" id="all-grid">'+all+'</div>'
    + '<div class="empty-state" id="empty-state" hidden><div class="big"><svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="#7057F5" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg></div><h3>No tools match that search</h3><p>Try a different word, or clear the search and browse a category instead.</p><button class="btn secondary small" id="clear-search" type="button">Clear search</button></div>'
    + '<p class="status" style="margin-top:14px">If a tool needs a library (for example pdf-lib), it loads it from a CDN when you open that tool. If you are offline, that tool will show an honest error instead of pretending to work.</p></section>'
    + recentHTML
    + '<section class="section" id="features"><p class="kicker">Why FalPDF</p><h2 class="section-title">Why Choose Our PDF Tools?</h2><p class="section-sub">Built to be private, fast and genuinely free — not a trial with a paywall at the end.</p><div class="feature-grid">'+features+'</div></section>'
    + '<section class="section" id="how"><p class="kicker">How it works</p><h2 class="section-title">Three steps, no learning curve</h2><div class="steps">'
    + '<div class="step reveal in"><div class="step-num">1</div><h3>Upload your PDF</h3><p>Drag and drop your file, or browse to choose it. It stays on your device.</p><div class="step-art"><svg viewBox="0 0 200 60" fill="none"><rect x="60" y="6" width="80" height="48" rx="10" fill="#EEEAFE"/><path d="M100 40V22M92 28l8-8 8 8" stroke="#7057F5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>'
    + '<div class="step reveal in"><div class="step-num">2</div><h3>Choose your operation</h3><p>Pick a tool and set its options — pages, quality, watermark text, and more.</p><div class="step-art"><svg viewBox="0 0 200 60" fill="none"><rect x="30" y="14" width="60" height="32" rx="9" fill="#E7F3FF"/><rect x="110" y="14" width="60" height="32" rx="9" fill="#E5F8EF"/><path d="M90 30h20" stroke="#7057F5" stroke-width="3" stroke-linecap="round"/></svg></div></div>'
    + '<div class="step reveal in"><div class="step-num">3</div><h3>Download your file</h3><p>Processing finishes in your browser and the result downloads straight to you.</p><div class="step-art"><svg viewBox="0 0 200 60" fill="none"><rect x="60" y="6" width="80" height="48" rx="10" fill="#E5F8EF"/><path d="M100 18v18M92 30l8 8 8-8" stroke="#0F766E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>'
    + '</div></section>'
    + '<section class="section" id="faq"><p class="kicker">Questions</p><h2 class="section-title">Frequently Asked Questions</h2>'+faqs+'</section>'
    + '<section class="section"><div class="cta-band"><img class="cta-logo" src="assets/img/logo-mark.png" alt="FalPDF logo" width="64" height="64"><h2>Start working with your PDFs — free, right now.</h2><p>No account, no upload, no waiting. Pick a tool and get your file back in seconds.</p><a class="btn" href="#/pdf-merger">Try PDF Merger &rarr;</a></div></section>';
  }
  function bindHome(){
    var q=document.getElementById('q'), grid=document.getElementById('all-grid'), count=document.getElementById('count'),
        empty=document.getElementById('empty-state'), subs=document.getElementById('subfilters');
    var curCat='all', curSub='all';
    function subChips(){
      if(curCat!=='pdf'){ subs.hidden=true; subs.innerHTML=''; return; }
      subs.hidden=false;
      subs.innerHTML='<button class="chip active" data-sub="all">All PDF tools</button>' + Object.keys(PDF_SUBS).map(function(k){
        return '<button class="chip" data-sub="'+k+'">'+esc(PDF_SUBS[k].label)+'</button>';
      }).join('');
      Array.prototype.forEach.call(subs.querySelectorAll('.chip'), function(b){
        b.addEventListener('click', function(){
          Array.prototype.forEach.call(subs.querySelectorAll('.chip'), function(x){x.classList.remove('active');});
          b.classList.add('active'); curSub=b.getAttribute('data-sub'); apply();
        });
      });
    }
    function apply(){
      var term=(q.value||'').toLowerCase().trim();
      var list=tools.filter(function(t){
        if(curCat!=='all' && t.category!==curCat) return false;
        if(curCat==='pdf' && curSub!=='all'){
          if(curSub==='security') return false; // no security tools exist — handled by empty state
          if(PDF_SUBS[curSub].slugs.indexOf(t.slug)<0) return false;
        }
        return !term || (t.name+' '+t.desc+' '+t.slug+' '+(CATS[t.category]||'')).toLowerCase().indexOf(term)>=0;
      });
      if(curCat==='pdf' && curSub==='security'){
        grid.innerHTML='';
        empty.hidden=false;
        empty.querySelector('h3').textContent='No security tools yet';
        empty.querySelector('p').textContent='Protect PDF and Unlock PDF are not available in this version — they were not part of the original project, so no fake card is shown here.';
        count.textContent='0';
        return;
      }
      empty.hidden=list.length>0;
      if(list.length===0){
        empty.querySelector('h3').textContent='No tools match that search';
        empty.querySelector('p').textContent='Try a different word, or clear the search and browse a category instead.';
      }
      grid.innerHTML=list.map(card).join('');
      count.textContent=list.length;
    }
    if(q) q.addEventListener('input', apply);
    var clearBtn=document.getElementById('clear-search');
    if(clearBtn) clearBtn.addEventListener('click', function(){ if(q){ q.value=''; } curCat='all'; curSub='all';
      Array.prototype.forEach.call(document.querySelectorAll('#filters .chip'), function(x){ x.classList.toggle('active', x.getAttribute('data-cat')==='all'); });
      subChips(); apply(); });
    Array.prototype.forEach.call(document.querySelectorAll('#filters .chip'), function(b){
      b.addEventListener('click', function(){
        Array.prototype.forEach.call(document.querySelectorAll('#filters .chip'), function(x){x.classList.remove('active');});
        b.classList.add('active'); curCat=b.getAttribute('data-cat'); curSub='all'; subChips(); apply();
      });
    });
    subChips();
    // Reveal-on-scroll (guarded for headless environments)
    if('IntersectionObserver' in window){
      var io=new IntersectionObserver(function(entries){ entries.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }); },{threshold:.08});
      Array.prototype.forEach.call(document.querySelectorAll('.reveal'), function(el){ io.observe(el); });
    }
    // Preseed from nav search
    if(window.FALPDF._pendingQuery){ q.value=window.FALPDF._pendingQuery; window.FALPDF._pendingQuery=null; apply(); }
  }

  /* ---------- Dropzone enhancement (wraps existing file inputs, logic untouched) ---------- */
  function enhanceDropzones(body){
    if(typeof DataTransfer==='undefined') return; // headless: leave native inputs alone
    Array.prototype.forEach.call(body.querySelectorAll('input[type=file]'), function(input){
      if(input.closest('.dropzone')) return;
      var dz=document.createElement('div'); dz.className='dropzone';
      var label=document.createElement('span'); label.className='dz-label';
      label.innerHTML='Drag &amp; drop your file here, or <b>browse</b> to choose it';
      var files=document.createElement('div'); files.className='dz-files';
      input.parentNode.insertBefore(dz, input); dz.appendChild(label); dz.appendChild(input); dz.appendChild(files);
      var showFiles=function(){
        var names=[]; for(var i=0;i<(input.files||[]).length;i++) names.push(input.files[i].name);
        files.textContent = names.length ? 'Selected: '+names.join(', ') : '';
      };
      input.addEventListener('change', showFiles);
      ['dragenter','dragover'].forEach(function(ev){ dz.addEventListener(ev, function(e){ e.preventDefault(); dz.classList.add('dragging'); }); });
      ['dragleave','drop'].forEach(function(ev){ dz.addEventListener(ev, function(e){ e.preventDefault(); dz.classList.remove('dragging'); }); });
      dz.addEventListener('drop', function(e){
        var dt=e.dataTransfer; if(!dt || !dt.files || !dt.files.length) return;
        try{
          var transfer=new DataTransfer();
          for(var i=0;i<dt.files.length;i++) transfer.items.add(dt.files[i]);
          input.files=transfer.files;
          input.dispatchEvent(new Event('change',{bubbles:true}));
          showFiles();
        }catch(err){ showToast('Drop did not work in this browser — please use Browse instead.', 'error'); }
      });
    });
  }

  /* ---------- Dedicated tool page ---------- */
  function toolPage(t){
    pushRecent(t.slug);
    document.title = t.name + ' — Free Online | FalPDF';
    var el=document.getElementById('app');
    var related=tools.filter(function(x){ return x.category===t.category && x.slug!==t.slug; }).slice(0,4);
    var relHTML = related.length ? '<div class="related"><h2 class="section-title">Related tools</h2><div class="grid">'+related.map(card).join('')+'</div></div>' : '';
    el.innerHTML='<nav class="breadcrumb" aria-label="Breadcrumb"><a href="#/">Home</a> &nbsp;/&nbsp; <a href="#/category/'+esc(t.category)+'">'+esc(CATS[t.category]||t.category)+'</a> &nbsp;/&nbsp; '+esc(t.name)+'</nav>'
      + '<div class="tool-hero" '+tintStyle(t.category)+'>'+toolIllustration(t)
      + '<div><h1>'+esc(t.name)+'</h1><p>'+esc(t.desc||'')+'</p>'
      + '<div class="meta-chips"><span class="meta-chip">'+esc(CATS[t.category]||t.category)+'</span><span class="meta-chip">Free — no signup</span><span class="meta-chip">Files stay in your browser</span></div></div></div>'
      + '<div class="tool-workspace"><div id="tool-body"></div><div class="status" id="tool-status" role="status"></div>'
      + '<div class="tool-actions"><button class="btn secondary" id="again-btn" type="button">Process another file</button><a class="btn ghost" href="#/tools">Browse all tools</a></div></div>'
      + relHTML;
    // Wrap ctx so a real download shows an honest success toast
    var ctx2 = { loadScript: loadScript, esc: esc,
      downloadBlob: downloadBlob, downloadText: downloadText, toast: toast };
    try { t.render(document.getElementById('tool-body'), ctx2); }
    catch(e){ var st=document.getElementById('tool-status'); if(st){ st.textContent='This tool failed to load: '+e.message; st.className='status error'; } }
    enhanceDropzones(document.getElementById('tool-body'));
    var again=document.getElementById('again-btn');
    if(again) again.addEventListener('click', function(){ route(); showToast('Ready for a new file.'); });
    if(window.scrollTo) { try{ window.scrollTo(0,0); }catch(e){} }
  }
  function categoryPage(cat){
    document.title=(CATS[cat]||cat)+' Tools | FalPDF';
    var list=tools.filter(function(t){return t.category===cat;});
    var el=document.getElementById('app');
    el.innerHTML='<nav class="breadcrumb"><a href="#/">Home</a> &nbsp;/&nbsp; '+esc(CATS[cat]||cat)+'</nav>'
      + '<section class="hero" style="padding-top:28px"><h1>'+esc(CATS[cat]||cat)+'</h1><p class="lead">'+list.length+' free tools in this category. Every one runs in your browser.</p></section>'
      + '<div class="grid">'+list.map(card).join('')+'</div><p style="margin-top:18px"><a class="back" href="#/">&larr; All tools</a></p>';
  }
  function scrollToSection(id){
    var target=document.getElementById(id);
    if(target){ if(target.scrollIntoView) target.scrollIntoView({behavior:'smooth', block:'start'}); }
  }
  function setActiveNav(section){
    Array.prototype.forEach.call(document.querySelectorAll('.top-nav a[data-scroll]'), function(a){
      a.classList.toggle('active', a.getAttribute('data-scroll')===section);
    });
  }
  function route(){
    var raw=(location.hash||'#/').replace(/^#\/?/,'');
    var parts=raw.split('?'); var h=parts[0];
    var el=document.getElementById('app');
    if(!h || h==='tools'){ document.title='FalPDF — 50 Free Daily-Use Tools | PDF, Image, AI & More'; el.innerHTML=homeHTML(); bindHome(); if(h==='tools') setTimeout(function(){ scrollToSection('tools'); }, 60); setActiveNav(h==='tools'?'tools':'home'); return; }
    if(h.indexOf('category/')===0){ categoryPage(h.slice(9)); setActiveNav(''); return; }
    var slug=ALIASES[h]||h;
    var t=tools.find(function(x){return x.slug===slug;});
    if(t){ toolPage(t); setActiveNav(''); return; }
    document.title='FalPDF — 50 Free Daily-Use Tools'; el.innerHTML=homeHTML(); bindHome();
  }

  /* ---------- Global nav / modal / search ---------- */
  function bindChrome(){
    var burger=document.getElementById('hamburger');
    if(burger) burger.addEventListener('click', function(){
      var header=document.querySelector('.site-header'); if(header) header.classList.toggle('nav-open');
      burger.setAttribute('aria-expanded', header && header.classList.contains('nav-open') ? 'true' : 'false');
    });
    var themeBtn=document.getElementById('theme-toggle');
    if(themeBtn) themeBtn.addEventListener('click', toggleTheme);
    var modal=document.getElementById('auth-modal');
    function openModal(){ if(modal) modal.classList.add('open'); }
    function closeModal(){ if(modal) modal.classList.remove('open'); }
    Array.prototype.forEach.call(document.querySelectorAll('[data-auth]'), function(b){ b.addEventListener('click', openModal); });
    if(modal){
      modal.addEventListener('click', function(e){ if(e.target===modal) closeModal(); });
      var c=modal.querySelector('[data-close]'); if(c) c.addEventListener('click', closeModal);
    }
    document.addEventListener('keydown', function(e){
      if(e.key==='Escape'){ closeModal(); var hd=document.querySelector('.site-header'); if(hd) hd.classList.remove('nav-open'); }
      if(e.key==='/' && !/input|textarea|select/i.test((document.activeElement||{}).tagName||'')){
        var q=document.getElementById('q'); if(q){ e.preventDefault(); q.focus(); }
      }
    });
    // Nav search → home search
    var ns=document.getElementById('nav-search-input');
    if(ns) ns.addEventListener('keydown', function(e){
      if(e.key==='Enter'){
        window.FALPDF._pendingQuery=ns.value; ns.value='';
        if((location.hash||'#/')==='#/'){ var q=document.getElementById('q'); if(q){ q.value=window.FALPDF._pendingQuery; window.FALPDF._pendingQuery=null; q.dispatchEvent(new Event('input',{bubbles:true})); q.focus(); } }
        else { location.hash='#/'; }
      }
    });
    // Section links in the nav
    Array.prototype.forEach.call(document.querySelectorAll('[data-scroll]'), function(a){
      a.addEventListener('click', function(e){
        e.preventDefault();
        var section=a.getAttribute('data-scroll');
        var header=document.querySelector('.site-header'); if(header) header.classList.remove('nav-open');
        if(section==='home'){ location.hash='#/'; window.scrollTo(0,0); setActiveNav('home'); return; }
        var go=function(){ scrollToSection(section); setActiveNav(section); };
        if(document.getElementById(section)){ go(); }
        else { location.hash='#/'; setTimeout(go, 120); }
      });
    });
  }
  window.FALPDF.init=function(){
    initTheme();
    bindChrome();
    window.addEventListener('hashchange', route);
    route();
  };
})();
