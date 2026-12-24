// The home page. What all pages share is in page.js.
import './page.js';
import {siteState, subscribe} from '../src/data/site-state.js';
import {loadHomeBlocks} from '../src/app/home-data.js';
import {startBackground} from './background.js';
import {pushDialog, showDialog} from './dialog.js';
import {mountHomeVersion} from './home-version.js';
import {mountNextRace} from './home/next-race.js';
import {chooseTable, mountRanking} from './home/ranking.js';
import {mountStats} from './home/stats.js';
import {mountWinner} from './home/winner.js';
import {$, car, date, esc, language, number, pageHref, text} from './page-tools.js';
import {presentation} from './windows.js';

// The partner counts visits from phones apart.
const partner = $('top'), phone = matchMedia('(max-width: 760px)'), partnerHref = partner.href;
const choosePartnerHref = () => { partner.href = phone.matches ? partner.dataset.mobileHref : partnerHref; };
choosePartnerHref();
phone.addEventListener('change', choosePartnerHref);

mountWinner();
mountNextRace();
mountStats();
mountRanking();

/** Code of a rarely used part: loaded once, asked again after a failure. */
function onDemand(load) {
  let loading = null;
  return () => loading ||= load().catch(error => { loading = null; throw error; });
}
const recentRaces = onDemand(async () => {
  const [{createRecentRaces}, {installReports}] = await Promise.all([import('./recent-races.js'), import('./reports/index.js'), presentation.ready()]);
  installReports();
  return createRecentRaces({$, getModel: siteState, presentation, showDialog, pushDialog, esc, text, date, number, car, classic: pageHref, language});
});
const guide = onDemand(async () => {
  const [{createGuide}, {default: texts}] = await Promise.all([import('./guide.js'), import('./guide-texts.js')]);
  return createGuide({$, copy: texts[language]});
});
const run = (part, method, ...details) => void part().then(it => it[method](...details))
  .catch(error => console.error('Part of the home page is unavailable', error));

function showAbout() {
  document.querySelector('.about-more').open = true;
  $('about-server').scrollIntoView({block: 'start'});
}
$('recent-races').addEventListener('click', event => run(recentRaces, 'open', event.currentTarget));
$('event-calendar').addEventListener('click', event => run(recentRaces, 'openCalendar', event.currentTarget));
document.addEventListener('click', event => {
  if (event.target.closest('[data-about-nav]')) showAbout();
  if (event.target.closest('[data-tour-start]')) {
    event.preventDefault();
    run(guide, 'open');
  }
});

const tables = {championship: 'leaderboard', bestlaps: 'bestlaps', 'worst-safety': 'safety', 'clubs-teams-stats': 'clubs'};
function openByAddress() {
  const place = decodeURIComponent(location.hash.slice(1));
  if (tables[place]) {
    chooseTable(tables[place]);
    $('ranking').scrollIntoView({block: 'start'});
  } else if (place === 'tour') run(guide, 'open');
  else if (place === 'about-server') showAbout();
}
addEventListener('hashchange', openByAddress);

const version = mountHomeVersion({language});
// The photo behind the page waits for the data of the first screen.
subscribe(({loading}) => { if (!loading.home) startBackground(); });
loadHomeBlocks();
openByAddress();
await version.ready;
