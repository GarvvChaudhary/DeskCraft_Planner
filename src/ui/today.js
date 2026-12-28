import { state, tasksOn, dayStats, toggleTask, addTaskWithRepeat, deleteTask, moveTask, updateTask, rollOver, ensureRecurring, nextUnbuilt, setJournal, taskPoints, plannerStreak } from '../store.js';
import { CATEGORIES, QUADRANTS, catById, partById, MOODS } from '../data.js';
import { today, addDays, fmtDate, esc, minutesToHM, parseYmd, pad } from '../utils.js';
import { toast, tick } from './fx.js';
import { icon, carSilhouette } from './icons.js';
import { floatCredit, driveRoad } from './motion.js';
import { dailyLogHtml, daysWithoutHtml, oneLineHtml, bindTrackers, trackerClick } from './trackers.js';
import { focus, toggle as focusToggle, reset as focusReset, setLength, paintFocus } from './focus.js';

let viewDate = today();
let view = 'list';
let advanced = false;

const ROMAN = ['I', 'II', 'III'];
const sortTasks = (ts) => ts.slice().sort((a, b) => (a.done - b.done) || (b.big3 - a.big3) || (a.start || '99:99').localeCompare(b.start || '99:99'));
const dayOfYear = (d) => { const x = parseYmd(d), s = new Date(x.getFullYear(), 0, 0); return Math.floor((x - s) / 864e5); };

/* ---------- natural-language quick add ----------
   "Write report #work !1 @14:00 for 90m * every weekday" */
