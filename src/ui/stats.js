import { Chart, registerables } from 'chart.js';
import { state, dayStats, plannerStreak, habitStreak } from '../store.js';
import { CATEGORIES, QUADRANTS, MOODS } from '../data.js';
import { lastNDays, parseYmd, fmtDate, today, addDays, minutesToHM } from '../utils.js';

Chart.register(...registerables);
Chart.defaults.color = '#5e584e';
Chart.defaults.borderColor = '#d8d0c1';
Chart.defaults.font.family = "'IBM Plex Mono', ui-monospace, monospace";
Chart.defaults.font.size = 10.5;
Chart.defaults.plugins.legend.labels.boxWidth = 8;
Chart.defaults.plugins.legend.labels.boxHeight = 8;
Chart.defaults.plugins.legend.labels.usePointStyle = true;
Chart.defaults.plugins.legend.align = 'end';
Chart.defaults.plugins.tooltip.backgroundColor = '#1a1814';
Chart.defaults.plugins.tooltip.titleColor = '#f2eee6';
Chart.defaults.plugins.tooltip.bodyColor = '#d8d0c1';
Chart.defaults.plugins.tooltip.titleFont = { family: "'IBM Plex Sans', system-ui", weight: '600', size: 12 };
Chart.defaults.plugins.tooltip.cornerRadius = 2;
Chart.defaults.plugins.tooltip.padding = 10;
Chart.defaults.plugins.tooltip.boxPadding = 4;
Chart.defaults.interaction = { mode: 'index', intersect: false };

// Paper-surface series colours: ink and green carry "done", rule-grey "not done".
const S = { done: '#2f5d50', ink: '#1a1814', accent: '#e2492f', gold: '#a97a0c', blue: '#2d5da8', muted: '#d8d0c1' };
const SEQ = ['#ebe5d9', '#d8d0c1', '#a9c2b5', '#5f8f7c', '#2f5d50']; // sequential green on paper
let charts = [];
let rangeDays = 30;
let showTable = false;

const bar = (extra = {}) => ({ borderRadius: 4, borderSkipped: 'start', maxBarThickness: 22, ...extra });
const gridY = { grid: { color: '#e4ddd0' }, border: { display: false }, ticks: { padding: 6 } };
const gridX = { grid: { display: false }, border: { color: '#1a1814' } };

function compute(days) {
  const daily = days.map((d) => ({ d, ...dayStats(d), focus: state.focus[d] || 0, mood: state.journal[d]?.mood || null }));
  const tasks = state.tasks.filter((t) => t.date >= days[0] && t.date <= days[days.length - 1]);
  const done = tasks.filter((t) => t.done);
  const byCat = CATEGORIES.map((c) => ({ c, planned: tasks.filter((t) => t.category === c.id).length, done: done.filter((t) => t.category === c.id).length })).filter((x) => x.planned);
  const byQ = Object.values(QUADRANTS).map((q) => ({ q, planned: tasks.filter((t) => t.quadrant === q.id).length, done: done.filter((t) => t.quadrant === q.id).length }));
  const hours = Array(24).fill(0); done.forEach((t) => t.doneAt && hours[new Date(t.doneAt).getHours()]++);
  const wk = Array.from({ length: 7 }, () => ({ s: 0, n: 0 }));
  daily.forEach((x) => { if (x.total) { const w = parseYmd(x.d).getDay(); wk[w].s += x.ratio; wk[w].n++; } });
  const planned = daily.filter((x) => x.total);
  const rate = tasks.length ? done.length / tasks.length : 0;
  const focusMin = daily.reduce((a, x) => a + x.focus, 0);
  const hit = planned.filter((x) => x.ratio >= state.settings.threshold).length;
  const habits = state.habits.map((h) => ({ h, pct: days.filter((d) => h.log[d]).length / days.length }));
  return { daily, tasks, done, byCat, byQ, hours, wk, planned, rate, focusMin, hit, habits };
}

