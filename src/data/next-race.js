// The next hourly race for the home page and the vote for it.
import {notLoaded} from '../shared/not-loaded.js';
import {hourlyEventId, selectNextHourlyAnnouncement} from '../features/hourly/announcement-model.js';
import {createHttpClient} from '../shared/http-client.js';
import {isTeamRace, teamRaceUrl} from '../shared/team-racing-client.js';
import {parseAsgTimestamp} from '../shared/time.js';
import {isEnglish} from '../ui/format.js';
import {HOURLY} from './addresses.js';
import {change, siteState} from './site-state.js';
import {readVotes, rememberedVote, rememberVote, sendVote} from './votes.js';

// src/early/next-race.js asks for both files while the scripts are still loading.
async function read(name) {
  try {
    return await window.asgFirstRace?.[name]
      || await createHttpClient({defaultTimeoutMs: 12000}).requestJson(HOURLY + name + '.json', {cache: 'no-store', retries: 1});
  } catch (error) { return notLoaded(name)(error); }
}

const showVotes = part => change({votes: {...siteState().votes, ...part}});

async function loadVotes(id) {
  const known = rememberedVote(id);
  if (known) showVotes(known);
  try {
    const vote = (await readVotes([id]))[id];
    rememberVote(id, vote);
    showVotes({...vote, error: false});
  } catch { showVotes({count: null, voted: false, error: true}); }
}

export async function loadNextRace() {
  const [announcement, schedule] = await Promise.all([read('announcement'), read('schedule')]);
  const race = selectNextHourlyAnnouncement(announcement, schedule), id = hourlyEventId(race);
  const start = race ? parseAsgTimestamp(`${race.date}T${race.start_time_local}`) : null;
  change({announcement: race, schedule, targetMs: start?.getTime() ?? null, voteDisabled: !id,
    loading: {...siteState().loading, hourly: false}});
  if (id) await loadVotes(id);
}

/** Votes for the next race or takes the vote back; teams have a page of their own. */
export async function toggleVote() {
  const {announcement: race, votes} = siteState(), id = hourlyEventId(race);
  if (isTeamRace(race)) { location.assign(teamRaceUrl(race, isEnglish() ? 'en' : 'ru')); return; }
  if (!id || votes.pending) return;
  showVotes({pending: true, error: false});
  try {
    const vote = await sendVote(id, !votes.voted);
    vote.count ??= votes.count;
    rememberVote(id, vote);
    showVotes({...vote, pending: false});
  } catch { showVotes({pending: false, error: true}); }
}

/** The visitor voted in another tab. */
export function showRememberedVote() {
  const known = rememberedVote(hourlyEventId(siteState().announcement));
  if (known) showVotes({...known, error: false});
}
