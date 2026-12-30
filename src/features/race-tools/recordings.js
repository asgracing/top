// Opens the recording of a race for a judge. The service answers only to judges and only for a saved race,
// so everybody else never sees the button.
import {notLoaded} from '../../shared/not-loaded.js';
import {tr} from '../../ui/format.js';
import {readMe} from '../safety/appeal-api.js';

const base = 'https://auth.asgracing.ru/v1/asg-replay/';
const known = new Map();
function hasRecording(sha) {
  if (!known.has(sha)) known.set(sha, fetch(base + 'has/' + sha, {credentials: 'include', cache: 'no-store'})
    .then(response => {
      if (response.status !== 204) known.delete(sha);
      return response.status === 204;
    }).catch(error => { known.delete(sha); return notLoaded('recording of the race', false)(error); }));
  return known.get(sha);
}

/** at: driver, and the second of the race (t) or the lap; without them the recording opens from the start. */
export async function addRecordingButton(place, race, at = {}, {text = tr('Открыть запись гонки', 'Open race recording'), className = 'button'} = {}) {
  const sha = String(race).replace(/^hist_/, '');
  if (!/^[a-f0-9]{64}$/.test(sha) || !await hasRecording(sha)) return;
  const query = new URLSearchParams({race: sha});
  for (const [name, value] of Object.entries(at)) if (value != null) query.set(name, value);
  const link = document.createElement('a');
  Object.assign(link, {href: base + '?' + query, target: '_blank', rel: 'noopener', className: className + ' race-replay-open',
    textContent: text});
  link.style.cssText = 'display:inline-block;width:auto';
  place.append(link);
  return link;
}

/**
 * The recording of a whole race in the heading of its window, beside the copy button.
 * A guest has no rights, so the service is not asked for him.
 */
export async function addRaceReplayButton(heading, race) {
  try {
    if (!(await readMe()).authenticated) return;
    await addRecordingButton(heading, race, {}, {text: tr('Запись повтора гонки', 'Race replay recording'), className: 'race-copy-link'});
  } catch (error) { notLoaded('button of the race recording')(error); }
}

/** The recording is opened five seconds before the moment. */
export const secondsBefore = ms => ms == null ? null : Math.max(0, ms / 1000 - 5).toFixed(1);

/** The lap in the text of a report: only a number that is clearly called a lap, anything else would be a guess. */
export function lapInText(text = '') {
  const lap = /(?:круг[а-я]*|lap)\s*(?:№|#|:)?\s*(\d{1,3})(?!\s*[:.]\s*\d)/i.exec(text)
    || /(?:^|\D)(\d{1,3})\s*(?:-?(?:й|ый|ой|м|ом|th|st|nd|rd))?\s*(?:круг|lap)/i.exec(text);
  return lap ? Number(lap[1]) : null;
}
