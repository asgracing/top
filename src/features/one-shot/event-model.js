// One-off events «Один шанс»: what is known about an event and what a visitor may do with it now.
// Nothing here touches the page, so every state is checked by tests/unit/one-shot-event.test.mjs.
import {parseAsgTimestamp} from '../../shared/time.js';

// Match only a complete final weight, so ordinary titles keep their last-word accent.
export function titleParts(name) {
  const weight = name.trim().match(/^(.+?)\s+([+−–-]?\d+(?:[.,]\d+)?)\s+(кг|kg)$/i);
  if (weight) return [weight[1], weight[2] + '\u00a0' + weight[3]];
  const words = name.trim().split(/\s+/);
  return words.length < 2 ? [words[0], ''] : [words.slice(0, -1).join(' '), words.at(-1)];
}

const MINUTE = 60000, DAY = 24 * 60 * MINUTE;
const themes = ['standard', 'winter', 'night', 'fire'];
const slugShape = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const pictureShape = /^[0-9a-f]{24}\.(webp|png|jpg)$/, protocolShape = /^[0-9a-f]{24}\.json$/;
/** A finisher has covered this share of the winner's distance; the same share is in OneShotProtocol.cs of the race service. */
const FINISH_SHARE = .75;

const both = value => value?.ru ? {ru: String(value.ru), en: String(value.en || value.ru)} : null;
const time = value => value ? parseAsgTimestamp(value)?.getTime() ?? null : null;
const count = value => Number.isInteger(value) && value >= 0 ? value : 0;
const picture = value => pictureShape.test(value || '') ? value : null;

/** One item of the list. Returns null when the page could not be drawn from it. race: the same form as in schedule.json. */
export function normalizeEvent(raw) {
  const {race} = raw || {}, name = both(raw?.name);
  const startsAt = race?.date && race.start_time_local ? time(`${race.date}T${race.start_time_local}`) : null;
  if (!name || !startsAt || !slugShape.test(raw.slug || '')) return null;
  const {session = {}} = race, entry = raw.entry || {};
  const practice = count(session.practice_duration_minutes), qualifying = count(session.qualifying_duration_minutes);
  const raceMinutes = count(session.race_duration_minutes), wait = count(session.pre_race_waiting_time_seconds) / 60;
  const greenAt = startsAt + (qualifying + wait) * MINUTE;
  return {
    slug: raw.slug, name, race, number: count(raw.number) || null,
    summary: both(raw.summary), theme: themes.includes(raw.theme) ? raw.theme : 'standard', cover: picture(raw.cover),
    highlights: (raw.highlights || []).map(both).filter(Boolean),
    rated: raw.rated === true, damage: raw.damage_percent ?? null, restrictor: count(raw.restrictor_percent),
    prizes: (raw.prizes || []).filter(prize => prize?.from > 0 && prize.to >= prize.from).map(prize => ({
      from: prize.from, to: prize.to, kind: prize.kind, days: prize.days ?? null, title: both(prize.title), image: picture(prize.image),
    })).sort((a, b) => a.from - b.from),
    badge: both(raw.badge), autoStart: raw.activate_subscriptions === true,
    entry: {
      byList: entry.mode !== 'open', opensAt: time(entry.opens_at), closesAt: time(entry.closes_at) ?? startsAt,
      places: count(entry.places), pro: count(entry.pro_places), vip: count(entry.vip_places), queue: entry.queue === true,
    },
    status: ['cancelled', 'provisional', 'official'].includes(raw.status) ? raw.status : 'scheduled',
    results: protocolShape.test(raw.results || '') ? raw.results : null, raceId: raw.race_id || null,
    winner: raw.winner?.name ? raw.winner : null, stream: raw.stream_url || null,
    practice, qualifying, raceMinutes,
    opensAt: startsAt - practice * MINUTE, startsAt, greenAt, finishAt: greenAt + raceMinutes * MINUTE,
  };
}

/** before → practice → live → waiting (no protocol yet) → provisional → official; cancelled at any time. */
export function eventStage(event, now) {
  if (event.status !== 'scheduled') return event.status;
  if (now >= event.finishAt) return 'waiting';
  if (now >= event.startsAt) return 'live';
  return now >= event.opensAt ? 'practice' : 'before';
}

/** The event of the section and of the home page: the one that runs now, otherwise the nearest. */
export function nextEvent(events, now) {
  return events.filter(event => ['before', 'practice', 'live'].includes(eventStage(event, now))).sort((a, b) => a.startsAt - b.startsAt)[0] || null;
}
/** Finished events, the latest first. */
export const pastEvents = (events, now) => events.filter(event => ['waiting', 'provisional', 'official'].includes(eventStage(event, now)))
  .sort((a, b) => b.startsAt - a.startsAt);

/**
 * What the sign-up button says. list: the answer of the account service, null while it is not known.
 * joining, leaving — the request is on its way to the calendar;
 * open — anyone may join the server; soon, closed — by time; signed, queued — this pilot; blocked — with a reason;
 * full — no places and no queue; queue — the next pilot gets into the queue; ready — a place is free.
 */
export function entryState(event, list, now) {
  if (!event.entry.byList) return 'open';
  if (list?.me?.pending) return list.me.pending;
  if (list?.me?.place) return 'signed';
  if (list?.me?.queue) return 'queued';
  if (event.entry.opensAt && now < event.entry.opensAt) return 'soon';
  if (now >= event.entry.closesAt) return 'closed';
  if (list?.me?.blocked) return 'blocked';
  if (list && list.taken >= list.places) return event.entry.queue ? 'queue' : 'full';
  return 'ready';
}

