// Inline original drawings. Keep the navigation legible without a font or asset server.
const strokes = {
  add: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  center: 'M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M9 12h6M12 9v6',
  close:'M6 6l12 12M6 18L18 6',
  back:'M15 5l-7 7 7 7',
  next:'M9 5l7 7-7 7',
  up:'M5 15l7-7 7 7',
  play:'M7 5l11 7-11 7z',
  pause:'M8 5v14M16 5v14',
  talk:'M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-8l-6 4v-4a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM7 10h.1m4.8 0h.1m4.8 0h.1',
  mute:'M3 3l18 18M8 4h11a3 3 0 0 1 3 3v8m-5 3h-6l-6 4v-4a3 3 0 0 1-3-3V7',
  save:'M4 3h13l4 4v13H3V3h1zm3 0v6h9V3M7 20v-7h10v7',
  check:'M4 12l5 5L20 6',
  load:'M4 13v7h16v-7M12 16V3M7 8l5-5 5 5',
  net:'M13 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM6 20v-1a7 6 0 0 1 14 0v1M5 6v6M2 9h6',
  gear:'M9 4l1-2h4l1 2 2 1 2-.5 2 3.5-1.5 1.8v4.4L21 16l-2 3.5-2-.5-2 1-1 2h-4l-1-2-2-1-2 .5L3 16l1.5-1.8V9.8L3 8l2-3.5L7 5l2-1zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z',
  ledger:'M4 3h15a2 2 0 0 1 2 2v15H6a2 2 0 0 1-2-2zM4 17h17M9 8h7M9 12h4',
  smile:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zm-13 2a5 5 0 0 0 8 0M9 9v.5M15 9v.5',
  flag:'M5 22V3c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  coin:'M21 12A9 9 0 1 1 3 12a9 9 0 0 1 18 0zM15 9h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9M12 7v10',
  activity:'M2 13h5l3-8 4 14 3-8 2 2h3',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0zM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.3 1.3M18 18l1 1M5 19l1-1M18 6l1-1',
  moon:'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11z',
  folk:'M11 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0zM1.5 19a6 5 0 0 1 12 0zM15 5a3 3 0 1 1 0 6m2 3a5 4.5 0 0 1 5 5h-5',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM9 9a3 3 0 1 1 4 3l-1 1v.5M12 17v.1',
};
export type Icon = keyof typeof strokes;
export const icon=(name:Icon,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="${strokes[name]}" stroke="currentColor" stroke-width="${name==='pause'?4:2.2}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const logo=`<svg width="51" height="50" viewBox="0 0 52 50" aria-hidden="true">
<path fill="#f7ad45" d="M51 25A25 25 0 1 1 1 25a25 25 0 1 1 50 0"/>
<circle cx="34" cy="14" r="7" fill="#fff3bb"/>
<path d="M1.4 28L15 11l8 12 6-9 20.5 19Q44 49 25 50 4 48 1.4 28" fill="#284942"/>
<path d="M7 26l8-12 6 10-5-3-2 4-1-3zm15 3 7-12 11 11-9-4-2 4-2-4z" fill="#fff6dd"/>
<path d="M4 34l15-5 6 4 11-5 13 5Q43 49 25 49 10 48 4 34Z" fill="#508772"/>
<path d="M21 48q-6-7 6-11 7-3-2-5 15 1 5 7-6 4 0 9" fill="#ffe6aa"/>
</svg>`;

export const tabs = {
  pricing: ['Day pass', `<g transform="rotate(-18 19 18)"><path fill="#eb8755" d="M3 8h32v7q-6 3 0 7v7H3v-7q6-4 0-7z"/><path fill="#ffcd69" d="M3 6h32v7q-6 3 0 7v7H3v-7q6-4 0-7z"/><path d="M26 7v2m0 4v2m0 4v2m0 4v1"/><path fill="#fffcdb" d="M15 10l2 4 5 1-4 3 1 5-4-2-4 2 1-5-3-3 4-1z"/></g>`],
  routes: ['Routes', `<path fill="#ef7a4a" d="M4 29V18L12 4l12 3-3 13-9 8z"/><path fill="#ffc775" d="M4 18l9-5 11-6-3 13-9 8z"/><path fill="#55a79a" d="M18 30l7-12 8-2 2 9-6 6z"/><path d="M12 18h.1m16 5h.1" stroke-width="4"/>`],
  climbers: ['Climbers', `<path d="M17 30q-1-12 10-12 8 0 9 12Z" fill="#f4b745"/><circle cx="26" cy="13" r="7" fill="#e9a575"/><path fill="#524035" d="M19 13q-1-9 7-9 7 0 7 9l-4-2-1-3-2 3-6 1z"/><path d="M2 32Q1 19 13 19t12 13Z" fill="#60ad99"/><circle cx="13" cy="14" r="7.2" fill="#ffe0a8"/><path d="M5 14q-1-9 8-9t8 9z" fill="#e86a44"/><path d="M4 14h17M11 22l3 4 3-4" fill="none"/>`],
  build: ['Expand', `<path fill="#ffd07c" d="M4 15h13v15H4z"/><path fill="#82b7ac" d="M17 9h9l6 6v15H17z"/><path fill="#ef7a4a" d="M2 15l8-8 8 8z"/><path d="M8 30v-7h5v7m9-14h5m-5 6h5" fill="none"/><path d="M31 2v8m-4-4h8" fill="none" stroke-width="3"/>`],
  finances: ['Finances', `<path fill="#71b383" d="M3 9h28v19H3z"/><path d="M3 15h28m-24 8h20" fill="none"/><path fill="#b7d78b" d="M3 6h28v16H3z"/><circle cx="17" cy="14" r="5" fill="#639864"/><path d="M7 14h1m17 0h1"/><ellipse cx="28" cy="27" rx="8" ry="5" fill="#e6a638"/><ellipse cx="28" cy="23.5" rx="8" ry="5" fill="#ffd758"/><path d="M27 23h2"/>`],
  log: ['Logbook', `<path d="M7 5h25v27H7Q3 32 4 28V9q0-4 3-4" fill="#cf8155"/><path fill="#fff0c8" d="M7 28h24v4H7a2 2 0 0 1 0-4z"/><path d="M6 3h26v24H6z" fill="#82b7ac"/><path d="M11 4v23M4 8h4M4 15h4M4 22h4"/><path d="M15 13h12m-12 5h9"/><path d="M24 4v6l2-2 2 2V4" fill="#f39947"/>`],
} as const;
export type Tab = keyof typeof tabs;
export function graphic(name:Tab) {
  return `<svg aria-hidden="true" width="38" height="35" viewBox="0 0 38 35" stroke="#273f39" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${tabs[name][1]}</svg>`;
}
