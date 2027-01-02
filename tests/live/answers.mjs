// The recorded answers of the data services, special cases made from them, and an invented signed-in administrator.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {steadyAddress} from './site-browser.mjs';

const allow = {'access-control-allow-origin': 'https://asgracing.ru', 'access-control-allow-credentials': 'true',
  'access-control-allow-headers': 'authorization,content-type,x-csrf-token,idempotency-key', 'access-control-allow-methods': 'GET,POST,PUT,DELETE,PATCH,OPTIONS'};
export const json = (value, status = 200) => ({status, contentType: 'application/json', headers: allow, body: JSON.stringify(value)});
// One picture instead of all avatars, logos and photos of tracks: they do not belong to a build.
export const picture = {status: 200, contentType: 'image/svg+xml', headers: allow, body: '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 16 9">'
  + '<defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="#345"/><stop offset="1" stop-color="#a54"/></linearGradient></defs><path fill="url(#a)" d="M0 0h16v9H0z"/></svg>'};

export function loadRecording(file = resolve(import.meta.dirname, 'recording.json.gz')) {
  const {time, answers} = JSON.parse(gunzipSync(readFileSync(file)));
  const recording = new Map(Object.entries(answers).map(([key, answer]) => [steadyAddress(key),
    answer.picture ? picture : 'json' in answer ? json(answer.json, answer.status) : {status: answer.status, contentType: answer.type, headers: allow, body: answer.text}]));
  return {time: new Date(time), recording};
}

