import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { wood, plaster, fabric, rug as rugMat, concrete, brushed, edgeShade, ceramic, matte, emissive } from './materials.js';
import { contactShadow } from './cars.js';

// All rooms share one layout (desk against the back wall, shelves above it)
// so cars and decor anchor to the same spots whichever room is active.
export const ROOM = { W: 6, D: 5, H: 3 };
export const DESK = { w: 2.0, d: 0.8, top: 0.75, z: -2.05 };
const BACK = -ROOM.D / 2;

export const ANCHORS = {
  buildPad: new THREE.Vector3(0.66, DESK.top + 0.024, -1.86),
  deskTarget: new THREE.Vector3(0, 1.05, -2.1),
  center: new THREE.Vector3(0, 1.45, 0.2),
  shelfY: [1.5, 1.88],
  shelfX: [-0.66, -0.22, 0.22, 0.66],
  shelfZ: BACK + 0.14,
  screenCenter: new THREE.Vector3(0, 1.02, -2.32),
};
export function shelfSlots() {
  const out = [];
  for (const y of ANCHORS.shelfY) for (const x of ANCHORS.shelfX) out.push(new THREE.Vector3(x, y + 0.016, ANCHORS.shelfZ));
  return out; // 8 slots, bottom shelf first
}

export const HOME_VIEW = { pos: new THREE.Vector3(1.05, 1.42, -0.35), target: new THREE.Vector3(0.05, 1.02, -2.1) };
export const TOUR = [
  { pos: new THREE.Vector3(2.3, 2.0, 2.0), target: new THREE.Vector3(-0.2, 1.0, -1.6), caption: 'Your room' },
  { pos: new THREE.Vector3(0.05, 1.3, -0.95), target: new THREE.Vector3(0, 1.0, -2.3), caption: 'The desk — today’s plan lives on the screen' },
  { pos: new THREE.Vector3(1.02, 0.98, -1.5), target: new THREE.Vector3(0.66, 0.8, -1.88), caption: 'The build bay — each part lands here' },
  { pos: new THREE.Vector3(-0.15, 1.72, -0.85), target: new THREE.Vector3(0, 1.68, -2.4), caption: 'The shelf — every finished car, on display' },
  { pos: new THREE.Vector3(-2.1, 1.55, 1.7), target: new THREE.Vector3(1.2, 1.0, -1.6), caption: 'Look around — it’s all yours' },
  { pos: HOME_VIEW.pos, target: HOME_VIEW.target, caption: '' },
];

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */
const rb = (w, h, d, r = 0.008, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
function put(parent, geo, mat, x = 0, y = 0, z = 0, { cast = true, receive = true, rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = cast; m.receiveShadow = receive;
  parent.add(m); return m;
}
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function tube(points, r, mat, parent, seg = 64) {
  return put(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, 10), mat);
}
function rngFn(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function shadowBlob(parent, x, y, z, w, d, o = 0.5) { const s = contactShadow(w, d, o); s.position.set(x, y + 0.002, z); parent.add(s); return s; }
function bend(geo, k, axis = 'x') {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = axis === 'x' ? p.getX(i) : p.getY(i); p.setZ(i, p.getZ(i) + k * a * a); }
  geo.computeVertexNormals(); return geo;
}
function leafGeo(len = 0.2, wid = 0.08, curl = 0.3) {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.bezierCurveTo(wid, len * 0.2, wid * 0.95, len * 0.75, 0, len); s.bezierCurveTo(-wid * 0.95, len * 0.75, -wid, len * 0.2, 0, 0);
  const g = new THREE.ShapeGeometry(s, 10); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -curl * (y / len) ** 2 * len + Math.abs(x) * 0.35); }
  g.computeVertexNormals(); return g;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ------------------------------------------------------------------ */
/* room shell: floor, walls (optional window cut-out), ceiling          */
/* ------------------------------------------------------------------ */
function wallPlane(w, h, mat, { ao } = {}) {
  const m = mat.clone();
  if (ao) { m.aoMap = edgeShade(ao); m.aoMapIntensity = 1; }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
function shell(g, { wall, floor, ceil, skirting, windowLeft = null }) {
  const { W, D, H } = ROOM;
  const fl = wallPlane(W, D, floor, { ao: { top: 0.35, bottom: 0.3, left: 0.35, right: 0.35, size: 0.06 } });
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; g.add(fl);
  const ce = wallPlane(W, D, matte(ceil, 0.95), { ao: { top: 0.3, bottom: 0.3, left: 0.3, right: 0.3, size: 0.08 } });
  ce.rotation.x = Math.PI / 2; ce.position.y = H; g.add(ce);
  const ao = { top: 0.28, bottom: 0.4, left: 0.35, right: 0.35, size: 0.07 };
  const mk = (w, ry, x, z) => { const m = wallPlane(w, H, wall, { ao }); m.position.set(x, H / 2, z); m.rotation.y = ry; m.receiveShadow = true; m.castShadow = true; g.add(m); return m; };
  mk(W, 0, 0, -D / 2); mk(W, Math.PI, 0, D / 2); mk(D, -Math.PI / 2, W / 2, 0);
  if (windowLeft) {
    // left wall in four pieces around a window opening
    const { z0, z1, y0, y1 } = windowLeft;
    const piece = (za, zb, ya, yb) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(zb - za, yb - ya), wall);
      m.position.set(-W / 2, (ya + yb) / 2, (za + zb) / 2); m.rotation.y = Math.PI / 2; m.receiveShadow = m.castShadow = true; g.add(m);
    };
    piece(-D / 2, D / 2, 0, y0); piece(-D / 2, D / 2, y1, H); piece(-D / 2, z0, y0, y1); piece(z1, D / 2, y0, y1);
  } else mk(D, Math.PI / 2, -W / 2, 0);
  // skirting boards
  const sk = skirting;
  put(g, rb(W, 0.09, 0.016, 0.004), sk, 0, 0.045, -D / 2 + 0.008, { cast: false });
  put(g, rb(0.016, 0.09, D, 0.004), sk, W / 2 - 0.008, 0.045, 0, { cast: false });
  put(g, rb(0.016, 0.09, D, 0.004), sk, -W / 2 + 0.008, 0.045, 0, { cast: false });
}

/* ------------------------------------------------------------------ */
/* shared furniture                                                     */
/* ------------------------------------------------------------------ */
function deskFrame(g, top, frame, style) {
  const { w, d, top: T, z } = DESK;
  put(g, rb(w, 0.036, d, 0.012, 4), top, 0, T - 0.018, z);
  if (style === 'zen') {
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      put(g, lathe([[0, 0], [0.018, 0], [0.024, T - 0.04], [0, T - 0.04]], 20), frame, sx * (w / 2 - 0.1), 0, z + sz * (d / 2 - 0.1), { rz: sx * 0.03, rx: -sz * 0.03 });
    }
    put(g, rb(w - 0.25, 0.06, 0.02, 0.008), frame, 0, T - 0.07, z - d / 2 + 0.1);
    return;
  }
  for (const sx of [1, -1]) {
    put(g, rb(0.075, T - 0.07, 0.05, 0.01), frame, sx * (w / 2 - 0.14), (T - 0.07) / 2 + 0.03, z - 0.05);
    put(g, rb(0.07, 0.03, d - 0.08, 0.01), frame, sx * (w / 2 - 0.14), 0.015, z);
    put(g, rb(0.06, 0.035, d - 0.12, 0.01), frame, sx * (w / 2 - 0.14), T - 0.055, z);
    shadowBlob(g, sx * (w / 2 - 0.14), 0, z, 0.25, d, 0.45);
  }
  put(g, rb(w - 0.34, 0.04, 0.05, 0.01), frame, 0, T - 0.06, z - 0.05);
  put(g, rb(1.0, 0.05, 0.12, 0.01), frame, -0.2, T - 0.11, z - d / 2 + 0.14); // cable tray
}

