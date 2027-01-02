// The nearest event «Один шанс» outside its own section: a banner on the home page, a line in «Гонки дня».
import {loadEvents, loadEntries} from '../src/data/one-shot.js';
import {eventStage, nextEvent, timeLeft} from '../src/features/one-shot/event-model.js';
import {notLoaded} from '../src/shared/not-loaded.js';
import {eventCover, eventHref, eventWhen, markedName, minutes} from './one-shot-parts.js';
import {esc, text} from './page-tools.js';

function banner(event) {
  const live = eventStage(event, Date.now()) === 'live';
  return `<section class="one-shot-banner" data-theme="${event.theme}" aria-label="${text('Ближайший ивент', 'Next event')}">
    <img src="${esc(eventCover(event))}" alt="" decoding="async">
    <div class="one-shot-mark"><b>${text('ОДИН ШАНС', 'ONE SHOT')}</b><span>${text('Одна гонка. Второй такой не будет', 'One race. It will not be repeated')}</span></div>
    <strong>${markedName(event)}</strong><p>${eventWhen(event)} · ${minutes(event.raceMinutes)} <span data-seats></span></p>
    <div class="one-shot-banner-side"><span data-phase></span><b data-one-shot-clock></b>
      <a href="${eventHref(event)}">${live ? text('Открыть ивент', 'Open the event') : text('Условия и запись', 'Details and sign-up')}</a></div>
  </section>`;
}
const line = event => `<section class="one-shot-line" data-theme="${event.theme}"><b>${text('Один шанс', 'One Shot')}</b>
  <span>«${esc(event.name[text('ru', 'en')])}» · ${eventWhen(event)} · ${esc(event.race.track_name)}</span><a href="${eventHref(event)}">${text('Открыть ивент', 'Open the event')} ↗</a></section>`;

/** place: an empty element. It stays hidden while there is no event ahead or the list is unavailable. */
export async function mountOneShotTeaser(place, {compact = false} = {}) {
  place.hidden = true;
  const event = nextEvent(await loadEvents().catch(notLoaded('one-off events')) || [], Date.now());
  if (!event) return;
  place.innerHTML = compact ? line(event) : banner(event);
  place.hidden = false;
  const clock = place.querySelector('[data-one-shot-clock]');
  if (!clock) return;
  const link = place.querySelector('a');
  const seats = place.querySelector('[data-seats]');
  if (event.entry.byList) {
    loadEntries(event).then(list => {
      seats.textContent = text(' · Пилоты ', ' · Drivers ') + list.taken + '/' + list.places;
      if (list.me.place || list.me.queue) {
        seats.classList.add('is-mine');
        seats.textContent += list.me.place ? text(' · ✓ Ты записан', ' · ✓ Signed up') : text(' · Очередь +', ' · Queue +') + list.me.queue;
        link.textContent = text('К событию', 'View event');
      }
    }).catch(notLoaded('entries'));
  }
  const phase = place.querySelector('[data-phase]');
  const draw = () => {
    const now = Date.now();
    const racing = now >= event.greenAt;
    const qualifying = event.qualifying && now < event.startsAt;
    const label = racing ? text('До финиша', 'To finish') : qualifying ? text('До квалификации', 'To qualifying') : text('До старта', 'To start');
    if (phase.textContent !== label) phase.textContent = label;
    const {days, clock: rest} = timeLeft(racing ? event.finishAt : qualifying ? event.startsAt : event.greenAt, now);
    clock.textContent = (days ? days + text(' д ', ' d ') : '') + rest;
  };
  draw();
  setInterval(() => { if (!document.hidden) draw(); }, 1000);
}
