import assert from 'node:assert/strict';
import test from 'node:test';
import {hintLines, historyHtml, markCount, markLabel, parseSanctions, summarizeSanctions} from '../../src/pages/driver/sanction-history.js';

const row = (kind, issued_at, ended_at = null, outcome = null, reason_code = null) => ({kind, issued_at, ended_at, outcome, reason_code});
const esc = value => String(value).replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);
const oldStrike = row('strike', '2026-06-01T10:00:00Z', '2026-07-31T10:00:00Z', 'expired', 'dangerous_driving');
const oldBan = row('ban', '2026-08-01T10:00:00Z', '2026-10-12T21:30:00Z', 'lifted');
const first = row('strike', '2026-11-20T10:00:00Z', null, null, 'intentional_contact');
const second = row('strike', '2026-12-01T10:00:00Z');
const scheduled = {state: 'scheduled', deadline: '2027-01-19T10:00:00Z'};
const html = (rows, status = scheduled, extra = {}) => historyHtml(parseSanctions(rows), status, {language: 'ru', esc, ...extra});

test('a missing or contradictory history claims nothing, an empty one is empty', () => {
  assert.deepEqual(parseSanctions([]), []);
  for (const bad of [undefined, null, {}, [row('kick', null)], [row('ban', 'yesterday')], [row('ban', null, '2026-10-12T21:30:00Z')],
    [row('ban', null, null, 'lifted')], [row('ban', null, null, 'cancelled')]]) assert.equal(parseSanctions(bad), null);
});

test('the newest sanction comes first and one without a date comes last', () => {
  assert.deepEqual(parseSanctions([oldStrike, row('ban', null), second, first]), [second, first, oldStrike, row('ban', null)]);
});

test('the mark tells a ban from strikes and from the past', () => {
  assert.equal(summarizeSanctions([oldStrike, oldBan]).state, 'past');
  assert.equal(summarizeSanctions([oldBan, first]).state, 'strike');
  assert.equal(summarizeSanctions([row('ban', null)]).state, 'ban');
  assert.equal(summarizeSanctions([first, second, second]).state, 'ban');
  assert.equal(markLabel('past', 'ru'), 'Были санкции');
  assert.equal(markCount(summarizeSanctions([oldStrike, oldBan])), 2);
  assert.equal(markCount(summarizeSanctions([oldStrike, oldBan, first])), 1);
  assert.equal(markCount(summarizeSanctions([oldStrike, row('ban', null)])), null);
});

test('the hint says when the last sanction ended, in Moscow time', () => {
  assert.deepEqual(hintLines(summarizeSanctions([oldStrike, first, oldBan]), 'ru'), [
    {name: 'Баны', total: 1, note: 'снят 13.10.2026'}, {name: 'Страйки', total: 2, note: 'действует 1, сгорел 31.07.2026'}]);
  assert.deepEqual(hintLines(summarizeSanctions([row('ban', null)]), 'en'), [{name: 'Bans', total: 1, note: 'active'}]);
});

test('only the oldest active strike has a date of expiry', () => {
  const page = html([first, second, oldStrike]);
  assert.match(page, /Сгорит 19\.01\.2027/);
  assert.equal(page.match(/Сгорит 19/g).length, 1);
  assert.match(page, /после предыдущего/);
  assert.match(page, /Опасное вождение/);
  assert.match(page, /60 дней<\/dd>/);
  assert.match(html([first, second, second], {state: 'paused'}), /Отсчёт остановлен/);
});

test('a ban with a term shows its end and is called ended, not burnt', () => {
  const activeBan = {reason: 'Бан на 7 дней, до 01.01.2027 12:00 МСК. Таран на старте'};
  const page = html([row('ban', '2026-12-25T09:00:00Z')], scheduled, {activeBan});
  assert.match(page, /7 дней, до 01\.01\.2027 12:00 МСК<\/dd>/);
  assert.match(page, /sanction-reason">Таран на старте</);
  assert.doesNotMatch(page, /Бессрочно/);
  assert.match(html([row('ban', '2026-12-01T09:00:00Z')], scheduled, {activeBan: {reason: 'Таран'}}), /Бессрочно/);
  assert.match(html([row('ban', '2026-08-01T10:00:00Z', '2026-08-08T10:00:00Z', 'expired')]), /Истёк/);
});

test('the comment is shown only for a ban in force and is escaped', () => {
  const activeBan = {reason: '<img src=x>'};
  assert.match(html([row('ban', null)], scheduled, {activeBan}), /&#60;img src=x&#62;/);
  assert.match(html([row('ban', null)]), /дата не сохранилась/);
  assert.doesNotMatch(html([oldBan], scheduled, {activeBan}), /img/);
});
