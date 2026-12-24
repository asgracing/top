;(function(){
const en=location.pathname.startsWith('/en/'),t=(r,e)=>en?e:r
const api='https://auth.asgracing.ru/v1/', mint='#70edce',gold='#ffbf68'
const add=(parent,tag,label='',cls='')=>{
 const el=document.createElement(tag)
 if(cls)el.className=cls
 el.textContent=label;parent.append(el);return el
}
const css=add(document.head,'style')
css.textContent=`
button.l37{border:1px solid #39695f;background:#122e2b;color:#8cf6db;border-radius:7px;padding:5px 8px;margin:3px;font:600 12px system-ui;cursor:pointer}
button.l37:disabled{background:#17212c;color:#a3b4c7;border-color:#324254;cursor:default}
dialog.l37view{box-sizing:border-box;width:min(980px,96vw);max-height:94dvh;background:#0b131d;color:#e5eff7;border:1px solid #33465a;border-radius:18px;padding:clamp(12px,2vw,24px);font:14px/1.45 system-ui;overflow:auto}
.l37view::backdrop{background:#030910dc}
.l37view *{box-sizing:border-box;min-width:0}
.l37view header,.l37view nav,.l37flex{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:8px 0}
.l37view header{justify-content:space-between}.l37view strong{font-size:18px}
.l37view button,.l37view select{border:1px solid #3e536a;border-radius:8px;padding:8px;color:#ebf6ff;background:#172638;font:inherit;max-width:100%;cursor:pointer}
.l37view select{flex:1 1 210px}.l37view button:hover,.l37:hover{border-color:#7cdaca}
.l37view .l37panel{padding:10px 12px;border-radius:12px;background:#101e2b;margin-top:8px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.l37panel canvas{display:block;width:100%;height:100px;touch-action:pan-y}
.l37panel canvas.map37{height:clamp(180px,30vh,310px)}
.l37view input{flex:auto;accent-color:#70edce;width:100px}
.l37view small{color:#9eafc1}.l37view button.run37{background:#70edce;color:#081f1b;font-weight:700}
`
const time=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
const delta=ms=>(ms>0?'+':'')+(ms/1000).toFixed(3)
const me=async()=>{const r=await fetch(api+'me',{credentials:'include',cache:'no-store'});return r.ok?await r.json():null}
async function read(user,race,kind,pilot,archive){
 const r=await fetch(api+'sport/laps',{credentials:'include',method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','X-CSRF-Token':user.csrf_token},body:JSON.stringify(archive?{archive:true,...archive}:{race,kind,pilot})})
 if(!r.ok)throw Error(String(r.status))
 return r.json()
}
function go(ctx,lap,vs){
 const q=new URLSearchParams(ctx.archive?{archive:'1',track:ctx.track}:{race:ctx.race,kind:ctx.kind})
 q.set('lap',lap)
 if(vs)q.set('vs',vs)
 location.assign('/telemetry/?'+q)
}
function show(ctx,id){
 const available=ctx.items.filter(x=>x.playable)
 if(ctx.archive)return go(ctx,id,available.find(x=>x.pilot!==id)?.pilot)
 const first=available.find(x=>x.pilot===id)
 if(!first)return
 const d=add(document.body,'dialog','','l37view lapPicker')
 d.onclose=()=>d.remove()
 const head=add(d,'header')
 add(head,'strong',t('Сравнение кругов','Compare laps'))
 const close=add(head,'button',t('Закрыть','Close'))
 close.onclick=()=>d.close()
 const label=x=>(ctx.labels.get(x.pilot)||t('Пилот','Driver'))+' · '+time(x.ms)
 add(d,'div',label(first),'l37panel')
 const others=available.filter(x=>x!==first)
 if(others.length){
  add(d,'p',t('Выберите второй круг','Choose a second lap'))
  others.sort((a,b)=>Number(b.pilot===ctx.user.driver.public_id)-Number(a.pilot===ctx.user.driver.public_id)||a.ms-b.ms)
  const list=add(d,'div','','compareRows')
  for(const x of others){
   const b=add(list,'button',label(x)+(x.pilot===ctx.user.driver.public_id?t(' · Мой круг',' · My lap'):''))
   b.onclick=()=>go(ctx,id,x.pilot)
  }
 }else add(d,'p',t('Других доступных кругов в сессии нет.','No other available laps in this session.'))
 const single=add(d,'button',t('Открыть один круг →','Open one lap →'))
 single.onclick=()=>go(ctx,id)
 d.showModal()
}
css.textContent+='.lapPicker{max-width:550px}.compareRows{display:grid;gap:6px;max-height:45dvh;overflow:auto;margin-bottom:14px}.compareRows button{text-align:left}.compareRows button:hover{color:#82f3d1;background:#153731}'

const carsG={32:"Ferrari 296 GT3",35:"McLaren 720S GT3 Evo",30:"BMW M4 GT3",15:"Lexus RC F GT3",36:"Ford Mustang GT3",34:"Porsche 992 GT3 R",20:"AMR V8 Vantage",25:"Mercedes-AMG GT3",6:"Nissan GT-R Nismo GT3",31:"Audi R8 LMS GT3 evo II",33:"Lamborghini Huracan Evo2",8:"Bentley Continental GT3",23:"Porsche 911II GT3 R",22:"McLaren 720S GT3",1:"Mercedes-AMG GT3",12:"Aston Martin V12 Vantage GT3",16:"Lamborghini Huracan Evo",2:"Ferrari 488 GT3",21:"Honda NSX Evo",24:"Ferrari 488 GT3 Evo",19:"Audi R8 LMS Evo",3:"Audi R8 LMS",0:"Porsche 991 GT3 R",7:"BMW M6 GT3",14:"Jaguar G3",10:"Nissan GT-R Nismo GT3",11:"Bentley Continental GT3",13:"Lamborghini Gallardo R-EX",5:"McLaren 650S GT3",4:"Lamborghini Huracan GT3",17:"Honda NSX GT3",80:"Car model 80"}
const carG=n=>carsG[n]||t('Модель ','Model ')+n
const dateG=at=>new Date(at).toLocaleString(en?'en-GB':'ru-RU',{dateStyle:'short',timeStyle:'short'})
const trackG=s=>s.replaceAll('_',' ').replace(/\b[a-z]/g,x=>x.toUpperCase())
css.textContent+=`
button.openG{background:#143631;color:#89f4d6;border:1px solid #397b6a;font:600 14px system-ui;padding:10px 16px;border-radius:9px;margin:10px 0;cursor:pointer}
button.openG:hover{background:#205348}
.archiveG .lapG{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:10px;align-items:center}
.archiveG .lapG b{color:#91f3dc;font-size:17px}
.archiveG .lapG small{display:block;margin-top:4px}
.archiveG .pickedG{border:1px solid #70edce}
.archiveG .barG{position:sticky;top:0;background:#0b131d;padding:6px 0;z-index:2}
.archiveG .barG:empty{display:none}
.archiveG button:disabled{opacity:.4;cursor:default}
@media(max-width:650px){.archiveG .lapG{grid-template-columns:1fr auto}.archiveG .lapG nav{grid-column:1/-1}.archiveG .lapG nav button{flex:1}.archiveG nav select{flex-basis:100%}}
`
function mountG(){
 const table=document.querySelector('tr[data-page-race]')?.closest('table')
 if(!table||document.querySelector('.openG'))return
 const host=document.querySelector('#page-view .site-intro')
 if(!host)return
 const open=add(host,'button',t('Мой архив телеметрии','My telemetry archive'),'openG')
 open.type='button'
 open.onclick=()=>location.assign('/telemetry/')
 host.querySelector('a')?.before(open)
 if(!host.contains(open))host.append(open)
}

let queued=false
const active=new WeakMap()
async function scan(){
 queued=false
 mountG()
 for(const dialog of document.querySelectorAll('dialog[open]:not(.l37view)')){
  const key=dialog.querySelector('.stand-lap[data-result]')?.dataset.result.match(/^hist_([a-f0-9]{64})-/)?.[1]
  if(!key)continue
  for(const table of dialog.querySelectorAll('table')){
   if(!table.offsetWidth)continue
   const kind=table.querySelector('.stand-lap')?'R':'Q'
   const stamp=key+kind
   if(active.get(table)===stamp)continue
   active.set(table,stamp)
   try{
    const user=await me()
    if(!user?.authenticated||!user.linked||!user.csrf_token)continue
    const [out,rows]=await Promise.all([read(user,key,kind),fetch('/v3/api/race/'+key).then(r=>r.json())])
    if(!table.isConnected||active.get(table)!==stamp)continue
    const labels=new Map(rows.map(v=>[v.pilot,v.driver+' · #'+v.number]))
    const ctx={user,race:key,kind,items:out.items,labels,track:rows[0].track}
    for(const tr of table.querySelectorAll('tbody tr')){
     const lap=tr.querySelector('.stand-lap'),link=tr.querySelector('a[href*="/driver/"]')
     const pilot=lap?.dataset.pilot||(link&&new URL(link.href).searchParams.get('id'))
     if(!pilot||tr.querySelector('.l37'))continue
     if(!labels.has(pilot)&&link)labels.set(pilot,link.textContent.trim())
     const v=out.items.find(x=>x.pilot===pilot)
     const host=lap?.parentElement||link?.closest('td')
     if(!host)continue
     if(!v&&out.state!=='locked')continue
     if(v&&!v.playable)continue
     table.classList.add('lapProtocol')
     const b=add(host,'button','','l37')
     b.setAttribute('aria-label',v?t('Сравнить','Compare'):t('Доступно с VIP','Requires VIP'))
     b.innerHTML=v?'<svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6h15l-4-4M18 14H3l4 4"/></svg>':'🔒'
     b.type='button';b.disabled=!v?.playable
     if(!v)b.title=t('Сравнение архивных гонок доступно с VIP','Archived races require VIP')
     if(v?.playable){b.title=t('Сравнить','Compare');b.onclick=e=>{e.stopPropagation();show(ctx,pilot)}}
    }
   }catch{active.delete(table)}
  }
 }
}
new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(scan)}}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden','aria-selected']})
scan()
})()

