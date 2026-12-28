import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PARTS } from '../data.js';

// Scale-model cars. Bodies are lofted from side/plan/section curves (like a
// real clay model), with wheel arches carved into the sill line. Units are
// real-car metres; the whole car is scaled down to sit on the desk.
export const CAR_SCALE = 0.07;

/* ------------------------------------------------------------------ */
/* curves                                                              */
/* ------------------------------------------------------------------ */
/** Smooth cubic Hermite through [x, y] keys (finite-difference tangents). */
function curve(pts) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), n = pts.length;
  const m = ys.map((_, i) => (i === 0 ? (ys[1] - ys[0]) / (xs[1] - xs[0])
    : i === n - 1 ? (ys[n - 1] - ys[n - 2]) / (xs[n - 1] - xs[n - 2])
      : (ys[i + 1] - ys[i - 1]) / (xs[i + 1] - xs[i - 1])));
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

/**
 * Loft a closed surface along x. `section(x)` → { w, yb, yt, n, nb, tumble, narrow }
 * Rings start at the underside so the seam is hidden.
 */
function ringPoint(s, th) {
  const yc = (s.yb + s.yt) / 2, h = (s.yt - s.yb) / 2;
  const c = Math.cos(th), sn = Math.sin(th);
  const up = sn > 0;
  const narrow = up ? 1 - (1 - (s.narrow ?? 1)) * Math.pow(sn, 1.4) - (s.tumble ?? 0.08) * sn * sn : 1;
  const z = spow(c, 2 / s.n) * s.w * narrow;
  const y = up ? yc + Math.pow(sn, 2 / s.n) * h : (s.flat ? s.yb : yc - Math.pow(-sn, 2 / (s.nb ?? 5)) * h);
  return [y, z];
}
function loft(x0, x1, section, S = 150, R = 64) {
  const pos = [], idx = [];
  for (let i = 0; i <= S; i++) {
    const x = x0 + (x1 - x0) * (1 - Math.cos((Math.PI * i) / S)) / 2;
    const s = section(x);
    for (let j = 0; j <= R; j++) {
      const [y, z] = ringPoint(s, -Math.PI / 2 + (2 * Math.PI * j) / R);
      pos.push(x, y, z);
    }
  }
  const W = R + 1;
  for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) {
    const a = i * W + j, b = (i + 1) * W + j, c = (i + 1) * W + j + 1, d = i * W + j + 1;
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Plan-view rounding so the loft closes into a rounded nose/tail. */
function capFactor(x, x0, x1, nose, tail) {
  let f = 1;
  if (x > x1 - nose) { const t = (x - (x1 - nose)) / nose; f = Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.4))); }
  if (x < x0 + tail) { const t = ((x0 + tail) - x) / tail; f = Math.min(f, Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.4)))); }
  return Math.max(f, 0.001);
}

