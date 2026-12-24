;(()=>{
 const en=document.documentElement.lang==='en'
 const text=(ru,eng)=>en?eng:ru
 const style=document.createElement('style')
 style.textContent=`
 dialog:has(table.lapProtocol){width:min(1550px,97vw)!important;max-width:97vw!important}
 dialog table.lapProtocol :is(th,td):not([colspan]){padding-inline:6px!important}
 dialog table.lapProtocol :is(th,td):nth-child(-n+3):not([colspan]){padding-inline:3px!important;width:1%;white-space:nowrap}
 dialog table.lapProtocol button.l37{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;width:28px;height:28px;min-width:28px;padding:0;margin:0 0 0 3px;border-radius:5px}
 .site-intro button.openG{margin:0 10px 0 auto;white-space:nowrap;border-radius:4px}
 .tgNews{display:inline-flex;gap:7px;align-items:center;margin-left:auto;font-size:13px;color:#edf6ff;text-decoration:none}
.tgNews b{font:bold 10px system-ui;letter-spacing:.05em;background:#ed2338;color:white;padding:3px 6px;border-radius:3px}
.tgNews:hover{color:#74efd2}
.membership-center .panel-head [data-membership-details]{margin-left:12px!important}
 .project-summary .project-donations{position:relative}.project-donations>.tgDonations{position:absolute;top:0;right:0;padding:0;background:none;border:0;height:16px;z-index:1}.membership-center .membership-pass-stage{margin-top:12px!important}.tgDonations{display:inline-flex!important;visibility:visible!important;opacity:1!important;align-items:center;margin-left:auto;color:#90e6d1!important;white-space:nowrap;font-size:11px!important;min-width:max-content;cursor:pointer}
#telemetry.tgFeature{scroll-margin-top:12px;padding-block:34px!important}
#telemetry .section-intro>p{max-width:530px!important}
#telemetry .tgCards article h3{margin-bottom:10px!important}
.tgCards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:20px 0}
.tgCards article{border:1px solid #415261;border-top:3px solid var(--accent);background:linear-gradient(150deg,#18232f,#10161f);border-radius:7px;overflow:hidden;display:flex;flex-direction:column}
.tgCards button{position:relative;cursor:zoom-in;border:none;width:100%;display:block;padding:0;background:#0a0e13}
.tgCards img{display:block;width:100%;aspect-ratio:1.9;object-fit:contain}
.tgCards button span{position:absolute;right:7px;bottom:7px;color:#fff;background:#192432eb;border:1px solid #738596;border-radius:4px;padding:3px 8px}
.tgCards article>div{padding:18px}
.tgCards article b{color:var(--accent);font-size:13px;letter-spacing:.1em;text-transform:uppercase}
.tgCards article h3{font-size:clamp(19px,1.45vw,26px);line-height:1.12;margin:9px 0}
.tgCards article p{line-height:1.45;font-size:15px;color:#c6d3df;margin:0}
.tgZoom{width:min(96vw,1380px);padding:10px;border-radius:8px;background:#0d151e;border:1px solid #475b72;color:#fff}
.tgZoom::backdrop{background:#000d}
.tgZoom button{display:block;margin:0 0 8px auto;background:#243549;color:#fff;border:0;border-radius:4px;cursor:pointer;padding:9px 14px}
.tgZoom img{display:block;width:100%;max-height:78dvh;object-fit:contain}
@media(min-width:1100px){
.membership-center .membership-offer{min-height:0!important;gap:6px!important;padding-block:6px 9px!important}
.membership-center .membership-intro,.membership-center .membership-art,.membership-center .membership-pass-stage{min-height:0!important;height:125px!important}
.membership-center .membership-pass-stage{transform:scale(.72);transform-origin:right top}
.membership-center .membership-art{padding-block:0!important;justify-content:center!important}
.membership-center .membership-art h3,.membership-center .membership-art h2{font-size:30px!important;line-height:.98!important}
.membership-center .membership-art p{margin:4px 0!important;font-size:12px!important}
.membership-center .membership-tier{display:grid!important;grid-template-columns:auto minmax(0,1fr)!important;grid-template-rows:auto 1fr auto!important;gap:5px 8px!important;padding:8px 11px!important;min-height:0!important;height:auto!important}
.membership-center .membership-tier h3,.membership-center .membership-tier p{grid-column:1/-1!important;min-height:0!important;margin:0!important}
.membership-center .membership-tier h3{font-size:18px!important;display:flex!important;flex-wrap:nowrap!important;justify-content:space-between;align-items:center}
.membership-center .membership-tier h3 img{max-width:54%!important;height:26px!important;object-fit:contain}
.membership-center .membership-tier p{font-size:12px!important;line-height:1.32!important}
.membership-center .membership-tier>b{grid-column:1!important;grid-row:3!important;align-self:center;font-size:16px!important}
.membership-center .membership-tier .tier-actions{grid-column:2!important;grid-row:3!important;display:flex!important;gap:5px;align-items:center;justify-content:end}
.membership-center .tier-actions>*{flex:auto!important;min-width:0!important;width:auto!important;white-space:nowrap;font-size:11px!important;padding:5px!important;text-align:center!important}
}
@media(max-width:1550px){.membership-center .membership-tier>b{grid-column:1/-1!important;grid-row:auto!important}.membership-center .membership-tier .tier-actions{grid-column:1/-1!important;grid-row:auto!important}}
@media(max-width:900px){.tgCards{grid-template-columns:1fr}.membership-center .panel-head{flex-wrap:wrap;height:auto!important}.tgNews{font-size:12px}.membership-center .panel-head [data-membership-details]{display:none!important}}


 @media(max-width:680px){.site-intro button.openG{margin:6px 0}.tgBenefits{padding:12px}.tgBenefits dl{gap:12px}}
 `
 document.head.append(style)
 function mount(){
  for(const link of document.querySelectorAll('a[data-route="races/"],#top-nav-last-races-link')){
   if(link.parentNode.querySelector('.tgNav'))continue
   const a=document.createElement('a')
   a.className=link.className+' tgNav'
   a.href='/telemetry/'
   a.textContent=text('Телеметрия','Telemetry')
   link.after(a)
  }
  const donations=document.querySelector('#v2-donations-all')
  if(donations){
   const title=text('Посмотреть все','View all')
   if(donations.textContent!==title)donations.textContent=title
   for(const node of document.querySelectorAll('.project-summary .project-donations>small')){
    if(node.parentElement.contains(donations)||node.parentElement.querySelector('.tgDonations'))continue
    const all=document.createElement('button')
    all.type='button'
    all.className='text-link tgDonations'
    all.textContent=title
    all.onclick=()=>donations.click()
    node.parentElement.append(all)
   }
  }
  const head=document.querySelector('.membership-center .panel-head')
  if(head&&!head.querySelector('.tgNews')){
   const link=document.createElement('a')
   link.href='/support/#telemetry'
   link.className='tgNews'
   link.innerHTML='<b>NEW!</b>'+text('Раздел телеметрии','Lap telemetry')+' ↗'
   head.querySelector('h2').after(link)
  }
  const support=document.querySelector('#support-content')
  const plan=support?.querySelector('.paddock-section')
  if(!plan||support.querySelector('#telemetry'))return
  const section=document.createElement('section')
  section.id='telemetry'
  section.className='tgFeature section'
  const examples=[
   ['Supporter','#b5d6ee',text('Сравни траектории','Compare racing lines'),text('Наложи две траектории на схему трассы. В личном архиве остаётся до 10 лучших кругов на каждую машину и трассу. Из своих повторов .rpy можно загрузить ещё 10. В гонках за 30 дней открыт любой твой круг, а не только лучший.','Overlay two racing lines. Keep up to 10 best laps per car and track, plus 10 from your own .rpy replays. Open any of your race laps from the last 30 days, not only the best one.')],
   ['VIP','#f6c76a',text('Посмотри проезд','Replay the lap'),text('Следи за двумя машинами в движении и точками торможения. Открыты все записанные личные круги и доступные круги из любых гонок. Любой твой круг в гонках за 180 дней. Из повторов .rpy — до 30 кругов на машину и трассу.','Watch two cars and their braking points. Browse all recorded personal laps and available laps from any race. Open any of your race laps from the last 180 days. Import up to 30 laps per car and track from .rpy replays.')],
   ['PRO','#c4adff',text('Разбери поворот','Review each corner'),text('Сравни торможение, скорость в апексе и выход с эталоном. Получи подсказки для поворота. Эталон зависит от трассы и машины. Любой круг любого пилота в гонках за 180 дней. Из повторов .rpy — до 100 кругов на машину и трассу.','Compare braking, apex speed and exit with a reference lap. Get corner tips where a reference is available. Open any race lap of any driver from the last 180 days. Import up to 100 laps per car and track from .rpy replays.')]
  ]
  section.innerHTML='<div class="section-intro"><div><p class="eyebrow">'+text('Телеметрия · Monza','Telemetry · Monza')+'</p><h2>'+text('Где ты теряешь<br><em>время на круге?</em>','Where do you<br><em>lose time?</em>')+'</h2></div><p>'+text('Бесплатно после входа через Steam и привязки пилота. Смотри скорость, газ, тормоз, руль и передачи по участкам. До 3 лучших кругов на каждой трассе остаются в архиве, ещё 3 можно загрузить из своих повторов ACC (.rpy). Сравнение в своих гонках доступно 30 дней.','Link your Steam profile for free speed, throttle, brake, steering and gear charts. Keep up to 3 best laps per track, plus 3 from your own ACC replays (.rpy), and compare laps in your races for 30 days.')+'</p></div><div class="tgCards">'+examples.map(([name,color,title,detail],i)=>'<article style="--accent:'+color+'"><button type="button" aria-haspopup="dialog"><img loading="lazy" src="/telemetry/demo37/'+(i+1)+'.jpg" alt="'+title+'"><span>↗</span></button><div><b>'+name+'</b><h3>'+title+'</h3><p>'+detail+'</p></div></article>').join('')+'</div><a class="button primary" href="/telemetry/">'+text('Выбрать круг','Choose lap')+' →</a> <small>'+text('На снимках показаны демонстрационные круги.','Screenshots use demo laps.')+'</small>'
  section.querySelectorAll('button').forEach(button=>button.onclick=()=>{
   const d=document.createElement('dialog')
   d.className='tgZoom'
   const close=document.createElement('button')
   close.textContent=text('Закрыть ×','Close ×')
   close.onclick=()=>d.close()
   const image=button.querySelector('img').cloneNode()
   d.setAttribute('aria-label',image.alt)
   d.append(close,image)
   document.body.append(d)
   d.onclose=()=>d.remove()
   d.onclick=e=>{if(e.target===d)d.close()}
   d.showModal()
  })
  plan.before(section)


  if(location.hash==='#telemetry'){
   // The profile preview above the plans expands asynchronously.
   const events=new AbortController()
   const jump=()=>{
    if(events.signal.aborted||location.hash!=='#telemetry'||!section.isConnected)return
    section.scrollIntoView({block:'start',behavior:'instant'})
   }
   const observer=new ResizeObserver(jump)
   observer.observe(support)
   observer.observe(plan.closest('.plans-section')||plan)
   const stop=()=>{
    observer.disconnect()
    events.abort()
   }
   for(const type of ['wheel','touchmove','keydown','hashchange']){
    window.addEventListener(type,stop,{once:true,passive:true,signal:events.signal})
   }
   for(const delay of [100,500,1100,2000,3500])setTimeout(jump,delay)
   setTimeout(stop,6000)
  }
 }
 let scheduled=false
 function watchPage(){
  new MutationObserver(()=>{
   if(scheduled)return
   scheduled=true
   requestAnimationFrame(()=>{scheduled=false;mount()})
  }).observe(document.body,{childList:true,subtree:true})
  mount()
 }
 if(!document.body){
  document.addEventListener('DOMContentLoaded',watchPage,{once:true})
 }else watchPage()
})()


