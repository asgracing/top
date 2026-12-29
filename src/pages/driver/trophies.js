// The cups in the profile of a pilot: the shelf in the header, the row of levels and the window with all of them.
import {escapeHtml} from '../../ui/format.js';

export const LEVELS = [1, 3, 5, 10, 20, 35, 50, 100];
// More titles than this stand in the header as one medal with a number.
const SHELF_TITLES = 3;
const PICTURES = '/assets/trophies/';

/** The highest cup that is earned and the next one; null when there is none. */
export function cupLevel(count) {
  return {earned: LEVELS.findLast(level => level <= count) ?? null, next: LEVELS.find(level => level > count) ?? null};
}

function words(language) {
  const ru = language === 'ru', text = (russian, english) => ru ? russian : english;
  const plural = new Intl.PluralRules(ru ? 'ru' : 'en');
  const capital = value => value[0].toUpperCase() + value.slice(1);
  return {
    text,
    times: count => `${count} ${ru ? {few: 'раза'}[plural.select(count)] || 'раз' : count === 1 ? 'time' : 'times'}`,
    month: period => {
      const [year, month] = period.split('-').map(Number);
      return capital(new Intl.DateTimeFormat(ru ? 'ru' : 'en', {month: 'long', timeZone: 'UTC'}).format(Date.UTC(year, month - 1))) + ' ' + year;
    },
    date: value => value.split('-').reverse().join('.'),
    number: value => new Intl.NumberFormat(ru ? 'ru' : 'en').format(value),
  };
}

const badgeName = (event, language) => event.badge[language] || event.badge.ru;
function eventsCount(count, language) {
  if (language !== 'ru') return `${count} events`;
  return `${count} ${{one: 'ивент', few: 'ивента'}[new Intl.PluralRules('ru').select(count)] || 'ивентов'}`;
}
const picture = name => `${PICTURES}${name}.webp`;

/** The shelf of the header; an empty text when the pilot has no cups. */
export function shelfHtml(trophies, language) {
  const {text, times, month} = words(language), {days = [], titles = [], events = []} = trophies || {}, {earned} = cupLevel(days.length);
  if (!earned && !titles.length && !events.length) return '';
  let order = 0;
  const cup = (name, kind, heading, note) => `<button type="button" class="cup ${kind}" style="--cup:url(${picture(name)});--order:${order++}" data-profile-trophies aria-haspopup="dialog">`
    + `<img src="${picture(name)}" alt="" width="256" height="256"><i aria-hidden="true"></i><b>${heading}</b><span>${note}</span></button>`;
  const champion = text('Чемпион', 'Champion'), few = titles.length > 1 && titles.length <= SHELF_TITLES;
  const medals = [
    // On a narrow header the styles show this one instead of the separate medals.
    titles.length > 1 ? cup('champion', few ? 'is-group' : 'is-champion', champion, times(titles.length)) : '',
    ...titles.length <= SHELF_TITLES ? titles.map(title => cup('champion', 'is-champion', champion, month(title.period))) : [],
  ];
  return `<div class="cup-shelf"${few ? ' data-several' : ''}>${medals.join('')}${earned ? cup('day-' + earned, 'is-day', text('Пилот дня', 'Pilot of the day'), times(days.length)) : ''}${events.length ? cup('event', 'is-event', text('Один шанс', 'One Shot'), events.length > 1 ? eventsCount(events.length, language) : escapeHtml(badgeName(events[0], language))) : ''}</div>`;
}

function ladder(count, {text}) {
  const {next} = cupLevel(count);
  return `<ol class="cup-levels">${LEVELS.map((level, index) => {
    const earned = level <= count, state = earned ? 'is-earned' : level === next ? 'is-next' : '';
    const label = `${text('Кубок', 'Cup')} ${level}: ${earned ? text('получен', 'earned') : text('не получен', 'not earned')}`;
    return `<li class="${state}"><i style="--level:${index}" role="img" aria-label="${label}"></i><b aria-hidden="true">${level}</b></li>`;
  }).join('')}</ol>`;
}

