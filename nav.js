/* Veltpact mobile menu. The toggle is a real <button aria-expanded>; CSS shows the list from that attribute.
 * Loaded synchronously in <head> so html.js is set before first paint. Without JS the menu simply stays visible (see styles.css). */
(function () {
  'use strict';
  var d = document;
  d.documentElement.classList.add('js');
  function init() {
    var b = d.querySelector('.nav-burger'), list = d.getElementById('main-nav');
    if (!b || !list) return;
    function isOpen() { return b.getAttribute('aria-expanded') === 'true'; }
    function set(open) { b.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    b.addEventListener('click', function () { set(!isOpen()); });
    list.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) set(false); });
    d.addEventListener('click', function (e) { if (isOpen() && !list.contains(e.target) && !b.contains(e.target)) set(false); });
    d.addEventListener('keydown', function (e) { if ((e.key === 'Escape' || e.key === 'Esc') && isOpen()) { set(false); b.focus(); } });
    if (window.matchMedia) {
      var mq = window.matchMedia('(min-width: 901px)');
      var onChange = function (e) { if (e.matches) set(false); };
      if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
    }
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})();
