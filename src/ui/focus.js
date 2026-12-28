import { logFocus, state } from '../store.js';
import { beep, toast } from './fx.js';
import { pad } from '../utils.js';

/*
 * Pomodoro-style focus timer. It lives outside the planner panels, so it keeps
 * running across tabs and pages, and it is timed against the clock (not by
 * counting ticks), so it stays exact when the browser throttles a background
 * tab. Its state is saved, so a reload picks the session back up.
 *
 * It shows in four places: the dial on Today, the mini timer at the top right
 * of the app, the browser tab (title and a live ring icon), and, on request,
 * a small always-on-top pop-out window that stays visible over other tabs.
 */
const KEY = 'deskcraft.focus';
export const focus = { running: false, phase: 'focus', total: 25 * 60, remaining: 25 * 60, taskId: '', length: 25, endsAt: 0 };
try { Object.assign(focus, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* ignore */ }
let timer = null;
const persist = () => localStorage.setItem(KEY, JSON.stringify(focus));

const fmt = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
const active = () => focus.running || focus.remaining < focus.total;
const phaseName = () => (focus.phase === 'focus' ? 'Focus' : 'Break');

/* ---------- mini timer (top right) ---------- */
const R = 13, C = 2 * Math.PI * R;
const ringSvg = (cls = '') => `<svg class="mt-ring ${cls}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="${R}" class="mt-track"/><circle cx="16" cy="16" r="${R}" class="mt-arc" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>`;
const playIco = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
const pauseIco = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5.5" width="4" height="13" rx="1.2" fill="currentColor"/><rect x="13.5" y="5.5" width="4" height="13" rx="1.2" fill="currentColor"/></svg>';
const popIco = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="14" rx="2"/><rect x="11.5" y="11.5" width="7" height="5.5" rx="1" fill="currentColor" stroke="none"/></svg>';

function mountMini() {
  let el = document.getElementById('mini-timer');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'mini-timer'; el.className = 'mini-timer'; el.hidden = true;
  el.innerHTML = `
    <button class="mt-main" data-mt="open" aria-label="Open the focus timer">
      <span class="mt-face">${ringSvg()}<span class="mt-tomato" aria-hidden="true"></span></span>
      <span class="mt-text"><small class="mt-phase"></small><b class="mt-time">25:00</b></span>
    </button>
    <button class="mt-btn" data-mt="toggle" aria-label="Pause"></button>
    ${'documentPictureInPicture' in window ? `<button class="mt-btn" data-mt="pop" aria-label="Pop out a floating timer" title="Float over other tabs">${popIco}</button>` : ''}`;
  document.querySelector('.topbar')?.append(el);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mt]'); if (!b) return;
    if (b.dataset.mt === 'toggle') toggle();
    if (b.dataset.mt === 'pop') popOut();
    if (b.dataset.mt === 'open') document.dispatchEvent(new CustomEvent('deskcraft:open-focus'));
  });
  return el;
}

