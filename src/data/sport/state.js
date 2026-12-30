// What the page has already read from V3, and the rule that all parts of one answer come from one revision.
import {readStarts, sportJson} from './api.js';

/** Names of pilots by public_id. */
export let people = {};
let starts = null;
let everybodyRevision = null, frontVersion = null, nameVersion = null;
let everybodyRead = Promise.resolve();
const lists = new Map();

export const pilotName = id => people[id]?.driver || '—';
export const rememberPilot = row =>
  { people[row.pilot] = {pilot: row.pilot, driver: row.driver, code: row.code, race_number: row.race_number}; };

/** Races of a pilot before the calibration ends; undefined while nothing is known. */
export const startsNow = pilot => starts?.now?.[pilot];
export function rememberStarts(now) {
  starts = {now: {...starts?.now, ...now}, then: starts?.then || {}};
}
export const startsInRace = (race, pilot) => starts?.then?.[race + ':' + pilot];
export const addStarts = answer => { starts = {now: {...starts?.now, ...answer.now}, then: {...starts?.then, ...answer.then}}; };

/** Keeps a long list until the revision changes. */
export function listOnce(key, read) {
  if (!lists.has(key)) lists.set(key, read());
  return lists.get(key);
}

/** The first answer of the page: names of the visible pilots and their numbers of races. */
export function useFront(front) {
  // A name can be approved or released between two races.
  if ((front.nameVersion ?? null) !== nameVersion) {
    nameVersion = front.nameVersion ?? null;
    frontVersion = everybodyRevision = null;
    lists.clear();
  }
  if (everybodyRevision === front.version) return;
  if (frontVersion === front.version) {
    // The same races: what was read since then stays.
    Object.assign(people, front.people);
    starts = {now: {...starts?.now, ...front.now}, then: starts?.then || {}};
    return;
  }
  frontVersion = front.version;
  everybodyRevision = null;
  lists.clear();
  people = {...front.people};
  starts = {now: front.now, then: {}};
}

// Names and races of everybody: only for searches, sorting and filters.
function readEverybody(revision) {
  everybodyRead = everybodyRead.catch(() => {}).then(async () => {
    if (everybodyRevision === revision) return;
    const [names, answer] = await Promise.all([sportJson('people'), readStarts()]);
    lists.clear();
    people = names;
    starts = answer;
    everybodyRevision = revision;
  });
  return everybodyRead;
}
export const everybodyIsRead = revision => everybodyRevision === revision;

const revisionNow = async () => (await sportJson('revision')).version;

/**
 * Runs a read and repeats it when a new race was published in the middle, at most four times.
 * read(revision) - returns the whole answer; needsEverybody - whether names of all pilots are read first.
 */
export async function fromOneRevision(read, {needsEverybody = false} = {}) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const revision = await revisionNow();
    if (!revision) throw Error('Missing sport revision');
    if (needsEverybody) await readEverybody(revision);
    try {
      const answer = await read(revision);
      if ((!needsEverybody || everybodyIsRead(revision)) && await revisionNow() === revision) return answer;
    } catch (error) {
      if (await revisionNow() === revision) {
        everybodyRevision = null;
        throw error;
      }
    }
  }
  throw Error('Race results are being updated. Please retry.');
}

/** Names of the given pilots, without the list of everybody when there are not too many of them. */
export async function readPilots(ids) {
  const wanted = [...new Set(ids)].filter(id => /^drv_[a-f0-9]{12}$/.test(id)).sort();
  if (!wanted.length) return;
  const answer = wanted.length > 200 ? null : await sportJson('pilots/' + wanted.join(',')).catch(() => null);
  if (!answer) return readEverybody(await revisionNow());
  Object.assign(people, answer.people);
  rememberStarts(answer.now);
}
export const rememberPeople = found => { Object.assign(people, found); };
