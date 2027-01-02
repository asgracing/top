import {addRecordingButton,lapInText,secondsBefore} from '../../src/features/race-tools/recordings.js';
import {esc,OUTCOME,reasonText,sanctionPair,actionsFor} from './model.js';
import {EVENT_LABELS,ACTION_LABELS,nextStep,formatRaceElapsed} from './ux.js';
import {badge,person,racer,raceAnchor,closureSummary} from './presentation.js';

export async function mountCase(root,id,{identity,request,style,tx,lang,date,errorText,login,actionForm}){
 style();root.textContent=tx('Загрузка…','Loading…');
 try{
  const me=await identity(),c=await request('/v1/reports/'+encodeURIComponent(id)),language=lang();
  const names={...c.race.drivers,...c.display_names},pilot=id=>person(id,names,tx,language),driver=id=>racer(c.race,id,names,tx,language);
  const row=(label,content)=>`<dt>${esc(label)}</dt><dd>${content}</dd>`;
  const primary=['claim','comment','evidence','request_evidence','decide','appeal'];
  const corrected=c.amendments?.at(-1)?.at||c.amended_at;
  const verdict=f=>`${esc(tx(...OUTCOME[f.outcome]))} · ${esc(tx(...sanctionPair(f)))}${f.outcome==='upheld'?` · ${esc(reasonText(f,tx))}`:''}`;
  // Прежние решения видят стороны и судьи; публично показано только время исправления.
  const before=(c.amendments||[]).map(a=>`<article class="report-card"><small>${esc(date(a.original.at))} · ${pilot(a.original.judge_id)}</small><p class="report-pre">${esc(a.original.summary)}</p>${a.original.findings.map(f=>`<p>${driver(f.public_id)}: ${verdict(f)}</p>`).join('')}<p>${tx('Причина исправления','Reason for the correction')}: ${esc(a.reason)}</p></article>`).join('');
  const actionButton=a=>`<button data-action="${a}">${esc(tx(...ACTION_LABELS[a]))}</button>`;
  const actions=actionsFor(c,me);
  const history=[...(c.history||[])].sort((a,b)=>b.version-a.version);
  const time=formatRaceElapsed(c.race_elapsed_seconds);
  const appealTime=formatRaceElapsed(c.appeal?.race_elapsed_seconds);
  const evidence=[...new Set([...(c.evidence||[]),...history.filter(h=>h.kind==='evidence').flatMap(h=>JSON.parse(h.payload).evidence||[])])];
  root.innerHTML=`<a href="${language==='en'?'/en':''}/reports/">${tx('← Реестр репортов','← Report registry')}</a><h1>${tx('Репорт','Report')} #${c.number}</h1>${badge(c,tx)}<aside class="report-next"><b>${tx('Следующий шаг','Next step')}</b><p>${esc(nextStep(c,me,tx))}</p></aside><dl class="report-facts">${row(tx('Гонка','Race'),raceAnchor(c.race,tx,language))}${row(tx('Подал репорт','Filed by'),driver(c.author_id))}${row(tx('На кого подан репорт','Reported drivers'),c.accused.map(driver).join(', '))}${c.created_at?row(tx('Дата подачи','Filed at'),esc(date(c.created_at))):''}${row(tx('Судья','Judge'),c.assigned_id?pilot(c.assigned_id):tx('Ещё не назначен','Not assigned yet'))}${c.moment||time?row(tx('Место и время инцидента','Incident location and time'),`<span class="report-pre">${esc([time&&tx('От старта','From race start')+' '+time,c.moment].filter(Boolean).join('\n'))}</span>`):''}${appealTime?row(tx('Уточнение в апелляции','Time specified in the appeal'),esc(appealTime)):''}${c.description?row(tx('Описание','Description'),`<span class="report-pre">${esc(c.description)}</span>`):''}${c.reason_code?row(tx('Нарушения','Violations'),esc(reasonText(c,tx))):''}${evidence.length?row(tx('Доказательства','Evidence'),evidence.map((url,i)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${tx('Видео или файл','Video or file')} ${i+1} ↗</a>`).join('<br>')):''}</dl>${c.claimed_author_id?`<p>${tx('Профиль указан отправителем Telegram, личность не подтверждена','Profile supplied via Telegram, identity unverified')}: ${pilot(c.claimed_author_id)}</p>`:''}${c.decision?`<section><h2>${tx('Решение','Decision')}</h2><p class="report-pre">${esc(c.decision.summary)}</p>${c.decision.findings.map(f=>`<p>${driver(f.public_id)}: ${verdict(f)}</p>`).join('')}${corrected?`<p data-corrected>${tx('Решение исправлено','Decision corrected')}: ${esc(date(corrected))}</p>`:''}${before?`<details><summary>${tx('Прежнее решение','Previous decision')}</summary>${before}</details>`:''}${closureSummary(c,tx,language)}${c.status==='decided'?`<p>${tx('Срок апелляции','Appeal deadline')}: ${esc(date(c.decision_at+86400))}</p>`:''}<details class="report-execution"><summary>${tx('Применение решения','Decision application')}</summary><p>${esc(tx(...({pending:['Ожидает применения','Awaiting application'],applied:['Решение применено','Decision applied'],not_required:['Не требуется','Not required'],rejected:['Применение отклонено','Application rejected'],retryable_error:['Временная ошибка применения','Temporary application error']}[c.execution.status]||['Проверяется','Being checked'])))}</p></details></section>`:''}${['rejected','retryable_error'].includes(c.execution.status)?`<p role="alert" class="report-application-error">${tx('Есть проблема применения решения. Требуется проверка главного судьи.','Decision application needs attention from the chief judge.')}</p>`:''}${c.evidence_recipient?`<p>${tx('Ответ ждём от','Waiting for')}: ${pilot(c.evidence_recipient)} · ${esc(date(c.evidence_deadline))}</p>`:''}<div class="report-toolbar">${actions.filter(a=>primary.includes(a)).map(actionButton).join('')}${actions.some(a=>!primary.includes(a))?`<details><summary>${tx('Другие действия по делу','More case actions')}</summary>${actions.filter(a=>!primary.includes(a)).map(actionButton).join('')}</details>`:''}</div><div data-action-form></div><section><h2>${tx('История — новые сообщения сверху','History — newest first')}</h2>${history.map(h=>{const payload=JSON.parse(h.payload);return `<article class="report-card report-history" data-history-version="${h.version}"><small>${esc(date(h.occurred_at))}</small><p class="report-event">${h.kind==='claim'?`${tx('Взял на рассмотрение','Took the case')}: ${pilot(h.actor_id)}`:`${pilot(h.actor_id)} · ${esc(EVENT_LABELS[h.kind]?tx(...EVENT_LABELS[h.kind]):tx('Репорт обновлён','Report updated'))}`}</p><p class="report-pre">${esc(payload.text||payload.reason||payload.summary||'')}</p>${(payload.evidence||[]).map((url,i)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${tx('Доказательство','Evidence')} ${i+1} ↗</a>`).join('<br>')}</article>`;}).join('')}</section>`;
  const toolbar=root.querySelector('.report-toolbar');
  if(toolbar&&me?.judge){
   const elapsed=c.appeal?.race_elapsed_seconds??c.race_elapsed_seconds;
   const at=elapsed==null?{lap:lapInText(c.moment||'')}:{t:secondsBefore(elapsed*1000)};
   void addRecordingButton(toolbar,c.race.recording_id||c.race.race_id,{driver:c.accused?.[0],...at}).then(link=>{
    if(!link&&toolbar.isConnected){
     const note=document.createElement('small');
     note.textContent=tx('Запись гонки сейчас недоступна','Race recording currently unavailable');
     toolbar.append(note);
    }
   });
  }
  root.querySelectorAll('[data-action]').forEach(button=>button.onclick=()=>actionForm(root,c,button.dataset.action));
 }catch(error){root.innerHTML=`<p role="alert">${esc(errorText(error))}</p>${error.status===401?login():''}`;}
}
