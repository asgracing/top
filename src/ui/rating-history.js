// The history of a rating as points and as a chart for the window of a pilot.
import {escapeHtml, tr} from './format.js';

const number = value => value == null || value === '' ? NaN : Number(value);
const time = value => {
  const date = new Date(value || NaN);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** kind: elo or sr. Every counted race of the profile is one point. */
export function ratingPoints(profile, kind) {
  const source = profile?.summary ? {...profile.summary, ...profile} : profile;
  const history = (kind === 'elo' ? source?.elo_history : source?.safety_history) || [];
  return history.map((race, index) => ({
    index, rating: number(kind === 'elo' ? race.new_rating ?? race.rating ?? race.elo : race.new_sr ?? race.safety_rating ?? race.rating),
    delta: number(kind === 'elo' ? race.rating_delta : race.delta_sr ?? race.rating_delta),
    date: time(race.finished_at || race.date), label: race.race_file || race.race_id || race.date || '#' + (index + 1),
  })).filter(point => Number.isFinite(point.rating));
}

const WIDTH = 820, HEIGHT = 280, LEFT = 48, RIGHT = WIDTH - 18, TOP = 22, BOTTOM = HEIGHT - 42;

// SR has a fixed scale, ELO follows the pilot.
function scaleOf(points, kind) {
  if (kind === 'sr') return [0, 10];
  const ratings = points.map(point => point.rating), low = Math.min(...ratings), high = Math.max(...ratings, low + 1);
  const space = Math.max(40, high - low) * 0.18;
  return [Math.floor((low - space) / 25) * 25, Math.ceil((high + space) / 25) * 25];
}
const axisValue = (value, kind) => kind === 'elo' || Math.abs(value - Math.round(value)) < 0.001 ? String(Math.round(value)) : value.toFixed(1);
const dayOf = point => point.date
  ? new Intl.DateTimeFormat(tr('ru-RU', 'en-US'), {timeZone: 'Europe/Moscow', day: 'numeric', month: 'short'}).format(point.date)
  : point.label;

function dot(point, kind, x, y, last) {
  const change = Number.isFinite(point.delta) ? ` (${point.delta > 0 ? '+' : ''}${point.delta})` : '';
  const text = escapeHtml(`${point.label}: ${point.rating}${change}`), at = `cx="${x}" cy="${y}"`, size = last ? 5 : 3;
  if (kind === 'elo') return `<circle ${at} r="${size}" class="elo-chart-dot"><title>${text}</title></circle>`;
  // A race in the history of SR opens the calculation of this race.
  return `<g class="elo-chart-dot-button" role="button" tabindex="0" data-sr-history-index="${point.position}" title="${text}" aria-label="${text}">
    <circle ${at} r="${last ? 12 : 10}" class="elo-chart-dot-hit"></circle><circle ${at} r="${size}" class="elo-chart-dot"></circle></g>`;
}

/** grid: low, medium or high number of lines. */
export function ratingChart(points, kind, grid = 'medium') {
  if (!points.length) return `<div class="elo-chart-empty">${kind === 'elo'
    ? tr('У этого пилота пока нет истории ELO.', 'No ELO history for this driver yet.')
    : tr('У этого пилота пока нет истории Safety Rating.', 'This driver has no Safety Rating history yet.')}</div>`;
  const [low, high] = scaleOf(points, kind), steps = {high: 6, low: 3}[grid] || 4;
  const x = index => (LEFT + index / Math.max(1, points.length - 1) * (RIGHT - LEFT)).toFixed(1);
  const y = rating => (TOP + (high - rating) / Math.max(1, high - low) * (BOTTOM - TOP)).toFixed(1);
  const line = points.map((point, index) => `${index ? 'L' : 'M'}${x(index)} ${y(point.rating)}`).join(' ');
  const lines = Array.from({length: steps + 1}, (_, step) => {
    const value = low + (high - low) / steps * step, height = y(value);
    return `<line x1="${LEFT}" y1="${height}" x2="${RIGHT}" y2="${height}" class="elo-chart-grid-line" />
      <text x="${LEFT - 10}" y="${(Number(height) + 4).toFixed(1)}" class="elo-chart-axis" text-anchor="end">${axisValue(value, kind)}</text>`;
  }).join('');
  const dots = points.map((point, position) =>
    dot({...point, position}, kind, x(position), y(point.rating), position === points.length - 1)).join('');
  const title = kind === 'elo' ? tr('ELO рейтинг', 'ELO rating') : tr('Рейтинг безопасности', 'Safety Rating');
  return `<svg class="elo-chart" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${title}">
    ${lines}
    <path d="${line} L${x(points.length - 1)} ${BOTTOM} L${LEFT} ${BOTTOM} Z" class="elo-chart-area"></path>
    <path d="${line}" class="elo-chart-line"></path>
    ${dots}
    <text x="${LEFT}" y="${HEIGHT - 12}" class="elo-chart-axis">${escapeHtml(dayOf(points[0]))}</text>
    <text x="${RIGHT}" y="${HEIGHT - 12}" class="elo-chart-axis" text-anchor="end">${escapeHtml(dayOf(points.at(-1)))}</text>
  </svg>`;
}
