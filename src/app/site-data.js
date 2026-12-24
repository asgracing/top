// Starts the reads that every page needs. Everything arrives independently: a slow answer holds back only its own block.
import {loadDonations} from '../data/donations.js';
import {loadNews, showNews} from '../data/news.js';
import {startServers} from '../data/servers.js';
import {startSession} from '../data/session.js';
import {NEWS_READ_LEGACY_STORAGE_KEY, NEWS_READ_STORAGE_KEY} from '../../news-read-state.js';

/** servers: the list of servers; donations: the left column. */
export function startSiteData({servers, donations}) {
  void startSession();
  void loadNews();
  if (servers) void startServers();
  if (donations) void loadDonations();
  // Another tab of the site read the news.
  addEventListener('storage', ({key}) => {
    if (key === NEWS_READ_STORAGE_KEY || key === NEWS_READ_LEGACY_STORAGE_KEY) showNews();
  });
}
