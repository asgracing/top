import {notLoaded} from '../src/shared/not-loaded.js';
import {clubLink} from '../src/ui/club-link.js';
import {driverCard} from '../src/data/sport/driver.js';
import {srBreakdown} from '../src/features/safety/sr-breakdown.js';
import {weatherLink} from '../src/features/weather/forecast.js';
import {refreshRosterRatings,rosterRatings} from '../src/ui/roster-ratings.js';
import {isTeamRace,teamRaceUrl} from '../src/shared/team-racing-client.js';
import {teamEntryLabel} from '../src/shared/team-racing-discovery.js';
import {eloMultiplier,eloText} from './elo-duration.js';
import {eventKind} from './models.js';
import {hourlySrRequirement} from '../src/features/hourly/entry-requirements.js';
import {trackScenes} from '../src/shared/track-scenes.js';
import {resolveTrackBackgroundFile} from '../src/features/server-status/track-background.js';
import {serverSessionLabel} from './server-session.js';
import {renderServerRoster} from '../src/features/server-status/roster.js';
import {serverPilotCount} from '../src/features/server-status/live-details.js';
import {serverConditions} from '../src/features/server-status/conditions.js';
import {LiveServerStream} from '../src/features/server-status/live-stream.js';
import {animateLiveMap} from '../src/features/server-status/live-map.js';
import {changeHistoryDay,periodBody,periodControls,periodPoints} from './rating-period.js';
import {watchActivity} from './activity-feed.js';
import {createOnlineActivity} from './online-activity.js';
import {signInUrl} from '../src/data/session.js';
import {knownCar} from '../src/data/cars.js';
import {loadMembers} from '../src/data/clubs.js';
import {pilotTitle} from '../src/data/drivers.js';
import {toggleVote} from '../src/data/next-race.js';
import {lapTime,trackName} from '../src/ui/format.js';
import {ratingChart,ratingPoints} from '../src/ui/rating-history.js';

