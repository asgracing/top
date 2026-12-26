import test from 'node:test';
import assert from 'node:assert/strict';
import {activityDays, activityWeek, currentPlayers, serverGroups} from '../../v2/activity-metrics.js';
import {periodsForActivity} from '../../v2/online-activity-model.js';

const payload = {version: 1, mode: 'online', server: 'all', days: [
  {date: '2026-12-01', hours: [[8, 1, 60, 60, 0], [9, 3, 0, 0, 1]]},
  {date: '2026-12-03', hours: [[8, 2, 0, 0, 1]]}
]};

test('Averages are per minute, not per hour or per day. Missing is distinct from zero.', () => {
  const days = activityDays(payload, 'online', 'all');
  const daily = periodsForActivity(days, 'days', 'online');
  assert.deepEqual(daily.map(d => d.average), [15, null, 0]);
  assert.deepEqual(daily.map(d => d.maximum), [60, null, 0]);
  const [month] = periodsForActivity(days, 'months', 'online');
  assert.equal(month.average, 10);
  assert.equal(month.samples, 6);
  assert.equal(month.peakAt, '2026-12-01T08:00');
  assert.equal(month.partial, true);
  assert.equal(month.observedDays, 2);
  assert.deepEqual(activityWeek(days, '2026-12-03', 'online').map(d => d.value), [null, null, null, null, 15, null, 0]);
});

test('Invalid counters, duplicate hours, wrong server or mode never become zeroes', () => {
  for (const hours of [[[24, 1, 5, 5, 0]], [[1, 2, 9, 4, 3]], [[9, 0, 0, 0, 0]], [[1,1,2,2,0], [1,1,5,5,2]]]) {
    const days = [{date:'2026-12-01', hours}];
    assert.throws(() => activityDays({...payload, days}, 'online', 'all'));
  }
  assert.throws(() => activityDays(payload, 'online', 'main'));
  assert.throws(() => activityDays(payload, 'unique', 'all'));
});

test('Current scope excludes incomplete rosters and distinguishes stopped servers', () => {
  const row = (key, n) => ({key, server: {status:'online', delivery:'direct', telemetry_state:'live', drivers_connected:n, roster_complete:true}});
  const state = {servers:[row('a', 5), row('b', 3)]};
  assert.equal(currentPlayers(state, 'all'), 8);
  assert.equal(currentPlayers(state, 'a'), 5);
  assert.equal(currentPlayers(state, 'all', ['a', 'b', 'other']), null);
  state.servers[1].server.roster_complete = false;
  assert.equal(currentPlayers(state, 'all'), null);
  assert.equal(currentPlayers(state, 'a'), 5);
  Object.assign(state.servers[1].server, {status:'offline', telemetry_state:'offline', players_online:0});
  assert.equal(currentPlayers(state, 'all'), 5);
  state.serversStale = true;
  assert.equal(currentPlayers(state, 'a'), null);
});

test('The unique driver week has seven calendar slots across the new year', () => {
  const days = [{date:'2026-12-31', unique_players:100}, {date:'2027-01-02', unique_players:0}];
  assert.deepEqual(activityWeek(days, '2027-01-02', 'unique').slice(-3).map(d => d.value), [100, null, 0]);
});

test('Both server pickers rank by the last seven full days with consistent ties and archives last', () => {
  const names = new Map([['main','Main'],['hourly','Hourly'],['s10','Server 10'],['s2','Server 2']]);
  const catalog = {required:['main','s10','s2','new'], servers:['archive','main','hourly','s2','s10'],
    popularity:{totals:{s10:24,s2:24,main:23,hourly:78,archive:7000}}};
  assert.deepEqual(serverGroups(names, catalog, 's2', 'en'),
    [['hourly','s2','s10','main'],['new'],['archive']]);
  assert.deepEqual(serverGroups(names, {...catalog,popularity:null}, 'all', 'en'),
    [[],['hourly','main','new','s2','s10'],['archive']]);
  assert.deepEqual(serverGroups([], {servers:[],required:[]}, 'prior', 'en'), [[],[],['prior']]);
});
