const mix=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const FIELDS=['x','y','z','lean','pitch','landing','jumpHeight','speed','turn'];
// Snapshot interpolation. Remote riders are drawn slightly in the past, between two real server
// snapshots, so movement stays smooth even when packets arrive unevenly.
//  - The clock offset (server time - local time) follows the fastest recent packets, so a single
//    late packet no longer makes every rider stall and then jump.
//  - The delay adapts to the measured snapshot interval and jitter.
//  - If the buffer runs dry the rider is extrapolated for at most 120 ms instead of freezing.
export class NetworkMotion{
  constructor(){this.reset();}
  reset(){this.frames=[];this.target=-Infinity;this.offset=null;this.interval=.05;this.jitter=0;this.delay=.12;}
  push(time,riders,now){
    const last=this.frames.at(-1);
    if(last&&time<=last.time)return;
    if(last){
      const gap=time-last.time,arrival=(now-last.now)/1000;
      this.interval+=(gap-this.interval)*.1;
      this.jitter+=(Math.abs(arrival-gap)-this.jitter)*.1;
      const wanted=clamp(this.interval*2+this.jitter*2,.08,.25);
      this.delay+=(wanted-this.delay)*.05;
    }
    const sample=time-now/1000;
    if(this.offset===null||Math.abs(sample-this.offset)>.75)this.offset=sample;
    else if(sample>this.offset)this.offset+=(sample-this.offset)*.5;
    else this.offset+=(sample-this.offset)*.01;
    this.frames.push({time,riders,now});
    if(this.frames.length>40)this.frames.shift();
  }
  sample(id,now){
    const frames=this.frames,last=frames.at(-1);
    if(!last||this.offset===null)return null;
    let t=now/1000+this.offset-this.delay;
    t=Math.max(t,this.target);               // never run backwards
    t=Math.min(t,last.time+.12);             // bounded extrapolation
    this.target=t;
    let b=frames.length-1;
    while(b>0&&frames[b-1].time>=t)b--;
    let a=Math.max(0,b-1);
    if(t<=frames[0].time){a=b=0;}
    else if(t<last.time){a=b-1;b=b;}
    else{a=Math.max(0,frames.length-2);b=frames.length-1;}
    const fa=frames[a],fb=frames[b],x=fa.riders[id],y=fb.riders[id];
    if(!y)return null;
    if(!x||a===b)return y;
    const span=fb.time-fa.time||1,f=clamp((t-fa.time)/span,0,1+.12/span);
    const r={...y};
    for(const k of FIELDS)r[k]=mix(x[k]||0,y[k]||0,f);
    r.angle=x.angle+Math.atan2(Math.sin(y.angle-x.angle),Math.cos(y.angle-x.angle))*f;
    return r;
  }
}
export function finalStandings(arena){if(!arena.finished)return [];const rows=arena.riders.map(r=>({id:r.id,name:r.name,kills:r.kills||0,alive:r.alive,seconds:r.alive?arena.time:(r.eliminatedAt??arena.time)})).sort((a,b)=>Number(b.alive)-Number(a.alive)||b.seconds-a.seconds||a.id-b.id);let rank=1;return rows.map((r,i)=>{if(i&&(r.alive!==rows[i-1].alive||Math.abs(r.seconds-rows[i-1].seconds)>1e-6))rank=i+1;return {...r,rank};});}
export function survivalClock(t){const ms=Math.floor(Math.max(0,t)*1000);return `${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}.${String(ms%1000).padStart(3,'0')}`;}
