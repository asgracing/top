// Windows of a pilot, a rating, a server and a race. Their code is large and comes when one of them is needed.
import {notLoaded} from '../src/shared/not-loaded.js';
import {siteState} from '../src/data/site-state.js';
import {showDialog} from './dialog.js';
import {$, car, date, driverHref, esc, label, number, pageHref, privacy, rating, text} from './page-tools.js';
import {serverAdmission} from './server-admission.js';

let loading = null, loaded = null;
function load() {
  return loading ||= import('./presentation.js').then(({createPresentation}) => loaded = createPresentation({
    $, getModel: siteState, esc, text, label, date, number, rating, car, driverHref, classic: pageHref,
    privacy, serverAdmission, showDialog,
  })).catch(error => { loading = null; throw error; });
}
const open = name => async (...details) => {
  if (loaded) return loaded[name](...details);
  try { await load(); }
  catch (error) {
    console.error('Window is unavailable', error);
    showDialog(text('Не удалось открыть', 'Could not open'), `<p>${text('Проверьте соединение и попробуйте ещё раз.', 'Check the connection and try again.')}</p>`);
    return;
  }
  loaded[name](...details);
};
// A window that has never been opened has nothing to refresh.
const refresh = name => () => loaded?.[name]();

export const presentation = {
  /** Resolves when the windows open without waiting. */
  ready: load,
  openDriver: open('openDriver'), openDriverDay: open('openDriverDay'), openRating: open('openRating'),
  openEvent: open('openEvent'), openOnline: open('openOnline'), openServer: open('openServer'),
  refreshDriverDay: refresh('refreshDriverDay'), refreshEntry: refresh('refreshEntry'), refreshServer: refresh('refreshServer'),
};

// The code starts loading when the pointer comes to a button, so the window opens at once.
const openers = '[data-server],[data-rating],[data-rating-kind],[data-modal=event],[data-modal=online],[data-modal=servers],'
  + '#v2-day-driver,#v2-winner-name,#v2-search,#v2-rating-table tr[data-row],[data-page-event]';
function prepare(event) {
  if (!event.target.closest?.(openers)) return;
  for (const name of ['pointerover', 'focusin']) document.removeEventListener(name, prepare);
  void load().catch(notLoaded('windows'));
}
for (const name of ['pointerover', 'focusin']) document.addEventListener(name, prepare, {passive: true});