function curvedMonitor(g, { w = 0.82, h = 0.35, R = 1.6, x = 0, y = 1.07, z = -2.3, screen, shell: shellMat, stand }) {
  const arc = w / R;
  const grp = new THREE.Group(); grp.position.set(x, y, z + R);
  const sg = new THREE.CylinderGeometry(R, R, h, 64, 1, true, Math.PI - arc / 2, arc);
  const uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const scrMat = screen.clone(); scrMat.side = THREE.BackSide; scrMat.userData = { keep: true };
  const scr = put(grp, sg, scrMat, 0, 0, 0, { cast: false }); scr.name = 'screen';
  put(grp, new THREE.CylinderGeometry(R + 0.004, R + 0.004, h + 0.014, 64, 1, true, Math.PI - arc / 2 - 0.006, arc + 0.012), matte(0x0b0c0e, 0.4), 0, 0, 0).material.side = THREE.DoubleSide;
  put(grp, new THREE.CylinderGeometry(R + 0.03, R + 0.03, h * 0.9, 64, 1, true, Math.PI - arc / 2 + 0.01, arc - 0.02), shellMat, 0, -0.005, 0).material.side = THREE.DoubleSide;
  g.add(grp);
  // stand: neck + foot
  put(g, rb(0.06, y - DESK.top - 0.05, 0.03, 0.012), stand, x, (y + DESK.top) / 2 - 0.03, z - 0.06);
  put(g, rb(0.26, 0.012, 0.18, 0.006), stand, x, DESK.top + 0.006, z - 0.02);
  shadowBlob(g, x, DESK.top, z - 0.02, 0.4, 0.28, 0.5);
}

function flatMonitor(g, { w, h, x, y, z, ry = 0, screen, bezel = 0x0d0e10, stand }) {
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = ry;
  put(grp, rb(w + 0.014, h + 0.014, 0.02, 0.006), matte(bezel, 0.45), 0, 0, -0.012);
  const scr = put(grp, new THREE.PlaneGeometry(w, h), screen, 0, 0, 0.0005, { cast: false }); scr.name = 'screen';
  put(grp, rb(0.05, y - DESK.top - 0.02, 0.025, 0.01), stand, 0, -(y - DESK.top) / 2 + 0.01, -0.05);
  put(grp, rb(0.22, 0.012, 0.16, 0.006), stand, 0, -(y - DESK.top) + 0.006, -0.04);
  g.add(grp);
}

function keyboard(g, x, z, { base, cap, accent }) {
  const grp = new THREE.Group(); grp.position.set(x, DESK.top, z);
  put(grp, rb(0.36, 0.016, 0.125, 0.006), base, 0, 0.008, 0);
  const keyG = rb(0.0168, 0.008, 0.0168, 0.0025, 2);
  const keys = new THREE.InstancedMesh(keyG, cap, 80); keys.castShadow = true;
  const m = new THREE.Matrix4(); let k = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) {
    if (r === 4 && c > 3 && c < 11) continue;
    m.makeTranslation(-0.163 + c * 0.0233, 0.02 + r * 0.0005, 0.044 - r * 0.0225); keys.setMatrixAt(k++, m);
  }
  keys.count = k; grp.add(keys);
  put(grp, rb(0.16, 0.008, 0.0168, 0.0025), accent || cap, -0.005, 0.02, 0.044 - 4 * 0.0225 + 0.09 - 0.09);
  // mouse
  const mouse = put(grp, new THREE.SphereGeometry(0.03, 24, 16), base, 0.32, 0.012, 0.01); mouse.scale.set(0.6, 0.38, 1);
  shadowBlob(grp, 0, 0, 0, 0.46, 0.2, 0.45); shadowBlob(grp, 0.32, 0, 0.01, 0.07, 0.1, 0.5);
  g.add(grp);
}

function deskMat(g, mat) { put(g, rb(0.86, 0.004, 0.36, 0.002), mat, 0.07, DESK.top + 0.002, -1.84, { cast: false }); }

function buildPad(g, ringColor) {
  const { x, z } = ANCHORS.buildPad, T = DESK.top;
  put(g, lathe([[0, 0], [0.2, 0], [0.215, 0.006], [0.215, 0.016], [0.205, 0.022], [0, 0.022]], 72), brushed('#c4c7cc', 0.25), x, T, z);
  const ring = put(g, new THREE.TorusGeometry(0.208, 0.0028, 8, 96), emissive(ringColor, 2.2), x, T + 0.0215, z, { cast: false, rx: Math.PI / 2 });
  ring.name = 'padRing';
  shadowBlob(g, x, T, z, 0.55, 0.55, 0.55);
}

function shelves(g, mat, glow) {
  for (const y of ANCHORS.shelfY) {
    put(g, rb(1.82, 0.034, 0.26, 0.008), mat, 0, y - 0.001, BACK + 0.14);
    if (glow) put(g, rb(1.74, 0.005, 0.01, 0.002), emissive(glow, 1.6), 0, y - 0.02, BACK + 0.24, { cast: false });
  }
}

function architectLamp(g, x, z, metal, shadeMat, on, out) {
  const T = DESK.top;
  put(g, lathe([[0, 0], [0.075, 0], [0.078, 0.008], [0.07, 0.018], [0, 0.02]]), metal, x, T, z);
  const j1 = [x, T + 0.02, z], j2 = [x + 0.06, T + 0.34, z + 0.02], j3 = [x + 0.24, T + 0.52, z + 0.06];
  tube([j1, j2], 0.007, metal, g, 8); tube([j2, j3], 0.007, metal, g, 8);
  for (const j of [j2, j3]) put(g, new THREE.SphereGeometry(0.012, 12, 8), metal, ...j);
  const shade = new THREE.Group(); shade.position.set(...j3); shade.rotation.z = -2.2; g.add(shade);
  put(shade, lathe([[0.012, 0], [0.03, 0.02], [0.06, 0.09], [0.064, 0.095]], 40), shadeMat).material.side = THREE.DoubleSide;
  const bulb = put(shade, new THREE.SphereGeometry(0.02, 16, 12), on ? emissive(0xffe2b0, 4) : matte(0xdddddd, 0.3), 0, 0.06, 0, { cast: false });
  bulb.name = 'bulb';
  if (on) {
    const spot = new THREE.SpotLight(0xffd29a, 5, 3, 0.85, 0.7, 1.6);
    spot.position.set(j3[0] + 0.03, j3[1] - 0.03, j3[2]); spot.target.position.set(j3[0] + 0.25, T, j3[2] + 0.25);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0004;
    g.add(spot, spot.target); out.lamp = spot;
  }
}

