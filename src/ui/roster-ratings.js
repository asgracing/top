// Ratings in the list of drivers on a server. The telemetry knows only names, so the numbers come from the safety table of V3.
import {front} from '../data/sport/front.js';
import {eloRank, rankAttributes} from './elo-rank.js';
import {startsNow} from '../data/sport/state.js';

let rows = new Map(), nextRead = 0;

/** Reads the table at most every 15 seconds; done() is called when new numbers have arrived. */
export function refreshRosterRatings(done) {
  if (Date.now() <= nextRead) return;
  nextRead = Date.now() + 15000;
  front({whole: true}).then(answer => {
    rows = new Map(answer.safety.map(row => [row.pilot, row]));
    done?.();
  }).catch(() => { nextRead = Date.now() + 3000; });
}

/** Two cells: ELO and SR. A driver without a profile or without races has dashes. */
export function rosterRatings(pilot) {
  const row = rows.get(pilot);
  if (!row) return '<span>—</span><span>—</span>';
  const rank = eloRank(row.elo, startsNow(pilot) ?? row.starts);
  const short = rank.starts == null ? rank.name : rank.name.replace('Калибр.', 'Кал.');
  const letter = row.sr >= 5 ? 'A' : row.sr >= 2.5 ? 'B' : 'C';
  const elo = row.elo == null ? '—' : `<span class="rating-badge"${rankAttributes({...rank, name: short})}>${short} ${Math.round(row.elo)}</span>`;
  const sr = row.sr == null ? '—' : `<span class="rating-badge sr sr-${letter.toLowerCase()}">${letter} ${row.sr.toFixed(2)}</span>`;
  return `<span>${elo}</span><span>${sr}</span>`;
}
