// Ranks of the ELO rating: name, colours and the calibration mark. Every badge of the site takes them from here.
import {escapeHtml, tr} from './format.js';
import {startsInRace, startsNow} from '../data/sport/state.js';

const CALIBRATION_RACES = 3;
// From, Russian and English name, text colour, light and dark side of the metal.
const ranks = [
  [800, 'Новичок', 'Rookie', '#d6dfed', '#303c52', '#192131'],
  [1000, 'Железо', 'Iron', '#b3dcff', '#214870', '#13283c'],
  [1500, 'Бронза', 'Bronze', '#ffbe8b', '#71391e', '#351b15'],
  [2000, 'Серебро', 'Silver', '#f2f7ff', '#4a5d76', '#222f42'],
  [2500, 'Золото', 'Gold', '#ffe489', '#745013', '#382109'],
  [3000, 'Платина', 'Platinum', '#80ffdf', '#0b5a55', '#08323c'],
  [3500, 'Бриллиант', 'Diamond', '#8feaff', '#0a517f', '#192b69'],
  [4000, 'Чемпион', 'Champion', '#e8c5ff', '#673399', '#2f1a63'],
  [4500, 'Легенда', 'Legend', '#ffbedd', '#88275e', '#481647'],
  [5000, 'Уникум', 'Unique', '#ffe8b6', '#a12839', '#59132e'],
].map(([from, ru, en, tone, shine, metal]) => ({from, ru, en, tone, shine, metal}));
const calibrating = {from: 0, tone: '#c1d1e7', shine: '#324763', metal: '#1c2639'};
const unknown = {from: 0, tone: '#adbaca', shine: '#374857', metal: '#202b35'};

const colours = ({from, tone, shine, metal}) => `--tone:${tone};--shine:${shine};--metal:${metal};--glint:${from >= 3500 ? '.16' : '.065'}`;

/** starts: counted races of the pilot, when they are known. */
export function eloRank(elo, starts) {
  if (starts != null && starts < CALIBRATION_RACES)
    return {name: tr('Калибр. ', 'Cal. ') + starts + '/' + CALIBRATION_RACES, tone: calibrating.tone, style: colours(calibrating), starts};
  const rank = ranks.findLast(({from}) => elo >= from) || ranks[0];
  return {name: tr(rank.ru, rank.en), tone: rank.tone, style: colours(rank)};
}
/** The rank of a pilot now or, for a line of a protocol, at the time of that race. */
export function pilotRank(elo, {pilot, race} = {}) {
  const sha = /^hist_([a-f0-9]{64})/.exec(race || '')?.[1];
  return eloRank(elo, pilot ? (sha ? startsInRace(sha, pilot) : startsNow(pilot)) : undefined);
}

/** Attributes of a badge: the name for the styles and the colours. */
export const rankAttributes = rank => ` data-v3-band="${escapeHtml(rank.name)}" style="${rank.style}"`;
export const unknownRankAttributes = ` data-v3-band="unknown" style="--tone:${unknown.tone};--metal:${unknown.metal};--shine:${unknown.shine}"`;

export const rankTable = () => '<div class="stage-bands">' + ranks.map(rank =>
  `<div style="${colours(rank)}"><b>${tr(rank.ru, rank.en)}</b><span>${rank.from}+</span></div>`).join('') + '</div>';

/** The class of the older palette; the colours of the rank stand above it. */
export const eloClass = elo => 'elo-' + ([1350, 1250, 1150, 1050, 950].findIndex(from => elo >= from) + 1 || 6);

/** A badge with the number alone: the name of the rank is in its hint. */
export function eloAttributes(elo, who) {
  if (elo == null) return ` class="rating-badge elo-6"${unknownRankAttributes}`;
  const rank = pilotRank(elo, who);
  return ` class="rating-badge ${eloClass(elo)}"${rankAttributes(rank)} title="${escapeHtml(rank.name)}"`;
}
