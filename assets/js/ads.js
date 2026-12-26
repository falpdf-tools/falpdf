/* Adsterra lazy loader — clean formats only (native + banner; no popunder,
   social bar, direct link or push). Adult ads are OFF in the Adsterra
   account. Gambling has no self-service block in the dashboard; a block
   was requested from Adsterra support (nothing to configure in code).
   Each unit's script is injected only when its reserved slot approaches
   the viewport, so ads never block page load or tools. Diagnosis
   26 Dec 2026: units DO fill for real browsers; blank slots happen when
   the ad server returns an empty script (bot/headless UA, ad-blocker, or
   no advertiser for that visitor) — then collapse the reserved box after
   a grace period instead of showing a big empty ADVERTISEMENT area.
   Adding a future unit (e.g. native_2/native_3 from support) is one
   config entry below plus a slot with data-ad="native_2" in the page. */
(function () {
  'use strict';
  var UNITS = {
    native_1: { kind: 'native',
      src: 'https://bauval.org/21/4188c5496d3f1aece116de6eae399e1a',
      container: 'container-4188c5496d3f1aece116de6eae399e1a' },
    /* native_2: { kind: 'native', src: '…', container: 'container-…' }, */
    /* native_3: { kind: 'native', src: '…', container: 'container-…' }, */
    banner_728: { kind: 'banner', key: 'cabd040d87b9da2234024034e4368c66',
      src: 'https://bauval.org/22/cabd040d87b9da2234024034e4368c66', width: 728, height: 90 },
    banner_300: { kind: 'banner', key: '55d909feab95902b4e0012c42ef0a70d',
      src: 'https://bauval.org/22/55d909feab95902b4e0012c42ef0a70d', width: 300, height: 250 },
    banner_160: { kind: 'banner', key: 'ae92b31e4b2dda7fd17f364c04a2e818',
      src: 'https://bauval.org/22/ae92b31e4b2dda7fd17f364c04a2e818', width: 160, height: 600 },
    banner_320: { kind: 'banner', key: '67c858c49f03a2ed518a5a83f344a9da',
      src: 'https://bauval.org/22/67c858c49f03a2ed518a5a83f344a9da', width: 320, height: 50 }
  };
  var NO_FILL_MS = 10000; /* grace period: reserved height prevents CLS while filling */
  var loadedNatives = {}; /* a native unit id may run at most once per page */

  function hasFill(slot) {
    var inner = slot.querySelector('.ad-inner');
    if (!inner) return false;
    if (inner.querySelector('iframe, img, a[href]')) return true;
    var container = inner.querySelector('[id^="container-"]');
    return !!(container && container.children.length > 0 && container.textContent.trim().length > 0);
  }
  function watchFill(slot) {
    var started = Date.now();
    var timer = setInterval(function () {
      if (hasFill(slot)) { slot.dataset.adFilled = '1'; clearInterval(timer); return; }
      if (Date.now() - started >= NO_FILL_MS) {
        clearInterval(timer);
        if (!hasFill(slot)) slot.classList.add('ad-empty'); /* collapse blank box */
      }
    }, 500);
  }
  function loadNative(slot, unit, name) {
    if (loadedNatives[name]) { slot.classList.add('ad-empty'); return; }
    loadedNatives[name] = true;
    var s = document.createElement('script');
    s.async = true;
    s.setAttribute('fetchpriority', 'high');
    s.setAttribute('data-cfasync', 'false');
    s.src = unit.src;
    slot.querySelector('.ad-inner').appendChild(s);
    watchFill(slot);
  }
  /* Banner units share the global atOptions, so inject them strictly one
     at a time: set atOptions, append the script, wait until its iframe
     lands (or a short timeout), only then start the next banner. This
     also makes the same key safe to use twice on a page (left+right
     160x600 rails). */
  var bannerQueue = [], bannerBusy = false;
  function processBannerQueue() {
    if (bannerBusy) return;
    var job = bannerQueue.shift();
    if (!job) return;
    bannerBusy = true;
    var slot = job.slot, unit = job.unit, done = false;
    function finish() {
      if (done) return;
      done = true;
      bannerBusy = false;
      processBannerQueue();
    }
    window.atOptions = { key: unit.key, format: 'iframe',
      height: unit.height, width: unit.width, params: {} };
    var s = document.createElement('script');
    s.setAttribute('data-cfasync', 'false');
    s.src = unit.src;
    s.onerror = function () { setTimeout(finish, 300); };
    slot.querySelector('.ad-inner').appendChild(s);
    watchFill(slot);
    var started = Date.now();
    var timer = setInterval(function () {
      if (slot.querySelector('.ad-inner iframe') || Date.now() - started > 3500) {
        clearInterval(timer);
        finish();
      }
    }, 200);
  }
  function load(slot) {
    if (slot.dataset.adLoaded) return;
    slot.dataset.adLoaded = '1';
    /* Rails exist only on wide desktop; never request them elsewhere. */
    if (slot.dataset.adMinWidth && window.innerWidth < +slot.dataset.adMinWidth) {
      slot.classList.add('ad-empty');
      return;
    }
    var name = slot.dataset.ad;
    /* Responsive banner slots swap to the mobile unit on small screens. */
    if (slot.dataset.adMobile && window.innerWidth < 760) name = slot.dataset.adMobile;
    var unit = UNITS[name];
    if (!unit) { slot.classList.add('ad-empty'); return; }
    slot.dataset.adUnit = name;
    if (unit.kind === 'native') loadNative(slot, unit, name);
    else { bannerQueue.push({ slot: slot, unit: unit }); processBannerQueue(); }
  }
  var slots = document.querySelectorAll('.ad-slot[data-ad]');
  if (!('IntersectionObserver' in window)) {
    slots.forEach(load);
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        io.unobserve(e.target);
        load(e.target);
      }
    });
  }, { rootMargin: '400px 0px' });
  slots.forEach(function (s) { io.observe(s); });
})();
