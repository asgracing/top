import {episode,road,duration,stills} from './episodes.js';
import {car,bodyCoordinate,clock} from './replay-flat.js';

const colors=['#50bbff','#ffce45'];
const rule=['4.1','4.2','4.1','4.1','4.2','4.1'];
const order=[0,1,3,2,4,5];

// Each event marks a point in the leader's progress. The timeline uses elapsed time.
function moments(turn,mode,tx) {
  const left=tx('Влево','Left'), right=tx('Вправо','Right');
  const first=turn?right:left, second=turn?left:right;
  const normal=turn?tx('Вдоль левого края','Stay on the left'):tx('Переход влево','Move to the left');
  const defence=tx('Защита','Defence');
  const base=[.33,-1,normal,tx('Гоночная линия','Racing line')];
  const block=[.515,1,defence+' №1',right];
  return [
    [base,[.54,1,tx('Атака справа','Attack on right'),tx('Пилот 2','Driver 2')],[.72,-1,tx('Без защиты','No defence'),tx('Пилот 1 держит линию','Driver 1 holds line')]],
    [base,block,[.756,-1,tx('Возврат','Return'),tx('Слева ≥ 1 авто','Gap ≥ 1 car')]],
    [[.275,turn?1:-1,tx('Атака','Attack'),first],[.435,turn?-1:1,defence+' №1',first],[.56,turn?1:-1,tx('Смена стороны','Switch sides'),second],[.707,turn?-1:1,defence+' №2',second,true]],
    [base,[.52,1,tx('Без защиты','No defence'),tx('Пилот 2 сзади','Driver 2 behind')],[.69,-1,defence+' №1',right]],
    [base,block,[.63,1,tx('Пилот 2','Driver 2'),tx('Сбрасывает газ','Lifts off')],[.757,-1,tx('Нет места','No room'),tx('Слева < 1 авто','Gap < 1 car'),true]],
    [[.29,-1,normal,tx('Гоночная линия','Racing line')],[.433,-1,defence+' №1',right],[.555,1,tx('Пилот 2','Driver 2'),tx('Ещё правее','Moves further right')],[.613,-1,tx('Пилот 1','Driver 1'),tx('Едет прямо','Holds line')],[.721,1,defence+' №2',tx('Снова вправо','Right again'),true]]
  ][mode];
}

function sample(track,ms) {
  const i=Math.min(Math.floor(ms/50),track.length-2);
  const a=track[i],b=track[i+1],u=ms/50-i;
  const x=bodyCoordinate(a.x,b.x,a.vx,b.vx,50,u);
  const y=bodyCoordinate(a.y,b.y,a.vy,b.vy,50,u);
  const angle=Math.atan2(a.vx+(b.vx-a.vx)*u,-a.vy-(b.vy-a.vy)*u);
  return {x,y,angle};
}