/* ------------------------------------------------------------------ */
/* model definitions                                                    */
/* ------------------------------------------------------------------ */
const DEF = {
  gt: {
    x0: -2.26, x1: 2.28, wheelR: 0.34, tireW: 0.3, axleF: 1.42, axleR: -1.38, archR: 0.4, n: 3.4, tumble: 0.18, nose: 0.7, tail: 0.32,
    width: [[-2.26, 0.8], [-1.8, 0.9], [-1.0, 0.9], [0, 0.88], [1.0, 0.88], [1.8, 0.84], [2.28, 0.66]], flare: 0.05,
    bottom: [[-2.26, 0.36], [-2.05, 0.22], [1.9, 0.19], [2.28, 0.26]],
    top: [[-2.26, 0.76], [-2.0, 0.9], [-1.5, 0.92], [-0.9, 0.9], [0.4, 0.86], [0.9, 0.83], [1.45, 0.77], [1.95, 0.62], [2.28, 0.44]],
    roof: [[-1.62, 0.9], [-1.2, 1.06], [-0.55, 1.2], [0.05, 1.21], [0.45, 1.05], [0.88, 0.84]], narrow: 0.64,
    cabinType: 'glass', aero: 'wing', engineX: 1.05, caliper: 0xd6262b,
  },
  suv: {
    x0: -2.32, x1: 2.34, wheelR: 0.43, tireW: 0.34, axleF: 1.47, axleR: -1.47, archR: 0.5, n: 4.6, tumble: 0.1, nose: 0.32, tail: 0.14,
    width: [[-2.32, 0.92], [-1.5, 0.96], [0, 0.96], [1.5, 0.96], [2.34, 0.86]], flare: 0.04,
    bottom: [[-2.32, 0.5], [-2.1, 0.36], [2.0, 0.36], [2.34, 0.46]],
    top: [[-2.32, 1.08], [-2.15, 1.12], [0, 1.12], [1.3, 1.1], [1.9, 1.04], [2.34, 0.88]],
    roof: [[-2.26, 1.1], [-2.18, 1.62], [-1.0, 1.7], [0.3, 1.69], [0.85, 1.52], [1.2, 1.11]], narrow: 0.8,
    cabinType: 'glass', aero: 'rack', engineX: 1.6, caliper: 0x3a3d42,
  },
  roadster: {
    x0: -2.08, x1: 2.12, wheelR: 0.33, tireW: 0.24, axleF: 1.28, axleR: -1.3, archR: 0.39, n: 2.8, nose: 0.75, tail: 0.6,
    width: [[-2.08, 0.66], [-1.4, 0.84], [-0.2, 0.8], [0.8, 0.8], [1.5, 0.82], [2.12, 0.55]], flare: 0.08,
    bottom: [[-2.08, 0.32], [-1.85, 0.23], [1.8, 0.23], [2.12, 0.3]],
    top: [[-2.08, 0.62], [-1.6, 0.8], [-1.3, 0.83], [-0.8, 0.78], [0.0, 0.76], [0.6, 0.78], [1.3, 0.76], [1.8, 0.66], [2.12, 0.48]],
    roof: null, cabinType: 'windscreen', aero: 'ducktail', engineX: 1.0, caliper: 0x9aa0a8, cockpit: [-0.95, 0.35],
  },
  formula: {
    x0: -2.25, x1: 2.55, wheelR: 0.33, tireW: 0.4, axleF: 1.78, axleR: -1.48, archR: 0, n: 2.2, nose: 1.1, tail: 0.5,
    width: [[-2.25, 0.2], [-1.6, 0.32], [-0.6, 0.38], [0.1, 0.34], [0.9, 0.2], [1.8, 0.13], [2.55, 0.08]], flare: 0,
    bottom: [[-2.25, 0.2], [2.55, 0.16]],
    top: [[-2.25, 0.52], [-1.4, 0.74], [-0.6, 0.78], [-0.15, 0.62], [0.5, 0.52], [1.6, 0.38], [2.55, 0.24]],
    roof: null, cabinType: 'halo', aero: 'formula', engineX: -1.2, caliper: 0xffb000, track: 0.8, cockpit: [-0.75, 0.15],
  },
};

/** Profile helpers for one model. */
function profile(d) {
  const width = curve(d.width), bottom = curve(d.bottom), top = curve(d.top);
  const roof = d.roof ? curve(d.roof) : null;
  const wAt = (x) => width(x) + d.flare * (Math.exp(-(((x - d.axleF) / 0.42) ** 2)) + Math.exp(-(((x - d.axleR) / 0.42) ** 2)));
  const ybAt = (x) => {
    let y = bottom(x);
    if (d.archR) for (const ax of [d.axleF, d.axleR]) {
      const dx = x - ax;
      if (Math.abs(dx) < d.archR) y = Math.max(y, d.wheelR - 0.03 + Math.sqrt(d.archR * d.archR - dx * dx));
    }
    return y;
  };
  const body = (x) => {
    const f = capFactor(x, d.x0, d.x1, d.nose, d.tail);
    let yb = ybAt(x), yt = top(x);
    const mid = (yb + yt) / 2;
    yt = mid + (yt - mid) * (0.55 + 0.45 * Math.sqrt(f));
    yb = mid - (mid - yb) * (0.7 + 0.3 * Math.sqrt(f));
    if (yt - yb < 0.06) yt = yb + 0.06;
    return { w: wAt(x) * f, yb, yt, n: d.n, nb: 7, tumble: d.tumble ?? 0.14 };
  };
  /** Point on the body skin at station x, ring angle th, pushed out by `off`. */
  const surf = (x, th, off = 0.006) => {
    const [y, z] = ringPoint(body(x), th);
    const [y2, z2] = ringPoint(body(x), th + 0.01);
    const tz = z2 - z, ty = y2 - y, l = Math.hypot(tz, ty) || 1;
    return new THREE.Vector3(x, y - (tz / l) * off, z + (ty / l) * off);
  };
  return { wAt, ybAt, top, roof, body, surf };
}

