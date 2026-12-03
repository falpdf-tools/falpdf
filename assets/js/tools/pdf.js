/* FalPDF — PDF & Text tools (12 tools)
   All processing is client-side. Your files stay in your browser — except AI tools, which send content to Google Gemini only when you use them.
   Libraries loaded lazily via ctx.loadScript on first use:
   - pdf-lib 1.17.1 (global PDFLib)
   - pdf.js 3.11.174 (global pdfjsLib)
   - jsPDF 2.5.1 (global window.jspdf.jsPDF)
*/
(function () {
  'use strict';

  var PDF_LIB_URL = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
  var PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var JSPDF_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

  var pdfLibPromise = null;
  var pdfjsPromise = null;
  var jspdfPromise = null;

  function loadPdfLib(ctx) {
    if (window.PDFLib) return Promise.resolve(window.PDFLib);
    if (!pdfLibPromise) pdfLibPromise = ctx.loadScript(PDF_LIB_URL).then(function () {
      if (!window.PDFLib) throw new Error('pdf-lib failed to load.');
      return window.PDFLib;
    }).catch(function (e) { pdfLibPromise = null; throw e; });
    return pdfLibPromise;
  }
  function loadPdfJs(ctx) {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (!pdfjsPromise) pdfjsPromise = ctx.loadScript(PDFJS_URL).then(function () {
      if (!window.pdfjsLib) throw new Error('pdf.js failed to load.');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
      return window.pdfjsLib;
    }).catch(function (e) { pdfjsPromise = null; throw e; });
    return pdfjsPromise;
  }
  function loadJsPdf(ctx) {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (!jspdfPromise) jspdfPromise = ctx.loadScript(JSPDF_URL).then(function () {
      if (!window.jspdf || !window.jspdf.jsPDF) throw new Error('jsPDF failed to load.');
      return window.jspdf.jsPDF;
    }).catch(function (e) { jspdfPromise = null; throw e; });
    return jspdfPromise;
  }

  function fmtBytes(n) {
    if (n == null || isNaN(n)) return '0 B';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / (1024 * 1024)).toFixed(2) + ' MB';
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function statusEl() { return el('div', 'status'); }
  function setStatus(s, msg, ok) {
    s.textContent = msg;
    s.style.color = ok === false ? '#b91c1c' : (ok === true ? '#15803d' : '');
  }
  function privacyNote() {
    return el('p', 'privacy-note', 'Your files stay in your browser — except AI tools, which send content to Google Gemini only when you use them.');
  }
  function labelEl(forId, text) {
    var l = document.createElement('label');
    l.setAttribute('for', forId);
    l.textContent = text;
    return l;
  }
  function fileInput(id, accept, multiple) {
    var i = document.createElement('input');
    i.type = 'file'; i.id = id; i.accept = accept;
    if (multiple) i.multiple = true;
    return i;
  }
  function readAsArrayBuffer(file) {
    return file.arrayBuffer ? file.arrayBuffer() : new Promise(function (res, rej) {
      var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsArrayBuffer(file);
    });
  }
  function readAsText(file) {
    return file.text ? file.text() : new Promise(function (res, rej) {
      var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsText(file);
    });
  }
  function isPdf(file) {
    return file && (/\.pdf$/i.test(file.name) || file.type === 'application/pdf');
  }
  function downloadBlob(ctx, blob, name) {
    if (ctx.downloadBlob) ctx.downloadBlob(blob, name);
    else { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000); }
  }
  // Direct anchor download (no rename offer): for multi-file tools, where one
  // success box cannot hold several files. The name is already sanitised by
  // the caller; the blob URL is revoked after 4000 ms (see app.js).
  function downloadBlobDirect(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  // Clean a user-typed base name for multi-file downloads (no separators or
  // illegal characters; falls back when empty).
  function cleanBase(s, fallback) {
    var v = String(s == null ? '' : s).trim().replace(/[\/\\<>:"|?*\x00-\x1f]/g, '').replace(/\s+/g, ' ').trim();
    if (!v || /^\.+$/.test(v)) v = fallback;
    return v.slice(0, 100);
  }
  function showDone(ctx, text) { if (ctx && ctx.showDone) ctx.showDone(text); }
  function parseRange(spec, total) {
    spec = (spec || '').trim().toLowerCase();
    if (!spec || spec === 'all') { var all = []; for (var i = 1; i <= total; i++) all.push(i); return all; }
    var out = [], seen = {};
    spec.split(',').forEach(function (part) {
      part = part.trim(); if (!part) return;
      var m = part.match(/^(\d+)\s*-\s*(\d+)$/);
      if (m) {
        var a = parseInt(m[1], 10), b = parseInt(m[2], 10);
        if (a > b) { var t = a; a = b; b = t; }
        for (var p = a; p <= b; p++) if (p >= 1 && p <= total && !seen[p]) { seen[p] = 1; out.push(p); }
      } else {
        var n = parseInt(part, 10);
        if (!isNaN(n) && n >= 1 && n <= total && !seen[n]) { seen[n] = 1; out.push(n); }
      }
    });
    return out.sort(function (x, y) { return x - y; });
  }

  /* ---------------- 1. pdf-merger ---------------- */
  window.FALPDF.register({
    slug: 'pdf-merger', name: 'PDF Merger', category: 'pdf',
    desc: 'Merge multiple PDFs into one',
    render: function (body, ctx) {
      body.appendChild(privacyNote());
      var input = fileInput('pdf-merger-input', '.pdf,application/pdf', true);
      var list = el('div', 'file-list');
      var files = [];
      var status = statusEl();
      var mergeBtn = el('button', 'btn', 'Merge PDFs');
      mergeBtn.disabled = true;
      var sortBtn = el('button', 'btn btn-small', 'Sort A–Z');
      sortBtn.type = 'button';
      sortBtn.hidden = true;
      sortBtn.addEventListener('click', function () {
        files.sort(function (a, b) { return a.name.localeCompare(b.name); });
        refresh();
      });
      body.appendChild(labelEl('pdf-merger-input', 'Choose PDF files (in merge order):'));
      body.appendChild(input); body.appendChild(list); body.appendChild(sortBtn); body.appendChild(mergeBtn); body.appendChild(status);
      function refresh() {
        list.innerHTML = '';
        files.forEach(function (f, idx) {
          var row = el('div', 'file-row');
          row.appendChild(el('span', '', (idx + 1) + '. ' + f.name + ' (' + fmtBytes(f.size) + ')'));
          var rm = el('button', 'btn btn-small', 'Remove');
          rm.type = 'button';
          rm.addEventListener('click', function () { files.splice(idx, 1); refresh(); });
          row.appendChild(rm); list.appendChild(row);
        });
        mergeBtn.disabled = files.length < 2;
        sortBtn.hidden = files.length < 2;
        if (files.length === 1) setStatus(status, 'Add at least one more PDF to merge.');
      }
      input.addEventListener('change', function () {
        var added = 0;
        Array.prototype.forEach.call(input.files || [], function (f) {
          if (isPdf(f)) { files.push(f); added++; }
        });
        if (added === 0) setStatus(status, 'Please choose PDF files only.', false);
        else setStatus(status, added + ' file(s) added. Total: ' + files.length + '.');
        input.value = ''; refresh();
      });
      mergeBtn.addEventListener('click', function () {
        if (files.length < 2) { setStatus(status, 'Choose at least 2 PDF files.', false); return; }
        setStatus(status, 'Merging ' + files.length + ' PDFs…');
        mergeBtn.disabled = true;
        loadPdfLib(ctx).then(function (PDFLib) {
          return Promise.all(files.map(readAsArrayBuffer)).then(function (bufs) {
            return PDFLib.PDFDocument.create().then(function (merged) {
              var chain = Promise.resolve();
              bufs.forEach(function (buf) {
                chain = chain.then(function () {
                  return PDFLib.PDFDocument.load(buf).then(function (src) {
                    return merged.copyPages(src, src.getPageIndices()).then(function (pages) {
                      pages.forEach(function (p) { merged.addPage(p); });
                    });
                  });
                });
              });
              return chain.then(function () { return merged.save(); });
            });
          });
        }).then(function (bytes) {
          downloadBlob(ctx, new Blob([bytes], { type: 'application/pdf' }), 'merged.pdf');
          setStatus(status, 'Done — merged.pdf is ready (' + fmtBytes(bytes.length) + '). Check the file name below and click Download.', true);
        }).catch(function (e) {
          setStatus(status, 'Merge failed: ' + (e && e.message ? e.message : e) + ' Check your connection — the PDF library loads from a CDN.', false);
        }).finally(function () { mergeBtn.disabled = files.length < 2; });
      });
    }
  });

  /* ---------------- 2. pdf-splitter ---------------- */
  window.FALPDF.register({
    slug: 'pdf-splitter', name: 'PDF Splitter', category: 'pdf',
    desc: 'Split a PDF into separate pages',
    render: function (body, ctx) {
      body.appendChild(privacyNote());
      var input = fileInput('pdf-splitter-input', '.pdf,application/pdf', false);
      var range = document.createElement('input');
      range.type = 'text'; range.id = 'pdf-splitter-range'; range.placeholder = 'e.g. 1-3 or all'; range.value = 'all';
      var oneFile = document.createElement('input');
      oneFile.type = 'checkbox'; oneFile.id = 'pdf-splitter-onefile';
      var info = el('p', '', 'No file chosen yet.');
      var status = statusEl();
      var btn = el('button', 'btn', 'Split PDF');
      btn.disabled = true;
      var file = null, total = 0;
      body.appendChild(labelEl('pdf-splitter-input', 'Choose a PDF:'));
      body.appendChild(input); body.appendChild(info);
      body.appendChild(labelEl('pdf-splitter-range', 'Pages to split (e.g. 1-3, 1,3,5, or all):'));
      body.appendChild(range);
      var wrap = el('label', ''); wrap.appendChild(oneFile); wrap.appendChild(document.createTextNode(' Save range as one file (instead of one PDF per page)'));
      // Rename field (multi-file tool): the base name for the output files.
      // One-file mode: <base>-<first>-<last>.pdf; per-page mode: <base>-<n>.pdf.
      // Defaults reproduce the old auto names ("split-pages-…" / "page-…").
      var nameField = document.createElement('input');
      nameField.type = 'text'; nameField.id = 'pdf-splitter-name'; nameField.value = 'page'; nameField.spellcheck = false;
      var nameEdited = false, splitBase = 'page';
      nameField.addEventListener('input', function () { nameEdited = true; });
      function refreshNameField() { if (!nameEdited) nameField.value = oneFile.checked ? 'split-pages' : 'page'; }
      oneFile.addEventListener('change', refreshNameField);
      body.appendChild(wrap);
      body.appendChild(labelEl('pdf-splitter-name', 'File name (base — one file per page gets -1, -2 …):'));
      body.appendChild(nameField);
      body.appendChild(btn); body.appendChild(status);
      input.addEventListener('change', function () {
        file = (input.files && input.files[0]) || null;
        if (!file || !isPdf(file)) { setStatus(status, 'Please choose a PDF file.', false); btn.disabled = true; return; }
        setStatus(status, 'Reading ' + file.name + '…');
        loadPdfLib(ctx).then(function (PDFLib) {
          return readAsArrayBuffer(file).then(function (buf) { return PDFLib.PDFDocument.load(buf); });
        }).then(function (doc) {
          total = doc.getPageCount();
          info.textContent = file.name + ' — ' + total + ' page(s), ' + fmtBytes(file.size) + '.';
          setStatus(status, 'Ready. Enter a page range, then Split.', true);
          btn.disabled = false;
        }).catch(function (e) { setStatus(status, 'Could not read PDF: ' + (e && e.message ? e.message : e), false); });
      });
      btn.addEventListener('click', function () {
        if (!file) { setStatus(status, 'Choose a PDF first.', false); return; }
        var pages = parseRange(range.value, total);
        if (!pages.length) { setStatus(status, 'No valid pages in range. Use e.g. 1-3 or all (1–' + total + ').', false); return; }
        setStatus(status, 'Splitting…'); btn.disabled = true;
        loadPdfLib(ctx).then(function (PDFLib) {
          return readAsArrayBuffer(file).then(function (buf) { return PDFLib.PDFDocument.load(buf).then(function (src) { return { src: src, PDFLib: PDFLib }; }); });
        }).then(function (o) {
          var PDFLib = o.PDFLib, src = o.src;
          splitBase = cleanBase(nameField.value, oneFile.checked ? 'split-pages' : 'page');
          if (oneFile.checked) {
            var oneName = splitBase + '-' + pages[0] + '-' + pages[pages.length - 1] + '.pdf';
            return PDFLib.PDFDocument.create().then(function (out) {
              // FIX (P0-1): copyPages must be called on the TARGET document
              // (out), not on src — src.copyPages(src, …) returns pages that
              // belong to src, so out.addPage threw the foreign-document error.
              return out.copyPages(src, pages.map(function (p) { return p - 1; })).then(function (copied) {
                copied.forEach(function (p) { out.addPage(p); });
                return out.save().then(function (bytes) {
                  downloadBlobDirect(new Blob([bytes], { type: 'application/pdf' }), oneName);
                  showDone(ctx, '“' + oneName + '” was downloaded to your device.');
                });
              });
            });
          }
          var chain = Promise.resolve();
          pages.forEach(function (p) {
            chain = chain.then(function () {
              return PDFLib.PDFDocument.create().then(function (out) {
                return out.copyPages(src, [p - 1]).then(function (copied) {
                  out.addPage(copied[0]);
                  return out.save().then(function (bytes) {
                    downloadBlobDirect(new Blob([bytes], { type: 'application/pdf' }), splitBase + '-' + p + '.pdf');
                  });
                });
              });
            });
          });
          return chain.then(function () {
            showDone(ctx, '“' + splitBase + '-1.pdf” to “' + splitBase + '-' + pages[pages.length - 1] + '.pdf” were downloaded to your device.');
          });
        }).then(function () {
          setStatus(status, oneFile.checked ? 'Done — one PDF with ' + pages.length + ' page(s) downloaded as ' + splitBase + '-' + pages[0] + '-' + pages[pages.length - 1] + '.pdf.' : 'Done — ' + pages.length + ' separate PDF(s) downloaded (one per page) as ' + splitBase + '-1.pdf … ' + splitBase + '-' + pages[pages.length - 1] + '.pdf. Your browser may ask to allow multiple downloads.', true);
        }).catch(function (e) { setStatus(status, 'Split failed: ' + (e && e.message ? e.message : e), false); })
          .finally(function () { btn.disabled = false; });
      });
    }
  });

  /* ---------------- 3. pdf-compressor ---------------- */
  window.FALPDF.register({
    slug: 'pdf-compressor', name: 'PDF Compressor', category: 'pdf',
    desc: 'Reduce PDF file size in the browser',
    render: function (body, ctx) {
      body.appendChild(privacyNote());
      body.appendChild(el('p', '', 'Honest note: in-browser compression re-saves your PDF, which removes some overhead. True image recompression is limited in the browser, so savings may be small — especially for PDFs that are mostly scanned images.'));
      var input = fileInput('pdf-compressor-input', '.pdf,application/pdf', false);
      var info = el('p', '', 'No file chosen yet.');
      var status = statusEl();
      var btn = el('button', 'btn', 'Compress PDF');
      btn.disabled = true;
      var file = null, quality = 'recommended';
      var qGroup = el('div', 'quality-group');
      var qLevels = [
        ['recommended', 'Recommended', 'Best balance — re-saves with object streams. Smallest size without changing the PDF structure.'],
        ['smaller', 'Smaller file', 'Same re-save as Recommended. In the browser there is no separate image recompression, so the extra saving over Recommended is usually tiny — pick this if every kilobyte counts.'],
        ['maximum', 'Maximum quality', 'Keeps the original file structure (no object streams). Largest output, most compatible — use it if the compressed file has any display problem.']
      ];
      qLevels.forEach(function (q) {
        var lab = document.createElement('label'); lab.className = 'quality-option' + (q[0] === 'recommended' ? ' selected' : '');
        var radio = document.createElement('input'); radio.type = 'radio'; radio.name = 'pdf-compressor-quality'; radio.value = q[0]; radio.checked = q[0] === 'recommended';
        radio.addEventListener('change', function () { quality = q[0]; Array.prototype.forEach.call(qGroup.querySelectorAll('.quality-option'), function (o) { o.classList.toggle('selected', o.contains(radio) || o.querySelector('input').checked); }); });
        var txt = document.createElement('span');
        var b = document.createElement('b'); b.textContent = q[1]; txt.appendChild(b);
        var sp = document.createElement('span'); sp.textContent = q[2]; txt.appendChild(sp);
        lab.appendChild(radio); lab.appendChild(txt); qGroup.appendChild(lab);
      });
      body.appendChild(labelEl('pdf-compressor-input', 'Choose a PDF:'));
      body.appendChild(input); body.appendChild(info);
      body.appendChild(el('p', '', 'Compression quality:'));
      body.appendChild(qGroup); body.appendChild(btn); body.appendChild(status);
      input.addEventListener('change', function () {
        file = (input.files && input.files[0]) || null;
        if (!file || !isPdf(file)) { setStatus(status, 'Please choose a PDF file.', false); btn.disabled = true; return; }
        info.textContent = file.name + ' — original size: ' + fmtBytes(file.size) + '.';
        setStatus(status, 'Ready to compress.', true); btn.disabled = false;
      });
      btn.addEventListener('click', function () {
        if (!file) { setStatus(status, 'Choose a PDF first.', false); return; }
        setStatus(status, 'Compressing…'); btn.disabled = true;
        var before = file.size;
        loadPdfLib(ctx).then(function (PDFLib) {
          return readAsArrayBuffer(file).then(function (buf) { return PDFLib.PDFDocument.load(buf); });
        }).then(function (doc) { return doc.save({ useObjectStreams: quality !== 'maximum' }); })
          .then(function (bytes) {
            downloadBlob(ctx, new Blob([bytes], { type: 'application/pdf' }), 'compressed.pdf');
            var after = bytes.length, pct = before ? Math.round((1 - after / before) * 100) : 0;
            var msg = 'Done — ' + fmtBytes(before) + ' → ' + fmtBytes(after) + ' (' + (pct >= 0 ? 'saved ' + pct + '%' : 'grew by ' + Math.abs(pct) + '%') + '). compressed.pdf is ready to download.';
            if (after >= before) msg += ' This PDF was already compact, so re-saving could not shrink it further.';
            setStatus(status, msg, after < before);
          }).catch(function (e) { setStatus(status, 'Compression failed: ' + (e && e.message ? e.message : e), false); })
          .finally(function () { btn.disabled = false; });
      });
    }
  });

  /* ---------------- 4. pdf-to-jpg ---------------- */
  window.FALPDF.register({
    slug: 'pdf-to-jpg', name: 'PDF to JPG', category: 'pdf',
    desc: 'Convert PDF pages to JPG images',
    render: function (body, ctx) {
      body.appendChild(privacyNote());
      var input = fileInput('pdf-to-jpg-input', '.pdf,application/pdf', false);
      var info = el('p', '', 'No file chosen yet.');
      var status = statusEl();
      var btnAll = el('button', 'btn', 'Download all pages as JPG');
      var btnFirst = el('button', 'btn', 'Download first page only');
      btnAll.disabled = true; btnFirst.disabled = true;
      var file = null, pdfDoc = null;
      // Rename field (multi-file tool): the base name for the JPGs
      // (<base>-1.jpg, <base>-2.jpg …). Default "page" reproduces the old
      // auto names. Downloads go direct (see downloadBlobDirect) because one
      // success box cannot hold several files.
      var nameField = document.createElement('input');
      nameField.type = 'text'; nameField.id = 'pdf-to-jpg-name'; nameField.value = 'page'; nameField.spellcheck = false;
      body.appendChild(labelEl('pdf-to-jpg-input', 'Choose a PDF:'));
      body.appendChild(input); body.appendChild(info);
      body.appendChild(labelEl('pdf-to-jpg-name', 'File name (base — pages get -1, -2 …):'));
      body.appendChild(nameField);
      body.appendChild(btnFirst); body.appendChild(btnAll); body.appendChild(status);
      function renderPage(n) {
        return pdfDoc.getPage(n).then(function (page) {
          var viewport = page.getViewport({ scale: 2 });
          var canvas = document.createElement('canvas');
          canvas.width = viewport.width; canvas.height = viewport.height;
          return page.render({ canvasContext: canvas.getContext('2d'), viewport: viewport }).promise.then(function () {
            return new Promise(function (res, rej) {
              canvas.toBlob(function (b) { b ? res(b) : rej(new Error('Could not create JPG.')); }, 'image/jpeg', 0.92);
            });
          });
        });
      }
      input.addEventListener('change', function () {
        file = (input.files && input.files[0]) || null;
        if (!file || !isPdf(file)) { setStatus(status, 'Please choose a PDF file.', false); return; }
        setStatus(status, 'Loading PDF…');
        loadPdfJs(ctx).then(function (pdfjsLib) {
          return readAsArrayBuffer(file).then(function (buf) { return pdfjsLib.getDocument({ data: buf }).promise; });
        }).then(function (doc) {
          pdfDoc = doc;
          info.textContent = file.name + ' — ' + doc.numPages + ' page(s).';
          setStatus(status, 'Ready.', true); btnAll.disabled = false; btnFirst.disabled = false;
        }).catch(function (e) { setStatus(status, 'Could not load PDF: ' + (e && e.message ? e.message : e), false); });
      });
      btnFirst.addEventListener('click', function () {
        if (!pdfDoc) return;
        setStatus(status, 'Rendering page 1…');
        renderPage(1).then(function (blob) {
          var name = cleanBase(nameField.value, 'page') + '-1.jpg';
          downloadBlobDirect(blob, name);
          showDone(ctx, '“' + name + '” was downloaded to your device.');
          setStatus(status, 'Done — ' + name + ' downloaded.', true);
        }).catch(function (e) { setStatus(status, 'Failed: ' + (e && e.message ? e.message : e), false); });
      });
      btnAll.addEventListener('click', function () {
        if (!pdfDoc) return;
        setStatus(status, 'Rendering ' + pdfDoc.numPages + ' page(s)…');
        var base = cleanBase(nameField.value, 'page');
        var chain = Promise.resolve(); var done = 0;
        for (var n = 1; n <= pdfDoc.numPages; n++) {
          (function (pageNum) {
            chain = chain.then(function () {
              return renderPage(pageNum).then(function (blob) {
                downloadBlobDirect(blob, base + '-' + pageNum + '.jpg'); done++;
                setStatus(status, 'Rendered ' + done + ' of ' + pdfDoc.numPages + '…');
              });
            });
          })(n);
        }
        chain.then(function () {
          showDone(ctx, '“' + base + '-1.jpg” to “' + base + '-' + done + '.jpg” were downloaded to your device.');
          setStatus(status, 'Done — ' + done + ' JPG(s) downloaded as ' + base + '-1.jpg … ' + base + '-' + done + '.jpg. Your browser may ask to allow multiple downloads.', true);
        })
          .catch(function (e) { setStatus(status, 'Failed: ' + (e && e.message ? e.message : e), false); });
      });
    }
  });

  /* ---------------- 5. jpg-to-pdf ---------------- */
  window.FALPDF.register({
    slug: 'jpg-to-pdf', name: 'JPG to PDF', category: 'pdf',
    desc: 'Convert JPG/PNG images to PDF',
    render: function (body, ctx) {
      body.appendChild(privacyNote());
      var input = fileInput('jpg-to-pdf-input', 'image/jpeg,image/png,.jpg,.jpeg,.png', true);
      var list = el('div', 'file-list');
      var status = statusEl();
      var btn = el('button', 'btn', 'Convert to PDF');
      btn.disabled = true;
      var sortBtn = el('button', 'btn btn-small', 'Sort A–Z');
      sortBtn.type = 'button';
      sortBtn.hidden = true;
      sortBtn.addEventListener('click', function () {
        files.sort(function (a, b) { return a.name.localeCompare(b.name); });
        refresh();
      });
      var files = [];
      body.appendChild(labelEl('jpg-to-pdf-input', 'Choose JPG or PNG images (one page per image, in order):'));
      body.appendChild(input); body.appendChild(list); body.appendChild(sortBtn); body.appendChild(btn); body.appendChild(status);
      function refresh() {
        list.innerHTML = '';
        files.forEach(function (f, idx) {
          var row = el('div', 'file-row');
          row.appendChild(el('span', '', (idx + 1) + '. ' + f.name + ' (' + fmtBytes(f.size) + ')'));
          var rm = el('button', 'btn btn-small', 'Remove'); rm.type = 'button';
          rm.addEventListener('click', function () { files.splice(idx, 1); refresh(); });
          row.appendChild(rm); list.appendChild(row);
        });
        sortBtn.hidden = files.length < 2;
        btn.disabled = files.length === 0;
      }
      input.addEventListener('change', function () {
        var added = 0;
        Array.prototype.forEach.call(input.files || [], function (f) {
          if (/^image\/(jpeg|png)$/.test(f.type) || /\.(jpe?g|png)$/i.test(f.name)) { files.push(f); added++; }
        });
        if (!added) setStatus(status, 'Please choose JPG or PNG images only.', false);
        else setStatus(status, added + ' image(s) added. Total: ' + files.length + '.');
        input.value = ''; refresh();
      });
      btn.addEventListener('click', function () {
        if (!files.length) { setStatus(status, 'Choose at least one image.', false); return; }
        setStatus(status, 'Converting ' + files.length + ' image(s)…'); btn.disabled = true;
        loadPdfLib(ctx).then(function (PDFLib) {
          return PDFLib.PDFDocument.create().then(function (doc) {
            var chain = Promise.resolve();
            files.forEach(function (f) {
              chain = chain.then(function () {
                return readAsArrayBuffer(f).then(function (buf) {
                  var isPng = f.type === 'image/png' || /\.png$/i.test(f.name);
                  return (isPng ? doc.embedPng(buf) : doc.embedJpg(buf)).then(function (img) {
                    var maxW = 595, maxH = 842, scale = Math.min(maxW / img.width, maxH / img.height, 1);
                    var w = img.width * scale, h = img.height * scale;
                    var page = doc.addPage([w, h]);
                    page.drawImage(img, { x: 0, y: 0, width: w, height: h });
                  });
                });
              });
            });
            return chain.then(function () { return doc.save(); });
          });
        }).then(function (bytes) {
          downloadBlob(ctx, new Blob([bytes], { type: 'application/pdf' }), 'images.pdf');
          setStatus(status, 'Done — images.pdf is ready to download (' + files.length + ' page(s)). Check the file name below and click Download.', true);
        }).catch(function (e) { setStatus(status, 'Conversion failed: ' + (e && e.message ? e.message : e) + ' Use JPG or PNG files.', false); })
          .finally(function () { btn.disabled = files.length === 0; });
      });
    }
  });

  /* ---------------- 6. pdf-page-organizer ---------------- */
  window.FALPDF.register({
    slug: 'pdf-page-organizer', name: 'PDF Page Organizer', category: 'pdf',
    desc: 'Reorder, rotate or delete PDF pages',
    render: function (body, ctx) {
      body.appendChild(privacyNote());
      var input = fileInput('pdf-page-organizer-input', '.pdf,application/pdf', false);
      var list = el('div', 'file-list');
      var status = statusEl();
      var btn = el('button', 'btn', 'Apply & Download');
      btn.disabled = true;
      var file = null, pages = []; // pages: [{index (0-based), rotation: 0|90|180|270}]
      body.appendChild(labelEl('pdf-page-organizer-input', 'Choose a PDF:'));
      body.appendChild(input); body.appendChild(list); body.appendChild(btn); body.appendChild(status);
      function refresh() {
        list.innerHTML = '';
        pages.forEach(function (p, pos) {
          var row = el('div', 'file-row');
          row.appendChild(el('span', '', 'Page ' + (p.index + 1) + (p.rotation ? ' — rotated ' + p.rotation + '°' : '')));
          function mk(label, fn, dis) {
            var b = el('button', 'btn btn-small', label); b.type = 'button'; b.disabled = !!dis;
            b.addEventListener('click', function () { fn(); refresh(); }); row.appendChild(b);
          }
          mk('↑', function () { if (pos > 0) { pages.splice(pos - 1, 0, pages.splice(pos, 1)[0]); } }, pos === 0);
          mk('↓', function () { if (pos < pages.length - 1) { pages.splice(pos + 1, 0, pages.splice(pos, 1)[0]); } }, pos === pages.length - 1);
          mk('Rotate 90°', function () { p.rotation = (p.rotation + 90) % 360; });
          mk('Delete', function () { pages.splice(pos, 1); if (!pages.length) btn.disabled = true; });
          list.appendChild(row);
        });
        btn.disabled = pages.length === 0;
      }
      input.addEventListener('change', function () {
        file = (input.files && input.files[0]) || null;
        if (!file || !isPdf(file)) { setStatus(status, 'Please choose a PDF file.', false); return; }
        setStatus(status, 'Reading ' + file.name + '…');
        loadPdfLib(ctx).then(function (PDFLib) {
          return readAsArrayBuffer(file).then(function (buf) { return PDFLib.PDFDocument.load(buf); });
        }).then(function (doc) {
          pages = [];
          for (var i = 0; i < doc.getPageCount(); i++) pages.push({ index: i, rotation: 0 });
          setStatus(status, doc.getPageCount() + ' page(s) loaded. Reorder, rotate or delete, then Apply.', true);
          refresh();
        }).catch(function (e) { setStatus(status, 'Could not read PDF: ' + (e && e.message ? e.message : e), false); });
      });
      btn.addEventListener('click', function () {
        if (!file || !pages.length) { setStatus(status, 'No pages left to save — load a PDF and keep at least one page.', false); return; }
        setStatus(status, 'Applying changes…'); btn.disabled = true;
        loadPdfLib(ctx).then(function (PDFLib) {
          return readAsArrayBuffer(file).then(function (buf) {
            return PDFLib.PDFDocument.load(buf).then(function (src) {
              return PDFLib.PDFDocument.create().then(function (out) {
                // FIX (P0-2): copyPages must be called on the TARGET document
                // (out), not on src — src.copyPages(src, …) returns pages that
                // belong to src, so out.addPage threw the foreign-document error.
                return out.copyPages(src, pages.map(function (p) { return p.index; })).then(function (copied) {
                  copied.forEach(function (page, i) {
                    if (pages[i].rotation) page.setRotation(PDFLib.degrees(pages[i].rotation));
                    out.addPage(page);
                  });
                  return out.save();
                });
              });
            });
          });
        }).then(function (bytes) {
          downloadBlob(ctx, new Blob([bytes], { type: 'application/pdf' }), 'organized.pdf');
          setStatus(status, 'Done — organized.pdf is ready to download (' + pages.length + ' page(s)). Check the file name below and click Download.', true);
        }).catch(function (e) { setStatus(status, 'Failed: ' + (e && e.message ? e.message : e), false); })
          .finally(function () { btn.disabled = pages.length === 0; });
      });
    }
  });

  /* ---------------- 7. pdf-to-text ---------------- */
  window.FALPDF.register({
    slug: 'pdf-to-text', name: 'PDF to Text', category: 'pdf',
    desc: 'Extract text from a PDF',
    render: function (body, ctx) {
      body.appendChild(privacyNote());
      var input = fileInput('pdf-to-text-input', '.pdf,application/pdf', false);
      var area = document.createElement('textarea');
      area.id = 'pdf-to-text-output'; area.rows = 12; area.readOnly = true;
      area.placeholder = 'Extracted text will appear here…';
      var status = statusEl();
      var copyBtn = el('button', 'btn', 'Copy text');
      var dlBtn = el('button', 'btn', 'Download .txt');
      copyBtn.disabled = true; dlBtn.disabled = true;
      body.appendChild(labelEl('pdf-to-text-input', 'Choose a PDF:'));
      body.appendChild(input);
      body.appendChild(labelEl('pdf-to-text-output', 'Extracted text:'));
      body.appendChild(area); body.appendChild(copyBtn); body.appendChild(dlBtn); body.appendChild(status);
      input.addEventListener('change', function () {
        var file = (input.files && input.files[0]) || null;
        if (!file || !isPdf(file)) { setStatus(status, 'Please choose a PDF file.', false); return; }
        setStatus(status, 'Extracting text…'); area.value = '';
        loadPdfJs(ctx).then(function (pdfjsLib) {
          return readAsArrayBuffer(file).then(function (buf) { return pdfjsLib.getDocument({ data: buf }).promise; });
        }).then(function (doc) {
          var chain = Promise.resolve(); var parts = [];
          for (var n = 1; n <= doc.numPages; n++) {
            (function (pageNum) {
              chain = chain.then(function () {
                return doc.getPage(pageNum).then(function (page) { return page.getTextContent(); }).then(function (tc) {
                  var text = tc.items.map(function (it) { return it.str; }).join(' ');
                  parts.push('--- Page ' + pageNum + ' ---\n' + text);
                });
              });
            })(n);
          }
          return chain.then(function () { return parts.join('\n\n'); });
        }).then(function (text) {
          area.value = text;
          if (!text.trim()) setStatus(status, 'No extractable text found — this PDF may be scanned images only.', false);
          else setStatus(status, 'Done — ' + text.length + ' characters extracted.', true);
          copyBtn.disabled = dlBtn.disabled = !text.trim();
        }).catch(function (e) { setStatus(status, 'Extraction failed: ' + (e && e.message ? e.message : e), false); });
      });
      copyBtn.addEventListener('click', function () {
        if (!area.value) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(area.value).then(function () { setStatus(status, 'Copied to clipboard.', true); }, function () { area.select(); document.execCommand('copy'); setStatus(status, 'Copied to clipboard.', true); });
        } else { area.select(); document.execCommand('copy'); setStatus(status, 'Copied to clipboard.', true); }
      });
      dlBtn.addEventListener('click', function () {
        if (!area.value) { setStatus(status, 'Nothing to download yet.', false); return; }
        ctx.downloadText(area.value, 'extracted.txt', 'text/plain');
        setStatus(status, 'extracted.txt is ready to download.', true);
      });
    }
  });

  /* ---------------- 8. pdf-page-numbering ---------------- */
  window.FALPDF.register({
    slug: 'pdf-page-numbering', name: 'PDF Page Numbering', category: 'pdf',
    desc: 'Add page numbers to a PDF',
    render: function (body, ctx) {
      body.appendChild(privacyNote());
      var input = fileInput('pdf-page-numbering-input', '.pdf,application/pdf', false);
      var posSel = document.createElement('select'); posSel.id = 'pdf-page-numbering-position';
      [['bottom-centre', 'Bottom centre'], ['bottom-right', 'Bottom right'], ['bottom-left', 'Bottom left'], ['top-centre', 'Top centre'], ['top-right', 'Top right']].forEach(function (o) {
        var opt = document.createElement('option'); opt.value = o[0]; opt.textContent = o[1]; posSel.appendChild(opt);
      });
      var start = document.createElement('input');
      start.type = 'number'; start.id = 'pdf-page-numbering-start'; start.value = '1'; start.min = '0';
      var status = statusEl();
      var btn = el('button', 'btn', 'Add page numbers');
      btn.disabled = true;
      var file = null;
      body.appendChild(labelEl('pdf-page-numbering-input', 'Choose a PDF:'));
      body.appendChild(input);
      body.appendChild(labelEl('pdf-page-numbering-position', 'Position:'));
      body.appendChild(posSel);
      body.appendChild(labelEl('pdf-page-numbering-start', 'Start numbering at:'));
      body.appendChild(start);
      body.appendChild(btn); body.appendChild(status);
      input.addEventListener('change', function () {
        file = (input.files && input.files[0]) || null;
        if (!file || !isPdf(file)) { setStatus(status, 'Please choose a PDF file.', false); btn.disabled = true; return; }
        setStatus(status, 'Ready — ' + file.name + '.', true); btn.disabled = false;
      });
      btn.addEventListener('click', function () {
        if (!file) { setStatus(status, 'Choose a PDF first.', false); return; }
        var startNum = parseInt(start.value, 10); if (isNaN(startNum)) startNum = 1;
        setStatus(status, 'Adding page numbers…'); btn.disabled = true;
        loadPdfLib(ctx).then(function (PDFLib) {
          return readAsArrayBuffer(file).then(function (buf) { return PDFLib.PDFDocument.load(buf); }).then(function (doc) {
            return doc.embedFont(PDFLib.StandardFonts.Helvetica).then(function (font) {
              doc.getPages().forEach(function (page, i) {
                var num = String(startNum + i);
                var size = 12, w = font.widthOfTextAtSize(num, size);
                var pw = page.getWidth(), ph = page.getHeight(), x, y;
                var pos = posSel.value;
                if (pos === 'bottom-centre') { x = (pw - w) / 2; y = 20; }
                else if (pos === 'bottom-right') { x = pw - w - 20; y = 20; }
                else if (pos === 'bottom-left') { x = 20; y = 20; }
                else if (pos === 'top-centre') { x = (pw - w) / 2; y = ph - 28; }
                else { x = pw - w - 20; y = ph - 28; }
                page.drawText(num, { x: x, y: y, size: size, font: font, color: PDFLib.rgb(0.2, 0.2, 0.2) });
              });
              return doc.save();
            });
          });
        }).then(function (bytes) {
          downloadBlob(ctx, new Blob([bytes], { type: 'application/pdf' }), 'numbered.pdf');
          setStatus(status, 'Done — numbered.pdf is ready to download. Check the file name below and click Download.', true);
        }).catch(function (e) { setStatus(status, 'Failed: ' + (e && e.message ? e.message : e), false); })
          .finally(function () { btn.disabled = false; });
      });
    }
  });

  /* ---------------- 9. pdf-watermark ---------------- */
  window.FALPDF.register({
    slug: 'pdf-watermark', name: 'PDF Watermark', category: 'pdf',
    desc: 'Add a watermark to every PDF page',
    render: function (body, ctx) {
      body.appendChild(privacyNote());
      var input = fileInput('pdf-watermark-input', '.pdf,application/pdf', false);
      var text = document.createElement('input');
      text.type = 'text'; text.id = 'pdf-watermark-text'; text.placeholder = 'e.g. CONFIDENTIAL'; text.value = 'CONFIDENTIAL';
      var op = document.createElement('input');
      op.type = 'range'; op.id = 'pdf-watermark-opacity'; op.min = '0.1'; op.max = '0.8'; op.step = '0.05'; op.value = '0.3';
      var opLabel = el('span', '', 'Opacity: 0.30');
      var place = document.createElement('select'); place.id = 'pdf-watermark-placement';
      [['diagonal', 'Diagonal (45°)'], ['centre', 'Centre (horizontal)']].forEach(function (o) {
        var opt = document.createElement('option'); opt.value = o[0]; opt.textContent = o[1]; place.appendChild(opt);
      });
      var status = statusEl();
      var btn = el('button', 'btn', 'Add watermark');
      btn.disabled = true;
      var file = null;
      body.appendChild(labelEl('pdf-watermark-input', 'Choose a PDF:'));
      body.appendChild(input);
      body.appendChild(labelEl('pdf-watermark-text', 'Watermark text:'));
      body.appendChild(text);
      body.appendChild(labelEl('pdf-watermark-opacity', 'Opacity:'));
      body.appendChild(op); body.appendChild(opLabel);
      body.appendChild(labelEl('pdf-watermark-placement', 'Placement:'));
      body.appendChild(place);
      body.appendChild(btn); body.appendChild(status);
      op.addEventListener('input', function () { opLabel.textContent = 'Opacity: ' + parseFloat(op.value).toFixed(2); });
      input.addEventListener('change', function () {
        file = (input.files && input.files[0]) || null;
        if (!file || !isPdf(file)) { setStatus(status, 'Please choose a PDF file.', false); btn.disabled = true; return; }
        setStatus(status, 'Ready — ' + file.name + '.', true); btn.disabled = false;
      });
      btn.addEventListener('click', function () {
        if (!file) { setStatus(status, 'Choose a PDF first.', false); return; }
        var wm = text.value.trim();
        if (!wm) { setStatus(status, 'Enter watermark text.', false); return; }
        var opacity = parseFloat(op.value) || 0.3;
        setStatus(status, 'Adding watermark…'); btn.disabled = true;
        loadPdfLib(ctx).then(function (PDFLib) {
          return readAsArrayBuffer(file).then(function (buf) { return PDFLib.PDFDocument.load(buf); }).then(function (doc) {
            return doc.embedFont(PDFLib.StandardFonts.HelveticaBold).then(function (font) {
              doc.getPages().forEach(function (page) {
                var pw = page.getWidth(), ph = page.getHeight();
                var size = 48, w = font.widthOfTextAtSize(wm, size);
                while (w > pw * 0.9 && size > 12) { size -= 4; w = font.widthOfTextAtSize(wm, size); }
                var opts = { x: (pw - w) / 2, y: ph / 2, size: size, font: font, color: PDFLib.rgb(0.5, 0.5, 0.5), opacity: opacity };
                if (place.value === 'diagonal') opts.rotate = PDFLib.degrees(45);
                page.drawText(wm, opts);
              });
              return doc.save();
            });
          });
        }).then(function (bytes) {
          downloadBlob(ctx, new Blob([bytes], { type: 'application/pdf' }), 'watermarked.pdf');
          setStatus(status, 'Done — watermarked.pdf is ready to download. Check the file name below and click Download.', true);
        }).catch(function (e) { setStatus(status, 'Failed: ' + (e && e.message ? e.message : e), false); })
          .finally(function () { btn.disabled = false; });
      });
    }
  });

  /* ---------------- 10. word-counter ---------------- */
  window.FALPDF.register({
    slug: 'word-counter', name: 'Word Counter', category: 'pdf',
    desc: 'Count words, characters and sentences',
    render: function (body, ctx) {
      body.appendChild(privacyNote());
      var area = document.createElement('textarea');
      area.id = 'word-counter-input'; area.rows = 10;
      area.placeholder = 'Type or paste your text here…';
      var out = el('div', 'word-counter-results');
      var status = statusEl();
      body.appendChild(labelEl('word-counter-input', 'Your text:'));
      body.appendChild(area); body.appendChild(out); body.appendChild(status);
      function update() {
        var t = area.value;
        var words = t.trim() ? t.trim().split(/\s+/).length : 0;
        var chars = t.length;
        var charsNoSpaces = t.replace(/\s/g, '').length;
        var sentences = t.trim() ? (t.match(/[^.!?]+[.!?]+["')\]]*\s*/g) || []).length || (t.trim() ? 1 : 0) : 0;
        // Count sentences more simply: split on terminators present
        if (t.trim()) {
          var sParts = t.split(/[.!?]+/).filter(function (s) { return s.trim().length > 0; });
          sentences = sParts.length;
        }
        var paragraphs = t.trim() ? t.split(/\n\s*\n/).filter(function (p) { return p.trim().length > 0; }).length : 0;
        var readingMin = words / 200;
        var reading = readingMin < 1 ? Math.max(1, Math.round(readingMin * 60)) + ' sec' : readingMin.toFixed(1) + ' min';
        out.innerHTML = '';
        var rows = [
          ['Words', words], ['Characters', chars], ['Characters (no spaces)', charsNoSpaces],
          ['Sentences', sentences], ['Paragraphs', paragraphs], ['Reading time (~200 wpm)', reading]
        ];
        rows.forEach(function (r) {
          var row = el('div', 'count-row');
          row.appendChild(el('span', '', r[0] + ': '));
          row.appendChild(el('strong', '', String(r[1])));
          out.appendChild(row);
        });
        setStatus(status, words ? words + ' word(s) counted.' : 'Enter text to count.', words > 0);
      }
      area.addEventListener('input', update);
      update();
    }
  });

  /* ---------------- 11. text-diff-checker ---------------- */
  window.FALPDF.register({
    slug: 'text-diff-checker', name: 'Text Diff Checker', category: 'pdf',
    desc: 'Compare two texts line by line',
    render: function (body, ctx) {
      body.appendChild(privacyNote());
      var a = document.createElement('textarea');
      a.id = 'text-diff-checker-a'; a.rows = 8; a.placeholder = 'Original text…';
      var b = document.createElement('textarea');
      b.id = 'text-diff-checker-b'; b.rows = 8; b.placeholder = 'Changed text…';
      var btn = el('button', 'btn', 'Compare texts');
      var summary = el('div', 'diff-summary');
      var result = el('div', 'diff-result');
      var status = statusEl();
      body.appendChild(labelEl('text-diff-checker-a', 'Text A (original):'));
      body.appendChild(a);
      body.appendChild(labelEl('text-diff-checker-b', 'Text B (changed):'));
      body.appendChild(b);
      body.appendChild(btn); body.appendChild(summary); body.appendChild(result); body.appendChild(status);
      btn.addEventListener('click', function () {
        var linesA = a.value.split('\n');
        var linesB = b.value.split('\n');
        if (!a.value.trim() && !b.value.trim()) { setStatus(status, 'Enter text in at least one box to compare.', false); return; }
        // LCS-based line diff
        var n = linesA.length, m = linesB.length;
        var dp = [];
        for (var i = 0; i <= n; i++) { dp[i] = []; for (var j = 0; j <= m; j++) dp[i][j] = 0; }
        for (i = n - 1; i >= 0; i--) {
          for (var j = m - 1; j >= 0; j--) {
            dp[i][j] = linesA[i] === linesB[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
          }
        }
        var added = 0, removed = 0, unchanged = 0;
        result.innerHTML = '';
        var ii = 0, jj = 0;
        while (ii < n && jj < m) {
          if (linesA[ii] === linesB[jj]) {
            addLine(' ', linesA[ii], '#f8f9fa', '#212529'); unchanged++; ii++; jj++;
          } else if (dp[ii + 1][jj] >= dp[ii][jj + 1]) {
            addLine('−', linesA[ii], '#f8d7da', '#721c24'); removed++; ii++;
          } else {
            addLine('+', linesB[jj], '#d4edda', '#155724'); added++; jj++;
          }
        }
        while (ii < n) { addLine('−', linesA[ii], '#f8d7da', '#721c24'); removed++; ii++; }
        while (jj < m) { addLine('+', linesB[jj], '#d4edda', '#155724'); added++; jj++; }
        function addLine(prefix, text, bg, color) {
          var row = el('div', 'diff-line');
          row.style.background = bg; row.style.color = color;
          row.style.padding = '2px 6px'; row.style.whiteSpace = 'pre-wrap'; row.style.wordBreak = 'break-word';
          row.style.fontFamily = 'monospace';
          row.textContent = prefix + ' ' + text;
          result.appendChild(row);
        }
        summary.textContent = 'Unchanged: ' + unchanged + ' line(s) • Added: ' + added + ' • Removed: ' + removed + ' • Total A: ' + n + ' • Total B: ' + m;
        setStatus(status, 'Comparison done — green = added, red = removed, grey = unchanged.', true);
      });
    }
  });

  /* ---------------- 12. document-converter ---------------- */
  window.FALPDF.register({
    slug: 'document-converter', name: 'Document Converter', category: 'pdf',
    desc: 'Convert TXT / Markdown / HTML to PDF',
    render: function (body, ctx) {
      body.appendChild(privacyNote());
      body.appendChild(el('p', '', 'Note: HTML tags are stripped and converted to plain text — layout, images and styling are not preserved. Markdown headings/bold markers are simplified to plain text.'));
      var input = fileInput('document-converter-input', '.txt,.md,.markdown,.html,.htm', false);
      var fmt = document.createElement('select'); fmt.id = 'document-converter-format';
      [['txt', 'Plain text (.txt)'], ['md', 'Markdown (.md)'], ['html', 'HTML (.html)']].forEach(function (o) {
        var opt = document.createElement('option'); opt.value = o[0]; opt.textContent = o[1]; fmt.appendChild(opt);
      });
      var area = document.createElement('textarea');
      area.id = 'document-converter-text'; area.rows = 12;
      area.placeholder = 'Type/paste text here, or upload a .txt / .md / .html file…';
      var status = statusEl();
      var btn = el('button', 'btn', 'Convert to PDF');
      body.appendChild(labelEl('document-converter-input', 'Upload a file (optional):'));
      body.appendChild(input);
      body.appendChild(labelEl('document-converter-format', 'Input format:'));
      body.appendChild(fmt);
      body.appendChild(labelEl('document-converter-text', 'Content:'));
      body.appendChild(area); body.appendChild(btn); body.appendChild(status);
      input.addEventListener('change', function () {
        var file = (input.files && input.files[0]) || null;
        if (!file) return;
        if (!/\.(txt|md|markdown|html?)$/i.test(file.name)) { setStatus(status, 'Please choose a .txt, .md or .html file.', false); return; }
        readAsText(file).then(function (t) {
          area.value = t;
          if (/\.html?$/i.test(file.name)) fmt.value = 'html';
          else if (/\.md$/i.test(file.name)) fmt.value = 'md';
          else fmt.value = 'txt';
          setStatus(status, 'Loaded ' + file.name + ' (' + fmtBytes(file.size) + ').', true);
        }).catch(function (e) { setStatus(status, 'Could not read file: ' + (e && e.message ? e.message : e), false); });
      });
      btn.addEventListener('click', function () {
        var raw = area.value;
        if (!raw.trim()) { setStatus(status, 'Enter some text or upload a file first.', false); return; }
        var cleaned = raw;
        if (fmt.value === 'html') {
          cleaned = raw.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '')
            .replace(/<(br|p|div|h[1-6]|li|tr)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')
            .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
        } else if (fmt.value === 'md') {
          cleaned = raw.replace(/^#{1,6}\s+/gm, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1')
            .replace(/\*([^*]+)\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/^\s*[-*]\s+/gm, '• ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
        }
        setStatus(status, 'Converting…'); btn.disabled = true;
        loadJsPdf(ctx).then(function (jsPDF) {
          var doc = new jsPDF({ unit: 'pt', format: 'a4' });
          var margin = 40, maxW = 595 - margin * 2, lineH = 15, y = margin;
          var lines = doc.splitTextToSize(cleaned, maxW);
          lines.forEach(function (line) {
            if (y > 842 - margin) { doc.addPage(); y = margin; }
            doc.text(line, margin, y); y += lineH;
          });
          var blob = doc.output('blob');
          downloadBlob(ctx, blob, 'document.pdf');
          setStatus(status, 'Done — document.pdf is ready to download. Check the file name below and click Download.', true);
        }).catch(function (e) { setStatus(status, 'Conversion failed: ' + (e && e.message ? e.message : e) + ' Check your connection — jsPDF loads from a CDN.', false); })
          .finally(function () { btn.disabled = false; });
      });
    }
  });

})();
