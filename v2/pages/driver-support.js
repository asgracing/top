import {TRACKS,raceKey,lapTime,finite,selectRaces,progressReport,parseTarget,paceChart,initialShowcase,bundleFromProfile} from '../driver-support-model.js?v=20261121paddock1';
import {matchesWeather,raceReview} from '../driver-insights-model.js?v=20261222insights1';
import {insightViews} from './driver-insights.js?v=20261222insights1';
import {resolveTrackBackgroundFile} from '/src/features/server-status/track-background.js';

import {passMarkup,exportPass,passSettings} from './profile-racing-pass.js?v=20261121publicpaddock';

let stylesPromise;
export function loadDriverSupportStyles(){
  if(stylesPromise)return stylesPromise;
  stylesPromise=new Promise((resolve,reject)=>{
    const existing=document.getElementById('driver-support-style');
    if(existing?.sheet)return resolve();
    const link=existing||document.createElement('link');
    link.id='driver-support-style';link.rel='stylesheet';link.href='/v2/driver-support.css?v=20261222studio1';
    link.addEventListener('load',resolve,{once:true});link.addEventListener('error',()=>{stylesPromise=null;link.remove();reject(Error('Profile styles unavailable'));},{once:true});
    if(!existing)document.head.append(link);
  });return stylesPromise;
}

export function mountDriverSupport({root,profile,language='ru',now,owner=false,advanced=false,settings,mottoReview,onSave,loadRace}) {
  if(!root || !profile) return null;
  const bundle=bundleFromProfile(profile,now);
  const text=(ru,en)=>language==='en'?en:ru;
  const escape=value=>String(value??'—').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
  const number=value=>finite(value)?new Intl.NumberFormat(language==='en'?'en-GB':'ru-RU',{maximumFractionDigits:2}).format(value):'—';
  const date=value=>new Intl.DateTimeFormat(language==='en'?'en-GB':'ru-RU',{day:'2-digit',month:'short',year:'numeric',timeZone:'Europe/Moscow'}).format(new Date(value));
  const shortDate=value=>new Intl.DateTimeFormat(language==='en'?'en-GB':'ru-RU',{day:'2-digit',month:'short',timeZone:'Europe/Moscow'}).format(new Date(value));
  const signed=value=>finite(value)?`${value>0?'+':''}${number(value)}`:'—';
  const trackName=value=>Object.hasOwn(TRACKS,value)?TRACKS[value]:value;
  const profileUrl=`https://asgracing.ru/driver/?id=${encodeURIComponent(profile.public_id)}`;
  const assetUrl=path=>window.__ASG_PROFILE_ASSETS__?.[path]||path;
  const trackPhoto=track=>{
    const file=resolveTrackBackgroundFile(track);
    return typeof file==='string'?assetUrl('/assets/v2-light/tracks/'+file.replace(/\.jpg$/,'.webp')):null;
  };
  const covers={
    track:['Трассы ASG','ASG tracks','Фото трасс, меняются при каждом заходе','Track photos, a new one on each visit'],
    carbon:['Carbon Red','Carbon Red','Карбон и след стоп-сигналов','Carbon weave and brake light trails'],
    night:['Night Grid','Night Grid','Ночная стартовая решётка','Starting grid at night'],
    gold:['Podium Gold','Podium Gold','Подиум в золотом свете','The podium in golden light'],
  };
  const raceIds = new Set(bundle.races.map(raceKey));
  let preferences = {
    cover:Object.hasOwn(covers,settings?.cover) ? settings.cover : 'track',
    pins:Array.isArray(settings?.pins) ? [...new Set(settings.pins.filter(id=>raceIds.has(id)))].slice(0,3) : [],
    target:parseTarget(settings?.target) ? settings.target : '',
    ...passSettings(settings),
  };
  let saving=false;
  let passDraft=passSettings(settings);
  const requestedSection=new URLSearchParams(location.search).get('paddock');
  // Laps and results are public, so visitors get the same analysis. Only settings stay with the pilot.
  const reviewable=loadRace ? bundle.races.filter(race=>race.archive && race.lapRows.length) : [];
  let section=['showcase','progress','card','pass','results',...(owner?['style']:[]),...(reviewable.length?['race']:[])].includes(requestedSection)?requestedSection:'showcase';
  let selectedRace=(!owner && preferences.pins[0])||(bundle.races[0]?raceKey(bundle.races[0]):'');
  let format='wide',noticeTimer,alive=true,notice='';
  const first=bundle.races.find(race=>race.track==='monza')||bundle.races[0];
  let filters={track:first?.track||'monza',car:first?.car||'',days:90,weather:'all'};
  let weatherWish='dry';
  let resultsBy='track',resultsDays=0;
  let review={key:reviewable[0]?raceKey(reviewable[0]):'',status:'idle',review:null};
  // Сомнительный девиз ждёт администратора, на карточке остаётся прежний.
  function mottoText(review) {
    if(review?.status==='pending')return text(`Фраза «${review.motto}» на проверке. Пока на карточке видна прежняя.`,`Your motto “${review.motto}” is being reviewed. The previous one is shown for now.`);
    if(review?.status==='rejected')return text(`Фраза «${review.motto}» не прошла проверку. Напиши другую.`,`Your motto “${review.motto}” was not approved. Please choose another.`);
    return '';
  }
  function notify(message){notice=message;const box=root.querySelector('[data-pro-notice]');if(box)box.textContent=message;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{notice='';const current=root.querySelector('[data-pro-notice]');if(alive&&current)current.textContent='';},5000);}
  async function save(changes) {
    saving=true;
    const controls=[...root.querySelectorAll('button, select, input')].filter(el=>!el.disabled);
    controls.forEach(el=>{el.disabled=true;});
    try {
      const review=await onSave(changes);
      if(!alive)return;
      if(Object.hasOwn(changes,'pass_motto'))mottoReview=review;
      preferences={...preferences,...changes,...(Object.hasOwn(changes,'pass_style')?passSettings(changes):{})};
      render();
      notify((Object.hasOwn(changes,'pass_motto')&&mottoText(review))||text('Настройки сохранены.','Settings saved.'));
    } catch(error) {
      if(!alive)return;
      notify(error.status===409
        ? text('Настройки изменились в другом окне. Обнови страницу.','Settings changed in another window. Reload the page.')
        : text('Сохранить настройки не удалось.','Could not save settings.'));
    } finally {
      saving=false;
      controls.forEach(el=>{el.disabled=false;});
    }
  }
  function emptyRaces(){return `<p class="page-empty">${text('У пилота пока нет зачтённых гонок.','The driver has no counted races yet.')}</p>`;}
  function applyCover(){root.dataset.cover=preferences.cover;}
  function metric(label,value,hint='',cls=''){return `<div class="metric ${cls}"><span>${label}</span><strong>${value}</strong>${hint?`<small>${hint}</small>`:''}</div>`;}
  const insights=insightViews({owner,driver:bundle.profile.driver,text,number,escape,metric,trackName});
  function raceOptions(current,races=bundle.races){return races.map(race=>`<option value="${escape(raceKey(race))}"${raceKey(race)===current?' selected':''}>${escape(`${date(race.date)} · ${trackName(race.track)} · P${race.finish ?? '—'} · ${race.car}`)}</option>`).join('');}
  function render(){
    applyCover();
    pacePoint=-1;
    const entries=[['showcase',text('Витрина','Showcase')],['progress',text('Прогресс','Progress')]];
    if(reviewable.length)entries.push(['race',text('Разбор гонки','Race review')]);
    entries.push(['results',text('Трассы и старты','Tracks and starts')]);
    if(owner)entries.push(['style',text('Фон профиля','Profile background')]);
    entries.push(['pass',text('Карточка пилота','Driver card')]);
    // A race card belongs to the showcase, so its tab stays selected.
    const activeTab=section==='card'?'showcase':section;
    root.innerHTML=`<div class="profile-pro-toolbar"><div class="pro-tabs" role="tablist" aria-label="${text('Возможности Pro','Pro features')}">${entries.map(([id,label])=>`<button type="button" class="button" role="tab" id="section-${id}" data-section="${id}" aria-selected="${activeTab===id}" aria-controls="section-panel" tabindex="${activeTab===id?0:-1}">${label}</button>`).join('')}</div></div><div id="section-panel" role="tabpanel" aria-labelledby="section-${activeTab}">${({showcase:showcaseMarkup,progress:progressMarkup,card:cardMarkup,style:styleMarkup,race:()=>insights.race(review,raceOptions(review.key,reviewable)),results:resultsMarkup,pass:()=>passMarkup({profile:bundle.profile,settings:passDraft,owner,advanced,mottoReview,text})})[section]()}</div><p data-pro-notice class="page-help" role="status" aria-live="polite">${escape(notice)}</p>`;
    if(section==='card')void drawCard();
    if(section==='race' && review.status==='idle')void openReview(review.key);
  }
