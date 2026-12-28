import { ymd, addDays, uid, parseYmd, today, lastNDays } from './utils.js';
import { PARTS, CAR_MODELS, QUADRANTS, BIG3_BONUS, HABIT_PTS, BUCKET_PTS, FOCUS_PTS_PER_25, partById } from './data.js';

const KEY = 'deskcraft.v1';
export const bus = new EventTarget();
export const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));
export const on = (type, fn) => bus.addEventListener(type, (e) => fn(e.detail));

function fresh() {
  return {
    version: 1,
    settings: { name: '', threshold: 0.5, room: 'work', light: 'auto' },
    credits: 0,
    lifetimeCredits: 0,
    ledger: [],
    tasks: [],
    templates: [],
    habits: [],
    journal: {},
    focus: {},
    bucket: [],
    garage: { current: { modelId: 'gt', parts: [], color: '#d7263d' }, completed: [], dailyClaims: {} },
    decor: { owned: [], placed: [] },
    // daily trackers (water in glasses, sleep in hours, reading in pages)
    trackers: { water: {}, sleep: {}, reading: {}, goals: { water: 8, sleep: 8, reading: 20 }, awarded: {} },
    abstain: [],   // "days without" counters: { id, name, since, best }
    lines: {},     // one line a day: { 'YYYY-MM-DD': text }
    years: {},     // { 2027: { vision, goals: [{ id, title, area, progress }] } }
  };
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.version === 1) {
      const f = fresh();
      return { ...f, ...s, settings: { ...f.settings, ...s.settings }, garage: { ...f.garage, ...s.garage }, decor: { ...f.decor, ...s.decor },
        trackers: { ...f.trackers, ...s.trackers, goals: { ...f.trackers.goals, ...s.trackers?.goals } } };
    }
  } catch { /* corrupted: start fresh */ }
  const s = fresh();
  seed(s);
  return s;
}

export let state = load();

let saveTimer;
/** Persist and notify. `silent` skips the UI re-render (used while typing). */
export function save({ silent = false } = {}) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(state)), 120);
  if (!silent) emit('change');
}

export function replaceState(next) {
  const f = fresh();
  state = { ...f, ...next, settings: { ...f.settings, ...next.settings }, garage: { ...f.garage, ...next.garage } };
  save();
  emit('reload');
}
export function resetAll() { const s = fresh(); seed(s); replaceState(s); }

/* ---------------- credits ---------------- */
export function addCredits(amount, reason) {
  if (!amount) return;
  state.credits += amount;
  if (amount > 0) state.lifetimeCredits += amount;
  state.ledger.unshift({ at: Date.now(), amount, reason });
  if (state.ledger.length > 300) state.ledger.length = 300;
  emit('credits', { amount, reason });
}

/* ---------------- tasks ---------------- */
export const tasksOn = (date) => state.tasks.filter((t) => t.date === date);
export function dayStats(date) {
  const ts = tasksOn(date);
  const done = ts.filter((t) => t.done).length;
  return { total: ts.length, done, ratio: ts.length ? done / ts.length : 0 };
}
export const dayHit = (date) => { const s = dayStats(date); return s.total > 0 && s.ratio >= state.settings.threshold; };
export const taskPoints = (t) => QUADRANTS[t.quadrant || 'q2'].pts + (t.big3 ? BIG3_BONUS : 0);

export function addTask(data) {
  const t = { id: uid(), title: data.title.trim(), date: data.date || today(), category: data.category || 'work', quadrant: data.quadrant || 'q2',
    start: data.start || '', duration: Number(data.duration) || 30, big3: !!data.big3, done: false, doneAt: null, earned: 0,
    templateId: data.templateId || null, createdAt: Date.now() };
  if (t.big3 && tasksOn(t.date).filter((x) => x.big3).length >= 3) t.big3 = false;
  state.tasks.push(t);
  return t;
}

export function addTaskWithRepeat(data) {
  if (data.repeat && data.repeat !== 'none') {
    const tpl = { id: uid(), title: data.title.trim(), category: data.category, quadrant: data.quadrant, start: data.start, duration: Number(data.duration) || 30,
      rule: data.repeat, weekday: parseYmd(data.date).getDay(), startDate: data.date, skipped: [] };
    state.templates.push(tpl);
    addTask({ ...data, templateId: tpl.id });
  } else addTask(data);
  save();
}

