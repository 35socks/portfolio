// livecontrol site. no dependencies.
// one clock at 92 bpm drives the hero transport, the playhead, the hollow letter in the name and the
// device screens. scroll drives the song-position bar, the marquee, the read-along text and the tour.
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = document.documentElement.classList.contains('still');
  const BPM = 92, BEAT = 60000 / BPM;

  $$('.year').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

  // ── the name: fit to the width (as on 35socks) ─────────────────────────
  const giant = $('.giant');
  const letters = giant ? $$('span', giant) : [];
  const fit = () => {
    if (!giant) return;
    giant.style.fontSize = '100px';
    let natural = 0;
    letters.forEach((s) => { natural += s.getBoundingClientRect().width; });
    if (natural > 0) giant.style.fontSize = Math.floor(100 * giant.clientWidth / natural * 0.985) + 'px';
  };
  fit();
  addEventListener('resize', fit);
  document.fonts?.ready.then(fit);

  // ── the arrangement: 16 bars of 4X4 ───────────────────────────────────
  const SECTIONS = [['intro', 2], ['verse 1', 4], ['chorus 1', 4], ['verse 2', 3], ['chorus 2', 2], ['outro', 1]];
  const BARS = SECTIONS.reduce((a, s) => a + s[1], 0);
  const arr = $('[data-arr]');
  const secEls = SECTIONS.map(([name, bars], i) => {
    const el = document.createElement('span');
    el.className = 'arr__sec';
    el.style.setProperty('--w', bars);
    el.innerHTML = (i === 0 ? '<b>4X4</b>' : '') + '› ' + name;
    arr?.appendChild(el);
    return el;
  });
  const starts = []; SECTIONS.reduce((a, s) => { starts.push(a); return a + s[1]; }, 0);

  const head = $('[data-head]');
  const pos = $('[data-pos]');
  const now = $('[data-now]');
  const led = $('.transport__led');

  // ── the device ─────────────────────────────────────────────────────────
  const device = $('[data-device]');
  const fills = $$('[data-sec-fill]');
  const lefts = $$('[data-left]');
  const clockPos = $('[data-clock-pos]');
  const metro = $$('.metro i');
  const lyricList = $('[data-lyrics]');
  const lyricLines = lyricList ? $$('li', lyricList) : [];
  const pfLyric = $('[data-pf-lyric]');
  const clock = $('[data-clock]');

  // ── the clock ──────────────────────────────────────────────────────────
  const t0 = performance.now();
  let lastBeat = -1, hollow = 5, lyric = -1;
  const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  letters[hollow]?.classList.add('hollow');

  const tick = (t) => {
    const beats = (t - t0) / BEAT;
    const beatInBar = Math.floor(beats) % 4;
    const barF = (beats / 4) % BARS;
    const bar = Math.floor(barF);

    // playhead and section
    if (head && arr) head.style.setProperty('--x', (barF / BARS * arr.clientWidth) + 'px');
    let s = 0; while (s < SECTIONS.length - 1 && bar >= starts[s + 1]) s++;
    const secP = (barF - starts[s]) / SECTIONS[s][1];

    // device: the current section's progress, time left in the song, lyric line, position
    fills.forEach((f) => f.style.setProperty('--p', secP.toFixed(4)));
    const left = (BARS - barF) * 4 * BEAT / 1000 + 54;
    lefts.forEach((el) => { el.textContent = mmss(left); });
    if (clockPos) clockPos.textContent = (240 + barF * 4 / 4).toFixed(1);
    if (lyricList) {
      const line = Math.floor(barF / 2) % (lyricLines.length - 1);
      const k = (barF / 2) % 1;
      if (line !== lyric) {
        lyric = line;
        lyricList.style.setProperty('--i', line);
        lyricLines.forEach((li, i) => { li.classList.toggle('is-now', i === line); li.classList.toggle('is-past', i < line); });
        if (pfLyric) { pfLyric.textContent = lyricLines[line].textContent; pfLyric.classList.remove('swap'); void pfLyric.offsetWidth; pfLyric.classList.add('swap'); }
      }
      lyricLines[line]?.style.setProperty('--k', Math.min(1, k * 1.15).toFixed(3));
    }

    // on the beat
    const whole = Math.floor(beats);
    if (whole !== lastBeat) {
      lastBeat = whole;
      if (pos) pos.textContent = (bar + 1) + '.' + (beatInBar + 1);
      if (now) now.textContent = '4X4 › ' + SECTIONS[s][0];
      secEls.forEach((el, i) => el.classList.toggle('is-now', i === s));
      led?.classList.add('on'); setTimeout(() => led?.classList.remove('on'), 110);
      metro.forEach((m, i) => m.classList.toggle('on', i === beatInBar));
      // the hollow letter walks along the name, one letter a beat
      if (letters.length && t - t0 > 1700) {
        letters[hollow].classList.remove('hollow');
        hollow = (hollow + 1) % letters.length;
        letters[hollow].classList.add('hollow');
      }
    }
  };

  if (still) {
    tick(t0 + BEAT * 4 * 2.6); // a frozen moment: verse 1
  } else {
    const loop = (t) => { tick(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  const setClock = () => { if (clock) { const d = new Date(); clock.textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); } };
  setClock(); setInterval(setClock, 10000);

  // ── comms: messages arrive and get acknowledged ────────────────────────
  const toasts = $('[data-toasts]');
  const MSGS = [['more guitar in my mix', 'drums → playback'], ['monitors: ears are crackling', 'vocals → monitors'], ['signal: one more chorus', 'md → everyone'], ['less click please', 'bass → playback']];
  let mi = 0;
  const pushToast = () => {
    if (!toasts || document.hidden) return;
    const [msg, from] = MSGS[mi++ % MSGS.length];
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${msg}</span><small>${from}</small><em>got it?</em>`;
    toasts.prepend(el);
    setTimeout(() => { const em = $('em', el); em.textContent = 'got it ✓'; em.classList.add('ok'); }, 1400);
    const all = $$('.toast', toasts);
    all.slice(2).forEach((old) => { old.classList.add('out'); setTimeout(() => old.remove(), 500); });
  };
  if (!still) { pushToast(); setInterval(pushToast, 3200); } else pushToast();

  // ── scroll: song position, marquee, read-along ─────────────────────────
  const songpos = $('.songpos i');
  const track = $('[data-marquee]');
  if (track) track.innerHTML += track.innerHTML; // two copies so it loops seamlessly
  const read = $('[data-read]');
  let words = [];
  if (read) {
    read.innerHTML = read.textContent.trim().split(/\s+/).map((w) => `<span class="rw">${w}</span>`).join(' ');
    words = $$('.rw', read);
  }

  let lastY = scrollY, vel = 0, mx = 0;
  const frame = () => {
    const y = scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    songpos?.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);

    vel = vel * 0.9 + (y - lastY) * 0.1; lastY = y;
    if (track && !still) {
      mx -= 1.1 + Math.abs(vel) * 0.45;
      const half = track.scrollWidth / 2;
      if (-mx >= half) mx += half;
      track.style.transform = `translate3d(${mx}px,0,0) skewX(${Math.max(-12, Math.min(12, -vel * 0.4))}deg)`;
    }

    if (read && !still) {
      const r = read.getBoundingClientRect();
      const p = (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35);
      const lit = Math.round(Math.max(0, Math.min(1, p)) * words.length);
      words.forEach((w, i) => w.classList.toggle('lit', i < lit));
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // ── the tour: whichever step is in the middle of the screen drives the device ──
  const steps = $$('[data-step]');
  const capN = $('[data-cap-n]'), capT = $('[data-cap-t]');
  if (device && steps.length) {
    const show = (step) => {
      steps.forEach((s) => s.classList.toggle('is-on', s === step));
      device.dataset.scr = step.dataset.step;
      const i = steps.indexOf(step);
      if (capN) capN.textContent = String(i + 1).padStart(2, '0');
      if (capT) capT.textContent = $('.step__n', step).textContent.split('/ ')[1];
    };
    let current = null;
    const pick = () => {
      // the step that crosses the middle of the screen, or the nearest one to it
      const mid = innerHeight * 0.5;
      let best = steps[0], bestD = Infinity;
      for (const s of steps) {
        const r = s.getBoundingClientRect();
        const d = r.top > mid ? r.top - mid : r.bottom < mid ? mid - r.bottom : 0;
        if (d < bestD) { bestD = d; best = s; }
      }
      if (best !== current) { current = best; show(best); }
      requestAnimationFrame(pick);
    };
    requestAnimationFrame(pick);
  } else steps.forEach((s) => s.classList.add('is-on'));

  // ── reveals, count-ups and the footer headline ─────────────────────────
  const ask = $('[data-split]');
  if (ask) {
    let n = 0;
    ask.innerHTML = ask.textContent.trim().split(' ').map((w) =>
      `<span class="cw">${[...w].map((c) => `<span class="c" style="--i:${n++}">${c}</span>`).join('')}</span>`).join(' ');
  }
  const count = (el) => {
    const to = +el.dataset.count; if (!to || still) return;
    const start = performance.now(), dur = 1400;
    const step = (t) => { const k = Math.min(1, (t - start) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step);
  };
  const items = $$('.reveal, [data-split]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        $$('[data-count]', e.target).forEach(count);
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => {
      if (el.tagName === 'LI') el.style.transitionDelay = (Array.prototype.indexOf.call(el.parentNode.children, el) % 4 * 0.07) + 's';
      io.observe(el);
    });
  } else items.forEach((el) => el.classList.add('in'));

  // ── notation playground ────────────────────────────────────────────────
  const input = $('#loc');
  const kindEl = $('[data-kind]'), whatEl = $('[data-what]'), tagsEl = $('[data-tags]');
  const NUM = ['zero', 'once', 'twice', 'three times', 'four times', 'five times', 'six times', 'seven times', 'eight times'];
  const parse = (raw) => {
    const v = raw.trim();
    const tags = [];
    if (!v) return { kind: '…', what: 'type a locator name, the way it appears in your arrangement.', tags };
    if (/^!!.*!!$/.test(v)) return { kind: 'note', what: `a banner reading "${v.replace(/!!/g, '').trim() || '…'}", announced up to 16 bars ahead on every screen.`, tags: ['!! … !!'] };
    if (/^\[stop\]$/i.test(v)) return { kind: 'stop', what: 'the end of the song: playback stops here.', tags: ['[STOP]'] };
    if (/^\[nextmarker\]$/i.test(v)) return { kind: 'start', what: 'where the song really starts. jumps skip the lead-in and land here.', tags: ['[NEXTMARKER]'] };
    const section = v.startsWith('>');
    let name = section ? v.slice(1) : v;
    const extra = [];
    const loopN = name.match(/\+LOOP:(\d+)/i);
    if (loopN) { const n = +loopN[1]; extra.push(`plays ${NUM[n] || n + ' times'}, then plays on.`); tags.push('+LOOP:' + n); }
    else if (/\+LOOP\b/i.test(name)) { extra.push('loops until you switch the loop off.'); tags.push('+LOOP'); }
    if (/\+PAUSE\b/i.test(name)) { extra.push('pauses there and stays cued.'); tags.push('+PAUSE'); }
    name = name.replace(/\+\w+(:\d+)?/g, '').trim();
    if (section) tags.unshift('>');
    const base = section
      ? `a section called "${name || '…'}" inside the song.`
      : `a new song called "${name}" in the setlist.`;
    return { kind: section ? 'section' : 'song', what: [base, ...extra].join(' '), tags };
  };
  let lastKind = '';
  const render = () => {
    if (!input) return;
    const r = parse(input.value);
    kindEl.textContent = r.kind;
    if (r.kind !== lastKind) { kindEl.classList.remove('pop'); void kindEl.offsetWidth; kindEl.classList.add('pop'); lastKind = r.kind; }
    whatEl.textContent = r.what;
    tagsEl.innerHTML = r.tags.map((t) => `<span class="hot">${t.replace(/</g, '&lt;')}</span>`).join('');
  };
  render();

  // until someone types, it types examples itself
  const DEMO = ['4X4', '> Verse 1', '> Chorus +LOOP:4', '!! TUNE DOWN !!', '> Break +PAUSE', '[NEXTMARKER]', '> Vamp +LOOP', '[STOP]'];
  let touched = false, demoTimer = 0;
  const typeOut = (text, done) => {
    let i = 0;
    const del = () => {
      if (touched) return;
      if (input.value.length) { input.value = input.value.slice(0, -1); render(); demoTimer = setTimeout(del, 28); }
      else demoTimer = setTimeout(add, 220);
    };
    const add = () => {
      if (touched) return;
      input.value = text.slice(0, ++i); render();
      if (i < text.length) demoTimer = setTimeout(add, 55 + Math.random() * 60); else demoTimer = setTimeout(done, 2200);
    };
    del();
  };
  let di = 2;
  const demo = () => { if (!touched) typeOut(DEMO[di++ % DEMO.length], demo); };
  if (input) {
    const stop = () => { touched = true; clearTimeout(demoTimer); };
    input.addEventListener('focus', stop);
    input.addEventListener('input', () => { stop(); render(); });
    $$('[data-try]').forEach((b) => b.addEventListener('click', () => { stop(); input.value = b.dataset.try; render(); }));
    if (!still) {
      const box = $('.play__box');
      const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); demoTimer = setTimeout(demo, 1600); } }, { threshold: .4 });
      io.observe(box);
    }
  }

  // ── copy buttons ───────────────────────────────────────────────────────
  $$('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    const code = btn.parentElement.querySelector('code').textContent.replace(/\s+#.*$/gm, '');
    try { await navigator.clipboard.writeText(code); btn.textContent = 'copied'; }
    catch { btn.textContent = 'select & copy'; }
    setTimeout(() => { btn.textContent = 'copy'; }, 1600);
  }));

  // ── cookie settings: show the footer button once the cookie-script banner has loaded ──
  const prefs = $('[data-cookie-prefs]');
  const cookieApi = () => window.CookieScript?.instance;
  if (prefs) {
    let tries = 0;
    const wait = setInterval(() => {
      if (cookieApi()?.show) { prefs.hidden = false; clearInterval(wait); }
      else if (++tries > 40) clearInterval(wait);
    }, 250);
    prefs.addEventListener('click', () => cookieApi()?.show());
  }
})();
