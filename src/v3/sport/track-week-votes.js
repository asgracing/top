// Votes of subscribers for the "Track of the week" (O-78) on the support page: a line in every plan, a section above
// the plans and a note about the trial. The rules live in asg-auth (track_week_votes.py); this is only their description.
;(()=>{
 if(!/^\/(en\/)?support\/(index\.html)?$/.test(location.pathname))return
 const en=document.documentElement.lang.startsWith('en')
 const text=(ru,english)=>en?english:ru
 const page=(en?'/en':'')+'/servers/track-week/'
 const levels=[
  ['supporter','Supporter',text('1 голос за «Трассу недели»','1 vote for the Track of the week'),text('голос','vote'),'cota','#b5d6ee'],
  ['vip','VIP',text('2 голоса за «Трассу недели»','2 votes for the Track of the week'),text('голоса','votes'),'silverstone','#f6c76a'],
  ['pro','PRO',text('3 голоса за «Трассу недели»','3 votes for the Track of the week'),text('голоса','votes'),'suzuka','#c4adff'],
 ]
 function mount(){
  const plans=document.querySelector('#support-content .plans-section')
  if(!plans||plans.querySelector('[data-track-votes]'))return
  for(const [id,,line] of levels){
   const list=plans.querySelector('.plan.'+id+' ul')
   if(!list)continue
   const item=document.createElement('li')
   item.dataset.trackVotes=''
   item.textContent=line
   list.append(item)
  }
  const trial=plans.querySelector('.plans + .caption')
  if(trial)trial.append(' '+text('Голоса за «Трассу недели» пробный доступ не даёт.','The trial does not include votes for the Track of the week.'))
  const section=document.createElement('section')
  section.id='track-week'
  section.className='section'
  section.innerHTML='<div class="section-intro"><div><p class="eyebrow">'+text('Трасса недели · Supporter и выше','Track of the week · Supporter and above')+'</p><h2>'+text('Голосуй за трассу.<br><em>Меняй шансы рулетки.</em>','Vote for a track.<br><em>Change the odds.</em>')+'</h2></div><p>'
   +text('Каждую неделю рулетка выбирает трассу для сервера «Трасса недели». Голос добавляет выбранной трассе 1% шанса. Отдай все голоса одной трассе или раздели между несколькими и меняй выбор до воскресенья, 18:50 МСК.','Every week a draw picks the track for the Track of the week server. A vote adds 1% to the chance of a track. Give all votes to one track or split them, and change your choice until Sunday, 18:50 MSK.')
   +'</p></div><div class="twVotes">'+levels.map(([,name,,word,track,color],i)=>'<article style="--accent:'+color+'"><img loading="lazy" alt="" src="/assets/v2-light/tracks/'+track+'.webp"><h3>'+name+'</h3><p class="twCount"><b>'+(i+1)+'</b> '+word+'</p><p>'+text('Каждую неделю, до +'+(i+1)+'% к шансу трассы','Every week, up to +'+(i+1)+'% to the chance of a track')+'</p></article>').join('')
   +'</div><div class="twFoot"><p>'+text('Все голоса вместе дают не больше половины шанса, поэтому выпасть может любая трасса. Если голосов больше 50, каждый весит чуть меньше 1%.','All votes together make up at most half of the chance, so any track can win. With more than 50 votes each one weighs slightly less than 1%.')+'</p><a class="button primary" href="'+page+'">'+text('Проголосовать','Vote')+' →</a></div>'
  // Own rules instead of the page's .race-showcase: that one is tied to a photo of a car and to a word in the last card.
  const style=document.createElement('style')
  style.textContent=`
#support-content #track-week{scroll-margin-top:12px}
#support-content #track-week .twVotes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
#support-content #track-week .twVotes article{position:relative;isolation:isolate;overflow:hidden;display:flex;flex-direction:column;min-height:270px;padding:24px;border:1px solid #415261;border-top:3px solid var(--accent);border-radius:8px;background:#101922}
#support-content #track-week .twVotes img{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover}
#support-content #track-week .twVotes article::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,#08111acc 0,#08111a40 34%,#08111aeb 78%),linear-gradient(90deg,#08111a99,#08111a00 70%)}
#support-content #track-week .twVotes h3{margin:0 0 auto;font-size:22px;line-height:1.2;color:var(--accent)}
#support-content #track-week .twVotes p{margin:0;font-size:15px;line-height:1.45;color:#dbe5ee}
#support-content #track-week .twVotes .twCount{margin-bottom:6px;font-size:24px;font-weight:700;line-height:1;color:#fff}
#support-content #track-week .twVotes b{margin-right:4px;font-size:64px;line-height:1;color:#fff}
#support-content #track-week .twFoot{display:flex;align-items:center;justify-content:space-between;gap:24px;margin-top:22px}
#support-content #track-week .twFoot p{max-width:760px;margin:0;font-size:14px;line-height:1.5;color:#a9bac9}
#support-content #track-week .twFoot .button{flex:none}
@media(max-width:800px){
#support-content #track-week .twVotes{grid-template-columns:1fr;gap:14px}
#support-content #track-week .twVotes article{min-height:210px;padding:20px}
#support-content #track-week .twFoot{flex-direction:column;align-items:stretch;gap:16px}
#support-content #track-week .twFoot .button{text-align:center;justify-content:center}
}`
  section.prepend(style)
  plans.before(section)
  if(location.hash==='#track-week')section.scrollIntoView({block:'start',behavior:'instant'})
 }
 let scheduled=false
 const watch=()=>{
  new MutationObserver(()=>{
   if(scheduled)return
   scheduled=true
   requestAnimationFrame(()=>{scheduled=false;mount()})
  }).observe(document.body,{childList:true,subtree:true})
  mount()
 }
 if(document.body)watch()
 else document.addEventListener('DOMContentLoaded',watch,{once:true})
})()

