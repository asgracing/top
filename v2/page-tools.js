// Language, numbers, dates and small pieces of markup that every part of a page uses.
import copy from './copy.js';
import {carThumbnailAttributes} from '../src/shared/image-thumbnails.js';
import {siteState} from '../src/data/site-state.js';
import {pilotRank, rankAttributes} from '../src/ui/elo-rank.js';
import {siteHref} from './site-routing.js';

const root = document.documentElement;
/** The name of the page from page-registry.js. */
export const screen = root.dataset.v2Page || 'home';
export const isHome = screen === 'home';
export const hasSideColumns = root.dataset.v2Sidebars !== 'hidden';
export const language = root.dataset.pageLanguage === 'en' ? 'en' : 'ru';
const locale = language === 'ru' ? 'ru-RU' : 'en-GB';

export const text = (ru, en) => language === 'ru' ? ru : en;
const words = copy[language];
export const label = key => words[key] || key;
export const $ = id => document.getElementById('v2-' + id);
export const esc = value => String(value ?? '—').replace(/[&<>"']/g, sign => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[sign]);

export const number = value => value == null ? '—' : new Intl.NumberFormat(locale).format(value);
export const elo = value => value == null || !Number.isFinite(Number(value)) ? '—' : String(Math.round(Number(value)));
const moscowTime = new Intl.DateTimeFormat(locale, {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow'});
export function date(value) {
  const moment = value ? new Date(value) : null;
  return !moment || Number.isNaN(moment.getTime()) ? '—' : moscowTime.format(moment);
}

export const pageHref = path => siteHref(path, language);
export const driverHref = id => pageHref('driver/') + '?id=' + encodeURIComponent(id);

export const carImage = id => `/assets/v2-light/car-icons/${Number(id)}.webp`;
export function car(row) {
  const name = row.car_name || row.car_name_raw || row.favorite_car || row.favorite_car_name || '—';
  const id = row.car_model_id ?? row.winner_car_model_id;
  const picture = id == null ? '' : `<img ${carThumbnailAttributes(id, 66)} alt="" onerror="this.hidden=true">`;
  return `<span class="car-cell">${picture}<span>${esc(name)}</span></span>`;
}

const eloSteps = [1350, 1250, 1150, 1050, 950];
/** The button with the Elo or the Safety Rating of a pilot; it opens the history of the rating. kind: elo or sr. */
export function rating(row, kind, delta = null, withLabel = false) {
  const pilot = {...row?.summary, ...row};
  const isElo = kind === 'elo';
  const value = isElo ? pilot.elo ?? pilot.elo_rating_after ?? pilot.elo_after : pilot.safety_rating_after ?? pilot.safety_rating;
  if (value == null) return '—';
  const rank = isElo ? pilotRank(value, {pilot: pilot.public_id}) : null;
  const step = eloSteps.findIndex(limit => value >= limit);
  const category = isElo ? pilot.elo_category_id ?? (step < 0 ? 6 : step + 1)
    : pilot.safety_category ?? (value >= 5 ? 'A' : value >= 2.5 ? 'B' : 'C');
  const colour = isElo ? 'elo-' + category : 'sr sr-' + String(category).toLowerCase();
  const prefix = withLabel ? `<span class="rating-prefix">${isElo ? 'ELO' : 'SR'}</span> ` : '';
  const change = delta == null ? '' : `<small class="race-rating-delta">${delta > 0 ? '+' : ''}${Number(delta).toFixed(isElo ? 0 : 2)}</small>`;
  return `<button type="button" class="rating-badge ${colour}" data-rating="${kind}" data-driver="${esc(pilot.public_id || '')}"`
    + `${pilot.public_id ? '' : ' disabled'}${rank ? rankAttributes(rank) : ''}>${prefix}`
    + `${isElo ? rank.name + ' ' + elo(value) : category + ' ' + Number(value).toFixed(2)}${change}</button>`;
}

/** What a pilot agrees to when voting or entering a team race. */
export function privacy(event) {
  const start = event?.participation_mode === 'team'
    ? text('Командная заявка и подтверждения требуют входа через Steam. Участвуя, ты соглашаешься с', 'Team entries and confirmations require Steam sign-in. By entering, you agree to the')
    : text('Для голосования используется ID браузера. Участвуя, ты соглашаешься с', 'Voting uses a browser ID. By entering, you agree to the');
  return `${start} <a href="${pageHref('privacy/')}">${text('условиями обработки данных', 'data processing terms')}</a>`;
}

const drawn = new Map();
/** Draws a block again only when its data has really changed. */
export function changed(key, value, draw) {
  const signature = JSON.stringify(value);
  if (drawn.get(key) === signature) return;
  drawn.set(key, signature);
  draw();
}

const pilotLists = [() => (siteState().servers || []).flatMap(server => server.drivers || []), () => [siteState().day]];
/** Adds a list in which a clicked pilot is looked for. */
export const knownPilots = list => pilotLists.unshift(list);
export const pilotById = id => pilotLists.flatMap(list => list()).find(row => row?.public_id === id) || {public_id: id, driver: id};
