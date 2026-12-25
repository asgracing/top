// Subscriptions given by hand. Every grant lives on its own: the highest works, days are spent only while nothing else covers them.
import {formatMoscowDateTime} from '../../shared/time.js';

const BASE = '/v1/portal-ops/support-grants';
export const TITLES = {supporter: 'Supporter', vip: 'VIP', pro: 'PRO'};
const RANK = Object.keys(TITLES);
const TERMS = {7: ['7 дней', '7 days'], 30: ['Месяц', 'Month'], 90: ['3 месяца', '3 months'], date: ['До даты', 'Until a date'], endless: ['Бессрочно', 'No end']};

export function canManageSupportGrants(auth) {
  const permissions = auth?.permissions;
  return !!(auth?.authenticated && permissions?.portalManage &&
    (permissions.supportGrantsManage || permissions.supportManage));
}

/** What the administrator is about to do, before the button is pressed. "covered": this level or a higher one works now. */
export function grantForecast({paid, grants}, tier, term) {
  const high = level => RANK.indexOf(level) >= RANK.indexOf(tier);
  const cover = [...paid.tier && high(paid.tier) ? [{tier: paid.tier, ends_at: paid.ends_at}] : [], ...grants.filter(grant => grant.state === 'active' && high(grant.tier))];
  if (!cover.length) return {state: 'now'};
  const endless = cover.some(grant => !grant.ends_at);
  const until = endless ? null : cover.map(grant => grant.ends_at).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);
  // A date and an endless grant are not spent by days, so there is nothing to keep for later.
  return {state: Number(term) ? 'later' : 'beside', until, endless};
}

export const portalError = (error, text) => ({
  grant_changed: text('Пока страница была открыта, всё уже изменилось. Проверьте список.', 'Something changed while the page was open. Check the list.'),
  recent_auth_required: text('Повторите вход через Steam.', 'Sign in through Steam again.'),
  invalid_manual_grant_date: text('Проверьте дату окончания.', 'Check the end date.'),
  results_changed: text('Итоги ивента изменились. Проверьте список и повторите.', 'The results have changed. Check the list and repeat.'),
  results_not_official: text('Сначала утвердите итоги в Control Center.', 'Confirm the results in Control Center first.'),
})[error.message] || text('Ответ сервера не получен. Проверьте список перед повтором.', 'No answer from the server. Check the list before you repeat.');

