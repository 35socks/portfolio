// page behaviour: the fitted name, reveal on scroll, footer year, cookie settings,
// and around the 3d rig: view chips and caption, copy buttons, gallery lightbox, loading veil.
(() => {
  'use strict';

  if (new URLSearchParams(location.search).has('shot')) document.documentElement.classList.add('render-mode');

  document.querySelectorAll('.year').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

  // size the giant name so it spans the full width
  const giant = document.querySelector('.giant');
  const fit = () => {
    if (!giant) return;
    giant.style.fontSize = '100px';
    let natural = 0;
    giant.querySelectorAll('span').forEach((s) => { natural += s.getBoundingClientRect().width; });
    const room = giant.clientWidth;
    if (natural > 0) giant.style.fontSize = Math.floor(100 * room / natural * 0.985) + 'px';
  };
  fit();
  addEventListener('resize', fit);
  document.fonts?.ready.then(fit);

  // reveal once on scroll
  const items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px' });
    items.forEach((el) => {
      const sibs = el.parentNode.children;
      if (sibs.length > 1 && el.tagName === 'LI') el.style.transitionDelay = (Array.prototype.indexOf.call(sibs, el) % 6 * 0.06) + 's';
      io.observe(el);
    });
  } else {
    items.forEach((el) => el.classList.add('in'));
  }

  // cookie settings: show the footer button once the cookie-script banner has loaded
  const prefs = document.querySelector('[data-cookie-prefs]');
  const cookieApi = () => window.CookieScript?.instance;
  if (prefs) {
    let tries = 0;
    const wait = setInterval(() => {
      if (cookieApi()?.show) { prefs.hidden = false; clearInterval(wait); }
      else if (++tries > 40) clearInterval(wait);
    }, 250);
    prefs.addEventListener('click', () => cookieApi()?.show());
  }

  // ── the rig ─────────────────────────────────────────────────────────────
  const VIEWS = {
    rig: ['playback rig', 'side of stage: the rack that plays the show, with livecontrol on the monitor next to live.', '#features'],
    rack: ['the rack', 'two show computers playing in sync, an a/b switcher to fail over, an interface each, midi, network, in-ear transmitters and splits.', '#more'],
    monitor: ['setlist', '4X4 playing. the monitor cycles through cued, playing, looping and a queued jump.', '#setlist'],
    mixer: ['phone mixer', 'each player sets their own in-ear mix from their phone. front of house is never touched.', '#mixer'],
    comms: ['comms', 'quick messages to the band and crew, on every page.', '#comms'],
    performance: ["singer's ipad", 'the performance view, readable from across the stage.', '#performance'],
    canvas: ['drum tablet', 'a custom canvas built for the drummer.', '#canvas'],
    lyrics: ['lyric screen', 'lyrics that follow the playhead, on a downstage screen.', '#lyrics'],
    wide: ['whole stage', 'every screen on stage runs from the same set.', '#features'],
  };
  const RIG = ['cued on verse 1. play starts exactly there.', '4X4 playing.', "looping verse 1 with live's own loop brace.", 'ROUND WE GO queued: it lands on the boundary.'];

  const chips = [...document.querySelectorAll('[data-view]')];
  const title = document.getElementById('viewcard-title');
  const text = document.getElementById('viewcard-text');
  const link = document.getElementById('viewcard-link');
  let current = 'rig';
  chips.forEach((b) => b.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('lc-fly', { detail: { name: b.dataset.view } }));
  }));
  window.addEventListener('lc-view', (e) => {
    current = e.detail.name;
    const v = VIEWS[current];
    if (!v) return;
    chips.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === current)));
    title.textContent = v[0]; text.textContent = v[1]; link.href = v[2];
    link.textContent = v[2] === '#features' ? 'see the features ↓' : 'read more ↓';
    const active = chips.find((b) => b.dataset.view === current);
    const row = active?.parentElement;
    if (row) row.scrollTo({ left: active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2, behavior: 'smooth' });
  });
  window.addEventListener('lc-rig-state', (e) => {
    if (current === 'monitor') text.textContent = RIG[e.detail.index];
  });

  document.querySelectorAll('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    const code = btn.parentElement.querySelector('code').textContent.replace(/\s+#.*$/gm, '');
    try { await navigator.clipboard.writeText(code); btn.textContent = 'copied'; }
    catch { btn.textContent = 'select & copy'; }
    setTimeout(() => { btn.textContent = 'copy'; }, 1600);
  }));

  const box = document.getElementById('lightbox');
  const boxImg = document.getElementById('lightbox-img');
  document.querySelectorAll('[data-full]').forEach((b) => b.addEventListener('click', () => {
    boxImg.src = b.dataset.full;
    boxImg.alt = b.querySelector('img').alt;
    box.showModal();
  }));
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });

  const veil = document.getElementById('veil');
  const hide = () => veil?.classList.add('gone');
  window.addEventListener('lc-ready', hide);
  setTimeout(hide, 9000); // never block the page on a slow texture
})();
