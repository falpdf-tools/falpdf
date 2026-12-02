// FalPDF v2 — iLovePDF-concept shell (2026-12-02)
// One brand colour: red #E5322D. PDF first. No auth. Icons in assets/js/icons.js.
// Registry + routing preserved. Tool logic lives in assets/js/tools/*.js —
// this file only wraps it in the new UI. No backend, no auth, no build step.
window.FALPDF = window.FALPDF || {};
(function(){
  var tools = [];
  var CATS = {
    'pdf': 'PDF & Document', 'image': 'Image & Design', 'ai': 'AI & Productivity',
    'dev': 'Developer & Internet', 'personal': 'Personal Utilities', 'ai-features': 'Local AI Features'
  };
  var CAT_ORDER = ['pdf','image','ai','dev','personal','ai-features'];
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
  // Prerendered category pages (P1): registry category key -> clean URL slug
  var CAT_PAGE = { 'pdf':'pdf-tools', 'image':'image-tools', 'ai':'ai-tools', 'dev':'developer-tools', 'personal':'productivity-tools', 'ai-features':'local-ai-tools' };
  var CATEGORY_PAGES = ['pdf-tools','image-tools','ai-tools','developer-tools','productivity-tools','local-ai-tools','tools'];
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
  /* Exposed for the build-time prerender generator (/tmp/gen-homepage.js):
     it calls the real homeHTML() so the static homepage can never drift
     from what the app renders. homeHTML is a hoisted function declaration,
     so this assignment is safe here. */
  window.FALPDF.homeHTML = homeHTML;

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

  /* ---------- Icons v3: full 64x64 filled pictograms (assets/js/icons.js) ----------
     Each svg is a complete pictogram: pale doc behind + saturated tile in
     front + bold white symbol. The tile is drawn in the SVG itself, so no
     stroke wrapper and no CSS background tile are used here. */
  function iconDef(t){ return (window.FALPDF_ICONS && window.FALPDF_ICONS[t.slug]) || null; }
  function iconBg(t){ var d=iconDef(t); return d ? d.bg : '#E5322D'; }
  function iconFor(t){
    var d=iconDef(t);
    var inner = d ? d.svg : '<rect x="8" y="6" width="34" height="46" rx="6" fill="#FDECEA"/><rect x="24" y="20" width="34" height="34" rx="9" fill="#E5322D"/><path d="M32 30h18M32 38h12" stroke="#fff" stroke-width="4" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">'+inner+'</svg>';
  }
  function docIcon(){
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h6"/></svg>';
  }
  function toolIllustration(t){
    return '<div class="tool-ico" style="--icon-bg:'+iconBg(t)+'">'+iconFor(t)+'</div>';
  }

  /* ---------- Cards & grids ---------- */
  function card(t){
    return '<a class="card reveal in" href="#/'+esc(t.slug)+'">'
      + '<span class="tool-ico" style="--icon-bg:'+iconBg(t)+'">'+iconFor(t)+'</span>'
      + '<h3>'+esc(t.name)+'</h3>'
      + '<p>'+esc(t.desc||'')+'</p>'
      + '<span class="open-hint">Open tool &rarr;</span></a>';
  }
  /* ---------- Homepage ---------- */
  /* Recently-used section, shared by homeHTML() and bindHome(): on a
     prerendered (static) homepage the section is refreshed after hydration
     so returning visitors still see their recent tools. */
  function recentSectionHTML(){
    var recent = getRecent().map(bySlug).filter(Boolean);
    return '<section class="section" id="recent"><h2 class="section-title">Recently used</h2>' + (recent.length ? '<div class="grid">'+recent.map(card).join('')+'</div>' : '<p class="section-sub">No tools used yet &mdash; try PDF Merger.</p>') + '</section>';
  }
  function homeHTML(){
    var popular = POPULAR_PDF.map(bySlug).filter(Boolean).map(card).join('');
    var ordered = CAT_ORDER.reduce(function(acc,c){ return acc.concat(tools.filter(function(t){return t.category===c;})); }, []);
    var all = ordered.map(card).join('');
    var recentHTML = recentSectionHTML();
    var chips = '<button class="chip active" data-cat="all">All</button>' + CAT_ORDER.map(function(c){ return '<button class="chip" data-cat="'+c+'">'+esc(CATS[c])+'</button>'; }).join('');
    var features = [
      ['#FDECEA','#E5322D','100% in your browser','Files are processed on your device. Nothing is uploaded to a server — ever.'],
      ['#FDECEA','#E5322D','No signup, no cost','Every tool is free to use. No account, no email, no API key required.'],
      ['#FDECEA','#E5322D','55 tools in one place','PDF, image, AI, developer and everyday utilities — all in a single workspace.'],
      ['#FDECEA','#E5322D','Fast and lightweight','Static pages that load instantly, with libraries fetched only when a tool needs them.'],
      ['#FDECEA','#E5322D','Light &amp; dark modes','A comfortable theme for day and night, with your choice remembered.'],
      ['#FDECEA','#E5322D','Honest about limits','Tools that need a download or a camera say so plainly instead of pretending to work.']
    ].map(function(f){
      return '<div class="feature reveal in"><div class="f-ico" style="background:'+f[0]+';color:'+f[1]+'">'+docIcon()+'</div><h3>'+f[2]+'</h3><p>'+f[3]+'</p></div>';
    }).join('');
    var faqs = [
      ['Are my files uploaded anywhere?','No. Every tool runs in your browser. Your files never leave your device — there is no server processing them, and nothing is stored online.'],
      ['Do I need an account?','No. There is no login system and no signup. Every tool is free without an account, email or API key.'],
      ['Is FalPDF really free?','Yes. All 55 tools are free. The site is hosted free on GitHub Pages and has no paid tier.'],
      ['What is the file size limit?','There is no fixed site limit. Files are processed in your browser, so the real limit is your device\'s memory. Files over 200 MB show a warning before processing because they may be slow or fail on low-memory devices. Very large images are downscaled in steps so the browser can handle them.'],
      ['Which PDF tools are available?','PDF Merger, Splitter, Compressor, PDF to JPG, JPG to PDF, Page Organizer, PDF to Text, Page Numbering, Watermark, Word Counter, Text Diff Checker and Document Converter. Protect PDF, Unlock PDF and PDF to Word are not available in this version.'],
      ['Why do some AI tools download a model?','Local AI features run a small model in your browser on first use. That download can be large (about 100–500 MB depending on the model), so each of those tools also offers a labelled offline fallback.'],
      ['Does it work on mobile?','Yes. The site is responsive — on a phone the grid becomes one column, the menu collapses behind a button, filter pills scroll sideways, and upload buttons go full-width. On desktop the site uses the full screen width.']
    ].map(function(f){
      return '<details class="faq-item"><summary>'+f[0]+'</summary><p>'+f[1]+'</p></details>';
    }).join('');
    return ''
    + '<section class="hero" id="home"><span class="hero-eyebrow"><span class="dot"></span> 55 free tools &middot; No signup &middot; 100% in your browser</span>'
    + '<h1>Everything You Need to Work With PDFs.</h1>'
    + '<p class="lead">Every tool you need to work with PDFs in one place — merge, split, compress, convert and organise, plus 43 more free tools for images, AI, developers and everyday tasks. All are 100% free and easy to use, with no signup.</p>'
    + '<div class="hero-search"><input id="q" class="search" type="text" placeholder="Search 55 tools — try &quot;merge pdf&quot; or &quot;qr&quot;..." aria-label="Search tools"></div>'
    + '<div class="filters" id="filters">'+chips+'</div>'
    + '<div class="subfilters" id="subfilters" hidden></div></section>'
    + '<section class="section" id="popular"><div class="section-head"><div><p class="kicker">Most loved</p><h2 class="section-title">Popular PDF Tools</h2><p class="section-sub">The PDF tools people reach for first — merge, split, compress and convert.</p></div></div><div class="grid">'+popular+'</div></section>'
    + '<section class="section" id="tools"><div class="section-head"><div><p class="kicker">Directory</p><h2 class="section-title">All Tools (<span id="count">'+tools.length+'</span>)</h2><p class="section-sub">Search or filter the complete directory. PDF tools are grouped by what they do.</p><p class="cat-links">Browse by category: <a href="/pdf-tools">PDF Tools</a> &middot; <a href="/image-tools">Image Tools</a> &middot; <a href="/ai-tools">AI Tools</a> &middot; <a href="/developer-tools">Developer Tools</a> &middot; <a href="/productivity-tools">Everyday Tools</a> &middot; <a href="/local-ai-tools">Local AI Tools</a> &middot; <a href="/tools">All 55 tools</a></p></div></div>'
    + '<div class="grid" id="all-grid">'+all+'</div>'
    + '<div class="empty-state" id="empty-state" hidden><div class="big"><svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="#E5322D" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg></div><h3>No tools match that search</h3><p>Try a different word, or clear the search and browse a category instead.</p><button class="btn secondary small" id="clear-search" type="button">Clear search</button></div>'
    + '<p class="status" style="margin-top:14px">If a tool needs a library (for example pdf-lib), it loads it from a CDN when you open that tool. If you are offline, that tool will show an honest error instead of pretending to work.</p></section>'
    + recentHTML
    + '<section class="section" id="features"><p class="kicker">Why FalPDF</p><h2 class="section-title">Why Choose Our PDF Tools?</h2><p class="section-sub">Built to be private, fast and genuinely free — not a trial with a paywall at the end.</p><div class="feature-grid">'+features+'</div></section>'
    + '<section class="section" id="how"><p class="kicker">How it works</p><h2 class="section-title">Three steps, no learning curve</h2><div class="steps">'
    + '<div class="step reveal in"><div class="step-num">1</div><h3>Upload your PDF</h3><p>Drag and drop your file, or browse to choose it. It stays on your device.</p><div class="step-art"><svg viewBox="0 0 200 60" fill="none"><rect x="60" y="6" width="80" height="48" rx="10" fill="#FDECEA"/><path d="M100 40V22M92 28l8-8 8 8" stroke="#E5322D" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>'
    + '<div class="step reveal in"><div class="step-num">2</div><h3>Choose your operation</h3><p>Pick a tool and set its options — pages, quality, watermark text, and more.</p><div class="step-art"><svg viewBox="0 0 200 60" fill="none"><rect x="30" y="14" width="60" height="32" rx="9" fill="#E7F3FF"/><rect x="110" y="14" width="60" height="32" rx="9" fill="#E5F8EF"/><path d="M90 30h20" stroke="#E5322D" stroke-width="3" stroke-linecap="round"/></svg></div></div>'
    + '<div class="step reveal in"><div class="step-num">3</div><h3>Download your file</h3><p>Processing finishes in your browser and the result downloads straight to you.</p><div class="step-art"><svg viewBox="0 0 200 60" fill="none"><rect x="60" y="6" width="80" height="48" rx="10" fill="#E5F8EF"/><path d="M100 18v18M92 30l8 8 8-8" stroke="#0F766E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>'
    + '</div></section>'
    + '<section class="section" id="faq"><p class="kicker">Questions</p><h2 class="section-title">Frequently Asked Questions</h2>'+faqs+'</section>'
    + '<section class="section"><div class="cta-band"><img class="cta-logo" src="/assets/img/logo-mark.png" alt="FalPDF logo" width="64" height="64"><h2>Start working with your PDFs — free, right now.</h2><p>No account, no upload, no waiting. Pick a tool and get your file back in seconds.</p><a class="btn" href="#/pdf-merger">Try PDF Merger &rarr;</a></div></section>';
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
    // Prerendered homepage: refresh the Recently used section from
    // localStorage, so returning visitors see their tools (the static
    // file always ships the first-visit empty state).
    var recentEl=document.getElementById('recent');
    if(recentEl && recentEl.parentNode){
      var tmp=document.createElement('div'); tmp.innerHTML=recentSectionHTML();
      if(tmp.firstChild) recentEl.parentNode.replaceChild(tmp.firstChild, recentEl);
    }
    // Reveal-on-scroll (guarded for headless environments)
    if('IntersectionObserver' in window){
      var io=new IntersectionObserver(function(entries){ entries.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }); },{threshold:.08});
      Array.prototype.forEach.call(document.querySelectorAll('.reveal'), function(el){ io.observe(el); });
    }
    // Preseed from nav search
    if(window.FALPDF._pendingQuery){ q.value=window.FALPDF._pendingQuery; window.FALPDF._pendingQuery=null; apply(); }
  }

  /* ---------- Dropzone (v2): red Select pill, hidden native input, file chips ---------- */
  function fmtSize(n){ if(n==null||isNaN(n)) return ''; if(n<1024) return n+' B'; if(n<1024*1024) return (n/1024).toFixed(1)+' KB'; return (n/(1024*1024)).toFixed(2)+' MB'; }
  function selectLabel(input){
    var a=(input.accept||'').toLowerCase();
    if(a.indexOf('pdf')>=0 && a.indexOf('image')<0) return 'Select PDF files';
    if(a.indexOf('image')>=0) return 'Select image files';
    if(a.indexOf('audio')>=0) return 'Select audio files';
    return 'Select files';
  }
  function enhanceDropzones(body){
    // Always build the dropzone UI (hidden native input + red Select pill).
    // Only the drag-and-drop file *assignment* needs DataTransfer; click-to-
    // browse works without it, including in headless test environments.
    var workspace = body.closest ? body.closest('.tool-workspace') : null;
    Array.prototype.forEach.call(body.querySelectorAll('input[type=file]'), function(input){
      if(input.closest('.dropzone')) return;
      var dz=document.createElement('div'); dz.className='dropzone'; dz.setAttribute('tabindex','0'); dz.setAttribute('role','button');
      var label=document.createElement('span'); label.className='dz-label';
      label.innerHTML='<b>Drag &amp; drop your file here</b><br>or choose it from your device — it stays on your device.';
      var pick=document.createElement('button'); pick.type='button'; pick.className='btn'; pick.textContent=selectLabel(input);
      var files=document.createElement('div'); files.className='dz-files';
      input.parentNode.insertBefore(dz, input); dz.appendChild(label); dz.appendChild(pick); dz.appendChild(input); dz.appendChild(files);
      var snapshot=[];
      var warn=document.createElement('div'); warn.className='dz-warn'; warn.hidden=true;
      function renderChips(){
        files.innerHTML='';
        var big=null;
        snapshot.forEach(function(f, idx){
          var chip=document.createElement('div'); chip.className='dz-chip';
          var nm=document.createElement('span'); nm.className='dz-name'; nm.textContent=f.name;
          var sz=document.createElement('span'); sz.className='dz-size'; sz.textContent=fmtSize(f.size);
          chip.appendChild(nm); chip.appendChild(sz);
          if(!input.multiple){
            var rm=document.createElement('button'); rm.type='button'; rm.textContent='Remove';
            rm.addEventListener('click', function(e){ e.stopPropagation(); input.value=''; snapshot=[]; renderChips(); markFile(false); input.dispatchEvent(new Event('change',{bubbles:true})); });
            chip.appendChild(rm);
          }
          files.appendChild(chip);
          if(f.size && f.size > 200*1024*1024 && !big) big=f;
        });
        // Large-file warning (honest, before processing starts): no fixed site
        // limit, but a >200 MB file may be slow or fail on low-memory devices.
        if(big){
          warn.hidden=false;
          warn.textContent='This file is very large ('+fmtSize(big.size)+') — processing happens in your browser, so it may be slow or fail on a low-memory device. It is still safe to try; nothing is uploaded.';
        } else { warn.hidden=true; }
        if(!files.contains(warn)) files.appendChild(warn);
      }
      function markFile(has){
        if(workspace){ workspace.classList.toggle('has-file', !!has); workspace.classList.toggle('needs-file', !has); }
      }
      function takeFiles(list){
        if(!list || !list.length) return;
        snapshot=[];
        for(var i=0;i<list.length;i++) snapshot.push({name:list[i].name, size:list[i].size});
        renderChips(); markFile(true);
      }
      pick.addEventListener('click', function(e){ e.stopPropagation(); input.click(); });
      dz.addEventListener('click', function(e){ if(e.target===dz || e.target===label){ input.click(); } });
      dz.addEventListener('keydown', function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); input.click(); } });
      // Capture-phase: runs BEFORE the tool's own change handler (some tools
      // clear input.value after reading files, so reading here is the only
      // reliable moment to snapshot the chosen files for the chips).
      body.addEventListener('change', function(e){ if(e.target===input) takeFiles(input.files); }, true);
      ['dragenter','dragover'].forEach(function(ev){ dz.addEventListener(ev, function(e){ e.preventDefault(); dz.classList.add('dragging'); }); });
      ['dragleave','drop'].forEach(function(ev){ dz.addEventListener(ev, function(e){ e.preventDefault(); dz.classList.remove('dragging'); }); });
      dz.addEventListener('drop', function(e){
        var dt=e.dataTransfer; if(!dt || !dt.files || !dt.files.length) return;
        if(typeof DataTransfer==='undefined'){ showToast('Drop is not supported in this browser — please use the red Select button instead.', 'error'); return; }
        try{
          var transfer=new DataTransfer();
          for(var i=0;i<dt.files.length;i++) transfer.items.add(dt.files[i]);
          var dropped=[]; for(var j=0;j<transfer.files.length;j++) dropped.push({name:transfer.files[j].name, size:transfer.files[j].size});
          input.files=transfer.files;
          snapshot=dropped; renderChips(); markFile(true);
          input.dispatchEvent(new Event('change',{bubbles:true}));
        }catch(err){ showToast('Drop did not work in this browser — please use the red Select button instead.', 'error'); }
      });
    });
    // Gate settings/process controls until a file is chosen (file tools only)
    if(workspace && body.querySelector('input[type=file]')){
      workspace.classList.add('needs-file');
      Array.prototype.forEach.call(body.children, function(child){
        if(child.classList && !child.classList.contains('dropzone') && child.tagName!=='P') child.classList.add('gated');
      });
      // Tools render all controls up front, so the one-time gating above is enough.
    }
  }

  /* ---------- Dedicated tool page (v2) ---------- */
  function toolPage(t){
    pushRecent(t.slug);
    document.title = t.name + ' — Free Online | FalPDF';
    var el=document.getElementById('app');
    var related=tools.filter(function(x){ return x.category===t.category && x.slug!==t.slug; }).slice(0,4);
    var relHTML = related.length ? '<div class="related"><h2 class="section-title">Related tools</h2><div class="grid">'+related.map(card).join('')+'</div></div>' : '';
    el.innerHTML='<nav class="breadcrumb" aria-label="Breadcrumb"><a href="#/">Home</a> &nbsp;/&nbsp; <a href="/'+esc(CAT_PAGE[t.category]||'tools')+'">'+esc(CATS[t.category]||t.category)+'</a> &nbsp;/&nbsp; '+esc(t.name)+'</nav>'
      + '<div class="tool-hero" style="--icon-bg:'+iconBg(t)+'">'+toolIllustration(t)
      + '<div><h1>'+esc(t.name)+'</h1><p>'+esc(t.desc||'')+'</p>'
      + '<div class="meta-chips"><span class="meta-chip">'+esc(CATS[t.category]||t.category)+'</span><span class="meta-chip">Free — no signup</span><span class="meta-chip">Files stay in your browser</span></div></div>'
      + '<img class="side-mark" src="/assets/img/logo-mark.png" alt="FalPDF" width="40" height="40"></div>'
      + '<div class="tool-workspace"><div id="tool-body"></div><div class="progress-bar" id="tool-progress" hidden><i></i></div><div class="status" id="tool-status" role="status"></div>'
      + '<div class="success-box" id="success-box"><h3>Done — your file is ready</h3><p id="success-text">Your file was downloaded.</p><button class="btn" id="startover-btn" type="button">Start over</button></div>'
      + '<div class="tool-actions"><a class="btn ghost" href="#/tools">Browse all tools</a></div></div>'
      + relHTML;
    var ws = el.querySelector('.tool-workspace');
    var prog = document.getElementById('tool-progress');
    var successBox = document.getElementById('success-box');
    var successText = document.getElementById('success-text');
    var ctx2 = { loadScript: loadScript, esc: esc,
      downloadBlob: function(blob, name){
        downloadBlob(blob, name);
        if(prog){ prog.hidden=true; }
        if(successBox){ successText.textContent = '“'+name+'” was downloaded to your device.'; successBox.classList.add('show'); }
        var st=document.getElementById('tool-status'); if(st && prog){ /* keep the tool's own Done message */ }
      },
      downloadText: downloadText, toast: toast };
    try { t.render(document.getElementById('tool-body'), ctx2); }
    catch(e){ var st=document.getElementById('tool-status'); if(st){ st.textContent='This tool failed to load: '+e.message; st.className='status error'; } }
    enhanceDropzones(document.getElementById('tool-body'));
    // Processing state: show the (indeterminate) progress bar while a tool
    // works, hide it on download (ctx2.downloadBlob) or when the status line
    // reports Done / a failure. The bar is honest UI feedback, not a timer.
    var toolStatus=document.getElementById('tool-status');
    if(ws && prog){
      ws.addEventListener('click', function(e){
        var b=e.target && e.target.closest ? e.target.closest('button') : null;
        if(b && !b.closest('.dropzone') && b.id!=='startover-btn'){ prog.hidden=false; prog.classList.add('busy'); }
      });
      if(toolStatus && window.MutationObserver){
        var mo=new MutationObserver(function(){
          var txt=(toolStatus.textContent||'');
          if(/^(Done|Merge failed|.*failed)/i.test(txt) || txt.indexOf('downloaded')>=0){ prog.hidden=true; prog.classList.remove('busy'); }
        });
        mo.observe(toolStatus, {childList:true, characterData:true, subtree:true});
      }
    }
    var so=document.getElementById('startover-btn');
    if(so) so.addEventListener('click', function(){ route(); showToast('Ready for a new file.'); });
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
  /* Path-based routing (prerendered per-tool pages, e.g. /merge-pdf/):
     a direct load of a clean URL has no hash, so resolve the tool from
     location.pathname. Hash routing (#/slug) still wins when a hash is
     present, so in-app navigation keeps working. */
  function pathSlug(){
    var p=(location.pathname||'/').replace(/^\/+|\/+$/g,'');
    if(!p || p==='index.html') return '';
    return ALIASES[p]||p;
  }
  /* Legal/info pages (e.g. /privacy-policy/): prerendered static pages.
     They are not tools, so keep their static content — do not replace #app
     with the homepage when the clean path names one of them and there is
     no hash. A real hash (#/...) still means SPA navigation. */
  var LEGAL_PAGES=['privacy-policy','about-us','contact-us','terms-of-service'];
  /* Category pages (e.g. /pdf-tools/, /tools/): prerendered static pages.
     Same guard as the legal pages — keep their static content, do not
     replace #app with the homepage when the clean path names one of them
     and there is no hash. A real hash (#/...) still means SPA navigation. */
  function route(){
    var raw=(location.hash||'').replace(/^#\/?/,'');
    var h=raw.split('?')[0];
    var el=document.getElementById('app');
    if(!location.hash && LEGAL_PAGES.indexOf(pathSlug())!==-1){ setActiveNav(''); return; }
    if(!location.hash && CATEGORY_PAGES.indexOf(pathSlug())!==-1){ setActiveNav(''); return; }
    if(!h || h==='tools'){
      // No hash (or #/tools): home, unless a clean path names a tool.
      if(!h){
        var ps=pathSlug();
        if(ps){
          var pt=bySlug(ps);
          if(pt){ toolPage(pt); setActiveNav(''); return; }
        }
      }
      document.title='FalPDF — 55 Free Daily-Use Tools | PDF, Image, AI & More';
      /* Prerendered homepage: if #app already holds the static hero + grid,
         hydrate it (bind events) instead of replacing it — but only once per
         page load, so later navigation back home still resets the view. */
      var staticHome = el.querySelector('.hero') && document.getElementById('all-grid');
      if(staticHome && !window.FALPDF._homeHydrated){ window.FALPDF._homeHydrated=true; bindHome(); }
      else { el.innerHTML=homeHTML(); bindHome(); }
      if(h==='tools') setTimeout(function(){ scrollToSection('tools'); }, 60); setActiveNav(h==='tools'?'tools':'home'); return; }
    if(h.indexOf('category/')===0){ categoryPage(h.slice(9)); setActiveNav(''); return; }
    var slug=ALIASES[h]||h;
    var t=bySlug(slug);
    if(t){ toolPage(t); setActiveNav(''); return; }
    document.title='FalPDF — 55 Free Daily-Use Tools'; el.innerHTML=homeHTML(); bindHome();
  }

  /* ---------- Global nav ---------- */
  function bindChrome(){
    var burger=document.getElementById('hamburger');
    if(burger) burger.addEventListener('click', function(){
      var header=document.querySelector('.site-header'); if(header) header.classList.toggle('nav-open');
      burger.setAttribute('aria-expanded', header && header.classList.contains('nav-open') ? 'true' : 'false');
    });
    var themeBtn=document.getElementById('theme-toggle');
    if(themeBtn) themeBtn.addEventListener('click', toggleTheme);
    document.addEventListener('keydown', function(e){
      if(e.key==='Escape'){ var hd=document.querySelector('.site-header'); if(hd) hd.classList.remove('nav-open'); }
      if(e.key==='/' && !/input|textarea|select/i.test((document.activeElement||{}).tagName||'')){
        var q=document.getElementById('q'); if(q){ e.preventDefault(); q.focus(); }
      }
    });
    // Navbar search icon: scroll to the one search box on the homepage
    var ns=document.getElementById('nav-search-btn');
    if(ns) ns.addEventListener('click', function(){
      var go=function(){ var q=document.getElementById('q'); if(q){ q.scrollIntoView({behavior:'smooth', block:'center'}); q.focus(); } };
      if(document.getElementById('q')){ go(); }
      else { location.hash='#/'; setTimeout(go, 150); }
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
