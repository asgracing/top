// Tables of the home page: rating, safety, best laps; the pilot of the day and the last winner.
import {activeBans} from '../bans.js';
import {knownCar} from '../cars.js';
import {strikeCounts, strikeFields} from '../strikes.js';
import {lapTime} from '../../ui/format.js';
import {getRuntime} from '../../../v2/bridge.js';
import {sportJson} from './api.js';
import {front} from './front.js';
import {bestLapRow, latestRace, pageOf, pilotInfo, ratingRow, resultRow, stampTime} from './rows.js';
import {fromOneRevision, listOnce, people, rememberPilot} from './state.js';

// This pilot is not shown in the tables and records.
export const hiddenPilot = 'drv_0b8968fdfcff';
const visible = row => row.public_id !== hiddenPilot;
const markBans = (rows, bans) => rows.filter(visible).map(row => bans ? {...row, is_banned: bans.has(row.public_id)} : row);

// Clubs and teams are sorted by the name that the visitor sees.
async function affiliationNames(rows, key) {
  const runtime = getRuntime(), names = new Map(), box = document.createElement('template');
  await runtime.prepareAffiliations();
  for (const row of rows) {
    const markup = runtime.affiliation(row, key);
    if (!markup || markup === '—') continue;
    box.innerHTML = markup;
    const name = box.content.textContent.trim();
    if (name && name !== '—') names.set(row.public_id, name);
  }
  return names;
}
async function sortRows(rows, key, direction = 1) {
  const names = key === 'club' || key === 'team' ? await affiliationNames(rows, key) : null;
  const value = row => names ? names.get(row.public_id) : row[key];
  const {compare} = new Intl.Collator(document.documentElement.lang || 'ru', {numeric: true, sensitivity: 'base'});
  // Lines without a value stay at the end in both directions.
  return rows.sort((a, b) => {
    const x = value(a), y = value(b);
    if (x == null || y == null) return Number(x == null) - Number(y == null);
    return (direction || 1) * (typeof x === 'number' && typeof y === 'number' ? x - y : compare(x, y));
  });
}

async function safetyPage(page, {query, sort, direction}) {
  const [answer, strikes] = await Promise.all([front(), strikeCounts()]);
  const wanted = String(query || '').trim().toLowerCase();
  const rows = answer.safety
    .map((row, i) => ({...ratingRow(row), ...strikeFields(strikes?.[row.pilot]), rank: i + 1}))
    .filter(visible)
    .filter(row => [row.driver, row.code, row.public_id, '#' + row.race_number].join(' ').toLowerCase().includes(wanted));
  if (sort) await sortRows(rows, sort, direction);
  return pageOf(rows, page);
}

const percent = (part, all) => all ? 100 * part / all : null;
const allRatings = () => listOnce('board', async () => (await sportJson('board')).map(row => ({
  ...row, ...pilotInfo(row), championship_rank: row.rank,
  average_points_per_race: row.races ? row.points / row.races : null,
  win_rate: percent(row.wins, row.races), podium_rate: percent(row.podiums, row.races),
})));
const allLaps = track => listOnce('best/' + track, async () =>
  (await sportJson('best?track=' + track)).map((row, i) => bestLapRow(row, i + 1)));

// A search or a sort needs the whole table.
async function searchPage(kind, page, track, {query = '', sort, direction}) {
  const all = await (kind === 'bestlaps' ? allLaps(track) : allRatings());
  const wanted = query.trim().toLowerCase(), number = /^#\d+$/.test(wanted) ? Number(wanted.slice(1)) : null;
  const fits = row => number !== null ? row.race_number === number
    : [row.driver, row.code, row.public_id, row.race_number ? '#' + row.race_number : ''].join(' ').toLowerCase().includes(wanted);
  const rows = all.filter(fits);
  if (wanted && kind === 'leaderboard') {
    // Pilots without counted races are found too.
    const rated = new Set(all.map(row => row.public_id));
    for (const [id, pilot] of Object.entries(people)) {
      if (id !== hiddenPilot && !rated.has(id) && fits({...pilot, public_id: id})) rows.push({...pilot, public_id: id});
    }
  }
  if (sort) await sortRows(rows, sort === 'best_lap' ? 'best_lap_ms' : sort, direction);
  return pageOf(rows, page);
}

async function readyPage(kind, page, track) {
  const answer = await sportJson('page/' + (kind === 'bestlaps' ? 'best/' + track : 'board/all') + '/' + page);
  answer.items.forEach(rememberPilot);
  return {...answer, items: answer.items.map((row, i) =>
    kind === 'bestlaps' ? bestLapRow(row, (answer.page - 1) * 10 + i + 1) : ratingRow(row))};
}

async function rankingPage(kind, page, track, options) {
  const plain = !options.query && !options.sort, number = Number(page) || 1;
  if (kind === 'safety') return safetyPage(page, options);
  if (plain && kind === 'leaderboard' && number === 1) {
    const {board, drivers} = await front();
    return {items: board.map(ratingRow), page: 1, total_items: drivers, total_pages: Math.ceil(drivers / 10)};
  }
  await front();
  const scope = encodeURIComponent((track || 'nurburgring') + (options.session ? '--' + options.session : ''));
  if (plain) return readyPage(kind, number, scope);
  return fromOneRevision(() => searchPage(kind, page, scope, options), {needsEverybody: true});
}

/** kind: leaderboard, safety, bestlaps. options: query, sort, direction (1 or -1), session (FP, Q, R). */
export async function ranking(kind, page, track, options = {}) {
  const [answer, bans] = await Promise.all([rankingPage(kind, page, track, options), activeBans()]);
  return {...answer, items: markBans(answer.items, bans)};
}

/** Everything the home page shows before the first click. */
export async function home() {
  const [answer, bans, strikes] = await Promise.all([front(), activeBans(), strikeCounts()]);
  const {day} = answer, last = answer.hourly[0];
  const safety = answer.safety.slice(0, 10).map(row => ({...ratingRow(row), ...strikeFields(strikes?.[row.pilot])}));
  return {
    leaderboard: markBans(answer.board.map(ratingRow), bans),
    safety: markBans(safety, bans),
    bestlaps: [],
    bestlapTracks: answer.tracks.map(track => ({track, track_code: track})),
    globalStats: {drivers_total: answer.drivers, races_total: answer.races},
    tables: {leaderboard: {total_items: answer.drivers}},
    racesSummary: {total_items: answer.races},
    driverOfDay: day ? {
      ...ratingRow(day), best_lap: lapTime(day.best_lap_ms), best_lap_car_name: knownCar(day.best_lap_car_model_id),
      best_lap_updated_at: day.beststamp ? stampTime(day.beststamp) : null, updated_at: stampTime(day.updated),
      best_lap_session_type: 'R',
    } : null,
    online: answer.online,
    latestHourlyRace: last ? {...latestRace(last), results: answer.winner ? [resultRow(answer.winner)] : []} : null,
    serverStatus: null,
  };
}

export const bestLapTracks = async () => (await front()).tracks.map(track => ({track, track_code: track}));

export const winnerProfile = async race =>
  ({details: race, profile: await sportJson('profile/' + race.winner_public_id + '/summary')});
