const ROOT = 'https://data.asgracing.ru/race-archive-shadow/v1/site/stats/';
const HISTORIES = new Set(['race_history', 'elo_history', 'safety_history',
  'summary.elo_history', 'summary.safety_history']);
const PRIVATE_QUERY = /(?:^|\D)s?[0-9]{17}(?![0-9])|steam_[0-9]+:[0-9]+:[0-9]+|\[u:[0-9]+:[0-9]+\]|steamcommunity\.com\/(?:profiles|id)\/\S+|steam:\/\/\S+/iu;

function invalidQuery() {
  return Object.assign(new Error('Invalid statistics search'), {status: 400, code: 'invalid_query'});
}

export function publicStatsEnabled() {
  return globalThis.location?.origin === 'https://asgracing.ru';
}

// Cars, tracks and fun statistics come from one V3 answer; one copy serves all four requests of a page.
let vehicleSnapshot;

async function read(route, params, request = globalThis.fetch, signal) {
  if (['../views/cars', '../views/fun', 'tracks', 'cars'].includes(route)) {
    let data = vehicleSnapshot;
    if (!params?.revision || params.revision !== data?.revision) {
      const timeout = AbortSignal.timeout(15000);
      const result = await request(new URL('/v3/api/vehicle-stats', location.origin).href,
        {credentials: 'omit', cache: 'no-cache', signal: signal ? AbortSignal.any([signal, timeout]) : timeout});
      if (!result.ok) throw new Error('Sport V3 unavailable');
      data = await result.json();
      if (!Number.isSafeInteger(data.revision) || !data.cars || !data.fun || !data.laps || !data.tracks) throw new Error('Invalid Sport V3 statistics');
      vehicleSnapshot = data;
    }
    const revision = data.revision;
    if (route.startsWith('../views/')) return {revision, archive_revision: revision, payload: route.endsWith('/cars') ? data.cars : data.fun};
    const items = route === 'tracks' ? data.tracks : data.laps[params.track] || [];
    return {revision, page: 1, items, total_items: items.length};
  }
  const url = new URL(route, ROOT);
  url.search = new URLSearchParams(params);
  const ranking = route === 'rankings' || route === 'bestlaps';
  const timeout = AbortSignal.timeout(ranking ? 12000 : 8000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const options = {cache: 'no-cache', credentials: 'omit', signal: requestSignal};
  let response = await request(url.href, options);
  if (ranking && [502, 504].includes(response.status) && !requestSignal.aborted) {
    await new Promise(resolve => setTimeout(resolve, 200));
    requestSignal.throwIfAborted();
    response = await request(url.href, options);
  }
  if (!response.ok) {
    const code = (await response.json().catch(() => null))?.error;
    if (response.status === 503 && code === 'stats_legacy') return null;
    if (response.status === 400 && code === 'invalid_query') throw invalidQuery();
    throw Object.assign(new Error(`Statistics HTTP ${response.status}`), {status: response.status});
  }
  const payload = await response.json();
  if (!Number.isSafeInteger(payload?.revision) || payload.revision < 1) throw new Error('Invalid statistics revision');
  return payload;
}

export async function liveRanking(kind, page, track, {query = '', sort = '', direction = 1, signal} = {}) {
  if (!publicStatsEnabled() || !['leaderboard', 'safety', 'bestlaps'].includes(kind)) return null;
  const params = {page, limit: 10};
  if (kind === 'bestlaps') params.track = track;
  else params.kind = kind;
  const search = query.normalize('NFKC').trim().replace(/\s+/gu, ' ');
  if ([...search].length > 100 || PRIVATE_QUERY.test(search)) throw invalidQuery();
  if (typeof window.stand?.ranking !== 'function') throw Error('Sport V3 unavailable');
  return window.stand.ranking(kind, page, track, {query, sort, direction, signal});
}

export async function liveBestlapTracks({request = globalThis.fetch, signal, revision} = {}) {
  if (!publicStatsEnabled()) return null;
  const result = await read('tracks', {page: 1, limit: 100, ...(revision?{revision}:{})}, request, signal);
  if (result === null) return null;
  if(revision&&result.revision!==revision)throw Object.assign(new Error('Statistics revision changed'),{status:409});
  if (result.page !== 1 || !Number.isSafeInteger(result.total_items) || result.total_items < 0
      || result.total_items > 100 || !Array.isArray(result.items) || result.items.length !== result.total_items
      || result.items.some(row => !/^[a-z0-9_-]+$/.test(row?.track_code || ''))
      || new Set(result.items.map(row => row.track_code)).size !== result.items.length) {
    throw new Error('Invalid statistics track catalog');
  }
  return result.items;
}

export async function liveCarLaps(track, request, signal, revision) {
  if (!publicStatsEnabled()) return null;
  const result = await read('cars', {track, limit: 100, ...(revision?{revision}:{})}, request, signal);
  if (result === null) return null;
  if(revision&&result.revision!==revision)throw Object.assign(new Error('Statistics revision changed'),{status:409});
  if (!Array.isArray(result.items) || result.items.length !== result.total_items
      || result.items.some(row => !Number.isSafeInteger(row?.car_model_id) || row.best_lap_track !== track
        || !Number.isFinite(row.best_lap_ms) || row.best_lap_ms <= 0)) throw new Error('Invalid car records');
  return new Map(result.items.map(({car_model_id, ...row}) => [car_model_id, row]));
}

export async function liveSiteView(name,{request=globalThis.fetch,signal,revision}={}) {
  if(!['cars','fun'].includes(name))throw new Error('Invalid public view');
  if(!publicStatsEnabled())return null;
  const result=await read('../views/'+name,revision?{revision}:{},request,signal);
  if(result===null)return null;
  if(revision&&result.revision!==revision)throw Object.assign(new Error('Statistics revision changed'),{status:409});
  const payload=result.payload;
  if(!Number.isSafeInteger(result.archive_revision)||result.archive_revision<1||payload?.schema_version!==1
      ||!Number.isFinite(Date.parse(payload.generated_at)))throw new Error('Invalid public view');
  if(name==='cars'){
    if(!Array.isArray(payload.items)||payload.items.some(row=>!Number.isInteger(row?.car_model_id)
        ||typeof row.car_name!=='string'||!Number.isSafeInteger(row.races)||row.races<0)
        ||new Set(payload.items.map(row=>row.car_model_id)).size!==payload.items.length)throw new Error('Invalid car catalog');
  }else{
    for(const period of ['week','month']){
      const value=payload[period];
      if(!value?.summary||!value.awards||!value.lists
          ||!['active','movers','clean','stable','fastest','cars'].every(key=>Array.isArray(value.lists[key])))throw new Error('Invalid period summary');
    }
  }
  return result;
}

export async function liveDirectoryPage(query,{page=1,limit=100,revision,request=globalThis.fetch,signal}={}) {
  if(!publicStatsEnabled())return null;
  const q=query.normalize('NFKC').trim().replace(/\s+/gu,' ');
  if(q.length<2||[...q].length>100||PRIVATE_QUERY.test(q))throw invalidQuery();
  return findPublicDrivers(q, page, limit, revision, request, signal);
}

let driverIndex;

// Search by name over the V3 list of pilots. The list is kept for 30 seconds, bans are read every time.
async function findPublicDrivers(q, page, limit, revision, request, signal) {
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw invalidQuery();
  const readJson = async url => {
    const timeout = AbortSignal.timeout(12000);
    const resp = await request(url, {credentials: 'omit', cache: 'no-store', signal: signal ? AbortSignal.any([signal, timeout]) : timeout});
    if (!resp.ok) throw Error('Public lookup unavailable');
    return resp.json();
  };
  const bans = readJson('https://data.asgracing.ru/top-data/bans.json');
  if (!driverIndex || Date.now() - driverIndex.at >= 30000) {
    const ready = readJson('/v3/api/people').then(data => {
      const rows = Object.entries(data).map(([public_id, p]) => {
        if (!/^drv_[0-9a-f]{12}$/.test(public_id) || typeof p?.driver !== 'string') throw Error('Invalid V3 driver');
        return {public_id, driver: p.driver, key: p.driver.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase()};
      });
      if (!rows.length) throw Error('Empty V3 index');
      return {rows, revision: Date.now()};
    });
    driverIndex = {at: Date.now(), ready};
    ready.catch(() => {
      if (driverIndex?.ready === ready) driverIndex = null;
    });
  }
  const [index, access] = await Promise.all([driverIndex.ready, bans]);
  if (revision && index.revision !== revision) throw Object.assign(Error('Directory refreshed'), {status: 409});
  if (!Array.isArray(access?.items) || access.items.some(x => !x || !/^drv_[0-9a-f]{12}$/.test(x.public_id))) throw Error('Access data incomplete');
  const banned = new Set(access.items.map(x => x.public_id)), key = q.toLowerCase();
  const rows = index.rows.filter(x => /^drv_[0-9a-f]{12}$/.test(key) ? x.public_id === key : x.key.includes(key))
    .sort((a, b) => a.key.localeCompare(b.key, 'ru') || a.public_id.localeCompare(b.public_id));
  const total_pages = Math.max(1, Math.ceil(rows.length / limit));
  page = Math.min(page, total_pages);
  return {page, total_pages, revision: index.revision, total_items: rows.length,
    items: rows.slice((page - 1) * limit, page * limit).map(({public_id, driver}) => ({public_id, driver, is_banned: banned.has(public_id)}))};
}

async function loadHistory(root, kind, total, revision, request, signal) {
  const limit = 500;
  const pages = Math.ceil(total / limit);
  const items = [];
  async function readPage(page) {
    const result = await read(root + '/history', {kind, page, limit, revision}, request, signal);
    if (result === null) throw Object.assign(new Error('Statistics rollback during history read'), {status: 409});
    if (result.revision !== revision || result.kind !== kind || result.total_items !== total
        || result.page !== page || !Array.isArray(result.items)
        || result.items.length !== Math.min(limit, total - (page - 1) * limit)) throw new Error('Invalid statistics history');
    return result.items;
  }
  for (let page = 1; page <= pages; page += 2) {
    const batch = Array.from({length: Math.min(2, pages - page + 1)}, (_, offset) => readPage(page + offset));
    for (const rows of await Promise.all(batch)) items.push(...rows);
  }
  return items;
}

export async function liveDriverProfile(id, {withHistory = true, request = globalThis.fetch, signal} = {}) {
  if (!publicStatsEnabled() || !/^drv_[0-9a-f]{12}$/.test(id)) return null;
  const root = 'drivers/' + id;
  for (let attempt = 0; ; attempt++) {
    const data = await read(root, {}, request, signal);
    if (data === null) return null;
    if (data.profile?.public_id !== id || !data.profile.summary || !data.histories) throw new Error('Invalid statistics profile');
    const rank = data.profile.championship_rank ?? null;
    data.profile.leaderboard_rank = rank === null || (Number.isSafeInteger(rank) && rank > 0)
      ? {status: 'current', rank, revision: data.revision, generated_at: data.generated_at}
      : {status: 'unavailable'};
    if (!withHistory) return data.profile;
    const streams = Object.entries(data.histories);
    if (streams.some(([kind, value]) => !HISTORIES.has(kind) || !Number.isSafeInteger(value?.total)
        || value.total < 0 || value.total > 200000)) throw new Error('Invalid statistics histories');
    try {
      const loaded = new Map();
      for (const [kind, {total, stream, reverse}] of streams) {
        const key = JSON.stringify([stream ?? kind, reverse, total]);
        if (!loaded.has(key)) loaded.set(key, await loadHistory(root, kind, total, data.revision, request, signal));
        if (kind.startsWith('summary.')) data.profile.summary[kind.slice(8)] = loaded.get(key);
        else data.profile[kind] = loaded.get(key);
      }
      return data.profile;
    } catch (error) {
      if (error.status !== 409 || attempt > 0) throw error;
    }
  }
}
