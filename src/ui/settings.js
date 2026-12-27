import { state, save, replaceState, resetAll, loadDemo, clearDemo } from '../store.js';
import { esc, today } from '../utils.js';
import { toast } from './fx.js';
import { clearPano } from '../pano.js';

export function renderSettings(el, scene) {
  const s = state.settings;
  el.innerHTML = `
  <div class="panel-h"><h2>Settings</h2></div>
  <div class="card">
    <label class="stack">Your name<input id="set-name" value="${esc(s.name)}" maxlength="30" placeholder="Shown on your desk monitor"/></label>
    <label class="stack">Daily unlock target: <b id="thr-v">${Math.round(s.threshold * 100)}%</b> of the day's tasks
      <input type="range" id="set-thr" min="30" max="100" step="5" value="${Math.round(s.threshold * 100)}"/></label>
    <small class="muted">Reach this share of the day’s tasks and the next car part is built for free.</small>
  </div>
  <div class="card"><h3>Your data</h3>
    <p class="muted">Everything is stored in this browser only. Export a backup now and then.</p>
    <div class="row wrap"><button class="btn" data-act="export">Export backup</button><label class="btn ghost">Import backup<input type="file" id="imp" accept="application/json" hidden/></label></div>
  </div>
  <div class="card"><h3>Demo</h3>
    <p class="muted">See the statistics come alive with 60 days of sample history (tasks, habits, focus, mood). Demo tasks are marked and can be removed.</p>
    <div class="row wrap"><button class="btn ghost" data-act="demo">Load sample history</button><button class="btn ghost" data-act="cleardemo">Remove sample tasks</button></div>
  </div>
  <div class="card"><h3>360° room photo</h3><p class="muted">In 360° view you can upload an equirectangular (2:1) panorama of your real room. Most phone cameras can shoot one in “Panorama/Photo Sphere” mode.</p>
    <button class="btn ghost" data-act="clearpano">Remove saved 360° photo</button></div>
  <div class="card danger-zone"><h3>Reset</h3><button class="btn danger" data-act="reset">Erase everything</button></div>`;

  el.querySelector('#set-name').addEventListener('input', (e) => { s.name = e.target.value; save({ silent: true }); });
  el.querySelector('#set-name').addEventListener('change', () => save());
  el.querySelector('#set-thr').addEventListener('input', (e) => { s.threshold = Number(e.target.value) / 100; el.querySelector('#thr-v').textContent = e.target.value + '%'; save({ silent: true }); });
  el.querySelector('#imp').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const data = JSON.parse(await f.text()); if (data.version !== 1) throw new Error('bad'); replaceState(data); toast('Backup imported.', 'good'); }
    catch { toast('That file is not a DeskCraft backup.', 'warn'); }
  });
  el.onclick = async (e) => {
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
