// Shows the weekly track on the home page, the servers page and its own page.
import {trackScenes} from '../shared/track-scenes.js';
import {ptCards,ptDraft,ptFixedKey,ptMeta,ptPage} from './presentation.js';
import {createVotes} from './votes.js';
import {Snapshot, chancesOf, endpoint, nextPoll, phase, showDelay, trackNames} from './contract.js';
const en=document.documentElement.lang==='en';
const child=!!document.querySelector('meta[name="asg-track-week-subpage"]');
const opts={lang:en?'en':'ru',view:child?'roulette':'servers',tracks:trackNames,
  reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,photo:(code,width)=>trackScenes.header(code,width),clock:()=>now(),repaint:()=>queued()};
const snapshot=new Snapshot();
const ballot=child?createVotes({repaint:()=>queued(),lang:opts.lang}):null;
if(ballot){opts.signIn=ballot.signIn;opts.saveVotes=ballot.save;}
let align=null,pollTimer,renderTimer,paintQueued=false;
const now=()=>align?align.wall+performance.now()-align.tick:Date.now();
function projection(){
  const time=now(),raw=snapshot.value,p=phase(raw,time);
  if(p==='unavailable')return null;
  const name=({active:'week',scheduled:'week',selected:'result',deferred:'waiting',waiting:'pending'})[p]||p;
  const {rain,air}=raw.weather,published=raw.chances&&Object.keys(raw.chances).length?raw.chances:null;
  const own=ballot?.view(raw),draft=ptDraft.week===raw.end?ptDraft.picks:null,live=published&&name==='week'?ballot?.live(raw,draft):null;
  // A track outside the draw has no chance, so its votes are not counted, exactly as in the calendar.
  const votes=live?Object.fromEntries(Object.entries(live).filter(([code])=>code in published)):raw.votes;
  const odds=live?chancesOf(Object.keys(published),votes):published;
  return {...raw,votes,chances:odds,votesTotal:Object.values(votes||{}).reduce((a,b)=>a+b,0),baseChance:odds?100/Object.keys(odds).length:null,
    vote:own,phase:name,now:time,current:raw.currentTrack,next:raw.nextTrack,
    draw:raw.nextTrack?raw.draw+showDelay:raw.draw,
    weather:(en?(rain?'Rain':'Dry'):(rain?'Дождь':'Сухо'))+', '+air+' °C'};
}
function paint(){
  const model=projection();
  if(child){
    const view=document.querySelector('#page-view');
    const card=view?.querySelector('button[data-server="'+ptFixedKey+'"]');
    const live=card?ptMeta(card,false,opts):null;
    ptPage(view,model?{...model,current:model.current||live?.live,access:live?.access,serverName:live?.name,pilotCount:live?.count?.textContent?.match(/\d+\s*\/\s*[\d—]+/)?.[0]}:null,opts);
  }else ptCards(document,model,opts);
}
function queued(){
  if(paintQueued)return;paintQueued=true;
  queueMicrotask(()=>{try{paint()}finally{paintQueued=false}});
}
async function fetchSnapshot(){
  if(document.hidden)return;
  clearTimeout(pollTimer);
  const sent=performance.now();
  try{
    const reply=await fetch(endpoint,{credentials:'omit',cache:'no-cache',signal:AbortSignal.timeout(4500)});
    if(!reply.ok)throw Error('Unavailable snapshot');
    const received=performance.now(),server=Date.parse(reply.headers.get('date')||'');
    if(Number.isFinite(server)&&received-sent<4500)align={wall:server+(received-sent)/2,tick:received};
    const text=await reply.text();
    if(text.length>8192)throw Error('Oversize snapshot');
    snapshot.accept(JSON.parse(text),now());
  }catch{/* No manufactured winner; receipt's own timestamp controls visibility. */}
  // The servers page draws its cards after this, see server-directory.js.
  document.documentElement.dataset.trackWeek='known';dispatchEvent(new Event('asg-track-week'));
  queued();pollTimer=setTimeout(fetchSnapshot,nextPoll(snapshot.value,now()));
}
new MutationObserver(events=>{
  if(events.some(event=>!event.target.closest?.('.tw-feature-shell,.tw-widget-shell,.tw-page')))queued();
}).observe(document.documentElement,{childList:true,subtree:true});
function stop(){clearTimeout(pollTimer);clearInterval(renderTimer);}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)stop();
  else{queued();void fetchSnapshot();clearInterval(renderTimer);renderTimer=setInterval(queued,1000);}
});
addEventListener('pagehide',stop);
renderTimer=setInterval(queued,1000);
void fetchSnapshot();
