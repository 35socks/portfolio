// The playback rack: a dual-bay 19" road case of the kind playback engineers build.
// Left bay is the playback core (A/B computers, a switcher that fails over between them,
// one interface per computer, MIDI and network). Right bay is distribution: splits to
// front of house and monitors, in-ear transmitters, headphone amp, power and UPS.
// Faceplates are drawn on canvases; LEDs and meters are one InstancedMesh that runs to the beat.
// Everything is generic: no real product names or logos.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const RU = 0.04445;          // one rack unit, metres
const PANEL_W = 0.483;       // 19"
const PX = 1400 / PANEL_W;   // canvas pixels per metre
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

export function playbackRack({ w, h, d, M, labelTexture }) {
  const g = new THREE.Group();
  const leds = [];
  const lcds = [];
  const front = d / 2;
  const recess = 0.045;
  const z0 = front - recess;            // faceplate front
  const bayX = [-0.3, 0.3];
  const y0 = 0.06;                       // bottom of the rack rails
  const units = 17;

  // ── Case shell with two open bays ────────────────────────────────────────
  const shellD = d - recess - 0.015;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, shellD), M.case);
  body.position.set(0, h / 2, -d / 2 + shellD / 2);
  g.add(body);
  const lipD = recess + 0.015;
  const lipZ = front - lipD / 2;
  const top = y0 + units * RU;
  const bayEdge = PANEL_W / 2;
  const blocks = [
    [w, h - top, 0, (h + top) / 2],                                   // top board
    [w, y0, 0, y0 / 2],                                               // bottom board
    [bayX[1] - bayX[0] - PANEL_W, top - y0, 0, (top + y0) / 2],       // divider
  ];
  const sideW = w / 2 - (bayX[1] + bayEdge);
  blocks.push([sideW, top - y0, -(w / 2 - sideW / 2), (top + y0) / 2], [sideW, top - y0, w / 2 - sideW / 2, (top + y0) / 2]);
  for (const [bw, bh, x, y] of blocks) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, lipD), M.case);
    m.position.set(x, y, lipZ);
    g.add(m);
  }
  // Aluminium extrusions and ball corners
  const e = 0.022;
  const edges = [
    [w, e, e, 0, h, front], [w, e, e, 0, h, -d / 2], [w, e, e, 0, 0.011, front], [w, e, e, 0, 0.011, -d / 2],
    [e, e, d, w / 2, h, 0], [e, e, d, -w / 2, h, 0], [e, e, d, w / 2, 0.011, 0], [e, e, d, -w / 2, 0.011, 0],
    [e, h, e, w / 2, h / 2, front], [e, h, e, -w / 2, h / 2, front], [e, h, e, w / 2, h / 2, -d / 2], [e, h, e, -w / 2, h / 2, -d / 2],
  ];
  for (const [sx, sy, sz, x, y, z] of edges) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), M.alu);
    m.position.set(x, y, z);
    g.add(m);
  }
  for (const x of [-1, 1]) for (const y of [0.02, h]) for (const z of [-1, 1]) {
    const c = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.05, 0.05, 2, 0.01), M.alu);
    c.position.set((x * w) / 2, y, (z * d) / 2);
    g.add(c);
  }
  // Bay interiors: dark back walls and rails, visible in the gaps
  for (const bx of bayX) {
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.018, top - y0, 0.004), M.alu);
      rail.position.set(bx + s * (bayEdge - 0.009), (top + y0) / 2, z0 - 0.016);
      g.add(rail);
    }
  }

  // LED strip lights under the top lip, one per bay
  for (const bx of bayX) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(PANEL_W - 0.04, 0.004, 0.008), new THREE.MeshBasicMaterial({ color: 0xfff0d8, toneMapped: false }));
    strip.position.set(bx, top + 0.006, front - 0.012);
    g.add(strip);
    const light = new THREE.SpotLight(0xffe7c4, 1.5, 1.7, 0.9, 0.85, 1.1);
    light.position.set(bx, top + 0.05, front + 0.16);
    light.target.position.set(bx, y0 + 0.1, z0 - 0.02);
    g.add(light, light.target);
  }

  // ── Units ────────────────────────────────────────────────────────────────
  const left = [
    ['power', 1], ['switcher', 1], ['computers', 2], ['iface', 1, 'A'], ['iface', 1, 'B'],
    ['midi', 1], ['network', 1], ['vent', 1], ['drawer', 2], ['blank', 1, 'PLAYBACK RIG'], ['ups', 2, 'A'], ['vent', 1], ['blank', 1],
  ];
  const right = [
    ['patch', 1, 'FOH SPLIT 1–16'], ['patch', 1, 'MON SPLIT 1–16'], ['iem', 1, [1, 2]], ['iem', 1, [3, 4]],
    ['vent', 1], ['hpamp', 1], ['distro', 1], ['blank', 1], ['drawer', 3], ['ups', 2, 'B'], ['vent', 1], ['blank', 1], ['blank', 1],
  ];
  [left, right].forEach((list, bay) => {
    let u = 0;
    for (const [kind, size, arg] of list) {
      if (u + size > units) break;
      const cy = top - (u + size / 2) * RU;
      buildUnit(kind, size, arg, bayX[bay], cy);
      u += size;
    }
  });

  function buildUnit(kind, U, arg, cx, cy) {
    const pw = 1400, ph = Math.round(U * RU * PX);
    const c = document.createElement('canvas');
    c.width = pw; c.height = ph;
    const x = c.getContext('2d');
    plate(x, pw, ph, U, kind === 'blank' || kind === 'vent' ? '#151517' : '#1a1a1d');

    // px → rack-group coordinates
    const at = (px, py, dz = 0) => new THREE.Vector3(cx + (px - pw / 2) / PX, cy - (py - ph / 2) / PX, z0 + dz);
    const led = (px, py, color, mode = 'on', o = {}) => {
      const p = at(px, py, 0.0012);
      leds.push({ p, sx: (o.w ?? 14) / PX, sy: (o.h ?? 14) / PX, color, mode, ...o });
    };
    const knob = (px, py, r = 26, cap = 0x2b2c30) => {
      const k = new THREE.Mesh(new THREE.CylinderGeometry(r / PX, (r + 3) / PX, 0.014, 24), new THREE.MeshStandardMaterial({ color: cap, roughness: 0.45, metalness: 0.5 }));
      k.rotation.x = Math.PI / 2;
      k.position.copy(at(px, py, 0.007));
      g.add(k);
      const tick = new THREE.Mesh(new THREE.BoxGeometry(2.5 / PX, r * 0.8 / PX, 0.001), new THREE.MeshBasicMaterial({ color: 0xdddddd }));
      tick.position.copy(at(px, py, 0.0145));
      tick.rotation.z = (Math.random() - 0.5) * 2.4;
      tick.translateY(r * 0.45 / PX);
      g.add(tick);
    };
    const button = (px, py, bw, bh, color, lit) => {
      const mat = lit ? new THREE.MeshBasicMaterial({ color, toneMapped: false })
        : new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.18), roughness: 0.4 });
      const b = new THREE.Mesh(new RoundedBoxGeometry(bw / PX, bh / PX, 0.008, 2, 0.002), mat);
      b.position.copy(at(px, py, 0.004));
      g.add(b);
    };
    const lcd = (px, py, lw, lh, drawLcd, tint = 0xffffff) => {
      const lc = document.createElement('canvas');
      lc.width = Math.round(lw * 2); lc.height = Math.round(lh * 2);
      const lx = lc.getContext('2d');
      lx.scale(2, 2);
      drawLcd(lx, lw, lh);
      const t = new THREE.CanvasTexture(lc);
      t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(lw / PX, lh / PX), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: tint }));
      m.position.copy(at(px, py, 0.0008));
      g.add(m);
      lcds.push(m);
      return m;
    };
    const tape = (text, px, py, tw = 260, rot = 0.01) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(tw / PX, (tw * 92 / 512) / PX), new THREE.MeshStandardMaterial({ map: labelTexture(text), roughness: 0.85, color: 0xb9b4a8 }));
      m.position.copy(at(px, py, 0.0009));
      m.rotation.z = rot;
      g.add(m);
    };
    const handle = (px, py, len) => {
      const hnd = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, len / PX, 10), M.alu);
      hnd.rotation.z = Math.PI / 2;
      hnd.position.copy(at(px, py, 0.022));
      g.add(hnd);
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.022, 8), M.alu);
        post.rotation.x = Math.PI / 2;
        post.position.copy(at(px + s * len / 2, py, 0.011));
        g.add(post);
      }
    };
    const T = (s, px, py, size = 20, color = '#c9cbd2', align = 'left', weight = 600) => {
      x.font = `${weight} ${Math.round(size * 1.25)}px ${FONT}`; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle';
      x.fillText(s, px, py);
    };
    const hole = (px, py, rw, rh, r = 6, col = '#060607') => { x.fillStyle = col; roundRect(x, px - rw / 2, py - rh / 2, rw, rh, r); x.fill(); };
    const mid = ph / 2;

    switch (kind) {
      case 'power': {
        T('POWER CONDITIONER', 90, mid - 16, 17, '#b8bac2');
        T('15A · 8 OUTLETS', 90, mid + 14, 14, '#8d8f97', 'left', 500);
        lcd(560, mid, 150, 70, (l, lw, lh) => { l.fillStyle = '#1a0d02'; l.fillRect(0, 0, lw, lh); l.fillStyle = '#ffb02e'; l.font = `bold 46px "Courier New", monospace`; l.textBaseline = 'middle'; l.fillText('120', 12, lh / 2 + 2); l.font = `bold 18px ${FONT}`; l.fillText('V', 112, lh / 2 + 10); });
        for (let i = 0; i < 5; i++) led(700 + i * 26, mid, i < 4 ? 0x35e27a : 0xffc21a, i < 3 ? 'on' : 'off');
        T('VOLTS', 560, mid + 50, 12, '#8d8f97', 'center');
        button(1000, mid, 90, 44, 0x9a9ca5, false); T('LIGHTS', 1000, mid + 1, 13, '#cfd0d4', 'center', 700);
        button(1180, mid, 64, 44, 0xb3261e, true);
        T('POWER', 1180, mid + 48, 12, '#8d8f97', 'center');
        break;
      }
      case 'switcher': {
        T('A/B AUTO SWITCH', 90, mid - 14, 19, '#d8d9de', 'left', 700);
        T('24 CH · WORDCLOCK · MIDI', 90, mid + 15, 13, '#8d8f97', 'left', 500);
        button(520, mid, 100, 66, 0x35e27a, true); T('A', 520, mid + 1, 34, '#04130a', 'center', 800);
        button(640, mid, 100, 66, 0x35e27a, false); T('B', 640, mid + 1, 34, '#a3a5ad', 'center', 800);
        T('ACTIVE', 580, mid + 46, 11, '#8d8f97', 'center');
        for (let i = 0; i < 24; i++) led(760 + (i % 12) * 26, mid - 15 + Math.floor(i / 12) * 30, 0x35e27a, 'meter', { seed: i, k: 0, n: 1, w: 12, h: 12, gate: true });
        T('SIGNAL A', 760, mid - 38, 10, '#8d8f97'); T('SIGNAL B', 760, mid + 40, 10, '#8d8f97');
        led(1120, mid - 14, 0x35e27a, 'beat', { w: 14, h: 14 }); T('CLOCK A', 1145, mid - 14, 11, '#a3a5ad');
        led(1120, mid + 16, 0x35e27a, 'beat', { w: 14, h: 14 }); T('CLOCK B', 1145, mid + 16, 11, '#a3a5ad');
        led(1260, mid, 0xffc21a, 'off'); T('ARMED', 1280, mid, 11, '#a3a5ad');
        break;
      }
      case 'computers': {
        T('SHOW COMPUTERS', 90, 40, 13, '#8d8f97', 'left', 700);
        for (const [i, name] of [[0, 'SHOW A'], [1, 'SHOW B']]) {
          const bx = 360 + i * 600, by = mid + 12, bw = 560, bh = 120;
          hole(bx, by, bw + 20, bh + 20, 10, '#050506');
          const gr = x.createLinearGradient(0, by - bh / 2, 0, by + bh / 2);
          gr.addColorStop(0, '#c8cbd1'); gr.addColorStop(0.5, '#a5a9b0'); gr.addColorStop(1, '#7d8188');
          x.fillStyle = gr; roundRect(x, bx - bw / 2, by - bh / 2, bw, bh, 16); x.fill();
          x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(bx - bw / 2 + 16, by + bh / 2 - 10, bw - 32, 4);
          for (let p = 0; p < 2; p++) hole(bx - bw / 2 + 60 + p * 50, by + 20, 30, 14, 3, '#2a2b2f');
          led(bx + bw / 2 - 40, by + 30, 0xffffff, 'on', { w: 9, h: 9, hi: 1.1 });
          tape(name, bx, by - bh / 2 - 22, 230, i ? -0.02 : 0.015);
        }
        break;
      }
      case 'iface': {
        T(`INTERFACE ${arg}`, 90, mid - 14, 19, '#d8d9de', 'left', 700);
        T('32 OUT · USB · ADAT', 90, mid + 15, 13, '#8d8f97', 'left', 500);
        knob(420, mid, 24); knob(500, mid, 24);
        T('MAIN', 420, mid + 36, 10, '#8d8f97', 'center'); T('PHONES', 500, mid + 36, 10, '#8d8f97', 'center');
        hole(600, mid, 34, 34, 17, '#050506');
        const lx = 700, lw = 470, lh = 74;
        lcd(lx + lw / 2, mid, lw, lh, (l) => { l.fillStyle = '#05070a'; l.fillRect(0, 0, lw, lh); });
        // 16 output meters inside the screen, the same on A and B: both machines play in sync
        for (let ch = 0; ch < 16; ch++) for (let k = 0; k < 8; k++) {
          const col = k > 6 ? 0xff3b30 : k > 5 ? 0xffc21a : 0x35e27a;
          led(lx + 20 + ch * 22, mid + 26 - k * 7.4, col, 'meter', { seed: ch, k, n: 8, w: 15, h: 5, hi: 1.3 });
        }
        lcd(lx + 410, mid - 18, 110, 30, (l, lw2, lh2) => { l.fillStyle = '#05070a'; l.fillRect(0, 0, lw2, lh2); l.fillStyle = '#7fd3ff'; l.font = `600 15px ${FONT}`; l.textBaseline = 'middle'; l.fillText('48k · LOCK', 6, lh2 / 2); });
        lcd(lx + 410, mid + 16, 110, 30, (l, lw2, lh2) => { l.fillStyle = '#05070a'; l.fillRect(0, 0, lw2, lh2); l.fillStyle = arg === 'A' ? '#35e27a' : '#a3a5ad'; l.font = `700 15px ${FONT}`; l.textBaseline = 'middle'; l.fillText(arg === 'A' ? 'ACTIVE' : 'STANDBY', 6, lh2 / 2); });
        led(1240, mid - 14, 0x35e27a, 'on'); T('USB', 1262, mid - 14, 11, '#a3a5ad');
        led(1240, mid + 16, 0x35e27a, 'on'); T('SYNC', 1262, mid + 16, 11, '#a3a5ad');
        break;
      }
      case 'midi': {
        T('MIDI 8×8', 90, mid - 14, 19, '#d8d9de', 'left', 700);
        T('USB · TIMECODE', 90, mid + 15, 13, '#8d8f97', 'left', 500);
        T('IN', 420, mid - 18, 11, '#8d8f97', 'right'); T('OUT', 420, mid + 18, 11, '#8d8f97', 'right');
        for (let i = 0; i < 8; i++) {
          T(String(i + 1), 450 + i * 46, mid - 40, 10, '#8d8f97', 'center');
          led(450 + i * 46, mid - 18, 0x35e27a, i === 0 ? 'beat' : 'rand', { seed: i * 7, rate: 6, p: 0.86 });
          led(450 + i * 46, mid + 18, 0xff3b30, i < 2 ? 'beat' : 'rand', { seed: i * 13 + 3, rate: 8, p: i < 4 ? 0.7 : 0.93 });
        }
        lcd(1030, mid, 280, 58, (l, lw, lh) => { l.fillStyle = '#05070a'; l.fillRect(0, 0, lw, lh); l.fillStyle = '#7fd3ff'; l.font = `600 26px "Courier New", monospace`; l.textBaseline = 'middle'; l.fillText('01:04:12:08', 12, lh / 2 + 1); });
        T('MTC', 1030, mid + 44, 10, '#8d8f97', 'center');
        break;
      }
      case 'network': {
        T('NETWORK SWITCH', 90, mid - 14, 18, '#d8d9de', 'left', 700);
        T('16 × GIGABIT', 90, mid + 15, 13, '#8d8f97', 'left', 500);
        for (let i = 0; i < 16; i++) {
          const col = i % 8, row = Math.floor(i / 8);
          const px = 430 + col * 92 + (col >= 4 ? 30 : 0), py = mid - 22 + row * 44;
          hole(px, py, 52, 36, 3, '#050506');
          x.fillStyle = '#1e1f23'; x.fillRect(px - 16, py - 14, 32, 8);
          if (i < 11) {
            led(px - 20, py - 22 + (row ? 44 : 0), 0x35e27a, 'on', { w: 8, h: 6 });
            led(px + 20, py - 22 + (row ? 44 : 0), 0xffc21a, 'rand', { seed: i * 5, rate: 9, p: 0.55, w: 8, h: 6 });
          }
        }
        led(1300, mid, 0x35e27a, 'on'); T('PWR', 1300, mid + 22, 10, '#8d8f97', 'center');
        break;
      }
      case 'patch': {
        T(arg, 90, mid, 16, '#b8bac2', 'left', 700);
        for (let i = 0; i < 16; i++) {
          const px = 420 + i * 56;
          xlr(x, px, mid + 6, 22);
          T(String(i + 1), px, mid - 32, 10, '#8d8f97', 'center');
        }
        tape(arg.startsWith('FOH') ? 'TO FOH' : 'TO MONS', 1290, mid, 180, -0.02);
        break;
      }
      case 'iem': {
        // Two half-rack in-ear transmitters per unit, with front antennas
        for (const [i, n] of arg.entries()) {
          const ox = i * 640;
          T(`IEM TX ${n}`, 70 + ox, mid - 14, 15, '#d8d9de', 'left', 700);
          T('STEREO', 70 + ox, mid + 14, 11, '#8d8f97');
          lcd(330 + ox, mid, 200, 62, (l, lw, lh) => {
            l.fillStyle = '#071a2c'; l.fillRect(0, 0, lw, lh);
            l.fillStyle = '#9fdcff'; l.font = `600 13px ${FONT}`; l.textBaseline = 'middle';
            l.fillText(['VOX', 'GTR', 'KEYS', 'DRUMS'][n - 1], 8, 14);
            l.font = `600 24px "Courier New", monospace`; l.fillText(`${(518.2 + n * 3.15).toFixed(3)}`, 8, 40);
            l.font = `600 11px ${FONT}`; l.fillText('MHz', 160, 44);
          }, 0xdfefff);
          for (let k = 0; k < 6; k++) led(460 + ox + k * 14, mid + 22 - k * 9, 0x35e27a, 'meter', { seed: n * 3, k, n: 6, w: 10, h: 6 });
          knob(540 + ox, mid, 18);
          antenna(at(600 + ox, mid - 4, 0.004), i ? -0.12 : 0.12);
        }
        break;
      }
      case 'hpamp': {
        T('HEADPHONE AMP', 90, mid - 14, 18, '#d8d9de', 'left', 700);
        T('4 CH · TALKBACK', 90, mid + 15, 13, '#8d8f97', 'left', 500);
        for (let i = 0; i < 4; i++) {
          const px = 470 + i * 200;
          knob(px, mid - 2, 24);
          hole(px + 60, mid - 2, 30, 30, 15, '#050506');
          for (let k = 0; k < 5; k++) led(px - 40 + k * 16, mid + 34, k > 3 ? 0xffc21a : 0x35e27a, 'meter', { seed: i + 9, k, n: 5, w: 10, h: 6 });
        }
        button(1290, mid, 90, 50, 0xffc21a, false); T('TB', 1290, mid + 1, 15, '#cfd0d4', 'center', 800);
        break;
      }
      case 'distro': {
        T('POWER DISTRO', 90, mid, 16, '#b8bac2', 'left', 700);
        for (let i = 0; i < 8; i++) {
          button(420 + i * 110, mid - 4, 30, 40, 0x8f1d16, i !== 6);
          T(['RIG', 'MON', 'SWITCH', 'TX', 'NET', 'LAMP', '—', 'SPARE'][i], 420 + i * 110, mid + 36, 10, '#8d8f97', 'center');
        }
        break;
      }
      case 'ups': {
        T(`UPS ${arg}`, 90, mid - 22, 22, '#d8d9de', 'left', 800);
        T('1500 VA · LINE INTERACTIVE', 90, mid + 12, 13, '#8d8f97', 'left', 500);
        lcd(640, mid, 280, 100, (l, lw, lh) => {
          l.fillStyle = '#04140a'; l.fillRect(0, 0, lw, lh);
          l.fillStyle = '#6bffa8'; l.textBaseline = 'middle';
          l.font = `700 22px ${FONT}`; l.fillText('ONLINE', 14, 28);
          l.font = `600 16px ${FONT}`; l.fillText('BATT 100%   LOAD 31%', 14, 68);
        });
        for (let k = 0; k < 5; k++) led(840 + k * 26, mid + 30, 0x35e27a, k < 2 ? 'on' : 'off', { w: 18, h: 8 });
        T('LOAD', 892, mid + 52, 10, '#8d8f97', 'center');
        led(1080, mid - 20, 0x35e27a, 'on'); T('ON LINE', 1104, mid - 20, 11, '#a3a5ad');
        led(1080, mid + 10, 0xffc21a, 'off'); T('ON BATT', 1104, mid + 10, 11, '#a3a5ad');
        button(1260, mid, 80, 80, 0x9a9ca5, false);
        break;
      }
      case 'drawer': {
        x.strokeStyle = 'rgba(255,255,255,0.07)'; x.lineWidth = 3;
        x.strokeRect(70, 10, pw - 140, ph - 20);
        handle(pw / 2, mid, 360);
        break;
      }
      case 'vent': {
        for (let yy = 22; yy < ph - 16; yy += 18) for (let xx = 110; xx < pw - 110; xx += 30) {
          x.fillStyle = '#050506'; roundRect(x, xx, yy, 22, 9, 4); x.fill();
        }
        break;
      }
      case 'blank': {
        if (arg) tape(arg, pw / 2 - 120, mid, 360, 0.012);
        break;
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.45, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.13 });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(PANEL_W, U * RU - 0.0012, 0.004), [M.rack, M.rack, M.rack, M.rack, mat, M.rack]);
    panel.position.set(cx, cy, z0 - 0.002);
    panel.receiveShadow = true;
    g.add(panel);
  }

  function antenna(p, lean) {
    const a = new THREE.Group();
    a.position.copy(p);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.014, 12), M.alu);
    base.rotation.x = Math.PI / 2;
    base.position.z = 0.007;
    a.add(base);
    const arm = new THREE.Group();
    arm.position.z = 0.016;
    arm.rotation.set(0.35, 0, lean);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0045, 0.085, 10), M.black);
    rod.position.y = 0.0425;
    arm.add(rod);
    a.add(arm);
    g.add(a);
  }

  // ── LEDs: one InstancedMesh, coloured per frame ──────────────────────────
  const ledMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.0016), new THREE.MeshBasicMaterial({ toneMapped: false }), leds.length);
  const m4 = new THREE.Matrix4();
  leds.forEach((l, i) => { m4.makeScale(l.sx, l.sy, 1).setPosition(l.p); ledMesh.setMatrixAt(i, m4); });
  g.add(ledMesh);
  const col = new THREE.Color();
  const hash = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

  function update(beat, time) {
    const pulse = Math.pow(1 - (beat % 1), 3);
    for (let i = 0; i < leds.length; i++) {
      const l = leds[i];
      let on;
      switch (l.mode) {
        case 'on': on = 1; break;
        case 'off': on = 0; break;
        case 'beat': on = (beat % 1) < 0.16 ? 1 : 0; break;
        case 'rand': on = hash(Math.floor(time * l.rate) * 1.37 + l.seed) > l.p ? 1 : 0; break;
        case 'meter': {
          const level = 0.42 + 0.25 * Math.sin(beat * 0.7 + l.seed * 1.7) + 0.32 * pulse * (0.6 + 0.4 * Math.sin(l.seed));
          on = l.gate ? (level > 0.3 ? 1 : 0) : (l.k / l.n < level ? 1 : 0);
          break;
        }
        default: on = 1;
      }
      col.setHex(l.color).multiplyScalar(on ? (l.hi ?? 1.5) : 0.07);
      ledMesh.setColorAt(i, col);
    }
    ledMesh.instanceColor.needsUpdate = true;
  }
  update(0, 0);
  g.traverse((o) => { if (o.isMesh && o !== ledMesh && !lcds.includes(o)) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: g, update };
}

