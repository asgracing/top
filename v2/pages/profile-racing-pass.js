import {eloClass,pilotRank,rankAttributes,unknownRankAttributes} from '../../src/ui/elo-rank.js';
export const ACCENTS=['#ff6349','#eec979','#4fd8e9','#b18aff','#ff78d3','#b5ef70'];
const ACCENT_LABELS=[['Красный','Red'],['Золотой','Gold'],['Бирюзовый','Cyan'],['Фиолетовый','Purple'],['Розовый','Pink'],['Салатовый','Lime']];

export function passSettings(settings) {
  return {
    pass_style:['carbon','holographic','classic'].includes(settings?.pass_style)?settings.pass_style:'carbon',
    // Without the pilot's own choice the card takes the colour of the ELO rank (--rank-tone).
    pass_accent:ACCENTS.includes(settings?.pass_accent)?settings.pass_accent:null,
    pass_motto:typeof settings?.pass_motto==='string'?settings.pass_motto.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,48):'RACE. LEARN. REPEAT.',
    pass_visible:settings?.pass_visible ?? settings?.pass_style!=='hidden',
  };
}

export function passProfile(profile,root) {
  const team=profile.team;
  const displayedTeam=root.querySelector('.profile-affiliations > span:last-child a')?.textContent.trim();
  return {...profile,
    avatar:root.querySelector('.profile-portrait img')?.src,
    teamName:displayedTeam || (typeof team==='string'?team:team?.name ?? team?.display_name ?? ''),
  };
}

const escape=value=>String(value??'—').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const read=(profile,key)=>profile[key] ?? profile.summary?.[key] ?? '—';
const profileUrl=profile=>new URL('/driver/?id='+encodeURIComponent(profile.public_id),location.origin).href;
const score=value=>Number.isFinite(value)?String(value):'—';
const initials=profile=>String(profile.driver??'ASG').split(/\s+/).slice(0,2).map(word=>word[0]).join('');

function ratings(profile) {
  const elo=read(profile,'elo'), sr=read(profile,'safety_rating');
  const rank=Number.isFinite(elo)?pilotRank(elo,{pilot:profile.public_id}):null;
  const safety=sr>=5?'A':sr>=2.5?'B':'C';
  return [
    ['ELO',score(elo),rank?.name||'','pass-elo '+eloClass(elo),rank?rankAttributes(rank):unknownRankAttributes],
    ['SR',Number.isFinite(sr)?sr.toFixed(2):'—',Number.isFinite(sr)?safety:'','sr-'+safety.toLowerCase(),''],
  ];
}
// The card takes the colour of the rank unless the pilot has chosen another one.
const rankTone=profile=>{
  const elo=read(profile,'elo');
  return Number.isFinite(elo)?`--rank-tone:${pilotRank(elo,{pilot:profile.public_id}).tone};`:'';
};
const totals=(profile,text)=>[
  [text('Гонки','Races'),read(profile,'races')],[text('Победы','Wins'),read(profile,'wins')],
  [text('Подиумы','Podiums'),read(profile,'podiums')],[text('Очки','Points'),read(profile,'points')],
];

// The whole card is one button. It lies under the profile link, so the link still opens.
const flipButton=(side,text)=>`<button class="pass-flip" type="button" aria-pressed="${side==='back'}" aria-label="${text('Перевернуть карточку пилота','Turn the driver card over')}"></button>`;

