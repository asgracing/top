// How the SR of a pilot changed in one race: laps, distance, contacts, penalties, appeals.
import {notLoaded} from '../../shared/not-loaded.js';
import {escapeHtml, hundredths, lapTime, tr} from '../../ui/format.js';
import {pilotName} from '../../data/sport/state.js';
import {isDriverId, isRaceId} from '../../data/sport/api.js';
import {addRecordingButton, secondsBefore} from '../race-tools/recordings.js';
import {appealRequest} from './appeal-api.js';
import {openAppealForm} from './appeal-form.js';

const signed = value => {
  const rounded = Number(value.toFixed(2));
  return `<b class="${rounded < 0 ? 'stage-neg' : rounded > 0 ? 'stage-pos' : ''}">${rounded > 0 ? '+' : ''}${rounded.toFixed(2)}</b>`;
};
const line = (name, value) => `<div class="stage-line"><span>${name}</span>${signed(value)}</div>`;

const contactKinds = () => ['', tr('Одиночный удар', 'Single impact'), tr('Парный контакт', 'Pair contact'), tr('Групповой контакт', 'Group contact')];
const penaltyReasons = () => ({Cutting: tr('срезка', 'cutting'), PitSpeeding: tr('скорость на пит-лейне', 'pit speeding'), None: ''});

function carName(car, pilot) {
  return '#' + escapeHtml(car.raceNumber ?? '—') + ' ' + car.driverIds.map(id => id === pilot ? escapeHtml(pilotName(id))
    : `<span data-contact-car="${escapeHtml(car.carId)}" data-contact-name="${escapeHtml(id)}">${escapeHtml(pilotName(id))}</span>`).join(' / ');
}

function chargeMarkup(charge, {incidents, contacts, pilot, car}) {
  const incident = incidents.find(item => item.incidentId === charge.incidentId), cars = incident?.cars || [];
  const own = cars.find(item => item.driverIds.includes(pilot)) || cars.find(item => item.carId === car);
  const title = incident
    ? (charge.kind === 'OneSide' ? tr('Односторонний контакт', 'One-sided contact') : contactKinds()[incident.kind]) + ' · ' + lapTime(incident.raceElapsedMs)
    : ['ACC', escapeHtml(charge.type), escapeHtml(penaltyReasons()[charge.reason] ?? charge.reason)].filter(Boolean).join(' · ');
  const appeal = contacts.includes(charge) && charge.incidentId != null
    ? `<button type="button" data-kind="contacts" data-dispute="${escapeHtml(charge.incidentId)}">${tr('Апелляция', 'Appeal')}</button>` : '';
  return `<article class="stage-charge"${charge.incidentId != null ? ` data-episode="${escapeHtml(charge.incidentId)}"` : ''}><div><strong>${tr('Круг ', 'Lap ')}${escapeHtml(own?.lapNumber ?? charge.lapNumber ?? '—')} · ${title}</strong>`
    + `<small>${cars.length ? cars.map(item => carName(item, pilot)).join(' · ') : escapeHtml(pilotName(pilot))}</small></div>${signed(charge.sr)}${appeal}</article>`;
}

function breakdownMarkup({pilot: result, leader, incidents}, charges, {pilot, car, before, after}) {
  const contacts = result.contacts.reduce((sum, contact) => sum + (contact.sr || 0), 0), change = after - before;
  return line(tr('Чистые круги', 'Valid laps') + ` ${result.validLaps} / ${leader}` + tr(' у лидера · красных ', ' leader laps · invalid ') + result.invalidLaps, result.cleanDrivingSr)
    + line(tr('Бонус за дистанцию', 'Distance bonus'), result.contactAllowanceSr)
    + line(tr('Контакты', 'Contacts'), contacts)
    + line(tr('Штрафы ACC', 'ACC penalties'), result.accPenaltySr)
    + line(tr('Сумма до ограничений и округления', 'Before limits and rounding'), result.cleanDrivingSr + result.contactAllowanceSr + contacts + result.accPenaltySr)
    + (result.appealAdjustment != null ? line(tr('Решение по апелляции', 'Appeal adjustment'), result.appealAdjustment) : '')
    + (Math.abs(result.delta - change) > 1e-5 ? line(tr('До ограничения шкалой', 'Before rating limits'), result.delta) : '')
    + line(tr('Изменение SR', 'SR change') + (result.hourlyMultiplier > 1 && result.delta > 0 ? ' ×' + result.hourlyMultiplier : ''), change)
    + `<small>${tr('Эпизоды округлены до сотых. Итог рассчитан до округления отдельных эпизодов.', 'Episodes are rounded to hundredths. The total uses unrounded values.')}</small>`
    + `<h4>${tr('Списания по эпизодам', 'Deductions by incident')} · ${charges.length}</h4>`
    + charges.map(charge => chargeMarkup(charge, {incidents, contacts: result.contacts, pilot, car})).join('');
}

