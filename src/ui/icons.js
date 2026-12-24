// Line icons of the site. The page template uses them as {{icon:flag}}.
const shapes = {
  heart: '<path d="M20 5c-2-2-5-2-7 0l-1 1-1-1C5 0-2 8 4 14l8 7 8-7c3-3 3-7 0-9Z"/>',
  flag: '<path d="M4 22V3h15l-2 4 2 4H4M9 3v4h5v4M4 7h5v4M14 3v4h4"/>',
  chart: '<path d="M4 21V11h4v10M10 21V7h4v14M16 21V3h4v18M2 21h20"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M7 14h3m4 0h3M7 17h3"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  trophy: '<path d="M7 3h10v6a5 5 0 0 1-10 0V3ZM7 5H3v3a4 4 0 0 0 5 4m9-7h4v3a4 4 0 0 1-5 4M12 14v6m-5 1h10"/>',
  server: '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01M12 6.5h5m-5 11h5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5 5-3Z"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4V8Z"/>',
  shield: '<path d="m12 2 8 3v7c0 5-8 10-8 10S4 17 4 12V5l8-3Z"/><path d="m9 12 2 2 4-5"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
};

export const icon = name => {
  if (!shapes[name]) throw Error('No icon: ' + name);
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${shapes[name]}</svg>`;
};
