// Active strikes. Missing or expired data is unknown, never zero.
import {isDriverId} from './sport/api.js';

const AUTH = 'https://auth.asgracing.ru/v1/drivers/';
let read, until = 0;

/** Numbers of strikes by public_id for the pilots of the safety table, or null. */
export async function strikeCounts() {
  if (!read || performance.now() >= until) {
    until = Infinity;
    const started = performance.now();
    read = fetch(AUTH + 'safety/strike-counts', {credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(6500)})
      .then(async response => {
        if (!response.ok) throw Error('Safety counts unavailable');
        const {counts, valid_ms: valid} = await response.json();
        if (!counts || !(valid > 0)) throw Error('No safety snapshot');
        until = started + Math.min(valid, 30000);
        return counts;
      })
      .catch(() => { until = performance.now() + 3000; return null; });
  }
  const counts = await read;
  return performance.now() < until ? counts : null;
}

export const strikeFields = count =>
  Number.isInteger(count) && count >= 0 ? {active_strikes: count, strikes: {active: count}} : {};

export async function strikeStatus(id) {
  const counts = await strikeCounts();
  if (counts && Object.hasOwn(counts, id)) return strikeFields(counts[id]);
  if (!isDriverId(id)) return {};
  try {
    const response = await fetch(AUTH + id + '/strike-status', {cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(3500)});
    const status = response.ok ? await response.json() : null;
    return status?.public_id === id ? strikeFields(status.active_strikes) : {};
  } catch { return {}; }
}
