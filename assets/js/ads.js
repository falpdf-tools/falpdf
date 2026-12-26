/* Adsterra lazy loader: injects each unit's script only when its reserved
   slot approaches the viewport, so ads never block page load or tools.
   Units: Native Banner + 728x90 Banner. No popunder/social/direct-link.
   Diagnosis 26 Dec 2026: units DO fill for real browsers (verified live:
   banner iframe + native links/creatives). Blank slots happen when the ad
   server returns an empty script (bot/headless UA, ad-blocker, or no
   advertiser for that visitor) — in that case collapse the reserved box
   after a grace period instead of showing a big empty ADVERTISEMENT area. */
(function () {
  'use strict';
  var NATIVE_SRC = 'https://bauval.org/21/4188c5496d3f1aece116de6eae399e1a';
  var BANNER_SRC = 'https://bauval.org/22/cabd040d87b9da2234024034e4368c66';
  var NO_FILL_MS = 10000; /* grace period: reserved height prevents CLS while filling */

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
  function loadNative(slot) {
    var s = document.createElement('script');
    s.async = true;
    s.setAttribute('fetchpriority', 'high');
    s.setAttribute('data-cfasync', 'false');
    s.src = NATIVE_SRC;
    slot.querySelector('.ad-inner').appendChild(s);
  }
  function loadBanner(slot) {
    window.atOptions = {
      key: 'cabd040d87b9da2234024034e4368c66',
      format: 'iframe',
      height: 90,
      width: 728,
      params: {}
    };
    var s = document.createElement('script');
    s.setAttribute('data-cfasync', 'false');
    s.src = BANNER_SRC;
    slot.querySelector('.ad-inner').appendChild(s);
  }
  function load(slot) {
    if (slot.dataset.adLoaded) return;
    slot.dataset.adLoaded = '1';
    if (slot.dataset.ad === 'banner') {
      if (window.innerWidth < 760) { slot.classList.add('ad-empty'); return; } /* 728px banner hidden on mobile */
      loadBanner(slot);
    } else {
      loadNative(slot);
    }
    watchFill(slot);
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
