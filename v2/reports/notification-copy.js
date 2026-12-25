import {banTermText,splitBanTerm} from '../../src/shared/ban-term.js';
export const reportEvents=['submitted','against','claim','comment','evidence','request_evidence','extend_evidence','escalate','release','decide','appeal','exception','appoint_reviewer','execution','retry_execution','amend'];
export function install(types,copy){
 for(const type of reportEvents)types.add('report.'+type);
 for(const [language,labels] of Object.entries(copy))for(const type of reportEvents)labels['report.'+type]=language==='en'?(type==='submitted'?'Incident report registered':type==='decide'?'Report decision issued':type==='appeal'?'Report appeal filed':'Report updated'):(type==='submitted'?'Зарегистрирован репорт':type==='decide'?'Принято решение по репорту':type==='appeal'?'Подана апелляция':'Репорт обновлён');
 copy.ru['report.amend']='Решение по репорту исправлено';copy.en['report.amend']='Report decision corrected';
 copy.ru['report.against']='На вас подан репорт';copy.en['report.against']='A report was filed against you';
}
export const reportId=d=>/^rpt_[a-f0-9]{24}$/.test(d.report_id||'')?d.report_id:'';
export const reportLink=(item,lang)=>item.type.startsWith('report.')&&item.details.reportId?`${lang==='en'?'/en':''}/reports/?id=${encodeURIComponent(item.details.reportId)}`:null;
// Term and appeal of a sanction. The server sends the dates only when the whole strike queue is known.
export const sanctionDetails=d=>({
 term:['scheduled','paused'].includes(d.strike_term?.state)?{state:d.strike_term.state,dates:(Array.isArray(d.strike_term.dates)?d.strike_term.dates:[]).filter(v=>Number.isFinite(Date.parse(v)))}:null,
 appealId:reportId({report_id:d.appeal_report_id}),
 reasonCodes:(Array.isArray(d.reason_codes)?d.reason_codes:[]).filter(code=>typeof code==='string').slice(0,3),
});
export function sanctionTerm(item,lang){
 const en=lang==='en',term=item.details.term;
 const ban=item.type==='ban.issued'?splitBanTerm(item.details.comment).term:null;
 if(ban)return `${en?'Term':'Срок'}: ${banTermText(ban,lang)}`;
 if(item.type==='ban.issued')return en?'No end date: lasts until the administration lifts it':'Бессрочно, до снятия администрацией';
 if(item.type!=='strike.issued'||!term)return '';
 if(term.state==='paused')return en?'The countdown is on hold: three active strikes, the ban applies':'Отсчёт остановлен: три активных страйка, действует бан';
 const days=term.dates.map(v=>new Date(v).toLocaleDateString(en?'en-GB':'ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',year:'numeric'}));
 return days.length?`${days.length>1?(en?'Expire one after another: ':'Сгорят по очереди: '):(en?'Expires on ':'Сгорит ')}${days.join(en?' and ':' и ')}`:'';
}
export function sanctionAppeal(item,lang){
 if(!['strike.issued','ban.issued'].includes(item.type))return null;
 const en=lang==='en',root=en?'/en':'',id=item.details.appealId;
 return id?{href:`${root}/reports/?id=${encodeURIComponent(id)}`,text:en?'Case and appeal, 24 hours':'Дело и апелляция, 24 часа'}:{href:`${root}/#rules`,text:en?'How to protest':'Как подать протест'};
}
