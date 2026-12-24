// Starts the reads that a page needs. Everything arrives independently: a slow answer holds back only its own block.
import {loadDonations} from '../data/donations.js';
import {loadNews, showNews} from '../data/news.js';
import {loadNextRace, showRememberedVote} from '../data/next-race.js';
import {startServers} from '../data/servers.js';
import {startSession} from '../data/session.js';
import {change} from '../data/site-state.js';
import {loadSportHome} from '../data/sport-home.js';
import {voteStorageKey} from '../data/votes.js';
import {NEWS_READ_LEGACY_STORAGE_KEY, NEWS_READ_STORAGE_KEY} from '../../news-read-state.js';

/** home: the blocks of the home page; servers: the list of servers; donations: the left column. */
export function startSiteData({home, servers, donations}) {
  change({loading: {home, hourly: home, homeError: false}});
  void startSession();
  void loadNews();
  if (servers) void startServers();
  if (donations) void loadDonations();
  if (home) {
    void loadNextRace();
    void loadSportHome();
  }
  // Another tab of the site read the news or voted.
  addEventListener('storage', ({key}) => {
    if (key === voteStorageKey) showRememberedVote();
    if (key === NEWS_READ_STORAGE_KEY || key === NEWS_READ_LEGACY_STORAGE_KEY) showNews();
  });
}
