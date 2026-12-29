// Local extracts from ASG tools/live-viewer/site. No connection to a live race.
// race-tools.js interpolates the same position samples as replay-data.js.
export function bodyCoordinate(a,b,va,vb,dt,u) {
  const linear = a + (b - a) * u;
  if (u === 0) return a;
  if (u === 1) return b;
  if (!(dt > 0 && dt <= 150 && u > 0 && u < 1)) return linear;
  const d = dt / 1000;
  if (Math.abs(va-vb) > 4 || Math.abs(b-a-d*(va+vb)/2) > .12) return linear;
  const curve = u*(1-u)*((2*u-1)*(b-a) + d*((1-u)*va-u*vb));
  return Math.abs(curve) <= .06 ? linear + curve : linear;
}

// playback.js formats elapsed time.
export const clock=ms=>{
 const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600);
 return (h?h+':':'')+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
};

// flat.js draws the orthographic car in metres, facing up at heading zero.
const body=new Path2D('M-.92 2.2V-1.65L-.68-2.3H.68L.92-1.65V2.2ZM-1.04 2H1.04M-.7-1L0-1.55L.7-1M-.7-.72H.7V.95H-.7Z');
export function car(ctx,x,y,angle,color,scale,braking=false){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 ctx.fillStyle=color;
 if(scale<2){
  ctx.beginPath();ctx.arc(0,0,5/scale,0,Math.PI*2);ctx.fill();
  ctx.lineWidth=1/scale;ctx.strokeStyle='#fff';ctx.stroke();
 }else{
  ctx.lineWidth=Math.max(.13,1.5/scale);
  ctx.strokeStyle=color;ctx.fillStyle=color+'55';
  ctx.fill(body);ctx.stroke(body);
  ctx.fillStyle='#fff';ctx.fillRect(-.54,-2.22,1.08,.18);
  ctx.fillStyle=braking?'#ff2531':'#bd0c22';
  if(braking){ctx.shadowColor='#ff001b';ctx.shadowBlur=Math.min(12,scale*.5)}
  for(const x of [-.91,.38]){
   ctx.fillRect(x,1.89,.53,.3);
   if(braking){ctx.fillStyle='#ffb4a2';ctx.fillRect(x+.06,1.96,.41,.14);ctx.fillStyle='#ff2531'}
  }
 }
 ctx.restore();
}
