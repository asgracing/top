import {tr} from '../../ui/format.js';

// Scenario frequency, not a calibrated ACC forecast. Each simulated weekend
// carries its wet/dry state across session boundaries in game time.
export function forecastInput(e){
  if(!e?.weather)return null
  const w=e.weather,s=e.session||{}
  const valid=n=>Number.isFinite(n)&&n>=0&&n<=1
  const rain=w.rain_level,cloud=w.cloud_level,change=w.weather_randomness
  const sessions=[
    ['P',s.practice_duration_minutes??e.practice_duration_minutes,s.practice_time_multiplier??s.time_multiplier],
    ['Q',s.qualifying_duration_minutes,s.time_multiplier],
    ['R',s.race_duration_minutes??e.race_duration_minutes,s.time_multiplier]
  ].filter(x=>x[1]>0)
  if(!valid(rain)||!valid(cloud)||!Number.isFinite(change)||change<0||!sessions.length||
     !sessions.every(([,mins,m])=>Number.isFinite(mins)&&Number.isFinite(m)&&m>=0)){
    return null
  }
  return [rain,cloud,change,sessions]
}

/** The line that opens the forecast of an event. */
export function weatherLink(e){
  if(!e?.weather)return ''
  const input=forecastInput(e)
  if(!input){
    return '<small>'+tr('Для симуляции не хватает настроек погоды или сессий.','Missing weather or session settings.')+'</small>'
  }
  const risk=raceRisk(input)
  const summary=risk==null?'':' · '+tr('Шанс дождя в гонке ','Race rain chance ')+forecastPercent(risk)
  const data=encodeURIComponent(JSON.stringify(input))
  return `<details class="weather-forecast" data-forecast="${data}">
    <summary style="cursor:pointer;color:#84d6ff;padding:12px 0;font-weight:700">${tr('Прогноз погоды','Weather forecast')}${summary}</summary>
    <div class="wx-body"></div>
  </details>`
}

// Keep every run so browsing the examples never changes the forecast.
export function simulateWeather([rain,cloud,change,sessions],riskOnly=false){
  let seed=17041
  const rounds=1000
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const fraction=rain===0?0:change===0?1:rain
  const results=sessions.map(([code,mins,scale])=>{
    const size=Math.min(24,Math.ceil(mins/5))
    const refresh=1-Math.exp(-(mins*scale/size)*change/(120*(1+cloud)))
    return {code,mins,scale,refresh,wetRuns:0,counts:Array(size).fill(0),runs:[],wetMinutes:[]}
  })
  // Each run continues from practice through qualifying and the race.
  for(let i=0;i<rounds;i++){
    let wet=rand()<fraction
    for(const session of results){
      const {counts,refresh,mins}=session
      let steps=0
      let run=''
      for(let k=0;k<counts.length;k++){
        if(rand()<refresh)wet=rand()<fraction
        if(!riskOnly)run+=wet?'1':'0'
        if(wet){
          if(!riskOnly)counts[k]++
          steps++
        }
      }
      if(steps)session.wetRuns++
      if(riskOnly)continue
      session.runs.push(run)
      if(steps)session.wetMinutes.push(steps*mins/counts.length)
    }
  }
  // Conditional median of total wet time, including separate showers.
  for(const session of results){
    session.risk=session.wetRuns/rounds
    if(riskOnly)continue
    const times=session.wetMinutes.sort((a,b)=>a-b)
    const mid=Math.floor(times.length/2)
    session.median=times.length?(times[mid]+times[Math.floor((times.length-1)/2)])/2:0
  }
  return results
}

// Visual bands describe the probability of any rain, not its intensity.
export function forecastBand(risk,cloud){
  if(risk>=0.70)return 'heavy-rain'
  if(risk>=0.25)return 'light-rain'
  return cloud>=0.65?'overcast':'dry'
}

