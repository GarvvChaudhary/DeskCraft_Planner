import { state, save, replaceState, resetAll, loadDemo, clearDemo, setLight } from '../store.js';
import { esc, today } from '../utils.js';
import { toast } from './fx.js';
import { clearPano } from '../pano.js';

export function renderSettings(el, scene) {
  const s = state.settings;
  el.innerHTML = `
  <header class="mast" data-rv>
    <div class="mast-top"><span class="kicker">Section viii</span><span class="kicker">Saved in this browser</span></div>
    <h1 class="display" data-split>Settings<em>& housekeeping</em></h1>
    <div class="rule double"></div>
  </header>
  <div class="settings">
    <section data-rv><h2>You</h2>
      <label class="field"><span>Your name</span><input id="set-name" value="${esc(s.name)}" maxlength="30" placeholder="Shown on the desk monitor"/></label>
      <label class="field"><span>Daily unlock at <b id="thr-v">${Math.round(s.threshold * 100)}%</b> of the day’s tasks</span>
        <input type="range" id="set-thr" min="30" max="100" step="5" value="${Math.round(s.threshold * 100)}"/></label>
      <div class="field"><span>Room lighting</span>
        <div class="views">${[['auto', 'Follow the clock'], ['day', 'Always day'], ['night', 'Always night']].map(([v, l]) => `<button class="${(s.light || 'auto') === v ? 'on' : ''}" data-light="${v}">${l}</button>`).join('')}</div></div>
    </section>
    <section data-rv><h2>Your data</h2>
      <p>Everything lives in this browser and nowhere else. Export a backup now and then, and import it on another device.</p>
      <div class="row wrap"><button class="btn" data-act="export">Export backup</button><label class="btn ghost">Import backup<input type="file" id="imp" accept="application/json" hidden/></label></div>
    </section>
    <section data-rv><h2>Sample history</h2>
      <p>Fill the numbers page with 60 days of made-up tasks, habits, focus and moods to see how it looks. Sample tasks are marked and can be removed.</p>
      <div class="row wrap"><button class="btn ghost" data-act="demo">Load sample history</button><button class="btn ghost" data-act="cleardemo">Remove sample tasks</button></div>
    </section>
    <section data-rv><h2>Your own 360° room</h2>
      <p>In 360° view you can load a panorama photo of your real room (2:1, the kind a phone’s panorama or photo-sphere mode makes).</p>
      <button class="btn ghost" data-act="clearpano">Remove saved 360° photo</button>
    </section>
    <section class="danger-zone" data-rv><h2>Start over</h2><p>Erases tasks, habits, the bucket list, cars and credits.</p><button class="btn danger" data-act="reset">Erase everything</button></section>
  </div>`;

  el.querySelector('#set-name').addEventListener('input', (e) => { s.name = e.target.value; save({ silent: true }); });
  el.querySelector('#set-name').addEventListener('change', () => save());
  el.querySelector('#set-thr').addEventListener('input', (e) => { s.threshold = Number(e.target.value) / 100; el.querySelector('#thr-v').textContent = e.target.value + '%'; save({ silent: true }); });
  el.querySelector('#imp').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const data = JSON.parse(await f.text()); if (data.version !== 1) throw new Error('bad'); replaceState(data); toast('Backup imported.', 'good'); }
    catch { toast('That file is not a DeskCraft backup.', 'warn'); }
  });
  el.onclick = async (e) => {
    const lb = e.target.closest('[data-light]'); if (lb) return setLight(lb.dataset.light);
    const b = e.target.closest('[data-act]'); if (!b) return;
    switch (b.dataset.act) {
      case 'export': {
        const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
        const a = Object.assign(document.createElement('a'), { href: url, download: `deskcraft-backup-${today()}.json` }); a.click(); URL.revokeObjectURL(url); break;
      }
      case 'demo': loadDemo(); break;
      case 'cleardemo': clearDemo(); toast('Sample tasks removed.'); break;
      case 'clearpano': await clearPano(); scene.setPanorama(null); toast('360° photo removed.'); break;
      case 'reset': if (confirm('Erase all tasks, habits, bucket list, cars and credits? This cannot be undone.')) resetAll(); break;
    }
  };
}
