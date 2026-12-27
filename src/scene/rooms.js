import * as THREE from 'three';

// All rooms share one layout (desk against the back wall, shelves above it)
// so cars and decor anchor to the same spots whichever room is active.
export const ROOM = { W: 6, D: 5, H: 3 };
export const DESK = { w: 2.0, d: 0.8, top: 0.75, z: -2.05 };
const BACK = -ROOM.D / 2;

export const ANCHORS = {
  buildPad: new THREE.Vector3(0.66, DESK.top + 0.012, -1.86),
  deskTarget: new THREE.Vector3(0, 1.05, -2.1),
  center: new THREE.Vector3(0, 1.45, 0.2),
  shelfY: [1.5, 1.88],
  shelfX: [-0.66, -0.22, 0.22, 0.66],
  shelfZ: BACK + 0.13,
  screenCenter: new THREE.Vector3(0, 1.02, -2.32),
};
export function shelfSlots() {
  const out = [];
  for (const y of ANCHORS.shelfY) for (const x of ANCHORS.shelfX) out.push(new THREE.Vector3(x, y + 0.012, ANCHORS.shelfZ));
  return out; // 8 slots, bottom shelf first
}

export const HOME_VIEW = { pos: new THREE.Vector3(0.9, 1.55, -0.2), target: new THREE.Vector3(0.1, 1.0, -2.05) };
export const TOUR = [
  { pos: new THREE.Vector3(2.2, 2.1, 1.9), target: new THREE.Vector3(0, 1.0, -1.6), caption: 'Welcome to your room' },
  { pos: new THREE.Vector3(0.1, 1.35, -0.9), target: new THREE.Vector3(0, 1.0, -2.3), caption: 'Your desk — the monitor shows today’s plan live' },
  { pos: new THREE.Vector3(1.05, 1.0, -1.45), target: new THREE.Vector3(0.66, 0.8, -1.88), caption: 'Build bay — today’s car part lands here' },
  { pos: new THREE.Vector3(-0.2, 1.75, -0.8), target: new THREE.Vector3(0, 1.66, -2.4), caption: 'Trophy shelves — every finished car is displayed' },
  { pos: new THREE.Vector3(-2.0, 1.6, 1.6), target: new THREE.Vector3(1.5, 1.0, -1.5), caption: 'The whole setup' },
  { pos: HOME_VIEW.pos, target: HOME_VIEW.target, caption: '' },
];

/* ---------- helpers ---------- */
function box(w, h, d, mat, x, y, z, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive;
  return m;
}
function cyl(rt, rb, h, mat, x, y, z, seg = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
const std = (color, roughness = 0.7, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function woodTex(base, dark, planks = true) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const rows = planks ? 8 : 1;
    for (let r = 0; r < rows; r++) {
      const y0 = (r * h) / rows;
      g.fillStyle = `rgba(0,0,0,${0.03 + Math.random() * 0.06})`; g.fillRect(0, y0, w, h / rows);
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = dark; g.globalAlpha = 0.08 + Math.random() * 0.12; g.lineWidth = 1 + Math.random() * 2;
        const yy = y0 + Math.random() * (h / rows);
        g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + 6 * Math.random(), w * 0.6, yy - 6 * Math.random(), w, yy); g.stroke();
      }
      g.globalAlpha = 1;
      if (planks) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y0, w, 2); g.fillRect(((r * 197) % w), y0, 2, h / rows); }
    }
  }, [2, 2]);
}

function plant(x, z, scale = 1, potColor = 0xe9e4dc) {
  const g = new THREE.Group();
  g.add(cyl(0.16 * scale, 0.12 * scale, 0.3 * scale, std(potColor, 0.6), 0, 0.15 * scale, 0));
  const leaf = std(0x2f7a43, 0.6);
  for (let i = 0; i < 9; i++) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.12 * scale, 10, 8), leaf);
    l.scale.set(1, 0.35, 0.55);
    const a = (i / 9) * Math.PI * 2, r = 0.1 * scale;
    l.position.set(Math.cos(a) * r, (0.42 + (i % 3) * 0.12) * scale, Math.sin(a) * r);
    l.rotation.set(Math.random() * 0.6, a, 0.5 + Math.random() * 0.4);
    l.castShadow = true; g.add(l);
  }
  g.position.set(x, 0, z);
  return g;
}

