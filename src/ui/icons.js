// Hand-drawn style line icons (1.5px stroke, round caps). currentColor only.
const P = {
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  star: '<path d="M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.8 6.9 19.5l1-5.7-4.1-4 5.7-.8z"/>',
  later: '<path d="M4 12h12M12 7l5 5-5 5M20 5v14"/>',
  chevL: '<path d="M15 5l-7 7 7 7"/>',
  chevR: '<path d="M9 5l7 7-7 7"/>',
  chevD: '<path d="M6 9l6 6 6-6"/>',
  arrowR: '<path d="M4 12h15M14 6l6 6-6 6"/>',
  arrowL: '<path d="M20 12H5M10 6l-6 6 6 6"/>',
  repeat: '<path d="M17 3l3 3-3 3"/><path d="M4 12V9a3 3 0 013-3h13"/><path d="M7 21l-3-3 3-3"/><path d="M20 12v3a3 3 0 01-3 3H4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5L12 6l2.5-1.5M9.5 19.5L12 18l2.5 1.5"/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M9.5 9.5c0-1 1-1.6 2.5-1.6s2.5.7 2.5 1.7c0 2.4-5 1.4-5 3.8 0 1 1 1.7 2.5 1.7s2.5-.6 2.5-1.6"/>',
  flame: '<path d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.6 3.2-5.4 3.6-9.4 2.4 1.6 3.4 3.8 3.4 5.6.8-.6 1.4-1.6 1.6-2.8 1.9 1.6 3.4 4 3.4 6.6 0 3.2-2.4 5.6-6 5.6z"/>',
  car: '<path d="M3 15.5v-2.8l2.2-4.4a2 2 0 011.8-1.1h8.6a2 2 0 011.6.8l3 4v3.5a1 1 0 01-1 1H4a1 1 0 01-1-1z"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/><path d="M5 12h15"/>',
  room: '<path d="M3 20h18M5 20V9l7-5 7 5v11"/><path d="M9 20v-6h6v6"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r=".6"/><circle cx="4.5" cy="12" r=".6"/><circle cx="4.5" cy="18" r=".6"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14"/>',
  reset: '<path d="M4.5 12a7.5 7.5 0 102.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9"/>',
  camera: '<path d="M4 8h3l1.6-2.2h6.8L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17"/>',
  rotate: '<path d="M20 12a8 8 0 11-2.4-5.7"/><path d="M20 4v5h-5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  moon: '<path d="M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z"/>',
  auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17" /><path d="M12 3.5a8.5 8.5 0 010 17z" fill="currentColor" stroke="none"/>',
  // parts
  chassis: '<rect x="3" y="9" width="18" height="6" rx="1"/><path d="M7 9v6M12 9v6M17 9v6"/>',
  wheels: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M12 3.5V9M12 15v5.5M3.5 12H9M15 12h5.5"/>',
  engine: '<path d="M4 10h3l2-3h6v3h3l2 2v5h-2v2H8l-2-2H4z"/><path d="M10 7V5h4v2"/>',
  interior: '<path d="M8 20l-1-9a3 3 0 016 0l.5 4H18l1 5z"/><path d="M8 4.5h3"/>',
  body: '<path d="M2.5 15l1.8-3.5L9 10l3-3h4.5l4 4.5.5 3.5"/><path d="M2.5 15h19"/><circle cx="7" cy="16.5" r="1.5"/><circle cx="17" cy="16.5" r="1.5"/>',
  cabin: '<path d="M4 16l3-8h10l3 8z"/><path d="M12 8v8M7.5 12h9"/>',
  lights: '<path d="M14 6a6 6 0 010 12z"/><path d="M3 8h7M3 12h7M3 16h7"/>',
  aero: '<path d="M3 9h18l-2 3H5z"/><path d="M8 12v5M16 12v5"/>',
  paint: '<path d="M14.5 4.5l5 5-8.5 8.5H6v-5z"/><path d="M12 7l5 5"/><path d="M4 21h4"/>',
  // decor
  globeD: '<circle cx="12" cy="10" r="6"/><path d="M12 16v4M8 20h8"/><path d="M6 10h12"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4"/><path d="M12 13v4M9 20h6"/>',
  plant: '<path d="M12 21v-9"/><path d="M12 12C12 7 8 5 4.5 5c0 4 3 7 7.5 7zM12 14c0-4 3-6 7-6 0 3.5-2.8 6-7 6z"/><path d="M8 21h8"/>',
  poster: '<rect x="5" y="3.5" width="14" height="17" rx="1"/><path d="M8 15l3-4 2.5 3 1.5-2 2 3"/>',
  neon: '<path d="M4 15c2-6 4-6 6 0s4 6 6 0 3-4 4-3"/>',
  speaker: '<rect x="6" y="3.5" width="12" height="17" rx="2"/><circle cx="12" cy="14" r="3"/><circle cx="12" cy="7.5" r="1"/>',
};

export const icon = (name, cls = '') =>
  `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.plus}</svg>`;

/** A small side-on car silhouette used on "the road". */
export const carSilhouette = `<svg viewBox="0 0 64 24" class="road-car" aria-hidden="true">
  <path d="M3 17.5c0-2.2.8-3.6 3-4.2l9-2.6 7.5-5.2c1.4-.9 2.6-1.3 4.4-1.3h10.4c2 0 3.4.6 4.8 1.9l5.2 4.8 8 1.8c2.6.6 3.7 2 3.7 4.3v.8c0 .8-.6 1.4-1.4 1.4H4.4c-.8 0-1.4-.6-1.4-1.4z" fill="currentColor"/>
  <path d="M24 10.4l5.6-4.2h7.6v4.6zM39.4 6.2h1.4c1.3 0 2.2.4 3.2 1.3l3.3 3.3h-7.9z" fill="var(--paper)" opacity=".85"/>
  <circle cx="15" cy="19" r="4.6" fill="var(--ink)"/><circle cx="15" cy="19" r="1.8" fill="var(--paper-2)"/>
  <circle cx="49" cy="19" r="4.6" fill="var(--ink)"/><circle cx="49" cy="19" r="1.8" fill="var(--paper-2)"/>
</svg>`;
