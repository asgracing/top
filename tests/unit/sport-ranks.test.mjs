import assert from 'node:assert/strict';
import test from 'node:test';
import {eloAttributes, eloRank, pilotRank} from '../../src/ui/elo-rank.js';
import {splitRows} from '../../src/ui/laps.js';
import {splitAverages, splitBadges} from '../../src/ui/split-elo.js';
import {raceVenue} from '../../src/shared/server-display-name.js';
import {lapInText, secondsBefore} from '../../src/features/race-tools/recordings.js';
import {addStarts} from '../../src/data/sport/state.js';

globalThis.location = {pathname: '/'};
const race = 'a'.repeat(64), pilot = 'drv_123456789abc';

test('a rank follows the rating', () => {
  for (const [elo, name] of [[0, 'Новичок'], [999, 'Новичок'], [1000, 'Железо'], [1499, 'Железо'], [1500, 'Бронза'], [2000, 'Серебро'],
    [2500, 'Золото'], [3000, 'Платина'], [3500, 'Бриллиант'], [4000, 'Чемпион'], [4500, 'Легенда'], [5000, 'Уникум'], [7000, 'Уникум']])
    assert.equal(eloRank(elo).name, name, String(elo));
});

test('the first three races are a calibration, in a protocol by the state of that race', () => {
  assert.equal(eloRank(2100, 2).name, 'Калибр. 2/3');
  assert.equal(eloRank(2100, 3).name, 'Серебро');
  addStarts({now: {[pilot]: 5}, then: {[race + ':' + pilot]: 1}});
  assert.equal(pilotRank(2100, {pilot}).name, 'Серебро');
  assert.equal(pilotRank(2100, {pilot, race: 'hist_' + race}).name, 'Калибр. 1/3');
});

test('a badge without a rating says so', () => assert.match(eloAttributes(null), /data-v3-band="unknown"/));

test('a race with splits is shown split by split with the places inside a split', () => {
  const rows = [{position: 1, split: 2, split_position: 1}, {position: 2, split: 1, split_position: 2}, {position: 3, split: 1, split_position: 1}, {position: 4}];
  const html = splitRows(rows, row => `[${row.position}/${row.overall}]`);
  assert.deepEqual(html.replaceAll('</tbody><tbody>', '').replace(/<tr.*?<th[^>]*>.*?<b>(.*?)<\/b>.*?<\/th><\/tr>/g, '|$1|').split('|').filter(Boolean),
    ['Сплит 1 · 2', '[1/3][2/2]', 'Сплит 2 · 1', '[1/1]', 'Без сплита · 1', '[4/4]']);
  const single = splitRows(rows.slice(1, 3), row => `[${row.position}/${row.overall ?? '—'}]`);
  assert.match(single, /Сплит 1 · 2/);
  assert.match(single, /Средний ELO —/);
  assert.ok(single.endsWith('[2/—][3/—]'));
  assert.equal(splitRows([{position: 4}], row => `[${row.position}]`), '[4]');
});

test('the lap of a report is taken only from a clear lap number', () => {
  assert.equal(lapInText('Поворот 1, круг 12'), 12);
  assert.equal(lapInText('на 3-м круге'), 3);
  assert.equal(lapInText('Lap #7, T4'), 7);
  assert.equal(lapInText('в 12:30'), null);
  assert.equal(secondsBefore(12000), '7.0');
  assert.equal(secondsBefore(1000), '0.0');
  assert.equal(secondsBefore(null), null);
});

test('split strength uses only finite pre-race ratings of that split', () => {
  const rows = [
    {split: 2, elo_rating_before: 919}, {split: 1, elo_rating_before: 1100, elo_rating_after: 1230},
    {split: 1, elo_rating_before: 1187}, {split: 1, elo_rating_before: null},
    {split: null, elo_rating_before: 2900}, {split: 3}
  ];
  const means = splitAverages(rows);
  assert.deepEqual(means, [{split: 1, elo: 1144}, {split: 2, elo: 919}, {split: 3, elo: null}]);
  const profile = splitBadges(means, 2);
  assert.match(profile, /data-v3-band="Новичок".*919/);
  assert.doesNotMatch(profile, /1144/);
  assert.match(splitRows(rows, () => ''), /Средний ELO .*data-v3-band="Железо".*1144/);
});

test('race title uses the public name and does not repeat the track', () => {
  assert.equal(raceVenue({server_name: 'asgracing.ru | Monza NIGHT | !rank'}, 'Monza'), 'Monza NIGHT');
  assert.equal(raceVenue({server_name: 'ASG Racing 1H'}, 'Monza'), 'Monza · ASG Racing 1H');
  assert.equal(raceVenue({}, 'Monza'), 'Monza');
});
