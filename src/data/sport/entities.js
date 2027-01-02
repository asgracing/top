// Clubs, teams and championships: the published lists get their sports numbers from V3.
import {notLoaded} from '../../shared/not-loaded.js';
import {tr} from '../../ui/format.js';
import {sportJson} from './api.js';
import {front} from './front.js';
import {stampDate} from './rows.js';
import {fromOneRevision, people, pilotName, readPilots} from './state.js';

const nothingYet = {position: null, total_points: 0, race_count: 0, average_elo: null, average_sr: null};
const currentRoster = snapshot => /^club-[0-9]+-[0-9a-f]{16}$/.test(snapshot.pointer?.snapshot_id);
function withStanding(entity, standing, current) {
  const {members, recent, slug, ...numbers} = standing || nothingYet;
  const result = {...entity, ...numbers, total_points: Math.round((numbers.total_points || 0) * 100) / 100};
  if (!current) return result;
  // The last race can predate a transfer. The broker publishes the new roster and its averages together.
  const {members_count, average_elo, average_sr} = entity;
  return {...result, members_count, average_elo, average_sr};
}

function rosterStats(roster) {
  function mean(key, scale) {
    const values = roster.map(row => row[key]).filter(Number.isFinite);
    const total = values.reduce((sum, value) => sum + Math.round(value * scale), 0);
    return values.length ? Math.round(total / values.length) / scale : null;
  }
  return {members_count: roster.length, average_elo: mean('elo', 1), average_sr: mean('safety_rating', 100)};
}

/** context: general or a championship; snapshot: the published clubs and teams. */
export async function catalog(context, snapshot) {
  const standings = await sportJson('standings');
  const list = type => snapshot[type].map(entity => withStanding(entity, standings[context + '/' + type]?.[entity.public_id], currentRoster(snapshot)))
    .sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity) || a.slug.localeCompare(b.slug));
  return {...snapshot, clubs: list('clubs'), teams: list('teams')};
}

/** One club or team with the ratings of its pilots. */
export const entity = (type, snapshot) => fromOneRevision(async () => {
  const {detail} = snapshot, list = type.endsWith('s') ? type : type + 's';
  const standing = (await sportJson('standings'))['general/' + list]?.[detail.public_id], members = standing?.members || {};
  const current = currentRoster(snapshot);
  await readPilots(current ? detail.roster.map(member => member.public_id) : Object.keys(members));
  const ratings = (id, member) => ({
    race_number: people[id]?.race_number, elo_category_id: null, safety_category: null,
    elo_rating_after: member?.elo ?? null, safety_rating_after: member?.safety_rating ?? null,
  });
  // Since the clubs moved to V3 the published roster is the truth. Older snapshots knew only pilots with races.
  const roster = current
    ? detail.roster.map(member => {
      const id = member.public_id;
      return {...member, display_name: people[id] ? pilotName(id) : member.display_name,
        ...ratings(id, member)};
    })
    : Object.entries(members).map(([id, member]) => ({
      ...detail.roster.find(published => published.public_id === id), public_id: id, display_name: pilotName(id), ...member, ...ratings(id, member)}));
  const stats = current ? {...detail.rating, ...rosterStats(roster)} : detail.rating;
  return {...snapshot, detail: {...detail, roster, rating: withStanding(stats, standing, current), recent_races: standing?.recent || []}};
});

export const seasonText = season =>
  season.description_i18n ? {...season, description: tr(season.description_i18n.ru, season.description_i18n.en)} : season;

/** Finds the V3 protocols of the rounds that were published without a link. */
export async function linkRounds(season) {
  const result = seasonText(season);
  if (result.races.every(round => round.protocol)) return result;
  // Without the last races a round stays without a link, the table of the season is still shown.
  const {hourly} = await front().catch(notLoaded('links to the protocols', {hourly: []}));
  for (const round of result.races) {
    if (round.protocol) continue;
    const race = hourly.find(row => stampDate(row.stamp) === round.finished_at?.slice(0, 10) && row.track === round.track_code);
    if (race) Object.assign(round, {protocol: 'hist_' + race.sha, wet: race.wet ?? round.wet});
  }
  return result;
}
