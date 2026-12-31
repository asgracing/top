// The red LIVE link in the heading of a server window. It leads to the closed live broadcast of this server.
// The right to watch is known only to the broadcast service, so the site asks it and shows nothing on a refusal.
import {AUTH} from '../../data/addresses.js';
import {notLoaded} from '../../shared/not-loaded.js';

const BASE = AUTH + 'asg-live/';
// The window is drawn again every second: after a failure the service is asked no more than once a minute.
const RETRY_MS = 60_000;
let asked = {viewer: null, until: 0, answer: null};

/** A definite answer holds until another pilot signs in or the page is reloaded. */
export function canWatchLive(viewer, now = Date.now()) {
  if (!viewer) return Promise.resolve(false);
  if (asked.viewer === viewer && now < asked.until) return asked.answer;
  const request = {viewer, until: Infinity};
  request.answer = fetch(BASE + 'access', {credentials: 'include', cache: 'no-store'}).then(({status}) => {
    if (status !== 204 && status !== 403) request.until = now + RETRY_MS;
    return status === 204;
  }).catch(error => {
    request.until = now + RETRY_MS;
    return notLoaded('right to watch LIVE', false)(error);
  });
  asked = request;
  return request.answer;
}

/**
 * server: key of a running server, or null when the window has nothing to broadcast.
 * The link stands beside the title, not inside it: the window compares the title with its text.
 */
export async function showLiveLink(dialog, server, viewer, label) {
  dialog.dataset.liveServer = server || '';
  let link = dialog.querySelector('.server-live-link');
  if (!server || !viewer) { link?.remove(); return; }
  const allowed = await canWatchLive(viewer);
  // While the service was answering, another window could have been opened.
  if (dialog.dataset.liveServer !== server) return;
  link = dialog.querySelector('.server-live-link');
  if (!allowed) { link?.remove(); return; }
  if (!link) {
    link = document.createElement('a');
    Object.assign(link, {className: 'server-live-link', target: '_blank', rel: 'noopener', textContent: 'LIVE'});
    dialog.querySelector('.modal-close').before(link);
  }
  link.href = BASE + '?server=' + encodeURIComponent(server);
  link.title = label;
}