// Cases that rarely happen during a check. Each one changes the answers whose address matches.
const change = (recording, pattern, edit) => new Map([...recording].map(([key, answer]) => pattern.test(key) && answer.status === 200 ? [key, edit(answer)] : [key, answer]));
const edited = edit => answer => { const value = JSON.parse(answer.body); edit(value); return json(value); };
export const cases = {
  // The broker got the transfer after the last standings delivery.
  transfer: recording => change(change(recording, /details\/teams\/who-is-that\.json/, edited(team => {
    Object.assign(team.roster[0], {elo:1182, safety_rating:6});
  })), /\/v3\/api\/standings$/, edited(scores => {
    const team = Object.values(scores['general/teams']).find(row => row.slug === 'who-is-that');
    team.members = {};
    team.members_count = 3;
  })),
  emptyCalendar: recording => change(change(recording, /hourly-data\/schedule\.json/, edited(value => { value.items = []; })), /hourly-data\/announcement\.json/, () => json({}, 404)),
  serversOff: recording => change(recording, /telemetry\/v1\/status|server_status\.json/, () => json({detail: 'unavailable'}, 503)),
  plainPilot: recording => change(recording, /\/v1\/drivers\/[^/]+\/appearance$/, () => json({tier: null, effect: null, paddock_version: 1})),
  sportOff: recording => change(recording, /\/v3\/(api|live)\//, () => json({detail: 'unavailable'}, 503)),
};

// Every kind of a trophy: calculated and official days, several titles.
const trophyDays = Array.from({length: 16}, (_, index) => [`2026-12-${String(index + 4).padStart(2, '0')}`, index < 8 ? null : 150 + index]);
const trophyTitles = ['july', 'september', 'october'].map((month, index) => ({slug: month + '-2026', period: ['2026-07', '2026-09', '2026-10'][index]}));

/** Answers for every visitor that cannot be recorded without writing: the token of a voter, the votes themselves. */
export function visitor(time, writes = []) {
  const voted = new Set();
  const item = id => ({event_id: id, votes: 4 + voted.has(id), already_voted: voted.has(id)});
  return request => {
    const url = new URL(request.url());
    if (request.method() === 'OPTIONS') return json({});
    if (url.pathname.endsWith('/voter-token')) return json({voter_token: 'test-only', expires_at: later(time)});
    if (url.pathname.endsWith('/hourly-votes-api/votes')) return json({items: Object.fromEntries((url.searchParams.get('event_ids') || '').split(',').map(id => [id, item(id)]))});
    if (url.pathname === '/activity/v1/servers.json') {
      const through = new Date(time.getTime() - 86400000).toISOString().slice(0, 10);
      return json({version:1, servers:['main','hourly','copy-0123456789'], required:['main','hourly'],
        popularity:{through, totals:{main:60, hourly:70}}});
    }
    if (url.pathname === '/trophies/v1/pilots.json') return json({settled_until: '2026-12-23', pilots: {[pilot]: {days: trophyDays, titles: trophyTitles}}});
    if (request.method() === 'GET') return null;
    const body = request.postData();
    writes.push({method: request.method(), path: url.pathname, body});
    if (/\/(un)?vote$/.test(url.pathname)) {
      const id = JSON.parse(body).event_id;
      voted[url.pathname.endsWith('/unvote') ? 'delete' : 'add'](id);
      return json(item(id));
    }
    return json({ok: true, command: {command_id: 'test_command', status: 'applied'}, command_id: 'test_command', status: 'applied'});
  };
}

const pilot = 'drv_f46727fa9e5b', later = time => new Date(time.getTime() + 86400000).toISOString();
/** Answers for a signed-in administrator. Everything that would change data is only written to "writes". */
export function signedIn(time, writes = [], recording = new Map()) {
  const club = {id: 'internal-club', public_id: 'clb_test', slug: 'wall-enjoyers', display_name: 'Test Club', status: 'approved', role: 'head', row_version: 1, pending_revision: false};
  const me = {authenticated: true, linked: true, csrf_token: 'test-csrf',
    driver: {public_id: pilot, display_name: 'Pilot 0001 [ASG]', profile_url: '/driver/?id=' + pilot, rank: 3, elo: 1445, sr: 5.55},
    steam: {persona_name: 'Pilot 0001'}, discord: {linked: true, sync_status: 'synced'},
    driver_names_enabled: true,
    permissions: {moderation_issue: true, portal_manage: true, support_manage: true, support_finance_manage: true, support_grants_manage: true, site_appearance_manage: true},
    preferences: {race_number: 765, can_change: true},
    titles: {enabled: true, definitions_version: 6, active: {achievement_id: 'grand_slam', title: 'Grand Slam', icon: '♛'}, available: [{achievement_id: 'grand_slam', title: 'Grand Slam', icon: '♛'}], selected_achievement_id: 'grand_slam'},
    clubs_teams: {enabled: true, pending_commands: 0, pending_assets: 0, applied_state: {public_id: pilot, club, team: null, incoming_requests: [], outgoing_requests: []}}};
  const race = {occurrence_id: 'test_hourly', race_format: 'hourly', points_multiplier: 5, race_start_local: later(time).slice(0, 10) + 'T20:00', server_open_local: later(time).slice(0, 10) + 'T19:00', track_code: 'monza', track_name: 'Monza',
    practice_minutes: 60, qualifying_minutes: 20, race_minutes: 60, pre_race_wait_seconds: 120, session_overtime_seconds: 600, server_window_minutes: 180, hour_of_day: 18, ambient_temp_c: 25, cloud_level: .15, rain_level: 0, weather_randomness: 1,
    participation_mode: 'individual', team_max_drivers: 4, editable: true};
  const entity = {entity_type: 'club', public_id: 'clb_test', slug: 'test-club', display_name: 'Test Racing Club', row_version: 2, status: 'approved', active_members: 1, pending_revision: true, pending_logo: false,
    revision: {changes: [{field: 'description_ru', before: 'Было', after: 'Стало'}]}, members: [{public_id: pilot, display_name: 'Pilot 0001', role: 'head'}], requests: [], audit: []};
  const answers = {
    '/v1/me': me,
    '/v1/me/driver-overlay': {enabled: false, settings: {show_avatar: true, show_race_number: true}},
    '/v1/me/notifications': {items: [], unread: 0, next_before: null},
    '/v1/me/race-numbers': {numbers: [], taken: [1, 7, 765], available: [2, 3, 4]},
    '/v1/me/support': {active: null, grants: [], history: []},
    '/v1/me/profile-appearance': {},
    '/v1/moderation/judging': {batch: 'b00', hidden: [], episodes: [], marks: {}},
    '/v1/reports/me': {linked: true, public_id: pilot, moderator: true, unread: 0},
    '/v1/site-admin/appearance': {new_year_enabled: false, home_version: 'current', revision: 1},
    '/v1/moderation/drivers': {drivers: [{public_id: pilot, display_name: 'Pilot 0001', profile_url: '/driver/?id=' + pilot, rank: 3, elo: 1445, sr: 5.55, moderation: {active_strikes: 1, protected: false}}]},
    '/v1/moderation/race-number-requests': {requests: [{request_id: 'test_number', public_id: pilot, display_name: 'Pilot 0001', requested_number: 321, current_race_number: 765, eligible: true}]},
    '/v1/me/driver-name': {publicId: pilot, displayName: 'Pilot 0001 [ASG]', gameName: 'Pilot 0001', version: 1},
    '/v1/moderation/driver-name-requests': {more: false, rows: [1, 2].map(number => ({requestId: 'test_name_' + number, publicId: 'drv_00000000000' + number,
      current: 'Pilot 000' + number, pending: {first: 'New', last: 'Name ' + number, code: 'NEW'}, version: 1, canReview: true, similarCount: 0, similar: []}))},
    '/v1/moderation/mottos': {mottos: []},
    '/v1/moderation/decisions': {items: []},
    '/v1/portal-ops/hourly/events': {available: true, stale: false, schedule_revision: 'a'.repeat(64), tracks: [{code: 'monza', name: 'Monza'}, {code: 'spa', name: 'Spa-Francorchamps'}], events: [race]},
    '/v1/portal-ops/clubs-teams': {available: true, stale: false, revision: 'a'.repeat(64), entities: [entity]},
  };
  const everyone = visitor(time, writes);
  return request => {
    const url = new URL(request.url());
    if (request.method() !== 'GET' || url.hostname !== 'auth.asgracing.ru') return everyone(request);
    if (/\/commands\//.test(url.pathname)) return json({command: {command_id: 'test_command', status: 'applied'}, command_id: 'test_command', status: 'applied'});
    // The week is the one of the recorded schedule.
    if (url.pathname === '/v1/track-week/votes') {
      const guest = JSON.parse(recording.get('GET ' + request.url())?.body || '{}');
      return json({...guest, authenticated: true, csrf_token: 'test-csrf', tier: 'pro', limit: 3, picks: {}});
    }
    // An administrator is a judge as well, and every race of the check has a recording.
    if (url.pathname.startsWith('/v1/asg-replay/has/')) return {status: 204, headers: allow};
    if (url.pathname === '/v1/asg-live/access') return {status: 204, headers: allow};
    return answers[url.pathname] ? json(answers[url.pathname]) : null;
  };
}
