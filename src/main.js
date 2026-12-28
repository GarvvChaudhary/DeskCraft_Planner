import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './style.css';
import { state, on, plannerStreak, dayStats, nextUnbuilt, setRoom, setLight, checkDailyBuild, save } from './store.js';
import { ROOMS, PARTS, modelById, partById } from './data.js';
import { today } from './utils.js';
import { createScene } from './scene/scene.js';
import { renderToday } from './ui/today.js';
import { renderHabits } from './ui/habits.js';
import { renderYear } from './ui/year.js';
import { renderStats, destroyStats } from './ui/stats.js';
import { renderBucket } from './ui/bucket.js';
import { renderGarage, renderShop } from './ui/garage.js';
import { renderSettings } from './ui/settings.js';
import { toast, confetti } from './ui/fx.js';
import { icon } from './ui/icons.js';
import './ui/tip.js';
import './ui/focus.js';
import { initScroll, reveal, scrollTop, intro, pageTransition, gsap } from './ui/motion.js';
import { savePano, loadPanoUrl } from './pano.js';

const $ = (s) => document.querySelector(s);
const caption = $('#caption');
const scene = createScene($('#canvas'), {
  onCaption: (t) => {
    if (!t) { gsap.to(caption, { opacity: 0, y: 10, duration: 0.3 }); return; }
    caption.textContent = t;
    gsap.fromTo(caption, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out' });
  },
});

/* ---------- pages: room (left) and planner (right) ---------- */
const PAGE_KEY = 'deskcraft.page';
let page = 'room';
let pauseTimer;
function setPage(p, { instant = false } = {}) {
  const changed = p !== page;
  page = p;
  localStorage.setItem(PAGE_KEY, p);
  $('#pages').parentElement.scrollLeft = 0;
  // Re-render the planner before the slide starts, so no heavy DOM work lands mid-animation.
  if (p === 'planner' && changed && !instant) render({ animate: true, delay: 0.45 });
  // Freeze the 3D room on its last frame as soon as we leave; start it before sliding back.
  clearTimeout(pauseTimer);
  if (p === 'room') scene.setActive(true);
  else pauseTimer = setTimeout(() => scene.setActive(false), instant ? 0 : 60);
  pageTransition($('#pages'), p === 'planner', instant);
  document.body.classList.toggle('on-planner', p === 'planner');
  document.body.classList.toggle('on-room', p === 'room');
  document.querySelectorAll('.page-switch [data-page]').forEach((b) => b.classList.toggle('on', b.dataset.page === p));
  moveLine();
  $('#page-room').inert = p !== 'room';
  $('#page-planner').inert = p !== 'planner';
}
function moveLine() {
  const line = $('.page-switch .ps-line'), btn = $(`.page-switch [data-page="${page}"]`);
  if (!line || !btn) return;
  gsap.to(line, { x: btn.offsetLeft, width: btn.offsetWidth, duration: 0.6, ease: 'expo.out' });
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-page]'); if (b) { e.preventDefault(); setPage(b.dataset.page); } });
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select')) return;
  if (e.altKey && e.key === 'ArrowRight') setPage('planner');
  if (e.altKey && e.key === 'ArrowLeft') setPage('room');
});
// Planner buttons like "See it on the desk" jump to the room page.
const sceneUI = { ...scene, setMode: (m) => { setPage('room'); scene.setMode(m); setViewButtons(m); } };

/* ---------- planner sections ---------- */
const panels = {
  today: renderToday, year: renderYear, habits: renderHabits, stats: renderStats, bucket: renderBucket,
  garage: (el) => renderGarage(el, sceneUI), shop: renderShop, settings: (el) => renderSettings(el, sceneUI),
};
let tab = 'today';
const sheet = $('#panel-body'), inner = $('#sheet-inner');
initScroll(sheet, inner);
function render({ animate = false, delay = 0 } = {}) {
  if (tab !== 'stats') destroyStats();
  const y = sheet.scrollTop;
  inner.dataset.tab = tab;
  panels[tab](inner);
  if (!animate) sheet.scrollTop = y;
  reveal(inner, { animate, delay });
}
const markTab = () => document.querySelectorAll('.index [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
function go(t) {
  if (t === tab) return;
  tab = t; markTab();
  gsap.to(inner, {
    opacity: 0, y: -12, duration: 0.22, ease: 'power2.in',
    onComplete: () => { scrollTop(); gsap.set(inner, { opacity: 1, y: 0 }); render({ animate: true }); },
  });
}
function openTab(t) { if (page === 'planner') go(t); else { tab = t; markTab(); setPage('planner'); } }
document.querySelector('.index').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); });

// Don't re-render while the user is typing in a field — it would steal focus.
let pending = false;
const typing = () => { const a = document.activeElement; return a && inner.contains(a) && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !['checkbox', 'range', 'file'].includes(a.type))); };
on('change', () => { header(); if (typing()) { pending = true; return; } render(); });
inner.addEventListener('focusout', () => setTimeout(() => { if (pending && !typing()) { pending = false; render(); } }, 0));
on('reload', () => { header(); render(); });
on('room', () => { header(); if (tab === 'shop' || tab === 'settings') render(); });
on('nav', (t) => openTab(t));