const ruleApplies = (tpl, date) => {
  if (date < tpl.startDate) return false;
  const wd = parseYmd(date).getDay();
  if (tpl.rule === 'daily') return true;
  if (tpl.rule === 'weekdays') return wd >= 1 && wd <= 5;
  if (tpl.rule === 'weekly') return wd === tpl.weekday;
  return false;
};
/** Materialise recurring tasks for a date (only up to two weeks ahead). */
export function ensureRecurring(date) {
  if (date > addDays(today(), 14)) return;
  let added = false;
  for (const tpl of state.templates) {
    if (!ruleApplies(tpl, date) || tpl.skipped.includes(date)) continue;
    if (state.tasks.some((t) => t.templateId === tpl.id && t.date === date)) continue;
    addTask({ ...tpl, date, templateId: tpl.id, big3: false });
    added = true;
  }
  if (added) save({ silent: true });
}

export function toggleTask(id) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  if (!t.done) {
    t.done = true; t.doneAt = Date.now(); t.earned = taskPoints(t);
    addCredits(t.earned, `Task: ${t.title}`);
  } else {
    t.done = false; t.doneAt = null;
    addCredits(-t.earned, `Undo: ${t.title}`); t.earned = 0;
  }
  checkDailyBuild(t.date);
  save();
}

export function updateTask(id, patch) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  if (patch.big3 && !t.big3 && tasksOn(t.date).filter((x) => x.big3).length >= 3) { emit('toast', { text: 'Big 3 is full — keep it to three priorities.', kind: 'warn' }); return; }
  Object.assign(t, patch);
  save();
}

export function deleteTask(id, { stopRepeat = false } = {}) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  if (t.done) addCredits(-t.earned, `Removed: ${t.title}`);
  if (t.templateId) {
    const tpl = state.templates.find((x) => x.id === t.templateId);
    if (tpl) { if (stopRepeat) state.templates = state.templates.filter((x) => x !== tpl); else tpl.skipped.push(t.date); }
  }
  state.tasks = state.tasks.filter((x) => x !== t);
  save();
}

export function moveTask(id, date) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  if (t.templateId) { const tpl = state.templates.find((x) => x.id === t.templateId); tpl?.skipped.push(t.date); t.templateId = null; }
  t.date = date; t.big3 = false;
  save();
}

export function rollOver(fromDate, toDate) {
  const open = tasksOn(fromDate).filter((t) => !t.done);
  open.forEach((t) => moveTask(t.id, toDate));
  return open.length;
}

/* ---------------- car builder ---------------- */
export const currentCar = () => state.garage.current;
export const nextUnbuilt = () => PARTS.find((p) => !state.garage.current.parts.includes(p.id));

/** Daily mode: hit the threshold on *today's* plan → one free part. */
export function checkDailyBuild(date) {
  if (date !== today()) return;
  const g = state.garage;
  if (g.dailyClaims[date] || !dayHit(date)) return;
  const part = nextUnbuilt();
  if (!part) return;
  g.dailyClaims[date] = part.id;
  buildPart(part.id, 'daily');
}

/** Lego mode: spend credits on any unbuilt part. */
export function buyPart(partId) {
  const p = partById(partId);
  if (!p || state.garage.current.parts.includes(partId)) return false;
  if (state.credits < p.cost) { emit('toast', { text: `Need ${p.cost - state.credits} more credits for ${p.name}.`, kind: 'warn' }); return false; }
  addCredits(-p.cost, `Bought part: ${p.name}`);
  buildPart(partId, 'bought');
  save();
  return true;
}

function buildPart(partId, how) {
  const g = state.garage;
  g.current.parts.push(partId);
  emit('part-built', { partId, how });
  if (g.current.parts.length === PARTS.length) {
    setTimeout(() => completeCar(), 2600); // let the last part animate in first
  }
}

