// Page behaviour around the 3D hero: view chips and caption, copy buttons, gallery lightbox, loading veil.
(() => {
  const VIEWS = {
    rig: ['Playback rig', 'Side of stage: the rack that plays the show, with LiveControl on the monitor next to Live.', '#features'],
    rack: ['The rack', 'Two show computers playing in sync, an A/B switcher to fail over, an interface each, MIDI, network, in-ear transmitters and splits.', '#more'],
    monitor: ['Setlist', '4X4 playing. The monitor cycles through cued, playing, looping and a queued jump.', '#setlist'],
    mixer: ['Phone mixer', 'Each player sets their own in-ear mix from their phone. Front of house is never touched.', '#mixer'],
    comms: ['Comms', 'Quick messages to the band and crew, on every page.', '#comms'],
    performance: ["Singer's iPad", 'The performance view, readable from across the stage.', '#performance'],
    canvas: ['Drum tablet', 'A custom canvas built for the drummer.', '#canvas'],
    lyrics: ['Lyric screen', 'Lyrics that follow the playhead, on a downstage screen.', '#lyrics'],
    wide: ['Whole stage', 'Every screen on stage runs from the same set.', '#features'],
  };
  const RIG = ['Cued on Verse 1. Play starts exactly there.', '4X4 playing.', "Looping Verse 1 with Live's own loop brace.", 'ROUND WE GO queued: it lands on the boundary.'];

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
    link.textContent = v[2] === '#features' ? 'See the features ↓' : 'Read more ↓';
    const active = chips.find((b) => b.dataset.view === current);
    active?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  });
  window.addEventListener('lc-rig-state', (e) => {
    if (current === 'monitor') text.textContent = RIG[e.detail.index];
  });

  document.querySelectorAll('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    const code = btn.parentElement.querySelector('code').textContent.replace(/\s+#.*$/gm, '');
    try { await navigator.clipboard.writeText(code); btn.textContent = 'Copied'; }
    catch { btn.textContent = 'Select & copy'; }
    setTimeout(() => { btn.textContent = 'Copy'; }, 1600);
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

  if (new URLSearchParams(location.search).has('shot')) document.documentElement.classList.add('render-mode');
})();