// Cache the asphalt, markings and event captions. Only the traces and cars move.
function backdrop(w,h,ratio,geo,events,turn,mode,tx) {
  const sheet=document.createElement('canvas');
  sheet.width=w*ratio;
  sheet.height=h*ratio;
  const g=sheet.getContext('2d');
  g.scale(ratio,ratio);
  const small=w<470, mid=w/2, scale=Math.min(w*.29,h*.322)/road;
  const y=t=>h*(1-t);
  const center=t=>mid+geo.center(t)*scale;
  const half=road*scale/2;
  const path=(fn,start,end,color,width,dash=[])=>{
    g.beginPath();
    const count=Math.max(1,Math.ceil((end-start)*200));
    for(let i=0;i<=count;i++){
      const t=start+i/count*(end-start);
      g.lineTo(fn(t),y(t));
    }
    g.setLineDash(dash);
    g.strokeStyle=color;
    g.lineWidth=width;
    g.stroke();
    g.setLineDash([]);
  };
  g.fillStyle='#0b1824';
  g.fillRect(0,0,w,h);
  for(const [width,color] of [[50,'#203c3d'],[38,'#33554d'],[18,'#242f38'],[2,'#424c58']]){
    // Follow both edges at the bends so there is no seam across the asphalt.
    g.beginPath();
    for(let i=0;i<=200;i++)g.lineTo(center(i/200)-half-width/2,y(i/200));
    for(let i=200;i>=0;i--)g.lineTo(center(i/200)+half+width/2,y(i/200));
    g.fillStyle=color;
    g.fill();
  }
  for(const side of [-1,1]){
    const edge=t=>center(t)+side*half;
    path(edge,0,1,'#e2edf4',2);
    path(t=>edge(t)-side*half*.31,0,1,'#303d4877',scale*1.3);
    path(t=>edge(t)-side*half*.49,0,1,'#303d4877',scale*.9);
    for(const [from,to] of [[0,.235],[.82,1]]){
      if(side!==(from?-1:turn?-1:1)) continue;
      path(t=>edge(t)+side*5,from,to,'#e2e2dd',7);
      path(t=>edge(t)+side*5,from,to,'#d44b57',7,[9,9]);
    }
  }
  let seed=99;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<h*half*.5;i++){
    const t=random();
    g.fillStyle=i%2?'#ffffff0d':'#00000012';
    g.fillRect(center(t)+(random()-.5)*(2*half+28),y(t),1,1.5);
  }
  if(mode===1||mode===4){
    const gap=half+geo.lane(.8,1)*road*scale-scale;
    g.fillStyle=mode===1?'#45ffbd70':'#ff405bba';
    g.fillRect(mid-half+1,y(.817),gap,h*.084);
  }
  g.lineWidth=1.5;
  g.strokeStyle='#d5dee8aa';
  g.setLineDash([5,5]);
  g.beginPath();
  g.moveTo(mid-half,y(.82));
  g.lineTo(mid+half,y(.82));
  g.stroke();
  g.setLineDash([]);
  const trace=(ctx,n,end,dashed)=>{
    const color=colors[n-1];
    const xs=t=>mid+geo.x(t,n)*scale;
    if(dashed)path(xs,0,end,color+'99',2,[4,4]);
    else {
      ctx.strokeStyle=color;
      ctx.lineWidth=2.6;
      ctx.beginPath();
      for(let i=0;i<=160;i++){
        const t=end*i/160;
        ctx.lineTo(xs(t),y(t));
      }
      ctx.stroke();
    }
  };
  trace(g,2,.82,true);
  trace(g,1,.82,true);
  const names=turn?['T6   LESMO 1','T7   LESMO 2']:['T10   ASCARI','T11   PARABOLICA'];
  const note=([t,side,title,sub,bad],active=false)=>{
    const edge=center(t)+side*half, line=small?13:35;
    const x=edge+side*(line+6), cy=y(t);
    const ink=bad?'#ff7d92':active?'#69e5c1':'#eaf3fc';
    g.strokeStyle=bad?'#ff8296':active?'#69e5c1':'#63839b';
    g.beginPath();
    g.moveTo(edge,cy);
    g.lineTo(edge+side*line,cy);
    g.stroke();
    g.fillStyle=ink;
    g.beginPath();
    g.arc(edge,cy,active?4:2.5,0,2*Math.PI);
    g.fill();
    const space=Math.max(1,(side<0?x:w-x)-7);
    g.textAlign=side<0?'right':'left';
    g.font='700 '+(small?11:14)+'px Manrope,Arial';
    g.fillText(title,x,cy-(sub?2:-4),space);
    if(sub){
      g.fillStyle=bad?'#ff96a8':'#a1b7c9';
      g.font=(small?10:12)+'px Manrope,Arial';
      g.fillText(sub,x,cy+13,space);
    }
  };
  events.forEach(e=>note(e));
  note([.935,-1,names[1]]);
  note([.82,1,tx('Торможение','Braking')]);
  note([.075,turn?-1:1,names[0]]);
  return (ctx,ms)=>{
    ctx.drawImage(sheet,0,0,w,h);
    const cars=geo.tracks.map(track=>sample(track,ms));
    const t=-cars[0].y/80;
    const active=events.findLast(e=>e[0]<=t);
    if(active){
      ctx.fillStyle=active[4]?'#ff6681':'#64eac1';
      const xx=center(active[0])+active[1]*half;
      ctx.beginPath();
      ctx.arc(xx,y(active[0]),4,0,2*Math.PI);
      ctx.fill();
    }
    cars.forEach((p,i)=>trace(ctx,i+1,-p.y/80,false));
    for(const i of [1,0]){
      const p=cars[i], px=mid+p.x*scale, py=y(-p.y/80);
      ctx.save();
      ctx.translate(px,py);
      ctx.rotate(p.angle);
      ctx.scale(scale,scale);
      ctx.fillStyle='#08131f';
      ctx.fillRect(-.92,-2.16,1.84,4.35);
      car(ctx,0,0,0,colors[i],scale,t>=.815||(i===1&&mode===4&&t>.695));
      ctx.restore();
    }
    return active;
  };
}

