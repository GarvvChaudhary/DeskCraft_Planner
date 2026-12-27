import * as THREE from 'three';
import { PARTS } from '../data.js';

// Scale-model cars built from simple parametric parts. Units are "car metres"
// (a real-size car); the whole group is scaled down to sit on the desk.
export const CAR_SCALE = 0.072;

const GEO = {
  gt: {
    L: 4.4, W: 1.8, wheelR: 0.35, wheelW: 0.3, axleF: 1.35, axleR: -1.38, track: 0.8, smooth: true, arches: true, yb: 0.22,
    top: [[2.2, 0.26], [2.27, 0.46], [2.0, 0.62], [1.2, 0.7], [0.6, 0.76], [-0.9, 0.84], [-1.85, 0.88], [-2.2, 0.72], [-2.22, 0.28]],
    cabin: [[0.9, 0.74], [0.05, 1.16], [-0.95, 1.18], [-1.75, 0.88], [-0.4, 0.8]], cabinType: 'glass', cabinW: 0.78,
    lights: { fy: 0.52, fx: 2.2, ry: 0.72, rx: -2.2 }, aero: 'wing', engineX: 1.25,
  },
  suv: {
    L: 4.6, W: 1.95, wheelR: 0.45, wheelW: 0.36, axleF: 1.45, axleR: -1.45, track: 0.86, smooth: false, arches: true, yb: 0.36,
    top: [[2.3, 0.36], [2.36, 0.66], [2.22, 0.96], [1.2, 1.08], [-2.25, 1.1], [-2.36, 0.82], [-2.3, 0.36]],
    cabin: [[1.15, 1.04], [0.62, 1.62], [-2.12, 1.64], [-2.22, 1.04]], cabinType: 'glass', cabinW: 0.86,
    lights: { fy: 0.84, fx: 2.3, ry: 0.92, rx: -2.32 }, aero: 'rack', engineX: 1.45,
  },
  roadster: {
    L: 4.1, W: 1.7, wheelR: 0.34, wheelW: 0.26, axleF: 1.25, axleR: -1.3, track: 0.76, smooth: true, arches: true, yb: 0.24,
    top: [[2.0, 0.27], [2.1, 0.46], [1.85, 0.62], [0.6, 0.7], [0.1, 0.72], [-0.5, 0.7], [-1.3, 0.76], [-2.0, 0.66], [-2.05, 0.28]],
    cabin: null, cabinType: 'windshield', cabinW: 0.8,
    lights: { fy: 0.52, fx: 2.04, ry: 0.62, rx: -2.04 }, aero: 'lip', engineX: 1.15,
  },
  formula: {
    L: 4.8, W: 0.78, wheelR: 0.36, wheelW: 0.4, axleF: 1.75, axleR: -1.5, track: 0.82, smooth: true, arches: false, yb: 0.18,
    top: [[2.4, 0.18], [2.45, 0.26], [1.2, 0.42], [0.4, 0.58], [-0.2, 0.74], [-1.2, 0.76], [-2.0, 0.6], [-2.3, 0.44], [-2.3, 0.2]],
    cabin: null, cabinType: 'halo', cabinW: 0.6,
    lights: { fy: 0.3, fx: 2.38, ry: 0.5, rx: -2.3 }, aero: 'formula', engineX: -1.0,
  },
};

const mats = {
  dark: new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.7, metalness: 0.4 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.25, metalness: 0.9 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xe6e9ee, roughness: 0.12, metalness: 1 }),
  engine: new THREE.MeshStandardMaterial({ color: 0x5a5f68, roughness: 0.45, metalness: 0.8 }),
  red: new THREE.MeshStandardMaterial({ color: 0xc0262d, roughness: 0.4, metalness: 0.3 }),
  seat: new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.85 }),
  primer: new THREE.MeshStandardMaterial({ color: 0x8b9099, roughness: 0.85, metalness: 0.05 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x14202b, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.82, clearcoat: 1 }),
  head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d6, emissiveIntensity: 2.2 }),
  tail: new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1010, emissiveIntensity: 2 }),
  stripe: new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.3, metalness: 0.2 }),
};
const ghostFill = new THREE.MeshBasicMaterial({ color: 0x4fb3ff, transparent: true, opacity: 0.06, depthWrite: false });
const ghostLine = new THREE.LineBasicMaterial({ color: 0x6cc4ff, transparent: true, opacity: 0.45 });

