import {withScore} from '../src/data/activity-score.js';
import {DATA} from '../src/data/addresses.js';
import {siteState, subscribe} from '../src/data/site-state.js';
import {activityDays, currentPlayers, serverGroups} from './activity-metrics.js';

// The widget and dialog share one selection. Keep global uniques on the existing V3 home feed.
const root = DATA + 'activity/v1/';
const validKey = key => /^[a-z0-9-]{1,64}$/.test(key);
let mode = 'unique', server = 'all';
let catalog = {servers: [], required: []}, reading = false, nextCatalog = 0;
let initialDays = [], last = 0, data, pending, failed = false, initialized = false;
const listeners = new Set();
const publish = () => listeners.forEach(fn => fn());
const primary = () => mode === 'unique' && server === 'all';
const msk = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit'});
export const today = () => msk.format(new Date());

async function get(file) {
  const response = await fetch(root + file + '.json', {credentials: 'omit', cache: 'no-cache', signal: AbortSignal.timeout(10000)});
  if (!response.ok) throw new Error('Activity unavailable');
  return response.json();
}

// A tiny catalog keeps both menus in sync, including across Moscow midnight.
function loadCatalog() {
  if (reading || Date.now() < nextCatalog) return;
  reading = true;
  nextCatalog = Date.now() + 60000;
  get('servers').then(doc => {
    if (doc.version !== 1 || !Array.isArray(doc.servers) || !doc.servers.every(validKey)) return;
    if (!Array.isArray(doc.required) || !doc.required.every(validKey)) return;
    const through = doc.popularity?.through;
    if (through && Number.isFinite(Date.parse(through))) {
      const midnight = Date.parse(through + 'T00:00:00+03:00') + 2 * 86400000;
      nextCatalog = Math.max(nextCatalog, Math.min(midnight, Date.now() + 900000));
    }
    if (JSON.stringify(catalog) === JSON.stringify(doc)) return;
    catalog = doc;
    publish();
  }).catch(() => {
    // Keep the previous order if the catalog is temporarily unavailable.
  }).finally(() => { reading = false; });
}

// A slow answer for a previous scope must never replace the current graph.
export function refreshActivity(force = false) {
  loadCatalog();
  if (pending || (!force && Date.now() - last < 60000)) return;
  const request = pending = {mode, server};
  failed = false;
  last = Date.now();
  get(mode + '-' + server).then(doc => {
    if (pending !== request) return;
    const days = activityDays(doc, mode, server);
    data = {days: mode === 'unique' ? withScore(days) : days, lastSample: doc.last_sample};
  }).catch(() => {
    if (pending === request) failed = true;
  }).finally(() => {
    if (pending === request) {
      pending = null;
      publish();
    }
  });
}

export function selectActivity(nextMode, nextServer) {
  if (!['online', 'unique'].includes(nextMode) || !validKey(nextServer)) return;
  if (mode === nextMode && server === nextServer) return;
  mode = nextMode;
  server = nextServer;
  pending = null;
  failed = false;
  data = null;
  last = 0;
  refreshActivity();
  publish();
}

export function activityState() {
  const home = siteState(), base = primary() && !data;
  const days = data?.days || (base ? initialDays : []);
  return {mode, server, days, lastSample: data?.lastSample,
    busy: !days.length && Boolean(pending || (base && home.loading.home)),
    failed: base ? home.loading.homeError && !pending : failed,
    stale: failed && Boolean(data)};
}

export function liveCount() {
  if (server === 'all' && !catalog.required.length) return null;
  return currentPlayers(siteState(), server, catalog.required);
}

