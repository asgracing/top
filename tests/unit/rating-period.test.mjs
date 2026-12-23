import test from 'node:test';
import assert from 'node:assert/strict';
import {moscowDay,periodDays,periodPoints,periodSummary,periodSummaryHtml,periodControls,setHistoryDay} from '../../v2/rating-period.js';

const text = ru => ru;
const now = Date.parse('2026-12-23T09:00:00+03:00');
const race = (stamp, rating, delta) => ({date: new Date(stamp), rating, delta});
const history = [
  race('2026-12-16T23:59:00+03:00', 2000, 20),
  race('2026-12-17T00:01:00+03:00', 2030, 30),
  race('2026-12-22T20:00:00+03:00', 2010, -20),
  race('2026-12-23T00:30:00+03:00', 2050, 40),
];

test('days follow the Moscow calendar', () => {
  assert.equal(moscowDay(Date.parse('2026-12-22T21:00:00Z')), '2026-12-23');
  assert.deepEqual(periodDays({period: '7'}, now), {from: '2026-12-17', to: '2026-12-23'});
  assert.deepEqual(periodDays({period: '7', offset: 1}, now), {from: '2026-12-10', to: '2026-12-16'});
  assert.deepEqual(periodPoints(history, {period: '1'}, now), [history[3]]);
  assert.deepEqual(periodPoints(history, {period: '7'}, now), history.slice(1));
});

test('a custom range includes both days, in any order', () => {
  const view = {period: 'range', from: '2026-12-22', to: '2026-12-17'};
  assert.deepEqual(periodPoints(history, view, now), history.slice(1, 3));
  assert.deepEqual(periodDays({period: 'range', from: '2026-12-20'}, now), {from: '2026-12-20', to: '2026-12-23'});
  assert.equal(periodDays({period: 'range'}, now), null);
});

test('the total equals the sum of race changes', () => {
  assert.deepEqual(periodSummary(history), {before: 1980, after: 2050, races: 70, count: 4, manual: 0});
  assert.equal(periodSummary([]), null);
});

test('a manual SR correction between races is shown apart', () => {
  const points = [race('2026-12-20T10:00:00Z', 4.5, 0.1), race('2026-12-21T10:00:00Z', 6.05, 0.05)];
  assert.deepEqual(periodSummary(points), {before: 4.4, after: 6.05, races: 0.15, count: 2, manual: 1.5});
  assert.match(periodSummaryHtml(points, {kind: 'sr', period: 'all'}, text, now), /Ручные корректировки<\/span><b class="positive">\+1\.50/);
  assert.doesNotMatch(periodSummaryHtml(history, {kind: 'elo', period: 'all'}, text, now), /корректировки/);
});

test('an empty period says so and can be paged back', () => {
  const view = {kind: 'elo', period: '1', offset: 2};
  const html = periodSummaryHtml(periodPoints(history, view, now), view, text, now);
  assert.match(html, /Нет гонок в этом периоде/);
  assert.match(html, /21\.12\.2026/);
  assert.match(html, /data-history-step="older"/);
});

test('a typed date starts from the shown period and waits for the full year', () => {
  const view = {kind: 'elo', period: '7', offset: 0};
  assert.equal(setHistoryDay(view, 'from', '0002-12-20', now), false);
  assert.equal(view.period, '7');
  assert.equal(setHistoryDay(view, 'from', '2026-12-20', now), true);
  assert.deepEqual(view, {kind: 'elo', period: 'range', offset: 0, from: '2026-12-20', to: '2026-12-23'});
  assert.match(periodControls(view, text, now), /data-history-day="from" value="2026-12-20"/);
});