function paintMat(hex) {
  return new THREE.MeshPhysicalMaterial({ color: new THREE.Color(hex), roughness: 0.28, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.08 });
}

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

function smoothPts(points, smooth, closed) {
  let pts = points.map(([x, y]) => new THREE.Vector2(x, y));
  if (smooth) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, 0)), closed, 'centripetal');
    pts = curve.getPoints(closed ? 90 : 70).map((p) => new THREE.Vector2(p.x, p.y));
  }
  return pts;
}

function extrudeShape(shape, width, bevel = 0.07) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 24,
  });
  geo.translate(0, 0, -(width - bevel * 2) / 2);
  return geo;
}
function extrude(points, width, smooth, bevel) {
  return extrudeShape(new THREE.Shape(smoothPts(points, smooth, true)), width, bevel);
}

/** Side profile with wheel arches cut out of the bottom edge. */
function bodyShape(g) {
  const s = new THREE.Shape();
  const top = g.top, yb = g.yb;
  s.moveTo(top[top.length - 1][0], yb);
  if (g.arches) {
    const R = g.wheelR + 0.15, cy = g.wheelR, dy = yb - cy;
    const dx = Math.sqrt(Math.max(R * R - dy * dy, 1e-4));
    for (const ax of [g.axleR, g.axleF]) {
      s.lineTo(ax - dx, yb);
      s.absarc(ax, cy, R, Math.atan2(dy, -dx), Math.atan2(dy, dx), true);
    }
  }
  s.lineTo(top[0][0], yb);
  for (const p of smoothPts(top, g.smooth, false)) s.lineTo(p.x, p.y);
  s.closePath();
  return s;
}

