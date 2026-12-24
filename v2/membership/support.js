import {localizeTree} from './locale.js';
import {markup} from './support-template.js';
import {renderDemoCard} from './demo-card.js';
import {useStyles} from './styles.js';
import {subscriptionBadge} from './badges.js';
import {holdAtSection,telemetrySection,trackWeekSection,votesOfPlan} from '../../src/features/support/sections.js';

export function mountSupportMarketing(view,{language,text}) {
  const demoCard=renderDemoCard(language);
  useStyles('/v2/membership/support.css');useStyles('/v2/membership/native-pass.css');
  useStyles('/v2/membership/badges.css');
  const crumb=view.querySelector('.page-breadcrumb');
  const listing=view.querySelector('[data-support-list-status]').closest('section.panel');
  const funding=view.querySelector('[data-support-funding]');
  const trials=[...view.querySelectorAll('[data-support-trial]')].map(button=>({button,status:button.parentElement.nextElementSibling}));
  const content=document.createElement('div');content.id='support-content';content.innerHTML=markup;localizeTree(content,language);
  const badges=document.createElement('aside');
  badges.className='hero-badges';
  const badgeTitle=document.createElement('h2');
  badgeTitle.textContent=text('Твой знак на трассе','Your mark on the grid');
  badges.append(badgeTitle);
  for(const tier of ['supporter','vip','pro']){
    const row=document.createElement('div');
    row.className='profile-heading';
    row.append(subscriptionBadge(tier));
    badges.append(row);
  }
  content.querySelector('.support-hero').append(badges);
  for(const tier of ['supporter','vip','pro']){
    const votes=document.createElement('li');
    votes.textContent=votesOfPlan(tier);
    content.querySelector('.plan.'+tier+' ul').append(votes);
  }
  content.querySelector('.paddock-section').before(telemetrySection());
  content.querySelector('.plans-section').before(trackWeekSection());
  view.replaceChildren(crumb,content);
  const live=document.createElement('div');live.className='native-support-live section';live.append(listing,funding);
  content.querySelector('#questions').before(live);
  for(const {button,status} of trials){
    const plan=content.querySelector('.plan.'+button.dataset.supportTrial);
    plan.setAttribute('data-support-trial-card','');
    const preview=plan.querySelector('[data-demo]');preview.textContent=text('Посмотреть пример','View example');preview.className='plan-preview';plan.append(preview);
    button.textContent=text('Попробовать · 7 дней','Try it · 7 days');button.className='button secondary';
    const row=plan.querySelector('.plan-actions');row.prepend(button);row.after(status);
  }
  content.querySelector('.trial-link').remove();
  const terms=document.createElement('p');terms.className='caption';
  terms.innerHTML=`<a href="/assets/legal/asg-racing-offer-2026-11-27.pdf">${text('Оферта (PDF)','Offer (PDF, RU)')}</a> · ${text('Вопросы об оплате, отмене и возвратах:','Payments, cancellation and refunds:')} <a href="mailto:billing@asgracing.ru">billing@asgracing.ru</a><br>${text('Перед оформлением ознакомьтесь с офертой и составом выбранного уровня. Оплата и управление подпиской - через Sponsr.','Before subscribing, read the offer and the features included in your tier. Payment and subscription management are handled through Sponsr.')}`;
  content.querySelector('#plans .section-intro').after(terms);
  const help=document.createElement('p');help.innerHTML=`${text('Помощь пилотам:','Driver support:')} <a href="mailto:support@asgracing.ru">support@asgracing.ru</a>`;content.querySelector('#questions').append(help);

  const pass=content.querySelector('.support-pass');pass.innerHTML=demoCard;
  pass.addEventListener('click',()=>{const flipped=pass.getAttribute('aria-pressed')!=='true';pass.setAttribute('aria-pressed',String(flipped));pass.querySelector('.pass-front').hidden=flipped;pass.querySelector('.pass-back').hidden=!flipped;});
  const host=content.querySelector('#native-profile-demo');
  let loading,instance;
  async function loadDemo(){
    if(instance)return instance;
    loading??=import('./profile-demo.js').then(({mountProfileDemo})=>mountProfileDemo(host,{language})).then(value=>instance=value).catch(()=>{
      loading=null;host.replaceChildren();const message=document.createElement('p');message.className='native-demo-error';message.textContent=text('Не удалось загрузить пример. Нажми «Повторить».','Could not load the example. Choose Retry.');
      const retry=document.createElement('button');retry.className='button';retry.textContent=text('Повторить','Retry');retry.onclick=()=>{host.replaceChildren();void loadDemo();};host.append(message,retry);
    });return loading;
  }
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();void loadDemo();}},{rootMargin:'200px'});observer.observe(host);
  const reveal=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.add('reveal');reveal.unobserve(e.target);}},{threshold:.08});
  for(const section of content.querySelectorAll('.section'))reveal.observe(section);
  const dialog=content.querySelector('#support-demo');dialog.querySelector('.modal-close').onclick=()=>dialog.close();
  content.addEventListener('click',async event=>{
    const button=event.target.closest('[data-demo]');if(!button)return;
    if(button.dataset.demo==='supporter'){
      content.querySelector('#support-demo-content').innerHTML='<div class="profile-heading"></div><h2>Apex Driver · #27</h2><p>Demo Racing Team</p><p>'+text('Значок поддержки, защита номера и роль Discord. Вымышленный профиль.','Support badge, number protection and Discord role. Fictional profile.')+'</p>';content.querySelector('#support-demo-content .profile-heading').append(subscriptionBadge('supporter'));dialog.showModal();return;
    }
    host.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    const demo=await loadDemo();demo?.open(button.dataset.demo);
  });
  holdAtSection(content);
  window.addEventListener('pagehide',event=>{if(!event.persisted){observer.disconnect();reveal.disconnect();instance?.destroy();}});
}
