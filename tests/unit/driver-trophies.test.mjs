import assert from 'node:assert/strict';
import test from 'node:test';
import {cupLevel, levelsHtml, shelfHtml, windowHtml} from '../../src/pages/driver/trophies.js';
import {parseBadges, parseTrophies} from '../../src/data/trophies.js';

const days = count => Array.from({length: count}, (_, index) => [`2026-12-${String(index % 28 + 1).padStart(2, '0')}`, index < 2 ? null : 100 + index]);
const titles = count => Array.from({length: count}, (_, index) => ({slug: `season-${index + 1}`, period: `2026-0${index + 1}`}));
const cups = html => (html.match(/<button/g) || []).length;

test('a cup is earned at its number of days and the next one is named', () => {
  assert.deepEqual(cupLevel(0), {earned: null, next: 1});
  assert.deepEqual(cupLevel(1), {earned: 1, next: 3});
  assert.deepEqual(cupLevel(19), {earned: 10, next: 20});
  assert.deepEqual(cupLevel(100), {earned: 100, next: null});
  assert.deepEqual(cupLevel(250), {earned: 100, next: null});
});

test('the shelf is absent without cups and shows the highest cup with the number of days', () => {
  for (const nothing of [null, undefined, {days: [], titles: []}]) assert.equal(shelfHtml(nothing, 'ru'), '');
  const html = shelfHtml({days: days(3), titles: []}, 'ru');
  assert.equal(cups(html), 1);
  assert.match(html, /day-3\.webp/);
  assert.match(html, /Пилот дня<\/b><span>3 раза/);
  assert.match(shelfHtml({days: days(1), titles: []}, 'en'), /Pilot of the day<\/b><span>1 time</);
  assert.match(shelfHtml({days: days(11), titles: []}, 'ru'), /<span>11 раз</);
});

test('two or three titles stand one by one and as a group for a narrow header, more of them only as a group', () => {
  const one = shelfHtml({days: [], titles: titles(1)}, 'ru'), three = shelfHtml({days: [], titles: titles(3)}, 'ru'), four = shelfHtml({days: [], titles: titles(4)}, 'ru');
  assert.equal(cups(one), 1);
  assert.match(one, /Чемпион<\/b><span>Январь 2026/);
  assert.doesNotMatch(one, /data-several/);
  assert.equal(cups(three), 4);
  assert.match(three, /data-several.*is-group.*3 раза/);
  assert.equal(cups(four), 1);
  assert.doesNotMatch(four, /data-several|is-group/);
  assert.match(four, /is-champion.*4 раза/);
});

test('the levels are hidden without data and tell how much is left', () => {
  assert.equal(levelsHtml(null, 'ru'), '');
  assert.match(levelsHtml({days: [], titles: []}, 'ru'), /До кубка «1»: ещё 1/);
  const html = levelsHtml({days: days(15), titles: []}, 'ru');
  assert.equal(html.match(/is-earned/g).length, 4);
  assert.match(html, /width:50%.*До кубка «20»: ещё 5/s);
  assert.match(levelsHtml({days: days(120), titles: []}, 'en'), /Every cup/);
});

test('the window lists the newest first and explains calculated days', () => {
  const html = windowHtml({days: days(4), titles: titles(2)}, 'ru');
  assert.ok(html.indexOf('04.12.2026') < html.indexOf('01.12.2026'));
  assert.ok(html.indexOf('Февраль 2026') < html.indexOf('Январь 2026'));
  assert.match(html, /103 очк\./);
  assert.match(html, /по расчёту/);
  assert.match(html, /победитель дня определён расчётом/);
  assert.doesNotMatch(windowHtml({days: days(4).slice(2), titles: []}, 'ru'), /расчёт|Чемпионаты/);
  assert.match(windowHtml({days: [], titles: titles(1)}, 'en'), /\/en\/hourly\/championship\/\?slug=season-1/);
});

test('days decided by Elo show the gain, and the note tells when the rule changed', () => {
  const html = windowHtml({days: [['2026-12-28', 323], ['2026-12-29', null, 1359]], titles: []}, 'ru');
  assert.match(html, /29\.12\.2026<\/time><b>\+1\s359 Elo</);
  assert.match(html, /323 очк\./);
  assert.match(html, /До 29\.12\.2026 победителя дня определяли очки/);
  assert.doesNotMatch(html, /по расчёту/);
  assert.doesNotMatch(windowHtml({days: [['2026-12-30', null, 5]], titles: []}, 'en'), /decided by points|calculated/);
  assert.deepEqual(parseTrophies({pilots: {a: {days: [['2026-12-29', null, 359], ['2026-12-28', 323, 'x']]}}}, 'a').days, [['2026-12-29', null, 359], ['2026-12-28', 323]]);
});

test('the list of trophies: an unknown pilot has none, broken rows are left out', () => {
  assert.equal(parseTrophies(null, 'a'), null);
  assert.equal(parseTrophies({pilots: {a: {days: 5}}}, 'a'), null);
  assert.deepEqual(parseTrophies({pilots: {}}, 'constructor'), {days: [], titles: []});
  const list = {pilots: {a: {days: [['2026-12-12', 251], ['2026-12-11', null], ['<b>', 1], null], titles: [{slug: 'july-2026', period: '2026-07'}, {slug: '"><b>', period: '2026-07'}, {slug: 'x', period: '2026-13'}]}}};
  assert.deepEqual(parseTrophies(list, 'a'), {days: [['2026-12-12', 251], ['2026-12-11', null]], titles: [{slug: 'july-2026', period: '2026-07'}]});
});

test('badges of the events stand on the shelf and in the window with the place', () => {
  const events = parseBadges({items: [{slug: 'first-lap', place: 14, badge: {ru: 'Первый <круг>', en: null}}, {slug: '../x', place: 1, badge: {ru: 'x'}}, {slug: 'none', place: 2, badge: null}]});
  assert.equal(events.length, 1);
  const shelf = shelfHtml({days: [], titles: [], events}, 'ru');
  assert.equal(cups(shelf), 1);
  assert.match(shelf, /event\.webp.*Один шанс<\/b><span>Первый &lt;круг&gt;/);
  assert.match(shelfHtml({days: [], titles: [], events: [events[0], events[0]]}, 'ru'), /2 ивента/);
  assert.match(windowHtml({days: [], titles: [], events}, 'en'), /\/en\/one-shot\/event\/\?id=first-lap.*14 place/);
  assert.deepEqual(parseBadges(null), []);
});