async function openReview(key) {
  const race=reviewable.find(item=>raceKey(item)===key);
  if(!race)return;
  const current=review={key,status:'loading',review:null};
  if(section==='race')render();
  try {
    current.review=raceReview(await loadRace(race.archive),bundle.profile.public_id);
    current.status='ready';
  } catch { current.status='error'; }
  // Another race may have been chosen while this one was loading.
  if(!alive || review!==current || section!=='race')return;
  const selecting=root.contains(document.activeElement);
  render();
  if(selecting)root.querySelector('#review-race')?.focus({preventScroll:true});
}
function resultsMarkup() {
  if(!bundle.races.length)return emptyRaces();
  const from=resultsDays?Date.parse(bundle.source.read_at)-resultsDays*86400000:-Infinity;
  return insights.results(bundle.races.filter(race=>Date.parse(race.date)>=from),resultsBy,resultsDays);
}
const periodRaces=()=>selectRaces(bundle,filters).filter(race=>matchesWeather(race,filters.weather));
function showcaseMarkup() {
  const pins = preferences.pins.map(key => bundle.races.find(race => raceKey(race) === key)).filter(Boolean);
  const cards = pins.map(race => {
    const photo=trackPhoto(race.track);
    return `<article class="race-highlight"${photo?` style="--race-image:url('${escape(photo)}')"`:''}><div class="highlight-top"><span class="highlight-label">${race.finish===1?text('Победа','Win'):race.finish<=3&&race.finish>0?text('Подиум','Podium'):race.positions>0?text('Прорыв','Positions gained'):text('Выбранный заезд','Featured race')}</span>${owner ? `<button class="icon-button" type="button" data-remove="${escape(raceKey(race))}" aria-label="${escape(text('Убрать из витрины', 'Remove from showcase') + ': ' + trackName(race.track))}">×</button>` : ''}</div><div class="track-heading"><small>${escape(date(race.date))} · MSK</small><h3>${escape(trackName(race.track))}</h3><span>${escape(race.car)}</span></div><div class="highlight-result"><strong>P${race.finish ?? '—'}</strong><div><span>${text('Старт', 'Grid')} P${race.start ?? '—'}</span><b class="${race.positions > 0 ? 'positive' : ''}">${signed(race.positions)} ${text('поз.', 'pos.')}</b></div></div><div class="highlight-facts">${[...raceFacts(race),...(finite(race.points)?[[text('Очки', 'Points'),number(race.points)]]:[])].slice(0,3).map(([label,value])=>`<div><span>${label}</span><b>${value}</b></div>`).join('')}</div>${owner ? `<button class="button secondary" type="button" data-card="${escape(raceKey(race))}">${text('Карточка для соцсетей', 'Card to share')} ↗</button>` : ''}${reviewable.includes(race)?`<button class="button secondary" type="button" data-review="${escape(raceKey(race))}">${text('Разбор гонки','Race review')}</button>`:''}</article>`;
  }).join('');
  if(!owner)return cards?`<div class="showcase-grid">${cards}</div>`:`<p class="page-empty">${text('Пилот пока не добавил заезды в витрину.','The driver has not pinned any races yet.')}</p>`;
  return `<div class="showcase-heading"><div><h3>${text('Моя гоночная витрина', 'My race showcase')}</h3><p>${text('Три заезда, которые рассказывают твою историю.', 'Three races that tell your story.')}</p></div><span class="small-pill">${pins.length} / 3</span></div><div class="showcase-grid">${cards || `<div class="empty">${text('Витрина пока пуста. Выбери гонку ниже или начни с готовой подборки: последняя победа, лучший прорыв и гонка на другой трассе.', 'Your showcase is empty. Choose a race below or start with our pick: latest win, best comeback and a race on another track.')}<button class="button" type="button" data-pick-pins${bundle.races.length?'':' disabled'}>${text('Подобрать за меня', 'Pick for me')}</button></div>`}</div><div class="showcase-editor"><div><h3>${text('Добавить памятный заезд', 'Add a memorable race')}</h3><p>${text('Победа, прорыв через пелотон или первый финиш — выбираешь ты.', 'A win, a recovery drive or your first finish — your choice.')}</p></div><label class="sr-only" for="pin-race">${text('Выбрать гонку', 'Choose a race')}</label><select id="pin-race">${raceOptions('')}</select><button class="button" type="button" data-add-pin>${text('В витрину', 'Pin race')} +</button></div><div class="muted-callout"${pins.length?'':' hidden'}>${text('Порядок можно менять кнопками ниже. Сохранённую витрину увидят посетители профиля.', 'Use the buttons below to reorder. Your saved showcase is visible to profile visitors.')}</div><div class="reorder-list">${pins.map((race, index) => `<div><span>${index + 1}. ${escape(trackName(race.track))} · ${date(race.date)} · P${race.finish}</span><button type="button" class="text-button" data-up="${index}" ${index === 0 ? 'disabled' : ''}>↑ ${text('Выше', 'Move up')}</button></div>`).join('')}</div>`;
}
const coverage=report=>text(`круги есть в ${report.srCoverage} из ${report.races} гонок`,`lap data in ${report.srCoverage} of ${report.races} races`);
function chartMarkup(chart) {
  const {points}=chart;
  const path=points.map(point=>`${point.left},${point.top}`).join(' ');
  // Every label must have room, so long histories show only some of the dates.
  const every=Math.ceil(points.length/6);
  const dates=points.filter((_,index)=>index%every===0);
  return `<div class="pace-chart" tabindex="0" role="group" aria-label="${text('Лучший круг каждой гонки. Стрелки влево и вправо переключают гонки.','Best lap of each race. Use the left and right arrows to move between races.')}">
    <div class="pace-scale" aria-hidden="true">${chart.ticks.map(tick=>`<span style="top:${tick.top}%">${lapTime(tick.value)}</span>`).join('')}</div>
    <div class="pace-plot">
      ${chart.ticks.map(tick=>`<i class="pace-line" style="top:${tick.top}%"></i>`).join('')}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="pace-area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ff4054" stop-opacity=".26"/><stop offset="1" stop-color="#ff4054" stop-opacity="0"/></linearGradient></defs>
        <path class="pace-area" d="M${points[0].left},100L${path}L${points.at(-1).left},100Z"/><polyline class="pace-path" points="${path}"/></svg>
      ${chart.target===null?'':`<i class="pace-target" style="top:${chart.target}%"><b>${text('Цель','Target')} ${escape(preferences.target)}</b></i>`}
      ${points.map((point,index)=>`<i class="pace-point${point.best?' is-best':''}${point.slow?' is-slow':''}" data-pace-point="${index}" style="left:${point.left}%;top:${point.top}%"></i>`).join('')}
      <i class="pace-cursor" hidden></i><div class="pace-tip" role="status" hidden></div>
    </div>
    <div class="pace-dates" aria-hidden="true">${dates.map(point=>`<span style="left:${point.left}%">${shortDate(point.race.date)}</span>`).join('')}</div></div>`;
}
let pacePoint=-1;
function raceTip(index) {
  const timed=periodRaces().filter(race=>race.bestLapMs>0), race=timed[index];
  const gap=race.bestLapMs-Math.min(...timed.map(row=>row.bestLapMs));
  return `<strong>${lapTime(race.bestLapMs)}</strong><span>${gap?`+${(gap/1000).toFixed(3)} ${text('с к лучшему','s to best')}`:text('Лучший круг периода','Best lap of the period')}</span>
    <span>${date(race.date)} · P${race.start??'—'} → P${race.finish??'—'}</span>${race.laps?`<span>${text('Валидных кругов','Valid laps')}: ${race.laps-race.invalid} ${text('из','of')} ${race.laps}</span>`:''}`;
}
function showPace(index) {
  const plot=root.querySelector('.pace-plot');
  if(!plot)return;
  const points=[...plot.querySelectorAll('[data-pace-point]')], tip=plot.querySelector('.pace-tip'), cursor=plot.querySelector('.pace-cursor');
  points[pacePoint]?.classList.remove('is-active');
  pacePoint=index;
  tip.hidden=cursor.hidden=index<0;
  if(index<0)return;
  const point=points[index];
  point.classList.add('is-active');
  cursor.style.left=point.style.left;
  tip.innerHTML=section==='race'?insights.lapTip(review.review,index):raceTip(index);
  const left=parseFloat(point.style.left), top=parseFloat(point.style.top);
  tip.style.left=left+'%';tip.style.top=top+'%';
  tip.dataset.side=left>75?'left':left<25?'right':'center';
  tip.dataset.below=String(top<45);
}
function onPointer(event) {
  const plot=event.target.closest('.pace-plot');
  if(!plot){if(pacePoint>=0 && (event.type==='pointerdown' || !root.querySelector('.pace-chart')?.contains(document.activeElement)))showPace(-1);return;}
  const box=plot.getBoundingClientRect(), at=(event.clientX-box.left)/box.width*100;
  const lefts=[...plot.querySelectorAll('[data-pace-point]')].map(point=>parseFloat(point.style.left));
  const index=lefts.reduce((near,left,i)=>Math.abs(left-at)<Math.abs(lefts[near]-at)?i:near,0);
  if(index!==pacePoint)showPace(index);
}
// A finger "leaves" the moment it is lifted; the tapped value must stay on screen.
function onLeave(event){if(event.pointerType==='mouse')showPace(-1);}
function progressMarkup() {
  if(!bundle.races.length)return emptyRaces();
  // Dry and wet laps are different speeds: with both on record the choice belongs to the pilot.
  const known=new Set(selectRaces(bundle,filters).map(race=>race.wet));
  const weatherChoice=known.has(0) && known.has(1);
  filters.weather=weatherChoice?weatherWish:'all';
  const races = periodRaces(), report = progressReport(races);
  const cutoff=Date.parse(bundle.source.read_at)-filters.days*86400000;
  const form=progressReport(bundle.races.filter(race=>Date.parse(race.date)>=cutoff));
  const formSummary=`<section><h3>${text('Гоночная форма','Race form')} · ${filters.days} ${text('дней','days')}</h3><div class="progress-metrics">
    ${metric(text('Все зачтённые гонки','All counted races'),number(form.races))}
    ${metric(text('Победы / подиумы','Wins / podiums'),`${form.wins} / ${form.podiums}`)}
    ${metric(text('Валидные круги','Valid laps'),form.validShare===null?'—':number(form.validShare)+'%',form.laps?`${number(form.laps-form.invalid)} ${text('из','of')} ${number(form.laps)} · ${coverage(form)}`:coverage(form))}
  </div></section>`;
  const circuitOptions = [...new Set(bundle.races.map(race=>race.track))];
  const options = [...new Set(bundle.races.filter(race => race.track === filters.track).map(race => race.car))];
  if (!options.includes(filters.car)) filters.car = options[0] || '';
  const target = parseTarget(preferences.target), targetGap = target && report.best ? report.best - target : null;
  const chart = paceChart(races, owner ? target : null);
  const graph = chart ? chartMarkup(chart) : `<div class="empty">${text('За этот период подходящих гонок нет.', 'No matching races in this period.')}</div>`;
  const goal=owner?`<aside class="goal-panel"><span class="eyebrow">${text('Личная цель', 'Personal target')}</span><h3>${text('Следующий шаг', 'Next milestone')}</h3><label for="lap-target">${text('Целевой круг', 'Target lap')}</label><div class="goal-input"><input id="lap-target" value="${escape(preferences.target)}" placeholder="1:46.000" inputmode="decimal" maxlength="9"><button class="icon-button" type="button" data-save-goal aria-label="${text('Сохранить цель', 'Save target')}">✓</button></div><strong class="goal-gap">${targetGap === null ? '—' : targetGap <= 0 ? text('Цель достигнута', 'Target reached') : `${(targetGap / 1000).toFixed(3)} ${text('с','s')}`}</strong><p>${text('Цель видна только тебе. Время круга зависит от условий заезда.', 'Only you can see this target. Lap times depend on session conditions.')}</p></aside>`:'';
  return `<div class="section-heading"><div><h3>${owner?text('Мой прогресс', 'My progress'):text('Прогресс пилота','Driver progress')}</h3><p>${text('Одна трасса и одна машина. Только зачтённые гонки.', 'One track and one car. Counted races only.')}</p></div>${owner?`<button class="button secondary" type="button" data-report>${text('Скачать отчёт', 'Download report')} ↓</button>`:''}</div>${formSummary}<div class="filters"><label>${text('Трасса', 'Track')}<select id="filter-track">${circuitOptions.map(id => `<option value="${escape(id)}"${id === filters.track ? ' selected' : ''}>${escape(trackName(id))}</option>`).join('')}</select></label><label>${text('Машина', 'Car')}<select id="filter-car">${options.map(car => `<option value="${escape(car)}"${car === filters.car ? ' selected' : ''}>${escape(car)}</option>`).join('')}</select></label><label>${text('Период', 'Period')}<select id="filter-days">${[30,90,180,365].map(days => `<option value="${days}"${days === filters.days ? ' selected' : ''}>${days} ${text('дней', 'days')}</option>`).join('')}</select></label>${weatherChoice?`<label>${text('Погода','Weather')}<select id="filter-weather">${[['all',text('Любая','Any')],['dry',text('Сухо','Dry')],['wet',text('Дождь','Wet')]].map(([value,label])=>`<option value="${value}"${value===filters.weather?' selected':''}>${label}</option>`).join('')}</select></label>`:''}<div class="sample-pill">${text('Гонок в выборке', 'Races in sample')}: ${number(report.races)}</div></div><div class="progress-metrics">${metric(text('Лучший гоночный круг', 'Best race lap'), lapTime(report.best), text('В выбранном периоде', 'Within selected period'))}${metric(text('Медиана лучших кругов', 'Median race best lap'), lapTime(report.median), `${report.timed.length} ${text('гонок с временем', 'timed races')}`)}${metric(text('Прогресс лучших кругов', 'Race best-lap progress'), report.improvement === null ? '—' : `${report.improvement >= 0 ? '−' : '+'}${(Math.abs(report.improvement) / 1000).toFixed(3)} ${text('с','s')}`, text('Медианы первой и второй половин', 'First-half vs second-half medians'), report.improvement > 0 ? 'good' : '')}</div><div class="progress-layout"><section class="chart-panel"><div class="chart-head"><div><span class="eyebrow">${text('Лучший круг каждой гонки', 'Best lap in each race')}</span><h3>${escape(trackName(filters.track))} <span>/ ${escape(filters.car)}</span></h3></div><span class="tiny">${text('Выше — быстрее', 'Higher is faster')} ↑</span></div>${graph}<p class="method-note">${text('Сравнение по порядку гонок; погода и состояние трассы могут различаться. Это лучшие круги между гонками, не анализ стабильности каждого круга.', 'Race-order comparison; weather and track conditions may differ. These are race best laps, not lap-by-lap consistency.')}</p></section>${goal}</div><div class="progress-secondary">${metric(text('Победы / подиумы', 'Wins / podiums'), `${report.wins} / ${report.podiums}`)}${metric(text('Сумма изменений ELO', 'Sum of ELO changes'), signed(report.eloDelta), `${report.eloCoverage} / ${report.races} ${text('гонок с данными', 'races covered')}`)}${metric(text('Доля валидных кругов', 'Valid lap share'), report.validShare === null ? '—' : `${report.validShare.toFixed(1)}%`, report.laps?`${number(report.laps-report.invalid)} ${text('из','of')} ${number(report.laps)} · ${coverage(report)}`:coverage(report))}${metric(text('Разброс лучших кругов', 'Race best-lap spread'), report.spread === null ? '—' : `${(report.spread / 1000).toFixed(3)} ${text('с','s')}`, text('Межквартильный диапазон', 'Interquartile range'))}</div>${insights.time(races)}<details class="methodology"><summary>${text('Что именно посчитано', 'How these metrics are calculated')}</summary><p>${text('Полный опубликованный реестр прочитан с одной ревизией. Выбраны зачтённые гонки, трасса, машина и период относительно даты снимка. Прогресс — разница медиан лучших кругов хронологических половин; минимум 6 времён. Доля валидных кругов = валидные круги / все круги в гонках, где записаны круги. Круги с заездом в боксы и выездом ACC обычно помечает невалидными. Валидность не означает отсутствие контактов. Неизвестные значения не заменяются нулём. Чистый круг — валидный, не первый и не медленнее обычного темпа гонки больше чем на 3%. Лучшие сектора берутся только из валидных кругов.', 'The complete published history was read at one revision. Counted races are filtered by track, car and period relative to the snapshot date. Progress compares medians of chronological halves, requiring at least 6 timed races. Valid lap share = valid laps / all laps in races with recorded laps. ACC normally marks pit-in and pit-out laps invalid. Validity does not imply no contact. Unknown values are not replaced with zero. A clean lap is valid, not the first one and at most 3% slower than the usual race pace. Best sectors come from valid laps only.')}</p></details>`;
}
function cardMarkup() {
  if(!selectedRace)return emptyRaces();
  const square=format==='square';
  const actions=owner?`
    <label for="card-format">${text('Формат', 'Format')}</label>
    <select id="card-format">
      <option value="wide"${square?'':' selected'}>${text('Широкий', 'Landscape')} · 16:9</option>
      <option value="square"${square?' selected':''}>${text('Квадрат', 'Square')} · 1:1</option>
    </select>`:'';
  const sharing=owner?`
    <button class="button" type="button" data-export-png>${text('Скачать PNG', 'Download PNG')} ↓</button>
    <button class="button secondary" type="button" data-copy-link>${text('Скопировать ссылку профиля', 'Copy profile link')}</button>`:'';
  return `<div class="section-heading"><div><button class="text-button" type="button" data-section="showcase">← ${text('Витрина','Showcase')}</button><h3>${text('Карточка заезда', 'Race result card')}</h3><p>${text('Картинка с результатом для соцсетей и чатов.','A picture of the result for social media and chats.')}</p></div>${owner?`<span class="small-pill">PNG · ${square?'1080 × 1080':'1200 × 675'}</span>`:''}</div>
    <div class="card-layout">
      <div class="card-canvas-wrap${square?' card-canvas-wrap--square':''}">
        <canvas id="result-canvas" width="${square?1080:1200}" height="${square?1080:675}" role="img" aria-label="${text('Карточка выбранного результата', 'Selected race result card')}"></canvas>
      </div>
      <aside class="card-controls">
        <label for="card-race">${text('Гонка', 'Race')}</label><select id="card-race">${raceOptions(selectedRace)}</select>
        ${actions}<div class="card-description">${cardDescription()}</div>${sharing}
      </aside>
    </div>`;
}
// Only what is known about the race. Empty ratings would leave dashes on the picture.
function raceFacts(race) {
  return [[text('Лучший круг','Best lap'),lapTime(race.bestLapMs)],
    ...(race.laps?[[text('Валидные круги','Valid laps'),`${race.laps-race.invalid} / ${race.laps}`]]:[]),
    ...(finite(race.eloDelta)?[['ELO',signed(race.eloDelta)]]:[]),...(finite(race.srDelta)?[['SR',signed(race.srDelta)]]:[])];
}
function cardDescription() {
  const race = bundle.races.find(row => raceKey(row) === selectedRace);
  return `<b>${escape(trackName(race.track))}</b><span>${date(race.date)} · MSK</span><span>${escape(race.car)}</span><span>${text('Старт', 'Grid')} P${race.start ?? '—'} → ${text('Финиш', 'Finish')} P${race.finish}</span><span>${text('Лучший круг', 'Best lap')} ${lapTime(race.bestLapMs)}</span>${raceFacts(race).slice(1).map(([label,value])=>`<span>${label} ${value}</span>`).join('')}`;
}
function styleMarkup() {
  const [ru,en,hintRu,hintEn]=covers[preferences.cover];
  return `<div class="section-heading"><div><h3>${text('Фон профиля', 'Profile background')}</h3><p>${text('Меняет шапку профиля и подложку всей страницы. Применяется сразу, его видят все посетители.', 'Changes the profile header and the page backdrop. Applied at once and visible to every visitor.')}</p></div>
      <a class="button secondary" href="?id=${encodeURIComponent(profile.public_id)}&amp;appearance=edit">${text('Шапка и эффекты','Header and effects')} ↗</a></div>
    <div class="cover-options">${Object.entries(covers).map(([id,names])=>`<button class="cover-option${preferences.cover===id?' selected':''}" type="button" data-cover="${id}" aria-pressed="${preferences.cover===id}">
      <span class="cover-swatch cover-${id}"></span><span><b>${text(names[0],names[1])}</b><small>${preferences.cover===id?text('Выбрано','Selected')+' ✓':text(names[2],names[3])}</small></span></button>`).join('')}</div>
    <div class="appearance-preview"><div class="cover-person">${profile.avatar?`<img src="${escape(profile.avatar)}" alt="">`:''}<div><span class="eyebrow">${text(ru,en)}</span><h3>${escape(bundle.profile.driver)}</h3><p>#${escape(bundle.profile.race_number)} <span>/</span> ${escape(profile.teamName||'ASG Racing')}</p></div></div><small>${text(hintRu,hintEn)}</small></div>`;
}
async function drawCard() {
  const canvas = root.querySelector('#result-canvas');
  if (!canvas) return;
  const race = bundle.races.find(row => raceKey(row) === selectedRace);
  const width = format === 'wide' ? 1200 : 1080, height = format === 'wide' ? 675 : 1080;
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#16202e'); gradient.addColorStop(1, '#100f16'); ctx.fillStyle = gradient; ctx.fillRect(0,0,width,height);
  const photo=trackPhoto(race.track);
  if(photo){
    try {
      const image=new Image();
      image.src=photo;
      await image.decode();
      if(!alive || !canvas.isConnected)return;
      const scale=Math.max(width/image.naturalWidth,height/image.naturalHeight);
      const scaledWidth=image.naturalWidth*scale, scaledHeight=image.naturalHeight*scale;
      ctx.drawImage(image,(width-scaledWidth)/2,(height-scaledHeight)/2,scaledWidth,scaledHeight);
    } catch { /* The gradient handles unavailable track photos. */ }
  }
  if(!alive || !canvas.isConnected)return;
  ctx.fillStyle = '#080d16b8'; ctx.fillRect(0,0,width,height);
  const square = format === 'square', margin = 65;
  const write = (value, x, y, size, color = '#edf3fa', weight = 600, max = width - margin * 2) => { ctx.fillStyle=color;ctx.font=`${weight} ${size}px "Segoe UI",Arial,sans-serif`;while(ctx.measureText(String(value)).width>max && size>12){size--;ctx.font=`${weight} ${size}px "Segoe UI",Arial,sans-serif`;}ctx.fillText(String(value),x,y); };
  ctx.fillStyle = '#ff334d'; ctx.fillRect(margin, 46, 56, 4);
  write('ASG RACING', margin, 91, 28, '#f4f6fa', 800);
  write(text('ГОНОЧНЫЙ РЕЗУЛЬТАТ', 'RACE RESULT'), margin, 125, 14, '#b3bdcc', 500);
  write(trackName(race.track), margin, square ? 250 : 235, square ? 75 : 68, '#fff', 700);
  write(`${date(race.date)} · MSK`, margin, square ? 294 : 277, 20, '#c2cad6', 400);
  write(`P${race.finish}`, square ? margin : width - 310, square ? 520 : 282, square ? 160 : 155, race.finish <= 3 ? '#f2d18c' : '#fff', 800);
  write(`${text('СТАРТ', 'GRID')} P${race.start ?? '—'}   →   ${text('ФИНИШ', 'FINISH')} P${race.finish}`, margin, square ? 570 : 350, 19, '#bdc7d6', 500);
  write(bundle.profile.driver, margin, square ? 660 : 409, square ? 36 : 34, '#fff', 700);
  write(`#${bundle.profile.race_number}  /  ${race.car}`, margin, square ? 702 : 445, 21, '#bbc5d4', 400);
  const facts = raceFacts(race).map(([label,value])=>[label.toUpperCase(),value]);
  const y = square ? 804 : 517, column = (width - margin * 2) / Math.max(3,facts.length);
  facts.forEach(([label,value], i) => {write(label,margin+i*column,y,14,'#b1bdcd',500,column-15);write(value,margin+i*column,y+48,38,'#fff',700,column-15);});
  ctx.strokeStyle='#ffffff30';ctx.beginPath();ctx.moveTo(margin,height-78);ctx.lineTo(width-margin,height-78);ctx.stroke();
  write('asgracing.ru',margin,height-38,20,'#cbd3df',600);
  canvas.dataset.ready = 'true';
}
function download(blob, filename) {
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function reportText() {
  const rows = periodRaces(), r = progressReport(rows);
  return [bundle.profile.driver, profileUrl, `${trackName(filters.track)} / ${filters.car}`, `${filters.days} ${text('дней до даты снимка', 'days ending at snapshot')} ${bundle.source.read_at}`,
    `${text('Зачтённых гонок', 'Counted races')}: ${r.races}`, `${text('Лучший круг', 'Best lap')}: ${lapTime(r.best)}`, `${text('Медиана лучших кругов', 'Median race best lap')}: ${lapTime(r.median)}`,
    `${text('Изменение ELO, сумма', 'ELO changes, sum')}: ${signed(r.eloDelta)} (${r.eloCoverage}/${r.races})`, `${text('Доля валидных кругов', 'Valid lap share')}: ${r.validShare === null ? '—' : r.validShare.toFixed(1)+'%'} (${r.srCoverage}/${r.races})`,
    text('Погода и условия гонок могут различаться. Лучшие круги не измеряют покруговую стабильность. Валидность не означает отсутствие контактов.', 'Weather and session conditions may differ. Race best laps do not measure lap-by-lap consistency. Validity does not imply no contact.'),
    `revision=${bundle.source.revision}; archive_revision=${bundle.source.archive_revision}`, '', ...rows.map(row => `${row.date} | ${row.source}:${row.id} | P${row.start}→P${row.finish} | ${lapTime(row.bestLapMs)}`)].join('\n');
}
async function onClick(event) {
  const button = event.target.closest('button'); if (!button || saving) return;
  if (button.dataset.section) { section=button.dataset.section; render();root.querySelector(`#section-${section}`).focus(); }
  else if (button.dataset.card) { selectedRace=button.dataset.card;section='card';render();root.querySelector('.section-heading [data-section]').focus(); }
  else if (button.dataset.resultsBy) { resultsBy=button.dataset.resultsBy;render();root.querySelector(`[data-results-by="${resultsBy}"]`).focus(); }
  else if (button.dataset.review) { section='race';review={key:button.dataset.review,status:'idle',review:null};render();root.querySelector('#section-race').focus(); }
  else if (Object.hasOwn(button.dataset,'reviewRetry')) await openReview(review.key);
  else if (!owner) return;
  else if (button.dataset.remove) await save({pins:preferences.pins.filter(key=>key!==button.dataset.remove)});
  else if (Object.hasOwn(button.dataset,'pickPins')) await save({pins:initialShowcase(bundle.races)});
  else if (Object.hasOwn(button.dataset,'addPin')) {
    const key=root.querySelector('#pin-race').value;
    if(!raceIds.has(key))return;
    if(preferences.pins.includes(key))return notify(text('Эта гонка уже в витрине','This race is already pinned'));
    if(preferences.pins.length>=3)return notify(text('В витрине три места. Сначала убери один заезд.','Your showcase has three slots. Remove a race first.'));
    await save({pins:[...preferences.pins,key]});
  }
  else if (button.dataset.up) {
    const index=Number(button.dataset.up), pins=[...preferences.pins];
    [pins[index-1],pins[index]]=[pins[index],pins[index-1]];
    await save({pins});
  }
  else if (button.dataset.cover) await save({cover:button.dataset.cover});
  else if (Object.hasOwn(button.dataset,'saveGoal')) {
    const input=root.querySelector('#lap-target');
    if(!parseTarget(input.value)){input.setAttribute('aria-invalid','true');return notify(text('Формат цели: 1:46.000','Use the format 1:46.000'));}
    await save({target:input.value.trim()});
  }
  else if (Object.hasOwn(button.dataset,'savePass')) {
    const values=readPass();
    await save(advanced?values:{pass_style:values.pass_visible?values.pass_style:'hidden'});
  }
  else if (Object.hasOwn(button.dataset,'exportPass')) {
    try {await exportPass({profile:bundle.profile,settings:readPass(),side:button.dataset.exportPass,text,download,preview:root.querySelector('[data-pass-preview]')});}
    catch {notify(text('Не удалось создать PNG.','Could not create PNG.'));}
  }
  else if (Object.hasOwn(button.dataset,'exportPng')) { const canvas=root.querySelector('#result-canvas');if(canvas.dataset.ready!=='true')return notify(text('Подожди, карточка ещё рисуется.','Please wait for the card to finish rendering.'));try{canvas.toBlob(blob=>{if(blob){download(blob,`ASG-${bundle.profile.public_id}-${selectedRace.split(':').at(-1)}-${format}.png`);notify(text('Карточка сохранена в PNG','PNG card downloaded'));}else notify(text('Не удалось создать изображение','Could not create image'));},'image/png');}catch{notify(text('Браузер не разрешил экспорт изображения','Image export was blocked by the browser'));} }
  else if (Object.hasOwn(button.dataset,'copyLink')) { try{await navigator.clipboard.writeText(profileUrl);notify(text('Ссылка профиля скопирована','Profile link copied'));}catch{notify(profileUrl);} }
  else if (Object.hasOwn(button.dataset,'report')) { download(new Blob([reportText()],{type:'text/plain;charset=utf-8'}),`ASG-progress-${filters.track}-${filters.days}d.txt`); }
}
function readPass() {
  const style=root.querySelector('#pass-style')?.value;
  return passSettings({pass_style:style,pass_accent:root.querySelector('[name="pass-accent"]:checked')?.value,
    pass_motto:root.querySelector('#pass-motto')?.value,
    pass_visible:root.querySelector('#pass-visible')?.checked ?? style!=='hidden'});
}
function onPassInput(event) {
  if(!event.target.closest('.studio-card-controls'))return;
  const preview=root.querySelector('[data-pass-preview]');
  const values=passDraft=readPass();
  for(const card of preview.querySelectorAll('.racing-pass')) {
    card.dataset.cardStyle=values.pass_style;
    card.style.setProperty('--pass-accent',values.pass_accent??''); // empty returns the rank colour
    card.querySelector('.pass-front .pass-bottom span').textContent=values.pass_motto;
  }
  const length=root.querySelector('[data-motto-length]');
  if(length)length.textContent=`${values.pass_motto.length} / 48`;
}
function onChange(event) {
  const {id,value}=event.target;
  if(id==='filter-track'){filters.track=value;filters.car=bundle.races.find(race=>race.track===value)?.car||'';}
  else if(id==='filter-car')filters.car=value;
  else if(id==='filter-days')filters.days=Number(value);
  else if(id==='filter-weather')weatherWish=value;
  else if(id==='results-days')resultsDays=Number(value);
  else if(id==='review-race')return void openReview(value);
  else if(id==='card-race')selectedRace=value;
  else if(owner && id==='card-format')format=value;
  else return;
  render();root.querySelector(`#${id}`)?.focus();
}
function onKeydown(event) {
  if(event.target.matches('.pace-chart') && ['ArrowLeft','ArrowRight','Escape'].includes(event.key)) {
    const last=root.querySelectorAll('[data-pace-point]').length-1;
    event.preventDefault();
    showPace(event.key==='Escape'?-1:event.key==='ArrowRight'?Math.min(last,pacePoint+1):pacePoint<0?last:Math.max(0,pacePoint-1));
    return;
  }
  const button=event.target.closest('[role="tab"]');if(!button||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const group=[...button.parentElement.querySelectorAll('[role="tab"]')];const current=group.indexOf(button);
  const index=event.key==='Home'?0:event.key==='End'?group.length-1:(current+(event.key==='ArrowRight'?1:-1)+group.length)%group.length;
  event.preventDefault();group[index].click();
}

  root.addEventListener('click',onClick);root.addEventListener('change',onChange);root.addEventListener('input',onPassInput);root.addEventListener('keydown',onKeydown);root.addEventListener('pointermove',onPointer);root.addEventListener('pointerdown',onPointer);root.addEventListener('pointerleave',onLeave);
  render();
  return {root,destroy(){alive=false;clearTimeout(noticeTimer);root.removeEventListener('click',onClick);root.removeEventListener('change',onChange);root.removeEventListener('input',onPassInput);root.removeEventListener('keydown',onKeydown);root.removeEventListener('pointermove',onPointer);root.removeEventListener('pointerdown',onPointer);root.removeEventListener('pointerleave',onLeave);}};
}