/** The list of the account service in the form of the page; null when the answer is not a list. */
export function normalizeEntries(raw, event) {
  if (!Array.isArray(raw?.entries)) return null;
  const entries = raw.entries.map((entry, index) => ({
    order: index + 1, name: String(entry.name || '—'), id: entry.public_id || null, number: entry.race_number ?? null,
    sr: entry.sr ?? null, elo: entry.elo ?? null, tier: ['pro', 'vip', 'supporter'].includes(entry.tier) ? entry.tier : null,
    at: entry.at || null, queue: count(entry.queue) || null, me: entry.me === true,
  }));
  const mine = entries.find(entry => entry.me);
  return {
    entries, places: count(raw.places) || event.entry.places, taken: entries.filter(entry => !entry.queue).length,
    me: {place: Boolean(mine && !mine.queue), queue: mine?.queue || null, pending: {join: 'joining', leave: 'leaving'}[raw.me?.pending] || null, refused: raw.me?.refused || null,
      blocked: raw.me?.blocked || null, required: raw.me?.required_sr ?? null, sr: raw.me?.sr ?? null},
  };
}

/** Rows of the protocol; the reward comes from the prizes of the event, so both always agree. */
export function normalizeResults(raw, event) {
  if (!Array.isArray(raw?.rows) || !raw.rows.length) return null;
  const rows = raw.rows.map(row => ({
    position: row.position ?? null, name: String(row.name || '—'), id: row.public_id || null, carId: row.car_model_id ?? null,
    laps: row.laps ?? null, gapLaps: count(row.gap_laps), gapMs: row.gap_ms > 0 ? row.gap_ms : null, bestMs: row.best_ms ?? null, points: row.points ?? null,
    elo: row.elo_delta ?? null, sr: row.sr_delta ?? null, finished: row.finished !== false, disqualified: row.disqualified === true, penalty: count(row.penalty_seconds),
  }));
  return {
    rows: rows.map(row => ({...row, prize: row.finished ? prizeOf(event, row.position) : null})),
    started: raw.started ?? rows.length, finished: raw.finished ?? rows.filter(row => row.finished).length,
    best: raw.best_lap?.ms ? raw.best_lap : null, raceId: raw.race_id || null,
  };
}
/** The protocol of the sport database in the form of an event. A pilot who rejoined has two lines there and one here. */
export function fromProtocol(race) {
  const longest = new Map();
  for (const row of race.results) if (!(longest.get(row.public_id)?.laps.length >= row.laps.length)) longest.set(row.public_id, row);
  const lines = race.results.filter(row => longest.get(row.public_id) === row).sort((a, b) => a.position - b.position);
  const leader = lines[0]?.laps.length || 0, fastest = lines.filter(row => row.best_lap_ms).sort((a, b) => a.best_lap_ms - b.best_lap_ms)[0];
  const rows = lines.map((row, index) => ({
    position: index + 1, name: row.driver, public_id: row.public_id, car_model_id: row.car_model_id, laps: row.laps.length,
    gap_laps: Math.max(0, leader - row.laps.length), gap_ms: row.gap_ms, best_ms: row.best_lap_ms, points: row.points,
    elo_delta: row.elo_rating_delta, sr_delta: row.safety_delta, finished: row.counted_for_stats && row.laps.length > 0 && row.laps.length >= leader * FINISH_SHARE,
  }));
  return {rows, race_id: race.race_id, started: rows.filter(row => row.laps).length, best_lap: fastest ? {ms: fastest.best_lap_ms, name: fastest.driver} : null};
}
export const prizeOf = (event, position) => event.prizes.find(prize => position >= prize.from && position <= prize.to) || null;

/** How soon to ask again about a request that the calendar has not answered yet: every second at first, then rarely. */
export const askAgainIn = waited => waited < 15000 ? 1000 : waited < 120000 ? 5000 : 30000;

/** Lamps of the start lights: one more is lit on each of the last five days, all five on the last one. */
export const litLamps = (event, now) => Math.max(0, Math.min(5, 5 - Math.floor((event.startsAt - now) / DAY)));

export function timeLeft(until, now) {
  const seconds = Math.max(0, Math.floor((until - now) / 1000));
  return {days: Math.floor(seconds / 86400), clock: [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60].map(part => String(part).padStart(2, '0')).join(':')};
}

/** Steps of the evening. now: the step that runs at this moment. */
export function programme(event, now) {
  const stage = eventStage(event, now);
  const steps = [
    {key: 'open', at: event.opensAt, on: stage === 'practice'},
    {key: 'qualifying', at: event.startsAt, on: stage === 'live' && now < event.greenAt},
    {key: 'race', at: event.greenAt, on: stage === 'live' && now >= event.greenAt},
    {key: 'finish', at: event.finishAt, on: stage === 'waiting'},
    {key: 'rewards', at: null, on: ['provisional', 'official'].includes(stage)},
  ];
  return steps.filter(step => step.key !== 'open' || event.practice).filter(step => step.key !== 'qualifying' || event.qualifying);
}

/** Text of a file for the calendar of a phone or of a computer. */
export function calendarFile(event, language) {
  const stamp = value => new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const plain = value => value.replace(/[\\;,]/g, sign => '\\' + sign).replace(/\s+/g, ' ');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ASG Racing//One Shot//EN', 'BEGIN:VEVENT', `UID:${event.slug}@asgracing.ru`,
    `DTSTAMP:${stamp(event.startsAt)}`, `DTSTART:${stamp(event.startsAt)}`, `DTEND:${stamp(event.finishAt)}`,
    `SUMMARY:${plain('ASG Racing: ' + event.name[language])}`, `URL:https://asgracing.ru/${language === 'en' ? 'en/' : ''}one-shot/event/?id=${event.slug}`,
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
