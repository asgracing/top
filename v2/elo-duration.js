// Elo coefficient of an Hourly or Endurance race by planned duration (owner decision O-79).
// The official value is calculated by V3: SportPoints.EloMultiplier in ASG.Domain. Change both together.
const steps=[60,120,180,240,360,480,720,1440];

/** Null for races without a coefficient of their own: championship stages and events of an unknown length. */
export function eloMultiplier(event) {
  const type=String(event?.event_type||'').toLowerCase();
  if(event?.competition_mode==='championship'||type.includes('championship'))return null;
  if(!['hourly','endurance'].includes(event?.race_format)&&!/hourly|endurance|mono/.test(type))return null;
  const minutes=Number(event.session?.race_duration_minutes??event.race_duration_minutes);
  return Number.isFinite(minutes)&&minutes>=1?byMinutes(minutes):null;
}
export function byMinutes(minutes) {
  return Math.round(Math.max(1,1.5+.25*Math.log2(minutes/60))*100)/100;
}
export function eloText(value,lang='ru') {
  const number=String(value);
  return `×${lang==='ru'?number.replace('.',','):number}`;
}
export function eloHint(lang='ru') {
  return lang==='ru'
    ?'Коэффициент Elo за длину гонки: прибавка умножается, потеря делится на него'
    :'Elo coefficient for the race length: gains are multiplied by it, losses are divided';
}

/** The scale of the Hourly page. The column of the next race is marked when its length is on the scale. */
export function eloDurationPanel(event,lang='ru') {
  const tx=(ru,en)=>lang==='ru'?ru:en;
  const current=eloMultiplier(event)===null?null:Number(event.session?.race_duration_minutes??event.race_duration_minutes);
  const top=byMinutes(steps.at(-1));
  const columns=steps.map(minutes=>{
    const value=byMinutes(minutes),next=minutes===current;
    return `<li class="elo-step${next?' is-next':''}"${next?' aria-current="true"':''}><b>${eloText(value,lang)}</b><i style="--elo-share:${Math.round(value/top*100)}%" aria-hidden="true"></i><span>${minutes/60} ${tx('ч','h')}</span>${next?`<small>${tx('ближайшая','next race')}</small>`:''}</li>`;
  }).join('');
  return `<section class="panel page-panel elo-duration" aria-labelledby="elo-duration-title"><div class="panel-head"><h2 id="elo-duration-title">${tx('Elo за длину гонки','Elo for race length')}</h2></div><div class="elo-duration-body"><ol class="elo-steps">${columns}</ol><div class="elo-duration-copy"><p>${tx('Чем длиннее гонка, тем больше Elo за хороший результат и меньше потеря за плохой. Каждое удвоение времени добавляет 0,25.','The longer the race, the more Elo a good result gives and the less a bad one costs. Each doubling of the time adds 0.25.')}</p><p>${tx('Пример для ×1,75: +40 станет +70, −35 станет −20.','Example for ×1.75: +40 becomes +70, −35 becomes −20.')}</p><p class="page-help">${tx('Первые три калибровочные гонки, бонус за обгоны и этапы чемпионата считаются без коэффициента.','The first three calibration races, the overtake bonus and championship rounds have no coefficient.')}</p></div></div></section>`;
}
