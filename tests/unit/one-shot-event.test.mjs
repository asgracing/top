import assert from 'node:assert/strict';
import test from 'node:test';
import {askAgainIn, calendarFile, entryState, eventStage, fromProtocol, litLamps, nextEvent, normalizeEntries, normalizeEvent, normalizeResults, pastEvents, prizeOf, programme, timeLeft} from '../../src/features/one-shot/event-model.js';

import {titleParts} from '../../src/features/one-shot/event-model.js';

test('the highlighted weight includes the value and its unit in both languages', () => {
  assert.deepEqual(titleParts('Aston Martin · −600 кг'), ['Aston Martin ·', '−600\u00a0кг']);
  assert.deepEqual(titleParts('Paul Ricard · -600 kg'), ['Paul Ricard ·', '-600\u00a0kg']);
  assert.deepEqual(titleParts('Night Race'), ['Night', 'Race']);
  assert.deepEqual(titleParts('Spa'), ['Spa', '']);
});

const HOUR = 3600000, DAY = 24 * HOUR;
const raw = (more = {}) => ({
  slug: 'first-lap', name: {ru: 'Первый круг года', en: 'First lap'}, theme: 'winter', damage_percent: 0, restrictor_percent: 20, badge: {ru: 'Знак'},
  prizes: [{from: 4, to: 10, kind: 'pro', days: 30}, {from: 1, to: 1, kind: 'prize', title: {ru: 'Приз'}, image: '0123456789abcdef01234567.webp'}],
  entry: {mode: 'entries', opens_at: '2026-12-20T12:00', closes_at: '2027-01-02T20:00', places: 2, queue: true},
  race: {date: '2027-01-02', start_time_local: '20:00', track_code: 'spa', session: {practice_duration_minutes: 60, qualifying_duration_minutes: 20, race_duration_minutes: 90, pre_race_waiting_time_seconds: 120}},
  ...more,
});
const event = normalizeEvent(raw()), start = Date.UTC(2027, 0, 2, 17);
const list = (count, more = {}) => normalizeEntries({places: 2, entries: Array.from({length: count}, (_, index) => ({name: 'P' + index, queue: index > 1 ? index - 1 : null})), ...more}, event);

test('an event is read in Moscow time, a broken one is dropped', () => {
  assert.equal(event.startsAt, start);
  assert.equal(event.opensAt, start - HOUR);
  assert.equal(event.greenAt, start + 22 * 60000);
  assert.equal(event.finishAt, event.greenAt + 90 * 60000);
  assert.deepEqual(event.prizes.map(prize => prize.from), [1, 4]);
  assert.equal(event.badge.en, 'Знак');
  for (const broken of [null, {}, raw({slug: '../x'}), raw({name: null}), raw({race: {date: '2027-01-02'}})]) assert.equal(normalizeEvent(broken), null);
  assert.equal(normalizeEvent(raw({cover: '../../secret.webp', theme: 'x'})).cover, null);
});

test('the page follows the time and the published status', () => {
  const at = value => eventStage(event, value);
  assert.deepEqual([start - 2 * HOUR, start - 60000, start, event.greenAt, event.finishAt].map(at), ['before', 'practice', 'live', 'live', 'waiting']);
  assert.equal(eventStage(normalizeEvent(raw({status: 'official'})), start + DAY), 'official');
  assert.equal(eventStage(normalizeEvent(raw({status: 'cancelled'})), start - DAY), 'cancelled');
  assert.equal(programme(event, event.greenAt).find(step => step.on).key, 'race');
  assert.equal(programme(event, start - 2 * HOUR).some(step => step.on), false);
});

test('the section shows the running or the nearest event, finished ones are past', () => {
  const later = normalizeEvent(raw({slug: 'later', race: {...raw().race, date: '2027-02-01'}}));
  const cancelled = normalizeEvent(raw({slug: 'cancelled', status: 'cancelled', race: {...raw().race, date: '2027-01-01'}}));
  assert.equal(nextEvent([later, cancelled, event], start - DAY).slug, 'first-lap');
  assert.equal(nextEvent([later, event], start + HOUR).slug, 'first-lap');
  assert.equal(nextEvent([later, event], start + DAY).slug, 'later');
  assert.deepEqual(pastEvents([later, cancelled, event], start + DAY).map(item => item.slug), ['first-lap']);
});