function mug(g, x, z, color) {
  const T = DESK.top;
  const body = put(g, lathe([[0, 0.004], [0.034, 0], [0.037, 0.004], [0.038, 0.09], [0.034, 0.09], [0.033, 0.012], [0, 0.012]], 40), ceramic(color, 0.2), x, T, z);
  body.material.side = THREE.DoubleSide;
  put(g, new THREE.CircleGeometry(0.033, 32), new THREE.MeshPhysicalMaterial({ color: 0x2a160b, roughness: 0.15, clearcoat: 1 }), x, T + 0.075, z, { rx: -Math.PI / 2, cast: false });
  put(g, new THREE.TorusGeometry(0.022, 0.006, 10, 24, Math.PI * 1.1), ceramic(color, 0.2), x + 0.038, T + 0.048, z, { rz: -Math.PI / 2 - 0.15 });
  put(g, new THREE.CylinderGeometry(0.048, 0.048, 0.005, 32), matte(0xa07a52, 0.95), x, T + 0.0025, z, { cast: false });
  shadowBlob(g, x, T, z, 0.13, 0.13, 0.5);
}

function notebook(g, x, z, ry, cover) {
  const grp = new THREE.Group(); grp.position.set(x, DESK.top, z); grp.rotation.y = ry;
  put(grp, rb(0.15, 0.014, 0.21, 0.004), matte(0xf3efe6, 0.9), 0, 0.008, 0);
  put(grp, rb(0.152, 0.003, 0.212, 0.002), cover, 0, 0.016, 0);
  put(grp, rb(0.004, 0.0035, 0.2, 0.001), matte(0xb03a2e, 0.6), 0.04, 0.018, 0.0);
  const pen = put(grp, new THREE.CylinderGeometry(0.0045, 0.0045, 0.14, 12), matte(0x1d1f22, 0.3, 0.6), 0.1, 0.005, 0.02, { rx: Math.PI / 2, rz: 0.2 });
  void pen; shadowBlob(grp, 0, 0, 0, 0.22, 0.28, 0.4);
  g.add(grp);
}

function books(g, { x0, x1, y, z, depth = 0.22, seed = 3, palette, maxH = 0.3, lean = true }) {
  const r = rngFn(seed); let x = x0;
  while (x < x1 - 0.02) {
    const t = 0.022 + r() * 0.035, h = maxH * (0.72 + r() * 0.28), d = depth * (0.82 + r() * 0.18);
    if (x + t > x1) break;
    const col = palette[Math.floor(r() * palette.length)];
    const b = put(g, rb(t, h, d, 0.003), matte(col, 0.75 + r() * 0.2), x + t / 2, y + h / 2, z);
    if (r() < 0.15) put(g, rb(t + 0.001, 0.008, d + 0.001, 0.002), matte(0xd9c58f, 0.4, 0.6), x + t / 2, y + h * 0.8, z, { cast: false });
    void b; x += t + 0.002;
    if (lean && r() < 0.05) x += 0.04;
  }
}

function fiddleLeafFig(g, x, z, scale = 1, pot) {
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.scale.setScalar(scale);
  put(grp, lathe([[0, 0], [0.15, 0], [0.17, 0.02], [0.19, 0.36], [0.2, 0.38], [0.185, 0.385], [0.17, 0.36], [0, 0.36]]), pot);
  put(grp, new THREE.CircleGeometry(0.175, 32), matte(0x3a2a1e, 1), 0, 0.355, 0, { rx: -Math.PI / 2, cast: false });
  const trunk = matte(0x6b5440, 0.9);
  tube([[0, 0.35, 0], [0.02, 0.8, 0.01], [-0.02, 1.2, 0.03], [0.01, 1.55, 0]], 0.018, trunk, grp, 24);
  tube([[-0.02, 1.0, 0.03], [-0.15, 1.2, 0.05], [-0.22, 1.4, 0.08]], 0.011, trunk, grp, 16);
  tube([[0.01, 1.15, 0.02], [0.16, 1.3, -0.04], [0.22, 1.5, -0.06]], 0.011, trunk, grp, 16);
  const leafM = new THREE.MeshPhysicalMaterial({ color: 0x2f5e2c, roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide, sheen: 0.3 });
  const lg = leafGeo(0.24, 0.1, 0.35);
  const r = rngFn(17);
  const tips = [[0, 1.55, 0], [-0.22, 1.4, 0.08], [0.22, 1.5, -0.06]];
  for (const [tx, ty, tz] of tips) for (let i = 0; i < 12; i++) {
    const a = r() * Math.PI * 2, yy = ty - r() * 0.45;
    const l = put(grp, lg, leafM, tx + Math.cos(a) * 0.04, yy, tz + Math.sin(a) * 0.04);
    l.rotation.set(-0.6 - r() * 0.6, a, 0); l.scale.setScalar(0.8 + r() * 0.5);
  }
  shadowBlob(grp, 0, 0, 0, 0.7, 0.7, 0.55);
  g.add(grp);
}

function succulent(g, x, z, pot) {
  const T = DESK.top, grp = new THREE.Group(); grp.position.set(x, T, z);
  put(grp, lathe([[0, 0], [0.045, 0], [0.05, 0.07], [0.042, 0.072], [0, 0.07]], 6), pot);
  const m = new THREE.MeshPhysicalMaterial({ color: 0x7fa58a, roughness: 0.5, clearcoat: 0.3 });
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + ring * 0.4;
    const leaf = put(grp, new THREE.SphereGeometry(0.018 - ring * 0.004, 12, 8), m, Math.cos(a) * (0.026 - ring * 0.008), 0.08 + ring * 0.008, Math.sin(a) * (0.026 - ring * 0.008));
    leaf.scale.set(1, 0.5, 2); leaf.rotation.y = -a; leaf.rotation.x = 0.3 + ring * 0.3;
  }
  shadowBlob(grp, 0, 0, 0, 0.14, 0.14, 0.5);
  g.add(grp);
}