export function passCard({profile,settings,side,text,large=false,flip=false}) {
  const top=title=>`<div class="pass-top"><b>ASG <i>RACING</i></b><span>${title}</span></div>`;
  const avatar=profile.avatar?`<img src="${escape(profile.avatar)}" alt="">`:`<span class="pass-avatar" aria-hidden="true">${escape(initials(profile))}</span>`;
  const raceNumber='#'+(profile.race_number??'—');
  return `<div class="racing-pass${large?' pass-large':''}" data-card-style="${settings.pass_style}" style="${rankTone(profile)}${settings.pass_accent?`--pass-accent:${settings.pass_accent}`:''}">
    <div class="pass-front"${side==='front'?'':' hidden'}>
      ${top('RACING PASS')}<div class="pass-identity">${avatar}<div><strong>${escape(profile.driver)}</strong><small>${escape(profile.teamName)}</small></div><b class="pass-number">${escape(raceNumber)}</b></div>
      <div class="pass-ratings">${ratings(profile).map(([label,value,category,css,colours])=>`<div class="pass-rating ${css}"${colours}><span>${label}</span><b>${value}</b><span class="pass-rating-class">${category}</span></div>`).join('')}</div>
      <div class="pass-bottom"><span>${escape(settings.pass_motto)}</span><b>ASGRACING.RU</b></div>
    </div>
    <div class="pass-back"${side==='back'?'':' hidden'}>
      ${top(text('РЕЗУЛЬТАТЫ','RESULTS'))}<strong class="pass-back-name">${escape(profile.driver)} <small>${escape(raceNumber)}</small></strong>
      <dl class="pass-record">${totals(profile,text).map(([label,value])=>`<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>
      <div class="pass-bottom"><a href="${escape(profileUrl(profile))}">${text('Публичный профиль','Public profile')} ↗</a><b>ASGRACING.RU</b></div>
    </div>${flip?flipButton(side,text):''}</div>`;
}

const sideButton=(face,side,text)=>`<button class="button" type="button" data-pass-side="${face}" aria-pressed="${side===face}">${
  face==='front'?text('Лицевая сторона','Front side'):text('Оборотная сторона','Back side')} ↻</button>`;

export function passMarkup({profile,settings,owner,advanced,mottoReview,text}) {
  if(!owner){
    if(!settings.pass_visible)return `<p class="page-empty">${text('Карточка пилота скрыта.','The driver card is hidden.')}</p>`;
    return `<h3>${text('Карточка пилота','Driver card')}</h3><div class="studio-public-passes">${['front','back'].map(face=>passCard({profile,settings,side:face,text,large:true})).join('')}</div>`;
  }
  const styles={carbon:text('Карбон','Carbon'),holographic:text('Голографический','Holographic'),classic:text('Гоночная классика','Racing classic')};
  if(!advanced)styles.hidden=text('Скрыть из профиля','Hide from profile');
  return `<header class="studio-pass-editor-head"><h3>${text('Карточка пилота','Driver card')}</h3>
    <p>${text('Имя, номер и результаты берутся из профиля. Оформление выбираешь ты.','Your name, number and results come from your profile. You choose the design.')}</p></header>
    <div class="studio-card-pair" data-pass-preview>${['front','back'].map(face=>`<figure>${passCard({profile,settings,side:face,text,large:true})}
      <figcaption><span>${face==='front'?text('Лицевая сторона','Front side'):text('Оборотная сторона','Back side')}</span>
        <button class="button" type="button" data-export-pass="${face}">${text('Скачать PNG','Download PNG')} ↓</button></figcaption></figure>`).join('')}</div>
    <div class="studio-card-controls"><label>${text('Материал','Material')}
    <select id="pass-style">${Object.entries(styles).map(([id,label])=>`<option value="${id}"${id===(advanced||settings.pass_visible?settings.pass_style:'hidden')?' selected':''}>${label}</option>`).join('')}</select></label>
    ${advanced?`<fieldset class="studio-colors"><legend>${text('Цвет акцента','Accent colour')}</legend>
    <input type="radio" name="pass-accent" aria-label="${text('По рангу ELO','By ELO rank')}" title="${text('По рангу ELO','By ELO rank')}" value="" class="studio-rank-colour"${settings.pass_accent?'':' checked'}>
    ${ACCENTS.map((color,index)=>`<input type="radio" name="pass-accent" aria-label="${text(...ACCENT_LABELS[index])}" value="${color}" style="--swatch:${color}"${color===settings.pass_accent?' checked':''}>`).join('')}</fieldset>
    <label class="studio-motto"><span>${text('Гоночная фраза','Racing motto')} <small data-motto-length>${settings.pass_motto.length} / 48</small></span>
      <input id="pass-motto" type="text" maxLength="48" value="${escape(settings.pass_motto)}" aria-describedby="pass-motto-help">
      <small id="pass-motto-help" class="motto-state" data-state="${escape(mottoReview?.status??'')}">${mottoState(mottoReview,text)}</small></label>
    <label class="studio-checkbox"><input id="pass-visible" type="checkbox"${settings.pass_visible?' checked':''}>${text('Показывать в профиле','Show on profile')}</label>`:''}
    <button class="button primary studio-save-pass" type="button" data-save-pass>${text('Сохранить карточку','Save card')}</button></div>`;
}

function mottoState(review,text) {
  if(review?.status==='pending')return text('На проверке у модератора. Пока все видят прежнюю фразу.','Waiting for a moderator. Everyone sees the previous motto for now.');
  if(review?.status==='rejected')return text(`Фраза «${escape(review.motto)}» отклонена. Напиши другую.`,`“${escape(review.motto)}” was rejected. Please write another one.`);
  return text('Проверяется при сохранении. Спорную фразу сначала посмотрит модератор.','Checked when you save. A moderator reviews doubtful ones first.');
}

const mounted=new WeakMap();
export function mountSidebarPass({root,profile,appearance,owner,text}) {
  const sidebar=root.querySelector('.profile-sidebar');
  if(!sidebar || !profile)return;
  const settings=passSettings(appearance?.effect);
  let panel=sidebar.querySelector('.studio-pass-panel');
  if(!['pro','admin'].includes(appearance?.tier) || !settings.pass_visible){panel?.remove();return;}
  const key=JSON.stringify([profile.public_id,profile.avatar,profile.teamName,owner,settings]);
  if(panel && mounted.get(panel)===key)return;
  if(!panel){
    panel=root.ownerDocument.createElement('section');
    panel.className='panel studio-pass-panel';
    sidebar.prepend(panel);
  }
  mounted.set(panel,key);
  let side='front';
  const render=()=>{
    panel.innerHTML=`<div class="panel-head"><h2>${text('Карточка пилота','Driver card')}</h2><span>${appearance.tier==='admin'?'ADMIN':'PRO'}</span></div>
      ${passCard({profile,settings,side,text,flip:true})}<div class="studio-pass-actions">${sideButton(side==='front'?'back':'front',side,text)}
      ${owner?`<a class="button" href="?id=${encodeURIComponent(profile.public_id)}&amp;profileTab=paddock&amp;paddock=pass">${text('Настроить','Edit')} ↗</a>`:''}</div>`;
  };
  side=root.dataset.passSide==='back' || new URLSearchParams(location.search).get('passSide')==='back'?'back':'front';
  // Sides are switched in place: the clicked control keeps the focus and the rank colours stay painted.
  panel.onclick=event=>{
    if(!event.target.closest('.pass-flip,button[data-pass-side]'))return;
    side=side==='front'?'back':'front';
    root.dataset.passSide=side;
    const card=panel.querySelector('.racing-pass');
    card.querySelector('.pass-front').hidden=side!=='front';
    card.querySelector('.pass-back').hidden=side!=='back';
    card.querySelector('.pass-flip').setAttribute('aria-pressed',String(side==='back'));
    card.classList.remove('is-turning');
    void card.offsetWidth; // restarts the short turn animation
    card.classList.add('is-turning');
    panel.querySelector('[data-pass-side]').outerHTML=sideButton(side==='front'?'back':'front',side,text);
    if(event.target.closest('button[data-pass-side]'))panel.querySelector('[data-pass-side]').focus({preventScroll:true});
  };
  render();
}

async function avatarImage(url) {
  if(!url)return null;
  const image=new Image();
  image.crossOrigin='anonymous';
  image.src=url;
  try{await image.decode();return image;}catch{return null;}
}

export async function exportPass({profile,settings,side,text,download,preview}) {
  const canvas=document.createElement('canvas');
  canvas.width=1200;canvas.height=756;
  const c=canvas.getContext('2d');
  const card=preview?.querySelector('.racing-pass');
  const accent=settings.pass_accent||(card&&getComputedStyle(card).getPropertyValue('--pass-accent').trim())||'#c5d0df';
  const gradient=c.createLinearGradient(0,0,1200,756);
  gradient.addColorStop(0,settings.pass_style==='classic'?'#262222':'#1a2438');
  gradient.addColorStop(.54,settings.pass_style==='holographic'?'#302844':'#142032');
  gradient.addColorStop(1,settings.pass_style==='holographic'?'#10383b':'#090f18');
  c.fillStyle=gradient;c.fillRect(0,0,1200,756);
  if(settings.pass_style==='classic'){
    c.strokeStyle='#ffffff0b';
    for(let x=-756;x<1200;x+=14){c.beginPath();c.moveTo(x,0);c.lineTo(x+756,756);c.stroke();}
  }
  c.strokeStyle=accent;c.lineWidth=2;c.strokeRect(23,23,1154,710);
  const write=(value,x,y,size,color='#ecf2fb',weight=600,width=1080)=>{
    let fontSize=size;
    c.font=`${weight} ${fontSize}px Arial`;
    while(c.measureText(String(value)).width>width && fontSize>15)c.font=`${weight} ${--fontSize}px Arial`;
    c.fillStyle=color;c.fillText(String(value),x,y,width);
  };
  const plate=(x,y,w,h,border)=>{
    c.beginPath();c.roundRect(x,y,w,h,12);c.fillStyle='#0b1420cc';c.fill();c.strokeStyle=border;c.stroke();
  };
  const rule=y=>{c.strokeStyle='#ffffff30';c.beginPath();c.moveTo(52,y);c.lineTo(1148,y);c.stroke();};
  write('ASG RACING',52,82,34,'#fff',900);
  write(side==='front'?'RACING PASS':text('РЕЗУЛЬТАТЫ','RESULTS'),900,79,21,'#c5d0df',700,240);
  rule(107);
  const number='#'+(profile.race_number??'—');
  if(side==='front'){
    const img=await avatarImage(profile.avatar);
    if(img){c.save();c.beginPath();c.roundRect(55,160,196,196,15);c.clip();c.drawImage(img,55,160,196,196);c.restore();}
    else{plate(55,160,196,196,accent);write(initials(profile),98,282,57,accent,750);}
    write(profile.driver,285,240,52,'#fff',800,640);
    write(profile.teamName,285,292,25,'#bac8dc',500,640);
    write(number,940,241,66,'#e5ebf4',850,204);
    ratings(profile).forEach(([title,value,label,css],i)=>{
      const x=55+i*557;
      const ratingEl=preview?.querySelector('.'+css.split(' ')[0]);
      const color=ratingEl?getComputedStyle(ratingEl).getPropertyValue('--rating-color').trim()||'#c5d0df':'#c5d0df';
      plate(x,406,534,172,color);
      write(title,x+28,451,24,'#bdc9d9',650);
      write(value,x+27,539,65,color,800,340);
      // The name of a rank is long, so it stands above the number and not beside it.
      if(i===0)write(label,x+100,451,26,color,750,400);
      else write(label,x+424,538,32,color,750,78);
    });
    write(settings.pass_motto,55,632,25,'#e5ebf4',600,1050);
  }else{
    write(profile.driver,55,177,34,'#fff',800,860);
    write(number,960,177,34,'#e5ebf4',800,180);
    totals(profile,text).forEach(([name,value],i)=>{
      const x=55+i%2*557,y=215+Math.floor(i/2)*155;
      plate(x,y,534,133,'#ffffff28');write(name,x+22,y+43,24,'#bccbdd');write(value,x+22,y+106,57,'#fff',800);
    });
    write(text('Публичный профиль','Public profile'),55,566,23,'#d9e7f6');
    write(profileUrl(profile),55,613,23,'#bccbdd');
  }
  rule(670);
  write('ASG / SIM RACING COMMUNITY',55,708,18,'#a9bbce',500);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob)throw new Error('pass_export');
  download(blob,`ASG-${profile.public_id}-pass-${side}.png`);
}
