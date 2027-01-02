import {eloAttributes} from '../../../src/ui/elo-rank.js';
import {renderPagination} from '../pagination.js';
import {trackScenes} from '../../../src/shared/track-scenes.js';
// Approved R20 club/team layout with validated public snapshot data.
import {nameInitials} from '../entity-thumbnails.js';
import {filterCatalogEntries} from '../../../src/pages/clubs-teams/catalog-model.js';
export function createEntityViews(api) {
 const {raw,state,tx,label,section,metric,num,decimal,route,pageDriver,raceRating,trackName,safeTrack,time,eloCategory,eloNumber,viewer}=api;
 const data={rankings:raw.club_rankings,entity_details:raw.entity_details};
 const titles={catalog:()=>tx('Клубы и команды','Clubs & teams'),club:()=>tx('Клуб','Club'),team:()=>tx('Команда','Team')};
 const empty=(message=tx('По выбранным условиям ничего не найдено.','Nothing matches these filters.'))=>`<p class="site-empty">${message}</p>`;
 const table=(heads,rows)=>`<div class="page-table-scroll"><table class="page-table"><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
 const tools=html=>`<div class="site-tools">${html}</div>`;
 const search=(id,value,text)=>`<label class="page-search"><span aria-hidden="true">⌕</span><input type="search" id="${id}" value="${label(value)}" placeholder="${text}" aria-label="${text}"></label>`;
 const crumb=(screen,extra='')=>`<div class="page-breadcrumb"><a href="${route()}">${tx('Главная','Home')}</a><span>/</span><b>${titles[screen]()}</b>${extra}<span class="page-snapshot">${tx('Обновлено','Updated')} · ${time(raw.entitiesUpdated)}</span></div>`;
 const intro=(title,description)=>`<section class="panel site-intro"><div><span class="eyebrow">ASG RACING</span><h1>${label(title)}</h1><p>${description}</p></div><div class="site-intro-actions"></div></section>`;
 const seo=(screen,description)=>`<section class="panel page-seo"><h2>${titles[screen]()} · ASG Racing ACC</h2><p>${description}</p></section>`;
 const safeHref=url=>url;
  function entityHref(entity,type) {return route(type,entity.slug);}
  function entityLogo(e) {return e.local_asset?`<img class="site-entity-logo" src="${label(e.local_asset)}" alt="">`:`<span class="site-entity-logo fallback" aria-hidden="true">${label(e.display_name?.slice(0,2))}</span>`;}
  const teamLimit=4;
  const size=(count,team)=>team?`${num(count)}/${teamLimit}`:num(count);
  const full=()=>tx('Состав заполнен','Team full');
  function catalogJoin(e) {
   const team=state.catalogType==='teams';
   if(team && e.members_count>=teamLimit)return `<span class="site-team-full">${full()}</span>`;
   return `<a class="button" href="${joinHref(e,team?'team':'club')}">${tx('Вступить','Join')}</a>`;
  }
  function catalogContent() {
   if(raw.catalogError)return empty(tx('Не удалось загрузить этот зачёт.','Could not load this ranking.'))+`<button class="button" type="button" data-catalog-retry>${tx('Повторить','Retry')}</button>`;
   if(raw.catalogLoading)return empty(tx('Загрузка рейтинга…','Loading ranking…'));
   const entities=data.rankings[state.catalogContext]?.[state.catalogType] || [];
   const all=filterCatalogEntries(entities,state.catalogQuery);
   return all.length?`<div class="site-catalog-grid">${all.map(e=>`<article class="site-entity-card"><div class="site-entity-heading">${entityLogo(e)}<div><span class="eyebrow">${state.catalogType==='clubs'?tx('Клуб','Club'):tx('Команда','Team')}</span><h2><a href="${entityHref(e,state.catalogType==='clubs'?'club':'team')}">${label(e.display_name)}</a></h2>${e.club?`<span>${tx('Клуб','Club')}: <a href="${entityHref(e.club,'club')}">${label(e.club.display_name)}</a></span>`:''}</div><b>#${e.position ?? '—'}</b></div><div class="site-entity-stats"><span><b>${num(e.total_points)}</b>${tx('очков','points')}</span><span><b>${size(e.members_count,state.catalogType==='teams')}</b>${tx('пилотов','drivers')}</span><span><b><span${eloAttributes(e.average_elo)}>${eloNumber(e.average_elo)}</span></b>ELO</span><span><b><span class="rating-badge sr sr-${e.average_sr>=5?'a':e.average_sr>=2.5?'b':'c'}">${decimal(e.average_sr)}</span></b>SR</span></div><div class="site-entity-card-actions"><a class="button" href="${entityHref(e,state.catalogType==='clubs'?'club':'team')}">${tx('Состав и результаты','Roster & results')} ↗</a>${catalogJoin(e)}</div></article>`).join('')}</div>`:empty();
  }
  function catalogView() {return crumb('catalog')+intro(titles.catalog(),tx('Сообщества, составы и общий результат на серверах ASG Racing.','Communities, rosters and collective results on ASG Racing servers.'))+section(tx('Каталог и рейтинг','Catalog & ranking'),tools(`<div class="club-switch" role="group" aria-label="${titles.catalog()}">${['clubs','teams'].map(k=>`<button type="button" class="button" data-site-catalog="${k}" aria-pressed="${state.catalogType===k}">${k==='clubs'?tx('Клубы','Clubs'):tx('Команды','Teams')}</button>`).join('')}</div>`+search('site-catalog-search',state.catalogQuery,tx('Название клуба или команды','Club or team name'))+`<label>${tx('Зачёт','Ranking')}<select id="site-catalog-context">${['general','hourly','championship'].map(k=>`<option value="${k}"${k===state.catalogContext?' selected':''}>${k==='general'?tx('Общий','General'):k==='hourly'?tx('Часовые гонки','Hourly races'):tx('Чемпионат','Championship')}</option>`).join('')}</select></label>`)+`<div id="site-catalog-content">${catalogContent()}</div>`)+seo('catalog',tx('Каталог клубов и команд ASG Racing: составы пилотов, рейтинг, очки, ELO и Safety Rating.','ASG Racing club and team catalog: driver rosters, rankings, points, ELO and Safety Rating.'));}
  function thumbnail(name,{id,asset,team=false}={}) {
   return `<span class="entity-miniature${team?' team-miniature':''}"${id?` data-entity-avatar="${label(id)}"`:''} aria-hidden="true"><span>${label(nameInitials(name,team))}</span>${asset?`<img src="${label(asset)}" alt="" loading="lazy" decoding="async">`:''}</span>`;
  }
  function rosterContent(entity) {
   const list=(entity.roster || []).filter(d=>d.display_name.toLowerCase().includes(state.rosterQuery.trim().toLowerCase()));
   return list.length?table([tx('Пилот','Driver'),tx('Роль','Role'),'ELO','SR'],list.map(d=>`<tr${viewer().authenticated&&d.public_id===viewer().publicId?' class="current-user-row"':''}><td><span class="entity-roster-name">${thumbnail(d.display_name,{id:d.public_id})}${pageDriver({...d,driver:d.display_name})}</span></td><td>${d.role==='head'?tx('Руководитель','Head'):d.role==='captain'?tx('Капитан','Captain'):tx('Участник','Member')}</td><td>${raceRating({...d,driver:d.display_name},'elo')}</td><td>${raceRating({...d,driver:d.display_name},'sr')}</td></tr>`).join('')):empty();
  }
  function entityView(type,id) {
   const e=data.entity_details[(type==='club'?'clubs/':'teams/')+id];if(!e)return crumb(type)+empty(tx('Клуб или команда не найдены.','Club or team not found.'));
   const r=e.rating || {}, recent=(e.recent_races || []);
   return crumb(type,`<a href="${route('catalog')}">← ${titles.catalog()}</a>`)+`<section class="panel site-entity-hero">${entityLogo(e)}<div><span class="eyebrow">${titles[type]()}</span><h1>${label(e.display_name)}</h1><p>${label(e['description_'+api.lang] || e.description_ru || e.description_en || tx('Описание не опубликовано.','No published description.'))}</p>${e.club?`<span>${tx('Клуб','Club')}: <a class="entity-link" href="${entityHref(e.club,'club')}">${label(e.club.display_name)}</a></span>`:''}</div><div class="site-entity-hero-rank"><span>${tx('Место в общем зачёте','General ranking')}</span><b>#${r.position ?? '—'}</b>${e.website_url?`<a href="${label(safeHref(e.website_url))}" target="_blank" rel="noopener">${tx('Сайт','Website')} ↗</a>`:''}</div></section>${joinBar(e,type)}<div class="panel site-summary">${metric(tx('Пилоты','Drivers'),size(r.members_count,type==='team'))}${metric(tx('Очки','Points'),num(r.total_points))}${metric(tx('Гонки','Races'),num(r.race_count))}${metric(tx('Средний ELO','Average ELO'),`<span${eloAttributes(r.average_elo)}>${eloNumber(r.average_elo)}</span>`)}${metric(tx('Средний SR','Average SR'),`<span class="rating-badge sr sr-${r.average_sr>=5?'a':r.average_sr>=2.5?'b':'c'}">${decimal(r.average_sr)}</span>`)}</div><div class="site-detail-grid"><div>${section(tx('Состав','Roster'),tools(search('site-roster-search',state.rosterQuery,tx('Поиск пилота','Search driver')))+`<div id="site-roster-content">${rosterContent(e)}</div>`)}</div><div>${section(tx('Последние командные результаты','Recent collective results'),`<div id="site-entity-races">${recentContent(e)}</div>`)}${e.teams?.length?section(tx('Команды клуба','Club teams'),`<div class="site-linked-list">${e.teams.map(t=>`<a href="${entityHref(t,'team')}"><span class="entity-team-name">${thumbnail(t.display_name,{asset:t.local_asset,team:true})}<span class="entity-name-text">${label(t.display_name)}</span></span> <span>↗</span></a>`).join('')}</div>`):''}</div></div>`+seo(type,tx('Профиль сообщества ASG Racing: состав, командные очки, рейтинг и история результатов.','ASG Racing community profile: roster, collective points, rankings and result history.'));
  }
 // The account page confirms and sends; these links only carry the target.
 function accountHref(values) {const query=new URLSearchParams(values);if(api.lang==='ru')query.set('lang','ru');return `/account/?${label(query.toString())}`;}
 function joinHref(e,type) {return accountHref({membership_type:type,membership_target:e.public_id,membership_name:e.display_name});}
 function joinBar(e,type) {
   const club=type==='club',user=viewer();
   const member=user.authenticated && e.roster?.some(row=>row.public_id===user.publicId);
   if(member || (!club && e.roster?.length>=teamLimit)) {
     const message=member?(club?tx('Вы в этом клубе','You are in this club'):tx('Вы в этой команде','You are on this team')):full();
     return `<section class="panel site-join-bar"><strong>${message}</strong><div class="site-join-actions">${entityActions(e,type)}</div></section>`;
   }
   return `<section class="panel site-join-bar"><div><span class="eyebrow">${tx('Вступление','Joining')}</span><strong>${club?tx('Хотите ездить за этот клуб?','Want to race for this club?'):tx('Хотите ездить в этой команде?','Want to race for this team?')}</strong><p>${club?tx('Заявку рассмотрит руководитель клуба. Ваши очки пойдут клубу со следующей гонки после одобрения.','The club head reviews the request. Your points go to the club from the next race after approval.'):tx('Заявку рассмотрит капитан. В команде до 4 пилотов; очки идут команде со следующей гонки.','The captain reviews the request. A team has up to 4 drivers; points count from the next race.')}</p></div><div class="site-join-actions"><a class="button primary" href="${joinHref(e,type)}">${tx('Подать заявку','Request to join')}</a>${entityActions(e,type)}</div></section>`;
 }
 function entityActions(e,type) {
   const link=(values,text)=>`<a class="button" href="${accountHref(values)}">${text}</a>`;
   return link({affiliation_action:type==='club'?'request':e.club?'detach':'invite',affiliation_target:e.public_id,affiliation_name:e.display_name},type==='club'?tx('Заявка на привязку команды','Request team affiliation'):e.club?tx('Управление привязкой клуба','Manage club affiliation'):tx('Пригласить команду в мой клуб','Invite team to my club'));
 }
 function recentContent(e) {
   const rows=e.recent_races || [],max=Math.max(1,Math.ceil(rows.length/10));state.entityRacePage=Math.max(1,Math.min(state.entityRacePage,max));
   if(!rows.length)return empty(tx('Зачтённых гонок пока нет.','No counted races yet.'));
   return `<div class="site-linked-list">${rows.slice((state.entityRacePage-1)*10,state.entityRacePage*10).map(r=>`<button type="button" data-page-race="${label(r.race_uid)}"><span class="entity-result-track"><img class="entity-track-miniature" ${trackScenes.thumb(r,safeTrack(r))} alt=""><b>${label(trackName(r.track_code))}</b><small>${time(r.race_started_at)}</small></span><span><b>${num(r.points)}</b> ${tx('очков','points')} ↗</span></button>`).join('')}</div><p class="page-help">${tx('Опубликованные результаты зачтённых гонок.','Published results of counted races.')}</p>`+(max>1?`${renderPagination({name:'entity',page:state.entityRacePage,total:rows.length,size:10,tx,previous:'data-entity-races-step="-1"',next:'data-entity-races-step="1"'})}`:'');
 }
 return {catalogView,catalogContent,entityView,rosterContent,recentContent};
}
