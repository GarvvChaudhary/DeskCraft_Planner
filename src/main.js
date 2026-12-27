import { state, on, plannerStreak, dayStats, nextUnbuilt, setRoom, checkDailyBuild, save } from './store.js';
import { ROOMS, PARTS, modelById, partById } from './data.js';
import { today } from './utils.js';
import { createScene } from './scene/scene.js';
import { renderToday } from './ui/today.js';
import { renderHabits } from './ui/habits.js';
import { renderStats, destroyStats } from './ui/stats.js';
import { renderBucket } from './ui/bucket.js';
import { renderGarage, renderShop } from './ui/garage.js';
import { renderSettings } from './ui/settings.js';
import { toast, confetti } from './ui/fx.js';
import { savePano, loadPanoUrl } from './pano.js';

const $ = (s) => document.querySelector(s);
const caption = $('#caption');
const scene = createScene($('#canvas'), {
  onCaption: (t) => { caption.textContent = t; caption.classList.toggle('show', !!t); },
});

/* ---------- pages: room (left) and planner (right) ---------- */
const PAGE_KEY = 'deskcraft.page';
let page = 'room';
let pauseTimer;
function setPage(p, { instant = false } = {}) {
  page = p;
  localStorage.setItem(PAGE_KEY, p);
  const pages = $('#pages');
  pages.parentElement.scrollLeft = 0;
  if (instant) pages.classList.add('no-anim');
  pages.classList.toggle('show-planner', p === 'planner');
  if (instant) requestAnimationFrame(() => pages.classList.remove('no-anim'));
  document.querySelectorAll('.page-switch [data-page]').forEach((b) => b.classList.toggle('on', b.dataset.page === p));
  $('#page-room').inert = p !== 'room';
  $('#page-planner').inert = p !== 'planner';
  // Stop drawing the 3D room while it's off-screen (after the slide finishes).
  clearTimeout(pauseTimer);
  if (p === 'room') scene.setActive(true);
  else pauseTimer = setTimeout(() => scene.setActive(false), instant ? 0 : 650);
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-page]'); if (b) setPage(b.dataset.page); });
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select')) return;
  if (e.altKey && e.key === 'ArrowRight') setPage('planner');
  if (e.altKey && e.key === 'ArrowLeft') setPage('room');
});
// Planner buttons like "View in 3D" jump to the room page.
const sceneUI = { ...scene, setMode: (m) => { setPage('room'); scene.setMode(m); setViewButtons(m); } };

/* ---------- panels ---------- */
const panels = {
  today: renderToday, habits: renderHabits, stats: renderStats, bucket: renderBucket,
  garage: (el) => renderGarage(el, sceneUI), shop: renderShop, settings: (el) => renderSettings(el, sceneUI),
};
let tab = 'today';
const body = $('#panel-body');
function render() {
  if (tab !== 'stats') destroyStats();
  const y = body.scrollTop;
  body.classList.toggle('wide', tab === 'stats');
  panels[tab](body);
  body.scrollTop = y;
}
function go(t) {
  tab = t;
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  body.scrollTop = 0;
  render();
}
document.querySelector('.tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); });

// Don't re-render while the user is typing in a field — it would steal focus.
let pending = false;
const typing = () => { const a = document.activeElement; return a && body.contains(a) && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !['checkbox', 'range', 'file'].includes(a.type))); };
on('change', () => { header(); if (typing()) { pending = true; return; } render(); });
body.addEventListener('focusout', () => setTimeout(() => { if (pending && !typing()) { pending = false; render(); } }, 0));
on('reload', () => { header(); render(); });
on('nav', (t) => { go(t); setPage('planner'); });

