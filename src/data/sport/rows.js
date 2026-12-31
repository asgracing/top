// Turns the short rows of the V3 answers into the fields that the screens of the site use.
import {lapTime, tr} from '../../ui/format.js';
import {carName, knownCar} from '../cars.js';
import {people, pilotName} from './state.js';

const NO_LAP = 2147483647;

/** 261224_213000 → 2026-12-24T21:30:00+03:00 */
export const stampTime = stamp =>
  `20${stamp.slice(0, 2)}-${stamp.slice(2, 4)}-${stamp.slice(4, 6)}T${stamp.slice(7, 9)}:${stamp.slice(9, 11)}:${stamp.slice(11, 13)}+03:00`;
export const stampDate = stamp => stampTime(stamp).slice(0, 10);

const kinds = {Hourly: 'hourly', Championship: 'championship', Endurance: 'endurance', Monoclass: 'monoclass'};
export const raceKind = row => kinds[row.kind] || (row.instance === 'hourly' ? 'hourly' : 'public');

// Names of the public servers. A server that changed its track keeps the general name.
const servers = {
  main: ['monza', 'Monza Live Leaderboard'],
  sunset: ['monza', 'Monza SR Gainer'],
  dedic: ['spa', 'SPA Live Leaderboard'],
  3: ['nurburgring', 'Nürburgring SA Gainer'],
  4: ['nurburgring_24h', 'Nordschleife Live Leaderboard'],
  5: ['spa', 'SPA SR Gainer'],
  6: ['monza', 'Monza NIGHT'],
  7: ['mount_panorama', 'Mount Panorama Live Leaderboard'],
  8: ['barcelona', 'Barcelona Live Leaderboard'],
  9: ['zolder', 'Zolder SR Gainer'],
  10: ['monza', 'Monza Dynamic Weather'],
  11: ['spa', 'SPA Dynamic Weather'],
  12: ['red_bull_ring', 'Red Bull Ring Live Leaderboard'],
  13: ['misano', 'Misano Live Leaderboard'],
  14: ['imola', 'Imola SR Gainer'],
};
const events = {
  hourly: 'ASG Racing 1H', endurance: 'ASG Racing Endurance',
  championship: 'ASG Racing Championship', monoclass: 'ASG Racing Monoclass',
};
function serverName(row) {
  if (row.instance === 'hourly') return events[raceKind(row)] || 'ASG Racing';
  if (row.instance === 'dedic-2') return 'ASG Practice';
  const [track, name] = servers[row.instance?.replace(/^dedic-/, '')] || [];
  return name && row.track === track ? name : 'ASG Racing';
}

export function raceInfo(row) {
  const kind = raceKind(row);
  return {
    race_id: 'hist_' + row.sha, finished_at: stampTime(row.stamp), track: row.track, track_code: row.track,
    game_time: row.game_time, wet: row.wet, average_elo: row.average_elo, server_name: serverName(row),
    split_averages: row.split_averages,
    source: 'open', event_type: kind, kind, competition_mode: kind,
  };
}

export const pilotInfo = row => ({
  ...people[row.pilot], public_id: row.pilot, driver: pilotName(row.pilot),
  elo: row.elo, elo_internal_rating: row.elo, sr: row.sr, safety_rating: row.sr,
});
export const ratingRow = row => ({...row, ...pilotInfo(row), championship_rank: row.rank});

/** Laps are arrays: car, driver of the car, number, ms, sector 1, 2, 3, valid. */
export const lapNumber = lap => lap[2], lapMs = lap => lap[3], lapSectors = lap => lap.slice(4, 7), lapValid = lap => lap[7];
const isTime = ms => ms > 0 && ms < NO_LAP;

