import {carThumbnailAttributes} from '../src/shared/image-thumbnails.js';
import {hourlySrRequirement} from '/src/features/hourly/entry-requirements.js';
import {renderTeamRaceSpotlight,teamEntryLabel,refreshTeamRaceLinks} from '../src/shared/team-racing-discovery.js';
import {isTeamRace,teamRaceUrl} from '../src/shared/team-racing-client.js';
import copy from './copy.js';
import { subscribe, getRuntime } from './bridge.js';
import {eloMultiplier,eloText,eloHint} from './elo-duration.js';
import {rankingPosition,eventKind,normalizeTablePage,normalizeSafetyRow,paginationPages,serverSrRestriction} from './models.js';
import {createPresentation} from './presentation.js';
import {createRecentRaces} from './recent-races.js';
import {createDonationSupport} from './donations.js';
import {createHeader} from './header.js';
import {catalog} from '../src/data/sport/entities.js';
import {bestLapTracks,ranking,winnerProfile} from '../src/data/sport/ratings.js';
import {eloGuide,safetyGuide} from '../src/features/safety/rating-guides.js';
import {pilotRank,rankAttributes} from '../src/ui/elo-rank.js';
import {lapButton,watchLapButtons} from '../src/ui/laps.js';
import {watchSrButtons} from '../src/features/safety/sr-breakdown.js';
import {watchForecasts} from '../src/features/weather/forecast.js';
import {appealsPage} from '../src/features/safety/appeal-api.js';
import {serverSessionLabel} from './server-session.js';
import {countReportedPlayers,orderedServers,replaceServerCards,serverCardPilotCount,serverDialogTrigger} from './server-cards.js';
import {mountServerPoll} from './server-poll.js';
import {createGuide} from './guide.js';
import {createHomeMotion} from './motion.js';
import {v2Route,currentV2Path,v2EntityLinks} from './routes.js';
import {siteContext,scopeSiteHref,versionHref,canonicalEntityHref} from './site-routing.js';
import {trackScenes} from '../src/shared/track-scenes.js';
import { resolveTrackBackgroundFile, selectRandomTrackBackgroundFile } from '/src/features/server-status/track-background.js';
const language=document.documentElement.dataset.pageLanguage==='en'?'en':'ru';
const isSubpage=Boolean(document.documentElement.dataset.v2Page);
const showSidebarWidgets=document.documentElement.dataset.v2Sidebars!=='hidden';
const needsServerStatus=showSidebarWidgets||document.documentElement.dataset.v2Page==='servers';
const ru=language==='ru', words=copy[language].labels, editorial=copy[language].editorial;
const legacyEntity=canonicalEntityHref(location,language);if(legacyEntity)location.replace(legacyEntity);
const $=id=>document.getElementById('v2-'+id), esc=value=>String(value??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=(a,b)=>ru?a:b, label=key=>words[key]||key;
const number=value=>value==null?'—':new Intl.NumberFormat(ru?'ru-RU':'en-GB').format(value);
const elo=value=>value==null||!Number.isFinite(Number(value))?'—':String(Math.round(Number(value)));
const date=value=>{if(!value)return '—';const d=new Date(value);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat(ru?'ru-RU':'en-GB',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow'}).format(d)};
const native=()=>getRuntime();
const classic=path=>v2Route(path,language);
const affiliation=(row,kind)=>v2EntityLinks(native().affiliation(row,kind),language);
const driverHref=id=>classic('driver/')+'?id='+encodeURIComponent(id);
let model=null,tab='leaderboard',page=1,track='monza',lapSession='',type='teams',context='general',tableRows=[],tableTotal=0,tableRequest=0,tableBusy=!isSubpage,tableError=false,sortKey='',sortDirection=1,rankingRequested=false,rankingStarted=false;
let bestlapTrackCatalog=null,bestlapTrackRequest=null;
let winnerExtra=null,winnerRequest='',dayProfile=null,dayRequest='',clubSnapshot=null,lastTrigger=null;
const seen=new Map();
function changed(key,value,render){const signature=JSON.stringify(value);if(seen.get(key)===signature)return;seen.set(key,signature);render()}
const icons={heart:'<path d="M20 5c-2-2-5-2-7 0l-1 1-1-1C5 0-2 8 4 14l8 7 8-7c3-3 3-7 0-9Z"/>',flag:'<path d="M4 22V3h15l-2 4 2 4H4M9 3v4h5v4M4 7h5v4M14 3v4h4"/>',chart:'<path d="M4 21V11h4v10M10 21V7h4v14M16 21V3h4v18M2 21h20"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M7 14h3m4 0h3M7 17h3"/>',trophy:'<path d="M7 3h10v6a5 5 0 0 1-10 0V3ZM7 5H3v3a4 4 0 0 0 5 4m9-7h4v3a4 4 0 0 1-5 4M12 14v6m-5 1h10"/>',server:'<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01M12 6.5h5m-5 11h5"/>',compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5 5-3Z"/>',play:'<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4V8Z"/>',shield:'<path d="m12 2 8 3v7c0 5-8 10-8 10S4 17 4 12V5l8-3Z"/><path d="m9 12 2 2 4-5"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>'};
document.querySelectorAll('#v2-site-shell [data-icon]').forEach(node=>node.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[node.dataset.icon]||''}</svg>`);
Object.assign(words,{title:text('ASG Racing — сообщество ACC','ASG Racing — ACC community'),today:'',hourlyNav:text('Часовые гонки','Hourly races'),serversNav:text('Серверы','Servers'),teams:text('Клубы и команды','Clubs & teams'),bestlaps:text('Лучшие круги','Best laps'),fullStats:text('Полная статистика ↗','Full statistics ↗'),announcements:text('Анонсы','Announcements'),announce1:'Monza Track Guide. Ford Mustang - 1:46.225 + setup',announce2:text('Запуск раздела поддержки проекта!','The project support section is live!'),bans:text('Баны','Bans'),noResults:text('Ничего не найдено','No results'),snapshot:'V2',noData:text('Нет данных','No data')});
$('servers')?.setAttribute('aria-label',text('Список серверов','Server list'));
document.querySelectorAll('#v2-site-shell [data-copy]').forEach(node=>node.textContent=label(node.dataset.copy));
$('intro-subtitle').textContent=editorial.subtitle;
$('intro-note').innerHTML=editorial.introNote;
$('intro-note').querySelectorAll('a[href="#safety-about"],a[href="#elo-about"]').forEach(a=>{a.dataset.modal=a.hash==='#elo-about'?'elo':'safety';a.href='#'+a.dataset.modal});
const partnerBanner=$('top');
if(partnerBanner?.classList.contains('home-partner-banner')){
  const mobileArt=window.matchMedia('(max-width: 640px)'),desktopHref=partnerBanner.href;
  const updatePartnerLink=()=>{partnerBanner.href=mobileArt.matches?partnerBanner.dataset.mobileHref:desktopHref;};
  updatePartnerLink();
  mobileArt.addEventListener('change',updatePartnerLink);
  partnerBanner.querySelector('img').alt=text('Dudarev Motorsport — магазин симрейсингового оборудования. Промокод ASG.','Dudarev Motorsport — sim racing equipment. Promo code ASG.');
}
$('language').outerHTML=`<div id="v2-language" class="v2-language" aria-label="${text('Язык','Language')}"><a href="/v2/ru/" data-language="ru"${ru?' aria-current="page" class="active"':''}>RU</a><a href="/v2/en/" data-language="en"${!ru?' aria-current="page" class="active"':''}>EN</a></div>`;
try{localStorage.setItem('asgV2Language',language)}catch{}
const routeNames={championships:text('Чемпионаты','Championships'),cars:text('Машины','Cars'),fun:text('Фан-статистика','Fun statistics'),about:text('О сообществе','About the community'),instructions:text('Как играть','How to join'),documents:text('Документы','Documents')};
document.querySelectorAll('#v2-site-shell [data-site-label]').forEach(a=>{a.textContent=routeNames[a.dataset.siteLabel];if(['about','instructions','documents'].includes(a.dataset.siteLabel))a.href=classic(a.dataset.siteLabel+'/');});
document.querySelectorAll('#v2-site-shell a').forEach(a=>{
  if(siteContext().layout==='root'){
    if(a.hasAttribute('data-v1-home')){a.href=versionHref('old',location,language);return;}
    a.href=scopeSiteHref(a.getAttribute('href'),language);return;
  }
  if(a.dataset.route)a.href=classic(a.dataset.route);
  if(a.classList.contains('brand'))a.href=v2Route('',language);
  if(a.hasAttribute('data-site-home'))a.href=v2Route('',language);
  const url=new URL(a.href,location.href);
  if(url.hostname==='asgracing.ru'&&(!url.pathname.startsWith('/v2/'))){a.href=url.pathname+url.search+url.hash;if(ru&&/^\/(cars|fun-stats|about|join|news|races|hourly)(\/|$)/.test(url.pathname))a.href='/ru'+url.pathname+url.search+url.hash;}
  if(/^\/(?:ru\/)?hourly\/championship\/$/.test(new URL(a.href).pathname))a.href=classic('hourly/championship/')+new URL(a.href).search;
  if(/^\/(?:ru\/)?(?:cars|fun-stats|bans)\/$/.test(new URL(a.href).pathname))a.href=classic(new URL(a.href).pathname.replace(/^\/(?:ru\/)?/,''))+new URL(a.href).search+new URL(a.href).hash;
  if(/^\/(?:ru\/)?(?:clubs|teams(?:\/detail)?)\/$/.test(new URL(a.href).pathname)){const u=new URL(a.href);u.searchParams.delete('lang');a.href=classic(u.pathname.replace(/^\/(?:ru\/)?/,''))+u.search+u.hash;}
  if(/^\/(?:ru\/)?(?:about|join|instructions|documents(?:\/read)?|privacy|cookies)\/$/.test(new URL(a.href).pathname)){const u=new URL(a.href);u.searchParams.delete('lang');a.href=classic(u.pathname.replace(/^\/(?:ru\/)?/,''))+u.search+u.hash;}
  if(ru&&/^\/(clubs|teams\/detail|privacy|cookies|account|portal-ops|moderation)\//.test(new URL(a.href).pathname)){const u=new URL(a.href);u.searchParams.set('lang','ru');a.href=u.pathname+u.search+u.hash;}
});
document.querySelectorAll('.v2-language a').forEach(a=>{a.href=currentV2Path(a.dataset.language)});
document.querySelector('[data-v1-home]')?.addEventListener('click',event=>{const a=event.currentTarget;if(siteContext().layout==='root'){a.href=versionHref('old',location,language);return;}if(document.documentElement.dataset.v2Page){const screen=document.documentElement.dataset.v2Page;if(['account','settings','moderation','ops'].includes(screen)){a.href='/'+({settings:'account/settings',ops:'portal-ops'}[screen]||screen)+'/'+(ru?'?lang=ru':'?lang=en');return;}if(['document','documents','notfound'].includes(screen)){const id=new URLSearchParams(location.search).get('id')|| (location.pathname.endsWith('/cookies/')?'cookies':'privacy');a.href=screen==='notfound'?(ru?'/ru/':'/'):'/'+(id==='cookies'?'cookies':'privacy')+'/';if(ru&&screen!=='notfound')a.href+='?lang=ru';return;}if(screen==='instructions'||screen==='guide'){a.href=(ru?'/ru/':'/')+(new URLSearchParams(location.search).get('id')==='about'?'about':'join')+'/';return;}if(['catalog','club','team'].includes(screen)){const u=new URL(location.href);u.pathname=screen==='catalog'?'/teams/':screen==='club'?'/clubs/':'/teams/detail/';if(ru)u.searchParams.set('lang','ru');a.href=u.pathname+u.search;return;}const path=['archive','race'].includes(screen)?'races':screen==='championships'?'hourly/championship/history':screen==='championship'?'hourly/championship':screen==='fun'?'fun-stats':screen==='seasons'?'hourly/championship/history':screen==='article'?'news':screen;a.href=(ru?'/ru/':'/')+path+'/'+location.search;return;}const hashes={leaderboard:'championship',bestlaps:'bestlaps',safety:'worst-safety',clubs:'clubs-teams-stats'};a.href=(ru?'/ru/':'/')+location.search+(location.hash||'#'+hashes[tab]);});
document.querySelectorAll('.thanks-list span').forEach(node=>{node.textContent=node.textContent.trim()});
const privacy=e=>`${e?.participation_mode==='team'?text('Командная заявка и подтверждения требуют входа через Steam. Участвуя, ты соглашаешься с','Team entries and confirmations require Steam sign-in. By entering, you agree to the'):text('Для голосования используется ID браузера. Участвуя, ты соглашаешься с','Voting uses a browser ID. By entering, you agree to the')} <a href="${classic('privacy/')}">${text('условиями обработки данных','data processing terms')}</a>`;
const presentation=createPresentation({$,native,getModel:()=>model,esc,text,label,date,number,rating,car,driverHref,classic,affiliation,privacy,serverAdmission,showDialog});
const dialogFrames=[];
$('modal').addEventListener('close',()=>{if(!$('modal').open){if($('modal').dataset.kind==='track-guide')$('modal-body').replaceChildren();dialogFrames.length=0;$('site-shell').inert=false;lastTrigger=serverDialogTrigger(lastTrigger);lastTrigger?.focus?.({preventScroll:true});}});
const recentRaces=isSubpage?null:createRecentRaces({$,native,getModel:()=>model,presentation,showDialog,pushDialog,esc,text,date,number,car,classic,language});
const donationSupport=$('donations-all')?createDonationSupport({$,esc,text,language,showDialog}):null;
$('donations').tabIndex=0;$('donations').setAttribute('role','region');$('donations').setAttribute('aria-label',text('Последние донаты','Recent donations'));
if($('recent-races'))$('recent-races').textContent=text('Последние гонки','Recent races');
if($('event-calendar'))$('event-calendar').textContent=text('Календарь','Calendar');
const header=createHeader({$,native,esc,text,number,rating,driverHref,privacy,newsHref:item=>classic('news/article/')+'?slug='+encodeURIComponent(item.slug||item.id)});
const guide=createGuide({$,copy:editorial.guide});
const motion=createHomeMotion();
$('participation-note').innerHTML=privacy();
const pager=$('prev').parentElement;pager.setAttribute('role','navigation');pager.setAttribute('aria-label',text('Страницы рейтинга','Ranking pages'));
$('prev').setAttribute('aria-label',text('Предыдущая страница','Previous page'));$('next').setAttribute('aria-label',text('Следующая страница','Next page'));
$('page-jump').querySelector('[data-copy="page"]').textContent=text('Страница','Page');$('page-jump').querySelector('button').textContent=text('Перейти','Go');$('page-input').setAttribute('aria-label',text('Номер страницы','Page number'));
$('search').placeholder=text('Поиск пилота','Search drivers');$('search').setAttribute('aria-label',$('search').placeholder);
function rating(row,kind,delta=null,withLabel=false){
  row={...row?.summary,...row};
  const value=kind==='elo'?(row.elo??row.elo_rating_after??row.elo_after):(row.safety_rating_after??row.safety_rating);
  if(value==null)return '—';
  const rank=kind==='elo'?pilotRank(value,{pilot:row.public_id}):null;
  const cat=kind==='elo'?(row.elo_category_id??(value>=1350?1:value>=1250?2:value>=1150?3:value>=1050?4:value>=950?5:6)):(row.safety_category??(value>=5?'A':value>=2.5?'B':'C'));
  return `<button type="button" class="rating-badge ${kind==='elo'?'elo-'+cat:'sr sr-'+String(cat).toLowerCase()}" data-rating="${kind}" data-driver="${esc(row.public_id||'')}"${!row.public_id?' disabled':''}${rank?rankAttributes(rank):''}>${withLabel?`<span class="rating-prefix">${kind==='elo'?'ELO':'SR'}</span> `:''}${kind==='elo'?rank.name+' '+elo(value):cat+' '+Number(value).toFixed(2)}${delta==null?'':`<small class="race-rating-delta">${delta>0?'+':''}${Number(delta).toFixed(kind==='elo'?0:2)}</small>`}</button>`;
}
const carImage=id=>`/assets/v2-light/car-icons/${Number(id)}.webp`;
// The Elo coefficient of the next race, next to its points.
function showEloMultiplier(points,event,lang){
  let badge=document.getElementById('v2-elo-multiplier');
  if(!badge){
    badge=document.createElement('span');
    badge.id='v2-elo-multiplier';
    badge.className='event-badge event-elo';
    points.after(badge);
  }
  const value=eloMultiplier(event);
  badge.hidden=value===null;
  badge.textContent=value===null?'':eloText(value,lang)+' ELO';
  badge.title=eloHint(lang);
}
function car(row){const name=row.car_name||row.car_name_raw||row.favorite_car||row.favorite_car_name||'—',id=row.car_model_id??row.winner_car_model_id;return `<span class="car-cell">${id!=null?`<img ${carThumbnailAttributes(id,66)} alt="" onerror="this.hidden=true">`:''}<span>${esc(name)}</span></span>`}
function renderSupport(){
  void donationSupport?.load();
  const data=model.donations,goal=data?.goal;
  const money=(value,currency='RUB')=>{try{return new Intl.NumberFormat(ru?'ru-RU':'en-GB',{style:'currency',currency,maximumFractionDigits:0}).format(value)}catch{return number(value)}};
  if(goal&&Number(goal.goal_amount)>0){
    $('goal-name').textContent=goal.title||label('goal');$('fund-value').textContent=money(goal.raised_amount,goal.currency);
    const percent=Math.max(0,Math.min(100,Math.round(Number(goal.raised_amount)/Number(goal.goal_amount)*100)));
    $('fund-total').textContent=`${label('fundOf')} ${money(goal.goal_amount,goal.currency)}`;$('fund-percent').textContent=percent+'%';$('fund-progress').setAttribute('aria-valuenow',percent);$('fund-progress').setAttribute('aria-valuemin','0');$('fund-progress').setAttribute('aria-valuemax','100');$('fund-progress').firstElementChild.style.width=percent+'%';
    motion.run('fund',[goal.raised_amount,goal.goal_amount,goal.currency]);
  }else{$('goal-name').textContent=model.donationsError?text('Сбор временно недоступен','Fundraising data unavailable'):label('goal');$('fund-value').textContent='—';$('fund-total').textContent='';$('fund-percent').textContent='';$('fund-progress').firstElementChild.style.width='0%'}
  const items=data?.items||[];
  $('donations').innerHTML=items.slice(0,10).map(d=>{const value=String(d.created_at||'').replace(' ','T');return `<div class="donation-row"><b>${esc(d.username||d.name)}</b><strong>${esc(money(d.amount,d.currency))}</strong><time>${date(value+(/[Zz]|[+-]\d{2}:?\d{2}$/.test(value)?'':'+03:00'))}</time></div>`}).join('')||`<p class="empty">${model.donationsLoading?text('Загрузка…','Loading…'):model.donationsError?text('Донаты временно недоступны','Donations unavailable'):label('noData')}</p>`;
}
function renderStats(){
  const d=model.day,s=model.stats;$('day-driver').textContent=d?.driver||text('Нет пилота дня','No driver of the day');$('day-driver').dataset.driver=d?.public_id||'';
  const ratingSource=dayProfile||model.leaderboard.find(row=>row.public_id===d?.public_id)||d;
  $('day-ratings').innerHTML=d?rating(ratingSource,'elo',null,true)+rating(ratingSource,'sr',null,true):'';
  if(d?.public_id&&dayRequest!==d.public_id){dayRequest=d.public_id;dayProfile=null;Promise.resolve(d).then(profile=>{if(dayRequest===d.public_id){dayProfile=profile;renderStats()}}).catch(()=>{})}
  const metric=(value,title)=>`<div class="metric"><span>${title}</span><b>${number(value)}</b></div>`;
  $('metrics').innerHTML=metric(s?.drivers_total,label('pilots'))+metric(s?.races_total,label('racesCol'))+metric(countReportedPlayers(model.servers,model.serversStale),text('Пилотов онлайн','Drivers online'));
  const online=model.online,max=Math.max(1,...online.map(d=>d.value));
  $('chart').innerHTML=online.length?online.map(d=>`<div class="chart-column"><b>${number(d.value)}</b><div class="bar-track"><span style="height:${Math.max(2,d.value/max*100)}%"></span></div><small>${esc(d.label)}</small></div>`).join(''):`<p class="empty">${label('noData')}</p>`;
  document.querySelector('.stats-panel .head-note').textContent=s?.updated_at?text('Данные: ','Updated: ')+date(s.updated_at):'';
}
function renderWinner(){
  const race=model.winner;if(!race){$('winner-name').textContent=model.loading.home?text('Загрузка…','Loading…'):text('Нет завершённой гонки','No completed race');$('winner-meta').textContent='';return}
  const result=winnerExtra?.details?.results?.find(r=>r.position===1)||native().winner(race)||{},profile=winnerExtra?.profile;
  const d={...result,public_id:race.winner_public_id||result.public_id,driver:race.winner||result.driver};
  $('winner-name').textContent=d.driver||'—';$('winner-name').dataset.driver=d.public_id||'';
  $('winner-meta').innerHTML=`${esc(native().track(race.track_code||race.track))} · ${date(race.finished_at)}<br>${esc(race.winner_car_name||result.car_name||'—')}`;
  const image=document.querySelector('.winner-car');const carId=race.winner_car_model_id??result.car_model_id;
  image.hidden=carId==null;if(carId!=null)image.src=carImage(carId);image.alt=race.winner_car_name||'';
  $('winner-results').innerHTML=['wins','podiums','races'].map(key=>{const value=profile?.summary?.[key]??profile?.[key];return `<div class="metric"><span>${label(key==='races'?'racesCol':key)}</span><b>${Array.isArray(value)?'—':number(value)}</b></div>`}).join('');
  const points=result.points,eloDelta=result.elo_rating_delta,srDelta=result.safety_delta;
  $('winner-race-results').innerHTML=`<div class="winner-race-heading">${text('За последнюю гонку','Last race results')}</div><div class="winner-race-grid"><div><span>${label('points')}</span><b class="race-points">${points==null?'—':(points>0?'+':'')+number(points)}</b></div><div><span>ELO</span>${rating(d,'elo',eloDelta)}</div><div><span>SR</span>${rating(d,'sr',srDelta)}</div></div>`;
  if(race.race_id&&winnerRequest!==race.race_id){winnerRequest=race.race_id;winnerExtra=null;winnerProfile(race).then(extra=>{if(winnerRequest===race.race_id){winnerExtra=extra;renderWinner()}}).catch(()=>{})}
}
function renderEvent(){
  const anchor=document.querySelector('.event-grid');
  if(anchor&&!isSubpage){
    let spotlight=$('team-race-feature');
    if(!spotlight){spotlight=document.createElement('div');spotlight.id='v2-team-race-feature';anchor.before(spotlight);}
    spotlight.innerHTML=renderTeamRaceSpotlight([model.announcement,...(model.schedule?.items||[])],language);
    spotlight.hidden=!spotlight.innerHTML;
  }
  const a=model.announcement,button=$('race-vote');
  if(!a){document.querySelector('.upcoming-panel').style.removeProperty('--event-image');$('event-track').textContent=model.loading.hourly?text('Загрузка…','Loading…'):text('Расписание обновляется','Schedule is being updated');button.disabled=true;return}
  const kind=eventKind(a,(a.car_restriction||a.rules?.car_model)?.mode==='single_model');
  document.querySelector('.upcoming-panel').dataset.eventKind=kind;
  $('event-kind').textContent=kind==='team'?text('Командная гонка','Team race'):kind==='mono'?text('Монокласс','Single model'):kind==='championship'?text('Чемпионат','Championship'):kind==='endurance'?text('Эндюранс','Endurance'):text('Часовая гонка','Hourly race');
  $('event-track').textContent=a.track_name||native().track(a.track_code)||'—';
  $('multiplier').textContent=`×${a.points_multiplier??1} ${text('ОЧКОВ В РЕЙТИНГ','RANKING POINTS')}`;
  showEloMultiplier($('multiplier'),a,text('ru','en'));
  motion.run('points',[a.event_id,a.date,a.start_time_local,a.points_multiplier??1]);
  $('event-date').textContent=`${date(a.date&&a.start_time_local?`${a.date}T${a.start_time_local}:00+03:00`:null)} · ${a.timezone||'UTC+3'}`;
  const restriction=a.car_restriction||a.rules?.car_model,carName=restriction?.mode==='single_model'?restriction.car_model_name:text('Все машины класса GT3','All GT3 cars');
  $('event-car').textContent=carName||'—';$('event-car-image').hidden=restriction?.mode!=='single_model'||restriction?.car_model_id==null;if(!$('event-car-image').hidden)$('event-car-image').src=carImage(restriction.car_model_id);
  const server=a.server||{},rules=a.rules||{};
  $('event-facts').textContent=`${a.session?.race_duration_minutes??a.race_duration_minutes??'—'} ${text('мин','min')} · SA ${server.safety_rating_requirement??'—'} · SR ${hourlySrRequirement(a)} · ${rules.mandatory_pitstop_count??rules.mandatory_pit_stop_count??'—'} PIT`;
  $('participants').textContent=text('Участники: ','Participants: ')+number(model.votes.count);
  button.textContent=model.votes.pending?text('Сохраняем…','Saving…'):model.votes.voted?text('Ты в списке · отменить','You are registered · cancel'):text('Я хочу поехать!','I want to race!');
  button.disabled=Boolean(model.votes.pending||model.voteDisabled);button.classList.toggle('participation-active',model.votes.voted);
  $('participation-note').innerHTML=(model.votes.error?`<strong class="v2-error">${text('Не удалось обновить участие. Попробуй ещё раз.','Could not update participation. Try again.')}</strong> `:'')+privacy(a);
  if(isTeamRace(a)){
    $('participants').textContent=text('Одна команда — одна машина · админы допущены','One team — one car · admins welcome');
    button.textContent=teamEntryLabel(a,language);button.disabled=false;button.classList.remove('participation-active');
    $('participation-note').textContent=text('Регистрация и подтверждения закрываются за 10 минут до открытия сервера.','Entries and confirmations close 10 minutes before server opening.');
  }
  const file=resolveTrackBackgroundFile(a.track_code);document.querySelector('.upcoming-panel').style.setProperty('--event-image',file?`url('${trackScenes.cover(a,file)}')`:'none');
  updateClock();
  presentation.refreshEntry();
}
function updateClock(){refreshTeamRaceLinks(document,language);if(isTeamRace(model?.announcement))$('race-vote').textContent=teamEntryLabel(model.announcement,language);if(!model?.targetMs){$('race-countdown').textContent='';return}const seconds=Math.max(0,Math.floor((model.targetMs-Date.now())/1000)),days=Math.floor(seconds/86400);$('race-countdown').textContent=(days?days+text('д ','d '):'')+[Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map(v=>String(v).padStart(2,'0')).join(':')}
function serverAdmission(server){
  const restriction=serverSrRestriction(server,model?.auth);if(!restriction)return '';
  const actual=restriction.actual.toFixed(2),required=restriction.required.toFixed(2);
  return text(`Вашего SR недостаточно для входа: ваш SR ${actual}, требуется SR ${required}.`,`Your SR is too low to join: your SR ${actual}, required SR ${required}.`);
}
function renderServers(){
  const rows=orderedServers(model.servers);$('servers-up').textContent=`${model.serversStale||rows.some(s=>s.stale)?'—':rows.filter(s=>s.online).length} / ${rows.length}`;
  $('total-online').textContent=number(countReportedPlayers(rows,model.serversStale))+' '+label('players');
  replaceServerCards($('servers'),rows.map((s,i)=>{
    const name=s.key==='hourly'?text('Часовые гонки / ASG Racing Race','Hourly / ASG Racing Race'):String(s.label).replace(/^ASG Racing\s+/i,'');
    const stale=model.serversStale||s.stale, state=stale?'stale':s.online?'online':'offline';
    const session=stale?text('Данные устарели','Stale data'):s.online?serverSessionLabel(s,label):text('Не запущен','Offline');
    const hint=serverAdmission(s), pilotLabel=text('пилотов','drivers');
    const description=[s.label,session,hint].filter(Boolean).join(' · ');
    return `<button type="button" class="server-card server-widget-card${hint?' is-sr-blocked':''}" data-server="${esc(s.key)}" data-state="${state}" aria-haspopup="dialog" aria-controls="v2-modal" title="${esc(description)}">
      <span class="server-id">${String(i+1).padStart(2,'0')}</span><span class="server-name">${esc(name)}</span>
      ${serverCardPilotCount(s,{stale,useReportedPlayers:true,pilotLabel})}
      <span class="server-widget-session">${esc(s.track||'—')} · <span${state==='online'?` data-live-session="${esc(s.key)}"`:''}>${esc(session)}</span></span>
      <span class="server-admission">SA ${esc(s.sa)} · ${hint?'&#128274; ':''}SR ${esc(s.sr)}</span>
      ${hint?`<span class="server-card-sr-only">${esc(hint)}</span>`:''}
    </button>`;
  }).join('')||`<p class="empty">${text('Статусы недоступны','Server status unavailable')}</p>`);
}
// Update only clock text; do not rebuild cards or refetch positions each second.
if(needsServerStatus)setInterval(()=>{
  if(document.hidden||!model)return;
  for(const node of document.querySelectorAll('[data-live-session]')){
    const server=model.servers.find(s=>s.key===node.dataset.liveSession);
    if(server?.online&&!server.stale&&!model.serversStale&&server.server?.source==='acc-local-telemetry')node.textContent=serverSessionLabel(server,label,{compact:node.dataset.compact==='true'});
  }
},1000);
const cols={leaderboard:[['rank','#'],['driver','driver'],['elo','ELO'],['safety_rating','SR'],['points','points'],['wins','wins'],['podiums','podiums'],['races','racesCol'],['average_finish','finish'],['club','club'],['team','team']],safety:[['rank','№'],['driver','driver'],['safety_rating','SR'],['active_strikes',text('Страйки','Strikes')],['races_count','racesCol'],['total_laps',text('Всего кругов','Total laps')],['total_invalid_laps',text('Грязные круги','Invalid laps')],['total_counted_penalties',text('Автоштрафы','Auto penalties')],['total_incident_points',text('Инциденты','Incidents')]],bestlaps:[['rank','#'],['driver','driver'],['best_lap','lap'],['car_name','car'],['updated_at','date'],['session_type','session'],['elo','ELO'],['safety_rating','SR'],['club','club'],['team','team']],clubs:[['rank','#'],['display_name','teams'],['total_points','points'],['average_elo','ELO'],['average_sr','SR'],['race_count','racesCol']]};
function tableCell(row,key,index){
  if(['average_finish','total_points'].includes(key)&&row[key]!=null)return Number(row[key]).toLocaleString(document.documentElement.lang||'ru',{minimumFractionDigits:2,maximumFractionDigits:2});
  if(key==='rank'){const rank=rankingPosition(row,tab,index);return `<span class="${rank&&rank<=3?`rank-medal rank-${['gold','silver','bronze'][rank-1]}`:''}">${rank??'—'}</span>`;}
  if(key==='best_lap')return lapButton(row);
  if(key==='driver'){
    // The other tables show the ban in their own columns.
    const ban=tab==='leaderboard'&&row.is_banned?`<span class="banned-badge rank-ban">${text('ЗАБАНЕН','BANNED')}</span>`:'';
    return row.public_id?`<a href="${driverHref(row.public_id)}">${esc(row.driver||row.name)}</a>${ban}`:esc(row.driver||row.name);
  }
  if(key==='elo'||key==='safety_rating')return rating(row,key==='elo'?'elo':'sr');
  if(key==='active_strikes')return Number(row.active_strikes)>=3||row.global_banned||row.manually_banned||native().isBanned(row)?`<span class="banned-badge">${text('ЗАБАНЕН','BANNED')}</span>`:`${esc(row.active_strikes??'—')}/3`;
  if(key==='club'||key==='team')return affiliation(row,key);
  if(key==='favorite_car'||key==='car_name'){if(row.is_banned)return `<span class="banned-badge">${text('ЗАБАНЕН','BANNED')}</span>`;return key==='favorite_car'?car({car_name:row.favorite_car_name||row.favorite_car,car_model_id:row.favorite_car_model_id}):car(row)}
  if(key==='updated_at')return date(row.updated_at||row.best_lap_updated_at);
  if(key==='average_elo')return elo(row.average_elo);
  if(key==='average_sr')return row.average_sr==null?'—':Number(row.average_sr).toFixed(2);
  if(key==='session_type')return esc(row.session_type||row.best_lap_session_type||'—');
  if(key==='display_name'){const url=classic(type==='clubs'?'clubs/':'teams/detail/');return `<a href="${url}?slug=${encodeURIComponent(row.slug||'')}">${esc(row.display_name||row.name)}</a>`}
  return typeof row[key]==='number'?number(row[key]):esc(row[key]);
}
function renderTable(){
  const columns=cols[tab];let rows=tableRows;
  if(tab==='clubs'){rows=(clubSnapshot||model?.clubs)?.[type]||[];if(!Array.isArray(rows))rows=rows.items||[];rows=rows.map((r,i)=>({...r,rank:rankingPosition(r,'clubs',i)}));rows=rows.filter(r=>String(r.display_name||r.name).toLocaleLowerCase().includes($('search').value.toLocaleLowerCase()));if(sortKey)rows=[...rows].sort((a,b)=>(typeof a[sortKey]==='number'?a[sortKey]-b[sortKey]:String(a[sortKey]??'').localeCompare(String(b[sortKey]??'')))*sortDirection);tableTotal=rows.length;rows=rows.slice((page-1)*10,page*10)}
  $('rating-table').dataset.view=tab;
  const errorMessage=tableError==='query'?text('Введите имя пилота, до 100 символов.','Enter a driver name, up to 100 characters.'):
    `${text('Не удалось загрузить рейтинг.','Could not load rankings.')} <button type="button" data-table-retry>${text('Повторить','Retry')}</button>`;
  $('rating-table').innerHTML=`<thead><tr>${columns.map(([key,title])=>`<th scope="col" class="col-${key}"${sortKey===key?` aria-sort="${sortDirection>0?'ascending':'descending'}"`:''}><button type="button" data-sort="${key}">${esc(words[title]||title)}</button></th>`).join('')}</tr></thead><tbody>${tableBusy?`<tr><td colspan="${columns.length}" class="empty">${text('Загрузка…','Loading…')}</td></tr>`:tableError?`<tr><td colspan="${columns.length}" class="empty">${errorMessage}</td></tr>`:rows.length?rows.map((r,i)=>`<tr data-row="${esc(r.public_id||'')}" tabindex="${tab==='clubs'?'-1':'0'}"${r.public_id&&r.public_id===model?.viewer?' class="current-user-row" aria-current="true"':''}>${columns.map(([key])=>`<td class="col-${key}">${tableCell(r,key,(page-1)*10+i)}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${columns.length}" class="empty">${label('noResults')}</td></tr>`}</tbody>`;
  const totalPages=Math.max(1,Math.ceil(tableTotal/10));
  page=Math.max(1,Math.min(page,totalPages));
  $('table-count').textContent=`${tableTotal?(page-1)*10+1:0}–${Math.min(page*10,tableTotal)} ${label('of')} ${number(tableTotal)}`;
  $('page-links').innerHTML=paginationPages(page,totalPages).map(value=>value===null?'<span class="page-gap" aria-hidden="true">…</span>':`<button type="button" data-page="${value}" aria-label="${text('Страница','Page')} ${value}"${value===page?' aria-current="page" class="is-current"':''}${tableBusy||!tableTotal?' disabled':''}>${value===page?`<span id="v2-page-number">${value}</span>`:value}</button>`).join('');
  $('prev').disabled=page===1||tableBusy;$('next').disabled=page===totalPages||tableBusy;
  $('page-input').max=totalPages;$('page-input').value=page;$('page-input').disabled=tableBusy||!tableTotal;$('page-total').textContent=`${label('of')} ${number(totalPages)}`;$('page-jump').querySelector('button').disabled=tableBusy||!tableTotal;
  $('ranking-filters').hidden=!['bestlaps','clubs'].includes(tab);$('track-filter-label').hidden=$('lap-session-label').hidden=tab!=='bestlaps';$('club-type-label').hidden=tab!=='clubs';$('club-context-label').hidden=tab!=='clubs';
}
function renderBestlapTracks(tracks){
  if(tracks.length)$('ranking-track').innerHTML=tracks.map(t=>`<option value="${esc(t.track_code||t.track)}"${(t.track_code||t.track)===track?' selected':''}>${esc(native().track(t.track_code||t.track))}</option>`).join('');
}
function loadBestlapTracks(){
  return bestlapTrackRequest ||= bestLapTracks().then(tracks=>{
    bestlapTrackCatalog=tracks;renderBestlapTracks(tracks);
  }).catch(()=>{bestlapTrackRequest=null;return native().prepareBestlapMetadata();});
}
async function loadTable(){
  rankingRequested=true;
  if(!model||model.loading.home){tableBusy=true;renderTable();return;}
  rankingStarted=true;
  if(tab==='bestlaps')void loadBestlapTracks().catch(()=>{});
  const request=++tableRequest;
  if(tab==='clubs'){
    const selected=context;tableBusy=true;tableError=false;renderTable();
    try{const data=await catalog(selected,await native().loadClubs(selected));if(request!==tableRequest)return;clubSnapshot=data;tableError=false;}catch{if(request===tableRequest)tableError=true;}
    finally{if(request===tableRequest){tableBusy=false;renderTable();}}return;
  }
  tableBusy=true;tableError=false;renderTable();
  try{const query=$('search').value.trim();
    const live=await ranking(tab,page,track,{query,sort:sortKey,direction:sortDirection,session:lapSession});
    if(request!==tableRequest)return;
    const result=normalizeTablePage(live??await native().loadTable(tab,page,track,query,sortKey));if(request!==tableRequest)return;let rows=(result?.items||[]).map(row=>tab==='safety'?normalizeSafetyRow(row):row);
    if(result?.full){const q=$('search').value.toLocaleLowerCase();rows=rows.filter(r=>String(r.driver||r.name||'').toLocaleLowerCase().includes(q));if(sortKey)rows.sort((a,b)=>(typeof a[sortKey]==='number'?a[sortKey]-b[sortKey]:String(a[sortKey]??'').localeCompare(String(b[sortKey]??'')))*sortDirection);tableTotal=rows.length;page=Math.min(page,Math.max(1,Math.ceil(tableTotal/10)));rows=rows.slice((page-1)*10,page*10)}else tableTotal=result?.total_items??rows.length;
    if(live)page=live.page;
    tableRows=rows;
    if(tab==='leaderboard')void native().prepareAffiliations().catch(()=>{});
  }catch(error){if(request===tableRequest){tableRows=[];tableTotal=0;tableError=error?.code==='invalid_query'?'query':true}}finally{if(request===tableRequest){tableBusy=false;renderTable()}}
}
function chooseTab(next){tab=next;page=1;sortKey='';$('search').value='';document.querySelectorAll('#v2-site-shell [data-tab]').forEach(button=>{button.classList.toggle('active',button.dataset.tab===tab);button.setAttribute('aria-selected',String(button.dataset.tab===tab))});loadTable()}
async function goToPage(value){
  if(tableBusy||!Number.isInteger(value))return;
  const next=Math.max(1,Math.min(Math.max(1,Math.ceil(tableTotal/10)),value));if(next===page)return;
  const focusNumber=Boolean(document.activeElement?.closest('[data-page]'));page=next;await loadTable();
  document.querySelector('#v2-ranking .table-scroll').scrollTop=0;
  if(focusNumber)$('page-links').querySelector('[aria-current="page"]')?.focus({preventScroll:true});
}
function showDialog(title,html,trigger){if(!$('modal').open)lastTrigger=trigger||document.activeElement;$('modal').dataset.kind='';$('modal').style.removeProperty('--modal-track');$('modal-title').textContent=title;$('modal-body').innerHTML=html;if(!$('modal').open)$('modal').showModal();$('site-shell').inert=true;$('modal').querySelector('button').focus()}
function openTrackGuide(trigger){
  showDialog(label('announce1'),`<div class="track-guide-video"><iframe src="https://www.youtube.com/embed/YiEx7unBh34?rel=0" title="${esc(label('announce1'))}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div><div class="track-guide-links"><a class="button" href="https://drive.google.com/file/d/1tjLFpV_S9BeoEwFO7Bu_M3OssmFsJdtL/view" target="_blank" rel="noopener noreferrer">${text('Сетап','Setup')} ↗</a><a class="button" href="https://www.youtube.com/watch?v=YiEx7unBh34" target="_blank" rel="noopener noreferrer">${text('Смотреть на YouTube','Watch on YouTube')} ↗</a></div>`,trigger);
  $('modal').dataset.kind='track-guide';
}
function pushDialog(trigger){
  if(!$('modal').open)return;
  const body=$('modal-body'),buttons=[...body.querySelectorAll('a,button,[tabindex]')];
  dialogFrames.push({html:body.innerHTML,title:$('modal-title').textContent,titleHTML:$('modal-title').innerHTML,eyebrow:$('modal-eyebrow').textContent,kind:$('modal').dataset.kind,track:$('modal').style.getPropertyValue('--modal-track'),scroll:body.scrollTop,focus:buttons.indexOf(trigger)});
}
function closeDialog(){
  const frame=dialogFrames.pop();
  if(frame){$('modal').dispatchEvent(new Event('v2-dialog-restore'));$('modal-body').innerHTML=frame.html;$('modal-title').innerHTML=frame.titleHTML;$('modal-eyebrow').textContent=frame.eyebrow;$('modal').dataset.kind=frame.kind;frame.track?$('modal').style.setProperty('--modal-track',frame.track):$('modal').style.removeProperty('--modal-track');$('modal-body').scrollTop=frame.scroll;const focus=$('modal-body').querySelectorAll('a,button,[tabindex]')[frame.focus];(focus||$('modal').querySelector('.modal-close')).focus({preventScroll:true});return;}
  $('modal').close();$('site-shell').inert=false;lastTrigger=serverDialogTrigger(lastTrigger);lastTrigger?.focus?.({preventScroll:true})
}
function rowById(id){return tableRows.find(r=>r.public_id===id)||[dayProfile,winnerExtra?.profile,model?.day,...(winnerExtra?.details?.results||[]),...(model?.servers||[]).flatMap(s=>s.drivers||[])].find(r=>r?.public_id===id)||{public_id:id,driver:id}}
let rulesRequest=0;
function showReference(key,trigger){
  if(key==='rules'){
    const request=++rulesRequest;
    showDialog(label('rules'),`<p role="status">${text('Загружаем правила…','Loading rules…')}</p>`,trigger);
    import('/src/features/rules/rules-view.js').then(({mountRules})=>{
      if(request===rulesRequest&&$('modal').open&&$('modal').dataset.kind==='rules')mountRules($('modal-body'),language);
    }).catch(()=>{
      if(request===rulesRequest&&$('modal').open&&$('modal').dataset.kind==='rules')$('modal-body').textContent=text('Не удалось загрузить правила. Закройте окно и попробуйте ещё раз.','Rules could not be loaded. Close this window and try again.');
    });
  }
  if(key==='elo')showDialog(label('elo'),eloGuide(),trigger);
  if(key==='safety')showDialog('Safety Rating · SRv5 1.3',safetyGuide(),trigger);
  $('modal').dataset.kind=key;
  $('modal-eyebrow').textContent='ASG RACING / '+key.toUpperCase();
}
function openServers(key,trigger){
  presentation.openServer(key,trigger);
  if(!key||model?.auth?.authenticated===true)void native().refreshServers();
}
function startStream(trigger){
  const pop=$('stream-popover');if(pop.matches(':popover-open')){pop.hidePopover();return}
  if(!$('twitch-player').querySelector('iframe')){const url=new URL('https://player.twitch.tv/');url.search=new URLSearchParams({channel:'asgracing',parent:location.hostname,autoplay:'false',muted:'true'});$('twitch-player').innerHTML=`<iframe src="${esc(url.href)}" title="ASG Racing Twitch" allow="fullscreen" allowfullscreen></iframe>`}
  pop.showPopover();const rect=trigger.getBoundingClientRect(),width=Math.min(480,innerWidth-24);pop.style.width=width+'px';pop.style.left=Math.max(12,Math.min(innerWidth-width-12,rect.left-width+rect.width))+'px';pop.style.top=Math.max(12,rect.top-Math.min(340,innerHeight-24)-12)+'px';pop.style.right='auto';pop.style.bottom='auto';
}
document.addEventListener('click',event=>{
  if(event.target.closest('#v1-runtime-host'))return;
  const recent=event.target.closest('#v2-recent-races');if(recent&&recentRaces){recentRaces.open(recent);return;}
  const calendar=event.target.closest('#v2-event-calendar');if(calendar&&recentRaces){recentRaces.openCalendar(calendar);return;}
  const pageButton=event.target.closest('#v2-page-links [data-page]');if(pageButton){goToPage(Number(pageButton.dataset.page));return}
  const ratingButton=event.target.closest('button[data-rating]');if(ratingButton&&!ratingButton.disabled){const row=rowById(ratingButton.dataset.driver);presentation.openRating(row,ratingButton.dataset.rating,ratingButton);return}
  const server=event.target.closest('[data-server]');if(server){openServers(server.dataset.server,server);return}
  const driverDay=event.target.closest('#v2-day-driver');if(driverDay){presentation.openDriverDay(driverDay);return}
  const pilot=event.target.closest('#v2-winner-name');if(pilot?.dataset.driver){presentation.openDriver(rowById(pilot.dataset.driver),pilot);return}
  const row=event.target.closest('#v2-rating-table tbody tr[data-row]');if(row&&!event.target.closest('a,button,input')&&row.dataset.row){presentation.openDriver(rowById(row.dataset.row),row);return}
  const button=event.target.closest('[data-modal]');if(button&&button.closest('#v2-site-shell')){const key=button.dataset.modal;event.preventDefault();if(['rules','elo','safety'].includes(key))showReference(key,button);else if(key==='event')presentation.openEvent(button);else if(key==='online')presentation.openOnline(button);else if(key==='servers')openServers(null,button);else if(key==='announce1')openTrackGuide(button);else if(key.startsWith('announce'))showDialog(button.textContent,`<p>${text('Подробности будут опубликованы в новостях.','Details will be published in the news.')}</p><a href="${classic('news/')}">${label('news')}</a>`,button);return}
   const nextTab=event.target.closest('[data-tab],[data-ranking-nav]');if(nextTab){const selected=nextTab.dataset.tab||nextTab.dataset.rankingNav;if(isSubpage){const hashes={leaderboard:'championship',bestlaps:'bestlaps',safety:'worst-safety',clubs:'clubs-teams-stats'};location.assign(v2Route('',language)+'#'+hashes[selected]);return;}chooseTab(selected);$('ranking').scrollIntoView({block:'nearest'});return}
  if(event.target.closest('[data-table-retry]'))loadTable();
  const sort=event.target.closest('[data-sort]');if(sort){clearTimeout(searchTimer);sortDirection=sortKey===sort.dataset.sort?-sortDirection:1;sortKey=sort.dataset.sort;page=1;if(tab==='clubs')renderTable();else loadTable()}
  if(event.target.closest('[data-cookie-settings]'))window.ASGLegal?.openSettings();
   if(event.target.closest('[data-about-nav]')){if(isSubpage){location.assign(v2Route('',language)+'#about-server');return;}document.querySelector('.about-more').open=true;$('about-server').scrollIntoView({block:'start'})}
   if(event.target.closest('[data-tour-start]')){event.preventDefault();if(isSubpage){location.assign(v2Route('',language)+'#tour');return;}guide.open()}
  const stream=event.target.closest('#v2-stream-widget summary');if(stream){event.preventDefault();startStream(stream)}
  if(event.target.closest('[data-close-popover="stream-popover"]'))$('stream-popover').hidePopover();
});
$('rating-table').addEventListener('keydown',event=>{const row=event.target.closest('tr[data-row]');if(row&&event.target===row&&row.dataset.row&&['Enter',' '].includes(event.key)){event.preventDefault();presentation.openDriver(rowById(row.dataset.row),row)}});
$('race-vote').onclick=()=>isTeamRace(model.announcement)?location.assign(teamRaceUrl(model.announcement,language)):native().vote();$('prev').onclick=()=>goToPage(page-1);$('next').onclick=()=>goToPage(page+1);
$('page-jump').onsubmit=event=>{event.preventDefault();goToPage(Number($('page-input').value))};
let searchTimer;$('search').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{page=1;loadTable()},250)};
$('lap-session').innerHTML=[['',text('Все','All')],['FP',text('FP · Практика','FP · Practice')],['Q',text('Q · Квалификация','Q · Qualifying')],['R',text('R · Гонка','R · Race')]].map(([value,name])=>`<option value="${value}">${name}</option>`).join('');$('lap-session').setAttribute('aria-label',text('Сессия лучшего круга','Lap session'));
$('ranking-track').onchange=event=>{track=event.target.value;page=1;loadTable()};$('lap-session').onchange=event=>{lapSession=event.target.value;page=1;loadTable()};$('ranking-club-type').onchange=event=>{type=event.target.value;page=1;loadTable()};
$('ranking-club-context').onchange=async event=>{context=event.target.value;const selected=context;tableBusy=true;renderTable();try{const data=await catalog(context,await native().loadClubs(context));if(context===selected){clubSnapshot=data;tableError=false;page=1}}catch{if(context===selected)tableError=true}finally{if(context===selected){tableBusy=false;renderTable()}}};
$('modal').querySelector('.modal-close').onclick=closeDialog;$('modal').addEventListener('cancel',event=>{event.preventDefault();closeDialog()});$('modal').addEventListener('click',event=>{if(event.target===$('modal'))closeDialog()});
const onlineButton=document.querySelector('.online');onlineButton.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();presentation.openOnline(onlineButton)}});
subscribe(next=>{
  model=next;
  presentation.refreshDriverDay();
  changed('header',[next.auth,next.news,next.invitations,next.unreadNews],()=>header.update(next));
  if(showSidebarWidgets)changed('support',[next.donations,next.donationsLoading,next.donationsError],renderSupport);
   if(!isSubpage||['polls','poll'].includes(document.documentElement.dataset.v2Page))changed('stats',[next.day,next.stats,next.online,countReportedPlayers(next.servers,next.serversStale)],renderStats);
   if(!isSubpage){
  changed('winner',next.winner,renderWinner);
   changed('event',[next.announcement,next.votes,next.voteDisabled],renderEvent);}
  if(needsServerStatus)changed('servers',[next.servers,next.serversStale,next.auth?.authenticated,next.auth?.driver?.sr],()=>{if(showSidebarWidgets)renderServers();presentation.refreshServer();});
   if(!isSubpage){
     changed('tracks',bestlapTrackCatalog??next.tracks,()=>renderBestlapTracks(bestlapTrackCatalog??next.tracks));
     if(next.loading.homeError&&!rankingStarted){rankingStarted=true;tableBusy=false;tableError=true;renderTable();}
     else if(rankingRequested&&!rankingStarted&&!next.loading.home)loadTable();
     if(!next.loading.home)startBackground();
   }
  changed('viewer',next.viewer,renderTable);
  changed('affiliations',[next.affiliationsSize,next.affiliationsRevision??0],renderTable);
  if(tab==='clubs'&&!tableBusy)changed('clubs',[next.clubs,next.clubsError],renderTable);
  $('about-lead').innerHTML=editorial.about[0]||'';
  if(!$('about-content').innerHTML)$('about-content').innerHTML=editorial.about.slice(1).join('').replace(/(<li[^>]*>[^<]*[\s\S]*?<\/li>)/g,'<ul>$1</ul>');
});
function initialiseDocks(){
  if(!showSidebarWidgets)return;
  let saved={};try{saved=JSON.parse(localStorage.getItem('asgV2WidgetDocks'))||{}}catch{}
  const dashboard=document.querySelector('.dashboard');
  for(const [i,selector] of ['.left-column','.right-column'].entries()){
    const aside=document.querySelector(selector),content=document.createElement('div'),button=document.createElement('button'),key=i?'servers':'support';content.className='sidebar-content';content.id='v2-'+key+'-dock-content';content.append(...aside.childNodes);button.className='widget-dock-toggle';button.type='button';button.dataset.widgetDock=key;button.setAttribute('aria-controls',content.id);aside.append(button,content);
    function apply(open){aside.dataset.dockOpen=String(open);content.inert=!open;content.setAttribute('aria-hidden',String(!open));dashboard.classList.toggle(i?'right-closed':'left-closed',!open);button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',(open?text('Скрыть ','Hide '):text('Показать ','Show '))+(i?label('serverStatus'):label('support')));button.innerHTML=`<span class="dock-symbol">${open?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>':i?'▤':'♡'}</span><span class="dock-label">${i?text('Серверы','Servers'):text('Поддержка','Support')}</span><span class="dock-arrow">${open?'‹':'›'}</span>`}
    apply(typeof saved[key]==='boolean'?saved[key]:true);button.onclick=()=>{saved[key]=aside.dataset.dockOpen!=='true';apply(saved[key]);motion.refresh();try{localStorage.setItem('asgV2WidgetDocks',JSON.stringify(saved))}catch{}};
  }
  dashboard.classList.add('widgets-enhanced');
}
initialiseDocks();
if(showSidebarWidgets)mountServerPoll({panel:document.querySelector('.servers-panel'),language});
function applyHash(){
  const aliases={championship:'leaderboard',bestlaps:'bestlaps','worst-safety':'safety','clubs-teams-stats':'clubs'};
  const id=decodeURIComponent(location.hash.slice(1));
  if(aliases[id]){chooseTab(aliases[id]);$('ranking').scrollIntoView({block:'start'})}
  else if(id==='safety-about'){showReference('safety')}
  else if(model&&['rules','elo-about'].includes(id)){showReference(id==='elo-about'?'elo':'rules')}
  else if(id==='tour'){guide.open()}
  else if(id==='about-server'){document.querySelector('.about-more').open=true;$('about-server').scrollIntoView({block:'start'})}
}
window.addEventListener('hashchange',applyHash);
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),layers=document.querySelectorAll('.track-layer');let background=0,previousBackground='',backgroundStarted=false;
async function nextBackground(){if(!layers.length||document.hidden||(reduced.matches||trackScenes.limited())&&background>0)return;const file=selectRandomTrackBackgroundFile(Math.random,previousBackground),layer=layers[background%2],url=trackScenes.background(file,background),image=new Image();image.fetchPriority='low';image.src=url;try{await image.decode();}catch{return;}if(background===0)document.documentElement.style.setProperty('--asg-backdrop',`url("${url}")`);previousBackground=file;layer.style.backgroundImage=`url('${url}')`;layers.forEach(other=>other.classList.toggle('is-active',other===layer));background++}
function startBackground(){if(backgroundStarted)return;backgroundStarted=true;const start=()=>{nextBackground();if(!trackScenes.limited())setInterval(nextBackground,28000);};if(window.requestIdleCallback)requestIdleCallback(start,{timeout:2000});else setTimeout(start,0);}
setInterval(()=>{if(!document.hidden)updateClock()},1000);
const boot=$('site-shell'),loader=document.querySelector('.home-loader');
if(isSubpage||!window.asgHomeStartup){document.documentElement.classList.remove('home-booting');loader.hidden=true;boot.inert=false;}
// Buttons that any page and any window can have.
watchLapButtons();
watchSrButtons();
watchForecasts();
document.addEventListener('click',event=>{
  // Addresses in reports and appeals are written by people: such a link must never run a script.
  if(event.target.closest?.('a[href]')?.protocol==='javascript:')event.preventDefault();
},true);
const appeal=new URLSearchParams(location.search).get('srCase');
if(/^[a-f0-9]{32}$/.test(appeal||'')&&document.documentElement.dataset.v2Page!=='moderation')location.replace(appealsPage('&srCase='+appeal));
renderTable();$('race-vote').disabled=true;
if(!isSubpage){
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();loadTable();}},{rootMargin:'240px 0px'});observer.observe($('ranking'));}
  else loadTable();
}
const homeLayoutReady=isSubpage?Promise.resolve():import('./home-version.js')
  .then(({mountHomeVersion})=>mountHomeVersion({language}).ready)
  .catch(error=>{
    console.error('Homepage layout unavailable',error);
    document.documentElement.dataset.homeVersion='current';
    window.asgHomeStartup?.finish();
  });
try{await import('./runtime/home.js');applyHash();if(isSubpage)startBackground();}catch(error){console.error('V2 runtime unavailable',error);$('event-track').textContent=text('Не удалось загрузить данные','Could not load data');$('day-driver').textContent=text('Данные недоступны','Data unavailable');tableError=true;tableBusy=false;renderTable()}
if(document.documentElement.dataset.v2Page){
  const {startPage}=await import('./pages/controller.js');
  await startPage({native,presentation,showDialog,esc,text,label,date,number,rating,car,language,subscribe,serverAdmission});
}
import {installReports} from './reports/index.js';
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installReports,{once:true});else installReports();

await homeLayoutReady;
