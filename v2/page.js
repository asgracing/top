// What every page of the site has: sign-in and news in the header, side columns, windows and the background.
// The home page adds its blocks in home.js, all other pages are drawn by pages/controller.js.
import {startSiteData} from '../src/app/site-data.js';
import {notLoaded} from '../src/shared/not-loaded.js';
import {refreshServers} from '../src/data/servers.js';
import {siteState, subscribe} from '../src/data/site-state.js';
import {startBackground} from './background.js';
import {showDialog} from './dialog.js';
import {createHeader} from './header.js';
import {$, car, changed, date, driverHref, esc, hasSideColumns, isHome, label, language, number, pageHref, pilotById, privacy, rating, screen, text} from './page-tools.js';
import {ownScreens} from './pages/screens.js';
import {isReference, showReference, showTrackGuide} from './reference.js';
import {serverAdmission} from './server-admission.js';
import {serverSessionLabel} from './server-session.js';
import {mountSideColumns} from './side-columns.js';
import {entityHref, languageHref, isRulesHash} from './site-routing.js';
import {presentation} from './windows.js';

const followsServers = hasSideColumns || screen === 'servers';

const movedTo = entityHref(location, language);
if (movedTo) location.replace(movedTo);
// Links to an appeal are sent by the Discord bot and open the moderation page.
const appeal = new URLSearchParams(location.search).get('srCase');
if (/^[a-f0-9]{32}$/.test(appeal || '') && screen !== 'moderation')
  void import('../src/features/safety/appeal-api.js').then(({appealsPage}) => location.replace(appealsPage('&srCase=' + appeal)));

// The laboratory page of the authorization service opens in the same language.
try { localStorage.setItem('asgV2Language', language); } catch {}
// A picture that is not there must not leave the sign of a broken file. Such events do not rise, so they are caught on the way down.
document.addEventListener('error', ({target}) => { if (target.matches?.('img[data-hide-broken]')) target.hidden = true; }, true);
// The content policy is only observed: what it would forbid is written to the log of the server, once for a source.
const forbidden = new Set();
document.addEventListener('securitypolicyviolation', ({effectiveDirective: rule, blockedURI}) => {
  const from = /^(https?|wss?):/.test(blockedURI) ? new URL(blockedURI).origin : blockedURI.split(':')[0], key = rule + ' ' + from;
  // Extensions of the browser are not the site.
  if (forbidden.has(key) || forbidden.size > 9 || /extension/.test(from)) return;
  forbidden.add(key);
  void fetch('/policy-note?' + new URLSearchParams({rule, from}), {keepalive: true}).catch(() => {});
});
// The other language opens with the same card, filter or tab, so the address is taken at the last moment.
function updateLanguageLinks() {
  for (const link of document.querySelectorAll('.v2-language a')) link.href = languageHref(link.dataset.language);
}
updateLanguageLinks();
for (const name of ['pointerover', 'focusin', 'click']) $('language').addEventListener(name, updateLanguageLinks);

const newsHref = item => pageHref('news/article/') + '?slug=' + encodeURIComponent(item.slug || item.id);
const header = createHeader({$, esc, text, number, rating, driverHref, privacy, newsHref});
if (hasSideColumns) mountSideColumns();

function openServers(key, trigger) {
  void presentation.openServer(key, trigger);
  // A signed-in pilot sees places of the cars, they must be fresh.
  if (!key || siteState().auth?.authenticated === true) void refreshServers();
}

/** Blocks of the home page that other pages only link to. */
const homeBlock = {leaderboard: 'championship', bestlaps: 'bestlaps', safety: 'worst-safety', clubs: 'clubs-teams-stats'};
const goHome = place => location.assign(pageHref('') + '#' + place);

function openWindow(button) {
  const key = button.dataset.modal;
  if (isReference(key)) void showReference(key, button);
  else if (key === 'event') void presentation.openEvent(button);
  else if (key === 'online') void presentation.openOnline(button);
  else if (key === 'servers') openServers(null, button);
  else if (key === 'announce1') showTrackGuide(button);
  else if (key.startsWith('announce')) {
    showDialog(button.textContent, `<p>${text('Подробности будут опубликованы в новостях.', 'Details will be published in the news.')}</p>`
      + `<a href="${pageHref('news/')}">${label('news')}</a>`, button);
  }
}

