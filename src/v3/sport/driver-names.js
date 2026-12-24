// Every name the pilot raced under, from /v3/api/names, as a dropdown next to the profile name.
// The list is a popover: the profile header clips its content for the effects, and only the top layer is free of that.
;(()=>{
 if(document.documentElement.dataset.v2Page!=='driver')return
 const id=new URLSearchParams(location.search).get('id')||''
 if(!/^drv_[0-9a-f]{12}$/.test(id))return
 const en=document.documentElement.lang.startsWith('en')
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
 const date=d=>{const [y,m,day]=d.split('-');return day+'.'+m+'.'+y}
 const races=n=>en?n+(n===1?' race':' races'):n+' '+(n%10===1&&n%100!==11?'гонка':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'гонки':'гонок')
 let names=null
 let asked=false
 const style=()=>{
  if(document.getElementById('asg-names-style'))return
  const s=document.createElement('style')
  s.id='asg-names-style'
  s.textContent='.asg-names{display:inline-block;margin-left:.35em;vertical-align:middle;font-size:max(.45em,13px);font-weight:500}'+
   '.asg-names>button{position:relative;font:inherit;color:inherit;background:none;cursor:pointer;padding:.1em .45em;border:1px solid currentColor;border-radius:.4em;opacity:.7}'+
   '.asg-names>button::after{content:"";position:absolute;inset:-9px -6px}'+
   '.asg-names>button:hover,.asg-names>button[aria-expanded=true]{opacity:1}'+
   '.asg-names ul{position:fixed;inset:auto;box-sizing:border-box;min-width:min(16em,calc(100vw - 16px));max-width:calc(100vw - 16px);overflow:auto;overscroll-behavior:contain;'+
   'margin:0;padding:.5em 0;list-style:none;font-size:15px;line-height:1.35;letter-spacing:normal;text-transform:none;text-shadow:none;'+
   'background:var(--panel,#151a22);color:var(--text,#e8edf5);border:1px solid rgba(255,255,255,.12);border-radius:.6em;box-shadow:0 .6em 2em rgba(0,0,0,.45)}'+
   '.asg-names li{padding:.35em .9em;overflow-wrap:anywhere}.asg-names li b{display:block;font-weight:600}.asg-names li span{opacity:.65;font-size:.9em}'+
   '.asg-names .asg-names-title{opacity:.6;font-size:.85em;padding-bottom:.25em}'
  document.head.append(s)
 }
 // Keeps the list at the button and inside the window: below it, or above when there is more room there.
 const place=(button,list)=>{
  const at=button.getBoundingClientRect()
  const gap=6
  const edge=8
  const below=innerHeight-at.bottom-gap-edge
  const above=at.top-gap-edge
  list.style.maxHeight=''
  const up=list.offsetHeight>below&&above>below
  list.style.maxHeight=Math.max(80,up?above:below)+'px'
  list.style.left=Math.max(edge,Math.min(at.left,document.documentElement.clientWidth-list.offsetWidth-edge))+'px'
  list.style.top=(up?at.top-gap-list.offsetHeight:at.bottom+gap)+'px'
 }
 const render=h=>{
  style()
  const box=document.createElement('span')
  box.className='asg-names'
  const title=en?'Previous names':'Прежние имена'
  box.innerHTML='<button type="button" popovertarget="asg-names-list" aria-expanded="false" aria-label="'+title+'" title="'+title+'">▾ '+names.length+'</button>'+
   '<ul id="asg-names-list" popover><li class="asg-names-title">'+
   (en?'Raced as':'Выступал как')+'</li>'+names.map(n=>'<li><b>'+esc(n.name)+'</b><span>'+
   (n.first===n.last?date(n.first):date(n.first)+' — '+date(n.last))+' · '+races(n.races)+'</span></li>').join('')+'</ul>'
  const button=box.firstChild
  const list=box.lastChild
  // The browser itself closes a popover on Escape and on a click elsewhere.
  const follow=e=>{if(e.target!==list)place(button,list)}
  // The toggle event comes after the list is shown, so it stays invisible until it has its place.
  list.addEventListener('beforetoggle',e=>{if(e.newState==='open')list.style.visibility='hidden'})
  list.addEventListener('toggle',e=>{
   const open=e.newState==='open'
   button.setAttribute('aria-expanded',String(open))
   const listen=open?addEventListener:removeEventListener
   listen('scroll',follow,true)
   listen('resize',follow)
   if(open)place(button,list)
   list.style.visibility=''
  })
  h.append(box)
 }
 const mount=()=>{
  const h=document.querySelector('.profile-heading h1')
  if(!h||h.querySelector('.asg-names'))return
  if(names){
   if(names.length>1)render(h)
   return
  }
  if(asked)return
  asked=true
  fetch('/v3/api/names/'+id,{credentials:'omit',signal:AbortSignal.timeout(5000)})
   .then(r=>r.ok?r.json():null)
   .then(j=>{names=Array.isArray(j?.names)?j.names:[];mount()})
   .catch(()=>{names=[]})
 }
 new MutationObserver(mount).observe(document.documentElement,{childList:true,subtree:true})
 mount()
})()

