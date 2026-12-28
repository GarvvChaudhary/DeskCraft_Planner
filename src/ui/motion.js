import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

let lenis = null, scroller = null;

/** Smooth, inertial scrolling inside the planner sheet. */
export function initScroll(wrapper, content) {
  scroller = wrapper;
  if (reduce) return;
  lenis = new Lenis({ wrapper, content, lerp: 0.11, wheelMultiplier: 0.95, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
export const scrollTop = () => { lenis ? lenis.scrollTo(0, { immediate: true }) : scroller && (scroller.scrollTop = 0); };
export const pauseScroll = (v) => { if (!lenis) return; v ? lenis.stop() : lenis.start(); };

/** Split a headline into per-character spans so letters can rise in. */
function split(el) {
  if (el.dataset.splitDone) return el.querySelectorAll('.ch');
  const walk = (node) => {
    for (const n of [...node.childNodes]) {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const word of n.textContent.split(/(\s+)/)) {
          if (!word) continue;
          if (/^\s+$/.test(word)) { frag.append(word); continue; }
          const w = document.createElement('span'); w.className = 'w';
          for (const c of word) { const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; w.append(s); }
          frag.append(w);
        }
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    }
  };
  walk(el); el.dataset.splitDone = '1';
  return el.querySelectorAll('.ch');
}

/**
 * Reveal a freshly rendered panel. On a tab change everything animates in:
 * headlines letter by letter, blocks staggered as they scroll into view,
 * numbers counting up. On a plain data re-render nothing moves.
 */
export function reveal(root, { animate }) {
  ScrollTrigger.getAll().forEach((t) => t.kill());
  const blocks = [...root.querySelectorAll('[data-rv]')];
  const counts = [...root.querySelectorAll('[data-count]')];
  if (!animate || reduce) { counts.forEach((c) => { c.textContent = c.dataset.count; }); return; }

  root.querySelectorAll('[data-split]').forEach((h) => {
    const chars = split(h);
    gsap.fromTo(chars, { yPercent: 110, rotate: 6 }, { yPercent: 0, rotate: 0, duration: 0.9, ease: 'expo.out', stagger: 0.018, delay: 0.05 });
  });
  gsap.set(blocks, { opacity: 0, y: 28 });
  ScrollTrigger.batch(blocks, {
    scroller, start: 'top 94%', once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07, overwrite: true }),
  });
  counts.forEach((c) => {
    const end = Number(c.dataset.count), o = { v: 0 }, dec = Number(c.dataset.dec || 0);
    c.textContent = '0';
    ScrollTrigger.create({
      trigger: c, scroller, start: 'top 96%', once: true,
      onEnter: () => gsap.to(o, { v: end, duration: 1.4, ease: 'power2.out', onUpdate: () => { c.textContent = o.v.toFixed(dec); } }),
    });
  });
  root.querySelectorAll('[data-draw]').forEach((p) => {
    const len = p.getTotalLength?.() || 300;
    gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', delay: 0.2 });
  });
  requestAnimationFrame(() => ScrollTrigger.refresh());
}

/** "+20" that floats up from where a task was checked. */
export function floatCredit(x, y, amount) {
  if (!amount) return;
  const el = document.createElement('div');
  el.className = 'float-credit'; el.textContent = `${amount > 0 ? '+' : ''}${amount}`;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  document.body.append(el);
  gsap.fromTo(el, { y: 0, opacity: 0, scale: 0.7 }, { y: -64, opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' });
  gsap.to(el, { opacity: 0, y: -96, duration: 0.6, delay: 0.7, ease: 'power2.in', onComplete: () => el.remove() });
}

/** Drive the little car along the road to its new position. */
let lastRoad = 0;
export function driveRoad(root) {
  const road = root.querySelector('.road'); if (!road) return;
  const to = Number(road.dataset.p);
  if (reduce) { road.style.setProperty('--p', to); lastRoad = to; return; }
  const o = { p: lastRoad };
  road.style.setProperty('--p', lastRoad);
  gsap.to(o, { p: to, duration: 1.4, ease: 'power3.inOut', onUpdate: () => road.style.setProperty('--p', o.p) });
  lastRoad = to;
}

/** First-load title card: the wordmark sets, a rule draws, then it lifts away. */
export function intro() {
  const el = document.getElementById('intro');
  if (!el) return Promise.resolve();
  if (reduce) { el.remove(); return Promise.resolve(); }
  const chars = split(el.querySelector('.intro-word'));
  const tl = gsap.timeline({ onComplete: () => el.remove() });
  tl.fromTo(chars, { yPercent: 120 }, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.04 })
    .fromTo(el.querySelector('.intro-rule'), { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: 'power2.inOut' }, 0.2)
    .fromTo(el.querySelector('.intro-sub'), { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5 }, 0.5)
    .to(el, { yPercent: -100, duration: 0.9, ease: 'expo.inOut' }, 1.35);
  return new Promise((r) => setTimeout(r, 1500));
}

/** Slide between the room and the planner with depth: the room recedes. */
export function pageTransition(pagesEl, toPlanner, instant) {
  const room = document.getElementById('page-room'), planner = document.getElementById('page-planner');
  const d = instant || reduce ? 0 : 1.05;
  gsap.to(pagesEl, { xPercent: toPlanner ? -50 : 0, duration: d, ease: 'expo.inOut' });
  gsap.to(room.querySelector('#canvas'), { scale: toPlanner ? 0.92 : 1, filter: toPlanner ? 'brightness(.45)' : 'brightness(1)', duration: d, ease: 'expo.inOut' });
  gsap.fromTo(planner.querySelector('.sheet-wrap'), { x: toPlanner ? 120 : 0 }, { x: 0, duration: d * 1.1, ease: 'expo.out' });
}

export { gsap };
