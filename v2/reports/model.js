import {dayCount} from '../../src/shared/ban-term.js';
export const REPORT_EVENTS=['submitted','claim','comment','evidence','request_evidence','extend_evidence','escalate','release','decide','appeal','exception','appoint_reviewer','execution'];
export const STATUS={submitted:['Ждёт судью','Waiting for a judge'],late_pending:['Рассмотрение просрочки','Late submission review'],late_rejected:['Подача отклонена','Submission declined'],review:['В работе','In review'],awaiting_evidence:['Ждём материалы','Awaiting evidence'],escalated:['Передано главному судье','Referred to chief judge'],decided:['Решение вынесено','Decision issued'],appealed:['Подана апелляция','Appeal filed'],appeal_late_pending:['Поздняя апелляция','Late appeal'],appeal_review:['Апелляция в работе','Appeal under review'],closed:['Закрыто','Closed'],pending:['Ожидает исполнения','Awaiting execution'],applied:['Решение применено','Decision applied'],rejected:['Исполнение отклонено','Execution rejected'],retryable_error:['Исполнение повторяется','Execution retrying'],not_required:['Не требуется','Not required']};
export const OUTCOME={upheld:['Подтверждено','Upheld'],rejected:['Не подтверждено','Rejected'],insufficient:['Недостаточно доказательств','Insufficient evidence'],duplicate:['Дубликат','Duplicate'],withdrawn:['Отозвано','Withdrawn']};
export const SANCTION={none:['Без наказания','No sanction'],strike:['Страйк','Strike'],ban:['Бан','Ban']};
// Два страйка за одно решение хранятся как страйк со счётчиком 2.
export const TWO_STRIKES=['Два страйка','Two strikes'];
export function sanctionPair(f){
 if(f.sanction==='strike'&&f.strikes===2)return TWO_STRIKES;
 if(f.sanction==='ban'&&f.ban_days)return [`Бан на ${dayCount(f.ban_days,'ru')}`,`Ban for ${dayCount(f.ban_days,'en')}`];
 return SANCTION[f.sanction];
}
export const REASON={dangerous_driving:['Опасное вождение','Dangerous driving'],intentional_contact:['Намеренный контакт','Intentional contact'],unsporting_conduct:['Неспортивное поведение','Unsporting conduct'],abusive_behavior:['Оскорбления','Abusive behaviour'],cheating:['Читерство','Cheating'],rule_violation:['Нарушение правил','Rule violation'],other:['Другое','Other']};
// Одно нарушение хранится в reason_code. Два-три — ещё и списком reason_codes, главное первым.
export const reasonsOf=item=>item?.reason_codes||[item?.reason_code||'other'];
export const reasonText=(item,tx)=>reasonsOf(item).map(id=>tx(...(REASON[id]||REASON.other))).join('; ');
export const reasonFields=codes=>codes.length>1?{reason_code:codes[0],reason_codes:codes}:{reason_code:codes[0]};
// Больше трёх отметить нельзя. Отмеченное первым остаётся главным: его видит реестр страйков.
export function reasonChoice(name,chosen,tx,unsure=false){
 return `<fieldset data-reasons data-order="${esc(chosen.join(' '))}"><legend>${tx('Нарушения, от одного до трёх','Violations, one to three')}</legend>${Object.entries(REASON).map(([id,pair])=>`<label class="report-choice"><input type="checkbox" name="${name}" value="${id}"${chosen.includes(id)?' checked':''}>${esc(unsure&&id==='other'?tx('Не уверен / другое','Not sure / other'):tx(...pair))}</label>`).join('')}</fieldset>`;
}
export function bindReasons(root){
 root.querySelectorAll('[data-reasons]').forEach(set=>{
  const boxes=[...set.querySelectorAll('input')],order=()=>set.dataset.order.split(' ').filter(Boolean);
  const refresh=()=>{const full=order().length>=3;boxes.forEach(box=>{box.disabled=full&&!box.checked;});boxes[0].setCustomValidity(order().length?'':set.querySelector('legend').textContent);};
  set.addEventListener('change',e=>{const id=e.target.value,rest=order().filter(code=>code!==id);set.dataset.order=(e.target.checked?[...rest,id]:rest).join(' ');refresh();});
  refresh();
 });
}
export const readReasons=(root,name)=>root.querySelector(`[data-reasons] input[name="${name}"]`).closest('[data-reasons]').dataset.order.split(' ').filter(Boolean);
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function reportButton(r,d){
 if(!/^drv_[\w-]+$/.test(d?.public_id||'')||!r?.race_id)return '';
 const lang=typeof document!=='undefined'&&document.documentElement.lang==='en'?'en':'ru';
 const race=r._published_race?.race_id||r.race_id;
 return `<button type="button" hidden class="report-start" data-report-race="${esc(race)}" data-report-driver="${esc(d.public_id)}" data-report-namespace="${r._data_namespace==='hourly'||r._data_namespace==='season'?'hourly':'top'}">${lang==='en'?'Submit report':'Подать репорт'}</button>`;
}
export const reportHref=(id,lang='ru')=>`${lang==='en'?'/en':''}/reports/?id=${encodeURIComponent(id)}`;
export function actionsFor(c,me){
 if(!me||c.access!=='private')return [];
 if(Array.isArray(c.available_actions))return c.available_actions.filter(a=>['claim','comment','evidence','request_evidence','extend_evidence','escalate','release','decide','appeal','internal_note','exception','appoint_reviewer','retry_execution','amend'].includes(a));
 const party=[c.author_id,...c.accused].includes(me.public_id),independent=![c.author_id,...c.participants].includes(me.public_id);
 const staff=me.judge||me.chief||me.owner,chief=me.chief||me.owner||c.reviewer_id===me.public_id;
 const result=(!staff&&['closed','late_rejected'].includes(c.status))?[]:['comment','evidence'];
 if(party&&c.decision&&!c.appeal)result.push('appeal');
 if(!staff||!independent)return result;
 result.push('internal_note');
 if(me.owner&&c.first_judge_id)result.push('appoint_reviewer');
 if((me.chief||me.owner)&&['late_pending','appeal_late_pending'].includes(c.status))result.push('exception');
 if(!c.assigned_id&&(c.status==='submitted'||(chief&&['escalated','appealed'].includes(c.status)&&c.first_judge_id!==me.public_id)))result.push('claim');
 if(c.assigned_id===me.public_id&&['review','appeal_review','awaiting_evidence'].includes(c.status)){
  result.push('decide','request_evidence','release');if(!c.decision)result.push('escalate');if(c.status==='awaiting_evidence')result.push('extend_evidence');
 }
 return result;
}
