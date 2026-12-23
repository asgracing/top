// Period choice and totals for the ELO and SR history of a pilot (WEB-08).
// Days are calendar days in Moscow time, like everywhere on the site.
const DAY = 86_400_000;
const MOSCOW = 3 * 3_600_000;

export const PERIODS = ['all', '365', '180', '90', '30', '7', '1'];

export const moscowDay = time => new Date(Number(time) + MOSCOW).toISOString().slice(0, 10);
const dayNumber = day => Date.parse(day + 'T00:00:00Z') / DAY;
const dayText = number => new Date(number * DAY).toISOString().slice(0, 10);

// A half-typed year such as 0002 is a valid date for the browser, but not for us.
export const validDay = day => /^20\d\d-\d\d-\d\d$/.test(day ?? '') && Number.isFinite(dayNumber(day));

// First and last day of the chosen period, both included. null means the whole history.
export function periodDays(view, now = Date.now()) {
  if (view.period === 'range') {
    const [from, to] = [view.from, view.to].map(day => validDay(day) ? day : null);
    if (!from && !to) return null;
    const first = from ?? '2000-01-01';
    const last = to ?? moscowDay(now);
    return first <= last ? {from: first, to: last} : {from: last, to: first};
  }
  const length = Number(view.period);
  if (!length) return null;
  const last = dayNumber(moscowDay(now)) - length * (view.offset || 0);
  return {from: dayText(last - length + 1), to: dayText(last)};
}

export function periodPoints(history, view, now) {
  const days = periodDays(view, now);
  if (!days) return history ?? [];
  return (history ?? []).filter(point => {
    if (!(point.date instanceof Date) || Number.isNaN(point.date.getTime())) return false;
    const day = moscowDay(point.date.getTime());
    return day >= days.from && day <= days.to;
  });
}

const rounded = value => Math.round(value * 100) / 100;

// Points are sorted from old to new. Each race keeps the rating after it and its own change.
// The rating moves between races only by a manual correction, so the rest of the difference is that.
export function periodSummary(points) {
  if (!points.length) return null;
  const change = point => Number.isFinite(point.delta) ? point.delta : 0;
  const before = rounded(points[0].rating - change(points[0]));
  const after = points.at(-1).rating;
  const races = rounded(points.reduce((sum, point) => sum + change(point), 0));
  return {before, after, races, count: points.length, manual: rounded(after - before - races)};
}