function completeCar() {
  const g = state.garage;
  const done = { id: uid(), modelId: g.current.modelId, color: g.current.color, doneAt: today() };
  g.completed.push(done);
  const idx = CAR_MODELS.findIndex((m) => m.id === g.current.modelId);
  const next = CAR_MODELS[(idx + 1) % CAR_MODELS.length];
  g.current = { modelId: next.id, parts: [], color: next.color };
  addCredits(50, `Car complete bonus`);
  save();
  emit('car-complete', done);
}

export function setCarModel(modelId) {
  const g = state.garage;
  if (g.current.parts.length) return;
  const m = CAR_MODELS.find((x) => x.id === modelId);
  g.current.modelId = modelId; g.current.color = m.color;
  save(); emit('car-reset');
}
export function setCarColor(hex) { state.garage.current.color = hex; save(); emit('car-reset'); }

/* ---------------- habits ---------------- */
export function addHabit(name, icon) {
  state.habits.push({ id: uid(), name: name.trim(), icon: icon || '✅', log: {}, freezes: 0, awarded: [], created: today() });
  save();
}
export function deleteHabit(id) { state.habits = state.habits.filter((h) => h.id !== id); save(); }
export function habitStreak(h, end = today()) {
  let d = end; if (!h.log[d]) d = addDays(d, -1);
  let n = 0; while (h.log[d]) { n++; d = addDays(d, -1); }
  return n;
}
export function habitBest(h) {
  const days = Object.keys(h.log).sort();
  let best = 0, run = 0, prev = null;
  for (const d of days) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}
export function toggleHabit(id, date = today()) {
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  if (h.log[date]) {
    if (h.log[date] === true) addCredits(-HABIT_PTS, `Undo habit: ${h.name}`);
    delete h.log[date];
  } else {
    h.log[date] = true;
    addCredits(HABIT_PTS, `Habit: ${h.name}`);
    const s = habitStreak(h);
    if (s > 0 && s % 7 === 0 && !h.awarded.includes(s)) {
      h.awarded.push(s); h.freezes++;
      emit("toast", { text: `${h.name}: ${s}-day streak. You earned a streak freeze.`, kind: "good" });
    }
  }
  save();
}
/** Streak freeze: bridge a single missed day so one slip doesn't wipe a streak. */
export function useFreeze(id, date) {
  const h = state.habits.find((x) => x.id === id);
  if (!h || h.freezes < 1 || h.log[date]) return;
  h.freezes--; h.log[date] = 'freeze';
  save();
}

/* ---------------- planner streak ---------------- */
export function plannerStreak() {
  let d = today(); if (!dayHit(d)) d = addDays(d, -1);
  let n = 0; while (dayHit(d)) { n++; d = addDays(d, -1); }
  return n;
}

/* ---------------- journal & focus ---------------- */
export function setJournal(date, patch) { state.journal[date] = { ...(state.journal[date] || {}), ...patch }; save({ silent: true }); }
export function logFocus(minutes, taskTitle) {
  const d = today();
  state.focus[d] = (state.focus[d] || 0) + minutes;
  addCredits(Math.round((minutes / 25) * FOCUS_PTS_PER_25), `Focus ${minutes}m${taskTitle ? ': ' + taskTitle : ''}`);
  save();
}

/* ---------------- bucket list ---------------- */
export function addBucket(d) {
  state.bucket.unshift({ id: uid(), title: d.title.trim(), category: d.category || 'Experiences', target: d.target || '', notes: d.notes || '',
    steps: [], done: false, doneAt: null, created: today() });
  save();
}
export const bucketItem = (id) => state.bucket.find((b) => b.id === id);
export function addBucketStep(id, text) { const b = bucketItem(id); if (!b || !text.trim()) return; b.steps.push({ id: uid(), text: text.trim(), done: false }); save(); }
export function toggleBucketStep(id, sid) { const s = bucketItem(id)?.steps.find((x) => x.id === sid); if (s) { s.done = !s.done; save(); } }
export function deleteBucketStep(id, sid) { const b = bucketItem(id); if (b) { b.steps = b.steps.filter((x) => x.id !== sid); save(); } }
export function toggleBucket(id) {
  const b = bucketItem(id); if (!b) return;
  b.done = !b.done; b.doneAt = b.done ? today() : null;
  addCredits(b.done ? BUCKET_PTS : -BUCKET_PTS, `${b.done ? 'Bucket list achieved' : 'Undo bucket'}: ${b.title}`);
  save();
  if (b.done) emit('celebrate', { text: `Bucket list achieved: ${b.title}` });
}
export function updateBucket(id, patch) { const b = bucketItem(id); if (b) { Object.assign(b, patch); save({ silent: true }); } }
export function deleteBucket(id) { state.bucket = state.bucket.filter((b) => b.id !== id); save(); }

