import {totals,decision} from './series.js';
export {Matchmaker} from './matchmaker.js';
import {Arena,MAPS} from '../dist/core.js';
import {allowedOrigin,corsHeaders} from './origins.js';
import {regionHint,roomStub} from './regions.js';
const PUBLIC_WAIT_MS=15000;
const STEP=1/60;           // physics step (unchanged)
const TICK_MS=1000/60;     // server loop (was 30 Hz: a late tick meant several catch-up steps at once)
const SNAPSHOT_EVERY=3;    // 60 Hz / 3 = 20 snapshots per second (was 30 full snapshots per second)
// Fields the clients never read; leaving them out shrinks every snapshot.
const SKIP=new Set(['lastTrail','previous','decision','aiTurn','aiBrake','aiBoost','attackTargetId','trailAt']);
const r3=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
const r2=v=>Math.round(v*100)/100;
export default {async fetch(req,env){
  const u=new URL(req.url),origin=req.headers.get('Origin'),api=['/health','/match','/custom'].includes(u.pathname)||u.pathname.startsWith('/room/');
  if(!api)return env.ASSETS?env.ASSETS.fetch(req):new Response('Ton Race backend',{status:200});
  if(origin&&!allowedOrigin(origin,req.url,env.ALLOWED_ORIGINS||''))return new Response('Origin rejected',{status:403});
  if(req.method==='OPTIONS')return origin?new Response(null,{status:204,headers:corsHeaders(origin)}):new Response('Origin required',{status:403});
  let response;
  if(u.pathname==='/health')response=Response.json({ok:true,version:18,protocol:4,crazygames:true,region:regionHint(req.cf)});
  else if(u.pathname==='/match'||u.pathname==='/custom'){
    if(!origin||!['POST','DELETE'].includes(req.method))return new Response('Rejected',{status:403});
    // Tell the matchmaker where this player is so the room is created near them.
    const forward=new URL(req.url),hint=regionHint(req.cf);forward.searchParams.delete('hint');if(hint)forward.searchParams.set('hint',hint);
    response=await env.MATCHMAKER.get(env.MATCHMAKER.idFromName('public')).fetch(new Request(forward,req));
  }else{
    const code=u.pathname.slice(6);if(!/^(?:[0-9]{4}|[A-Z0-9]{10})$/.test(code))return new Response('Invalid room code',{status:400});
    if(!origin)return new Response('Origin required',{status:403});
    response=await roomStub(env,code).fetch(req);
  }
  if(response.status===101||!origin)return response;
  const out=new Response(response.body,response);for(const [k,v]of Object.entries(corsHeaders(origin)))out.headers.set(k,v);return out;
}};
export class Room{
  constructor(ctx){this.ctx=ctx;this.players=new Map();this.arena=null;this.host=null;this.timer=null;this.round=0;this.phase='lobby';this.history=[];this.votes=new Map();this.reservations=new Map();this.ready=(async()=>{const d=await ctx.storage?.get('room-setup');if(d){this.config=d.config;this.public=d.public;this.setupExpires=d.expires;this.reservations=new Map(d.reservations||[]);}})();}
  async persistSetup(){await this.ctx.storage?.put('room-setup',{config:this.config||null,public:!!this.public,expires:this.setupExpires||0,reservations:[...this.reservations]});}
  async fetch(req){await this.ready;const internal=new URL(req.url);if(!this.players.size&&this.setupExpires&&Date.now()>this.setupExpires){this.config=null;this.reservations.clear();}
    if(internal.pathname==='/__create'||internal.pathname==='/__create_private'){if(this.config||this.players.size)return new Response('Unavailable',{status:409});const c=await req.json(),privateRoom=internal.pathname==='/__create_private',layout=MAPS[c.layout]?c.layout:'ridge';this.config={layout,size:MAPS[layout].size,count:privateRoom?Math.max(2,Math.min(15,Math.floor(c.count)||2)):[2,4,6].includes(c.count)?c.count:2,roundCount:Math.max(1,Math.min(10,Math.floor(c.roundCount)||1))};this.public=!privateRoom;this.setupExpires=Date.now()+120000;await this.persistSetup();return Response.json({ok:true});}
    if(internal.pathname==='/__release'){const {token}=await req.json();this.reservations.delete(token);await this.persistSetup();return Response.json({ok:true});}
    if(internal.pathname==='/__reserve'){for(const [k,t]of this.reservations)if(t<Date.now())this.reservations.delete(k);if(!this.config||!this.public||this.phase!=='lobby'||this.players.size+this.reservations.size>=this.config.count)return new Response('Unavailable',{status:409});const token=crypto.randomUUID(),expiresAt=Date.now()+45000;this.reservations.set(token,expiresAt);await this.persistSetup();return Response.json({token,expiresAt});}
    if(this.phase!=='lobby')return new Response('Session started',{status:409});if(req.headers.get('Upgrade')!=='websocket')return new Response('WebSocket required',{status:426});const u=new URL(req.url);if(this.public){const token=u.searchParams.get('token');if((this.reservations.get(token)||0)<Date.now())return new Response('Reservation expired',{status:403});this.reservations.delete(token);}if(this.arena&&!this.arena.finished)return new Response('Match started',{status:409});if(!this.config)return new Response('Room not found',{status:404});if(this.players.size>=this.config.count)return new Response('Room full',{status:409});
    const pair=new WebSocketPair(),[client,socket]=Object.values(pair);socket.accept();const id=crypto.randomUUID(),p={id,socket,name:(u.searchParams.get('name')||'RIDER').replace(/[<>\x00-\x1f]/g,'').slice(0,20),input:{},last:0,score:0};this.players.set(id,p);if(!this.public&&!this.host)this.host=id;await this.persistSetup();socket.addEventListener('message',e=>this.message(p,e.data));socket.addEventListener('close',()=>this.leave(p));socket.addEventListener('error',()=>this.leave(p));socket.send(JSON.stringify({type:'welcome',id}));this.schedulePublicStart();this.lobby();return new Response(null,{status:101,webSocket:client});}
  send(data){const s=JSON.stringify(data);for(const p of this.players.values())try{p.socket.send(s);}catch{this.leave(p);}}
  schedulePublicStart(){
    if(!this.public||this.phase!=='lobby'||!this.config||!this.players.size)return;
    if(this.publicDeadline==null)this.publicDeadline=Date.now()+PUBLIC_WAIT_MS;
    clearTimeout(this.publicTimer);this.publicTimer=null;
    const remaining=this.publicDeadline-Date.now(),active=[...this.players.values()].filter(p=>!p.retired).length;
    if(active>=2&&(active>=this.config.count||remaining<=0)){this.begin();return;}
    if(remaining>0)this.publicTimer=setTimeout(()=>{this.publicTimer=null;this.schedulePublicStart();this.lobby();},remaining);
  }
  lobby(){this.send({type:'lobby',host:this.public?null:this.host,config:this.config,round:this.round,phase:this.phase,running:this.phase==='racing'||this.phase==='voting',public:!!this.public,waitRemainingMs:this.public&&this.phase==='lobby'?Math.max(0,(this.publicDeadline??Date.now()+PUBLIC_WAIT_MS)-Date.now()):null,players:[...this.players.values()].map(({id,name,score})=>({id,name,score}))});}
  message(p,data){if(typeof data!=='string'||data.length>1024)return;let m;try{m=JSON.parse(data);}catch{return;}if(m.type==='start'&&!this.public&&p.id===this.host&&this.phase==='lobby'&&(!this.arena||this.arena.finished)&&this.players.size>=2&&this.round<this.config.roundCount){this.begin();return;}if(m.type==='vote'&&this.phase==='voting'&&!p.retired){if(Date.now()>=this.deadline){this.expireVotes();return;}if(m.choice==='ready'){this.votes.set(p.id,'ready');this.evaluate();}else if(m.choice==='lobby')this.retire(p);return;}if(m.type==='ping'){if(Number.isFinite(m.t))try{p.socket.send('{"type":"pong","t":'+m.t+'}');}catch{}return;}if(m.type==='retire'){this.retire(p);return;}if(m.type==='input'&&!p.retired){const now=Date.now();if(!p.window||now-p.window>=1000){p.window=now;p.messages=0;}if(++p.messages>120)return;if(!Number.isSafeInteger(m.seq)||m.seq<0||m.seq<=(p.seq??-1))return;p.seq=m.seq;p.last=Date.now();(p.queue||(p.queue=[])).push({seq:m.seq,input:{turn:Number.isFinite(m.turn)?Math.max(-1,Math.min(1,m.turn)):0,brake:m.brake===true,boost:m.boost===true,jump:m.jump===true}});if(p.queue.length>16)p.queue.splice(0,p.queue.length-16);}}
  begin(){clearTimeout(this.publicTimer);this.publicTimer=null;clearTimeout(this.voteTimer);this.phase='racing';this.votes.clear();this.round++;const ps=[...this.players.values()].filter(p=>!p.retired);const botCount=0;const totalCount=ps.length+botCount;const botIds=Array.from({length:botCount},(_,i)=>'bot-'+i);this.roundIds=[...ps.map(p=>p.id),...botIds];this.arena=new Arena({...this.config,count:totalCount,humans:ps.length,difficulty:this.config.difficulty||'normal'});ps.forEach((p,i)=>{p.rider=i;p.leftAnnounced=false;p.input={};p.retired=false;p.seq=-1;p.ack=-1;p.queue=[];p.primed=false;p.held=null;this.arena.riders[i].name=p.name;});this.sendActive({type:'start',config:{...this.config,count:totalCount,humans:ps.length,initialPickups:this.arena.pickups.map(p=>({...p}))},order:this.roundIds,round:this.round});this.lobby();this.begins=Date.now()+3500;this.last=Date.now();this.acc=0;this.n=0;this.sentTrailTime=-Infinity;this.pendingEvents=[];clearInterval(this.timer);this.snapshot();this.timer=setInterval(()=>this.tick(),TICK_MS);}
  // One queued client input is consumed per simulation step, so the acknowledged sequence number always
  // matches the exact number of steps the server has simulated for that rider. (The old code applied the
  // latest input and acked the latest seq no matter how many steps ran, which made the client's replay
  // disagree with the server by up to a few steps = the rubber-banding you felt online.)
  nextInput(p,now){
    const q=p.queue||(p.queue=[]);
    if(now-p.last>=500){q.length=0;p.primed=false;p.held=null;return {};}
    if(q.length>9)q.splice(0,q.length-4);
    if(!p.primed){if(q.length<3)return p.held||{};p.primed=true;}
    const n=q.shift();
    // Keep the stream primed through brief underflows; re-buffering adds avoidable input lag.
    if(!n)return p.held?{...p.held,jump:false}:{};
    p.ack=n.seq;p.held=n.input;return n.input;
  }
  tick(){
    const now=Date.now();if(now<this.begins){this.last=now;return;}
    this.acc+=Math.min(.1,(now-this.last)/1000);this.last=now;
        let stepped=false;
    while(this.acc>=STEP&&!this.arena.finished){const inputs={};for(const p of this.players.values()){if(p.retired)continue;inputs[p.rider]=this.nextInput(p,now);}this.arena.update(STEP,inputs);this.pendingEvents.push(...this.arena.events);this.acc-=STEP;stepped=true;}
    if(!stepped)return;
    // Snapshots go out at 20 Hz; the final one is always sent so the round ends cleanly.
    if(this.arena.finished||++this.n%SNAPSHOT_EVERY===0)this.snapshot();
    if(this.arena.finished){clearInterval(this.timer);this.timer=null;this.endRound();}
  }
  snapshot(){
    const a=this.arena,sent=this.sentTrailTime,trails=[];
    for(const t of a.trails)if(t.time>sent)trails.push([r2(t.a.x),r2(t.a.y),r2(t.a.z),r2(t.b.x),r2(t.b.y),r2(t.b.z),r3(t.time),t.owner]);
    this.sentTrailTime=a.time;
    const riders=a.riders.map(r=>{const o={};for(const k in r){if(!SKIP.has(k))o[k]=r3(r[k]);}return o;});
    this.send({type:'state',acks:[...this.players.values()].filter(p=>!p.retired).map(p=>[p.rider,p.ack??-1]),events:this.pendingEvents.splice(0),time:r3(a.time),finished:a.finished,winner:a.winner,suddenDeath:a.suddenDeath,riders,pickups:a.pickups,trails});
  }
  sendActive(data){const encoded=JSON.stringify(data);for(const p of this.players.values())if(!p.retired)try{p.socket.send(encoded);}catch{this.leave(p);}}
  announce(p){if(p.leftAnnounced)return;p.leftAnnounced=true;this.send({type:'notice',text:p.name+' left the game'});}
  retire(p){if(p.retired)return;p.retired=true;p.input={};this.announce(p);if(this.arena&&!this.arena.finished&&Number.isInteger(p.rider))this.arena.kill(this.arena.riders[p.rider]);this.votes.delete(p.id);if(this.phase==='racing'&&[...this.players.values()].every(pl=>pl.retired)){clearInterval(this.timer);this.timer=null;this.finishSeries();return;}this.lobby();if(this.phase==='voting')this.evaluate();}
  endRound(){if(this.phase!=='racing')return;const rows=this.arena.riders.map(r=>({id:this.roundIds[r.id],name:r.name,seconds:r.alive?this.arena.time:r.eliminatedAt??this.arena.time,kills:r.kills||0,alive:r.alive})).sort((a,b)=>Number(b.alive)-Number(a.alive)||b.seconds-a.seconds).map((r,i)=>({...r,rank:i+1}));this.history.push(rows);for(const p of this.players.values())if(rows.find(r=>r.id===p.id)?.alive)p.score++;if(this.round>=this.config.roundCount){this.finishSeries();return;}this.phase='voting';this.deadline=Date.now()+30000;this.votes.clear();this.sendActive({type:'round-end',round:this.round,nextRound:this.round+1,deadline:this.deadline,remainingMs:30000,rows});this.voteTimer=setTimeout(()=>this.expireVotes(),30000);this.lobby();this.evaluate();}
  evaluate(){if(this.phase!=='voting')return;const active=[...this.players.values()].filter(p=>!p.retired),action=decision(active,this.votes,this.public?1:2);if(action==='finish')this.finishSeries();else if(action==='start')this.begin();else this.sendActive({type:'votes',ready:active.filter(p=>this.votes.get(p.id)==='ready').length,total:active.length});}
  expireVotes(){if(this.phase!=='voting')return;for(const p of [...this.players.values()])if(!p.retired&&!this.votes.has(p.id)){p.retired=true;this.announce(p);p.socket.send(JSON.stringify({type:'garage',reason:'No choice within 30 seconds.'}));this.players.delete(p.id);try{p.socket.close(1000,'Decision timeout');}catch{}}if(!this.players.has(this.host))this.host=this.players.keys().next().value||null;this.evaluate();this.lobby();}
  finishSeries(){clearTimeout(this.voteTimer);this.phase='finished';this.sendActive({type:'series-end',round:this.round,soleRemaining:[...this.players.values()].filter(p=>!p.retired).length===1,roundRows:this.history.at(-1)||[],rows:totals(this.history)});this.lobby();}
  leave(p){if(!this.players.delete(p.id))return;this.announce(p);if(this.arena&&!this.arena.finished&&Number.isInteger(p.rider)&&!p.retired)this.arena.kill(this.arena.riders[p.rider]);this.votes.delete(p.id);if(this.host===p.id)this.host=this.players.keys().next().value||null;if(!this.players.size){clearTimeout(this.publicTimer);this.publicTimer=null;this.publicDeadline=null;this.reservations.clear();clearInterval(this.timer);clearTimeout(this.voteTimer);this.timer=null;this.arena=null;this.config=null;this.persistSetup().catch(()=>{});this.round=0;this.phase='lobby';this.history=[];}else{this.lobby();if(this.phase==='voting')this.evaluate();}}
}
