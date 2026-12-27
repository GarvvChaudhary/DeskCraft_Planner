import { state, buyPart, setCarModel, setCarColor, nextUnbuilt, dayStats, setRoom, buyDecor, toggleDecor } from '../store.js';
import { PARTS, CAR_MODELS, PAINTS, modelById, ROOMS } from '../data.js';
import { DECOR } from '../scene/decor.js';
import { today, fmtDate, esc } from '../utils.js';

export function renderGarage(el, scene) {
  const cur = state.garage.current;
  const m = modelById(cur.modelId);
  const next = nextUnbuilt();
  const claimed = state.garage.dailyClaims[today()];
  const s = dayStats(today());
  const pct = Math.round((cur.parts.length / PARTS.length) * 100);
  el.innerHTML = `
  <div class="panel-h"><h2>Garage</h2><p class="muted">Two ways to build: hit <b>${Math.round(state.settings.threshold * 100)}%</b> of today’s tasks and the next part is fitted for free (one per day), or spend credits to buy any part, Lego-style. Finished cars go on your trophy shelf.</p></div>

  <div class="card car-card">
    <div class="card-h"><div><h3>${m.name}</h3><small class="muted">${m.kind} · ${cur.parts.length}/${PARTS.length} parts</small></div>
      <button class="btn ghost sm" data-act="view">View in 3D</button></div>
    <div class="bar-wrap"><div class="bar" style="width:${pct}%"></div></div>
    <div class="daily-status">${claimed ? `✅ Today's free part is fitted.` : next ? `Today: ${s.done}/${s.total} done — reach ${Math.round(state.settings.threshold * 100)}% for a free <b>${next.icon} ${next.name}</b>.` : ''}</div>
    ${cur.parts.length === 0 ? `<label class="stack">Choose your next car
      <div class="models">${CAR_MODELS.map((x) => `<button class="model ${x.id === cur.modelId ? 'on' : ''}" data-model="${x.id}"><b>${x.name}</b><small>${x.kind}</small></button>`).join('')}</div></label>` : ''}
    <label class="stack">Paint colour <small class="muted">(applied when the Paint & Finish part is fitted)</small>
      <div class="swatches">${PAINTS.map((p) => `<button class="sw ${p === cur.color ? 'on' : ''}" data-paint="${p}" style="background:${p}" aria-label="Paint ${p}"></button>`).join('')}</div></label>
  </div>

  <div class="card">
    <div class="card-h"><h3>Parts</h3><span class="credits-pill">🪙 ${state.credits}</span></div>
    <div class="parts">${PARTS.map((p) => {
      const built = cur.parts.includes(p.id);
      const isNext = next?.id === p.id;
      return `<div class="part ${built ? 'built' : ''}">
        <span class="p-ico">${p.icon}</span>
        <div class="p-main"><b>${p.name}</b><small>${p.desc}</small></div>
        ${built ? '<span class="tag good">Fitted</span>' : `${isNext ? '<span class="tag">Next free</span>' : ''}<button class="btn sm ${state.credits >= p.cost ? '' : 'ghost'}" data-buy="${p.id}">🪙 ${p.cost}</button>`}
      </div>`;
    }).join('')}</div>
  </div>

  <div class="card">
    <h3>Trophy shelf (${state.garage.completed.length})</h3>
    ${state.garage.completed.length ? `<div class="trophies">${state.garage.completed.slice().reverse().map((c) => `<div class="trophy"><span class="sw" style="background:${c.color}"></span><b>${modelById(c.modelId).name}</b><small>${fmtDate(c.doneAt, { month: 'short', day: 'numeric', year: 'numeric' })}</small></div>`).join('')}</div>
      <button class="btn ghost sm" data-act="shelf">Look at the shelf</button>`
      : '<p class="empty-s">Your first finished car will be displayed here and on the shelf above your desk.</p>'}
  </div>

  <div class="card"><h3>Recent credits</h3>
    <div class="ledger">${state.ledger.slice(0, 12).map((l) => `<div><span>${esc(l.reason)}</span><b class="${l.amount > 0 ? 'pos' : 'neg'}">${l.amount > 0 ? '+' : ''}${l.amount}</b></div>`).join('') || '<p class="empty-s">Complete tasks to earn credits.</p>'}</div>
  </div>`;

  el.onclick = (e) => {
    const b = e.target.closest('[data-buy],[data-model],[data-paint],[data-act]');
    if (!b) return;
    if (b.dataset.buy) return buyPart(b.dataset.buy);
    if (b.dataset.model) return setCarModel(b.dataset.model);
    if (b.dataset.paint) return setCarColor(b.dataset.paint);
    if (b.dataset.act === 'view') scene.setMode('car');
    if (b.dataset.act === 'shelf') scene.setMode('shelf');
  };
}

export function renderShop(el) {
  el.innerHTML = `
  <div class="panel-h"><h2>Rooms & Decor</h2><p class="muted">Switch your setup any time. Spend credits on decor — more items and rooms are easy to add later.</p></div>
  <div class="card"><h3>Rooms</h3>
    <div class="rooms">${ROOMS.map((r) => `<button class="room ${state.settings.room === r.id ? 'on' : ''}" data-room="${r.id}"><span>${r.icon}</span><b>${r.name}</b><small>${r.desc}</small></button>`).join('')}</div>
  </div>
  <div class="card"><div class="card-h"><h3>Decor shop</h3><span class="credits-pill">🪙 ${state.credits}</span></div>
    <div class="decor">${DECOR.map((d) => {
      const owned = state.decor.owned.includes(d.id), placed = state.decor.placed.includes(d.id);
      return `<div class="decor-item ${owned ? 'owned' : ''}"><span class="p-ico">${d.icon}</span><div class="p-main"><b>${d.name}</b><small>${d.desc}</small></div>
        ${owned ? `<button class="btn sm ghost" data-place="${d.id}">${placed ? 'Hide' : 'Place'}</button>` : `<button class="btn sm ${state.credits >= d.cost ? '' : 'ghost'}" data-decor="${d.id}">🪙 ${d.cost}</button>`}</div>`;
    }).join('')}</div>
  </div>`;
  el.onclick = (e) => {
    const b = e.target.closest('[data-room],[data-decor],[data-place]');
    if (!b) return;
    if (b.dataset.room) return setRoom(b.dataset.room);
    if (b.dataset.decor) return buyDecor(DECOR.find((d) => d.id === b.dataset.decor));
    if (b.dataset.place) return toggleDecor(b.dataset.place);
  };
}