/* ---- part builders: each returns a Group in car units ---- */
const builders = {
  chassis(g) {
    const grp = new THREE.Group();
    grp.add(mesh(new THREE.BoxGeometry(g.L * 0.86, 0.08, g.W * (g.cabinType === 'halo' ? 1 : 0.78)), mats.dark, 0, 0.2, 0));
    for (const x of [g.axleF, g.axleR]) {
      const ax = mesh(new THREE.CylinderGeometry(0.05, 0.05, g.track * 2, 10), mats.engine, x, g.wheelR, 0);
      ax.rotation.x = Math.PI / 2; grp.add(ax);
    }
    return grp;
  },
  wheels(g) {
    const grp = new THREE.Group();
    const tireG = new THREE.CylinderGeometry(g.wheelR, g.wheelR, g.wheelW, 28);
    const rimG = new THREE.CylinderGeometry(g.wheelR * 0.62, g.wheelR * 0.62, g.wheelW + 0.02, 24);
    const spokeG = new THREE.BoxGeometry(g.wheelR * 1.15, 0.05, 0.035);
    for (const x of [g.axleF, g.axleR]) for (const s of [1, -1]) {
      const w = new THREE.Group();
      const tire = mesh(tireG, mats.rubber); tire.rotation.x = Math.PI / 2; w.add(tire);
      const rim = mesh(rimG, mats.rim); rim.rotation.x = Math.PI / 2; w.add(rim);
      for (let i = 0; i < 5; i++) {
        const sp = mesh(spokeG, mats.chrome, 0, 0, s * (g.wheelW / 2 + 0.012));
        sp.rotation.z = (i / 5) * Math.PI; w.add(sp);
      }
      w.position.set(x, g.wheelR, s * g.track);
      grp.add(w);
    }
    return grp;
  },
  engine(g) {
    const grp = new THREE.Group();
    const ex = g.engineX;
    grp.add(mesh(new THREE.BoxGeometry(0.8, 0.32, g.W * 0.45), mats.engine, ex, 0.42, 0));
    const cover = mesh(new THREE.BoxGeometry(0.62, 0.06, g.W * 0.3), mats.red, ex, 0.61, 0); grp.add(cover);
    for (let i = 0; i < 3; i++) {
      const c = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), mats.chrome, ex - 0.22 + i * 0.22, 0.68, 0); grp.add(c);
    }
    for (const s of [0.25, -0.25]) {
      const p = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.4, 12), mats.chrome, -g.L / 2 + 0.05, 0.3, s * g.W * 0.6);
      p.rotation.z = Math.PI / 2; grp.add(p);
    }
    return grp;
  },
  interior(g) {
    const grp = new THREE.Group();
    const seats = g.cabinType === 'halo' ? [0] : [0.36, -0.36];
    const sx = g.cabinType === 'halo' ? -0.55 : -0.55;
    for (const z of seats) {
      grp.add(mesh(new THREE.BoxGeometry(0.42, 0.1, 0.42), mats.seat, sx, 0.44, z * g.W * 0.7));
      const back = mesh(new THREE.BoxGeometry(0.1, 0.5, 0.42), mats.seat, sx - 0.22, 0.68, z * g.W * 0.7);
      back.rotation.z = 0.18; grp.add(back);
    }
    const wheel = mesh(new THREE.TorusGeometry(0.15, 0.03, 8, 20), mats.dark, sx + 0.5, 0.72, (seats[0] || 0) * g.W * 0.7);
    wheel.rotation.y = Math.PI / 2; wheel.rotation.x = 0.4; grp.add(wheel);
    return grp;
  },
  body(g, ctx) {
    const grp = new THREE.Group();
    grp.add(mesh(extrudeShape(bodyShape(g), g.W, 0.08), ctx.paint ? ctx.bodyMat : mats.primer));
    if (g.cabinType === 'halo') {
      // sidepods
      for (const s of [1, -1]) grp.add(mesh(new THREE.BoxGeometry(1.6, 0.3, 0.32), ctx.paint ? ctx.bodyMat : mats.primer, -0.6, 0.38, s * (g.W / 2 + 0.12)));
    }
    return grp;
  },
  cabin(g, ctx) {
    const grp = new THREE.Group();
    if (g.cabinType === 'glass') {
      grp.add(mesh(extrude(g.cabin, g.W * g.cabinW, g.smooth, 0.06), mats.glass));
      // roof panel in body colour
      const roofPts = g.cabin.map(([x, y]) => [x * 0.86, y + 0.02]).filter((p, i, arr) => p[1] >= Math.max(...arr.map((q) => q[1])) - 0.08);
      const xs = roofPts.map((p) => p[0]);
      const roof = mesh(new THREE.BoxGeometry(Math.max(0.4, Math.max(...xs) - Math.min(...xs) + 0.3), 0.05, g.W * g.cabinW * 0.92),
        ctx.paint ? ctx.bodyMat : mats.primer, (Math.max(...xs) + Math.min(...xs)) / 2, Math.max(...g.cabin.map((p) => p[1])) + 0.03, 0);
      grp.add(roof);
    } else if (g.cabinType === 'windshield') {
      const ws = mesh(new THREE.BoxGeometry(0.04, 0.32, g.W * 0.82), mats.glass, 0.35, 0.86, 0); ws.rotation.z = -0.5; grp.add(ws);
      const frame = mesh(new THREE.BoxGeometry(0.05, 0.05, g.W * 0.84), mats.chrome, 0.27, 1.0, 0); grp.add(frame);
      for (const s of [1, -1]) { const hr = mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 16, Math.PI), mats.chrome, -0.85, 0.76, s * 0.32); hr.rotation.y = Math.PI / 2; grp.add(hr); }
    } else {
      // halo cockpit protection + airbox
      const halo = mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 24, Math.PI), mats.dark, -0.4, 0.82, 0); halo.rotation.x = -Math.PI / 2; halo.rotation.z = Math.PI / 2; grp.add(halo);
      grp.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 8), mats.dark, -0.1, 0.72, 0));
      grp.add(mesh(new THREE.BoxGeometry(0.7, 0.32, 0.34), ctx.paint ? ctx.bodyMat : mats.primer, -1.15, 0.92, 0));
    }
    return grp;
  },
  lights(g) {
    const grp = new THREE.Group();
    const { fx, fy, rx, ry } = g.lights;
    const zOff = g.cabinType === 'halo' ? 0.22 : g.W * 0.32;
    for (const s of [1, -1]) {
      grp.add(mesh(new THREE.BoxGeometry(0.08, 0.1, 0.32), mats.head, fx, fy, s * zOff));
      grp.add(mesh(new THREE.BoxGeometry(0.06, 0.08, 0.36), mats.tail, rx, ry, s * zOff));
    }
    return grp;
  },
  aero(g, ctx) {
    const grp = new THREE.Group();
    const m = ctx.paint ? ctx.bodyMat : mats.dark;
    if (g.aero === 'wing') {
      for (const s of [0.5, -0.5]) grp.add(mesh(new THREE.BoxGeometry(0.06, 0.26, 0.06), mats.dark, -1.95, 1.02, s));
      grp.add(mesh(new THREE.BoxGeometry(0.4, 0.05, g.W * 0.95), m, -2.0, 1.16, 0));
    } else if (g.aero === 'rack') {
      for (const s of [1, -1]) grp.add(mesh(new THREE.BoxGeometry(2.4, 0.06, 0.06), mats.dark, -0.75, 1.74, s * g.W * 0.38));
      for (const x of [0.2, -0.75, -1.7]) grp.add(mesh(new THREE.BoxGeometry(0.06, 0.06, g.W * 0.8), mats.dark, x, 1.76, 0));
    } else if (g.aero === 'lip') {
      grp.add(mesh(new THREE.BoxGeometry(0.3, 0.05, g.W * 0.8), m, -1.85, 0.8, 0));
      grp.add(mesh(new THREE.BoxGeometry(0.25, 0.06, g.W * 0.9), mats.chrome, 2.12, 0.3, 0));
    } else {
      grp.add(mesh(new THREE.BoxGeometry(0.45, 0.05, 1.9), m, 2.25, 0.16, 0));
      for (const s of [1, -1]) grp.add(mesh(new THREE.BoxGeometry(0.5, 0.18, 0.04), m, 2.25, 0.22, s * 0.95));
      grp.add(mesh(new THREE.BoxGeometry(0.4, 0.06, 1.1), m, -2.25, 1.05, 0));
      grp.add(mesh(new THREE.BoxGeometry(0.4, 0.05, 1.1), m, -2.2, 0.92, 0));
      for (const s of [1, -1]) grp.add(mesh(new THREE.BoxGeometry(0.5, 0.42, 0.04), m, -2.22, 0.88, s * 0.56));
    }
    return grp;
  },
  paint(g) {
    const grp = new THREE.Group();
    // twin racing stripes across the top
    const top = Math.max(...g.top.filter((p) => p[0] > 0.8).map((p) => p[1]));
    if (g.cabinType === 'halo') {
      grp.add(mesh(new THREE.BoxGeometry(1.6, 0.02, 0.12), mats.stripe, 1.0, 0.5, 0));
    } else {
      for (const s of [0.1, -0.1]) grp.add(mesh(new THREE.BoxGeometry(1.1, 0.02, 0.14), mats.stripe, 1.5, top + 0.02, s * g.W));
    }
    return grp;
  },
};

