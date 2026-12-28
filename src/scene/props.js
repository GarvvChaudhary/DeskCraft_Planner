import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { matte, brushed, fabric, ceramic } from './materials.js';
import { contactShadow } from './cars.js';

/*
 * Detailed props shared by the rooms: an ergonomic task chair, a fiddle-leaf
 * fig and an echeveria. Each builder returns a Group with its origin on the
 * floor (or desk) at the prop's centre, facing -z, sized in metres.
 */

const rb = (w, h, d, r = 0.008, seg = 4) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const rngFn = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function canvasTex(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** A tube whose radius tapers from r0 to r1 along the curve. */
export function taperTube(points, r0, r1, seg = 32, radial = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(seg, false);
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPointAt(t), N = frames.normals[i], B = frames.binormals[i];
    const r = r0 + (r1 - r0) * t;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(p.x + r * (c * N.x + s * B.x), p.y + r * (c * N.y + s * B.y), p.z + r * (c * N.z + s * B.z));
      uv.push(j / radial, t);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  g.userData.curve = curve;
  return g;
}

/* ================================================================== */
/* Ergonomic mesh task chair                                            */
/* ================================================================== */
let meshTex = null;
function meshWeave() {
  return (meshTex ||= (() => {
    const t = canvasTex(64, 64, (x, w, h) => {
      x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#fff'; x.lineWidth = 3.2;
      for (let i = -64; i < 128; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 64); x.stroke(); x.beginPath(); x.moveTo(i + 64, 0); x.lineTo(i, 64); x.stroke(); }
    }, { srgb: false });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 30); return t;
  })());
}

