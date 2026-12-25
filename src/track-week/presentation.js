// Track Week presentation: the home widget, the wide server card and the draw page.
// Nothing here chooses a track. The winner always comes from the published record.
import {serverTrackCountry,serverCountryFlag} from './site-flags.js';
import {ptOutlines} from './outlines.js';
const ptRecords=new WeakMap();
const PT_WHEEL='<svg class="tw-wheel" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M12 3v6.6M12 14.4V21M3 12h6.6M14.4 12H21M5.6 5.6l4.7 4.7M13.7 13.7l4.7 4.7M18.4 5.6l-4.7 4.7M10.3 13.7l-4.7 4.7"/></svg>';
const PT_POOL_ICON='<svg viewBox="0 0 24 24"><path d="M5 21V4m0 1h13l-2.6 4L18 13H5"/></svg>';
const PT_VOTE_ICON='<svg viewBox="0 0 24 24"><path d="M4 13v7h16v-7M8 13l4-9 5 3-4 9M2 13h20"/></svg>';
const PT_PILOT_ICON='<svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-16a3 3 0 0 1 0 6m1 4a4 4 0 0 1 3 4v2"/></svg>';
const ptWords={
 ru:{week:'Трасса недели',servers:'Серверы',current:'Сейчас на сервере',currentShort:'Сейчас',draw:'Рулетка',open:'Рулетка и все трассы',
  from:'До рулетки',waiting:'Ждём смену трассы на сервере',ready:'Результат зафиксирован',none:'Рулетка временно недоступна',unknown:'Уточняется',
  countdown:'Рулетка через',at:'вс 19:00 МСК',swap:'пн 04:00 МСК',due:'До смены трассы',live:'Рулетка идёт',liveNote:'Прямо сейчас выбираем трассу',
  tagline:'Новая трасса каждую неделю',next:'Следующая',nextTrack:'Трасса следующей недели',scope:'Сервер',access:'Допуск',weather:'Погода',swapLabel:'Смена трассы',
  weeks:'Один сервер — новая трасса каждую неделю. Рулетка в воскресенье в 19:00 МСК, смена в понедельник в 04:00 МСК.',
  reel:'Рулетка следующей недели',mystery:'Какая трасса следующая?',
  state:{week:'До розыгрыша',teaser:'Обратный отсчёт',lights:'Старт',spin:'Рулетка идёт',lock:'Есть результат',reveal:'Зафиксировано',result:'Зафиксировано',waiting:'Ожидает смены',pending:'Готовимся к старту'},
  elo:'Elo ×1,5',eloHint:'Рейтинг на этом сервере: прибавка Elo в 1,5 раза больше, потеря в 1,5 раза меньше.',rating:'Рейтинг',eloFact:'Elo ×1,5',
  openVote:'Рулетка и голосование',chance:'Шанс',base:'Шанс по умолчанию',usual:'обычно {n}',goVote:'Голосовать за трассу',chances:'Трассы и шансы',cast:'Голосов подано',pickedWith:'Шанс перед рулеткой',
  votes:n=>n+' '+(n%10===1&&n%100!==11?'голос':n%10>1&&n%10<5&&(n%100<12||n%100>14)?'голоса':'голосов'),
  voteTitle:'Ваши голоса',voteLeft:'Осталось {n} из {all}',voteUntil:'Голосование до воскресенья, 18:50 МСК',voteSave:'Сохранить голоса',voteSaving:'Сохраняем…',voteSaved:'Голоса сохранены. Изменить можно до воскресенья, 18:50 МСК.',voteDraft:'Шансы показаны с вашим выбором. Сохраните голоса, чтобы они засчитались.',
  voteError:'Не получилось сохранить. Попробуйте ещё раз.',voteReset:'Отменить',voteAdd:'Добавить голос: ',voteRemove:'Убрать голос: ',mine:'ваших: {n}',
  voteIntro:'Голос добавляет выбранной трассе 1% шанса',tiers:'Подписчик — 1 голос, VIP — 2, PRO — 3. Можно отдать одной трассе или разделить.',
  voteGuest:'Войдите, чтобы голосовать',voteLogin:'Войти через Steam',voteFree:'Голосуют подписчики ASG Racing',voteSupport:'Выбрать подписку',
  voteSoon:'Голосование откроется в понедельник',voteSoonNote:'Первая рулетка пройдёт с равными шансами. Голоса появятся после смены трассы, пн 04:00 МСК. Подписчик — 1 голос, VIP — 2, PRO — 3.',
  voteClosed:'Голосование закрыто',voteClosedNote:'Шансы зафиксированы, рулетка в 19:00 МСК.',voteDone:'Рулетка уже прошла. Следующее голосование откроется в понедельник после смены трассы.',
  voteLoading:'Проверяем ваши голоса…',voteFailed:'Сервис голосования не отвечает',voteFailedNote:'Шансы на странице верные. Попробуем ещё раз через несколько секунд.',
  voteErrors:{subscription_required:'Подписка закончилась, голоса не сохранены.',too_many_votes:'Уровень подписки изменился. Распределите голоса заново.',voting_closed:'Голосование уже закрыто.',track_not_in_draw:'Одна из трасс больше не участвует. Распределите голоса заново.',voting_banned:'При действующем бане голосовать нельзя.',authentication_required:'Вы вышли из аккаунта. Войдите снова.',csrf_rejected:'Вы вошли заново. Сохраните голоса ещё раз.'},
  voteFixed:'На этой неделе без голосования',voteFixedNote:'Трассу следующей недели назначает организатор.',
  chanceRules:['По умолчанию шансы у всех трасс равны.','Каждый голос добавляет выбранной трассе 1%. Этот процент поровну забирается у всех трасс.','Голоса делят не больше половины общего шанса, поэтому выпасть может любая трасса. Если голосов больше 50, каждый весит чуть меньше 1%.','Голоса действуют одну неделю и не переносятся.'],
  eloRule:'За гонки на этом сервере прибавка Elo в 1,5 раза больше обычной, потеря в 1,5 раза меньше. Первые три калибровочные гонки считаются как везде.',
  chanceHead:'Как считаются шансы',
  since:'С понедельника {start}, 04:00 МСК',until:'до {end}',
  pool:'Все трассы',poolCount:'Трасс в рулетке',pilots:'Пилотов онлайн',out:'Была недавно',off:'Не участвует',manual:'Трасса выбрана организатором',kept:'Трасса остаётся ещё на неделю',pick:'Выпала',exclude:'Петля Nordschleife в рулетке не участвует.',
  history:'История недель',noHistory:'История появится после первой рулетки.',weekHead:'Неделя',trackHead:'Трасса',
  rules:'Правила',ruleList:['Новая трасса действует с понедельника 04:00 до следующего понедельника 04:00 МСК.',
   'Рулетка — в воскресенье в 19:00 МСК, отсчёт на сайте начинается в 18:50.','Участвуют трассы ACC, кроме петли Nordschleife.',
   'Результат фиксируется до вращения, поэтому все видят одну и ту же рулетку.'],ruleOut:'Трассы двух последних недель в рулетке не участвуют.',
  steps:['Новая трасса на сервере','Отсчёт на сайте','Рулетка','Результат зафиксирован'],hours:['Пн 04:00','Вс 18:50','Вс 19:00','Вс 19:01']},
 en:{week:'Track of the week',servers:'Servers',current:'Now on the server',currentShort:'Now',draw:'Track draw',open:'Track draw and full pool',
  from:'Until the draw',waiting:'Waiting for the server to change track',ready:'Result recorded',none:'The track draw is temporarily unavailable',unknown:'To be confirmed',
  countdown:'Draw in',at:'Sun 19:00 MSK',swap:'Mon 04:00 MSK',due:'Until the track change',live:'Draw in progress',liveNote:'Choosing the next track right now',
  tagline:'A new track every week',next:'Next',nextTrack:'Next week’s track',scope:'Server',access:'Entry',weather:'Weather',swapLabel:'Track change',
  weeks:'One server, one new track every week. Draw on Sunday at 19:00 MSK, track change on Monday at 04:00 MSK.',
  reel:'Next week’s track draw',mystery:'Which track is next?',
  state:{week:'Before the draw',teaser:'Countdown',lights:'Start',spin:'Draw in progress',lock:'We have a result',reveal:'Recorded',result:'Recorded',waiting:'Waiting for change',pending:'Getting ready'},
  elo:'Elo ×1.5',eloHint:'Rating on this server: Elo gains are 1.5 times larger, losses 1.5 times smaller.',rating:'Rating',eloFact:'Elo ×1.5',
  openVote:'Track draw and voting',chance:'Chance',base:'Default chance',usual:'default {n}',goVote:'Vote for a track',chances:'Tracks and chances',cast:'Votes cast',pickedWith:'Chance before the draw',
  votes:n=>n+(n===1?' vote':' votes'),
  voteTitle:'Your votes',voteLeft:'{n} of {all} left',voteUntil:'Voting closes on Sunday at 18:50 MSK',voteSave:'Save votes',voteSaving:'Saving…',voteSaved:'Votes saved. You can change them until Sunday 18:50 MSK.',voteDraft:'The chances include your choice. Save the votes to make them count.',
  voteError:'The votes were not saved. Please try again.',voteReset:'Undo',voteAdd:'Add a vote: ',voteRemove:'Remove a vote: ',mine:'yours: {n}',
  voteIntro:'A vote adds 1% to the chance of a track',tiers:'Supporter: 1 vote, VIP: 2, PRO: 3. Give them to one track or split them.',
  voteGuest:'Sign in to vote',voteLogin:'Sign in with Steam',voteFree:'Voting is for ASG Racing subscribers',voteSupport:'Choose a subscription',
  voteSoon:'Voting opens on Monday',voteSoonNote:'The first draw has equal chances. Votes start after the track change on Monday, 04:00 MSK. Supporter: 1 vote, VIP: 2, PRO: 3.',
  voteClosed:'Voting is closed',voteClosedNote:'The chances are final, the draw is at 19:00 MSK.',voteDone:'The draw is over. The next voting opens on Monday after the track change.',
  voteLoading:'Checking your votes…',voteFailed:'The voting service does not answer',voteFailedNote:'The chances on this page are correct. We will try again in a few seconds.',
  voteErrors:{subscription_required:'Your subscription has ended, the votes were not saved.',too_many_votes:'Your subscription level has changed. Please split the votes again.',voting_closed:'Voting is already closed.',track_not_in_draw:'One of the tracks is no longer in the draw. Please split the votes again.',voting_banned:'You cannot vote during a ban.',authentication_required:'You are signed out. Please sign in again.',csrf_rejected:'You have signed in again. Please save the votes once more.'},
  voteFixed:'No voting this week',voteFixedNote:'The organiser chooses next week’s track.',
  chanceRules:['By default every track has the same chance.','Each vote adds 1% to the chosen track. That 1% is taken equally from all tracks.','Votes share at most half of the total chance, so any track can still be drawn. With more than 50 votes each one weighs slightly less than 1%.','Votes are valid for one week and are not carried over.'],
  eloRule:'Races on this server give 1.5 times larger Elo gains and 1.5 times smaller losses. The first three calibration races count as everywhere else.',
  chanceHead:'How chances work',
  since:'From Monday {start}, 04:00 MSK',until:'until {end}',
  pool:'All tracks',poolCount:'Tracks in the draw',pilots:'Drivers online',out:'Raced recently',off:'Not in the draw',manual:'Chosen by the organiser',kept:'The track stays for one more week',pick:'Drawn',exclude:'The Nordschleife loop is not in the draw.',
  history:'Weekly history',noHistory:'History starts after the first draw.',weekHead:'Week',trackHead:'Track',
  rules:'Rules',ruleList:['A new track runs from Monday 04:00 to the next Monday 04:00 MSK.',
   'The draw is on Sunday at 19:00 MSK. The website countdown starts at 18:50.','All ACC tracks take part except the Nordschleife loop.',
   'The result is recorded before the spin, so everyone watches the same draw.'],ruleOut:'Tracks from the last two weeks are not in the draw.',
  steps:['New track on the server','Website countdown','Track draw','Result recorded'],hours:['Mon 04:00','Sun 18:50','Sun 19:00','Sun 19:01']}
};
export const ptFixedKey='assetto-corsa-competizione-dedic';

