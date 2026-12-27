import * as THREE from 'three';
import { DESK, ROOM } from './rooms.js';

// Decor registry. Add an entry here to add a new shop item: it needs an id,
// a price, a fixed slot position and a build() that returns an Object3D.
const std = (color, roughness = 0.6, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const T = DESK.top;

export const DECOR = [
  {
    id: 'globe', name: 'Desk Globe', cost: 60, icon: '🌍', desc: 'For the travel goals on your bucket list.',
    build() {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.02, 20), std(0x3b2a1e, 0.5)));
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
      x.fillStyle = '#2f6fd6'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#5fbf6a';
      for (let i = 0; i < 18; i++) { x.beginPath(); x.ellipse(Math.random() * 256, 20 + Math.random() * 88, 10 + Math.random() * 25, 6 + Math.random() * 14, Math.random(), 0, 7); x.fill(); }
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.08, 32, 20), std(0xffffff, 0.5, 0, { map: tex })); s.position.y = 0.13; s.rotation.z = 0.4; s.name = 'spin';
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.004, 6, 32, Math.PI), std(0xc9a14a, 0.3, 0.9)); arc.position.y = 0.13; arc.rotation.z = Math.PI / 2 + 0.4;
      g.add(s, arc, new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.06), std(0xc9a14a, 0.3, 0.9)));
      g.children[g.children.length - 1].position.y = 0.04;
      return g;
    },
    pos: [-0.72, T + 0.01, -1.72],
  },
  {
    id: 'trophy', name: 'Golden Trophy', cost: 90, icon: '🏆', desc: 'A reminder of every streak you have kept.',
    build() {
      const gold = std(0xe3b23c, 0.2, 1);
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.08), std(0x1b1b1f, 0.4)); base.position.y = 0.02;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.015, 0.07), gold); stem.position.y = 0.075;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.02, 0.08, 24, 1, true), std(0xe3b23c, 0.2, 1, { side: THREE.DoubleSide })); cup.position.y = 0.15;
      g.add(base, stem, cup);
      for (const s of [1, -1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 6, 12, Math.PI), gold); h.position.set(s * 0.05, 0.155, 0); h.rotation.z = s * -Math.PI / 2; g.add(h); }
      g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      return g;
    },
    pos: [0.92, T, -2.3],
  },
  {
    id: 'monstera', name: 'Big Monstera', cost: 120, icon: '🪴', desc: 'A tall plant for the corner of the room.',
    build() {
      const g = new THREE.Group();
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.38, 24), std(0x2d2d30, 0.7)); pot.position.y = 0.19; pot.castShadow = true; g.add(pot);
      const leafM = std(0x2c6e3f, 0.55, 0, { side: THREE.DoubleSide });
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2, h = 0.6 + Math.random() * 0.7;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, h), std(0x3d7a3a)); stem.position.set(Math.cos(a) * 0.08, 0.38 + h / 2, Math.sin(a) * 0.08); stem.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); g.add(stem);
        const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.17, 12), leafM); leaf.scale.set(1, 1.3, 1);
        leaf.position.set(Math.cos(a) * (0.12 + h * 0.35), 0.38 + h, Math.sin(a) * (0.12 + h * 0.35)); leaf.rotation.set(-1.0, a, 0); leaf.castShadow = true; g.add(leaf);
      }
      return g;
    },
    pos: [2.3, 0, -2.05],
  },
  {
    id: 'poster', name: 'Motivation Poster', cost: 80, icon: '🖼️', desc: '"Small steps, every day." Framed.',
    build() {
      const c = document.createElement('canvas'); c.width = 400; c.height = 560; const x = c.getContext('2d');
      const gr = x.createLinearGradient(0, 0, 0, 560); gr.addColorStop(0, '#1f2a44'); gr.addColorStop(1, '#e76624'); x.fillStyle = gr; x.fillRect(0, 0, 400, 560);
      x.fillStyle = '#fff'; x.font = 'bold 54px system-ui'; x.textAlign = 'center'; x.fillText('SMALL', 200, 230); x.fillText('STEPS,', 200, 295); x.fillText('EVERY', 200, 360); x.fillText('DAY.', 200, 425);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.76, 0.02), std(0x111111, 0.4)));
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })); p.position.z = 0.011; g.add(p);
      return g;
    },
    pos: [-1.55, 1.65, -ROOM.D / 2 + 0.015],
  },
  {
    id: 'neon', name: 'Neon Ring Light', cost: 100, icon: '⭕', desc: 'Wall-mounted glow that slowly shifts colour.',
    build() {
      const g = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ color: 0, emissive: 0x00e5ff, emissiveIntensity: 3 });
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.018, 10, 48), m); g.add(r);
      const l = new THREE.PointLight(0x00e5ff, 1.5, 2, 1.8); l.position.z = 0.2; g.add(l);
      g.userData.tick = (t) => { m.emissive.setHSL((t * 0.05) % 1, 1, 0.55); l.color.copy(m.emissive); };
      return g;
    },
    pos: [1.55, 1.68, -ROOM.D / 2 + 0.03],
  },
  {
    id: 'speaker', name: 'Bookshelf Speakers', cost: 70, icon: '🔊', desc: 'A pair of walnut speakers either side of the screen.',
    build() {
      const g = new THREE.Group();
      for (const s of [1, -1]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.12), std(0x6b4428, 0.6)); b.position.set(s * 0.6, 0.09, 0); b.castShadow = true;
        const cone = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), std(0x111111, 0.8)); cone.position.set(s * 0.6, 0.07, 0.061);
        const tw = new THREE.Mesh(new THREE.CircleGeometry(0.015, 16), std(0x222222, 0.3)); tw.position.set(s * 0.6, 0.14, 0.061);
        g.add(b, cone, tw);
      }
      return g;
    },
    pos: [0, T, -2.36],
  },
];
export const decorById = (id) => DECOR.find((d) => d.id === id);
