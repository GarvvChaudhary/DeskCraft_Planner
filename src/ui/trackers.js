import { state, bumpTracker, addAbstain, slipAbstain, deleteAbstain, abstainDays, setLine } from '../store.js';
import { today, addDays, fmtDate, parseYmd, esc } from '../utils.js';
import { icon } from './icons.js';
import { tick } from './fx.js';

/*
 * Small daily widgets that sit on Today, after the dashboard in the post
 * that inspired the app: water, sleep, reading, "days without" streaks and
 * a one-line-a-day journal.
 */
const glass = (full, i) => `<button class="glass ${full ? 'full' : ''}" data-glass="${i}" aria-label="Glass ${i + 1}${full ? ', drunk' : ''}">
  <svg viewBox="0 0 20 28" aria-hidden="true"><path class="g-out" d="M2.5 2.5h15l-2 22.2a1.6 1.6 0 0 1-1.6 1.4H6.1a1.6 1.6 0 0 1-1.6-1.4z"/><path class="g-fill" d="M4.2 10.5h11.6l-1.5 14H5.7z"/><path class="g-shine" d="M6 6.5v4"/></svg></button>`;

export function dailyLogHtml(date) {
  const tr = state.trackers, g = tr.goals;
  const water = tr.water[date] || 0, sleep = tr.sleep[date] || 0, read = tr.reading[date] || 0;
  const nights = Array.from({ length: 7 }, (_, i) => addDays(date, i - 6));
  const maxH = Math.max(10, ...nights.map((d) => tr.sleep[d] || 0));
  const avg = nights.filter((d) => tr.sleep[d]).map((d) => tr.sleep[d]);
  const avgH = avg.length ? (avg.reduce((a, b) => a + b, 0) / avg.length).toFixed(1) : '–';
  return `<section class="dlog" data-rv>
    <div class="sec-h"><h2>Daily log</h2><span class="kicker">+5 per goal</span></div>

    <div class="tr" data-tr="water">
      <div class="tr-h"><span class="kicker">Water</span><span class="tr-v"><b>${water}</b>/${g.water} glasses</span></div>
      <div class="glasses">${Array.from({ length: Math.max(g.water, water) }, (_, i) => glass(i < water, i)).join('')}</div>
    </div>

    <div class="tr" data-tr="sleep">
      <div class="tr-h"><span class="kicker">Sleep</span><span class="tr-v">7-night avg ${avgH}h</span></div>
      <div class="sleep">
        <div class="stepper"><button data-bump="sleep" data-d="-0.5" aria-label="Less sleep">−</button><b>${sleep || '–'}<small>${sleep ? 'h' : ''}</small></b><button data-bump="sleep" data-d="0.5" aria-label="More sleep">+</button></div>
        <div class="nights" style="--goal:${(g.sleep / maxH) * 100}%">${nights.map((d) => { const h = tr.sleep[d] || 0; return `<span class="${d === date ? 'now' : ''} ${h >= g.sleep ? 'ok' : ''}" title="${fmtDate(d, { weekday: 'short' })}: ${h ? h + 'h' : 'not logged'}"><i style="height:${(h / maxH) * 100}%"></i><em>${fmtDate(d, { weekday: 'narrow' })}</em></span>`; }).join('')}</div>
      </div>
    </div>

    <div class="tr" data-tr="reading">
      <div class="tr-h"><span class="kicker">Reading</span><span class="tr-v"><b>${read}</b>/${g.reading} pages</span></div>
      <div class="reading">
        <div class="tr-bar"><span style="width:${Math.min(100, (read / g.reading) * 100)}%"></span></div>
        <div class="chips">${[5, 10, 25].map((n) => `<button data-bump="reading" data-d="${n}">+${n}</button>`).join('')}<button data-bump="reading" data-d="-5" aria-label="Five fewer pages">−5</button></div>
      </div>
    </div>
  </section>`;
}

