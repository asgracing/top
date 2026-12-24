// The viewer's own votes. The account service decides who may vote and how many votes the level gives;
// this file only asks it and passes the choice on.
const host='https://auth.asgracing.ru',api=host+'/v1/track-week/votes',totalsApi=host+'/v1/track-week/totals';
// Main publishes the chances about once a minute. The page asks for the totals itself, so a vote is seen in seconds.
const totalsEvery=15_000,totalsTtl=60_000;
const tiers={ru:{supporter:'Подписчик',vip:'VIP',pro:'PRO'},en:{supporter:'Supporter',vip:'VIP',pro:'PRO'}};
const picksOf=v=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).filter(([,n])=>Number.isInteger(n)&&n>0)):{};
export function createVotes({repaint,lang,fetcher=(...args)=>fetch(...args),location=globalThis.location,tick=()=>performance.now()}){
  let mine=null,asked=null,failed=0,totals=null,counted=-Infinity,saving=0,epoch=0;
  const accept=body=>{
    mine={week:Date.parse(body.week),name:body.week,authenticated:body.authenticated===true,csrf:body.csrf_token,tier:body.tier,limit:Number(body.limit)||0,picks:picksOf(body.picks)};
    return mine;
  };
  async function load(week){
    asked=week;
    try{
      const reply=await fetcher(api,{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(8000)});
      if(!reply.ok)throw Error('votes '+reply.status);
      accept(await reply.json());failed=0;
    }catch{
      // Nobody is told "you have no subscription" because of a lost answer: ask again a little later.
      failed++;setTimeout(()=>{asked=null;repaint();},Math.min(60_000,5_000*failed));
    }
    repaint();
  }
  async function count(){
    counted=tick();
    const started=epoch;
    try{
      const reply=await fetcher(totalsApi,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8000)});
      if(!reply.ok)return;
      const body=await reply.json();
      // An answer from before the save would show the viewer's old choice again.
      if(started!==epoch||saving)return;
      totals={week:Date.parse(body.week),at:tick(),tracks:picksOf(body.tracks)};
      repaint();
    }catch{/* The published numbers stay on the page. */}
  }
  // Another tab may have signed in, bought a level or changed the votes.
  globalThis.document?.addEventListener('visibilitychange',()=>{if(!document.hidden){asked=null;counted=-Infinity;repaint();}});
  return {
    signIn:host+'/v1/auth/steam/start?return_path='+encodeURIComponent(location.pathname+location.search),
    view(raw){
      if(!raw?.voting)return undefined;
      if(asked!==raw.end)void load(raw.end);
      const own=mine&&mine.week===raw.end?mine:null;
      // Without voting nobody needs to sign in or to hear about a lost answer.
      if(raw.voting!=='open')return {state:raw.voting,tier:tiers[lang][own?.tier]||'',limit:own?.limit||0,picks:own?.picks||{}};
      if(!own)return {state:failed?'failed':'loading'};
      if(!own.authenticated)return {state:'guest'};
      if(!own.limit)return {state:'free'};
      return {state:'open',tier:tiers[lang][own.tier]||'',limit:own.limit,picks:own.picks};
    },
    // Totals of this moment with the viewer's unsaved choice, or null: then the page shows what Main has published.
    live(raw,draft){
      if(raw?.voting!=='open')return null;
      if(!saving&&tick()-counted>=totalsEvery)void count();
      if(!totals||totals.week!==raw.end||tick()-totals.at>totalsTtl)return null;
      const own=mine&&mine.week===raw.end?mine.picks:{},sum={...totals.tracks};
      if(draft)for(const code of new Set([...Object.keys(own),...Object.keys(draft)]))sum[code]=(sum[code]||0)-(own[code]||0)+(draft[code]||0);
      return picksOf(sum);
    },
    async save(picks){
      saving++;epoch++;
      try{await send(picks);}finally{saving--;epoch++;counted=-Infinity;}
    },
  };
  async function send(picks){
    const reply=await fetcher(api,{method:'PUT',credentials:'include',signal:AbortSignal.timeout(10_000),
      headers:{'Content-Type':'application/json','X-CSRF-Token':mine?.csrf||''},body:JSON.stringify({week:mine?.name,picks})});
    const body=await reply.json().catch(()=>null);
    if(!reply.ok){
      // The level, the session or the week may have changed: the next paint asks for the truth.
      asked=null;throw Object.assign(Error('votes'),{code:body?.detail});
    }
    const before=mine?.picks||{},sum={...totals?.tracks};
    accept(body);
    if(!totals)return;
    for(const code of new Set([...Object.keys(before),...Object.keys(mine.picks)]))sum[code]=(sum[code]||0)-(before[code]||0)+(mine.picks[code]||0);
    totals={...totals,tracks:picksOf(sum)};
  }
}
