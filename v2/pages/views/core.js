import {raceVenue} from '../../../src/shared/server-display-name.js';
import {splitBadges} from '../../../src/ui/split-elo.js';
import {eloAttributes,pilotRank,rankAttributes} from '../../../src/ui/elo-rank.js';
import {lapButton} from '../../../src/ui/laps.js';
import {banReason} from '../../../src/shared/ban-term.js';
import {resolveTrackBackgroundFile} from "../../../src/features/server-status/track-background.js";
import {profileRaces} from '../../profile-races.js';
import {hourlySrRequirement} from '../../../src/features/hourly/entry-requirements.js';
import {renderPagination} from '../pagination.js';
import {carThumbnailAttributes} from '../../../src/shared/image-thumbnails.js';
// Approved R13-R19 presentation. Data and actions are injected by the live adapter.
import {renderTeamRaceSpotlight,teamEntryLabel} from '../../../src/shared/team-racing-discovery.js';
import {trackScenes} from '../../../src/shared/track-scenes.js';
import {eloMultiplier,eloText,eloHint,eloDurationPanel} from '../../elo-duration.js';
import {teamRaceUrl} from '../../../src/shared/team-racing-client.js';
import {localizeAchievementDescription} from '../../../src/pages/driver/achievements-model.js';
import {levelsHtml,shelfHtml} from '../../../src/pages/driver/trophies.js';
export function createPageViews(api) {
 const {raw,fixture,state,view,center,lang,tracks,participation,route,ruEn,escape,number,time,
 eloCategory,eloNumber,entityLink,eventKind,eventKindLabel,eventStart,countdownText,
 votingPrivacy,carMarkup,ratingDetail,extraPages}=api;
  const tx = ruEn;
  const trackName = code => tracks[code] || code || '—';
  const trackCode = item => item.track_code || item.track || 'silverstone';
  const safeTrack = item => /^[a-z0-9_]+$/.test(trackCode(item)) ? trackCode(item) : 'silverstone';
  const label = value => escape(value ?? '—');
  const metric = (name,value,note='',key='') => `<div class="page-metric"${['points','races','wins','podiums'].includes(key)?' data-profile-key-metric':''}><span>${name}</span><b>${value}</b>${note?`<small>${note}</small>`:''}</div>`;
  const section = (title,body,extra='',className='') => `<section class="panel page-panel ${className}"><div class="panel-head"><h2>${title}</h2>${extra}</div>${body}</section>`;
  const num = value => value==null?'—':typeof value==='object'?(value.active==null?'—':`${value.active} / ${value.maximum ?? '—'}`):Number.isFinite(Number(value))?number(value):'—';
  const decimal = value => value==null?'—':Number(value).toFixed(2);
  const delta = (value,digits=0) => value==null?'—':`<span class="${value>=0?'positive':'negative'}">${value>0?'+':''}${Number(value).toFixed(digits)}</span>`;
  function pageDriver(d, css='') {const name=label(d.driver || d.winner || d.name),profileLabel=css.includes('recent-profile-link')?tx('Открыть профиль пилота','Open driver profile')+': '+name:name;return d.public_id?`<a class="${css}" href="${route('driver',d.public_id)}" title="${profileLabel}" aria-label="${profileLabel}">${name}</a>`:`<span class="${css}">${name}</span>`;}
  function raceBestLapId(r) {
    if(r.partial)return null;
    const rows=r.results || [],recent=fixture.recent.find(v=>v.race_id===r.race_id),official=r.best_lap_public_id || recent?.best_lap_public_id;
    if(official)return official;
    const name=r.best_lap_driver || recent?.best_lap_driver,byName=rows.filter(d=>name&&d.driver===name);
    if(byName.length===1)return byName[0].public_id;
    const lap=r.best_lap || recent?.best_lap,byLap=rows.filter(d=>lap&&d.best_lap===lap&&/\d/.test(lap)&&lap!=='0:00.000');
    return byLap.length===1?byLap[0].public_id:null;
  }
  function raceRating(d,kind) {
    const value=kind==='elo'?d.elo:(d.safety_rating_after ?? d.safety_rating), category=kind==='elo'?eloCategory(d):(d.safety_category || (value>=5?'A':value>=2.5?'B':'C'));
    if(value==null)return '—';
    const tag=d.public_id?'button':'span',action=d.public_id?` type="button" data-rating-kind="${kind}" data-rating-driver="${label(d.public_id)}"`:'';
    const srPolicy=kind==='sr'&&d.safety_calculation_version==='sr_variant_a_v1'
      ?tx('SRv4 · круги, дистанция и подтверждённые эпизоды','SRv4 · laps, distance and verified episodes'):'';
    const rank=kind==='elo'?pilotRank(value,{pilot:d.public_id,race:d.race_id}):null;
    return `<${tag}${action}${srPolicy?` title="${label(srPolicy)}"`:''} class="rating-badge ${kind==='elo'?'elo-'+category:'sr sr-'+category.toLowerCase()}"${rank?rankAttributes(rank):''}>${rank?rank.name+' '+eloNumber(value):category+' '+decimal(value)}${kind==='sr'&&d.safety_delta!=null?`<small class="race-rating-delta">${delta(d.safety_delta,2)}</small>`:''}</${tag}>`;
  }
  function championshipTeaser(e) {
    const next=(raw.upcoming||raw.schedule.items).filter(item=>item.competition_mode==='championship'&&eventStart(item)>=eventStart(e)).sort((a,b)=>eventStart(a)-eventStart(b))[0];
    const championship=e.championship || (next?.championship_slug ? {slug:next.championship_slug,title:next.championship_title} : null);
    if(!championship)return '';
    if(!next&&raw.scheduleUnavailable)return section(tx('Чемпионат','Championship'),`<p class="page-help">${tx('Расписание временно недоступно.','The schedule is temporarily unavailable.')}</p><button type="button" class="button" data-reload>${tx('Повторить','Retry')}</button>`,'','page-championship');
    if(!next)return section(tx('Чемпионат','Championship'),`<p class="page-help">${tx('Следующий этап ещё не опубликован.','The next round has not been published yet.')}</p>`,'','page-championship');
    return card(next,true,{championship});
  }
  function eventData(id) {return [raw.event,...raw.schedule.items].find(e=>e?.event_id===id);}
  function entryLocked(e) {return e.voting_disabled===true || participation[e.event_id]?.pending===true || raw.hourlyVotesLoading===true;}
  function participantCount(e) {
    if(e.participation_mode==='team') {
      const maximum=e.max_drivers || e.rules?.max_drivers_count;
      return `<span class="page-participants">${tx('Командная гонка','Team race')}${maximum?` · ${tx('до','up to')} ${Number(maximum)} ${tx('пилотов в экипаже','drivers per crew')}`:''}</span>`;
    }
    return `<span class="page-participants" data-page-participants="${label(e.event_id)}">${tx('Участники','Participants')}: <b>${num(participation[e.event_id]?.count)}</b></span>`;
  }
  function joinControls(e,{count=true,disclosure=true}={}) {
    const privacy=disclosure?`<span class="entry-disclosure">${votingPrivacy(e)}</span>`:'';
    if(e.participation_mode==='team')return `<a class="button primary" data-team-cutoff="${label(e.closes_at || e.registration_closes_at)}" data-team-closed="${e.registration_closed === true}" href="${label(teamRaceUrl(e,lang))}">${label(teamEntryLabel(e,lang))} ↗</a><span class="page-help">${tx('Закрытие заявок','Entries close')}: ${time(e.closes_at || e.registration_closes_at)} · ${tx('за 10 минут до открытия сервера','10 minutes before server opening')}</span>`;
    const locked=entryLocked(e), joined=participation[e.event_id]?.voted===true,pending=participation[e.event_id]?.pending===true;
    return `<button class="button primary${joined?' is-voted':''}" type="button" data-page-join="${label(e.event_id)}" aria-pressed="${joined}"${locked?' disabled':''}>${pending?tx('Сохраняем…','Saving…'):e.voting_disabled===true?tx('Запись недоступна','Entry unavailable'):raw.hourlyVotesLoading?tx('Проверяем участие…','Checking entry…'):joined?tx('Ты в списке · отменить','You are in · cancel'):tx('Я хочу поехать!','I want to race!')}</button>${count?participantCount(e):''}${privacy}`;
  }
  function eloBadge(e) {
    const value=eloMultiplier(e);
    return value===null?'':`<span class="page-points page-elo" title="${eloHint(lang)}">${eloText(value,lang)} ELO</span>`;
  }
  function card(e,hero=false,{championship=null}={}) {
    const trackFile = resolveTrackBackgroundFile(trackCode(e));
    const trackImage = trackScenes.cover(e,trackFile,hero&&!championship);
    const kind=eventKind(e),car=e.car_restriction,start=time(new Date(eventStart(e)).toISOString());
    const carName=car?.mode==='single_model'?car.car_model_name:tx('Все машины класса','All cars in class')+' '+(e.server?.car_group || 'GT3');
    const carData=`<div class="page-car-name">${label(carName)}${car?.mode==='single_model'?`<img ${carThumbnailAttributes(car.car_model_id,80)} alt="">`:''}</div>`;
    const raceData=`<span class="event-race-data"><b>${e.race_duration_minutes ?? e.session?.race_duration_minutes ?? '—'} ${tx('мин','min')}</b> · SA ${e.server?.safety_rating_requirement ?? '—'} · SR ${hourlySrRequirement(e)} · ${tx('Питстопы','Pitstops')}: ${e.rules?.mandatory_pitstop_count ?? e.event_rules_overrides?.mandatoryPitstopCount ?? '—'}</span>`;
    const links=championship?`<a href="${route('championship',e.championship_slug||championship.slug)}">${tx('Чемпионат','Championship')} ↗</a><a href="${route('seasons')}">${tx('История','History')} ↗</a>`:'';
    return `<article class="page-event-card kind-${kind}${hero?' feature-event':''}${hero&&!championship?' hero-event':''}${championship?' page-championship':''}" style="--page-track:url('${trackImage}')">
      <div class="page-event-label"><div class="event-heading-copy"><span class="eyebrow">${championship?tx('Ближайший этап','Next round'):hero?tx('Ближайший старт','Next start'):label(start)}</span>${championship?`<span class="event-season" title="${label(championship.title)}">${label(championship.title)}</span>`:''}</div><div class="event-label-clock"><span class="event-kind kind-${kind}">${eventKindLabel(kind)}</span><span class="race-countdown" data-page-countdown="${label(e.event_id)}">${countdownText(e)}</span></div></div>
      <div class="page-event-content"><h${hero?'2':'3'}>${label(e.track_name || trackName(e.track_code))}</h${hero?'2':'3'}><div class="page-boosts"><span class="page-points points-pulse">×${Number(e.points_multiplier)||1} ${tx('ОЧКОВ В РЕЙТИНГ','RANKING POINTS')}</span>${eloBadge(e)}</div>${hero?`<div class="page-event-date">${label(start)} · ${label(e.timezone || 'UTC+3')}</div>`:carData}</div>
      ${hero?`<div class="event-car-rules">${carData}${raceData}</div><div class="event-prejoin"><div class="event-footer-links"><button class="text-link" type="button" data-page-weather="${label(e.event_id)}">${tx('Погода','Weather')} ↗</button>${links}</div>${participantCount(e)}</div>`:`<div class="page-event-facts">${raceData}${participantCount(e)}</div>`}
      <div class="page-event-actions">${joinControls(e,{count:false,disclosure:false})}<button type="button" class="button page-details" data-page-event="${label(e.event_id)}">${tx('Подробнее','Details')} ↗</button></div>
      <div class="event-card-footer"><p class="entry-disclosure">${votingPrivacy(e)}</p></div>
    </article>`;
  }
  function calendar() {
    const [year,month]=state.month.split('-').map(Number), first=new Date(Date.UTC(year,month-1,1)), count=new Date(Date.UTC(year,month,0)).getUTCDate(), offset=(first.getUTCDay()+6)%7;
    const events=raw.schedule.items.filter(e=>e.date.startsWith(state.month));
    const races=fixture.recent.filter(r=>(r.date || r.finished_at.slice(0,10)).startsWith(state.month));
    const monthLabel=new Intl.DateTimeFormat(lang==='ru'?'ru-RU':'en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(first);
    let cells=Array.from({length:offset},()=>'<div class="calendar-day is-outside" aria-hidden="true"></div>');
    for(let day=1;day<=count;day++) {
      const date=`${state.month}-${String(day).padStart(2,'0')}`, starts=events.filter(e=>e.date===date), finishes=races.filter(r=>(r.date || r.finished_at.slice(0,10))===date);
      cells.push(`<div class="calendar-day${date===raw.event?.date?' snapshot-day':''}"><span class="calendar-date">${day}</span>${starts.map(e=>`<button type="button" class="calendar-entry kind-${eventKind(e)}" data-page-event="${label(e.event_id)}" title="${label(e.track_name)} · ${label(e.start_time_local)}">${trackScenes.calendar(e)}<b>${label(e.start_time_local)}</b>${trackScenes.label(e,label(e.track_name || trackName(e.track_code)))}</button>`).join('')}${finishes.slice(0,2).map(r=>`<button type="button" class="calendar-entry is-finished" data-page-race="${label(r.race_id)}" title="${label(trackName(trackCode(r)))}">${trackScenes.calendar(r)}<b>✓</b>${trackScenes.label(r,label(trackName(trackCode(r))))}</button>`).join('')}</div>`);
    }
    while(cells.length<42)cells.push('<div class="calendar-day is-outside" aria-hidden="true"></div>');
    return section(tx('Календарь гонок','Race calendar'),`<div class="calendar-controls"><button type="button" data-month-step="-1" aria-label="${tx('Предыдущий месяц','Previous month')}">‹</button><b>${monthLabel}</b><button type="button" data-month-step="1" aria-label="${tx('Следующий месяц','Next month')}">›</button><button type="button" data-month-reset>${tx('Текущий месяц','Current month')}</button></div><div class="calendar-grid">${tx('Пн Вт Ср Чт Пт Сб Вс','Mon Tue Wed Thu Fri Sat Sun').split(' ').map(v=>`<span class="calendar-weekday">${v}</span>`).join('')}${cells.join('')}</div><p class="page-help calendar-legend">${['hourly','monoclass','championship','endurance','team'].map(kind=>`<span class="legend-kind kind-${kind}"><i></i>${eventKindLabel(kind)}</span>`).join('')}<span>✓ ${tx('Завершённая гонка','Completed race')}</span><span>${tx('Даты из опубликованного расписания','Dates from the published schedule')}</span></p>`,'','page-calendar');
  }
  function updateCompletedRaces() {
    const days=view.querySelectorAll('.page-calendar .calendar-day');
    const template=document.createElement('template');
    template.innerHTML=calendar();
    const replacements=template.content.querySelectorAll('.calendar-day');
    for(const [index,day] of days.entries()){
      day.querySelectorAll('.calendar-entry.is-finished').forEach(entry=>entry.remove());
      day.append(...replacements[index].querySelectorAll('.calendar-entry.is-finished'));
    }
  }
  function recent() {
    if(raw.recentLoading)return section(tx('Последние гонки','Recent races'),
      `<p class="page-help" role="status">${tx('Загрузка результатов…','Loading results…')}</p>`,'','page-recent');
    if(raw.recentUnavailable)return section(tx('Последние гонки','Recent races'),
      `<p class="page-help">${tx('Архив временно недоступен.','The archive is temporarily unavailable.')}</p><button type="button" class="button" data-hourly-recent-retry>${tx('Повторить','Retry')}</button>`,'','page-recent');
    state.recentPage=Math.max(1,Math.min(state.recentPage,Math.ceil(fixture.recent.length/5)||1));
    const races=fixture.recent.slice((state.recentPage-1)*5,state.recentPage*5);
    return section(tx('Последние гонки','Recent races'),`<div class="page-recent-list">${races.map(r=>`<article class="page-recent-race" data-page-race="${label(r.race_id)}" tabindex="0" role="button" aria-label="${label(raceVenue(r,trackName(trackCode(r))))} · ${tx('Открыть результаты','Open results')}"><img class="recent-track-image" ${trackScenes.thumb(r,safeTrack(r))} alt=""><div class="recent-content"><div class="recent-titleline"><b class="recent-circuit" title="${label(raceVenue(r,trackName(trackCode(r))))}">${label(raceVenue(r,trackName(trackCode(r))))}</b><span class="recent-winner"><span>${tx('Победитель','Winner')}</span> ${pageDriver({public_id:r.winner_public_id,driver:r.winner},'recent-profile-link')}</span><span${r.average_elo==null?` class="rating-badge recent-average-elo" title="${tx('Средний ELO заезда','Average race ELO')}"`:eloAttributes(r.average_elo).replace('class="','class="recent-average-elo ')}>ELO <b>${eloNumber(r.average_elo)}</b></span></div><div class="recent-metaline"><span>${time(r.finished_at)}</span><span>· ${r.participants_count} ${tx('пилотов','drivers')}</span><span class="recent-best-lap">· <b class="best-lap-value">${label(r.best_lap)}</b>${r.best_lap_public_id?` ${pageDriver({public_id:r.best_lap_public_id,driver:r.best_lap_driver},'recent-lap-author recent-profile-link')}`:''}</span></div></div><span class="recent-open" aria-hidden="true">↗</span></article>`).join('')}</div>${renderPagination({name:'recent',page:state.recentPage,total:fixture.recent.length,size:5,tx,previous:'data-recent-page="-1"',next:'data-recent-page="1"'})}`,'','page-recent');
  }
  function hourlyClubRows() {
    const kind=state.clubType==='clubs'?'club':'team', rows=raw.club_rankings?.hourly?.[state.clubType] || [];
    return rows.slice(0,5).map((c,i)=>`<div><b>${c.position ?? i+1}</b><a href="${route(kind==='club'?'club':'team',c.slug)}">${label(c.display_name)}</a><span>${num(c.total_points ?? c.points)} ${tx('очков','points')}</span></div>`).join('') || (raw.hourlyClubs==='failed'?`<p class="page-help">${tx('Рейтинг временно недоступен.','Rankings temporarily unavailable.')}</p><button type="button" class="button" data-hourly-clubs-retry>${tx('Повторить','Retry')}</button>`
      :`<p class="page-help">${raw.hourlyClubs==='loading'?tx('Загрузка рейтинга…','Loading rankings…'):tx('Данные пока не опубликованы.','No published data yet.')}</p>`);
  }
  function hourlyClubs() {
    return section(tx('Клубы и команды · Гонки дня','Clubs & teams · Daily races'),`<div class="page-rank-clubs">${hourlyClubRows()}</div>`,`<div class="club-switch" role="group" aria-label="${tx('Клубы или команды','Clubs or teams')}">${['clubs','teams'].map(kind=>`<button class="button" type="button" data-club-type="${kind}" aria-pressed="${state.clubType===kind}">${kind==='clubs'?tx('Клубы','Clubs'):tx('Команды','Teams')}</button>`).join('')}</div>`,'hourly-clubs');
  }
  function hourlyView() {
    const next=raw.event, upcoming=raw.upcoming||raw.schedule.items;
    const slots=upcoming.filter(e=>e.event_id!==next?.event_id).slice(0,3);
    const feature=next ? card(next,true)+championshipTeaser(next) : section(tx('Расписание','Schedule'),
      `<p class="page-help">${tx('Ближайшая гонка ожидает подтверждения.','The next race is awaiting confirmation.')}</p>`);
    return `<div class="page-breadcrumb"><a href="${route()}">${tx('Главная','Home')}</a><span>/</span><b>${tx('Гонки дня','Daily races')}</b><span class="page-snapshot">${tx('Обновлено','Updated')} · ${time(fixture.captured_at)}</span></div><div data-one-shot-place hidden></div>${renderTeamRaceSpotlight([next,...upcoming],lang)}<div class="hourly-feature-grid">${feature}</div>${section(tx('Ближайшие события','Upcoming events'),`<div class="page-slot-grid">${slots.map(e=>card(e)).join('')}</div>`)}${eloDurationPanel(next,lang)}<div class="hourly-bottom-grid">${calendar()}${recent()}</div>${hourlyClubs()}<section class="panel hourly-intro"><div><span class="eyebrow">ASG RACING / HOURLY</span><h1>${tx('Часовые гонки ASG Racing','ASG Racing hourly races')}</h1><p>${tx('Ежедневные гонки, понятные условия и борьба за рейтинг.','Daily races, clear conditions and a battle for ranking points.')}</p></div><div><span>${tx('Выбери событие → проверь допуск → выходи на старт','Choose an event → check eligibility → race')}</span><button type="button" class="text-link" data-modal="rules">${tx('Правила участия','Participation rules')} ↗</button></div></section><section class="panel page-seo"><h2>${tx('Часовые гонки Assetto Corsa Competizione','Assetto Corsa Competizione hourly races')}</h2><p>${tx('Расписание ASG Racing помогает выбрать трассу, машину и время старта. В деталях события доступны сессии, требования допуска, погода и полные правила питстопа. Результаты связаны с профилями пилотов и историями ELO и Safety Rating.','The ASG Racing schedule helps you choose a circuit, car and start time. Event details include sessions, eligibility, weather and full pitstop rules. Race results link to driver profiles and ELO and Safety Rating histories.')}</p><p>${tx('Данные из опубликованного расписания.','Data from the published schedule.')}</p></section>`;
  }
  function picker(p,kind) {
    const laps=p[kind==='lap'?'best_laps_by_track':'average_pace_by_track'] || [], key=kind==='lap'?'track':'paceTrack';
    const chosen=laps.find(l=>(l.track_code || l.track)===state[key]) || laps[0];
    state[key]=chosen?.track_code || chosen?.track || '';
    const display=kind==='lap'?chosen?.best_lap:chosen?.average_pace;
    const cell=(name,value,hint='')=>`<span${hint?` title="${hint}"`:''}>${name}<b>${label(value)}</b></span>`;
    const session=code=>({R:tx('Гонка','Race'),Q:tx('Квалификация','Qualifying'),FP:tx('Практика','Practice')})[code]||'';
    const best=kind==='lap';
    let title,facts='',below='';
    if(best) {
      title=tx('Лучший круг','Best lap');
      if(chosen)facts=cell(tx('Дата','Date'),time(chosen.best_lap_updated_at))+(chosen.other_sessions||[]).map(other=>cell(label(other.session),other.lap,session(other.session))).join('');
      below=carMarkup(chosen?.best_lap_car_name || '—',chosen?.best_lap_car_model_id);
    }else{
      title=tx('Типичный темп','Typical pace');
      if(display)facts=cell(tx('Погода','Weather'),chosen.weather)+cell(tx('Гонок','Races'),chosen.races)+cell(tx('Кругов','Laps'),chosen.laps);
      const note=chosen?.preliminary?tx('предварительно','preliminary'):chosen&&!display?tx('Недостаточно кругов','Not enough laps'):'';
      if(note)below=`<span class="lap-note">${note}</span>`;
    }
    return `<div class="page-lap-card ${best?'is-lap':'is-pace'}"><span class="eyebrow">${title}</span><select data-profile-track="${kind}" aria-label="${best?tx('Трасса лучшего круга','Best lap circuit'):tx('Трасса среднего темпа','Average pace circuit')}"${laps.length?'':' disabled'}>${laps.map(l=>`<option value="${label(l.track_code || l.track)}"${(l.track_code || l.track)===state[key]?' selected':''}>${label(trackName(l.track_code || l.track))}</option>`).join('') || `<option value="">${tx('Нет данных по трассам','No circuit data')}</option>`}</select><div class="lap-main"><div class="lap-time"${chosen?.note?` title="${label(chosen.note)}"`:''}><b>${label(display)}</b>${best&&display?`<span class="lap-session" title="${session(chosen.best_lap_session_type)}">${label(chosen.best_lap_session_type)}</span>`:''}</div>${below}</div><div class="lap-facts">${facts}</div></div>`;
  }
  function profileRaceTable(p) {
    const all=profileRaces(p.race_history,{showUncounted:state.showUncounted,query:state.query,sort:state.raceSort,trackName,date:time});
    state.racePage=Math.min(Math.max(1,state.racePage),Math.max(1,Math.ceil(all.length/10)));
    const rows=all.slice((state.racePage-1)*10,state.racePage*10), safety=new Map((p.safety_history || []).map(r=>[r.race_id,r]));
    const headers=['Дата / время','Трасса / сервер','Сплит · ELO','Старт','Финиш','± поз.','Очки','Лучший круг','Машина','Отставание','ELO / Δ','SR'];
    const en=['Date / time','Circuit / server','Split · ELO','Start','Finish','± pos.','Points','Best lap','Car','Gap','ELO / Δ','SR'];
    const columns=headers.map((h,i)=>tx(h,en[i]));
    // Reuse the table headings as labels when a narrow profile stacks its race details.
    const body=rows.map(r=>{
      const sr=safety.get(r.race_id);
      const cells=[
        `<span class="profile-race-date">${time(r.finished_at)}${r.counted_for_stats===false?`<span class="profile-uncounted">${tx('Не зачтено','Not counted')}</span>`:''}</span>`,
        `${label(trackName(trackCode(r)))}<small class="stand-server" title="${label(r.server_name)}">${label(r.server_name)}</small>`,
        splitBadges(r.split_averages,r.split ?? null),
        r.start_position ?? '—',
        `<b>${r.position ?? '—'}</b>`,
        delta(r.positions_delta),
        num(r.points),
        lapButton(r),
        `<span class="history-car" title="${label(r.car_name)}">${carMarkup(r.car_name,r.car_model_id)}</span>`,
        label(r.gap),
        `<button type="button"${eloAttributes(r.elo,{pilot:p.public_id,race:r.race_id})} data-rating-kind="elo" data-rating-driver="${label(p.public_id)}">${eloNumber(r.elo)} <small class="race-rating-delta">${delta(r.elo_rating_delta)}</small></button>`,
        sr?`<button type="button" class="rating-badge sr sr-${sr.new_sr>=5?'a':sr.new_sr>=2.5?'b':'c'}" data-rating-kind="sr" data-rating-driver="${label(p.public_id)}">${decimal(sr.new_sr)} <small>${delta(sr.delta_sr,2)}</small></button>`:'—'
      ];
      return `<tr tabindex="0" role="button" data-page-race="${label(r.race_id)}" data-owner="${label(p.public_id)}" aria-label="${label(raceVenue(r,trackName(trackCode(r))))} · ${time(r.finished_at)}">${cells.map((value,i)=>
        `<td data-label="${columns[i]}"${i===1?' class="history-venue"':''}>${value}</td>`
      ).join('')}</tr>`;
    }).join('');
    const empty=`<tr><td colspan="${columns.length}" class="empty">${tx('Гонки не найдены','No races found')}</td></tr>`;
    return `<div class="page-table-tools"><label class="page-search"><span>⌕</span><input type="search" id="profile-race-search" placeholder="${tx('Трасса, сервер, машина, дата…','Circuit, server, car, date…')}" aria-label="${tx('Поиск по истории гонок','Search race history')}" value="${label(state.query)}"></label><label>${tx('Сортировка','Sort')} <select id="profile-race-sort"><option value="date">${tx('Сначала новые','Newest first')}</option><option value="position"${state.raceSort==='position'?' selected':''}>${tx('Лучший финиш','Best finish')}</option></select></label><label class="profile-show-uncounted"><input type="checkbox" id="profile-show-uncounted"${state.showUncounted?' checked':''}>${tx('Показывать незачтённые','Show uncounted races')}</label></div>`
      + `<div class="page-table-scroll"><table class="page-table"><thead><tr>${columns.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${body || empty}</tbody></table></div>`
      + renderPagination({name:'profile',page:state.racePage,total:all.length,size:10,tx,previous:'data-profile-page="-1"',next:'data-profile-page="1"'});
  }
  function achievements(p) {
    const a=fixture.achievements[p.public_id], summary=a?.summary;
    const names={career:tx('Карьера','Career'),endurance:tx('Эндюранс','Endurance'),events:tx('События','Events'),exploration:tx('Исследование','Exploration'),racecraft:tx('Гоночное мастерство','Racecraft'),secret:tx('Секретные','Secret'),speed:tx('Скорость','Speed'),victories:tx('Победы','Victories')};
    const english={sr_9:['Total control','Reach Safety Rating 9.00 at least once.'],sr_8:['Racecraft master','Reach Safety Rating 8.00 at least once.'],sr_6:['Reliable','Reach Safety Rating 6.00 at least once.'],career_250:['ASG veteran','Complete 250 officially counted races.'],career_1000:['ASG thousand club','Complete 1,000 officially counted races.'],wins_10:['10 victories','Win 10 officially counted races.'],wins_25:['25 victories','Win 25 officially counted races.'],wins_100:['100 victories','Win 100 officially counted races.'],tracks_5:['Explorer','Complete counted races on 5 different circuit layouts.'],fastest_100:['Timekeeper','Set the fastest lap in 100 counted races.'],domination_lap:['Domination','Win by strictly more than one full lap ahead of P2.'],race_days_150:['Racing calendar','Race on 150 different calendar days in Moscow time.'],laps_5000:['Hamster wheel','Complete 5,000 laps in counted races, including valid and invalid laps.'],laps_10000:['Wheel of Samsara','Complete 10,000 laps in counted races, including valid and invalid laps.'],win_streak_3:['Serial winner','Win 3 officially counted races in a row.']};
    const earned=Number(summary?.earned)||0,total=Number(summary?.total)||0,ratio=total?Math.min(100,earned/total*100):0;
    const cards=(a?.preview || []).map(c=>{
      const copy=english[c.id], name=lang==='en'&&copy?copy[0]:c.name, description=lang==='en'&&copy?copy[1]:localizeAchievementDescription(c.description,lang);
      const progress=Number(c.progress)||0,target=Number(c.target)||0,percent=c.earned?100:Math.max(0,Math.min(100,Number(c.ratio??(target?progress/target:0))*100));
      const values=c.unit==='sr'?`${decimal(progress)} / ${decimal(target)}`:`${num(progress)} / ${num(target)}`;
      return `<article class="achievement-card${c.earned?' is-earned':''}"><div class="achievement-card-heading"><span class="achievement-card-icon" aria-hidden="true">${label(c.icon || '✦')}</span><div><small>${names[c.category] || label(c.category)}</small><h4>${label(name)}</h4></div><span class="achievement-status">${c.earned?tx('Получено','Earned'):tx('В процессе','In progress')}</span></div><p>${label(description)}</p>${c.earned?`<div class="achievement-card-meta"><span>✓ ${tx('Условие выполнено','Requirement met')}</span>${c.earned_at?`<time datetime="${label(c.earned_at)}">${time(c.earned_at)}</time>`:''}</div>`:`<div class="achievement-card-meta"><span>${tx('Прогресс','Progress')}</span><b>${values}</b></div><div class="achievement-progress"><span style="width:${percent}%"></span></div>`}</article>`;
    }).join('');
    const selected=p.achievementTitle;
    const titleText=selected?.title || (selected===undefined?tx('Временно недоступно','Temporarily unavailable'):tx('Не выбран','Not selected'));
    const titleDescription=localizeAchievementDescription(selected?.description,lang);
    return section(tx('Достижения','Achievements'),summary?`<div class="achievement-summary"><span class="achievement-symbol" aria-hidden="true">${label(selected?.icon || '✦')}</span><div><span class="eyebrow">${tx('Титул пилота','Driver title')}</span><h3>${label(titleText)}</h3><p>${label(titleDescription)}</p></div></div><div class="achievement-totals"><div><span>${tx('Получено наград','Achievements earned')}</span><b>${earned}<small> / ${total}</small></b></div><div><span>${tx('Завершено серий','Series completed')}</span><b>${summary.series_completed}<small> / ${summary.series_total}</small></b></div><div class="achievement-completion"><span>${tx('Коллекция','Collection')}</span><b>${Math.round(ratio)}%</b><div class="achievement-progress"><span style="width:${ratio}%"></span></div></div></div>${levelsHtml(p.trophies,lang)}<div class="achievement-collection">${cards || `<p class="page-empty">${tx('Публичные карточки пока не опубликованы.','Public achievement cards are not published yet.')}</p>`}</div><div class="achievement-footer"><p>${tx('Публичные награды. Полная коллекция — после входа через Steam на сайте.','Public achievements. Sign in with Steam on the site to view the full collection.')}</p><button class="button" type="button" data-profile-achievements>${tx('Полная коллекция достижений','Full achievement collection')}</button></div>`:`<p class="page-empty">${tx('Достижения ещё не опубликованы.','Achievements have not been published yet.')}</p>`,'','profile-achievements');
  }
  function strikeMetric(p) {
    const count = p.strikes?.active ?? p.strikes;
    const hidden = Number.isInteger(count) && count > 0 ? '' : ' hidden';
    return `<div class="page-metric"><span>${tx('Страйки','Strikes')}</span><div class="profile-strike-value"><b data-profile-strike-count>${count==null?'—':`${num(count)} / 3`}</b><button class="profile-strike-timing" type="button" aria-haspopup="dialog" data-profile-strike-status${hidden}>${tx('Когда сгорит?','When does it expire?')}</button></div></div>`;
  }

  function moderationDetails(p) {
    const records = [];
    if (p.is_banned && p.ban_details) {
      records.push([tx('Бан','Ban'), p.ban_details.banned_at, p.ban_details]);
    }
    for (const strike of Array.isArray(p.strikes?.items) ? p.strikes.items : []) {
      records.push([tx('Страйк','Strike'), strike.issued_at, strike]);
    }
    if (!records.length) return '';
    const headings = [tx('Наказание','Sanction'), tx('Дата · UTC+3','Date · UTC+3'), tx('Кто выдал','Issued by'), tx('Причина','Reason')];
    const rows = records.map(([kind, date, entry]) => {
      const reason = entry.reason_code === 'strike_limit' ? tx('Три действующих страйка','Three active strikes') : banReason(entry.reason, lang);
      return `<tr><td>${kind}</td><td>${time(date)}</td><td>${label(entry.actor || '—')}</td><td>${label(reason || '—')}</td></tr>`;
    }).join('');
    return section(tx('Действующие баны и страйки','Active bans and strikes'),
      `<div class="page-table-scroll"><table class="page-table"><thead><tr>${headings.map(name=>`<th>${name}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`);
  }

  function profileAnalysis(p) {
    const sr=state.driverProfileTab==='sr', paddock=state.driverProfileTab==='paddock';
    return `<section class="panel page-panel profile-analysis"><div class="panel-head profile-analysis-head"><div class="profile-analysis-tabs" role="tablist" aria-label="${tx('Гонки и безопасность','Races and safety')}"><button type="button" role="tab" id="profile-tab-races" aria-selected="${!sr&&!paddock}" aria-controls="profile-races-panel" tabindex="${sr||paddock?-1:0}" data-profile-analysis-tab="races">${tx('История гонок','Race history')}</button><button type="button" role="tab" id="profile-tab-sr" aria-selected="${sr}" aria-controls="profile-sr-panel" tabindex="${sr?0:-1}" data-profile-analysis-tab="sr">${tx('Обзор и SR','Overview & SR')}</button><button type="button" role="tab" id="profile-tab-paddock" aria-selected="${paddock}" aria-controls="profile-paddock-panel" tabindex="${paddock?0:-1}" data-profile-analysis-tab="paddock">${tx('Мой паддок','My Paddock')} <span class="studio-pro-chip" aria-hidden="true">PRO</span></button></div></div><div id="profile-races-panel" role="tabpanel" aria-labelledby="profile-tab-races"${sr||paddock?' hidden':''}><div id="profile-history-content">${profileRaceTable(p)}</div></div><div id="profile-sr-panel" role="tabpanel" aria-labelledby="profile-tab-sr"${sr?'':' hidden'}><div id="profile-sr-content"></div></div><div id="profile-paddock-panel" class="profile-pro-workspace" role="tabpanel" aria-labelledby="profile-tab-paddock"${paddock?'':' hidden'}></div></section>`;
  }
  function driverView() {
    const p=raw.profiles[state.id];
    if(!p)return extraPages.missing('driver',state.id);
    const stat=(k)=>p[k] ?? p.summary?.[k], change=k=>p.latest_changes?.[k]?.delta;
    const initials=p.driver.split(' ').slice(0,2).map(n=>n[0]).join(''), cars=Object.keys(raw.car_models).find(k=>raw.car_models[k]===p.favorite_car);
    const stats=[['Очки','Points','points',num],['Гонки','Races','races',num],['Победы','Wins','wins',num],['Подиумы','Podiums','podiums',num],['Средний финиш','Average finish','average_finish',decimal],['Очки за гонку','Points per race','average_points_per_race',decimal],['Доля побед','Win rate','win_rate',v=>v==null?'—':decimal(v)+'%'],['Доля подиумов','Podium rate','podium_rate',v=>v==null?'—':decimal(v)+'%'],['Изменение позиции','Position gain','average_positions_delta',decimal]];
    const trackRows=(p.track_stats || []).map(r=>`<tr><td>${label(trackName(r.track))}</td><td>${num(r.races)}</td><td>${num(r.wins)}</td><td>${num(r.podiums)}</td><td>${num(r.points)}</td><td>${decimal(r.average_finish)}</td><td>${label(r.best_lap)}</td></tr>`).join('');
    return `<div class="page-breadcrumb"><a href="${route()}">${tx('Главная','Home')}</a><span>/</span><b>${tx('Профиль пилота','Driver profile')}</b></div><section class="panel profile-hero"><div class="profile-identity"><div class="profile-portrait">${p.avatar_url?`<img src="${label(p.avatar_url)}" alt="">`:`<span>${label(initials)}</span>`}<b>#${p.race_number ?? '—'}</b></div><div class="profile-heading"><span class="eyebrow profile-code">${label(['ASG RACING',p.code,p.public_id].filter(Boolean).join(' / '))}</span><h1>${label(p.driver)}${p.is_banned?` <span class="banned-badge">${tx('ЗАБАНЕН','BANNED')}</span>`:''}</h1><div class="profile-affiliations"><span>${tx('Клуб','Club')} ${entityLink(p.club,'club',p)}</span><span>${tx('Команда','Team')} ${entityLink(p.team,'team',p)}</span></div><div class="profile-form"><span>${tx('Последние финиши','Recent finishes')}</span>${(p.recent_form || []).map(v=>`<b class="${Number(v)<=3?'podium':''}">${label(v)}</b>`).join('')}<span class="profile-rank">${tx('Место в рейтинге','Ranking')} <b>#${stat('championship_rank') ?? '—'}</b></span></div></div>${shelfHtml(p.trophies,lang)}</div><div class="profile-ratings"><span class="eyebrow">${tx('Мастерство и безопасность','Skill & safety')}</span>${ratingDetail(p)}<span>${tx('Кликни на рейтинг для истории','Click a rating to view its history')}</span></div><div class="profile-discipline"><div class="profile-discipline-head"><h2 class="eyebrow">${tx('Форма и дисциплина','Form & discipline')}</h2><span class="profile-sanctions" data-profile-sanctions></span></div><div class="profile-discipline-grid">${strikeMetric(p)}${metric(tx('Штрафы','Penalties'),num(stat('penalty_count')))}${metric(tx('Награды за быстрый круг','Fastest lap awards'),num(stat('fastest_lap_awards')))}${metric(tx('Зачтённые гонки SR','SR counted races'),num(p.safety_races))}</div></div></section>${section(tx('Статистика пилота','Driver statistics'),`<div class="profile-stat-grid">${stats.map(([ru,en,k,format])=>metric(tx(ru,en),format(stat(k)),change(k)==null?'':delta(change(k),Number.isInteger(change(k))?0:2).replace(p.latest_changes?.[k]?.trend==='up'?'negative':'positive',p.latest_changes?.[k]?.trend==='up'?'positive':'negative'),k)).join('')}${metric(tx('Любимая машина','Favourite car'),carMarkup(p.favorite_car || '—',cars))}</div>`)}<div class="profile-overview-grid"><div class="profile-laps"><div class="profile-lap-grid">${picker(p,'lap')}${picker(p,'pace')}</div></div>${achievements(p)}</div><div data-profile-strike-details${p.strikes?.items?.length || (p.is_banned && p.ban_details) ? '' : ' hidden'}>${moderationDetails(p)}</div>${profileAnalysis(p)}${section(tx('Статистика по трассам','Circuit statistics'),`<div class="page-table-scroll"><table class="page-table"><thead><tr>${['Трасса|Circuit','Гонки|Races','Победы|Wins','Подиумы|Podiums','Очки|Points','Средний финиш|Average finish','Лучший круг|Best lap'].map(s=>`<th>${tx(...s.split('|'))}</th>`).join('')}</tr></thead><tbody>${trackRows || `<tr><td colspan="7" class="empty">${tx('Данных по трассам пока нет','No circuit statistics yet')}</td></tr>`}</tbody></table></div>`)}${section(tx('Штрафы: причины и типы','Penalty reasons & types'),`<div class="penalty-groups">${['reasons','types'].map(k=>`<div><h3>${k==='reasons'?tx('Причины','Reasons'):tx('Типы','Types')}</h3>${Object.entries(p.penalties?.[k] || {}).map(([key,value])=>`<p><span>${label(key)}</span><b>${num(value)}</b></p>`).join('') || `<p class="page-help">${tx('Подробная разбивка не опубликована.','A detailed breakdown has not been published.')}</p>`}</div>`).join('')}</div>`)}<section class="panel page-seo"><h2>${tx('Профиль пилота ASG Racing','ASG Racing driver profile')}</h2><p>${tx('Результаты гонок в Assetto Corsa Competizione, статистика по трассам, лучшие круги, достижения и история рейтингов ELO и Safety Rating. Имя, машина и показатели относятся к опубликованному профилю пилота.','Assetto Corsa Competizione race results, circuit statistics, best laps, achievements and ELO and Safety Rating history. Names, cars and statistics reflect the published driver profile.')}</p><span class="page-help">${tx('Обновлено','Updated')}: ${time(fixture.captured_at)}</span></section>`;
  }
  function layoutDriver() {
    const overview=view.querySelector('.profile-overview-grid');if(!overview)return;
    const rail=overview.querySelector('.profile-achievements'), laps=overview.querySelector('.profile-laps');
    overview.before(...laps.children);overview.remove();
    const breadcrumb=view.querySelector('.page-breadcrumb'), workspace=document.createElement('div'), main=document.createElement('div'), sidebar=document.createElement('aside');
    workspace.className='profile-workspace';main.className='profile-main';sidebar.className='profile-sidebar';
    main.append(...[...view.children].filter(el=>el!==breadcrumb));sidebar.append(rail);workspace.append(main,sidebar);view.append(workspace);
    new ResizeObserver(placeProfileRail).observe(sidebar);
  }
  /** A side column taller than the window stops where its lower edge is seen, not its upper one. */
  function placeProfileRail() {
    const sidebar=view.querySelector('.profile-sidebar');if(!sidebar)return;
    const top=Math.min(0,center.clientHeight-sidebar.offsetHeight-12)+'px';
    if(view.style.getPropertyValue('--profile-side-top')!==top)view.style.setProperty('--profile-side-top',top);
  }
  function updateSection(selector,markup,parts) {
    const target=view.querySelector(selector);if(!target)return;
    const template=document.createElement('template');template.innerHTML=markup;
    for(const part of parts) {
      const existing=target.querySelector(part), replacement=template.content.querySelector(part);
      if(existing&&replacement)existing.replaceChildren(...replacement.childNodes);
    }
  }
 return {hourlyView,driverView,moderationDetails,layoutDriver,placeProfileRail,updateSection,calendar,updateCompletedRaces,recent,picker,profileRaceTable,hourlyClubs,eventData,card,joinControls,raceRating,raceBestLapId,pageDriver,section,metric,num,decimal,delta,trackName,trackCode,safeTrack,label};
}
