  // The hero text no longer sits over the rig, so the picture stays centred (0.17 shifted it right)
  const viewShift = () => 0;// LiveControl site: a side-of-stage playback rig in three.js. Every screen shows a real
// capture of LiveControl (and Ableton Live) from a real set. Scrolling moves the camera
// from device to device; ?shot=<name> renders a single still (used for the README renders).
import * as THREE from 'three';
import { playbackRack } from './rack.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const CENTER = params.has('center'); // stills without a text card beside them
const REDUCED = !SHOT && matchMedia('(prefers-reduced-motion: reduce)').matches;
const SMALL = matchMedia('(max-width: 760px)').matches;
const BPM = 92; // 4X4

const RIG_STATES = ['cued', 'playing', 'looping', 'queued'];
const MEDIA = {
  rig: RIG_STATES.map((s, i) => `media/rig-${i + 1}-${s}.jpg`),
  performance: 'media/performance.jpg',
  mixer: 'media/mixer-phone.jpg',
  canvas: 'media/canvas.jpg',
  lyrics: 'media/lyrics.jpg',
  comms: 'media/comms.jpg',
};

try { main(); }
catch (err) {
  console.error(err);
  document.documentElement.classList.add('no-webgl');
  window.dispatchEvent(new Event('lc-ready'));
}

