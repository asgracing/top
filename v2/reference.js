// Windows with explanations: rules, Elo, Safety Rating and the video about the track.
import {showDialog} from './dialog.js';
import {$, esc, label, language, text} from './page-tools.js';

const isOpen = kind => $('modal').open && $('modal').dataset.kind === kind;
const waiting = text('Загружаем…', 'Loading…');
const failed = text('Не удалось загрузить. Закройте окно и попробуйте ещё раз.', 'Could not load. Close this window and try again.');

const titles = {rules: label('rules'), elo: label('elo'), safety: 'Safety Rating · SRv5 1.3'};
export const isReference = key => key in titles;

export async function showReference(key, trigger) {
  const body = $('modal-body');
  showDialog(titles[key], `<p role="status">${waiting}</p>`, trigger);
  $('modal').dataset.kind = key;
  $('modal-eyebrow').textContent = 'ASG RACING / ' + key.toUpperCase();
  try {
    // The visitor may have closed the window or opened another one meanwhile.
    if (key === 'rules') {
      const {mountRules} = await import('../src/features/rules/rules-view.js');
      if (isOpen(key)) mountRules(body, language, trigger ? trigger.hash : location.hash);
    } else {
      const {eloGuide, safetyGuide} = await import('../src/features/safety/rating-guides.js');
      if (isOpen(key)) body.innerHTML = (key === 'elo' ? eloGuide : safetyGuide)(language);
    }
  } catch {
    if (isOpen(key)) body.textContent = failed;
  }
}

export function showTrackGuide(trigger) {
  const setup = 'https://drive.google.com/file/d/1tjLFpV_S9BeoEwFO7Bu_M3OssmFsJdtL/view', video = 'https://www.youtube.com/watch?v=YiEx7unBh34';
  const link = (address, name) => `<a class="button" href="${address}" target="_blank" rel="noopener noreferrer">${name} ↗</a>`;
  showDialog(label('announce1'), `<div class="track-guide-video"><iframe src="https://www.youtube.com/embed/YiEx7unBh34?rel=0" title="${esc(label('announce1'))}"`
    + ' allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>'
    + `<div class="track-guide-links">${link(setup, text('Сетап', 'Setup'))}${link(video, text('Смотреть на YouTube', 'Watch on YouTube'))}</div>`, trigger);
  $('modal').dataset.kind = 'track-guide';
}