export function officeChair({ color = '#2f3236', frame = 0x17181a, metal = '#a9adb3' } = {}) {
  const g = new THREE.Group();
  const plastic = matte(frame, 0.42, 0.05);
  const chrome = brushed(metal, { rough: 0.18 });
  const rubber = matte(0x0d0d0e, 0.65);
  const cushion = fabric(color, { repeat: [5, 5], rough: 0.9 });
  const pu = matte(0x1d1e21, 0.55);

  /* --- five-star base --- */
  const legShape = new THREE.Shape();
  legShape.moveTo(0.03, 0.068); legShape.lineTo(0.33, 0.058);
  legShape.quadraticCurveTo(0.345, 0.06, 0.345, 0.075);
  legShape.lineTo(0.335, 0.088);
  legShape.bezierCurveTo(0.22, 0.095, 0.1, 0.112, 0.03, 0.125);
  legShape.lineTo(0.03, 0.068);
  const legGeo = new THREE.ExtrudeGeometry(legShape, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 12 });
  legGeo.translate(0, 0, -0.018);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 10;
    const leg = add(g, legGeo, plastic); leg.rotation.y = a;
    // twin-wheel caster under the tip
    const cx = Math.cos(a) * 0.33, cz = -Math.sin(a) * 0.33;
    const fork = add(g, rb(0.03, 0.03, 0.03, 0.008), plastic, cx, 0.05, cz); fork.rotation.y = a;
    const wheel = new THREE.CylinderGeometry(0.026, 0.026, 0.011, 24);
    // wheel axles run across the leg, so the pair sits side by side
    const axle = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)));
    for (const s of [1, -1]) {
      const w = add(g, wheel, rubber, cx + Math.sin(a) * s * 0.012, 0.026, cz + Math.cos(a) * s * 0.012); w.quaternion.copy(axle);
      const hub = add(g, new THREE.CylinderGeometry(0.009, 0.009, 0.013, 12), chrome, w.position.x, 0.026, w.position.z); hub.quaternion.copy(axle);
    }
  }
  add(g, lathe([[0, 0.06], [0.055, 0.06], [0.06, 0.075], [0.058, 0.125], [0.045, 0.135], [0, 0.135]], 32), plastic);

  /* --- gas lift --- */
  add(g, lathe([[0.03, 0.13], [0.034, 0.14], [0.03, 0.3], [0, 0.3]], 32), plastic);
  add(g, new THREE.CylinderGeometry(0.016, 0.016, 0.12, 20), chrome, 0, 0.35, 0);

  /* --- tilt mechanism + seat --- */
  add(g, rb(0.2, 0.05, 0.24, 0.012), plastic, 0, 0.42, 0.02);
  const lever = add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.14, 8), plastic, 0.14, 0.42, -0.02, 0, 0, Math.PI / 2 + 0.15);
  add(g, new THREE.SphereGeometry(0.012, 12, 8), plastic, 0.21, 0.43, -0.02); void lever;
  add(g, rb(0.48, 0.024, 0.46, 0.02), plastic, 0, 0.455, 0.0); // seat pan shell

  const seatGeo = rb(0.5, 0.075, 0.48, 0.034, 6);
  {
    const p = seatGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y > 0) y -= 0.014 * (1 - (x / 0.25) ** 2) * (1 - ((z + 0.02) / 0.24) ** 2); // gentle saddle
      if (z < -0.13) y -= (z + 0.13) ** 2 * 1.6 * (y > 0 ? 1 : 0.4);              // waterfall front edge
      x *= 1 - Math.max(0, z - 0.1) * 0.35;                                          // narrower at the back
      p.setXYZ(i, x, y, z);
    }
    seatGeo.computeVertexNormals();
  }
  add(g, seatGeo, cushion, 0, 0.5, 0);

  /* --- back: frame loop with a stretched mesh --- */
  const back = new THREE.Group(); back.position.set(0, 0.56, 0.235); back.rotation.x = -0.1; g.add(back);
  const BH = 0.6, wAt = (v) => 0.235 - 0.03 * v + 0.02 * Math.sin(v * Math.PI) * 0, zAt = (v) => -0.045 * Math.sin(v * Math.PI * 0.95) + 0.03 * v;
  const outline = [];
  const N = 24;
  for (let i = 0; i <= N; i++) { const v = i / N; outline.push([wAt(v) * (v < 0.06 ? 0.85 + v * 2.5 : 1), v * BH, zAt(v)]); }
  const loop = [...outline, ...outline.slice().reverse().map(([x, y, z]) => [-x, y, z])];
  const corner = (pts) => pts.filter((_, i) => i % 2 === 0);
  const frameCurve = new THREE.CatmullRomCurve3(corner(loop).map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal');
  add(back, new THREE.TubeGeometry(frameCurve, 160, 0.013, 10, true), plastic);
  const meshGeo = new THREE.PlaneGeometry(1, 1, 24, 30);
  {
    const p = meshGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, w = wAt(v) * (v < 0.06 ? 0.85 + v * 2.5 : 1) - 0.006, x = (u - 0.5) * 2 * w;
      p.setXYZ(i, x, v * BH, zAt(v) + 0.035 * (x / 0.23) ** 2 - 0.012);
    }
    meshGeo.computeVertexNormals();
  }
  const meshMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).multiplyScalar(0.55), roughness: 0.8, alphaMap: meshWeave(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color(0x777777) });
  const meshM = add(back, meshGeo, meshMat); meshM.castShadow = true;
  // lumbar pad
  const lum = rb(0.3, 0.07, 0.02, 0.01); { const p = lum.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.08 * p.getX(i) ** 2); lum.computeVertexNormals(); }
  add(back, lum, pu, 0, 0.17, zAt(0.28) + 0.01);
  // spine linking back to the mechanism
  add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.43, 0.12), new THREE.Vector3(0, 0.47, 0.25), new THREE.Vector3(0, 0.6, 0.27)]), 20, 0.022, 10), plastic);
  // headrest
  add(back, new THREE.CylinderGeometry(0.009, 0.009, 0.14, 10), chrome, 0, BH + 0.05, zAt(1) + 0.01);
  const head = rb(0.26, 0.1, 0.05, 0.022, 5); { const p = head.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.4 * p.getX(i) ** 2); head.computeVertexNormals(); }
  add(back, head, cushion, 0, BH + 0.14, zAt(1) - 0.01);

  /* --- armrests --- */
  for (const s of [1, -1]) {
    add(g, rb(0.17, 0.024, 0.06, 0.01), plastic, s * 0.17, 0.43, 0.05);
    const post = add(g, rb(0.035, 0.22, 0.05, 0.012), plastic, s * 0.265, 0.54, 0.06); post.rotation.z = s * -0.05;
    add(g, rb(0.08, 0.028, 0.25, 0.013), pu, s * 0.27, 0.665, 0.02);
  }
  const sh = contactShadow(0.85, 0.85, 0.55); sh.position.y = 0.002; g.add(sh);
  return g;
}

