// The form of an SR appeal: opened from a deduction in the breakdown of a race.
import {escapeHtml, tr} from '../../ui/format.js';
import {appealRequest, appealsPage, readMe} from './appeal-api.js';

const problems = {
  appeal_window_closed: () => tr('Срок подачи апелляции истёк. На подачу даётся 7 суток с первой публикации.',
    'The 7-day appeal window from first publication has closed.'),
  publication_unknown: () => tr('Дата первой публикации пока не подтверждена. Повторите позже.',
    'First publication time is unavailable. Try again later.'),
};
const conflict = () => tr('Проверьте актуальность списания и статус дела.', 'Check the current deduction and case status.');

function formMarkup(episode, drivers) {
  return `<form>
    <h3 id="appeal-title">${tr('Апелляция по SR', 'SR appeal')}</h3>
    <div class="stage-incident"><strong>${escapeHtml(episode)}</strong><span>${escapeHtml(drivers)}</span></div>
    <p>${tr(
    'Объясните, почему оспариваете списание. Участники получат 24 часа на ответ. Затем судья примет решение.',
    'Explain why you are appealing this deduction. Participants have 24 hours to reply before a judge can rule.')}</p>
    <label>${tr('Описание', 'Description')}<textarea required maxlength="500" rows="4"></textarea></label>
    <div>
      <label>${tr('Ссылка на видео (необязательно)', 'Video URL (optional)')}<input aria-describedby="video-guide" type="url" placeholder="https://" maxlength="2048" pattern="https://.+" /></label>
      <small id="video-guide">${tr(
        'Откройте судьям просмотр по ссылке без запроса доступа. Покажите имена участников, номер круга и эпизод с нескольких секунд до контакта и до его последствий.',
        'Allow stewards to watch via the link without requesting access. Show participant names, lap number, the lead-up and aftermath.')}</small>
    </div>
    <p role="alert"></p>
    <div class="stage-actions">
      <button type="button" class="button">${tr('Отмена', 'Cancel')}</button>
      <button type="submit" class="button primary">${tr('Подать апелляцию', 'File appeal')}</button>
    </div>
  </form>`;
}

function showAccepted(button, id) {
  button.textContent = tr('Принято №', 'Filed #') + id.slice(0, 8);
  button.disabled = true;
  if (!/^[a-f0-9]{32}$/.test(id)) return;
  const note = document.createElement('p'), link = document.createElement('a');
  note.setAttribute('role', 'status');
  note.textContent = tr('Апелляция сохранена. Ответы участников и решение появятся в деле. ', 'Appeal saved. Replies and the decision will appear in your case. ');
  link.href = appealsPage('&view=mine&srCase=' + id);
  link.textContent = tr('Открыть моё дело', 'Open my case');
  link.style.color = '#98dcff';
  note.append(link);
  button.closest('article').after(note);
}

/** button: the pressed button of the deduction; charge: race (sha), pilot, item, kind. */
export function openAppealForm(button, {race, pilot, item, kind}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'stage-form';
  dialog.setAttribute('aria-labelledby', 'appeal-title');
  // The recording link is a separate action, not part of the incident.
  const charge = button.closest('.stage-charge');
  dialog.innerHTML = formMarkup(charge.querySelector('strong').textContent, charge.querySelector('small').textContent);
  const [text, video, alert, submit] = ['textarea', 'input', '[role=alert]', '[type=submit]'].map(selector => dialog.querySelector(selector));
  dialog.querySelector('[type=button]').onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const description = text.value.trim();
    if (!description) return text.focus();
    submit.disabled = true;
    try {
      const me = await readMe();
      if (!me.authenticated || !me.linked || !me.csrf_token || me.driver?.public_id !== pilot) {
        alert.textContent = tr('Войдите через Steam как участник этого эпизода.', 'Sign in as this driver via Steam.');
        submit.disabled = false;
        return;
      }
      const {id} = await appealRequest({race, pilot, item, kind, description, videoUrl: video.value.trim()}, me.csrf_token);
      dialog.close();
      showAccepted(button, id);
    } catch (error) {
      alert.textContent = error.status === 409 ? (problems[error.code] || conflict)()
        : tr('Не удалось сохранить. Попробуйте ещё раз.', 'Failed to save. Please retry.');
      // After the deadline there is nothing to repeat.
      submit.disabled = error.code === 'appeal_window_closed';
    }
  };
  document.body.append(dialog);
  dialog.showModal();
}
