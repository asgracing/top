// Clubs and teams: whose member a pilot is, and the ratings of both.
import {createDriverAffiliationsLoader} from '../pages/clubs-teams/affiliation-index-cache.js';
import {validateCurrentPointer} from '../pages/clubs-teams/catalog-model.js';
import {validateEntityDetail} from '../pages/clubs-teams/detail-model.js';
import {loadPublicRatingSnapshot} from '../pages/clubs-teams/rating-model.js';
import {createHttpClient} from '../shared/http-client.js';
import {CLUBS} from './addresses.js';
import {change, siteState} from './site-state.js';

const client = createHttpClient({defaultTimeoutMs: 12000});

const DETAIL = /^details\/(club|team)s\/([a-z0-9][a-z0-9-]{0,127})\.json$/;
// {pilot: {club: {name, slug}, team: {name, slug}}}
function membersOf(details) {
  const members = new Map();
  for (const {entity_type: kind, display_name: name, slug, roster} of details)
    for (const {public_id: id} of roster || [])
      if (id) members.set(id, {...members.get(id), [kind]: {name, slug}});
  return members;
}

async function readSnapshot(pointer) {
  // The folder of a snapshot never changes, so the browser may keep this file.
  const details = await client.requestJson(`${CLUBS}/snapshots/${pointer.snapshot_id}/details.json`, {retries: 1});
  let complete = true;
  const good = Object.entries(details).flatMap(([path, detail]) => {
    const [, entityType, slug] = path.match(DETAIL) || [];
    // One wrong record must not hide the clubs of all other pilots.
    try { return [validateEntityDetail(detail, {entityType, slug, ratingRunId: pointer.rating_run_id})]; }
    catch { complete = false; return []; }
  });
  return {cacheable: complete, value: membersOf(good)};
}

const readMembers = createDriverAffiliationsLoader({
  readPointer: async () => validateCurrentPointer(await client.requestJson(CLUBS + '/current.json', {cache: 'no-store', retries: 1})),
  readSnapshot,
});
let members = new Map();

/** Asks whether the lists of clubs changed; the tables are drawn again only after a change. */
export async function loadMembers() {
  const fresh = await readMembers();
  if (fresh === members) return;
  members = fresh;
  change({affiliationsRevision: siteState().affiliationsRevision + 1});
}
/** The club or the team of a pilot: {name, slug} or undefined. */
export const memberOf = (id, kind) => members.get(id)?.[kind];

const ratings = new Map();
const pending = new Map();
/** context: general, hourly or championship. */
export function clubRatings(context) {
  if (!pending.has(context)) {
    const previous = ratings.get(context);
    pending.set(context, loadPublicRatingSnapshot({client, dataBaseUrl: CLUBS, context, previous}).then(snapshot => {
      ratings.set(context, snapshot);
      if (context === 'general' && snapshot !== previous) change({clubs: snapshot, clubsError: false});
      return snapshot;
    }).finally(() => pending.delete(context)));
  }
  return pending.get(context);
}
