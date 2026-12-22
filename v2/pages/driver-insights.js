// Markup of the PRO analytics. Numbers come ready from the model, words explain what they mean.
import {lapTime,finite} from '../driver-support-model.js?v=20261121paddock1';
import {sectorInsight,paceInsight,groupResults,startInsight} from '../driver-insights-model.js?v=20261222insights1';

export function insightViews({owner,driver,text,number,escape,metric,trackName}) {
  const self = owner ? text('Ты','You') : escape(driver);
  const seconds = ms => finite(ms) ? `${(Math.abs(ms) / 1000).toFixed(3)} ${text('с','s')}` : '—';
  const signedSeconds = ms => finite(ms) ? `${ms > 0 ? '+' : ms < 0 ? '−' : ''}${seconds(ms)}` : '—';
  const sectorTime = ms => finite(ms) ? ms >= 60000 ? lapTime(ms) : (ms / 1000).toFixed(3) : '—';
  const percent = value => finite(value) ? Math.round(value) + '%' : '—';
  // The middle of an even number of places falls between two of them.
  const place = value => Number.isInteger(value) ? `P${value}` : `P${Math.floor(value)}–${Math.ceil(value)}`;
  const note = value => `<p class="method-note">${value}</p>`;

  function time(races) {
    const sectors = sectorInsight(races), pace = paceInsight(races);
    const title = `<h3>${text('Где время','Where the time is')}</h3>`;
    if (!sectors) return `<section class="insight">${title}<p class="page-empty">${text('Нужно хотя бы 10 чистых кругов с секторами на этой трассе и машине.','At least 10 clean laps with sectors on this track and car are needed.')}</p></section>`;
    const widest = Math.max(...sectors.sectors.map(sector => sector.loss), 1);
    const weak = sectors.sectors[sectors.weakest];
    const rows = sectors.sectors.map((sector, index) => `<tr${index === sectors.weakest ? ' class="is-key"' : ''}><th scope="row">${text('Сектор','Sector')} ${index + 1}</th>
      <td>${sectorTime(sector.best)}</td><td>${sectorTime(sector.typical)}</td>
      <td class="insight-bar"><i style="width:${sector.loss / widest * 100}%"></i><b>+${seconds(sector.loss)}</b></td><td class="is-extra">${sector.inBestLap ? '+' + seconds(sector.inBestLap) : text('лучший','best')}</td></tr>`).join('');
    const phaseNames = [text('Начало','Start'),text('Середина','Middle'),text('Конец','End')];
    const reach = pace?.phases ? Math.max(...pace.phases.map(Math.abs), 100) : 1;
    const phases = pace?.phases ? `<div class="insight-phases">${pace.phases.map((delta, index) => `<div><span>${phaseNames[index]}</span><i class="${delta > 0 ? 'is-slow' : 'is-fast'}" style="--size:${Math.abs(delta) / reach * 100}%"></i><b>${signedSeconds(delta)}</b></div>`).join('')}</div>
      ${note(text(`Отклонение от обычного темпа в ${pace.phaseRaces} гонках. К концу машина легче, поэтому небольшое ускорение нормально.`,`Difference from the usual pace in ${pace.phaseRaces} races. The car gets lighter, so a small gain at the end is normal.`))}`
      : note(text('Для фаз нужна гонка от 9 кругов с чистыми кругами в каждой трети.','Phases need a race of 9 laps or more with clean laps in every third.'));
    return `<section class="insight">${title}
      <p class="insight-lead">${text(`Главный резерв — сектор ${sectors.weakest + 1}: обычно на ${seconds(weak.loss)} медленнее собственного лучшего.`,`The main reserve is sector ${sectors.weakest + 1}: usually ${seconds(weak.loss)} off the personal best.`)}</p>
      <div class="insight-columns"><div class="chart-panel"><div class="insight-scroll"><table class="insight-table"><thead><tr><th scope="col"></th><th scope="col">${text('Лучший','Best')}</th><th scope="col">${text('Обычно','Usual')}</th><th scope="col">${text('Потеря','Loss')}</th><th scope="col" class="is-extra">${text('В лучшем круге','In the best lap')}</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="insight-facts">${metric(text('Идеальный круг','Ideal lap'),lapTime(sectors.ideal),text('Сумма лучших секторов','Sum of the best sectors'))}${metric(text('Запас к лучшему кругу','Gap to the best lap'),seconds(sectors.gain),text(`Лучший круг ${lapTime(sectors.best)}`,`Best lap ${lapTime(sectors.best)}`))}${metric(text('Обычный круг','Usual lap'),lapTime(sectors.typical),text(`${number(sectors.laps)} чистых кругов`,`${number(sectors.laps)} clean laps`))}</div></div>
      <div class="chart-panel"><span class="eyebrow">${text('Ровность темпа','Pace consistency')}</span>
        ${pace ? `<strong class="insight-value">${seconds(pace.spread)}</strong><p class="page-help">${text('В таком диапазоне лежит половина чистых кругов гонки. Меньше — ровнее.','Half of the clean laps of a race fit in this range. Smaller is steadier.')}${pace.change === null ? '' : ' ' + (Math.abs(pace.change) < 30 ? text('За период почти не изменился.','Almost unchanged over the period.') : pace.change < 0 ? text(`За период стал ровнее на ${seconds(pace.change)}.`,`Steadier by ${seconds(pace.change)} over the period.`) : text(`За период разброс вырос на ${seconds(pace.change)}.`,`The spread grew by ${seconds(pace.change)} over the period.`))}</p><span class="eyebrow">${text('Темп по ходу гонки','Pace through the race')}</span>${phases}` : `<p class="page-help">${text('Нужна гонка хотя бы с 6 чистыми кругами.','A race with at least 6 clean laps is needed.')}</p>`}</div></div></section>`;
  }

  function results(races, by, period) {
    const groups = {track:text('Трассы','Tracks'),car:text('Машины','Cars'),weather:text('Погода','Weather')};
    const weather = {dry:text('Сухо','Dry'),wet:text('Дождь','Wet'),unknown:text('Нет данных','No data')};
    const label = key => by === 'track' ? trackName(key) : by === 'weather' ? weather[key] : key;
    const zones = startInsight(races).map(zone => {
      const name = zone.to === Infinity ? `P${zone.from}+` : `P${zone.from}–${zone.to}`;
      return `<div class="chart-panel"><span class="eyebrow">${text('Старт','Grid')} ${name}</span>${zone.races ? `<strong class="insight-value">${place(zone.start)} → ${place(zone.finish)}</strong>
        <p class="page-help">${text(`Обычный старт и финиш. Место сохранено или улучшено в ${percent(zone.kept)} гонок.`,`Usual grid and finish. Place kept or improved in ${percent(zone.kept)} of races.`)}</p><small>${text('Гонок','Races')}: ${number(zone.races)} · ${text('побед','wins')}: ${number(zone.wins)}</small>` : `<p class="page-help">${text('Таких стартов не было.','No starts from here.')}</p>`}</div>`;
    }).join('');
    const rows = groupResults(races, by).map(row => `<tr><th scope="row">${escape(label(row.key))}</th><td>${number(row.races)}</td><td>${number(row.wins)}</td><td>${number(row.podiums)}</td><td>${finite(row.finish) ? row.finish.toFixed(1) : '—'}</td>${by === 'track' ? `<td>${lapTime(row.best)}</td>` : ''}<td>${percent(row.validShare)}</td></tr>`).join('');
    return `<div class="section-heading"><div><h3>${text('Трассы и старты','Tracks and starts')}</h3><p>${text('Результаты по трассам, машинам и погоде и что даёт стартовая позиция. Только зачтённые гонки.','Results by track, car and weather, and what the grid slot brings. Counted races only.')}</p></div><label>${text('Период','Period')}<select id="results-days">${[[0,text('Всё время','All time')],[365,text('365 дней','365 days')],[90,text('90 дней','90 days')],[30,text('30 дней','30 days')]].map(([value,name]) => `<option value="${value}"${value === period ? ' selected' : ''}>${name}</option>`).join('')}</select></label></div>
      ${races.length ? `<div class="insight-zones">${zones}</div><div class="insight-switch" role="group" aria-label="${text('Группировка','Group by')}">${Object.entries(groups).map(([value,name]) => `<button class="button" type="button" data-results-by="${value}" aria-pressed="${value === by}">${name}</button>`).join('')}</div>
      <div class="insight-scroll"><table class="insight-table"><thead><tr><th scope="col">${groups[by]}</th><th scope="col">${text('Гонки','Races')}</th><th scope="col">${text('Победы','Wins')}</th><th scope="col">${text('Подиумы','Podiums')}</th><th scope="col">${text('Средний финиш','Average finish')}</th>${by === 'track' ? `<th scope="col">${text('Лучший круг','Best lap')}</th>` : ''}<th scope="col">${text('Валидные круги','Valid laps')}</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="page-empty">${text('За этот период зачтённых гонок нет.','No counted races in this period.')}</p>`}`;
  }

  function placeChart(review) {
    const {laps,rivals,distance} = review, all = [...laps.map(lap => lap.place),...rivals.flatMap(rival => rival.places)];
    const last = Math.max(...all, 4), left = lap => distance === 1 ? 50 : (lap - 1) / (distance - 1) * 100, top = place => (place - 1) / (last - 1) * 100;
    const step = [1,2,5,10,20].find(value => last / value <= 7) ?? 25;
    const ticks = [1,...Array.from({length:Math.floor(last / step)},(_,index) => (index + 1) * step)].filter((value,index,list) => list.indexOf(value) === index);
    const lapStep = [1,2,5,10,20].find(value => distance / value <= 10) ?? 25;
    const line = places => places.map((place,index) => `${left(index + 1)},${top(place)}`).join(' ');
    return `<div class="pace-chart is-places" tabindex="0" role="group" aria-label="${text('Место на каждом круге. Стрелки влево и вправо переключают круги.','Place on every lap. Use the left and right arrows to move between laps.')}">
      <div class="pace-scale" aria-hidden="true">${ticks.map(place => `<span style="top:${top(place)}%">P${place}</span>`).join('')}</div>
      <div class="pace-plot">${ticks.map(place => `<i class="pace-line" style="top:${top(place)}%"></i>`).join('')}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${rivals.map((rival,index) => `<polyline class="rival-path rival-${index}" points="${line(rival.places)}"/>`).join('')}<polyline class="pace-path" points="${line(laps.map(lap => lap.place))}"/></svg>
        ${laps.map((lap,index) => `<i class="pace-point${lap.valid ? '' : ' is-slow'}" data-pace-point="${index}" style="left:${left(lap.number)}%;top:${top(lap.place)}%"></i>`).join('')}
        <i class="pace-cursor" hidden></i><div class="pace-tip" role="status" hidden></div></div>
      <div class="pace-dates" aria-hidden="true">${Array.from({length:distance},(_,index) => index + 1).filter(lap => lap === 1 || lap % lapStep === 0).map(lap => `<span style="left:${left(lap)}%">${lap}</span>`).join('')}</div></div>
      <div class="insight-legend"><span class="is-me">${self}</span>${rivals.map((rival,index) => `<span class="rival-${index}">P${rival.finish} ${escape(rival.driver)}</span>`).join('')}<span class="is-invalid">${text('невалидный круг','invalid lap')}</span></div>`;
  }

  function lapTip(review, index) {
    const lap = review.laps[index];
    return `<strong>P${lap.place} · ${lapTime(lap.ms)}</strong><span>${text('Круг','Lap')} ${lap.number}${lap.valid ? '' : ' · ' + text('невалидный','invalid')}</span>
      ${lap.place > 1 ? `<span>${text('До лидера','To the leader')}: ${seconds(lap.toLeader)}</span><span>${text('Впереди','Ahead')}: ${escape(lap.ahead)}, ${seconds(lap.toAhead)}</span>` : `<span>${text('Лидер гонки','Race leader')}</span>`}`;
  }

  function race(state, options) {
    const {review,status} = state;
    const heading = `<div class="section-heading"><div><h3>${text('Разбор гонки','Race review')}</h3><p>${text('Как менялось место и каким был темп среди всех.','How the place changed and how the pace compared with the field.')}</p></div></div><div class="filters is-single"><label>${text('Гонка','Race')}<select id="review-race">${options}</select></label></div>`;
    if (status === 'loading') return heading + `<p class="page-empty" role="status">${text('Загружаем круги всех участников…','Loading laps of all drivers…')}</p>`;
    if (status === 'error') return heading + `<div class="empty">${text('Не удалось загрузить гонку.','Could not load the race.')} <button class="button" type="button" data-review-retry>${text('Повторить','Retry')}</button></div>`;
    if (!review) return heading + `<p class="page-empty">${text('Для этой гонки нет покруговых данных.','There is no lap data for this race.')}</p>`;
    const {pace} = review;
    const places = review.behind > 0 ? text(`Отставание: ${review.behind} кр.`,`${review.behind} laps down`) : text('Полная дистанция','Full distance');
    const sectors = review.sectors.map((sector,index) => sector && `<tr><th scope="row">${text('Сектор','Sector')} ${index + 1}</th><td>${sectorTime(sector.value)}</td><td>${sectorTime(sector.best)}</td><td>${sector.value > sector.best ? '+' + seconds(sector.value - sector.best) : text('лучший','best')}</td><td>P${sector.rank}</td></tr>`).filter(Boolean).join('');
    return heading + `<div class="progress-metrics is-four">
        ${metric(text('Старт → финиш','Grid → finish'),`${review.start ? 'P' + review.start : '—'} → P${review.finish ?? '—'}`,`${text('Участников','Drivers')}: ${review.cars} · ${places}${review.wet ? ' · ' + text('дождь','wet') : ''}`)}
        ${metric(text('Место по темпу','Pace rank'),pace ? 'P' + pace.rank : '—',pace ? text(`Среди ${pace.of} пилотов с 5+ чистыми кругами`,`Of ${pace.of} drivers with 5+ clean laps`) : text('Нужно 5 чистых кругов','5 clean laps are needed'))}
        ${metric(text('Обычный круг','Usual lap'),pace ? lapTime(pace.value) : '—',pace ? pace.value > pace.best ? text(`+${seconds(pace.value - pace.best)} к самому быстрому`,`+${seconds(pace.value - pace.best)} to the fastest`) : text('Самый быстрый темп гонки','The fastest pace of the race') : '')}
        ${metric(text('Кругов в лидерах','Laps led'),review.led === null ? '—' : number(review.led),`${text('из','of')} ${number(review.laps.length)}`)}</div>
      <section class="chart-panel"><div class="chart-head"><span class="eyebrow">${text('Место по кругам','Place by lap')}</span></div>${review.reliable ? placeChart(review) : `<div class="empty">${text('Порядок на кругах не сошёлся с протоколом, поэтому график не показан.','The lap order does not match the results, so the chart is hidden.')}</div>`}</section>
      <div class="insight-columns is-even"><section class="chart-panel"><span class="eyebrow">${text('Сектора против всех','Sectors against the field')}</span>${sectors ? `<div class="insight-scroll"><table class="insight-table"><thead><tr><th scope="col"></th><th scope="col">${owner ? self : text('Пилот','Driver')}</th><th scope="col">${text('Быстрейший','Fastest')}</th><th scope="col">${text('Разница','Gap')}</th><th scope="col">${text('Место','Rank')}</th></tr></thead><tbody>${sectors}</tbody></table></div>${note(text('Сравнивается обычный сектор на чистых кругах, не разовый рекорд.','Usual sectors on clean laps are compared, not single records.'))}` : `<p class="page-help">${text('Не хватает чистых кругов.','Not enough clean laps.')}</p>`}</section>
      <section class="chart-panel"><span class="eyebrow">${text('Где потеряно время','Where time was lost')}</span>${review.losses.length ? `<ul class="insight-losses">${review.losses.map(lap => `<li><b>${text('Круг','Lap')} ${lap.number}</b><span>+${seconds(lap.lost)} ${text('к обычному','to usual')}</span><strong>${lap.place && lap.from ? lap.from === lap.place ? `P${lap.place}` : `P${lap.from} → P${lap.place}` : ''}</strong></li>`).join('')}</ul>${note(text('Сюда попадают и плановые пит-стопы: в данных они не отмечены.','Planned pit stops are included: the data does not mark them.'))}` : `<p class="page-help">${text('Кругов с большой потерей не было.','There were no laps with a big loss.')}</p>`}</section></div>`;
  }

  return {time,results,race,lapTip};
}