// ── Canvas helpers ─────────────────────────────────────────────────────────
function plate(x, w, h, U, base) {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  x.globalAlpha = 0.04;
  for (let i = 0; i < h; i += 2) { x.fillStyle = i % 4 ? '#ffffff' : '#000000'; x.fillRect(0, i, w, 1); }
  x.globalAlpha = 1;
  const ear = 0.017 * PX;
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(ear - 2, 0, 2, h); x.fillRect(w - ear, 0, 2, h);
  const uPx = h / U;
  for (let u = 0; u < U; u++) for (const ex of [ear / 2, w - ear / 2]) {
    const cy = (u + 0.5) * uPx;
    const gr = x.createRadialGradient(ex - 3, cy - 3, 1, ex, cy, 11);
    gr.addColorStop(0, '#e8e9ec'); gr.addColorStop(1, '#6b6e74');
    x.fillStyle = gr; x.beginPath(); x.arc(ex, cy, 11, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#3a3c40'; x.lineWidth = 2.5;
    x.beginPath(); x.moveTo(ex - 6, cy); x.lineTo(ex + 6, cy); x.moveTo(ex, cy - 6); x.lineTo(ex, cy + 6); x.stroke();
  }
  x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(0, 0, w, 2);
  x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(0, h - 2, w, 2);
}
function xlr(x, cx, cy, r) {
  x.fillStyle = '#9a9ea6'; x.beginPath(); x.arc(cx, cy, r + 5, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#060607'; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#8d9097';
  for (const [dx, dy] of [[-7, -4], [7, -4], [0, 7]]) { x.beginPath(); x.arc(cx + dx, cy + dy, 3, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = '#c8cbd1'; x.fillRect(cx - 4, cy - r - 11, 8, 6);
}
function roundRect(x, px, py, w, h, r) {
  x.beginPath();
  x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r);
  x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
}
