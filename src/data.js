// Static definitions shared by the UI and the 3D scene.

// Categorical colors, validated on the paper surface (#f3efe7); fixed order, never cycled.
export const CATEGORIES = [
  { id: 'work', name: 'Work', color: '#2d5da8' },
  { id: 'personal', name: 'Personal', color: '#d1462f' },
  { id: 'health', name: 'Health', color: '#078a70' },
  { id: 'study', name: 'Study', color: '#a97a0c' },
  { id: 'social', name: 'Social', color: '#8e4a8c' },
  { id: 'home', name: 'Home', color: '#4f8a1f' },
  { id: 'creative', name: 'Creative', color: '#d9688f' },
  { id: 'errands', name: 'Errands', color: '#6b4fc4' },
];
export const catById = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];

// Eisenhower matrix. Important-but-not-urgent pays best: it's the work that
// gets neglected but drives long-term progress.
export const QUADRANTS = {
  q1: { id: 'q1', label: 'Do now', sub: 'Urgent · Important', pts: 15 },
  q2: { id: 'q2', label: 'Schedule', sub: 'Important · Not urgent', pts: 20 },
  q3: { id: 'q3', label: 'Delegate', sub: 'Urgent · Not important', pts: 8 },
  q4: { id: 'q4', label: 'Later', sub: 'Not urgent · Not important', pts: 5 },
};
export const BIG3_BONUS = 5;
export const HABIT_PTS = 5;
export const BUCKET_PTS = 100;
export const FOCUS_PTS_PER_25 = 10;

// Car build sequence. Daily unlocks build the next part in order; with
// credits ("Lego mode") any part can be bought in any order.
export const PARTS = [
  { id: 'chassis', name: 'Chassis', cost: 40, icon: 'chassis', desc: 'The frame everything bolts onto.' },
  { id: 'wheels', name: 'Wheels & Tyres', cost: 50, icon: 'wheels', desc: 'Four rims, rubber and axles.' },
  { id: 'engine', name: 'Engine', cost: 70, icon: 'engine', desc: 'Block, intake and exhausts.' },
  { id: 'interior', name: 'Interior', cost: 40, icon: 'interior', desc: 'Seats and steering wheel.' },
  { id: 'body', name: 'Body Shell', cost: 80, icon: 'body', desc: 'The panels — in primer for now.' },
  { id: 'cabin', name: 'Cabin & Glass', cost: 60, icon: 'cabin', desc: 'Roof, windscreen and glass.' },
  { id: 'lights', name: 'Lights', cost: 30, icon: 'lights', desc: 'Headlights and tail-lights.' },
  { id: 'aero', name: 'Aero Kit', cost: 50, icon: 'aero', desc: 'Spoiler, wings or roof rails.' },
  { id: 'paint', name: 'Paint & Finish', cost: 60, icon: 'paint', desc: 'Final colour, clear-coat and stripes.' },
];
export const partById = (id) => PARTS.find((p) => p.id === id);

export const CAR_MODELS = [
  { id: 'gt', name: 'Vortex GT', kind: 'Grand tourer coupé', color: '#d7263d' },
  { id: 'suv', name: 'Trailhawk', kind: 'Off-road SUV', color: '#2e7d5b' },
  { id: 'roadster', name: 'Corsa 60', kind: 'Classic roadster', color: '#2f6fd6' },
  { id: 'formula', name: 'Apex F', kind: 'Open-wheel racer', color: '#ff7a00' },
];
export const modelById = (id) => CAR_MODELS.find((m) => m.id === id) || CAR_MODELS[0];
export const PAINTS = ['#d7263d', '#ff7a00', '#f2c14e', '#2e7d5b', '#2f6fd6', '#6a4ce2', '#111318', '#e8e8ea', '#8c96a3'];

export const ROOMS = [
  { id: 'work', name: 'Productive Workspace', desc: 'Oak slats, a big window, books and one ultrawide.', icon: 'room', tones: ['#b98f66', '#ece7de', '#2b2a28', '#5b544b'] },
  { id: 'gaming', name: 'Gaming Battlestation', desc: 'Triple monitors, RGB everything, glass-panel PC.', icon: 'room', tones: ['#ff2bd6', '#7a5cff', '#141518', '#2a2b31'] },
  { id: 'zen', name: 'Minimal Zen Studio', desc: 'Pale ash, shoji light, an olive tree and quiet.', icon: 'room', tones: ['#e2cfb2', '#e6dfd2', '#75825a', '#b06a45'] },
];

export const BUCKET_CATS = ['Travel', 'Adventure', 'Skills', 'Career', 'Health', 'Experiences', 'Creative', 'Personal'];
export const MOODS = ['Rough', 'Meh', 'Okay', 'Good', 'Great'];
