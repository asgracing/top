// The profile of a pilot: the full page and the short card in a window.
import {banStatus} from '../bans.js';
import {knownCar} from '../cars.js';
import {strikeStatus} from '../strikes.js';
import {lapTime, tr} from '../../ui/format.js';
import {isDriverId, readStarts, sportJson} from './api.js';
import {front} from './front.js';
import {hiddenPilot} from './ratings.js';
import {lapMs, lapNumber, lapValid, ratingRow, resultRow, trackRecords} from './rows.js';
import {addStarts, everybodyIsRead, fromOneRevision, rememberPilot} from './state.js';

const quiet = promise => Promise.resolve(promise).catch(() => null);
const part = (id, name) => quiet(sportJson(`profile/${id}/${name}`));
const access = async id => {
  const [ban, strikes] = await Promise.all([banStatus(id), strikeStatus(id)]);
  return {...ban, ...strikes};
};

const median = values => {
  const sorted = [...values].sort((a, b) => a - b), middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

// The usual pace on a track. Dry, wet and unknown conditions are never mixed: the page shows the first one that has data.
function averagePace(rows, track) {
  const note = tr(
    'Медиана темпа последних 10 зачётных гонок в одинаковых условиях. В каждой — медиана минимум трёх валидных кругов без первого и выбросов.',
    'Median of up to 10 recent counted race medians in the same conditions. At least three valid laps per race, excluding lap one and outliers.');
  const races = new Map();
  for (const row of rows) {
    if (row.track !== track || !row.career_counted) continue;
    if (!races.has(row.sha)) races.set(row.sha, {stamp: row.stamp, wet: row.wet, laps: []});
    for (const lap of row.laps || []) {
      const ms = lapMs(lap);
      if (lapValid(lap) && lapNumber(lap) > 1 && Number.isInteger(ms) && ms > 0 && ms < 2147483647) races.get(row.sha).laps.push(ms);
    }
  }
  const conditions = [
    {name: tr('Сухо', 'Dry'), races: []}, {name: tr('Мокро', 'Wet'), races: []}, {name: tr('Условия неизвестны', 'Unknown conditions'), races: []},
  ];
  for (const race of [...races.values()].sort((a, b) => b.stamp.localeCompare(a.stamp))) {
    if (race.laps.length < 3) continue;
    const middle = median(race.laps), spread = median(race.laps.map(ms => Math.abs(ms - middle)));
    const laps = race.laps.filter(ms => Math.abs(ms - middle) <= Math.max(middle * 0.02, 4 * spread));
    if (laps.length >= 3) conditions[race.wet == null ? 2 : race.wet ? 1 : 0].races.push({ms: median(laps), laps: laps.length});
  }
  const known = conditions.map(({name, races}) => ({name, races: races.slice(0, 10)})).filter(({races}) => races.length)
    .map(({name, races}) => ({
      pace: lapTime(Math.round(median(races.map(race => race.ms)))),
      caption: name + ' · ' + tr('гонок ', 'races ') + races.length + ' · ' + tr('кругов ', 'laps ')
        + races.reduce((sum, race) => sum + race.laps, 0) + (races.length < 3 ? tr(' · предварительно', ' · preliminary') : ''),
    }));
  if (!known.length) return {track, average_pace: null, caption: tr('Недостаточно кругов', 'Not enough laps'), note};
  const [shown, ...others] = known;
  return {track, average_pace: shown.pace, caption: shown.caption, note: [note, ...others.map(other => other.caption + ' · ' + other.pace)].join(' ')};
}

// Best laps from the race history: only for profiles where V3 gives no ready records.
function recordsFromHistory(history, tracks) {
  return tracks.flatMap(track => {
    const best = history.filter(row => row.track === track && row.best).sort((a, b) => a.best_lap_ms - b.best_lap_ms)[0];
    return best ? [{track, best_lap: best.best_lap, best_lap_updated_at: best.finished_at, best_lap_car_name: best.car_name,
      best_lap_car_model_id: best.car_model_id, best_lap_session_type: 'R'}] : [];
  });
}

function favoriteCar(history) {
  const races = new Map();
  for (const {car_name: car} of history) if (car) races.set(car, (races.get(car) || 0) + 1);
  return [...races].sort((a, b) => b[1] - a[1])[0]?.[0];
}

const perRace = (value, races) => races ? value / races : null;

/** native: the functions of the site for the avatar, the title and the club of the pilot. */
export const driver = (id, native) => fromOneRevision(async revision => {
  const accessRead = access(id);
  if (!isDriverId(id)) throw Object.assign(Error('Missing driver'), {status: 404});
  // The page asks for these answers before its scripts are loaded, see src/v3/first-profile.js.
  const early = window.asgFirstProfile?.id === id ? window.asgFirstProfile : null;
  const earlyBrief = await early?.read;
  const fresh = earlyBrief?.revision === revision ? early : null;
  const readBrief = async () => {
    if (fresh && earlyBrief.public_id === id) return earlyBrief;
    const brief = await part(id, 'brief');
    return brief?.revision === revision ? brief : part(id, 'summary');
  };
  const [rows, brief, awards, avatar, title, , starts] = await Promise.all([
    (async () => await fresh?.history ?? sportJson('driver/' + id))(),
    readBrief(),
    (async () => await fresh?.awards ?? sportJson('career/' + id))(),
    quiet(native?.steamAvatar(id)), quiet(native?.driverTitle(id)), quiet(native?.prepareAffiliations()),
    everybodyIsRead(revision) ? null : (async () => await fresh?.experience ?? readStarts(id))(),
  ]);
  if (starts) addStarts(starts);
  if (!brief || brief.public_id !== id) throw Error('Missing profile');
  rememberPilot({pilot: id, ...brief});

  const history = rows.map(resultRow), moved = history.filter(row => row.positions_delta != null);
  const {latest_changes, elo_category_id, elo_category_name, safety_category, ...facts} =
    {...brief, ...ratingRow(brief), ...await accessRead};
  const profile = {
    ...facts, public_id: id,
    win_rate: perRace(100 * brief.wins, brief.races), podium_rate: perRace(100 * brief.podiums, brief.races),
    average_points_per_race: perRace(brief.points, brief.races),
    avatar_url: avatar || null, achievementTitle: title && !awards.titles?.includes(title.title) ? null : title,
    fastest_lap_awards: awards.fastest_lap_awards,
    favorite_car: favoriteCar(history), penalty_count: history.reduce((sum, row) => sum + row.penalties.length, 0),
    average_positions_delta: moved.length ? moved.reduce((sum, row) => sum + row.positions_delta, 0) / moved.length : null,
    positions_delta_races: moved.length,
    first_seen_at: history.at(-1)?.finished_at ?? null, last_seen_at: history[0]?.finished_at ?? null,
    latest_change_at: history.find(row => row.elo != null || row.safety_rating != null)?.finished_at ?? null,
  };
  const safety = history.filter(row => row.safety_rating != null)
    .map(row => ({...row, new_sr: row.safety_rating, old_sr: row.safety_rating_before, delta_sr: row.safety_delta}));
  const elo = history.filter(row => row.elo != null)
    .map(row => ({...row, new_rating: row.elo, old_rating: row.elo_rating_before, rating_delta: row.elo_rating_delta}));
  const tracks = [...new Set(rows.map(row => row.track))].filter(track => history.some(row => row.track === track && row.best));
  return {
    profile: {
      ...profile,
      best_laps_by_track: id === hiddenPilot ? [] : brief.records ? trackRecords(brief.records) : recordsFromHistory(history, tracks),
      average_pace_by_track: tracks.map(track => averagePace(rows, track)),
      recent_form: history.filter(row => row.counted_for_stats).slice(0, 5).map(row => row.position),
      safety_races: safety.length, summary: {...profile}, leaderboard_rank: {rank: profile.rank, status: 'current'},
      race_history: history, safety_history: safety, elo_history: elo,
    },
    achievement: {...awards, summary: {series_completed: '—', series_total: '—', ...awards?.summary}, preview: awards?.preview || []},
  };
});

const accessFields = ['active_strikes', 'strikes', 'is_banned', 'global_banned', 'manually_banned', 'ban'];
const pickAccess = known => Object.fromEntries(accessFields
  .map(name => [name, known?.[name] ?? known?.summary?.[name]]).filter(([, value]) => value != null));

async function shortCard(id, native) {
  const accessRead = access(id);
  const [brief, known] = await Promise.all([
    sportJson(`profile/${id}/brief`),
    native.profileSummary(id).catch(() => native.profile(id).catch(() => null)),
  ]);
  if (brief.public_id !== id) throw Error('Wrong driver');
  const card = {
    ...brief, championship_rank: brief.rank, elo_internal_rating: brief.elo, favorite_car: knownCar(brief.favorite_model),
    leaderboard_rank: {rank: brief.rank, status: 'current'},
    best_laps_by_track: id === hiddenPilot ? [] : trackRecords(brief.records),
    ...pickAccess(known), ...await accessRead,
  };
  return {...card, summary: card};
}

// SRv5 counts from this moment; earlier values belong to another scale.
const SAFETY_START = Date.parse('2026-12-12T00:00:00+03:00');
const sinceStart = rows => rows.filter(row => Date.parse(row.finished_at) >= SAFETY_START)
  .sort((a, b) => Date.parse(a.finished_at) - Date.parse(b.finished_at));

/** The window of a pilot or of a rating. Without native the answer has the histories of both ratings. */
export async function driverCard(id, native) {
  if (native) {
    try { return await shortCard(id, native); } catch { /* The full profile below has the same fields. */ }
  }
  const [{profile}, known] = await Promise.all([driver(id), quiet(native?.profile(id))]);
  const safety_history = sinceStart(profile.safety_history), elo_history = sinceStart(profile.elo_history);
  const row = (await front()).safety.find(line => line.pilot === id);
  const facts = {
    safety_races: safety_history.length, safety_total_laps: row?.total_laps, safety_total_invalid_laps: row?.total_invalid_laps,
    safety_total_incident_points: row?.total_incident_points, safety_total_counted_penalties: row?.total_counted_penalties,
    ...pickAccess(known), ...await access(id),
  };
  return {...profile, ...facts, summary: {...profile.summary, ...facts}, safety_history, elo_history};
}

/** The place in the rating for the menu of the signed-in pilot. */
export async function driverRank(id) {
  try {
    const summary = await sportJson(`profile/${id}/summary`);
    return {status: 'current', rank: summary.public_id === id ? summary.rank : null};
  } catch { return {status: 'unavailable', rank: null}; }
}
