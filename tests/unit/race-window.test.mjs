import test from 'node:test';
import assert from 'node:assert/strict';
import {race} from '../../src/data/sport/races.js';
import {addStarts, startsInRace, startsNow} from '../../src/data/sport/state.js';

const sha = 'a'.repeat(64), first = 'drv_000000000001', left = 'drv_000000000002';
const line = {pilot: first, driver: 'Pilot One', raw_pos: 1, sha, stamp: '261228_214114', instance: 'hourly', track: 'monza', car: 1, slot: 0,
  laps: [[1, 0, 1, 110000, 35000, 35000, 40000, 1]], conditions: null};

test('the window of a race needs one request', async t => {
  const asked = [];
  t.mock.method(globalThis, 'fetch', async url => {
    asked.push(url);
    return Response.json({version: 'v', race: [line], qualifying: [{position: 1, public_id: first, best_lap_ms: 109000}, {position: 2, public_id: left, best_lap_ms: 109500}],
      people: {[left]: {pilot: left, driver: 'Left Before The Start'}}, now: {[first]: 7, [left]: 1}, then: {[sha + ':' + first]: 6}});
  });
  addStarts({now: {other: 3}, then: {}});
  const result = await race('hist_' + sha);
  assert.deepEqual(asked, ['/v3/live/race/' + sha]);
  assert.equal(result.winner, 'Pilot One');
  assert.deepEqual(result.qualifying.results.map(row => [row.driver, row.gap_ms]), [['Pilot One', 0], ['Left Before The Start', 500]]);
  assert.deepEqual([startsInRace(sha, first), startsNow(first), startsNow('other')], [6, 7, 3]);
});

test('an unknown race and a wrong number are errors', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', {status: 404}));
  await assert.rejects(race('hist_' + sha));
  await assert.rejects(race('hist_zzz'), /Invalid race/);
});
