import { state, buyPart, setCarModel, setCarColor, nextUnbuilt, dayStats, setRoom, buyDecor, toggleDecor } from '../store.js';
import { PARTS, CAR_MODELS, PAINTS, modelById, ROOMS } from '../data.js';
import { DECOR } from '../scene/decor.js';
import { today, fmtDate, esc } from '../utils.js';
import { icon } from './icons.js';

const SPECS = {
  gt: [['Layout', 'Front-mid engine, rear drive'], ['Engine', '4.0 L twin-turbo V8'], ['Body', 'Fastback coupé, 2 + 0'], ['Wheels', '20 in, 10-spoke forged']],
  suv: [['Layout', 'Front engine, all-wheel drive'], ['Engine', '3.0 L straight-six'], ['Body', 'Five-door, roof rails'], ['Wheels', '18 in, all-terrain tyres']],
  roadster: [['Layout', 'Front engine, rear drive'], ['Engine', '2.0 L inline-four'], ['Body', 'Open two-seater, chrome trim'], ['Wheels', '16 in, wire-spoke look']],
  formula: [['Layout', 'Mid engine, open wheel'], ['Engine', '1.6 L V6 hybrid'], ['Body', 'Carbon tub with halo'], ['Wheels', '18 in, slicks']],
};

export function renderGarage(el, scene) {
  const cur = state.garage.current;
  const m = modelById(cur.modelId);
  const next = nextUnbuilt();
  const claimed = state.garage.dailyClaims[today()];
  const s = dayStats(today());
  const thr = Math.round(state.settings.threshold * 100);
  el.innerHTML = `
  <header class="mast" data-rv>
    <div class="mast-top"><span class="kicker">Section vi</span><span class="kicker">${state.garage.completed.length} built · ${state.credits} credits</span></div>
    <h1 class="display" data-split>${esc(m.name)}<em>${esc(m.kind.toLowerCase())}</em></h1>
    <div class="rule double"></div>
  </header>

  <div class="garage-grid">
    <section class="spec" data-rv>
      <div class="sec-h"><h2>Build sheet</h2><button class="link" data-act="view">See it on the desk ${icon('arrowR')}</button></div>
      <div class="segs">${PARTS.map((p, i) => `<span class="${cur.parts.includes(p.id) ? 'on' : ''} ${next?.id === p.id ? 'next' : ''}" data-tt="part" data-part="${p.id}"><i>${String(i + 1).padStart(2, '0')}</i></span>`).join('')}</div>
      <p class="lede">${claimed ? 'Today’s free part is already fitted. You can still buy more with credits.' : next ? `Today: ${s.done} of ${s.total} done. Reach ${thr}% and the <b>${next.name.toLowerCase()}</b> is fitted for free.` : 'Every part is fitted.'}</p>
      <dl class="specs">${(SPECS[m.id] || []).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${cur.parts.length === 0 ? `<div class="sec-h small"><h3>Pick the next car</h3></div>
        <div class="models">${CAR_MODELS.map((x) => `<button class="model ${x.id === cur.modelId ? 'on' : ''}" data-model="${x.id}"><span class="sw" style="background:${x.color}"></span><b>${x.name}</b><small>${x.kind}</small></button>`).join('')}</div>` : ''}
      <div class="sec-h small"><h3>Paint</h3><span class="kicker">Goes on with the final part</span></div>
      <div class="swatches">${PAINTS.map((p) => `<button class="sw ${p === cur.color ? 'on' : ''}" data-paint="${p}" style="background:${p}" aria-label="Paint ${p}"></button>`).join('')}</div>
    </section>

    <section class="parts" data-rv>
      <div class="sec-h"><h2>Parts</h2><span class="kicker">${icon('coin')} ${state.credits} available</span></div>
      ${PARTS.map((p, i) => {
        const built = cur.parts.includes(p.id), afford = state.credits >= p.cost;
        return `<div class="part ${built ? 'built' : ''}">
          <span class="p-n">${String(i + 1).padStart(2, '0')}</span>
          <span class="p-ico">${icon(p.icon)}</span>
          <div class="p-main"><b>${p.name}</b><small>${p.desc}</small></div>
          <span class="leader"></span>
          ${built ? '<span class="p-state">Fitted</span>' : `<button class="btn sm ${afford ? '' : 'ghost'}" data-buy="${p.id}" ${afford ? '' : 'title="Not enough credits yet"'}>${p.cost} cr</button>`}
        </div>`;
      }).join('')}
    </section>
  </div>

  <div class="garage-grid">
    <section class="shelf-list" data-rv>
      <div class="sec-h"><h2>On the shelf</h2>${state.garage.completed.length ? `<button class="link" data-act="shelf">Look at it ${icon('arrowR')}</button>` : ''}</div>
      ${state.garage.completed.length ? state.garage.completed.slice().reverse().map((c, i) => `<div class="trophy"><span class="p-n">${String(state.garage.completed.length - i).padStart(2, '0')}</span><span class="sw" style="background:${c.color}"></span><b>${modelById(c.modelId).name}</b><span class="leader"></span><small>${fmtDate(c.doneAt, { month: 'short', day: 'numeric', year: 'numeric' })}</small></div>`).join('')
        : '<p class="quiet">Your first finished car goes on the shelf above the desk.</p>'}
    </section>
    <section class="receipt" data-rv>
      <div class="sec-h"><h2>Credits</h2><span class="kicker">${state.lifetimeCredits} earned in total</span></div>
      <div class="ledger">${state.ledger.slice(0, 14).map((l) => `<div><span>${esc(l.reason)}</span><span class="leader"></span><b class="${l.amount > 0 ? 'pos' : 'neg'}">${l.amount > 0 ? '+' : '−'}${Math.abs(l.amount)}</b></div>`).join('') || '<p class="quiet">Finish a task to earn your first credits.</p>'}</div>
    </section>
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
  <header class="mast" data-rv>
    <div class="mast-top"><span class="kicker">Section vii</span><span class="kicker">${state.credits} credits</span></div>
    <h1 class="display" data-split>Rooms<em>& the things in them</em></h1>
    <div class="rule double"></div>
  </header>
  <section class="rooms" data-rv>
    ${ROOMS.map((r, i) => `<button class="room-card ${state.settings.room === r.id ? 'on' : ''}" data-room="${r.id}">
      <div class="tones">${r.tones.map((c) => `<i style="background:${c}"></i>`).join('')}</div>
      <span class="kicker">${String(i + 1).padStart(2, '0')}${state.settings.room === r.id ? ' · You are here' : ''}</span>
      <b>${r.name}</b><small>${r.desc}</small></button>`).join('')}
  </section>
  <section class="parts" data-rv>
    <div class="sec-h"><h2>Decor</h2><span class="kicker">${icon('coin')} ${state.credits} available</span></div>
    ${DECOR.map((d) => {
      const owned = state.decor.owned.includes(d.id), placed = state.decor.placed.includes(d.id);
      return `<div class="part ${owned ? 'built' : ''}"><span class="p-ico">${icon(d.icon)}</span><div class="p-main"><b>${d.name}</b><small>${d.desc}</small></div><span class="leader"></span>
        ${owned ? `<button class="btn sm ghost" data-place="${d.id}">${placed ? 'Put away' : 'Place it'}</button>` : `<button class="btn sm ${state.credits >= d.cost ? '' : 'ghost'}" data-decor="${d.id}">${d.cost} cr</button>`}</div>`;
    }).join('')}
  </section>`;
  el.onclick = (e) => {
    const b = e.target.closest('[data-room],[data-decor],[data-place]');
    if (!b) return;
    if (b.dataset.room) return setRoom(b.dataset.room);
    if (b.dataset.decor) return buyDecor(DECOR.find((d) => d.id === b.dataset.decor));
    if (b.dataset.place) return toggleDecor(b.dataset.place);
  };
}