/* ------------------------------------------------------------------ */
/* materials                                                           */
/* ------------------------------------------------------------------ */
const M = {
  primer: new THREE.MeshPhysicalMaterial({ color: 0x9a9ea5, roughness: 0.62, metalness: 0.0, clearcoat: 0.15, clearcoatRoughness: 0.6 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0a0e12, roughness: 0.03, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.86 }),
  rim: new THREE.MeshPhysicalMaterial({ color: 0xb9bdc4, metalness: 1, roughness: 0.22, clearcoat: 0.6 }),
  rimDark: new THREE.MeshPhysicalMaterial({ color: 0x2c2f34, metalness: 0.9, roughness: 0.3, clearcoat: 0.7 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.06 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x7d8288, metalness: 0.95, roughness: 0.38 }),
  disc: new THREE.MeshStandardMaterial({ color: 0x5c5f63, metalness: 0.9, roughness: 0.45 }),
  plastic: new THREE.MeshStandardMaterial({ color: 0x101113, roughness: 0.55, metalness: 0.1 }),
  carbon: new THREE.MeshPhysicalMaterial({ color: 0x15171a, roughness: 0.35, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.7 }),
  alcantara: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.95 }),
  engine: new THREE.MeshStandardMaterial({ color: 0x3b3e43, metalness: 0.85, roughness: 0.4 }),
  head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf3ff, emissiveIntensity: 3.2, roughness: 0.2 }),
  lens: new THREE.MeshPhysicalMaterial({ color: 0x1a2028, roughness: 0.02, metalness: 0.2, clearcoat: 1, transparent: true, opacity: 0.85 }),
  tail: new THREE.MeshStandardMaterial({ color: 0x3a0000, emissive: 0xff0018, emissiveIntensity: 1.6, roughness: 0.3, toneMapped: false }),
  amber: new THREE.MeshStandardMaterial({ color: 0x402000, emissive: 0xff8a00, emissiveIntensity: 1.6 }),
  spring: new THREE.MeshStandardMaterial({ color: 0xe0b100, metalness: 0.6, roughness: 0.35 }),
};
const paint = (hex) => new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(hex), metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.25,
});
const caliperMat = (hex) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.35, clearcoat: 1 });

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
const rbox = (w, h, d, r = 0.03, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

/* ------------------------------------------------------------------ */
/* part builders                                                       */
/* ------------------------------------------------------------------ */
function wheel(d, side) {
  const g = new THREE.Group();
  const R = d.wheelR, hw = d.tireW / 2, rr = R * 0.7;
  // tyre: lathe profile with rounded shoulders and two tread grooves
  const prof = [[rr, -hw], [R - 0.07, -hw], [R - 0.02, -hw + 0.02], [R, -hw * 0.72], [R, -hw * 0.3], [R - 0.012, -hw * 0.24], [R, -hw * 0.18],
    [R, hw * 0.18], [R - 0.012, hw * 0.24], [R, hw * 0.3], [R, hw * 0.72], [R - 0.02, hw - 0.02], [R - 0.07, hw], [rr, hw]].map(([r, y]) => new THREE.Vector2(r, y));
  const tire = mesh(new THREE.LatheGeometry(prof, 56), M.tire); tire.rotation.x = Math.PI / 2; g.add(tire);
  // rim barrel + lip
  const barrel = mesh(new THREE.CylinderGeometry(rr, rr, d.tireW * 0.92, 48, 1, true), d.cabinType === 'halo' ? M.rimDark : M.rim); barrel.rotation.x = Math.PI / 2; g.add(barrel);
  const lip = mesh(new THREE.TorusGeometry(rr, 0.012, 8, 48), M.chrome, 0, 0, side * hw * 0.88); g.add(lip);
  // brake disc + caliper (sit inside the spokes)
  const disc = mesh(new THREE.CylinderGeometry(rr * 0.8, rr * 0.8, 0.028, 40), M.disc, 0, 0, side * hw * 0.2); disc.rotation.x = Math.PI / 2; g.add(disc);
  const cal = mesh(rbox(0.16, 0.1, 0.07, 0.02), caliperMat(d.caliper), -rr * 0.55, rr * 0.45, side * hw * 0.3); cal.rotation.z = 0.7; g.add(cal);
  // spokes: ten split spokes, slightly concave
  const face = new THREE.Group(); face.position.z = side * hw * 0.62;
  const spokeG = rbox(rr * 0.92, 0.045, 0.03, 0.012);
  const spokes = d.cabinType === 'halo' ? 6 : 10;
  for (let k = 0; k < spokes; k++) {
    const a = (k / spokes) * Math.PI * 2;
    const s = mesh(spokeG, d.cabinType === 'halo' ? M.rimDark : M.rim, Math.cos(a) * rr * 0.47, Math.sin(a) * rr * 0.47, side * -0.01 * Math.abs(Math.sin(k)));
    s.rotation.z = a; face.add(s);
  }
  face.add(mesh(new THREE.CylinderGeometry(rr * 0.22, rr * 0.26, 0.05, 24), M.rim).rotateX(Math.PI / 2));
  const cap = mesh(new THREE.CylinderGeometry(rr * 0.11, rr * 0.11, 0.06, 20), M.plastic, 0, 0, side * 0.02); cap.rotation.x = Math.PI / 2; face.add(cap);
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; const nut = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 6), M.chrome, Math.cos(a) * rr * 0.17, Math.sin(a) * rr * 0.17, 0); nut.rotation.x = Math.PI / 2; face.add(nut); }
  const inner = mesh(new THREE.CylinderGeometry(rr, rr, 0.01, 40), M.plastic, 0, 0, -side * hw * 0.85); inner.rotation.x = Math.PI / 2; g.add(inner);
  g.add(face);
  return g;
}

