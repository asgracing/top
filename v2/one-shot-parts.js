// Small pieces shared by the section «Один шанс», the banner of the home page and the line in «Гонки дня».
import {mediaHref} from '../src/data/one-shot.js';
import {trackScenes} from '../src/shared/track-scenes.js';
import {esc, language, pageHref, text} from './page-tools.js';

const locale = language === 'ru' ? 'ru-RU' : 'en-GB';
const moscow = options => new Intl.DateTimeFormat(locale, {...options, timeZone: 'Europe/Moscow'});
const day = moscow({day: 'numeric', month: 'long'}), dayYear = moscow({day: 'numeric', month: 'long', year: 'numeric'});
const weekday = moscow({weekday: 'long', day: 'numeric', month: 'long'}), clock = moscow({hour: '2-digit', minute: '2-digit'});
const short = moscow({day: 'numeric', month: 'short'});
const zone = text(' МСК', ' MSK');

export const eventHref = event => pageHref('one-shot/event/') + '?id=' + event.slug;
export const eventName = event => event.name[language];
export const clockOf = value => clock.format(value);
export const shortDay = value => value ? short.format(new Date(value)).replace('.', '') : '—';
export const dayWithYear = value => dayYear.format(value).replace(/\s*г\.$/, '');
export const moment = value => day.format(value) + ', ' + clock.format(value) + zone;
export const eventWhen = event => moment(event.startsAt);
/** «Суббота, 2 января, 20:00 МСК» */
export function eventDay(event) {
  const words = weekday.format(event.startsAt);
  return words[0].toUpperCase() + words.slice(1) + ', ' + clock.format(event.startsAt) + zone;
}
export function minutes(value) {
  if (language === 'en') return value + (value === 1 ? ' minute' : ' minutes');
  const last = value % 10, teen = value % 100 > 10 && value % 100 < 15;
  return value + (teen || last === 0 || last > 4 ? ' минут' : last === 1 ? ' минута' : ' минуты');
}
/** The last word has the colour of the event. */
export function markedName(event) {
  const words = eventName(event).trim().split(/\s+/);
  if (words.length < 2) return esc(words[0]);
  return esc(words.slice(0, -1).join(' ')) + ` <em>${esc(words.at(-1))}</em>`;
}
/** The picture of the organizer, otherwise the track at the time and in the weather of the race. */
export function eventCover(event, wide = false) {
  if (event.cover) return mediaHref(event.cover);
  const scene = trackScenes.cover(event.race, null, true);
  return wide && innerWidth > 1200 ? scene.replace('/1080/', '/1536/') : scene;
}
