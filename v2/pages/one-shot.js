// «Один шанс»: the section with all one-off events and the page of one event. The address of an event never changes,
// its content follows the time: announcement, race, preliminary results, official results.
import {changeEntry, loadEntries, loadEvents, loadResults, mediaHref} from '../../src/data/one-shot.js';
import {carName} from '../../src/data/cars.js';
import {signInUrl} from '../../src/data/session.js';
import {siteState} from '../../src/data/site-state.js';
import {askAgainIn, calendarFile, entryState, eventStage, litLamps, nextEvent, pastEvents, programme, timeLeft} from '../../src/features/one-shot/event-model.js';
import {prizeName} from '../../src/features/one-shot/prize-name.js';
import {weatherLink} from '../../src/features/weather/forecast.js';
import {notLoaded} from '../../src/shared/not-loaded.js';
import {lapTime} from '../../src/ui/format.js';
import {eloMultiplier, eloText} from '../elo-duration.js';
import {clockOf, dayWithYear, eventCover, eventDay, eventHref, eventName, eventWhen, markedName, minutes, moment, shortDay} from '../one-shot-parts.js';

const ROWS = 10, REFRESH = 60000;
/** The pilot pressed the button and was sent to Steam: the request is finished right after Steam brings them back. */
const intention = 'asgOneShotJoin', intentionLife = 10 * 60000;

