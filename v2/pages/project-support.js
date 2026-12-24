import {wireSupportTrials} from '../support-trial.js';
import {mountSupportMarketing} from '../membership/support.js';
import {safeAvatarUrl} from '../../src/features/auth/auth-model.js';
import {createHttpClient} from '../../src/shared/http-client.js';
import {siteHref} from '../site-routing.js';
import {ensureProjectSupportStyle,renderSupportFunding,showSupportFunding} from './support-funding.js';

const AUTH = 'https://auth.asgracing.ru';
const TIERS = [
  {id:'supporter', name:'Supporter', sponsrLevel:50024},
  {id:'vip', name:'VIP', sponsrLevel:50046},
  {id:'pro', name:'PRO', sponsrLevel:50047},
];
const SUPPORT_REQUEST = {cache:'no-store', headers:{Accept:'application/json'}};
const client = createHttpClient({defaultTimeoutMs:8000});
const findTier = id => TIERS.find(tier => tier.id === id);
const validDriver = id => typeof id === 'string' && /^drv_[a-z0-9]{1,64}$/.test(id);

export function startSupportPage({view, text, esc, language}) {
  ensureProjectSupportStyle();
  const perks = {
    supporter:text('Значок профиля, защита гоночного номера и роль Discord.','Profile badge, race number protection and Discord role.'),
    vip:text('Бонусы Supporter и анимированное оформление профиля. Резерв и красный ник в игровом чате готовятся.',
      'Supporter benefits and animated profile styling. Reserved slots and red chat names are in development.'),
    pro:text('Бонусы VIP, эксклюзивные фоны и «Мой паддок» с витриной, прогрессом и карточками.',
      'VIP benefits, exclusive backgrounds and My Paddock with a race showcase, progress and cards.'),
  };
  view.innerHTML = `<div class="page-breadcrumb"><a href="${siteHref('',language)}">${text('Главная','Home')}</a><span>/</span><b>${text('Поддержка','Support')}</b></div>
    <section class="panel project-support-panel">
      <h1>${text('Поддержка ASG Racing','Support ASG Racing')}</h1>
      <p>${text('Подписка помогает оплачивать работу сайта, серверов и разработку.','Subscriptions help pay for the site, servers and development.')}</p>
      <p class="page-help">${text('Discord нужен для получения роли. Пробный доступ на 7 дней можно активировать один раз на Steam-аккаунт для уровня выше текущего.',
        'Discord is required for the Discord role. A 7-day trial is available once per Steam account for a tier above your current one.')}</p>
    </section>
    <div class="project-support-tiers">${TIERS.map(tier=>`<article class="panel project-support-panel">
      <h2>${tier.name}</h2><p>${perks[tier.id]}</p>
      <p class="page-help">${text('Для получения бонусов привяжите в настройках Sponsr тот же Steam-аккаунт, с которым входите в ASG.',
        'To receive benefits, link the same Steam account you use to sign in to ASG in your Sponsr settings.')}</p>
      <div class="project-support-actions">
        <a class="button primary" href="https://sponsr.ru/checkout/?project=asgracing&amp;lid=${tier.sponsrLevel}&amp;type=subscribe" target="_blank" rel="noopener noreferrer">${text('Оформить','Subscribe')}</a>
        <button class="button" type="button" data-support-trial="${tier.id}">${text('Попробовать бесплатно','Try for free')}</button>
      </div>
      <div class="page-help" data-trial-status role="status"></div>
    </article>`).join('')}</div>
    <section class="panel project-support-panel">
      <h2>${text('Кто поддерживает проект','Project supporters')}</h2>
      <p class="page-help">${text('Учитываются активные оплаченные подписки. Пробный и ручной доступ в сумму не входят. Имена и аватары видны с согласия пилотов.',
        'Only active paid subscriptions count. Trials and manual access are excluded. Drivers choose whether to show their name and avatar.')}</p>
      <p data-support-list-status role="status"></p>
      ${TIERS.map(tier=>`<section data-support-group="${tier.id}" hidden>
        <h3>${tier.name}</h3><ul class="project-support-list"></ul>
      </section>`).join('')}
      <button type="button" class="button" data-support-more hidden></button>
    </section>
    <section class="panel project-support-panel" data-support-funding>
      <h2>${text('Как продвигается сбор','Funding progress')}</h2>
      ${renderSupportFunding(text)}
    </section>`;
  mountSupportMarketing(view,{language,text});
  const notice = view.querySelector('[data-support-list-status]');
  const funding = view.querySelector('[data-support-funding]');
  const groups = Object.fromEntries(TIERS.map(tier=>[tier.id,view.querySelector(`[data-support-group="${tier.id}"]`)]));
  const more = view.querySelector('[data-support-more]');
  const shown = new Set();
  let page = 1;
  let fundingLoading = false;
  wireSupportTrials(view,{text,returnPath:siteHref('support/',language)});
  async function refreshFunding() {
    if (document.hidden || fundingLoading) return;
    fundingLoading = true;
    try {
      const response = await client.requestJson(AUTH + '/v1/support/funding', {...SUPPORT_REQUEST, credentials:'omit'});
      if (!response || !Object.hasOwn(response,'progress')) throw new Error('missing_funding_progress');
      if (response.progress || !response.estimate) {
        showSupportFunding(funding, response.progress, text);
      } else {
        const o = response.estimate.operating_percent, d = response.estimate.development_percent;
        if (![o, d].every((v) => Number.isFinite(v) && v >= 0 && v <= 100) || o !== 100 && d !== 0) throw new Error("invalid_projection");
        showSupportFunding(funding, { operating_percent: Math.floor(o), development_percent: Math.floor(d) }, text, text("Прогноз по активным подпискам Sponsr до публикации отчёта. Фактические поступления могут отличаться.", "Estimate from active Sponsr subscriptions until the report is published. Actual receipts may differ."));
        for (const [key, value] of [["operating", o], ["development", d]]) {
          const stage = funding.querySelector('[data-funding-stage="' + key + '"]');
          const track = stage.querySelector(".project-funding-track");
          stage.querySelector("[data-funding-value]").textContent = value.toLocaleString(document.documentElement.lang) + "%";
          track.firstElementChild.style.setProperty("--funding-filled", value + "%");
          track.setAttribute("aria-valuenow", String(value));
        }
      }
    } catch {
      showSupportFunding(funding,null,text,text('Шкала временно недоступна','Funding progress is temporarily unavailable'));
    } finally {
      fundingLoading = false;
    }
  }
  void refreshFunding();
  setInterval(refreshFunding,300_000);
  document.addEventListener('visibilitychange',refreshFunding);
  async function load() {
    more.hidden = true;
    notice.textContent = text('Загружаем список…','Loading supporters…');
    try {
      const data = await client.requestJson(AUTH + '/v1/support?page=' + page, {...SUPPORT_REQUEST, credentials:'omit'});
      if (data?.status === 'pending') {
        notice.textContent = text('Первая сверка подписок ещё не завершена.','The first subscription check is pending.');
        return;
      }
      const counts = TIERS.map(tier=>data?.totals?.[tier.id]);
      if (counts.some(value=>!Number.isSafeInteger(value) || value < 0) || !Array.isArray(data?.entries)) {
        throw new Error('invalid_support_listing');
      }
      for (const entry of data.entries) {
        const tier = findTier(entry?.tier);
        if (!tier || !validDriver(entry.public_id) || typeof entry.display_name !== 'string' || shown.has(entry.public_id)) continue;
        const url = siteHref('driver/',language) + '?id=' + encodeURIComponent(entry.public_id);
        const avatar = safeAvatarUrl(entry.avatar_url);
        const group = groups[tier.id];
        group.querySelector('ul').insertAdjacentHTML('beforeend', `<li><a href="${url}">${avatar ? `<img src="${esc(avatar)}" width="32" height="32" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<span>${esc(entry.display_name)}</span></a></li>`);
        group.hidden = false;
        shown.add(entry.public_id);
      }
      const total = counts.reduce((sum,count)=>sum + count,0);
      notice.textContent = text('Подписчиков: ','Subscribers: ') + total +
        ' · ' + TIERS.map((tier,index)=>`${tier.name} ${counts[index]}`).join(' · ');
      if (!total) notice.append(' · ',text('Активных подписчиков пока нет.','There are no active subscribers yet.'));
      if (!shown.size && total) notice.append(' · ',text('Имена пока скрыты.','Names are currently hidden.'));
      if (data.trials) {
        const cards = document.createElement("span");
        cards.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,185px),1fr));gap:8px;padding:0;margin:12px 0;list-style:none";
        const trialTotal = Object.values(data.trials).reduce((a, b) => a + b, 0);
        for (const [label, sum, values] of [[text("Подписки Sponsr", "Sponsr subscriptions"), total, data.totals], [text("Пробные периоды", "Active trials"), trialTotal, data.trials]]) {
          const item = document.createElement("span");
          item.style.cssText = "display:grid;gap:6px;border:1px solid #34495c;border-radius:4px;padding:12px;background:#111d29;color:#b9cad9;font-size:13px";
          const title = document.createElement("strong");
          title.style.cssText = "font-size:17px;color:#fff";
          title.textContent = label + " · " + sum;
          item.append(title, TIERS.map((t) => t.name + " " + values[t.id]).join(" · "));
          cards.append(item);
        }
        notice.replaceChildren(cards);
        const rate = data.totals.supporter * 150 + data.totals.vip * 350 + data.totals.pro * 500;
        notice.append(text("По тарифам ≈ ", "At list prices ≈ ") + rate.toLocaleString("ru-RU") + text(" ₽/мес. Без пробных периодов и разовых донатов.", " RUB/month. Excludes trials and donations."));
        if (!shown.size && total) notice.append(" ", text("Имена пока скрыты.", "Names are currently hidden."));
      }
      if (data.next_page === page + 1) {
        page = data.next_page;
        more.hidden = false;
        more.textContent = text('Показать ещё','Show more');
      }
    } catch {
      notice.textContent = text('Список поддержки временно недоступен','Supporters list temporarily unavailable');
      more.hidden = false;
      more.textContent = text('Повторить','Retry');
    }
  }
  more.addEventListener('click',()=>void load());
  void load();
}