// ---- Show timing, ms from the draw. Every viewer computes the same frame from the clock.
const ptShow={firstLamp:600,lampStep:850,go:5200,rise:1300,cruise:3200,fall:7800,lock:17500,reveal:18600,end:24000};
const PT_DRIFT=.00009; // idle tiles per ms
const PT_REVS=4;

const ptStr=(root,cls,value)=>ptEl(root,'span',cls,value);
function ptEl(root,tag,cls,value){
  const e=document.createElement(tag);if(cls)e.className=cls;if(value)e.textContent=value;root.append(e);return e;
}
function ptSvg(root,cls,svg){const e=ptStr(root,cls);e.innerHTML=svg;e.setAttribute('aria-hidden','true');return e;}
function ptSet(el,value){if(el&&el.textContent!==value)el.textContent=value;}
function ptFlag(root,code,cls){
  const country=code?serverTrackCountry(code):null,e=ptStr(root,cls);
  if(country)e.innerHTML=serverCountryFlag(country);
  return country;
}
const ptCountry=(country,lang)=>country?new Intl.DisplayNames(lang,{type:'region'}).of(country):'';
// The size of a photo follows its place on the screen: a small file stretched over a wide cover looks blurred.
function ptPhotoWidth(root){
  if(root.closest(".tw-chip,.tw-next-photo"))return 192;
  if(root.closest(".tw-widget-photo"))return 640;
  return root.clientWidth*(devicePixelRatio||1)>1200?1536:1080;
}
function ptPhoto(root,code,opts,lazy=true){
  const src=code&&opts.photo(code,ptPhotoWidth(root));
  if(!src){root.classList.add('is-without-photo');return null;}
  const image=ptEl(root,'img');image.alt='';image.decoding='async';if(lazy)image.loading='lazy';image.src=src;
  image.addEventListener('error',()=>{image.remove();root.classList.add('is-without-photo');},{once:true});
  return image;
}
// Drum tiles use small ready bitmaps: a full photo would be decoded only when it turns into view.
function ptTilePhoto(tile,code,opts,width){
  const src=opts.photo(code,width>640?1080:640);if(!src){tile.classList.add('is-without-photo');return;}
  const image=new Image();image.src=src;
  image.decode().then(()=>{
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=Math.round(width*.62);
    const scale=Math.max(canvas.width/image.naturalWidth,canvas.height/image.naturalHeight),w=image.naturalWidth*scale,h=image.naturalHeight*scale;
    const c=canvas.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(image,(canvas.width-w)/2,(canvas.height-h)/2,w,h);tile.prepend(canvas);
  }).catch(()=>tile.classList.add('is-without-photo'));
}
function ptOutline(root,code,cls,layers){
  const d=ptOutlines[code];if(!d)return null;
  const e=ptStr(root,cls);e.setAttribute('aria-hidden','true');
  e.innerHTML='<svg viewBox="-6 -6 112 112">'+layers.map(name=>'<path class="'+name+'" pathLength="1" d="'+d+'"/>').join('')+'</svg>';
  return e;
}
function ptHref(el,to,opts){
  el.href=(opts.lang==='en'?'/en':'')+(to==='roulette'?'/servers/track-week/':'/servers/');
  if(opts.jump){el.href='#'+to;el.dataset.twView=to;}
}
function ptDate(stamp,lang){
  return Number.isFinite(stamp)?new Intl.DateTimeFormat(lang==='en'?'en-GB':'ru-RU',
   {timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit'}).format(stamp):'—';
}
function ptTime(ms,opts,days=true){
  const s=Math.max(0,Math.ceil(ms/1000)),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s/60)%60,v=s%60;
  const clock=(days||d||h?[h,m,v]:[m,v]).map(n=>String(n).padStart(2,'0')).join(':');
  return d?d+(opts.lang==='en'?'d ':' д ')+clock:clock;
}

// ---- Elo coefficient of the weekly server: one badge for every place that shows this server.
function ptElo(root,m,opts,cls=''){
  if(!m.elo)return null;
  const w=ptWords[opts.lang],e=ptStr(root,'tw-elo '+cls,w.elo);e.title=w.eloHint;return e;
}
const ptPercent=(value,opts)=>value.toLocaleString(opts.lang==='en'?'en-GB':'ru-RU',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';

// The published phase plus the position inside the show.
function ptStage(m){
  if(m.phase!=='draw')return m.phase;
  const t=m.now-m.draw;
  return t<ptShow.go?'lights':t<ptShow.lock?'spin':t<ptShow.reveal?'lock':'reveal';
}
const ptAnnounced=stage=>stage==='reveal'||stage==='result'||stage==='waiting';
function ptTimer(m,stage,opts){
  const w=ptWords[opts.lang];
  if(stage==='teaser')return [w.countdown,ptTime(m.draw-m.now,opts,false),w.at];
  if(stage==='week')return [w.from,ptTime(m.draw-m.now,opts),w.at];
  if(stage==='waiting')return [w.state.waiting,'—',w.waiting];
  if(ptAnnounced(stage))return [w.due,ptTime(m.end-m.now,opts),w.swap];
  return [w.live,'LIVE',w.liveNote];
}

// ---- The wheel: a real 3D drum. One transform per frame turns all tiles.
function ptPool(m,opts){
  const keys=Object.keys(opts.tracks).filter(code=>code===m.next||!(m.excluded||[]).includes(code)&&(m.pool||[code]).includes(code));
  // Decorative order: a fixed stride keeps neighbours varied and equal for every viewer.
  const stride=[7,11,13,5].find(s=>keys.length%s)||1;
  return keys.map((_,i)=>keys[(i*stride+3)%keys.length]).filter((code,i,all)=>all.indexOf(code)===i);
}
function ptPosition(m,ring,now){
  const n=ring.length,drift=at=>(at*PT_DRIFT)%n,t=now-m.draw;
  const winner=m.next?ring.indexOf(m.next):-1;
  if(winner<0||t<ptShow.go)return {at:drift(now),speed:0};
  const from=drift(m.draw+ptShow.go),target=winner+n*(PT_REVS+(winner<from%n?1:0)),way=target-from;
  if(t>=ptShow.lock)return {at:target,speed:0};
  const {rise,cruise,fall}=ptShow,u=t-ptShow.go,v=way/(rise/2+cruise+fall/3);
  if(u<rise)return {at:from+v*u*u/rise/2,speed:v*u/rise};
  if(u<rise+cruise)return {at:from+v*(u-rise/2),speed:v};
  const left=1-Math.min(1,(u-rise-cruise)/fall);
  return {at:target-v*fall/3*left**3,speed:v*left*left};
}
let ptBlurs=0;
function ptDrum(root,ring,opts,small,chances){
  const box=ptEl(root,'div','tw-drum'+(small?' is-small':'')),scene=ptEl(box,'div','tw-drum-scene'),list=ptEl(scene,'ol','tw-drum-wheel');
  box.setAttribute('aria-hidden','true');
  const tiles=ring.map(code=>{
    const tile=ptEl(list,'li','tw-tile');tile.dataset.code=code;ptTilePhoto(tile,code,opts,small?420:devicePixelRatio>1.35?940:640);
    const label=ptStr(tile,'tw-tile-label');ptFlag(label,code,'tw-tile-flag');ptStr(label,'tw-tile-name',opts.tracks[code]);
    if(chances?.[code]!==undefined)ptStr(label,'tw-tile-chance',ptPercent(chances[code],opts));
    return tile;
  });
  ptStr(box,'tw-drum-streaks');ptStr(box,'tw-drum-frame');
  // Sideways motion blur in four fixed steps, applied to the scene as one picture.
  const id='tw-blur-'+(++ptBlurs);
  ptStr(box,'tw-drum-blur').innerHTML='<svg width="0" height="0">'+[1,2,3].map(k=>'<filter id="'+id+k+'" x="0" width="1" y="0" height="1"><feGaussianBlur stdDeviation="'+k*(small?3:5)+' 0"/></filter>').join('')+'</svg>';
  let width=0,center=-1,blur=0;const angle=360/ring.length;
  return {box,tiles,
    turn({at,speed},won){
      const w=box.clientWidth;
      if(!w)return null;
      if(w!==width){
        width=w;
        const tile=small?Math.max(96,Math.min(230,w*.34,box.clientHeight*1.5)):w<620?w*.72:Math.min(470,Math.max(230,w*.255));
        const radius=(tile+(small?8:14))/2/Math.tan(Math.PI/ring.length);
        root.style.setProperty('--tile',tile.toFixed(1)+'px');scene.style.perspective=(radius*2.1).toFixed(0)+'px';
        list.style.setProperty('--radius',radius.toFixed(1)+'px');
        tiles.forEach((el,i)=>el.style.transform='rotateY('+(i*angle).toFixed(3)+'deg) translateZ('+radius.toFixed(1)+'px)');
      }
      list.style.transform='translateZ(calc(var(--radius) * -1)) rotateY('+(-at*angle).toFixed(4)+'deg)';
      box.style.setProperty('--rush',Math.min(1,speed/.012).toFixed(3));
      const level=speed>.011?3:speed>.007?2:speed>.0035?1:0;
      if(level!==blur){blur=level;scene.style.filter=level?'url(#'+id+level+')':'';}
      const index=((Math.round(at)%ring.length)+ring.length)%ring.length;
      if(index!==center){tiles[center]?.classList.remove('is-center');tiles[index].classList.add('is-center');center=index;}
      box.classList.toggle('is-won',won);tiles[index].classList.toggle('is-win',won);
      return ring[index];
    }};
}

// One animation loop for everything mounted; it sleeps when nothing is on screen.
const ptMoving=new Set();let ptFrame=0;
function ptAnimate(root,step){ptMoving.add({root,step});ptWake();}
function ptWake(){if(!ptFrame&&ptMoving.size&&!document.hidden)ptFrame=requestAnimationFrame(ptRun);}
function ptRun(){
  ptFrame=0;
  for(const item of ptMoving){
    if(!item.root.isConnected){ptMoving.delete(item);continue;}
    const r=item.root.getBoundingClientRect();
    if(r.bottom>-200&&r.top<innerHeight+200)item.step();
  }
  ptWake();
}
document.addEventListener('visibilitychange',ptWake);

function ptLamps(root){
  const box=ptEl(root,'div','tw-lamps');box.setAttribute('aria-hidden','true');
  const lamps=Array.from({length:5},()=>{const post=ptStr(box,'tw-lamp');ptStr(post,'');return ptStr(post,'');});
  return t=>lamps.forEach((lamp,i)=>lamp.parentNode.classList.toggle('is-on',t>=ptShow.firstLamp+i*ptShow.lampStep&&t<ptShow.go));
}
function ptConfetti(canvas,since){
  // Closed-form motion: a late viewer sees the same burst already falling.
  const ratio=Math.min(2,devicePixelRatio||1),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w)return;
  if(canvas.width!==Math.round(w*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);}
  const c=canvas.getContext('2d');c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
  if(since<0||since>5200)return;
  const colors=['#ffe489','#e2283a','#f4f7f9','#47e7a2','#ffc94d'],rnd=i=>{const v=Math.sin(i*127.1)*43758.5453;return v-Math.floor(v);};
  const count=w<600?110:260;
  for(let i=0;i<count;i++){
    const side=i%2?1:-1,t=(since-rnd(i+9)*500)/1000;if(t<0)continue;
    const power=(.55+rnd(i)*.75)*Math.min(w,1500)*.62,lift=(.7+rnd(i+3)*.8)*h*1.5,drag=1-Math.exp(-1.7*t);
    const x=(side<0?-10:w+10)-side*power*drag/1.1+Math.sin(t*3+i)*7,y=h*.92-lift*drag+h*.42*t*t*.62;
    if(y>h+20)continue;
    c.save();c.globalAlpha=Math.max(0,Math.min(1,(5.2-since/1000)/1.2));c.translate(x,y);c.rotate(t*(2+rnd(i+5)*6)*side);
    c.scale(1,Math.cos(t*(5+rnd(i+7)*7)));c.fillStyle=colors[i%colors.length];c.fillRect(-5,-3,9+rnd(i+1)*6,6.5);c.restore();
  }
}

function ptCover(root,m,opts,badge,elo){
  const w=ptWords[opts.lang],cover=ptStr(root,'tw-feature-cover');
  ptPhoto(cover,m.current,opts);ptStr(cover,'tw-feature-shade');
  ptOutline(cover,m.current,'tw-cover-outline',['tw-line']);
  const crest=ptStr(cover,'tw-badge');ptSvg(crest,'',PT_WHEEL);crest.append(badge);
  if(elo)ptElo(cover,m,opts,'is-cover');
  const line=ptStr(cover,'tw-feature-track'),place=ptStr(line,'tw-feature-country');
  place.append(ptCountry(ptFlag(place,m.current,'tw-flag'),opts.lang));
  ptStr(line,'tw-feature-name',opts.tracks[m.current]||w.unknown);
  ptStr(line,'tw-feature-week',w.week+' '+ptDate(m.start,opts.lang)+' – '+ptDate(m.end,opts.lang));
  return cover;
}
export function ptMeta(card,widget,opts){
  const source=ptRecords.get(card)?.original||card;
  const text=selector=>source.querySelector(selector)?.textContent?.trim()||'';
  const name=text(widget?'.server-name':'.server-directory-name'),access=text('.server-directory-access,.server-admission');
  const serverTrack=text('.server-directory-track-name')||text('.server-widget-session')||text('.server-directory-track-label');
  const fresh=card.classList.contains('is-online')||card.dataset.state==='online';
  const alias=serverTrack.toLowerCase().trim();
  // Read only a currently online, actual card. No track guessed from ID/server name.
  const live=fresh?Object.entries(opts.tracks).find(([key,n])=>
    alias===n.toLowerCase()||alias===key||alias.startsWith(n.toLowerCase()+' ·')||alias.startsWith(key+' ·'))?.[0]:null;
  return {name,access,live,fresh,count:source.querySelector('.server-card-count'),session:text('[data-live-session]')};
}
function ptRestore(card){
  const r=ptRecords.get(card);if(!r)return;
  ptRecords.delete(card);
  if(!r.shell.isConnected)return;
  for(const el of [...card.children])if(el!==r.original)el.remove();
  card.replaceChildren(...r.original.childNodes);
  card.classList.remove('tw-feature','tw-widget');delete card.dataset.stage;
  r.anchor.replaceWith(card);r.shell.remove();
}
function ptWinnerLine(root,m,opts){
  const w=ptWords[opts.lang],line=ptStr(root,'tw-next');
  const photo=ptStr(line,'tw-next-photo');ptPhoto(photo,m.next,opts);
  const copy=ptStr(line,'tw-next-copy');ptStr(copy,'tw-next-kicker',w.nextTrack);
  const name=ptStr(copy,'tw-next-name');ptFlag(name,m.next,'tw-flag');name.append(opts.tracks[m.next]);
  return line;
}
// Two stacked names slide like a slot machine while the big wheel turns.
function ptSlot(root,ring,opts){
  const box=ptStr(root,'tw-slot'),rows=[0,1].map(()=>{const row=ptStr(box,'tw-slot-row');return {row,flag:ptStr(row,'tw-flag'),name:ptStr(row,'tw-slot-name'),code:null};});
  return at=>rows.forEach((r,i)=>{
    const base=Math.floor(at+.5),code=ring[(((base+i)%ring.length)+ring.length)%ring.length];
    if(code!==r.code){r.code=code;r.flag.innerHTML=serverCountryFlag(serverTrackCountry(code))||'';r.name.textContent=opts.tracks[code];}
    r.row.style.transform='translateY('+((i-Math.max(0,(at+.5-base-.75)*4))*100).toFixed(1)+'%)';
  });
}
function ptMountCard(container,card,widget,m,opts){
  const w=ptWords[opts.lang],meta=ptMeta(card,widget,opts),exact=ptStage(m);
  const stage=['lights','spin','lock'].includes(exact)?'draw':exact==='reveal'?'result':exact;
  let r=ptRecords.get(card);
  if(!r){
    const original=document.createElement('span');original.hidden=true;
    original.append(...card.childNodes);card.append(original);
    const anchor=document.createComment('ASG Track Week: original position');card.before(anchor);
    const shell=document.createElement('div');shell.className=widget?'tw-widget-shell':'tw-feature-shell';
    container.prepend(shell);shell.append(card);
    card.classList.add(widget?'tw-widget':'tw-feature');
    const action=ptEl(shell,'a',widget?'tw-widget-strip':'tw-feature-cta');ptHref(action,'roulette',opts);
    r={original,anchor,shell,action,signature:null};ptRecords.set(card,r);
  }
  r.model=m;
  const signature=JSON.stringify([m.current,m.next,stage,m.start,m.end,opts.lang,meta.access,meta.fresh]);
  if(signature!==r.signature){
    for(const el of [...card.children])if(el!==r.original)el.remove();
    r.signature=signature;r.label=r.value=r.note=null;r.shell.dataset.stage=card.dataset.stage=stage;
    const track=opts.tracks[m.current]||w.unknown,ring=ptPool(m,opts),spinning=stage==='draw'&&!opts.reduce;
    if(widget){
      const photo=ptStr(card,'tw-widget-photo');ptPhoto(photo,m.current,opts);
      ptSvg(card,'server-id',PT_WHEEL);
      const name=ptStr(card,'server-name');ptElo(ptStr(name,'tw-widget-kicker',w.week),m,opts,'is-small');ptStr(name,'tw-widget-track',track);
      r.liveCount=ptStr(card,'server-card-count');r.liveText=ptStr(card,'server-widget-session');
      ptStr(card,'server-admission',meta.access);
      const bar=r.action;bar.replaceChildren();bar.setAttribute('aria-label',m.chances?w.openVote:w.open);
      if(stage==='draw'){
        ptStr(bar,'tw-strip-live','LIVE');
        if(spinning){const slot=ptSlot(bar,ring,opts);ptAnimate(bar,()=>r.signature===signature&&slot(ptPosition(r.model,ring,opts.clock()).at));}
        else ptStr(bar,'tw-strip-label',w.live);
      }else if(stage==='result'||stage==='waiting'){
        ptStr(bar,'tw-strip-label',w.next);const won=ptEl(bar,'b','tw-strip-track');ptFlag(won,m.next,'tw-flag');ptStr(won,'',opts.tracks[m.next]);
      }else{r.label=ptStr(bar,'tw-strip-label');r.value=ptEl(bar,'b','tw-strip-value');}
      ptStr(bar,'tw-strip-arrow','›');
    }else{
      ptCover(card,m,opts,w.week,true);
      const body=ptStr(card,'tw-feature-body'),top=ptStr(body,'tw-feature-top'),intro=ptStr(top,'tw-feature-intro');
      ptEl(intro,'strong','',w.tagline);
      const live=ptStr(intro,'tw-feature-live');const dot=ptEl(live,'i','status-dot');dot.hidden=!meta.fresh;r.liveText=ptStr(live,'');
      const side=ptStr(top,'tw-feature-side');r.liveCount=ptStr(side,'server-card-count');ptStr(side,'tw-feature-access',meta.access);
      const box=ptStr(body,'tw-timer');
      if(spinning){
        const drum=ptDrum(box,ring,opts,true),lamps=ptLamps(box);
        ptAnimate(box,()=>{const now=opts.clock(),t=now-r.model.draw;lamps(t);box.classList.toggle('is-lights',t<ptShow.go);drum.turn(ptPosition(r.model,ring,now),t>=ptShow.lock);});
      }else{
        if(stage==='result'||stage==='waiting')ptWinnerLine(box,m,opts);
        const clock=ptStr(box,'tw-timer-clock');r.label=ptStr(clock,'tw-timer-label');r.value=ptEl(clock,'b');r.note=ptEl(clock,'small');
      }
      const facts=ptStr(body,'tw-feature-facts');
      for(const [key,value] of [stage==='result'||stage==='waiting'?[w.draw,w.at]:[w.swapLabel,w.swap]]){const fact=ptStr(facts,'');fact.append(key+' ');ptEl(fact,'b','',value);}
      r.action.textContent=m.chances?w.openVote:w.open;ptStr(r.action,'','›').setAttribute('aria-hidden','true');
    }
  }
  const timer=ptTimer(m,exact,opts);
  if(widget){ptSet(r.label,stage==='week'?w.draw:timer[0]);ptSet(r.value,stage==='week'?w.at:timer[1]);}
  else{ptSet(r.label,timer[0]);ptSet(r.value,timer[1]);ptSet(r.note,timer[2]);}
  ptSet(r.liveText,meta.session||w.current);
  const count=meta.count?.textContent?.trim()||'—';
  if(r.liveCount.dataset.value!==count){
    r.liveCount.dataset.value=count;
    r.liveCount.replaceChildren(...(meta.count?[...meta.count.childNodes].map(n=>n.cloneNode(true)):['—']));
  }
}
export function ptCards(root,m,opts){
  for(const [selector,widget] of [['#v2-servers',true],['#server-directory-grid',false]]){
    const container=root.querySelector(selector),card=container?.querySelector('button[data-server="'+ptFixedKey+'"]');
    if(!card)continue;
    if(!m||opts.view==='roulette'){ptRestore(card);continue;}
    const live=ptMeta(card,widget,opts).live;
    if(!live&&!m.current){ptRestore(card);continue;}
    ptMountCard(container,card,widget,{...m,current:m.current||live},opts);
  }
}

function ptMetric(root,kind,icon,value,label){
  const box=ptEl(root,'div','server-directory-metric server-directory-metric-'+kind);
  ptSvg(box,'server-directory-metric-icon',icon);
  const copy=ptEl(box,'div');const b=ptEl(copy,'b','',value);ptStr(copy,'',label);return b;
}
// ---- Votes. The page only edits a draft: the account service checks the subscription and the limit when it saves.
export let ptDraft={week:null,picks:null,note:'',busy:false};
const ptSum=picks=>Object.values(picks||{}).reduce((a,b)=>a+b,0);
function ptVoteBar(root,m,opts){
  const w=ptWords[opts.lang],bar=ptEl(root,'div','tw-vote'),copy=ptEl(bar,'div','tw-vote-copy'),title=ptEl(copy,'strong'),text=ptStr(copy,'');
  const side=ptEl(bar,'div','tw-vote-side'),pips=ptStr(side,'tw-vote-pips');pips.setAttribute('aria-hidden','true');
  const left=ptStr(side,'tw-vote-left'),undo=ptEl(side,'button','tw-vote-undo',w.voteReset),save=ptEl(side,'button','tw-vote-save',w.voteSave),link=ptEl(side,'a','tw-vote-save');
  undo.type=save.type='button';text.setAttribute('role','status');
  const api={model:m,stage:null,shown:false,editable:false,
    picks:()=>ptDraft.picks||api.model.vote?.picks||{},
    left:()=>(api.model.vote?.limit||0)-ptSum(api.picks()),
    change(code,step){
      const next={...api.picks()};next[code]=(next[code]||0)+step;if(!next[code])delete next[code];
      const saved=api.model.vote.picks||{},same=ptSum(next)===ptSum(saved)&&Object.keys(next).every(k=>next[k]===saved[k]);
      ptDraft={week:api.model.end,picks:same?null:next,note:'',busy:false};opts.repaint();
    },
    update(model,stage){
      api.model=model;const v=model.vote||{state:'guest'};
      if(ptDraft.week!==model.end)ptDraft={week:model.end,picks:null,note:'',busy:false};
      // The organiser's choice has no countdown of votes and no chances to defend.
      const open=stage==='week',state=v.state==='fixed'&&!ptAnnounced(stage)?'fixed':!open?'closed':v.state;
      api.shown=state==='open';api.editable=api.shown&&!ptDraft.busy;bar.dataset.state=state;
      // Closed in the middle of a week means only one thing: the rotation has not changed its first track yet.
      const [head,note]=state==='closed'&&stage==='week'?[w.voteSoon,w.voteSoonNote]:state==='closed'?[w.voteClosed,stage==='teaser'||stage==='lights'||stage==='spin'?w.voteClosedNote:w.voteDone]:
        state==='fixed'?[w.voteFixed,w.voteFixedNote]:state==='loading'?[w.voteLoading,w.voteIntro+'.']:state==='failed'?[w.voteFailed,w.voteFailedNote]:state==='guest'?[w.voteIntro,w.tiers]:state==='free'?[w.voteFree,w.voteIntro+'. '+w.tiers]:
        [w.voteTitle+(v.tier?' · '+v.tier:''),ptDraft.note||(ptDraft.picks?w.voteDraft:'')||w.voteIntro+'. '+w.voteUntil+'.'];
      ptSet(title,head);ptSet(text,note);
      const mine=v.state==='open'&&(state==='open'||ptSum(v.picks)>0),used=ptSum(api.picks());
      pips.hidden=left.hidden=!mine;
      if(mine){
        if(pips.childElementCount!==v.limit){pips.replaceChildren();for(let i=0;i<v.limit;i++)ptEl(pips,'i');}
        [...pips.children].forEach((pip,i)=>pip.classList.toggle('is-used',i<used));
        ptSet(left,w.voteLeft.replace('{n}',v.limit-used).replace('{all}',v.limit));
      }
      const dirty=state==='open'&&!!ptDraft.picks;undo.hidden=!dirty||ptDraft.busy;save.hidden=state!=='open';save.disabled=!dirty||ptDraft.busy;
      ptSet(save,ptDraft.busy?w.voteSaving:w.voteSave);
      link.hidden=state!=='guest'&&state!=='free';
      if(!link.hidden){ptSet(link,state==='guest'?w.voteLogin:w.voteSupport);link.href=state==='guest'?opts.signIn:(opts.lang==='en'?'/en':'')+'/support/';}
    }};
  undo.addEventListener('click',()=>{ptDraft.picks=null;opts.repaint();});
  save.addEventListener('click',async()=>{
    ptDraft.busy=true;opts.repaint();
    try{await opts.saveVotes(ptDraft.picks);ptDraft={week:api.model.end,picks:null,note:w.voteSaved,busy:false};}
    catch(error){
      const text=w.voteErrors[error?.code];
      // A refusal makes the draft useless; after a lost answer the same choice may be sent again.
      ptDraft={...ptDraft,picks:text&&error.code!=='csrf_rejected'?null:ptDraft.picks,note:text||w.voteError,busy:false};
    }
    opts.repaint();
  });
  return api;
}
// The strip under a track photo: its chance now, all votes and, for a subscriber, the buttons.
function ptOdds(chip,code,vote,opts){
  const w=ptWords[opts.lang],strip=ptEl(chip,'div','tw-odds'),meter=ptEl(strip,'i','tw-odds-meter'),value=ptEl(strip,'b'),votes=ptStr(strip,'tw-odds-votes');
  const tools=ptEl(strip,'span','tw-odds-tools'),minus=ptEl(tools,'button','tw-minus'),mine=ptEl(tools,'b'),plus=ptEl(tools,'button','tw-plus');
  for(const [button,step,label] of [[minus,-1,w.voteRemove],[plus,1,w.voteAdd]]){
    button.type='button';button.setAttribute('aria-label',label+opts.tracks[code]);button.addEventListener('click',()=>vote.change(code,step));
  }
  return {update(m,key){
    const chance=m.chances[key],inDraw=chance!==undefined,own=vote.picks()[key]||0,all=m.votes?.[key]||0;
    strip.classList.toggle('is-out',!inDraw);
    ptSet(value,inDraw?ptPercent(chance,opts):'—');
    ptSet(votes,!inDraw?'':all?w.votes(all):m.votesTotal?w.usual.replace('{n}',ptPercent(m.baseChance,opts)):'');
    strip.classList.toggle('is-boosted',inDraw&&all>0);
    meter.style.width=(inDraw?Math.min(100,chance/Math.max(...Object.values(m.chances))*100):0).toFixed(1)+'%';
    // The buttons never disappear or move while the viewer votes: without votes left "+" is only switched off.
    tools.hidden=!inDraw||!vote.shown&&!own;tools.classList.toggle('has-own',own>0);chip.classList.toggle('is-mine',inDraw&&own>0);
    minus.hidden=!own||!vote.shown;minus.disabled=!vote.editable;plus.hidden=!vote.shown;plus.disabled=!vote.editable||vote.left()<=0;mine.hidden=!own;ptSet(mine,String(own));
    mine.title=w.mine.replace('{n}',own);
  }};
}
function ptWinner(root,m,opts){
  const w=ptWords[opts.lang],win=ptEl(root,'div','tw-win'),name=opts.tracks[m.next];
  const photo=ptEl(win,'div','tw-win-photo');ptPhoto(photo,m.next,opts,false);ptEl(win,'div','tw-win-shade');
  ptOutline(win,m.next,'tw-win-outline',['tw-line-base','tw-line','tw-line-car']);
  const copy=ptEl(win,'div','tw-win-copy');ptStr(copy,'tw-win-stamp',m.method==='draw'?w.ready:w[m.method]||w.ready);
  const place=ptStr(copy,'tw-win-country');place.append(ptCountry(ptFlag(place,m.next,'tw-flag'),opts.lang));
  const title=ptEl(copy,'strong','tw-win-name');title.style.setProperty('--len',Math.max(8,name.length));title.setAttribute('aria-label',name);
  let i=0;
  for(const part of name.split(/(?<=[ -])/)){
    const word=ptStr(title,'tw-win-word');word.setAttribute('aria-hidden','true');
    for(const letter of part){const l=ptStr(word,'',letter);l.style.setProperty('--i',i++);}
  }
  const dates=ptStr(copy,'tw-win-dates');
  ptEl(dates,'b','',w.since.replace('{start}',ptDate(m.end,opts.lang)));
  dates.append(' '+w.until.replace('{end}',ptDate(m.end+7*86400000,opts.lang)));
  if(m.chances&&m.method==='draw'){const odds=ptStr(copy,'tw-win-odds',w.pickedWith+' ');ptEl(odds,'b','',ptPercent(m.chances[m.next],opts));if(m.votes?.[m.next])odds.append(' · '+w.votes(m.votes[m.next]));}
  const canvas=ptEl(win,'canvas','tw-confetti');canvas.setAttribute('aria-hidden','true');
  return {win,canvas};
}
function ptCreatePage(page,m,opts){
  const w=ptWords[opts.lang],keys=Object.keys(opts.tracks),ring=ptPool(m,opts),out=new Set(m.excluded||[]);
  const nav=ptEl(page,'nav','tw-crumbs');ptHref(ptEl(nav,'a','',w.servers),'directory',opts);ptStr(nav,'','›').setAttribute('aria-hidden','true');ptStr(nav,'',w.week);
  const head=ptEl(page,'header','server-directory-head'),intro=ptEl(head,'div'),title=ptEl(intro,'h1');
  title.id='tw-title';ptSvg(title,'',PT_WHEEL);title.append(w.week);ptElo(title,m,opts);ptEl(intro,'p','',w.weeks);
  const stats=ptEl(head,'div','server-directory-summary');
  ptMetric(stats,'servers',PT_POOL_ICON,String(ring.length),w.poolCount);
  const cast=m.chances?ptMetric(stats,'votes',PT_VOTE_ICON,String(m.votesTotal),w.cast):null;
  const pilots=m.pilotCount?ptMetric(stats,'drivers',PT_PILOT_ICON,m.pilotCount,w.pilots):null;

  const hero=ptEl(page,'div','tw-hero'),story=ptEl(hero,'article','tw-now');ptCover(story,m,opts,w.current);
  const facts=ptEl(story,'dl','tw-facts');
  // A fact without a published value is left out instead of showing a placeholder.
  for(const [key,value] of [[w.scope,m.serverName||'ASG Racing'],[w.access,m.access],[w.rating,m.elo?w.eloFact:null],[w.weather,m.weather],[w.swapLabel,w.swap]]){
    if(!value)continue;
    const block=ptEl(facts,'div');ptEl(block,'dt','',key);ptEl(block,'dd','',value);
  }
  const aside=ptEl(hero,'aside','tw-countdown'),label=ptStr(aside,'tw-countdown-label'),value=ptEl(aside,'b','tw-countdown-value'),note=ptStr(aside,'tw-countdown-note');
  const plan=ptEl(aside,'ol','tw-steps'),steps=w.steps.map((text,i)=>{const li=ptEl(plan,'li');ptEl(li,'b','',w.hours[i]);ptStr(li,'',text);return li;});

  // The board is below the wheel, so the first screen leads to the votes.
  if(m.chances){const go=ptEl(aside,'button','tw-go-vote',w.goVote);go.type='button';go.addEventListener('click',()=>page.querySelector('.tw-board').scrollIntoView({block:'start',behavior:opts.reduce?'auto':'smooth'}));}

  const stage=ptEl(page,'section','tw-stage'),top=ptEl(stage,'div','tw-stage-head');ptEl(top,'h2','',w.reel);const state=ptStr(top,'tw-stage-state');
  const arena=ptEl(stage,'div','tw-arena'),drum=ptDrum(arena,ring,opts,false,m.chances),kerb=ptStr(arena,'tw-kerb');
  const cover=ptEl(arena,'div','tw-arena-cover');
  const mystery=ptEl(cover,'div','tw-mystery');ptStr(mystery,'tw-mystery-mark','?');ptStr(mystery,'tw-mystery-text',w.mystery);ptStr(mystery,'tw-mystery-time',w.at);
  const clock=ptEl(cover,'b','tw-arena-clock');
  const lamps=ptLamps(arena);ptStr(arena,'tw-flash');
  const winner=m.next?ptWinner(arena,m,opts):null;
  const status=ptEl(stage,'p','tw-live');status.setAttribute('role','status');

  const board=ptEl(page,'section','tw-board'),bh=ptEl(board,'div','tw-stage-head');ptEl(bh,'h2','',(m.chances?w.chances:w.pool)+' · '+keys.length);
  const legend=ptStr(bh,'tw-legend');
  for(const [cls,text] of [['is-current',w.current],...(out.size?[['is-out',w.out]]:[]),['is-win',w.pick]]){const item=ptStr(legend,'');ptEl(item,'i',cls);item.append(text);}
  if(m.chances){const item=ptStr(legend,'tw-legend-base');item.append(w.base+' ');ptEl(item,'b','',ptPercent(m.baseChance,opts));}
  const vote=m.chances?ptVoteBar(board,m,opts):null;
  const pool=ptEl(board,'ul','tw-board-grid'),chips=new Map();
  for(const code of keys){
    const chip=ptEl(pool,'li','tw-chip');ptPhoto(chip,code,opts);ptOutline(chip,code,'tw-chip-outline',['tw-line']);
    const line=ptStr(chip,'tw-chip-label');ptFlag(line,code,'tw-flag');ptStr(line,'tw-chip-name',opts.tracks[code]);
    const tag=ptStr(chip,'tw-chip-tag');
    if(code===m.current){chip.classList.add('is-current');tag.textContent=w.currentShort;}
    else if(out.has(code)){chip.classList.add('is-out');tag.textContent=w.out;}
    else if(m.pool&&!m.pool.includes(code)){chip.classList.add('is-out');tag.textContent=w.off;}
    const odds=m.chances?ptOdds(chip,code,vote,opts):null;
    chips.set(code,{chip,tag,odds});
  }
  ptEl(board,'p','tw-pool-exclusion',w.exclude);

  const columns=ptEl(page,'div','tw-columns'),history=ptEl(columns,'section','tw-history'),rules=ptEl(columns,'section','tw-rules');
  ptEl(history,'h2','',w.history);
  const past=m.history||[];
  let nextRow=null;
  if(past.length){
    const table=ptEl(history,'table'),row=ptEl(ptEl(table,'thead'),'tr');for(const text of m.chances?[w.weekHead,w.trackHead,w.chance]:[w.weekHead,w.trackHead])ptEl(row,'th','',text).scope='col';
    const list=ptEl(table,'tbody'),add=(from,code,tag,cls,chance)=>{
      const tr=ptEl(list,'tr');ptEl(tr,'td','',ptDate(from,opts.lang)+' – '+ptDate(from+7*86400000,opts.lang));
      const td=ptEl(tr,'td');ptFlag(td,code,'tw-flag');td.append(opts.tracks[code]);if(tag)ptStr(td,'tw-tag '+cls,tag);
      if(m.chances)ptEl(tr,'td','tw-history-chance',chance===undefined||chance===null?'—':ptPercent(chance,opts));return tr;
    };
    if(m.next){nextRow=add(m.end,m.next,w.next,'is-next',m.method==='draw'?m.chances?.[m.next]:null);nextRow.hidden=true;}
    past.forEach((item,i)=>add(item.start,item.track,item.start===m.start?w.currentShort:'','',item.chance));
  }else ptEl(history,'p','',w.noHistory);
  ptEl(rules,'h2','',w.rules);const list=ptEl(rules,'ul');
  for(const text of out.size?[...w.ruleList.slice(0,3),w.ruleOut,w.ruleList[3]]:w.ruleList)ptEl(list,'li','',text);

  if(m.chances){ptEl(rules,'h3','',w.chanceHead);const odds=ptEl(rules,'ul');for(const text of w.chanceRules)ptEl(odds,'li','',text);}
  if(m.elo){ptEl(rules,'h3','',w.elo);ptEl(ptEl(rules,'ul'),'li','',w.eloRule);}

  const parts={vote,cast,page,label,value,note,steps,state,stage,arena,cover,clock,winner,status,chips,nextRow,pilots,aside,model:m,shown:null,scan:null};
  parts.step=()=>{
    const now=opts.clock(),model=parts.model,at=ptStage({...model,now}),t=now-model.draw;
    if(at!==parts.shown)ptEnter(parts,at,t,opts);
    if(at==='result'||at==='waiting')return;
    const still=at==='lock'||at==='reveal'?ring.indexOf(model.next):0;
    const pos=opts.reduce?{at:still,speed:0}:ptPosition(model,ring,now),code=drum.turn(pos,at==='lock'||at==='reveal');
    kerb.style.backgroundPositionX=(-pos.at*90%80).toFixed(1)+'px';
    lamps(model.phase==='draw'?t:-1);
    const scan=at==='spin'?code:null;
    if(scan!==parts.scan){chips.get(parts.scan)?.chip.classList.remove('is-scan');chips.get(scan)?.chip.classList.add('is-scan');parts.scan=scan;}
    if(at==='reveal'&&!opts.reduce)ptConfetti(winner.canvas,t-ptShow.reveal-250);
  };
  ptAnimate(stage,parts.step);
  return parts;
}
function ptEnter(parts,at,t,opts){
  const w=ptWords[opts.lang],{page,arena,winner,model}=parts;
  parts.shown=at;page.dataset.stage=at;ptSet(parts.state,w.state[at]||'');
  const active={week:0,teaser:1,pending:2,lights:2,spin:2,lock:2,reveal:3,result:3,waiting:0}[at];
  parts.steps.forEach((li,i)=>li.classList.toggle('is-active',i===active));
  const won=at==='lock'||ptAnnounced(at),chip=parts.chips.get(model.next);
  if(chip){chip.chip.classList.toggle('is-win',won);if(won)chip.tag.textContent=w.pick;}
  if(parts.nextRow)parts.nextRow.hidden=!ptAnnounced(at);
  if(ptAnnounced(at)&&winner){
    // Entrance only for people who are watching; anybody later gets the finished picture.
    const fresh=at==='reveal'&&!opts.reduce;
    winner.win.classList.toggle('is-entering',fresh||at==='result'&&winner.win.classList.contains('is-entering'));
    if(fresh){
      const box=arena.getBoundingClientRect(),tile=parseFloat(arena.style.getPropertyValue('--tile'))||300;
      winner.win.style.setProperty('--cut-x',Math.max(0,(box.width-tile*1.08)/2).toFixed(0)+'px');
      winner.win.style.setProperty('--cut-y',Math.max(0,(box.height-tile*.62*1.08)/2).toFixed(0)+'px');
      winner.win.style.setProperty('--late',-(t-ptShow.reveal)+'ms');
    }
    winner.win.classList.add('is-shown');
    ptSet(parts.status,w.nextTrack+': '+opts.tracks[model.next]);
  }
}
export function ptPage(baseView,m,opts){
  if(!baseView)return;
  let page=baseView.querySelector(':scope > .tw-page');
  if(!m){
    page?.remove();
    for(const el of baseView.querySelectorAll(':scope > [data-tw-base-hidden]')){el.hidden=false;delete el.dataset.twBaseHidden;}
    let note=baseView.querySelector(':scope > .tw-fallback-note');
    if(!note){note=ptEl(baseView,'p','tw-fallback-note',ptWords[opts.lang].none);note.setAttribute('role','status');}
    return;
  }
  baseView.querySelector(':scope > .tw-fallback-note')?.remove();
  for(const el of baseView.children)if(el!==page&&!el.hidden){el.hidden=true;el.dataset.twBaseHidden='1';}
  // The show and its result share one page, so the reveal is never cut by a rebuild.
  const group=m.next&&['pending','draw','result'].includes(m.phase)?'show':m.phase;
  const signature=JSON.stringify([group,m.current,m.next,m.draw,m.end,m.access,m.excluded,m.pool,m.method,m.history,!!m.chances,m.elo,opts.lang]);
  if(!page||page.dataset.signature!==signature){
    page?.remove();page=ptEl(baseView,'section','server-directory tw-page');
    page.setAttribute('aria-labelledby','tw-title');page.dataset.signature=signature;
    page._parts=ptCreatePage(page,m,opts);
  }
  const parts=page._parts,stage=ptStage(m),timer=ptTimer(m,stage,opts);
  parts.model=m;if(parts.shown!==stage)parts.step();
  ptSet(parts.label,timer[0]);ptSet(parts.value,timer[1]);ptSet(parts.note,timer[2]);
  if(stage==='teaser'){
    ptSet(parts.clock,timer[1]);
    const last=m.draw-m.now<=10000;parts.clock.classList.toggle('is-last',last);
    if(last&&parts.beat!==timer[1]&&!opts.reduce){parts.beat=timer[1];parts.clock.animate([{transform:'scale(1.35)',opacity:.55},{transform:'scale(1)',opacity:1}],{duration:420,easing:'cubic-bezier(.2,.8,.3,1)'});}
  }
  if(parts.vote){ptSet(parts.cast,String(m.votesTotal));parts.vote.update(m,stage);for(const [code,c] of parts.chips)c.odds.update(m,code);}
  if(parts.pilots&&m.pilotCount)ptSet(parts.pilots,m.pilotCount);
  ptWake();
}
