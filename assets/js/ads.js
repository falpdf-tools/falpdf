/* Adsterra lazy loader: injects each unit's script only when its reserved
   slot approaches the viewport, so ads never block page load or tools.
   Units: Native Banner + 728x90 Banner. No popunder/social/direct-link. */
(function () {
  'use strict';
  var NATIVE_SRC = 'https://bauval.org/21/4188c5496d3f1aece116de6eae399e1a';
  var BANNER_SRC = 'https://bauval.org/22/cabd040d87b9da2234024034e4368c66';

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
      if (window.innerWidth < 760) return; /* 728px banner hidden on mobile */
      loadBanner(slot);
    } else {
      loadNative(slot);
    }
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