/* ---------- header & build card ---------- */
const roomSel = $('#room-select');
roomSel.innerHTML = ROOMS.map((r) => `<option value="${r.id}">${r.icon} ${r.name}</option>`).join('');
roomSel.addEventListener('change', () => setRoom(roomSel.value));
function header() {
  const cur = state.garage.current, s = dayStats(today()), next = nextUnbuilt();
  $('#hdr-credits').textContent = `🪙 ${state.credits}`;
  $('#hdr-streak').textContent = `🔥 ${plannerStreak()}`;
  $('#hdr-car').textContent = `🚗 ${cur.parts.length}/${PARTS.length}`;
  roomSel.value = state.settings.room;
  const claimed = state.garage.dailyClaims[today()];
  const thr = state.settings.threshold;
  const pctToGoal = s.total ? Math.min(1, s.ratio / thr) : 0;
  $('#build-card').innerHTML = `
    <div class="bc-top"><b>${modelById(cur.modelId).name}</b><span>${cur.parts.length}/${PARTS.length} parts</span></div>
    <div class="bc-parts">${PARTS.map((p) => `<i class="${cur.parts.includes(p.id) ? 'on' : ''}" title="${p.name}">${p.icon}</i>`).join('')}</div>
    <div class="bc-goal">${claimed ? `✅ Today's part: ${partById(claimed)?.name}` : next ? `Today’s unlock: ${next.icon} ${next.name}` : ''}</div>
    ${claimed ? '' : `<div class="bar-wrap thin"><div class="bar" style="width:${pctToGoal * 100}%"></div></div>`}`;
}
$('#build-card').addEventListener('click', () => { go('garage'); setPage('planner'); });

/* ---------- camera modes & 360 ---------- */
const viewBar = document.querySelector('.view-bar');
let autoRot = false;
function setViewButtons(m) { viewBar.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === m)); $('#pano-bar').hidden = m !== '360'; }
viewBar.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'auto-rot') { autoRot = !autoRot; b.classList.toggle('on', autoRot); scene.setAutoRotate(autoRot); return; }
  const m = b.dataset.mode;
  scene.setMode(m); setViewButtons(m); scene.setAutoRotate(autoRot);
  if (m === '360') { const url = await loadPanoUrl(); if (url) setTimeout(() => scene.setPanorama(url), 1300); }
});
on('tour-end', () => setViewButtons('orbit'));
$('#pano-file').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  await savePano(f);
  scene.setPanorama(URL.createObjectURL(f));
  toast('Your 360° room photo is saved on this device.', 'good');
});
$('#pano-virtual').addEventListener('click', () => scene.setPanorama(null));

/* ---------- events ---------- */
on('credits', ({ amount }) => { const el = $('#hdr-credits'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add(amount > 0 ? 'bump' : 'bump-neg'); });
on('toast', ({ text, kind }) => toast(text, kind));
on('part-built', ({ partId, how }) => {
  const p = partById(partId);
  toast((how === 'daily' ? `🎉 Daily goal hit! ${p.icon} ${p.name} fitted to your car.` : `${p.icon} ${p.name} fitted.`) + (page === 'planner' ? ' See it in 🏠 Room.' : ''), 'good');
  setViewButtons('car');
  if (how === 'daily') confetti(80);
});
on('car-complete', (c) => { confetti(200); toast(`🏁 ${modelById(c.modelId).name} complete! It's on your trophy shelf. +50 bonus`, 'good'); if (page === 'planner') setPage('room'); setViewButtons('shelf'); });
on('celebrate', ({ text }) => { confetti(160); toast(`🌠 ${text}`, 'good'); });

// Catch a missed unlock (e.g. threshold lowered in settings).
on('change', () => {
  const d = today();
  if (state.garage.dailyClaims[d]) return;
  checkDailyBuild(d);
  if (state.garage.dailyClaims[d]) save({ silent: true });
});
// Day rollover while the app is open.
let lastDay = today();
setInterval(() => { if (today() !== lastDay) { lastDay = today(); header(); render(); } }, 60_000);

header();
render();
setPage(localStorage.getItem(PAGE_KEY) === 'planner' ? 'planner' : 'room', { instant: true });
