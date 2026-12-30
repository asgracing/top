import {esc,STATUS,OUTCOME,SANCTION,TWO_STRIKES,sanctionPair,reasonsOf,reasonChoice,bindReasons,readReasons,reasonFields,reasonText} from './model.js';
import {BAN_DAYS,MAX_BAN_DAYS,banTermChoices,readBanDays} from '../../src/shared/ban-term.js';
import {ACTION_LABELS as labels,REQUEST_PRESETS,profileId,parseRaceElapsed,formatRaceElapsed,readEvidence} from './ux.js';
// Что у пилота уже есть. Без свежих данных Main форма честно говорит, что не знает.
function currentSanctions(c,id,tx){const now=c.current_sanctions?.[id];if(!now)return tx('Текущие санкции сейчас недоступны','Current sanctions are unavailable right now');return tx('Сейчас у пилота','Driver now has')+': '+tx('страйков','strikes')+' '+now.active_strikes+'/3 · '+(now.global_banned?tx('бан действует','banned'):tx('бана нет','no ban'));}
const count=f=>f?.sanction==='strike'?f.strikes||1:0;
// Страйки этого же дела при исправлении и апелляции не выдаются второй раз, поэтому в счёт не идут.
function otherStrikes(c,id){const now=c.current_sanctions?.[id];if(!now)return null;const own=c.execution?.status==='applied'?count(c.decision?.findings.find(old=>old.public_id===id)):0;return Math.max(0,now.active_strikes-own);}
function strikeWarning(c,f,tx){const other=otherStrikes(c,f.public_id),wanted=count(f),own=count(c.decision?.findings.find(old=>old.public_id===f.public_id));if(other===null||wanted<=own)return '';if(other+wanted>3)return tx('У пилота слишком много активных страйков: решение не применится.','The driver has too many active strikes: the decision will not be applied.');return other+wanted===3?tx('У пилота станет три активных страйка: он получит бан.','The driver will have three active strikes and will be banned.'):'';}
const CHOICES={none:SANCTION.none,strike:SANCTION.strike,strike_two:TWO_STRIKES,ban:SANCTION.ban};
// Срок бана: поля видны и обязательны только при выбранном бане, скрытые в решение не попадают.
const termFields=(i,tx)=>`<label data-ban-term hidden>${tx('Срок бана','Term of the ban')}<select name="term_${i}" required disabled>${banTermChoices(tx('ru','en')).map(([value,text])=>`<option value="${value}">${esc(text)}</option>`).join('')}</select></label><label data-ban-days hidden>${tx('Дней, от 1 до 365','Days, 1–365')}<input name="days_${i}" type="number" inputmode="numeric" min="1" max="${MAX_BAN_DAYS}" step="1" required disabled></label>`;
function bindTerm(set,sanction){
 const choice=set.querySelector('[data-ban-term] select'),days=set.querySelector('[data-ban-days] input');
 const show=(control,visible)=>{control.disabled=!visible;control.closest('label').hidden=!visible;};
 const refresh=()=>{show(choice,sanction.value==='ban');show(days,sanction.value==='ban'&&choice.value==='custom');};
 choice.addEventListener('change',refresh);
 return {refresh,set(value){choice.value=!value?'forever':BAN_DAYS.includes(value)?String(value):'custom';days.value=value||'';refresh();}};
}
export function actionForm(root,c,action,{tx,word,select,area,field,options,request,mountCase,errorText}){
 const host=root.querySelector('[data-action-form]');let fields='';
 const named=Object.fromEntries([...new Set([c.author_id,...(c.participants||[])])].map(id=>[id,[c.race.drivers[id]||tx('Автор репорта','Report author'),c.race.drivers[id]||'Report author']]));
 const verdict=action==='decide'||action==='amend';
 if(verdict)fields=(action==='amend'?`<p>${tx('Санкции этого дела приведутся к новому решению, у сторон начнётся новый срок апелляции — 24 часа. Прежнее решение останется в истории.','The sanctions of this case will follow the new decision and a new 24-hour appeal period starts. The previous decision stays in the history.')}</p>`+area(tx('Почему решение исправляется','Why the decision is corrected'),'reason','required minlength="20" maxlength="1000"'):'')+area(tx('Решение и мотивировка','Decision and reasoning'),'summary','required minlength="20" maxlength="1000"')+c.accused.map((id,i)=>`<fieldset><legend>${esc(c.race.drivers[id]||id)}</legend><p data-current-sanctions>${esc(currentSanctions(c,id,tx))}</p><label>${tx('Вывод по пилоту','Finding for this driver')}<select name="outcome_${i}" required><option value="">${tx('Выберите вывод','Choose a finding')}</option>${options(OUTCOME)}</select></label><label>${tx('Наказание','Sanction')}<select name="sanction_${i}" required><option value="">${tx('Выберите наказание','Choose a sanction')}</option>${options(CHOICES)}</select></label>${termFields(i,tx)}<p data-two-strikes hidden>${tx('Объясните в мотивировке, почему нужны два страйка. Сгорают по очереди: первый через 60 дней, второй ещё через 60.','Explain in the reasoning why two strikes are needed. They expire one after another: the first after 60 days, the second 60 days later.')}</p>${reasonChoice('reason_'+i,reasonsOf((action==='amend'&&c.decision.findings.find(f=>f.public_id===id))||c),tx)}<p>${tx('Отметьте подтверждённые нарушения. Несколько нарушений дают одно наказание.','Mark the confirmed violations. Several violations lead to one sanction.')}</p></fieldset>`).join('')+(c.status==='awaiting_evidence'?`<label class="report-choice"><input type="checkbox" name="evidence_complete">${tx('Все запрошенные доказательства получены — ожидание можно завершить','All requested evidence has arrived — the wait can end')}</label>`:'');
 else if(action!=='claim')fields=area(tx(action==='internal_note'?'Заметка (видна только судьям)':'Причина / пояснение',action==='internal_note'?'Note (visible only to judges)':'Reason / explanation'),['comment','evidence','internal_note'].includes(action)?'text':'reason','required minlength="5" maxlength="2000"');
 if(action==='appeal'){
  const time=formatRaceElapsed(c.race_elapsed_seconds);
  fields+=`<p>${esc(c.race.title)}${time?' · '+esc(tx('От старта','From race start'))+' '+esc(time):''}${c.moment?' · '+esc(c.moment):''}</p>`;
  fields+=field(tx('Уточнить время от старта (ММ:СС, необязательно)','Refine time from race start (MM:SS, optional)'),'race_elapsed','text','maxlength="8"');
  fields+=area(tx('Ссылки на видео или файлы (необязательно)','Video or file links (optional)'),'evidence','');
 }
 if(action==='appeal'&&Date.now()/1000>c.decision_at+86400)fields+=area(tx('Почему апелляция подана позже 24 часов?','Why is this appeal over 24 hours late?'),'late_reason','required minlength="5" maxlength="1000"');
 if(action==='evidence')fields+=area(tx('Ссылки на доказательства (каждая с новой строки)','Evidence links (one per line)'),'evidence','required');
 if(action==='exception')fields+=select(tx('Принять после срока?','Accept after deadline?'),'accept',{'':['Выберите решение','Choose a decision'],yes:['Принять','Accept'],no:['Отклонить','Reject']},'');
 if(action==='appoint_reviewer')fields+=field(tx('Ссылка на профиль независимого судьи ASG','Independent judge’s ASG profile link'),'reviewer_id','url','required');
 if(['request_evidence','extend_evidence'].includes(action))fields=select(tx('Кому направить запрос','Send request to'),'recipient_id',named,c.author_id)+`<p>${tx('После отправки у адресата будет 24 часа на ответ.','The recipient will have 24 hours to respond after this request is sent.')}</p>`+(action==='request_evidence'?`<div class="report-toolbar">${REQUEST_PRESETS.map((pair,i)=>`<button type="button" data-preset="${i}">${[tx('Открыть доступ к видео','Video access'),tx('Указать момент видео','Video timestamp'),tx('Другой ракурс','Another view')][i]}</button>`).join('')}</div>`:'')+fields;
 const submitLabel=verdict?tx('Проверить решение','Review decision'):action==='claim'?tx('Взять на рассмотрение','Take case'):action==='internal_note'?tx('Сохранить заметку','Save note'):action==='request_evidence'?tx('Отправить запрос','Send request'):word(labels,action);
 host.innerHTML=`<form><h3>${esc(word(labels,action))}</h3>${fields}<button>${esc(submitLabel)}</button><div data-preview></div><p role="status" aria-live="polite"></p></form>`;
 host.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>host.querySelector('[name=reason]').value=tx(...REQUEST_PRESETS[Number(b.dataset.preset)]));
 c.accused.forEach((id,i)=>{const outcome=host.querySelector(`[name=outcome_${i}]`),sanction=host.querySelector(`[name=sanction_${i}]`);if(!outcome)return;
  const hint=sanction.closest('fieldset').querySelector('[data-two-strikes]'),two=sanction.querySelector('[value=strike_two]'),term=bindTerm(sanction.closest('fieldset'),sanction);
  // Два страйка закрыты, когда у пилота уже есть два других активных.
  if(otherStrikes(c,id)>1){two.disabled=true;two.textContent+=' — '+tx('уже два активных','already has two active');}
  const refresh=()=>{hint.hidden=sanction.value!=='strike_two';term.refresh();};sanction.addEventListener('change',refresh);
  outcome.onchange=()=>{if(outcome.value&&outcome.value!=='upheld'){sanction.value='none';sanction.disabled=true;}else{sanction.disabled=false;sanction.value='';}refresh();};
  const old=action==='amend'&&c.decision.findings.find(f=>f.public_id===id);
  if(old){outcome.value=old.outcome;outcome.onchange();sanction.value=old.sanction==='strike'&&old.strikes===2?'strike_two':old.sanction;refresh();if(old.sanction==='ban')term.set(old.ban_days);}});
 bindReasons(host);
 if(action==='amend')host.querySelector('[name=summary]').value=c.decision.summary;
 const key=crypto.randomUUID();let draftPayload;
 const send=async()=>{const button=host.querySelector('[data-publish]')||host.querySelector('form > button');button.disabled=true;try{await request('/v1/reports/'+c.report_id+'/actions',{payload:draftPayload,version:c.version},key);await mountCase(root,c.report_id);}catch(error){host.querySelector('[role=status]').textContent=errorText(error);button.disabled=false;}};
 host.querySelector('form').onsubmit=async e=>{e.preventDefault();const p=Object.fromEntries(new FormData(e.target));p.action=action;
  try{
   if(verdict){p.findings=c.accused.map((id,i)=>{const chosen=p['outcome_'+i]==='upheld'?p['sanction_'+i]:'none',two=chosen==='strike_two',days=chosen==='ban'?readBanDays(p['term_'+i],p['days_'+i]):null;if(days===undefined)throw Error('invalid_ban_term');return {public_id:id,outcome:p['outcome_'+i],sanction:two?'strike':chosen,...reasonFields(readReasons(host,'reason_'+i)),...(two?{strikes:2}:{}),...(days?{ban_days:days}:{})};});Object.keys(p).filter(k=>/^(outcome_|sanction_|reason_|term_|days_)/.test(k)).forEach(k=>delete p[k]);if(action==='decide')p.evidence_complete=p.evidence_complete==='on';}
   if(action==='exception'){if(!p.accept)throw Error('invalid_exception');p.accept=p.accept==='yes';}
   if(action==='appoint_reviewer')p.reviewer_id=profileId(p.reviewer_id);
   if(action==='evidence'||action==='appeal')p.evidence=readEvidence(p.evidence);
   if(action==='appeal'){
    const seconds=parseRaceElapsed(p.race_elapsed);
    if(Number.isNaN(seconds))throw Error('invalid_race_elapsed_seconds');
    if(seconds!==null)p.race_elapsed_seconds=seconds;
    delete p.race_elapsed;
   }
   draftPayload=p;
   if(!verdict){await send();return;}
   const preview=host.querySelector('[data-preview]');preview.innerHTML=`<h3>${tx('Проверьте решение перед публикацией','Review before publishing')}</h3><p class="report-pre">${esc(p.summary)}</p>${p.findings.map(f=>`<p>${esc(c.race.drivers[f.public_id]||f.public_id)}: ${esc(word(OUTCOME,f.outcome))} · ${esc(tx(...sanctionPair(f)))} · ${esc(reasonText(f,tx))}</p>${strikeWarning(c,f,tx)?`<p class="report-application-error" data-strike-warning>${esc(strikeWarning(c,f,tx))}</p>`:''}`).join('')}<p>${tx('После публикации решение будет сохранено, а его применение начнётся отдельно.','Publishing saves the decision. Its application is tracked separately.')}</p><button type="button" data-publish>${tx('Опубликовать решение','Publish decision')}</button>`;preview.querySelector('button').onclick=send;
  }catch(error){host.querySelector('[role=status]').textContent=errorText(error);}
 };
 host.querySelector('form').addEventListener('input',()=>host.querySelector('[data-preview]').replaceChildren());
 host.querySelector('form').addEventListener('change',()=>host.querySelector('[data-preview]').replaceChildren());
 host.scrollIntoView({block:'nearest'});
}

