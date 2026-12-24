// Statistics of the project: pilot of the day, totals and pilots online by days. Also shown on the pages of polls.
import {siteState, subscribe} from '../../src/data/site-state.js';
import {$, changed, date, esc, label, number, rating, text} from '../page-tools.js';
import {countReportedPlayers} from '../server-cards.js';
import {presentation} from '../windows.js';

const metric = (value, title) => `<div class="metric"><span>${title}</span><b>${number(value)}</b></div>`;

function draw() {
  const {day, stats, online, servers, serversStale, loading} = siteState();
  const pilot = $('day-driver');
  pilot.textContent = day?.driver || (loading.homeError ? text('Данные временно недоступны', 'Data temporarily unavailable') : text('Нет пилота дня', 'No driver of the day'));
  pilot.dataset.driver = day?.public_id || '';
  $('day-ratings').innerHTML = day ? rating(day, 'elo', null, true) + rating(day, 'sr', null, true) : '';
  $('metrics').innerHTML = metric(stats?.drivers_total, label('pilots')) + metric(stats?.races_total, label('racesCol'))
    + metric(countReportedPlayers(servers, serversStale), text('Пилотов онлайн', 'Drivers online'));
  const top = Math.max(1, ...online.map(({value}) => value));
  $('chart').innerHTML = online.map(({value, label: name}) =>
    `<div class="chart-column"><b>${number(value)}</b><div class="bar-track"><span style="height:${Math.max(2, value / top * 100)}%"></span></div><small>${esc(name)}</small></div>`).join('')
    || `<p class="empty">${loading.homeError ? text('Данные временно недоступны', 'Data temporarily unavailable') : label('noData')}</p>`;
  document.querySelector('.stats-panel .head-note').textContent = stats?.updated_at ? text('Данные: ', 'Updated: ') + date(stats.updated_at) : '';
}

export function mountStats() {
  $('day-driver').addEventListener('click', event => void presentation.openDriverDay(event.currentTarget));
  const chart = document.querySelector('.online');
  chart.addEventListener('keydown', event => {
    if (!['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    void presentation.openOnline(chart);
  });
  subscribe(({day, stats, online, servers, serversStale, loading}) => {
    changed('stats', [loading.homeError, day, stats, online, countReportedPlayers(servers, serversStale)], draw);
    presentation.refreshDriverDay();
  });
}
