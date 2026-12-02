// FalPDF SPA shell — registry, routing, search, shared helpers. No tool logic here.
window.FALPDF = window.FALPDF || {};
(function(){
  var tools = [];
  var CATS = {
    'ai': 'AI & Productivity', 'pdf': 'PDF & Document', 'image': 'Image & Design',
    'dev': 'Developer & Internet', 'personal': 'Personal Utilities', 'ai-features': 'Local AI Features'
  };
  var POPULAR = ['pdf-merger','pdf-compressor','image-compressor','qr-code-generator','password-generator','jpg-to-pdf','word-counter','json-formatter'];
  window.FALPDF.CATS = CATS;
  window.FALPDF.register = function(t){ if(t && t.slug && typeof t.render === 'function') tools.push(t); };
  window.FALPDF.tools = tools;

  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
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
  }
  function downloadText(text, name, type){ downloadBlob(new Blob([text],{type:type||'text/plain'}), name); }
  function toast(el, msg, ok){
    if(!el) return; el.textContent = msg; el.className = 'status ' + (ok===false?'error':ok===true?'ok':'');
  }
  window.FALPDF.ctx = { loadScript: loadScript, downloadBlob: downloadBlob, downloadText: downloadText, toast: toast, esc: esc };

  function card(t){
    return '<a class="card" href="#/'+esc(t.slug)+'"><span class="badge">'+esc(CATS[t.category]||t.category)+'</span><h3>'+esc(t.name)+'</h3><p>'+esc(t.desc||'')+'</p></a>';
  }
  function homeHTML(){
    var cats = Object.keys(CATS);
    var chips = '<button class="chip active" data-cat="all">All tools</button>' + cats.map(function(c){ return '<button class="chip" data-cat="'+c+'">'+esc(CATS[c])+'</button>'; }).join('');
    var popular = POPULAR.map(function(s){ return tools.find(function(t){return t.slug===s;}); }).filter(Boolean).map(card).join('');
    var all = tools.map(card).join('');
    return '<section class="hero"><h1>Free daily-use tools, right in your browser</h1>'
      + '<p>50 tools + 5 local AI features. Merge PDFs, compress images, generate QR codes, calculate anything — no signup, no API key.</p>'
      + '<input id="q" class="search" type="text" placeholder="Search tools — try &quot;merge pdf&quot; or &quot;qr&quot;..." aria-label="Search tools">'
      + '<div><span class="privacy">Your files never leave your browser — processing happens on your device.</span></div>'
      + '<div class="filters" id="filters">'+chips+'</div></section>'
      + '<h2 class="section-title">Popular tools</h2><div class="grid" id="popular-grid">'+popular+'</div>'
      + '<h2 class="section-title">All tools (<span id="count">'+tools.length+'</span>)</h2><div class="grid" id="all-grid">'+all+'</div>'
      + '<p class="status">If a tool needs a library (for example pdf-lib), it loads it from a CDN when you open that tool. If you are offline, that tool will show an honest error instead of pretending to work.</p>';
  }
  function bindHome(){
    var q=document.getElementById('q'), grid=document.getElementById('all-grid'), count=document.getElementById('count');
    var curCat='all';
    function apply(){
      var term=(q.value||'').toLowerCase();
      var list=tools.filter(function(t){ return (curCat==='all'||t.category===curCat) && (!term || (t.name+' '+t.desc+' '+t.slug).toLowerCase().indexOf(term)>=0); });
      grid.innerHTML=list.map(card).join('') || '<p class="status">No tools match that search.</p>';
      count.textContent=list.length;
    }
    if(q) q.addEventListener('input', apply);
    document.querySelectorAll('#filters .chip').forEach(function(b){
      b.addEventListener('click', function(){
        document.querySelectorAll('#filters .chip').forEach(function(x){x.classList.remove('active');});
        b.classList.add('active'); curCat=b.getAttribute('data-cat'); apply();
      });
    });
  }
  function toolPage(t){
    document.title = t.name + ' — Free Online | FalPDF';
    var el=document.getElementById('app');
    el.innerHTML='<div class="tool-page"><a class="back" href="#/">&larr; All tools</a><h1>'+esc(t.name)+'</h1>'
      + '<p class="tool-desc">'+esc(t.desc||'')+' &middot; Category: '+esc(CATS[t.category]||t.category)+'</p>'
      + '<p><span class="privacy">Privacy: your files never leave your browser.</span></p>'
      + '<div id="tool-body"></div><div class="status" id="tool-status" role="status"></div></div>';
    try { t.render(document.getElementById('tool-body'), window.FALPDF.ctx); }
    catch(e){ document.getElementById('tool-status').textContent='This tool failed to load: '+e.message; document.getElementById('tool-status').className='status error'; }
    window.scrollTo(0,0);
  }
  function route(){
    var h=(location.hash||'#/').replace(/^#\/?/,'');
    var el=document.getElementById('app');
    if(!h){ document.title='FalPDF — 50 Free Daily-Use Tools | PDF, Image, AI & More'; el.innerHTML=homeHTML(); bindHome(); return; }
    if(h.indexOf('category/')===0){
      var cat=h.slice(9);
      document.title=(CATS[cat]||cat)+' Tools | FalPDF';
      var list=tools.filter(function(t){return t.category===cat;});
      el.innerHTML='<section class="hero"><h1>'+esc(CATS[cat]||cat)+'</h1><p>'+list.length+' free tools in this category.</p></section><div class="grid">'+list.map(card).join('')+'</div><p><a class="back" href="#/">&larr; All tools</a></p>';
      return;
    }
    var t=tools.find(function(x){return x.slug===h;});
    if(t) toolPage(t); else { document.title='FalPDF — 50 Free Daily-Use Tools'; el.innerHTML=homeHTML(); bindHome(); }
  }
  window.FALPDF.init=function(){ window.addEventListener('hashchange', route); route(); };
})();