function officeChair(g, { seat, frame, accent }) {
  const grp = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = put(grp, rb(0.3, 0.025, 0.045, 0.01), frame, Math.cos(a) * 0.15, 0.075, -Math.sin(a) * 0.15); leg.rotation.y = a;
    const caster = put(grp, new THREE.CylinderGeometry(0.025, 0.025, 0.03, 16), matte(0x111111, 0.5), Math.cos(a) * 0.3, 0.025, -Math.sin(a) * 0.3, { rx: Math.PI / 2 }); caster.rotation.z = a;
  }
  put(grp, new THREE.CylinderGeometry(0.022, 0.03, 0.3, 16), brushed('#9a9da2', 0.2), 0, 0.24, 0);
  put(grp, rb(0.52, 0.085, 0.5, 0.04, 4), seat, 0, 0.45, 0);
  const back = put(grp, bend(rb(0.46, 0.6, 0.045, 0.02, 4), 0.35), seat, 0, 0.86, 0.25, { rx: -0.12 });
  void back;
  put(grp, rb(0.06, 0.3, 0.04, 0.015), frame, 0, 0.6, 0.27, { rx: -0.2 });
  put(grp, bend(rb(0.28, 0.1, 0.04, 0.02), 0.5), accent || seat, 0, 1.22, 0.3, { rx: -0.15 });
  for (const s of [1, -1]) {
    put(grp, rb(0.035, 0.2, 0.04, 0.012), frame, s * 0.25, 0.58, 0.02);
    put(grp, rb(0.07, 0.025, 0.24, 0.012), matte(0x1b1c1f, 0.8), s * 0.25, 0.69, 0.0);
  }
  shadowBlob(grp, 0, 0, 0, 0.9, 0.9, 0.55);
  grp.position.set(-0.4, 0, -1.28); grp.rotation.y = -0.45;
  g.add(grp);
}