// The windows of a pilot, a race, a server and of the activity.
export function createPresentation({$,getModel,esc,text,label,date,number,rating,car,driverHref,classic,privacy,serverAdmission,showDialog}) {
  const affiliation=(row,kind)=>clubLink(row.public_id,kind);
  let request=0,profile=null,parent=null,historyView=null,eventEntry=null,driverDaySignature='',activeServerKey=null;
  const onlineActivity=createOnlineActivity({esc,text,number,track:trackName});
  function revealOnlineSelection(){
    const chart=$('modal-body').querySelector('.online-history-scroll'),selected=chart?.querySelector('[aria-pressed="true"]');
    if(!selected)return;
    const left=selected.offsetLeft,right=left+selected.offsetWidth;
    if(left<chart.scrollLeft)chart.scrollLeft=left;
    else if(right>chart.scrollLeft+chart.clientWidth)chart.scrollLeft=right-chart.clientWidth+4;
  }
  function activityTarget(target) {
    if (!target) return '';
    if (target.id) return '#' + target.id;
    for (const attr of ['mode','tab','scale','page','date','hour','latest','retry']) {
      const key = 'data-activity-' + attr;
      if (target.hasAttribute(key)) return '[' + key + '="' + target.getAttribute(key) + '"]';
    }
    return target.hasAttribute('data-activity-drill') ? '[data-activity-date][aria-pressed=true]' : '';
  }
  watchActivity(() => {
    if (!$('modal').open || $('modal').dataset.kind !== 'online') return;
    const active = document.activeElement;
    refreshOnline($('modal-body').contains(active) ? activityTarget(active) : '');
  });
  function refreshOnline(focus){
    const body=$('modal-body'),scroll=body.querySelector('.online-history-scroll')?.scrollLeft||0;
    const expanded = [...body.querySelectorAll('.activity-tracks')].map(node => node.open);
    body.innerHTML=onlineActivity.render();
    body.querySelectorAll('.activity-tracks').forEach((node, index) => { node.open = Boolean(expanded[index]); });
    const chart=body.querySelector('.online-history-scroll');if(chart)chart.scrollLeft=scroll;
    revealOnlineSelection();
    if (focus) {
      const node = body.querySelector(focus);
      const next = node && !node.disabled ? node : body.querySelector('[data-activity-date][aria-pressed=true]') || body.querySelector('[data-activity-tab][aria-selected=true]');
      next?.focus({preventScroll:true});
      if (next && (!node || node.disabled || focus.includes('aria-pressed'))) next.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  }
  let serverStream=null,serverFrame=0,serverRefresh=0;
  const reducedMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  function stopServerStream(){serverStream?.close();serverStream=null;cancelAnimationFrame(serverFrame);clearInterval(serverRefresh);}
  function startServerStream(key){
    stopServerStream();
    if(!key||document.hidden||getModel()?.auth?.authenticated!==true)return;
    try {serverStream=new LiveServerStream(key);}catch{return;}
    const animate=()=>{
      const stream=serverStream,server=stream?.latest();
      if(!stream)return;
      if(server&&(stream.delivery==='direct'||stream.delivery==='recovering'&&stream.goodDelivery==='direct'))animateLiveMap($('modal-body'),server,stream.sample(performance.now(),reducedMotion?.matches),text('ru','en'));
      serverFrame=requestAnimationFrame(animate);
    };
    serverFrame=requestAnimationFrame(animate);
    serverRefresh=setInterval(()=>{if($('modal').open&&$('modal').dataset.kind==='server')openServer(key,null,true)},1000);
  }
  // A server password is visible to the pilot but must be masked in session replays.
  const detail = (name, value, mask = false) =>
    `<div><span>${esc(name)}</span><b${mask ? ' class="ym-hide-content"' : ''}>${esc(value ?? '—')}</b></div>`;
  const name=p=>p.driver||p.name||p.summary?.driver||'—';
  const flatten=p=>({...p?.summary,...p});
  const kinds={team:text('Командная гонка','Team race'),hourly:text('Часовая гонка','Hourly race'),championship:text('Гонка чемпионата','Championship race'),endurance:text('Эндюранс','Endurance'),mono:text('Монокласс','Single model')};
  function display(title,html,kind,trigger){stopServerStream();showDialog(title,html,trigger);$('modal').dataset.kind=kind;$('modal-eyebrow').textContent='ASG RACING / '+kind.toUpperCase();$('modal').style.removeProperty('--modal-track')}
  function lapsHtml(p){
    const laps=p.best_laps_by_track||[];
    return `<section class="lap-picker"><label for="v2-driver-track">${text('Лучший круг · выбери трассу','Best lap · choose track')}</label><select id="v2-driver-track">${laps.length?laps.map((l,i)=>`<option value="${i}">${esc(trackName(l.track_code||l.track))}</option>`).join(''):'<option>—</option>'}</select><div id="v2-driver-lap-value">${lapValue(laps[0])}</div></section>`;
  }
  function lapValue(l){return `<b class="best-lap-value">${esc(l?.best_lap||lapTime(l?.best_lap_ms))}</b><span class="lap-car">${car({car_name:l?.car_name||l?.best_lap_car_name,car_model_id:l?.car_model_id??l?.best_lap_car_model_id})}</span><span class="lap-session">${esc(l?.session_type||l?.best_lap_session_type||'—')}</span><time class="lap-date">${date(l?.updated_at||l?.best_lap_updated_at)}${l?.other_session?' · '+esc(l.other_session):''}</time>`}
  function driverDayHtml(){
    const m=getModel(),d=m?.day;
    driverDaySignature=JSON.stringify([d,m?.loading?.home,m?.stats?.date]);
    if(!d?.driver)return `<p class="empty driver-day-empty" role="status">${m?.loading?.home?text('Загрузка статистики дня…','Loading daily statistics…'):text('За этот день ещё нет данных по пилоту дня.','There are no driver-of-the-day results for this day yet.')}</p>`;
    const locale=text('ru-RU','en-GB'),period=d.date||m.stats?.date;
    const periodDate=/^\d{4}-\d{2}-\d{2}$/.test(period||'')?new Date(period+'T12:00:00+03:00'):null;
    const periodLabel=periodDate&&Number.isFinite(periodDate.getTime())?new Intl.DateTimeFormat(locale,{day:'2-digit',month:'long',year:'numeric',timeZone:'Europe/Moscow'}).format(periodDate):text('Дата не опубликована','Date unavailable');
    const decimal=value=>value==null||value===''||!Number.isFinite(Number(value))?'—':new Intl.NumberFormat(locale,{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(value));
    const delta=d.average_positions_delta,deltaLabel=delta==null?'—':(Number(delta)>0?'+':'')+decimal(delta);
    const metric=(key,title,value,css='')=>`<div data-day-stat="${key}"><span>${esc(title)}</span><b${css?` class="${css}"`:''}>${esc(value)}</b></div>`;
    const hasProfile=/^drv_[a-z0-9]+$/i.test(d.public_id||'');
    const lap=d.best_lap||((Number(d.best_lap_ms)>0&&![2147483647,4294967295].includes(Number(d.best_lap_ms)))?lapTime(d.best_lap_ms):'—');
    return `<div class="driver-day-summary"><span class="eyebrow">${text('Результаты за','Results for')} ${esc(periodLabel)} · UTC+3</span>${hasProfile?`<a class="driver-day-profile" href="${driverHref(d.public_id)}">${esc(d.driver)} ↗</a>`:`<b class="driver-day-profile">${esc(d.driver)}</b>`}</div><div class="detail-grid driver-day-stats">${d.elo_gain>0?metric('elo-gain',text('Elo за день','Elo for the day'),'+'+number(d.elo_gain),'positive'):''}${metric('points',text('Очки за день','Points for the day'),number(d.points))}${metric('races',text('Гонок за день','Races for the day'),number(d.races))}${metric('wins',text('Побед за день','Wins for the day'),number(d.wins))}${metric('podiums',text('Подиумов за день','Podiums for the day'),number(d.podiums))}${metric('average-finish',text('Средний финиш','Average finish'),decimal(d.average_finish))}${metric('positions-delta',text('Среднее изменение позиций','Average position change'),deltaLabel,Number(delta)>0?'positive':Number(delta)<0?'negative':'')}</div><section class="driver-day-lap"><span class="eyebrow">${text('Лучший круг за день','Best lap for the day')}</span><div class="driver-day-lap-details"><b class="best-lap-value">${esc(lap)}</b>${d.best_lap_track?`<span>${esc(trackName(d.best_lap_track))}</span>`:''}${d.best_lap_car_name||d.car_name?car({...d,car_name:d.best_lap_car_name||d.car_name,car_model_id:d.best_lap_car_model_id??d.car_model_id}):''}${d.best_lap_session_type||d.session_type?`<span>${esc(d.best_lap_session_type||d.session_type)}</span>`:''}</div>${d.best_lap_updated_at?`<time class="data-note">${date(d.best_lap_updated_at)}</time>`:''}</section><p class="data-note">${text('Обновлено','Updated')}: ${date(d.updated_at)}</p>${hasProfile?`<a class="button" href="${driverHref(d.public_id)}">${text('Открыть профиль пилота','Open driver profile')} ↗</a>`:''}`;
  }
  function openDriverDay(trigger){
    ++request;display(text('Пилот дня','Driver of the day'),driverDayHtml(),'driver-day',trigger);
    $('modal-eyebrow').textContent='ASG RACING / '+text('СТАТИСТИКА ДНЯ','DAILY STATISTICS');
  }
  function refreshDriverDay(){
    if($('modal').open&&$('modal').dataset.kind==='driver-day'&&driverDaySignature!==JSON.stringify([getModel()?.day,getModel()?.loading?.home,getModel()?.stats?.date]))$('modal-body').innerHTML=driverDayHtml();
  }
  function driverHtml(p){
    const d=flatten(p),strikes=d.active_strikes??d.strikes?.active??p.summary?.active_strikes??p.summary?.strikes?.active??null,banned=Boolean(p.is_banned)||Number(strikes)>=3,unknown=strikes==null&&!banned,title=p.achievementTitle;
    const titleText=title?`${esc(title.icon)} ${esc(title.title)}`:title===undefined?text('Временно недоступно','Temporarily unavailable'):text('Не выбрано','Not selected');
    return `<p class="driver-achievement-title">${text('Звание','Title')}: <b>${titleText}</b></p><div class="driver-ratings driver-status-row">${rating(d,'elo')}${rating(d,'sr')}<span class="driver-strikes${Number(strikes)>0?' has-strikes':''}">${text('Страйки','Strikes')}: <b>${strikes==null?'—':esc(strikes)} / 3</b></span><span class="driver-ban-status ${banned?'is-banned':unknown?'':'is-clear'}">${banned?text('Забанен','Banned'):unknown?text('Статус временно недоступен','Status temporarily unavailable'):text('Не забанен','Not banned')}</span></div><div class="detail-grid">${detail(text('Гоночный номер','Race number'),d.race_number==null?'—':'#'+d.race_number)}${detail(text('Любимая машина','Favourite car'),d.favorite_car||'—')}<div><span>${label('team')}</span><b>${affiliation(d,'team')}</b></div><div><span>${label('club')}</span><b>${affiliation(d,'club')}</b></div>${detail(label('points'),number(d.points))}${detail(label('racesCol'),number(typeof d.races==='number'?d.races:p.summary?.races??d.races_count))}${detail(label('wins'),number(d.wins))}${detail(label('podiums'),number(d.podiums))}</div>${lapsHtml(p)}<p class="data-note">${text('Любимая машина — самая частая в опубликованной истории гонок.','Favourite car is the most frequent in the published race history.')}</p><a class="button primary" href="${driverHref(d.public_id)}">${text('Профиль пилота','Driver profile')} ↗</a>`;
  }
  async function loadProfile(row,kind,trigger){
    const ticket=++request;parent=kind==='driver'?null:profile;
    display(name(row),`<p role="status">${text('Загрузка профиля…','Loading profile…')}</p>`,kind,trigger);
    try{const [loaded,title]=await Promise.all([driverCard(row.public_id,{withHistory:kind!=='driver'}),kind==='driver'?pilotTitle(row.public_id).catch(()=>undefined):null,kind==='driver'?loadMembers().catch(notLoaded('clubs')):null]);if(ticket!==request||!$('modal').open)return;profile={...loaded,public_id:row.public_id,achievementTitle:title};
      if(kind==='driver'){const rank=profile.summary?.championship_rank??profile.rank;$('modal-title').textContent=name(profile)+' · '+text('Позиция','Position')+' '+(rank?'#'+rank:'—');$('modal-body').innerHTML=driverHtml(profile)}
      else {historyView={kind:kind==='driver-elo'?'elo':'sr',period:'all',grid:'medium',offset:0};renderHistory()}
    }catch{if(ticket===request&&$('modal').open)$('modal-body').innerHTML=`<p class="v2-error">${text('Профиль временно недоступен.','Profile temporarily unavailable.')}</p><button class="button" data-profile-retry>${text('Повторить','Retry')}</button><a class="button" href="${driverHref(row.public_id)}">${text('Профиль пилота','Driver profile')} ↗</a>`}
    const retry=$('modal-body').querySelector('[data-profile-retry]');if(retry)retry.onclick=()=>loadProfile(row,kind,trigger);
  }
  function renderHistory(){
    const v=historyView,d=flatten(profile),history=ratingPoints(profile,v.kind);
    $('modal-title').textContent=(v.kind==='elo'?'ELO':'Safety Rating')+' · '+name(profile);
    $('modal-body').innerHTML=`<div class="rating-history-summary"><small>V3 · 12.12.2026+</small><div><span class="eyebrow">${text('Текущий рейтинг','Current rating')}</span>${rating(d,v.kind)}</div><p>${text('История изменения рейтинга по зачтённым гонкам.','Rating history across counted races.')}</p><a class="text-link" href="${driverHref(d.public_id)}">${esc(name(profile))}</a></div><div class="rating-history-controls">${periodControls(v,text)}<label>${text('Сетка','Grid')} <select id="v2-history-grid">${['low','medium','high'].map((g,i)=>`<option value="${g}"${g===v.grid?' selected':''}>${[text('Редкая','Low'),text('Средняя','Medium'),text('Частая','High')][i]}</option>`).join('')}</select></label></div><div id="v2-history-view">${periodBody({history,view:v,text,chart:ratingChart})}</div>${v.kind==='sr'?`<div class="rating-summary-metrics">${detail(text('Зачтённых гонок','Counted races'),d.safety_races??history.length)}${detail(text('Кругов','Laps'),d.safety_total_laps)}${detail(text('Невалидных кругов','Invalid laps'),d.safety_total_invalid_laps)}${detail(text('Инциденты','Incidents'),d.safety_total_incident_points)}${detail(text('Автоштрафы','Penalties'),d.safety_total_counted_penalties)}</div>`:''}${parent?`<button class="button" data-profile-return>${text('← Вернуться к пилоту','← Back to driver')}</button>`:''}`;
  }
  async function inspectSr(index){
    const points=periodPoints(ratingPoints(profile,'sr'),historyView),p=points[index];if(!p)return;
    const raw=(profile.safety_history||profile.summary?.safety_history||[])[p.index]||{};
    const container=$('sr-inspection');
    if(container&&raw.race_id)container.innerHTML=srBreakdown({raceId:raw.race_id,race:{...raw,public_id:profile.public_id}});
  }
  const minutes=v=>v==null||v<0?text('Без ограничения','Unlimited'):v+' '+text('мин','min');
  function boolDetail(title,value){return `<div><span>${esc(title)}</span><b class="rule-state ${value==null?'is-unknown':value?'is-yes':'is-no'}">${value==null?'—':`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${value?'m5 12 4 4L19 6':'m6 6 12 12M18 6 6 18'}"/></svg>${value?text('Да','Yes'):text('Нет','No')}`}</b></div>`}
  function entryHtml(){if(eventEntry)return eventEntry.html();const m=getModel();if(isTeamRace(m.announcement))return `<a class="team-race-cta" data-team-cutoff="${esc(m.announcement.closes_at || m.announcement.registration_closes_at)}" data-team-closed="${m.announcement.registration_closed === true}" href="${esc(teamRaceUrl(m.announcement,text('ru','en')))}">${esc(teamEntryLabel(m.announcement,text('ru','en')))}</a><p>${text('Закрытие за 10 минут до открытия сервера. Админы могут участвовать.','Closes 10 minutes before server opening. Admins can participate.')}</p>`;return `<button type="button" class="button primary${m.votes.voted?' participation-active':''}" data-event-vote${m.votes.pending||m.voteDisabled?' disabled':''}>${m.votes.pending?text('Сохраняем…','Saving…'):m.votes.voted?text('Ты в списке · отменить','You are registered · cancel'):text('Я хочу поехать!','I want to race!')}</button><span class="participants">${text('Участники','Participants')}: <b>${number(m.votes.count)}</b></span>${m.votes.error?`<span class="v2-error">${text('Не удалось обновить участие. Попробуй ещё раз.','Could not update participation. Try again.')}</span>`:''}`}
  function openEvent(trigger,event=null,entry=null){
    ++request;const e=event || getModel().announcement;if(!e)return;eventEntry=entry;
    const r=e.rules||{},s=e.session||{},restriction=e.car_restriction||r.car_model||{},server=e.server||{},w=e.weather||{},kind=eventKind(e,restriction.mode==='single_model');
    const weatherCode=e.game_time?.code,weatherName=({day:text('День','Afternoon'),evening:text('Вечер','Evening'),night:text('Ночь','Night'),morning:text('Утро','Morning'),afternoon:text('День','Afternoon')})[weatherCode]||e.game_time?.label||'—';
    // An event «Один шанс» has a name, a list of pilots instead of votes and rules that other races do not have.
    const own=e.one_shot,value=own&&!own.rated?text('без рейтинга','unrated'):`×${e.points_multiplier??1} `+text('очков в рейтинг','ranking points')+(eloMultiplier(e)===null?'':` · ${eloText(eloMultiplier(e),text('ru','en'))} ELO`);
    const admission='SA '+(server.safety_rating_requirement??'—')+' · SR '+(own?server.sr_requirement??'—':hourlySrRequirement(e));
    const ownRules=own?`<h3>${text('Правила ивента','Event rules')}</h3><div class="detail-grid">${detail(text('Повреждения','Damage'),own.damage==null?'—':own.damage?own.damage+'%':text('Выключены','Off'))}${detail(text('Рестриктор у всех машин','Restrictor for every car'),own.restrictor?own.restrictor+'%':text('Нет','None'))}${detail(text('Очки, Elo и SR','Points, Elo and SR'),own.rated?text('Меняются','Change'):text('Не меняются','Do not change'))}${detail(text('Вход','Entry'),own.byList?text('Только по записи','Sign-up only'):text('Свободный','Open'))}</div>`:'';
    const password = typeof server.password === 'string' ? server.password : null;
    const passwordDetail = detail(text('Пароль','Password'),
      password === null ? text('Не опубликован','Not published') : password || text('Без пароля','No password'),
      Boolean(password));
    display((own?own.name:e.track_name||trackName(e.track_code))+' · '+value,`<div class="detail-grid event-connection">${detail(text('Сервер','Server'),server.name||server.full_name||text('Не опубликован','Not published'))}${passwordDetail}</div><div class="detail-grid race-summary">${detail(label('date'),`${e.date}, ${e.start_time_local} · ${e.timezone||'UTC+3'}`)}${detail(label('car'),restriction.mode==='single_model'?restriction.car_model_name:server.car_group||'GT3')}${detail(text('Допуск','Admission'),admission)}${detail(text('Настройки погоды','Weather settings'),`${w.ambient_temp_c??'—'} °C · ${text('Облачность','Cloud')} ${w.cloud_level==null?'—':Math.round(w.cloud_level*100)}% · ${text('Дождь','Rain')} ${w.rain_level==null?'—':Math.round(w.rain_level*100)}%`)}</div>${weatherLink(e)}<div class="race-session-registration"><section><h3>${text('Сессии гонки','Race sessions')}</h3><div class="session-sequence"><span><b>P</b> ${text('Практика','Practice')} ${minutes(s.practice_duration_minutes??e.practice_duration_minutes)}</span><span><b>Q</b> ${text('Квалификация','Qualifying')} ${minutes(s.qualifying_duration_minutes)}</span><span><b>R</b> ${text('Гонка','Race')} ${minutes(s.race_duration_minutes??e.race_duration_minutes)}</span></div><p>${text('Время в игре','In-game time')}: ${esc(weatherName)} · ${e.game_time?.hour_of_day??'—'}:00 · ${text('Ускорение времени','Time multiplier')} ×${s.time_multiplier??'—'}</p></section><section class="race-registration"><h3>${text('Регистрация на событие','Event registration')}</h3><div class="modal-participation">${entryHtml()}</div></section></div>${ownRules}<h3>${text('Полные правила питстопа','Full pitstop rules')}</h3><div class="pitstop-grid">${detail(text('Питстопы','Pitstops'),r.mandatory_pitstop_count)}${detail(text('Пит-окно','Pit window'),minutes(r.pit_window_length_minutes))}${boolDetail(text('Дозаправка в гонке','Refuelling in race'),r.refuelling_allowed_in_race)}${boolDetail(text('Обязательная дозаправка','Mandatory refuelling'),r.mandatory_pitstop_refuelling_required)}${boolDetail(text('Фиксированное время дозаправки','Fixed refuelling time'),r.refuelling_time_fixed)}${boolDetail(text('Обязательная смена шин','Mandatory tyre change'),r.mandatory_pitstop_tyre_change_required)}${boolDetail(text('Обязательная смена пилота','Mandatory driver swap'),r.mandatory_pitstop_swap_driver_required)}${detail(text('Длина стинта','Stint length'),minutes(r.driver_stint_time_minutes))}${detail(text('Общее время за рулём','Total driving time'),minutes(r.max_total_driving_time_minutes))}${detail(text('Комплектов шин','Tyre sets'),r.tyre_set_count)}${detail(text('Пилотов в машине','Drivers per car'),r.max_drivers_count)}</div>${own?'':`<p class="voting-disclosure modal-voting-disclosure">${privacy(e)} · <a href="${classic('hourly/')}">${text('Подробнее о гонках','More about races')}</a></p>`}`,'event',trigger);
    const f=resolveTrackBackgroundFile(e.track_code);if(f)$('modal').style.setProperty('--modal-track',`url('${trackScenes.cover(e,f,true)}')`);
    if(own)$('modal-eyebrow').textContent=text('Один шанс','One Shot');
    else $('modal-eyebrow').innerHTML=`<span class="event-kind kind-${kind==='mono'?'monoclass':kind}">${kinds[kind]}</span>`;
  }
  function openOnline(trigger){++request;onlineActivity.open(trigger);display(text('Активность пилотов','Driver activity'),onlineActivity.render(),'online',trigger);$('modal-body').scrollTop=0;revealOnlineSelection()}
  function openServer(key,trigger,refresh=false){
    ++request;const m=getModel();if(!m)return;
    const draw=(title,html,kind)=>{
      if(!refresh||$('modal').dataset.kind!==kind){
        activeServerKey=key;
        display(title,html,kind,trigger);
        $('modal-body').scrollTop=0;
        if(kind==='server')startServerStream(key);
        if(kind==='server-signin'){
          $('modal-eyebrow').textContent=text('ТЕЛЕМЕТРИЯ СЕРВЕРА','SERVER TELEMETRY');
          $('modal-body').querySelector('.server-signin-link').focus({preventScroll:true});
        }
        return;
      }
      const body=$('modal-body'),scroll=body.querySelector('.server-roster-scroll'),left=scroll?.scrollLeft||0,top=body.scrollTop;
      const focused=body.contains(document.activeElement)?document.activeElement?.getAttribute('href'):null;
      const mapToggleFocused=document.activeElement===body.querySelector('.track-map-summary');
      const oldMap=body.querySelector('.server-track-map svg'),oldPath=oldMap?.querySelector('.track-outline')?.getAttribute('d');
      $('modal-title').textContent=title;body.innerHTML=html;body.scrollTop=top;
      const updated=body.querySelector('.server-roster-scroll');if(updated)updated.scrollLeft=left;
      const newMap=body.querySelector('.server-track-map svg');
      if(serverStream?.latest()&&serverStream.delivery!=='relay'&&oldPath&&newMap?.querySelector('.track-outline')?.getAttribute('d')===oldPath)newMap.replaceWith(oldMap);
      if(focused)[...body.querySelectorAll('a[href]')].find(a=>a.getAttribute('href')===focused)?.focus({preventScroll:true});
      if(mapToggleFocused)body.querySelector('.track-map-summary')?.focus({preventScroll:true});
    };
    const phase=s=>s.stale?text('Данные устарели','Stale data'):serverSessionLabel(s,label);
    if(!key){
      draw(label('serverStatus'),`<div class="server-summary-list">${m.servers.map(s=>`<button type="button" class="server-summary-item${serverAdmission(s)?' is-sr-blocked':''}" title="${esc(serverAdmission(s)||s.label)}" aria-label="${esc(s.label)}${serverAdmission(s)?` · ${esc(serverAdmission(s))}`:''}" data-server="${esc(s.key)}"><b>${esc(s.label)}</b><span>${esc(s.track)} · <strong class="${s.online?'is-online':'is-offline'}">${m.serversStale||s.stale?text('Данные устарели','Stale data'):s.online?label('live'):label('offline')}</strong> · ${esc(phase(s))} · SA ${esc(s.sa)} · SR ${esc(s.sr)} · ${esc(serverPilotCount(s.server))} ${text('пилотов','drivers')}</span></button>`).join('')||`<p class="empty">${label('noData')}</p>`}</div>`,'servers',trigger);return;
    }
    const base=m.servers.find(server=>server.key===key);
    if(m.auth?.authenticated!==true){
      if(!refresh||$('modal').dataset.kind!=='server-signin'){
        draw(base?.label||label('serverStatus'),`<section class="server-signin-card" aria-labelledby="server-signin-title">
          <h3 id="server-signin-title">${text('Карта трассы и данные гонки','Track map and race details')}</h3>
          <p>${text('Войди через Steam, чтобы следить за позициями пилотов и текущей сессией.','Sign in with Steam to follow driver positions and the current session.')}</p>
          <a class="button primary server-signin-link" href="${esc(signInUrl())}">${text('Войти через Steam','Sign in with Steam')} <span aria-hidden="true">↗</span></a>
        </section>`,'server-signin',trigger);
      }
      return;
    }
    if(!base)return;
    const live=serverStream?.key===key?serverStream.latest():null;
    const s=live?{...base,server:live,track:trackName(live.track_code||live.track||''),
      stale:serverStream.delivery==='stale',online:live.status==='online',players:live.players_online,drivers:live.drivers||[]}:base;
    const stale=live?s.stale:m.serversStale||s.stale,drivers=stale?[]:s.drivers||[],empty=stale?text('Онлайн устарел; актуальный список недоступен.','Online status is stale; the current roster is unavailable.'):s.players>0?text('Список имён ещё не опубликован.','Driver names have not been published yet.'):text('Сейчас пилотов нет.','No drivers currently online.');
    refreshRosterRatings(()=>{if($('modal').open&&$('modal').dataset.kind==='server'&&activeServerKey===key)openServer(key,null,true)});
    const roster=renderServerRoster({server:s.server,drivers,lang:text('ru','en'),esc,emptyMessage:empty,showHeading:true,
      mapExpanded:refresh ? $('modal-body').querySelector('details.server-track-map')?.open ?? true : true,
      renderName:p=>{const name=esc(p.display_name||p.name||p.driver||p.driver_name||'—');return p.public_id?`<a class="pilot-name" href="${driverHref(p.public_id)}">${name}</a>`:`<span class="pilot-name">${name}</span>`},
      renderRatings:p=>rosterRatings(p.public_id),
      renderCar:p=>{const id=p.car_model_id??p.carModel??p.carModelId??p.car_model??null,modelName=knownCar(id);return car({...p,car_model_id:id,car_name:p.car_name||modelName||'—'})}});
    const delivery=live&&serverStream.delivery==='direct'?text('Прямой поток · плавное воспроизведение','Direct stream · smooth playback'):live&&serverStream.delivery==='recovering'?text('Восстанавливаем поток · последние данные','Reconnecting · last known data'):stale?text('Телеметрия устарела','Telemetry is stale'):text('Резервная публикация','Relay snapshot');
    const conditions=serverConditions(stale?{...s.server,stale:true}:s.server);
    const conditionsHtml=`<div class="server-conditions"><span>${text('Условия','Conditions')}</span><b>${text('Воздух','Air')} ${esc(conditions.air)} · ${text('Трасса','Track')} ${esc(conditions.track)}</b><b><span aria-hidden="true">💧</span> ${text('Дождь','Rain')} ${esc(conditions.rain)} · <span aria-label="${text('Время в игре','In-game time')}">${esc(conditions.time)}</span></b></div>`;
    draw(s.label,`<div class="server-parameter-row">${detail(label('track'),s.track||'—')}${detail(label('admission'),`SA ${s.sa??'—'} / SR ${s.sr??'—'}`)}${detail(label('session'),phase(s))}${detail(label('players'),serverPilotCount(s.server))}${conditionsHtml}</div>${serverAdmission(s)?`<p class="server-sr-warning" role="note">${esc(serverAdmission(s))}</p>`:''}<p class="data-note server-search-note">${label('serverSearch')}</p><p class="data-note server-delivery" role="status">${delivery}</p>${roster}<p class="data-note server-updated">${text('Последнее обновление','Last update')}: ${date(s.server?.updated_at||m.updatedAt)}</p>`,'server',trigger);
  }
  $('modal-body').addEventListener('change',e=>{
    const id=e.target.id;
    if(id==='v2-driver-track')$('driver-lap-value').innerHTML=lapValue(profile?.best_laps_by_track?.[Number(e.target.value)]);
    if($('modal').dataset.kind==='online'&&onlineActivity.change(e.target))refreshOnline('#'+id);
    if(historyView&&changeHistoryDay(e.target,$('modal-body'),{history:ratingPoints(profile,historyView.kind),view:historyView,text,chart:ratingChart}))return;
    if(id==='v2-history-grid'){historyView.grid=e.target.value;renderHistory();$('history-grid').focus()}
  });
  $('modal-body').addEventListener('click',e=>{
    if($('modal').dataset.kind==='online'&&onlineActivity.click(e.target)){
      refreshOnline(activityTarget(e.target.closest('button')));
      return;
    }
    const period=e.target.closest('[data-history-period]'),step=e.target.closest('[data-history-step]'),point=e.target.closest('[data-sr-history-index]');
    if(period){historyView.period=period.dataset.historyPeriod;historyView.offset=0;renderHistory();$('modal-body').querySelector(`[data-history-period="${historyView.period}"]`).focus()}
    if(step){historyView.offset=Math.max(0,historyView.offset+(step.dataset.historyStep==='older'?1:-1));renderHistory()}
    if(point){e.stopPropagation();inspectSr(Number(point.dataset.srHistoryIndex))}
    if(e.target.closest('[data-profile-return]')&&parent)loadProfile(parent,'driver',document.activeElement);
    if(e.target.closest('[data-event-vote]')){if(eventEntry)eventEntry.vote();else void toggleVote();}
  });
  $('modal-body').addEventListener('keydown',e=>{if($('modal').dataset.kind==='online'){const focus=onlineActivity.keydown(e);if(focus){e.preventDefault();refreshOnline(focus);return}}const point=e.target.closest('[data-sr-history-index]');if(point&&['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();inspectSr(Number(point.dataset.srHistoryIndex))}});
  $('modal').addEventListener('close',()=>{stopServerStream();++request;profile=null;parent=null;historyView=null;eventEntry=null});
  $('modal').addEventListener('v2-dialog-restore',()=>{++request;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopServerStream();else if($('modal').open&&$('modal').dataset.kind==='server')startServerStream(activeServerKey)});
  globalThis.addEventListener?.('pagehide',stopServerStream);
  return {openDriver:(row,trigger)=>loadProfile(row,'driver',trigger),openDriverDay,refreshDriverDay,openRating:(row,kind,trigger)=>loadProfile(row,'driver-'+kind,trigger),openEvent,openOnline,openServer,refreshServer(){if($('modal').open&&['server','server-signin','servers'].includes($('modal').dataset.kind))openServer(activeServerKey,null,true)},refreshEntry(){if($('modal').open&&$('modal').dataset.kind==='event'){const node=$('modal-body').querySelector('.modal-participation');if(node)node.innerHTML=entryHtml()}}};
}
