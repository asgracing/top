import {ensureProjectSupportStyle,renderSupportFunding,showSupportFunding} from '../../../v2/pages/support-funding.js';
import {mountSupportMembers} from './support-members.js';
import {canManageSupportGrants,mountSupportGrants} from './support-grants.js';

const GROUPS = {
  operating:['Функционирование проекта','Project operations'],
  development:['Развитие проекта','Project development'],
};

function parseRoubles(value) {
  const match = /^(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const amount = Number(match[1])*100 + Number((match[2] || '').padEnd(2,'0'));
  return amount <= 100_000_000_000 ? amount : null;
}

export function mountSupportBudget({root,api,auth,text,confirmAction}) {
  ensureProjectSupportStyle();
  root.classList.add('panel','project-support-panel');
  root.innerHTML = `<h2>${text('Поддержка проекта','Project support')}</h2>
    <details data-support-grants hidden></details>
    <details data-event-awards hidden><summary>${text('Награды ивентов «Один шанс»','Rewards of the One Shot events')}</summary></details>
    <div data-support-finance hidden>
    <section data-support-members></section>
    <h3>${text('Бюджет месяца','Monthly budget')}</h3>
    <label class="control-field">${text('Месяц отчёта, МСК','Report month, MSK')} <input type="month" min="2000-01" max="2099-12" data-month></label>
    <p data-budget-status role="status"></p>
    <p data-budget-total hidden></p>
    <form data-budget-form hidden>
      <fieldset class="portal-support-fieldset">
        <label class="control-field">${text('Подтверждённые поступления, ₽','Confirmed funding, RUB')}
          <input name="confirmed" type="text" inputmode="decimal" aria-describedby="portal-support-confirmed-help"></label>
        <p class="page-help" id="portal-support-confirmed-help">${text('Если сумма неизвестна, оставьте поле пустым.',
          'Leave blank if the amount is unknown.')}</p>
        <div data-budget-items></div>
        <button class="button" type="button" data-add-item>${text('Добавить статью','Add cost item')}</button>
        <div class="control-actions">
          <button class="button" type="submit">${text('Сохранить черновик','Save draft')}</button>
          <button class="button primary" type="button" data-publish>${text('Опубликовать шкалу','Publish progress')}</button>
        </div>
      </fieldset>
    </form>
    <section data-budget-preview hidden>
      <h3>${text('Предпросмотр шкалы','Progress preview')}</h3>
      ${renderSupportFunding(text)}
    </section>
    <details data-budget-audit hidden><summary>${text('История изменений','Change history')}</summary><ul></ul></details>
    </div>`;
  const month = root.querySelector('[data-month]');
  const form = root.querySelector('form');
  const fieldset = root.querySelector('fieldset');
  const finance = root.querySelector('[data-support-finance]');
  const status = finance.querySelector('[role="status"]');
  const total = root.querySelector('[data-budget-total]');
  const items = root.querySelector('[data-budget-items]');
  const preview = root.querySelector('[data-budget-preview]');
  const audit = root.querySelector('[data-budget-audit]');
  const publish = root.querySelector('[data-publish]');
  let monthlyEstimate = null;
  function updateFundingPreview() {
    if (!state || form.hidden) return;
    const plan = draft();
    const manual = Boolean(form.elements.confirmed.value.trim());
    const amount = manual ? plan?.confirmed : month.value === currentMonth() ? monthlyEstimate : null;
    const sum = (group) => plan?.items.filter((item) => item.group === group).reduce((total, item) => total + item.amount, 0);
    const operating = sum("operating"), development = sum("development");
    const rub = new Intl.NumberFormat(document.documentElement.lang, { style: "currency", currency: "RUB", maximumFractionDigits: 2 });
    const money = (n) => rub.format(n / 100);
    preview.hidden = false;
    total.hidden = !plan;
    if (plan) total.textContent = text("Итого расходов", "Total expenses") + " · " + money(operating + development);
    if (!plan || !operating || !development || !Number.isSafeInteger(amount)) {
      showSupportFunding(preview, null, text, text("Проверьте статьи расходов и укажите сумму или дождитесь прогноза текущего месяца.", "Check expenses and enter funding or wait for this month's estimate."));
      return;
    }
    const label = manual ? text("Введённые поступления", "Entered funding") : text("Прогноз Sponsr по тарифам", "Sponsr estimate at list prices");
    const status = label + " · " + money(amount) + text(" из ", " of ") + money(operating + development) + (manual ? text(". Публичная шкала округляется вниз с шагом 5%.", ". Public progress rounds down in 5% steps.") : text(". Только предпросмотр. Для публикации укажите подтверждённые поступления и сохраните черновик.", ". Preview only. Enter confirmed receipts and save the draft before publishing."));
    const percent = (n, goal) => Math.min(100, Math.floor(100 * n / goal));
    const extra = Math.max(0, amount - operating);
    showSupportFunding(preview, { operating_percent: percent(amount, operating), development_percent: percent(extra, development) }, text, status);
    for (const [key, value, goal] of [["operating", Math.min(amount, operating), operating], ["development", Math.min(extra, development), development]]) {
      const stage = preview.querySelector('[data-funding-stage="' + key + '"]');
      const pct = Math.floor(value * 1e3 / goal) / 10;
      stage.querySelector("[data-funding-value]").textContent = money(value) + " / " + money(goal) + " · " + pct.toLocaleString(document.documentElement.lang) + "%";
      const track = stage.querySelector(".project-funding-track");
      track.firstElementChild.style.setProperty("--funding-filled", pct + "%");
      track.setAttribute("aria-valuenow", String(pct));
    }
  }
  form.addEventListener('input',updateFundingPreview);
  form.addEventListener('change',updateFundingPreview);
  const supportMembers = mountSupportMembers({
    estimate:value=>{monthlyEstimate=value;updateFundingPreview();},
    root:root.querySelector('[data-support-members]'),api,auth,text,
  });
  const grants = root.querySelector('[data-support-grants]');
  const supportGrants = mountSupportGrants({root:grants,api,auth,text,confirmAction,
    onChange:()=>{if (allowed()) supportMembers.refresh();}});
  const awards = root.querySelector('[data-event-awards]');
  // Needed after an event only, so its code is loaded when somebody opens the section. A failed load is tried again at the next opening.
  let eventAwards = null;
  awards.addEventListener('toggle',async()=>{
    if (!awards.open) return;
    try {
      const {mountEventAwards} = await import('./event-awards.js');
      eventAwards ??= mountEventAwards({root:awards,api,auth,text,confirmAction,language:()=>document.documentElement.lang==='en'?'en':'ru',
        onChange:()=>{if (allowed()) supportMembers.refresh();}});
    } catch {
      awards.open = false;
      return;
    }
    void eventAwards.open();
  });
  const currentMonth = () => new Intl.DateTimeFormat('sv-SE',{
    year:'numeric',month:'2-digit',timeZone:'Europe/Moscow',
  }).format(new Date());
  const moneyInput = amount => amount == null ? '' : (amount/100).toFixed(2);
  const endpoint = () => '/v1/portal-ops/support-budget/' + encodeURIComponent(month.value);
  const allowed = () => auth()?.authenticated && auth()?.permissions?.portalManage && (auth().permissions.supportManage || auth().permissions.supportFinanceManage);
  let state = null, generation = 0, activeRequest, sessionUrl = '';

  function addItem(item = {}) {
    if (items.children.length >= 50) return;
    const row = document.createElement('div');
    row.className = 'portal-support-item';
    row.innerHTML = `<label class="control-field">${text('Статья','Cost item')}<input name="item_name" maxlength="100" required></label>
      <label class="control-field">${text('Категория','Category')}<select name="group">${Object.entries(GROUPS).map(([id,label])=>
        `<option value="${id}">${text(...label)}</option>`).join('')}</select></label>
      <label class="control-field">${text('Сумма, ₽','Amount, RUB')}<input name="amount" inputmode="decimal" required></label>
      <button class="button" type="button">${text('Убрать','Remove')}</button>`;
    row.querySelector('[name="item_name"]').value = item.name || '';
    row.querySelector('[name="group"]').value = item.group || 'operating';
    row.querySelector('[name="amount"]').value = moneyInput(item.amount);
    row.querySelector('button').addEventListener('click',()=>{row.remove();publish.disabled=true;updateFundingPreview();});
    items.append(row);
  }

  function render(data) {
    state = data;
    form.elements.confirmed.value = moneyInput(data.draft?.confirmed);
    items.replaceChildren();
    const defaults = [
      {name:text('Аренда сервера сайта','Website hosting')},
      {name:text('Электричество','Electricity')},
      {name:text('Интернет','Internet')},
      {name:text('Разработка','Development'),group:'development'},
    ];
    for (const item of data.draft?.items ?? defaults) addItem(item);
    total.hidden = !data.draft;
    const sum = (data.draft?.items ?? []).reduce((amount,item)=>amount+item.amount,0);
    const currency = new Intl.NumberFormat(document.documentElement.lang,{style:'currency',currency:'RUB'});
    total.textContent = text('Итого расходов','Total expenses')+' · '+currency.format(sum/100);
    form.hidden = false;
    preview.hidden = !data.draft;
    showSupportFunding(preview,data.preview,text,data.preview
      ? text('Предпросмотр сохранённого черновика','Saved draft preview')
      : text('Укажите подтверждённую сумму и цели для обеих частей','Enter confirmed funding and goals for both stages'));
    publish.disabled = !data.preview;
    updateFundingPreview();
    audit.hidden = !data.history?.length;
    audit.querySelector('ul').replaceChildren(...(data.history || []).map(entry=>{
      const li=document.createElement('li');
      const time = new Date(entry.recorded_at).toLocaleString(undefined,{timeZone:'Europe/Moscow'});
      li.textContent = `№${entry.revision} · ${entry.action==='publish'?text('Публикация','Published'):text('Черновик','Draft')} · ${entry.actor_public_id} · ${time}`;
      return li;
    }));
    status.textContent = data.published ? text('У месяца есть опубликованная версия.','This month has a published report.') : '';
  }

  async function load() {
    if (!allowed() || !month.value || !month.validity.valid) return;
    activeRequest?.abort();
    activeRequest = new AbortController();
    sessionUrl = endpoint();
    state = null;
    const ticket = ++generation;
    form.hidden = preview.hidden = audit.hidden = total.hidden = true;
    status.textContent = text('Загружаем отчёт…','Loading report…');
    try {
      const result = await api(sessionUrl,{signal:activeRequest.signal});
      if (generation===ticket && allowed()) render(result);
    } catch {
      if (generation===ticket) status.textContent = text('Не удалось загрузить отчёт.','Could not load the report.');
    }
  }

  function draft() {
    const raw = form.elements.confirmed.value;
    const confirmed = parseRoubles(raw);
    if (raw.trim() && confirmed === null) return null;
    const rows = [...items.children].map(row=>({
      name:row.querySelector('[name="item_name"]').value.trim(),
      group:row.querySelector('[name="group"]').value,
      amount:parseRoubles(row.querySelector('[name="amount"]').value),
    }));
    return rows.some(item=>!item.name || item.amount===null) ? null : {confirmed,items:rows};
  }

  async function write(action) {
    if (!state || !allowed() || fieldset.disabled) return;
    const body = {expected_revision:state.revision};
    if (action==='draft') {
      body.plan = draft();
      if (!body.plan) {
        status.textContent = text('Проверьте названия и суммы статей.','Check cost item names and amounts.');
        return;
      }
    }
    const current = generation;
    fieldset.disabled = month.disabled = true;
    try {
      if (action==='publish' && !await confirmAction(text('Опубликовать шкалу из сохранённого черновика?',
        'Publish progress from the saved draft?'))) return;
      if (current!==generation || !allowed()) return;
      await api(endpoint()+'/'+action,{
        method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':auth().csrfToken},
        body:JSON.stringify(body),
      });
      if (current===generation) await load();
    } catch (error) {
      if (current!==generation) return;
      status.textContent = String(error.message)==='support_budget_conflict'
        ? text('Версия изменилась. Обновите отчёт.','The report changed. Reload it.')
        : String(error.message)==='recent_auth_required'
          ? text('Войдите через Steam заново.','Sign in with Steam again.')
          : text('Проверьте отчёт перед повтором.','Check the report before retrying.');
    } finally {
      fieldset.disabled = month.disabled = false;
    }
  }

  form.addEventListener('submit',event=>{event.preventDefault();void write('draft');});
  form.addEventListener('input',()=>{publish.disabled=true;});
  root.querySelector('[data-add-item]').onclick=()=>{addItem();publish.disabled=true;updateFundingPreview();};
  publish.onclick=()=>void write('publish');
  month.onchange=()=>void load();
  return {
    poll: supportMembers.poll,
    open(){
      const financeAllowed = allowed();
      const grantsAllowed = canManageSupportGrants(auth());
      if (grants.hidden && grantsAllowed && !financeAllowed) grants.open = true;
      grants.hidden = awards.hidden = !grantsAllowed;
      finance.hidden = !financeAllowed;
      if (!financeAllowed) return;
      supportMembers.open();
      if (!month.value) month.value=currentMonth();
      if (sessionUrl===endpoint() && state) return;
      void load();
    },
    reset(){
      supportGrants.reset();
      awards.open = false;
      eventAwards?.reset();
      supportMembers.reset();
      finance.hidden = grants.hidden = awards.hidden = true;
      generation++;
      activeRequest?.abort();
      state=null;
      sessionUrl='';
      month.value='';
      form.reset();
      items.replaceChildren();
      audit.querySelector('ul').replaceChildren();
      form.hidden=preview.hidden=audit.hidden=total.hidden=true;
      status.textContent='';
    },
  };
}
