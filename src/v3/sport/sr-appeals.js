;(()=>{
  const auth='https://auth.asgracing.ru'
  const en=location.pathname.startsWith('/en/')
  const t=(ru,eng)=>en?eng:ru
  const endpoint=auth+'/v1/sport/appeals'
  const querySR=new URLSearchParams(location.search)
  const requested=/^[a-f0-9]{32}$/.test(querySR.get('srCase')||'')?querySR.get('srCase'):''
  const moderation=/^\/(en\/)?moderation\/?$/.test(location.pathname)
  const inline=moderation && querySR.get('tab')==='sr'

  const account=/^\/(en\/)?account\/?$/.test(location.pathname)
  const route=(en?'/en':'')+'/moderation/?tab=sr'
  if(requested&&!inline){location.replace(route+'&srCase='+requested);return}
  const states={
    preview:t('Готовим прогноз SR','Preparing SR preview'),
    ready:t('У судьи','With a judge'),
    recipient:t('Нужно выбрать пилота','Select a driver'),
    waiting:t('На рассмотрении','Under review'),
    pending:t('Решение принято','Decision saved'),
    publishing:t('Обновляем рейтинг','Updating ratings'),
    published:t('Апелляция удовлетворена','Appeal granted'),
    rejected:t('Апелляция отклонена','Appeal denied'),
    held:t('Нужна проверка','Needs review')
  }
  const errors={
    stale:t('Дело изменилось. Обновите список.','The case changed. Refresh the list.'),
    wait_24h:t('Срок ответа ещё не истёк.','The reply window is still open.'),
    invalid_recipient:t('Выберите участника этой гонки.','Choose a driver in this race.'),
    judge_conflict:t('Участник эпизода не может судить дело.','A participant cannot judge this case.'),
    race_busy:t('Дождитесь публикации предыдущего решения.','Wait for the previous decision to be published.'),
    invalid_request:t('Проверьте комментарий и ссылку HTTPS.','Check the comment and HTTPS link.')
  }
  const css=document.createElement('style')
  css.textContent='.o50{box-sizing:border-box;background:#101923;color:#eff5ff;border:1px solid #425468;border-radius:16px;font:15px/1.5 system-ui;width:min(850px,96vw);max-height:90dvh;overflow:auto;padding:18px;overflow-wrap:anywhere}.o50::backdrop{background:#020815ba}.o50 h2,.o50 h3{margin:4px 0 12px;color:#fff}.o50 article{padding:14px;margin:12px 0;border:1px solid #344658;border-radius:10px;background:#152331}.o50 p{margin:7px 0;white-space:pre-wrap}.o50 button,#o50-open{font:600 14px/1.35 system-ui;cursor:pointer;padding:10px 14px;color:#fff;background:#29435e;border:1px solid #577490;border-radius:8px;margin:4px 6px 4px 0}.o50 button:disabled{opacity:.55;cursor:default}.o50 a,.o50 strong{color:#96e7ff}.o50 label{display:block;margin-top:10px}.o50 input,.o50 textarea{width:100%;box-sizing:border-box;padding:9px;background:#0c151e;color:white;border:1px solid #63778a;border-radius:6px}.o50 textarea{min-height:75px}.o50 .positive{background:#126350}.o50 .negative,#o50-open{background:#af203e}.o50 [role=alert]{color:#ffbabb}.o50 small{color:#b9c9da}#o50-open{position:fixed;bottom:18px;right:15px;z-index:999;border-color:#da5473;box-shadow:0 5px 19px #0006}.o50 header{display:flex;justify-content:space-between;flex-wrap:wrap}.o50 .ruling{border-left:3px solid #80ffdf;padding-left:10px}'
  if(moderation||account)document.head.append(css)
  let user,judge=false,mode='mine',page=0,opening=false
  const element=(parent,tag,label='')=>{
    const node=document.createElement(tag)
    node.textContent=label
    parent.append(node)
    return node
  }
  const fmt=n=>new Date(n*1000).toLocaleString(en?'en-GB':'ru-RU')
  const amount=n=>Number(n).toFixed(2)
  const post=async data=>{
    const pub=data.action==='public'
    const r=await fetch(endpoint,{method:'POST',credentials:pub?'omit':'include',
      headers:{'Content-Type':'application/json',...(pub?{}:{'X-CSRF-Token':user.csrf_token})},
      body:JSON.stringify(data),cache:'no-store'})
    const body=await r.json().catch(()=>({}))
    if(!r.ok) throw Error(errors[body.error]||t('Действие недоступно. Обновите страницу и проверьте права.','Unavailable. Refresh and check your permissions.'))
    return body
  }
  // Only final outcomes are public. The original costs remain visible for audit.
  window.asgSrOutcome=async(root,race,pilot)=>{
    try {
      const {items}=await post({action:'public',race})
      for(const row of items){
        if(!/^[a-f0-9]{64}$/.test(row.item)) continue
        const btn=root.querySelector('[data-dispute="'+row.item+'"]')
        const part=row.changes[pilot]
        if(!part) continue
        const cleared=row.pilot===pilot
        const target=btn?.closest('article')||root
        if(cleared && btn){
          btn.remove()
          const strike=target.querySelector(':scope > b')||element(target,'del','−'+amount(row.charges[pilot]))
          strike.style.textDecoration='line-through'
          strike.style.color='#9baabc'
        }
        element(target,'p',(cleared?t('Снято судьёй','Removed by judge'):t('Перераспределение по решению судьи','Redistributed after review'))+
          ' · '+t('Списание за эпизод ','Incident deduction ')+amount(part.tariff)+' SR · '+t('Изменение SR ','SR change ')+(row.actual[pilot]>0?'+':'')+amount(row.actual[pilot]??0))
      }
    }catch{}
  }
  if(!moderation&&!account)return
  function button(host,label,action,kind=''){
    const b=element(host,'button',label)
    b.type='button'
    b.className=kind
    b.onclick=async()=>{
      if(b.disabled)return
      b.disabled=true
      const prev=host.querySelector('[role=alert]')
      if(prev)prev.remove()
      try{await action()}catch(err){element(host,'p',err.message).setAttribute('role','alert')}
      finally{b.disabled=false}
    }
    return b
  }
  function field(host,label,type='textarea'){
    const l=element(host,'label',label)
    const v=element(l,type)
    v.maxLength=type==='textarea'?500:2048
    return v
  }
  function link(host,label,url){
    if(!url?.startsWith('https://'))return
    const a=element(host,'a',label)
    a.href=url
    a.rel='noopener noreferrer'
    a.target='_blank'
  }
  const dialog=document.createElement(inline?'section':'dialog')
  dialog.className=inline?'o50 sr-workspace':'o50'
  const leave=()=>inline?location.assign(location.pathname):dialog.close()
  const filters=['all','decision','waiting','review','closed']
  const labels=[t('Все','All'),t('К решению','To decide'),t('Срок ответа','Reply window'),t('В работе','In progress'),t('Завершены','Closed')]
  const kind=(c,now)=>{
    if(['published','rejected'].includes(c.state))return 'closed'
    if(['pending','publishing','held','recipient'].includes(c.state))return 'review'
    if(now<c.due)return 'waiting'
    return mode==='list'&&c.canJudge&&c.state==='ready'?'decision':'review'
  }
  const moscow=n=>new Date(n*1000).toLocaleString(en?'en-GB':'ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})+t(' МСК',' MSK')
  let filter='all',search=''
  css.textContent+='.o50 .sr-next{background:#102f40;border-left:3px solid #6bcdf5;padding:12px 16px;border-radius:6px;margin-bottom:16px}\n.o50 [data-kind=decision] .sr-next{background:#113831;border-color:#7bdfc0}\n.o50 .sr-next p{margin:3px 0}\n.o50 .sr-case article h3{margin:20px 0 6px;font-size:17px}\n.o50 .sr-case article details,.o50>details:not(.sr-case){margin:12px 0}\n.o50 details:not(.sr-case)>summary{cursor:pointer;color:#a4d7ff;padding:5px 0}\n.o50 .sr-case article select{display:block;max-width:100%;color:#eef6ff;background:#102031;border:1px solid #638198;padding:10px;border-radius:6px}\n.o50 .sr-forecast{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:5px 18px;padding:10px 0;border-bottom:1px solid #344657;font-variant-numeric:tabular-nums}\n.o50 .sr-forecast [data-sign=up]{color:#79e3bf}\n.o50 .sr-forecast [data-sign=down]{color:#ffc29f}\n.o50 .sr-case article label{margin:14px 0 5px;font-weight:600}\n.o50 .sr-case textarea{margin-top:6px;font:400 16px/1.45 system-ui}\n.o50 .sr-case article small{display:block}\n.o50.sr-workspace [hidden]{display:none!important}\n.o50 .sr-tools button[aria-pressed=true],.o50 nav button[aria-pressed=true]{background:#1f506b;border-color:#89cef2}\n.o50 a{text-decoration:underline;text-underline-offset:3px}\n'
  function navigation(){
    const tabs=document.querySelector('#moderation-workspace:not([hidden]) .control-tabs')
    const nav=tabs?.querySelector('a[href*="/reports/"]')?tabs:document.querySelector('.control-navigation')
    if(!nav)return
    const report=Array.from(nav.querySelectorAll('a')).find(a=>/\/reports\/?$/.test(a.pathname))
    if(nav.querySelector('[data-sr-nav]'))return
    document.querySelectorAll('[data-sr-nav]').forEach(a=>a.remove())
    const a=document.createElement('a')
    a.className=inline?'button active':'button'
    a.dataset.srNav='yes'
    a.href=route
    a.textContent=t('Апелляции SR','SR appeals')+(alerts.length?' · '+alerts.length:'')
    if(report)report.after(a)
    else nav.append(a)
    if(!inline)return
    a.setAttribute('aria-current','page')
    dialog.setAttribute('aria-label',t('Апелляции SR','SR appeals'))
    nav.after(dialog)
    if(nav===tabs){
      nav.parentElement.classList.add('sr-selected')
      const keys=['board','sanctions','numbers','journal']
      const controls=Array.from(nav.children).filter(b=>b.tagName==='BUTTON')
      controls.forEach((b,i)=>{
        b.setAttribute('aria-pressed','false')
        const key=b.dataset.modView||keys[i]
        if(keys.includes(key))b.addEventListener('click',e=>{
          e.stopImmediatePropagation()
          if(e.isTrusted)location.assign(location.pathname+'#'+key)
        },true)
      })
      history.replaceState(history.state,'',location.pathname+location.search)
    }else{
      for(const el of nav.querySelectorAll('[aria-current]'))if(el!==a){
        el.removeAttribute('aria-current')
        el.classList.remove('active')
      }
    }
  }
  css.textContent+='#moderation-workspace.sr-selected>:not(.control-tabs):not(.sr-workspace){display:none!important}#moderation-workspace .control-tabs [data-sr-nav][aria-current]{background:#244762;color:white;border-color:#82ccff}.sr-workspace{min-width:0;box-sizing:border-box;overflow-wrap:anywhere}'
  css.textContent+=".o50.sr-workspace{margin:18px auto;width:100%;max-height:none;overflow:visible;text-align:left}.sr-workspace~#v2-control-root{display:none}.o50 .sr-tools{margin:16px 0;padding:14px;border-radius:12px;background:#0c151e}.o50 .sr-tools input{margin:0 0 8px;font-size:16px}.o50 .sr-tools small{display:block;margin-top:6px}.o50 button[aria-pressed=true]{background:#ad2d46;border-color:#fb7185}.o50 details.sr-case{margin:10px 0;border-radius:12px;border:1px solid #374b61;background:#152331;overflow:hidden}.o50 .sr-case[hidden],#o50-open[hidden]{display:none!important}.o50 .sr-case>summary{display:grid;grid-template-columns:minmax(0,1fr) auto 16px;gap:4px 12px;padding:16px;align-items:center;cursor:pointer;list-style:none}.o50 .sr-case>summary:hover{background:#1c3043}.o50 .sr-case>summary:focus-visible{outline:2px solid #91d7ff;outline-offset:-4px}.o50 .sr-case>summary:after{content:\"\";width:8px;height:8px;border:solid #9ed5ff;border-width:0 2px 2px 0;transform:rotate(45deg);grid-area:1/3/3/4}.o50 .sr-case[open]>summary:after{transform:rotate(225deg)}.o50 .sr-case>summary small{grid-column:1}.o50 .sr-case>summary span{grid-area:1/2/3/3;color:#9ed5ff;font-size:14px;font-weight:650}.o50 [data-kind=decision]>summary span{color:#77ebc6}.o50 [data-kind=waiting]>summary span{color:#ffd592}.o50 .sr-case>article{margin:0;border:0;border-top:1px solid #354b60;border-radius:0}.o50 .sr-note{padding:12px;border-left:3px solid #ffd592;background:#263341}.sr-login{position:fixed;bottom:24px;right:16px;max-width:min(380px,90vw);z-index:999;padding:16px;background:#142337;color:white;border-radius:10px}.o50 select{max-width:100%}.o50 .sr-case>summary::-webkit-details-marker{display:none}@media(max-width:660px){.o50.sr-workspace{padding:10px}.o50 .sr-case>summary{display:flex;flex-direction:column;align-items:flex-start;position:relative;padding-right:36px}.o50 .sr-case>summary:after{position:absolute;right:12px;top:14px}.o50 .sr-tools{padding:10px}.o50 button{padding:9px 10px}}\n"

  const names=new Map()
  const loadRace=async race=>{
    if(names.has(race))return names.get(race)
    const r=await fetch('/v3/api/race/'+race,{credentials:'omit'})
    if(!r.ok)throw Error(t('Протокол недоступен','Race unavailable'))
    const roster=new Map((await r.json()).map(x=>[x.pilot,'#'+x.number+' '+x.driver]))
    names.set(race,roster)
    return roster
  }
  async function card(parent,c,now){
    const box=element(parent,'details')
    box.className='sr-case'
    box.dataset.kind=kind(c,now)
    box.open=focus===c.ticket
    const title=element(box,'summary')
    const node=element(box,'article')
    const roster=await loadRace(c.race).catch(()=>new Map())
    const show=id=>roster.get(id)||id
    element(title,'b','№'+c.ticket.slice(0,8)+' · '+show(c.pilot))
    const group=box.dataset.kind
    const me=user.driver.public_id
    const staff=mode==='list'&&judge&&c.canJudge
    const waiting=now<c.due
    const mine=c.pilot===me
    const replyBy=c.notices[me]?c.notices[me]+86400:0
    const replyOpen=replyBy>now&&!c.answers[me]&&group!=='closed'&&!['pending','publishing'].includes(c.state)
    const single=Object.keys(c.charges).length===1
    const ready=c.state==='ready'
    const choose=staff&&single&&ready&&!c.quote?.possible
    let status=states[c.state]||states.waiting
    if(group==='waiting')status=t('Приём ответов','Awaiting replies')
    if(group==='decision')status=labels[1]
    if(choose)status=t('Выберите пилота','Choose a driver')
    if(!staff&&group!=='closed'&&!['pending','publishing'].includes(c.state)){
      status=replyOpen?t('Можно ответить','You can reply'):waiting?t('Приём ответов','Awaiting replies'):states.ready
    }
    if(staff&&c.state==='held')status=t('Обновите прогноз','Refresh preview')
    element(title,'span',status)
    const role=mode==='mine'?(mine?t('Ваша заявка','Your appeal'):t('Вы участник','Participant')):t('Круг ','Lap ')+(c.episode.cars[0]?.lapNumber??'—')
    element(title,'small',role+' · '+(replyOpen?t('Ответ до ','Reply by ')+moscow(replyBy):group==='waiting'?t('До ','Until ')+moscow(c.due):moscow(c.filed)))
    box.dataset.ticket=c.ticket
    box.dataset.find=[c.ticket,show(c.pilot),c.race,c.item,...c.episode.cars.flatMap(car=>car.driverIds.map(show))].join(' ').toLowerCase()
    const tip=element(node,'div')
    tip.className='sr-next'
    const line=(label,body)=>{
      element(tip,'strong',label)
      element(tip,'p',body)
    }
    if(group==='closed')line(status,c.state==='published'?t('Рейтинг обновлён. Итог по каждому пилоту указан ниже.','Ratings updated. See each driver’s result below.'):t('Исходные списания остаются в силе.','The original deductions stand.'))
    else if(['pending','publishing'].includes(c.state))line(status,t('Система сама обновит дело после подтверждения. Повторно отправлять решение не нужно.','This case updates after confirmation. No need to submit the decision again.'))
    else if(staff){
      if(c.state==='held')line(status,t('Данные не удалось подтвердить. Сверьте материалы и запросите новый прогноз ниже.','The data could not be confirmed. Check the evidence and refresh the preview below.'))
      else if(!ready)line(status,t('Прогноз появится автоматически. Нажмите «Обновить», чтобы проверить готовность.','The preview is automatic. Use Refresh to check progress.'))
      else if(choose)line(status,t('Списание есть только у заявителя. Для переноса выберите другого пилота ниже. Для отказа перенос не нужен.','Only the applicant was charged. Select another driver below to transfer the deduction. You may deny without a transfer.'))
      else if(waiting)line(t('Изучите материалы','Review the evidence'),t('Участники ещё могут ответить. Пока можно проверить прогноз SR.','Participants can still reply. You can review the SR preview now.'))
      else line(t('Можно вынести решение','Ready for a decision'),t('Сверьте видео, ответы и прогноз SR. Укажите причину и подтвердите решение.','Check the video, replies and SR preview. Explain and confirm your decision.'))
      if(waiting)element(tip,'small',t('Решение доступно с ','Decision available from ')+moscow(c.due)+t('. После этого нажмите «Обновить».','. Then select Refresh.'))
    }else if(replyOpen)line(t('Ваш ответ до ','Reply by ')+moscow(replyBy),t('Посмотрите видео и выберите, согласны ли вы с пересмотром. Можно добавить своё видео.','Watch the video and choose whether you agree. You can add your own video.'))
    else if(waiting)line(mine?t('Заявка принята','Appeal received'):c.answers[me]?t('Ответ сохранён','Reply saved'):t('Ваш срок ответа истёк','Your reply window has closed'),t('Судья сможет принять решение с ','A judge can decide from ')+moscow(c.due)+t('. Сейчас от вас ничего не требуется.','. No action needed.'))
    else line(states.ready,t('Судья проверит материалы. Решение и изменения SR появятся здесь.','A judge will review the evidence. The decision and SR changes will appear here.'))
    if(judge&&mode==='list'&&!c.canJudge&&group!=='closed')element(node,'p',t('Вы участвуете в деле. Решение принимает другой судья.','You are involved. Another judge must rule.')).className='sr-note'
    const ms=c.episode.raceElapsedMs
    element(node,'h3',t('Эпизод','Incident')+(ms==null?'':' · '+Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')))
    if(judge)window.asgRaceReplay?.(element(node,'p'),c.race,{driver:c.pilot,t:ms==null?null:Math.max(0,ms/1000-5).toFixed(1)})
    for(const car of c.episode.cars)for(const id of car.driverIds){
      const cost=c.charges[id]
      element(node,'p',show(id)+' · '+t('Круг ','Lap ')+(car.lapNumber??'—')+(cost!=null?' · −'+amount(cost)+' SR':''))
    }
    const tech=element(node,'details')
    element(tech,'summary',t('Номера гонки и эпизода','Race and incident IDs'))
    element(tech,'small',moscow(c.filed)+' · '+t('Гонка ','Race ')+c.race.slice(0,12)+' · '+t('Эпизод ','Incident ')+c.item.slice(0,12))
    element(node,'h3',t('Материалы заявителя','Applicant evidence'))
    for(const [desc,url] of c.materials){
      element(node,'p',desc)
      link(node,t('Открыть видео','Watch video'),url)
    }
    if(Object.keys(c.answers).length)element(node,'h3',t('Ответы участников','Participant replies'))
    for(const [id,a] of Object.entries(c.answers)){
      element(node,'p',show(id)+' · '+(a.agree?t('Согласен','Agrees'):t('Возражает','Objects'))+' '+a.comment)
      link(node,t('Материал ответа','Reply evidence'),a.video)
    }
    const send=async(action,payload)=>{
      await post({action,ticket:c.ticket,version:c.version,key:crypto.randomUUID(),...payload})
      focus=c.ticket
      filter='all'
      search=''
      page=0
      try{await render()}catch{dialog.textContent=t('Сохранено. Обновите страницу, чтобы увидеть результат.','Saved. Reload to see the result.')}

    }
    if(c.state==='published'||c.state==='rejected'){
      element(node,'h3',t('Решение судьи','Judge decision'))
      element(node,'p',c.reason).className='ruling'
      if(c.actual) for(const id of Object.keys(c.quote.changes)){
        element(node,'p',show(id)+' · '+t('Изменение SR ','SR change ')+(c.actual[id]>0?'+':'')+amount(c.actual[id]??0))
      }
      return
    }
    if(c.state==='pending'||c.state==='publishing')return
    if(replyOpen){
      element(node,'h3',t('Ваш ответ','Your reply'))
      const comment=field(node,t('Комментарий обязателен для возражения','Explain an objection'))
      const video=field(node,t('Видео HTTPS, по желанию','Optional HTTPS video'),'input')
      const reply=agree=>send('reply',{agree,comment:comment.value,video:video.value})
      button(node,t('Согласен с пересмотром','Agree to review'),()=>reply(true),'positive')
      button(node,t('Возражаю','Object'),()=>reply(false),'negative')
    }
    if(c.pilot===me){
      const more=element(node,'details')
      element(more,'summary',t('Дополнить материалы','Add evidence'))
      const desc=field(more,t('Комментарий','Comment'))
      const url=field(more,t('Видео HTTPS','HTTPS video'),'input')
      button(more,t('Добавить','Add'),()=>send('file',{race:c.race,item:c.item,pilot:me,kind:'contacts',description:desc.value,videoUrl:url.value}))
    }
if(!staff)return
    if(c.state==='preview')return
    if(!ready){
      button(node,t('Обновить прогноз SR','Refresh SR preview'),()=>send('preview',{recipient:c.recipient||null}))
      return
    }
    const q=c.quote
    let select,grant,deny,refresh
    if(single){
      const transfer=element(node,'details')
      transfer.open=!q.possible
      element(transfer,'summary',q.possible?t('Изменить пилота для переноса','Change the driver'):t('Кому перенести списание?','Who should receive the deduction?'))
      element(transfer,'p',t('Выберите пилота только для переноса списания. После подтверждения новый участник получит 24 часа на ответ. Рейтинг пока не изменится.','Choose a driver only for a transfer. Once confirmed, a new participant gets 24 hours to reply. Ratings stay unchanged for now.'))
      select=element(transfer,'select')
      select.setAttribute('aria-label',t('Пилот для переноса списания','Driver to charge'))
      element(select,'option',t('Выберите пилота гонки','Select a driver')).value=''
      for(const [id,name] of roster)if(id!==me&&id!==c.pilot)element(select,'option',name).value=id
      if(c.recipient&&!roster.has(c.recipient))element(select,'option',show(c.recipient)).value=c.recipient
      select.value=c.recipient||''
      if(!roster.size)element(transfer,'p',t('Не удалось загрузить пилотов. Обновите страницу.','Could not load drivers. Reload the page.'))
      refresh=button(transfer,t('Подтвердить выбор и обновить прогноз','Confirm driver and update preview'),async()=>{
        const id=select.value
        if(!id||id===c.recipient)return
        const msg=t('Пересчитать прогноз для ','Update the preview for ')+show(id)+'?'+(!c.notices[id]?t(' Пилот получит уведомление и 24 часа на ответ.',' The driver will be notified and have 24 hours to reply.'):'')
        if(confirm(msg))await send('preview',{recipient:id})
      })
      refresh.disabled=true
      select.onchange=()=>{
        const changed=select.value!==(c.recipient||'')
        refresh.disabled=!select.value||!changed
        if(grant)grant.disabled=changed
        if(deny)deny.disabled=changed
        hint.hidden=!changed
      }
    }
    const hint=element(node,'p',t('Выбор изменён. Подтвердите его выше или верните прежнее значение.','Selection changed. Confirm it above or restore the previous selection.'))
    hint.className='sr-note'
    hint.hidden=true
    if(q.possible){
      element(node,'h3',t('Если удовлетворить апелляцию','If you grant the appeal'))
      element(node,'small',t('Прогноз SR после этой гонки. Рейтинг ещё не изменился.','Projected SR after this race. Ratings have not changed yet.'))
      for(const [id,x] of Object.entries(q.changes)){
        const row=element(node,'div')
        row.className='sr-forecast'
        element(row,'span',show(id))
        const diff=Number(x.after)-Number(x.before)
        const score=element(row,'b',amount(x.before)+' → '+amount(x.after)+' SR')
        score.dataset.sign=diff>0?'up':diff<0?'down':'same'
      }
    }else if(!single)element(node,'p',t('Перенести списание невозможно. Если данные изменились, обновите список.','Transfer unavailable. Refresh the list if the evidence has changed.'))
    element(node,'p',t('При отказе все исходные списания сохранятся.','Denying the appeal keeps the original deductions.'))
    if(waiting)return
    const reason=field(node,t('Причина решения · увидят участники','Reason for decision · visible to participants'))
    reason.placeholder=t('Что видно на видео и почему вы приняли это решение?','What did the evidence show and why did you reach this decision?')
    const decide=async accept=>{
      if(!reason.value.trim()){reason.focus();throw Error(t('Укажите причину решения.','Explain your decision.'))}
      if(select&&select.value!==(c.recipient||''))throw Error(t('Подтвердите выбор пилота.','Confirm the selected driver.'))
      const question=accept?t('Удовлетворить апелляцию и отправить SR на пересчёт?','Grant the appeal and recalculate SR?'):t('Отклонить апелляцию и сохранить исходные списания?','Deny the appeal and keep the original deductions?')
      if(confirm(question+'\n№'+c.ticket.slice(0,8)+' · '+show(c.pilot)+'\n'+reason.value.trim())){
        if(grant)grant.disabled=true
        if(deny)deny.disabled=true
        try{await send('decide',{accept,reason:reason.value.trim(),quote:q.hash})}
        finally{if(grant)grant.disabled=false;if(deny)deny.disabled=false}
      }
    }
    if(q.possible)grant=button(node,t('Удовлетворить','Accept'),()=>decide(true),'positive')
    deny=button(node,t('Отклонить','Reject'),()=>decide(false),'negative')
  }

  let focus=requested||'',alerts=[]
  async function render(){
    const data=await post({action:mode,page,focus})
    const content=document.createDocumentFragment()
    const head=element(content,'header')
    element(head,'h2',t('Апелляции SR','SR appeals'))
    if(judge)button(head,t('К модерации','Moderation'),leave)
    else button(head,t('В кабинет','My account'),()=>location.assign((en?'/en':'')+'/account/'))
    const nav=element(content,'nav')
    const tab=async target=>{mode=target;page=0;filter='all';search='';await render()}
    button(nav,t('Мои дела','My cases'),()=>{focus='';return tab('mine')})
    if(judge)button(nav,t('Очередь судьи','Judge queue'),()=>{focus='';return tab('list')})
    for(const [i,b] of Array.from(nav.children).entries())b.setAttribute('aria-pressed',String(mode===(i?'list':'mine')))
    if(mode==='mine'){
      const help=element(content,'p',t('Чтобы подать апелляцию, откройте гонку и нажмите «Разбор SR» в своей строке. ','Open your race and choose SR details in your row to appeal. '))
      element(help,'a',t('Архив гонок','Race archive')).href=(en?'/en':'')+'/races/'
    }
    if(!data.items.length&&!focus)element(content,'p',t('Дел на этой странице нет.','No cases on this page.'))
    button(nav,t('Обновить','Refresh'),()=>{const open=dialog.querySelector('.sr-case[open]:not([hidden])');focus=open?.dataset.ticket||'';return render()})
    if(focus&&page===0&&!data.items.some(c=>c.ticket===focus))element(content,'p',t('Дело не найдено или недоступно этому аккаунту.','Case unavailable for this account.')).className='sr-note'
    if(mode==='list')element(content,'small',t('«К решению» показывает дела, где срок ответа уже истёк. Прогноз SR готовится автоматически.','To decide shows cases past the reply deadline. SR previews are automatic.'))
    const bar=element(content,'div')
    bar.className='sr-tools'
    const input=element(bar,'input')
    input.type='search'
    input.placeholder=t('Номер дела, пилот или гонка','Case, driver or race')
    input.setAttribute('aria-label',input.placeholder)
    input.value=search
    const tools=element(bar,'div')
    const count=element(bar,'small')
    count.setAttribute('aria-live','polite')

    const events={filed:t('Новая апелляция','Appeal filed'),affected:t('Вас указали участником','You were named as a participant'),reply:t('Ответ участника','Participant reply'),evidence:t('Новые материалы','New evidence'),decided:t('Решение судьи','Judge decision'),published:t('Изменения опубликованы','Changes published'),rejected:t('Отказ','Rejected')}
    const notifications=element(content,'details')
    notifications.hidden=!alerts.length
    element(notifications,'summary',t('Мои уведомления','My notifications')+' · '+alerts.length)
    for(const n of alerts)button(notifications,fmt(n.created)+' · '+(events[n.event]||n.event)+' №'+n.ticket.slice(0,8),async()=>{
      focus=n.ticket
      alerts=[]
      await tab('mine')
    })
    if(!data.items.length)element(content,'p',t('Обращений пока нет','No cases yet'))
    const groups=new Map()
    for(const c of data.items){
      const key=c.race+c.item
      if(!groups.has(key))groups.set(key,element(content,'section'))
      await card(groups.get(key),c,data.now)
    }
    const boxes=[...content.querySelectorAll('.sr-case')]
    const apply=()=>{
      const found=boxes.filter(box=>box.dataset.find.includes(search.trim().replace(/^№/,'').toLowerCase()))
      for(const box of boxes)box.hidden=!found.includes(box)||(filter!=='all'&&box.dataset.kind!==filter)
      for(const btn of tools.children){
        const k=btn.dataset.group
        btn.setAttribute('aria-pressed',String(filter===k))
        btn.textContent=labels[filters.indexOf(k)]+' · '+found.filter(b=>k==='all'||b.dataset.kind===k).length
      }
      count.textContent=t('Показано на странице ','Shown on page ')+boxes.filter(b=>!b.hidden).length+' / '+boxes.length
    }
    for(const k of filters){
      if(k==='decision'&&mode!=='list')continue
      const btn=button(tools,'',()=>{filter=k;apply()})
      btn.dataset.group=k
    }
    input.oninput=()=>{search=input.value;apply()}
    apply()
    if(page>0)button(nav,t('Назад','Back'),async()=>{page--;await render()})
    if(data.more)button(nav,t('Далее','Next'),async()=>{page++;await render()})
    if(!focus&&mode==='mine'&&boxes.length===1)boxes[0].open=true
    dialog.replaceChildren(content)
    dialog.scrollTop=0
  }
  async function start(){
    if(opening||document.getElementById('o50-open'))return
    opening=true
    try{
      user=await fetch(auth+'/v1/me',{credentials:'include',cache:'no-store'}).then(r=>r.json())
      if(!user?.authenticated||!user.linked||!user.csrf_token){
        if(requested||inline){
          const note=element(document.body,'p',t('Для просмотра апелляции войдите и привяжите профиль.','Sign in and link your profile to see the appeal.'))
          note.className='sr-login'
        }
        return
      }
      alerts=(await post({action:'inbox'}).catch(()=>({items:[]}))).items||[]
      dialog.textContent=t('Загрузка…','Loading…')
      navigation()
      new MutationObserver(navigation).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']})
      if(!inline)return
      try{
        const rights=await fetch(auth+'/v1/reports/me',{credentials:'include',cache:'no-store'})
        if(!rights.ok&&rights.status!==403)throw Error(t('Не удалось проверить доступ. Обновите страницу.','Cannot verify access. Reload the page.'))
        judge=rights.ok&&(await rights.json()).judge===true
        mode=judge&&querySR.get('view')!=='mine'?'list':'mine'
        await render()
        if(alerts.length&&dialog.isConnected)await post({action:'seen',through:alerts[0].id}).catch(()=>{})
      }catch(e){dialog.textContent=e.message;button(dialog,t('Повторить','Retry'),()=>location.reload())}
    }finally{opening=false}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>start().catch(()=>{}))
  else start().catch(()=>{})
})()

