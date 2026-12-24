// The state of the game servers: asked every five seconds, every second while somebody looks at the servers.
import {hourlySrRequirement} from '../features/hourly/entry-requirements.js';
import {ServerStatusContinuity} from '../features/server-status/continuity.js';
import {followServerStatus, isInstanceStatusStale, isServerStatusStale} from '../features/server-status/freshness.js';
import {loadPreferredServerStatus, telemetrySessionLabel} from '../features/server-status/telemetry.js';
import {createHttpClient} from '../shared/http-client.js';
import {trimServerNameAffixes} from '../shared/server-display-name.js';
import {isEnglish, tr, trackName} from '../ui/format.js';
import {DATA} from './addresses.js';
import {change} from './site-state.js';

const DIRECT = DATA + 'telemetry/v1/status';
const PUBLISHED = DATA + 'top-data/server_status_live.json';
const OLD = DATA + 'top-data/server_status.json';
const client = createHttpClient({defaultTimeoutMs: 12000});
// Keeps the last good rows for ten seconds when an answer is lost.
const continuity = new ServerStatusContinuity();
let status = null, reading = null, askDirectAfter = 0;

const isObject = value => Boolean(value) && typeof value === 'object';
const isStale = server => isServerStatusStale(status) || isInstanceStatusStale(server);

function driversOf(server) {
  const drivers = isStale(server) ? [] : [server.drivers, server.live_drivers].find(Array.isArray) || [];
  return drivers.filter(Boolean)
    .map(driver => ({...driver, position: Number.isInteger(driver.position) && driver.position > 0 ? driver.position : null}));
}

function playersOf(server) {
  if (isStale(server)) return null;
  if (Number.isInteger(server.drivers_connected) && server.drivers_connected >= 0) return server.drivers_connected;
  return Number.isFinite(server.players_online) ? server.players_online : driversOf(server).length;
}

const isOnline = server => !isStale(server)
  && (['online', 'online_process_only'].includes(String(server.status || '').toLowerCase()) || playersOf(server) > 0);

function sessionOf(server) {
  if (!isOnline(server)) return '';
  const telemetry = telemetrySessionLabel(server, {lang: isEnglish() ? 'en' : 'ru'});
  if (telemetry !== null) return telemetry;
  const ready = server.session_label || server.session_status_label || server.session_short_label;
  if (ready) return String(ready).trim();
  const type = String(server.session_type || server.current_session || server.session || '').trim();
  const letter = String(server.session_short || type.slice(0, 1).toUpperCase()).trim();
  const minutes = Number(server.session_remaining_minutes ?? server.remaining_minutes ?? server.session_time_left_minutes);
  return letter && Number.isFinite(minutes) ? `${letter} ${Math.max(0, Math.round(minutes))}` : '';
}

const requirement = value => value != null && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
function safetyRequirement(key, server) {
  if (key === 'hourly') return hourlySrRequirement(server);
  if (server.admission_ready === false) return null;
  if (key === 'main') return '2.0';
  return requirement(server.sr_requirement ?? server.internal_sr_requirement);
}

// The game name has the address of the site and other advertising at the end.
function serverName(key, server) {
  const full = trimServerNameAffixes(server.name || server.display_name || server.server_name || '');
  const name = full.replace(/\s+-\s+(?:www\b|asgracing\.ru|discord\.gg|zahodi\b).*$/i, '').trim() || full;
  if (name && name.toLowerCase() !== key.toLowerCase()) return name;
  return {main: tr('Главный', 'Main'), hourly: tr('Часовая', 'Hourly')}[key] || key;
}

// The hourly server is first, the others go by track and name.
const TRACKS = ['nordschleife', 'nurburgring', 'monza', 'spa', 'silverstone'];
function trackOrder(key, label, server) {
  const words = [key, label, server.track_code, server.track].join(' ').toLowerCase();
  if (words.includes('nurburgring_24h')) return 'nordschleife';
  return TRACKS.find(track => words.includes(track)) || label.toLowerCase();
}

function serverRows() {
  const servers = isObject(status?.servers) ? status.servers : {};
  const {compare} = new Intl.Collator(isEnglish() ? 'en' : 'ru', {sensitivity: 'base'});
  const rows = Object.entries(servers).filter(([, server]) => isObject(server)).map(([key, server]) => {
    const label = serverName(key, server);
    return {
      key, label, server, online: isOnline(server), players: playersOf(server), stale: isStale(server),
      track: trackName(server.track_code || server.track || ''), sa: roundedSafety(server), sr: safetyRequirement(key, server),
      session: sessionOf(server), drivers: driversOf(server), order: trackOrder(key, label, server),
    };
  });
  rows.sort((a, b) => Number(b.key === 'hourly') - Number(a.key === 'hourly')
    || compare(a.order, b.order) || compare(a.label, b.label));
  return rows.map(({order, ...row}) => row);
}
function roundedSafety(server) {
  const value = requirement(server.sa_requirement ?? server.safety_rating_requirement);
  return value === null ? null : Math.round(value);
}

const show = () => change({servers: serverRows(), serversStale: isServerStatusStale(status), updatedAt: status?.updated_at});

async function read() {
  try {
    const answer = await loadPreferredServerStatus(PUBLISHED, OLD, url => client.requestJson(url, {cache: 'no-store', retries: 1}), {
      directUrl: Date.now() >= askDirectAfter ? DIRECT : null, continuity,
      onDirectError: () => { askDirectAfter = Date.now() + 1000; },
    });
    if (isObject(answer)) status = answer;
  } catch { /* The rows of the last answer stay and become stale. */ }
  // Also without a new answer: the old one can be stale by now.
  if (status) show();
}

/** One request at a time serves everybody who asks. */
export function refreshServers() {
  reading ||= read().finally(() => { reading = null; });
  return reading;
}

export function startServers() {
  followServerStatus({refresh: refreshServers, isDirect: () => status?.telemetry_stream === true});
  return refreshServers();
}
