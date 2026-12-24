// Opens the race recording for a judge. The recording service answers only to judges, and only for a saved race,
// so the button stays hidden for everyone else.
;(()=>{
  const base='https://auth.asgracing.ru/v1/asg-replay/'
  const en=location.pathname.startsWith('/en/')
  const known=new Map()
  const has=race=>{
    if(!known.has(race))known.set(race,fetch(base+'has/'+race,{credentials:'include',cache:'no-store'}).then(r=>r.status===204).catch(()=>false))
    return known.get(race)
  }
  window.asgRaceReplay=async(place,race,at)=>{
    race=String(race).replace(/^hist_/,'')
    if(!/^[a-f0-9]{64}$/.test(race)||!await has(race))return
    const query=new URLSearchParams({race})
    for(const [key,value] of Object.entries(at))if(value!=null)query.set(key,value)
    const link=document.createElement('a')
    link.href=base+'?'+query
    link.target='_blank'
    link.rel='noopener'
    link.className='button race-replay-open'
    link.style.cssText='display:inline-block;width:auto'
    link.textContent=en?'Open race recording':'Открыть запись гонки'
    place.append(link)
  }
  // SR details of one pilot: the list on the page follows the order of the charges.
  window.asgSrReplay=(box,race,pilot,charges,incidents)=>{
    const lines=box.querySelectorAll('.stage-charge')
    if(lines.length!==charges.length)return
    charges.forEach((charge,k)=>{
      const ms=incidents.find(x=>x.incidentId===charge.incidentId)?.raceElapsedMs
      // A penalty without a time has no exact place in the recording.
      if(charge.incidentId==null||ms==null)return
      window.asgRaceReplay(lines[k].firstElementChild,race,{driver:pilot,t:Math.max(0,ms/1000-5).toFixed(1)})
    })
  }
  if(!/^\/(en\/)?reports\/?$/.test(location.pathname))return
  const id=new URLSearchParams(location.search).get('id')
  if(!/^rpt_[a-f0-9]{24}$/.test(id||''))return
  // The case is drawn by another module, sometimes twice, so the button is added to each new toolbar.
  let details
  const add=async()=>{
    const bar=document.querySelector('#page-view .report-toolbar')
    if(!bar||bar.dataset.replay)return
    bar.dataset.replay='1'
    details??=fetch('https://auth.asgracing.ru/v1/reports/'+id,{credentials:'include',cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)
    const c=await details
    if(!c)return
    // The moment is free text. Only an explicit lap number is used, anything else would be a guess.
    const lap=/(?:круг[а-я]*|lap)\s*(?:№|#|:)?\s*(\d{1,3})(?!\s*[:.]\s*\d)/i.exec(c.moment||'')||/(?:^|\D)(\d{1,3})\s*(?:-?(?:й|ый|ой|м|ом|th|st|nd|rd))?\s*(?:круг|lap)/i.exec(c.moment||'')
    await window.asgRaceReplay(bar,c.race.race_id,{driver:c.accused?.[0],lap:lap?Number(lap[1]):null})
  }
  const watch=()=>{
    add()
    new MutationObserver(add).observe(document.body,{childList:true,subtree:true})
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch)
  else watch()
})()
