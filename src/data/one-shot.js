// One-off events «Один шанс». The cards and the sign-up come from the account service: it receives them from the calendar
// and knows the Steam account, which the page never sees.
import {fromProtocol, normalizeEntries, normalizeEvent, normalizeResults} from '../features/one-shot/event-model.js';
import {createHttpClient} from '../shared/http-client.js';
import {AUTH} from './addresses.js';
import {siteState} from './site-state.js';

const client = createHttpClient({defaultTimeoutMs: 10000});
const fresh = {cache: 'no-store', retries: 1};
/** Files are named by their content, so the browser may keep them. */
const fileHref = name => AUTH + 'events/files/' + name;

/** All announced and past events. Throws when the list cannot be read. */
export async function loadEvents() {
  const answer = await client.requestJson(AUTH + 'events', {retries: 1});
  if (!Array.isArray(answer?.items)) throw Error('events: no list');
  return answer.items.map(normalizeEvent).filter(Boolean);
}

const entriesOf = event => `${AUTH}events/${event.slug}/entries`;
export async function loadEntries(event) {
  const list = normalizeEntries(await client.requestJson(entriesOf(event), {...fresh, credentials: 'include'}), event);
  if (!list) throw Error('entries: no list');
  return list;
}

/**
 * Asks to sign the pilot up or to take the entry back. The list in the answer still shows the state before it and has
 * me.pending: the calendar accepts the request within seconds. A refusal has the reason in "reason".
 */
export async function changeEntry(event, join) {
  const response = await fetch(entriesOf(event), {method: join ? 'PUT' : 'DELETE', credentials: 'include', cache: 'no-store',
    headers: {Accept: 'application/json', 'X-CSRF-Token': siteState().auth?.csrfToken || ''}, signal: AbortSignal.timeout(12000)});
  const answer = await response.json().catch(() => null), list = response.ok ? normalizeEntries(answer, event) : null;
  if (!list) throw Object.assign(Error('entry: HTTP ' + response.status), {reason: answer?.detail || null, status: response.status});
  return list;
}

/** The table of a rated event is the protocol of the sport database; an unrated one has a file of its own. */
export async function loadResults(event) {
  if (event.results) return normalizeResults(await client.requestJson(fileHref(event.results), {retries: 1}), event);
  if (!event.raceId) return null;
  const {race} = await import('./sport/races.js');
  return normalizeResults(fromProtocol(await race(event.raceId)), event);
}

/** Covers and pictures of prizes that the organizer has added. */
export const mediaHref = fileHref;
