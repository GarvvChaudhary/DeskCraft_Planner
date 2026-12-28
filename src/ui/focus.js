import { logFocus, state } from '../store.js';
import { beep, toast } from './fx.js';
import { pad } from '../utils.js';

// Pomodoro-style focus timer. Lives outside the panel so it keeps running
// while you switch tabs.
export const focus = { running: false, phase: 'focus', total: 25 * 60, remaining: 25 * 60, taskId: '', length: 25 };
let timer = null;

const fmt = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
function paint() {
  const t = fmt(focus.remaining);
  const el = document.getElementById('focus-time'); if (el) el.textContent = t;
  const ph = document.getElementById('focus-phase'); if (ph) ph.textContent = focus.phase === 'focus' ? 'Focus' : 'Break';
  const btn = document.getElementById('focus-toggle'); if (btn) btn.textContent = focus.running ? 'Pause' : focus.remaining < focus.total ? 'Resume' : 'Start';
  const arc = document.getElementById('focus-arc'); if (arc) arc.style.strokeDashoffset = String(focus.remaining / focus.total);
  document.querySelector('.dial')?.classList.toggle('running', focus.running);
  const pill = document.getElementById('hdr-focus');
  if (pill) { pill.hidden = !focus.running; pill.innerHTML = `<b>${focus.phase === 'focus' ? 'Focus' : 'Break'}</b>${t}`; }
  document.title = focus.running ? `${t} · DeskCraft` : 'DeskCraft Planner';
}

export function setLength(min) { if (focus.running) return; focus.length = min; focus.phase = 'focus'; focus.total = focus.remaining = min * 60; paint(); }
export function toggle() {
  focus.running = !focus.running;
  clearInterval(timer);
  if (focus.running) timer = setInterval(tick, 1000);
  paint();
}
export function reset() { focus.running = false; clearInterval(timer); focus.phase = 'focus'; focus.total = focus.remaining = focus.length * 60; paint(); }

function tick() {
  focus.remaining--;
  if (focus.remaining <= 0) {
    beep();
    if (focus.phase === 'focus') {
      const t = state.tasks.find((x) => x.id === focus.taskId);
      logFocus(focus.length, t?.title);
      toast(`Focus session done — ${focus.length} min logged. Take a break!`, 'good');
      notify('Focus session complete', 'Time for a short break.');
      focus.phase = 'break'; focus.total = focus.remaining = (focus.length >= 50 ? 10 : 5) * 60;
    } else {
      toast('Break over — ready for another round?');
      notify('Break over', 'Ready for another focus round?');
      focus.running = false; clearInterval(timer);
      focus.phase = 'focus'; focus.total = focus.remaining = focus.length * 60;
    }
  }
  paint();
}
function notify(title, body) {
  if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(title, { body });
}
export { paint as paintFocus };