/* ---------- live tab icon ---------- */
const baseIcon = document.querySelector('link[rel="icon"]')?.getAttribute('href');
const favCanvas = document.createElement('canvas'); favCanvas.width = favCanvas.height = 64;
let lastFav = '';
function paintFavicon() {
  const link = document.querySelector('link[rel="icon"]'); if (!link) return;
  if (!active()) { if (lastFav) { link.href = baseIcon; lastFav = ''; } return; }
  const frac = focus.remaining / focus.total, key = `${focus.phase}${focus.running}${Math.round(frac * 60)}${Math.ceil(focus.remaining / 60)}`;
  if (key === lastFav) return; lastFav = key;
  const x = favCanvas.getContext('2d');
  x.clearRect(0, 0, 64, 64);
  x.fillStyle = '#1a1814'; x.beginPath(); x.arc(32, 32, 31, 0, Math.PI * 2); x.fill();
  x.lineWidth = 7; x.lineCap = 'round';
  x.strokeStyle = 'rgba(242,238,230,.18)'; x.beginPath(); x.arc(32, 32, 24, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = focus.phase === 'focus' ? '#e2492f' : '#5f8f7c';
  x.beginPath(); x.arc(32, 32, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); x.stroke();
  x.fillStyle = '#f2eee6'; x.font = '600 24px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(focus.running ? String(Math.ceil(focus.remaining / 60)) : '❚❚', 32, 34);
  link.href = favCanvas.toDataURL('image/png');
}

/* ---------- pop-out window (Document Picture-in-Picture) ---------- */
let pip = null;
async function popOut() {
  if (pip) { pip.focus(); return; }
  try {
    pip = await window.documentPictureInPicture.requestWindow({ width: 220, height: 132 });
  } catch { toast('Your browser blocked the floating timer.', 'warn'); return; }
  const d = pip.document;
  d.head.innerHTML = `<title>Focus · DeskCraft</title><style>${PIP_CSS}</style>`;
  d.body.innerHTML = `<div class="pip">
      <div class="face">${ringSvg('big')}<span class="tomato"></span></div>
      <div class="txt"><small class="mt-phase"></small><b class="mt-time"></b>
        <div class="row"><button data-mt="toggle"></button><button data-mt="reset" title="Reset">↺</button></div></div>
    </div>`;
  d.body.addEventListener('click', (e) => { const b = e.target.closest('[data-mt]'); if (!b) return; if (b.dataset.mt === 'toggle') toggle(); else reset(); });
  pip.addEventListener('pagehide', () => { pip = null; });
  paint();
}
const PIP_CSS = `
  html,body{margin:0;height:100%;background:#1a1814;color:#f2eee6;font-family:'IBM Plex Sans',system-ui,sans-serif;overflow:hidden}
  .pip{height:100%;display:flex;align-items:center;gap:16px;padding:0 18px}
  .face{position:relative;width:74px;height:74px;flex:none}
  .mt-ring{width:100%;height:100%;transform:rotate(-90deg)}
  .mt-track{fill:none;stroke:rgba(242,238,230,.14);stroke-width:3}
  .mt-arc{fill:none;stroke:#e2492f;stroke-width:3;stroke-linecap:round;transition:stroke-dashoffset 1s linear}
  .break .mt-arc{stroke:#5f8f7c}
  .tomato{position:absolute;left:50%;top:50%;width:26px;height:24px;margin:-11px 0 0 -13px;border-radius:50% 50% 46% 46%;background:radial-gradient(circle at 35% 35%,#ff7a5c,#e2492f 60%,#b8341f)}
  .tomato::before{content:'';position:absolute;left:50%;top:-5px;width:12px;height:7px;margin-left:-6px;background:#4f8a1f;clip-path:polygon(50% 100%,0 20%,30% 40%,50% 0,70% 40%,100% 20%)}
  .running .tomato{animation:bob 2.4s ease-in-out infinite}
  @keyframes bob{50%{transform:translateY(-3px) rotate(-4deg)}}
  .txt small{display:block;font:500 10px ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:#a9a093}
  .txt b{display:block;font:300 36px/1.05 Georgia,serif;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
  .row{display:flex;gap:6px;margin-top:6px}
  button{all:unset;cursor:pointer;width:28px;height:28px;border-radius:50%;background:rgba(242,238,230,.1);display:grid;place-items:center;font-size:14px;color:#f2eee6}
  button:hover{background:rgba(242,238,230,.2)}
  button svg{width:14px;height:14px}`;

/* ---------- paint everything ---------- */
function paint() {
  const t = fmt(focus.remaining), frac = focus.remaining / focus.total;
  const el = document.getElementById('focus-time'); if (el) el.textContent = t;
  const ph = document.getElementById('focus-phase'); if (ph) ph.textContent = phaseName();
  const btn = document.getElementById('focus-toggle'); if (btn) btn.textContent = focus.running ? 'Pause' : focus.remaining < focus.total ? 'Resume' : 'Start';
  const arc = document.getElementById('focus-arc'); if (arc) arc.style.strokeDashoffset = String(frac);
  document.querySelector('.dial')?.classList.toggle('running', focus.running);

  const roots = [mountMini()];
  if (pip) roots.push(pip.document.body);
  roots.forEach((root) => {
    root.querySelectorAll('.mt-time').forEach((n) => { n.textContent = t; });
    root.querySelectorAll('.mt-phase').forEach((n) => { n.textContent = focus.running ? phaseName() : 'Paused'; });
    root.querySelectorAll('.mt-arc').forEach((n) => { n.style.strokeDashoffset = String(C * (1 - frac)); });
    root.querySelectorAll('[data-mt="toggle"]').forEach((n) => { n.innerHTML = focus.running ? pauseIco : playIco; n.setAttribute('aria-label', focus.running ? 'Pause' : 'Resume'); });
    const box = root.classList.contains('mini-timer') ? root : root.firstElementChild;
    box?.classList.toggle('running', focus.running);
    box?.classList.toggle('break', focus.phase === 'break');
  });
  const mini = roots[0];
  if (mini.hidden === active()) { mini.hidden = !active(); if (!mini.hidden) mini.animate([{ opacity: 0, transform: 'translateY(-8px) scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1.3)' }); }
  document.body.classList.toggle('has-timer', active());

  document.title = active() ? `${focus.running ? '' : '❚❚ '}${t} · ${phaseName()} · DeskCraft` : 'DeskCraft Planner';
  paintFavicon();
}

function run() {
  clearInterval(timer);
  if (!focus.running) return;
  timer = setInterval(tick, 250);
}
export function setLength(min) { if (focus.running) return; focus.length = min; focus.phase = 'focus'; focus.total = focus.remaining = min * 60; persist(); paint(); }
export function toggle() {
  focus.running = !focus.running;
  if (focus.running) focus.endsAt = Date.now() + focus.remaining * 1000;
  persist(); run(); paint();
}
export function reset() { focus.running = false; clearInterval(timer); focus.phase = 'focus'; focus.total = focus.remaining = focus.length * 60; persist(); paint(); }

let lastShown = -1;
function tick() {
  focus.remaining = Math.max(0, Math.round((focus.endsAt - Date.now()) / 1000));
  if (focus.remaining <= 0) return finish();
  if (focus.remaining !== lastShown) { lastShown = focus.remaining; paint(); }
}
function finish() {
  beep();
  if (focus.phase === 'focus') {
    const t = state.tasks.find((x) => x.id === focus.taskId);
    logFocus(focus.length, t?.title);
    toast(`Focus session done: ${focus.length} min logged. Take a break.`, 'good');
    notify('Focus session complete', 'Time for a short break.');
    focus.phase = 'break'; focus.total = focus.remaining = (focus.length >= 50 ? 10 : 5) * 60;
    focus.endsAt = Date.now() + focus.remaining * 1000; // the break starts on its own
  } else {
    toast('Break over. Ready for another round?');
    notify('Break over', 'Ready for another focus round?');
    focus.running = false; clearInterval(timer);
    focus.phase = 'focus'; focus.total = focus.remaining = focus.length * 60;
  }
  persist(); paint();
}
function notify(title, body) {
  if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(title, { body });
}

// Resume a session that was running before a reload (it may have finished meanwhile).
if (focus.running) { if (Date.now() >= focus.endsAt) finish(); else { focus.remaining = Math.round((focus.endsAt - Date.now()) / 1000); run(); } }
document.addEventListener('visibilitychange', () => focus.running && tick());
queueMicrotask(paint);

export { paint as paintFocus };