// Names of the other pilots of the contacts: the page knows only those it has already shown.
async function nameOthers(box, sha) {
  const places = [...box.querySelectorAll('[data-contact-name]')];
  if (!places.length) return;
  const response = await fetch('/v3/api/race/' + sha, {credentials: 'omit', signal: AbortSignal.timeout(8000)});
  const rows = response.ok ? await response.json() : [];
  for (const place of places) {
    const row = rows.find(item => item.pilot === place.dataset.contactName && String(item.car) === place.dataset.contactCar);
    if (row?.driver) place.textContent = row.driver;
  }
}

function addRecordings(box, sha, pilot, charges, incidents) {
  const lines = box.querySelectorAll('.stage-charge');
  charges.forEach((charge, i) => {
    const ms = incidents.find(item => item.incidentId === charge.incidentId)?.raceElapsedMs;
    // A penalty without a time has no exact place in the recording.
    if (charge.incidentId != null && ms != null) addRecordingButton(lines[i].firstElementChild, sha, {driver: pilot, t: secondsBefore(ms)});
  });
}

const two = value => Number(value).toFixed(2), withSign = value => (value > 0 ? '+' : '') + two(value ?? 0);
const penaltyNames = () => ({TP5: tr('+5 секунд ко времени гонки', '+5 seconds to the race time'), TP15: tr('+15 секунд ко времени гонки', '+15 seconds to the race time'),
  DT: tr('проезд по пит-лейну', 'drive-through'), SG10: tr('стоп 10 секунд', '10-second stop'), SG20: tr('стоп 20 секунд', '20-second stop'),
  SG30: tr('стоп 30 секунд', '30-second stop'), DSQ: tr('дисквалификация', 'disqualification')});

/** Decisions the judges have given in LIVE or in the recording: only those about this pilot, with the text to show. */
export function decisionsFor(pilot, incidents, decisions) {
  return (decisions || []).flatMap(decision => {
    const incident = incidents.find(item => item.incidentId === decision.item);
    const involved = decision.drivers?.includes(pilot) || decision.pilots?.includes(pilot)
      || incident?.cars.some(car => car.driverIds.includes(pilot));
    if (!involved) return [];
    const verdict = decision.penalty
      ? tr('Штраф ', 'Penalty for ') + '#' + decision.car + ' · ' + (penaltyNames()[decision.penalty] ?? decision.penalty)
        + (decision.clash ? tr(' · за столкновение', ' · causing a collision') : '')
      : tr('Гоночный инцидент, без штрафа', 'Racing incident, no penalty');
    return [{item: decision.item, at: decision.at, pilots: decision.pilots || [],
      head: tr('Решение судьи · инцидент №', 'Judge decision · incident #') + decision.number, verdict, text: decision.text || ''}];
  });
}

function showDecisions(box, pilot, incidents, decisions) {
  for (const decision of decisionsFor(pilot, incidents, decisions)) {
    let place = decision.item && box.querySelector(`[data-episode="${decision.item}"]`);
    if (!place) {
      // The pilot has no deduction of his own in this episode.
      place = document.createElement('article');
      place.className = 'stage-charge';
      const about = document.createElement('div'), title = document.createElement('strong');
      title.textContent = tr('Эпизод · ', 'Incident · ') + lapTime(decision.at);
      about.append(title);
      place.append(about);
      if (decision.item && decision.pilots.includes(pilot)) {
        const button = document.createElement('button');
        Object.assign(button, {type: 'button', textContent: tr('Апелляция', 'Appeal')});
        Object.assign(button.dataset, {kind: 'contacts', dispute: decision.item});
        place.append(button);
      }
      box.append(place);
    }
    const note = document.createElement('p'), head = document.createElement('strong');
    note.className = 'stage-verdict';
    head.textContent = decision.head;
    note.append(head, document.createElement('br'), decision.verdict);
    if (decision.text) note.append(document.createElement('br'), '«' + decision.text + '»');
    place.append(note);
  }
}

// Only final outcomes are public. The original costs stay visible.
async function showOutcomes(box, sha, pilot, incidents) {
  const {items, decisions} = await appealRequest({action: 'public', race: sha});
  showDecisions(box, pilot, incidents, decisions);
  for (const outcome of items) {
    const part = /^[a-f0-9]{64}$/.test(outcome.item) && outcome.changes[pilot];
    if (!part) continue;
    const button = box.querySelector(`[data-dispute="${outcome.item}"]`), place = button?.closest('article') || box;
    const cleared = outcome.pilot === pilot;
    if (cleared && button) {
      button.remove();
      place.querySelector(':scope > b')?.classList.add('stage-cleared');
    }
    const note = document.createElement('p');
    if (outcome.bare) {
      note.textContent = tr('Штраф судьи в игре не снимает SR', 'A penalty given by a judge costs no SR')
        + ' · ' + tr('Изменение SR ', 'SR change ') + withSign(outcome.actual[pilot]);
      box.append(note);
      continue;
    }
    note.textContent = (cleared ? tr('Снято судьёй', 'Removed by judge') : tr('Перераспределение по решению судьи', 'Redistributed after review'))
      + ' · ' + tr('Списание за эпизод ', 'Incident deduction ') + two(part.tariff) + ' SR · ' + tr('Изменение SR ', 'SR change ') + withSign(outcome.actual[pilot]);
    place.append(note);
  }
}

