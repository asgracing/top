import {formatMoscowDateTime} from '../../shared/time.js';
import {mountSanctionHistory, parseSanctions} from './sanction-history.js';

const endpoint = 'https://auth.asgracing.ru/v1/drivers/';
const publicIdPattern = /^drv_[0-9a-f]{12}$/;
const utcPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

export function parseStrikeStatus(value, publicId) {
  if (value?.public_id !== publicId) return null;
  const {active_strikes: count, decay_state: state, next_decay_at: deadline, active_issue_dates: dates} = value;
  if (!Number.isInteger(count) || count < 0 || count > 100) return null;
  const validDate = date => typeof date === 'string' && utcPattern.test(date) && Number.isFinite(Date.parse(date));
  if (dates !== undefined && (!Array.isArray(dates) || dates.length > count || !dates.every(validDate))) return null;
  // A broken or missing history hides only the history, the strikes are still shown.
  const status = {count, state, deadline, dates, sanctions: parseSanctions(value.sanctions)};
  if (count === 0 && state === 'none' && deadline === null) return status;
  if (count >= 3 && state === 'paused' && deadline === null) return status;
  if (count > 0 && state === 'unavailable' && deadline === null) return status;
  if (count > 0 && count < 3 && state === 'scheduled' && validDate(deadline)) return status;
  return null;
}

export function alignStrikeDetails(items, status) {
  if (!status.count) return [];
  if (status.dates === undefined) return items;
  const archived = Array.isArray(items) ? [...items] : [];
  const rows = status.dates.map(issued_at => {
    const index = archived.findIndex(row => Math.floor(Date.parse(row?.issued_at) / 1000) === Date.parse(issued_at) / 1000);
    return index >= 0 ? archived.splice(index, 1)[0] : {issued_at};
  });
  const unknown = status.count - rows.length;
  // Archive details can fill unknown dates only when their total still matches the live registry.
  const remaining = Array.isArray(items) && items.length === status.count && archived.length === unknown ? archived : [];
  return rows.concat(remaining, Array.from({length: unknown - remaining.length}, () => ({})));
}

export function describeStrikeStatus(status, language, now = Date.now()) {
  const ru = language === 'ru';
  switch (status?.state) {
    case 'none': return ru ? 'Активных страйков нет.' : 'There are no active strikes.';
    case 'paused': return ru ? 'Отсчёт приостановлен до ручного снятия страйка.' : 'The timer is paused until a strike is removed manually.';
    case 'scheduled': {
      if (Date.parse(status.deadline) <= now)
        return ru ? 'Срок наступил. Ожидаем подтверждения снятия страйка.' : 'The deadline has passed. Waiting for confirmation that the strike has been removed.';
      const date = formatMoscowDateTime(status.deadline, ru ? 'ru-RU' : 'en-GB');
      return ru ? `Следующий страйк сгорит ${date} МСК.` : `The next strike expires on ${date} Moscow time.`;
    }
    default: return ru ? 'Срок сгорания временно недоступен.' : 'The strike expiry time is temporarily unavailable.';
  }
}

// Fetch separately from the profile so a slow moderation response cannot delay statistics or the rest of the page.
export function mountProfileStrikeStatus({root, modal, publicId, showDialog, language, text, esc, activeBan, onStatus, request = globalThis.fetch}) {
  if (!publicIdPattern.test(publicId)) return null;
  const lifetime = new AbortController();
  const history = mountSanctionHistory({root, modal, showDialog, language, text, esc, activeBan, signal: lifetime.signal});
  let latest = null;
  let pending = null;

  function render() {
    const metric = root.querySelector('[data-profile-strike-count]');
    const trigger = root.querySelector('[data-profile-strike-status]');
    if (!latest || !metric || !trigger) return;
    metric.textContent = `${latest.count} / 3`;
    history.update(latest);
    onStatus?.(latest);
    // Keep the dialog's focus target available until it closes if the last strike disappears while it is open.
    trigger.hidden = latest.count === 0 && !modal.open;
  }

  function refresh() {
    pending ??= (async () => {
      try {
        const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(3000)]);
        const response = await request(`${endpoint}${publicId}/strike-status`, {credentials: 'omit', cache: 'no-store', signal});
        if (!response.ok) return null;
        const status = parseStrikeStatus(await response.json(), publicId);
        if (status && !lifetime.signal.aborted) {
          latest = status;
          render();
        }
        return status;
      } catch {
        return null;
      }
    })().finally(() => {pending = null;});
    return pending;
  }

  root.addEventListener('click', async event => {
    const button = event.target?.closest?.('[data-profile-strike-status]');
    if (!button || button.hidden) return;
    showDialog(text('Сгорание страйков', 'Strike expiry'),
      `<p data-strike-status-message role="status">${text('Загрузка…', 'Loading…')}</p>`, button);
    const message = modal.querySelector('[data-strike-status-message]');
    const status = await refresh();
    if (message?.isConnected && modal.open && !lifetime.signal.aborted)
      message.textContent = describeStrikeStatus(status, language);
  }, {signal: lifetime.signal});
  modal.addEventListener('close', render, {signal: lifetime.signal});
  window.addEventListener('pagehide', event => {
    if (!event.persisted) lifetime.abort();
  }, {signal: lifetime.signal});
  void refresh();
  return {render};
}
