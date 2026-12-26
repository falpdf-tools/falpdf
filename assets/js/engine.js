/* FalPDF engine — pure PDF operations (PDF-lib). Works in browser (global PDFLib)
   and Node (set global.PDFLib from vendor build first). No UI, no network.
   Every function takes/returns real file bytes (Uint8Array). */
(function (root) {
  'use strict';
  function lib() {
    var L = root.PDFLib || (typeof PDFLib !== 'undefined' ? PDFLib : null);
    if (!L) throw new Error('PDF library not loaded.');
    return L;
  }
  function hexRgb(hex) {
    var h = String(hex || '#000000').replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    return lib().rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }
  async function loadPdf(bytes, label) {
    try {
      return await lib().PDFDocument.load(bytes, { ignoreEncryption: false });
    } catch (e) {
      if (/encrypt/i.test(e.message)) throw new Error((label || 'This PDF') + ' is password-protected. Remove its password first, then try again.');
      throw new Error((label || 'This file') + ' could not be read as a PDF. It may be damaged or not a real PDF.');
    }
  }
  function parsePageRange(str, total) {
    var out = [], seen = {};
    String(str || '').split(',').forEach(function (part) {
      part = part.trim(); if (!part) return;
      var m = part.match(/^(\d+)\s*-\s*(\d+)$/);
      if (m) {
        var a = +m[1], b = +m[2];
        if (a > b) { var t = a; a = b; b = t; }
        for (var i = a; i <= b; i++) if (i >= 1 && i <= total && !seen[i]) { seen[i] = 1; out.push(i); }
      } else if (/^\d+$/.test(part)) {
        var n = +part;
        if (n >= 1 && n <= total && !seen[n]) { seen[n] = 1; out.push(n); }
      } else {
        throw new Error('"' + part + '" is not a valid page or range. Use e.g. 1-3, 5, 8-10.');
      }
    });
    return out.sort(function (a, b) { return a - b; });
  }
  var PAGE_SIZES = { a4: [595.28, 841.89], letter: [612, 792] };

  async function imagesToPdf(images, opts) {
    opts = opts || {};
    var L = lib(), doc = await L.PDFDocument.create();
    var margin = opts.margin != null ? opts.margin : 0;
    for (var i = 0; i < images.length; i++) {
      var img = images[i].kind === 'png' ? await doc.embedPng(images[i].bytes) : await doc.embedJpg(images[i].bytes);
      var pw, ph;
      if (!opts.pageSize || opts.pageSize === 'fit') {
        pw = img.width + margin * 2; ph = img.height + margin * 2;
      } else {
        var s = PAGE_SIZES[opts.pageSize] || PAGE_SIZES.a4;
        pw = s[0]; ph = s[1];
        var landscape = opts.orientation === 'landscape' || (opts.orientation !== 'portrait' && img.width > img.height);
        if (landscape) { var tmp = pw; pw = ph; ph = tmp; }
      }
      var page = doc.addPage([pw, ph]);
      var availW = pw - margin * 2, availH = ph - margin * 2;
      var scale = Math.min(availW / img.width, availH / img.height);
      var w = img.width * scale, h = img.height * scale;
      page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
      if (opts.onProgress) opts.onProgress((i + 1) / images.length, 'Adding image ' + (i + 1) + ' of ' + images.length);
    }
    return doc.save();
  }

  async function mergePdfs(list, opts) {
    opts = opts || {};
    var L = lib(), out = await L.PDFDocument.create();
    for (var i = 0; i < list.length; i++) {
      var src = await loadPdf(list[i], 'File ' + (i + 1));
      var pages = await out.copyPages(src, src.getPageIndices());
      pages.forEach(function (p) { out.addPage(p); });
      if (opts.onProgress) opts.onProgress((i + 1) / list.length, 'Merging file ' + (i + 1) + ' of ' + list.length);
    }
    return out.save();
  }

  async function copySelected(bytes, pageNumbers) {
    var L = lib(), src = await loadPdf(bytes), out = await L.PDFDocument.create();
    var idx = pageNumbers.map(function (n) { return n - 1; });
    var pages = await out.copyPages(src, idx);
    pages.forEach(function (p) { out.addPage(p); });
    return out.save();
  }

  async function splitPdf(bytes, opts) {
    opts = opts || {};
    var src = await loadPdf(bytes), total = src.getPageCount(), groups = [];
    if (opts.mode === 'ranges') {
      String(opts.ranges || '').split(';').forEach(function (g) {
        var pages = parsePageRange(g, total);
        if (pages.length) groups.push(pages);
      });
      if (!groups.length) throw new Error('Enter at least one page range, e.g. 1-3; 4-6');
    } else {
      for (var i = 1; i <= total; i++) groups.push([i]);
    }
    /* Copy every part from the already-loaded source instead of
       re-parsing the PDF once per part. */
    var results = [];
    for (var j = 0; j < groups.length; j++) {
      var doc = await lib().PDFDocument.create();
      var copied = await doc.copyPages(src, groups[j].map(function (n) { return n - 1; }));
      copied.forEach(function (pg) { doc.addPage(pg); });
      results.push({ pages: groups[j], bytes: await doc.save({ useObjectStreams: true }) });
      if (opts.onProgress) opts.onProgress((j + 1) / groups.length, 'Creating part ' + (j + 1) + ' of ' + groups.length);
    }
    return results;
  }

  async function organizePdf(bytes, order) { return copySelected(bytes, order); }
  async function extractPages(bytes, pages) {
    if (!pages.length) throw new Error('Select at least one page to extract.');
    return copySelected(bytes, pages);
  }
  async function deletePages(bytes, toDelete) {
    var src = await loadPdf(bytes), total = src.getPageCount();
    var keep = [];
    for (var i = 1; i <= total; i++) if (toDelete.indexOf(i) === -1) keep.push(i);
    if (!keep.length) throw new Error('You cannot delete every page. Keep at least one page.');
    if (keep.length === total) throw new Error('Select at least one page to delete.');
    return copySelected(bytes, keep);
  }

  async function rotatePdf(bytes, angle, pages) {
    var L = lib(), doc = await loadPdf(bytes);
    doc.getPages().forEach(function (page, i) {
      if (!pages || pages.indexOf(i + 1) !== -1) {
        page.setRotation(L.degrees(((page.getRotation().angle + angle) % 360 + 360) % 360));
      }
    });
    return doc.save();
  }

  async function addPageNumbers(bytes, opts) {
    opts = opts || {};
    var L = lib(), doc = await loadPdf(bytes);
    var font = await doc.embedFont(L.StandardFonts.Helvetica);
    var size = opts.fontSize || 11, total = doc.getPageCount(), start = opts.startAt || 1;
    var pos = opts.position || 'bottom-center', fmt = opts.format || '{n}';
    doc.getPages().forEach(function (page, i) {
      var text = fmt.replace('{n}', String(start + i)).replace('{total}', String(total));
      var tw = font.widthOfTextAtSize(text, size), s = page.getSize();
      var x = pos.indexOf('left') !== -1 ? 36 : pos.indexOf('right') !== -1 ? s.width - 36 - tw : (s.width - tw) / 2;
      var y = pos.indexOf('top') === 0 ? s.height - 30 : 24;
      page.drawText(text, { x: x, y: y, size: size, font: font, color: hexRgb(opts.color || '#333333') });
    });
    return doc.save();
  }

  async function addWatermark(bytes, opts) {
    opts = opts || {};
    var L = lib(), doc = await loadPdf(bytes);
    var font = await doc.embedFont(L.StandardFonts.HelveticaBold);
    var text = opts.text || 'CONFIDENTIAL', size = opts.fontSize || 48;
    doc.getPages().forEach(function (page) {
      var s = page.getSize(), tw = font.widthOfTextAtSize(text, size);
      page.drawText(text, {
        x: (s.width - tw) / 2, y: s.height / 2, size: size, font: font,
        color: hexRgb(opts.color || '#E5322D'),
        opacity: opts.opacity != null ? opts.opacity : 0.25,
        rotate: L.degrees(opts.angle != null ? opts.angle : 45)
      });
    });
    return doc.save();
  }

  async function addText(bytes, opts) {
    opts = opts || {};
    if (!opts.text || !String(opts.text).trim()) throw new Error('Type the text you want to add.');
    var L = lib(), doc = await loadPdf(bytes);
    var font = await doc.embedFont(opts.bold ? L.StandardFonts.HelveticaBold : L.StandardFonts.Helvetica);
    var size = opts.fontSize || 16;
    doc.getPages().forEach(function (page, i) {
      if (opts.page !== 'all' && opts.page !== i + 1) return;
      var s = page.getSize();
      page.drawText(String(opts.text), {
        x: s.width * (opts.xPct != null ? opts.xPct : 10) / 100,
        y: s.height * (1 - (opts.yPct != null ? opts.yPct : 10) / 100) - size,
        size: size, font: font, color: hexRgb(opts.color || '#000000')
      });
    });
    return doc.save();
  }

  async function addImage(bytes, image, opts) {
    opts = opts || {};
    var L = lib(), doc = await loadPdf(bytes);
    var img = image.kind === 'png' ? await doc.embedPng(image.bytes) : await doc.embedJpg(image.bytes);
    doc.getPages().forEach(function (page, i) {
      if (opts.page !== 'all' && opts.page !== i + 1) return;
      var s = page.getSize();
      var w = s.width * (opts.widthPct || 30) / 100;
      var h = w * img.height / img.width;
      page.drawImage(img, {
        x: s.width * (opts.xPct != null ? opts.xPct : 35) / 100,
        y: s.height * (1 - (opts.yPct != null ? opts.yPct : 10) / 100) - h,
        width: w, height: h, opacity: opts.opacity != null ? opts.opacity : 1
      });
    });
    return doc.save();
  }

  async function getMetadata(bytes) {
    var doc = await loadPdf(bytes);
    function d(v) { return v ? v.toISOString().slice(0, 19).replace('T', ' ') + ' UTC' : ''; }
    return {
      title: doc.getTitle() || '', author: doc.getAuthor() || '',
      subject: doc.getSubject() || '', keywords: (doc.getKeywords() || ''),
      creator: doc.getCreator() || '', producer: doc.getProducer() || '',
      creationDate: d(doc.getCreationDate()), modificationDate: d(doc.getModificationDate()),
      pageCount: doc.getPageCount()
    };
  }
  async function setMetadata(bytes, fields) {
    var doc = await loadPdf(bytes);
    if (fields.title != null) doc.setTitle(fields.title);
    if (fields.author != null) doc.setAuthor(fields.author);
    if (fields.subject != null) doc.setSubject(fields.subject);
    if (fields.keywords != null) doc.setKeywords(String(fields.keywords).split(',').map(function (s) { return s.trim(); }).filter(Boolean));
    if (fields.creator != null) doc.setCreator(fields.creator);
    doc.setModificationDate(new Date());
    return doc.save();
  }

  /* Lossless recompression only (object streams). Real size wins on image-heavy
     files come from the browser rasterize mode in tool-ui.js, disclosed there. */
  async function compressLossless(bytes) {
    var doc = await loadPdf(bytes);
    return doc.save({ useObjectStreams: true });
  }
  async function pageCount(bytes) { return (await loadPdf(bytes)).getPageCount(); }

  var api = {
    parsePageRange: parsePageRange, imagesToPdf: imagesToPdf, mergePdfs: mergePdfs,
    splitPdf: splitPdf, organizePdf: organizePdf, extractPages: extractPages,
    deletePages: deletePages, rotatePdf: rotatePdf, addPageNumbers: addPageNumbers,
    addWatermark: addWatermark, addText: addText, addImage: addImage,
    getMetadata: getMetadata, setMetadata: setMetadata,
    compressLossless: compressLossless, pageCount: pageCount
  };
  root.FalEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