/* ================================================================== */
/* Fiddle-leaf fig                                                      */
/* ================================================================== */
const figTex = {};
function figLeafMaps() {
  if (figTex.map) return figTex;
  const W = 256, H = 384;
  const veins = (x, col, lw, alpha) => {
    x.strokeStyle = col; x.globalAlpha = alpha; x.lineCap = 'round';
    x.lineWidth = lw * 2.2; x.beginPath(); x.moveTo(W / 2, H); x.lineTo(W / 2, 12); x.stroke(); // midrib
    x.lineWidth = lw;
    for (let k = 0; k < 9; k++) {
      const y = H - 40 - k * 36;
      for (const s of [1, -1]) { x.beginPath(); x.moveTo(W / 2, y); x.quadraticCurveTo(W / 2 + s * 60, y - 34, W / 2 + s * 118, y - 70); x.stroke(); }
    }
    x.globalAlpha = 1;
  };
  figTex.map = canvasTex(W, H, (x) => {
    const gr = x.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, '#1d4a22'); gr.addColorStop(0.5, '#36702f'); gr.addColorStop(1, '#1d4a22');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    const r = rngFn(5);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() > 0.5 ? '60,110,50' : '10,30,12'},${0.06 + r() * 0.08})`; x.fillRect(r() * W, r() * H, 3, 3); }
    veins(x, '#7ea35c', 2, 0.45);
  });
  figTex.bump = canvasTex(W, H, (x) => { x.fillStyle = '#808080'; x.fillRect(0, 0, W, H); veins(x, '#2a2a2a', 3, 0.9); }, { srgb: false });
  return figTex;
}
function figLeafGeo(L = 0.3, Wd = 0.2) {
  // violin outline: narrow waist low down, broad rounded tip
  const width = (t) => {
    const base = Math.sin(Math.min(1, t / 0.08) * Math.PI / 2) * 0.62;
    const waist = 1 - 0.32 * Math.exp(-(((t - 0.34) / 0.13) ** 2));
    const tip = Math.sqrt(Math.max(0, 1 - ((t - 0.66) / 0.34) ** 2 * (t > 0.66 ? 1 : 0)));
    return Wd * 0.5 * Math.max(0.0, base * 1.6 * waist * (t > 0.66 ? tip : 1));
  };
  const nu = 10, nv = 22, pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, w = Math.min(width(t), Wd * 0.5);
    for (let i = 0; i <= nu; i++) {
      const s = i / nu, x = (s - 0.5) * 2 * w, ax = Math.abs(x) / (Wd * 0.5);
      const y = t * L;
      let z = ax * 0.018 + ax * ax * 0.01;              // V fold along the midrib
      z -= 0.12 * t * t * L;                              // tip droops
      z += Math.sin(t * 18 + (x > 0 ? 0 : 1.3)) * 0.004 * ax; // wavy edge
      pos.push(x, y, z); uv.push(0.5 + (x / Wd), t);
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function fiddleLeafFig({ height = 1.65, pot = ceramic(0xe7e1d6, 0.4), seed = 17 } = {}) {
  const g = new THREE.Group(), r = rngFn(seed);
  // tall planter with a lip, soil and bark mulch
  add(g, lathe([[0, 0], [0.15, 0], [0.165, 0.01], [0.185, 0.37], [0.195, 0.38], [0.195, 0.392], [0.18, 0.392], [0.172, 0.37], [0, 0.37]], 64), pot);
  add(g, new THREE.CircleGeometry(0.172, 40), matte(0x2c2018, 1), 0, 0.36, 0, -Math.PI / 2);
  const bark = new THREE.InstancedMesh(rb(0.018, 0.006, 0.012, 0.002, 1), matte(0x6a4a32, 0.95), 70); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 70; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.16; e.set(r() * 0.4, r() * 6, r() * 0.4); q.setFromEuler(e); m4.compose(new THREE.Vector3(Math.cos(a) * d, 0.364, Math.sin(a) * d), q, new THREE.Vector3(1, 1, 1)); bark.setMatrixAt(i, m4); }
  bark.receiveShadow = true; g.add(bark);

  const barkMat = matte(0x7a6450, 0.85);
  const H = height;
  const trunkPts = [[0, 0.33, 0], [0.012, H * 0.35, 0.01], [-0.015, H * 0.6, 0.02], [0.01, H * 0.82, 0], [0, H, -0.01]];
  const trunk = taperTube(trunkPts, 0.026, 0.008, 40, 12); add(g, trunk, barkMat);
  const branches = [
    taperTube([[-0.012, H * 0.5, 0.02], [-0.16, H * 0.6, 0.07], [-0.28, H * 0.74, 0.11], [-0.33, H * 0.86, 0.12]], 0.013, 0.005, 20, 8),
    taperTube([[0.008, H * 0.58, 0.012], [0.17, H * 0.68, -0.06], [0.28, H * 0.82, -0.1], [0.31, H * 0.92, -0.11]], 0.013, 0.005, 20, 8),
    taperTube([[0.0, H * 0.66, 0.01], [-0.06, H * 0.76, -0.16], [-0.1, H * 0.88, -0.25]], 0.01, 0.004, 16, 8),
  ];
  branches.forEach((b) => add(g, b, barkMat));

  const { map, bump } = figLeafMaps();
  const leafMat = new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.5, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5, side: THREE.DoubleSide });
  const leafGeo = figLeafGeo();
  const petioleMat = matte(0x4f6b34, 0.7);
  const stems = [trunk, ...branches];
  const up = new THREE.Vector3(0, 1, 0);
  stems.forEach((stem, si) => {
    const curve = stem.userData.curve;
    const n = si === 0 ? 14 : 10;
    for (let k = 0; k < n; k++) {
      const t = si === 0 ? 0.36 + (k / n) * 0.64 : 0.2 + (k / n) * 0.8;
      const p = curve.getPointAt(Math.min(0.99, t)), tan = curve.getTangentAt(Math.min(0.99, t));
      const az = k * 2.399 + si * 1.3 + r() * 0.4;          // golden-angle spiral
      const young = Math.max(0, (t - 0.85) / 0.15);         // leaves near the tips are small and upright
      const out = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
      const pet = p.clone().addScaledVector(out, 0.05).add(new THREE.Vector3(0, 0.015, 0));
      add(g, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p, p.clone().addScaledVector(out, 0.02).addScaledVector(up, 0.02), pet), 6, 0.0035, 5), petioleMat);
      const leaf = add(g, leafGeo, leafMat, pet.x, pet.y, pet.z);
      const pitch = 0.55 + r() * 0.45 + young * 0.5;        // angle from horizontal
      leaf.rotation.set(0, 0, 0, 'YXZ');
      leaf.rotation.y = -az + Math.PI / 2 + (r() - 0.5) * 0.3;
      leaf.rotation.x = -(Math.PI / 2 - pitch);
      leaf.rotation.z = (r() - 0.5) * 0.5;
      leaf.scale.setScalar((0.95 + r() * 0.45) * (1 - young * 0.4));
      void tan;
    }
  });
  const sh = contactShadow(0.75, 0.75, 0.55); sh.position.y = 0.002; g.add(sh);
  return g;
}

/* ================================================================== */
/* Echeveria rosette in a small pot                                     */
/* ================================================================== */
export function echeveria({ pot = matte(0xa7a39c, 0.8) } = {}) {
  const g = new THREE.Group(), r = rngFn(9);
  add(g, lathe([[0, 0], [0.04, 0], [0.043, 0.004], [0.05, 0.062], [0.052, 0.066], [0.046, 0.066], [0.044, 0.062], [0, 0.062]], 40), pot);
  add(g, new THREE.CircleGeometry(0.045, 24), matte(0x3a2c22, 1), 0, 0.058, 0, -Math.PI / 2);
  const pebbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0024, 1), matte(0xb9b2a6, 0.8), 60); const m4 = new THREE.Matrix4();
  for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = 0.02 + Math.sqrt(r()) * 0.022; m4.makeTranslation(Math.cos(a) * d, 0.059, Math.sin(a) * d); pebbles.setMatrixAt(i, m4); }
  g.add(pebbles);
  // one fleshy leaf: a squashed sphere, pointed at the tip, blushing pink at the end
  const L = 0.03, geo = new THREE.SphereGeometry(1, 20, 14);
  { const p = geo.attributes.position, col = [];
    const a = new THREE.Color(0xa9c2b2), b = new THREE.Color(0xd49aa0);
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const t = (z + 1) / 2;                                  // 0 at base, 1 at tip
      const w = Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.55 * (1 - t ** 4 * 0.6) + 0.06;
      x *= 0.021 * w; y *= (y > 0 ? 0.0035 : 0.0065) * (0.4 + w); z = t * L;
      y += Math.abs(x) * 0.35 + t * t * 0.006;                 // cupped and curling up
      p.setXYZ(i, x, y, z);
      const c = a.clone().lerp(b, Math.max(0, (t - 0.8) / 0.2) ** 1.5); col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); }
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, sheen: 1, sheenColor: new THREE.Color(0xe6efe9), sheenRoughness: 0.45 });
  const rings = [[11, 1.15, 0.18], [10, 1.0, 0.42], [9, 0.84, 0.7], [7, 0.66, 0.98], [5, 0.48, 1.2], [3, 0.32, 1.38]];
  let k = 0;
  rings.forEach(([n, sc, tilt], ri) => {
    for (let i = 0; i < n; i++, k++) {
      const az = (i / n) * Math.PI * 2 + ri * 0.45;
      const leaf = new THREE.Mesh(geo, mat); leaf.castShadow = true;
      const pivot = new THREE.Group(); pivot.position.set(0, 0.062 + ri * 0.003, 0); pivot.rotation.y = az;
      leaf.rotation.x = -tilt; leaf.position.y = ri * 0.002;
      leaf.scale.setScalar(sc * (0.92 + r() * 0.16));
      pivot.add(leaf); g.add(pivot);
    }
  });
  const sh = contactShadow(0.13, 0.13, 0.5); sh.position.y = 0.002; g.add(sh);
  return g;
}