/** One line of a race protocol. */
export function resultRow(row) {
  const laps = Array.isArray(row.laps) ? row.laps : [];
  const best = laps.filter(lap => lapValid(lap) && isTime(lapMs(lap))).sort((a, b) => lapMs(a) - lapMs(b))[0];
  const position = row.pos ?? row.raw_pos;
  const eloKnown = row.elo_before != null && row.elo_after != null, srKnown = row.sr_before != null && row.sr_after != null;
  return {
    ...raceInfo(row), ...pilotInfo({...row, elo: row.elo_after, sr: row.sr_after}),
    position, start_position: row.grid, points: row.points,
    counted_for_stats: row.career_counted == null ? row.counted === 1 : Boolean(row.career_counted),
    positions_delta: row.grid ? row.grid - position : null,
    penalties: row.penalties || [], split: row.split, split_position: row.split_rank,
    gap_ms: row.gap_ms, gap: row.gap_laps > 0 ? '+' + row.gap_laps + tr(' кр.', ' laps') : row.gap_ms > 0 ? '+' + lapTime(row.gap_ms) : null,
    elo_rating_after: row.elo_after, elo_rating_before: row.elo_before,
    elo_rating_delta: eloKnown ? row.elo_after - row.elo_before : null,
    safety_rating_after: row.sr_after, safety_rating_before: row.sr_before,
    safety_delta: srKnown ? Math.round((row.sr_after - row.sr_before) * 100) / 100 : null,
    race_number: row.number, car_model_id: row.model, car: row.car, slot: row.slot, car_name: carName(row.model),
    best_lap_ms: best?.[3], best_lap: lapTime(best?.[3]), session_type: row.session || 'R', updated_at: stampTime(row.stamp),
    laps, best,
  };
}
/** The best lap of a pilot on a track, written like a protocol line with one lap. */
export const bestLapRow = (row, rank) => ({
  ...resultRow({...row, laps: [[row.car, row.slot, row.n ?? '—', row.ms, row.s1, row.s2, row.s3, 1]]}), ...pilotInfo(row), rank,
});

/** A race of the lists where V3 already gives the names of the winner and of the fastest pilot. */
export const latestRace = row => ({
  ...raceInfo(row), date: stampDate(row.stamp), participants_count: row.cars,
  winner_public_id: row.winner, winner: row.winner_name,
  winner_car_model_id: row.winner_model, winner_car_name: knownCar(row.winner_model),
  best_lap_public_id: row.fastest, best_lap_driver: row.fastest_name, best_lap: lapTime(row.best < NO_LAP ? row.best : null),
  _data_namespace: 'top',
});
/** A race of the full archive, where the names are looked up. */
export const archiveRace = row => ({
  ...raceInfo(row), participants_count: row.cars,
  winner_car_model_id: row.winner_model, winner_car_name: carName(row.winner_model),
  winner_public_id: row.winner, winner: row.winner ? pilotName(row.winner) : '—',
  best_lap_public_id: row.fastest, best_lap_driver: row.fastest ? pilotName(row.fastest) : null,
  best_lap: lapTime(row.best < NO_LAP ? row.best : null),
});

/** The best lap of every track with the best laps of the other sessions. */
export function trackRecords(records) {
  const tracks = new Map();
  for (const record of records) tracks.set(record.track, {...tracks.get(record.track), [record.session]: record});
  return [...tracks.values()].map(sessions => {
    const [best, ...others] = Object.values(sessions)
      .sort((a, b) => a.ms - b.ms || a.stamp.localeCompare(b.stamp) || a.session.localeCompare(b.session));
    return {
      track: best.track, best_lap: lapTime(best.ms), best_lap_ms: best.ms, best_lap_updated_at: stampTime(best.stamp),
      best_lap_car_name: knownCar(best.model), best_lap_car_model_id: best.model, best_lap_session_type: best.session,
      other_sessions: others.map(other => ({session: other.session, lap: lapTime(other.ms)})),
    };
  });
}

export function pageOf(rows, page) {
  const pages = Math.ceil(rows.length / 10) || 1, current = Math.min(pages, Math.max(1, Number(page) || 1));
  return {items: rows.slice(current * 10 - 10, current * 10), page: current, total_pages: pages, total_items: rows.length};
}
