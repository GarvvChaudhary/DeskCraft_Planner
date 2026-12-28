import * as THREE from 'three';

// Procedural PBR textures, generated once on canvases: albedo, roughness and
// a normal map derived from a height field. No downloaded assets needed.

/* ---------- seeded noise ---------- */
function rng(seed = 1) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function valueNoise(w, h, cell, rand) {
  const gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2;
  const grid = Array.from({ length: gw * gh }, rand);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const g = (i, j) => grid[((j % gh) * gw) + (i % gw)];
    const a = g(x0, y0) + (g(x0 + 1, y0) - g(x0, y0)) * sx;
    const b = g(x0, y0 + 1) + (g(x0 + 1, y0 + 1) - g(x0, y0 + 1)) * sx;
    out[y * w + x] = a + (b - a) * sy;
  }
  return out;
}
function fbm(w, h, base, oct, seed) {
  const rand = rng(seed), out = new Float32Array(w * h);
  let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) { const n = valueNoise(w, h, Math.max(2, base / 2 ** o), rand); for (let i = 0; i < out.length; i++) out[i] += n[i] * amp; tot += amp; amp *= 0.5; }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}

/* ---------- canvas helpers ---------- */
function toTexture(canvas, { srgb = false, repeat = [1, 1] } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function fieldCanvas(w, h, f) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, gg, b] = f(x, y, y * w + x); const i = (y * w + x) * 4;
    img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
