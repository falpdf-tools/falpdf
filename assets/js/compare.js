/* FalPDF before/after compare slider: drag handle or use arrow keys. */
(function () {
  'use strict';
  document.querySelectorAll('.compare').forEach(function (box) {
    var range = box.querySelector('.compare-range');
    if (!range) return;
    function apply() { box.style.setProperty('--pos', range.value + '%'); }
    range.addEventListener('input', apply);
    apply();
  });
})();
