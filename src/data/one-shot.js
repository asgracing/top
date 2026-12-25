// One-off events «Один шанс». The list and the protocols are published by the calendar service,
// the sign-up belongs to the account service: it knows the Steam account, which the page never sees.
import {normalizeEntries, normalizeEvent, normalizeResults} from '../features/one-shot/event-model.js';
import {createHttpClient} from '../shared/http-client.js';
import {AUTH, HOURLY} from './addresses.js';
import {siteState} from './site-state.js';

const client = createHttpClient({defaultTimeoutMs: 10000});
const fresh = {cache: 'no-store', retries: 1};

/** All announced and past events. Throws when the list cannot be read. */
export async function loadEvents() {
  const answer = await client.requestJson(HOURLY + 'events.json', fresh);
  if (!Array.isArray(answer?.items)) throw Error('events.json: no list');
  return answer.items.map(normalizeEvent).filter(Boolean);
}

const entriesOf = event => `${AUTH}events/${event.slug}/entries`;
export async function loadEntries(event) {
  const list = normalizeEntries(await client.requestJson(entriesOf(event), {...fresh, credentials: 'include'}), event);
  if (!list) throw Error('entries: no list');
  return list;
}

/** Signs the pilot up or takes the entry back; answers with the new list. A refusal has the reason in "reason". */
export async function changeEntry(event, join) {
  const response = await fetch(entriesOf(event), {method: join ? 'PUT' : 'DELETE', credentials: 'include', cache: 'no-store',
    headers: {Accept: 'application/json', 'X-CSRF-Token': siteState().auth?.csrfToken || ''}, signal: AbortSignal.timeout(12000)});
  const answer = await response.json().catch(() => null), list = response.ok ? normalizeEntries(answer, event) : null;
  if (!list) throw Object.assign(Error('entry: HTTP ' + response.status), {reason: answer?.detail || null, status: response.status});
  return list;
}

export const loadResults = async event => normalizeResults(await client.requestJson(`${HOURLY}events/${event.slug}.json`, fresh), event);

/** Covers and pictures of prizes that the organizer has added. */
export const mediaHref = name => HOURLY + 'events/media/' + name;