function insights(c) {
  const out = [];
  if (!c.tasks.length) return ['Plan and complete a few days of tasks to unlock insights.'];
  const best = c.planned.slice().sort((a, b) => b.ratio - a.ratio || b.done - a.done)[0];
  if (best) out.push(`Your best day was <b>${fmtDate(best.d, { weekday: 'short', month: 'short', day: 'numeric' })}</b> — ${best.done}/${best.total} done.`);
  const ph = c.hours.indexOf(Math.max(...c.hours));
  if (c.hours[ph]) out.push(`You finish the most tasks around <b>${String(ph).padStart(2, '0')}:00</b>. Protect that slot for deep work.`);
  const wdNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const wks = c.wk.map((w, i) => ({ i, a: w.n ? w.s / w.n : null })).filter((w) => w.a !== null).sort((a, b) => a.a - b.a);
  if (wks.length > 2) out.push(`Weakest day: <b>${wdNames[wks[0].i]}</b> (${Math.round(wks[0].a * 100)}%). Try planning fewer, smaller tasks then.`);
  const q2 = c.byQ.find((x) => x.q.id === 'q2'), q1 = c.byQ.find((x) => x.q.id === 'q1');
  if (q2 && q1 && q1.planned > q2.planned) out.push('More “Do now” than “Schedule” tasks — you may be firefighting. Block time for important, non-urgent work.');
  else if (q2?.planned) out.push(`<b>${Math.round((q2.done / q2.planned) * 100)}%</b> of your important-but-not-urgent tasks got done — that's where long-term progress comes from.`);
  const avgPlanned = c.planned.length ? c.tasks.length / c.planned.length : 0;
  if (avgPlanned > 8 && c.rate < 0.6) out.push(`You plan ~${avgPlanned.toFixed(1)} tasks a day but finish ${Math.round(c.rate * 100)}%. A shorter list may feel better and unlock more car parts.`);
  return out;
}

function heatmap() {
  const weeks = 17, end = today();
  const endD = parseYmd(end);
  let cells = '';
  const startDate = addDays(end, -((weeks - 1) * 7 + endD.getDay()));
  for (let w = 0; w < weeks; w++) {
    cells += '<div class="hm-col">';
    for (let d = 0; d < 7; d++) {
      const day = addDays(startDate, w * 7 + d);
      if (day > end) { cells += '<span class="hm-cell empty"></span>'; continue; }
      const s = dayStats(day);
      const lvl = !s.total ? 0 : s.ratio === 0 ? 1 : s.ratio < 0.5 ? 2 : s.ratio < 1 ? 3 : 4;
      const tip = `${fmtDate(day, { weekday: 'short', month: 'short', day: 'numeric' })}: ${s.total ? `${s.done}/${s.total} done (${Math.round(s.ratio * 100)}%)` : 'no tasks planned'}`;
      cells += `<span class="hm-cell" style="background:${SEQ[lvl]}" data-tip="${tip}"></span>`;
    }
    cells += '</div>';
  }
  return `<div class="heatmap">${cells}</div>
    <div class="hm-legend"><span>None planned</span>${SEQ.map((c) => `<span class="hm-cell" style="background:${c}"></span>`).join('')}<span>All done</span></div>`;
}

