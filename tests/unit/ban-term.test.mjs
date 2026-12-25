import assert from 'node:assert/strict';
import test from 'node:test';
import {banReason, banTermChoices, dayCount, readBanDays, splitBanTerm} from '../../src/shared/ban-term.js';
import {sanctionPair} from '../../v2/reports/model.js';

test('the choice gives days, no end date or nothing', () => {
  assert.equal(readBanDays('', ''), undefined);
  assert.equal(readBanDays('7', '30'), 7);
  assert.equal(readBanDays('forever', '30'), null);
  assert.equal(readBanDays('custom', ' 21 '), 21);
  for (const wrong of ['', '0', '366', '-1', '1.5', '7d', undefined]) assert.equal(readBanDays('custom', wrong), undefined);
  assert.equal(banTermChoices('ru')[0][0], '', 'no length is assumed');
});

test('days are declined', () => {
  assert.deepEqual([1, 3, 7, 11, 21, 90].map(days => dayCount(days, 'ru')), ['1 день', '3 дня', '7 дней', '11 дней', '21 день', '90 дней']);
  assert.deepEqual([1, 21].map(days => dayCount(days, 'en')), ['1 day', '21 days']);
});

test('the term is read from the text of Main, a ban without an end keeps its text', () => {
  const text = 'Бан на 7 дней, до 01.01.2027 12:00 МСК. Таран на старте';
  assert.deepEqual(splitBanTerm(text), {term: {days: 7, until: '01.01.2027 12:00'}, comment: 'Таран на старте'});
  assert.deepEqual(splitBanTerm('Просил бан на 7 дней'), {term: null, comment: 'Просил бан на 7 дней'});
  assert.deepEqual(splitBanTerm(null), {term: null, comment: ''});
  assert.equal(banReason(text, 'ru'), text);
  assert.equal(banReason(text, 'en'), 'Ban for 7 days, until 01.01.2027 12:00 Moscow time. Таран на старте');
});

test('a verdict names the length of the ban', () => {
  assert.deepEqual(sanctionPair({sanction: 'ban', ban_days: 30}), ['Бан на 30 дней', 'Ban for 30 days']);
  assert.deepEqual(sanctionPair({sanction: 'ban'}), ['Бан', 'Ban']);
});
