// The public list of bans, read again every 15 seconds.
let read, until = 0;

async function readBans() {
  const response = await fetch('https://data.asgracing.ru/top-data/bans.json',
    {cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(3500)});
  if (!response.ok) throw Error('Ban status unavailable');
  const {items} = await response.json();
  if (!Array.isArray(items)) throw Error('Missing ban list');
  return new Map(items.filter(ban => ban?.public_id).map(ban => [ban.public_id, ban]));
}

/** Bans by public_id, or null when the list cannot be read: then nobody is marked. */
export function activeBans() {
  if (!read || Date.now() >= until) {
    until = Date.now() + 15000;
    read = readBans().catch(() => { until = 0; return null; });
  }
  return read;
}

/** The fields of a profile that tell about a ban; empty when the list cannot be read. */
export async function banStatus(id) {
  const bans = await activeBans();
  if (!bans) return {};
  const ban = bans.get(id) || null;
  return {is_banned: Boolean(ban), global_banned: Boolean(ban), ban, ban_details: ban,
    manually_banned: Boolean(ban) && ban.reason_code !== 'strike_limit'};
}