export function renderStats(el) {
  charts.forEach((c) => c.destroy()); charts = [];
  const days = lastNDays(rangeDays);
  const c = compute(days);
  const short = (d) => parseYmd(d).toLocaleDateString(undefined, rangeDays > 30 ? { month: 'short', day: 'numeric' } : { day: 'numeric', month: 'numeric' });
  const habitBestNow = state.habits.reduce((m, h) => Math.max(m, habitStreak(h)), 0);

  const fig = (n, title, body, cls = '') => `<figure class="fig ${cls}" data-rv><figcaption><span class="kicker">Fig. ${n}</span><h3>${title}</h3></figcaption>${body}</figure>`;
  el.innerHTML = `
  <header class="mast" data-rv>
    <div class="mast-top"><span class="kicker">Section iii</span>
      <div class="views">${[7, 30, 90].map((n) => `<button class="${rangeDays === n ? 'on' : ''}" data-range="${n}">${n} days</button>`).join('')}</div></div>
    <h1 class="display" data-split>The numbers<em>last ${rangeDays} days</em></h1>
    <div class="rule double"></div>
  </header>

  <section class="kpis" data-rv>
    <div class="kpi"><b><span data-count="${Math.round(c.rate * 100)}">${Math.round(c.rate * 100)}</span><i>%</i></b><span class="kicker">Done rate</span><small>${c.done.length} of ${c.tasks.length} tasks</small></div>
    <div class="kpi"><b><span data-count="${plannerStreak()}">${plannerStreak()}</span><i>d</i></b><span class="kicker">Planner streak</span><small>days at ${Math.round(state.settings.threshold * 100)}% or more</small></div>
    <div class="kpi"><b><span data-count="${c.hit}">${c.hit}</span><i>/${c.planned.length}</i></b><span class="kicker">Goal days</span><small>hit the unlock target</small></div>
    <div class="kpi"><b>${minutesToHM(c.focusMin)}</b><span class="kicker">Deep focus</span><small>${c.daily.filter((x) => x.focus).length} days with a session</small></div>
    <div class="kpi"><b><span data-count="${habitBestNow}">${habitBestNow}</span><i>d</i></b><span class="kicker">Best habit run</span><small>going right now</small></div>
    <div class="kpi"><b><span data-count="${state.lifetimeCredits}">${state.lifetimeCredits}</span></b><span class="kicker">Credits earned</span><small>${state.garage.completed.length} car${state.garage.completed.length === 1 ? '' : 's'} built</small></div>
  </section>

  <section class="notes" data-rv>
    <span class="kicker">What the numbers say</span>
    <ol>${insights(c).map((x) => `<li>${x}</li>`).join('')}</ol>
  </section>

  ${fig(1, 'Tasks per day', `<div class="chart h240"><canvas id="ch-daily"></canvas></div>
    <button class="link" data-act="table">${showTable ? 'Hide the table' : 'Show as a table'}</button>
    ${showTable ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Done</th><th>Planned</th><th>%</th><th>Focus</th><th>Mood</th></tr></thead><tbody>
      ${c.daily.slice().reverse().map((x) => `<tr><td>${fmtDate(x.d, { weekday: 'short', month: 'short', day: 'numeric' })}</td><td>${x.done}</td><td>${x.total}</td><td>${x.total ? Math.round(x.ratio * 100) + '%' : '–'}</td><td>${x.focus ? x.focus + 'm' : '–'}</td><td>${x.mood ? MOODS[x.mood - 1] : '–'}</td></tr>`).join('')}
    </tbody></table></div>` : ''}`, 'wide')}
  ${fig(2, 'Share done, against the unlock line', '<div class="chart h200"><canvas id="ch-rate"></canvas></div>', 'wide')}
  ${fig(3, 'Seventeen weeks', heatmap(), 'wide')}
  <div class="figs2">
    ${fig(4, 'By category', '<div class="chart h220"><canvas id="ch-cat"></canvas></div>')}
    ${fig(5, 'By priority', '<div class="chart h220"><canvas id="ch-q"></canvas></div>')}
    ${fig(6, 'When things get done', '<div class="chart h200"><canvas id="ch-hour"></canvas></div>')}
    ${fig(7, 'By weekday', '<div class="chart h200"><canvas id="ch-wk"></canvas></div>')}
    ${fig(8, 'Focus minutes', '<div class="chart h200"><canvas id="ch-focus"></canvas></div>')}
    ${fig(9, 'Mood', '<div class="chart h200"><canvas id="ch-mood"></canvas></div>')}
  </div>
  ${fig(10, `Habits, share of days`, c.habits.length ? `<div class="chart" style="height:${40 + c.habits.length * 34}px"><canvas id="ch-habit"></canvas></div>` : '<p class="quiet">No habits yet.</p>', 'wide')}
  <div class="tip" id="hm-tip" hidden></div>`;

  const mk = (id, cfg) => { const cv = el.querySelector('#' + id); if (cv) charts.push(new Chart(cv, cfg)); };
  const labels = days.map(short);
  const base = { responsive: true, maintainAspectRatio: false, animation: { duration: 900, easing: 'easeOutQuart' } };

  mk('ch-daily', { type: 'bar', data: { labels, datasets: [
    { label: 'Done', data: c.daily.map((x) => x.done), backgroundColor: S.done, stack: 's', ...bar() },
    { label: 'Not done', data: c.daily.map((x) => x.total - x.done), backgroundColor: S.muted, stack: 's', ...bar({ borderSkipped: false }) },
  ] }, options: { ...base, scales: { x: { ...gridX, stacked: true, ticks: { maxTicksLimit: 10, autoSkip: true } }, y: { ...gridY, stacked: true, beginAtZero: true, ticks: { precision: 0 } } } } });

  mk('ch-rate', { type: 'line', data: { labels, datasets: [
    { label: 'Done', data: c.daily.map((x) => (x.total ? Math.round(x.ratio * 100) : null)), borderColor: S.ink, backgroundColor: 'rgba(47,93,80,.10)', fill: true, tension: 0.3, borderWidth: 2, pointRadius: rangeDays > 30 ? 0 : 3, spanGaps: true },
    { label: `Target ${Math.round(state.settings.threshold * 100)}%`, data: days.map(() => Math.round(state.settings.threshold * 100)), borderColor: S.accent, borderDash: [4, 4], borderWidth: 1.5, pointRadius: 0, fill: false },
  ] }, options: { ...base, scales: { x: { ...gridX, ticks: { maxTicksLimit: 10 } }, y: { ...gridY, min: 0, max: 100, ticks: { callback: (v) => v + '%' } } } } });

  const hbar = (id, items, getLabel) => mk(id, { type: 'bar', data: { labels: items.map(getLabel), datasets: [
    { label: 'Done', data: items.map((x) => x.done), backgroundColor: S.done, ...bar() },
    { label: 'Planned', data: items.map((x) => x.planned), backgroundColor: S.muted, ...bar() },
  ] }, options: { ...base, indexAxis: 'y', interaction: { mode: 'index', axis: 'y', intersect: false }, scales: { x: { ...gridY, beginAtZero: true, ticks: { precision: 0 } }, y: { ...gridX } } } });
  hbar('ch-cat', c.byCat, (x) => x.c.name);
  hbar('ch-q', c.byQ, (x) => x.q.label);

  mk('ch-hour', { type: 'bar', data: { labels: c.hours.map((_, h) => `${h}`), datasets: [{ label: 'Tasks completed', data: c.hours, backgroundColor: S.ink, ...bar({ maxBarThickness: 10 }) }] },
    options: { ...base, plugins: { legend: { display: false }, tooltip: { callbacks: { title: (i) => `${i[0].label}:00–${i[0].label}:59` } } }, scales: { x: { ...gridX, ticks: { maxTicksLimit: 8 } }, y: { ...gridY, beginAtZero: true, ticks: { precision: 0 } } } } });

  const wdOrder = [1, 2, 3, 4, 5, 6, 0];
  mk('ch-wk', { type: 'bar', data: { labels: wdOrder.map((i) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i]), datasets: [{ label: 'Avg completion', data: wdOrder.map((i) => (c.wk[i].n ? Math.round((c.wk[i].s / c.wk[i].n) * 100) : 0)), backgroundColor: S.done, ...bar() }] },
    options: { ...base, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (i) => ` ${i.raw}% average` } } }, scales: { x: gridX, y: { ...gridY, min: 0, max: 100, ticks: { callback: (v) => v + '%' } } } } });

  mk('ch-focus', { type: 'bar', data: { labels, datasets: [{ label: 'Focus minutes', data: c.daily.map((x) => x.focus), backgroundColor: S.gold, ...bar() }] },
    options: { ...base, plugins: { legend: { display: false } }, scales: { x: { ...gridX, ticks: { maxTicksLimit: 8 } }, y: { ...gridY, beginAtZero: true } } } });

  mk('ch-mood', { type: 'line', data: { labels, datasets: [{ label: 'Mood', data: c.daily.map((x) => x.mood), borderColor: S.accent, borderWidth: 2, tension: 0.35, spanGaps: true, pointRadius: 3.5, pointBackgroundColor: '#f2eee6', pointBorderWidth: 2 }] },
    options: { ...base, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (i) => ` ${MOODS[i.raw - 1]} (${i.raw} of 5)` } } }, scales: { x: { ...gridX, ticks: { maxTicksLimit: 8 } }, y: { ...gridY, min: 1, max: 5, ticks: { stepSize: 1, callback: (v) => MOODS[v - 1] } } } } });

  if (c.habits.length) mk('ch-habit', { type: 'bar', data: { labels: c.habits.map((x) => x.h.name), datasets: [{ label: 'Days done', data: c.habits.map((x) => Math.round(x.pct * 100)), backgroundColor: S.done, ...bar() }] },
    options: { ...base, indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (i) => ` ${i.raw}% of days` } } }, scales: { x: { ...gridY, min: 0, max: 100, ticks: { callback: (v) => v + '%' } }, y: gridX } } });

  // heatmap tooltip
  const tip = el.querySelector('#hm-tip');
  el.querySelectorAll('.hm-cell[data-tip]').forEach((cell) => {
    cell.addEventListener('mouseenter', () => { tip.textContent = cell.dataset.tip; tip.hidden = false; const r = cell.getBoundingClientRect(); tip.style.left = r.left + r.width / 2 + 'px'; tip.style.top = r.top - 8 + 'px'; });
    cell.addEventListener('mouseleave', () => { tip.hidden = true; });
  });

  el.onclick = (e) => {
    const b = e.target.closest('[data-range],[data-act]');
    if (!b) return;
    if (b.dataset.range) { rangeDays = Number(b.dataset.range); renderStats(el); }
    if (b.dataset.act === 'table') { showTable = !showTable; renderStats(el); }
  };
}
export function destroyStats() { charts.forEach((c) => c.destroy()); charts = []; }
