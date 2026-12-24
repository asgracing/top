import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createDriverAffiliationsLoader} from '../../src/pages/clubs-teams/affiliation-index-cache.js';

const fixture = new URL('../fixtures/clubs-teams-public/', import.meta.url);
const read = async path => JSON.parse(await readFile(new URL(path, fixture), 'utf8'));
const pointer = await read('current.json');
const club = await read('snapshots/fixture-run-1/details/clubs/asg-racing.json');
const team = await read('snapshots/fixture-run-1/details/teams/asg-factory.json');

globalThis.location = {origin: 'https://asgracing.ru', hostname: 'asgracing.ru', href: 'https://asgracing.ru/', pathname: '/', search: ''};
let copy = 0;
/** A fresh module with its own memory and a server that gives what `state` holds. */
async function site(t) {
  const state = {calls: [], pointer: structuredClone(pointer), fail: null,
    details: {[`details/clubs/${club.slug}.json`]: structuredClone(club), [`details/teams/${team.slug}.json`]: structuredClone(team)}};
  t.mock.method(globalThis, 'fetch', async address => {
    const path = new URL(String(address), location.href).pathname;
    state.calls.push(path.split('/').at(-1));
    if (state.fail?.(path)) return Response.json({error: 'not_found'}, {status: 404});
    return Response.json(path.endsWith('/current.json') ? state.pointer : state.details);
  });
  return {state, clubs: await import('../../src/data/clubs.js?copy=' + ++copy)};
}

test('one document gives the club and the team of every pilot', async t => {
  const {state, clubs} = await site(t);
  assert.equal(clubs.memberOf(club.roster[0].public_id, 'club'), undefined);
  await clubs.loadMembers();
  for (const detail of [club, team]) for (const {public_id: id} of detail.roster)
    assert.deepEqual(clubs.memberOf(id, detail.entity_type), {name: detail.display_name, slug: detail.slug});
  assert.deepEqual(state.calls, ['current.json', 'details.json']);
  await clubs.loadMembers();
  assert.deepEqual(state.calls, ['current.json', 'details.json', 'current.json'], 'the same snapshot is not read twice');
});

test('a new snapshot replaces joins, leaves and names', async t => {
  const {state, clubs} = await site(t);
  await clubs.loadMembers();
  const left = club.roster[0].public_id, run = 'fixture-run-2';
  state.pointer = {...state.pointer, rating_run_id: run, manifest: `snapshots/${run}/manifest.json`, content_sha256: 'c'.repeat(64)};
  for (const [path, detail] of Object.entries(state.details)) state.details[path] = {...detail,
    rating: {...detail.rating, rating_run_id: run}, roster: detail.roster.filter(member => member.public_id !== left)};
  const changed = state.details[`details/clubs/${club.slug}.json`];
  changed.display_name = 'Новое имя';
  changed.roster.push({...club.roster[0], public_id: 'driver-joined', display_name: 'Новый пилот'});
  await clubs.loadMembers();
  assert.equal(clubs.memberOf(left, 'club'), undefined);
  assert.equal(clubs.memberOf('driver-joined', 'club').name, 'Новое имя');
});

test('one wrong record hides only itself and is asked again', async t => {
  const {state, clubs} = await site(t);
  const path = `details/teams/${team.slug}.json`;
  state.details[path].status = 'rejected';
  await clubs.loadMembers();
  assert.ok(clubs.memberOf(club.roster[0].public_id, 'club'));
  assert.equal(clubs.memberOf(team.roster[0].public_id, 'team'), undefined);
  state.details[path] = structuredClone(team);
  await clubs.loadMembers();
  assert.ok(clubs.memberOf(team.roster[0].public_id, 'team'));
});

test('an unavailable list keeps the last known clubs and recovers', async t => {
  const {state, clubs} = await site(t);
  await clubs.loadMembers();
  state.fail = path => path.endsWith('/current.json');
  await assert.rejects(clubs.loadMembers());
  assert.ok(clubs.memberOf(club.roster[0].public_id, 'club'));
  state.fail = null;
  await clubs.loadMembers();
});

test('simultaneous readers share one request; an answer from before a reset is not kept', async () => {
  let release, reads = 0;
  const gate = new Promise(resolve => { release = resolve; });
  const load = createDriverAffiliationsLoader({
    readPointer: async () => ({snapshot_id: 'a'}),
    readSnapshot: async () => { const value = ++reads; if (value === 1) await gate; return {value, cacheable: true}; },
  });
  const old = load();
  assert.equal(load(), old);
  await new Promise(resolve => setImmediate(resolve));
  load.invalidate();
  assert.equal(await load(), 2);
  release();
  await assert.rejects(old, /affiliation_snapshot_invalidated/);
  assert.equal(await load(), 2);
});
