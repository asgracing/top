// Rewards of the one-off events: who has earned what by the official results, one button to give everything, marks for the prizes.
import {loadEvents, loadResults} from '../../data/one-shot.js';
import {rewardPlan} from '../../features/one-shot/rewards.js';
import {prizeName} from '../../features/one-shot/prize-name.js';
import {pastEvents} from '../../features/one-shot/event-model.js';
import {escapeHtml as esc} from '../../ui/format.js';
import {canManageSupportGrants, portalError} from './support-grants.js';

const BASE = '/v1/portal-ops/event-awards/';

export function mountEventAwards({root, api, auth, text, language, confirmAction, onChange}) {
  root.insertAdjacentHTML('beforeend', `<label class="control-field" hidden>${text('Ивент', 'Event')}<select data-award-event></select></label>
    <p role="status"></p><div data-award-plan></div>`);
  const select = root.querySelector('select'), status = root.querySelector('[role="status"]'), view = root.querySelector('[data-award-plan]');
  const allowed = () => canManageSupportGrants(auth()) && auth().csrfToken;
  let events = [], event = null, results = null, awards = [], generation = 0, busy = false, strangers = [];
  const nameOf = item => item.name[language()];
  const path = pilot => BASE + event.slug + (pilot ? '/' + pilot : '');
  const headers = () => ({'Content-Type': 'application/json', 'X-CSRF-Token': auth().csrfToken});

  function stateOf(pilot) {
    const {award} = pilot;
    if (!award) return strangers.includes(pilot.id) ? text('ни разу не входил на сайт', 'has never signed in') : text('готово к выдаче', 'ready');
    if (award.kind === 'prize') return award.given_at ? text('вручён', 'handed over') : text('не вручён', 'not handed over');
    return {active: text('действует', 'works'), waiting: text('ждёт окончания другой подписки', 'waits for the other subscription to end'), claim: text('ждёт, когда пилот включит', 'waits for the driver'),
      ended: text('закончилась', 'ended'), revoked: text('отозвана', 'revoked')}[award.state] || text('выдан', 'given');
  }
  function group({prize, pilots}) {
    const place = prize && (prize.from === prize.to ? prize.from : `${prize.from}–${prize.to}`) + text(' место', prize.from === prize.to ? ' place' : ' places');
    const title = prize ? prizeName(prize, text, language()) : text('Знак в профиль', 'Profile badge');
    return `<details class="award-group"><summary><span class="project-support-badge" data-tier="${prize ? esc(prize.kind) : 'badge'}">${esc(title)}</span>
      ${place || text('финишировавшие без другой награды', 'finishers without another reward')}<b>${pilots.filter(pilot => pilot.award).length} / ${pilots.length}</b></summary>
      <ul class="project-support-list">${pilots.map(pilot => `<li><span>${pilot.place}. ${esc(pilot.name)}</span><span class="award-state">${pilot.id ? stateOf(pilot) : text('нет профиля, выдайте вручную', 'no profile, give by hand')}
        ${pilot.award?.kind === 'prize' ? `<button type="button" class="button" data-award-given="${esc(pilot.id)}" data-to="${pilot.award.given_at ? '' : 1}">${pilot.award.given_at ? text('Снять отметку', 'Remove the mark') : text('Отметить вручённым', 'Mark as handed over')}</button>` : ''}
        ${pilot.award ? `<button type="button" class="button" data-award-withdraw="${esc(pilot.id)}">${text('Забрать', 'Take back')}</button>` : ''}</span></li>`).join('')}</ul></details>`;
  }
  function draw() {
    if (!event || !results) return view.replaceChildren();
    const {groups, ready, wrong} = rewardPlan(event, results, awards);
    const official = event.status === 'official';
    view.innerHTML = `<p>${official ? text('Итоги официальные.', 'The results are official.') : text('Итоги предварительные: награды выдаются после утверждения в Control Center.', 'The results are preliminary: rewards are given after the confirmation in Control Center.')}</p>
      ${wrong.length ? `<p class="grant-forecast is-warning">${text('После выдачи итоги изменились. Заберите эти награды и выдайте заново:', 'The results have changed after the rewards were given. Take these back and give again:')}</p>
        <ul class="project-support-list">${wrong.map(award => `<li><span>${esc(award.name)}: ${text('выдано за место', 'given for place')} ${award.place}</span><button type="button" class="button" data-award-withdraw="${esc(award.public_id)}">${text('Забрать', 'Take back')}</button></li>`).join('')}</ul>` : ''}
      ${groups.map(group).join('')}
      <div class="control-actions"><button type="button" class="button primary" data-award-all${official && ready.length ? '' : ' disabled'}>${ready.length ? text(`Выдать награды, пилотов: ${ready.length}`, `Give the rewards, drivers: ${ready.length}`) : text('Все награды выданы', 'All rewards are given')}</button></div>`;
    view.querySelector('[data-award-all]').onclick = () => void change(
      text(`Выдать награды ивента «${nameOf(event)}»? Пилотов: ${ready.length}. Подписки ${event.autoStart ? 'включатся сами' : 'пилоты включат сами в кабинете'}.`,
        `Give the rewards of “${nameOf(event)}”? Drivers: ${ready.length}. The subscriptions ${event.autoStart ? 'start by themselves' : 'are started by the drivers'}.`),
      () => api(path(), {method: 'POST', headers: headers(), body: JSON.stringify({winners: ready.map(({id, place}) => ({public_id: id, place}))})}));
    for (const button of view.querySelectorAll('[data-award-given]')) {
      button.onclick = () => void change(null, () => api(path(button.dataset.awardGiven), {method: 'PUT', headers: headers(), body: JSON.stringify({given: Boolean(button.dataset.to)})}));
    }
    for (const button of view.querySelectorAll('[data-award-withdraw]')) {
      button.onclick = () => void change(text('Забрать награду у пилота? Подписка перестанет действовать, знак исчезнет из профиля.', 'Take the reward back? The subscription stops and the badge leaves the profile.'),
        () => api(path(button.dataset.awardWithdraw), {method: 'DELETE', headers: headers()}));
    }
  }
  async function change(question, send) {
    if (busy || !allowed()) return;
    busy = true;
    const ticket = generation, open = [...view.querySelectorAll('details')].map(node => node.open);
    try {
      if (question && !await confirmAction(question) || ticket !== generation) return;
      const answer = await send();
      if (ticket !== generation) return;
      awards = answer.awards;
      strangers = answer.unknown || strangers;
      status.textContent = answer.unknown?.length
        ? text(`Не выдано пилотам: ${answer.unknown.length}. Они ни разу не входили на сайт, поэтому подписку включить некому.`, `Not given: ${answer.unknown.length}. These drivers have never signed in on the site.`) : text('Сохранено.', 'Saved.');
      onChange();
    } catch (error) {
      if (ticket !== generation) return;
      status.textContent = portalError(error, text);
      awards = await api(path()).then(answer => answer.awards, () => awards);
    } finally {
      busy = false;
    }
    if (ticket !== generation) return;
    draw();
    view.querySelectorAll('details').forEach((node, index) => { node.open = open[index] ?? false; });
  }
  async function choose(slug) {
    const ticket = ++generation;
    event = events.find(item => item.slug === slug);
    results = null;
    strangers = [];
    draw();
    status.textContent = text('Загружаем…', 'Loading…');
    try {
      const [table, given] = await Promise.all([loadResults(event), api(path())]);
      if (ticket !== generation) return;
      results = table;
      awards = given.awards;
      status.textContent = results ? '' : text('Таблица ивента ещё не готова.', 'The table of the event is not ready yet.');
      draw();
    } catch (error) {
      if (ticket === generation) status.textContent = text('Таблица или список наград недоступны. Закройте и откройте раздел ещё раз.', 'The table or the rewards are unavailable. Close and open the section again.');
    }
  }
  select.onchange = () => void choose(select.value);
  async function open() {
    if (!root.open || event || !allowed()) return;
    try {
      events = pastEvents(await loadEvents(), Date.now()).filter(item => item.status !== 'scheduled');
    } catch {
      status.textContent = text('Список ивентов недоступен.', 'The list of events is unavailable.');
      return;
    }
    if (!events.length) { status.textContent = text('Проведённых ивентов пока нет.', 'No finished events yet.'); return; }
    select.innerHTML = events.map(item => `<option value="${esc(item.slug)}">${esc(nameOf(item))}</option>`).join('');
    select.closest('label').hidden = events.length < 2;
    void choose(events[0].slug);
  }
  return {open, reset() {
    generation++;
    event = results = null;
    awards = [];
    status.textContent = '';
    view.replaceChildren();
  }};
}
