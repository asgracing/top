;(()=>{
 const stand=window.stand
 const lap=stand.lap
 const en=location.pathname.startsWith('/en/')
 const text=(ru,eng)=>en?eng:ru
 const style=document.createElement('style')
 style.textContent='.sr-episode-open{margin:3px 5px;padding:4px 8px;background:#183349;border:1px solid #51738c;border-radius:5px;color:#bde6ff;cursor:pointer;font:inherit}.sr-episode-open:hover{background:#254d68}.sr-breakdown{color:#eef5ff;background:#101b27;border:1px solid #425468;border-radius:12px;padding:18px;width:min(660px,92vw);max-height:85dvh;box-sizing:border-box;overflow:auto;overflow-wrap:anywhere}.sr-breakdown::backdrop{background:#0009}.sr-breakdown header{display:flex;align-items:center;justify-content:space-between;gap:10px}'
 document.head.append(style)
 stand.lap=function(row,full){
   const content=lap(row,full)
   if(!full||!/^hist_[a-f0-9]{64}$/.test(row.race_id)||!/^drv_[a-f0-9]{12}$/.test(row.public_id)||
     !Number.isFinite(row.safety_rating_before)||!Number.isFinite(row.safety_rating_after))return content
   const button=document.createElement('button')
   button.type='button'
   button.className='sr-episode-open'
   button.textContent=text('Разбор SR','SR details')
   button.setAttribute('aria-haspopup','dialog')
   button.title=text('Списания и подача апелляции за контакт','Deductions and contact appeals')
   button.dataset.srEntry=JSON.stringify({raceId:row.race_id,before:row.safety_rating_before,after:row.safety_rating_after,
      race:{public_id:row.public_id,track:row.track,car:row.car,driver:row.driver}})
   return content+button.outerHTML
 }
 document.addEventListener('click',event=>{
   const b=event.target.closest?.('button.sr-episode-open')
   if(!b)return
   event.stopPropagation()
   const info=JSON.parse(b.dataset.srEntry)
   if(!/^hist_[a-f0-9]{64}$/.test(info.raceId)||!/^drv_[a-f0-9]{12}$/.test(info.race.public_id))return
   const d=document.createElement('dialog')
   d.className='sr-breakdown'
   d.setAttribute('aria-label',b.textContent)
   const head=document.createElement('header'),title=document.createElement('strong'),close=document.createElement('button')
   title.textContent=info.race.driver||info.race.public_id
   close.textContent=text('Закрыть','Close')
   close.className='sr-episode-open-close button'
   close.onclick=()=>d.close()
   head.append(title,close)
   const note=document.createElement('p')
   note.textContent=text('Обжаловать можно своё списание за контакт. Выберите эпизод, опишите его и приложите ссылку на видео. Срок подачи — 7 суток с первой публикации.','Appeal your own contact deduction within 7 days of first publication. Choose an incident, describe it and link your video.')
   const body=document.createElement('div')
   d.append(head,note,body)
   document.body.append(d)
   d.onclose=()=>{d.remove();b.focus()}
   d.showModal()
   body.innerHTML=stand.safety(info)
 },true)
})()