export function mountSupportGrants({root, api, auth, text, confirmAction, onChange}) {
  const chips = (name, options, checked) => `<div class="grant-chips">${Object.entries(options).map(([value, title]) =>
    `<label><input type="radio" name="${name}" value="${value}"${value === checked ? ' checked' : ''}><span>${title}</span></label>`).join('')}</div>`;
  root.innerHTML = `<summary>${text('Выдать подписку вручную', 'Give a subscription by hand')}</summary>
    <form class="portal-support-member-controls" data-grant-search>
      <label class="control-field">${text('Имя или ID пилота', 'Driver name or ID')}
        <input name="q" type="search" required minlength="2" maxlength="100"></label>
      <button class="button" type="submit">${text('Найти', 'Find')}</button>
    </form>
    <p role="status"></p><ul class="project-support-list" data-grant-results></ul>
    <section class="grant-columns" data-grant-detail hidden>
      <form data-grant-form><fieldset class="portal-support-fieldset">
        <h3>${text('Новая выдача', 'New grant')}</h3>
        <b class="grant-label">${text('Уровень', 'Tier')}</b>${chips('tier', TITLES, 'vip')}
        <b class="grant-label">${text('Срок', 'Term')}</b>${chips('term', Object.fromEntries(Object.entries(TERMS).map(([key, names]) => [key, text(...names)])), '30')}
        <label class="control-field" data-grant-date hidden>${text('Последний день, МСК', 'The last day, MSK')}<input type="date" name="expires_on"></label>
        <label class="control-field">${text('Причина', 'Reason')}<input name="reason" required maxlength="300"></label>
        <p class="grant-forecast" data-grant-forecast></p>
        <div class="control-actions"><button class="button primary" type="submit">${text('Выдать', 'Give')}</button></div>
      </fieldset></form>
      <div><h3 data-grant-name></h3><p data-grant-now></p><ul class="project-support-list" data-grant-list></ul>
        <details data-grant-history><summary>${text('Журнал', 'History')}</summary><ul></ul></details></div>
    </section>`;
  const search = root.querySelector('[data-grant-search]'), results = root.querySelector('[data-grant-results]');
  const status = root.querySelector('[role="status"]'), detail = root.querySelector('[data-grant-detail]');
  const form = root.querySelector('[data-grant-form]'), fieldset = form.querySelector('fieldset');
  const forecast = root.querySelector('[data-grant-forecast]'), list = root.querySelector('[data-grant-list]');
  const when = date => formatMoscowDateTime(date, document.documentElement.lang === 'en' ? 'en-GB' : 'ru-RU');
  let state, generation = 0, order = null;

  const allowed = () => canManageSupportGrants(auth()) && auth().csrfToken;
  const headers = () => ({'Content-Type': 'application/json', 'X-CSRF-Token': auth().csrfToken});
  const pilotPath = () => BASE + '/' + encodeURIComponent(state.public_id);

  function stateOf(grant) {
    if (grant.state === 'claim') return text('Пилот ещё не включил, ждёт до ', 'The driver has not started it yet, waits until ') + when(grant.claim_until);
    if (grant.state === 'waiting') return text(`Начнётся, когда закончится другая подписка. Осталось дней: ${grant.days_left}`, `Starts when the other subscription ends. Days left: ${grant.days_left}`);
    return grant.ends_at ? text('Действует до ', 'Works until ') + when(grant.ends_at) : text('Действует бессрочно', 'Works with no end');
  }
  function showForecast() {
    // Not FormData: it is empty while the form waits for an answer.
    const tier = form.elements.tier.value, term = form.elements.term.value, dated = term === 'date';
    root.querySelector('[data-grant-date]').hidden = !dated;
    form.elements.expires_on.required = dated;
    if (!state) return;
    const {state: next, until, endless} = grantForecast(state, tier, term);
    forecast.textContent = next === 'now' ? text('Начнёт действовать сразу.', 'Starts at once.')
      : next === 'beside' ? text('Такой же или более высокий уровень уже действует. Выдача будет действовать рядом с ним.', 'The same or a higher tier works already. The grant will work next to it.')
        : endless ? text('Уже действует бессрочный доступ не ниже этого. Дни начнут расходоваться, только если его отозвать.', 'Endless access of this tier or higher works now. The days are spent only after it is revoked.')
          : text(`Уже действует доступ до ${when(until)}. Дни начнут расходоваться после него.`, `Access until ${when(until)} works now. The days are spent after it.`);
  }
  function show() {
    root.querySelector('[data-grant-name]').textContent = state.display_name;
    const tier = TITLES[state.effective_tier], paid = TITLES[state.paid.tier];
    root.querySelector('[data-grant-now]').textContent = (tier ? text('Сейчас действует ', 'Works now: ') + tier : text('Сейчас подписки нет', 'No subscription now'))
      + (paid ? ` · ${text('оплачен', 'paid')} ${paid} ${text('до', 'until')} ${when(state.paid.ends_at)}` : '');
    list.replaceChildren(...state.grants.map(grant => {
      const line = document.createElement('li'), badge = document.createElement('span'), copy = document.createElement('div'), note = document.createElement('small'), button = document.createElement('button');
      badge.className = 'project-support-badge';
      badge.dataset.tier = grant.tier;
      badge.textContent = TITLES[grant.tier];
      note.textContent = [grant.reason, when(grant.created_at)].join(' · ');
      copy.className = 'grant-copy';
      copy.append(stateOf(grant), note);
      button.type = 'button';
      button.className = 'button';
      button.textContent = text('Отозвать', 'Revoke');
      button.onclick = () => void change(text(`Отозвать ${TITLES[grant.tier]} у пилота ${state.display_name}?`, `Revoke ${TITLES[grant.tier]} of ${state.display_name}?`),
        () => api(`${pilotPath()}/${grant.id}`, {method: 'DELETE', headers: headers()}), text('Отозвано.', 'Revoked.'));
      line.append(badge, copy, button);
      return line;
    }));
    if (!state.grants.length) list.append(text('Выданных подписок нет.', 'No grants.'));
    root.querySelector('[data-grant-history] ul').replaceChildren(...state.history.map(line => {
      const row = document.createElement('li');
      row.textContent = [when(line.changed_at), line.tier ? TITLES[line.tier] : text('Нет доступа', 'No access'), line.reason].join(' · ');
      return row;
    }));
    showForecast();
    detail.hidden = false;
  }
  async function load(publicId) {
    const ticket = ++generation;
    if (!allowed()) return;
    state = null;
    order = null;
    detail.hidden = true;
    try {
      const data = await api(BASE + '/' + encodeURIComponent(publicId));
      if (ticket !== generation || !allowed()) return;
      state = data;
      show();
    } catch (error) {
      if (ticket === generation) status.textContent = portalError(error, text);
    }
  }
  async function change(question, send, done) {
    if (!state || !allowed() || fieldset.disabled) return;
    const ticket = generation, publicId = state.public_id;
    fieldset.disabled = true;
    try {
      if (!await confirmAction(question) || ticket !== generation || !allowed()) return;
      await send();
      if (ticket !== generation) return;
      onChange();
      form.elements.reason.value = '';
      await load(publicId);
      status.textContent = done;
    } catch (error) {
      if (ticket !== generation) return;
      status.textContent = portalError(error, text);
      // The number of an unanswered request stays, so a repeat cannot give the subscription twice.
      const unanswered = order;
      await load(publicId);
      order = unanswered;
    } finally {
      fieldset.disabled = false;
    }
  }
  form.onchange = showForecast;
  form.onsubmit = event => {
    event.preventDefault();
    const {tier, term, expires_on, reason} = Object.fromEntries(new FormData(form));
    const wish = {tier, reason: reason.trim(), ...Number(term) ? {days: Number(term)} : term === 'date' ? {expires_on} : {indefinite: true}};
    if (!wish.reason) return form.elements.reason.reportValidity();
    const same = JSON.stringify([state?.public_id, wish]);
    if (order?.same !== same) order = {same, id: crypto.randomUUID()};
    const body = JSON.stringify({...wish, request_id: order.id});
    const length = term === 'date' ? text('до ', 'until ') + expires_on.split('-').reverse().join('.') : text(...TERMS[term]).toLowerCase();
    void change(text(`Выдать ${TITLES[tier]} пилоту ${state?.display_name}, ${length}?`, `Give ${TITLES[tier]} to ${state?.display_name}, ${length}?`),
      () => api(pilotPath(), {method: 'POST', headers: headers(), body}), text('Выдано.', 'Given.'));
  };
  search.onsubmit = async event => {
    event.preventDefault();
    const ticket = ++generation;
    if (!allowed()) return;
    state = null;
    detail.hidden = true;
    results.replaceChildren();
    status.textContent = '';
    try {
      const data = await api(BASE + '?' + new URLSearchParams({q: search.elements.q.value.trim()}));
      if (ticket !== generation || !allowed()) return;
      results.replaceChildren(...data.entries.map(pilot => {
        const row = document.createElement('li'), button = document.createElement('button');
        button.type = 'button';
        button.className = 'button';
        button.textContent = pilot.display_name + ' · ' + pilot.public_id;
        button.onclick = () => { status.textContent = ''; void load(pilot.public_id); };
        row.append(button);
        return row;
      }));
      if (!data.entries.length) status.textContent = text('Пилоты не найдены', 'No drivers found');
    } catch (error) {
      if (ticket === generation) status.textContent = portalError(error, text);
    }
  };
  return {reset() {
    generation++;
    state = order = null;
    root.open = false;
    detail.hidden = true;
    form.reset();
    search.reset();
    results.replaceChildren();
    list.replaceChildren();
    status.textContent = '';
  }};
}
