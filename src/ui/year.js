import { yearData, setVision, addYearGoal, setGoalProgress, deleteYearGoal, addTask, save } from '../store.js';
import { today, parseYmd, esc, fmtDate } from '../utils.js';
import { icon } from './icons.js';
import { tick, toast } from './fx.js';

/*
 * The year ahead: one question ("what do you want next year to look like?"),
 * a handful of goals with progress, and a way to turn any goal into a task
 * for today. From November on it plans the coming year.
 */
const AREAS = [
  ['health', 'Health', '#078a70'], ['work', 'Work', '#2d5da8'], ['money', 'Money', '#a97a0c'], ['learning', 'Learning', '#6b4fc4'],
  ['people', 'People', '#d9688f'], ['creative', 'Creative', '#8e4a8c'], ['travel', 'Travel', '#d1462f'], ['home', 'Home', '#4f8a1f'],
];
const area = (id) => AREAS.find((a) => a[0] === id) || AREAS[0];
const TASK_CAT = { health: 'health', work: 'work', money: 'personal', learning: 'study', people: 'social', creative: 'creative', travel: 'personal', home: 'home' };

export function targetYear() { const d = new Date(); return d.getMonth() >= 10 ? d.getFullYear() + 1 : d.getFullYear(); }

function yearClock(y) {
  const now = parseYmd(today()), cur = now.getFullYear();
  const start = new Date(cur, 0, 1), end = new Date(cur + 1, 0, 1);
  const dayN = Math.floor((now - start) / 864e5) + 1, total = Math.round((end - start) / 864e5);
  const weeks = Array.from({ length: 52 }, (_, i) => (i + 0.5) / 52 <= dayN / total);
  const left = total - dayN;
  const line = y > cur
    ? `${cur} has <b>${left}</b> day${left === 1 ? '' : 's'} left. ${y} starts on a ${fmtDate(`${y}-01-01`, { weekday: 'long' })}.`
    : `Day <b>${dayN}</b> of ${total}. <b>${Math.round((dayN / total) * 100)}%</b> of ${cur} is behind you, ${left} days to go.`;
  return `<section class="yclock" data-rv>
    <div class="weeks" aria-hidden="true">${weeks.map((p, i) => `<i class="${p ? 'past' : ''} ${i % 13 === 0 && i ? 'q' : ''}"></i>`).join('')}</div>
    <div class="months">${['Jan', 'Apr', 'Jul', 'Oct'].map((m) => `<span>${m}</span>`).join('')}</div>
    <p class="lede">${line}</p>
  </section>`;
}

export function renderYear(el) {
  const y = targetYear(), d = yearData(y);
  const goals = d.goals, avg = goals.length ? Math.round(goals.reduce((a, g) => a + g.progress, 0) / goals.length) : 0;
  el.innerHTML = `
  <header class="mast">
    <div class="mast-top"><span class="kicker">Section ii</span><span class="kicker">${goals.length} goal${goals.length === 1 ? '' : 's'} · ${avg}% of the way</span></div>
    <h1 class="display" data-split>${y}<em>the year ahead</em></h1>
    <div class="rule double"></div>
  </header>

  ${yearClock(y)}

  <section class="vision" data-rv>
    <p class="q-big">What do you want <em>${y}</em> to look like?</p>
    <p class="quiet">Not a to-do list. The whole year: what your days feel like, who is in them, what you will have made by December.</p>
    <textarea id="vision" rows="5" placeholder="By the end of ${y} I want…">${esc(d.vision)}</textarea>
  </section>

  <section class="ygoals" data-rv>
    <div class="sec-h"><h2>Goals for ${y}</h2><span class="kicker">Fewer is better</span></div>
    ${goals.map((g, gi) => { const [, an, ac] = area(g.area); return `<div class="yg ${g.progress === 100 ? 'done' : ''}" data-g="${g.id}">
      <span class="yg-n">${String(gi + 1).padStart(2, '0')}</span>
      <div class="yg-body">
        <div class="yg-top"><b>${esc(g.title)}</b><span class="tag"><i style="background:${ac}"></i>${an}</span></div>
        <div class="yg-track" role="group" aria-label="Progress, ${g.progress}%">${Array.from({ length: 10 }, (_, i) => `<button class="${(i + 1) * 10 <= g.progress ? 'on' : ''}" data-p="${(i + 1) * 10}" aria-label="Set to ${(i + 1) * 10}%"></button>`).join('')}<span class="yg-pc">${g.progress}%</span></div>
      </div>
      <div class="yg-acts">
        <button class="btn sm ghost" data-act="toToday" title="Add a step toward this goal to today">${icon('plus')}Step today</button>
        <button class="ib" data-act="gDel" title="Remove goal">${icon('trash')}</button>
      </div>
    </div>`; }).join('') || '<p class="quiet big">Three to five goals is plenty. Write each one so you would know on December 31 whether it happened.</p>'}
    <form class="yg-form" id="yg-form" autocomplete="off">
      <input name="title" placeholder="Run a half marathon" maxlength="90" />
      <select name="area" aria-label="Area">${AREAS.map(([id, n]) => `<option value="${id}">${n}</option>`).join('')}</select>
      <button class="btn" type="submit">${icon('plus')}<span>Add goal</span></button>
    </form>
  </section>

  <section class="notes3" data-rv>
    <div><span class="roman">I</span><h3>Picture it first</h3><p>Answer the question before you pick goals. They come easier once you can see the year.</p></div>
    <div><span class="roman">II</span><h3>Make it daily</h3><p>Every goal needs a next step small enough for today. “Step today” puts one on your list.</p></div>
    <div><span class="roman">III</span><h3>Check in monthly</h3><p>Come back and move the bars. Finishing a goal is worth +100 credits.</p></div>
  </section>`;

  const vis = el.querySelector('#vision');
  vis.addEventListener('input', () => setVision(y, vis.value));
  el.querySelector('#yg-form').addEventListener('submit', (e) => {
    e.preventDefault(); const f = new FormData(e.target);
    addYearGoal(y, String(f.get('title') || ''), String(f.get('area')));
  });
  el.onclick = (e) => {
    const gEl = e.target.closest('[data-g]'); if (!gEl) return;
    const g = yearData(y).goals.find((x) => x.id === gEl.dataset.g); if (!g) return;
    const seg = e.target.closest('[data-p]');
    if (seg) { tick(); const p = Number(seg.dataset.p); setGoalProgress(y, g.id, g.progress === p ? p - 10 : p); return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'gDel') deleteYearGoal(y, g.id);
    if (b.dataset.act === 'toToday') {
      addTask({ title: `Step toward: ${g.title}`, date: today(), category: TASK_CAT[g.area] || 'personal', quadrant: 'q2' });
      save();
      toast(`Added a step toward “${g.title}” to today.`, 'good');
    }
  };
}
