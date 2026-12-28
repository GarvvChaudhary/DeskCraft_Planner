import { state, addBucket, toggleBucket, deleteBucket, addBucketStep, toggleBucketStep, deleteBucketStep, updateBucket, addTask, save } from '../store.js';
import { BUCKET_CATS, BUCKET_PTS } from '../data.js';
import { esc, fmtDate, today } from '../utils.js';
import { toast } from './fx.js';
import { icon } from './icons.js';

let filter = 'active';
let cat = 'all';
const open = new Set();
const serial = (i) => String(i + 1).padStart(3, '0');

export function renderBucket(el) {
  const all = state.bucket;
  const doneN = all.filter((b) => b.done).length;
  const list = all.filter((b) => (filter === 'all' || (filter === 'done' ? b.done : !b.done)) && (cat === 'all' || b.category === cat));
  el.innerHTML = `
  <header class="mast" data-rv>
    <div class="mast-top"><span class="kicker">Section iv</span><span class="kicker">${doneN} done · ${all.length - doneN} to go</span></div>
    <h1 class="display" data-split>Someday<em>the bucket list</em></h1>
    <div class="rule double"></div>
    <p class="lede narrow">The things worth a life. Break each one into steps and pull a step into today whenever you can. Crossing one off is worth <b>+${BUCKET_PTS}</b>.</p>
  </header>

  <form class="quick" id="bucket-form" autocomplete="off" data-rv>
    <label class="kicker" for="b-title">Before I’m done, I want to…</label>
    <div class="q-row"><input id="b-title" name="title" placeholder="See the northern lights" required maxlength="120"/><button class="btn">${icon('plus')}<span>Add</span></button></div>
    <div class="adv">
      <label>Kind<select name="category">${BUCKET_CATS.map((c) => `<option>${c}</option>`).join('')}</select></label>
      <label>By when<input name="target" placeholder="2027" maxlength="20"/></label>
    </div>
  </form>

  <div class="filters" data-rv>
    <div class="views">${[['active', 'Still dreaming'], ['done', 'Done'], ['all', 'All']].map(([v, l]) => `<button class="${filter === v ? 'on' : ''}" data-filter="${v}">${l}</button>`).join('')}</div>
    <div class="tags">${['all', ...BUCKET_CATS].map((c) => `<button class="tag ${cat === c ? 'on' : ''}" data-cat="${c}">${c === 'all' ? 'Everything' : c}</button>`).join('')}</div>
  </div>

  <div class="tickets">
    ${list.map((b) => {
      const idx = all.indexOf(b);
      const sd = b.steps.filter((s) => s.done).length;
      const pct = b.done ? 100 : b.steps.length ? Math.round((sd / b.steps.length) * 100) : 0;
      const isOpen = open.has(b.id);
      return `<article class="ticket ${b.done ? 'done' : ''} ${isOpen ? 'open' : ''}" data-id="${b.id}" data-rv>
        <div class="tk-stub"><span class="kicker">No.</span><b>${serial(idx)}</b><span class="kicker">${esc(b.category)}</span></div>
        <div class="tk-body">
          <div class="tk-top"><span class="kicker">${b.target ? 'By ' + esc(b.target) : 'Someday'}</span><span class="kicker">${sd}/${b.steps.length} steps</span></div>
          <h3 class="tk-title" data-act="open">${esc(b.title)}</h3>
          <div class="tk-bar"><i style="width:${pct}%"></i></div>
          <div class="tk-foot">
            <button class="link" data-act="open">${isOpen ? 'Close' : b.steps.length ? 'Steps & notes' : 'Add steps'}</button>
            <button class="btn sm ${b.done ? 'ghost' : ''}" data-act="achieve">${b.done ? 'Not yet' : 'I did it'}</button>
          </div>
          ${isOpen ? `<div class="tk-more">
            ${b.steps.map((s) => `<div class="step ${s.done ? 'done' : ''}" data-sid="${s.id}">
              <button class="chk sm ${s.done ? 'on' : ''}" data-act="step" aria-label="Step done"><svg viewBox="0 0 24 24"><rect x="2.5" y="2.5" width="19" height="19" rx="5"/><path d="M6.5 12.5l3.6 3.6L17.5 8.6"/></svg></button>
              <span>${esc(s.text)}</span>
              <button class="link" data-act="plan" title="Add to today’s tasks">To today</button>
              <button class="ib" data-act="delstep" title="Remove step">${icon('x')}</button></div>`).join('')}
            <form class="step-form q-row slim"><input name="step" placeholder="Next step…" maxlength="100"/><button class="btn sm">Add</button></form>
            <label class="lined"><span>Notes</span><textarea data-notes rows="2" placeholder="Why it matters, the budget, who to go with">${esc(b.notes)}</textarea></label>
            <div class="row end"><button class="link danger" data-act="del">Delete this dream</button></div>
          </div>` : ''}
        </div>
        ${b.done ? `<div class="stamp"><b>Done</b><small>${fmtDate(b.doneAt, { month: 'short', day: 'numeric', year: 'numeric' })}</small></div>` : ''}
      </article>`;
    }).join('') || `<p class="quiet big">${filter === 'done' ? 'Nothing crossed off yet. The first one is the best one.' : 'Empty. Somewhere to go, something to learn, a thing you’ve always wanted to try.'}</p>`}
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
      case 'plan': { const s = item.steps.find((x) => x.id === sid); addTask({ title: `${s.text} (${item.title})`, date: today(), category: 'personal', quadrant: 'q2' }); save(); return toast('Added to today.', 'good'); }
      case 'del': if (confirm(`Delete “${item.title}”?`)) deleteBucket(id);
    }
  };
}
