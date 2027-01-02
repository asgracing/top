import {esc,reasonChoice,bindReasons,readReasons,reasonFields,reasonText,reportHref} from './model.js';
import {resolveRace,parseRaceLink,momentValue,raceLink,driverLabel,parseRaceElapsed,formatRaceElapsed,readEvidence} from './ux.js';
import {showContacts} from './contacts.js';
import {isDriverId,sportJson} from '../../src/data/sport/api.js';
import {raceInfo} from '../../src/data/sport/rows.js';

export async function openIntake(context,{identity,request,dialog,tx,date,language}){
 const d=dialog(tx('Подать репорт','Submit report')),body=d.querySelector('.report-body');
 body.textContent=tx('Загрузка…','Loading…');
 try{
  const me=await identity();if(!me){body.innerHTML=`<p>${tx('Войдите через Steam, чтобы связать репорт с вашим профилем.','Sign in with Steam so the report is linked to your profile.')}</p><a class="button" href="https://auth.asgracing.ru/v1/auth/steam/start?return_path=${encodeURIComponent(location.pathname+location.search)}">${tx('Войти через Steam','Sign in with Steam')}</a>`;return;}
  let data=await request('/v1/reports/draft'),draftRevision=data._draft_revision??0,conflicted=false;
  if(context.race_id&&context.race_id!==data.race_id)data={decision_draft:data.decision_draft};
  Object.assign(data,context);data.request_key||=crypto.randomUUID();data._ux||={};
  let race=null,step=0,saveChain=Promise.resolve(),revision=0,acknowledged=0,timer,loadRevision=0,loadedRaceInput;
  // Use the same V3 history as the profile; a copied result URL remains available.
  let recent=[];
  const readRecent=!context.race_id&&isDriverId(me.public_id)
   ? sportJson('driver/'+me.public_id).then(rows=>{
    const seen=new Set();
    recent=rows.filter(row=>(!row.session||row.session==='R')&&/^[a-f0-9]{64}$/.test(row.sha)&&/^\d{6}_\d{6}$/.test(row.stamp))
     .sort((a,b)=>b.stamp.localeCompare(a.stamp)).filter(row=>!seen.has(row.sha)&&seen.add(row.sha))
     .slice(0,20).map(raceInfo);
   }).catch(()=>{}) : null;
  const notice=()=>body.querySelector('[data-save-status]');
  const recentChoices=()=>recent.length?`<label>${tx('Мои недавние гонки','My recent races')}<select data-recent><option value="">${tx('Выберите гонку','Select a race')}</option>${recent.map(item=>`<option value="${esc(raceLink(item,language()))}"${item.race_id===data.race_id?' selected':''}>${esc(item.track.replaceAll('_',' ')+' · '+item.server_name+' · '+date(Date.parse(item.finished_at)/1000))}</option>`).join('')}</select></label>`:'';
  const timeLabel=()=>data.race_elapsed_seconds==null?'':tx('От старта','From race start')+' '+formatRaceElapsed(data.race_elapsed_seconds);
  function snapshot(){const payload=JSON.parse(JSON.stringify(data));delete payload.race;return payload;}
  function queueSave(){
   clearTimeout(timer);const payload=snapshot(),at=++revision;
   saveChain=saveChain.catch(()=>{}).then(async()=>{if(conflicted)throw Error('draft_conflict');try{const result=await request('/v1/reports/draft',{payload:{...payload,_draft_revision:draftRevision}});draftRevision=result.revision??draftRevision;acknowledged=at;if(notice())notice().textContent=tx('Черновик сохранён','Draft saved');}catch(err){if(err.message==='draft_conflict')conflicted=true;throw err;}});
   return saveChain;
  }
  d.addEventListener('close',()=>{clearTimeout(timer);if(revision>acknowledged)queueSave().catch(showUnsaved);},{once:true});
  // The form is already closed, so the text that was not saved is given back.
  function showUnsaved(){
   if(!data.moment&&!data._ux.race_elapsed&&!data.description&&!data.evidence?.length)return;
   const text=[timeLabel()||data._ux.race_elapsed,data.moment,data.description,...data.evidence||[]].filter(Boolean).join('\n\n');
   dialog(tx('Черновик не сохранён','Draft not saved')).querySelector('.report-body').innerHTML=
    `<p role="alert">${tx('Не удалось сохранить последние изменения. Скопируйте текст и откройте форму ещё раз.','Could not save the latest changes. Copy the text and open the form again.')}</p><textarea readonly rows="10" aria-label="${tx('Текст черновика','Draft text')}">${esc(text)}</textarea>`;
  }
  const error=err=>{const target=body.querySelector('[data-error]');if(target){target.textContent=err.message==='draft_conflict'?tx('Черновик изменён в другом окне или Discord. Скопируйте ваши изменения и заново откройте форму. Другой черновик не перезаписан.','The draft changed in another window or Discord. Copy your edits and reopen this form. The other draft was not overwritten.'):err.message==='invalid_evidence_url'?tx('Можно добавить до 10 HTTPS-ссылок, каждую с новой строки.','You can add up to 10 HTTPS links, one per line.'):err.message==='invalid_race_elapsed_seconds'?tx('Укажите время от старта в формате ММ:СС или Ч:ММ:СС.','Use MM:SS or H:MM:SS for the time from the start.'):err.message==='incident_location_required'?tx('Укажите время от старта или круг и место инцидента.','Enter the time from the start or describe the lap and location.'):err.message==='invalid_participants'?tx('Выберите, на кого подаёте репорт.','Choose the driver you are reporting.'):err.message==='ambiguous_race'?tx('Этот ID есть в двух архивах. Выберите архив ниже.','This ID exists in both archives. Choose an archive below.'):tx('Не удалось продолжить. Проверьте ссылку, поля и подключение. Введённые данные сохранены в форме.','Could not continue. Check the link, fields and connection. Your answers remain in the form.');if(err.message==='ambiguous_race')body.querySelector('[data-archive]')?.removeAttribute('hidden');}};
  const input=(title,name,value='',hint='',extra='')=>`<label>${esc(title)}<input name="${name}" value="${esc(value)}" ${extra}><small>${esc(hint)}</small></label>`;
  const area=(title,name,value='',hint='',extra='')=>`<label>${esc(title)}<textarea name="${name}" ${extra}>${esc(value)}</textarea><small>${esc(hint)}</small></label>`;
  function collect(){
   const form=body.querySelector('form');if(!form)return;
   const f=new FormData(form);
   if(step===0){data._ux.race_input=String(f.get('race')||''); if(race){data.accused=f.getAll('accused');data.participants=[...new Set([...f.getAll('participants'),...data.accused])];}}
   if(step===1){data._ux.location=f.get('moment');data._ux.race_elapsed=f.get('race_elapsed');const seconds=parseRaceElapsed(data._ux.race_elapsed);data.race_elapsed_seconds=Number.isInteger(seconds)?seconds:null;data._ux.video_moment=f.get('video_moment');data.description=f.get('description');delete data.reason_codes;Object.assign(data,reasonFields(readReasons(body,'reason')));data.evidence=String(f.get('evidence')||'').split('\n').map(s=>s.trim()).filter(Boolean);data.late_reason=f.get('late_reason')||'';data.moment=momentValue(data);}
  }
  function bind(){
   const form=body.querySelector('form');
   if(form){form.addEventListener('input',()=>{collect();revision++;clearTimeout(timer);if(notice())notice().textContent=tx('Сохранение…','Saving…');timer=setTimeout(()=>queueSave().catch(error),500);});form.addEventListener('change',()=>{collect();queueSave().catch(error);});}
   body.querySelectorAll('[data-step]').forEach(b=>b.onclick=async()=>{try{collect();await queueSave();step=Number(b.dataset.step);await paint();}catch(e){error(e);}});
  }
  function chrome(){return `<p class="report-progress">${tx(`Шаг ${step+1} из 3`,`Step ${step+1} of 3`)} · ${[tx('Гонка и пилоты','Race and drivers'),tx('Инцидент и материалы','Incident and evidence'),tx('Проверка','Review')][step]}</p>`;}
  const status=()=>`<p data-save-status role="status" aria-live="polite"></p><p data-error role="alert"></p>`;
  async function loadRace(){
   collect();const f=new FormData(body.querySelector('form')),value=String(f.get('race')||'');
   const selected=f.get('namespace')||null;
   const current=++loadRevision;
   const loaded=await resolveRace(value,selected,request);
   if(current!==loadRevision||!d.isConnected||body.querySelector('[name=race]').value!==value)return;
   if(data.race_id&&data.race_id!==loaded.race_id||data.namespace&&data.namespace!==loaded.namespace){
    data.accused=[];data.participants=[];data.race_elapsed_seconds=null;data._ux.race_elapsed='';
   }
   race=loaded;loadedRaceInput=value.trim();data.race_id=race.race_id;data.namespace=race.namespace;data.race=race;
   if(context.race_id===race.race_id&&context.accused_id&&!data.accused?.length&&race.drivers[context.accused_id])data.accused=[context.accused_id];
   data.participants=[...new Set([...(data.participants||[]),...(data.accused||[])])];
   await queueSave();await paint();
  }
  // A new step starts from its top: the button of the former one is at the bottom of a long form.
  let shownStep=step;
  async function paint(){
   if(step!==shownStep){
    shownStep=step;
    queueMicrotask(()=>{d.scrollTop=0;});
   }
   if(!d.isConnected)return;
   if(step===0){
    body.innerHTML=chrome()+`<form><div data-recent-races>${recentChoices()}</div>${input(tx('Ссылка на результаты гонки','Race results link'),'race',data._ux.race_input||data.race_id&&raceLink(data,language())||'',tx('Архив гонок → нужная гонка → «Скопировать ссылку на гонку».','Race archive → select a race → “Copy race link”.'),'required')}<p><a href="${language()==='en'?'/en':''}/races/" target="_blank" rel="noopener">${tx('Открыть архив гонок','Open race archive')} ↗</a></p><label data-archive hidden>${tx('Уточните архив','Choose archive')}<select name="namespace"><option value="">${tx('Определить по ссылке','Detect from link')}</option><option value="top">${tx('Общий архив','General archive')}</option><option value="hourly">Hourly</option></select></label><button type="button" data-load>${tx(race?'Выбрать другую гонку':'Показать пилотов',race?'Load another race':'Show drivers')}</button><div data-people>${race?`<fieldset><legend>${esc(race.title)} · ${date(race.finished_at)}</legend><p>${tx('На кого подаёте репорт?','Which driver are you reporting?')}</p><p>${tx('Номер машины указан по результатам этой гонки. #— означает, что номер не записан.','Car numbers come from this race’s results. #— means the number was not recorded.')}</p>${Object.entries(race.drivers).filter(([id])=>id!==me.public_id).map(([id,name])=>`<label class="report-choice"><input type="checkbox" name="accused" value="${esc(id)}"${data.accused?.includes(id)?' checked':''}>${esc(driverLabel(race,id))}</label>`).join('')}<details><summary>${tx('Другие участники инцидента (необязательно)','Other involved drivers (optional)')}</summary><p>${tx('Кого ещё затронул эпизод. Они получат доступ к материалам. Выбранные выше пилоты добавляются автоматически.','Other people involved. They will have access to the evidence. Reported drivers are included automatically.')}</p>${Object.entries(race.drivers).filter(([id])=>id!==me.public_id).map(([id,name])=>`<label class="report-choice"><input type="checkbox" name="participants" value="${esc(id)}"${data.participants?.includes(id)?' checked':''}>${esc(driverLabel(race,id))}</label>`).join('')}</details></fieldset><button>${tx('К описанию инцидента','Continue to incident details')}</button>`:''}</div>${status()}</form>`;
    const recentBox=body.querySelector('[data-recent-races]');
    const bindRecent=()=>{
     const select=recentBox.querySelector('select');
     if(select)select.onchange=()=>{
      if(!select.value)return;
      body.querySelector('[name=race]').value=select.value;
      loadRace().catch(error);
     };
    };
    if(readRecent)void readRecent.then(()=>{if(recentBox.isConnected){recentBox.innerHTML=recentChoices();bindRecent();}});
    body.querySelector('[data-load]').onclick=()=>loadRace().catch(error);
    body.querySelector('form').onsubmit=async e=>{e.preventDefault();try{collect();if(!race||String(new FormData(e.target).get('race')).trim()!==loadedRaceInput){await loadRace();return;}if(!data.accused?.length)throw Error('invalid_participants');await queueSave();step=1;await paint();}catch(err){error(err);}};
   }else if(step===1){
    const late=Date.now()/1000>race.finished_at+86400;
    body.innerHTML=chrome()+`<form><div class="report-hint" data-contacts></div>${input(tx('Время от старта гонки','Time from race start'),'race_elapsed',data._ux.race_elapsed??formatRaceElapsed(data.race_elapsed_seconds),tx('Например, 12:34. Если время неизвестно, укажите круг и место.','For example, 12:34. If you do not know the time, enter the lap and location.'),'maxlength="8"')}${input(tx('Круг и место','Lap and location'),'moment',data._ux.location??data.moment??'',tx('Например, круг 4, первый поворот.','For example, lap 4, first corner.'),'maxlength="200"')}${area(tx('Что произошло?','What happened?'),'description',data.description,tx('Опишите действия машин и последствия. Пункт правил — если знаете.','Describe what the cars did and the consequences. Add a rule reference if known.'),'required minlength="20" maxlength="4000"')}${reasonChoice('reason',data.reason_codes||[data.reason_code||'other'],tx,true)}<details${data.evidence?.length?' open':''}><summary>${tx('Добавить видео или файлы (необязательно)','Add video or files (optional)')}</summary>${area(tx('Ссылки на видео или файлы (необязательно)','Video or file links (optional)'),'evidence',(data.evidence||[]).join('\n'),tx('До 10 HTTPS-ссылок, каждая с новой строки.','Up to 10 HTTPS links, one per line.'))}${input(tx('Момент на видео','Video timestamp'),'video_moment',data._ux.video_moment,tx('От начала ролика: 02:14. Для нескольких ссылок: «1 — 02:14; 2 — 00:35». Для скриншотов не нужен.','From the start of the clip: 02:14. For several links: “1 — 02:14; 2 — 00:35”. Not needed for screenshots.'))}<aside class="report-hint"><b>${tx('Проверьте доступ к видео','Check video access')}</b><p>${tx('Google Диск: Поделиться → Общий доступ → Все, у кого есть ссылка → Читатель.','Google Drive: Share → General access → Anyone with the link → Viewer.')}</p><p>${tx('Откройте ссылку в приватном окне без входа: видео должно воспроизводиться. Формат ссылки не подтверждает доступ.','Open the link in a private window without signing in: the video should play. A valid link does not prove access.')}</p></aside></details>${late?area(tx('Почему подаёте позже 24 часов?','Why are you submitting after 24 hours?'),'late_reason',data.late_reason,tx('Главный судья рассмотрит запрос на принятие после срока.','The chief judge will review the late submission.'),'required minlength="5" maxlength="1000"'):''}<div class="report-toolbar"><button type="button" data-step="0">${tx('Назад','Back')}</button><button>${tx('Проверить репорт','Review report')}</button></div>${status()}</form>`;
    bindReasons(body);
    const form=body.querySelector('form'),elapsed=form.elements.race_elapsed,place=form.elements.moment;
    void showContacts(body.querySelector('[data-contacts]'),{race,author:me.public_id,accused:data.accused,seconds:data.race_elapsed_seconds,tx,onPick(seconds,lap){
     elapsed.value=formatRaceElapsed(seconds);
     // Only an empty place or the lap of the previous choice is replaced, never the words of the author.
     if(lap&&/^(?:(?:Круг|Lap) \d+)?$/.test(place.value.trim()))place.value=tx('Круг ','Lap ')+lap;
    }});
    body.querySelector('form').onsubmit=async e=>{e.preventDefault();try{collect();if(Number.isNaN(parseRaceElapsed(data._ux.race_elapsed)))throw Error('invalid_race_elapsed_seconds');if(data.race_elapsed_seconds==null&&!data._ux.location.trim())throw Error('incident_location_required');if(data.moment.length>240)throw Error('invalid_text');data.evidence=readEvidence(data.evidence.join('\n'));await queueSave();step=2;await paint();}catch(err){error(err);}};
   }else{
    body.innerHTML=chrome()+`<dl class="report-review"><dt>${tx('Гонка','Race')}</dt><dd>${esc(race.title)} · ${date(race.finished_at)} <button data-step="0">${tx('Изменить гонку и пилотов','Change race and drivers')}</button></dd><dt>${tx('На кого подан репорт','Reported drivers')}</dt><dd>${data.accused.map(id=>esc(driverLabel(race,id))).join(', ')}</dd><dt>${tx('Другие участники','Other involved drivers')}</dt><dd>${data.participants.filter(id=>!data.accused.includes(id)).map(id=>esc(driverLabel(race,id))).join(', ')||'—'}</dd><dt>${tx('Инцидент','Incident')}</dt><dd class="report-pre">${esc([timeLabel(),data.moment,data.description].filter(Boolean).join('\n'))}</dd><dt>${tx('Нарушения','Violations')}</dt><dd>${esc(reasonText(data,tx))}</dd><dt>${tx('Доказательства','Evidence')}</dt><dd>${!data.evidence.length?tx('Ссылок нет','No links added')+' ':''}${data.evidence.map((url,i)=>`<p>${i+1}. <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a></p>`).join('')}<button data-step="1">${tx('Изменить описание и материалы','Change details and evidence')}</button></dd>${data.late_reason?`<dt>${tx('Причина просрочки','Reason for lateness')}</dt><dd>${esc(data.late_reason)}</dd>`:''}</dl><p>${tx('Материалы доступны участникам и судьям. До нажатия кнопки ниже это только черновик.','Evidence is available to involved people and judges. This is only a draft until you submit it below.')}</p><button data-submit>${tx('Отправить репорт','Submit report')}</button>${status()}`;
    body.querySelector('[data-submit]').onclick=async e=>{e.target.disabled=true;try{const payload=Object.fromEntries(['race_id','namespace','participants','accused','moment','race_elapsed_seconds','description','reason_code','reason_codes','evidence','late_reason'].filter(k=>data[k]!=null).map(k=>[k,data[k]]));const c=await request('/v1/reports',{payload},data.request_key);clearTimeout(timer);acknowledged=revision;body.innerHTML=`<h3>${tx('Репорт зарегистрирован','Report registered')} #${c.number}</h3><p>${tx('Он появится в очереди судей. Здесь можно следить за ответами и добавлять материалы. Приватная ветка Discord создаётся отдельно, если есть привязка.','It will appear in the judges’ queue. Track responses and add evidence here. A private Discord thread is created separately when your account is linked.')}</p><a class="button" href="${reportHref(c.report_id,language())}">${tx('Открыть репорт','Open report')}</a>`;const remaining={_draft_revision:draftRevision};if(data.decision_draft)remaining.decision_draft=data.decision_draft;await request('/v1/reports/draft',{payload:remaining}).catch(()=>{});}catch(err){error(err);e.target.disabled=false;}};
   }
   bind();
  }
  if(data.race_id){race=await request('/v1/reports/race?'+new URLSearchParams({race_id:data.race_id,namespace:data.namespace||'top'}));data.race=race;loadedRaceInput=raceLink(data,language());
   try{const saved=parseRaceLink(data._ux.race_input,race.namespace);if(saved.race_id===race.race_id&&saved.namespace===race.namespace)loadedRaceInput=data._ux.race_input.trim();}catch{}if(context.accused_id&&!data.accused?.length&&race.drivers[context.accused_id])data.accused=[context.accused_id];}
  await paint();
 }catch(error){body.textContent=tx('Форма недоступна. Проверьте вход в профиль и попробуйте ещё раз. Сохранённый черновик не удалён.','The form is unavailable. Check your sign-in and try again. Your saved draft has not been deleted.');}
}