export async function startOneShotPage({view, screen, language, text, esc, number, subscribe, showDialog, presentation}) {
  const pageHref = path => (language === 'en' ? '/en/' : '/') + path;
  const driver = row => row.id ? `<a href="${pageHref('driver/')}?id=${encodeURIComponent(row.id)}">${esc(row.name)}</a>` : esc(row.name);
  const mark = note => `<div class="one-shot-mark"><b>${text('ОДИН ШАНС', 'ONE SHOT')}</b><span>${note}</span></div>`;
  const slogan = text('Одна гонка. Второй такой не будет.', 'One race. It will not be repeated.');
  const lamps = `<div class="os-lights" aria-hidden="true">${'<i></i>'.repeat(5)}<small>${text('Последние 5 дней:<br>по огню в день', 'The last 5 days:<br>a light a day')}</small></div>`;
  const facts = rows => `<dl class="os-facts">${rows.filter(Boolean).map(([name, value]) => `<dt>${name}</dt><dd>${value}</dd>`).join('')}</dl>`;
  const crumbs = event => `<nav class="page-breadcrumb" aria-label="${text('Путь', 'Breadcrumb')}"><a href="${pageHref('')}">${text('Главная', 'Home')}</a><span>/</span>`
    + (event ? `<a href="${pageHref('one-shot/')}">${text('Один шанс', 'One Shot')}</a><span>/</span><b>${esc(eventName(event))}</b>` : `<b>${text('Один шанс', 'One Shot')}</b>`) + '</nav>';

  /* Rewards */
  const tiers = {pro: 'PRO', vip: 'VIP', supporter: 'Supporter'};
  const places = prize => (prize.from === prize.to ? prize.from : prize.from + '–' + prize.to) + text(' место', prize.from === prize.to ? ' place' : ' places');
  const gift = prize => prize ? `<span class="os-gift is-${esc(prize.kind)}">${esc(prizeName(prize, text, language))}</span>` : '';
  function rewards(event) {
    // Up to three first places with a prize are shown as cards, everything else as lines.
    const cards = event.prizes.filter(prize => prize.kind === 'prize' && prize.from === prize.to && prize.to <= 3), lines = event.prizes.filter(prize => !cards.includes(prize));
    if (!event.prizes.length && !event.badge) return '';
    return `<section class="panel os-panel"><h2>${text('Награды', 'Rewards')}</h2>
      ${cards.length ? `<div class="os-prizes" data-count="${cards.length}">${cards.map(prize => `<div class="os-prize" data-place="${prize.from}">${prize.image ? `<img src="${esc(mediaHref(prize.image))}" alt="" loading="lazy" data-hide-broken>` : ''}<div><i>${prize.from}</i><b>${esc(prize.title?.[language])}</b></div></div>`).join('')}</div>` : ''}
      <ul class="os-bands">${lines.map(prize => `<li><b>${places(prize)}</b>${gift(prize)}</li>`).join('')}
      ${event.badge ? `<li><b>${text('Все на финише', 'Every finisher')}</b><span class="os-gift">${text('Знак', 'Badge')} «${esc(event.badge[language])}»</span></li>` : ''}</ul></section>`;
  }

  /* Windows */
  function openDetails(event, trigger) {
    presentation.openEvent(trigger, {...event.race, one_shot: {name: eventName(event), rated: event.rated, damage: event.damage, restrictor: event.restrictor, byList: event.entry.byList}},
      {html: () => `<a class="button" href="${eventHref(event)}">${text('Страница ивента', 'Event page')}</a>`, vote() {}});
  }
  function openWeather(event, trigger) {
    const {weather = {}} = event.race, percent = value => value == null ? '—' : Math.round(value * 100) + '%';
    const cell = (name, value) => `<div><span>${name}</span><b>${value}</b></div>`;
    showDialog(text('Погода', 'Weather') + ' · ' + event.race.track_name, `<div class="detail-grid">${cell(text('Температура воздуха', 'Ambient temperature'), weather.ambient_temp_c == null ? '—' : weather.ambient_temp_c + ' °C')}
      ${cell(text('Облачность', 'Cloud cover'), percent(weather.cloud_level))}${cell(text('Дождь', 'Rain'), percent(weather.rain_level))}${cell(text('Изменчивость погоды', 'Weather randomness'), weather.weather_randomness ?? '—')}</div>${weatherLink(event.race)}`, trigger);
    const modal = document.getElementById('v2-modal'), forecast = modal.querySelector('.weather-forecast');
    modal.style.setProperty('--modal-track', `url("${eventCover(event)}")`);
    document.getElementById('v2-modal-eyebrow').textContent = text('Один шанс', 'One Shot') + ' · ' + eventName(event);
    if (forecast) forecast.open = true;
  }
  const windowButtons = `<div class="os-row"><button type="button" class="os-button is-light" data-os="details">${text('Подробнее', 'Details')} ↗</button><button type="button" class="os-button" data-os="weather">${text('Погода', 'Weather')} ↗</button></div>`;

  function problem(title, note) {
    view.innerHTML = crumbs() + `<div class="os"><section class="panel os-panel os-idle"><div>${mark(slogan)}<h1>${title}</h1><p class="os-lead">${note}</p></div>
      <div class="os-actions"><a class="os-go" href="${pageHref('one-shot/')}">${text('Все ивенты', 'All events')}</a><a class="os-button" href="${pageHref('hourly/')}">${text('Гонки дня', 'Daily races')}</a></div></section></div>`;
  }

  /** Clock and lamps change every second, everything else only when it has to. */
  function runClock(root, event, onStage) {
    let stage = eventStage(event, Date.now());
    const tick = () => {
      const now = Date.now(), current = eventStage(event, now), clock = root.querySelector('[data-os-clock]');
      if (clock) {
        const {days, clock: rest} = timeLeft(current === 'live' ? now < event.greenAt ? event.greenAt : event.finishAt : event.startsAt, now);
        clock.textContent = (days ? days + text(' д ', ' d ') : '') + rest;
      }
      root.querySelectorAll('.os-lights i').forEach((lamp, index) => lamp.classList.toggle('is-lit', index < litLamps(event, now)));
      if (current !== stage) { stage = current; onStage?.(); }
    };
    tick();
    setInterval(() => { if (!document.hidden) tick(); }, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
    return tick;
  }

  let events;
  try { events = await loadEvents(); }
  catch (error) {
    notLoaded('one-off events')(error);
    return problem(text('Ивенты сейчас недоступны', 'Events are unavailable now'), text('Не получилось загрузить список. Обнови страницу через минуту.', 'The list could not be loaded. Refresh the page in a minute.'));
  }
  return screen === 'one-shot' ? showSection() : showEvent();

  /* The section */
  function showSection() {
    const now = Date.now(), event = nextEvent(events, now), past = pastEvents(events, now);
    const live = event && eventStage(event, now) === 'live';
    const hero = event ? `<section class="os-hero"><img src="${esc(eventCover(event, true))}" alt="${esc(event.race.track_name)}">
        <div class="os-copy">${mark(slogan)}<h1><a href="${eventHref(event)}">${markedName(event)}</a></h1>${keyFacts(event)}</div>
        <div class="os-side"><span class="os-label${live ? ' is-live' : ''}">${live ? text('Идёт гонка', 'Racing now') : text('Ближайший ивент', 'Next event')}</span><div class="os-clock" data-os-clock role="timer" aria-live="off"></div>${live ? '' : lamps}
          ${facts(shortRewards(event))}<div class="os-actions"><a class="os-go" href="${eventHref(event)}">${live ? text('Открыть ивент', 'Open the event') : text('Условия и запись', 'Details and sign-up')}</a></div></div></section>`
      : `<section class="panel os-panel os-idle"><div>${mark(slogan)}<h1>${text('Следующий ивент готовится', 'The next event is on its way')}</h1><p class="os-lead">${text('Дату и условия объявим здесь, в Telegram и Discord. А пока каждый вечер идёт гонка дня.', 'The date and the rules will be announced here, in Telegram and Discord. Until then there is a race every evening.')}</p></div>
        <div class="os-actions"><a class="os-go" href="${pageHref('hourly/')}">${text('Гонки дня', 'Daily races')}</a></div></section>`;
    view.innerHTML = crumbs() + `<div class="os" data-theme="${event?.theme || 'standard'}">${hero}
      <section class="panel os-panel"><h2>${text('Как это устроено', 'How it works')}</h2><div class="os-diff">
        <div><b>${text('Свои правила', 'Its own rules')}</b><span>${text('Трасса, машины, длина и погода выбираются под каждый ивент.', 'The track, cars, length and weather are chosen for every event.')}</span></div>
        <div><b>${text('Свои награды', 'Its own rewards')}</b><span>${text('Призы, PRO и VIP за места и знак, которого больше нигде нет.', 'Prizes, PRO and VIP for places and a badge found nowhere else.')}</span></div>
        <div><b>${text('Вход по записи', 'Entry by sign-up')}</b><span>${text('Запись через Steam. Сервер пускает только тех, кто в списке.', 'Sign up through Steam. The server lets in only pilots from the list.')}</span></div></div></section>
      ${past.length ? `<section class="panel os-panel" id="past"><h2>${text('Прошедшие ивенты', 'Past events')}</h2><div class="os-cards">${past.map(item => `<a class="os-card" href="${eventHref(item)}"><img src="${esc(eventCover(item))}" alt="" loading="lazy"><b>${esc(eventName(item))}</b><span data-past="${esc(item.slug)}">${pastLine(item, item.winner?.name)}</span></a>`).join('')}</div></section>` : ''}</div>`;
    // The menu leads straight to the past events, and they are drawn after the browser has looked for them.
    if (location.hash === '#past') document.getElementById('past')?.scrollIntoView();
    if (event) runClock(view, event, () => location.reload());
    // The winner of a rated event is known to the sport database only, so the name is added after the page is shown.
    for (const item of past.filter(item => !item.winner && item.raceId)) {
      void loadResults(item).then(results => {
        const winner = results?.rows.find(row => row.position === 1 && row.finished);
        if (winner) view.querySelector(`[data-past="${CSS.escape(item.slug)}"]`).innerHTML = pastLine(item, winner.name);
      }).catch(notLoaded('the winner of a past event'));
    }
  }
  function pastLine(item, winner) {
    return dayWithYear(item.startsAt) + (winner ? ` · ${text('победитель', 'winner')} ${esc(winner)}` : '');
  }
  function shortRewards(event) {
    const rows = event.prizes.slice(0, 3).map(prize => [places(prize), gift(prize)]);
    if (event.badge) rows.push([text('Каждому на финише', 'Every finisher'), text('знак в профиль', 'a profile badge')]);
    return rows;
  }
  function keyFacts(event) {
    const tags = [event.rated ? text('Идёт в рейтинг', 'Rated') : text('Без рейтинга', 'Unrated'), event.damage === 0 && text('Без повреждений', 'No damage'), event.restrictor > 0 && text(`Рестриктор ${event.restrictor}%`, `${event.restrictor}% restrictor`)].filter(Boolean);
    return `<div class="os-key"><span>${eventWhen(event)}</span><span>${esc(event.race.track_name)}</span><span>${minutes(event.raceMinutes)}</span></div><div class="os-tags">${tags.map(tag => `<span>${tag}</span>`).join('')}</div>`;
  }

  /* One event */
  async function showEvent() {
    const slug = new URLSearchParams(location.search).get('id');
    let event = events.find(item => item.slug === slug);
    if (!event) return problem(text('Такого ивента нет', 'No such event'), text('Проверь ссылку или выбери ивент в разделе.', 'Check the link or choose an event in the section.'));
    document.title = eventName(event) + ' · ASG Racing';
    const seen = {entries: false, results: false};
    let awaitingSignup = false;
    let entries = null, entriesFailed = false, results = null, resultsFailed = false, busy = false, note = '', pendingSince = 0, nextAsk = 0;

    view.innerHTML = crumbs(event) + `<div class="os" data-theme="${event.theme}"><div data-part="hero"></div><div data-part="results"></div>
      <div class="os-two"><div class="os-column"><div data-part="entries"></div><div data-part="difference"></div><div data-part="rewards"></div></div>
      <div class="os-column"><div data-part="programme"></div><div data-part="conditions"></div></div></div></div>`;
    const drawn = {};
    /** Draws a part only when its text has changed: focus and open rows stay. */
    function put(name, html) {
      if (drawn[name] === html) return;
      const place = view.querySelector(`[data-part="${name}"]`), active = place.contains(document.activeElement) && document.activeElement.dataset.os;
      drawn[name] = place.innerHTML = html;
      if (active) place.querySelector(`[data-os="${active}"]`)?.focus({preventScroll: true});
    }
    const needsEntries = () => event.entry.byList && ['before', 'practice', 'live'].includes(eventStage(event, Date.now()));
    const hasResults = () => ['provisional', 'official'].includes(eventStage(event, Date.now()));

    function draw() {
      put('hero', hero());
      put('results', resultTable());
      put('entries', entryTable());
      put('difference', difference(event));
      put('rewards', rewards(event));
      put('programme', programmeList());
      put('conditions', conditions(event));
      tick?.();
    }

    function hero() {
      const stage = eventStage(event, Date.now()), title = `<h1>${markedName(event)}</h1>`;
      const number = event.number ? text('Ивент № ', 'Event No. ') + event.number + ' · ' : '';
      const done = ['waiting', 'provisional', 'official'].includes(stage);
      const copy = done ? mark(number + text('завершён ', 'finished on ') + dayWithYear(event.startsAt)) + title + podium()
        : mark(number + (stage === 'cancelled' ? text('отменён', 'cancelled') : text('проводится один раз', 'held only once'))) + title
          + (event.summary ? `<p class="os-lead">${esc(event.summary[language])}</p>` : '') + keyFacts(event);
      return `<section class="os-hero"><img src="${esc(eventCover(event, true))}" alt="${esc(event.race.track_name)}"><div class="os-copy">${copy}</div><div class="os-side">${side(stage)}</div></section>`;
    }
    function side(stage) {
      if (stage === 'cancelled') return `<span class="os-label">${text('Ивент отменён', 'The event is cancelled')}</span><p class="os-when">${text('Записи сняты, делать ничего не нужно.', 'All entries are removed, there is nothing to do.')}</p><div class="os-actions"><a class="os-go" href="${pageHref('hourly/')}">${text('Гонки дня', 'Daily races')}</a></div>`;
      if (stage === 'waiting') return `<span class="os-label">${text('Гонка завершена', 'The race is over')}</span><p class="os-when" role="status">${text('Протокол появится здесь через несколько минут.', 'The results will appear here in a few minutes.')}</p><div class="os-actions">${windowButtons}</div>`;
      if (stage === 'provisional' || stage === 'official') return resultSide(stage);
      if (stage === 'live') {
        const qualifying = Date.now() < event.greenAt, {server = {}} = event.race;
        return `<span class="os-label is-live">${qualifying ? text('Идёт квалификация', 'Qualifying now') : text('Идёт гонка', 'Racing now')}</span><div class="os-clock" data-os-clock role="timer" aria-live="off"></div>
          <div class="os-when">${qualifying ? text('до старта гонки', 'to the start of the race') : text('до финиша', 'to the finish')}</div>${facts([server.name && [text('Сервер в ACC', 'Server in ACC'), esc(server.name)], entries && [text('Записались', 'Signed up'), entries.taken + text(' из ', ' of ') + entries.places]])}
          <div class="os-actions">${event.stream ? `<a class="os-go" href="${esc(event.stream)}" target="_blank" rel="noopener noreferrer">${text('Смотреть трансляцию', 'Watch the broadcast')}</a>` : ''}${qualifying ? entryButton() : ''}${windowButtons}</div>`;
      }
      return `<span class="os-label">${event.qualifying ? text('До квалификации', 'To qualifying') : text('До старта', 'To the start')}</span><div class="os-clock" data-os-clock role="timer" aria-live="off"></div><div class="os-when">${eventDay(event)}</div>${lamps}
        <div class="os-actions">${entryButton()}${windowButtons}<button type="button" class="os-link" data-os="calendar">${text('Добавить в мой календарь', 'Add to my calendar')}</button></div>`;
    }

    function entryButton() {
      const state = entryState(event, entries, Date.now()), closes = moment(event.entry.closesAt), {server = {}} = event.race;
      const line = (words, kind = '') => `<p class="os-note${kind}" role="status">${words}</p>`;
      const button = (words, disabled = busy) => `<button type="button" class="os-go" data-os="join"${disabled ? ' disabled' : ''}>${busy ? text('Сохраняем…', 'Saving…') : words}</button>`;
      const count = entries && event.entry.byList ? `<span class="os-count">${text('Записались', 'Signed up')} <b>${entries.taken}</b> ${text('из', 'of')} ${entries.places}</span>` : '';
      const failure = note ? line(note, ' is-error') : '';
      const mine = (words, hint) => `<div class="os-in"><b>${words}</b>${Date.now() < event.entry.closesAt ? `<button type="button" class="os-link" data-os="leave"${busy ? ' disabled' : ''}>${busy ? text('Сохраняем…', 'Saving…') : text('Отменить запись', 'Cancel entry')}</button>` : ''}</div>${line(hint, ' is-good')}`;
      const steam = siteState().auth?.authenticated ? text('Записаться', 'Sign up') : text('Записаться через Steam', 'Sign up through Steam');
      const sending = words => `<button type="button" class="os-go" disabled>${words}</button>${line(Date.now() - pendingSince > 10000
        ? text('Запрос принят и не потеряется, ждём ответ сервера гонок. Страницу можно закрыть.', 'The request is accepted and will not be lost, the race server has yet to answer. You may close the page.')
        : text('Обычно это занимает пару секунд.', 'It usually takes a couple of seconds.'))}`;
      switch (state) {
        case 'joining': return count + sending(text('Записываем…', 'Signing you up…'));
        case 'leaving': return count + sending(text('Отменяем запись…', 'Cancelling your entry…'));
        case 'open': return line(text(`Запись не нужна: заходи на сервер ${server.name ? '«' + esc(server.name) + '»' : 'ивента'}, пока есть места.`, `No sign-up needed: join ${server.name ? '“' + esc(server.name) + '”' : 'the server of the event'} while there are places.`));
        case 'soon': return line(text('Запись откроется ', 'Sign-up opens on ') + moment(event.entry.opensAt) + '.');
        case 'closed': return count + line(text('Запись закрыта. На сервер попадут только записавшиеся.', 'Sign-up is closed. Only pilots from the list can join the server.'));
        case 'signed': return count + failure + mine(text('Ты записан', 'You are in'), text('Место за тобой. Заходи на сервер с того же Steam.', 'Your place is reserved. Join the server with the same Steam account.') + (server.password ? text(' Пароль: ', ' Password: ') + `<b class="ym-hide-content">${esc(server.password)}</b>` : ''));
        case 'queued': return count + failure + mine(text('Ты в очереди: ', 'You are in the queue: ') + entries.me.queue, text('Место достанется, если кто-то отменит запись или не придёт к квалификации.', 'You get a place when someone cancels or does not come to qualifying.'));
        case 'blocked': return count + line(blockedText(), ' is-error');
        case 'full': return count + line(text('Мест нет, очередь для этого ивента не ведётся.', 'No places left, and this event has no queue.'));
        default: return count + failure + (entriesFailed && !entries ? line(text('Список записи сейчас недоступен. Повторим через минуту.', 'The entry list is unavailable now. We will try again in a minute.'), ' is-error')
          : button(state === 'queue' ? text('Встать в очередь', 'Join the queue') : steam)
          + line(text(`На сервер попадут только записавшиеся. Запись закроется ${closes}.`, `Only pilots from the list can join the server. Sign-up closes on ${closes}.`)));
      }
    }
    function blockedText() {
      const {blocked, required, sr} = entries.me;
      if (blocked === 'sr' && sr == null) return text(`Для записи нужен ASG SR ${required}, а у тебя его пока нет. Он появится после первых гонок на серверах SR Gainer.`, `Sign-up needs ASG SR ${required}, and you do not have one yet. You get it after your first races on the SR Gainer servers.`);
      if (blocked === 'sr') return text(`Для записи нужен ASG SR ${required}, у тебя ${sr}. Поднять его можно на серверах SR Gainer.`, `Sign-up needs ASG SR ${required}, yours is ${sr}. You can raise it on the SR Gainer servers.`);
      if (blocked === 'banned') return text('Запись закрыта: у тебя действует бан.', 'You cannot sign up while your ban is active.');
      return text('Сейчас записаться нельзя. Напиши администраторам в Discord.', 'You cannot sign up now. Write to the administrators in Discord.');
    }

    const car = row => esc(carName(row.carId) || '—');
    const gap = row => row.gapLaps ? `+${row.gapLaps} ${text('кр.', row.gapLaps === 1 ? 'lap' : 'laps')}` : row.gapMs ? '+' + (row.gapMs < 60000 ? (row.gapMs / 1000).toFixed(3) : lapTime(row.gapMs)) : '';
    function podium() {
      const top = results?.rows.filter(row => row.position <= 3) || [];
      if (top.length < 3) return keyFacts(event);
      const cell = (row, title) => `<div data-place="${row.position}"><i>${title}</i><b>${driver(row)}</b><span>${car(row)}${row.position === 1 ? row.laps ? ` · ${row.laps} ${text('кр.', 'laps')}` : '' : gap(row) ? ' · ' + gap(row) : ''}</span></div>`;
      return `<div class="os-podium">${cell(top[1], text('2 место', '2nd place'))}${cell(top[0], text('Победитель', 'Winner'))}${cell(top[2], text('3 место', '3rd place'))}</div>`;
    }
    const mine = row => row.id && row.id === siteState().viewer;
    function resultSide(stage) {
      const official = stage === 'official', own = results?.rows.find(mine);
      const won = own ? `<div class="os-won"><b>${own.disqualified ? text('Дисквалификация', 'Disqualified') : own.finished ? text(`Ты на ${own.position} месте`, `You finished ${own.position}`) : text('Гонка не закончена', 'You did not finish')}</b><span>${own.prize ? text('Твоя награда: ', 'Your reward: ') + gift(own.prize) : event.badge && own.finished ? text('Твой знак: ', 'Your badge: ') + `«${esc(event.badge[language])}»` : text('Спасибо за гонку!', 'Thank you for racing!')}${official ? own.prize && own.prize.kind !== 'prize' && !event.autoStart ? `<br><a class="text-link" href="${pageHref('account/')}">${text('Включить в кабинете', 'Start it in your account')} ↗</a>` : '' : text('<br>Награды выдадим после официальных итогов.', '<br>Rewards are given after the official results.')}</span></div>` : '';
      const until = official ? '' : `<p class="os-when">${text('Судьи проверяют гонку. После этого итоги станут официальными.', 'The judges are checking the race. After that the results become official.')}</p>`;
      const table = results ? facts([[text('Стартовали / финишировали', 'Started / finished'), results.started + ' / ' + results.finished], results.best && [text('Лучший круг', 'Best lap'), lapTime(results.best.ms) + ' · ' + esc(results.best.name)]]) : '';
      return `<span class="os-label">${official ? text('Итоги официальные', 'Official results') : text('Итоги предварительные', 'Preliminary results')}</span>${won}${until}${table}
        <div class="os-actions">${results?.raceId ? `<a class="os-go" href="${pageHref('race/')}?id=${encodeURIComponent(results.raceId)}">${text('Полный протокол', 'Full protocol')}</a>` : ''}${windowButtons}</div>`;
    }
    const signed = (value, digits = 0) => value == null ? '—' : (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(value).toFixed(digits);
    function resultTable() {
      if (!hasResults()) return '';
      const head = `<h2>${text('Итоговая таблица', 'Results')}</h2>`;
      if (!results) return `<section class="panel os-panel">${head}<p class="os-sub" role="status">${resultsFailed ? text('Таблица готовится, обычно это пара минут. Она появится здесь сама.', 'The results are being prepared, it usually takes a couple of minutes. They will appear here.') : text('Загрузка…', 'Loading…')}</p></section>`;
      const extra = event.rated ? [[text('Очки', 'Points'), row => row.points ?? '—'], ['Elo', row => signed(row.elo)], ['SR', row => signed(row.sr, 2)]] : [];
      const body = results.rows.map((row, index) => `<tr${mine(row) ? ' class="is-me"' : index >= ROWS && !seen.results ? ' hidden' : ''}><td>${row.finished ? row.position : '—'}</td><td>${driver(row)}</td><td class="is-wide">${car(row)}</td><td class="is-wide">${row.laps ?? '—'}</td><td>${row.disqualified ? text('снят', 'DSQ') : row.finished ? gap(row) || '—' : text('сход', 'DNF')}${row.penalty ? `<small title="${text('Штраф судей', 'Penalty of the judges')}"> +${row.penalty} ${text('с', 's')}</small>` : ''}</td><td class="is-wide">${lapTime(row.bestMs)}</td>${extra.map(([, value]) => `<td class="is-wide">${value(row)}</td>`).join('')}<td>${gift(row.prize) || (event.badge && row.finished ? `<span class="os-gift">${text('Знак', 'Badge')}</span>` : '')}</td></tr>`).join('');
      return `<section class="panel os-panel">${head}<p class="os-sub">${eventStage(event, Date.now()) === 'official' ? text('Утверждена судьями.', 'Confirmed by the judges.') : text('Может измениться после проверки судьями.', 'It may change after the check by the judges.')}${event.rated ? '' : ' ' + text('Очки, Elo и SR за эту гонку не меняются.', 'Points, Elo and SR do not change after this race.')}</p>
        <div class="os-scroll"><table class="os-table is-results"><thead><tr><th>#</th><th>${text('Пилот', 'Driver')}</th><th class="is-wide">${text('Машина', 'Car')}</th><th class="is-wide">${text('Круги', 'Laps')}</th><th>${text('Отрыв', 'Gap')}</th><th class="is-wide">${text('Лучший круг', 'Best lap')}</th>${extra.map(([name]) => `<th class="is-wide">${name}</th>`).join('')}<th>${text('Награда', 'Reward')}</th></tr></thead><tbody>${body}</tbody></table></div>${showAll('results', results.rows.length)}</section>`;
    }
    const showAll = (list, total) => total > ROWS && !seen[list] ? `<button type="button" class="os-button is-more" data-os="all-${list}">${text('Показать всех', 'Show all')} (${total})</button>` : '';

    function entryTable() {
      if (!needsEntries()) return '';
      const head = `<h2>${text('Кто записался', 'Who has signed up')}</h2>`;
      if (!entries) return `<section class="panel os-panel os-entries">${head}<p class="os-sub" role="status">${entriesFailed ? text('Список сейчас недоступен. Повторим через минуту.', 'The list is unavailable now. We will try again in a minute.') : text('Загрузка…', 'Loading…')}</p></section>`;
      const waiting = entries.entries.length - entries.taken;
      const about = !entries.entries.length ? text(`Пока никого. Мест ${entries.places}, первое может быть твоим.`, `Nobody yet. There are ${entries.places} places, the first one can be yours.`)
        : `<b>${entries.taken}</b> ${text('из', 'of')} ${entries.places}${waiting ? `, ${text('в очереди', 'in the queue')} ${waiting}` : ''}. ${event.entry.queue && !waiting ? text('Когда места кончатся, новые записи встанут в очередь.', 'When the places run out, new entries go to the queue.') : ''}`;
      const rows = entries.entries.map((entry, index) => `<tr${entry.me ? ' class="is-me"' : index >= ROWS && !seen.entries ? ' hidden' : ''}><td>${entry.queue ? `<span title="${text('Очередь', 'Queue')}">+${entry.queue}</span>` : entry.order}</td><td>${driver(entry)}${entry.tier ? `<span class="os-gift is-${entry.tier}">${tiers[entry.tier]}</span>` : ''}</td><td class="is-wide">${entry.number ? '#' + entry.number : '—'}</td><td>${entry.sr == null ? '—' : Number(entry.sr).toFixed(2)}</td><td>${entry.elo == null ? '—' : number(Math.round(entry.elo))}</td><td class="is-wide">${shortDay(entry.at)}</td></tr>`).join('');
      return `<section class="panel os-panel os-entries">${head}<p class="os-sub">${about}</p>${rows ? `<div class="os-scroll"><table class="os-table"><thead><tr><th>#</th><th>${text('Пилот', 'Driver')}</th><th class="is-wide">${text('Номер', 'Number')}</th><th>ASG SR</th><th>Elo</th><th class="is-wide">${text('Записан', 'Signed up')}</th></tr></thead><tbody>${rows}</tbody></table></div>${showAll('entries', entries.entries.length)}` : ''}</section>`;
    }

    function programmeList() {
      // After the finish the evening is over, the page is about the results.
      if (hasResults()) return '';
      const {rules = {}} = event.race, stops = rules.mandatory_pitstop_count || 0;
      const words = {
        open: [text('Сервер открыт', 'Server opens'), text(`Практика ${minutes(event.practice)}, заходи заранее`, `Practice for ${minutes(event.practice)}, come early`)],
        qualifying: [text('Квалификация', 'Qualifying'), text(`${minutes(event.qualifying)}, решает лучший круг`, `${minutes(event.qualifying)}, the best lap counts`)],
        race: [text('Гонка', 'Race'), minutes(event.raceMinutes) + (stops ? text(`, обязательных пит-стопов: ${stops}`, `, mandatory pit stops: ${stops}`) : '')],
        finish: [text('Финиш', 'Finish'), text('Предварительные итоги появятся здесь же', 'Preliminary results appear on this page')],
        rewards: [text('Награды', 'Rewards'), text('После проверки судьями', 'After the check by the judges')],
      };
      const rows = programme(event, Date.now()).filter(step => step.key !== 'rewards' || event.prizes.length || event.badge);
      return `<section class="panel os-panel"><h2>${text('Программа, МСК', 'Schedule, MSK')}</h2><ol class="os-steps">${rows.map(({key, at, on}) => `<li${on ? ' class="is-now" aria-current="step"' : ''}><b>${at ? clockOf(at) : text('позже', 'later')}</b><span>${words[key][0]}<small>${words[key][1]}</small></span></li>`).join('')}</ol></section>`;
    }

    let tick = null;
    draw();
    tick = runClock(view, event, () => { draw(); void refresh(); });

    async function refresh() {
      if (needsEntries()) {
        try { entries = await loadEntries(event); entriesFailed = false; }
        catch (error) { entriesFailed = true; notLoaded('entries')(error); }
      }
      // The race is over: its results arrive with the list of events, and the judges may still change them.
      if (['waiting', 'provisional'].includes(eventStage(event, Date.now()))) {
        const next = await loadEvents().then(list => list.find(item => item.slug === slug)).catch(notLoaded('one-off events'));
        if (next && next.results !== event.results) results = null;
        event = next || event;
      }
      if (hasResults() && !results) {
        try { results = await loadResults(event); resultsFailed = !results; }
        catch (error) { resultsFailed = true; notLoaded('results of the event')(error); }
      }
      follow();
      draw();
    }
    /** While the calendar has not answered, the page asks again by itself and then shows a refusal, if there is one. */
    function follow() {
      clearTimeout(nextAsk);
      // A successful PUT can still be refused by the calendar. Only count our own confirmed entry once.
      if (awaitingSignup && entries && !entries.me.pending) {
        awaitingSignup = false;
        const {place, queue, refused} = entries.me;
        if (!refused && (place || queue)) window.ASGLegal?.oneShotEntry?.(Boolean(queue));
      }
      if (entries?.me.pending) {
        pendingSince ||= Date.now();
        nextAsk = setTimeout(() => void refresh(), askAgainIn(Date.now() - pendingSince));
      } else if (pendingSince) {
        pendingSince = 0;
        note = entries?.me.refused ? refusals[entries.me.refused] || refusals.event_unavailable : '';
      }
    }
    const refusals = {
      entry_closed: text('Запись уже закрыта.', 'Sign-up is already closed.'), entry_full: text('Последнее место только что заняли.', 'The last place has just been taken.'),
      event_unavailable: text('Запись на этот ивент сейчас недоступна.', 'Sign-up for this event is unavailable now.'),
      rating_unavailable: text('Не получилось проверить твой SR. Попробуй через минуту.', 'Your SR could not be checked. Try again in a minute.'),
    };
    /** confirmed: the pilot has just come back from Steam, so it makes no sense to send them there again. */
    async function change(join, confirmed = false) {
      if (busy) return;
      let confirm = false;
      busy = true; note = '';
      draw();
      try {
        entries = await changeEntry(event, join);
        awaitingSignup = join;
        follow();
      }
      catch (error) {
        confirm = error.reason === 'steam_confirmation_required' && !confirmed;
        // A pilot who is blocked sees the reason instead of the button after the list is read again.
        note = confirm || error.reason?.startsWith('entry_blocked_') ? '' : refusals[error.reason]
          || (error.status === 401 ? text('Вход истёк. Войди через Steam ещё раз.', 'Your session has expired. Sign in through Steam again.') : text('Не получилось сохранить. Попробуй ещё раз.', 'Could not save. Try again.'));
        await refresh();
      }
      busy = false;
      draw();
      if (confirm) askSteam(view.querySelector(`[data-os="${join ? 'join' : 'leave'}"]`), join);
    }
    function askSteam(trigger, join = true) {
      try { sessionStorage.setItem(intention, JSON.stringify({slug: event.slug, join, at: Date.now()})); } catch {}
      const cell = (name, value) => `<div><span>${name}</span><b>${value}</b></div>`;
      showDialog(text('Запись на ивент', 'Sign-up'), `<p>${text('Steam подтвердит аккаунт, и сервер пустит именно его. Пароль остаётся у Steam, твой Steam ID на сайте не показывается.', 'Steam confirms your account, and the server lets in exactly that account. Your password stays with Steam, and your Steam ID is never shown on the site.')}</p>
        <div class="detail-grid">${cell(text('Ивент', 'Event'), esc(eventName(event)))}${cell(text('Когда', 'When'), eventWhen(event))}</div>
        <p>${text('В списке будут видны ник, номер, SR и Elo. Отменить запись можно до её закрытия.', 'The list shows your name, number, SR and Elo. You can cancel until sign-up closes.')} <a href="${pageHref('privacy/')}">${text('Обработка данных', 'Data processing')}</a></p>
        <a class="button primary" href="${esc(signInUrl())}">${join ? text('Войти через Steam и записаться', 'Sign in through Steam and sign up') : text('Подтвердить в Steam и отменить запись', 'Confirm in Steam and cancel the entry')}</a>`, trigger);
      document.getElementById('v2-modal-eyebrow').textContent = text('Один шанс', 'One Shot');
    }

    view.addEventListener('click', ({target}) => {
      const button = target.closest('[data-os]'), action = button?.dataset.os;
      if (action === 'details') openDetails(event, button);
      if (action === 'weather') openWeather(event, button);
      if (action === 'join') { if (siteState().auth?.authenticated) void change(true); else askSteam(button); }
      if (action === 'leave') void change(false);
      if (action === 'calendar') {
        const address = URL.createObjectURL(new Blob([calendarFile(event, language)], {type: 'text/calendar'}));
        Object.assign(document.createElement('a'), {href: address, download: event.slug + '.ics'}).click();
        setTimeout(() => URL.revokeObjectURL(address), 1000);
      }
      if (action?.startsWith('all-')) { seen[action.slice(4)] = true; draw(); }
    });
    // The first answer about the visitor may come before or after the list.
    let account;
    subscribe(({auth, signIn}) => {
      if (signIn === 'loading' || account === (auth?.authenticated ? auth.driver?.publicId || 'steam' : '')) return;
      account = auth?.authenticated ? auth.driver?.publicId || 'steam' : '';
      void refresh().then(() => {
        if (!account) return;
        let wanted = null;
        try { wanted = JSON.parse(sessionStorage.getItem(intention)); sessionStorage.removeItem(intention); } catch {}
        const possible = wanted?.join ? ['ready', 'queue'] : ['signed', 'queued'];
        if (wanted?.slug === event.slug && Date.now() - wanted.at < intentionLife && possible.includes(entryState(event, entries, Date.now()))) void change(wanted.join, true);
      });
    });
    setInterval(() => { if (!document.hidden && !busy) void refresh(); }, REFRESH);
  }

  function difference(event) {
    if (!event.highlights.length) return '';
    // "Заголовок: пояснение" becomes two lines, a phrase without a colon stays as it is.
    const cell = phrase => { const at = phrase.indexOf(': '); return at < 1 ? `<div><b>${esc(phrase)}</b></div>` : `<div><b>${esc(phrase.slice(0, at))}</b><span>${esc(phrase[at + 2].toUpperCase() + phrase.slice(at + 3))}</span></div>`; };
    return `<section class="panel os-panel"><h2>${text('Чем это не обычная гонка', 'What makes it special')}</h2><div class="os-diff">${event.highlights.map(phrase => cell(phrase[language])).join('')}</div></section>`;
  }
  function conditions(event) {
    const {race, entry} = event, {server = {}, rules = {}, weather = {}, session = {}, game_time: hour} = race, car = race.car_restriction || {}, elo = eloMultiplier(race);
    const reserve = [entry.pro && 'PRO ' + entry.pro, entry.vip && 'VIP ' + entry.vip].filter(Boolean).join(', ');
    const admission = [server.sr_requirement > 0 && 'ASG SR ' + server.sr_requirement, server.safety_rating_requirement > 0 && 'SA ' + server.safety_rating_requirement, server.track_medals_requirement > 0 && text('медали трассы: ', 'track medals: ') + server.track_medals_requirement].filter(Boolean).join(' · ');
    return `<section class="panel os-panel"><h2>${text('Условия', 'Conditions')}</h2>${facts([
      [text('Трасса', 'Track'), esc(race.track_name)],
      weather.ambient_temp_c != null && [text('Погода', 'Weather'), `${weather.ambient_temp_c} °C, ${weather.rain_level > 0 ? text('возможен дождь', 'rain is possible') : weather.cloud_level >= .65 ? text('пасмурно', 'overcast') : text('без дождя', 'dry')}`],
      hour?.hour_of_day != null && [text('Игровое время', 'In-game time'), `${String(hour.hour_of_day).padStart(2, '0')}:00, ${session.time_multiplier === 0 ? text('время стоит', 'time stands still') : `${text('время', 'time')} ×${session.time_multiplier ?? 1}`}`],
      [text('Машины', 'Cars'), car.mode === 'single_model' ? esc(car.car_model_name || text('одна модель', 'one model')) : text('все ', 'all ') + esc(server.car_group || 'GT3')],
      [text('Вход', 'Entry'), entry.byList ? text('только по записи через Steam', 'only by Steam sign-up') : text('свободный', 'open')],
      entry.places && [text('Мест', 'Places'), entry.places + (reserve ? text(', из них ', ', including ') + reserve : '')],
      admission && [text('Допуск', 'Admission'), admission],
      [text('Пит-стоп', 'Pit stop'), rules.mandatory_pitstop_count ? rules.mandatory_pitstop_count + (rules.mandatory_pitstop_refuelling_required ? text(', с дозаправкой', ', with refuelling') : '') : text('по желанию', 'optional')],
      event.damage != null && [text('Повреждения', 'Damage'), event.damage === 0 ? text('выключены', 'off') : event.damage + '%'],
      event.restrictor > 0 && [text('Рестриктор', 'Restrictor'), text(`${event.restrictor}% у всех машин`, `${event.restrictor}% for every car`)],
      [text('Рейтинг', 'Rating'), event.rated ? [`${text('очки', 'points')} ×${race.points_multiplier ?? 1}`, elo && 'Elo ' + eloText(elo, language), 'SR'].filter(Boolean).join(' · ') : text('не меняется', 'does not change')],
    ])}</section>`;
  }
}
