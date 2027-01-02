// Tables of the home page: rating of pilots, best laps, Safety Rating, clubs and teams.
import {notLoaded} from '../../src/shared/not-loaded.js';
import {clubRatings, loadMembers} from '../../src/data/clubs.js';
import {siteState, subscribe} from '../../src/data/site-state.js';
import {catalog} from '../../src/data/sport/entities.js';
import {bestLapTracks, ranking} from '../../src/data/sport/ratings.js';
import {clubLink} from '../../src/ui/club-link.js';
import {trackName} from '../../src/ui/format.js';
import {lapButton} from '../../src/ui/laps.js';
import {normalizeSafetyRow, paginationPages, rankingPosition} from '../models.js';
import {$, car, changed, date, driverHref, elo, esc, knownPilots, label, language, number, pageHref, pilotById, rating, text} from '../page-tools.js';
import {presentation} from '../windows.js';

const pageSize = 10;
/** What the visitor chose. */
const chosen = {table: 'leaderboard', page: 1, sort: '', direction: 1, track: 'monza', session: '', type: 'teams', context: 'general'};
/** What the server answered; error: true or 'query' when the search text does not fit. */
const answer = {rows: [], total: 0, busy: true, error: false, clubs: null};
let request = 0, wanted = false, started = false, searchTimer;

// [field, title]: a title is a key of copy.js or a ready text.
const columns = {
  leaderboard: [['rank', '#'], ['driver', 'driver'], ['elo', 'ELO'], ['safety_rating', 'SR'], ['points', 'points'], ['wins', 'wins'],
    ['podiums', 'podiums'], ['races', 'racesCol'], ['average_finish', 'finish'], ['club', 'club'], ['team', 'team']],
  safety: [['rank', '№'], ['driver', 'driver'], ['safety_rating', 'SR'], ['active_strikes', text('Страйки', 'Strikes')], ['races_count', 'racesCol'],
    ['total_laps', text('Всего кругов', 'Total laps')], ['total_invalid_laps', text('Грязные круги', 'Invalid laps')],
    ['total_counted_penalties', text('Автоштрафы', 'Auto penalties')], ['total_incident_points', text('Инциденты', 'Incidents')]],
  bestlaps: [['rank', '#'], ['driver', 'driver'], ['best_lap', 'lap'], ['car_name', 'car'], ['updated_at', 'date'], ['session_type', 'session'],
    ['elo', 'ELO'], ['safety_rating', 'SR'], ['club', 'club'], ['team', 'team']],
  clubs: [['rank', '#'], ['display_name', 'teams'], ['total_points', 'points'], ['average_elo', 'ELO'], ['average_sr', 'SR'], ['race_count', 'racesCol']],
};
const medals = ['gold', 'silver', 'bronze'];
const banned = place => `<span class="banned-badge${place}">${text('ЗАБАНЕН', 'BANNED')}</span>`;
const twoDecimals = value => value == null ? esc(value)
  : Number(value).toLocaleString(language, {minimumFractionDigits: 2, maximumFractionDigits: 2});

const cells = {
  rank(row, index) {
    const place = rankingPosition(row, chosen.table, index);
    return `<span class="${place && place <= 3 ? 'rank-medal rank-' + medals[place - 1] : ''}">${place ?? '—'}</span>`;
  },
  driver(row) {
    const name = esc(row.driver || row.name);
    if (!row.public_id) return name;
    // The other tables show the ban in their own columns.
    return `<a href="${driverHref(row.public_id)}">${name}</a>${chosen.table === 'leaderboard' && row.is_banned ? banned(' rank-ban') : ''}`;
  },
  active_strikes: row => Number(row.active_strikes) >= 3 || row.global_banned || row.manually_banned || row.is_banned
    ? banned('') : `${esc(row.active_strikes ?? '—')}/3`,
  display_name(row) {
    const address = pageHref(chosen.type === 'clubs' ? 'clubs/' : 'teams/detail/');
    return `<a href="${address}?slug=${encodeURIComponent(row.slug || '')}">${esc(row.display_name || row.name)}</a>`;
  },
  best_lap: row => lapButton(row),
  elo: row => rating(row, 'elo'),
  safety_rating: row => rating(row, 'sr'),
  club: row => clubLink(row.public_id, 'club'),
  team: row => clubLink(row.public_id, 'team'),
  car_name: row => row.is_banned ? banned('') : car(row),
  updated_at: row => date(row.updated_at || row.best_lap_updated_at),
  session_type: row => esc(row.session_type || row.best_lap_session_type || '—'),
  average_finish: row => twoDecimals(row.average_finish),
  total_points: row => twoDecimals(row.total_points),
  average_elo: row => elo(row.average_elo),
  average_sr: row => row.average_sr == null ? '—' : Number(row.average_sr).toFixed(2),
};
const cell = (row, key, index) => cells[key] ? cells[key](row, index) : typeof row[key] === 'number' ? number(row[key]) : esc(row[key]);

