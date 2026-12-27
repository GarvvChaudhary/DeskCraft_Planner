import { state, addHabit, deleteHabit, toggleHabit, habitStreak, habitBest, useFreeze } from '../store.js';
import { today, addDays, lastNDays, parseYmd, esc } from '../utils.js';
import { HABIT_PTS } from '../data.js';

export function renderHabits(el) {
  const days = lastNDays(7);
  const t = today(), y = addDays(t, -1);
  el.innerHTML = `
  <div class="panel-h"><h2>Habits</h2><p class="muted">Small daily wins compound. Every check is +${HABIT_PTS} credits; each 7-day streak earns a ❄️ streak freeze that can save one missed day.</p></div>
  <form class="card row" id="habit-form" autocomplete="off">
    <input name="icon" class="emoji-in" maxlength="4" placeholder="✅" aria-label="Icon"/>
    <input name="name" placeholder="New habit, e.g. Meditate 10 min" required maxlength="60"/>
    <button class="btn">Add</button>
  </form>
  <div class="card habits">
    <div class="h-row h-head"><span></span>${days.map((d) => `<span class="h-day">${parseYmd(d).toLocaleDateString(undefined, { weekday: 'narrow' })}<small>${parseYmd(d).getDate()}</small></span>`).join('')}<span>🔥</span></div>
    ${state.habits.map((h) => {
      const streak = habitStreak(h);
      const canFreeze = h.freezes > 0 && !h.log[y] && h.log[addDays(y, -1)];
      return `<div class="h-row" data-id="${h.id}">
        <span class="h-name"><b>${esc(h.icon)}</b> ${esc(h.name)}<small>best ${habitBest(h)} · ❄️ ${h.freezes}</small></span>
        ${days.map((d) => `<button class="h-cell ${h.log[d] === true ? 'on' : h.log[d] === 'freeze' ? 'frz' : ''} ${d === t ? 'today' : ''}" data-date="${d}" aria-label="${esc(h.name)} on ${d}">${h.log[d] === 'freeze' ? '❄' : h.log[d] ? '✓' : ''}</button>`).join('')}
        <span class="h-streak">${streak}</span>
        <span class="h-actions">${canFreeze ? `<button class="btn sm ghost" data-act="freeze">Use ❄️ on yesterday</button>` : ''}<button class="icon" data-act="del" title="Delete habit">✕</button></span>
      </div>`;
    }).join('') || '<p class="empty-s">No habits yet — start with one tiny habit.</p>'}
  </div>
  <div class="card tips"><h3>Tips that make habits stick</h3>
    <ul><li><b>Make it tiny.</b> “2 pages” beats “read more”.</li><li><b>Stack it</b> onto something you already do: “after coffee, plan my Big 3”.</li><li><b>Never miss twice.</b> One slip is fine — use a streak freeze and get back on track.</li></ul>
  </div>`;
  el.querySelector('#habit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    addHabit(String(f.get('name')), String(f.get('icon') || '').trim() || '✅');
  });
  el.onclick = (e) => {
    const b = e.target.closest('[data-date],[data-act]');
    if (!b) return;
    const id = b.closest('[data-id]')?.dataset.id;
    if (b.dataset.date) return toggleHabit(id, b.dataset.date);
    if (b.dataset.act === 'freeze') return useFreeze(id, y);
    if (b.dataset.act === 'del' && confirm('Delete this habit and its history?')) deleteHabit(id);
  };
}
