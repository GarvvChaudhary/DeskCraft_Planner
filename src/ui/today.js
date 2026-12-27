import { state, tasksOn, dayStats, toggleTask, addTaskWithRepeat, deleteTask, moveTask, updateTask, rollOver, ensureRecurring, nextUnbuilt, setJournal, taskPoints } from '../store.js';
import { CATEGORIES, QUADRANTS, catById, partById, MOODS } from '../data.js';
import { today, addDays, fmtDate, esc, minutesToHM } from '../utils.js';
import { ring, toast } from './fx.js';
import { focus, toggle as focusToggle, reset as focusReset, setLength, paintFocus } from './focus.js';

let viewDate = today();
let view = 'list';
let advanced = false;

const sortTasks = (ts) => ts.slice().sort((a, b) => (a.done - b.done) || (b.big3 - a.big3) || (a.start || '99:99').localeCompare(b.start || '99:99'));

function taskRow(t) {
  const c = catById(t.category), q = QUADRANTS[t.quadrant];
  const meta = [`<span class="dot" style="background:${c.color}"></span>${c.name}`, q.label];
  if (t.start) meta.push(`${t.start} · ${minutesToHM(t.duration)}`);
  if (t.templateId) meta.push('↻ repeats');
  return `<div class="task ${t.done ? 'done' : ''}" data-id="${t.id}">
    <button class="chk" data-act="toggle" aria-label="${t.done ? 'Mark not done' : 'Mark done'}">${t.done ? '✓' : ''}</button>
    <div class="t-main"><div class="t-title">${esc(t.title)}</div><div class="t-meta">${meta.join(' · ')}</div></div>
    <span class="pts" title="Credits for this task">+${taskPoints(t)}</span>
    <button class="icon star ${t.big3 ? 'on' : ''}" data-act="star" title="Big 3 priority">★</button>
    <button class="icon" data-act="later" title="Move to tomorrow">⇥</button>
    <button class="icon" data-act="del" title="Delete">✕</button>
  </div>`;
}

function timeline(ts) {
  const startH = 6, endH = 24, ph = 44;
  const sched = ts.filter((t) => t.start);
  const rows = [];
  for (let h = startH; h < endH; h++) rows.push(`<div class="tl-row" style="top:${(h - startH) * ph}px"><span>${String(h).padStart(2, '0')}:00</span></div>`);
  const now = new Date();
  const nowLine = viewDate === today() && now.getHours() >= startH ? `<div class="tl-now" style="top:${(now.getHours() - startH + now.getMinutes() / 60) * ph}px"></div>` : '';
  const blocks = sched.map((t) => {
    const [h, m] = t.start.split(':').map(Number);
    const top = (h - startH + m / 60) * ph, height = Math.max(22, (t.duration / 60) * ph - 2);
    return `<div class="tl-block ${t.done ? 'done' : ''}" data-id="${t.id}" data-act="toggle" style="top:${top}px;height:${height}px;border-color:${catById(t.category).color}">
      <b>${esc(t.title)}</b><small>${t.start} · ${minutesToHM(t.duration)}</small></div>`;
  }).join('');
  const unsched = ts.filter((t) => !t.start);
  return `<div class="timeline" style="height:${(endH - startH) * ph}px">${rows.join('')}${nowLine}${blocks}</div>
    ${unsched.length ? `<h4 class="sub">Not time-blocked</h4>${sortTasks(unsched).map(taskRow).join('')}` : ''}`;
}

function matrix(ts) {
  return `<div class="matrix">${Object.values(QUADRANTS).map((q) => `
    <div class="quad ${q.id}"><div class="quad-h"><b>${q.label}</b><small>${q.sub} · +${q.pts}</small></div>
      ${ts.filter((t) => t.quadrant === q.id).map((t) => `<div class="mini-task ${t.done ? 'done' : ''}" data-id="${t.id}" data-act="toggle"><span class="dot" style="background:${catById(t.category).color}"></span>${esc(t.title)}</div>`).join('') || '<div class="empty-s">—</div>'}
    </div>`).join('')}</div>`;
}