/** Clubs and teams come as one list: search, sorting and pages are made here. */
function clubRows() {
  const list = (answer.clubs || siteState().clubs)?.[chosen.type] || [], search = $('search').value.toLocaleLowerCase();
  const rows = (Array.isArray(list) ? list : list.items || [])
    .map((row, index) => ({...row, rank: rankingPosition(row, 'clubs', index)}))
    .filter(row => String(row.display_name || row.name).toLocaleLowerCase().includes(search));
  const {sort: key, direction} = chosen;
  if (key) rows.sort((a, b) => direction * (typeof a[key] === 'number' ? a[key] - b[key] : String(a[key] ?? '').localeCompare(String(b[key] ?? ''))));
  answer.total = rows.length;
  return rows.slice((chosen.page - 1) * pageSize, chosen.page * pageSize);
}

function errorText() {
  if (answer.error === 'query') return text('Введите имя пилота, до 100 символов.', 'Enter a driver name, up to 100 characters.');
  return `${text('Не удалось загрузить рейтинг.', 'Could not load rankings.')} <button type="button" data-table-retry>${text('Повторить', 'Retry')}</button>`;
}
function drawRow(row, index) {
  const {viewer} = siteState(), id = row.public_id;
  return `<tr data-row="${esc(id || '')}" tabindex="${chosen.table === 'clubs' ? '-1' : '0'}"${id && id === viewer ? ' class="current-user-row" aria-current="true"' : ''}>`
    + columns[chosen.table].map(([key]) => `<td class="col-${key}">${cell(row, key, (chosen.page - 1) * pageSize + index)}</td>`).join('') + '</tr>';
}
function drawPages() {
  const {busy, total} = answer, closed = busy || !total, pages = Math.max(1, Math.ceil(total / pageSize));
  chosen.page = Math.max(1, Math.min(chosen.page, pages));
  const {page} = chosen;
  $('table-count').textContent = `${total ? (page - 1) * pageSize + 1 : 0}–${Math.min(page * pageSize, total)} ${label('of')} ${number(total)}`;
  $('page-links').innerHTML = paginationPages(page, pages).map(value => {
    if (value === null) return '<span class="page-gap" aria-hidden="true">…</span>';
    return `<button type="button" data-page="${value}" aria-label="${text('Страница', 'Page')} ${value}"${value === page ? ' aria-current="page" class="is-current"' : ''}`
      + `${closed ? ' disabled' : ''}>${value === page ? `<span id="v2-page-number">${value}</span>` : value}</button>`;
  }).join('');
  $('prev').disabled = page === 1 || busy;
  $('next').disabled = page === pages || busy;
  $('page-input').max = pages;
  $('page-input').value = page;
  $('page-input').disabled = $('page-jump').querySelector('button').disabled = closed;
  $('page-total').textContent = `${label('of')} ${number(pages)}`;
}
function draw() {
  const {table, sort, direction} = chosen, names = columns[table];
  const rows = table === 'clubs' ? clubRows() : answer.rows;
  const message = html => `<tr><td colspan="${names.length}" class="empty">${html}</td></tr>`;
  const head = names.map(([key, title]) => {
    const order = sort === key ? ` aria-sort="${direction > 0 ? 'ascending' : 'descending'}"` : '';
    return `<th scope="col" class="col-${key}"${order}><button type="button" data-sort="${key}">${esc(label(title))}</button></th>`;
  }).join('');
  const body = answer.busy ? message(text('Загрузка…', 'Loading…')) : answer.error ? message(errorText())
    : rows.map(drawRow).join('') || message(label('noResults'));
  $('rating-table').dataset.view = table;
  $('rating-table').innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body}</tbody>`;
  drawPages();
  const laps = table === 'bestlaps', clubs = table === 'clubs';
  $('ranking-filters').hidden = !laps && !clubs;
  $('track-filter-label').hidden = $('lap-session-label').hidden = !laps;
  $('club-type-label').hidden = $('club-context-label').hidden = !clubs;
}

let allTracks = null, tracksRequest = null;
function drawTracks(tracks) {
  if (!tracks.length) return;
  $('ranking-track').innerHTML = tracks.map(item => {
    const code = item.track_code || item.track;
    return `<option value="${esc(code)}"${code === chosen.track ? ' selected' : ''}>${esc(trackName(code))}</option>`;
  }).join('');
}
function loadTracks() {
  tracksRequest ||= bestLapTracks().then(tracks => drawTracks(allTracks = tracks)).catch(() => { tracksRequest = null; });
}

async function read() {
  const {table, page, track, sort, direction, session, context} = chosen;
  if (table === 'clubs') {
    return catalog(context, await clubRatings(context));
  }
  const query = $('search').value.trim();
  return ranking(table, page, track, {query, sort, direction, session});
}
async function load() {
  wanted = true;
  const current = ++request;
  Object.assign(answer, {busy: true, error: false});
  draw();
  if (siteState().loading.home) return;
  started = true;
  if (chosen.table === 'bestlaps') loadTracks();
  try {
    const result = await read();
    if (current !== request) return;
    if (chosen.table === 'clubs') {
      answer.clubs = result;
    } else if (result) {
      answer.rows = chosen.table === 'safety' ? result.items.map(normalizeSafetyRow) : result.items;
      answer.total = result.total_items;
      chosen.page = result.page;
    }
    if (chosen.table === 'leaderboard') void loadMembers().catch(notLoaded('clubs'));
  } catch (error) {
    if (current !== request) return;
    Object.assign(answer, {rows: [], total: 0, error: error?.code === 'invalid_query' ? 'query' : true});
  }
  answer.busy = false;
  draw();
}

function choose(change) {
  Object.assign(chosen, {page: 1}, change);
  void load();
}
export function chooseTable(table) {
  $('search').value = '';
  for (const button of document.querySelectorAll('#v2-site-shell [data-tab]')) {
    button.classList.toggle('active', button.dataset.tab === table);
    button.setAttribute('aria-selected', String(button.dataset.tab === table));
  }
  choose({table, sort: ''});
}
async function goToPage(value) {
  if (answer.busy || !Number.isInteger(value)) return;
  const page = Math.max(1, Math.min(Math.max(1, Math.ceil(answer.total / pageSize)), value));
  if (page === chosen.page) return;
  const byNumber = Boolean(document.activeElement?.closest('[data-page]'));
  chosen.page = page;
  await load();
  document.querySelector('#v2-ranking .table-scroll').scrollTop = 0;
  if (byNumber) $('page-links').querySelector('[aria-current="page"]')?.focus({preventScroll: true});
}

export function mountRanking() {
  const table = $('rating-table'), openPilot = row => void presentation.openDriver(pilotById(row.dataset.row), row);
  knownPilots(() => answer.rows);
  table.addEventListener('click', ({target}) => {
    const row = target.closest('tbody tr[data-row]'), key = target.closest('[data-sort]')?.dataset.sort;
    if (target.closest('[data-table-retry]')) return void load();
    if (key) {
      clearTimeout(searchTimer);
      Object.assign(chosen, {sort: key, direction: chosen.sort === key ? -chosen.direction : 1, page: 1});
      // The list of clubs is already here, only its order changes.
      if (chosen.table === 'clubs') draw();
      else void load();
    } else if (row?.dataset.row && !target.closest('a,button,input')) openPilot(row);
  });
  table.addEventListener('keydown', event => {
    if (!event.target.matches('tr[data-row]') || !event.target.dataset.row || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    openPilot(event.target);
  });
  document.addEventListener('click', ({target}) => {
    const button = target.closest('[data-tab],[data-ranking-nav]');
    if (!button) return;
    chooseTable(button.dataset.tab || button.dataset.rankingNav);
    $('ranking').scrollIntoView({block: 'nearest'});
  });
  $('page-links').addEventListener('click', ({target}) => {
    const button = target.closest('[data-page]');
    if (button) void goToPage(Number(button.dataset.page));
  });
  $('prev').onclick = () => goToPage(chosen.page - 1);
  $('next').onclick = () => goToPage(chosen.page + 1);
  $('page-jump').onsubmit = event => {
    event.preventDefault();
    void goToPage(Number($('page-input').value));
  };
  $('search').oninput = () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(choose, 250);
  };
  const filters = {'ranking-track': 'track', 'lap-session': 'session', 'ranking-club-type': 'type', 'ranking-club-context': 'context'};
  for (const [id, name] of Object.entries(filters)) $(id).onchange = ({target}) => choose({[name]: target.value});

  draw();
  subscribe(({loading, tracks, viewer, affiliationsRevision, clubs, clubsError}) => {
    changed('tracks', allTracks ?? tracks, () => drawTracks(allTracks ?? tracks));
    if (loading.homeError && !started) {
      started = true;
      Object.assign(answer, {busy: false, error: true});
      draw();
    } else if (wanted && !started && !loading.home) void load();
    changed('viewer', viewer, draw);
    changed('affiliations', affiliationsRevision, draw);
    if (chosen.table === 'clubs' && !answer.busy) changed('clubs', [clubs, clubsError], draw);
  });
  // The table is below the first screen: it is read when the visitor comes close to it.
  if (!('IntersectionObserver' in window)) return void load();
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(({isIntersecting}) => isIntersecting)) return;
    observer.disconnect();
    if (!wanted) void load();
  }, {rootMargin: '240px 0px'});
  observer.observe($('ranking'));
}
