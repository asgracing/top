// Every name the pilot raced under, as a list next to the name in the profile.
// The list is a popover: the header of the profile clips its content for the effects, and only the top layer is free of that.
import {notLoaded} from '../../shared/not-loaded.js';
import {escapeHtml, isEnglish, tr} from '../../ui/format.js';

const date = day => day.split('-').reverse().join('.');
function races(count) {
  if (isEnglish()) return count + (count === 1 ? ' race' : ' races');
  const one = count % 10, tens = count % 100;
  return count + ' ' + (one === 1 && tens !== 11 ? 'гонка' : one >= 2 && one <= 4 && (tens < 10 || tens >= 20) ? 'гонки' : 'гонок');
}

// Keeps the list at the button and inside the window: below it, or above when there is more room there.
function place(button, list) {
  const at = button.getBoundingClientRect(), gap = 6, edge = 8;
  const below = innerHeight - at.bottom - gap - edge, above = at.top - gap - edge;
  list.style.maxHeight = '';
  const up = list.offsetHeight > below && above > below;
  list.style.maxHeight = Math.max(80, up ? above : below) + 'px';
  list.style.left = Math.max(edge, Math.min(at.left, document.documentElement.clientWidth - list.offsetWidth - edge)) + 'px';
  list.style.top = (up ? at.top - gap - list.offsetHeight : at.bottom + gap) + 'px';
}

function addList(heading, names) {
  const box = document.createElement('span'), title = tr('Прежние имена', 'Previous names');
  box.className = 'asg-names';
  box.innerHTML = `<button type="button" popovertarget="asg-names-list" aria-expanded="false" aria-label="${title}" title="${title}">▾ ${names.length}</button>`
    + `<ul id="asg-names-list" popover><li class="asg-names-title">${tr('Выступал как', 'Raced as')}</li>${names.map(name =>
      `<li><b>${escapeHtml(name.name)}</b><span>${name.first === name.last ? date(name.first) : date(name.first) + ' — ' + date(name.last)} · ${races(name.races)}</span></li>`).join('')}</ul>`;
  const [button, list] = box.children;
  const follow = event => { if (event.target !== list) place(button, list); };
  // The toggle event comes after the list is shown, so it stays invisible until it has its place.
  list.addEventListener('beforetoggle', event => { if (event.newState === 'open') list.style.visibility = 'hidden'; });
  list.addEventListener('toggle', event => {
    const open = event.newState === 'open', listen = open ? addEventListener : removeEventListener;
    button.setAttribute('aria-expanded', String(open));
    listen('scroll', follow, true);
    listen('resize', follow);
    if (open) place(button, list);
    list.style.visibility = '';
  });
  heading.append(box);
}

const reads = new Map();
/** Called after every drawing of the profile; the names are read once. */
export async function showPreviousNames(id) {
  if (!reads.has(id)) reads.set(id, fetch('/v3/api/names/' + id, {credentials: 'omit', signal: AbortSignal.timeout(5000)})
    .then(response => response.ok ? response.json() : null).then(answer => answer?.names || []).catch(notLoaded('previous names', [])));
  const names = await reads.get(id), heading = document.querySelector('.profile-heading h1');
  if (names.length > 1 && heading && !heading.querySelector('.asg-names')) addList(heading, names);
}