function chair(style) {
  const g = new THREE.Group();
  const base = std(0x1a1b1f, 0.5, 0.6);
  const seatC = style === 'gaming' ? 0xb0172a : style === 'zen' ? 0xc8a77e : 0x30343c;
  const seatM = std(seatC, 0.8);
  g.add(cyl(0.03, 0.03, 0.42, base, 0, 0.22, 0, 10));
  for (let i = 0; i < 5; i++) {
    const leg = box(0.3, 0.03, 0.04, base, 0, 0.04, 0); leg.rotation.y = (i / 5) * Math.PI * 2; leg.position.set(Math.cos((i / 5) * Math.PI * 2) * 0.14, 0.04, -Math.sin((i / 5) * Math.PI * 2) * 0.14); g.add(leg);
  }
  g.add(box(0.5, 0.08, 0.48, seatM, 0, 0.47, 0));
  const back = box(0.48, style === 'gaming' ? 0.8 : 0.55, 0.07, seatM, 0, style === 'gaming' ? 0.92 : 0.8, 0.24); back.rotation.x = -0.12; g.add(back);
  if (style === 'gaming') {
    g.add(box(0.5, 0.06, 0.08, std(0x111111, 0.8), 0, 1.15, 0.27));
    for (const s of [1, -1]) g.add(box(0.06, 0.5, 0.075, std(0x111111), s * 0.2, 0.92, 0.25));
  }
  for (const s of [1, -1]) g.add(box(0.05, 0.05, 0.3, base, s * 0.27, 0.66, 0.02));
  g.position.set(-0.45, 0, -1.3); g.rotation.y = -0.5;
  return g;
}

function monitor(w, h, x, y, z, screenMat, rotY = 0, bezel = 0x0d0e11) {
  const g = new THREE.Group();
  const b = std(bezel, 0.4, 0.5);
  g.add(box(w + 0.02, h + 0.02, 0.025, b, 0, 0, -0.012));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat); scr.position.z = 0.001; scr.name = 'screen'; g.add(scr);
  const sh = y - h / 2 - DESK.top + 0.04;
  g.add(box(0.04, sh, 0.04, b, 0, -h / 2 - sh / 2 + 0.04, -0.05));
  g.add(box(0.22, 0.012, 0.16, b, 0, DESK.top - y + 0.006, -0.05));
  g.position.set(x, y, z); g.rotation.y = rotY;
  return g;
}

function walls(group, wallMat, floorMat, ceilColor) {
  const { W, D, H } = ROOM;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), std(ceilColor, 0.95)); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; group.add(ceil);
  const mk = (w, rotY, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), wallMat); m.position.set(x, H / 2, z); m.rotation.y = rotY; m.receiveShadow = true; group.add(m); return m; };
  mk(W, 0, 0, -D / 2); mk(W, Math.PI, 0, D / 2); mk(D, Math.PI / 2, -W / 2, 0); mk(D, -Math.PI / 2, W / 2, 0);
  // skirting
  const sk = std(0xffffff, 0.6);
  group.add(box(W, 0.08, 0.02, sk, 0, 0.04, -D / 2 + 0.01, { cast: false }));
}

function shelves(group, mat) {
  for (const y of ANCHORS.shelfY) {
    group.add(box(1.82, 0.03, 0.26, mat, 0, y - 0.004, BACK + 0.13));
  }
}

function desk(group, topMat, legMat, style) {
  const { w, d, top, z } = DESK;
  group.add(box(w, 0.04, d, topMat, 0, top - 0.02, z));
  if (style === 'zen') {
    for (const sx of [1, -1]) for (const sz of [1, -1]) { const l = cyl(0.02, 0.018, top - 0.04, legMat, sx * (w / 2 - 0.08), (top - 0.04) / 2, z + sz * (d / 2 - 0.08), 10); group.add(l); }
  } else {
    for (const sx of [1, -1]) {
      group.add(box(0.06, top - 0.04, 0.06, legMat, sx * (w / 2 - 0.1), (top - 0.04) / 2, z));
      group.add(box(0.06, 0.04, d - 0.1, legMat, sx * (w / 2 - 0.1), 0.02, z));
    }
    group.add(box(w - 0.2, 0.05, 0.04, legMat, 0, top - 0.1, z - d / 2 + 0.1));
  }
  // keyboard + mouse + mat
  const kb = std(style === 'zen' ? 0xf0efea : 0x1c1d22, 0.5);
  group.add(box(0.44, 0.02, 0.14, kb, -0.05, top + 0.01, -1.85));
  group.add(box(0.06, 0.02, 0.1, kb, 0.3, top + 0.01, -1.85));
  // build pad (turntable)
  const pad = cyl(0.21, 0.22, 0.012, std(0x2b2f36, 0.35, 0.7), ANCHORS.buildPad.x, top + 0.006, ANCHORS.buildPad.z, 40);
  group.add(pad);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.004, 8, 60), std(0x4fb3ff, 0.3, 0, { emissive: 0x2a8cff, emissiveIntensity: 1.6 }));
  ring.rotation.x = Math.PI / 2; ring.position.set(ANCHORS.buildPad.x, top + 0.013, ANCHORS.buildPad.z); group.add(ring);
}