/* ---------------- decor & rooms ---------------- */
export function setRoom(id) { state.settings.room = id; save(); emit('room'); }
export function setLight(mode) { state.settings.light = mode; save({ silent: true }); emit('room'); }
export function buyDecor(item) {
  if (state.decor.owned.includes(item.id)) return;
  if (state.credits < item.cost) { emit('toast', { text: `Need ${item.cost - state.credits} more credits.`, kind: 'warn' }); return; }
  addCredits(-item.cost, `Decor: ${item.name}`);
  state.decor.owned.push(item.id); state.decor.placed.push(item.id);
  save(); emit('decor');
}
export function toggleDecor(id) {
  const p = state.decor.placed;
  state.decor.placed = p.includes(id) ? p.filter((x) => x !== id) : [...p, id];
  save(); emit('decor');
}

/* ---------------- seed & demo ---------------- */
function seed(s) {
  const d = today();
  const mk = (title, category, quadrant, start, duration, big3 = false) => ({ id: uid(), title, date: d, category, quadrant, start, duration, big3, done: false, doneAt: null, earned: 0, templateId: null, createdAt: Date.now() });
  s.tasks.push(
    mk('Deep work: most important project', 'work', 'q2', '09:00', 90, true),
    mk('Reply to urgent emails', 'work', 'q1', '11:00', 30),
    mk('30-minute workout', 'health', 'q2', '18:00', 30, true),
    mk("Plan tomorrow's Big 3", 'personal', 'q2', '21:00', 10, true),
    mk('Read 20 pages', 'study', 'q4', '', 20),
    mk('Pick up groceries', 'errands', 'q3', '17:00', 30),
  );
  s.habits.push(
    { id: uid(), name: 'Drink 2L water', icon: '💧', log: {}, freezes: 0, awarded: [], created: d },
    { id: uid(), name: 'Read', icon: '📚', log: {}, freezes: 0, awarded: [], created: d },
    { id: uid(), name: 'Move 30 min', icon: '🏃', log: {}, freezes: 0, awarded: [], created: d },
  );
  s.bucket.push(
    { id: uid(), title: 'See the Northern Lights', category: 'Travel', target: '2027', notes: 'Norway or Iceland, winter trip.', steps: [
      { id: uid(), text: 'Pick destination & month', done: false }, { id: uid(), text: 'Save travel fund', done: false }, { id: uid(), text: 'Book flights', done: false }],
      done: false, doneAt: null, created: d },
    { id: uid(), title: 'Learn to play guitar', category: 'Skills', target: '', notes: '', steps: [
      { id: uid(), text: 'Buy a guitar', done: true }, { id: uid(), text: 'Learn 5 chords', done: false }, { id: uid(), text: 'Play one full song', done: false }],
      done: false, doneAt: null, created: d },
  );
}

