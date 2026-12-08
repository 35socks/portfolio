// 35socks: fit the name to the screen, set the year, reveal on scroll.
(function () {
  'use strict';

  document.querySelectorAll('.year').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  // size the giant name so it spans the full width
  var giant = document.querySelector('.giant');
  function fit() {
    if (!giant) return;
    giant.style.fontSize = '100px';
    var natural = 0;
    giant.querySelectorAll('span').forEach(function (s) { natural += s.getBoundingClientRect().width; });
    var room = giant.clientWidth;
    if (natural > 0) giant.style.fontSize = Math.floor(100 * room / natural * 0.985) + 'px';
  }
  fit();
  window.addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  // reveal once on scroll
  var items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('in'); });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -6% 0px' });
  items.forEach(function (el, i) {
    if (el.parentNode.children.length > 1) el.style.transitionDelay = (Array.prototype.indexOf.call(el.parentNode.children, el) * 0.06) + 's';
    io.observe(el);
  });
})();
