// On a phone the links of the header move into the menu panel: there is no second copy of them.
export function createMobileNavigation({header,host}) {
  const nav=header.querySelector('.navigation'),media=matchMedia('(max-width:600px)');
  const button=document.getElementById('v2-menu-trigger'),panel=document.getElementById('v2-mobile-menu');
  const [head,body,settings]=panel.children,exit=head.querySelector('button');
  const items=[nav,...host.querySelectorAll('.version-switch,.v2-language')].map(node=>{
    const placeholder=document.createComment('desktop navigation position');node.before(placeholder);return {node,placeholder};
  });
  function close(focus=false) {
    if(panel.matches(':popover-open'))panel.hidePopover();
    button.setAttribute('aria-expanded','false');
    nav.querySelectorAll('details[open]').forEach(group=>group.open=false);
    if(focus)button.focus({preventScroll:true});
  }
  function place() {
    // Use the space above the profile if the last menu row would be clipped.
    const height=panel.scrollHeight+panel.offsetHeight-panel.clientHeight;
    const top=Math.max(8,Math.min(header.getBoundingClientRect().bottom+6,innerHeight-height-8));
    panel.style.top=top+'px';
    panel.style.maxHeight=`calc(100dvh - ${top+8}px)`;
  }
  function layout() {
    close();
    for(const {node,placeholder} of items)media.matches?(node===nav?body:settings).append(node):placeholder.after(node);
  }
  button.addEventListener('click',()=>{
    if(panel.matches(':popover-open')){close(true);return;}
    panel.showPopover();place();button.setAttribute('aria-expanded','true');exit.focus({preventScroll:true});
  });
  panel.addEventListener('toggle',()=>button.setAttribute('aria-expanded',String(panel.matches(':popover-open'))));
  exit.addEventListener('click',()=>close(true));
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close(true);}});
  let openedReference=false;
  panel.addEventListener('click',event=>{
    if(event.target.closest('a,.navigation button')){
      openedReference=Boolean(event.target.closest('[data-modal]'));close();
    }
  });
  document.getElementById('v2-modal')?.addEventListener('close',()=>{
    if(openedReference&&media.matches)button.focus({preventScroll:true});openedReference=false;
  });
  window.addEventListener('resize',()=>{if(panel.matches(':popover-open'))place();});
  media.addEventListener('change',layout);layout();
  return {close};
}
