/* ==========================================================================
   35SOCKS — main.js
   Boot sequence, loader, navigation, menu, stripe curtain, cursor,
   theme-aware chrome, sound toggle, copy-to-clipboard, footer year.
   ========================================================================== */
(function () {
  'use strict';

  var S = window.S35 || {};
  var root = document.documentElement;
  var body = document.body;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  if (S.touch) root.classList.add('is-touch');

  /* ------------------------------------------------------------------
     Footer year
     ------------------------------------------------------------------ */
  $$('.js-year').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

  /* ------------------------------------------------------------------
     Stripe curtain — 35 sock stripes
     ------------------------------------------------------------------ */
  var curtain = $('.curtain');
  var stripes = [];
  for (var i = 0; i < 35; i++) {
    var s = document.createElement('div');
    s.className = 'curtain__s';
    curtain.appendChild(s);
    stripes.push(s);
  }
  var canAnimate = typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function';

  function runStripes(from, to, origin, dur) {
    if (!canAnimate) {
      stripes.forEach(function (st) { st.style.transform = 'scaleY(' + to + ')'; });
      return Promise.resolve();
    }
    var anims = stripes.map(function (st, i) {
      st.style.transformOrigin = origin;
      var delay = Math.abs(i - 17) * 11 + (i % 2) * 18;
      var a = st.animate(
        [{ transform: 'scaleY(' + from + ')' }, { transform: 'scaleY(' + to + ')' }],
        { duration: dur, delay: delay, easing: 'cubic-bezier(.76,0,.24,1)', fill: 'forwards' }
      );
      return a.finished.then(function () { st.style.transform = 'scaleY(' + to + ')'; a.cancel(); });
    });
    return Promise.all(anims);
  }
  var cover = function () { curtain.style.pointerEvents = 'auto'; return runStripes(0, 1, '50% 0%', 480); };
  var uncover = function () {
    return runStripes(1, 0, '50% 100%', 560).then(function () { curtain.style.pointerEvents = 'none'; });
  };
  function coverInstant() { stripes.forEach(function (st) { st.style.transform = 'scaleY(1)'; }); }

  /* ------------------------------------------------------------------
     Navigation with stripe transition
     ------------------------------------------------------------------ */
  var busy = false;
  function goTo(id) {
    var target = document.getElementById(id);
    if (!target) return;
    var y = id === 'home' ? 0 : target.getBoundingClientRect().top + window.scrollY;
    var finish = function () {
      try { history.replaceState(null, '', '#' + id); } catch (e) { /* file:// in some browsers */ }
      target.focus({ preventScroll: true });
    };
    if (S.reduced || busy) {
      window.scrollTo(0, y);
      finish();
      return;
    }
    busy = true;
    cover().then(function () {
      window.scrollTo(0, y);
      finish();
      return new Promise(function (r) { setTimeout(r, 90); });
    }).then(uncover).then(function () { busy = false; }, function () { busy = false; });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-nav]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href.charAt(0) !== '#') return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
    e.preventDefault();
    var id = href.slice(1);
    if (menuOpen) { closeMenu(false); setTimeout(function () { goTo(id); }, S.reduced ? 0 : 260); }
    else goTo(id);
  });

  /* ------------------------------------------------------------------
     Menu
     ------------------------------------------------------------------ */
  var menu = $('#menu');
  var toggle = $('.menu-toggle');
  var toggleText = $('.menu-toggle__text');
  var menuOpen = false;
  var closeTimer;

  function openMenu() {
    clearTimeout(closeTimer);
    menuOpen = true;
    menu.hidden = false;
    void menu.offsetWidth; // reflow so the transition runs
    menu.classList.add('is-open');
    body.classList.add('menu-open');
    body.style.overflow = 'hidden';
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Close menu');
    toggleText.textContent = 'Close';
    var first = $('.menu__list a', menu);
    setTimeout(function () { if (menuOpen && first) first.focus(); }, S.reduced ? 0 : 300);
  }
  function closeMenu(returnFocus) {
    menuOpen = false;
    menu.classList.remove('is-open');
    body.classList.remove('menu-open');
    body.style.overflow = '';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.removeAttribute('aria-label');
    toggleText.textContent = 'Menu';
    closeTimer = setTimeout(function () { if (!menuOpen) menu.hidden = true; }, S.reduced ? 0 : 760);
    if (returnFocus !== false) toggle.focus();
  }
  toggle.addEventListener('click', function () { menuOpen ? closeMenu() : openMenu(); });
  document.addEventListener('keydown', function (e) {
    if (!menuOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
    if (e.key === 'Tab') {
      var f = [toggle].concat($$('a, button', menu));
      var idx = f.indexOf(document.activeElement);
      if (e.shiftKey && (idx <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && idx === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* ------------------------------------------------------------------
     Theme-aware chrome, rail meters, scroll counter
     ------------------------------------------------------------------ */
  var zones = [
    ['.hero', 'light'], ['.marquee', 'dark'], ['.about', 'light'], ['.work', 'light'],
    ['.proj--cs', 'light'], ['.proj--lc', 'dark'], ['.proj--gee', 'dark'],
    ['.contact', 'signal'], ['.footer', 'dark']
  ].map(function (z) { return { el: $(z[0]), theme: z[1] }; }).filter(function (z) { return z.el; });

  var topbar = $('.topbar'), rail = $('.rail'), counter = $('.counter'), counterNum = $('.counter__num');
  var railLinks = $$('.rail a');
  var sections = ['home', 'about', 'work', 'contact'].map(function (id) { return document.getElementById(id); });

  function themeAt(y) {
    var hit = 'light';
    // later zones (nested projects) override their parent section
    for (var i = 0; i < zones.length; i++) {
      var r = zones[i].el.getBoundingClientRect();
      if (r.top <= y && r.bottom > y) hit = zones[i].theme;
    }
    return hit;
  }
  function applyTheme(el, theme) {
    if (!el || el._theme === theme) return;
    el.classList.remove('theme-light', 'theme-dark', 'theme-signal');
    el.classList.add('theme-' + theme);
    el._theme = theme;
  }
  var lastCount = '';
  function updateChrome() {
    var vh = window.innerHeight;
    applyTheme(topbar, themeAt(30));
    applyTheme(rail, themeAt(vh / 2));
    applyTheme(counter, themeAt(vh - 24));

    var mid = vh * 0.5, active = 0;
    sections.forEach(function (sec, i) {
      if (!sec) return;
      var r = sec.getBoundingClientRect();
      if (r.top <= mid) active = i;
      var p = S.clamp ? S.clamp((mid - r.top) / r.height, 0, 1) : 0;
      var bar = railLinks[i] && railLinks[i].querySelector('.rail__meter i');
      if (bar) bar.style.transform = 'scaleX(' + p.toFixed(3) + ')';
    });
    railLinks.forEach(function (a, i) {
      var on = i === active;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });

    var max = document.documentElement.scrollHeight - vh;
    var n = Math.round((max > 0 ? window.scrollY / max : 0) * 35);
    var str = n < 10 ? '0' + n : '' + n;
    if (str !== lastCount) { counterNum.textContent = str; lastCount = str; }
  }
  var chromeQueued = false;
  function queueChrome() {
    if (chromeQueued) return;
    chromeQueued = true;
    requestAnimationFrame(function () { chromeQueued = false; updateChrome(); });
  }
  window.addEventListener('scroll', queueChrome, { passive: true });
  window.addEventListener('resize', queueChrome);

  /* ------------------------------------------------------------------
     Custom cursor (fine pointers only)
     ------------------------------------------------------------------ */
  var cursor = $('.cursor'), dot = $('.cursor-dot'), label = $('.cursor__label');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine && cursor && S.onTick) {
    root.classList.add('has-cursor');
    var cx = -100, cy = -100;
    S.onTick(function () {
      var P = S.pointer;
      if (!P.active) { cursor.style.opacity = '0'; dot.style.opacity = '0'; return; }
      cursor.style.opacity = '1'; dot.style.opacity = '1';
      var k = S.reduced ? 1 : 0.2;
      cx += (P.x - cx) * k; cy += (P.y - cy) * k;
      cursor.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      dot.style.transform = 'translate3d(' + P.x + 'px,' + P.y + 'px,0)';
    });
    document.addEventListener('pointerover', function (e) {
      var t = e.target.closest && e.target.closest('[data-cursor]');
      if (t) { label.textContent = t.getAttribute('data-cursor'); cursor.classList.add('is-label'); }
      else if (e.target.closest && e.target.closest('a, button')) { label.textContent = ''; cursor.classList.add('is-label'); }
      else cursor.classList.remove('is-label');
    });
    document.addEventListener('pointerdown', function () { cursor.classList.add('is-down'); });
    document.addEventListener('pointerup', function () { cursor.classList.remove('is-down'); });
  }

  /* ------------------------------------------------------------------
     Photo slots tilt toward the pointer
     ------------------------------------------------------------------ */
  if (!S.reduced) {
    $$('.tilt').forEach(function (el) {
      var base = getComputedStyle(el).transform;
      base = base === 'none' ? '' : base;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transition = 'transform .15s';
        el.style.transform = base + ' rotateY(' + (px * 16).toFixed(2) + 'deg) rotateX(' + (-py * 16).toFixed(2) + 'deg) scale(1.03)';
      });
      el.addEventListener('pointerleave', function () {
        el.style.transition = 'transform .8s cubic-bezier(.34,1.56,.64,1)';
        el.style.transform = '';
      });
    });
  }

  /* ------------------------------------------------------------------
     Tracklist — tap to highlight on touch screens
     ------------------------------------------------------------------ */
  // footer letters light up on tap too
  $$('.footer__brand span').forEach(function (sp) {
    sp.addEventListener('click', function () { sp.classList.toggle('is-lit'); });
  });

  if (S.touch) {
    $$('.track').forEach(function (t) {
      t.addEventListener('click', function () {
        var was = t.classList.contains('is-active');
        $$('.track.is-active').forEach(function (o) { o.classList.remove('is-active'); });
        if (!was) t.classList.add('is-active');
      });
    });
  }

  /* ------------------------------------------------------------------
     Sound toggle
     ------------------------------------------------------------------ */
  var soundBtn = $('.sound-toggle');
  if (soundBtn) {
    soundBtn.addEventListener('click', function () {
      var on = soundBtn.getAttribute('aria-pressed') !== 'true';
      if (S.audio) S.audio.enable(on);
      if (on && S.audio && !S.audio.enabled) on = false; // no Web Audio support
      soundBtn.setAttribute('aria-pressed', String(on));
      soundBtn.querySelector('b').textContent = on ? 'on' : 'off';
      if (on && S.audio) S.audio.pluck(17, 35, 0.8);
    });
  }

  /* ------------------------------------------------------------------
     Copy email
     ------------------------------------------------------------------ */
  var copyBtn = $('.copy-btn'), copyStatus = $('.copy-status');
  if (copyBtn) {
    var copyText = $('.copy-btn__text', copyBtn);
    var resetT;
    function done(ok) {
      copyText.textContent = ok ? 'Copied ✓' : 'Press ⌘/Ctrl+C';
      copyStatus.textContent = ok ? 'Email address copied to clipboard' : 'Copy failed — the address is cameron.bell@voidrecs.com';
      copyBtn.classList.toggle('is-done', ok);
      clearTimeout(resetT);
      resetT = setTimeout(function () { copyText.textContent = 'Copy address'; copyBtn.classList.remove('is-done'); copyStatus.textContent = ''; }, 2200);
    }
    function fallback(text) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand && document.execCommand('copy');
        document.body.removeChild(ta);
        done(!!ok);
      } catch (e) { done(false); }
    }
    copyBtn.addEventListener('click', function () {
      var text = copyBtn.getAttribute('data-copy');
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallback(text); });
      } else fallback(text);
    });
  }

  /* ------------------------------------------------------------------
     Boot: effects + loader
     ------------------------------------------------------------------ */
  function safe(fn) { try { if (typeof fn === 'function') fn(); } catch (e) { /* keep the page alive */ } }
  safe(S.initReveals);
  safe(S.initHero);
  safe(S.initLiveControl);
  safe(S.initGee);
  safe(S.initScrollFx);
  safe(S.initEmail);
  updateChrome();

  var intro = $('.hero__intro');
  var loader = $('.loader');
  var revealed = false;
  function revealSite() {
    if (revealed) return;
    revealed = true;
    if (loader) loader.remove();
    body.classList.add('is-ready');
    safe(S.heroDrop);
    setTimeout(function () { if (intro) intro.classList.add('is-in'); }, S.reduced ? 0 : 700);
  }

  // If the page was opened at a hash, honour it without the full intro.
  var startHash = (location.hash || '').slice(1);
  var deepLink = startHash && startHash !== 'home' && document.getElementById(startHash);

  if (S.reduced || !loader || deepLink) {
    revealSite();
    if (deepLink) setTimeout(function () { deepLink.scrollIntoView(); }, 0);
  } else {
    var num = $('.loader__num'), bar = $('.loader__bar i');
    var t0 = performance.now(), DUR = 1500;
    var fontsReady = false;
    var fr = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fr.then(function () { fontsReady = true; }, function () { fontsReady = true; });
    setTimeout(function () { fontsReady = true; }, 2500);

    (function count(now) {
      var p = Math.min((now - t0) / DUR, 1);
      var e = 1 - Math.pow(1 - p, 3);
      var n = Math.round(e * 35);
      num.textContent = n < 10 ? '0' + n : String(n);
      bar.style.transform = 'scaleX(' + e.toFixed(3) + ')';
      if (p < 1 || !fontsReady) { requestAnimationFrame(count); return; }
      coverInstant();
      curtain.style.pointerEvents = 'auto';
      revealSite();
      setTimeout(function () { uncover(); }, 60);
    })(performance.now());

    // absolute fail-safe: never trap anyone behind the loader
    setTimeout(function () {
      if (!revealed) { revealSite(); stripes.forEach(function (st) { st.style.transform = 'scaleY(0)'; }); curtain.style.pointerEvents = 'none'; }
    }, 5000);
  }
})();