function wheelPositions(d, P) {
  const out = [];
  for (const x of [d.axleF, d.axleR]) for (const s of [1, -1]) {
    const z = d.track ? s * d.track : s * (P.wAt(x) - d.tireW * 0.52);
    out.push({ x, z, s });
  }
  return out;
}

const builders = {
  chassis(d, P) {
    const g = new THREE.Group();
    const len = (d.axleF - d.axleR) + (d.track ? -0.5 : 0.9), w = d.track ? 0.42 : P.wAt(0) * 1.5;
    g.add(mesh(rbox(len, 0.07, w, 0.03), M.carbon, (d.axleF + d.axleR) / 2, 0.24, 0));
    // subframes, axles and coil-over springs
    for (const x of [d.axleF, d.axleR]) {
      const ax = mesh(new THREE.CylinderGeometry(0.035, 0.035, (d.track || P.wAt(x)) * 2 - 0.1, 12), M.steel, x, d.wheelR, 0); ax.rotation.x = Math.PI / 2; g.add(ax);
      for (const s of [1, -1]) {
        const zc = s * ((d.track || P.wAt(x)) - d.tireW - 0.08);
        const pts = []; for (let t = 0; t <= 1; t += 0.01) pts.push(new THREE.Vector3(x + Math.cos(t * 40) * 0.05, d.wheelR - 0.02 + t * 0.32, zc + Math.sin(t * 40) * 0.05));
        g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.011, 6), M.spring));
        g.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), M.steel, x, d.wheelR + 0.16, zc));
        const arm = mesh(rbox(0.5, 0.03, 0.05, 0.012), M.steel, x, d.wheelR - 0.05, s * ((d.track || P.wAt(x)) * 0.55)); arm.rotation.y = Math.PI / 2; g.add(arm);
      }
    }
    return g;
  },
  wheels(d, P) {
    const g = new THREE.Group();
    for (const { x, z, s } of wheelPositions(d, P)) { const w = wheel(d, s); w.position.set(x, d.wheelR, z); g.add(w); }
    return g;
  },
  engine(d) {
    const g = new THREE.Group();
    const ex = d.engineX, y = d.cabinType === 'halo' ? 0.42 : d.cabinType === 'windscreen' ? 0.38 : 0.44;
    g.add(mesh(rbox(0.7, 0.26, 0.34, 0.04), M.engine, ex, y, 0));
    for (const s of [1, -1]) { // V-banks with red cam covers
      const bank = mesh(rbox(0.66, 0.16, 0.18, 0.03), M.engine, ex, y + 0.14, s * 0.13); bank.rotation.x = s * 0.5; g.add(bank);
      const cover = mesh(rbox(0.62, 0.04, 0.14, 0.015), caliperMat(0xb3161c), ex, y + 0.225, s * 0.165); cover.rotation.x = s * 0.5; g.add(cover);
    }
    const plenum = mesh(rbox(0.46, 0.08, 0.16, 0.035), M.steel, ex, y + 0.24, 0); g.add(plenum);
    const filter = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 24), M.carbon, ex + 0.36, y + 0.2, 0); filter.rotation.z = Math.PI / 2; g.add(filter);
    // exhaust tips at the rear
    for (const s of [0.32, -0.32]) {
      const tip = mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.22, 20, 1, true), M.chrome, d.x0 + 0.02, 0.3, s * (d.track ? 0.2 : 1)); tip.rotation.z = Math.PI / 2; g.add(tip);
    }
    return g;
  },
  interior(d) {
    const g = new THREE.Group();
    const single = d.cabinType === 'halo';
    const sx = d.cockpit ? d.cockpit[0] : -0.45;
    const seats = single ? [0] : [0.34, -0.34];
    for (const z of seats) {
      g.add(mesh(rbox(0.5, 0.1, 0.42, 0.05), M.alcantara, sx, 0.46, z));
      const back = mesh(rbox(0.12, 0.58, 0.42, 0.06), M.alcantara, sx - 0.26, 0.74, z); back.rotation.z = 0.22; g.add(back);
      for (const b of [1, -1]) g.add(mesh(rbox(0.36, 0.08, 0.06, 0.03), M.leather, sx, 0.53, z + b * 0.2)); // bolsters
    }
    if (!single) {
      g.add(mesh(rbox(0.3, 0.2, 1.4, 0.05), M.alcantara, sx + 0.95, 0.74, 0)); // dashboard
      g.add(mesh(rbox(0.9, 0.14, 0.18, 0.04), M.carbon, sx + 0.3, 0.5, 0)); // console
    }
    const wz = seats[0];
    const sw = mesh(new THREE.TorusGeometry(0.13, 0.022, 10, 28), M.leather, sx + 0.62, 0.8, wz); sw.rotation.y = Math.PI / 2; sw.rotation.x = 0.3; g.add(sw);
    g.add(mesh(rbox(0.04, 0.03, 0.2, 0.01), M.carbon, sx + 0.62, 0.8, wz));
    return g;
  },
  body(d, P, ctx) {
    const g = new THREE.Group();
    g.add(mesh(loft(d.x0, d.x1, P.body), ctx.paint ? ctx.paintMat : M.primer));
    // black lower details: splitter, side skirts, diffuser, grille
    const dark = ctx.paint ? M.carbon : M.plastic;
    if (d.cabinType !== 'halo') {
      // lower grille
      const gx = d.x1 - 0.06, gs = P.body(gx);
      g.add(mesh(rbox(0.1, (gs.yt - gs.yb) * 0.32, gs.w * 1.25, 0.03), M.plastic, gx - 0.01, gs.yb + (gs.yt - gs.yb) * 0.3, 0));
      // side sills hugging the lower body between the arches
      for (const s of [1, -1]) {
        const pts = []; for (let k = 0; k <= 20; k++) { const x = d.axleR + d.archR + 0.02 + (k / 20) * ((d.axleF - d.axleR) - d.archR * 2 - 0.04); pts.push(P.surf(x, s > 0 ? -0.5 : Math.PI + 0.5, 0.012)); }
        g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.028, 8), dark));
      }
      // rear diffuser
      const rx = d.x0 + 0.14, rs = P.body(rx);
      g.add(mesh(rbox(0.22, 0.08, rs.w * 1.4, 0.03), dark, rx, rs.yb + 0.04, 0));
    } else {
      // sidepods
      for (const s of [1, -1]) {
        const pod = loft(-1.4, 0.35, (x) => { const f = capFactor(x, -1.4, 0.35, 0.5, 0.3); return { w: 0.16 * f, yb: 0.18, yt: 0.48 - 0.12 * Math.max(0, (-x - 0.4)), n: 2.6 }; }, 60, 32);
        const m = mesh(pod, ctx.paint ? ctx.paintMat : M.primer, 0, 0, s * 0.5); g.add(m);
      }
      g.add(mesh(rbox(2.2, 0.03, 1.15, 0.01), M.carbon, -0.5, 0.15, 0)); // floor
    }
    if (d.cockpit) {
      const [cx, len] = d.cockpit;
      const tub = mesh(rbox(len + 0.9, 0.05, d.cabinType === 'halo' ? 0.42 : P.wAt(cx) * 1.45, 0.025), M.alcantara, cx + 0.1, P.top(cx) - 0.015, 0);
      g.add(tub);
    }
    return g;
  },
  cabin(d, P, ctx) {
    const g = new THREE.Group();
    if (d.cabinType === 'glass') {
      const xs = d.roof.map((p) => p[0]), a = Math.min(...xs), b = Math.max(...xs);
      const geo = loft(a, b, (x) => {
        const yb = P.top(x) - 0.04, yt = Math.max(P.roof(x), yb + 0.002);
        return { w: P.wAt(x) * 0.9, yb, yt, n: 2.4, narrow: d.narrow, tumble: 0.02, flat: true };
      }, 110, 56);
      g.add(mesh(geo, M.glass));
      // chrome window line along the base of the glass
      for (const s of [1, -1]) {
        const pts = []; for (let k = 0; k <= 30; k++) { const x = a + 0.12 + (k / 30) * (b - a - 0.3); pts.push(new THREE.Vector3(x, P.top(x) - 0.012, s * P.wAt(x) * 0.86)); }
        g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.009, 6), M.chrome));
      }
      // door mirrors on short stalks
      for (const s of [1, -1]) {
        const mx = b - 0.22, my = P.top(mx) + 0.07, mz = s * (P.wAt(mx) * 0.86 + 0.09);
        const housing = mesh(rbox(0.13, 0.08, 0.13, 0.035), ctx.paint ? ctx.paintMat : M.primer, mx, my, mz);
        const glassM = mesh(rbox(0.01, 0.06, 0.11, 0.004), M.chrome, mx - 0.066, my, mz);
        const stalk = mesh(rbox(0.05, 0.025, 0.1, 0.01), M.plastic, mx + 0.01, my - 0.04, mz - s * 0.07);
        g.add(housing, glassM, stalk);
      }
    } else if (d.cabinType === 'windscreen') {
      // curved, raked windscreen with a chrome top rail
      const R = 0.9, half = 0.68, h = 0.3, wx = 0.42;
      const ws = new THREE.Group(); ws.position.set(wx, P.top(wx) - 0.02, 0); ws.rotation.z = 0.62;
      ws.add(mesh(new THREE.CylinderGeometry(R, R, h, 48, 1, true, Math.PI / 2 - half, half * 2), M.glass, -R, h / 2, 0));
      const rail = []; for (let k = 0; k <= 30; k++) { const th = Math.PI / 2 - half + (k / 30) * half * 2; rail.push(new THREE.Vector3(R * Math.sin(th) - R, h, R * Math.cos(th))); }
      ws.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), 60, 0.014, 8), M.chrome));
      for (const s of [1, -1]) ws.add(mesh(rbox(0.03, h, 0.025, 0.01), M.chrome, R * Math.sin(Math.PI / 2 - half) - R, h / 2, s * R * Math.cos(Math.PI / 2 - half)));
      g.add(ws);
      for (const s of [1, -1]) {
        const hoop = mesh(new THREE.TorusGeometry(0.17, 0.03, 10, 24, Math.PI), M.chrome, -0.95, P.top(-0.95), s * 0.34); hoop.rotation.y = Math.PI / 2; g.add(hoop);
      }
    } else {
      // halo + airbox
      const pts = [new THREE.Vector3(-0.35, 0.76, 0.27), new THREE.Vector3(0.05, 0.96, 0.24), new THREE.Vector3(0.32, 1.0, 0), new THREE.Vector3(0.05, 0.96, -0.24), new THREE.Vector3(-0.35, 0.76, -0.27)];
      g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.035, 10), M.carbon));
      g.add(mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.32, 10), M.carbon, 0.36, 0.84, 0));
      const air = loft(-2.1, -0.95, (x) => { const f = capFactor(x, -2.1, -0.95, 0.35, 0.9); return { w: 0.13 * f, yb: 0.6, yt: 0.6 + 0.42 * f, n: 2.2 }; }, 60, 32);
      g.add(mesh(air, ctx.paint ? ctx.paintMat : M.primer));
    }
    return g;
  },
  lights(d, P) {
    const g = new THREE.Group();
    if (d.cabinType === 'halo') {
      g.add(mesh(rbox(0.04, 0.05, 0.12, 0.015), M.tail, d.x0 + 0.2, 0.62, 0));
      return g;
    }
    // LED headlight strips traced on the body skin, plus a projector lens
    for (const s of [1, -1]) {
      const pts = [];
      for (let k = 0; k <= 20; k++) {
        const t = k / 20;
        const x = d.x1 - d.nose * (0.78 - 0.55 * t);
        const th = s > 0 ? 0.42 + 0.25 * t : Math.PI - 0.42 - 0.25 * t;
        pts.push(P.surf(x, th, 0.004));
      }
      g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.016, 8), M.head));
      const lx = d.x1 - d.nose * 0.6, lp = P.surf(lx, s > 0 ? 0.3 : Math.PI - 0.3, -0.004);
      const lens = mesh(new THREE.SphereGeometry(0.045, 16, 12), M.lens, lp.x, lp.y, lp.z); lens.scale.set(0.6, 1, 1); g.add(lens);
    }
    // full-width tail-light bar wrapped over the rear skin
    const tpts = [];
    const tx = d.x0 + d.tail * 0.32;
    for (let k = 0; k <= 30; k++) tpts.push(P.surf(tx, 0.32 + (k / 30) * (Math.PI - 0.64), 0.004));
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tpts), 60, 0.018, 8), M.tail));
    return g;
  },
  aero(d, P, ctx) {
    const g = new THREE.Group();
    const m = ctx.paint ? M.carbon : M.plastic;
    if (d.aero === 'wing') {
      const y = P.top(-1.95) + 0.28;
      for (const s of [0.5, -0.5]) { const st = mesh(rbox(0.12, 0.28, 0.03, 0.012), m, -1.95, y - 0.14, s); st.rotation.z = 0.25; g.add(st); }
      const wing = new THREE.Shape(); wing.moveTo(-0.22, 0); wing.bezierCurveTo(-0.1, 0.06, 0.1, 0.05, 0.22, 0.01); wing.lineTo(0.2, -0.015); wing.bezierCurveTo(0.05, 0.01, -0.1, 0.005, -0.22, 0);
      const wg = new THREE.ExtrudeGeometry(wing, { depth: 1.7, bevelEnabled: false }); wg.translate(0, 0, -0.85);
      g.add(mesh(wg, m, -2.0, y, 0));
      for (const s of [1, -1]) g.add(mesh(rbox(0.5, 0.16, 0.015, 0.01), m, -2.0, y + 0.01, s * 0.86));
    } else if (d.aero === 'rack') {
      for (const s of [1, -1]) g.add(mesh(rbox(2.6, 0.05, 0.05, 0.02), M.steel, -0.65, P.roof(-0.65) + 0.08, s * 0.62));
      for (const x of [0.25, -0.65, -1.55]) g.add(mesh(rbox(0.06, 0.04, 1.3, 0.015), M.plastic, x, P.roof(x) + 0.1, 0));
    } else if (d.aero === 'ducktail') {
      g.add(mesh(rbox(0.32, 0.05, P.wAt(-1.85) * 1.6, 0.025), ctx.paint ? ctx.paintMat : M.primer, -1.9, P.top(-1.9) + 0.03, 0));
      for (const s of [1, -1]) g.add(mesh(rbox(0.14, 0.12, 0.05, 0.022), M.chrome, d.x1 - 0.16, 0.32, s * 0.36)); // bumper overriders
    } else {
      // front wing with endplates + rear wing
      g.add(mesh(rbox(0.36, 0.03, 1.86, 0.012), m, 2.34, 0.12, 0));
      g.add(mesh(rbox(0.22, 0.025, 1.7, 0.01), m, 2.28, 0.19, 0));
      for (const s of [1, -1]) g.add(mesh(rbox(0.42, 0.16, 0.02, 0.01), m, 2.32, 0.18, s * 0.94));
      g.add(mesh(rbox(0.42, 0.05, 1.1, 0.015), m, -2.15, 1.0, 0));
      g.add(mesh(rbox(0.3, 0.04, 1.1, 0.015), m, -2.05, 1.12, 0));
      for (const s of [1, -1]) g.add(mesh(rbox(0.6, 0.5, 0.02, 0.01), m, -2.12, 0.92, s * 0.56));
      g.add(mesh(rbox(0.06, 0.32, 0.04, 0.012), m, -2.05, 0.78, 0));
    }
    return g;
  },
  paint(d, P) {
    // finishing details: chrome door handles, badges, fuel cap
    const g = new THREE.Group();
    if (d.cabinType === 'halo') {
      g.add(mesh(rbox(0.12, 0.02, 0.1, 0.008), M.chrome, 1.3, P.top(1.3) + 0.005, 0));
      return g;
    }
    for (const s of [1, -1]) {
      const hx = -0.15;
      const p = P.surf(hx, s > 0 ? 0.62 : Math.PI - 0.62, 0.004);
      g.add(mesh(rbox(0.16, 0.022, 0.02, 0.01), M.chrome, p.x, p.y, p.z));
    }
    return g;
  },
};

