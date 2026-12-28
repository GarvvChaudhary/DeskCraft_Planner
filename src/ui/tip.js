import { gsap } from 'gsap';
import { state, dayStats, habitStreak, nextUnbuilt } from '../store.js';
import { PARTS, catById, MOODS, partById } from '../data.js';
import { fmtDate, today, minutesToHM, esc } from '../utils.js';

/*
 * One hover card for every "tile" in the app: heatmap days, habit dots,
 * build-sheet segments. An element opts in with data-tt="day|habit|part"
 * plus the data it needs (data-date, data-habit, data-part). The card is
 * built on hover from live state, styled like the chart tooltips.
 */
const card = document.createElement('div');
card.className = 'tt';
card.setAttribute('role', 'tooltip');
document.body.append(card);

const row = (label, value, swatch) => `<div class="tt-row">${swatch ? `<i style="background:${swatch}"></i>` : ''}<span>${label}</span><b>${value}</b></div>`;
const bar = (ratio, color = '#5f8f7c') => `<div class="tt-bar"><span style="width:${Math.round(ratio * 100)}%;background:${color}"></span></div>`;

function dayCard(date) {
  const s = dayStats(date), ts = state.tasks.filter((t) => t.date === date);
  const credits = ts.filter((t) => t.done).reduce((a, t) => a + (t.earned || 0), 0);
  const big = ts.filter((t) => t.big3), focus = state.focus[date] || 0;
  const habits = state.habits.filter((h) => h.log[date] === true).length;
  const mood = state.journal[date]?.mood;
  const claim = state.garage.dailyClaims[date];
  const isFuture = date > today();
  const title = fmtDate(date, { weekday: 'long', month: 'long', day: 'numeric' }) + (date === today() ? ' · today' : '');
  if (!s.total && !focus && !habits) return `<div class="tt-t">${title}</div><div class="tt-empty">${isFuture ? 'Not here yet.' : 'Nothing planned this day.'}</div>`;
  const cats = {};
  ts.forEach((t) => { cats[t.category] = cats[t.category] || [0, 0]; cats[t.category][1]++; if (t.done) cats[t.category][0]++; });
  return `<div class="tt-t">${title}</div>
    <div class="tt-big"><b>${Math.round(s.ratio * 100)}%</b><span>${s.done} of ${s.total} tasks done</span></div>
    ${bar(s.ratio, s.ratio >= state.settings.threshold ? '#5f8f7c' : '#a9a093')}
    ${Object.entries(cats).slice(0, 4).map(([c, [d, n]]) => row(catById(c).name, `${d}/${n}`, catById(c).color)).join('')}
    <div class="tt-sep"></div>
    ${big.length ? row('Big three', `${big.filter((t) => t.done).length}/${big.length}`) : ''}
    ${row('Credits earned', `+${credits}`)}
    ${focus ? row('Focus', minutesToHM(focus)) : ''}
    ${state.habits.length ? row('Habits', `${habits}/${state.habits.length}`) : ''}
    ${mood ? row('Mood', MOODS[mood - 1]) : ''}
    ${claim ? `<div class="tt-note">Unlocked the ${esc(partById(claim)?.name || claim).toLowerCase()}</div>` : ''}`;
}

function habitCard(id, date) {
  const h = state.habits.find((x) => x.id === id); if (!h) return '';
  const v = h.log[date];
  const status = v === true ? 'Done' : v === 'freeze' ? 'Covered by a freeze' : date > today() ? 'Still to come' : date === today() ? 'Not yet today' : 'Missed';
  const streak = v ? habitStreak(h, date) : 0;
  return `<div class="tt-t">${esc(h.name)}</div>
    <div class="tt-sub">${fmtDate(date, { weekday: 'long', month: 'short', day: 'numeric' })}</div>
    ${row('Status', status, v === true ? '#2f5d50' : v === 'freeze' ? '#7aa7c7' : '#d8d0c1')}
    ${v ? row('Streak on this day', `${streak} day${streak === 1 ? '' : 's'}`) : ''}
    ${v === true ? row('Credits', '+5') : ''}
    ${date === today() && !v ? '<div class="tt-note">Click to check it off</div>' : ''}`;
}

function partCard(id) {
  const p = partById(id); if (!p) return '';
  const cur = state.garage.current, fitted = cur.parts.includes(id), next = nextUnbuilt()?.id === id;
  const i = PARTS.findIndex((x) => x.id === id);
  const s = dayStats(today()), need = Math.max(0, Math.ceil(state.settings.threshold * s.total) - s.done);
  const claimedToday = !!state.garage.dailyClaims[today()];
  return `<div class="tt-t">${String(i + 1).padStart(2, '0')} · ${esc(p.name)}</div>
    <div class="tt-sub">${esc(p.desc)}</div>
    ${row('Status', fitted ? 'Fitted' : next ? 'Next up' : 'Waiting', fitted ? '#2f5d50' : next ? '#e2492f' : '#d8d0c1')}
    ${fitted ? '' : row('Buy now', `${p.cost} credits`)}
    ${next && !claimedToday ? (need ? `<div class="tt-note">Finish ${need} more today to fit it free</div>` : '<div class="tt-note">Today\u2019s goal is met</div>') : ''}
    ${!fitted && state.credits >= p.cost ? '<div class="tt-note">You can afford it</div>' : ''}`;
}

let current = null;
function show(el) {
  const kind = el.dataset.tt;
  const html = kind === 'day' ? dayCard(el.dataset.date) : kind === 'habit' ? habitCard(el.dataset.habit, el.dataset.date) : kind === 'part' ? partCard(el.dataset.part) : '';
  if (!html) return;
  current = el;
  card.innerHTML = html;
  card.classList.toggle('dark', !!el.closest('.on-dark, #page-room, .topbar'));
  place(el);
  gsap.killTweensOf(card);
  gsap.fromTo(card, { opacity: 0, y: 6, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.18, ease: 'power2.out' });
}
function place(el) {
  const r = el.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight;
  let x = r.left + r.width / 2 - w / 2, y = r.top - h - 10;
  if (y < 8) y = r.bottom + 10;
  x = Math.max(8, Math.min(innerWidth - w - 8, x));
  card.style.left = `${x}px`; card.style.top = `${y}px`;
}
function hide() { current = null; gsap.to(card, { opacity: 0, duration: 0.12 }); }

document.addEventListener('pointerover', (e) => {
  if (e.pointerType === 'touch') return;
  const el = e.target.closest?.('[data-tt]');
  if (el === current) return;
  if (el) show(el); else if (current) hide();
});
document.addEventListener('scroll', () => current && hide(), true);
document.addEventListener('pointerdown', () => current && setTimeout(() => current && show(current), 220));
