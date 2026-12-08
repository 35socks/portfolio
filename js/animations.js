/* ==========================================================================
   35SOCKS — animations.js
   Shared motion engine: ticker, pointer, text splitting, reveals, and the
   canvas pieces (hero strings, LiveControl grid, GEE console).
   No dependencies. Exposes a single global: window.S35
   ========================================================================== */
(function () {
  'use strict';

  var S = (window.S35 = window.S35 || {});
  var root = document.documentElement;

  S.reduced = root.classList.contains('reduced-motion');
  S.touch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  S.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  S.lerp = function (a, b, t) { return a + (b - a) * t; };
  S.dpr = function () { return Math.min(window.devicePixelRatio || 1, 2); };

  /* ------------------------------------------------------------------
     Ticker — one rAF loop for everything, paused when the tab is hidden
     ------------------------------------------------------------------ */
  var subs = [];
  var last = 0;
  var running = false;
  S.onTick = function (fn) { subs.push(fn); if (!running) start(); };
  function start() { running = true; last = performance.now(); requestAnimationFrame(loop); }
  function loop(now) {
    if (document.hidden) { running = false; return; }
    var dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    for (var i = 0; i < subs.length; i++) {
      try { subs[i](now / 1000, dt); } catch (e) { subs.splice(i--, 1); }
    }
    requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !running && subs.length) start();
  });

  /* ------------------------------------------------------------------
     Pointer — unified mouse + touch position and velocity
     ------------------------------------------------------------------ */
  var P = (S.pointer = { x: -9999, y: -9999, px: -9999, py: -9999, vx: 0, vy: 0, active: false, down: false, t: 0 });
  function setPointer(x, y) {
    if (!P.active) { P.px = x; P.py = y; }
    P.x = x; P.y = y; P.active = true; P.t = performance.now();
  }
  window.addEventListener('pointermove', function (e) { setPointer(e.clientX, e.clientY); }, { passive: true });
  window.addEventListener('pointerdown', function (e) { P.down = true; setPointer(e.clientX, e.clientY); P.px = P.x; P.py = P.y; }, { passive: true });
  window.addEventListener('pointerup', function () { P.down = false; }, { passive: true });
  window.addEventListener('touchstart', function (e) { var t = e.touches[0]; if (t) { setPointer(t.clientX, t.clientY); P.px = P.x; P.py = P.y; } }, { passive: true });
  window.addEventListener('touchmove', function (e) { var t = e.touches[0]; if (t) setPointer(t.clientX, t.clientY); }, { passive: true });
  window.addEventListener('touchend', function () { if (S.touch) { P.active = false; P.x = P.y = -9999; } }, { passive: true });
  document.addEventListener('mouseleave', function () { P.active = false; });

  // velocity is sampled once per frame, before other subscribers run
  S.onTick(function (t, dt) {
    if (!dt) return;
    if (P.px < -9000) { P.px = P.x; P.py = P.y; }
    P.vx = (P.x - P.px); P.vy = (P.y - P.py);
    if (Math.abs(P.vx) > 400 || Math.abs(P.vy) > 400) { P.vx = 0; P.vy = 0; } // teleports
    P.lx = P.px; P.ly = P.py; // previous frame position, for crossing tests
    P.px = P.x; P.py = P.y;
  });

  /* ------------------------------------------------------------------
     Scroll velocity
     ------------------------------------------------------------------ */
  var SC = (S.scroll = { y: window.scrollY, v: 0, sv: 0 });
  S.onTick(function () {
    var y = window.scrollY;
    SC.v = y - SC.y; SC.y = y;
    SC.sv = S.lerp(SC.sv, SC.v, 0.12);
  });

  /* ------------------------------------------------------------------
     Text splitting — keeps an accessible copy for screen readers
     ------------------------------------------------------------------ */
  S.split = function (el, mode) {
    if (!el || el.dataset.splitDone) return;
    el.dataset.splitDone = '1';
    var plain = el.textContent.replace(/\s+/g, ' ').trim();
    var visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    var idx = 0;

    function build(node, into) {
      node.childNodes.forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.textContent.split(/(\s+)/);
          parts.forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { into.appendChild(document.createTextNode(' ')); return; }
            if (mode === 'chars') {
              var word = document.createElement('span');
              word.style.display = 'inline-block';
              word.style.whiteSpace = 'nowrap';
              Array.from(part).forEach(function (ch) {
                var c = document.createElement('span'); c.className = 'c';
                var i = document.createElement('i'); i.textContent = ch;
                c.style.setProperty('--i', idx++);
                c.appendChild(i); word.appendChild(c);
              });
              into.appendChild(word);
            } else if (mode === 'email') {
              Array.from(part).forEach(function (ch) {
                var c = document.createElement('span'); c.className = 'ch'; c.textContent = ch;
                into.appendChild(c);
              });
            } else {
              var w = document.createElement('span'); w.className = 'w';
              var wi = document.createElement('i'); wi.textContent = part;
              w.style.setProperty('--i', idx++);
              w.appendChild(wi); into.appendChild(w);
            }
          });
        } else if (child.nodeType === 1) {
          var clone = child.cloneNode(false);
          into.appendChild(clone);
          build(child, clone);
        }
      });
    }
    build(el, visual);
    var sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = plain;
    el.textContent = '';
    el.appendChild(sr);
    el.appendChild(visual);
    el.classList.add('split');
    return visual;
  };

  /* ------------------------------------------------------------------
     Reveals on scroll
     ------------------------------------------------------------------ */
  S.initReveals = function () {
    document.querySelectorAll('[data-split]').forEach(function (el) {
      var m = el.getAttribute('data-split');
      S.split(el, m === 'lines' ? 'words' : m);
    });
    document.querySelectorAll('.tracklist .track').forEach(function (el, i) {
      el.style.setProperty('--d', (i * 0.07).toFixed(2) + 's');
    });
    document.querySelectorAll('.gee__strips .strip').forEach(function (el, i) {
      el.style.setProperty('--d', (i * 0.1).toFixed(2) + 's');
    });

    var targets = document.querySelectorAll('.reveal, .split:not(.hero__intro), .sec-head');
    if (S.reduced || !('IntersectionObserver' in window)) {
      targets.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    targets.forEach(function (el) { io.observe(el); });
  };

  /* Utility: run fn only while el is on screen */
  S.whenVisible = function (el, cb) {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { cb(e.isIntersecting); });
    }, { rootMargin: '120px 0px' }).observe(el);
  };

  /* Canvas sizing helper */
  function fitCanvas(cv) {
    var r = cv.getBoundingClientRect();
    var d = S.dpr();
    var w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
      cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    }
    var ctx = cv.getContext('2d');
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }
  S.fitCanvas = fitCanvas;

  /* ------------------------------------------------------------------
     AUDIO — optional Karplus–Strong plucks (off by default)
     ------------------------------------------------------------------ */
  var A = (S.audio = { enabled: false, ctx: null, cache: {}, lastAt: 0 });
  var PENT = [0, 3, 5, 7, 10]; // E minor pentatonic
  A.enable = function (on) {
    A.enabled = !!on;
    if (!on) return;
    try {
      if (!A.ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { A.enabled = false; return; }
        A.ctx = new AC();
        A.master = A.ctx.createGain();
        A.master.gain.value = 0.5;
        A.master.connect(A.ctx.destination);
      }
      if (A.ctx.state === 'suspended') A.ctx.resume();
    } catch (e) { A.enabled = false; }
  };
  function ksBuffer(freq) {
    var key = freq.toFixed(2);
    if (A.cache[key]) return A.cache[key];
    var sr = A.ctx.sampleRate, len = Math.floor(sr * 1.8);
    var buf = A.ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    var N = Math.max(2, Math.round(sr / freq));
    for (var i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
    for (var j = N; j < len; j++) d[j] = 0.4985 * (d[j - N] + d[j - N + 1]);
    A.cache[key] = buf;
    return buf;
  }
  A.pluck = function (stringIndex, total, strength) {
    if (!A.enabled || !A.ctx) return;
    var now = performance.now();
    if (now - A.lastAt < 32) return;
    A.lastAt = now;
    var n = Math.round(stringIndex * 16 / Math.max(1, total - 1));
    var semis = 12 * Math.floor(n / 5) + PENT[n % 5];
    var freq = 82.41 * Math.pow(2, semis / 12);
    try {
      var src = A.ctx.createBufferSource();
      src.buffer = ksBuffer(freq);
      var g = A.ctx.createGain();
      g.gain.value = 0.12 + 0.25 * S.clamp(strength, 0, 1);
      src.connect(g); g.connect(A.master);
      src.start();
    } catch (e) { /* ignore */ }
  };

  /* ------------------------------------------------------------------
     1D string simulation
     ------------------------------------------------------------------ */
  function Str(n) { this.n = n; this.d = new Float32Array(n + 1); this.v = new Float32Array(n + 1); this.e = 0; }
  Str.prototype.step = function (k, damp) {
    var d = this.d, v = this.v, n = this.n, e = 0;
    for (var s = 0; s < 2; s++) {
      for (var j = 1; j < n; j++) v[j] = (v[j] + k * (d[j - 1] + d[j + 1] - 2 * d[j])) * damp;
      for (var m = 1; m < n; m++) { d[m] += v[m]; }
    }
    for (var q = 1; q < n; q++) e += Math.abs(v[q]);
    this.e = e / n;
  };
  Str.prototype.hit = function (pos01, amt) {
    var j = S.clamp(Math.round(pos01 * this.n), 1, this.n - 1);
    for (var o = -3; o <= 3; o++) {
      var q = j + o; if (q < 1 || q >= this.n) continue;
      this.v[q] += amt * (1 - Math.abs(o) / 4);
    }
  };
  Str.prototype.at = function (pos01) {
    var f = S.clamp(pos01, 0, 1) * this.n, i = Math.floor(f), t = f - i;
    if (i >= this.n) return this.d[this.n];
    return this.d[i] * (1 - t) + this.d[i + 1] * t;
  };

  /* ------------------------------------------------------------------
     HERO — 35 strings + letters hung on a vibrating line
     ------------------------------------------------------------------ */
  S.initHero = function () {
    var hero = document.querySelector('.hero');
    var cv = hero && hero.querySelector('.hero__strings');
    if (!cv) return;
    var title = hero.querySelector('.hero__title');
    var glyphs = Array.prototype.slice.call(hero.querySelectorAll('.glyph'));
    var tc = hero.querySelector('.hero__tc');
    var NS = 35, SEG = 26;
    var strings = [], line = new Str(70);
    for (var i = 0; i < NS; i++) strings.push(new Str(SEG));
    var W = 0, H = 0, ctx, lineY = 0, gState = [], sc = 1, maxD = 60;
    var visible = true, t0 = performance.now();

    function measure() {
      var f = fitCanvas(cv); ctx = f.ctx; W = f.w; H = f.h;
      var fs = parseFloat(getComputedStyle(title).fontSize) || 100;
      gState = glyphs.map(function (g, i) {
        var prev = gState[i] || {};
        return {
          el: g,
          x: title.offsetLeft + g.offsetLeft + g.offsetWidth / 2,
          top: title.offsetTop + g.offsetTop,
          w: g.offsetWidth, h: g.offsetHeight,
          a: prev.a || 0, av: prev.av || 0,
          y: prev.y === undefined ? 0 : prev.y, vy: prev.vy || 0,
          mode: prev.mode || 'hung'
        };
      });
      lineY = (gState[0] ? gState[0].top : H * 0.3) - fs * 0.04;
      sc = S.clamp(W / 1300, 0.35, 1); maxD = fs * 0.22;
    }
    measure();
    window.addEventListener('resize', measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    S.whenVisible(hero, function (v) { visible = v; });

    // Entrance: letters fall onto the string
    S.heroDrop = function () {
      measure();
      gState.forEach(function (g, i) {
        if (S.reduced) { g.mode = 'hung'; g.y = 0; return; }
        g.mode = 'wait'; g.y = -(g.top + g.h + 120); g.vy = 0; g.release = performance.now() + 120 + i * 95;
        g.a = (i % 2 ? 1 : -1) * (8 + i * 2);
      });
      render(true);
    };

    var ambientAt = 0;
    function update(t, dt) {
      if (!visible || S.reduced) return;
      var P = S.pointer;
      var hr = hero.getBoundingClientRect();
      var x = P.x - hr.left, y = P.y - hr.top, lx = P.lx - hr.left, ly = P.ly - hr.top;
      var inHero = P.active && y > 0 && y < H && x > 0 && x < W;

      if (inHero && (P.vx || P.vy)) {
        // vertical strings: crossing in x
        for (var i = 0; i < NS; i++) {
          var sx = (i + 0.5) / NS * W;
          if ((lx - sx) * (x - sx) < 0) {
            var amt = S.clamp(P.vx * 0.55, -14, 14) * sc;
            strings[i].hit(y / H, amt);
            S.audio.pluck(i, NS, Math.abs(amt) / 14);
          }
        }
        // the washing-line string: crossing in y
        if ((ly - lineY) * (y - lineY) < 0) line.hit(x / W, S.clamp(P.vy * 0.5, -12, 12) * sc);
        // brushing the letters
        gState.forEach(function (g) {
          if (g.mode !== 'hung') return;
          if (x > g.x - g.w / 2 && x < g.x + g.w / 2 && y > g.top && y < g.top + g.h) {
            g.av += S.clamp(P.vx * 0.09 / Math.max(sc, 0.5), -3.2, 3.2);
          }
        });
      }

      // idle shimmer so the strings feel alive
      if (t - ambientAt > 1.6 && (!P.active || performance.now() - P.t > 2500)) {
        ambientAt = t;
        strings[Math.floor(Math.random() * NS)].hit(Math.random() * 0.8 + 0.1, (Math.random() - 0.5) * 6);
      }

      for (var s = 0; s < NS; s++) strings[s].step(0.22, 0.993);
      line.step(0.28, 0.986);
      for (var q = 0; q <= line.n; q++) line.d[q] = S.clamp(line.d[q], -maxD, maxD);

      var now = performance.now();
      gState.forEach(function (g) {
        var px = g.x / W;
        if (g.mode === 'wait') { if (now >= g.release) g.mode = 'fall'; return; }
        if (g.mode === 'fall') {
          g.vy += 4200 * dt; g.y += g.vy * dt;
          if (g.y >= 0) {
            line.hit(px, S.clamp(g.vy * 0.006, 0, 9) * sc * 0.7);
            g.av += (Math.random() - 0.5) * 4;
            g.y = 0; g.vy = 0; g.mode = 'hung';
          }
          return;
        }
        // hung: pendulum + ride the string
        var slope = (line.at(px + 0.01) - line.at(px - 0.01)) * 0.6;
        g.av += (-0.045 * g.a) + S.clamp(slope * 0.08, -0.6, 0.6);
        g.av *= 0.94;
        g.a += g.av;
        g.a = S.clamp(g.a, -28, 28);
        g.y = line.at(px);
      });

      if (tc) {
        var el = (now - t0) / 1000;
        var hh = Math.floor(el / 3600), mm = Math.floor(el / 60) % 60, ss = Math.floor(el) % 60, ff = Math.floor((el % 1) * 25);
        var str = 'TC ' + pad(hh) + ':' + pad(mm) + ':' + pad(ss) + ':' + pad(ff);
        if (tc.textContent !== str) tc.textContent = str;
      }
      render();
    }
    function pad(n) { return n < 10 ? '0' + n : '' + n; }

    function render(force) {
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      // vertical strings
      for (var i = 0; i < NS; i++) {
        var st = strings[i], sx = (i + 0.5) / NS * W, e = S.clamp(st.e * 0.9, 0, 1);
        ctx.beginPath();
        for (var j = 0; j <= SEG; j++) {
          var yy = j / SEG * H, xx = sx + st.d[j];
          if (j === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        if (e > 0.06) {
          ctx.strokeStyle = 'rgba(255,74,28,' + (0.25 + e * 0.75).toFixed(3) + ')';
          ctx.lineWidth = 1 + e * 1.2;
        } else {
          ctx.strokeStyle = i % 5 === 2 ? 'rgba(255,74,28,.22)' : 'rgba(15,14,12,.1)';
          ctx.lineWidth = 1;
        }
        ctx.stroke();
      }
      // the line the letters hang from
      ctx.beginPath();
      for (var k = 0; k <= line.n; k++) {
        var lxp = k / line.n * W, lyp = lineY + line.d[k];
        if (k === 0) ctx.moveTo(lxp, lyp); else ctx.lineTo(lxp, lyp);
      }
      ctx.strokeStyle = '#0F0E0C'; ctx.lineWidth = 2; ctx.stroke();

      gState.forEach(function (g) {
        var tr = 'translate3d(0,' + g.y.toFixed(2) + 'px,0) rotate(' + g.a.toFixed(2) + 'deg)';
        if (force || g._tr !== tr) { g.el.style.transform = tr; g._tr = tr; }
      });
    }

    if (S.reduced) { render(true); window.addEventListener('resize', function () { render(true); }); return; }
    S.onTick(update);
  };

  /* ------------------------------------------------------------------
     LIVECONTROL — reactive dot grid, crosshair, terminal typing
     ------------------------------------------------------------------ */
  S.initLiveControl = function () {
    var sec = document.querySelector('.proj--lc');
    if (!sec) return;
    var cv = sec.querySelector('.lc__grid');
    var visible = false, W = 0, H = 0, ctx;
    function measure() { var f = fitCanvas(cv); ctx = f.ctx; W = f.w; H = f.h; }
    measure();
    window.addEventListener('resize', function () { measure(); if (S.reduced) draw(0); });
    S.whenVisible(sec, function (v) { visible = v; if (v) measure(); });
    var mx = -9999, my = -9999;

    function draw(t) {
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      var cols = 35, gap = W / cols, rows = Math.ceil(H / gap) + 1;
      var R = Math.min(220, W * 0.3);
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c <= cols; c++) {
          var x = c * gap, y = r * gap;
          var dx = x - mx, dy = y - my, d = Math.sqrt(dx * dx + dy * dy);
          var f = d < R ? (1 - d / R) : 0;
          var ox = 0, oy = 0;
          if (f > 0) { ox = dx / (d || 1) * f * f * 28; oy = dy / (d || 1) * f * f * 28; }
          var wob = S.reduced ? 0 : Math.sin(t * 1.3 + c * 0.35 + r * 0.22) * 0.6;
          var sz = 1.4 + f * 3;
          ctx.fillStyle = f > 0.05 ? 'rgba(255,74,28,' + (0.35 + f * 0.65).toFixed(3) + ')' : 'rgba(217,222,216,.13)';
          ctx.fillRect(x + ox - sz / 2, y + oy + wob - sz / 2, sz, sz);
        }
      }
    }
    if (S.reduced) draw(0);
    else S.onTick(function (t) {
      if (!visible) return;
      var P = S.pointer, r = sec.getBoundingClientRect();
      var tx = P.active ? P.x - r.left : -9999, ty = P.active ? P.y - r.top : -9999;
      if (mx < -9000) { mx = tx; my = ty; }
      mx = S.lerp(mx, tx, tx < -9000 ? 1 : 0.18); my = S.lerp(my, ty, ty < -9000 ? 1 : 0.18);
      draw(t);
    });

    // screenshot crosshair
    var screen = sec.querySelector('.shot__screen');
    var coords = sec.querySelector('.shot__coords');
    if (screen) {
      screen.addEventListener('pointermove', function (e) {
        var r = screen.getBoundingClientRect();
        var px = S.clamp((e.clientX - r.left) / r.width, 0, 1), py = S.clamp((e.clientY - r.top) / r.height, 0, 1);
        screen.style.setProperty('--mx', (px * 100).toFixed(2) + '%');
        screen.style.setProperty('--my', (py * 100).toFixed(2) + '%');
        if (coords) coords.textContent = 'x ' + ('00' + Math.round(px * 999)).slice(-3) + ' · y ' + ('00' + Math.round(py * 999)).slice(-3);
      });
    }

    // terminal typing
    var code = sec.querySelector('[data-type]');
    if (code && !S.reduced && 'IntersectionObserver' in window) {
      var full = code.textContent;
      code.textContent = '';
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        var i = 0;
        (function type() {
          i += full.charAt(i) === '.' ? 3 : 1;
          code.textContent = full.slice(0, i);
          if (i < full.length) setTimeout(type, full.charAt(i) === '\n' ? 220 : 18 + Math.random() * 30);
        })();
      }, { threshold: 0.4 });
      io.observe(code);
    }
  };

  /* ------------------------------------------------------------------
     GEE — oscilloscope, 35-band analyser, channel meters
     All visuals are generated; nothing here represents real program data.
     ------------------------------------------------------------------ */
  S.initGee = function () {
    var sec = document.querySelector('.proj--gee');
    if (!sec) return;
    var stage = sec.querySelector('.gee__stage');
    var wcv = sec.querySelector('.gee__wave'), scv = sec.querySelector('.gee__spectrum');
    var dbEl = sec.querySelector('.gee__db'), hzEl = sec.querySelector('.gee__hz');
    var strips = Array.prototype.slice.call(sec.querySelectorAll('.strip'));
    var letters = Array.prototype.slice.call(sec.querySelectorAll('.gee__title span'));
    var BANDS = 35;
    var lv = new Float32Array(BANDS), pk = new Float32Array(BANDS);
    var meters = strips.map(function () { return { l: 0, p: 0, hold: 0 }; });
    var W1, H1, c1, W2, H2, c2, visible = false;
    var gain = 0.6, cutoff = 0.85, tg = 0.6, tc = 0.85, userAt = -10;

    function measure() {
      var a = fitCanvas(wcv); c1 = a.ctx; W1 = a.w; H1 = a.h;
      var b = fitCanvas(scv); c2 = b.ctx; W2 = b.w; H2 = b.h;
    }
    measure();
    window.addEventListener('resize', function () { measure(); if (S.reduced) frame(0.5, 0); });
    S.whenVisible(sec, function (v) { visible = v; if (v) measure(); });

    function freqLabel(c) {
      var hz = 35 * Math.pow(20000 / 35, c);
      return hz >= 1000 ? (hz / 1000).toFixed(1) + 'k' : Math.round(hz) + '';
    }

    function frame(t, dt) {
      var P = S.pointer;
      var r = stage.getBoundingClientRect();
      var inside = P.active && P.x > r.left && P.x < r.right && P.y > r.top - 40 && P.y < r.bottom + 40;
      if (inside) {
        userAt = t;
        tc = S.clamp((P.x - r.left) / r.width, 0.05, 1);
        tg = S.clamp(1 - (P.y - r.top) / r.height, 0.08, 1);
      } else if (t - userAt > 2) {
        // auto-ride when nobody is touching the fader
        tg = 0.55 + Math.sin(t * 0.7) * 0.2 + Math.sin(t * 2.3) * 0.06;
        tc = 0.62 + Math.sin(t * 0.33) * 0.3;
      }
      gain = S.lerp(gain, tg, 0.08); cutoff = S.lerp(cutoff, tc, 0.08);

      if (dbEl) dbEl.textContent = (-36 + gain * 36).toFixed(1);
      if (hzEl) hzEl.textContent = freqLabel(cutoff);

      // --- oscilloscope over the letters ---
      if (c1) {
        c1.clearRect(0, 0, W1, H1);
        var harm = 1 + Math.round(cutoff * 9);
        var mid = H1 * 0.52, amp = H1 * 0.32 * gain;
        for (var pass = 0; pass < 2; pass++) {
          c1.beginPath();
          for (var x = 0; x <= W1; x += 3) {
            var u = x / W1, ph = u * Math.PI * 2 * 3.5 - t * 3.1 + pass * 0.6, y = 0;
            for (var h = 1; h <= harm; h++) y += Math.sin(ph * h + h * 0.7) / h * (h % 2 ? 1 : 0.55);
            y *= 0.62 * (0.75 + 0.25 * Math.sin(t * 0.9 + u * 5));
            var env = Math.sin(u * Math.PI);
            var yy = mid + y * amp * env;
            if (x === 0) c1.moveTo(x, yy); else c1.lineTo(x, yy);
          }
          c1.strokeStyle = pass ? 'rgba(255,176,32,.55)' : 'rgba(201,242,58,.95)';
          c1.lineWidth = pass ? 1.2 : 2.2;
          c1.stroke();
        }
      }

      // --- 35-band analyser ---
      if (c2) {
        c2.clearRect(0, 0, W2, H2);
        var gapB = Math.max(2, W2 * 0.006), bw = (W2 - gapB * (BANDS - 1)) / BANDS;
        var segH = 5, segG = 2, labelH = 16, maxH = H2 - labelH;
        for (var b = 0; b < BANDS; b++) {
          var bf = b / (BANDS - 1);
          var shape = 0.92 - bf * 0.38 + Math.sin(bf * 9 + t * 1.7) * 0.07;
          var roll = bf > cutoff ? Math.max(0, 1 - (bf - cutoff) * 6) : 1;
          var jitter = S.reduced ? 0.5 : (Math.sin(t * (6 + b * 0.37)) * 0.5 + 0.5) * (Math.sin(t * 2.1 + b) * 0.5 + 0.5);
          var target = S.clamp(shape * roll * gain * (0.55 + jitter * 0.55), 0, 1);
          lv[b] = target > lv[b] ? S.lerp(lv[b], target, 0.5) : S.lerp(lv[b], target, 0.12);
          if (lv[b] > pk[b]) pk[b] = lv[b]; else pk[b] = Math.max(0, pk[b] - (dt || 0.016) * 0.35);
          var segs = Math.floor(lv[b] * maxH / (segH + segG));
          var bx = b * (bw + gapB);
          for (var s = 0; s < segs; s++) {
            var sy = maxH - (s + 1) * (segH + segG) + segG;
            var frac = (s * (segH + segG)) / maxH;
            c2.fillStyle = frac > 0.84 ? '#FF4A1C' : frac > 0.62 ? '#FFB020' : '#C9F23A';
            c2.fillRect(bx, sy, bw, segH);
          }
          var py = maxH - pk[b] * maxH;
          c2.fillStyle = 'rgba(237,227,209,.85)';
          c2.fillRect(bx, py, bw, 2);
        }
        c2.fillStyle = 'rgba(237,227,209,.5)';
        c2.font = '11px "Anonymous Pro", monospace';
        c2.textBaseline = 'bottom';
        [[0, '35'], [8, '100'], [17, '500'], [21, '1k'], [28, '5k'], [31, '10k'], [34, '20k']].forEach(function (L) {
          var lx = L[0] * (bw + gapB);
          c2.textAlign = L[0] === 34 ? 'right' : 'left';
          c2.fillText(L[1], L[0] === 34 ? W2 : lx, H2);
        });
      }

      // --- channel meters ---
      meters.forEach(function (m, i) {
        var base = gain * (i === 0 ? 0.78 : i === 1 ? 0.9 : 0.7);
        var mod = i === 0 ? Math.abs(Math.sin(t * 5.3)) * 0.25 : i === 1 ? Math.sin(t * 1.4) * 0.05 : (Math.sin(t * 2 * Math.PI * 2) > 0.6 ? 0.25 : 0);
        var target = S.clamp(base + mod, 0.03, 1);
        m.l = target > m.l ? S.lerp(m.l, target, 0.45) : S.lerp(m.l, target, 0.08);
        if (m.l >= m.p) { m.p = m.l; m.hold = t; } else if (t - m.hold > 0.8) m.p = Math.max(m.l, m.p - (dt || 0.016) * 0.5);
        strips[i].style.setProperty('--lvl', (m.l * 100).toFixed(1) + '%');
        strips[i].style.setProperty('--pk', (m.p * 100 - 3).toFixed(1) + '%');
      });

      // letters breathe with the level
      letters.forEach(function (L, i) {
        var s = 1 + (lv[i * 12] || 0) * 0.06;
        L.style.transform = S.reduced ? '' : 'scaleY(' + s.toFixed(3) + ')';
      });
    }

    if (S.reduced) { frame(0.5, 0); return; }
    S.onTick(function (t, dt) { if (visible) frame(t, dt); });
  };

  /* ------------------------------------------------------------------
     Scroll-linked bits: parallax, drift, marquees, dial
     ------------------------------------------------------------------ */
  S.initScrollFx = function () {
    var vh = window.innerHeight;
    window.addEventListener('resize', function () { vh = window.innerHeight; });
    var par = Array.prototype.slice.call(document.querySelectorAll('[data-speed]'));
    var drift = Array.prototype.slice.call(document.querySelectorAll('[data-drift]'));
    var dial = document.querySelector('.about__dial-ring');
    var marquee = document.querySelector('.marquee__track');
    var tape = document.querySelector('.cs__tape-track');
    var stripes = document.querySelector('.contact__stripes');
    var contact = document.querySelector('.contact');
    var mq = { x: 0, el: marquee, dir: -1, speed: 70 }, tp = { x: 0, el: tape, dir: 1, speed: 55 };

    if (S.reduced) return;

    function slide(o, dt) {
      if (!o.el) return;
      var half = o.el.scrollWidth / 2 || 1;
      o.x += o.dir * (o.speed + Math.abs(S.scroll.sv) * 22) * dt;
      if (o.x <= -half) o.x += half;
      if (o.x > 0) o.x -= half;
      var sk = S.clamp(S.scroll.sv * 0.35, -8, 8);
      o.el.style.transform = 'translate3d(' + o.x.toFixed(1) + 'px,0,0) skewX(' + (-sk).toFixed(2) + 'deg)';
    }

    S.onTick(function (t, dt) {
      par.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var c = r.top + r.height / 2 - vh / 2;
        el.style.translate = '0 ' + (c * parseFloat(el.dataset.speed)).toFixed(1) + 'px';
      });
      drift.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var p = (r.top + r.height / 2) / vh - 0.5;
        el.style.transform = 'translate3d(' + (p * parseFloat(el.dataset.drift) * -14).toFixed(2) + 'vw,0,0)';
      });
      if (dial) dial.style.transform = 'rotate(' + (S.scroll.y * 0.12).toFixed(2) + 'deg)';
      slide(mq, dt); slide(tp, dt);

      if (stripes && contact) {
        var cr = contact.getBoundingClientRect();
        if (cr.bottom > 0 && cr.top < vh) {
          var P = S.pointer;
          var sx = P.active ? (P.x / window.innerWidth - 0.5) * -40 : 0;
          stripes.style.setProperty('--sx', sx.toFixed(1) + 'px');
          stripes.style.setProperty('--sk', S.clamp(S.scroll.sv * 0.6, -12, 12).toFixed(2) + 'deg');
        }
      }
    });
  };

  /* ------------------------------------------------------------------
     Contact — magnetic email letters + live waveform underline
     ------------------------------------------------------------------ */
  S.initEmail = function () {
    var link = document.querySelector('.email');
    if (!link) return;
    var chars = Array.prototype.slice.call(link.querySelectorAll('.ch'));
    var path = link.querySelector('.email__wave path');
    var hover = false, amp = 0, burst = 0, visible = false;
    link.addEventListener('pointerenter', function () { hover = true; });
    link.addEventListener('pointerleave', function () { hover = false; });
    link.addEventListener('focus', function () { hover = true; });
    link.addEventListener('blur', function () { hover = false; });
    link.addEventListener('touchstart', function () { burst = 1; }, { passive: true });
    S.whenVisible(link, function (v) { visible = v; });
    if (S.reduced) return;

    S.onTick(function (t) {
      if (!visible) return;
      var P = S.pointer;
      chars.forEach(function (c) {
        var r = c.getBoundingClientRect();
        var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var dx = cx - P.x, dy = cy - P.y, d = Math.sqrt(dx * dx + dy * dy), R = 130;
        var tx = 0, ty = 0;
        if (P.active && d < R) { var f = (1 - d / R); tx = dx / (d || 1) * f * 16; ty = dy / (d || 1) * f * 22; }
        c._x = S.lerp(c._x || 0, tx, 0.2); c._y = S.lerp(c._y || 0, ty, 0.2);
        c.style.transform = 'translate3d(' + c._x.toFixed(2) + 'px,' + c._y.toFixed(2) + 'px,0)';
      });
      burst *= 0.97;
      amp = S.lerp(amp, hover ? 9 : burst * 9, 0.1);
      if (path) {
        var d = 'M0 12';
        for (var x = 10; x <= 600; x += 10) {
          var e = Math.sin((x / 600) * Math.PI);
          d += ' L' + x + ' ' + (12 + Math.sin(x * 0.06 - t * 9) * amp * e * (0.6 + 0.4 * Math.sin(x * 0.013 + t * 2))).toFixed(2);
        }
        path.setAttribute('d', d);
      }
    });
  };
})();