function serverMenu(text, esc, prefix, widget) {
  const locale = text('ru', 'en');
  const source = new Map(siteState().servers.map(s => [s.key, s.label]));
  const [ranked, other, archive] = serverGroups(source, catalog, server, locale);
  const instance = key => key.match(/-dedic(?:-(\d+))?$/);
  function title(key, short = false) {
    if (key === 'all') return short ? text('Все', 'All') : text('Все серверы', 'All servers');
    if (key.startsWith('copy-')) return text('Архив', 'Archive') + ' · ' + key.slice(5);
    const suffix = instance(key);
    const tag = suffix && '#' + (suffix[1] || '1');
    if (short && key === 'hourly') return text('Часовые', 'Hourly');
    if (short) return tag || (source.get(key) || key).replace(/ - | · /g, ' ').replace(/Live Leaderboard/i, 'LL').replace(/SR Gainer/i, 'SR');
    if (key === 'hourly') return text('Часовые гонки', 'Hourly races');
    const label = source.get(key) || (tag ? text('Сервер', 'Server') : key);
    return tag ? label + ' · ' + tag : label;
  }
  const format = new Intl.NumberFormat(locale, {maximumFractionDigits: 1});
  function option(key) {
    const count = ranked.includes(key) ? format.format(catalog.popularity.totals[key] / 7) : '';
    const label = title(key) + (count ? ' — ' + count + text(' в день', ' per day') : '');
    return '<option value="' + esc(key) + '"' + (key === server ? ' selected' : '') + '>' + esc(label) + '</option>';
  }
  const group = (name, keys) => keys.length ? '<optgroup label="' + name + '">' + keys.map(option).join('') + '</optgroup>' : '';
  const options = option('all') + group(text('Уникальные пилоты в день · 7 дней', 'Daily unique drivers · 7 days'), ranked)
    + group(catalog.popularity ? text('Без гонок за неделю', 'No races this week') : text('Серверы', 'Servers'), other)
    + group(text('Архив', 'Archive'), archive);
  const select = '<select id="' + prefix + '-server" data-activity-server aria-label="' + text('Сервер', 'Server') + '">' + options + '</select>';
  if (!widget) return select;
  const name = esc(title(server));
  return '<div class="fit-select" title="' + name + '"><span class="short-server" aria-hidden="true">' +
    esc(title(server, true)) + '</span><span class="full-server" aria-hidden="true">' + name + '</span>' + select + '</div>';
}

export function activityFilters(text, esc, prefix, caption = '') {
  const widget = prefix === 'v2-widget';
  const buttons = ['unique', 'online'].map(key => {
    const unique = key === 'unique';
    const label = unique ? text('Уникальные пилоты', 'Unique drivers') : text('Онлайн', 'Online');
    const full = !unique && widget ? text('Средний онлайн', 'Average online') : label;
    const short = unique ? text('Уникальные', 'Unique') : label;
    const content = widget ? '<span class="wide-label">' + full + '</span><span class="compact-label">' + short + '</span>' : label;
    return '<button type="button" data-activity-mode="' + key + '" title="' + full + '" aria-label="' + full +
      '" aria-pressed="' + (mode === key) + '">' + content + '</button>';
  }).join('');
  return '<div class="activity-filters"><div class="activity-modes" role="group" aria-label="' +
    text('Показатель', 'Metric') + '">' + buttons + '</div>' + serverMenu(text, esc, prefix, widget) + caption + '</div>';
}

export function watchActivity(listener) {
  listeners.add(listener);
  if (initialized) return;
  initialized = true;
  if (document.getElementById('v2-activity-widget')) loadCatalog();
  let signature, previousDays, previousLoading, date = today();
  subscribe(state => {
    const key = JSON.stringify(state.servers.map(row => [row.key, row.label]));
    if (signature !== key || previousDays !== state.onlineDays || previousLoading !== state.loading.home) {
      signature = key;
      if (previousDays !== state.onlineDays) initialDays = withScore(state.onlineDays);
      previousDays = state.onlineDays;
      previousLoading = state.loading.home;
      publish();
    }
    for (const node of document.querySelectorAll('[data-activity-current]')) {
      const value = String(liveCount() ?? '—');
      if (node.textContent !== value) node.textContent = value;
    }
  });
  const tick = () => {
    if (document.hidden) return;
    if (today() !== date) {
      date = today();
      nextCatalog = 0;
      publish();
    }
    if (document.getElementById('v2-activity-widget')) {
      loadCatalog();
      if (last) refreshActivity();
    }
  };
  setInterval(tick, 15000);
  document.addEventListener('visibilitychange', tick);
}
