const PATHS = {
  link: '<path d="M10 14a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-.9.9"/><path d="M14 10a5 5 0 0 0-7.1 0l-2 2a5 5 0 0 0 7.1 7.1l.9-.9"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="m11 18-6-6 6-6"/>',
  arrowUpRight: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
  chevronLeft: '<path d="m14 6-6 6 6 6"/>',
  chevronRight: '<path d="m10 6 6 6-6 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.9-3M4 5v4h4"/><path d="M4 13a8 8 0 0 0 14.9 3M20 19v-4h-4"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  share: '<path d="M12 15V3"/><path d="m8 7 4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  trophy: '<path d="M8 21h8M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/>',
  moon: '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  swords: '<path d="m3 3 13 13M14 19l3-3M3 3l2 7 5-5-7-2ZM21 3l-13 13M10 19l-3-3M21 3l-2 7-5-5 7-2Z"/>',
  shuffle: '<path d="M3 7h3.5c4.5 0 6.5 10 11 10H21"/><path d="m18 14 3 3-3 3"/><path d="M3 17h3.5c1.8 0 3.2-1.6 4.5-3.5M13 10.5c1.3-1.9 2.7-3.5 4.5-3.5H21"/><path d="m18 4 3 3-3 3"/>',
  crown: '<path d="m3 7 4.5 4L12 5l4.5 6L21 7l-2 11H5L3 7Z"/>',
};

export function icon(name, cls = "") {
  const body = PATHS[name] || PATHS.link;
  const clsAttr = cls ? ` class="ic ${cls}"` : ' class="ic"';
  return `<svg${clsAttr} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function brandMark(cls = "") {
  const clsAttr = cls ? ` class="brand-mark ${cls}"` : ' class="brand-mark"';
  return `<svg${clsAttr} viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#111111"/><path d="M9.5 7.5 23.5 17.2h-6.2l3.1 6.4-2.9 1.4-3.1-6.5-4.9 5.4V7.5Z" fill="#FFD400"/></svg>`;
}

// Local coordinates for the machined cursor emblem (tip at 0,0). Pure data.
export const CURSOR_POINTS = [
  [0, 0],
  [0, 128],
  [30, 100],
  [50, 142],
  [72, 130],
  [52, 88],
  [90, 88],
];
