import {serverPilotCount} from '../src/features/server-status/live-details.js';

// Shared presentation helpers; no server registry or rating policy lives here.
export function serverCardPilotCount(row, {stale, useReportedPlayers = false, pilotLabel}) {
  const [connected, capacity] = serverPilotCount(row.server).split(' / ');
  const reported = useReportedPlayers && Number.isInteger(row.players) && row.players >= 0 ? row.players : '—';
  const count = stale ? '—' : connected === '—' ? reported : connected;
  return `<span class="server-card-count"><i class="server-card-person" aria-hidden="true"></i><b>${count} / ${capacity}</b><span class="server-card-sr-only"> ${pilotLabel}</span></span>`;
}
export function orderedServers(servers = []) {
  const priority = new Map([['hourly', 0], ['main', 1]]);
  // Stable sort retains the runtime's track and name order when player counts tie.
  return [...servers].sort((a, b) =>
    (priority.get(a.key) ?? 2) - (priority.get(b.key) ?? 2) ||
    (b.players ?? 0) - (a.players ?? 0));
}

/** The places given earlier; servers that appeared later go to the end. */
export function keepServerOrder(servers, keys) {
  const places = new Map(keys.map((key, index) => [key, index]));
  const place = ({key}) => places.get(key) ?? keys.length;
  return orderedServers(servers).sort((a, b) => place(a) - place(b));
}

export function countReportedPlayers(servers, snapshotStale) {
  if (snapshotStale) return null;
  let total = null;
  for (const {players, stale} of servers) {
    if (!stale && Number.isInteger(players) && players >= 0) {
      total = (total ?? 0) + players;
    }
  }
  return total;
}

export function replaceServerCards(container, html, scrollContainers = []) {
  const active = container.ownerDocument.activeElement?.closest('[data-server]');
  const focusedKey = active && container.contains(active) ? active.dataset.server : null;
  const positions = [container, ...scrollContainers].map(element =>
    ({element, top: element.scrollTop, left: element.scrollLeft}));
  container.innerHTML = html;
  for (const {element, top, left} of positions) {
    element.scrollTop = top;
    element.scrollLeft = left;
  }
  if (focusedKey) {
    const next = [...container.querySelectorAll('[data-server]')].find(node => node.dataset.server === focusedKey);
    (next || container).focus({preventScroll: true});
  }
}

export function serverDialogTrigger(trigger) {
  if (trigger?.isConnected || !trigger?.dataset?.server) return trigger;
  return [...document.querySelectorAll('#v2-site-shell [data-server]')]
    .find(node => node.dataset.server === trigger.dataset.server && node.getClientRects().length) || null;
}
