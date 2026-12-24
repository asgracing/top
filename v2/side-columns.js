// The columns by the sides of a page: support of the project on the left, servers on the right.
import {subscribe, siteState} from '../src/data/site-state.js';
import {createDonationSupport} from './donations.js';
import {showDialog} from './dialog.js';
import {createHomeMotion} from './motion.js';
import {$, changed, date, esc, label, language, number, text} from './page-tools.js';
import {serverAdmission} from './server-admission.js';
import {countReportedPlayers, orderedServers, replaceServerCards, serverCardPilotCount} from './server-cards.js';
import {mountServerPoll} from './server-poll.js';
import {serverSessionLabel} from './server-session.js';

export const motion = createHomeMotion();

function money(value, currency = 'RUB') {
  try {
    return new Intl.NumberFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {style: 'currency', currency, maximumFractionDigits: 0}).format(value);
  } catch { return number(value); }
}
// Times of donations without a zone are Moscow time.
const donationTime = value => {
  const moment = String(value || '').replace(' ', 'T');
  return date(moment + (/[Zz]|[+-]\d{2}:?\d{2}$/.test(moment) ? '' : '+03:00'));
};

function drawSupport(history) {
  void history.load();
  const {donations, donationsError, donationsLoading} = siteState(), goal = donations?.goal;
  const bar = $('fund-progress'), known = goal && Number(goal.goal_amount) > 0;
  const percent = known ? Math.max(0, Math.min(100, Math.round(Number(goal.raised_amount) / Number(goal.goal_amount) * 100))) : 0;
  $('goal-name').textContent = known ? goal.title || label('goal')
    : donationsError ? text('Сбор временно недоступен', 'Fundraising data unavailable') : label('goal');
  $('fund-value').textContent = known ? money(goal.raised_amount, goal.currency) : '—';
  $('fund-total').textContent = known ? `${label('fundOf')} ${money(goal.goal_amount, goal.currency)}` : '';
  $('fund-percent').textContent = known ? percent + '%' : '';
  bar.firstElementChild.style.width = percent + '%';
  if (known) {
    bar.setAttribute('aria-valuenow', percent);
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    motion.run('fund', [goal.raised_amount, goal.goal_amount, goal.currency]);
  }
  $('donations').innerHTML = (donations?.items || []).slice(0, 10).map(donation =>
    `<div class="donation-row"><b>${esc(donation.username || donation.name)}</b><strong>${esc(money(donation.amount, donation.currency))}</strong><time>${donationTime(donation.created_at)}</time></div>`).join('')
    || `<p class="empty">${donationsLoading ? text('Загрузка…', 'Loading…') : donationsError ? text('Донаты временно недоступны', 'Donations unavailable') : label('noData')}</p>`;
}

function serverCard(server, index, listStale) {
  const name = server.key === 'hourly' ? text('Часовые гонки / ASG Racing Race', 'Hourly / ASG Racing Race') : String(server.label).replace(/^ASG Racing\s+/i, '');
  const stale = listStale || server.stale, state = stale ? 'stale' : server.online ? 'online' : 'offline';
  const session = stale ? text('Данные устарели', 'Stale data') : server.online ? serverSessionLabel(server, label) : text('Не запущен', 'Offline');
  const hint = serverAdmission(server);
  const description = [server.label, session, hint].filter(Boolean).join(' · ');
  return `<button type="button" class="server-card server-widget-card${hint ? ' is-sr-blocked' : ''}" data-server="${esc(server.key)}" data-state="${state}" aria-haspopup="dialog" aria-controls="v2-modal" title="${esc(description)}">
      <span class="server-id">${String(index + 1).padStart(2, '0')}</span><span class="server-name">${esc(name)}</span>
      ${serverCardPilotCount(server, {stale, useReportedPlayers: true, pilotLabel: text('пилотов', 'drivers')})}
      <span class="server-widget-session">${esc(server.track || '—')} · <span${state === 'online' ? ` data-live-session="${esc(server.key)}"` : ''}>${esc(session)}</span></span>
      <span class="server-admission">SA ${esc(server.sa)} · ${hint ? '&#128274; ' : ''}SR ${esc(server.sr)}</span>
      ${hint ? `<span class="server-card-sr-only">${esc(hint)}</span>` : ''}
    </button>`;
}
function drawServers() {
  const {servers, serversStale} = siteState(), rows = orderedServers(servers);
  const running = serversStale || rows.some(server => server.stale) ? '—' : rows.filter(server => server.online).length;
  $('servers-up').textContent = `${running} / ${rows.length}`;
  $('total-online').textContent = number(countReportedPlayers(rows, serversStale)) + ' ' + label('players');
  replaceServerCards($('servers'), rows.map((server, index) => serverCard(server, index, serversStale)).join('')
    || `<p class="empty">${text('Статусы недоступны', 'Server status unavailable')}</p>`);
}