// One deterministic forecast per distinct input, even after calendar rerenders.
const raceScenes=new Map()
export function raceRisk(input){
  const key=JSON.stringify(input)
  if(!raceScenes.has(key)){
    const race=simulateWeather(input,true).find(s=>s.code==='R')
    if(raceScenes.size>=128)raceScenes.clear()
    raceScenes.set(key,race?.risk??null)
  }
  return raceScenes.get(key)
}

/** The picture of the track follows the chance of rain in the race. */
export const weatherScene=event=>{
  const input=forecastInput(event)
  const risk=input&&raceRisk(input)
  return risk==null?null:forecastBand(risk,input[1])
}

function forecastPercent(n){
  return (100*n).toFixed(1).replace(/\.0$/,'').replace('.',tr(',','.'))+'%'
}

function weatherIcon(risk,cloud){
  const band=forecastBand(risk,cloud)
  const sun=band==='dry'||(band==='light-rain'&&cloud<0.65)
  const cover=cloud>0.1||band!=='dry'
  return `<svg aria-hidden="true" width="56" height="48" viewBox="0 0 64 54" fill="none" stroke-linecap="round">
    ${sun?`<g transform="translate(${cover?'23 20':'32 26'})" stroke="#ffcb60" stroke-width="2.6">
      <circle r="9" fill="#ffc14a"/><path d="M0-14v-4 M0 14v4 M14 0h4 M-14 0h-4 M10-10l3-3 M-10 10l-3 3 M10 10l3 3 M-10-10l-3-3"/></g>`:''}
    ${cover?`<path fill="#c9dff1" d="M18 38a9 9 0 1 1 3-17 14 14 0 0 1 27 2 7.6 7.6 0 1 1 1 15Z"/>
      <path fill="#eff8ff" d="M18 38a9 9 0 0 1 0-18 11 11 0 0 1 20 6 6 6 0 0 1 0 12Z"/>`:''}
    ${band.endsWith('-rain')?`<path stroke="#66c5ff" stroke-width="3.2" d="M26 43l-3 6 M37 43l-3 6 M48 43l-3 6 ${band==='heavy-rain'?'M20 42l-3 6 M31 44l-3 6 M42 44l-3 6 M53 42l-3 6':''}"/>`:''}
  </svg>`
}

