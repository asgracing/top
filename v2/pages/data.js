import {createHourlyVotesClient} from '/src/shared/hourly-votes-client.js';
import {loadDriverDirectory} from '/src/shared/driver-directory.js';
import {normalizeChampionshipStatus} from '/src/pages/hourly/championship-status.js';
import {loadPublicRatingSnapshot} from '/src/pages/clubs-teams/rating-model.js';
import {loadEntityDetail} from '/src/pages/clubs-teams/detail-model.js';
import {resolveCatalogAssetUrl} from '/src/pages/clubs-teams/catalog-model.js';
import {normalizeNewsPayload} from '/src/shared/data-schema.js';
import {raceLinkSummary} from '/src/shared/race-result-links.js';
import {createCommunityClient} from './community-client.js';
import {resolveBanProfiles,sortBans} from './bans-model.js';
import {liveBestlapTracks,liveDirectoryPage,liveSiteView} from '../live-stats.js';
import {selectNextHourlyAnnouncement,upcomingHourlySlots} from '/src/features/hourly/announcement-model.js';
import {catalog as readCatalog,entity as readEntity,linkRounds,seasonText} from '../../src/data/sport/entities.js';
import {archivePage,race as readRace,recentHourly} from '../../src/data/sport/races.js';
import {driver as readDriver} from '../../src/data/sport/driver.js';
const DATA = 'https://data.asgracing.ru/';
const reads = new Map();
export async function readJson(url) {
  if (!reads.has(url)) reads.set(url, fetch(url, {cache:'no-store', signal:AbortSignal.timeout(20000)}).then(async response => {
    if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), {status:response.status});
    return response.json();
  }).catch(error => { reads.delete(url); throw error; }));
  return reads.get(url);
}
export const publicUrl = path => new URL(path, DATA).href;
export const hourlyUrl = path => publicUrl('hourly-data/' + path);
export const normalizeEvent = e => ({...e,voting_disabled:Boolean(e.voting_disabled)&&e.competition_mode!=='championship',event_id:String(e.event_id || `hourly_${e.date}_${String(e.start_time_local||'').replace(/[^0-9]/g,'')}`).replace(/^(hourly_\d{4}-\d{2}-\d{2}_\d{4})(?:_.+)?$/,'$1')});
function seasonPath(slug,path='index.json') {
  if(!/^[a-z0-9_-]+$/i.test(slug||'')||!/^[a-z0-9_/.\-]+$/i.test(path)||path.split('/').includes('..'))throw Object.assign(new Error('Missing championship'),{status:404});
  return hourlyUrl(`events/${slug}/${path}`);
}
function prizeItems(prizes,slug) {
  const list=Array.isArray(prizes)?prizes:Object.entries(prizes||{}).map(([key,value])=>value?{...(typeof value==='string'?{src:value}:value),place:Number(key.match(/\d+/)?.[0])}:null).filter(Boolean);
  return list.flatMap((p,i)=>{
    const path=p.src||p.url||p.path;if(!path)return [];
    const base=/^(events|assets)\//.test(path)?hourlyUrl(''):seasonPath(slug);
    const url=new URL(path,base);
    if(url.origin!=='https://data.asgracing.ru'||!url.pathname.startsWith('/hourly-data/'))return [];
    return [{...p,src:url.href,place:p.place||i+1}];
  });
}
export function archiveKind(row) {
  if(row._archive_kind)return row._archive_kind;
  const slot=row.slot || {},type=String(row.event_type || slot.event_type || '').toLowerCase();
  const competition=row.competition_mode || slot.competition_mode,format=row.race_format || slot.race_format;
  if(competition==='championship'||type==='championship')return 'championship';
  if(format==='endurance'||type==='endurance')return 'endurance';
  const restriction=row.car_restriction || row.rules?.car_model || slot.car_restriction;
  if(restriction?.mode==='single_model'||['mono','monoclass'].includes(type)||['mono','monoclass'].includes(format))return 'monoclass';
  return row.source==='hourly'||format==='hourly'||type==='hourly'?'hourly':'public';
}
function topUrl(path) {
  // Published paths are relative to this public namespace, never arbitrary URLs.
  if(!/^[a-z0-9_/{.}-]+$/i.test(path)||path.split('/').includes('..'))throw new Error('Invalid public data path');
  return publicUrl('top-data/v2/'+path);
}
export function createPageData(native) {
  async function cars() {
    for(let attempt=0;attempt<2;attempt++){
      try{
        const live=await liveSiteView('cars');
        if(live===null)break;
        const tracks=await liveBestlapTracks({revision:live.revision});
        if(tracks===null)throw Object.assign(new Error('Statistics rollback during catalog read'),{status:409});
        return {items:live.payload.items,tracks:tracks.map(t=>({code:t.track_code})),
          updated_at:live.payload.generated_at,revision:live.revision};
      }catch(error){if(error.status!==409||attempt===1)throw error;}
    }
    const [rows,manifest,liveTracks]=await Promise.all([readJson(topUrl('cars/cars.json')),readJson(topUrl('manifest.json')).catch(()=>null),liveBestlapTracks()]);
    if(!Array.isArray(rows)||rows.some(c=>!c||typeof c.car_name!=='string'||!c.car_name.trim()||!Number.isInteger(c.car_model_id)||c.car_model_id<0))throw new Error('Invalid car catalog');
    const tracks=liveTracks===null?await readJson(topUrl(manifest?.tables?.bestlaps?.tracks||'tracks/bestlaps.json')):{items:liveTracks};
    if(!Array.isArray(tracks?.items))throw new Error('Invalid track catalog');
    return {items:rows,tracks:tracks.items.map(t=>({code:t.track_code||t.track})).filter(t=>/^[a-z0-9_-]+$/.test(t.code||'')),updated_at:manifest?.generated_at||manifest?.updated_at||null};
  }
  const entityBase=publicUrl('public-cache-clubs-teams/'),client={requestJson:url=>readJson(String(url))};
  async function catalog(context='general') {
    const snapshot=await loadPublicRatingSnapshot({client,dataBaseUrl:entityBase,context});
    const decorate=e=>({...e,local_asset:resolveCatalogAssetUrl(entityBase,snapshot.pointer.snapshot_id,e.asset)});
    return readCatalog(context,{...snapshot,clubs:snapshot.clubs.map(decorate),teams:snapshot.teams.map(decorate)});
  }
  async function entity(type,slug) {
    if(!/^[a-z0-9][a-z0-9-]{0,127}$/.test(slug||''))throw Object.assign(new Error('Missing entity'),{status:404});
    const result=await readEntity(type,await loadEntityDetail({client,dataBaseUrl:entityBase,entityType:type,slug}));
    const teams=result.detail.teams?.length?(await catalog().catch(()=>null))?.teams:[];
    return {...result,detail:{...result.detail,local_asset:result.assetUrl,teams:result.detail.teams?.map(team=>({...team,local_asset:teams?.find(item=>item.public_id===team.public_id)?.local_asset||null}))??result.detail.teams,recent_races:result.detail.recent_races.map(r=>({...r,race_uid:String(r.race_uid).trim().toLowerCase().replace(/\.json$/i,'').replace(/[^a-z0-9._-]+/g,'_').replace(/^[._-]+|[._-]+$/g,'')}))}};
  }
  const requestEntry = (url, options) => {
    // A stalled status/token read must eventually unblock the controls.
    const path = new URL(url).pathname;
    return fetch(url, /(?:votes|voter-token)$/.test(path)
      ? {...options,signal:AbortSignal.timeout(12000)}
      : options);
  };
  const votes = createHourlyVotesClient({apiBase:publicUrl('hourly-votes-api'), request:requestEntry,
    getLegacyVoterId:()=>{try {const value=JSON.parse(localStorage.getItem('hourlyVoteVoterId')||'null');return value?.value || '';}catch{return '';}}});
  const participation = Object.create(null);
  async function loadVotes(events) {
    const ids=events.map(e=>e?.event_id).filter(Boolean);
    if (!ids.length) return;
    const response=await votes.load(ids);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload=await response.json();
    for (const id of ids) {
      const item=payload.items?.[id] || payload.events?.[id] || payload.votes?.[id] || payload[id];
      participation[id]={...participation[id], count:item?.votes ?? item?.count ?? item?.votes_count ?? 0, voted:Boolean(item?.voted ?? item?.already_voted), pending:false};
    }
  }
  async function toggle(event) {
    const id=event.event_id;
    if(event.voting_disabled || participation[id]?.pending) return;
    const previous={...participation[id]};participation[id]={...previous,pending:true,error:false};
    try {
      const response=await (previous.voted?votes.unvote(id):votes.vote(id));
      if(!response.ok)throw new Error(`HTTP ${response.status}`);
      await loadVotes([event]);
    } catch(error) {participation[id]={...previous,pending:false,error:true};throw error;}
  }
  async function hourlySchedule() {
    const [announcement,schedule]=await Promise.all([
      readJson(hourlyUrl('announcement.json')).catch(()=>null),
      readJson(hourlyUrl('schedule.json')).catch(()=>null)
    ]);
    const now=Date.now();
    const event=selectNextHourlyAnnouncement(announcement,schedule,now);
    const upcoming=upcomingHourlySlots(schedule,now).map(normalizeEvent);
    // Match the existing Hourly page: championship entries remain open.
    return {event:event?normalizeEvent(event):null,upcoming,
      schedule:{...schedule,items:Array.isArray(schedule?.items)?schedule.items.map(normalizeEvent):[]},
      scheduleUnavailable:!Array.isArray(schedule?.items)};
  }
  async function hourlyResults() {
    try { return {recent:await recentHourly(),recentUnavailable:false}; }
    catch { return {recent:[],recentUnavailable:true}; }
  }
  async function hourly() {
    const [schedule,results]=await Promise.all([hourlySchedule(),hourlyResults()]);
    return {...schedule,...results};
  }
  async function championships() {
    const index=await readJson(hourlyUrl('championships.json'));
    if(!Array.isArray(index.items))throw new Error('Invalid championship index');
    return {items:index.items.map(s=>({...seasonText(s),status:normalizeChampionshipStatus(s.status)})),updated_at:index.updated_at};
  }
  async function season(slug) {
    const [s,schedule]=await Promise.all([readJson(seasonPath(slug)).then(linkRounds),readJson(hourlyUrl('schedule.json')).catch(()=>null)]);
    if(s.slug!==slug||!Array.isArray(s.standings)||!Array.isArray(s.races))throw new Error('Invalid championship');
    const starts=['finished','archived'].includes(normalizeChampionshipStatus(s.status))?[]:Array.isArray(s.upcoming_races)&&s.upcoming_races.length?s.upcoming_races:schedule?.items||[];
    const upcoming=starts.filter(e=>(e.competition_mode==='championship'||e.event_type==='championship')&&(!e.championship_slug||e.championship_slug===slug)).map(e=>normalizeEvent({...e,...schedule?.items?.find(item=>item.event_id===e.event_id)}));
    return {...s,status:normalizeChampionshipStatus(s.status),upcoming_races:upcoming,
      standings:[...s.standings].sort((a,b)=>(a.rank??Infinity)-(b.rank??Infinity)||Number(b.points)-Number(a.points)||String(a.driver||'').localeCompare(String(b.driver||''))),
      races:s.races.map(r=>({...r,race_id:r.event_id,_data_namespace:'season',_season_slug:slug,competition_mode:'championship'})),
      local_prizes:prizeItems(s.prizes,slug)};
  }
  const driver=id=>readDriver(id,native());
  const race=(id,summary)=>readRace(summary?.protocol||id);
  async function raceFromLink(params) {
    const summary=raceLinkSummary(params);
    if(summary._data_namespace!=='season')return race(summary.race_id,summary);
    // A link to a round of a championship: only the season knows the protocol of the round.
    const round=(await season(summary._season_slug)).races.find(row=>row.event_id===summary.race_id);
    return race(summary.race_id,round||summary);
  }
  async function news(){return normalizeNewsPayload(await readJson('/news-content/news.json'));}
  async function community(){
    await import('/community/posts.js');
    if(!Array.isArray(window.ASG_COMMUNITY_POSTS))throw new Error('Invalid community posts');
    let storage;try{storage=localStorage;}catch{storage=null;}
    const base=document.querySelector('meta[name="community-likes-api"]')?.content||'';
    return {posts:window.ASG_COMMUNITY_POSTS,likes:createCommunityClient({base,storage,readonly:Boolean(window.ASG_V2_READ_ONLY_PREVIEW)})};
  }
  async function history(){
    const [index,event]=await Promise.all([championships(),readJson(hourlyUrl('announcement.json')).catch(()=>null)]);
    const activeSlug=event?.championship_slug||event?.championship?.slug;
    const items=index.items.filter(s=>activeSlug?s.slug!==activeSlug:s.status!=='active').sort((a,b)=>String(b.period||b.title).localeCompare(String(a.period||a.title)));
    const result=[];
    for(let offset=0;offset<items.length;offset+=3)result.push(...await Promise.all(items.slice(offset,offset+3).map(s=>season(s.slug).catch(()=>{throw new Error('Season history unavailable');}))));
    return {items:result,updated_at:index.updated_at};
  }
  async function fun() {
    const live=await liveSiteView('fun');
    const payload=live===null?await readJson(publicUrl('top-data/v2/fun-stats.json')):live.payload;
    if(!payload||typeof payload!=='object'||Array.isArray(payload))throw new Error('Invalid fun statistics');
    for(const period of ['week','month'])if(payload[period]!=null&&(!payload[period].summary||typeof payload[period].summary!=='object'))throw new Error('Invalid period summary');
    return payload;
  }
  async function bans() {
    const payload=await readJson(publicUrl('top-data/bans.json'));
    if(!Array.isArray(payload?.items))throw new Error('Invalid ban list');
    return {...payload,items:sortBans(payload.items.filter(b=>typeof b?.name==='string').map(b=>({...b,public_id:/^drv_[a-z0-9]+$/i.test(b.public_id||'')?b.public_id:null})))};
  }
  const banProfileReads=new Map();
  const banProfilePage=name=>{
    if(!banProfileReads.has(name))banProfileReads.set(name,liveDirectoryPage(name).catch(error=>{banProfileReads.delete(name);throw error;}));
    return banProfileReads.get(name);
  };
  async function bannedProfiles(items) {
    if(!items.some(b=>!b.public_id))return items;
    const missing=[...new Set(items.filter(b=>!b.public_id).map(b=>b.name.trim()).filter(name=>name.length>=2))];
    const drivers=[];
    // Only resolve unambiguous, complete API matches. Never download the entire directory.
    for(let offset=0;offset<missing.length;offset+=3){
      const pages=await Promise.all(missing.slice(offset,offset+3).map(name=>banProfilePage(name).catch(()=>undefined)));
      if(pages.some(page=>page===null)){
        const index=await loadDriverDirectory(path=>readJson(topUrl(path)));
        return resolveBanProfiles(items,index);
      }
      for(const page of pages)if(page&&page.total_pages===1)drivers.push(...page.items);
    }
    return resolveBanProfiles(items,drivers);
  }
  return {hourly,hourlySchedule,hourlyResults,recentHourly,driver,race,raceFromLink,archivePage,championships,season,catalog,entity,cars,fun,bans,bannedProfiles,news,community,history,loadVotes,toggle,participation};
}
