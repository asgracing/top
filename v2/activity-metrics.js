// One observation per minute. Keep sums and denominators until the final display.
export function combineSamples(rows) {
  let sum = 0, samples = 0, maximum = null, peakAt = null;
  for (const row of rows) {
    if (!row?.samples) continue;
    samples += row.samples;
    sum += row.sum;
    if (maximum === null || row.maximum > maximum) {
      maximum = row.maximum;
      peakAt = row.peakAt;
    }
  }
  return {samples, sum, average: samples ? sum / samples : null, maximum, peakAt};
}

// Sum of daily counts has the same order as the seven-day average. Round only for display.
export function serverGroups(entries, catalog, selection, locale) {
  const names = new Map(entries);
  const active = new Set([...names.keys(), ...catalog.required]);
  const keys = new Set([...active, ...catalog.servers, selection]);
  keys.delete('all');
  const totals = catalog.popularity?.totals;
  const {compare} = new Intl.Collator(locale, {numeric: true, sensitivity: 'base'});
  const byName = (a, b) => compare(names.get(a) || a, names.get(b) || b) || compare(a, b);
  const ranked = [], other = [], archive = [];
  for (const key of keys) {
    if (!active.has(key)) archive.push(key);
    else if (Number.isSafeInteger(totals?.[key]) && totals[key] >= 0) ranked.push(key);
    else other.push(key);
  }
  ranked.sort((a, b) => totals[b] - totals[a] || byName(a, b));
  return [ranked, other.sort(byName), archive.sort(byName)];
}
const pad = value => String(value).padStart(2, '0');
const integer = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;

export function activityDays(doc, mode, server) {
  if (doc?.version !== 1 || doc.mode !== mode || doc.server !== server || !Array.isArray(doc.days))
    throw new Error('Unexpected activity response');
  return doc.days.map(day => {
    if (!/^\d{4}-\d\d-\d\d$/.test(day.date) || !Array.isArray(day.hours))
      throw new Error('Invalid activity date');
    if (mode === 'unique') {
      if (!integer(day.unique_players, 0, Number.MAX_SAFE_INTEGER)) throw new Error('Invalid driver count');
      return day;
    }
    const seen = new Set();
    const hours = day.hours.map(([h, samples, sum, maximum, minute]) => {
      if (!integer(h, 0, 23) || seen.has(h) || !integer(samples, 1, 60) || !integer(minute, 0, 59)
          || !integer(maximum, 0, 1000000) || !integer(sum, maximum, maximum * samples))
        throw new Error('Invalid hourly observations');
      seen.add(h);
      return {hour: pad(h), average: sum / samples, samples, sum, maximum,
        peakAt: day.date + 'T' + pad(h) + ':' + pad(minute)};
    });
    return {date: day.date, hours, ...combineSamples(hours)};
  });
}

// Match the live counter to the requested scope. A partial fleet is not a fleet total.
export function currentPlayers(state, key, required = []) {
  if (state.serversStale) return null;
  const rows = state.servers.filter(row => key === 'all' || row.key === key);
  if (!rows.length || (key === 'all' && required.some(k => !rows.some(row => row.key === k)))) return null;
  let sum = 0;
  for (const row of rows) {
    const s = row.server;
    if (row.stale || s?.delivery !== 'direct') return null;
    if (s.status === 'offline' && s.telemetry_state === 'offline' && s.players_online === 0) continue;
    const value = s.drivers_connected ?? s.players_online;
    if (s.status !== 'online' || s.telemetry_state !== 'live' || !s.roster_complete || !integer(value, 0, 256)) return null;
    sum += value;
  }
  return sum;
}

export function activityWeek(days, end, mode) {
  const endTime = Date.parse(end + 'T00:00:00Z');
  const byDate = new Map(days.map(day => [day.date, day]));
  return Array.from({length: 7}, (_, index) => {
    const date = new Date(endTime - (6 - index) * 86400000).toISOString().slice(0, 10);
    const day = byDate.get(date);
    const value = mode === 'online' ? day?.average : day?.unique_players;
    return {date, value: Number.isFinite(value) && value >= 0 ? value : null};
  });
}