function normalFromHeight(hf, w, h, strength = 2) {
  return fieldCanvas(w, h, (x, y) => {
    const H = (xx, yy) => hf[((yy + h) % h) * w + ((xx + w) % w)];
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    return [(-dx / l * 0.5 + 0.5) * 255, (dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
  });
}
const hex2rgb = (hex) => { const c = new THREE.Color(hex); return [c.r * 255, c.g * 255, c.b * 255]; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const cache = new Map();
const memo = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

/* ---------- wood ---------- */
/** Wood grain (optionally as planks). Returns a MeshPhysicalMaterial. */
export function wood({ light = '#c79a6b', dark = '#8a5a35', planks = 0, repeat = [1, 1], gloss = 0.45, seed = 3, coat = 0.25 } = {}) {
  const key = `wood${light}${dark}${planks}${seed}`;
  const maps = memo(key, () => {
    const W = 512, H = 512;
    const n = fbm(W, H, 96, 4, seed), fine = fbm(W, H, 4, 2, seed + 7);
    const L = hex2rgb(light), D = hex2rgb(dark);
    const rand = rng(seed + 11);
    const rows = planks || 1;
    const plankTone = Array.from({ length: rows * 4 }, () => 0.85 + rand() * 0.3);
    const offs = Array.from({ length: rows }, () => rand() * W);
    const height = new Float32Array(W * H);
    const albedo = fieldCanvas(W, H, (x, y, i) => {
      const row = Math.floor((y / H) * rows);
      const seg = planks ? Math.floor(((x + offs[row]) % W) / (W / 2)) : 0;
      const yy0 = (y % (H / rows)) + row * 37;
      const ring = Math.sin((yy0 + n[i] * 34 + Math.sin(x * 0.008 + row * 2) * 5) * 0.32) * 0.5 + 0.5;
      const streak = Math.sin((yy0 * 3.1 + fine[i] * 9)) * 0.5 + 0.5;
      let t = Math.pow(ring, 5) * 0.45 + streak * 0.12 + n[i] * 0.3 + fine[i] * 0.13;
      let c = mix(L, D, t);
      const tone = planks ? plankTone[row * 4 + seg] : 1;
      c = c.map((v) => v * tone);
      let hgt = 0.5 - t * 0.25;
      if (planks) {
        const yy = (y / H) * rows - row, xx = ((x + offs[row]) % (W / 2));
        if (yy < 0.012 || xx < 2) { c = c.map((v) => v * 0.45); hgt = 0; }
      }
      height[i] = hgt;
      return c;
    });
    const rough = fieldCanvas(W, H, (x, y, i) => { const v = (0.55 + (fine[i] - 0.5) * 0.3 + (height[i] === 0 ? 0.3 : 0)) * 255; return [v, v, v]; });
    return { albedo, rough, normal: normalFromHeight(height, W, H, 3) };
  });
  return new THREE.MeshPhysicalMaterial({
    map: toTexture(maps.albedo, { srgb: true, repeat }), roughnessMap: toTexture(maps.rough, { repeat }), normalMap: toTexture(maps.normal, { repeat }),
    normalScale: new THREE.Vector2(0.6, 0.6), roughness: gloss * 1.6, clearcoat: coat, clearcoatRoughness: 0.35,
  });
}

/* ---------- plaster / limewash ---------- */
export function plaster(color = '#ebe6dd', { repeat = [2, 1], seed = 5, strength = 1.2 } = {}) {
  const maps = memo(`plaster${color}${seed}`, () => {
    const W = 512, H = 512, n = fbm(W, H, 128, 5, seed), f = fbm(W, H, 4, 2, seed + 1);
    const C = hex2rgb(color);
    const albedo = fieldCanvas(W, H, (x, y, i) => C.map((v) => v * (0.94 + n[i] * 0.09)));
    const hf = new Float32Array(W * H); for (let i = 0; i < hf.length; i++) hf[i] = n[i] * 0.6 + f[i] * 0.15;
    return { albedo, normal: normalFromHeight(hf, W, H, strength) };
  });
  return new THREE.MeshStandardMaterial({ map: toTexture(maps.albedo, { srgb: true, repeat }), normalMap: toTexture(maps.normal, { repeat }), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.92 });
}

/* ---------- fabric (woven) ---------- */
export function fabric(color = '#3a3d44', { repeat = [6, 6], rough = 0.95, seed = 9 } = {}) {
  const maps = memo(`fabric${color}${seed}`, () => {
    const W = 256, H = 256, n = fbm(W, H, 8, 2, seed);
    const C = hex2rgb(color);
    const hf = new Float32Array(W * H);
    const albedo = fieldCanvas(W, H, (x, y, i) => {
      const weave = (Math.sin(x * 0.8) * Math.sin(y * 0.8) > 0 ? 1 : 0.6) * (0.8 + n[i] * 0.3);
      hf[i] = weave * 0.5;
      return C.map((v) => v * (0.85 + weave * 0.18));
    });
    return { albedo, normal: normalFromHeight(hf, W, H, 2.5) };
  });
  return new THREE.MeshPhysicalMaterial({ map: toTexture(maps.albedo, { srgb: true, repeat }), normalMap: toTexture(maps.normal, { repeat }), roughness: rough, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color(color).multiplyScalar(1.6) });
}

/* ---------- rug (wool pile) ---------- */
export function rug(color = '#6b6f73', { pattern = 'plain', repeat = [1, 1], seed = 13, accent = '#b8a88c' } = {}) {
  const maps = memo(`rug${color}${pattern}${seed}`, () => {
    const W = 512, H = 512, n = fbm(W, H, 3, 2, seed), big = fbm(W, H, 90, 3, seed + 3);
    const C = hex2rgb(color), A = hex2rgb(accent);
    const hf = new Float32Array(W * H);
    const albedo = fieldCanvas(W, H, (x, y, i) => {
      let c = C;
      if (pattern === 'border') { const e = Math.min(x, y, W - x, H - y); if (e > 22 && e < 34) c = A; else if (e > 46 && e < 50) c = A; }
      if (pattern === 'abstract') { const v = Math.sin(x * 0.02 + big[i] * 6) * Math.cos(y * 0.015 - big[i] * 4); if (v > 0.55) c = A; }
      hf[i] = n[i];
      return c.map((v) => v * (0.82 + n[i] * 0.3));
    });
    return { albedo, normal: normalFromHeight(hf, W, H, 4) };
  });
  return new THREE.MeshStandardMaterial({ map: toTexture(maps.albedo, { srgb: true, repeat }), normalMap: toTexture(maps.normal, { repeat }), roughness: 1 });
}

/* ---------- polished concrete ---------- */
export function concrete(color = '#55575b', { repeat = [3, 3], seed = 21, rough = 0.35 } = {}) {
  const maps = memo(`concrete${color}${seed}`, () => {
    const W = 512, H = 512, n = fbm(W, H, 120, 5, seed), s = fbm(W, H, 3, 1, seed + 2);
    const C = hex2rgb(color);
    const albedo = fieldCanvas(W, H, (x, y, i) => C.map((v) => v * (0.82 + n[i] * 0.3 + (s[i] > 0.9 ? -0.15 : 0))));
    const roughC = fieldCanvas(W, H, (x, y, i) => { const v = (0.5 + (n[i] - 0.5) * 0.8) * 255; return [v, v, v]; });
    return { albedo, rough: roughC };
  });
  return new THREE.MeshStandardMaterial({ map: toTexture(maps.albedo, { srgb: true, repeat }), roughnessMap: toTexture(maps.rough, { repeat }), roughness: rough * 2, metalness: 0.0 });
}

/* ---------- brushed metal ---------- */
export function brushed(color = '#c9ccd1', { rough = 0.32 } = {}) {
  const maps = memo(`brushed`, () => {
    const W = 256, H = 256, rand = rng(4);
    const rows = Array.from({ length: H }, () => rand());
    return { rough: fieldCanvas(W, H, (x, y) => { const v = (0.45 + rows[y] * 0.3) * 255; return [v, v, v]; }) };
  });
  return new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: rough * 2, roughnessMap: toTexture(maps.rough, { repeat: [1, 1] }), clearcoat: 0.2 });
}

/** Ambient-occlusion style gradient: darkens toward chosen edges of a plane. */
export function edgeShade({ top = 0.25, bottom = 0.35, left = 0.3, right = 0.3, size = 0.12 } = {}) {
  const W = 256, H = 256;
  const c = fieldCanvas(W, H, (x, y) => {
    const u = x / (W - 1), v = y / (H - 1);
    const f = (d, s) => 1 - s * Math.exp(-d / size);
    const k = f(v, top) * f(1 - v, bottom) * f(u, left) * f(1 - u, right);
    const g = k * 255; return [g, g, g];
  });
  const t = new THREE.CanvasTexture(c); return t;
}

/** Simple ceramic / lacquer. */
export const ceramic = (color, rough = 0.25) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 0.8, clearcoatRoughness: 0.1 });
export const matte = (color, rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
export const emissive = (color, intensity = 2) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, toneMapped: false });
