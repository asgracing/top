// Telemetry in the window of a race: a button at every lap that the signed-in pilot may open.
import {escapeHtml, isEnglish, lapTime, tr} from '../../ui/format.js';

const AUTH = 'https://auth.asgracing.ru/v1/';
const compareIcon = '<svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6h15l-4-4M18 14H3l4 4"/></svg>';

const add = (parent, tag, text = '', className = '') => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
};

async function readUser() {
  const response = await fetch(AUTH + 'me', {credentials: 'include', cache: 'no-store'});
  const user = response.ok ? await response.json() : null;
  return user?.authenticated && user.linked && user.csrf_token ? user : null;
}
async function readLaps(user, race, kind) {
  const response = await fetch(AUTH + 'sport/laps', {method: 'POST', credentials: 'include', cache: 'no-store',
    headers: {'Content-Type': 'application/json', 'X-CSRF-Token': user.csrf_token}, body: JSON.stringify({race, kind})});
  if (!response.ok) throw Error('Laps HTTP ' + response.status);
  return response.json();
}

function openTelemetry({race, kind}, lap, second) {
  const query = new URLSearchParams({race, kind, lap});
  if (second) query.set('vs', second);
  location.assign('/telemetry/?' + query);
}
// Asks which lap to compare with; the own lap stands first.
function chooseSecond(context, pilot) {
  const {user, names} = context, laps = context.laps.filter(lap => lap.playable), first = laps.find(lap => lap.pilot === pilot);
  if (!first) return;
  const me = user.driver.public_id, own = lap => lap.pilot === me;
  const label = lap => (names.get(lap.pilot) || tr('Пилот', 'Driver')) + ' · ' + lapTime(lap.ms);
  const dialog = add(document.body, 'dialog', '', 'l37view lapPicker');
  dialog.onclose = () => dialog.remove();
  const head = add(dialog, 'header');
  add(head, 'strong', tr('Сравнение кругов', 'Compare laps'));
  add(head, 'button', tr('Закрыть', 'Close')).onclick = () => dialog.close();
  add(dialog, 'div', label(first), 'l37panel');
  const others = laps.filter(lap => lap !== first).sort((a, b) => Number(own(b)) - Number(own(a)) || a.ms - b.ms);
  if (others.length) {
    add(dialog, 'p', tr('Выберите второй круг', 'Choose a second lap'));
    const list = add(dialog, 'div', '', 'compareRows');
    for (const lap of others)
      add(list, 'button', label(lap) + (own(lap) ? tr(' · Мой круг', ' · My lap') : '')).onclick = () => openTelemetry(context, pilot, lap.pilot);
  } else add(dialog, 'p', tr('Других доступных кругов в сессии нет.', 'No other available laps in this session.'));
  add(dialog, 'button', tr('Открыть один круг →', 'Open one lap →')).onclick = () => openTelemetry(context, pilot);
  dialog.showModal();
}

function addButton(row, context, locked) {
  const time = row.querySelector('.stand-lap'), link = row.querySelector('a[href*="/driver/"]');
  const pilot = time?.dataset.pilot || (link && new URL(link.href).searchParams.get('id'));
  const place = time?.parentElement || link?.closest('td');
  if (!pilot || !place || row.querySelector('.l37')) return;
  if (link && !context.names.has(pilot)) context.names.set(pilot, link.textContent.trim());
  const lap = context.laps.find(item => item.pilot === pilot);
  if (lap ? !lap.playable : !locked) return;
  row.closest('table').classList.add('lapProtocol');
  const button = add(place, 'button', '', 'l37');
  button.type = 'button';
  button.disabled = !lap;
  button.title = lap ? tr('Сравнить', 'Compare') : tr('Сравнение архивных гонок доступно с VIP', 'Archived races require VIP');
  button.setAttribute('aria-label', lap ? button.title : tr('Доступно с VIP', 'Requires VIP'));
  button.innerHTML = lap ? compareIcon : '🔒';
  button.onclick = event => { event.stopPropagation(); chooseSecond(context, pilot); };
}

/** body: the content of the window; race: its protocol. Qualifying is read when its tab is opened. */
export function addLapTelemetry(body, race) {
  const sha = /^hist_([a-f0-9]{64})$/.exec(race.race_id || '')?.[1];
  if (!sha) return;
  const names = new Map((race.results || []).map(row => [row.public_id, row.driver + ' · #' + row.race_number]));
  const mark = async () => {
    for (const table of body.querySelectorAll('table')) {
      if (!table.offsetWidth || table.dataset.laps) continue;
      table.dataset.laps = 'read';
      const kind = table.querySelector('.stand-lap') ? 'R' : 'Q';
      try {
        const user = await readUser();
        if (!user) continue;
        const answer = await readLaps(user, sha, kind);
        for (const row of table.querySelectorAll('tbody tr')) addButton(row, {user, race: sha, kind, laps: answer.items, names}, answer.state === 'locked');
      } catch { delete table.dataset.laps; }
    }
  };
  mark();
  body.querySelector('[data-result-tabs]')?.addEventListener('race-result-tab-change', mark);
}
