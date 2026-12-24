// The last race: its winner, car, points and ratings.
import {notLoaded} from '../../src/shared/not-loaded.js';
import {winnerProfile} from '../../src/data/sport/ratings.js';
import {siteState, subscribe} from '../../src/data/site-state.js';
import {trackName} from '../../src/ui/format.js';
import {$, carImage, changed, date, esc, knownPilots, label, number, pilotById, rating, text} from '../page-tools.js';
import {presentation} from '../windows.js';

/** What is known about the winner beside the race itself: {details, profile}. */
let extra = null, asked = '';

function draw() {
  const {winner: race, loading} = siteState(), name = $('winner-name');
  if (!race) {
    name.textContent = loading.home ? text('Загрузка…', 'Loading…') : text('Нет завершённой гонки', 'No completed race');
    $('winner-meta').textContent = '';
    return;
  }
  const result = extra?.details?.results?.find(row => row.position === 1) || race.results?.[0] || {};
  const pilot = {...result, public_id: race.winner_public_id || result.public_id, driver: race.winner || result.driver};
  name.textContent = pilot.driver || '—';
  name.dataset.driver = pilot.public_id || '';
  $('winner-meta').innerHTML = `${esc(trackName(race.track_code || race.track))} · ${date(race.finished_at)}<br>${esc(race.winner_car_name || result.car_name || '—')}`;

  const picture = document.querySelector('.winner-car'), carId = race.winner_car_model_id ?? result.car_model_id;
  picture.hidden = carId == null;
  if (carId != null) picture.src = carImage(carId);
  picture.alt = race.winner_car_name || '';

  $('winner-results').innerHTML = ['wins', 'podiums', 'races'].map(key => {
    const value = extra?.profile?.summary?.[key] ?? extra?.profile?.[key];
    return `<div class="metric"><span>${label(key === 'races' ? 'racesCol' : key)}</span><b>${Array.isArray(value) ? '—' : number(value)}</b></div>`;
  }).join('');
  const {points} = result, earned = points == null ? '—' : (points > 0 ? '+' : '') + number(points);
  $('winner-race-results').innerHTML = `<div class="winner-race-heading">${text('За последнюю гонку', 'Last race results')}</div><div class="winner-race-grid">`
    + `<div><span>${label('points')}</span><b class="race-points">${earned}</b></div>`
    + `<div><span>ELO</span>${rating(pilot, 'elo', result.elo_rating_delta)}</div><div><span>SR</span>${rating(pilot, 'sr', result.safety_delta)}</div></div>`;

  if (race.race_id && asked !== race.race_id) {
    asked = race.race_id;
    extra = null;
    winnerProfile(race).then(answer => {
      if (asked !== race.race_id) return;
      extra = answer;
      draw();
    }).catch(notLoaded('profile of the winner'));
  }
}

export function mountWinner() {
  knownPilots(() => [extra?.profile, siteState().day, ...extra?.details?.results || []]);
  $('winner-name').addEventListener('click', ({currentTarget: name}) => {
    if (name.dataset.driver) void presentation.openDriver(pilotById(name.dataset.driver), name);
  });
  subscribe(({winner}) => changed('winner', winner, draw));
}