export function daysWithoutHtml() {
  const list = state.abstain;
  return `<section class="without" data-rv>
    <div class="sec-h"><h2>Days without</h2><span class="kicker">Quitting counts too</span></div>
    ${list.map((a) => { const n = abstainDays(a); return `<div class="wo" data-wo="${a.id}">
      <span class="wo-n">${n}<small>day${n === 1 ? '' : 's'}</small></span>
      <span class="wo-t"><b>${esc(a.name)}</b><small>Since ${fmtDate(a.since, { day: 'numeric', month: 'short' })}${a.best > n ? ` · best ${a.best}` : ''}</small></span>
      <button class="btn sm ghost" data-act="slip">Slipped</button>
      <button class="ib" data-act="woDel" title="Remove">${icon('trash')}</button>
    </div>`; }).join('') || '<p class="quiet">Something you want to stop? Doom-scrolling in bed, sugar on weekdays, takeaway coffee.</p>'}
    <form class="q-row slim" id="wo-form" autocomplete="off"><input name="name" placeholder="No scrolling in bed" maxlength="60"/><button class="btn sm" type="submit">${icon('plus')}Start</button></form>
  </section>`;
}

export function oneLineHtml(date) {
  const line = state.lines[date] || '';
  const d = parseYmd(date);
  const back = [
    ['A week ago', addDays(date, -7)],
    ['A month ago', (() => { const x = new Date(d); x.setMonth(x.getMonth() - 1); return x; })()],
    ['A year ago', (() => { const x = new Date(d); x.setFullYear(x.getFullYear() - 1); return x; })()],
  ].map(([l, x]) => [l, typeof x === 'string' ? x : `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`])
    .filter(([, k]) => state.lines[k]);
  return `<section class="oneline" data-rv>
    <div class="sec-h"><h2>One line a day</h2><span class="kicker">${Object.keys(state.lines).length} written</span></div>
    <label class="ol-in"><span class="kicker">What was worth remembering ${date === today() ? 'today' : 'this day'}?</span>
      <input id="one-line" value="${esc(line)}" maxlength="200" placeholder="The light at 5pm on the walk home."/></label>
    ${back.length ? `<div class="ol-back">${back.map(([l, k]) => `<p><span class="kicker">${l}</span>${esc(state.lines[k])}</p>`).join('')}</div>` : ''}
  </section>`;
}

/** Wire the widgets inside `el`. Returns true if it handled the click. */
export function bindTrackers(el, date) {
  el.querySelector('#wo-form')?.addEventListener('submit', (e) => { e.preventDefault(); addAbstain(new FormData(e.target).get('name') || ''); });
  const ol = el.querySelector('#one-line');
  ol?.addEventListener('input', () => setLine(date, ol.value));
  ol?.addEventListener('keydown', (e) => { if (e.key === 'Enter') ol.blur(); });
}
export function trackerClick(e, date) {
  const g = e.target.closest('[data-glass]');
  if (g) {
    const i = Number(g.dataset.glass), cur = state.trackers.water[date] || 0;
    tick(); g.classList.add('pour');
    // clicking an empty glass fills up to it; clicking a full one empties from it
    const target = i < cur ? i : i + 1;
    setTimeout(() => bumpTracker('water', date, target - cur), 180);
    return true;
  }
  const b = e.target.closest('[data-bump]');
  if (b) {
    tick();
    const kind = b.dataset.bump, cur = state.trackers[kind][date] || 0;
    let d = Number(b.dataset.d);
    if (kind === 'sleep' && !cur) d = d > 0 ? 7 : 0; // first tap starts from a typical night, not from zero
    bumpTracker(kind, date, d);
    return true;
  }
  const wo = e.target.closest('[data-wo]');
  if (wo && e.target.closest('[data-act="slip"]')) { slipAbstain(wo.dataset.wo); return true; }
  if (wo && e.target.closest('[data-act="woDel"]')) { deleteAbstain(wo.dataset.wo); return true; }
  return false;
}