function progress(count, {text}) {
  const {earned, next} = cupLevel(count);
  if (!next) return `<p class="cup-note">${text('Собраны все кубки пилота дня', 'Every cup of the pilot of the day is earned')}</p>`;
  const from = earned ?? 0;
  return `<div class="cup-progress"><span style="width:${Math.round(100 * (count - from) / (next - from))}%"></span></div>`
    + `<p class="cup-note">${text(`До кубка «${next}»: ещё ${next - count}`, `${next - count} more to the “${next}” cup`)}</p>`;
}

/** The row of levels inside the panel of achievements. Without data the panel stays as it was. */
export function levelsHtml(trophies, language) {
  if (!trophies) return '';
  const say = words(language), count = trophies.days.length;
  return `<div class="cup-block"><div class="cup-block-head"><span class="eyebrow">${say.text('Пилот дня', 'Pilot of the day')}</span><b>${count}</b></div>${ladder(count, say)}${progress(count, say)}</div>`;
}

export const windowTitle = language => words(language).text('Кубки пилота', 'Trophies');

export function windowHtml({days, titles, events = []}, language) {
  const say = words(language), {text, times, month, date, number} = say, count = days.length, {earned} = cupLevel(count);
  const championship = slug => `${language === 'en' ? '/en' : ''}/hourly/championship/?slug=${slug}`;
  const main = `<div class="cup-main">${earned ? `<img src="${picture('day-' + earned)}" alt="" width="256" height="256">` : ''}<div><span class="eyebrow">${text('Пилот дня', 'Pilot of the day')}</span>`
    + `<strong>${times(count)}</strong><p>${text('Больше всех заработал Elo за сутки по московскому времени. Калибровочные гонки не считаются.', 'The largest gain of Elo in a day, Moscow time. Calibration races do not count.')}</p>${progress(count, say)}</div></div>`;
  const won = titles.length ? `<div><h3>${text('Чемпионаты', 'Championships')}</h3><ul class="cup-list">${titles.toReversed().map(title =>
    `<li><img src="${picture('champion')}" alt="" width="256" height="256"><a href="${championship(title.slug)}">${month(title.period)}</a><b>${text('1 место', '1st place')}</b></li>`).join('')}</ul></div>` : '';
  const dayRows = count ? `<div><h3>${text('Дни', 'Days')}</h3><ul class="cup-list cup-days" tabindex="0">${days.toReversed().map(([value, points, elo]) =>
    `<li><time datetime="${value}">${date(value)}</time><b>${elo ? '+' + number(elo) + ' Elo' : points === null ? text('по расчёту', 'calculated') : number(points) + ' ' + text('очк.', 'pts')}</b></li>`).join('')}</ul></div>` : '';
  const raced = events.length ? `<div><h3>${text('Ивенты «Один шанс»', 'One Shot events')}</h3><ul class="cup-list">${events.toReversed().map(event =>
    `<li><img src="${picture('event')}" alt="" width="256" height="256"><a href="${language === 'en' ? '/en' : ''}/one-shot/event/?id=${event.slug}">${escapeHtml(badgeName(event, language))}</a><b>${event.place} ${text('место', 'place')}</b></li>`).join('')}</ul></div>` : '';
  const byPoints = days.some(([, , elo]) => !elo) ? text('До 29.12.2026 победителя дня определяли очки. ', 'Before 29.12.2026 the winner of a day was decided by points. ') : '';
  const calculated = days.some(([, points, elo]) => points === null && !elo) ? text('До 12.12.2026 официальных очков не было: победитель дня определён расчётом по той же шкале. ',
    'There were no official points before 12.12.2026: the winner of a day was calculated with the same scale. ') : '';
  return `<div class="cup-window">${main}${ladder(count, say)}<div class="cup-columns">${won}${raced}${dayRows}</div>`
    + `<p class="cup-note">${byPoints}${calculated}${text('Кубок появляется через сутки после окончания дня, когда проверены решения судей.', 'A cup appears a day after the day ends, when the decisions of the stewards are final.')}</p></div>`;
}
