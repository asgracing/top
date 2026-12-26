import test from 'node:test';
import assert from 'node:assert/strict';
import {addStarts, startsNow, startsInRace} from '../../src/data/sport/state.js';

const id = 'drv_123456789abc';
const search = () => import('../../src/data/sport/ratings.js');
const pilot = {pilot: id, driver: 'Тест & #1', elo: 2000, sr: 3, wins: 1, races: 4, rank: 12};
const response = body => ({ok: true, json: async () => body});

test('pilot lookup needs one page, preserves previous calibration and marks bans', async t => {
  const urls = [];
  globalThis.location = {pathname: '/'};
  globalThis.window = {};
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    if (path.endsWith('bans.json')) return response({items: [{public_id: id}]});
    assert.equal(options.credentials, 'omit');
    urls.push(path);
    return response({page: 2, total_items: 11, total_pages: 2, now: {[id]: 2}, items: [pilot]});
  });
  addStarts({now: {other: 3}, then: {'race:other': 1}});
  const {ranking} = await search();
  const result = await ranking('leaderboard', 2, '', {query: ' Тест & #1 '});
  assert.deepEqual(urls, ['/v3/api/page/board/search/2?q=' + new URLSearchParams({q: pilot.driver}).toString().slice(2)]);
  assert.equal(result.total_items, 11);
  assert.equal(result.items[0].public_id, id);
  assert.equal(result.items[0].driver, pilot.driver);
  assert.equal(result.items[0].is_banned, true);
  assert.equal(result.items[0].win_rate, 25);
  assert.equal(startsNow(id), 2);
  assert.equal(startsNow('other'), 3);
  assert.equal(startsInRace('race', 'other'), 1);
});

test('temporary errors never trigger an automatic download of every pilot', async t => {
  const urls = [];
  t.mock.method(globalThis, 'fetch', async path => {
    if (path.endsWith('bans.json')) return response({items: []});
    urls.push(path);
    return {ok: false, status: 503};
  });
  const {ranking} = await search();
  await assert.rejects(ranking('leaderboard', 1, '', {query: '#007'}), /search unavailable/);
  assert.deepEqual(urls, ['/v3/api/page/board/search/1?q=%23007']);
});