test('every state of the sign-up button', () => {
  const now = start - DAY, state = (entries, moment = now, of = event) => entryState(of, entries, moment);
  assert.equal(state(null), 'ready');
  assert.equal(state(list(1)), 'ready');
  assert.equal(state(list(2)), 'queue');
  assert.equal(state(list(2), now, normalizeEvent(raw({entry: {...raw().entry, queue: false}}))), 'full');
  assert.equal(state(list(1, {me: {blocked: 'sr', required_sr: 3.3, sr: 2.4}})), 'blocked');
  assert.equal(state(null, Date.UTC(2026, 11, 1)), 'soon');
  assert.equal(state(list(1), start), 'closed');
  assert.equal(state(null, now, normalizeEvent(raw({entry: {mode: 'open'}}))), 'open');
  const own = normalizeEntries({places: 1, entries: [{name: 'A'}, {name: 'B', queue: 1, me: true}]}, event);
  assert.equal(state(own), 'queued');
  assert.equal(own.taken, 1);
  // The pilot keeps seeing the place after the sign-up is closed.
  assert.equal(state(normalizeEntries({places: 1, entries: [{name: 'A', me: true}]}, event), start), 'signed');
  assert.equal(normalizeEntries({detail: 'x'}, event), null);
});

test('a request on its way hides the button until the calendar answers', () => {
  const now = start - DAY, waiting = pending => entryState(event, list(2, {me: {pending}}), now);
  assert.equal(waiting('join'), 'joining');
  assert.equal(waiting('leave'), 'leaving');
  assert.equal(waiting(null), 'queue');
  // The answer counts even when the sign-up has closed in the meantime.
  assert.equal(entryState(event, list(1, {me: {pending: 'join'}}), start), 'joining');
  assert.equal(list(1, {me: {refused: 'entry_full'}}).me.refused, 'entry_full');
  assert.deepEqual([0, 20000, 600000].map(askAgainIn), [1000, 5000, 30000]);
});

test('times of the calendar service are read in UTC', () => {
  const of = normalizeEvent(raw({entry: {...raw().entry, opens_at: '2026-12-20T09:00:00Z', closes_at: '2027-01-02T17:00:00Z'}}));
  assert.equal(of.entry.closesAt, start);
  assert.equal(of.entry.opensAt, event.entry.opensAt);
});

test('rewards come from the places of the event and only for a finish', () => {
  assert.equal(prizeOf(event, 1).kind, 'prize');
  assert.equal(prizeOf(event, 10).kind, 'pro');
  assert.equal(prizeOf(event, 11), null);
  const results = normalizeResults({rows: [{position: 1, name: 'A'}, {position: 4, name: 'B', finished: false}]}, event);
  assert.equal(results.rows[0].prize.kind, 'prize');
  assert.equal(results.rows[1].prize, null);
  assert.equal(results.finished, 1);
  assert.equal(normalizeResults({rows: []}, event), null);
});

test('files of an event have names made of their content', () => {
  const file = '0123456789abcdef01234567';
  assert.equal(event.prizes[0].image, file + '.webp');
  assert.equal(normalizeEvent(raw({cover: '../secret.png', results: 'first-lap.json'})).cover, null);
  assert.equal(normalizeEvent(raw({results: 'first-lap.json'})).results, null);
  assert.equal(normalizeEvent(raw({results: file + '.json'})).results, file + '.json');
});

test('the table of a rated event comes from the sport protocol', () => {
  const row = (position, id, laps, more = {}) => ({position, public_id: id, driver: 'P' + id, car_model_id: 32, laps: Array(laps).fill(0), counted_for_stats: true, ...more});
  // Pilot b rejoined: two lines of the protocol are one pilot here, and everybody after them moves up.
  const results = normalizeResults(fromProtocol({race_id: 'hist_x', results: [row(1, 'a', 20, {best_lap_ms: 140000}), row(3, 'b', 18, {best_lap_ms: 139000, points: 20, elo_rating_delta: -4}),
    row(4, 'c', 15), row(2, 'b', 1), row(5, 'd', 14), row(6, 'e', 0, {counted_for_stats: false})]}), event);
  assert.deepEqual(results.rows.map(line => [line.position, line.id, line.finished]), [[1, 'a', true], [2, 'b', true], [3, 'c', true], [4, 'd', false], [5, 'e', false]]);
  assert.deepEqual([results.started, results.finished, results.best.ms, results.rows[1].gapLaps, results.rows[1].elo], [4, 3, 139000, 2, -4]);
  assert.equal(results.raceId, 'hist_x');
});

test('lamps, the countdown and the calendar file', () => {
  assert.deepEqual([6, 4.5, 3.5, 2.5, 1.5, .5].map(days => litLamps(event, start - days * DAY)), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(timeLeft(start, start - 2 * DAY - 3 * HOUR - 5000), {days: 2, clock: '03:00:05'});
  assert.equal(timeLeft(start, start + 1).clock, '00:00:00');
  const file = calendarFile(event, 'ru');
  assert.match(file, /DTSTART:20270102T170000Z\r\n/);
  assert.match(file, /SUMMARY:ASG Racing: Первый круг года\r\n/);
});