function window_(g, { z0, z1, y0, y1, night, frame }) {
  const x = -ROOM.W / 2, cz = (z0 + z1) / 2, cy = (y0 + y1) / 2, w = z1 - z0, h = y1 - y0;
  const f = frame;
  // reveal (wall thickness) + sill
  put(g, rb(0.18, 0.03, w + 0.04, 0.006), f, x + 0.04, y0 - 0.015, cz);
  put(g, rb(0.16, 0.02, w, 0.004), f, x - 0.06, y1 + 0.01, cz);
  for (const zz of [z0, z1]) put(g, rb(0.16, h, 0.02, 0.004), f, x - 0.06, cy, zz);
  // frame + mullions
  const t = 0.04;
  put(g, rb(0.05, t, w, 0.006), f, x - 0.02, y1 - t / 2, cz); put(g, rb(0.05, t, w, 0.006), f, x - 0.02, y0 + t / 2, cz);
  put(g, rb(0.05, h, t, 0.006), f, x - 0.02, cy, z0 + t / 2); put(g, rb(0.05, h, t, 0.006), f, x - 0.02, cy, z1 - t / 2);
  put(g, rb(0.04, h, 0.03, 0.005), f, x - 0.02, cy, cz); put(g, rb(0.04, 0.03, w, 0.005), f, x - 0.02, y0 + h * 0.62, cz);
  // faint reflective glass
  put(g, new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.08, clearcoat: 1 }), x - 0.03, cy, cz, { ry: Math.PI / 2, cast: false, receive: false });
  // view outside
  const sky = canvasTex(1024, 512, (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H);
    if (night) { gr.addColorStop(0, '#0b1324'); gr.addColorStop(0.65, '#1d2a44'); gr.addColorStop(1, '#2b2f3d'); }
    else { gr.addColorStop(0, '#8fbfe8'); gr.addColorStop(0.6, '#cfe3f2'); gr.addColorStop(1, '#f2ead9'); }
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    const r = rngFn(5);
    if (night) for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.7})`; c.fillRect(r() * W, r() * H * 0.55, 1.5, 1.5); }
    // distant skyline
    for (let layer = 0; layer < 3; layer++) {
      c.fillStyle = night ? ['#1a2236', '#141a2a', '#0d111c'][layer] : ['#b7c6cf', '#9fb0b8', '#7d8f93'][layer];
      let xx = 0; while (xx < W) {
        const bw = 20 + r() * 60, bh = (60 + r() * 140) * (1 + layer * 0.35);
        c.fillRect(xx, H * 0.78 - bh + layer * 30, bw, bh + 200);
        if (night && layer === 2) for (let k = 0; k < 6; k++) { if (r() < 0.5) { c.fillStyle = 'rgba(255,214,140,.85)'; c.fillRect(xx + 4 + r() * (bw - 8), H * 0.78 - bh + layer * 30 + 6 + r() * bh * 0.8, 3, 4); c.fillStyle = '#0d111c'; } }
        xx += bw + 2;
      }
    }
    // treetops in the foreground
    c.fillStyle = night ? '#070a10' : '#4f6b45';
    for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(r() * W, H * 0.95 + r() * 40, 40 + r() * 60, 0, Math.PI * 2); c.fill(); }
  });
  put(g, new THREE.PlaneGeometry(9, 4.5), new THREE.MeshBasicMaterial({ map: sky, toneMapped: true }), x - 3.2, 1.7, cz, { ry: Math.PI / 2, cast: false, receive: false });
  // sheer curtains
  const curtainM = new THREE.MeshStandardMaterial({ color: night ? 0xc8c2b6 : 0xf6f1e8, roughness: 1, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
  const curtains = [];
  for (const [zz, s] of [[z0 - 0.18, 1], [z1 + 0.18, -1]]) {
    const geo = new THREE.PlaneGeometry(0.5, ROOM.H - 0.15, 24, 1);
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 40) * 0.025);
    geo.computeVertexNormals(); geo.userData.base = Float32Array.from(p.array);
    const c = put(g, geo, curtainM, x + 0.09, (ROOM.H - 0.15) / 2, zz, { ry: Math.PI / 2, cast: false }); c.userData.s = s; curtains.push(c);
  }
  put(g, new THREE.CylinderGeometry(0.01, 0.01, w + 1.2, 12), matte(0x2b2b2b, 0.4, 0.7), x + 0.09, ROOM.H - 0.06, cz, { rx: Math.PI / 2 });
  return curtains;
}

function framedPrint(g, { x, y, z, ry = 0, w = 0.6, h = 0.8, draw, frame = 0x1b1b1b, mat = '#f4f1ea' }) {
  const tex = canvasTex(600, 800, (c, W, H) => { c.fillStyle = mat; c.fillRect(0, 0, W, H); draw(c, W, H); });
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = ry;
  put(grp, rb(w + 0.04, h + 0.04, 0.025, 0.004), matte(frame, 0.5), 0, 0, 0);
  put(grp, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }), 0, 0, 0.0135, { cast: false });
  put(grp, new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, roughness: 0.02, clearcoat: 1 }), 0, 0, 0.015, { cast: false });
  g.add(grp);
}

/* ------------------------------------------------------------------ */
/* rooms                                                               */
/* ------------------------------------------------------------------ */
function workRoom(g, screenMat, update, night, out) {
  const oak = wood({ light: '#b98f66', dark: '#80593a', seed: 4, coat: 0.3 });
  const oakFloor = wood({ light: '#a88462', dark: '#735538', planks: 8, repeat: [2.2, 2.2], seed: 8, coat: 0.15 });
  const steel = matte(0x1c1d20, 0.45, 0.6);
  const win = { z0: -1.75, z1: -0.05, y0: 0.85, y1: 2.4 };
  shell(g, { wall: plaster('#ece7de'), floor: oakFloor, ceil: 0xf4f1ec, skirting: matte(0xf2efe9, 0.6), windowLeft: win });
  const curtains = window_(g, { ...win, night, frame: matte(0xf3f1ec, 0.55) });

  // oak slat panel behind the desk
  const felt = matte(0x2b2a28, 1);
  put(g, new THREE.PlaneGeometry(2.25, ROOM.H), felt, 0, ROOM.H / 2, BACK + 0.004, { cast: false });
  const slatG = rb(0.03, ROOM.H - 0.1, 0.022, 0.004, 2);
  const slats = new THREE.InstancedMesh(slatG, oak, 41); slats.castShadow = slats.receiveShadow = true;
  const m = new THREE.Matrix4();
  for (let i = 0; i < 41; i++) { m.makeTranslation(-1.1 + i * 0.055, ROOM.H / 2 - 0.02, BACK + 0.016); slats.setMatrixAt(i, m); }
  g.add(slats);

  const rugM = rugMat('#8b8478', { pattern: 'border', accent: '#5b544b', seed: 2 });
  put(g, rb(2.5, 0.012, 1.7, 0.004), rugM, 0.1, 0.006, -1.15, { cast: false });

  deskFrame(g, oak, steel, 'work');
  curvedMonitor(g, { screen: screenMat, shell: matte(0x1a1b1e, 0.5), stand: brushed('#b8bcc2') });
  keyboard(g, -0.05, -1.86, { base: brushed('#c9ccd1', 0.28), cap: matte(0xe9e7e2, 0.55), accent: matte(0xd6542f, 0.5) });
  deskMat(g, fabric('#3d4046', { repeat: [8, 4] }));
  buildPad(g, 0xbfe4ff);
  shelves(g, oak, night ? 0xffc98a : null);
  architectLamp(g, -0.86, -2.3, matte(0x1e1f22, 0.4, 0.6), matte(0xe9e4da, 0.5), true, out);
  mug(g, 0.3, -2.17, 0xe8e2d6);
  notebook(g, -0.45, -1.8, 0.25, fabric('#2f4f46', { repeat: [3, 3] }));
  succulent(g, -0.27, -2.27, concrete('#a7a39c', { repeat: [1, 1] }));
  officeChair(g, { seat: fabric('#35383d'), frame: matte(0x17181a, 0.4, 0.5), accent: fabric('#35383d') });

  // bookcase on the right wall
  const bx = ROOM.W / 2 - 0.19, bz = -0.55;
  const grp = new THREE.Group(); g.add(grp);
  put(grp, rb(0.36, 2.1, 0.02, 0.004), oak, bx, 1.05, bz - 0.61); put(grp, rb(0.36, 2.1, 0.02, 0.004), oak, bx, 1.05, bz + 0.61);
  put(grp, rb(0.02, 2.1, 1.24, 0.004), oak, bx + 0.17, 1.05, bz);
  for (let r = 0; r < 5; r++) put(grp, rb(0.36, 0.025, 1.22, 0.004), oak, bx, 0.05 + r * 0.5, bz);
  const pal = [0x8a2f28, 0x2e4a6b, 0xc9a45c, 0x3f5c48, 0xe6dfd1, 0x2a2a2a, 0x7a5a8a, 0xb36a3c, 0xd8cfc0];
  for (let r = 0; r < 4; r++) {
    const shelfY = 0.0625 + r * 0.5;
    const grpB = new THREE.Group(); grpB.rotation.y = -Math.PI / 2; grpB.position.set(bx, 0, bz); grp.add(grpB);
    books(grpB, { x0: -0.58, x1: r === 1 ? 0.15 : 0.58, y: shelfY, z: 0, depth: 0.26, seed: 7 + r, palette: pal, maxH: 0.34 - r * 0.02 });
    if (r === 1) put(grpB, lathe([[0, 0], [0.05, 0], [0.07, 0.08], [0.04, 0.2], [0.025, 0.24], [0, 0.24]]), ceramic(0x1f3a5a, 0.3), 0.38, shelfY, 0);
  }
  fiddleLeafFig(g, -2.4, -2.1, 1.05, ceramic(0xe7e1d6, 0.4));
  framedPrint(g, {
    x: ROOM.W / 2 - 0.015, y: 1.6, z: 1.15, ry: -Math.PI / 2, w: 0.7, h: 0.95, draw: (c, W, H) => {
      c.fillStyle = '#d1462f'; c.beginPath(); c.arc(W * 0.42, H * 0.38, 150, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#1b2a3a'; c.fillRect(W * 0.12, H * 0.58, W * 0.76, H * 0.06);
      c.fillStyle = '#c9a45c'; c.fillRect(W * 0.12, H * 0.68, W * 0.5, H * 0.03);
      c.fillStyle = '#1b1b1b'; c.font = 'italic 34px serif'; c.fillText('Small steps.', W * 0.12, H * 0.86);
    },
  });

  // linear pendant over the desk
  put(g, rb(1.2, 0.035, 0.05, 0.012), matte(0x1d1e20, 0.4, 0.6), 0, 2.25, -1.95);
  put(g, rb(1.16, 0.004, 0.03, 0.001), emissive(0xfff1dc, night ? 2.5 : 0.6), 0, 2.231, -1.95, { cast: false });
  for (const s of [1, -1]) put(g, new THREE.CylinderGeometry(0.002, 0.002, 0.75, 6), matte(0x222222), s * 0.5, 2.62, -1.95);
  const pendant = new THREE.SpotLight(0xfff0d8, night ? 9 : 2, 4, 1.1, 0.9, 1.4); pendant.position.set(0, 2.2, -1.95); pendant.target.position.set(0, 0.7, -1.9); g.add(pendant, pendant.target);

  // light
  if (!night) {
    const sun = new THREE.DirectionalLight(0xfff0d6, 2.4);
    sun.position.set(-6.5, 4.6, -0.2); sun.target.position.set(0.4, 0.6, -1.6);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 16 });
    g.add(sun, sun.target);
    const skyFill = new THREE.PointLight(0xdce9ff, 6, 6, 1.4); skyFill.position.set(-2.5, 1.7, -0.9); g.add(skyFill);
    const bounce = new THREE.PointLight(0xfff2e2, 4, 6, 1.2); bounce.position.set(0.6, 2.4, -0.4); g.add(bounce);
    g.add(new THREE.HemisphereLight(0xf6f2ea, 0x8a7360, 1.1));
  } else {
    g.add(new THREE.HemisphereLight(0x6f7fa0, 0x2a2018, 0.18));
    const moon = new THREE.DirectionalLight(0x8fa6d6, 0.35); moon.position.set(-6, 3, -1); g.add(moon);
    const cove = new THREE.PointLight(0xffc78a, 3, 5, 1.6); cove.position.set(2.2, 2.4, 0.5); g.add(cove);
  }
  update.push((t) => {
    for (const c of curtains) {
      const p = c.geometry.attributes.position, base = c.geometry.userData.base;
      for (let i = 0; i < p.count; i++) { const yy = base[i * 3 + 1]; p.setZ(i, base[i * 3 + 2] + Math.sin(t * 0.8 + base[i * 3] * 8 + yy * 1.5) * 0.012 * (1.5 - yy / 2)); }
      p.needsUpdate = true;
    }
  });
}

function gamingRoom(g, screenMat, update, night, out) {
  shell(g, { wall: plaster('#2a2b31', { strength: 0.8 }), floor: concrete('#3d3f44', { repeat: [3, 3], rough: 0.22 }), ceil: 0x1b1c20, skirting: matte(0x16171a, 0.6) });
  const top = new THREE.MeshPhysicalMaterial({ color: 0x141518, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  deskFrame(g, top, matte(0x0d0e10, 0.4, 0.6), 'work');
  const strips = [];
  const strip = (geo, x, y, z, opts) => { const m = emissive(0xff2bd6, 2.4); put(g, geo, m, x, y, z, { cast: false, ...opts }); strips.push(m); };
  strip(rb(DESK.w - 0.1, 0.008, 0.008, 0.002), 0, DESK.top - 0.04, DESK.z + DESK.d / 2 - 0.02);
  strip(rb(2.4, 0.01, 0.01, 0.003), 0, 0.92, BACK + 0.02);
  strip(rb(ROOM.W - 0.1, 0.012, 0.012, 0.003), 0, ROOM.H - 0.04, BACK + 0.02);
  strip(rb(0.012, 0.012, ROOM.D - 0.1, 0.003), -ROOM.W / 2 + 0.02, ROOM.H - 0.04, 0);
  strip(rb(0.012, 0.012, ROOM.D - 0.1, 0.003), ROOM.W / 2 - 0.02, ROOM.H - 0.04, 0);

  // hexagon acoustic panels
  const hexG = new THREE.CylinderGeometry(0.15, 0.15, 0.04, 6); hexG.rotateX(Math.PI / 2); hexG.rotateZ(Math.PI / 6);
  const hexA = fabric('#3b3d46', { repeat: [2, 2] }), hexB = fabric('#5a2a4f', { repeat: [2, 2] });
  const cells = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2], [3, 2], [2, 3], [0, 2]];
  for (const [cx, cy] of cells) {
    const hx = 1.35 + cx * 0.27 + (cy % 2) * 0.135, hy = 1.25 + cy * 0.235;
    if (hx > ROOM.W / 2 - 0.2) continue;
    put(g, hexG, (cx + cy) % 3 === 0 ? hexB : hexA, hx, hy, BACK + 0.022);
  }
  for (const [cx, cy] of cells.slice(0, 7)) put(g, hexG, (cx * cy) % 2 ? hexB : hexA, -1.35 - cx * 0.27 - (cy % 2) * 0.135, 1.3 + cy * 0.235, BACK + 0.022);

  // monitors: curved centre + two angled side panels with game art
  curvedMonitor(g, { w: 0.72, h: 0.31, R: 1.2, y: 1.06, screen: screenMat, shell: matte(0x101114, 0.4), stand: matte(0x1a1b1e, 0.3, 0.7) });
  const art = (hue) => new THREE.MeshBasicMaterial({ map: canvasTex(512, 300, (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `hsl(${hue},70%,18%)`); gr.addColorStop(0.6, `hsl(${hue + 40},80%,45%)`); gr.addColorStop(1, '#0a0a12'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffd36b'; c.beginPath(); c.arc(W / 2, H * 0.62, 70, Math.PI, 0); c.fill();
    c.strokeStyle = `hsla(${hue + 160},100%,70%,.8)`; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, H * 0.66 + i * i * 1.4); c.lineTo(W, H * 0.66 + i * i * 1.4); c.stroke(); }
    for (let i = -10; i <= 10; i++) { c.beginPath(); c.moveTo(W / 2, H * 0.66); c.lineTo(W / 2 + i * 60, H); c.stroke(); }
  }), toneMapped: false });
  flatMonitor(g, { w: 0.5, h: 0.29, x: -0.66, y: 1.04, z: -2.17, ry: 0.5, screen: art(260), stand: matte(0x1a1b1e, 0.3, 0.7) });
  flatMonitor(g, { w: 0.5, h: 0.29, x: 0.66, y: 1.04, z: -2.17, ry: -0.5, screen: art(190), stand: matte(0x1a1b1e, 0.3, 0.7) });
  keyboard(g, -0.05, -1.84, { base: matte(0x111214, 0.4, 0.4), cap: matte(0x1d1e22, 0.5), accent: matte(0xff2bd6, 0.4) });
  put(g, rb(0.95, 0.004, 0.4, 0.002), fabric('#0e0f12', { repeat: [10, 5] }), 0.05, DESK.top + 0.002, -1.84, { cast: false });
  buildPad(g, 0x7a5cff);
  shelves(g, matte(0x141518, 0.4, 0.5), 0x7a5cff);

  // PC tower: glass side, RGB fans, glowing GPU
  const pc = new THREE.Group(); pc.position.set(1.32, 0, -2.08); g.add(pc);
  put(pc, rb(0.24, 0.52, 0.5, 0.012), matte(0x0c0d0f, 0.35, 0.6), 0, 0.27, 0);
  put(pc, new THREE.PlaneGeometry(0.46, 0.46), new THREE.MeshPhysicalMaterial({ color: 0x223, transparent: true, opacity: 0.25, roughness: 0.02, clearcoat: 1 }), -0.121, 0.27, 0, { ry: -Math.PI / 2, cast: false });
  put(pc, rb(0.005, 0.42, 0.4, 0.002), matte(0x121316, 0.6), 0.09, 0.27, 0, { cast: false });
  const gpu = put(pc, rb(0.05, 0.06, 0.32, 0.008), matte(0x1b1c20, 0.4, 0.6), -0.01, 0.2, 0.0);
  void gpu;
  const fanMats = [];
  for (let i = 0; i < 3; i++) { const fm = emissive(0x338ced, 2.5); put(pc, new THREE.TorusGeometry(0.055, 0.007, 8, 32), fm, -0.06, 0.12 + i * 0.13, 0.22, { ry: Math.PI / 2, cast: false }); fanMats.push(fm); }
  const gpuStrip = emissive(0xff2bd6, 2); put(pc, rb(0.004, 0.012, 0.3, 0.002), gpuStrip, -0.04, 0.235, 0, { cast: false }); fanMats.push(gpuStrip);
  shadowBlob(g, 1.32, 0, -2.08, 0.5, 0.7, 0.6);

  // headset on a stand
  const hs = matte(0x111214, 0.4, 0.5);
  put(g, new THREE.CylinderGeometry(0.05, 0.06, 0.012, 24), hs, -0.88, DESK.top + 0.006, -2.22);
  put(g, new THREE.CylinderGeometry(0.008, 0.008, 0.28, 10), hs, -0.88, DESK.top + 0.14, -2.22);
  put(g, new THREE.TorusGeometry(0.085, 0.014, 10, 28, Math.PI), fabric('#1c1d21'), -0.88, DESK.top + 0.2, -2.22, { ry: Math.PI / 2 });
  for (const s of [1, -1]) put(g, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 24), matte(0x1a1b1f, 0.6), -0.88, DESK.top + 0.13, -2.22 + s * 0.085, { rx: Math.PI / 2 });

  // racing chair
  const red = fabric('#8f1b2a'), blk = fabric('#16171a');
  const ch = new THREE.Group(); ch.position.set(-0.4, 0, -1.25); ch.rotation.y = -0.45; g.add(ch);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const leg = put(ch, rb(0.3, 0.03, 0.05, 0.012), matte(0x111111, 0.4, 0.6), Math.cos(a) * 0.15, 0.07, -Math.sin(a) * 0.15); leg.rotation.y = a; }
  put(ch, new THREE.CylinderGeometry(0.024, 0.032, 0.3, 16), brushed('#555'), 0, 0.24, 0);
  put(ch, rb(0.52, 0.1, 0.5, 0.04, 4), blk, 0, 0.46, 0);
  for (const s of [1, -1]) put(ch, rb(0.09, 0.12, 0.48, 0.04), red, s * 0.24, 0.5, 0);
  put(ch, bend(rb(0.5, 0.82, 0.08, 0.04, 4), 0.6), blk, 0, 0.94, 0.26, { rx: -0.14 });
  for (const s of [1, -1]) put(ch, rb(0.09, 0.7, 0.12, 0.04), red, s * 0.22, 0.92, 0.25, { rx: -0.14, rz: s * 0.05 });
  put(ch, rb(0.2, 0.1, 0.06, 0.03), red, 0, 1.24, 0.3, { rx: -0.14 });
  shadowBlob(ch, 0, 0, 0, 0.9, 0.9, 0.6);

  // RGB floor lamp in the corner + neon wave on the left wall
  const stick = emissive(0x00e5ff, 3); put(g, new THREE.CylinderGeometry(0.012, 0.012, 1.7, 12), stick, -2.75, 0.9, -2.3, { cast: false }); strips.push(stick);
  put(g, new THREE.CylinderGeometry(0.08, 0.09, 0.02, 24), matte(0x111111), -2.75, 0.01, -2.3);
  const cornerLight = new THREE.PointLight(0x00e5ff, 4, 3.5, 1.6); cornerLight.position.set(-2.6, 1.2, -2.2); g.add(cornerLight);
  const wave = []; for (let i = 0; i <= 40; i++) wave.push([-ROOM.W / 2 + 0.03, 1.6 + Math.sin(i * 0.5) * 0.14 * Math.sin(i * 0.08), -1.9 + i * 0.045]);
  const neonM = emissive(0xff3df2, 3); tube(wave, 0.011, neonM, g, 200).castShadow = false;
  const neonL = new THREE.PointLight(0xff3df2, 3, 3, 1.8); neonL.position.set(-2.6, 1.6, -1.0); g.add(neonL);
  framedPrint(g, { x: ROOM.W / 2 - 0.015, y: 1.6, z: -0.5, ry: -Math.PI / 2, w: 0.6, h: 0.85, frame: 0x0b0b0b, mat: '#120c24', draw: (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1a0f3a'); gr.addColorStop(1, '#ff3d8b'); c.fillStyle = gr; c.fillRect(30, 30, W - 60, H - 60);
    c.fillStyle = '#ffd36b'; c.beginPath(); c.arc(W / 2, H * 0.55, 150, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1a0f3a'; for (let i = 0; i < 8; i++) c.fillRect(30, H * 0.55 + i * 18, W - 60, 6 + i);
    c.fillStyle = '#fff'; c.font = 'bold 50px monospace'; c.fillText('PLAYER ONE', 80, H - 80);
  } });

  g.add(new THREE.HemisphereLight(0x5a4f8a, 0x0e0e14, 0.35));
  const key = new THREE.DirectionalLight(0xbdb2ff, 0.7); key.position.set(1.5, 3, 1.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5 }); g.add(key);
  const back = new THREE.PointLight(0xff2bd6, 4, 3, 1.5); back.position.set(0, 1.0, -2.35); g.add(back);
  const deskGlow = new THREE.PointLight(0x7a5cff, 2, 2.2, 1.5); deskGlow.position.set(0, 1.25, -1.55); g.add(deskGlow);
  update.push((t) => {
    strips.forEach((m, i) => m.emissive.setHSL(((t * 0.05) + i * 0.03) % 1, 1, 0.55));
    fanMats.forEach((m, i) => m.emissive.setHSL(((t * 0.09) + i * 0.12) % 1, 1, 0.55));
    back.color.setHSL((t * 0.05) % 1, 1, 0.6);
    cornerLight.color.setHSL((t * 0.05 + 0.5) % 1, 1, 0.6);
  });
  void out; void night;
}

function zenRoom(g, screenMat, update, night, out) {
  const ash = wood({ light: '#e2cfb2', dark: '#b89a74', seed: 12, coat: 0.15 });
  const ashFloor = wood({ light: '#dcc6a6', dark: '#ad8f69', planks: 7, repeat: [2, 2], seed: 14, coat: 0.05 });
  shell(g, { wall: plaster('#e6dfd2', { strength: 2.2, seed: 9 }), floor: ashFloor, ceil: 0xf7f4ee, skirting: matte(0xe6dfd2, 0.8) });
  put(g, new THREE.CircleGeometry(1.25, 64), rugMat('#cdbfa6', { seed: 6 }), 0.05, 0.006, -1.2, { rx: -Math.PI / 2, cast: false });
  deskFrame(g, ash, ash, 'zen');
  flatMonitor(g, { w: 0.6, h: 0.34, x: 0, y: 1.07, z: -2.32, screen: screenMat, bezel: 0xe9e7e2, stand: matte(0xe2dfd8, 0.5) });
  keyboard(g, -0.05, -1.86, { base: matte(0xe9e6df, 0.6), cap: matte(0xf5f3ee, 0.6), accent: matte(0xc8b08a, 0.6) });
  deskMat(g, fabric('#cbbfa9', { repeat: [6, 3] }));
  buildPad(g, 0xffe6c2);
  shelves(g, ash, null);
  notebook(g, -0.5, -1.82, 0.15, fabric('#b8a58a'));
  mug(g, 0.32, -2.15, 0x9aa39a);

  // shoji screen window on the right wall (diffused daylight)
  const sx = ROOM.W / 2 - 0.02, sz = -0.6;
  put(g, new THREE.PlaneGeometry(1.5, 1.7), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: night ? 0x2a3550 : 0xfff6e6, emissiveIntensity: night ? 0.5 : 1.25 }), sx, 1.45, sz, { ry: -Math.PI / 2, cast: false });
  const lattice = matte(0x7a5c3e, 0.7);
  for (let i = 0; i <= 6; i++) put(g, rb(0.025, 1.72, 0.02, 0.003), lattice, sx - 0.02, 1.45, sz - 0.75 + i * 0.25);
  for (let j = 0; j <= 7; j++) put(g, rb(0.022, 0.02, 1.52, 0.003), lattice, sx - 0.02, 0.6 + j * 0.243, sz);
  const day = new THREE.RectAreaLight ? null : null; void day;
  const shojiLight = new THREE.PointLight(night ? 0x8090c0 : 0xfff2dc, night ? 1 : 6, 5, 1.3); shojiLight.position.set(sx - 0.4, 1.5, sz); g.add(shojiLight);

  // paper lantern pendant
  const ribs = []; for (let i = 0; i <= 24; i++) { const t = i / 24; const r = Math.sin(t * Math.PI) * 0.22 + 0.04; ribs.push([r * (1 + (i % 2) * 0.03), t * 0.42]); }
  const lantern = put(g, lathe(ribs, 48), new THREE.MeshStandardMaterial({ color: 0xf6efe0, emissive: 0xffd9a0, emissiveIntensity: night ? 1.6 : 0.7, roughness: 1, side: THREE.DoubleSide }), -0.55, 1.95, -1.6, { cast: false });
  lantern.name = 'lantern';
  put(g, new THREE.CylinderGeometry(0.003, 0.003, 0.65, 6), matte(0x222), -0.55, 2.68, -1.6);
  const lampL = new THREE.PointLight(0xffd2a0, night ? 7 : 2.5, 5, 1.4); lampL.position.set(-0.55, 2.15, -1.6); lampL.castShadow = true; lampL.shadow.mapSize.set(1024, 1024); lampL.shadow.bias = -0.002; g.add(lampL);

  // olive tree in a clay pot
  const tree = new THREE.Group(); tree.position.set(-2.35, 0, -2.0); g.add(tree);
  put(tree, lathe([[0, 0], [0.18, 0], [0.24, 0.32], [0.22, 0.34], [0, 0.33]]), matte(0xb06a45, 0.85));
  const bark = matte(0x6f6354, 0.95);
  tube([[0, 0.3, 0], [0.04, 0.8, 0.02], [-0.05, 1.2, 0], [0, 1.6, 0.05]], 0.03, bark, tree, 30);
  tube([[0.03, 0.9, 0.02], [0.25, 1.25, 0.05], [0.3, 1.5, 0.1]], 0.015, bark, tree, 16);
  tube([[-0.04, 1.1, 0.0], [-0.3, 1.35, -0.05], [-0.36, 1.55, -0.02]], 0.015, bark, tree, 16);
  const oliveLeaf = new THREE.MeshPhysicalMaterial({ color: 0x75825a, roughness: 0.6, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color(0xb8c0a0) });
  const leafG = leafGeo(0.07, 0.012, 0.1);
  const lr = rngFn(31);
  const leaves = new THREE.InstancedMesh(leafG, oliveLeaf, 700); leaves.castShadow = true;
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 700; i++) {
    const c = [[0, 1.65, 0.05], [0.3, 1.52, 0.1], [-0.36, 1.57, -0.02]][i % 3];
    const v = new THREE.Vector3((lr() - 0.5) * 0.55, (lr() - 0.4) * 0.45, (lr() - 0.5) * 0.55);
    e.set(lr() * 6, lr() * 6, lr() * 6); q.setFromEuler(e);
    mm.compose(new THREE.Vector3(c[0] + v.x, c[1] + v.y, c[2] + v.z), q, new THREE.Vector3(1, 1, 1));
    leaves.setMatrixAt(i, mm);
  }
  tree.add(leaves);
  shadowBlob(tree, 0, 0, 0, 0.8, 0.8, 0.5);

  // low bench with vases + dried stems
  const bench = new THREE.Group(); bench.position.set(-ROOM.W / 2 + 0.3, 0, 0.7); g.add(bench);
  put(bench, rb(0.4, 0.05, 1.5, 0.01), ash, 0, 0.42, 0);
  for (const z of [-0.6, 0.6]) put(bench, rb(0.36, 0.4, 0.05, 0.01), ash, 0, 0.2, z);
  put(bench, rb(0.36, 0.08, 0.6, 0.04, 4), fabric('#d8cdb8'), 0, 0.485, -0.3);
  put(bench, lathe([[0, 0], [0.06, 0], [0.09, 0.1], [0.06, 0.22], [0.03, 0.3], [0.035, 0.32], [0, 0.32]]), ceramic(0x2f2d2a, 0.6), 0, 0.445, 0.35);
  put(bench, lathe([[0, 0], [0.07, 0], [0.08, 0.06], [0.05, 0.14], [0, 0.14]]), ceramic(0xe8e1d4, 0.5), 0, 0.445, 0.55);
  const stem = matte(0xc9b38f, 0.9);
  for (let i = 0; i < 7; i++) { const a = i * 0.9; tube([[0, 0.75, 0.35], [Math.cos(a) * 0.08, 1.05, 0.35 + Math.sin(a) * 0.08], [Math.cos(a) * 0.16, 1.3, 0.35 + Math.sin(a) * 0.16]], 0.004, stem, bench, 12); put(bench, new THREE.SphereGeometry(0.035, 10, 8), matte(0xe8dcc2, 1), Math.cos(a) * 0.16, 1.32, 0.35 + Math.sin(a) * 0.16).scale.set(0.6, 1.6, 0.6); }

  // wooden chair
  const ch = new THREE.Group(); ch.position.set(-0.35, 0, -1.3); ch.rotation.y = -0.4; g.add(ch);
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) put(ch, lathe([[0, 0], [0.016, 0], [0.02, 0.44], [0, 0.44]], 12), ash, x, 0, z);
  put(ch, rb(0.48, 0.03, 0.46, 0.012), fabric('#cbbfa9'), 0, 0.46, 0);
  put(ch, new THREE.TorusGeometry(0.24, 0.016, 10, 40, Math.PI), ash, 0, 0.7, 0.18, { rx: -0.1 });
  put(ch, rb(0.03, 0.26, 0.02, 0.008), ash, 0, 0.59, 0.21);
  shadowBlob(ch, 0, 0, 0, 0.7, 0.7, 0.5);

  framedPrint(g, { x: 1.55, y: 1.6, z: BACK + 0.015, w: 0.55, h: 0.7, frame: 0xd8c3a0, mat: '#f2ede2', draw: (c, W, H) => {
    c.strokeStyle = '#2a2622'; c.lineCap = 'round';
    for (let i = 0; i < 60; i++) { c.lineWidth = 22 - i * 0.3; c.globalAlpha = 0.85; c.beginPath(); c.arc(W / 2, H * 0.45, 160, -0.6 + i * 0.09, -0.5 + i * 0.09); c.stroke(); }
  } });

  g.add(new THREE.HemisphereLight(0xfffaf2, 0xbfae95, night ? 0.25 : 0.9));
  if (!night) {
    const sun = new THREE.DirectionalLight(0xfff3e2, 1.4); sun.position.set(4, 3.5, -0.4); sun.target.position.set(0, 0.5, -1.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); g.add(sun, sun.target);
  }
  update.push((t) => { lantern.rotation.y = Math.sin(t * 0.3) * 0.05; });
  void out;
}

/** Evening from 18:00 to 06:00 unless forced. */
export function isNight(mode = 'auto') {
  if (mode === 'day') return false;
  if (mode === 'night') return true;
  const h = new Date().getHours();
  return h >= 18 || h < 6;
}

export function buildRoom(id, screenMat, { night = false } = {}) {
  const group = new THREE.Group();
  const update = [];
  const out = {};
  ({ work: workRoom, gaming: gamingRoom, zen: zenRoom }[id] || workRoom)(group, screenMat, update, night, out);
  return { group, update: (t) => update.forEach((f) => f(t)), night };
}
