import {Arena} from './core.js?v=34';
// Prediction never decides collisions, pickups, standings or victory.
// The local rider is simulated immediately from the player's own input, then gently corrected
// against each authoritative server snapshot (inputs the server has not acknowledged are replayed).
export class LocalPrediction{
  constructor(){this.reset();}
  reset(config=null){this.sim=config?new Arena({...config,count:1,humans:1}):null;if(this.sim){const sim=this.sim;sim.step=(dt,inputs)=>{Arena.prototype.step.call(sim,dt,inputs);sim.finished=false;};}this.history=[];this.prev=null;this.seq=0;this.ready=false;this.received=0;this.error={x:0,y:0,z:0,angle:0};}
  snap(){const r=this.sim.riders[0];return {x:r.x,y:r.y,z:r.z,angle:r.angle};}
  integrate(input,dt){this.prev=this.snap();const a=this.sim;a.finished=false;a.trails=[];a.cells=new Map();a.pickups=[];a.nextPickup=Infinity;a.suddenDeath=false;a.time=0;a.pruneAt=0;a.update(dt,{0:input});a.finished=false;}
  step(input,dt,now){const command={...input,seq:++this.seq};if(this.ready&&this.sim.riders[0].alive&&now-this.received<500){this.history.push({input:command,dt});if(this.history.length>60)this.history.shift();this.integrate(command,dt);}return command;}
  reconcile(rider,ack,now){if(!this.sim)return;const before=this.ready?this.sample(0):null;this.history=this.history.filter(h=>h.input.seq>ack);this.sim.riders=[{...rider,id:0,team:0,human:true,lastTrail:null,previous:{x:rider.x,y:rider.y,z:rider.z,angle:rider.angle}}];if(rider.alive)for(const h of this.history)this.integrate(h.input,h.dt);else this.history=[];if(!this.history.length||!rider.alive)this.prev=this.snap();const after=this.sim.riders[0];this.error={x:0,y:0,z:0,angle:0};if(before&&rider.alive&&Math.hypot(before.x-after.x,before.z-after.z)<10){for(const k of ['x','y','z'])this.error[k]=before[k]-after[k];this.error.angle=Math.atan2(Math.sin(before.angle-after.angle),Math.cos(before.angle-after.angle));}this.ready=true;this.received=now;}
  sample(dt,alpha=1){if(!this.ready)return null;const r={...this.sim.riders[0]},decay=Math.exp(-dt*14),q=this.prev;if(q&&alpha<1&&Math.hypot(r.x-q.x,r.z-q.z)<6){const a=Math.max(0,alpha);r.x=q.x+(r.x-q.x)*a;r.y=q.y+(r.y-q.y)*a;r.z=q.z+(r.z-q.z)*a;r.angle=q.angle+Math.atan2(Math.sin(r.angle-q.angle),Math.cos(r.angle-q.angle))*a;}for(const k of ['x','y','z','angle']){this.error[k]*=decay;r[k]+=this.error[k];}return r;}
}