/* A column can be folded; the browser remembers it. */
const memory = 'asgV2WidgetDocks';
const columns = [
  {key: 'support', selector: '.left-column', closed: 'left-closed', sign: '♡', name: text('Поддержка', 'Support'), full: label('support')},
  {key: 'servers', selector: '.right-column', closed: 'right-closed', sign: '▤', name: text('Серверы', 'Servers'), full: label('serverStatus')},
];
const cross = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
function mountDocks() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(memory)) || {}; } catch {}
  const dashboard = document.querySelector('.dashboard');
  for (const {key, selector, closed, sign, name, full} of columns) {
    const column = document.querySelector(selector), content = document.createElement('div'), button = document.createElement('button');
    content.className = 'sidebar-content';
    content.id = `v2-${key}-dock-content`;
    content.append(...column.childNodes);
    button.className = 'widget-dock-toggle';
    button.type = 'button';
    button.dataset.widgetDock = key;
    button.setAttribute('aria-controls', content.id);
    column.append(button, content);
    const apply = open => {
      column.dataset.dockOpen = String(open);
      content.inert = !open;
      content.setAttribute('aria-hidden', String(!open));
      dashboard.classList.toggle(closed, !open);
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', (open ? text('Скрыть ', 'Hide ') : text('Показать ', 'Show ')) + full);
      button.innerHTML = `<span class="dock-symbol">${open ? cross : sign}</span><span class="dock-label">${name}</span><span class="dock-arrow">${open ? '‹' : '›'}</span>`;
    };
    apply(typeof saved[key] === 'boolean' ? saved[key] : true);
    button.onclick = () => {
      saved[key] = column.dataset.dockOpen !== 'true';
      apply(saved[key]);
      motion.refresh();
      try { localStorage.setItem(memory, JSON.stringify(saved)); } catch {}
    };
  }
  dashboard.classList.add('widgets-enhanced');
}

function toggleStream(button) {
  const panel = $('stream-popover'), player = $('twitch-player');
  if (panel.matches(':popover-open')) { panel.hidePopover(); return; }
  if (!player.querySelector('iframe')) {
    const address = new URL('https://player.twitch.tv/');
    address.search = new URLSearchParams({channel: 'asgracing', parent: location.hostname, autoplay: 'false', muted: 'true'});
    player.innerHTML = `<iframe src="${esc(address.href)}" title="ASG Racing Twitch" allow="fullscreen" allowfullscreen></iframe>`;
  }
  panel.showPopover();
  const place = button.getBoundingClientRect(), width = Math.min(480, innerWidth - 24);
  const left = Math.max(12, Math.min(innerWidth - width - 12, place.left - width + place.width));
  const top = Math.max(12, place.top - Math.min(340, innerHeight - 24) - 12);
  Object.assign(panel.style, {width: width + 'px', left: left + 'px', top: top + 'px', right: 'auto', bottom: 'auto'});
}

export function mountSideColumns() {
  mountDocks();
  mountServerPoll({panel: document.querySelector('.servers-panel'), language});
  const history = createDonationSupport({$, esc, text, language, showDialog});
  subscribe(({donations, donationsLoading, donationsError, servers, serversStale, auth}) => {
    changed('support', [donations, donationsLoading, donationsError], () => drawSupport(history));
    changed('servers', [servers, serversStale, auth?.authenticated, auth?.driver?.sr], drawServers);
  });
  document.addEventListener('click', event => {
    const stream = event.target.closest('#v2-stream-widget summary');
    if (stream) {
      event.preventDefault();
      toggleStream(stream);
    }
    if (event.target.closest('[data-close-popover="stream-popover"]')) $('stream-popover').hidePopover();
  });
}