function rug(group, color, round = false) {
  const m = std(color, 1);
  const r = round ? new THREE.Mesh(new THREE.CircleGeometry(1.2, 48), m) : new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), m);
  r.rotation.x = -Math.PI / 2; r.position.set(0, 0.004, -1.2); r.receiveShadow = true; group.add(r);
}

function lamp(group, x, z, color = 0x1d1f24) {
  const m = std(color, 0.4, 0.6);
  group.add(cyl(0.07, 0.08, 0.02, m, x, DESK.top + 0.01, z));
  const arm = box(0.02, 0.42, 0.02, m, x, DESK.top + 0.22, z); arm.rotation.z = 0.25; group.add(arm);
  const head = cyl(0.03, 0.08, 0.1, m, x + 0.12, DESK.top + 0.42, z + 0.05); head.rotation.z = -0.6; group.add(head);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0d0 }));
  bulb.position.set(x + 0.15, DESK.top + 0.39, z + 0.06); group.add(bulb);
  const light = new THREE.SpotLight(0xffd9a0, 6, 2.5, 0.8, 0.6, 1.5);
  light.position.copy(bulb.position); light.target.position.set(x + 0.3, DESK.top, z + 0.3);
  group.add(light, light.target);
}

/* ---------- rooms ---------- */
function workRoom(group, screenMat, update) {
  walls(group, std(0xe8e2d8, 0.95), std(0xffffff, 0.75, 0, { map: woodTex('#9c7350', '#5a3a22') }), 0xf4f1ec);
  rug(group, 0x52606d);
  const oak = std(0xffffff, 0.55, 0, { map: woodTex('#b8875a', '#6d4626', false) });
  desk(group, oak, std(0x2a2c31, 0.4, 0.7), 'work');
  group.add(monitor(0.92, 0.38, 0, 1.08, -2.32, screenMat));
  shelves(group, oak);
  lamp(group, -0.85, -2.28);
  // laptop
  const lap = std(0xb9bec6, 0.3, 0.8);
  group.add(box(0.3, 0.012, 0.21, lap, -0.62, DESK.top + 0.006, -1.95));
  const lid = box(0.3, 0.2, 0.008, lap, -0.62, DESK.top + 0.1, -2.06); lid.rotation.x = -0.25; group.add(lid);
  // mug
  group.add(cyl(0.035, 0.03, 0.09, std(0xf4f4f4, 0.4), -0.35, DESK.top + 0.045, -1.78));
  // window on the left wall
  const frame = std(0xffffff, 0.5);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ color: 0xcfe8ff }));
  glass.position.set(-ROOM.W / 2 + 0.01, 1.6, -0.9); glass.rotation.y = Math.PI / 2; group.add(glass);
  for (const [w, h, y, z] of [[1.7, 0.05, 2.22, -0.9], [1.7, 0.05, 0.98, -0.9], [0.05, 1.25, 1.6, -0.9], [0.05, 1.25, 1.6, -1.72], [0.05, 1.25, 1.6, -0.08]])
    group.add(box(0.06, h, w === 1.7 ? w : 0.05, frame, -ROOM.W / 2 + 0.03, y, z));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
  sun.position.set(-4, 3.5, -0.5); sun.target.position.set(0.5, 0.7, -1.8); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); sun.shadow.bias = -0.0005;
  group.add(sun, sun.target);
  // bookshelf on right wall
  const bs = std(0x8a6242, 0.6);
  const bx = ROOM.W / 2 - 0.2;
  group.add(box(0.36, 2.0, 1.2, bs, bx, 1.0, -0.6));
  const bookColors = [0x9c2f2f, 0x2f5d9c, 0xd9a441, 0x2f7a5a, 0x5b3f8c, 0xe0d6c3, 0x333333];
  for (let r = 0; r < 4; r++) {
    group.add(box(0.34, 0.02, 1.16, std(0x6d4a30), bx - 0.01, 0.25 + r * 0.45, -0.6));
    let zz = -1.15;
    while (zz < -0.1) { const t = 0.04 + Math.random() * 0.04, h = 0.25 + Math.random() * 0.12; group.add(box(0.24, h, t, std(bookColors[Math.floor(Math.random() * bookColors.length)], 0.8), bx - 0.04, 0.26 + r * 0.45 + h / 2, zz + t / 2)); zz += t + 0.005; }
  }
  group.add(plant(-2.4, -2.1, 1.3));
  group.add(chair('work'));
  group.add(new THREE.HemisphereLight(0xfff6ea, 0x8a7a6a, 0.9));
  const fill = new THREE.PointLight(0xffe2bc, 4, 6, 1.6); fill.position.set(0.5, 2.7, 0); group.add(fill);
}