function renderForecast(panel){
  const input=JSON.parse(decodeURIComponent(panel.dataset.forecast))
  const [rain,cloud]=input
  const sessions=simulateWeather(input)
  const names={P:tr('Практика','Practice'),Q:tr('Квалификация','Qualifying'),R:tr('Гонка','Race')}
  const minute=tr('мин','min')
  const pct=forecastPercent
  const body=panel.querySelector('.wx-body')
  body.innerHTML=`<div class="wx-tabs" role="group" aria-label="${tr('Сессия и вероятность дождя','Session and rain chance')}">
    ${sessions.map(s=>`<button type="button">${names[s.code]} <span>${pct(s.risk)}</span></button>`).join('')}
  </div><div class="wx-view" aria-live="polite"></div>`
  const buttons=body.querySelectorAll('.wx-tabs button')
  const view=body.querySelector('.wx-view')
  let example=0

  // Group consecutive intervals, preserving gaps between showers.
  function showExample(session){
    const run=session.runs[example]
    const time=k=>Math.round(k*session.mins/run.length)
    const ranges=Array.from(run.matchAll(/1+/g),m=>time(m.index)+'–'+time(m.index+m[0].length))
    const text=ranges.length?tr('Дождь','Rain')+' · '+ranges.join(', ')+' '+minute:tr('Вся сессия без дождя','No rain throughout')
    view.querySelector('.wx-run').textContent='#'+(example+1)+' · '+text
  }

  function select(session){
    const {code,mins,scale,risk,counts,median,runs}=session
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(sessions[i]===session)))
    const duration=Math.round(median*10)/10
    const detail=risk===0?tr('Во всех сценариях без дождя','No rain in any simulation'):
      median===mins&&session.wetMinutes.every(n=>n===mins)?(risk===1?tr('Дождь всю сессию во всех сценариях','Rain throughout every simulation'):tr('Если дождь идёт, то всю сессию','When it rains, it lasts the whole session')):
      tr('Если пойдёт дождь — около ','If it rains, about ')+String(duration).replace('.',tr(',','.'))+' '+minute+tr(' в сумме',' in total')
    // Sample actual model intervals without inventing intermediate observations.
    const last=counts.length-1
    const points=last===0?[[0,tr('Вся сессия','Full session')]]:[[0,tr('Старт','Start')],[last,tr('Финиш','Finish')]]
    if(last>1)points.splice(1,0,[Math.floor(counts.length/2),tr('Середина','Midpoint')])
    const time=k=>Math.round(k*mins/counts.length)
    const interval=k=>time(k)+'–'+time(k+1)+' '+minute
    const cards=points.map(([k,label])=>{
      const chance=counts[k]/runs.length
      return `<div class="wx-time">${label}${weatherIcon(chance,cloud)}<b>${pct(chance)}</b><span class="wx-info">${interval(k)}</span></div>`
    }).join('')
    view.innerHTML=`<div class="wx-main"><div>
      <div>${names[code]} · ${mins} ${minute} · ×${scale}</div>
      <div class="wx-risk">${weatherIcon(risk,cloud)}<div><strong>${pct(risk)}</strong><div>${tr('Шанс дождя за сессию','Chance of rain during session')}</div></div></div>
      <div class="wx-info">${detail}</div></div>
      <div class="wx-times" role="group" aria-label="${tr('Вероятность дождя по времени','Rain chance by time')}">${cards}</div>
    </div><div class="wx-foot">
      ${tr('Оценка ASG по 1 000 симуляций. В ACC погода может отличаться.','ASG estimate from 1,000 simulations. Weather in ACC may differ.')}
      ${counts.length>3?`<details><summary>${tr('Вероятность дождя по минутам','Rain chance by interval')}</summary>
        <div class="wx-all">${counts.map((n,k)=>`<span>${interval(k)} <b>${pct(n/runs.length)}</b></span>`).join('')}</div>
      </details>`:''}
      <details><summary>${tr('Пример сценария','Example scenario')}</summary>
        <div class="wx-example"><span class="wx-run"></span>
        ${runs.some(run=>run!==runs[0])?`<button type="button" class="button secondary" data-new-sim>${tr('Другой пример','Another example')}</button>`:''}</div>
      </details>
      <details><summary>${tr('Как читать прогноз','Reading the forecast')}</summary>
      ${tr('Фон трассы отражает шанс дождя за гонку. От 25% показан лёгкий дождь, от 70% — сильный. Это шкала риска, а не прогноз интенсивности. ','Track art reflects the chance of rain during the race. Light rain starts at 25%, heavy rain at 70%. These are risk bands, not predicted intensity. ')}
      ${tr('Параметр «Дождь» ','Rain setting ')}${pct(rain)}${tr(' в настройках сервера — исходное значение для модели. Шанс за сессию показывает, в скольких сценариях дождь шёл хотя бы раз. Для каждого интервала указан шанс дождя только в эти минуты. Длительность — медиана суммарного времени с дождём среди сценариев с осадками.',' is an input. Session chance counts runs with rain at least once. Each interval shows the chance during those minutes only. Duration is the median total time with rain among rainy runs.')}
      </details></div>`
    showExample(session)
    const next=view.querySelector('[data-new-sim]')
    if(next)next.onclick=()=>{
      example=(example+1)%runs.length
      showExample(session)
    }
  }
  buttons.forEach((button,i)=>button.onclick=()=>select(sessions[i]))
  select(sessions.find(s=>s.code==='R')||sessions[0])
}
/** Draws a forecast when its line is opened. */
export const watchForecasts=()=>document.addEventListener('toggle',event=>{
  const panel=event.target
  if(panel.open&&panel.matches?.('[data-forecast]')&&!panel.querySelector('.wx-tabs')){
    renderForecast(panel)
  }
},true)
