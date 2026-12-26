import {activityPage, activityPageForDate, activityHourPeak, periodsForActivity} from './online-activity-model.js';
import {activityFilters, activityState, liveCount, refreshActivity, selectActivity, today} from './activity-feed.js';

export function createOnlineActivity({esc, text, number, track}) {
  let scale = 'days', selected = '', page = 0, view = 'overview', selectedHour = null;
  let unavailableDate = '';
  const locale = text('ru-RU', 'en-GB');
  const format = options => new Intl.DateTimeFormat(locale, {...options, timeZone: 'UTC'});
  const full = format({day: 'numeric', month: 'short', year: 'numeric'});
  const month = format({month: 'long', year: 'numeric'});
  const short = format({day: '2-digit', month: '2-digit'});
  const dateLabel = (date, fmt = full) => fmt.format(new Date(date + 'T00:00:00Z'));
  const decimal = new Intl.NumberFormat(locale, {maximumFractionDigits: 1});
  const value = n => n == null ? '—' : decimal.format(n);
  const pad = h => String(h).padStart(2, '0');
  const size = () => scale === 'days' ? 14 : 12;
  const card = (label, content, extra = '') =>
    `<div><span>${label}</span><b>${content}</b>${extra ? '<small>' + extra + '</small>' : ''}</div>`;
  const button = (attr, active, label) =>
    `<button type="button" ${attr} aria-pressed="${active}">${label}</button>`;
  const clock = stamp => stamp?.slice(11, 16) || '—';
  const unit = () => text('МСК', 'MSK');
  const average = () => text('Средний онлайн', 'Average online');
  const unique = () => text('Уникальные пилоты', 'Unique drivers');
  const peak = () => text('Пиковый онлайн', 'Peak online');
  const coverage = () => text('Минут с данными', 'Minutes sampled');
  const range = period => period.start <= selected && selected <= period.end;

  function facts(day, online) {
    if (!day) return empty();
    if (online) {
      return `<div class="pilot-activity-facts">
        ${card(average(), value(day.average), text('за выбранный день', 'for selected day'))}
        ${card(peak(), number(day.maximum), clock(day.peakAt) + ' ' + unit())}
        ${card(coverage(), number(day.samples) + ' / 1 440', text('один замер в минуту', 'one sample per minute'))}
      </div>`;
    }
    const highest = activityHourPeak(day);
    return `<div class="pilot-activity-facts">
      ${card(unique(), number(day.unique_players), text('за день', 'per day'))}
      ${card(text('Гонки', 'Races'), number(day.races), text('В среднем пилотов', 'Avg. drivers') + ' · ' + value(day.avg_players_per_race))}
      ${card(text('Пик за час', 'Hourly peak'), number(highest?.value), highest ? highest.hours.map(h => h + ':00').join(', ') + ' ' + unit() : '')}
    </div>`;
  }

  function rhythm(day, online) {
    if (!day) return '';
    const hours = Array.from({length: 24}, (_, h) => day.hours?.find(row => Number(row.hour) === h));
    const amount = row => online ? row?.average : row?.unique_players;
    const high = row => online ? row?.maximum : row?.unique_players;
    const max = Math.max(0, ...hours.map(row => high(row) ?? 0));
    const picked = selectedHour != null && hours[selectedHour] ? selectedHour : hours.findIndex(row => high(row) === max);
    function hint(h, row) {
      const time = pad(h) + ':00–' + pad(h) + ':59 ' + unit();
      if (!row) return time + ' · ' + text('нет замера', 'no data');
      if (online) return time + ' · ' + average() + ' ' + value(row.average) + ' · ' + peak() + ' ' +
        number(row.maximum) + ' (' + clock(row.peakAt) + ') · ' + coverage() + ' ' + row.samples + '/60';
      return time + ' · ' + unique() + ' ' + number(row.unique_players) + ' · ' + text('Гонки', 'Races') + ' ' + number(row.races);
    }
    const height = n => (100 * (n || 0) / Math.max(1, max)).toFixed(2);
    return `<section class="activity-rhythm">
      <div class="activity-caption"><h3>${text('По часам', 'By hour')} · ${unit()}</h3>
      <span>${online ? text('Среднее и пик', 'Average and peak') : unique()}</span></div>
      <div class="pilot-activity-hour-chart">${hours.map((row, h) => {
        const title = esc(hint(h, row));
        return `<button type="button" data-activity-hour="${h}" aria-pressed="${h === picked}" aria-label="${title}" title="${title}"
          class="${max && high(row) === max ? 'is-peak' : ''}" ${row ? '' : 'disabled'}>
          <b>${value(amount(row))}</b>
          <span class="pilot-activity-hour-track">${online ? '<i class="activity-high" style="height:' + height(high(row)) + '%"></i>' : ''}
          <i style="height:${height(amount(row))}%"></i></span><small>${pad(h)}</small>
        </button>`;
      }).join('')}</div>
      <p class="activity-hint" role="status">${picked >= 0 ? esc(hint(picked, hours[picked])) : text('Нет почасовых данных', 'No hourly data')}</p>
    </section>`;
  }

  function empty() {
    return '<p class="empty">' + text('За выбранный период нет данных.', 'No data for the selected period.') + '</p>';
  }

  function dates(days) {
    const byMonth = [...new Set(days.map(p => p.start.slice(0, 7)))].reverse();
    const m = selected.slice(0, 7);
    const option = (key, active, title) => `<option value="${key}" ${active ? 'selected' : ''}>${esc(title)}</option>`;
    return `<div class="online-controls">
      <select aria-label="${text('Месяц', 'Month')}" id="v2-online-month">${byMonth.map(k =>
        option(k, k === m, dateLabel(k + '-01', month))).join('')}</select>
      <select aria-label="${text('Дата', 'Date')}" id="v2-online-date">${days.filter(p => p.start.startsWith(m)).map(p =>
        option(p.start, p.start === selected, dateLabel(p.start) + (p.average == null ? ' —' : ''))).join('')}</select>
      <button type="button" data-activity-latest>${text('К последней дате', 'Latest date')}</button>
    </div>`;
  }

  function archive(periods, online) {
    const monthly = scale === 'months';
    page = activityPageForDate(periods, selected, size());
    const window = activityPage(periods, page, size());
    const max = Math.max(1, ...window.periods.map(p => p.maximum || 0));
    const title = online ? average() : monthly ? text('В среднем за день', 'Daily average') : unique();
    const label = p => dateLabel(p.start, monthly ? month : short);
    const navigate = (dir, disabled, arrow, name) =>
      `<button type="button" data-activity-page="${dir}" aria-label="${name}" ${disabled ? 'disabled' : ''}>${arrow}</button>`;
    return `<div class="online-history">
      <div class="online-history-scales">${button('data-activity-scale="days"', !monthly, text('Дни', 'Days'))}
      ${button('data-activity-scale="months"', monthly, text('Месяцы', 'Months'))}</div>
      <div class="online-history-navigation">
        ${navigate('older', page === window.maxPage, '←', text('Раньше', 'Earlier'))}
        <p>${dateLabel(window.periods[0].start)} – ${dateLabel(window.periods.at(-1).latestDate)}</p>
        ${navigate('newer', !page, '→', text('Позже', 'Later'))}
      </div>
      <p class="activity-key">${title}${monthly || online ? text(' · тёмный столбец — максимум', ' · dark bar shows maximum') : ''}</p>
      <div class="online-history-scroll"><div class="online-history-chart">
      ${window.periods.map(p => {
        const hint = label(p) + ' · ' + title + ' ' + value(p.average);
        const high = (monthly || online) && p.maximum != null;
        return `<button type="button" class="online-history-period${p.average == null ? ' is-missing' : ''}" data-activity-date="${p.latestDate}"
          aria-pressed="${range(p)}" title="${esc(hint)}" aria-label="${esc(hint + (high ? text(' · максимум ', ' · maximum ') + p.maximum : ''))}">
          <b>${value(p.average)}</b><span class="online-history-bar">
          ${high ? '<i class="online-history-maximum" style="height:' + p.maximum / max * 100 + '%"></i>' : ''}
          <i class="online-history-average" style="height:${(p.average || 0) / max * 100}%"></i></span>
          <span class="online-history-date">${esc(label(p))}${monthly && p.partial ? ' *' : ''}</span>
        </button>`;
      }).join('')}</div></div>
      ${monthly ? '<p class="activity-key">' + text('* Неполный месяц. Учитываются только доступные данные.', '* Incomplete month. Available observations only.') + '</p>' : ''}
    </div>`;
  }

  function monthly(period, online) {
    if (!period) return empty();
    return `<section class="online-history-details"><h3>${dateLabel(period.start, month)}</h3>
      <div class="pilot-activity-facts">
        ${card(online ? average() : text('Уникальных в среднем за день', 'Daily unique drivers'), value(period.average))}
        ${card(online ? peak() : text('Дневной максимум', 'Daily maximum'), number(period.maximum),
          period.peakDate ? dateLabel(period.peakDate) + (online ? ' · ' + clock(period.peakAt) + ' ' + unit() : '') : '')}
        ${online ? card(coverage(), number(period.samples), text('За месяц', 'Monthly total') + ' · ' + number(period.calendarDays * 1440))
          : card(text('Гонки', 'Races'), number(period.races), text('Дней с данными', 'Days with data') + ' · ' + period.observedDays + '/' + period.calendarDays)}
      </div>
      <button type="button" class="online-history-drill" data-activity-drill>${text('Перейти к дате', 'Go to date')} · ${dateLabel(selected)} →</button></section>`;
  }

  function calendar() {
    const {days, mode} = activityState();
    return periodsForActivity(days.filter(day => day.date <= todayKey), 'days', mode);
  }
  let todayKey = today();
  function render() {
    todayKey = today();
    const {mode, days, busy, failed, lastSample, stale} = activityState();
    const online = mode === 'online';
    const daily = calendar();
    const showMonths = view === 'history' && scale === 'months';
    const periods = showMonths ? periodsForActivity(days.filter(d => d.date <= todayKey), 'months', mode) : daily;
    const tab = (key, title) => `<button type="button" id="v2-activity-tab-${key}" role="tab"
      data-activity-tab="${key}" aria-selected="${view === key}" aria-controls="v2-activity-panel" tabindex="${view === key ? 0 : -1}">${title}</button>`;
    let content;
    if (!daily.length) {
      content = busy ? `<p class="empty" role="status">${text('Загрузка…', 'Loading…')}</p>`
        : failed ? `<p class="empty">${text('Статистика временно недоступна.', 'Statistics temporarily unavailable.')}</p>
          <button type="button" data-activity-retry>${text('Повторить', 'Retry')}</button>` : empty();
    } else {
      if (!daily.some(range)) {
        unavailableDate = selected;
        selected = daily.at(-1).start;
      }
      const day = daily.find(range)?.days[0];
      const tracks = day?.tracks || [];
      const summary = showMonths ? monthly(periods.find(range), online) :
        `<section class="online-history-details">
          <div class="activity-caption"><h3>${dateLabel(selected)}</h3>
          ${selected === todayKey ? '<span>' + text('Сегодня · день идёт', 'Today · in progress') + '</span>' : ''}</div>
          ${facts(day, online)}
          ${rhythm(day, online)}
          ${!online && day?.activity_score != null ? `<details class="activity-tracks">
            <summary>${text('Индекс активности', 'Activity score')} · ${day.activity_score}/100</summary>
            ${text('Доля от рекордов выбранных серверов. Уникальные пилоты — 45%, участия в гонках — 40%, гонки — 15%.',
              'Relative to records for the selected servers. Unique drivers 45%, race entries 40%, races 15%.')}
          </details>` : ''}
          ${tracks.length ? '<details class="activity-tracks"><summary>' + text('Трассы', 'Tracks') + ' · ' + tracks.length + '</summary>' + esc(tracks.map(track).join(', ')) + '</details>' : ''}
        </section>`;
      const notice = unavailableDate ? '<p class="activity-note" role="status">' + dateLabel(unavailableDate) +
        text(' · данных нет. Показана последняя доступная дата.', ' · no data. Showing latest available date.') + '</p>' : '';
      content = notice + (view === 'history' ? archive(periods, online) : '') +
        (showMonths ? '' : dates(daily)) + summary;
    }
    const note = online
      ? text('Каждую минуту считаем подключённых пилотов. Среднее и пик берём по этим замерам. Пропуски не считаем нулями.',
        'Connected drivers are sampled once per minute. Averages and peaks use those samples. Missing minutes are excluded.')
      : text('Каждого участника считаем один раз за час и один раз за день по времени финиша гонок.',
        'Each driver counts once per hour and once per day, by race finish time.');
    const stamp = lastSample ? text('Последний замер', 'Last sample') + ' · ' +
      dateLabel(lastSample.slice(0, 10), short) + ' ' + clock(lastSample) + ' ' + unit() : '';
    return `<div class="pilot-activity">
      ${activityFilters(text, esc, 'v2-activity')}
      ${online ? `<div class="activity-live"><strong>${text('Сейчас онлайн', 'Online now')} · <b data-activity-current>${number(liveCount())}</b></strong><span>${esc(stamp)}</span></div>` : ''}
      <p class="activity-note">${note} ${unit()}.</p>
      ${stale ? '<p role="status">' + text('Не удалось обновить. Показаны последние данные.', 'Update failed. Showing last data.') + '</p>' : ''}
      <div class="pilot-activity-tabs" role="tablist" aria-label="${text('Период', 'Period')}">
        ${tab('overview', text('Обзор дня', 'Daily overview'))}${tab('history', text('История', 'History'))}
      </div>
      <div id="v2-activity-panel" role="tabpanel" aria-labelledby="v2-activity-tab-${view}">${content}</div>
    </div>`;
  }

  function change(target) {
    unavailableDate = '';
    if (target.matches('[data-activity-server]')) selectActivity(activityState().mode, target.value);
    else if (target.id === 'v2-online-month') {
      const matches = calendar().filter(period => period.start.startsWith(target.value));
      selected = (matches.filter(p => p.average != null).at(-1) || matches.at(-1))?.start || selected;
    } else if (target.id === 'v2-online-date') selected = target.value;
    else return false;
    selectedHour = null;
    return true;
  }

  function click(target) {
    const b = target.closest('button')?.dataset;
    if (!b) return false;
    unavailableDate = '';
    if (b.activityMode) selectActivity(b.activityMode, activityState().server);
    else if (b.activityTab) view = b.activityTab;
    else if (b.activityScale) scale = b.activityScale;
    else if (b.activityPage) {
      const {days, mode} = activityState();
      const periods = periodsForActivity(days.filter(d => d.date <= todayKey), scale, mode);
      const next = page + (b.activityPage === 'older' ? 1 : -1);
      selected = activityPage(periods, next, size()).periods.at(-1)?.latestDate || selected;
    } else if (b.activityDate) selected = b.activityDate;
    else if (b.activityDrill !== undefined) scale = 'days';
    else if (b.activityLatest !== undefined) selected = '';
    else if (b.activityRetry !== undefined) refreshActivity(true);
    else if (b.activityHour !== undefined) {
      selectedHour = Number(b.activityHour);
      return true;
    } else return false;
    selectedHour = null;
    return true;
  }

  function keydown(event) {
    if (!event.target.closest('[data-activity-tab]') || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return null;
    view = event.key === 'Home' ? 'overview' : event.key === 'End' ? 'history' : view === 'overview' ? 'history' : 'overview';
    return `[data-activity-tab="${view}"]`;
  }

  function open(trigger) {
    view = 'overview';
    scale = 'days';
    unavailableDate = '';
    selected = trigger?.dataset.widgetDate || '';
    selectedHour = null;
    refreshActivity();
  }

  return {render, change, click, keydown, open};
}
