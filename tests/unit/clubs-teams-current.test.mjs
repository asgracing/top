import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog, entity} from '../../src/data/sport/entities.js';

const pointer = {snapshot_id: 'club-8-aaaaaaaaaaaaaaaa'};
const team = {slug: 'team', public_id: 't', members_count: 4, average_elo: 1399, average_sr: 6.13};
const roster = [[1182,6],[1354,4.04],[1339,8.82],[1719,5.64]].map(([elo, safety_rating], i) =>
  ({public_id: 'pilot' + i, elo, safety_rating, role: i === 1 ? 'captain' : 'member'}));

function sport(t) {
  const previous = {members_count: 3, average_elo: 1471, average_sr: 6.17, race_count: 101, position: 2,
    total_points: 1855.5, members: {pilot1: {}, pilot2: {}, pilot3: {}}, recent: [{points: 1}]};
  const standings = Object.fromEntries(['general','hourly','championship'].map(key => [key + '/teams', {t: previous}]));
  t.mock.method(globalThis, 'fetch', async url => {
    assert.ok(['/v3/api/revision','/v3/api/standings'].includes(url));
    return Response.json(url.endsWith('/revision') ? {version: 'v'} : standings);
  });
}

test('the current team takes precedence over the previous race in all three lists and detail', async t => {
  sport(t);
  for (const context of ['general','hourly','championship']) {
    const result = await catalog(context, {pointer, teams: [team], clubs: []});
    assert.deepEqual(result.teams[0], {...team, position: 2, total_points: 1855.5, race_count: 101});
  }
  const {detail} = await entity('team', {pointer, detail: {...team, roster}});
  assert.equal(detail.roster[0].elo_rating_after, 1182);
  assert.equal(detail.roster[0].safety_rating_after, 6);
  assert.equal(detail.rating.members_count, 4);
  assert.equal(detail.rating.average_elo, 1399);
  assert.equal(detail.rating.average_sr, 6.13);
  assert.equal(detail.rating.total_points, 1855.5);
  assert.deepEqual(detail.recent_races, [{points: 1}]);
});

test('new club without races counts every member and averages available values separately', async t => {
  sport(t);
  const rows = [{public_id:'one', elo:null, safety_rating:0}, {public_id:'two', elo:1200, safety_rating:null}];
  const {detail} = await entity('club', {pointer, detail: {public_id:'c', roster:rows}});
  assert.equal(detail.rating.members_count, 2);
  assert.equal(detail.rating.average_elo, 1200);
  assert.equal(detail.rating.average_sr, 0);
  assert.equal(detail.rating.race_count, 0);
  assert.equal(detail.roster[0].elo_rating_after, null);
});
