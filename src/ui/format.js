// Small helpers for texts and numbers that every screen needs.
export const isEnglish = () => location.pathname.startsWith('/en/');
export const tr = (ru, en) => isEnglish() ? en : ru;

export const escapeHtml = value => String(value ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

// 105432 → 1:45.432
export function lapTime(ms) {
  if (!(ms > 0)) return '—';
  const minutes = Math.floor(ms / 60000), seconds = Math.floor(ms / 1000) % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
}

export const hundredths = value => value == null ? '—' : Number(value).toFixed(2);

/** nurburgring_24h → Nurburgring 24h */
export const trackName = code => code
  ? String(code).replace(/[_-]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase()) : '-';
