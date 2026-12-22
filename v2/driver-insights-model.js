// Pilot analytics built only from published V3 laps: [car, slot, number, ms, s1, s2, s3, valid].
import {finite,positive,quantile} from './driver-support-model.js';

const NO_TIME = 2147483647;
const hasTime = lap => Array.isArray(lap) && positive(lap[3]) && lap[3] < NO_TIME;
const median = values => quantile(values, .5);
const SECTORS = [4, 5, 6];

// Lap one starts from the grid. Pit stops, spins and traffic jams are far from the usual pace.
export function cleanLaps(laps) {
  const valid = (Array.isArray(laps) ? laps : []).filter(lap => hasTime(lap) && lap[7] && lap[2] > 1);
  const usual = median(valid.map(lap => lap[3]));
  return valid.filter(lap => lap[3] <= usual * 1.03);
}

export function sectorInsight(races) {
  const split = lap => SECTORS.every(index => positive(lap[index]));
  const valid = races.flatMap(race => race.lapRows || []).filter(lap => hasTime(lap) && lap[7] && lap[2] > 1 && split(lap));
  const clean = races.flatMap(race => cleanLaps(race.lapRows)).filter(split);
  if (clean.length < 10) return null;
  const bestLap = valid.reduce((best, lap) => lap[3] < best[3] ? lap : best);
  const sectors = SECTORS.map(index => {
    const best = Math.min(...valid.map(lap => lap[index])), typical = median(clean.map(lap => lap[index]));
    return {best, typical, loss: typical - best, inBestLap: bestLap[index] - best};
  });
  const ideal = sectors.reduce((sum, sector) => sum + sector.best, 0);
  const losses = sectors.map(sector => sector.loss);
  return {laps: clean.length, sectors, ideal, best: bestLap[3], gain: bestLap[3] - ideal,
    typical: median(clean.map(lap => lap[3])), weakest: losses.indexOf(Math.max(...losses))};
}

export function paceInsight(races) {
  const rows = races.map(race => ({laps: cleanLaps(race.lapRows), total: (race.lapRows || []).length})).filter(row => row.laps.length >= 6);
  if (!rows.length) return null;
  const spreads = rows.map(({laps}) => quantile(laps.map(lap => lap[3]), .75) - quantile(laps.map(lap => lap[3]), .25));
  const thirds = rows.filter(row => row.total >= 9).map(({laps, total}) => {
    const usual = median(laps.map(lap => lap[3]));
    return [0, 1, 2].map(part => median(laps.filter(lap => Math.min(2, Math.floor((lap[2] - 1) / total * 3)) === part).map(lap => lap[3] - usual)));
  });
  const phases = [0, 1, 2].map(part => median(thirds.map(row => row[part])));
  const middle = Math.floor(spreads.length / 2);
  return {races: rows.length, spread: median(spreads), phases: phases.every(finite) ? phases : null, phaseRaces: thirds.length,
    change: spreads.length >= 6 ? median(spreads.slice(middle)) - median(spreads.slice(0, middle)) : null};
}

const weatherOf = race => race.wet === null || race.wet === undefined ? 'unknown' : race.wet ? 'wet' : 'dry';
export const matchesWeather = (race, weather) => weather === 'all' || weatherOf(race) === weather;

export function groupResults(races, by) {
  const groups = new Map();
  for (const race of races) {
    const key = by === 'weather' ? weatherOf(race) : race[by];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(race);
  }
  return [...groups].map(([key, rows]) => {
    const finishes = rows.map(race => race.finish).filter(positive), times = rows.map(race => race.bestLapMs).filter(positive);
    const counted = rows.filter(race => positive(race.laps) && finite(race.invalid));
    const laps = counted.reduce((sum, race) => sum + race.laps, 0), invalid = counted.reduce((sum, race) => sum + race.invalid, 0);
    return {key, races: rows.length, wins: finishes.filter(place => place === 1).length, podiums: finishes.filter(place => place <= 3).length,
      finish: finishes.length ? finishes.reduce((sum, place) => sum + place, 0) / finishes.length : null,
      best: times.length ? Math.min(...times) : null, validShare: laps ? (laps - invalid) / laps * 100 : null};
  }).sort((left, right) => right.races - left.races || right.wins - left.wins);
}

// A front row can hardly gain places, so the starts are compared only inside similar grid slots.
export function startInsight(races) {
  const known = races.filter(race => positive(race.start) && positive(race.finish));
  return [[1, 3], [4, 10], [11, Infinity]].map(([from, to]) => {
    const rows = known.filter(race => race.start >= from && race.start <= to);
    return {from, to, races: rows.length, start: median(rows.map(race => race.start)), finish: median(rows.map(race => race.finish)),
      kept: rows.length ? rows.filter(race => race.finish <= race.start).length / rows.length * 100 : null,
      wins: rows.filter(race => race.finish === 1).length};
  });
}

