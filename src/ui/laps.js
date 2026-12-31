import {averageBadge, splitAverages} from './split-elo.js';
// Lap times with sectors: the button in a table opens a line with the laps of the pilot.
import {lapNumber, lapMs, lapSectors, lapValid} from '../data/sport/rows.js';
import {escapeHtml, lapTime, tr} from './format.js';

const opened = new Map();

/** The best lap of a protocol line, or with all=true every lap of it. */
export function lapButton(row, all = false) {
  if (!row.laps?.length || (!all && !row.best)) return escapeHtml(row.best_lap || '—');
  const key = [row.race_id, row.car, row.slot].join('-');
  opened.set(key, row);
  const name = all ? tr('Все круги и сектора', 'All laps and sectors') : tr('Сектора лучшего круга', 'Best lap sectors');
  return `<button type="button" class="stand-lap" data-all="${Number(all)}" data-result="${key}" data-pilot="${row.public_id}"`
    + ` aria-label="${name}" aria-expanded="false">${escapeHtml(row.best_lap)} <span aria-hidden="true">⌄</span></button>`;
}

const seconds = ms => ms > 0 ? (ms / 1000).toFixed(3) : '—';
function lapLine(lap, best) {
  const valid = lapValid(lap), good = valid === 1 || valid === true, bad = valid === 0 || valid === false;
  const fastest = good && lap === best;
  const note = bad ? tr('Вне зачёта', 'Invalid') : !good ? tr('Нет данных', 'Unknown') : fastest ? tr('Лучший', 'Best') : '';
  return `<div data-validity="${bad ? 'invalid' : good ? 'valid' : 'unknown'}" class="${fastest ? 'stand-fast' : ''}">`
    + `<b>${tr('Круг ', 'Lap ')}${lapNumber(lap)}</b><strong>${lapTime(lapMs(lap))}</strong>`
    + lapSectors(lap).map((ms, i) => `<span>S${i + 1} <b>${seconds(ms)}</b></span>`).join('') + `<small>${note}</small></div>`;
}
function toggle(button) {
  const line = button.closest('tr'), next = line.nextElementSibling;
  if (button.getAttribute('aria-expanded') === 'true') {
    if (next?.classList.contains('stand-detail')) next.remove();
    button.setAttribute('aria-expanded', 'false');
    return;
  }
  const row = opened.get(button.dataset.result);
  if (!row) return;
  const details = document.createElement('tr'), cell = details.insertCell();
  details.className = 'stand-detail';
  cell.colSpan = line.cells.length;
  cell.innerHTML = '<div class="stand-splits">' + (button.dataset.all === '1' ? row.laps : [row.best]).map(lap => lapLine(lap, row.best)).join('') + '</div>';
  line.after(details);
  button.setAttribute('aria-expanded', 'true');
}

// Rows of a table are clickable themselves, so the button takes its clicks and keys before them.
if (typeof document !== 'undefined') {
  document.addEventListener('click', event => {
    const button = event.target.closest?.('.stand-lap');
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    toggle(button);
  }, true);
  document.addEventListener('keydown', event => {
    if (event.target.closest?.('.stand-lap') && ['Enter', ' '].includes(event.key)) event.stopPropagation();
  }, true);
}

/** Sectors under the qualifying time; hidden when they do not add up to the lap. */
export function sectorLine({sectors, best_lap_ms: lap}) {
  const known = Array.isArray(sectors) && sectors.length === 3 && sectors.every(ms => Number.isInteger(ms) && ms > 0)
    && Math.abs(sectors.reduce((sum, ms) => sum + ms, 0) - lap) <= 2;
  if (!known) return '';
  return '<small style="display:block;white-space:normal">' + sectors.map((ms, i) => `S${i + 1} ${(ms / 1000).toFixed(3)}`).join(' · ') + '</small>';
}

/** A protocol divided into splits. line(row) draws one row; without splits the order stays as it is. */
export function splitRows(rows, line) {
  const splits = new Map();
  for (const row of rows) {
    const split = Number.isInteger(row.split) && row.split > 0 ? row.split : 0;
    if (!splits.has(split)) splits.set(split, []);
    splits.get(split).push(row);
  }
  const averages = splitAverages(rows);
  if (!averages.length) return rows.map(line).join('');
  const grouped = splits.size > 1;
  return [...splits.keys()].sort((a, b) => (a || Infinity) - (b || Infinity)).map(split => {
    const cars = splits.get(split);
    // A single split only needs a heading. Keep the protocol's order and positions.
    if (grouped) cars.sort((a, b) => (a.split_position ?? Infinity) - (b.split_position ?? Infinity));
    const average = averages.find(group => group.split === split);
    const title = split ? tr('Сплит ', 'Split ') + split : tr('Без сплита', 'Unassigned');
    const rating = average ? `<span class="split-mean">${tr('Средний ELO', 'Average ELO')} ${averageBadge(average.elo)}</span>` : '';
    return `<tr class="split-heading"><th colspan="12" scope="rowgroup"><span class="split-line"><b>${title} · ${cars.length}</b>${rating}</span></th></tr>`
      + cars.map(car => line(grouped ? {...car, overall: car.position, position: car.split_position ?? car.position} : car)).join('');
  }).join('</tbody><tbody>');
}
