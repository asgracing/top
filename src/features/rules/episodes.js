// Normalised lanes and gaps from monza-defense.html. One road width spans 13 m.
// These are illustrative samples, not race data or a survey of Monza.
const cap = (a,b,x) => Math.max(a,Math.min(b,x));
function smooth(t,a,b) {
  const x=cap(0,1,(t-a)/(b-a));
  return x*x*(3-2*x);
}
export const duration=7500;
export const road=13;
export const stills=[824,922,854,660,960,862];

export function episode(turn,mode) {
  const outside=turn?-1:1, left=-.37, exit=outside*.37;
  function lane(t,n){
    const out=outside*(-.10+.47*smooth(t,0,.165));
    if (t<.165) return out;
    if (mode===5) {
      const approach=turn?exit:-.19;
      if(n===1) return exit+(approach-exit)*smooth(t,.165,.346)
        +(.065-approach)*smooth(t,.363,.486)+.30*smooth(t,.69,.799);
      const follow=turn?exit:.01;
      return exit+(follow-exit)*smooth(t,.165,.35)+(.365-follow)*smooth(t,.39,.55);
    }
    if (mode===3) {
      // Round off the ends of the diagonal while keeping its middle straight.
      const u=cap(0,1,(t-.165)/.39), r=.09;
      const diagonal=(u<r?u*u/(2*r):u>1-r?1-r-(1-u)**2/(2*r):u-r/2)/(1-r);
      const racingLine=exit+(left-exit)*diagonal;
      if(n===1) return racingLine+.72*smooth(t,.593,.774);
      return exit+(left-exit)*smooth(t,.18,.49)+.72*smooth(t,.515,.71);
    }
    if (mode===2) {
      const first=n===1?smooth(t,.321,.505):smooth(t,.17,.35);
      const second=n===1?smooth(t,.585,.772):smooth(t,.41,.59);
      return exit*(1-2*first+2*second);
    }
    const base=exit+(left-exit)*smooth(t,.18,.397);
    if (mode===0) return n===1?base:base+.66*smooth(t,.412,.615);
    if (n===2) return base;
    const defense=base+.59*smooth(t,.424,.599);
    if(mode===4) return defense-.59*smooth(t,.606,.784);
    return defense-.405*smooth(t,.622,.756);
  }

  function gap(t) {
    if (mode===5) return .12-.049*smooth(t,.51,.675)+.063*smooth(t,.69,.802);
    if (mode===4) return .12-.02*smooth(t,.45,.694)+.041*smooth(t,.694,.82);
    if (mode===3) return .121;
    if (mode===2) return .128;
    return .12-.099*smooth(t,.56,.815);
  }
  const center=t=>t<.19?-outside*5*((.19-t)/.19)**2:t>.82?5*((t-.82)/.18)**2:0;
  const x=(t,n)=>center(t)+road*lane(t,n);
  // At 20 Hz we retain both coordinates and velocity for replay interpolation.
  const point=(ms,n)=>{
    const lead=.165+.655*ms/duration;
    const t=n===1?lead:lead-gap(lead);
    return {x:x(t,n),y:-80*t};
  };
  function track(n) {
    return Array.from({length:duration/50+1},(_,i)=>{
      const ms=i*50;
      const a=point(ms-5,n), b=point(ms+5,n);
      return {...point(ms,n),vx:(b.x-a.x)*100,vy:(b.y-a.y)*100};
    });
  }
  return {lane,center,x,tracks:[track(1),track(2)]};
}