export function renderToday(el) {
  ensureRecurring(viewDate);
  const ts = tasksOn(viewDate);
  const s = dayStats(viewDate);
  const isToday = viewDate === today();
  const thr = state.settings.threshold;
  const claimed = state.garage.dailyClaims[viewDate];
  const next = nextUnbuilt();
  const needed = Math.max(0, Math.ceil(thr * s.total - 1e-9) - s.done);
  let unlockMsg = '';
  if (isToday) {
    if (claimed) unlockMsg = `<span class="good">✅ Today's car part unlocked: <b>${partById(claimed)?.name || 'part'}</b></span>`;
    else if (!s.total) unlockMsg = 'Add tasks to start today’s build.';
    else if (next) unlockMsg = `Finish <b>${needed}</b> more task${needed === 1 ? '' : 's'} (${Math.round(thr * 100)}%) to unlock <b>${next.icon} ${next.name}</b>`;
  } else if (viewDate < today()) unlockMsg = claimed ? `Unlocked <b>${partById(claimed)?.name}</b> this day` : 'No part unlocked this day';
  else unlockMsg = 'Planning ahead — nice.';

  const yOpen = isToday ? tasksOn(addDays(viewDate, -1)).filter((t) => !t.done).length : 0;
  const big3 = ts.filter((t) => t.big3);
  const j = state.journal[viewDate] || {};

  el.innerHTML = `
  <div class="day-head">
    <button class="icon" data-act="prev" aria-label="Previous day">‹</button>
    <div><h2>${isToday ? 'Today' : fmtDate(viewDate, { weekday: 'long' })}</h2><small>${fmtDate(viewDate, { month: 'long', day: 'numeric', year: 'numeric' })}</small></div>
    <button class="icon" data-act="next" aria-label="Next day">›</button>
    ${isToday ? '' : '<button class="btn ghost sm" data-act="goToday">Today</button>'}
  </div>

  <div class="card progress-card">
    ${ring(s.ratio, thr, 92)}
    <div><div class="big">${s.done}<span>/${s.total}</span> done</div><div class="muted">${unlockMsg}</div></div>
  </div>

  ${yOpen ? `<div class="banner">You have ${yOpen} unfinished task${yOpen > 1 ? 's' : ''} from yesterday. <button class="btn sm" data-act="rollover">Bring them over</button></div>` : ''}

  <div class="card">
    <div class="card-h"><h3>★ Big 3</h3><small class="muted">Your three must-wins. Each earns +5 bonus.</small></div>
    ${big3.length ? big3.map(taskRow).join('') : '<p class="empty-s">Star up to three tasks that would make today a win.</p>'}
  </div>

  <form class="card add-form" id="add-form" autocomplete="off">
    <div class="row"><input name="title" placeholder="Add a task… (Enter)" required maxlength="120"/><button class="btn" type="submit">Add</button></div>
    <button type="button" class="link" data-act="adv">${advanced ? '− fewer options' : '+ time block, priority, repeat'}</button>
    <div class="adv" ${advanced ? '' : 'hidden'}>
      <label>Category<select name="category">${CATEGORIES.map((c) => `<option value="${c.id}">${c.name}</option>`).join('')}</select></label>
      <label>Priority<select name="quadrant">${Object.values(QUADRANTS).map((q) => `<option value="${q.id}" ${q.id === 'q2' ? 'selected' : ''}>${q.label} — ${q.sub}</option>`).join('')}</select></label>
      <label>Start<input type="time" name="start"/></label>
      <label>Duration<select name="duration">${[15, 30, 45, 60, 90, 120, 180].map((m) => `<option value="${m}" ${m === 30 ? 'selected' : ''}>${minutesToHM(m)}</option>`).join('')}</select></label>
      <label>Repeat<select name="repeat"><option value="none">Never</option><option value="daily">Daily</option><option value="weekdays">Weekdays</option><option value="weekly">Weekly</option></select></label>
      <label class="check"><input type="checkbox" name="big3"/> Big 3</label>
    </div>
  </form>

  <div class="seg" role="tablist">
    ${['list', 'timeline', 'matrix'].map((v) => `<button class="${view === v ? 'on' : ''}" data-view="${v}">${{ list: '☰ List', timeline: '🕒 Time blocks', matrix: '⊞ Priority matrix' }[v]}</button>`).join('')}
  </div>
  <div class="card tasks-card">
    ${!ts.length ? '<p class="empty-s">No tasks yet. Plan 3–7 tasks — a realistic day beats an overloaded one.</p>'
      : view === 'list' ? sortTasks(ts.filter((t) => !t.big3)).map(taskRow).join('') || '<p class="empty-s">Everything else is in your Big 3.</p>'
      : view === 'timeline' ? timeline(ts) : matrix(ts)}
  </div>

  <div class="card focus-card">
    <div class="card-h"><h3>⏱ Focus timer</h3><small class="muted">+10 credits per 25 min</small></div>
    <div class="focus-row">
      <div class="focus-clock"><small id="focus-phase">${focus.phase === 'focus' ? 'Focus' : 'Break'}</small><span id="focus-time">--:--</span></div>
      <div class="focus-ctl">
        <div class="seg sm">${[25, 50, 90].map((m) => `<button type="button" class="${focus.length === m ? 'on' : ''}" data-len="${m}">${m}m</button>`).join('')}</div>
        <select id="focus-task"><option value="">Focus on… (optional)</option>${ts.filter((t) => !t.done).map((t) => `<option value="${t.id}" ${focus.taskId === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select>
        <div class="row"><button class="btn" id="focus-toggle" data-act="focus">Start</button><button class="btn ghost" data-act="focusReset">Reset</button></div>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="card-h"><h3>📝 Daily reflection</h3><small class="muted">Two minutes at the end of the day</small></div>
    <div class="moods">${MOODS.map((m, i) => `<button class="${j.mood === i + 1 ? 'on' : ''}" data-mood="${i + 1}" aria-label="Mood ${i + 1}">${m}</button>`).join('')}</div>
    <label class="stack">Wins today<textarea data-j="wins" rows="2" placeholder="What went well?">${esc(j.wins || '')}</textarea></label>
    <label class="stack">Grateful for<textarea data-j="grateful" rows="2" placeholder="One thing you're grateful for">${esc(j.grateful || '')}</textarea></label>
    <label class="stack">Tomorrow's intention<textarea data-j="intention" rows="2" placeholder="The one thing that matters tomorrow">${esc(j.intention || '')}</textarea></label>
  </div>`;
  paintFocus();

  el.querySelector('#add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const title = String(f.get('title') || '').trim();
    if (!title) return;
    addTaskWithRepeat({ title, date: viewDate, category: f.get('category') || 'work', quadrant: f.get('quadrant') || 'q2', start: f.get('start') || '', duration: f.get('duration') || 30, repeat: f.get('repeat') || 'none', big3: !!f.get('big3') });
    requestAnimationFrame(() => document.querySelector('#add-form input[name=title]')?.focus());
  });
  el.querySelector('#focus-task').addEventListener('change', (e) => { focus.taskId = e.target.value; });
  el.querySelectorAll('textarea[data-j]').forEach((ta) => ta.addEventListener('input', () => setJournal(viewDate, { [ta.dataset.j]: ta.value })));

  el.onclick = (e) => {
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
      case 'toggle': return toggleTask(id);
      case 'star': { const t = state.tasks.find((x) => x.id === id); return updateTask(id, { big3: !t.big3 }); }
      case 'later': moveTask(id, addDays(viewDate, 1)); return toast('Moved to the next day.');
      case 'del': {
        const t = state.tasks.find((x) => x.id === id);
        const stop = t?.templateId ? confirm('This is a repeating task. Stop it repeating in future too?\n\nOK = stop repeating · Cancel = remove only this day') : false;
        return deleteTask(id, { stopRepeat: stop });
      }
      case 'rollover': { const n = rollOver(addDays(viewDate, -1), viewDate); return toast(`Brought ${n} task${n > 1 ? 's' : ''} over.`); }
      case 'focus': if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); return focusToggle();
      case 'focusReset': return focusReset();
    }
  };
}
export const setTodayDate = (d) => { viewDate = d; };
