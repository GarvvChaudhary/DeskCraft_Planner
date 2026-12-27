import { state, addBucket, toggleBucket, deleteBucket, addBucketStep, toggleBucketStep, deleteBucketStep, updateBucket, addTask, save } from '../store.js';
import { BUCKET_CATS, BUCKET_PTS } from '../data.js';
import { esc, fmtDate, today } from '../utils.js';
import { toast } from './fx.js';

let filter = 'active';
let cat = 'all';
const open = new Set();

export function renderBucket(el) {
  const all = state.bucket;
  const doneN = all.filter((b) => b.done).length;
  const list = all.filter((b) => (filter === 'all' || (filter === 'done' ? b.done : !b.done)) && (cat === 'all' || b.category === cat));
  el.innerHTML = `
  <div class="panel-h"><h2>Bucket list</h2><p class="muted">The big things you want to do in life. Break each into steps and pull a step into today. Achieving one is +${BUCKET_PTS} credits.</p></div>
  <div class="card bucket-stats">
    <div><b>${doneN}</b><small>achieved</small></div><div><b>${all.length - doneN}</b><small>dreaming</small></div>
    <div class="bar-wrap"><div class="bar" style="width:${all.length ? (doneN / all.length) * 100 : 0}%"></div></div>
  </div>
  <form class="card add-form" id="bucket-form" autocomplete="off">
    <div class="row"><input name="title" placeholder="Something to do before…" required maxlength="120"/><button class="btn">Add</button></div>
    <div class="adv">
      <label>Category<select name="category">${BUCKET_CATS.map((c) => `<option>${c}</option>`).join('')}</select></label>
      <label>Target (year or date)<input name="target" placeholder="2027" maxlength="20"/></label>
    </div>
  </form>
  <div class="seg">${[['active', 'Dreaming'], ['done', 'Achieved'], ['all', 'All']].map(([v, l]) => `<button class="${filter === v ? 'on' : ''}" data-filter="${v}">${l}</button>`).join('')}</div>
  <div class="chips">${['all', ...BUCKET_CATS].map((c) => `<button class="chip ${cat === c ? 'on' : ''}" data-cat="${c}">${c === 'all' ? 'All categories' : c}</button>`).join('')}</div>
  <div class="bucket-list">
    ${list.map((b) => {
      const sd = b.steps.filter((s) => s.done).length;
      const pct = b.steps.length ? Math.round((sd / b.steps.length) * 100) : 0;
      const isOpen = open.has(b.id);
      return `<div class="card bucket ${b.done ? 'done' : ''}" data-id="${b.id}">
        <div class="b-head">
          <button class="chk" data-act="achieve" aria-label="Mark achieved">${b.done ? '✓' : ''}</button>
          <div class="b-main" data-act="open"><div class="b-title">${esc(b.title)}</div>
            <div class="t-meta">${b.category}${b.target ? ' · 🎯 ' + esc(b.target) : ''}${b.done ? ' · achieved ' + fmtDate(b.doneAt, { month: 'short', day: 'numeric', year: 'numeric' }) : ''} · ${sd}/${b.steps.length} steps</div>
            <div class="bar-wrap thin"><div class="bar" style="width:${b.done ? 100 : pct}%"></div></div>
          </div>
          <button class="icon" data-act="open" aria-label="Expand">${isOpen ? '▾' : '▸'}</button>
        </div>
        ${isOpen ? `<div class="b-body">
          ${b.steps.map((s) => `<div class="step ${s.done ? 'done' : ''}" data-sid="${s.id}">
            <button class="chk sm" data-act="step">${s.done ? '✓' : ''}</button><span>${esc(s.text)}</span>
            <button class="btn ghost sm" data-act="plan" title="Add as a task for today">+ Today</button>
            <button class="icon" data-act="delstep">✕</button></div>`).join('')}
          <form class="row step-form"><input name="step" placeholder="Add a step…" maxlength="100"/><button class="btn sm">Add step</button></form>
          <label class="stack">Notes<textarea data-notes rows="2" placeholder="Why it matters, ideas, budget…">${esc(b.notes)}</textarea></label>
          <div class="row end"><button class="btn ghost sm danger" data-act="del">Delete</button></div>
        </div>` : ''}
      </div>`;
    }).join('') || `<p class="empty-s">${filter === 'done' ? 'Nothing achieved yet — your first one is coming.' : 'Add your first dream. Travel, a skill, a challenge…'}</p>`}
  </div>`;

  el.querySelector('#bucket-form').addEventListener('submit', (e) => {
    e.preventDefault(); const f = new FormData(e.target);
    addBucket({ title: String(f.get('title')), category: f.get('category'), target: String(f.get('target') || '') });
  });
  el.querySelectorAll('.step-form').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault(); const id = f.closest('[data-id]').dataset.id;
    addBucketStep(id, String(new FormData(f).get('step') || ''));
  }));
  el.querySelectorAll('textarea[data-notes]').forEach((ta) => ta.addEventListener('input', () => updateBucket(ta.closest('[data-id]').dataset.id, { notes: ta.value })));

  el.onclick = (e) => {
    const b = e.target.closest('[data-act],[data-filter],[data-cat]');
    if (!b) return;
    if (b.dataset.filter) { filter = b.dataset.filter; return renderBucket(el); }
    if (b.dataset.cat) { cat = b.dataset.cat; return renderBucket(el); }
    const id = b.closest('[data-id]')?.dataset.id, sid = b.closest('[data-sid]')?.dataset.sid;
    const item = state.bucket.find((x) => x.id === id);
    switch (b.dataset.act) {
      case 'open': open.has(id) ? open.delete(id) : open.add(id); return renderBucket(el);
      case 'achieve': return toggleBucket(id);
      case 'step': return toggleBucketStep(id, sid);
      case 'delstep': return deleteBucketStep(id, sid);
      case 'plan': { const s = item.steps.find((x) => x.id === sid); addTask({ title: `${s.text} (${item.title})`, date: today(), category: 'personal', quadrant: 'q2' }); save(); return toast('Added to today’s plan.', 'good'); }
      case 'del': if (confirm(`Delete “${item.title}”?`)) deleteBucket(id);
    }
  };
}