/* ------------------------------------------------------------------ */
/* hologram ghost for parts not yet built                               */
/* ------------------------------------------------------------------ */
const ghostMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0x58b8ff) } },
  vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
    void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vY = wp.y; vN = normalize(normalMatrix * normal);
      vec4 mv = viewMatrix * wp; vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec3 vN; varying vec3 vV; varying float vY;
    void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
      float scan = 0.8 + 0.2 * sin(vY * 700.0 - uTime * 3.0);
      float sweep = smoothstep(0.012, 0.0, abs(fract(uTime * 0.35) * 0.16 - (vY - 0.75)));
      gl_FragColor = vec4(uColor * (0.05 + f * 0.75 + sweep * 0.6) * scan, (0.03 + f * 0.45 + sweep * 0.3) * scan); }`,
});
export const tickGhost = (t) => { ghostMat.uniforms.uTime.value = t; };

function ghostify(obj) {
  obj.traverse((m) => { if (m.isMesh) { m.material = ghostMat; m.castShadow = false; m.receiveShadow = false; } });
  return obj;
}

/** Build a car. Parts not in `built` render as a hologram when `ghost` is set. */
export function buildCar(modelId, built = [], color = '#d7263d', { ghost = true } = {}) {
  const d = DEF[modelId] || DEF.gt;
  const P = profile(d);
  const set = new Set(built);
  const ctx = { paint: set.has('paint'), paintMat: paint(color) };
  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(CAR_SCALE);
  inner.position.x = -((d.x0 + d.x1) / 2) * CAR_SCALE;
  root.add(inner);
  for (const p of PARTS) {
    if (!set.has(p.id) && (!ghost || p.id === 'paint')) continue;
    const part = builders[p.id](d, P, ctx);
    part.name = set.has(p.id) ? p.id : 'ghost-' + p.id;
    if (!set.has(p.id)) ghostify(part);
    inner.add(part);
  }
  // soft contact shadow under the car
  root.add(contactShadow((d.x1 - d.x0) * CAR_SCALE * 1.15, (d.track ? 1.9 : P.wAt(0) * 2.4) * CAR_SCALE));
  root.userData.length = (d.x1 - d.x0) * CAR_SCALE;
  return root;
}

let shadowTex;
export function contactShadow(w, d, opacity = 0.55) {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.0015; m.renderOrder = 1;
  return m;
}

export function carPart(root, partId) { return root.children[0].getObjectByName(partId); }
