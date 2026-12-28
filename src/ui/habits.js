import { state, addHabit, deleteHabit, toggleHabit, habitStreak, habitBest, useFreeze } from '../store.js';
import { today, addDays, lastNDays, parseYmd, esc } from '../utils.js';
import { HABIT_PTS } from '../data.js';
import { icon } from './icons.js';
import { tick } from './fx.js';

const DAYS = 14;

export function renderHabits(el) {
  const days = lastNDays(DAYS);
  const t = today(), y = addDays(t, -1);
  const total = state.habits.length;
  const doneToday = state.habits.filter((h) => h.log[t] === true).length;
  el.innerHTML = `
  <header class="mast" data-rv>
    <div class="mast-top"><span class="kicker">Section iii</span><span class="kicker">${doneToday} of ${total} today</span></div>
    <h1 class="display" data-split>Habits<em>the long game</em></h1>
    <div class="rule double"></div>
    <p class="lede narrow">Small things, done often. Each check is worth <b>+${HABIT_PTS}</b>. Every seven days in a row earns a streak freeze, which covers a single missed day.</p>
  </header>

  <form class="quick inline" id="habit-form" autocomplete="off" data-rv>
    <div class="q-row"><input name="name" placeholder="A new habit — keep it tiny. “Read two pages.”" required maxlength="60"/><button class="btn">${icon('plus')}<span>Add</span></button></div>
  </form>

  <section class="habit-board" data-rv>
    <div class="hb-head"><span></span><div class="chain">${days.map((d) => { const x = parseYmd(d); return `<span class="hd ${d === t ? 'today' : ''}">${x.toLocaleDateString(undefined, { weekday: 'narrow' })}<small>${x.getDate()}</small></span>`; }).join('')}</div><span class="kicker">Streak</span></div>
    ${state.habits.map((h) => {
      const streak = habitStreak(h);
      const canFreeze = h.freezes > 0 && !h.log[y] && h.log[addDays(y, -1)];
      return `<div class="habit" data-id="${h.id}" data-rv>
        <div class="h-name"><b>${esc(h.name)}</b><small>Best ${habitBest(h)} · ${h.freezes} freeze${h.freezes === 1 ? '' : 's'}</small></div>
        <div class="chain">${days.map((d, i) => {
          const v = h.log[d], prev = i > 0 && h.log[days[i - 1]];
          return `<button class="dot ${v === true ? 'on' : v === 'freeze' ? 'frz' : ''} ${v && prev ? 'link' : ''} ${d === t ? 'today' : ''}" data-date="${d}" data-tt="habit" data-habit="${h.id}" aria-label="${esc(h.name)}, ${d}${v ? ', done' : ''}">${v === 'freeze' ? icon('snow') : ''}</button>`;
        }).join('')}</div>
        <div class="h-streak"><span class="num-serif">${streak}</span></div>
        <div class="h-acts">${canFreeze ? `<button class="link" data-act="freeze">Use a freeze on yesterday</button>` : ''}<button class="ib" data-act="del" title="Delete habit">${icon('trash')}</button></div>
      </div>`;
    }).join('') || '<p class="quiet big">No habits yet. Start with one so small it feels silly.</p>'}
  </section>

  <section class="notes3" data-rv>
    <div><span class="roman">I</span><h3>Make it tiny</h3><p>“Two pages” beats “read more”. You can always do extra.</p></div>
    <div><span class="roman">II</span><h3>Stack it</h3><p>Hang it on something you already do: after coffee, plan the big three.</p></div>
    <div><span class="roman">III</span><h3>Never miss twice</h3><p>One slip is normal. Spend a freeze and pick it back up tomorrow.</p></div>
  </section>`;

  el.querySelector('#habit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    addHabit(String(new FormData(e.target).get('name')), '');
  });
  el.onclick = (e) => {
    const b = e.target.closest('[data-date],[data-act]');
    if (!b) return;
    const id = b.closest('[data-id]')?.dataset.id;
    if (b.dataset.date) { if (!b.classList.contains('on')) { tick(); b.classList.add('pop'); } return setTimeout(() => toggleHabit(id, b.dataset.date), 160); }
    if (b.dataset.act === 'freeze') return useFreeze(id, y);
    if (b.dataset.act === 'del' && confirm('Delete this habit and its history?')) deleteHabit(id);
  };
}
