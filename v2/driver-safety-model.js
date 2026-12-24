export const srNumber=value=>value!==null&&value!==undefined&&String(value).trim()!==''&&Number.isFinite(Number(value))?Number(value):null;
const first=(...values)=>values.map(srNumber).find(value=>value!==null)??null;
const rounded=value=>Math.round((value+Number.EPSILON)*100)/100;
const filename=value=>String(value||'').split(/[\\/]/).pop().toLowerCase();

// The ledger owns the rating and delta; race protocols only fill in evidence.
export function driverSafetyRaces(profile) {
  const history=profile?.safety_history??profile?.summary?.safety_history??[];
  const races=Array.isArray(profile?.race_history)?profile.race_history:[];
  const byId=new Map(races.map(r=>[r.race_id,r]));
  const byFile=new Map(races.filter(r=>r.source_file||r.race_file).map(r=>[filename(r.source_file||r.race_file),r]));
  return (Array.isArray(history)?history:[]).map((ledger,index)=>{
    const race=byId.get(ledger.race_id)||byFile.get(filename(ledger.race_file))||{};
    const after=first(ledger.new_sr,ledger.safety_rating,race.safety_rating_after);
    const delta=first(ledger.delta_sr,ledger.safety_delta,race.safety_delta);
    const before=first(ledger.old_sr,race.safety_rating_before,after!==null&&delta!==null?rounded(after-delta):null);
    return {key:String(ledger.race_id||'history-'+index),raceId:ledger.race_id||race.race_id||null,
      finishedAt:ledger.finished_at||race.finished_at||null,track:ledger.track||race.track_code||race.track||'',
      before,after,delta,ledger,race,index};
  }).filter(r=>r.after!==null).sort((a,b)=>(Date.parse(a.finishedAt)||0)-(Date.parse(b.finishedAt)||0)||a.index-b.index);
}

export function safetyPeriodRaces(records,period='30',now=Date.now()) {
  if(period==='all')return [...records];
  const days=['7','30','90'].includes(String(period))?Number(period):30;
  const cutoff=now-days*86400000;
  return records.filter(r=>{const date=Date.parse(r.finishedAt);return Number.isFinite(date)&&date>=cutoff&&date<=now;});
}

export function safetyListRaces(records,filter='all') {
  return [...records].reverse().filter(r=>filter==='gain'?r.delta>0:filter==='loss'?r.delta<0:filter==='zero'?r.delta===0:true);
}