export function parseQuick(raw) {
  let s = ` ${raw} `;
  const out = { category: null, quadrant: null, start: '', duration: null, big3: false, repeat: 'none' };
  s = s.replace(/\s#(\w+)/g, (_, c) => { const k = c.toLowerCase(); const hit = CATEGORIES.find((x) => x.id.startsWith(k) || x.name.toLowerCase().startsWith(k)); if (hit) { out.category = hit.id; return ' '; } return ` #${c}`; });
  s = s.replace(/\s!([1-4])\b/g, (_, n) => { out.quadrant = 'q' + n; return ' '; });
  s = s.replace(/\s@(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/gi, (_, h, m, ap) => {
    let H = Number(h); if (ap) { ap = ap.toLowerCase(); if (ap === 'pm' && H < 12) H += 12; if (ap === 'am' && H === 12) H = 0; }
    if (H > 23) return _; out.start = `${pad(H)}:${pad(Number(m || 0))}`; return ' ';
  });
  s = s.replace(/\s(?:for\s+)?(\d+(?:\.\d+)?)\s*(h|hr|hrs|hours?|m|min|mins|minutes?)\b/gi, (_, n, u) => { out.duration = Math.round(Number(n) * (u[0].toLowerCase() === 'h' ? 60 : 1)); return ' '; });
  s = s.replace(/\s\*(?=\s)/g, () => { out.big3 = true; return ' '; });
  s = s.replace(/\s(every\s+weekday|weekdays)\b/gi, () => { out.repeat = 'weekdays'; return ' '; });
  s = s.replace(/\s(every\s*day|daily)\b/gi, () => { out.repeat = 'daily'; return ' '; });
  s = s.replace(/\s(every\s+week|weekly)\b/gi, () => { out.repeat = 'weekly'; return ' '; });
  out.title = s.replace(/\s+/g, ' ').trim();
  return out;
}
function previewChips(p) {
  const chips = [];
  if (p.category) chips.push(`<span class="pv"><i style="background:${catById(p.category).color}"></i>${catById(p.category).name}</span>`);
  if (p.quadrant) chips.push(`<span class="pv">${QUADRANTS[p.quadrant].label}</span>`);
  if (p.start) chips.push(`<span class="pv">${icon('clock')}${p.start}</span>`);
  if (p.duration) chips.push(`<span class="pv">${minutesToHM(p.duration)}</span>`);
  if (p.big3) chips.push(`<span class="pv accent">${icon('star')}Big three</span>`);
  if (p.repeat !== 'none') chips.push(`<span class="pv">${icon('repeat')}${{ daily: 'Every day', weekdays: 'Weekdays', weekly: 'Weekly' }[p.repeat]}</span>`);
  return chips.join('');
}

/* ---------- pieces ---------- */
function checkbox(t) {
  return `<button class="chk ${t.done ? 'on' : ''}" data-act="toggle" aria-label="${t.done ? 'Mark not done' : 'Mark done'}">
    <svg viewBox="0 0 24 24"><rect x="2.5" y="2.5" width="19" height="19" rx="5"/><path d="M6.5 12.5l3.6 3.6L17.5 8.6"/></svg></button>`;
}
function taskRow(t) {
  const c = catById(t.category), q = QUADRANTS[t.quadrant];
  const meta = [`<span class="cat"><i style="background:${c.color}"></i>${c.name}</span>`, `<span>${q.label}</span>`];
  if (t.start) meta.push(`<span>${t.start}–${endTime(t.start, t.duration)}</span>`);
  else if (t.duration) meta.push(`<span>${minutesToHM(t.duration)}</span>`);
  if (t.templateId) meta.push(`<span class="rep">${icon('repeat')}</span>`);
  return `<div class="task ${t.done ? 'done' : ''}" data-id="${t.id}">
    ${checkbox(t)}
    <div class="t-main"><div class="t-title"><span>${esc(t.title)}</span></div><div class="t-meta">${meta.join('')}</div></div>
    <span class="pts">+${taskPoints(t)}</span>
    <div class="t-acts">
      <button class="ib ${t.big3 ? 'on' : ''}" data-act="star" title="${t.big3 ? 'Remove from' : 'Add to'} the big three">${icon('star')}</button>
      <button class="ib" data-act="later" title="Move to the next day">${icon('later')}</button>
      <button class="ib" data-act="del" title="Delete">${icon('trash')}</button>
    </div>
  </div>`;
}
function endTime(start, dur) { const [h, m] = start.split(':').map(Number); const e = h * 60 + m + Number(dur || 30); return `${pad(Math.floor(e / 60) % 24)}:${pad(e % 60)}`; }

function hours(ts) {
  const startH = 6, endH = 24, ph = 52;
  const sched = ts.filter((t) => t.start);
  const rows = [];
  for (let h = startH; h < endH; h++) rows.push(`<div class="hr" style="top:${(h - startH) * ph}px"><span>${pad(h)}</span></div>`);
  const now = new Date();
  const nowLine = viewDate === today() && now.getHours() >= startH ? `<div class="hr-now" style="top:${(now.getHours() - startH + now.getMinutes() / 60) * ph}px"><span>${pad(now.getHours())}:${pad(now.getMinutes())}</span></div>` : '';
  const blocks = sched.map((t) => {
    const [h, m] = t.start.split(':').map(Number);
    const top = (h - startH + m / 60) * ph, height = Math.max(26, (t.duration / 60) * ph - 3);
    return `<button class="blk ${t.done ? 'done' : ''}" data-id="${t.id}" data-act="toggle" style="top:${top}px;height:${height}px;--c:${catById(t.category).color}">
      <b>${esc(t.title)}</b><small>${t.start}–${endTime(t.start, t.duration)}</small></button>`;
  }).join('');
  const unsched = ts.filter((t) => !t.start);
  return `<div class="hours" style="height:${(endH - startH) * ph}px">${rows.join('')}${nowLine}${blocks}</div>
    ${unsched.length ? `<h4 class="kicker sub">Any time today</h4>${sortTasks(unsched).map(taskRow).join('')}` : ''}`;
}

function matrix(ts) {
  return `<div class="matrix">
    <span class="ax ax-y">Important →</span><span class="ax ax-x">Urgent →</span>
    ${['q2', 'q1', 'q4', 'q3'].map((id) => { const q = QUADRANTS[id]; return `
    <div class="quad ${q.id}"><div class="quad-h"><b>${q.label}</b><small>+${q.pts}</small></div>
      ${ts.filter((t) => t.quadrant === q.id).map((t) => `<button class="mini ${t.done ? 'done' : ''}" data-id="${t.id}" data-act="toggle"><i style="background:${catById(t.category).color}"></i><span>${esc(t.title)}</span></button>`).join('') || '<p class="quiet">Nothing here.</p>'}
    </div>`; }).join('')}</div>`;
}

function road(s, thr, claimed, next) {
  const p = Math.min(1, s.ratio);
  return `<div class="road" data-tt="day" data-date="${viewDate}" data-p="${p}" style="--thr:${thr}">
    <div class="road-track"><div class="road-fill"></div><div class="road-dash"></div></div>
    <div class="road-flag" title="Unlock at ${Math.round(thr * 100)}%">${icon('flag')}<span>${claimed ? 'Unlocked' : next ? next.name : 'Done'}</span></div>
    <div class="road-carwrap">${carSilhouette}</div>
    <div class="road-scale"><span>0</span><span>50</span><span>100</span></div>
  </div>`;
}

function focusDial() {
  const ticks = Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * Math.PI * 2 - Math.PI / 2, r1 = i % 5 ? 92 : 88; return `<line x1="${100 + Math.cos(a) * r1}" y1="${100 + Math.sin(a) * r1}" x2="${100 + Math.cos(a) * 96}" y2="${100 + Math.sin(a) * 96}"/>`; }).join('');
  return `<div class="dial"><svg viewBox="0 0 200 200"><g class="dial-ticks">${ticks}</g>
      <circle class="dial-bg" cx="100" cy="100" r="78"/><circle class="dial-arc" id="focus-arc" cx="100" cy="100" r="78" pathLength="1"/></svg>
    <div class="dial-read"><small id="focus-phase">Focus</small><span id="focus-time">--:--</span></div></div>`;
}

