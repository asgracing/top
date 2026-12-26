// The one window of the site. A window opened from another window returns to it when closed.
import {$} from './page-tools.js';
import {serverDialogTrigger} from './server-cards.js';

const modal = $('modal'), body = $('modal-body'), title = $('modal-title'), eyebrow = $('modal-eyebrow');
const reachable = 'a,button,[tabindex]';
/** Windows that wait under the open one. */
const frames = [];
let opener = null;

function setTrack(value) {
  if (value) modal.style.setProperty('--modal-track', value);
  else modal.style.removeProperty('--modal-track');
}

export function showDialog(heading, html, trigger) {
  if (!modal.open) opener = trigger || document.activeElement;
  modal.dataset.kind = '';
  setTrack('');
  title.textContent = heading;
  body.innerHTML = html;
  if (!modal.open) modal.showModal();
  $('site-shell').inert = true;
  modal.querySelector('button').focus();
}

/** Keeps the open window; the next one is shown over it. trigger: what was pressed in it. */
export function pushDialog(trigger) {
  if (!modal.open) return;
  frames.push({html: body.innerHTML, title: title.innerHTML, eyebrow: eyebrow.textContent, kind: modal.dataset.kind,
    track: modal.style.getPropertyValue('--modal-track'), scroll: body.scrollTop, focus: [...body.querySelectorAll(reachable)].indexOf(trigger)});
}

function closed() {
  $('site-shell').inert = false;
  // The list of servers is drawn again every few seconds, so the pressed card may be a new element.
  opener = serverDialogTrigger(opener);
  if (opener?.dataset?.modal === 'online' && !opener.isConnected) {
    const widget = $('activity-widget');
    const date = opener.dataset.widgetDate;
    opener = (date && widget?.querySelector('[data-widget-date="' + date + '"]:enabled')) || widget?.querySelector('.activity-open');
  }
  opener?.focus?.({preventScroll: true});
}

function closeDialog() {
  const frame = frames.pop();
  if (!frame) {
    modal.close();
    closed();
    return;
  }
  modal.dispatchEvent(new Event('v2-dialog-restore'));
  body.innerHTML = frame.html;
  title.innerHTML = frame.title;
  eyebrow.textContent = frame.eyebrow;
  modal.dataset.kind = frame.kind;
  setTrack(frame.track);
  body.scrollTop = frame.scroll;
  (body.querySelectorAll(reachable)[frame.focus] || modal.querySelector('.modal-close')).focus({preventScroll: true});
}

modal.addEventListener('close', () => {
  if (modal.open) return;
  // A video must not go on playing in a closed window.
  if (modal.dataset.kind === 'track-guide') body.replaceChildren();
  frames.length = 0;
  closed();
});
modal.addEventListener('cancel', event => { event.preventDefault(); closeDialog(); });
modal.addEventListener('click', event => { if (event.target === modal) closeDialog(); });
modal.querySelector('.modal-close').onclick = closeDialog;
