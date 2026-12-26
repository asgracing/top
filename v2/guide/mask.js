const $ = selector => document.querySelector(selector);
const $$ = (selector,root) => [...root.querySelectorAll(selector)];
const narrow = () => matchMedia('(max-width:600px)').matches;

export function createMask(panel, signal) {
  const tip = panel('#tip');
  const mark = panel('#mark');
  let focusEl, activeTarget, step, menu, phase, closed = true;

  const clip=(n,l,h)=>Math.max(l,Math.min(n,h));
  function union(a,b){
    return {left:Math.min(a.left,b.left),top:Math.min(a.top,b.top),right:Math.max(a.right,b.right),bottom:Math.max(a.bottom,b.bottom)};
  }
  // Follow the contents of a flex row, leaving its unused area dimmed.
  function anchors(){
    if(step.id==='entry'){
      const body=focusEl.closest('.modal-body');
      const available=innerHeight-(body?.getBoundingClientRect().top||0);
      if(innerWidth<700 && focusEl.offsetHeight+tip.offsetHeight+55>available){
        const access=focusEl.children[2];
        if(access)return [access];
      }
    }
    const group=step.id==='session'?':scope > span':step.id==='scores'?'[data-rating]':'';
    if(group){
      const items=$$(group,focusEl);
      if(items.length)return items;
    }
    const last=step.end && $(step.end);
    return last?.offsetHeight?[focusEl,last]:[focusEl];
  }
  let maskFrame=0;
  const observed=new Set();
  // The membership block above the ranking can grow after a mobile navigation.
  const sizes = new ResizeObserver(() => {
    if (!closed && !menu) place(true);
  });
  function stopMask(){
    cancelAnimationFrame(maskFrame);
    maskFrame=0;
    sizes.disconnect();
    observed.clear();
  }
  // ResizeObserver misses transforms. Sample through the last frame of each finite entrance animation.
  function followMotion(){
    maskFrame=0;
    if(closed||!focusEl?.isConnected)return;
    if(!menu)place();
    const moving=[...observed].some(node=>node.getAnimations().some(anim=>
      (anim.pending||anim.playState==='running')&&Number.isFinite(anim.effect?.getComputedTiming().endTime)
    ));
    if(moving)maskFrame=requestAnimationFrame(followMotion);
  }
  function watchMask(){
    stopMask();
    const nodes=new Set([...anchors(),focusEl,activeTarget].filter(Boolean));
    for(const item of nodes){
      for(let el=item; el&&el!==document.documentElement; el=el.parentElement){
        if(observed.has(el))break;
        observed.add(el);
        sizes.observe(el);
      }
    }
    sizes.observe(tip);
    maskFrame=requestAnimationFrame(followMotion);
  }
  function motionChanged(event){
    if(!closed&&!maskFrame&&observed.has(event.target)){
      maskFrame=requestAnimationFrame(followMotion);
    }
  }
  for(const event of ['animationstart','animationend','animationcancel','transitionrun','transitionend','transitioncancel']){
    document.addEventListener(event,motionChanged,{capture:true,signal});
  }
  function fitBox(el){
    const r=el.getBoundingClientRect();
    let l=0,t=0,b=innerHeight,w=innerWidth;
    for(let node=el.parentElement;node&&node!==document.body;node=node.parentElement){
      const style=getComputedStyle(node);
      if(/auto|scroll|clip|hidden/.test(style.overflowX)){const box=node.getBoundingClientRect();l=Math.max(l,box.left);w=Math.min(w,box.right)}
      if(/auto|scroll|clip|hidden/.test(style.overflowY)){const box=node.getBoundingClientRect();t=Math.max(t,box.top);b=Math.min(b,box.bottom)}
    }
    return {left:Math.max(l,r.left),top:Math.max(t,r.top),right:Math.min(w,r.right),bottom:Math.min(b,r.bottom)};
  }
  function pan(el,delta){
    for(let n=el.parentElement;n&&n!==document.body;n=n.parentElement){
      if(/auto|scroll/.test(getComputedStyle(n).overflowY)&&n.scrollHeight>n.clientHeight+1){
        const y=n.scrollTop;n.scrollBy({top:delta,behavior:'instant'});
        if(Math.abs(n.scrollTop-y)>1)return;
      }
    }
    window.scrollBy({top:delta,behavior:'instant'});
  }
  function place(recenter=false){
    if(closed||(!menu&&!focusEl?.isConnected))return;
    const vp=window.visualViewport;
    const W=vp?.width||innerWidth,H=vp?.height||innerHeight,x0=vp?.offsetLeft||0,y0=vp?.offsetTop||0;
    const edge=11,gap=18;
    tip.style.maxHeight=Math.max(130,H-edge*2)+'px';tip.style.overflow='visible';
    const w=tip.offsetWidth,h=tip.offsetHeight;
    if(tip.scrollHeight>H-2*edge)tip.style.overflow='auto';
    const dot=panel('#aim');dot.hidden=true;
    if(menu){
      Object.assign(mark.style,{left:'0px',top:'0px',width:'0px',height:'0px'});
      Object.assign(tip.style,{left:x0+(W-w)/2+'px',top:y0+Math.max(edge,(H-h)/2)+'px'});
      tip.dataset.at='center';return;
    }
    const targets=anchors();
    const el=targets[0];
    if(recenter){
      if(step.nav||step.id==='finish'){
        if(narrow()&&phase>0&&step.nav)el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
        else {window.scrollTo({top:0,behavior:'instant'});el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})}
      }else{
        el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        const raw=targets.map(node=>node.getBoundingClientRect()).reduce(union);
        const side=Math.max(raw.left,W-raw.right)>w+gap+edge;
        const size=raw.bottom-raw.top;
        const scrollTop=el.closest('.modal-body')?.getBoundingClientRect().top||0;
        const desired=Math.max(scrollTop+12,y0+Math.max(18,(H-size-(side?0:h+gap))/2));
        pan(el,raw.top-desired);
      }
    }
    const bounds=targets.map(fitBox).reduce(union);
    // Keep the outside stroke visible without clipping the target.
    const padding=5;
    const outline=1;
    const l=clip(bounds.left-padding,x0+outline,x0+W-outline);
    const r=clip(bounds.right+padding,x0+outline,x0+W-outline);
    let t=clip(bounds.top-padding,y0+outline,y0+H-outline);
    let b=clip(bounds.bottom+padding,y0+outline,y0+H-outline);
    let x=(l+r-w)/2, y=(t+b-h)/2, at='below';
    const right=x0+W-r, left=l-x0, below=y0+H-b,above=t-y0;
    if(W>740&&Math.max(left,right)>=w+gap+edge&&!step.nav){
      at=right>=left?'right':'left'; x=at==='right'?r+gap:l-gap-w;
    } else if(below>=h+gap+edge){y=b+gap}
    else if(above>=h+gap+edge){at='above';y=t-gap-h}
    else {
      const key=activeTarget.getBoundingClientRect();
      const mid=(key.top+key.bottom)/2;
      if(mid<y0+H/2){y=y0+H-edge-h;b=Math.min(b,y-gap);t=Math.min(t,b-18)}
      else {at='above';y=y0+edge;t=Math.max(t,y+gap+h);b=Math.max(b,t+18)}
    }
    x=clip(x,x0+edge,x0+W-edge-w);y=clip(y,y0+edge,y0+H-edge-h);
    Object.assign(mark.style,{left:l+'px',top:t+'px',width:Math.max(1,r-l)+'px',height:Math.max(1,b-t)+'px'});
    Object.assign(tip.style,{left:x+'px',top:y+'px'});
    tip.dataset.at=at;
    if(step.nav||step.action||step.tap||step.id==='laps'){
      const target=step.id==='laps'?$('.is-lap select'):activeTarget;
      if(!target?.isConnected)return;
      // The driver name varies in length. Put the hint on the cell edge, never over the name.
      const name = step.id === 'find' && target.querySelector('.col-driver');
      const box = fitBox(name || target);
      const ax = box.right - (name ? 10 : 4);
      const ay = name ? box.top : box.top + 3;
      dot.hidden=!target.offsetHeight||ax<l||ax>r||ay<t||ay>b;
      dot.style.left=(ax-5.5)+'px';dot.style.top=(ay-5.5)+'px';
    }
    const vertical=at==='above'||at==='below';
    tip.style.setProperty('--pin',(vertical?clip((l+r)/2-x,24,w-24):clip((t+b)/2-y,22,h-22))-7+'px');
  }

  const followScroll = () => {
    if (!closed && !menu) place();
  };
  document.addEventListener('scroll', followScroll, {capture: true, passive: true, signal});
  window.visualViewport?.addEventListener('resize', () => place(true), {signal});
  window.visualViewport?.addEventListener('scroll', followScroll, {signal});
  signal.addEventListener('abort', () => {
    closed = true;
    stopMask();
  });
  return (current, target, action, stage, recenter = true) => {
    step = current;
    focusEl = target;
    activeTarget = action || target;
    phase = stage;
    menu = !target;
    closed = false;
    stopMask();
    mark.classList.toggle('soft', menu);
    place(recenter);
    if (!menu) watchMask();
  };
}
