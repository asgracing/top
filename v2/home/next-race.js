// The next race: when, where, on which cars, and the button "I want to race".
import {toggleVote} from '../../src/data/next-race.js';
import {siteState, subscribe} from '../../src/data/site-state.js';
import {hourlySrRequirement} from '../../src/features/hourly/entry-requirements.js';
import {resolveTrackBackgroundFile} from '../../src/features/server-status/track-background.js';
import {isTeamRace, teamRaceUrl} from '../../src/shared/team-racing-client.js';
import {refreshTeamRaceLinks, renderTeamRaceSpotlight, teamEntryLabel} from '../../src/shared/team-racing-discovery.js';
import {trackScenes} from '../../src/shared/track-scenes.js';
import {trackName} from '../../src/ui/format.js';
import {eloHint, eloMultiplier, eloText} from '../elo-duration.js';
import {eventKind} from '../models.js';
import {$, carImage, changed, date, language, number, privacy, text} from '../page-tools.js';
import {motion} from '../side-columns.js';
import {presentation} from '../windows.js';

const panel = document.querySelector('.upcoming-panel');
const kinds = {
  team: text('Командная гонка', 'Team race'), mono: text('Монокласс', 'Single model'), championship: text('Чемпионат', 'Championship'),
  endurance: text('Эндюранс', 'Endurance'), hourly: text('Часовая гонка', 'Hourly race'),
};

// A team race of the coming days gets a line of its own over the blocks.
const spotlight = document.createElement('div');
spotlight.id = 'v2-team-race-feature';
spotlight.hidden = true;
/** The nearest event «Один шанс» stands above everything else. */
const oneShot = document.createElement('div');
oneShot.hidden = true;

/** The Elo coefficient, next to the points of the race. */
const eloBadge = document.createElement('span');
eloBadge.id = 'v2-elo-multiplier';
eloBadge.className = 'event-badge event-elo';

function draw() {
  const {announcement: race, schedule, votes, voteDisabled, loading} = siteState(), button = $('race-vote');
  spotlight.innerHTML = renderTeamRaceSpotlight([race, ...schedule?.items || []], language);
  spotlight.hidden = !spotlight.innerHTML;
  if (!race) {
    panel.style.removeProperty('--event-image');
    $('event-track').textContent = loading.hourly ? text('Загрузка…', 'Loading…') : text('Расписание обновляется', 'Schedule is being updated');
    button.disabled = true;
    return;
  }
  const {session = {}, server = {}, rules = {}} = race, car = race.car_restriction || rules.car_model || {}, oneCar = car.mode === 'single_model';
  const kind = eventKind(race, oneCar);
  panel.dataset.eventKind = kind;
  $('event-kind').textContent = kinds[kind] || kinds.hourly;
  $('event-track').textContent = race.track_name || trackName(race.track_code) || '—';

  const points = race.points_multiplier ?? 1, elo = eloMultiplier(race);
  $('multiplier').textContent = `×${points} ${text('ОЧКОВ В РЕЙТИНГ', 'RANKING POINTS')}`;
  motion.run('points', [race.event_id, race.date, race.start_time_local, points]);
  eloBadge.hidden = elo === null;
  eloBadge.textContent = elo === null ? '' : eloText(elo, language) + ' ELO';
  eloBadge.title = eloHint(language);

  const start = race.date && race.start_time_local ? `${race.date}T${race.start_time_local}:00+03:00` : null;
  $('event-date').textContent = `${date(start)} · ${race.timezone || 'UTC+3'}`;
  $('event-car').textContent = (oneCar ? car.car_model_name : text('Все машины класса GT3', 'All GT3 cars')) || '—';
  const picture = $('event-car-image');
  picture.hidden = !oneCar || car.car_model_id == null;
  if (!picture.hidden) picture.src = carImage(car.car_model_id);
  $('event-facts').textContent = [
    `${session.race_duration_minutes ?? race.race_duration_minutes ?? '—'} ${text('мин', 'min')}`,
    `SA ${server.safety_rating_requirement ?? '—'}`, `SR ${hourlySrRequirement(race)}`,
    `${rules.mandatory_pitstop_count ?? rules.mandatory_pit_stop_count ?? '—'} PIT`,
  ].join(' · ');

  if (isTeamRace(race)) {
    $('participants').textContent = text('Одна команда — одна машина · админы допущены', 'One team — one car · admins welcome');
    $('participation-note').textContent = text('Регистрация и подтверждения закрываются за 10 минут до открытия сервера.', 'Entries and confirmations close 10 minutes before server opening.');
    button.textContent = teamEntryLabel(race, language);
    button.disabled = false;
    button.classList.remove('participation-active');
  } else {
    const failed = votes.error ? `<strong class="v2-error">${text('Не удалось обновить участие. Попробуй ещё раз.', 'Could not update participation. Try again.')}</strong> ` : '';
    $('participants').textContent = text('Участники: ', 'Participants: ') + number(votes.count);
    $('participation-note').innerHTML = failed + privacy(race);
    button.textContent = votes.pending ? text('Сохраняем…', 'Saving…')
      : votes.voted ? text('Ты в списке · отменить', 'You are registered · cancel') : text('Я хочу поехать!', 'I want to race!');
    button.disabled = Boolean(votes.pending || voteDisabled);
    button.classList.toggle('participation-active', votes.voted);
  }
  const photo = resolveTrackBackgroundFile(race.track_code);
  panel.style.setProperty('--event-image', photo ? `url('${trackScenes.cover(race, photo)}')` : 'none');
  drawClock();
  presentation.refreshEntry();
}

const twoDigits = value => String(value).padStart(2, '0');
function drawClock() {
  const {announcement: race, targetMs: start} = siteState();
  refreshTeamRaceLinks(document, language);
  if (isTeamRace(race)) $('race-vote').textContent = teamEntryLabel(race, language);
  const seconds = start ? Math.max(0, Math.floor((start - Date.now()) / 1000)) : 0, days = Math.floor(seconds / 86400);
  $('race-countdown').textContent = !start ? '' : (days ? days + text('д ', 'd ') : '')
    + [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60].map(twoDigits).join(':');
}

export function mountNextRace() {
  document.querySelector('.event-grid').before(oneShot, spotlight);
  void import('../one-shot-teaser.js').then(({mountOneShotTeaser}) => mountOneShotTeaser(oneShot));
  $('multiplier').after(eloBadge);
  eloBadge.hidden = true;
  $('participation-note').innerHTML = privacy();
  $('race-vote').disabled = true;
  $('race-vote').onclick = () => {
    const race = siteState().announcement;
    if (isTeamRace(race)) location.assign(teamRaceUrl(race, language));
    else void toggleVote();
  };
  subscribe(({announcement, votes, voteDisabled}) => changed('event', [announcement, votes, voteDisabled], draw));
  setInterval(() => { if (!document.hidden) drawClock(); }, 1000);
}
