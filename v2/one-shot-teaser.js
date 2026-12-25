// The nearest event «Один шанс» outside its own section: a banner on the home page, a line in «Гонки дня».
import {loadEvents} from '../src/data/one-shot.js';
import {eventStage, nextEvent, timeLeft} from '../src/features/one-shot/event-model.js';
import {notLoaded} from '../src/shared/not-loaded.js';
import {eventCover, eventHref, eventWhen, markedName, minutes} from './one-shot-parts.js';
import {esc, text} from './page-tools.js';

function banner(event) {
  const live = eventStage(event, Date.now()) === 'live';
  return `<section class="one-shot-banner" data-theme="${event.theme}" aria-label="${text('Ближайший ивент', 'Next event')}">
    <img src="${esc(eventCover(event))}" alt="" decoding="async">
    <div class="one-shot-mark"><b>${text('ОДИН ШАНС', 'ONE SHOT')}</b><span>${text('Одна гонка. Второй такой не будет', 'One race. It will not be repeated')}</span></div>
    <div><strong>${markedName(event)}</strong><p>${eventWhen(event)} · ${esc(event.race.track_name)} · ${minutes(event.raceMinutes)}</p></div>
    <div class="one-shot-banner-side"><span>${live ? text('Идёт гонка', 'Racing now') : text('До старта', 'Starts in')}</span><b data-one-shot-clock></b>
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
  const draw = () => {
    const now = Date.now(), {days, clock: rest} = timeLeft(eventStage(event, now) === 'live' ? event.finishAt : event.startsAt, now);
    clock.textContent = (days ? days + text(' д ', ' d ') : '') + rest;
  };
  draw();
  setInterval(() => { if (!document.hidden) draw(); }, 1000);
}
