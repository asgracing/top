export const targetKey='assetto-corsa-competizione-dedic';
export const endpoint='https://data.asgracing.ru/track-week/v1/snapshot.json';
export const trackNames=Object.freeze({
  barcelona:'Barcelona',brands_hatch:'Brands Hatch',cota:'COTA',donington:'Donington Park',
  hungaroring:'Hungaroring',imola:'Imola',indianapolis:'Indianapolis',kyalami:'Kyalami',
  laguna_seca:'Laguna Seca',misano:'Misano',monza:'Monza',mount_panorama:'Mount Panorama',
  nurburgring:'Nürburgring GP',oulton_park:'Oulton Park',paul_ricard:'Paul Ricard',
  red_bull_ring:'Red Bull Ring',silverstone:'Silverstone',snetterton:'Snetterton',spa:'Spa-Francorchamps',
  suzuka:'Suzuka',valencia:'Valencia',watkins_glen:'Watkins Glen',zandvoort:'Zandvoort',zolder:'Zolder',
});
const minute=60_000, hour=60*minute, day=24*hour, week=7*day;
export const ttl=5*minute;
export const showLength=24_000; // equals ptShow.end in presentation.js
// The result is recorded at 19:00:00 and needs a few seconds to reach every page. The show starts after them for everybody.
export const showDelay=8_000;
const states=new Set(['disabled','scheduled','selected','deferred','active']);
const methods=new Set(['draw','manual','kept']);
const votings=new Set(['open','fixed','closed']);
const track=v=>typeof v==='string'&&Object.hasOwn(trackNames,v);
const instant=v=>typeof v==='string'&&v.length<=40&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,7})?(?:Z|\+00:00)$/.test(v)?Date.parse(v):NaN;
const moscowMonday=Date.UTC(1970,0,5,1); // Monday 04:00 in UTC+03:00.
const list=v=>Array.isArray(v)&&v.length<=24&&v.every(track)&&new Set(v).size===v.length;
function weeks(v){
  if(!Array.isArray(v)||v.length>12)return null;
  const rows=v.map(row=>({start:instant(row?.start),track:row?.track,method:row?.method,chance:between(row?.chance,0,100)?row.chance:null}));
  return rows.every(r=>Number.isFinite(r.start)&&(r.start-moscowMonday)%week===0&&track(r.track)&&methods.has(r.method))?rows:null;
}
// Votes and chances appear with a newer calendar. Without them the page shows the draw as before.
function voting(raw){
  if(raw.voting===undefined)return {};
  const {votes,chances,eloMultiplier:elo}=raw,rows=v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length<=24&&Object.keys(v).every(track);
  if(!votings.has(raw.voting)||!rows(votes)||!rows(chances)||!Object.values(votes).every(n=>Number.isSafeInteger(n)&&n>0)||
      !Object.values(chances).every(n=>between(n,0,100))||elo!==null&&!between(elo,1,3))return null;
  const sum=Object.values(chances).reduce((a,b)=>a+b,0);
  if(Object.keys(chances).length&&Math.abs(sum-100)>.5)return null;
  return {voting:raw.voting,votes,chances,elo};
}
const between=(v,min,max)=>typeof v==='number'&&v>=min&&v<=max;
function conditions(v){
  return v&&between(v.cloudLevel,0,1)&&between(v.rain,0,1)&&between(v.ambientTemperature,0,50)?{cloud:v.cloudLevel,rain:v.rain,air:v.ambientTemperature}:null;
}
export function normalize(raw,now) {
  if(!raw||raw.schema!==1||!Number.isSafeInteger(raw.revision)||raw.revision<1||!states.has(raw.state))return null;
  const {server,state,revision,currentTrack,nextTrack,method,pool,excluded}=raw,history=weeks(raw.history),weather=conditions(raw.weather),odds=voting(raw);
  if(server?.host!=='second'||server.instanceId!=='dedic'||server.telemetryKey!==targetKey)return null;
  if(!(currentTrack===null||track(currentTrack))||!(nextTrack===null||track(nextTrack)))return null;
  if(state==='active'&&!track(currentTrack))return null;
  if(nextTrack!==null&&state!=='selected'&&state!=='deferred')return null;
  if(state==='selected'&&!track(nextTrack))return null;
  const generated=instant(raw.generatedAtUtc),start=instant(raw.weekStartUtc),end=instant(raw.nextWeekStartUtc),
    draw=instant(raw.drawAtUtc),countdown=instant(raw.countdownAtUtc);
  if(![generated,start,end,draw,countdown,now].every(Number.isFinite)||now<generated-5000||now-generated>ttl ||
      (start-moscowMonday)%week!==0||end!==start+week||draw!==end-9*hour||countdown!==draw-10*minute)return null;
  if(nextTrack!==null&&generated<draw)return null;
  if((nextTrack===null)!==(method===null)||method!==null&&!methods.has(method)||!list(pool)||!list(excluded)||!history||!weather||!odds)return null;
  return {revision,state,generated,start,end,draw,countdown,currentTrack,nextTrack,method,pool,excluded,history,weather,...odds};
}
export function phase(data,now){
  if(!data||data.state==='disabled'||now-data.generated>ttl)return 'unavailable';
  if(data.state==='deferred'||now>=data.end)return 'deferred';
  if(data.nextTrack){
    const t=now-data.draw-showDelay;
    // Only a real draw turns the wheel. A choice of the organiser is shown as it is.
    return t<0?'waiting':t<showLength&&data.method==='draw'?'draw':'selected';
  }
  if(now>=data.draw)return 'waiting';
  if(now>=data.countdown)return 'teaser';
  return data.state==='active'?'active':'scheduled';
}
export function nextPoll(data,now){
  if(!data)return 60_000;
  const left=data.draw-now;
  // Straight after 19:00 every page asks at once and then every two seconds until the result is there.
  if(left>0&&left<15_000)return left+700;
  if(left<=0&&left>-minute&&!data.nextTrack)return 2_000;
  return Math.abs(left)<11*minute||Math.abs(data.end-now)<2*minute?15_000:60_000;
}
// The rule of the calendar (O-78, TrackWeekStore.Chances), only to show a vote at once. The draw itself uses the calendar's numbers.
export function chancesOf(tracks,votes){
  const total=tracks.reduce((sum,code)=>sum+(votes[code]||0),0),even=100/tracks.length;
  return Object.fromEntries(tracks.map(code=>[code,total<=50?(100-total)/100*even+(votes[code]||0):even/2+50*(votes[code]||0)/total]));
}
export class Snapshot {
  constructor(){this.revision=0;this.value=null;this.previous=null;this.conflict=false;}
  accept(raw,now){
    const candidate=normalize(raw,now);
    if(!candidate){this.value=null;return false;}
    if(candidate.revision<this.revision)return false;
    if(candidate.revision===this.revision){
      if(JSON.stringify(candidate)!==JSON.stringify(this.previous))this.conflict=true;
      if(this.conflict){this.value=null;return false;}
    }else if(this.previous&&candidate.generated<this.previous.generated){this.value=null;return false;}
    else this.conflict=false;
    this.revision=candidate.revision;this.value=this.previous=candidate;return true;
  }
}
