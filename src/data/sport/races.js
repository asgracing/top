// Races: the archive, the last Hourly races and one protocol.
import {knownCar} from '../cars.js';
import {lapTime} from '../../ui/format.js';
import {isRaceId, readRaceWindow, sportJson} from './api.js';
import {front} from './front.js';
import {archiveRace, latestRace, pageOf, raceInfo, resultRow, stampTime} from './rows.js';
import {addStarts, fromOneRevision, listOnce, pilotName, rememberPeople, rememberPilot} from './state.js';

export const recentHourly = async () => (await front()).hourly.map(latestRace);

async function filteredArchive({track, kind, query = '', order, page}) {
  const all = await listOnce('races', async () => (await sportJson('races')).map(archiveRace));
  const wanted = query.trim().toLowerCase();
  const rows = all.filter(race => (!track || race.track === track)
    && (!kind || race.kind === kind || (kind === 'open' && race.kind === 'public'))
    && [race.track, race.server_name, race.winner].join(' ').toLowerCase().includes(wanted));
  if (order === 'asc') rows.reverse();
  return {...pageOf(rows, page), archive_total: all.length, generated_at: all[0]?.finished_at};
}

/** One page of the archive: track, kind, query, order ('asc' - old races first), page. */
export async function archivePage(request = {}) {
  if (request.track || request.kind || request.query || request.order === 'asc')
    return fromOneRevision(() => filteredArchive(request), {needsEverybody: true});
  const {latest, races} = await front(), page = Number(request.page || 1);
  const generated_at = stampTime(latest[0].stamp);
  if (page > 1) {
    const answer = await sportJson('page/archive/all/' + page);
    return {...answer, items: answer.items.map(latestRace), archive_total: answer.total_items, generated_at};
  }
  return {items: latest.map(latestRace), page: 1, total_items: races, total_pages: Math.ceil(races / 10), archive_total: races, generated_at};
}

function qualifying(rows) {
  if (!rows.length) return undefined;
  const fastest = rows[0].best_lap_ms;
  return {status: 'available', results: rows.map(row => ({
    ...row, driver: row.public_id ? pilotName(row.public_id) : '—', car_name: knownCar(row.car_model_id),
    best_lap: lapTime(row.best_lap_ms), gap_ms: fastest && row.best_lap_ms ? row.best_lap_ms - fastest : null,
  }))};
}

/** The whole protocol of a race; id is hist_ and the SHA-256 of the result file. */
export async function race(id) {
  if (!isRaceId(id)) throw Error('Invalid race');
  // The service takes the whole answer from one revision, so there is nothing to compare or to repeat here.
  const answer = await readRaceWindow(id.slice(5)), rows = answer.race;
  addStarts(answer);
  rememberPeople(answer.people);
  rows.forEach(rememberPilot);
  const results = rows.map(row => {
    const line = resultRow(row);
    if (row.coverage === 'complete' && Object.hasOwn(row, 'counted')) line.counted_for_stats = row.counted === 1;
    return line;
  });
  const fastest = results.filter(row => row.best).sort((a, b) => a.best_lap_ms - b.best_lap_ms)[0];
  return {
    qualifying: qualifying(answer.qualifying), race_conditions: rows[0].conditions, ...raceInfo(rows[0]), results,
    winner: results.find(row => row.position === 1)?.driver, participants_count: new Set(results.map(row => row.car)).size,
    best_lap: fastest?.best_lap, best_lap_public_id: fastest?.public_id, best_lap_driver: fastest?.driver,
  };
}