const GRID_DELAY = 30000;
const rankOf = (value, values) => 1 + values.filter(other => other < value).length;

// The lap clock starts when a car crosses the line, so cars from the back get their own delay:
// the difference between the race time and the sum of laps. Without it the order is wrong.
function clocks(rows) {
  const cars = rows.map(row => {
    const laps = [...(row.laps || [])].sort((left, right) => left[2] - right[2]);
    const broken = laps.findIndex((lap, index) => !hasTime(lap) || lap[2] !== index + 1);
    const usable = broken < 0 ? laps : laps.slice(0, broken);
    const delay = broken < 0 && usable.length && positive(row.elapsed) ? row.elapsed - usable.reduce((sum, lap) => sum + lap[3], 0) : null;
    return {row, laps: usable, delay: delay >= 0 && delay < GRID_DELAY && delay !== null ? delay : null};
  }).filter(car => car.laps.length);
  const usual = median(cars.map(car => car.delay)) ?? 0;
  for (const car of cars) {
    let time = car.delay ?? usual;
    car.times = car.laps.map(lap => time += lap[3]);
  }
  return cars;
}

// Post-race penalties move cars in the protocol, one place of difference is normal.
function orderIsReliable(cars) {
  const distance = Math.max(...cars.map(car => car.laps.length));
  const lead = cars.filter(car => car.laps.length === distance && positive(car.row.raw_pos));
  if (lead.length < 3) return false;
  const official = lead.map(car => car.row.raw_pos), finish = lead.map(car => car.times.at(-1));
  const close = lead.filter((car, index) => Math.abs(rankOf(finish[index], finish) - rankOf(official[index], official)) <= 1);
  return close.length / lead.length >= .8;
}

export function raceReview(rows, pilot) {
  const cars = clocks(rows), mine = cars.find(car => car.row.pilot === pilot);
  if (!mine) return null;
  const position = (car, index) => 1 + cars.filter(other => other.times[index] < car.times[index]).length;
  const reliable = orderIsReliable(cars);
  const usual = median(cleanLaps(mine.laps).map(lap => lap[3]));
  const laps = mine.laps.map((lap, index) => {
    const running = cars.filter(car => index < car.times.length).sort((left, right) => left.times[index] - right.times[index]);
    const place = position(mine, index), ahead = running[place - 2];
    return {number: lap[2], ms: lap[3], valid: Boolean(lap[7]), place: reliable ? place : null,
      toLeader: reliable ? mine.times[index] - running[0].times[index] : null,
      toAhead: reliable && ahead ? mine.times[index] - ahead.times[index] : null, ahead: reliable ? ahead?.row.driver ?? null : null};
  });
  const distance = Math.max(...cars.map(car => car.laps.length));
  // Neighbours in the protocol and the winner show whom the pilot was racing with.
  const rivals = !reliable ? [] : cars.filter(car => car !== mine && (car.row.raw_pos === 1 || Math.abs(car.row.raw_pos - mine.row.raw_pos) === 1))
    .map(car => ({driver: car.row.driver, finish: car.row.raw_pos, places: car.times.map((_, index) => position(car, index))}));

  const paced = cars.map(car => ({car, clean: cleanLaps(car.laps)})).filter(item => item.clean.length >= 5);
  const own = paced.find(item => item.car === mine);
  const compare = read => {
    const values = paced.map(item => read(item.clean)).filter(finite), value = own && read(own.clean);
    return finite(value) ? {value, best: Math.min(...values), rank: rankOf(value, values), of: values.length} : null;
  };
  const losses = laps.map((lap, index) => ({...lap, lost: lap.ms - usual, from: laps[index - 1]?.place ?? null}))
    .filter(lap => lap.number > 1 && usual && lap.lost > Math.max(3000, usual * .03)).sort((left, right) => right.lost - left.lost).slice(0, 3)
    .sort((left, right) => left.number - right.number);
  return {laps, reliable, rivals, losses, distance, cars: rows.length, start: mine.row.grid ?? null, finish: mine.row.raw_pos ?? null,
    behind: distance - mine.laps.length, led: reliable ? laps.filter(lap => lap.place === 1).length : null,
    pace: compare(clean => median(clean.map(lap => lap[3]))), sectors: SECTORS.map(index => compare(clean => median(clean.map(lap => lap[index]).filter(positive)))),
    wet: mine.row.wet ?? null, conditions: mine.row.conditions ?? null};
}