let opened = 0;
/**
 * Returns the markup at once and fills it when the answer arrives.
 * raceId: hist_…; race: public_id, track, car; before and after: SR around the race.
 */
export function srBreakdown({raceId, race, before = race.old_sr ?? race.safety_rating_before, after = race.new_sr ?? race.safety_rating_after}) {
  const id = 'stage-decision-' + ++opened, sha = raceId.slice(5), pilot = race.public_id;
  fetch(`/v3/live/sr/${encodeURIComponent(sha)}/${encodeURIComponent(pilot)}`).then(async response => {
    if (!response.ok) throw Error('SR breakdown unavailable');
    const answer = await response.json(), box = document.getElementById(id);
    if (!box) return;
    if (answer.pilot.status === 'belowMinimum') {
      box.innerHTML = '<p>' + tr('Пройдено меньше половины дистанции лидера. В этой гонке действует минимум 50%, поэтому SR не меняется.',
        'Less than half the leader distance completed. This race requires 50%, so SR is unchanged.') + '</p>';
      return;
    }
    const charges = [...answer.pilot.contacts, ...answer.pilot.accPenalties].filter(charge => charge.sr < 0);
    box.innerHTML = breakdownMarkup(answer, charges, {pilot, car: race.car, before, after});
    box.onclick = event => {
      const button = event.target.closest('[data-dispute]');
      if (button) openAppealForm(button, {race: sha, pilot, item: button.dataset.dispute, kind: button.dataset.kind});
    };
    nameOthers(box, sha).catch(notLoaded('names in the incidents'));
    addRecordings(box, sha, pilot, charges, answer.incidents);
    showOutcomes(box, sha, pilot, answer.incidents).catch(notLoaded('decisions of the judges'));
  }).catch(() => {
    const box = document.getElementById(id);
    if (box) box.textContent = tr('Подробности расчёта недоступны', 'Breakdown unavailable');
  });
  return `<h3>SRv5 1.3 · ${escapeHtml(race.track)} · ${hundredths(before)} → ${hundredths(after)}</h3><div id="${id}">${tr('Загрузка…', 'Loading…')}</div>`;
}

/** The button "SR details" in a protocol, for pilots whose SR was counted. */
export function srButton(row) {
  if (!isRaceId(row.race_id) || !isDriverId(row.public_id)
    || !Number.isFinite(row.safety_rating_before) || !Number.isFinite(row.safety_rating_after)) return '';
  const entry = {raceId: row.race_id, before: row.safety_rating_before, after: row.safety_rating_after,
    race: {public_id: row.public_id, track: row.track, car: row.car, driver: row.driver}};
  return `<button type="button" class="sr-episode-open" aria-haspopup="dialog" title="${tr('Списания и подача апелляции за контакт', 'Deductions and contact appeals')}"`
    + ` data-sr-entry="${escapeHtml(JSON.stringify(entry))}">${tr('Разбор SR', 'SR details')}</button>`;
}
function openBreakdown(button) {
  const info = JSON.parse(button.dataset.srEntry);
  if (!isRaceId(info.raceId) || !isDriverId(info.race.public_id)) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'sr-breakdown';
  dialog.setAttribute('aria-label', button.textContent);
  dialog.innerHTML = `<header><strong>${escapeHtml(info.race.driver || info.race.public_id)}</strong><button class="sr-episode-open-close button">${tr('Закрыть', 'Close')}</button></header><p>${tr(
    'Обжаловать можно своё списание за контакт. Выберите эпизод, опишите его и приложите ссылку на видео. Срок подачи — 7 суток с первой публикации.',
    'Appeal your own contact deduction within 7 days of first publication. Choose an incident, describe it and link your video.')}</p><div></div>`;
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclose = () => { dialog.remove(); button.focus(); };
  document.body.append(dialog);
  dialog.showModal();
  dialog.lastElementChild.innerHTML = srBreakdown(info);
}
// Lines of a protocol are clickable, so the button takes its click before them.
if (typeof document !== 'undefined') document.addEventListener('click', event => {
  const button = event.target.closest?.('button.sr-episode-open');
  if (!button) return;
  event.stopPropagation();
  openBreakdown(button);
}, true);
