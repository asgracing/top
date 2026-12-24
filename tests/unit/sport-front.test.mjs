import assert from 'node:assert/strict';
import test from 'node:test';

const row = (pilot, sr) => ({pilot, sr, elo: 1500});
const answers = {
  'front/short': {version: 1, safety: [row('a', 9)], people: {a: {pilot: 'a', driver: 'A'}}, now: {a: 5}},
  'front/compact': {version: 1, people: {}, now: {}, safety: {pilot: ['a', 'b'], sr: [9, 1], elo: [1500, 900],
    person_driver: ['A', 'B'], person_code: [null, null], person_race_number: [1, 2], known: [1, 1], now: [5, 1]}},
};
// Every case gets its own copy of the module: it remembers what the page has asked for.
let copy = 0;
async function open(broken = []) {
  const asked = [];
  globalThis.window = {};
  globalThis.fetch = async address => {
    const name = address.replace('/v3/api/', '');
    asked.push(name);
    return {ok: !broken.includes(name) && name in answers, json: async () => answers[name]};
  };
  return {asked, ...await import('../../src/data/sport/front.js?copy=' + ++copy), ...await import('../../src/data/sport/state.js')};
}

test('the page starts with the short answer and asks for everybody only when a table needs it', async () => {
  const {front, asked, pilotName, startsNow} = await open();
  assert.equal((await front()).safety.length, 1);
  await front();
  assert.deepEqual(asked, ['front/short']);
  assert.equal((await front({whole: true})).safety.length, 2);
  await front();
  assert.deepEqual(asked, ['front/short', 'front/compact']);
  assert.equal(pilotName('b'), 'B');
  assert.equal(startsNow('b'), 1);
});

test('a short answer that comes late does not take the names of the whole one away', async () => {
  const {front, pilotName} = await open();
  const first = front(), whole = front({whole: true});
  await Promise.all([whole, first]);
  assert.equal(pilotName('b'), 'B');
});

test('a service without the short answer gives the long one', async () => {
  const {front, asked} = await open(['front/short']);
  assert.equal((await front()).safety.length, 2);
  assert.deepEqual(asked, ['front/short', 'front/compact']);
});