function gamingRoom(group, screenMat, update) {
  walls(group, std(0x16141d, 0.9), std(0x1d1c22, 0.6, 0.1), 0x0f0e14);
  rug(group, 0x23202e);
  const top = std(0x121316, 0.35, 0.3);
  desk(group, top, std(0x0b0b0d, 0.4, 0.6), 'gaming');
  group.add(monitor(0.6, 0.34, 0, 1.06, -2.3, screenMat));
  const side = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x6a4ce2, emissiveIntensity: 0.6, roughness: 0.4 });
  const side2 = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x00a888, emissiveIntensity: 0.6, roughness: 0.4 });
  group.add(monitor(0.5, 0.3, -0.58, 1.04, -2.18, side, 0.45));
  group.add(monitor(0.5, 0.3, 0.58, 1.04, -2.18, side2, -0.45));
  shelves(group, std(0x1a1a20, 0.4, 0.4));
  // RGB strips
  const strips = [];
  const addStrip = (w, h, d, x, y, z) => { const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff00aa, emissiveIntensity: 2.5 }); const s = box(w, h, d, m, x, y, z, { cast: false, receive: false }); strips.push(m); group.add(s); };
  addStrip(ROOM.W, 0.025, 0.02, 0, ROOM.H - 0.03, BACK + 0.02);
  addStrip(0.02, 0.025, ROOM.D, -ROOM.W / 2 + 0.02, ROOM.H - 0.03, 0);
  addStrip(0.02, 0.025, ROOM.D, ROOM.W / 2 - 0.02, ROOM.H - 0.03, 0);
  addStrip(DESK.w, 0.012, 0.012, 0, DESK.top - 0.035, DESK.z + DESK.d / 2);
  for (const y of ANCHORS.shelfY) addStrip(1.8, 0.008, 0.01, 0, y - 0.022, BACK + 0.25);
  // PC tower with glass + fans
  const pcX = 1.35, pcZ = -2.1;
  group.add(box(0.24, 0.5, 0.48, std(0x0d0d10, 0.4, 0.5), pcX, 0.25, pcZ));
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x223, transparent: true, opacity: 0.35, roughness: 0.05 });
  const gp = box(0.005, 0.46, 0.44, glassM, pcX - 0.122, 0.25, pcZ); group.add(gp);
  const fans = [];
  for (let i = 0; i < 3; i++) {
    const fm = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x338ced, emissiveIntensity: 2 });
    const f = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.008, 8, 24), fm);
    f.position.set(pcX - 0.1, 0.12 + i * 0.13, pcZ + 0.16); f.rotation.y = Math.PI / 2; group.add(f); fans.push(fm);
  }
  // headset stand
  const hs = std(0x111214, 0.4, 0.5);
  group.add(cyl(0.05, 0.06, 0.01, hs, -0.85, DESK.top + 0.005, -2.2));
  group.add(cyl(0.01, 0.01, 0.26, hs, -0.85, DESK.top + 0.13, -2.2, 8));
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 8, 20, Math.PI), std(0x8a1124, 0.6)); band.position.set(-0.85, DESK.top + 0.2, -2.2); band.rotation.y = Math.PI / 2; group.add(band);
  // big desk mat
  group.add(box(0.9, 0.004, 0.36, std(0x0a0a0c, 0.9), 0.05, DESK.top + 0.002, -1.84, { cast: false }));
  // neon frames on side walls
  for (const [x, ry, c] of [[-ROOM.W / 2 + 0.02, Math.PI / 2, 0x00e5ff], [ROOM.W / 2 - 0.02, -Math.PI / 2, 0xff3df2]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.02, 8, 6), new THREE.MeshStandardMaterial({ color: 0, emissive: c, emissiveIntensity: 3 }));
    ring.position.set(x, 1.7, -0.8); ring.rotation.y = ry; group.add(ring);
    const pl = new THREE.PointLight(c, 3, 3, 1.8); pl.position.set(x * 0.85, 1.7, -0.8); group.add(pl);
  }
  group.add(chair('gaming'));
  group.add(new THREE.HemisphereLight(0x6655aa, 0x111118, 0.55));
  const key = new THREE.DirectionalLight(0xb0a8ff, 0.9); key.position.set(1, 3, 1.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); group.add(key);
  const glow = new THREE.PointLight(0xff00aa, 4, 4, 1.5); glow.position.set(0, 2.7, -2.2); group.add(glow);
  const deskGlow = new THREE.PointLight(0x6a4ce2, 2.5, 2.5, 1.5); deskGlow.position.set(0, 1.25, -1.6); group.add(deskGlow);
  update.push((t) => {
    strips.forEach((m, i) => m.emissive.setHSL(((t * 0.06) + i * 0.04) % 1, 1, 0.5));
    glow.color.setHSL((t * 0.06) % 1, 1, 0.55);
    fans.forEach((m, i) => m.emissive.setHSL(((t * 0.1) + i * 0.15) % 1, 1, 0.5));
  });
}

