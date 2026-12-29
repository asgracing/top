import {countReportedPlayers, keepServerOrder, orderedServers, replaceServerCards, serverCardPilotCount} from './server-cards.js';
import {resolveTrackBackgroundFile} from '../src/features/server-status/track-background.js';
import {serverSessionLabel} from './server-session.js';
import {serverCountryFlag, serverTrackCountry} from './server-track-flags.js';

// Cards show 340-580 px. The full 1536 px cover is not listed: dense phones would take it.
// Sizes come from scripts/generate-cover-sizes.py.
export function coverImage(name, index) {
  const path = `/assets/v2-light/tracks/${name}`;
  return `<img src="${path}.webp" srcset="${path}-640.webp 640w, ${path}-960.webp 960w"
            sizes="(max-width: 760px) 95vw, 490px" alt=""${index < 4 ? '' : ' loading="lazy"'}>`;
}

/** The track of the week stands above the cards. Drawn together with them it does not push them down. */
const trackWeekIsKnown = () => new Promise(resolve => {
  if (document.documentElement.dataset.trackWeek) return resolve();
  addEventListener('asg-track-week', resolve, {once: true});
  setTimeout(resolve, 1200);
});

export async function startServerDirectory({view, center, subscribe, esc, text, label, number, date, serverAdmission}) {
  view.innerHTML = `<section class="server-directory" aria-labelledby="server-directory-title">
    <header class="server-directory-head"><div>
      <h1 id="server-directory-title">${text('Серверы ASG Racing', 'ASG Racing servers')}</h1>
      <p>${text('Выбери сервер, чтобы посмотреть пилотов и карту трассы.', 'Choose a server to see its drivers and live track map.')}</p></div>
      <div class="server-directory-summary" id="server-directory-summary" role="status">
        <div class="server-directory-metric server-directory-metric-servers">
          <span class="server-directory-metric-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01M12 6.5h5m-5 11h5"/></svg>
          </span>
          <div><b id="server-directory-online">—</b><span>${text('Серверы в работе', 'Servers running')}</span></div>
        </div>
        <div class="server-directory-metric server-directory-metric-drivers">
          <span class="server-directory-metric-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-16a3 3 0 0 1 0 6m1 4a4 4 0 0 1 3 4v2"/></svg>
          </span>
          <div><b id="server-directory-drivers">—</b><span>${text('Пилотов онлайн', 'Drivers online')}</span></div>
        </div>
      </div></header>
    <div class="server-directory-grid" id="server-directory-grid" tabindex="-1" aria-label="${text('Все игровые серверы', 'All game servers')}">
      <p class="page-empty" role="status">${text('Загрузка серверов…', 'Loading servers…')}</p></div>
    <p class="data-note server-directory-updated" id="server-directory-updated"></p>
  </section>`;
  const grid = view.querySelector('#server-directory-grid');
  const online = view.querySelector('#server-directory-online');
  const drivers = view.querySelector('#server-directory-drivers');
  const countries = new Intl.DisplayNames(text('ru', 'en'), {type: 'region', style: 'short'});
  const pilotLabel = text('пилотов', 'drivers');
  let signature = '';
  // The places of the cards and the pieces drawn last time, by the key of the server.
  let places = null;
  let drawn = new Map();

  // Every piece is a whole element of the card, so that a change of one of them leaves the others alone.
  function cardPieces(row, index, serversStale) {
    const stale = serversStale || row.stale;
    const code = row.server?.track_code || row.server?.track;
    const file = resolveTrackBackgroundFile(code);
    const country = serverTrackCountry(file || code) ?? serverTrackCountry(row.track);
    const warning = serverAdmission(row);
    const state = stale ? 'stale' : row.online ? 'online' : 'offline';
    const stateLabel = stale ? text('Данные устарели', 'Stale data') : row.online ? text('Работает', 'Running') : text('Не запущен', 'Offline');
    const session = state === 'online' ? serverSessionLabel(row, label) : stateLabel;
    const name = row.key === 'hourly' ? text('Часовые гонки / ASG Racing Race', 'Hourly / ASG Racing Race') : String(row.label).replace(/^ASG Racing\s+/i, '');
    return {
      state,
      blocked: Boolean(warning),
      html: {
        '.server-directory-cover': `<span class="server-directory-cover${file ? '' : ' is-without-photo'}">
          ${file ? coverImage(file.replace(/\.jpg$/i, ''), index) : ''}
          <span class="server-directory-track-label">
            ${country ? `<span class="server-directory-country">${serverCountryFlag(country)}${esc(countries.of(country))}</span>` : ''}
            <span class="server-directory-track-name">${esc(row.track || text('Трасса неизвестна', 'Unknown track'))}</span>
          </span>
        </span>`,
        '.server-directory-name': `<strong class="server-directory-name">${esc(name)}</strong>`,
        '.server-directory-session': `<span class="server-directory-session">
            <i class="status-dot" aria-hidden="true"></i>
            <span${state === 'online' ? ` data-live-session="${esc(row.key)}"` : ''}>${esc(session)}</span>
          </span>`,
        '.server-card-count': serverCardPilotCount(row, {stale, pilotLabel}),
        '.server-directory-access': `<span class="server-directory-access">SA ${esc(row.sa ?? '—')} · SR ${esc(row.sr ?? '—')}</span>`,
        '.server-directory-warning': `<span class="server-directory-warning"${warning ? '' : ' hidden'}>${esc(warning || '')}</span>`,
      },
    };
  }
  function cardHtml(key, {state, blocked, html}) {
    return `<button type="button" class="server-directory-card is-${state}${blocked ? ' is-sr-blocked' : ''}"
        data-server="${esc(key)}" aria-haspopup="dialog" aria-controls="v2-modal">
        ${html['.server-directory-cover']}
        <span class="server-directory-card-body">
          ${html['.server-directory-name']}
          ${html['.server-directory-session']}
          ${html['.server-card-count']}
          ${html['.server-directory-access']}
          <span class="server-directory-chevron" aria-hidden="true">›</span>
          ${html['.server-directory-warning']}
          <span class="server-card-sr-only">${text('Пилоты и карта трассы', 'Drivers & track map')}</span>
        </span>
      </button>`;
  }
  // The card of the track of the week keeps these pieces inside too, hidden, and reads them.
  function updateCard(card, before, next) {
    if (before.state !== next.state) card.classList.replace(`is-${before.state}`, `is-${next.state}`);
    card.classList.toggle('is-sr-blocked', next.blocked);
    for (const [selector, html] of Object.entries(next.html)) {
      if (html !== before.html[selector]) card.querySelector(selector).outerHTML = html;
    }
  }
  function drawCards(rows, serversStale) {
    const next = new Map(rows.map((row, index) => [row.key, cardPieces(row, index, serversStale)]));
    const cards = new Map([...grid.querySelectorAll('button[data-server]')].map(card => [card.dataset.server, card]));
    const sameCards = next.size > 0 && [...next.keys()].join() === [...drawn.keys()].join()
      && [...next.keys()].every(key => cards.has(key));
    if (sameCards) {
      for (const [key, pieces] of next) updateCard(cards.get(key), drawn.get(key), pieces);
    } else {
      replaceServerCards(grid, [...next].map(([key, pieces]) => cardHtml(key, pieces)).join('')
        || `<p class="page-empty" role="status">${text('Данные серверов пока недоступны.', 'Server data is not available yet.')}</p>`, [center]);
    }
    drawn = next;
  }

  await trackWeekIsKnown();
  const unsubscribe = subscribe(model => {
    // Pilots join and leave all the time. Sorted by their number again, the cards ran away from the finger.
    const rows = places ? keepServerOrder(model.servers, places) : orderedServers(model.servers);
    if (!places && rows.length && !model.serversStale) places = rows.map(row => row.key);
    const current = JSON.stringify([rows, model.serversStale, model.auth?.authenticated, model.auth?.driver?.sr]);
    if (current === signature) return;
    signature = current;
    const incomplete = model.serversStale || rows.some(row => row.stale);
    const onlineCount = `${incomplete ? '—' : number(rows.filter(row => row.online).length)} / ${number(rows.length)}`;
    const driversCount = String(number(countReportedPlayers(rows, model.serversStale)));
    if (online.textContent !== onlineCount) online.textContent = onlineCount;
    if (drivers.textContent !== driversCount) drivers.textContent = driversCount;
    drawCards(rows, model.serversStale);
    view.querySelector('#server-directory-updated').textContent = model.updatedAt
      ? text('Последнее обновление: ', 'Last updated: ') + date(model.updatedAt) : '';
  });
  window.addEventListener('pagehide', unsubscribe, {once: true});
}
