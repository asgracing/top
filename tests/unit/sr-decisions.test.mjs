import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location ??= {pathname: '/', search: ''};
const {decisionsFor} = await import('../../src/features/safety/sr-breakdown.js');

const A = 'drv_000000000001', B = 'drv_000000000002', C = 'drv_000000000003', item = 'a'.repeat(64);
const incidents = [{incidentId: item, cars: [{raceNumber: 7, driverIds: [A]}, {raceNumber: 9, driverIds: [B]}]}];

test('a decision is shown to both sides of the incident and to nobody else', () => {
  const decisions = [{item, number: 3, at: 141000, car: 7, penalty: 'DT', clash: true, text: 'Удар сзади', pilots: [B], drivers: [A, B]}];
  for (const pilot of [A, B]) {
    const [shown] = decisionsFor(pilot, incidents, decisions);
    assert.match(shown.head, /№3/);
    assert.match(shown.verdict, /#7 · проезд по пит-лейну · за столкновение/);
    assert.equal(shown.text, 'Удар сзади');
  }
  assert.deepEqual(decisionsFor(C, incidents, decisions), []);
});

test('a racing incident without an episode of SR finds its drivers by the list', () => {
  const decisions = [{item: null, number: 1, at: 1000, car: null, penalty: null, text: '', pilots: [], drivers: [A]}];
  assert.match(decisionsFor(A, incidents, decisions)[0].verdict, /без штрафа/);
  assert.deepEqual(decisionsFor(B, incidents, decisions), []);
  assert.deepEqual(decisionsFor(A, incidents, undefined), []);
});