/** Fills the last 60 days with sample history so the statistics have something to show. */
export function loadDemo() {
  const cats = ['work', 'work', 'health', 'study', 'personal', 'home', 'social', 'creative', 'errands'];
  const qs = ['q1', 'q2', 'q2', 'q3', 'q4'];
  const titles = ['Write report', 'Team sync', 'Gym session', 'Study chapter', 'Call family', 'Clean desk', 'Sketch ideas', 'Pay bills', 'Code review', 'Meal prep'];
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  for (const d of lastNDays(60, addDays(today(), -1))) {
    if (tasksOn(d).length) continue;
    const n = 3 + Math.floor(Math.random() * 5);
    const wd = parseYmd(d).getDay();
    const rate = wd === 0 || wd === 6 ? 0.45 : 0.72;
    for (let i = 0; i < n; i++) {
      const done = Math.random() < rate;
      const hour = rnd([8, 9, 9, 10, 10, 11, 13, 14, 15, 16, 17, 19, 21]);
      const at = parseYmd(d); at.setHours(hour, Math.floor(Math.random() * 60));
      state.tasks.push({ id: uid(), title: rnd(titles), date: d, category: rnd(cats), quadrant: rnd(qs), start: '', duration: 30, big3: i < 2,
        done, doneAt: done ? at.getTime() : null, earned: 0, templateId: null, createdAt: at.getTime(), demo: true });
    }
    for (const h of state.habits) if (Math.random() < 0.7) h.log[d] = true;
    if (Math.random() < 0.6) state.focus[d] = (state.focus[d] || 0) + rnd([25, 50, 50, 75, 100]);
    if (Math.random() < 0.7) state.journal[d] = { ...(state.journal[d] || {}), mood: 2 + Math.floor(Math.random() * 3) };
    const tr = state.trackers;
    if (tr.water[d] == null) tr.water[d] = 3 + Math.floor(Math.random() * 7);
    if (tr.sleep[d] == null) tr.sleep[d] = 5.5 + Math.floor(Math.random() * 7) / 2;
    if (tr.reading[d] == null && Math.random() < 0.7) tr.reading[d] = 5 * Math.floor(Math.random() * 7);
  }
  save();
  emit('toast', { text: 'Loaded 60 days of sample history (marked as demo).', kind: 'good' });
}
/* ---------------- daily trackers ---------------- */
export const TRACKER_PTS = 5;
export function bumpTracker(kind, date, delta) {
  const t = state.trackers[kind];
  const v = Math.max(0, Math.round(((t[date] || 0) + delta) * 2) / 2);
  if (v) t[date] = v; else delete t[date];
  // reaching the daily goal pays out once per day
  const key = `${kind}:${date}`, goal = state.trackers.goals[kind];
  if (v >= goal && !state.trackers.awarded[key] && date === today()) {
    state.trackers.awarded[key] = true;
    addCredits(TRACKER_PTS, `${kind[0].toUpperCase() + kind.slice(1)} goal reached`);
    emit('toast', { text: `${{ water: 'Hydrated', sleep: 'Well rested', reading: 'Pages done' }[kind]}: daily goal reached. +${TRACKER_PTS} credits.`, kind: 'good' });
  }
  save();
}
export function setTrackerGoal(kind, v) { state.trackers.goals[kind] = Math.max(0.5, Number(v) || 1); save(); }

export function addAbstain(name) { if (!name.trim()) return; state.abstain.push({ id: uid(), name: name.trim(), since: today(), best: 0 }); save(); }
export const abstainDays = (a) => Math.max(0, Math.round((parseYmd(today()) - parseYmd(a.since)) / 864e5));
export function slipAbstain(id) {
  const a = state.abstain.find((x) => x.id === id); if (!a) return;
  a.best = Math.max(a.best, abstainDays(a)); a.since = today(); save();
}
export function deleteAbstain(id) { state.abstain = state.abstain.filter((x) => x.id !== id); save(); }

export function setLine(date, text) { if (text.trim()) state.lines[date] = text.slice(0, 200); else delete state.lines[date]; save({ silent: true }); }

/* ---------------- the year ahead ---------------- */
export const yearData = (y) => (state.years[y] ||= { vision: '', goals: [] });
export function setVision(y, text) { yearData(y).vision = text; save({ silent: true }); }
export function addYearGoal(y, title, area) { if (!title.trim()) return; yearData(y).goals.push({ id: uid(), title: title.trim(), area, progress: 0 }); save(); }
export function setGoalProgress(y, id, p) {
  const g = yearData(y).goals.find((x) => x.id === id); if (!g) return;
  const was = g.progress; g.progress = Math.max(0, Math.min(100, Math.round(p)));
  if (was < 100 && g.progress === 100) { addCredits(BUCKET_PTS, `Year goal: ${g.title}`); emit('celebrate', { text: `Goal reached: ${g.title}` }); }
  save();
}
export function deleteYearGoal(y, id) { const d = yearData(y); d.goals = d.goals.filter((x) => x.id !== id); save(); }

export function clearDemo() { state.tasks = state.tasks.filter((t) => !t.demo); save(); }
export { ymd };
