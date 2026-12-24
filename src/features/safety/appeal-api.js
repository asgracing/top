// Requests about SR appeals. Outcomes are public, everything else needs the signed-in pilot.
import {tr} from '../../ui/format.js';

export const AUTH = 'https://auth.asgracing.ru';
const ENDPOINT = AUTH + '/v1/sport/appeals';
const errors = {
  stale: () => tr('Дело изменилось. Обновите список.', 'The case changed. Refresh the list.'),
  wait_24h: () => tr('Срок ответа ещё не истёк.', 'The reply window is still open.'),
  invalid_recipient: () => tr('Выберите участника этой гонки.', 'Choose a driver in this race.'),
  judge_conflict: () => tr('Участник эпизода не может судить дело.', 'A participant cannot judge this case.'),
  race_busy: () => tr('Дождитесь публикации предыдущего решения.', 'Wait for the previous decision to be published.'),
  invalid_request: () => tr('Проверьте комментарий и ссылку HTTPS.', 'Check the comment and HTTPS link.'),
};

export const readMe = () => fetch(AUTH + '/v1/me', {credentials: 'include', cache: 'no-store'}).then(response => response.json());

/** token: the CSRF token of the visitor; without it the request goes out without cookies. */
export async function appealRequest(data, token) {
  const response = await fetch(ENDPOINT, {
    method: 'POST', cache: 'no-store', credentials: token ? 'include' : 'omit',
    headers: {'Content-Type': 'application/json', ...(token && {'X-CSRF-Token': token})}, body: JSON.stringify(data),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(Error(errors[body.error]?.()
    || tr('Действие недоступно. Обновите страницу и проверьте права.', 'Unavailable. Refresh and check your permissions.')),
  {status: response.status, code: body.error});
  return body;
}

export const appealsPage = query => (location.pathname.startsWith('/en/') ? '/en' : '') + '/moderation/?tab=sr' + (query || '');
