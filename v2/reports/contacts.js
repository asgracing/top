// Contacts of the reported drivers in the recording of a race. The server has already
// written down when each one happened, so the author picks a moment instead of typing it.
import {esc} from './model.js';
import {formatRaceElapsed} from './ux.js';

/** Contacts of two or more cars that involve a reported driver: first those with the author. */
export function contactGroups(answers,author,accused){
 const known=new Map();
 for(const answer of answers)for(const incident of answer?.incidents||[]){
  const pilots=(incident.cars||[]).flatMap(car=>car.driverIds||[]);
  if(incident.cars?.length>1&&incident.raceElapsedMs>=0&&accused.some(id=>pilots.includes(id)))known.set(incident.incidentId,{incident,own:pilots.includes(author)});
 }
 const sorted=[...known.values()].sort((a,b)=>a.incident.raceElapsedMs-b.incident.raceElapsedMs);
 const pick=own=>sorted.filter(item=>item.own===own).map(item=>item.incident);
 return {own:pick(true),other:pick(false)};
}

/** The lap of the author, or of the reported driver when the author was not in the contact. */
export function contactLap(incident,author,accused){
 const of=id=>incident.cars.find(car=>car.driverIds?.includes(id))?.lapNumber;
 return [author,...accused].map(of).find(lap=>lap>0)??null;
}

function contactText(incident,{race,author,accused,tx}){
 const lap=contactLap(incident,author,accused);
 const cars=incident.cars.map(car=>[car.raceNumber?'#'+car.raceNumber:'#—',...(car.driverIds||[]).map(id=>race.drivers[id]).filter(Boolean)].join(' '));
 return [formatRaceElapsed(Math.floor(incident.raceElapsedMs/1000)),lap&&tx('круг ','lap ')+lap,cars.join(' × ')].filter(Boolean).join(' · ');
}

const loaded=new Map();
function readContacts(sha,pilot){
 const path='/v3/live/sr/'+encodeURIComponent(sha)+'/'+encodeURIComponent(pilot);
 if(!loaded.has(path))loaded.set(path,fetch(path).then(response=>{
  // A race without a recording is a usual answer, any other failure may be asked again.
  if(response.status===404)return null;
  if(!response.ok)throw Error('Contacts unavailable');
  return response.json();
 }).catch(error=>{loaded.delete(path);throw error;}));
 return loaded.get(path);
}

/**
 * Fills the block with the choice of a contact. onPick gets the second of the race and the lap.
 * The fields below stay usable whatever happens here: the choice is a help, not a condition.
 */
export async function showContacts(box,{race,author,accused,seconds,tx,onPick}){
 const sha=String(race.recording_id||race.race_id).replace(/^hist_/,'');
 const say=text=>{box.innerHTML=`<p>${esc(text)}</p>`;};
 const manual=tx('Укажите время или круг и место вручную.','Enter the time or the lap and location by hand.');
 if(!/^[a-f0-9]{64}$/.test(sha)){box.hidden=true;return;}
 say(tx('Ищем контакты в записи гонки…','Looking for contacts in the race recording…'));
 let groups;
 try{groups=contactGroups(await Promise.all(accused.map(id=>readContacts(sha,id))),author,accused);}
 catch{if(box.isConnected)say(tx('Запись гонки сейчас недоступна. ','The race recording is unavailable now. ')+manual);return;}
 if(!box.isConnected)return;
 const all=[...groups.own,...groups.other];
 if(!all.length){say(tx('В записи гонки нет контактов выбранных пилотов. ','The race recording has no contacts of the selected drivers. ')+manual);return;}
 const second=incident=>Math.floor(incident.raceElapsedMs/1000);
 const current=all.find(incident=>second(incident)===seconds);
 const group=(label,items)=>items.length?`<optgroup label="${esc(label)}">${items.map(item=>`<option value="${esc(item.incidentId)}"${item===current?' selected':''}>${esc(contactText(item,{race,author,accused,tx}))}</option>`).join('')}</optgroup>`:'';
 box.innerHTML=`<label><b>${tx('Выберите момент из записи гонки (рекомендуем)','Pick the moment from the race recording (recommended)')}</b><select data-contact><option value="">${tx('Выберите контакт','Select a contact')}</option>${group(tx('Контакты с вами','Contacts with you'),groups.own)}${group(tx('Другие контакты выбранных пилотов','Other contacts of the selected drivers'),groups.other)}</select><small>${tx('Время подставится само, и судья сразу откроет запись на этом моменте. Если нужного эпизода нет, укажите время ниже.','The time is filled in, and the judge opens the recording right at this moment. If the incident is not listed, enter the time below.')}</small></label>`;
 // The handler runs before the form saves the draft: the event reaches the form afterwards.
 box.querySelector('select').onchange=event=>{
  const incident=all.find(item=>String(item.incidentId)===event.target.value);
  if(incident)onPick(second(incident),contactLap(incident,author,accused));
 };
}