// Keep playback scoped to this tab. No timers or canvases survive dialog close.
export function mountExamples(root,lang,signal,{turn,mode},onSelect) {
  const tx=(ru,en)=>lang==='en'?en:ru;
  const turns=tx(['Аскари → Параболика','Лесмо 1 → Лесмо 2'],['Ascari → Parabolica','Lesmo 1 → Lesmo 2']);
  const titles=tx(['Обычная линия','Защита и возврат','Два перекрытия','Идеальная линия → защита','Возврат без места','Две защиты вправо'],
    ['Normal line','Defend and return','Blocking both sides','Racing line → defence','No room on return','Two moves to the right']);
  const yes=tx('Разрешено','Allowed'), no=tx('Запрещено','Prohibited');
  const list=(arr,attr,ids)=>ids.map(i=>`<button type="button" data-${attr}="${i}">${arr[i]}</button>`).join('');
  root.innerHTML=`<div class="ex-head"><h3>${tx('Правило одной смены траектории','The one-move rule')}</h3>
    <span>MONZA  ·  ${tx('Учебный повтор','Training replay')}</span></div>
    <div class="ex-layout">
      <div class="ex-choices">
        <div class="ex-turns" role="group" aria-label="Monza">${list(turns,'turn',[0,1])}</div>
        <div class="ex-cases">
          <div><h4>${yes}</h4>${list(titles,'case',order.slice(0,3))}</div>
          <div><h4>${no}</h4>${list(titles,'case',order.slice(3))}</div>
        </div>
      </div>
      <div class="ex-view">
        <div class="ex-hud"><span>${tx('Пилот 1','Driver 1')}</span><span>${tx('Пилот 2','Driver 2')}</span>
        <small>${tx('↑ По ходу движения · без масштаба','↑ Direction of travel · not to scale')}</small></div>
        <canvas role="img"></canvas>
        <div class="ex-stage"></div>
        <div class="ex-controls">
          <button type="button" data-play></button>
          <button type="button" data-reverse aria-label="${tx('Воспроизвести назад','Play backwards')}">◀◀</button>
          <input type="range" min="0" max="7500" step="1" aria-label="${tx('Ход эпизода','Replay position')}">
          <output></output>
          <select aria-label="${tx('Скорость повтора','Playback speed')}"><option value=".25">0.25×</option><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select>
        </div>
      </div>
      <section class="ex-summary" aria-live="polite"><strong></strong><p></p></section>
    </div>`;
  const get=s=>root.querySelector(s);
  const canvas=get('canvas'),ctx=canvas.getContext('2d');
  const range=get('input'),play=get('[data-play]'),reverse=get('[data-reverse]');
  const stage=get('.ex-stage'),time=get('output'),rate=get('select');
  let geo,events,draw,ms=0,preview=true,frame=0,way=0,previous=0;
  function paint() {
    if(!draw)return;
    const event=draw(ctx,ms);
    const label=event?event[2]+' · '+event[3]:tx('Выход из поворота','Corner exit');
    stage.textContent=ms>=duration && !event?.[4]?tx('Начало замедления','Braking begins'):label;
    stage.classList.toggle('is-bad',!!event?.[4]);
    time.value=clock(ms)+'.'+Math.floor(ms%1000/100)+' / 00:07.5';
    range.value=ms;
    range.setAttribute('aria-valuetext',time.value+' · '+stage.textContent);
    range.style.setProperty('--elapsed',ms/duration*100+'%');
    play.textContent=way?tx('Ⅱ  Пауза','Ⅱ  Pause'):ms===duration?tx('↻  Повтор','↻  Replay'):tx('▶  Пуск','▶  Play');
  }
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio,2);
    canvas.width=w*ratio;
    canvas.height=h*ratio;
    ctx.scale(ratio,ratio);
    draw=backdrop(w,h,ratio,geo,events,turn,mode,tx);
    paint();
  }
  function stop() {
    cancelAnimationFrame(frame);
    way=0;
    reverse.setAttribute('aria-pressed','false');
    paint();
  }
  function step(now) {
    if(!root.isConnected||root.closest('[hidden]'))return stop();
    if(now<=previous){
      frame=requestAnimationFrame(step);
      return;
    }
    ms=Math.max(0,Math.min(duration,ms+way*Math.min(250,now-previous)*Number(rate.value)));
    previous=now;
    if(ms===0||ms===duration)return stop();
    paint();
    frame=requestAnimationFrame(step);
  }
  function run(direction) {
    if((way&&direction===1)||way===direction)return stop();
    cancelAnimationFrame(frame);
    if(direction===1&&(preview||ms===duration))ms=0;
    if(direction===-1&&ms===0)ms=duration;
    preview=false;
    way=direction;
    reverse.setAttribute('aria-pressed',String(direction<0));
    previous=performance.now();
    frame=requestAnimationFrame(step);
  }
  function update() {
    stop();
    const bad=[2,4,5].includes(mode);
    const explanation=[
      turn?tx('После Лесмо 1 синий остаётся слева. Жёлтый атакует справа, синий не меняет линию.','Blue stays left after Lesmo 1. Yellow attacks on the right. Blue holds the line.'):
        tx('После Аскари синий плавно переходит влево перед Параболикой. Жёлтый атакует справа. Синий не мешает атаке.','Blue moves left after Ascari to set up Parabolica. Yellow attacks on the right. Blue holds the line.'),
      tx('Синий один раз защищается вправо. Возвращаясь влево, он оставляет до белой линии не меньше ширины машины.','Blue defends to the right once. On returning left, blue leaves at least one car width to the white line.'),
      turn?tx('Синий сначала перекрывает правую сторону, затем левую. Вторая реакция на атаку нарушает правило одной защиты.','Blue blocks the right, then the left. The second response breaks the one-move rule.'):
        tx('Синий сначала перекрывает левую сторону, затем правую. Вторая реакция на атаку нарушает правило одной защиты.','Blue blocks the left, then the right. The second response breaks the one-move rule.'),
      turn?tx('Синий едет вдоль левого края после Лесмо 1. Только смещение вправо перед Лесмо 2 считается защитой.','Blue stays left after Lesmo 1. Only the move right before Lesmo 2 counts as defence.'):
        tx('Переход влево после Аскари нужен для входа в Параболику. Только смещение вправо в ответ на атаку считается защитой.','Moving left after Ascari sets up Parabolica. Only the move right in response to the attack counts as defence.'),
      tx('После защиты справа синий возвращается слишком близко к левой белой линии. Для машины места нет, жёлтый вынужден замедлиться.','After defending right, blue returns too close to the left white line. There is less than one car width. Yellow has to slow down.'),
      tx('Синий завершил защиту и едет прямо. Жёлтый заходит ещё правее. Синий снова смещается вправо и перекрывает путь. Это вторая защита.','Blue finishes defending and goes straight. Yellow moves further right. Blue moves right again to block. This is a second defence.')
    ][mode];
    const summary=get('.ex-summary');
    summary.classList.toggle('is-bad',bad);
    get('.ex-summary strong').textContent=(bad?no:yes)+' · '+tx('п. ','Rule ')+rule[mode];
    get('.ex-summary p').textContent=explanation;
    canvas.setAttribute('aria-label',turns[turn]+'. '+titles[mode]+'. '+explanation);
    for(const b of root.querySelectorAll('[data-turn],[data-case]')){
      const active=b.hasAttribute('data-case')?Number(b.dataset.case)===mode:Number(b.dataset.turn)===turn;
      b.setAttribute('aria-pressed',String(active));
    }
    geo=episode(turn,mode);
    events=moments(turn,mode,tx);
    preview=true;
    ms=duration*stills[mode]/1000;
    resize();
  }
  root.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b)return;
    if(b===play)return run(1);
    if(b===reverse)return run(-1);
    if(b.hasAttribute('data-case'))mode=Number(b.dataset.case);
    if(b.hasAttribute('data-turn'))turn=Number(b.dataset.turn);
    update();
    onSelect(mode,turn);
  },{signal});
  range.oninput=()=>{
    preview=false;
    ms=Number(range.value);
    stop();
  };
  range.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      range.value=ms+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?500:50);
      range.oninput();
    }
  };
  const observer=new ResizeObserver(resize);
  root.addEventListener('pause',stop,{signal});
  signal.addEventListener('abort',()=>{
    stop();
    observer.disconnect();
  },{once:true});
  update();
  observer.observe(canvas);
}
