// Cups of the pilot of the day and championship titles. The list is built from V3 by the asg-trophies service.
import {AUTH, DATA} from './addresses.js';
import {notLoaded} from '../shared/not-loaded.js';

const day = /^\d{4}-\d{2}-\d{2}$/, period = /^\d{4}-(0[1-9]|1[0-2])$/, slug = /^[a-z0-9][a-z0-9_-]{0,79}$/;

/** Only what the page can show: days as [date, points or null] or, since 29.12.2026, [date, null, gain of Elo]; titles as {slug, period}, the newest last. */
export function parseTrophies(list, id) {
  if (!list?.pilots || typeof list.pilots !== 'object') return null;
  const {days = [], titles = []} = Object.hasOwn(list.pilots, id) ? list.pilots[id] : {};
  if (!Array.isArray(days) || !Array.isArray(titles)) return null;
  return {
    days: days.filter(row => day.test(row?.[0])).map(([date, points, elo]) => Number.isFinite(elo) ? [date, null, elo] : [date, Number.isFinite(points) ? points : null]),
    titles: titles.filter(row => slug.test(row?.slug) && period.test(row.period)).map(({slug, period}) => ({slug, period})),
  };
}

/** Badges of the one-off events, the newest last. */
export const parseBadges = list => (Array.isArray(list?.items) ? list.items : []).filter(row => slug.test(row?.slug) && row.place > 0 && row.badge?.ru)
  .map(({slug, place, badge}) => ({slug, place, badge: {ru: String(badge.ru), en: String(badge.en || badge.ru)}}));
const eventBadges = id => fetch(`${AUTH}drivers/${id}/event-badges`, {credentials: 'omit', signal: AbortSignal.timeout(2500)})
  .then(async response => {
    if (!response.ok) throw Error('HTTP ' + response.status);
    return parseBadges(await response.json());
  }).catch(notLoaded('event badges', []));

/** Cups and badges for the profile. Each part is shown without the other. */
export async function pilotAwards(id) {
  const [cups, events] = await Promise.all([pilotTrophies(id), eventBadges(id)]);
  return cups || events.length ? {days: [], titles: [], ...cups, events} : null;
}
/** null: the list cannot be read, and the profile is shown without this part. */
export async function pilotTrophies(id) {
  try {
    const response = await fetch(DATA + 'trophies/v1/pilots.json', {cache: 'no-cache', credentials: 'omit', signal: AbortSignal.timeout(2500)});
    if (!response.ok) throw Error('Trophies unavailable');
    return parseTrophies(await response.json(), id);
  } catch (error) { return notLoaded('trophies')(error); }
}