/* ---------- header, room picker & build card ---------- */
const picker = $('#room-picker');
function header() {
  const cur = state.garage.current, s = dayStats(today()), next = nextUnbuilt();
  $('#hdr-credits').innerHTML = `${icon('coin')}<b>${state.credits}</b><small>credits</small>`;
  $('#hdr-streak').innerHTML = `${icon('flame')}<b>${plannerStreak()}</b><small>day streak</small>`;
  $('#hdr-car').innerHTML = `${icon('car')}<b>${cur.parts.length}/${PARTS.length}</b><small>parts</small>`;
  const room = ROOMS.find((r) => r.id === state.settings.room) || ROOMS[0];
  picker.innerHTML = ROOMS.map((r) => `<button class="${r.id === room.id ? 'on' : ''}" data-room="${r.id}" title="${r.name}"><span class="tones">${r.tones.slice(0, 3).map((c) => `<i style="background:${c}"></i>`).join('')}</span><span>${r.name.split(' ').slice(-1)[0]}</span></button>`).join('');
  $('#room-title').innerHTML = `<span class="kicker">Now showing</span><b>${room.name}</b>`;
  const lm = state.settings.light || 'auto';
  $('#light-btn').innerHTML = icon(lm === 'day' ? 'sun' : lm === 'night' ? 'moon' : 'auto');
  $('#light-btn').title = `Lighting: ${lm === 'auto' ? 'follows the clock' : 'always ' + lm}`;
  $('#auto-rot').innerHTML = icon('rotate');
  const claimed = state.garage.dailyClaims[today()];
  const thr = state.settings.threshold;
  const toGoal = s.total ? Math.min(1, s.ratio / thr) : 0;
  $('#build-card').innerHTML = `
    <span class="kicker">On the build pad</span>
    <b class="bc-name">${modelById(cur.modelId).name}</b>
    <span class="bc-segs">${PARTS.map((p) => `<i class="${cur.parts.includes(p.id) ? 'on' : ''} ${next?.id === p.id ? 'next' : ''}" data-tt="part" data-part="${p.id}"></i>`).join('')}</span>
    <span class="bc-goal">${claimed ? `Today’s part is fitted: ${partById(claimed)?.name}` : next ? `Next part: ${next.name}` : 'Complete'}</span>
    ${claimed ? '' : `<span class="bc-meter"><i style="width:${toGoal * 100}%"></i></span><span class="bc-sub">${Math.round(toGoal * 100)}% of the way to today’s unlock</span>`}`;
}
picker.addEventListener('click', (e) => { const b = e.target.closest('[data-room]'); if (b) setRoom(b.dataset.room); });
$('#build-card').addEventListener('click', () => openTab('garage'));
$('#light-btn').addEventListener('click', () => {
  const order = ['auto', 'day', 'night'], cur = state.settings.light || 'auto';
  const nx = order[(order.indexOf(cur) + 1) % 3];
  setLight(nx);
  toast(nx === 'auto' ? 'Lighting follows the clock: day from 6:00, night from 18:00.' : `Lighting: always ${nx}.`);
});

/* ---------- camera modes & 360 ---------- */
const viewBar = document.querySelector('.view-bar');
let autoRot = false;
function setViewButtons(m) { viewBar.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === m)); $('#pano-bar').hidden = m !== '360'; }
viewBar.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b || b.id === 'light-btn') return;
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
  toast('Your 360° photo is saved on this device.', 'good');
});
$('#pano-virtual').addEventListener('click', () => scene.setPanorama(null));

/* ---------- events ---------- */
on('credits', ({ amount }) => { gsap.fromTo('#hdr-credits b', { y: amount > 0 ? -8 : 8, opacity: 0.3 }, { y: 0, opacity: 1, duration: 0.7, ease: 'elastic.out(1, .45)' }); });
on('toast', ({ text, kind }) => toast(text, kind));
on('part-built', ({ partId, how }) => {
  const p = partById(partId);
  toast((how === 'daily' ? `Daily goal reached. The ${p.name.toLowerCase()} is on your car.` : `${p.name} fitted.`) + (page === 'planner' ? ' Have a look in the room.' : ''), 'good');
  setViewButtons('car');
  if (how === 'daily') confetti(90);
});
on('car-complete', (c) => { confetti(220); toast(`${modelById(c.modelId).name} is finished and on the shelf. +50 bonus.`, 'good'); if (page === 'planner') setPage('room'); setViewButtons('shelf'); });
on('celebrate', ({ text }) => { confetti(160); toast(text, 'good'); });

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
const startPage = localStorage.getItem(PAGE_KEY) === 'planner' ? 'planner' : 'room';
page = startPage;
render({ animate: false });
setPage(startPage, { instant: true });
document.fonts?.ready.then(moveLine);
intro().then(() => { if (startPage === 'planner') render({ animate: true }); });
addEventListener('resize', moveLine);

// The mini timer opens the focus dial on Today.
document.addEventListener('deskcraft:open-focus', () => {
  if (page !== 'planner') setPage('planner');
  const scrollToDial = () => setTimeout(() => document.querySelector('.dial')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 500);
  if (tab !== 'today') { go('today'); scrollToDial(); } else scrollToDial();
});