function zenRoom(group, screenMat) {
  walls(group, std(0xf3efe8, 0.95), std(0xffffff, 0.8, 0, { map: woodTex('#d8c3a5', '#a88c6a') }), 0xfbfaf7);
  rug(group, 0xd9d2c5, true);
  desk(group, std(0xf7f6f2, 0.45), std(0xb48a5c, 0.6), 'zen');
  group.add(monitor(0.62, 0.36, 0, 1.06, -2.32, screenMat, 0, 0xe9e7e2));
  shelves(group, std(0xb48a5c, 0.6));
  // pendant lamp
  const cord = box(0.006, 1.0, 0.006, std(0x222222), -0.6, ROOM.H - 0.5, -1.95, { cast: false }); group.add(cord);
  const shade = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), std(0xf2e6d0, 0.7, 0, { side: THREE.DoubleSide, emissive: 0xffe0b0, emissiveIntensity: 0.25 }));
  shade.position.set(-0.6, ROOM.H - 1.0, -1.95); shade.rotation.x = Math.PI; group.add(shade);
  const pl = new THREE.PointLight(0xffdcae, 5, 4, 1.4); pl.position.set(-0.6, ROOM.H - 1.08, -1.95); pl.castShadow = true; group.add(pl);
  // wall art
  const art = canvasTex(512, 640, (g, w, h) => {
    g.fillStyle = '#efe7da'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c96f4a'; g.beginPath(); g.arc(w * 0.5, h * 0.42, 150, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4b5d4f'; g.fillRect(0, h * 0.62, w, h * 0.38);
    g.fillStyle = '#8fa392'; g.fillRect(0, h * 0.72, w, h * 0.28);
  });
  const artM = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.0), new THREE.MeshStandardMaterial({ map: art, roughness: 0.9 }));
  artM.position.set(ROOM.W / 2 - 0.02, 1.6, -0.9); artM.rotation.y = -Math.PI / 2; group.add(artM);
  group.add(box(0.03, 1.06, 0.86, std(0xb48a5c), ROOM.W / 2 - 0.015, 1.6, -0.9));
  // candle, notebook
  group.add(cyl(0.035, 0.035, 0.07, std(0xf8f4ea, 0.9), -0.8, DESK.top + 0.035, -1.85));
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffc46b })); flame.position.set(-0.8, DESK.top + 0.08, -1.85); group.add(flame);
  group.add(box(0.15, 0.015, 0.21, std(0x6e7f6a, 0.8), -0.55, DESK.top + 0.008, -1.9));
  // plants & bench
  group.add(plant(-2.4, -2.1, 1.7, 0x3a3a3a));
  group.add(plant(-2.5, 1.9, 1.1, 0xd9c7ad));
  group.add(box(1.4, 0.06, 0.4, std(0xb48a5c, 0.6), -ROOM.W / 2 + 0.3, 0.42, 0.6));
  for (const z of [0.05, 1.15]) group.add(box(0.36, 0.4, 0.05, std(0xb48a5c, 0.6), -ROOM.W / 2 + 0.3, 0.2, z));
  group.add(chair('zen'));
  group.add(new THREE.HemisphereLight(0xfffaf2, 0xbfb4a4, 1.3));
  const sun = new THREE.DirectionalLight(0xfff5e6, 1.4); sun.position.set(2, 3.5, 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); group.add(sun);
}

export function buildRoom(id, screenMat) {
  const group = new THREE.Group();
  const update = [];
  ({ work: workRoom, gaming: gamingRoom, zen: zenRoom }[id] || workRoom)(group, screenMat, update);
  return { group, update: (t) => update.forEach((f) => f(t)) };
}
