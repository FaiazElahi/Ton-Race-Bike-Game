import {MAPS} from '../dist/core.js';
import {roomStub,validHint,hintDigit} from './regions.js';
// First 10 s: only players with identical settings. After that: the most similar settings. Never bots.
const RELAX_MS=10000;
const code=()=>crypto.randomUUID().replaceAll('-','').slice(0,10).toUpperCase();
const exact=(a,b)=>a.count===b.count&&a.layout===b.layout&&a.roundCount===b.roundCount;
export function preferenceScore(a,b){const size=a.count===b.count,map=a.layout===b.layout,rounds=a.roundCount===b.roundCount;return (size+map+rounds)*100+size*4+map*2+rounds-Math.abs(a.count-b.count)*.01;}
export class Matchmaker{
  constructor(ctx,env){this.ctx=ctx;this.env=env;this.rooms=[];this.tickets=new Map();this.rates=new Map();this.ready=(async()=>{const d=await ctx.storage?.get('matchmaking-v3');if(d){this.rooms=d.rooms||[];this.tickets=new Map(d.tickets||[]);}})();}
  fetch(req){const run=(this.queue||Promise.resolve()).then(async()=>{await this.ready;return this.handle(req);});this.queue=run.catch(()=>{});return run;}
  // `hint` places the room object near the players that need it.
  rpc(code,path,body,hint=null){return roomStub(this.env,code,hint).fetch(new Request('https://room/'+path,{method:'POST',body:JSON.stringify(body||{})}));}
  save(){return this.ctx.storage?.put('matchmaking-v3',{rooms:this.rooms,tickets:[...this.tickets]});}
  allowed(req){const now=Date.now(),ip=req.headers.get('CF-Connecting-IP')||'unknown';for(const [k,v]of this.rates)if(now-v.at>60000)this.rates.delete(k);const r=this.rates.get(ip)||{at:now,n:0};this.rates.set(ip,r);return ++r.n<=30;}
  config(u,custom=false){const c={count:Number(u.searchParams.get('count')),layout:u.searchParams.get('map'),roundCount:Number(u.searchParams.get('rounds'))};return MAPS[c.layout]&&Number.isInteger(c.roundCount)&&c.roundCount>=1&&c.roundCount<=10&&(custom?Number.isInteger(c.count)&&c.count>=2&&c.count<=15:[2,4,6].includes(c.count))?c:null;}
  async handle(req){
    const u=new URL(req.url),now=Date.now();if(u.pathname==='/custom')return this.custom(req,u);
    const id=u.searchParams.get('ticket');
    if(req.method==='DELETE'){const t=this.tickets.get(id);if(t?.assignment)await this.rpc(t.assignment.code,'__release',{token:t.assignment.token});this.tickets.delete(id);await this.save();return Response.json({ok:true});}
    for(const [k,t]of this.tickets)if(t.assignment?now>t.assignment.expiresAt:now-t.seen>12000)this.tickets.delete(k);
    this.rooms=this.rooms.filter(r=>now-r.at<300000);let ticket;
    if(id){ticket=this.tickets.get(id);if(!ticket)return new Response('Search expired',{status:404});ticket.seen=now;}
    else{const config=this.config(u);if(!config)return new Response('Invalid matchmaking preferences',{status:400});if(!this.allowed(req))return new Response('Please wait before searching again',{status:429});ticket={id:crypto.randomUUID(),config,created:now,seen:now,hint:validHint(u.searchParams.get('hint'))};this.tickets.set(ticket.id,ticket);}
    await this.dispatch(now);await this.save();
    return Response.json(ticket.assignment?{ticket:ticket.id,status:'matched',...ticket.assignment}:{ticket:ticket.id,status:'waiting',relaxed:now-ticket.created>=RELAX_MS,relaxInMs:Math.max(0,RELAX_MS-(now-ticket.created)),retryAfterMs:1000},{headers:{'Cache-Control':'no-store'}});
  }
  async assign(t,room){const res=await this.rpc(room.code,'__reserve');if(!res.ok)return false;const r=await res.json();t.assignment={code:room.code,token:r.token,expiresAt:r.expiresAt||Date.now()+45000,config:room.config,relaxed:!exact(t.config,room.config)};return true;}
  async dispatch(now){
    const waiting=[...this.tickets.values()].filter(t=>!t.assignment).sort((a,b)=>a.created-b.created);
    for(const t of waiting){if(t.assignment)continue;const relaxed=now-t.created>=RELAX_MS;
      const peers=waiting.filter(p=>p!==t&&!p.assignment&&(exact(t.config,p.config)||(relaxed&&now-p.created>=RELAX_MS))).sort((a,b)=>preferenceScore(t.config,b.config)-preferenceScore(t.config,a.config)||a.created-b.created);
      const rooms=this.rooms.filter(r=>exact(t.config,r.config)||relaxed).sort((a,b)=>preferenceScore(t.config,b.config)-preferenceScore(t.config,a.config)||a.at-b.at);
      for(const room of rooms){if(peers.length&&preferenceScore(t.config,room.config)<preferenceScore(t.config,peers[0].config))break;if(await this.assign(t,room))break;this.rooms=this.rooms.filter(r=>r!==room);}
      if(t.assignment)continue;
      if(peers.length){
        const room={code:code(),config:t.config,at:now},res=await this.rpc(room.code,'__create',room.config,t.hint);if(!res.ok)continue;
        if(await this.assign(t,room)){if(await this.assign(peers[0],room))this.rooms.push(room);else{await this.rpc(room.code,'__release',{token:t.assignment.token});delete t.assignment;}}
        continue;
      }
    }
  }
  // Custom codes: first digit = region of the creator, last three digits = random room.
  async custom(req,u){const config=this.config(u,true);if(!config)return new Response('Invalid room preferences',{status:400});if(!this.allowed(req))return new Response('Please wait before creating another room',{status:429});const digit=hintDigit(validHint(u.searchParams.get('hint'))),first=crypto.getRandomValues(new Uint32Array(1))[0]%1000;for(let i=0;i<60;i++){const roomCode=String(digit)+String((first+i*7)%1000).padStart(3,'0');const res=await this.rpc(roomCode,'__create_private',config);if(res.ok)return Response.json({code:roomCode},{headers:{'Cache-Control':'no-store'}});if(res.status!==409)break;}return new Response('No room code available. Please try again.',{status:503});}
}
