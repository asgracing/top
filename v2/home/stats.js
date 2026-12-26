// Statistics of the project: pilot of the day, totals and pilots online by days. Also shown on the pages of polls.
import {siteState, subscribe} from '../../src/data/site-state.js';
import {$, changed, date, esc, label, number, rating, text} from '../page-tools.js';
import {countReportedPlayers} from '../server-cards.js';
import {activityFilters, activityState, liveCount, selectActivity, today, watchActivity} from '../activity-feed.js';
import {activityWeek} from '../activity-metrics.js';
import {presentation} from '../windows.js';

const metric = (value, title) => `<div class="metric"><span>${title}</span><b>${number(value)}</b></div>`;

function draw() {
  const {day, stats, servers, serversStale, loading} = siteState();
  const pilot = $('day-driver');
  pilot.textContent = day?.driver || (loading.homeError ? text('Данные временно недоступны', 'Data temporarily unavailable') : text('Нет пилота дня', 'No driver of the day'));
  pilot.dataset.driver = day?.public_id || '';
  $('day-ratings').innerHTML = day ? rating(day, 'elo', null, true) + rating(day, 'sr', null, true) : '';
  $('metrics').innerHTML = metric(stats?.drivers_total, label('pilots')) + metric(stats?.races_total, label('racesCol'))
    + metric(countReportedPlayers(servers, serversStale), text('Пилотов онлайн', 'Drivers online'));
  document.querySelector('.stats-panel .head-note').textContent = stats?.updated_at ? text('Данные: ', 'Updated: ') + date(stats.updated_at) : '';
}

function drawActivity() {
  const widget = $('activity-widget');
  const {mode, days, busy, failed, stale} = activityState();
  const end = today();
  const week = activityWeek(days, end, mode);
  const top = Math.max(1, ...week.map(day => day.value ?? 0));
  const label = mode === 'online' ? text('Средний онлайн', 'Average online') : text('Пилоты за день', 'Drivers per day');
  const focus = widget.contains(document.activeElement) ? document.activeElement : null;
  const caption = mode === 'online'
    ? `<div class="fit-caption">${text('Среднее за день', 'Daily average')}<b>${text('Сейчас', 'Now')} · <span data-activity-current>${number(liveCount())}</span></b></div>`
    : `<div class="fit-caption">${text('Пилоты по дням', 'Drivers by day')}<span>${text('7 дней', '7 days')}</span></div>`;
  const columns = week.map(({date, value}) => {
    const day = date.slice(8) + '.' + date.slice(5, 7);
    const amount = value === null ? '—' : number(Math.round(value * 10) / 10);
    const hint = day + ' · ' + label + ' · ' + (value == null ? text('нет данных', 'no data') : amount);
    return `<button type="button" data-modal="online" data-widget-date="${date}" aria-haspopup="dialog"
      aria-label="${hint}" title="${hint}" class="chart-column" ${value === null ? 'disabled' : ''}>
      <b>${amount}</b><span class="bar-track"><span style="height:${(value || 0) / top * 100}%"></span></span><small>${day}</small></button>`;
  }).join('');
  const message = busy ? text('Загрузка…', 'Loading…') : failed ? text('Данные недоступны', 'Data unavailable')
    : text('За неделю нет данных', 'No data this week');
  const action = text('Открыть статистику за день и историю', 'Open daily activity and history');
  const warning = stale ? '<span class="activity-stale">' + text('Последние доступные данные', 'Last available data') + '</span>' : '';
  widget.innerHTML = activityFilters(text, esc, 'v2-widget', caption) +
    `<button class="activity-open" type="button" data-modal="online" aria-haspopup="dialog" title="${action}" aria-label="${action}"><span class="open-copy">${label} · ${text('7 дней', '7 days')} </span>↗</button>
    <div class="chart" id="v2-chart">${week.some(day => day.value !== null) ? columns : '<span class="empty">' + message + '</span>'}${warning}</div>`;
  if (focus) {
    const selector = focus.id ? '#' + focus.id : focus.dataset.widgetDate ? '[data-widget-date="' + focus.dataset.widgetDate + '"]'
      : focus.dataset.activityMode ? '[data-activity-mode="' + focus.dataset.activityMode + '"]' : '.activity-open';
    widget.querySelector(selector)?.focus({preventScroll: true});
  }
}

export function mountStats() {
  $('day-driver').addEventListener('click', event => void presentation.openDriverDay(event.currentTarget));
  const widget = $('activity-widget');
  widget.addEventListener('click', event => {
    const button = event.target.closest('[data-activity-mode]');
    if (button) selectActivity(button.dataset.activityMode, activityState().server);
  });
  widget.addEventListener('change', event => {
    if (event.target.matches('[data-activity-server]')) selectActivity(activityState().mode, event.target.value);
  });
  watchActivity(drawActivity);
  drawActivity();
  subscribe(({day, stats, servers, serversStale, loading}) => {
    changed('stats', [loading.homeError, day, stats, countReportedPlayers(servers, serversStale)], draw);
    presentation.refreshDriverDay();
  });
}