/* ---------- render ---------- */
export function renderToday(el) {
  ensureRecurring(viewDate);
  const ts = tasksOn(viewDate);
  const s = dayStats(viewDate);
  const isToday = viewDate === today();
  const thr = state.settings.threshold;
  const claimed = state.garage.dailyClaims[viewDate];
  const next = nextUnbuilt();
  const needed = Math.max(0, Math.ceil(thr * s.total - 1e-9) - s.done);
  let unlock = '';
  if (isToday) {
    if (claimed) unlock = `Today’s part is fitted: <b>${partById(claimed)?.name || 'part'}</b>. Everything else is a bonus.`;
    else if (!s.total) unlock = 'Write down a few tasks. Finish half of them to fit the next part on your car.';
    else if (next) unlock = `<b>${needed}</b> more task${needed === 1 ? '' : 's'} and the <b>${next.name.toLowerCase()}</b> goes on your car.`;
  } else if (viewDate < today()) unlock = claimed ? `This day fitted the <b>${partById(claimed)?.name.toLowerCase()}</b>.` : 'No part was fitted this day.';
  else unlock = 'Planning ahead. Future you says thanks.';

  const yOpen = isToday ? tasksOn(addDays(viewDate, -1)).filter((t) => !t.done).length : 0;
  const big3 = sortTasks(ts.filter((t) => t.big3));
  const rest = sortTasks(ts.filter((t) => !t.big3));
  const j = state.journal[viewDate] || {};
  const d = parseYmd(viewDate);
  const hr = new Date().getHours();
  const greet = !isToday ? (viewDate < today() ? 'Looking back' : 'Looking ahead') : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';

  el.innerHTML = `
  <header class="mast" data-rv>
    <div class="mast-top">
      <span class="kicker">No. ${dayOfYear(viewDate)} · ${d.getFullYear()}</span>
      <div class="day-nav">
        <button class="ib" data-act="prev" aria-label="Previous day">${icon('chevL')}</button>
        ${isToday ? '<span class="kicker">Today</span>' : '<button class="link" data-act="goToday">Back to today</button>'}
        <button class="ib" data-act="next" aria-label="Next day">${icon('chevR')}</button>
      </div>
      <span class="kicker">${greet}${state.settings.name ? ', ' + esc(state.settings.name) : ''}</span>
    </div>
    <h1 class="display" data-split>${fmtDate(viewDate, { weekday: 'long' })}<em>${fmtDate(viewDate, { day: 'numeric', month: 'long' })}</em></h1>
    <div class="rule double"></div>
  </header>

  <div class="today-grid">
    <div class="col-main">
      <section class="progress" data-rv>
        <div class="prog-num"><span class="big-num" data-count="${s.done}">${s.done}</span><span class="of">of ${s.total}</span></div>
        <div class="prog-body">
          <p class="lede">${unlock}</p>
          ${road(s, thr, claimed, next)}
        </div>
      </section>

      ${yOpen ? `<div class="notice" data-rv><span>${yOpen} task${yOpen > 1 ? 's' : ''} from yesterday didn’t get done.</span><button class="btn sm" data-act="rollover">Bring ${yOpen > 1 ? 'them' : 'it'} over</button></div>` : ''}

      <section class="big3" data-rv>
        <div class="sec-h"><h2>The big three</h2><span class="kicker">+5 each</span></div>
        ${[0, 1, 2].map((i) => big3[i] ? `<div class="b3 ${big3[i].done ? 'done' : ''}"><span class="roman">${ROMAN[i]}</span>${taskRow(big3[i])}</div>`
          : `<div class="b3 empty"><span class="roman">${ROMAN[i]}</span><p>Star a task below to make it one of today’s three.</p></div>`).join('')}
      </section>

      <form class="quick" id="add-form" autocomplete="off" data-rv>
        <label class="kicker" for="q-title">Add a task</label>
        <div class="q-row">
          <input id="q-title" name="title" placeholder="What needs doing?" maxlength="160" />
          <button class="btn" type="submit">${icon('plus')}<span>Add</span></button>
        </div>
        <div class="q-preview" id="q-preview"></div>
        <p class="q-hint">Try: <code>Call the dentist #personal @9:30 15m</code> · <code>!1</code>–<code>!4</code> priority · <code>*</code> big three · <code>daily</code> <button type="button" class="link" data-act="adv">${advanced ? 'Hide options' : 'More options'}</button></p>
        <div class="adv" ${advanced ? '' : 'hidden'}>
          <label>Category<select name="category">${CATEGORIES.map((c) => `<option value="${c.id}">${c.name}</option>`).join('')}</select></label>
          <label>Priority<select name="quadrant">${Object.values(QUADRANTS).map((q) => `<option value="${q.id}" ${q.id === 'q2' ? 'selected' : ''}>${q.label} (${q.sub})</option>`).join('')}</select></label>
          <label>Start<input type="time" name="start"/></label>
          <label>Length<select name="duration">${[15, 30, 45, 60, 90, 120, 180].map((m) => `<option value="${m}" ${m === 30 ? 'selected' : ''}>${minutesToHM(m)}</option>`).join('')}</select></label>
          <label>Repeat<select name="repeat"><option value="none">Never</option><option value="daily">Every day</option><option value="weekdays">Weekdays</option><option value="weekly">Weekly</option></select></label>
        </div>
      </form>

      <section class="list" data-rv>
        <div class="sec-h">
          <h2>Everything else</h2>
          <div class="views" role="tablist">${[['list', 'List', 'list'], ['hours', 'Hours', 'clock'], ['matrix', 'Matrix', 'grid']].map(([v, l, ic]) => `<button class="${view === v ? 'on' : ''}" data-view="${v}">${icon(ic)}${l}</button>`).join('')}</div>
        </div>
        <div class="tasks">
        ${!ts.length ? '<p class="quiet big">A blank page. Three to seven tasks is a good day — a realistic list beats a heroic one.</p>'
          : view === 'list' ? rest.map(taskRow).join('') || '<p class="quiet">Everything is in your big three.</p>'
          : view === 'hours' ? hours(ts) : matrix(ts)}
        </div>
      </section>

      <div class="two-up">
        ${daysWithoutHtml()}
        ${oneLineHtml(viewDate)}
      </div>
    </div>

    <aside class="col-side">
      <section class="focus" data-rv>
        <div class="sec-h"><h2>Focus</h2><span class="kicker">+10 per 25 min</span></div>
        ${focusDial()}
        <div class="focus-ctl">
          <div class="lens">${[25, 50, 90].map((m) => `<button type="button" class="${focus.length === m ? 'on' : ''}" data-len="${m}">${m}<small>min</small></button>`).join('')}</div>
          <select id="focus-task" aria-label="Task to focus on"><option value="">Focusing on…</option>${ts.filter((t) => !t.done).map((t) => `<option value="${t.id}" ${focus.taskId === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select>
          <div class="row"><button class="btn wide" id="focus-toggle" data-act="focus">Start</button><button class="ib" data-act="focusReset" title="Reset">${icon('reset')}</button></div>
        </div>
      </section>

      ${dailyLogHtml(viewDate)}

      <section class="reflect" data-rv>
        <div class="sec-h"><h2>End of day</h2><span class="kicker">${plannerStreak()} day streak</span></div>
        <div class="moods" role="radiogroup" aria-label="Mood">${MOODS.map((m, i) => `<button class="${j.mood === i + 1 ? 'on' : ''}" data-mood="${i + 1}" role="radio" aria-checked="${j.mood === i + 1}">${m}</button>`).join('')}</div>
        <label class="lined"><span>What went well</span><textarea data-j="wins" rows="2">${esc(j.wins || '')}</textarea></label>
        <label class="lined"><span>Grateful for</span><textarea data-j="grateful" rows="2">${esc(j.grateful || '')}</textarea></label>
        <label class="lined"><span>Tomorrow, the one thing</span><textarea data-j="intention" rows="2">${esc(j.intention || '')}</textarea></label>
      </section>
    </aside>
  </div>`;
  paintFocus();
  driveRoad(el);

  const form = el.querySelector('#add-form'), input = form.querySelector('#q-title'), prev = el.querySelector('#q-preview');
  input.addEventListener('input', () => { prev.innerHTML = previewChips(parseQuick(input.value)); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(form), p = parseQuick(String(f.get('title') || ''));
    if (!p.title) return;
    addTaskWithRepeat({
      title: p.title, date: viewDate,
      category: p.category || f.get('category') || 'work', quadrant: p.quadrant || f.get('quadrant') || 'q2',
      start: p.start || f.get('start') || '', duration: p.duration || f.get('duration') || 30,
      repeat: p.repeat !== 'none' ? p.repeat : f.get('repeat') || 'none', big3: p.big3,
    });
    requestAnimationFrame(() => document.querySelector('#q-title')?.focus());
  });
  el.querySelector('#focus-task').addEventListener('change', (e) => { focus.taskId = e.target.value; });
  el.querySelectorAll('textarea[data-j]').forEach((ta) => ta.addEventListener('input', () => setJournal(viewDate, { [ta.dataset.j]: ta.value })));

  bindTrackers(el, viewDate);

  el.onclick = (e) => {
    if (trackerClick(e, viewDate)) return;
    const b = e.target.closest('[data-act],[data-view],[data-mood],[data-len]');
    if (!b) return;
    if (b.dataset.view) { view = b.dataset.view; return renderToday(el); }
    if (b.dataset.mood) { setJournal(viewDate, { mood: Number(b.dataset.mood) }); return renderToday(el); }
    if (b.dataset.len) { setLength(Number(b.dataset.len)); return renderToday(el); }
    const id = b.closest('[data-id]')?.dataset.id;
    switch (b.dataset.act) {
      case 'prev': viewDate = addDays(viewDate, -1); return renderToday(el);
      case 'next': viewDate = addDays(viewDate, 1); return renderToday(el);
      case 'goToday': viewDate = today(); return renderToday(el);
      case 'adv': advanced = !advanced; return renderToday(el);
      case 'toggle': {
        const t = state.tasks.find((x) => x.id === id); if (!t) return;
        const row = b.closest('.task, .blk, .mini');
        if (!t.done) {
          const r = b.getBoundingClientRect();
          row?.classList.add('checking'); tick();
          floatCredit(r.left + r.width / 2, r.top, taskPoints(t));
          return setTimeout(() => toggleTask(id), 420);
        }
        return toggleTask(id);
      }
      case 'star': { const t = state.tasks.find((x) => x.id === id); return updateTask(id, { big3: !t.big3 }); }
      case 'later': moveTask(id, addDays(viewDate, 1)); return toast('Moved to the next day.');
      case 'del': {
        const t = state.tasks.find((x) => x.id === id);
        const stop = t?.templateId ? confirm('This task repeats. Stop it repeating in future too?\n\nOK = stop repeating · Cancel = remove only this day') : false;
        return deleteTask(id, { stopRepeat: stop });
      }
      case 'rollover': { const n = rollOver(addDays(viewDate, -1), viewDate); return toast(`Brought ${n} task${n > 1 ? 's' : ''} over.`); }
      case 'focus': if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); return focusToggle();
      case 'focusReset': return focusReset();
    }
  };
}
export const setTodayDate = (d) => { viewDate = d; };