document.addEventListener('click', event => {
  const find = selector => event.target.closest(selector);
  const badge = find('button[data-rating]'), server = find('[data-server]'), button = find('#v2-site-shell [data-modal]');
  if (badge && !badge.disabled) return void presentation.openRating(pilotById(badge.dataset.driver), badge.dataset.rating, badge);
  if (server) return openServers(server.dataset.server, server);
  if (button) {
    event.preventDefault();
    return openWindow(button);
  }
  if (find('[data-cookie-settings]')) window.ASGLegal?.openSettings();
  if (isHome) return;
  const table = find('[data-ranking-nav]');
  if (table) goHome(homeBlock[table.dataset.rankingNav]);
  if (find('[data-about-nav]')) goHome('about-server');
  if (find('[data-tour-start]')) {
    event.preventDefault();
    goHome('tour');
  }
});
document.addEventListener('click', event => {
  // Addresses in reports and appeals are written by people: such a link must never run a script.
  if (event.target.closest?.('a[href]')?.protocol === 'javascript:') event.preventDefault();
}, true);

const references = {'#elo-about': 'elo', '#safety-about': 'safety'};
function openByAddress() {
  const key = isRulesHash(location.hash) ? 'rules' : references[location.hash];
  if (key) void showReference(key);
  else if ($('modal').open && $('modal').dataset.kind === 'rules') $('modal').close();
}
addEventListener('hashchange', openByAddress);

subscribe(state => {
  changed('header', [state.auth, state.signIn, state.news, state.invitations, state.unreadNews], () => {
    header.update(state);
    // Keep the welcome card out of the first load and skip it after the holiday.
    if (state.signIn !== 'loading' && state.news.some(item => item.bannerUntil > Date.now())) {
      void import('./news-banner.js').then(module => module.showNewsBanner(siteState(), newsHref))
        .catch(notLoaded('news banner'));
    }
  });
  changed('open server', [state.servers, state.serversStale, state.auth?.authenticated, state.auth?.driver?.sr], presentation.refreshServer);
});
// Only the texts of the clocks change every second; the cards and the data stay as they are.
if (followsServers) setInterval(() => {
  if (document.hidden) return;
  const {servers, serversStale} = siteState();
  for (const node of document.querySelectorAll('[data-live-session]')) {
    const server = servers.find(({key}) => key === node.dataset.liveSession);
    if (server?.online && !server.stale && !serversStale && server.server?.source === 'acc-local-telemetry')
      node.textContent = serverSessionLabel(server, label, {compact: node.dataset.compact === 'true'});
  }
}, 1000);

startSiteData({servers: followsServers, donations: hasSideColumns});
openByAddress();

if (!isHome) {
  startBackground();
  // Start loading the guide alongside the page. A pilot need not wait for the
  // reporting tools to download before seeing the next hint.
  const continueTour = location.hash.startsWith('#tour-') && ['hourly', 'servers', 'driver'].includes(screen);
  const guide = continueTour ? import('./guide.js').catch(notLoaded('guide')) : null;
  if (continueTour && screen === 'driver') {
    // The controller will import the same module when it creates the profile.
    void import('./pages/views/driver-tools.js').catch(notLoaded('profile tools'));
  }
  const view = document.getElementById('page-view');
  // Pages with a ready text need nothing more.
  const interactive = !view.hasAttribute('data-ready-page');
  if (interactive) {
    const show = ownScreens[screen] || (await import('./pages/controller.js')).startPage;
    await show({presentation, showDialog, esc, text, label, date, number, rating, car, language, subscribe, serverAdmission,
      screen, view, center: document.querySelector('.center-column')});
  }
  if (guide && location.hash.startsWith('#tour-')) (await guide)?.openGuide();
  if (interactive) {
    // Buttons "report" and "copy the link" of races and profiles.
    (await import('./reports/index.js')).installReports();
  }
}
