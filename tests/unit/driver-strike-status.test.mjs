import assert from 'node:assert/strict';
import test from 'node:test';
import {describeStrikeStatus, parseStrikeStatus} from '../../src/pages/driver/strike-status.js';

const id = 'drv_000000000001';
const deadline = '2027-02-08T13:41:32Z';
const now = Date.parse('2026-12-10T14:00:00Z');
const status = (count, state, next = null) => ({
  public_id: id, active_strikes: count, decay_state: state, next_decay_at: next,
});

test('renders the Main deadline in Moscow time in both site languages', () => {
  const parsed = parseStrikeStatus(status(2, 'scheduled', deadline), id);
  assert.equal(parsed.count, 2);
  assert.match(describeStrikeStatus(parsed, 'ru', now), /08\.02\.2027,? 16:41 МСК/);
  assert.match(describeStrikeStatus(parsed, 'en', now), /08\/02\/2027,? 16:41 Moscow time/);
  assert.match(describeStrikeStatus(parsed, 'ru', Date.parse(deadline)), /Ожидаем подтверждения/);
});

test('distinguishes a frozen clock, zero strikes and unsafe or missing data', () => {
  assert.match(describeStrikeStatus(parseStrikeStatus(status(3, 'paused'), id), 'ru', now), /приостановлен/);
  assert.match(describeStrikeStatus(parseStrikeStatus(status(0, 'none'), id), 'ru', now), /нет/);
  assert.match(describeStrikeStatus(parseStrikeStatus(status(1, 'unavailable'), id), 'ru', now), /недоступен/);
  for (const bad of [status(3, 'scheduled', deadline), status(0, 'paused'), status(1, 'scheduled', '2027-02-08'),
    {...status(1, 'scheduled', deadline), public_id: 'drv_000000000002'}]) {
    assert.equal(parseStrikeStatus(bad, id), null);
  }
});