function main() {
  const canvas = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!SHOT });
  if (!renderer.getContext()) throw new Error('No WebGL');
  const pixelRatio = SHOT ? window.devicePixelRatio : Math.min(window.devicePixelRatio, SMALL ? 1.5 : 1.75);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050407);
  scene.fog = new THREE.FogExp2(0x0a0710, 0.04);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.12;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.03, 90);

  // ── Loading ───────────────────────────────────────────────────────────────
  const manager = new THREE.LoadingManager();
  const loader = new THREE.TextureLoader(manager);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const screenTex = (url, aspect) => {
    const t = loader.load(url, () => cover(t, aspect));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    t.generateMipmaps = true;
    return t;
  };

  // ── Materials ─────────────────────────────────────────────────────────────
  const std = (color, roughness = 0.7, metalness = 0, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const M = {
    black: std(0x0d0d0f, 0.55),
    case: std(0x151517, 0.62),
    alu: std(0xa7abb2, 0.32, 0.95),
    darkMetal: std(0x2a2b2f, 0.4, 0.85),
    device: std(0x1b1c1f, 0.35, 0.6),
    rack: std(0x1a1a1c, 0.45, 0.7),
    cable: std(0x050505, 0.5),
    carpet: std(0x2a1d1e, 0.95),
    cymbal: std(0xb08a3c, 0.28, 1),
    drum: std(0x101012, 0.35, 0.2),
    head: std(0x8f8b82, 0.8),
    grille: std(0x1e1e20, 0.9),
    crowd: std(0x0c0c10, 0.9),
  };

  // ── Stage ─────────────────────────────────────────────────────────────────
  const deck = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 9), [
    M.black, M.black, std(0xffffff, 0.62, 0, { map: deckTexture() }), M.black, M.black, M.black,
  ]);
  deck.position.set(0, -0.7, 0);
  deck.receiveShadow = true;
  scene.add(deck);

  const pit = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), std(0x08080a, 0.95));
  pit.rotation.x = -Math.PI / 2;
  pit.position.set(0, -1.4, 19);
  scene.add(pit);

  const drape = new THREE.Mesh(new THREE.PlaneGeometry(20, 10, 80, 1), std(0x060608, 0.95));
  { // folds in the back drape
    const p = drape.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4.2) * 0.08);
    drape.geometry.computeVertexNormals();
  }
  drape.position.set(0, 3.6, -4.6);
  scene.add(drape);

  const ledWall = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.4), ledWallMaterial());
  ledWall.position.set(0, 2.9, -4.45);
  scene.add(ledWall);

  // Barricade
  for (let x = -8; x <= 8; x += 1.2) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.1, 0.5), M.darkMetal);
    b.position.set(x, -0.85, 6);
    scene.add(b);
  }

  // Backline: amps and wedges
  for (const [x, z] of [[-2.4, -3.6], [-1.6, -3.6]]) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.36), M.black);
    cab.position.set(x, 0.38, z);
    const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), M.grille);
    grille.position.set(0, 0, 0.181);
    cab.add(grille);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.24, 0.3), M.black);
    head.position.set(0, 0.5, 0);
    cab.add(head);
    scene.add(cab);
  }
  for (const [x, z, r] of [[-1.3, 3.7, 0.15], [1.9, 3.7, -0.15], [3.4, -0.7, 0.9]]) {
    const w = wedge();
    w.position.set(x, 0, z);
    w.rotation.y = Math.PI + r;
    scene.add(w);
  }

  // ── Truss + moving lights ─────────────────────────────────────────────────
  const bars = [];
  boxTruss(bars, new THREE.Vector3(-7.4, 5.4, 2.6), new THREE.Vector3(7.4, 5.4, 2.6));
  boxTruss(bars, new THREE.Vector3(-7.4, 5.4, -2.8), new THREE.Vector3(7.4, 5.4, -2.8));
  for (const x of [-7.4, 7.4]) for (const z of [2.6, -2.8]) boxTruss(bars, new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 5.4, z));
  scene.add(instancedBars(bars, M.alu));

  const movers = [];
  const moverSpots = [
    [-4.6, 2.6, 0xff2bd6], [-1.6, 2.6, 0x30c8ff], [1.6, 2.6, 0xffa62b], [4.6, 2.6, 0x30c8ff],
    [-3.2, -2.8, 0x7a5cff], [0, -2.8, 0xff2bd6], [3.2, -2.8, 0x7a5cff],
  ];
  moverSpots.forEach(([x, z, color], i) => movers.push(movingHead(x, z, color, i, i < 4)));

  // Front wash (warm), one casts shadows
  const wash = new THREE.SpotLight(0xffd2a1, 120, 16, 0.55, 0.7, 1.6);
  wash.position.set(0, 5.3, 2.6);
  wash.target.position.set(-0.6, 0, -0.5);
  wash.castShadow = true;
  wash.shadow.mapSize.set(SMALL ? 1024 : 2048, SMALL ? 1024 : 2048);
  wash.shadow.bias = -0.0004;
  scene.add(wash, wash.target);
  const wash2 = new THREE.SpotLight(0xbfd4ff, 40, 16, 0.6, 0.8, 1.6);
  wash2.position.set(-5, 5.3, 2.6);
  wash2.target.position.set(-4.4, 0, 0.3);
  scene.add(wash2, wash2.target);
  scene.add(new THREE.HemisphereLight(0x3a3350, 0x08080a, 0.22));

  // ── Playback station (stage left) ─────────────────────────────────────────
  const station = new THREE.Group();
  station.position.set(-4.7, 0, 0.7);
  station.rotation.y = -2.05; // screens face the engineer, the stage is behind them
  scene.add(station);

  const caseW = 1.3, caseH = 0.86, caseD = 0.64;
  const rack = playbackRack({ w: caseW, h: caseH, d: caseD, M, labelTexture });
  station.add(rack.group);

  const mainMon = monitor(0.92, 0.477, screenTex(MEDIA.rig[0], 0.92 / 0.477), 0.15);
  mainMon.group.position.set(0.1, caseH, -0.14);
  station.add(mainMon.group);
  const rigTextures = [mainMon.screen.material.map, ...MEDIA.rig.slice(1).map((u) => screenTex(u, 0.92 / 0.477))];

  const laptop = laptopModel(0.3, 0.19, screenTex(MEDIA.comms, 0.3 / 0.19));
  laptop.group.position.set(-0.45, caseH, 0.12);
  laptop.group.rotation.y = 0.55;
  station.add(laptop.group);

  const phone = phoneModel(0.068, 0.147, screenTex(MEDIA.mixer, 0.068 / 0.147));
  phone.group.position.set(0.52, caseH + 0.075, 0.12);
  phone.group.rotation.set(-0.32, -0.35, 0);
  station.add(phone.group);
  const phoneStand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.07), M.darkMetal);
  phoneStand.position.set(0.52, caseH + 0.01, 0.14);
  station.add(phoneStand);

  station.add(paperSetlist(caseW, caseH));
  station.add(gooseneck(0.6, caseH, -0.26));

  // ── Centre stage: vocal mic with iPad, lyric screen ──────────────────────
  const singerHead = new THREE.Vector3(0, 1.62, 1.2);
  const micStand = micStandModel();
  micStand.position.set(0, 0, 1.85);
  scene.add(micStand);
  const ipad = tabletModel(0.27, 0.169, screenTex(MEDIA.performance, 0.27 / 0.169));
  ipad.group.position.set(0.02, 1.12, 1.76);
  ipad.group.lookAt(singerHead);
  scene.add(ipad.group);
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.06), M.darkMetal);
  clamp.position.set(0, 1.12, 1.81);
  scene.add(clamp);

  const lyricTv = lyricMonitor(0.62, 0.39, screenTex(MEDIA.lyrics, 0.62 / 0.39));
  lyricTv.group.position.set(0.55, 0.32, 3.55);
  lyricTv.group.lookAt(singerHead);
  scene.add(lyricTv.group);

  // ── Drum riser with a tablet on a stand ──────────────────────────────────
  const drumHead = new THREE.Vector3(3.3, 1.55, -2.75);
  scene.add(drumRiser());
  const drumTab = tabletModel(0.27, 0.169, screenTex(MEDIA.canvas, 0.27 / 0.169));
  drumTab.group.position.set(2.4, 1.3, -2.95);
  drumTab.group.lookAt(drumHead);
  scene.add(drumTab.group);
  scene.add(standPole(new THREE.Vector3(2.4, 0.4, -2.95), 0.85));

  // ── Cables ───────────────────────────────────────────────────────────────
  const stationWorld = (x, y, z) => station.localToWorld(new THREE.Vector3(x, y, z));
  cable([stationWorld(0.3, 0.3, -0.32), stationWorld(0.3, 0.01, -0.5), new THREE.Vector3(-2.5, 0.01, 1.4), new THREE.Vector3(-0.3, 0.01, 1.9), new THREE.Vector3(0, 0.05, 1.85)]);
  cable([stationWorld(-0.4, 0.3, -0.32), stationWorld(-0.4, 0.01, -0.6), new THREE.Vector3(-1.2, 0.01, 0.4), new THREE.Vector3(1.5, 0.01, -1.9), new THREE.Vector3(2.4, 0.4, -2.95)]);
  cable([new THREE.Vector3(0.55, 0.05, 3.5), new THREE.Vector3(0.4, 0.01, 3.1), new THREE.Vector3(-0.8, 0.01, 2.6), new THREE.Vector3(-3.2, 0.01, 1.6), stationWorld(0, 0.02, -0.55)]);

  // ── Crowd ────────────────────────────────────────────────────────────────
  const crowd = crowdModel(SMALL ? 140 : 280);
  scene.add(crowd.group);

  // ── Haze ─────────────────────────────────────────────────────────────────
  const haze = hazeSprites(SMALL ? 8 : 16);
  scene.add(haze.group);

  // ── Post ─────────────────────────────────────────────────────────────────
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pixelRatio);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.55, 0.86);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ── Camera waypoints ─────────────────────────────────────────────────────
  const screens = {
    monitor: mainMon.screen, performance: ipad.screen, mixer: phone.screen,
    canvas: drumTab.screen, lyrics: lyricTv.screen, comms: laptop.screen,
  };
  const fixed = {
    rig: () => ({ pos: stationWorld(0.98, 1.32, 2.3), target: stationWorld(-0.04, 0.8, -0.1) }),
    hero: () => fixed.rig(),
    over: () => ({ pos: stationWorld(0.55, 1.78, 1.9), target: stationWorld(-0.15, 1.05, -1.6) }),
    outro: () => ({ pos: new THREE.Vector3(6.2, 3.4, 12.5), target: new THREE.Vector3(-1.4, 1.0, 0) }),
    // Extra angles for still renders
    wide: () => ({ pos: new THREE.Vector3(-1.2, 2.6, 9.5), target: new THREE.Vector3(-1.2, 1.2, 0) }),
    rack: () => ({ pos: stationWorld(0.62, 0.86, 1.3), target: stationWorld(0.02, 0.5, 0) }),
    shoulder: () => ({ pos: stationWorld(-0.35, 1.62, 1.15), target: stationWorld(0.15, 1.15, -0.2) }),
    singer: () => ({ pos: new THREE.Vector3(-0.3, 1.72, 0.85), target: new THREE.Vector3(0.25, 0.95, 3.2) }),
    drums: () => ({ pos: new THREE.Vector3(3.45, 1.72, -3.35), target: new THREE.Vector3(2.55, 1.15, -1.2) }),
  };
  function waypoint(name) {
    if (fixed[name]) return fixed[name]();
    const mesh = screens[name];
    const c = mesh.getWorldPosition(new THREE.Vector3());
    const q = mesh.getWorldQuaternion(new THREE.Quaternion());
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const { w, h } = mesh.userData;
    const aspect = SHOT ? camera.aspect : camera.aspect * (1 - 2 * viewShift());
    const portrait = !SHOT && aspect < 0.85;
    const fill = CENTER ? 0.7 : portrait ? 0.68 : 0.62;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const d = Math.max(h / (fill * 2 * t), w / (fill * 2 * t * aspect)) * 1.02;
    const pos = c.clone().addScaledVector(n, d).addScaledVector(up, h * 0.12);
    const target = c.clone();
    if (false && portrait) { // the caption card used to cover the top of the picture on phones; it now sits below the rig
      const lift = new THREE.Vector3(0, 2 * t * d * 0.1, 0);
      pos.add(lift); target.add(lift);
    }
    return { pos, target };
  }

  // The hero text no longer sits over the rig, so the picture stays centred (was 0.17 on wide screens)
  const viewShift = () => 0;

  // ── Resize ───────────────────────────────────────────────────────────────
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w, h);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 50 : 38;
    const shift = viewShift();
    if (shift) camera.setViewOffset(w, h, -w * shift, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(() => { resize(); if (!flight && view) flyTo(view, true); }).observe(canvas);
  resize();

  // ── Explore: orbit within limits, fly between views ──────────────────────
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.rotateSpeed = 0.55;
  controls.enabled = !SHOT;
  canvas.style.touchAction = 'pan-y'; // vertical swipes still scroll the page on phones

  function setLimits(pos, target) {
    const sph = new THREE.Spherical().setFromVector3(pos.clone().sub(target));
    controls.minAzimuthAngle = sph.theta - 0.85;
    controls.maxAzimuthAngle = sph.theta + 0.85;
    controls.minPolarAngle = Math.max(0.3, sph.phi - 0.5);
    controls.maxPolarAngle = Math.min(1.62, sph.phi + 0.35);
  }

  let view = null;
  let flight = null;
  function flyTo(name, instant = false) {
    if (!fixed[name] && !screens[name]) return;
    const v = waypoint(name);
    const changed = name !== view;
    view = name;
    if (instant || REDUCED) {
      flight = null;
      camera.position.copy(v.pos);
      controls.target.copy(v.target);
      setLimits(v.pos, v.target);
      camera.lookAt(v.target);
      controls.enabled = !SHOT;
    } else {
      const dist = camera.position.distanceTo(v.pos);
      flight = { from: camera.position.clone(), fromT: controls.target.clone(), to: v.pos, toT: v.target, k: 0, dur: THREE.MathUtils.clamp(0.7 + dist * 0.18, 0.9, 2.2), lift: dist * 0.18 };
      controls.enabled = false;
    }
    if (changed) window.dispatchEvent(new CustomEvent('lc-view', { detail: { name } }));
  }
  window.addEventListener('lc-fly', (e) => flyTo(e.detail.name));

  // Click a screen to fly to it (a drag is not a click)
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const screenList = Object.entries(screens).map(([name, mesh]) => { mesh.userData.view = name; return mesh; });
  const rackHit = rack.group;
  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects([...screenList, rackHit], true)[0]?.object;
    if (!hit) return null;
    if (hit.userData.view) return hit.userData.view;
    let o = hit; while (o && o !== rackHit) o = o.parent;
    return o ? 'rack' : null;
  };
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    const name = pick(e);
    if (name && name !== view) flyTo(name);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    const name = pick(e);
    canvas.style.cursor = name && name !== view ? 'pointer' : 'grab';
  }, { passive: true });

  let rigState = Number(params.get('state') ?? 1) % 4;
  let rigPinnedUntil = 0;
  const setRig = (i, fromUser) => {
    rigState = ((i % 4) + 4) % 4;
    mainMon.screen.material.map = rigTextures[rigState];
    mainMon.screen.material.needsUpdate = true;
    if (fromUser) rigPinnedUntil = performance.now() + 12000;
    window.dispatchEvent(new CustomEvent('lc-rig-state', { detail: { index: rigState, name: RIG_STATES[rigState] } }));
  };
  window.addEventListener('lc-set-rig', (e) => setRig(e.detail.index, true));

  // ── Animate ──────────────────────────────────────────────────────────────
  const timer = new THREE.Timer();
  let time = SHOT ? Number(params.get('t') ?? 14.2) : 0;
  let lastCycle = 0;
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  function frame(dt) {
    if (!SHOT && !REDUCED) time += dt;
    const beat = time * BPM / 60;

    for (const m of movers) m.update(time);
    ledWall.material.uniforms.time.value = time;
    rack.update(beat, time);
    crowd.update(beat);
    haze.update(time);

    if (SHOT) {
      const s = waypoint(SHOT);
      camera.position.copy(s.pos);
      camera.lookAt(s.target);
    } else if (flight) {
      flight.k = Math.min(1, flight.k + dt / flight.dur);
      const e = ease(flight.k);
      camera.position.copy(bezier(flight.from, flight.to, flight.lift, e));
      controls.target.copy(flight.fromT).lerp(flight.toT, e);
      camera.lookAt(controls.target);
      if (flight.k >= 1) {
        setLimits(flight.to, flight.toT);
        flight = null;
        controls.enabled = true;
      }
    } else {
      controls.update(dt);
    }
    if (!SHOT && (view === 'monitor' || view === 'rig') && performance.now() > rigPinnedUntil && time - lastCycle > 4) {
      lastCycle = time;
      setRig(rigState + 1, false);
    }
    composer.render(dt);
  }

  flyTo(SHOT || 'rig', true);

  // Only render while the hero is on screen
  let visible = true;
  const loop = (ts) => { timer.update(ts); frame(Math.min(timer.getDelta(), 0.1)); };
  if (!SHOT) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      renderer.setAnimationLoop(visible ? loop : null);
    }).observe(canvas);
  }

  manager.onLoad = () => {
    setRig(rigState, false);
    window.dispatchEvent(new Event('lc-ready'));
    if (SHOT) {
      for (let i = 0; i < 3; i++) frame(1 / 60);
      requestAnimationFrame(() => { frame(1 / 60); window.__shotReady = true; });
    }
  };

  // ═════════════════════════════════════════════════════════════════════════
  // Builders
  // ═════════════════════════════════════════════════════════════════════════
  function screenMesh(w, h, map) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false, color: 0xe8e8e8 }));
    mesh.userData = { w, h };
    return mesh;
  }

  function monitor(w, h, map, lift) {
    const group = new THREE.Group();
    const head = new THREE.Group();
    head.position.y = lift + h / 2;
    head.rotation.x = -0.05;
    const bezel = new THREE.Mesh(new RoundedBoxGeometry(w + 0.024, h + 0.024, 0.035, 3, 0.006), M.device);
    const screen = screenMesh(w, h, map);
    screen.position.z = 0.0181;
    head.add(bezel, screen);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.06, lift + h / 2, 0.025), M.alu);
    neck.position.set(0, (lift + h / 2) / 2, -0.04);
    const base = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.012, 0.2, 2, 0.005), M.alu);
    base.position.set(0, 0.006, -0.02);
    group.add(head, neck, base);
    shadows(group);
    return { group, screen };
  }

  function tabletModel(w, h, map) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(w + 0.024, h + 0.024, 0.008, 3, 0.004), M.device);
    const screen = screenMesh(w, h, map);
    screen.position.z = 0.0042;
    group.add(body, screen);
    shadows(group);
    return { group, screen };
  }

  function phoneModel(w, h, map) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(w + 0.008, h + 0.008, 0.008, 3, 0.0035), M.device);
    const screen = screenMesh(w, h, map);
    screen.position.z = 0.0042;
    group.add(body, screen);
    shadows(group);
    return { group, screen };
  }

  function laptopModel(w, h, map) {
    const group = new THREE.Group();
    const base = new THREE.Mesh(new RoundedBoxGeometry(w + 0.04, 0.014, 0.23, 2, 0.004), M.alu);
    base.position.set(0, 0.007, 0);
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, 0.1), std(0x0b0b0c, 0.6));
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(0, 0.0145, -0.03);
    const lid = new THREE.Group();
    lid.position.set(0, 0.014, -0.115);
    lid.rotation.x = -0.28;
    const shell = new THREE.Mesh(new RoundedBoxGeometry(w + 0.04, h + 0.03, 0.006, 2, 0.003), M.alu);
    shell.position.set(0, (h + 0.03) / 2, 0);
    const screen = screenMesh(w, h, map);
    screen.position.set(0, (h + 0.03) / 2 + 0.002, 0.0032);
    lid.add(shell, screen);
    group.add(base, deck, lid);
    shadows(group);
    return { group, screen };
  }

  function lyricMonitor(w, h, map) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(w + 0.05, h + 0.05, 0.07, 3, 0.01), M.black);
    const screen = screenMesh(w, h, map);
    screen.position.z = 0.0355;
    group.add(body, screen);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.25), M.black);
    foot.position.set(0, -0.2, -0.1);
    group.add(foot);
    shadows(group);
    return { group, screen };
  }



  function paperSetlist(caseW, caseH) {
    const songs = ['BREACH OF THE PEACE', 'DAYS OF OLD', '1AM IN WHITEHIRST', '4X4', 'ROUND WE GO', 'NUMB', 'MEMORIES'];
    const c = document.createElement('canvas');
    c.width = 512; c.height = 720;
    const x = c.getContext('2d');
    x.fillStyle = '#f2efe6'; x.fillRect(0, 0, 512, 720);
    x.fillStyle = '#111';
    x.font = 'bold 44px "Marker Felt", "Chalkboard SE", "Comic Sans MS", sans-serif';
    x.fillText('GEE — DEC', 40, 80);
    x.font = 'bold 38px "Marker Felt", "Chalkboard SE", "Comic Sans MS", sans-serif';
    songs.forEach((s, i) => {
      x.fillStyle = s === '4X4' ? '#c2185b' : '#151515';
      x.fillText(`${i + 1}. ${s}`, 40, 170 + i * 74);
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, color: 0x9c9890 }));
    paper.rotation.set(-Math.PI / 2, 0, -0.08);
    paper.position.set(0.32, caseH + 0.002, 0.2);
    paper.receiveShadow = true;
    return paper;
  }

  function gooseneck(x, y, z) {
    const g = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 0.25, z - 0.02), new THREE.Vector3(x + 0.01, y + 0.37, z + 0.1), new THREE.Vector3(x - 0.02, y + 0.35, z + 0.2),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.006, 6), M.darkMetal));
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.028, 0.06, 16, 1, true), M.darkMetal);
    head.position.copy(curve.getPoint(1));
    head.rotation.x = 0.6;
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.024, 16), new THREE.MeshBasicMaterial({ color: 0xb8925e, toneMapped: false }));
    bulb.position.copy(head.position).add(new THREE.Vector3(0, -0.028, 0.012));
    bulb.rotation.x = Math.PI / 2 + 0.6;
    g.add(head, bulb);
    const lamp = new THREE.SpotLight(0xffc483, 0.08, 2.5, 0.85, 0.9, 2);
    lamp.position.copy(bulb.position);
    lamp.target.position.set(x - 0.3, y, z + 0.5);
    g.add(lamp, lamp.target);
    return g;
  }

  function micStandModel() {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34), M.darkMetal);
      leg.position.set(Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15);
      leg.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25);
      g.add(leg);
    }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.45), M.darkMetal);
    pole.position.y = 0.78;
    // Mic in its clip on top of the stand, angled down toward the singer (who stands at -z)
    const mic = new THREE.Group();
    mic.position.set(0, 1.52, -0.02);
    mic.rotation.x = -1.05;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.013, 0.16, 20), std(0x2a2a2e, 0.35, 0.7));
    body.position.y = 0.08;
    const grill = new THREE.Mesh(new THREE.SphereGeometry(0.026, 20, 14), std(0x4d4f55, 0.7, 0.6));
    grill.position.y = 0.175;
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.03), M.black);
    mic.add(body, grill, clip);
    g.add(pole, mic);
    shadows(g);
    return g;
  }

  function standPole(base, height) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, height), M.darkMetal);
    pole.position.set(base.x, base.y + height / 2, base.z);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.012, 20), M.darkMetal);
    foot.position.copy(base);
    g.add(pole, foot);
    shadows(g);
    return g;
  }

  function drumRiser() {
    const g = new THREE.Group();
    const riser = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.4, 2.2), [M.black, M.black, M.carpet, M.black, M.black, M.black]);
    riser.position.set(3.3, 0.2, -2.4);
    g.add(riser);
    const top = 0.4;
    const kick = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.42, 32), [M.drum, M.head, M.head]);
    kick.rotation.x = Math.PI / 2;
    kick.position.set(3.3, top + 0.28, -2.05);
    const snare = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 28), [M.drum, M.head, M.head]);
    snare.position.set(3.0, top + 0.62, -2.45);
    snare.rotation.z = 0.12;
    const tom = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 28), [M.drum, M.head, M.head]);
    tom.position.set(3.35, top + 0.78, -2.2);
    tom.rotation.x = 0.4;
    const floorTom = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 28), [M.drum, M.head, M.head]);
    floorTom.position.set(3.75, top + 0.36, -2.5);
    g.add(kick, snare, tom, floorTom);
    for (const [x, z, h, tilt] of [[2.75, -2.05, 1.05, 0.25], [3.95, -2.1, 1.15, -0.2], [2.75, -2.35, 0.85, 0.1]]) {
      g.add(standPole(new THREE.Vector3(x, top, z), h));
      const cym = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.004, 40), M.cymbal);
      cym.position.set(x, top + h + 0.02, z);
      cym.rotation.set(0.2, 0, tilt);
      g.add(cym);
    }
    const throne = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 24), M.black);
    throne.position.set(3.3, top + 0.55, -2.85);
    g.add(throne, standPole(new THREE.Vector3(3.3, top, -2.85), 0.5));
    shadows(g);
    return g;
  }

  function wedge() {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(0.5, 0); shape.lineTo(0.5, 0.22); shape.lineTo(0.1, 0.42); shape.lineTo(0, 0.42); shape.lineTo(0, 0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: false });
    geo.translate(-0.25, 0, -0.3);
    geo.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(geo, M.black);
    shadows(m);
    return m;
  }

  function movingHead(x, z, color, i, realLight) {
    const g = new THREE.Group();
    g.position.set(x, 5.12, z);
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.22), M.black);
    yoke.position.y = 0.16;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.3, 20).rotateX(Math.PI / 2), M.black);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    lens.position.z = 0.151;
    head.add(lens);
    g.add(yoke, head);
    scene.add(g);

    const beam = new THREE.Mesh(coneGeometry(8.5, 1.15), beamMaterial(color, realLight ? 0.11 : 0.075));
    beam.position.copy(g.position);
    scene.add(beam);

    let light = null;
    if (realLight) {
      light = new THREE.SpotLight(color, 90, 14, 0.16, 0.5, 1.4);
      light.position.copy(g.position);
      scene.add(light, light.target);
    }
    const target = new THREE.Vector3();
    const phase = i * 1.37;
    const crowdAim = i % 3 === 2;
    return {
      update(t) {
        const s = t * 0.32 + phase;
        if (crowdAim) target.set(x * 0.6 + Math.sin(s) * 3, -1.2, 9 + Math.cos(s * 0.8) * 2.5);
        else target.set(x * 0.4 + Math.sin(s) * 2.6, 0, 0.6 + Math.cos(s * 0.7) * 2.2);
        head.lookAt(target);
        beam.lookAt(target);
        if (light) light.target.position.copy(target);
      },
    };
  }

  function boxTruss(out, a, b) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    dir.normalize();
    const side = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(dir, side).normalize().multiplyScalar(0.15);
    const v = new THREE.Vector3().crossVectors(dir, u).normalize().multiplyScalar(0.15);
    const corners = [u.clone().add(v), u.clone().sub(v), u.clone().negate().sub(v), u.clone().negate().add(v)];
    for (const c of corners) out.push([a.clone().add(c), b.clone().add(c), 0.024]);
    const step = 0.3;
    for (let k = 0; k < 4; k++) {
      const c1 = corners[k], c2 = corners[(k + 1) % 4];
      for (let s = 0; s + step <= len; s += step) {
        const p1 = a.clone().addScaledVector(dir, s).add(s / step % 2 ? c1 : c2);
        const p2 = a.clone().addScaledVector(dir, s + step).add(s / step % 2 ? c2 : c1);
        out.push([p1, p2, 0.01]);
      }
    }
  }

  function instancedBars(list, material) {
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), material, list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    list.forEach(([p1, p2, r], i) => {
      const d = new THREE.Vector3().subVectors(p2, p1);
      q.setFromUnitVectors(up, d.clone().normalize());
      s.set(r, d.length(), r);
      m.compose(p1.clone().add(p2).multiplyScalar(0.5), q, s);
      mesh.setMatrixAt(i, m);
    });
    return mesh;
  }

  function cable(points) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.009, 6), M.cable);
    m.castShadow = true;
    scene.add(m);
  }

  function crowdModel(n) {
    const group = new THREE.Group();
    const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 1.0, 4, 10), M.crowd, n);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 12, 10), M.crowd, n);
    const rng = mulberry(7);
    const people = [];
    for (let i = 0; i < n; i++) {
      const z = 6.8 + Math.pow(rng(), 0.8) * 10;
      const x = (rng() * 2 - 1) * (7 + (z - 6) * 0.5);
      people.push({ x, z, s: 0.92 + rng() * 0.16, ph: rng() * Math.PI * 2, amp: 0.02 + rng() * 0.05 });
    }
    const phones = [];
    const phoneMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.11), new THREE.MeshBasicMaterial({ color: 0x5d6f8f, toneMapped: false }), 14);
    for (let i = 0; i < 14; i++) phones.push(people[Math.floor(rng() * n)]);
    group.add(body, head, phoneMesh);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    const update = (beat) => {
      people.forEach((p, i) => {
        const bob = Math.max(0, Math.sin(beat * Math.PI * 2 + p.ph)) * p.amp;
        s.setScalar(p.s);
        m.compose(new THREE.Vector3(p.x, -1.4 + 0.7 * p.s + bob, p.z), q, s);
        body.setMatrixAt(i, m);
        m.compose(new THREE.Vector3(p.x, -1.4 + 1.55 * p.s + bob, p.z), q, s);
        head.setMatrixAt(i, m);
      });
      phones.forEach((p, i) => {
        m.compose(new THREE.Vector3(p.x + 0.12, -1.4 + 1.95 * p.s, p.z - 0.15), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0.1)), new THREE.Vector3(1, 1, 1));
        phoneMesh.setMatrixAt(i, m);
      });
      body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = phoneMesh.instanceMatrix.needsUpdate = true;
    };
    update(0);
    return { group, update };
  }

  function hazeSprites(n) {
    const group = new THREE.Group();
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    const rng = mulberry(3);
    for (let i = 0; i < 40; i++) {
      const px = 128 + (rng() - 0.5) * 120, py = 128 + (rng() - 0.5) * 120, r = 40 + rng() * 70;
      const gr = x.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.08)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    const sprites = [];
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: i % 2 ? 0x8f7bd6 : 0x6fb7e0, transparent: true, opacity: 0.075, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      const base = new THREE.Vector3((rng() - 0.5) * 14, 1.5 + rng() * 3.5, -3 + rng() * 9);
      sp.scale.setScalar(4 + rng() * 5);
      sprites.push({ sp, base, ph: rng() * 10 });
      group.add(sp);
    }
    return {
      group,
      update(t) { for (const s of sprites) s.sp.position.set(s.base.x + Math.sin(t * 0.05 + s.ph) * 1.2, s.base.y + Math.sin(t * 0.07 + s.ph) * 0.3, s.base.z); },
    };
  }

  function coneGeometry(length, radius) {
    const g = new THREE.ConeGeometry(radius, length, 40, 1, true);
    g.translate(0, -length / 2, 0);
    g.rotateX(-Math.PI / 2);
    return g;
  }

  function beamMaterial(color, intensity) {
    return new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(color) }, intensity: { value: intensity } },
      vertexShader: `varying float vH; varying vec3 vN; varying vec3 vV;
        void main(){ vH = uv.y; vec4 wp = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform vec3 color; uniform float intensity; varying float vH; varying vec3 vN; varying vec3 vV;
        void main(){ float f = abs(dot(normalize(vN), normalize(vV)));
          float a = pow(vH, 1.8) * pow(f, 1.6) * intensity;
          gl_FragColor = vec4(color, a); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
  }

  function ledWallMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float time; varying vec2 vUv;
        void main(){
          vec2 g = fract(vUv * vec2(180.0, 85.0));
          float px = smoothstep(0.55, 0.25, length(g - 0.5));
          float w = 0.5 + 0.5 * sin(vUv.x * 5.0 + time * 0.5) * sin(vUv.y * 3.0 - time * 0.33);
          float band = smoothstep(0.35, 0.0, abs(vUv.y - 0.5 - 0.25 * sin(vUv.x * 3.0 + time * 0.4)));
          vec3 a = vec3(0.55, 0.08, 0.5), b = vec3(0.05, 0.35, 0.6);
          vec3 c = mix(a, b, w) * (0.12 + 0.55 * band);
          gl_FragColor = vec4(c * px, 1.0);
        }`,
      toneMapped: false,
    });
  }

  function deckTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#161618'; x.fillRect(0, 0, 512, 512);
    const rng = mulberry(11);
    for (let i = 0; i < 4000; i++) { const v = 18 + rng() * 14; x.fillStyle = `rgb(${v},${v},${v + 2})`; x.fillRect(rng() * 512, rng() * 512, 2, 2); }
    x.strokeStyle = '#070708'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(0, 2); x.lineTo(512, 2); x.moveTo(0, 258); x.lineTo(512, 258); x.moveTo(2, 0); x.lineTo(2, 512); x.stroke();
    // a strip of glow tape
    x.fillStyle = 'rgba(120,255,160,0.5)'; x.fillRect(300, 120, 40, 10);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(8, 4.5);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  }

  function labelTexture(text) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 92;
    const x = c.getContext('2d');
    x.fillStyle = '#ebe6da'; x.fillRect(0, 0, 512, 92);
    x.fillStyle = '#111';
    x.font = 'bold 58px "Marker Felt", "Chalkboard SE", "Comic Sans MS", sans-serif';
    x.textBaseline = 'middle';
    x.fillText(text, 26, 50);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function shadows(obj) { obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }
}

// ── Helpers ────────────────────────────────────────────────────────────────
function cover(t, aspect) {
  const ia = t.image.width / t.image.height;
  if (ia > aspect) { t.repeat.set(aspect / ia, 1); t.offset.set((1 - aspect / ia) / 2, 0); }
  else { t.repeat.set(1, ia / aspect); t.offset.set(0, 1 - ia / aspect); }
  t.needsUpdate = true;
}
function smooth(k) { return k * k * (3 - 2 * k); }
function bezier(a, b, lift, k) {
  const c = a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, lift, 0));
  const ab = a.clone().lerp(c, k), cb = c.clone().lerp(b, k);
  return ab.lerp(cb, k);
}
function mulberry(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