export function openGlobalUnban({dialog,tx,field,area,request,word,errorText}){
 const modal=dialog(tx('Полный разбан','Full unban'));
 const body=modal.querySelector('.report-body');
 body.innerHTML=`<p>${tx('Действие снимет все основания блокировки и действующие страйки, восстановит SR и сохранит историю.','This clears all ban grounds and active strikes, restores SR and keeps the audit history.')}</p><form>${field(tx('Публичный ID пилота','Pilot public ID'),'target','text','required maxlength="160"')}${area(tx('Причина разбана','Reason for unban'),'reason','required minlength="20" maxlength="500"')}<label><input type="checkbox" required>${tx('Подтверждаю снятие всех оснований блокировки','I confirm removal of all ban grounds')}</label><button>${tx('Отправить на Main','Send to Main')}</button></form><p role="status" aria-live="polite"></p>`;
 const form=body.querySelector('form'),notice=body.querySelector('[role=status]');
 const key=crypto.randomUUID();
 let command;
 form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('button'),data=new FormData(form);button.disabled=true;
  try{
   if(!command){
    const payload={target_public_id:data.get('target').trim(),reason:data.get('reason').trim()};
    command=(await request('/v1/reports/global-unbans',{payload},key)).command_id;
    form.querySelectorAll('input,textarea').forEach(input=>input.disabled=true);
    button.textContent=tx('Проверить квитанцию','Check receipt');
   }
   const result=await request('/v1/reports/global-unbans/'+encodeURIComponent(command));
   notice.textContent=result.status==='applied'&&result.result?.global_banned
    ?tx('Команда применена. Действует более новое основание блокировки.','Applied. A newer ban ground is active.')
    :word(STATUS,result.status==='leased'?'pending':result.status);
   if(result.status==='applied'||result.status==='rejected')return;
  }catch(error){notice.textContent=errorText(error);}
  button.disabled=false;
 };
}
