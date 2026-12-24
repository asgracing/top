// «I want to race»: one vote of a browser for a race, the same on the home page and in the calendar.
import {createHourlyVotesClient} from '../shared/hourly-votes-client.js';
import {createStorage} from '../shared/storage.js';
import {DATA} from './addresses.js';

const MONTH = 30 * 24 * 60 * 60 * 1000, KEY = 'hourlyVoteState';
const storage = () => createStorage('asg.top.v1', localStorage);

/** Another tab writes to this key of the storage when the visitor votes there. */
export const voteStorageKey = 'asg.top.v1:' + KEY;

// Votes given before 2026-10 belong to this number of the browser.
function oldVoterId() {
  try {
    const saved = localStorage.getItem('hourlyVoteVoterId') || '';
    try { return JSON.parse(saved)?.value || ''; } catch { return saved.trim(); }
  } catch { return ''; }
}

// An answer that hangs must not keep the buttons locked.
const request = (url, options) => fetch(url,
  /(?:votes|voter-token)$/.test(new URL(url).pathname) ? {...options, signal: AbortSignal.timeout(12000)} : options);

export const client = createHourlyVotesClient({apiBase: DATA + 'hourly-votes-api', request, getLegacyVoterId: oldVoterId});

async function answerOf(reply) {
  const response = await reply;
  if (!response.ok) throw Error('HTTP ' + response.status);
  return response.json();
}

/** {count, voted} by the number of the race. */
export async function readVotes(ids) {
  const {items} = await answerOf(client.load(ids));
  return Object.fromEntries(ids.map(id => [id, {count: items?.[id]?.votes ?? 0, voted: Boolean(items?.[id]?.already_voted)}]));
}

export async function sendVote(id, wanted) {
  const answer = await answerOf(wanted ? client.vote(id) : client.unvote(id));
  return {count: answer?.votes, voted: Boolean(answer?.already_voted)};
}

/** What this browser knew last time: the button is right before the answer comes. */
export function rememberedVote(id) {
  const saved = storage().get(KEY, {})?.[id];
  return saved ? {count: Number(saved.votes) || 0, voted: Boolean(saved.already_voted)} : null;
}
export function rememberVote(id, {count, voted}) {
  storage().set(KEY, {...storage().get(KEY, {}), [id]: {event_id: id, votes: count, already_voted: voted}}, {ttlMs: MONTH});
}