function ghostify(obj) {
  const out = new THREE.Group();
  obj.updateMatrixWorld(true);
  obj.traverse((m) => {
    if (!m.isMesh) return;
    const fill = new THREE.Mesh(m.geometry, ghostFill);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 28), ghostLine);
    for (const o of [fill, edges]) { o.matrixAutoUpdate = false; o.matrix.copy(m.matrixWorld); out.add(o); }
  });
  return out;
}

/**
 * Build a car. `built` is the list of finished part ids; others render as a
 * blueprint ghost when `ghost` is true.
 */
export function buildCar(modelId, built = [], color = '#d7263d', { ghost = true } = {}) {
  const g = GEO[modelId] || GEO.gt;
  const set = new Set(built);
  const ctx = { paint: set.has('paint'), bodyMat: paintMat(color) };
  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(CAR_SCALE);
  root.add(inner);
  for (const p of PARTS) {
    const part = builders[p.id](g, ctx);
    part.name = p.id;
    if (set.has(p.id)) inner.add(part);
    else if (ghost && p.id !== 'paint') { const gh = ghostify(part); gh.name = 'ghost-' + p.id; inner.add(gh); }
  }
  root.userData.length = g.L * CAR_SCALE;
  return root;
}

export function carPart(root, partId) { return root.children[0].getObjectByName(partId); }
