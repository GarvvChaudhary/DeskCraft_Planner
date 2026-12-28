import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DESK, ROOM } from './rooms.js';
import { wood, matte, ceramic, brushed, emissive, fabric } from './materials.js';
import { contactShadow } from './cars.js';

// Decor registry. Add an entry here to add a new shop item: it needs an id,
// a price, a fixed slot position and a build() that returns an Object3D.
const T = DESK.top;
const rb = (w, h, d, r = 0.006) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function mesh(g, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
function shadow(g, w, d, o = 0.5) { const s = contactShadow(w, d, o); s.position.y = 0.002; g.add(s); }
const gold = () => new THREE.MeshPhysicalMaterial({ color: 0xd9a845, metalness: 1, roughness: 0.22, clearcoat: 0.3 });

export const DECOR = [
  {
    id: 'globe', name: 'Desk Globe', cost: 60, icon: 'globeD', desc: 'For the travel goals on your bucket list.',
    build() {
      const g = new THREE.Group();
      mesh(g, lathe([[0, 0], [0.055, 0], [0.058, 0.006], [0.05, 0.016], [0.012, 0.024], [0, 0.024]]), wood({ light: '#6b4a32', dark: '#3e2a1c', seed: 21 }));
      mesh(g, new THREE.CylinderGeometry(0.004, 0.004, 0.06, 10), gold(), 0, 0.05, 0);
      const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
      x.fillStyle = '#d9ccb0'; x.fillRect(0, 0, 1024, 512);
      x.strokeStyle = 'rgba(90,70,40,.25)'; for (let i = 0; i < 1024; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.stroke(); } for (let j = 0; j < 512; j += 64) { x.beginPath(); x.moveTo(0, j); x.lineTo(1024, j); x.stroke(); }
      x.fillStyle = '#8a6b45';
      let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 26; i++) { x.beginPath(); const cx = r() * 1024, cy = 80 + r() * 350; for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, rr = 30 + r() * 60; x.lineTo(cx + Math.cos(a) * rr * 1.4, cy + Math.sin(a) * rr); } x.fill(); }
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const ball = mesh(g, new THREE.SphereGeometry(0.075, 48, 32), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.2 }), 0, 0.125, 0);
      ball.rotation.z = 0.41; ball.name = 'spin';
      const arc = mesh(g, new THREE.TorusGeometry(0.082, 0.003, 8, 64, Math.PI * 1.15), gold(), 0, 0.125, 0); arc.rotation.z = Math.PI / 2 + 0.41 - 0.2;
      shadow(g, 0.16, 0.16, 0.5);
      return g;
    },
    pos: [-0.72, T, -1.72],
  },
  {
    id: 'trophy', name: 'Golden Trophy', cost: 90, icon: 'trophy', desc: 'A reminder of every streak you have kept.',
    build() {
      const g = new THREE.Group(), au = gold();
      mesh(g, rb(0.075, 0.03, 0.075, 0.004), wood({ light: '#2b211a', dark: '#140e0a', seed: 23, coat: 0.8 }), 0, 0.015, 0);
      mesh(g, rb(0.05, 0.008, 0.002, 0.001), au, 0, 0.016, 0.0385);
      const cup = mesh(g, lathe([[0, 0.03], [0.022, 0.03], [0.014, 0.036], [0.006, 0.05], [0.006, 0.075], [0.012, 0.085], [0.04, 0.12], [0.046, 0.16], [0.044, 0.162], [0.038, 0.122], [0.01, 0.09], [0, 0.09]], 64), au);
      cup.material.side = THREE.DoubleSide;
      for (const s of [1, -1]) { const h = mesh(g, new THREE.TorusGeometry(0.022, 0.004, 10, 24, Math.PI * 1.2), au, s * 0.045, 0.135, 0); h.rotation.z = s > 0 ? -Math.PI / 2 - 0.3 : Math.PI / 2 + 0.3; }
      shadow(g, 0.14, 0.14, 0.5);
      return g;
    },
    pos: [0.92, T, -2.3],
  },
  {
    id: 'monstera', name: 'Big Monstera', cost: 120, icon: 'plant', desc: 'A tall plant for the corner of the room.',
    build() {
      const g = new THREE.Group();
      mesh(g, lathe([[0, 0], [0.17, 0], [0.2, 0.05], [0.21, 0.4], [0.2, 0.41], [0, 0.4]], 48), ceramic(0x2b2b2e, 0.55));
      mesh(g, new THREE.CircleGeometry(0.195, 32), matte(0x3a2a1e, 1), 0, 0.395, 0).rotation.x = -Math.PI / 2;
      // split-leaf shape: a heart with slits cut in from the edges
      const shape = new THREE.Shape(); const L = 0.32, W = 0.2;
      shape.moveTo(0, 0); shape.bezierCurveTo(W, 0.05, W * 1.1, L * 0.7, 0, L); shape.bezierCurveTo(-W * 1.1, L * 0.7, -W, 0.05, 0, 0);
      for (const s of [1, -1]) for (let k = 0; k < 3; k++) {
        const y = 0.09 + k * 0.06, h = new THREE.Path();
        h.moveTo(s * 0.04, y); h.lineTo(s * 0.12, y + 0.025); h.lineTo(s * 0.12, y + 0.036); h.lineTo(s * 0.045, y + 0.014); h.closePath();
        shape.holes.push(h);
      }
      const leafGeo = new THREE.ShapeGeometry(shape, 14); const p = leafGeo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -0.25 * (y / L) ** 2 * L + Math.abs(x) * 0.25); }
      leafGeo.computeVertexNormals();
      const leafM = new THREE.MeshPhysicalMaterial({ color: 0x1f5a32, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
      const stemM = matte(0x3f6b34, 0.7);
      let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + r() * 0.4, h = 0.55 + r() * 0.75, out = 0.18 + h * 0.3;
        const end = new THREE.Vector3(Math.cos(a) * out, 0.4 + h, Math.sin(a) * out);
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(Math.cos(a) * 0.03, 0.4, Math.sin(a) * 0.03), new THREE.Vector3(Math.cos(a) * out * 0.3, 0.4 + h * 0.8, Math.sin(a) * out * 0.3), end);
        mesh(g, new THREE.TubeGeometry(curve, 16, 0.006, 6), stemM);
        const leaf = mesh(g, leafGeo, leafM, end.x, end.y, end.z);
        leaf.rotation.set(-1.15 + r() * 0.4, -a + Math.PI / 2, 0, 'YXZ'); leaf.scale.setScalar(0.85 + r() * 0.5);
      }
      shadow(g, 0.9, 0.9, 0.5);
      return g;
    },
    pos: [2.3, 0, -2.05],
  },
  {
    id: 'poster', name: 'Motivation Print', cost: 80, icon: 'poster', desc: '“Small steps, every day.” Framed in oak.',
    build() {
      const c = document.createElement('canvas'); c.width = 600; c.height = 800; const x = c.getContext('2d');
      x.fillStyle = '#efe9dd'; x.fillRect(0, 0, 600, 800);
      x.fillStyle = '#e2492f'; x.beginPath(); x.arc(300, 330, 170, Math.PI, 0); x.fill();
      x.fillStyle = '#1a1814'; for (let i = 0; i < 6; i++) x.fillRect(150 + i * 50, 330 - (i + 1) * 30, 40, (i + 1) * 30);
      x.font = 'italic 300 64px Georgia, serif'; x.textAlign = 'center'; x.fillText('Small steps,', 300, 520); x.fillText('every day.', 300, 600);
      x.font = '500 18px monospace'; x.fillStyle = '#5e584e'; x.fillText('DESKCRAFT  ·  NO. 1', 300, 720);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const g = new THREE.Group();
      mesh(g, rb(0.58, 0.78, 0.028, 0.004), wood({ light: '#c79a6b', dark: '#94643c', seed: 31 }));
      mesh(g, new THREE.PlaneGeometry(0.52, 0.72), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), 0, 0, 0.0145);
      mesh(g, new THREE.PlaneGeometry(0.52, 0.72), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.07, roughness: 0.02, clearcoat: 1 }), 0, 0, 0.016);
      return g;
    },
    pos: [-1.55, 1.65, -ROOM.D / 2 + 0.016],
  },
  {
    id: 'neon', name: 'Neon Ring Light', cost: 100, icon: 'neon', desc: 'Wall-mounted glow that slowly shifts colour.',
    build() {
      const g = new THREE.Group();
      const m = emissive(0x00e5ff, 3);
      mesh(g, new THREE.TorusGeometry(0.28, 0.012, 12, 96), m).castShadow = false;
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; mesh(g, new THREE.CylinderGeometry(0.004, 0.004, 0.03, 8), brushed('#9a9da2'), Math.cos(a) * 0.28, Math.sin(a) * 0.28, -0.015).rotation.x = Math.PI / 2; }
      const l = new THREE.PointLight(0x00e5ff, 2, 2.2, 1.8); l.position.z = 0.2; g.add(l);
      g.userData.tick = (t) => { m.emissive.setHSL((t * 0.05) % 1, 1, 0.55); l.color.copy(m.emissive); };
      return g;
    },
    pos: [1.55, 1.68, -ROOM.D / 2 + 0.035],
  },
  {
    id: 'speaker', name: 'Bookshelf Speakers', cost: 70, icon: 'speaker', desc: 'A pair of walnut speakers either side of the screen.',
    build() {
      const g = new THREE.Group();
      const walnut = wood({ light: '#7a5236', dark: '#4a2f1d', seed: 41, coat: 0.5 });
      for (const s of [1, -1]) {
        const x = s * 0.58;
        mesh(g, rb(0.12, 0.2, 0.15, 0.01), walnut, x, 0.1, 0);
        mesh(g, rb(0.104, 0.184, 0.004, 0.002), fabric('#202124', { repeat: [2, 3] }), x, 0.1, 0.076);
        const sh = contactShadow(0.2, 0.22, 0.5); sh.position.set(x, 0.002, 0); g.add(sh);
      }
      return g;
    },
    pos: [0, T, -2.36],
  },
];
export const decorById = (id) => DECOR.find((d) => d.id === id);