const signed = (value, digits) => (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(value).toFixed(digits);
const tone = value => value > 0 ? 'positive' : value < 0 ? 'negative' : '';

// Rating gained in the races of the last 24 hours. null means there were none, and nothing is shown.
export function dayChange(races, field, now = Date.now()) {
  const recent = (Array.isArray(races) ? races : []).filter(race => {
    const age = now - Date.parse(race?.finished_at);
    return age >= 0 && age < DAY && Number.isFinite(race[field]);
  });
  return recent.length ? {change: rounded(recent.reduce((sum, race) => sum + race[field], 0)), races: recent.length} : null;
}

// The ELO and SR badges of the pilot header, each with its change under it.
export function ratingsWithDay(profile, badge, text, now) {
  const cell = (kind, races, field, digits) => {
    const day = dayChange(races, field, now);
    if (!day) return badge(profile, kind, null, true);
    const title = `${text('Изменение за последние 24 часа, гонок', 'Change over the last 24 hours, races')}: ${day.races}`;
    return `<div class="rating-with-day">${badge(profile, kind, null, true)}<small class="rating-day" title="${title}"><b class="${tone(day.change)}">${signed(day.change, digits)}</b> ${text('за сутки', 'in 24 h')}</small></div>`;
  };
  return `<div class="driver-ratings">${cell('elo', profile.elo_history, 'elo_rating_delta', 0)}${cell('sr', profile.safety_history, 'safety_delta', 2)}</div>`;
}

export function periodControls(view, text, now = Date.now()) {
  const days = periodDays(view, now);
  const label = period => period === 'all' ? text('Всё время', 'All time')
    : period === '1' ? text('День', 'Day') : `${period} ${text('дн.', 'days')}`;
  const day = (name, title, value) => `<label>${title} <input type="date" data-history-day="${name}" value="${value ?? ''}" max="${moscowDay(now)}"></label>`;
  return `<div class="segmented-control">${PERIODS.map(period =>
    `<button type="button" data-history-period="${period}" class="${period === view.period ? 'active' : ''}" aria-pressed="${period === view.period}">${label(period)}</button>`).join('')}</div>
    <div class="rating-range" role="group" aria-label="${text('Свой период, время МСК', 'Custom period, Moscow time')}">${
      day('from', text('С', 'From'), days?.from)}${day('to', text('по', 'to'), days?.to)}</div>`;
}

export function periodSummaryHtml(points, view, text, now = Date.now()) {
  const days = periodDays(view, now);
  const date = day => day.split('-').reverse().join('.');
  const span = days ? (days.from === days.to ? date(days.to) : `${date(days.from)} – ${date(days.to)}`) : '';
  // In a custom range the date fields already show the days.
  const pager = !days || view.period === 'range' ? '' : `<div class="rating-period-pager"><button type="button" data-history-step="older" aria-label="${text('Раньше', 'Earlier')}">‹</button><span>${span}</span><button type="button" data-history-step="newer" aria-label="${text('Позже', 'Later')}"${view.offset ? '' : ' disabled'}>›</button></div>`;
  const total = periodSummary(points);
  if (!total) return `${pager}<p class="rating-period-empty" role="status">${text('Нет гонок в этом периоде', 'No races in this period')}</p>`;
  const digits = view.kind === 'sr' ? 2 : 0;
  const cell = (title, value, css = '') => `<div><span>${title}</span><b class="${css}">${value}</b></div>`;
  return `${pager}<div class="rating-period-total" role="status">${
    cell(text('На начало', 'Start'), total.before.toFixed(digits))}${
    cell(text('На конец', 'End'), total.after.toFixed(digits))}${
    cell(text('Изменение за гонки', 'Change from races'), signed(total.races, digits), tone(total.races))}${
    Math.abs(total.manual) < 0.005 ? '' : cell(text('Ручные корректировки', 'Manual corrections'), signed(total.manual, digits), tone(total.manual))}${
    cell(text('Гонок', 'Races'), total.count)}</div>`;
}

// Applies a typed date to the view. Returns false until the date is complete.
export function setHistoryDay(view, name, value, now = Date.now()) {
  if (value && !validDay(value)) return false;
  if (view.period !== 'range') {
    const days = periodDays(view, now);
    view.from = days?.from ?? '';
    view.to = days?.to ?? '';
  }
  view.period = 'range';
  view.offset = 0;
  view[name] = value;
  return true;
}

// Everything below the controls. It is redrawn alone while a date is being typed,
// so the browser keeps the focus and the caret inside the date field.
export function periodBody({info, view, text, chart, now}) {
  const points = periodPoints(info.history, view, now);
  return periodSummaryHtml(points, view, text, now)
    + (points.length ? `<div class="rating-chart-wrap">${chart({...info, history: points}, view.kind, 'all', view.grid, 0)}</div>` : '')
    + '<div id="v2-sr-inspection"></div>';
}

// Handles a change of a date field. Returns true when the field belongs to the history dialog.
export function changeHistoryDay(input, body, {info, view, text, chart}) {
  const name = input.dataset?.historyDay;
  if (!name) return false;
  if (!setHistoryDay(view, name, input.value)) return true;
  for (const button of body.querySelectorAll('[data-history-period]')) {
    button.classList.remove('active');
    button.setAttribute('aria-pressed', 'false');
  }
  body.querySelector('#v2-history-view').innerHTML = periodBody({info, view, text, chart});
  return true;
}
