import { esc } from '../utils.js';
import { gsap } from './motion.js';

/** A paper slip that slides in at the bottom right. */
export function toast(text, kind = '') {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  const label = kind === 'good' ? 'Nice' : kind === 'warn' ? 'Heads up' : 'Note';
  el.innerHTML = `<small>${label}</small><span>${esc(text)}</span>`;
  box.appendChild(el);
  gsap.fromTo(el, { y: 30, opacity: 0, rotate: -1.5 }, { y: 0, opacity: 1, rotate: 0, duration: 0.6, ease: 'expo.out' });
  gsap.to(el, { x: 40, opacity: 0, duration: 0.4, delay: 3.6, ease: 'power2.in', onComplete: () => el.remove() });
}

/** Paper confetti: flat squares and strips that flutter as they fall. */
export function confetti(n = 120) {
  const colors = ['#e2492f', '#2f5d50', '#b8893b', '#1a1814', '#2d5da8', '#f2eee6'];
  const layer = document.createElement('div');
  layer.className = 'confetti';
  document.body.appendChild(layer);
  const W = innerWidth, H = innerHeight;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    const strip = Math.random() < 0.35;
    p.style.width = (strip ? 4 : 8 + Math.random() * 6) + 'px';
    p.style.height = (strip ? 16 + Math.random() * 10 : 8 + Math.random() * 6) + 'px';
    p.style.background = colors[i % colors.length];
    layer.appendChild(p);
    const x0 = W / 2 + (Math.random() - 0.5) * 200, y0 = H * 0.35;
    gsap.set(p, { x: x0, y: y0, rotate: Math.random() * 360 });
    gsap.to(p, { x: x0 + (Math.random() - 0.5) * W * 0.9, y: y0 - 120 - Math.random() * 260, duration: 0.7, ease: 'power3.out' });
    gsap.to(p, { y: H + 40, duration: 2.2 + Math.random() * 1.4, delay: 0.6, ease: 'power1.in' });
    gsap.to(p, { rotate: `+=${360 + Math.random() * 720}`, rotateX: 720, duration: 3.2, ease: 'none' });
  }
  setTimeout(() => layer.remove(), 4800);
}

export function beep() {
  try {
    const ctx = new AudioContext();
    [0, 0.25, 0.5].forEach((t, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = [660, 880, 990][i]; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.15, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.22);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.25);
    });
  } catch { /* audio unavailable */ }
}

/** A tiny tick sound when a task is checked. */
export function tick() {
  try {
    const ctx = new AudioContext(), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(1400, ctx.currentTime); o.frequency.exponentialRampToValueAtTime(700, ctx.currentTime + 0.08);
    g.gain.setValueAtTime(0.06, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.13);
  } catch { /* audio unavailable */ }
}
