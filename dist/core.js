import {rampSupport,rampBlock,rampRail} from './stunt-ramps.js?v=34';
import {attackTarget} from './bot-targeting.js?v=34';
import {PICKUP_COUNT,pickupPosition} from './pickup-placement.js?v=34';
export const COLORS = ['#00e5ff','#ff1493','#ffb000','#ab50ff','#67e7a4','#f36e4b','#75a6ff','#e0e872','#ec79d0','#6be3cb','#c885df','#e9a07d','#79c6e8','#a4dc72','#c4a7e4'];
export const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
export const damp = (v,target,response,dt) => v+(target-v)*(1-Math.exp(-response*dt));
export const BOUNDARY=Object.freeze({thickness:1.3,height:9,clearance:3.8,releaseDistance:9,lockSeconds:.6});
export const SUDDEN_DEATH=Object.freeze({startsAt:180,stepSeconds:10,noticeSeconds:2.5,initialScale:.72,shrinkFactor:.8});
// Trails older than this are harmless and are pruned from the collision index.
const TRAIL_LIFE=13,PRUNE_INTERVAL=.1,RAIL_TURN_RATE=4;
export function suddenDeathRadius(size,time){const stage=Math.floor(Math.max(0,time-SUDDEN_DEATH.startsAt)/SUDDEN_DEATH.stepSeconds);return Math.max(.000001,size*SUDDEN_DEATH.initialScale*SUDDEN_DEATH.shrinkFactor**stage);}
export function suddenDeathState(size,time){
  const elapsed=time-SUDDEN_DEATH.startsAt,active=elapsed>=0,stage=Math.floor(Math.max(0,elapsed)/SUDDEN_DEATH.stepSeconds);
  // The yellow circle is the next target. Its previous boundary stays lethal
  // while riders have a full ten seconds to reach the smaller target.
  return {active,notice:active&&elapsed<SUDDEN_DEATH.noticeSeconds,radius:suddenDeathRadius(size,time),lethalRadius:stage<1?Infinity:suddenDeathRadius(size,time-SUDDEN_DEATH.stepSeconds),secondsLeft:active?Math.ceil(SUDDEN_DEATH.stepSeconds-(elapsed%SUDDEN_DEATH.stepSeconds)):Math.ceil(-elapsed)};
}
export const PHYSICS = Object.freeze({cruise:180/3.6,boost:180/3.6,brake:150/3.6,acceleration:12,brakeAcceleration:5.25,boostAcceleration:48,braking:16.8,steeringResponse:28,steeringReturn:32,gravity:18,jumpVelocity:9.7,maxRampLaunch:5.5,trailHeight:1.65});
export function distanceToSegment(x,z,a,b){const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);}
export function segmentDistance(a,b,c,d){
  const cross=(p,q,r)=>(q.x-p.x)*(r.z-p.z)-(q.z-p.z)*(r.x-p.x);
  const c1=cross(a,b,c),c2=cross(a,b,d),c3=cross(c,d,a),c4=cross(c,d,b);
  if(c1*c2<0&&c3*c4<0)return 0;
  return Math.min(distanceToSegment(a.x,a.z,c,d),distanceToSegment(b.x,b.z,c,d),distanceToSegment(c.x,c.z,a,b),distanceToSegment(d.x,d.z,a,b));
}
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export const MAPS=Object.freeze({
  skyport:{name:'Skyport',size:300,description:'600 m · one large ramp bridge and banked edges'},
  coast:{name:'Coastal Bowl',size:340,description:'680 m · sweeping bowl and rolling banks'},
  ridge:{name:'Ridgeway',size:380,description:'760 m · raised ridges and one large ramp bridge'},
  harbor:{name:'Neon Harbor',size:360,night:false,evening:true,description:'720 m · evening · one large ramp bridge and cyan lightways'},
  midnight:{name:'Midnight Circuit',size:420,night:true,description:'840 m · night · sweeping central rise and violet banks'}
});
export function surfaceHeight(x,z,size=300,layout='skyport'){
  if(layout==='grid')return 0;
  const edge=Math.max(Math.abs(x),Math.abs(z)),bank=clamp((edge-(size-38))/38,0,1);let height=bank*bank*10;
  const ramp=(rx,rz,width,length,top)=>{const side=1-smooth((Math.abs(x-rx)-width)/9),run=Math.abs(z-rz),rise=1-smooth((run-12)/length);return side*rise*top;};
  if(layout==='skyport')for(const rx of [-52,52])height=Math.max(height,ramp(rx,0,12,40,7));
  if(layout==='coast'){
    const radius=Math.hypot(x,z),bowl=-5*(1-smooth((radius-36)/64));height+=bowl;
    for(const rx of [-110,110]){const h=ramp(rx,0,16,60,8);if(h>0)height=Math.max(height,h);}
  }
  if(layout==='ridge'){
    for(const [rx,rz]of [[-76,-58],[76,58]])height=Math.max(height,ramp(rx,rz,18,48,9));
    height=Math.max(height,ramp(0,0,15,75,11));
  }
  if(layout==='harbor')for(const rx of [-66,66])height=Math.max(height,ramp(rx,0,22,65,6));
  if(layout==='midnight'){const radius=Math.hypot(x,z);height=Math.max(height,6*(1-smooth((radius-24)/62)));for(const rx of [-135,135])height=Math.max(height,ramp(rx,0,16,55,5));}
  return height;
}
export function rideHeight(x,z,size,layout,referenceY,contact=null){return Math.max(surfaceHeight(x,z,size,layout),rampSupport(x,z,layout,size,referenceY,contact)??-Infinity);}
export function cornerRate(speed,steer,airborne=false){
  const grip=airborne?.36:1;
  // A motorcycle has a turning radius: braking tightens it and boost widens it.
  return steer*Math.min(2.6,97.5/Math.max(15,speed))*clamp(speed/9,0,1)*grip;
}
export class Arena {
  constructor({count=4,humans=1,teams=false,difficulty='normal',size=300,layout='skyport',random=Math.random,initialPickups=null}={}){
    Object.assign(this,{random,size,layout,teams,difficulty,time:0,events:[],finished:false,winner:null,suddenDeath:false,trails:[],pickups:[],pendingPickups:[],cells:new Map(),pruneAt:0});
    this.riders=Array.from({length:count},(_,i)=>{
      const a=i/count*Math.PI*2,angle=a+Math.PI+(i===0?0:.62),x=Math.sin(a)*size*.61,z=Math.cos(a)*size*.61;
      const ground=surfaceHeight(x,z,size,layout);
      return {id:i,name:i<humans?'PLAYER '+(i+1):['NOVA','GHOST','AXIOM','VEX','SPECTRE','ION','FLUX','ECHO','ORBIT','HEX','APEX','PULSE','ZERO','ONYX'][i-humans],human:i<humans,team:teams?i%2:i,color:teams?COLORS[i%2]:COLORS[i],x,z,angle,travelAngle:angle,alive:true,speed:0,y:ground,ground,verticalVelocity:0,surfaceVelocity:0,grounded:true,jumpHeight:0,jumpTime:0,jumpCD:0,energy:0,boostCharges:0,jumpCharges:0,boostRemaining:0,boostPressed:false,turn:0,yawRate:0,lean:0,pitch:0,landing:0,boost:false,wallLock:0,wallHeading:null,kills:0,trailAt:0,decision:0,aiTurn:0,dist:0,previous:{x,z,y:ground,angle}};
    });
    this.pickupLimit=PICKUP_COUNT;if(Array.isArray(initialPickups))this.pickups=initialPickups.map(p=>({...p}));else for(let i=0;i<this.pickupLimit;i++)this.spawnPickup(null,i);
  }
  get safeRadius(){return suddenDeathRadius(this.size,this.time);}
  outsideSafeArea(r){return this.suddenDeath&&Math.hypot(r.x,r.z)>suddenDeathState(this.size,this.time).lethalRadius;}
  spawnPickup(previous=null,index=-1){
    if(this.pickups.filter(p=>p.active).length>=this.pickupLimit)return null;
    const point=pickupPosition(this,previous);if(!point)return null;
    const type=previous?.type||(index>=0?['boost','jump'][index%2]:['boost','jump'][Math.floor(this.random()*2)]);
    const pickup={...point,type,time:this.time,active:true};this.pickups.push(pickup);return pickup;
  }
  indexTrail(t){for(let x=Math.floor(Math.min(t.a.x,t.b.x)/8);x<=Math.floor(Math.max(t.a.x,t.b.x)/8);x++)for(let z=Math.floor(Math.min(t.a.z,t.b.z)/8);z<=Math.floor(Math.max(t.a.z,t.b.z)/8);z++){const key=x+','+z;let list=this.cells.get(key);if(!list){list=[];this.cells.set(key,list);}list.push(t);}}
  // Reuses one scratch array and a per-query stamp, instead of allocating a Set on every call.
  // The returned array is only valid until the next nearTrails() call.
  nearTrails(x,z){
    if(!this.cells)return this.trails;
    const out=this._near||(this._near=[]);out.length=0;
    const q=this._stamp=(this._stamp||0)+1,cx=Math.floor(x/8),cz=Math.floor(z/8);
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const list=this.cells.get((cx+dx)+','+(cz+dz));if(!list)continue;for(const t of list){if(t._q===q)continue;t._q=q;out.push(t);}}
    return out;
  }
  jump(r){if(r.alive&&r.grounded&&r.jumpCD<=0&&r.jumpCharges>0){r.jumpCharges--;r.grounded=false;r.verticalVelocity=PHYSICS.jumpVelocity;r.jumpTime=.001;r.jumpCD=.8;r.lastTrail=null;this.events.push({type:'jump',id:r.id});return true;}return false;}
  danger(r,steer,range){let x=r.x,z=r.z,a=r.angle;const speed=Math.max(15,r.speed),dt=2.8/speed;for(let d=2.8;d<=range;d+=2.8){a-=cornerRate(speed,steer)*dt;x+=Math.sin(a)*2.8;z+=Math.cos(a)*2.8;if(Math.abs(x)>this.size-3||Math.abs(z)>this.size-3)return d;if(this.suddenDeath&&Math.hypot(x,z)>suddenDeathRadius(this.size,this.time+d/speed)-3)return d;for(const t of this.nearTrails(x,z)){if(t.owner===r.id&&this.time-t.time<.85)continue;if(distanceToSegment(x,z,t.a,t.b)<1.9)return d;}for(const o of this.riders){if(o.id!==r.id&&o.alive&&Math.hypot(o.x+Math.sin(o.angle)*d*.45-x,o.z+Math.cos(o.angle)*d*.45-z)<3)return d;}}return range;}
  forecastHumanTrails(r){
    const paths=[];
    for(const o of this.riders){
      if(!o.human||!o.alive||Math.hypot(o.x-r.x,o.z-r.z)>160)continue;
      let x=o.x,z=o.z,a=o.angle;
      for(let i=1;i<=6;i++){
        const old={x,z};a-=(o.yawRate||0)*.15;
        x+=Math.sin(a)*o.speed*.15;z+=Math.cos(a)*o.speed*.15;
        paths.push({a:old,b:{x,z},time:i*.15,y:o.y,grounded:o.grounded});
      }
    }
    return paths;
  }
  hardDanger(r,steer,range,forecast=[],jump=false){
    let x=r.x,z=r.z,a=r.angle,travel=r.travelAngle,turn=r.turn,yaw=r.yawRate,supportY=r.y,supportContact=r;
    const speed=Math.max(25,r.speed),dt=2.5/speed;
    for(let d=2.5;d<=range;d+=2.5){
      const elapsed=d/speed,old={x,z},ground=rideHeight(x,z,this.size,this.layout,supportY+1.6,supportContact);supportY=ground;supportContact={x,z,y:ground,grounded:!jump&&r.grounded};
      const airborne=jump||!r.grounded,vy=jump?PHYSICS.jumpVelocity:r.verticalVelocity;
      const y=airborne?Math.max(ground,r.y+vy*elapsed-PHYSICS.gravity*elapsed*elapsed*.5):ground;
      turn=damp(turn,steer,28,dt);yaw=damp(yaw,cornerRate(speed,turn,airborne&&y>ground+.05),28,dt);a-=yaw*dt;
      travel+=Math.atan2(Math.sin(a-travel),Math.cos(a-travel))*(1-Math.exp(-(airborne&&y>ground+.05?5:32)*dt));
      x+=Math.sin(travel)*2.5;z+=Math.cos(travel)*2.5;
      if(Math.max(Math.abs(x),Math.abs(z))>this.size-BOUNDARY.clearance-3)return d;
      if(this.suddenDeath&&Math.hypot(x,z)>suddenDeathRadius(this.size,this.time+elapsed)-3)return d;
      for(const t of this.nearTrails(x,z)){
        if(t.owner===r.id&&this.time+elapsed-t.time<.85)continue;
        if(y>Math.max(t.a.y||0,t.b.y||0)+PHYSICS.trailHeight+.25||y+1.8<Math.min(t.a.y||0,t.b.y||0))continue;
        const clearance=segmentDistance(old,{x,z},t.a,t.b);
        // Inside the safety margin, an escape heading must remain available.
        const retreating=distanceToSegment(x,z,t.a,t.b)>distanceToSegment(old.x,old.z,t.a,t.b)+.01;
        if(clearance<3.5&&!(clearance>.8&&retreating))return d;
      }
      for(const p of forecast){
        if(p.time>elapsed+.12)continue;
        if(p.grounded&&y<p.y+PHYSICS.trailHeight+.25&&y+1.8>p.y&&segmentDistance(old,{x,z},p.a,p.b)<3.5)return d;
        if(Math.abs(p.time-elapsed)<.15&&Math.abs(y-p.y)<2&&Math.hypot(x-p.b.x,z-p.b.z)<4)return d;
      }
      if(elapsed<.9)for(const o of this.riders){
        if(o.id===r.id||!o.alive||Math.abs(y-o.y)>2)continue;
        const heading=o.angle-(o.yawRate||0)*elapsed*.5;
        if(Math.hypot(x-o.x-Math.sin(heading)*o.speed*elapsed,z-o.z-Math.cos(heading)*o.speed*elapsed)<4)return d;
      }
    }
    return range;
  }
  ai(r,dt){
    r.decision-=dt;if(r.decision>0)return;const hard=this.difficulty==='hard';r.decision=(hard?.065:.18)+this.random()*(hard?.02:.04);
    const range=Math.max(26,r.speed*(hard?2.2:this.difficulty==='easy'?1.25:1.8));let best=-Infinity,choice=0,straight=0,chosenClearance=0;
    let wanted=null,pickupDistance=Infinity;for(const p of this.pickups){if(!p.active||!(p.type==='boost'?r.boostCharges<1:r.jumpCharges<1))continue;const d=Math.hypot(p.x-r.x,p.z-r.z);if(d<pickupDistance){wanted=p;pickupDistance=d;}}
    const zoneDanger=this.suddenDeath&&Math.hypot(r.x,r.z)>this.safeRadius-Math.max(45,r.speed*2);
    let attack=this.difficulty==='hard'&&!zoneDanger?attackTarget(r,this.riders,this.size,this.time,this.teams):null;
    if(attack&&this.suddenDeath&&Math.hypot(attack.x,attack.z)>this.safeRadius-15)attack=null;
    r.attackTargetId=attack?.id??null;
    const seek=!zoneDanger&&wanted&&(!this.suddenDeath||Math.hypot(wanted.x,wanted.z)<this.safeRadius-25)&&pickupDistance<(attack?28:110);
    const goal=seek?wanted:attack||{x:0,z:0},center=Math.atan2(goal.x-r.x,goal.z-r.z),centerDelta=Math.atan2(Math.sin(center-r.angle),Math.cos(center-r.angle));
    const forecast=hard?this.forecastHumanTrails(r):[],paths=(hard?[0,-.3,.3,-.65,.65,-1,1]:[0,-.5,.5,-1,1]).map(steer=>({steer,clearance:hard?this.hardDanger(r,steer,range,forecast):this.danger(r,steer,range)}));
    const safest=Math.max(...paths.map(p=>p.clearance));
    for(const {steer,clearance} of paths){if(!steer)straight=clearance;
      // Attack only through a corridor that leaves enough time to turn away.
      if(hard&&clearance<Math.min(safest-5,Math.max(22,r.speed*1.35)))continue;
      const horizon=attack?.8:.7,heading=r.angle-cornerRate(Math.max(15,r.speed),steer)*horizon,delta=Math.atan2(Math.sin(center-heading),Math.cos(center-heading));
      const toward=attack?Math.abs(delta):Math.abs(centerDelta+steer*.7),unsafe=clearance<Math.max(12,r.speed*.45),score=clearance-Math.abs(steer-r.aiTurn)*2-(seek?toward*6:zoneDanger?toward*14:attack?toward*28:Math.hypot(r.x,r.z)>this.size*.55?toward*3:Math.abs(steer)*1.4)-(attack&&unsafe?120:0);
      if(score>best){best=score;choice=steer;chosenClearance=clearance;}}
    r.aiBrake=hard?chosenClearance<r.speed*.9||straight<r.speed*.9:straight<r.speed*.55;
    if(hard){
      // Spend a collected jump only when its swept flight and landing are safer.
      if(r.jumpCharges>0&&r.grounded&&r.jumpCD===0&&straight>r.speed*.22&&straight<r.speed*.7){
        const flight=this.hardDanger(r,0,range,forecast,true);
        if(flight>Math.max(chosenClearance+10,r.speed*1.2)&&this.jump(r)){choice=0;r.aiBrake=false;chosenClearance=flight;}
      }
    }else if(straight<r.speed*.38&&r.jumpCD===0)this.jump(r);
    r.aiTurn=choice;
    r.aiBoost=!r.aiBrake&&straight>range-2&&chosenClearance>range-2&&Math.abs(choice)<.2&&r.boostCharges>0&&this.random()<(attack?.45:.15);
  }
  deflectBoundary(r){
    const limit=this.size-BOUNDARY.clearance,hitX=Math.abs(r.x)>=limit,hitZ=Math.abs(r.z)>=limit;if(!hitX&&!hitZ)return false;
    const nx=hitX?-Math.sign(r.x):0,nz=hitZ?-Math.sign(r.z):0;let vx=Math.sin(r.travelAngle),vz=Math.cos(r.travelAngle);
    if(hitX&&hitZ){vx=nx;vz=nz;}else{
      const tangent=hitX?vz:vx,sign=Math.abs(tangent)>.12?Math.sign(tangent):(r.id%2?1:-1),along=clamp(Math.abs(tangent),.55,.7)*sign,inward=Math.sqrt(1-along*along);
      vx=hitX?nx*inward:along;vz=hitZ?nz*inward:along;
    }
    r.x=clamp(r.x,-limit,limit);r.z=clamp(r.z,-limit,limit);r.angle=r.travelAngle=Math.atan2(vx,vz);r.wallHeading=r.angle;r.wallLock=BOUNDARY.lockSeconds;r.yawRate=0;r.turn=0;r.surfaceVelocity=0;r.lastTrail=null;
    this.events.push({type:'wall',id:r.id,x:r.x,z:r.z});return true;
  }
  // Ramp collision: solid underside of the curved entrances plus guard rails on the elevated deck.
  // Deterministic and shared by the server, the client prediction and the bots.
  rampContact(r,old,dt){
    const block=rampBlock(r.x,r.z,old.x,old.z,r.y,this.layout,this.size,old);
    if(block){
      let dx=r.x-old.x,dz=r.z-old.z;const into=dx*block.nx+dz*block.nz;
      if(into<0){dx-=into*block.nx;dz-=into*block.nz;}
      r.x=old.x+dx+block.nx*.04;r.z=old.z+dz+block.nz*.04;
      let tx=dx,tz=dz;
      if(Math.hypot(tx,tz)<1e-4){tx=-block.nz;tz=block.nx;if(Math.sin(r.travelAngle)*tx+Math.cos(r.travelAngle)*tz<0){tx=-tx;tz=-tz;}}
      const heading=Math.atan2(tx,tz);
      r.angle=r.travelAngle=heading;r.wallHeading=heading;r.wallLock=.25;r.yawRate=0;r.turn=0;r.surfaceVelocity=0;r.lastTrail=null;
      this.events.push({type:'wall',id:r.id,x:r.x,z:r.z});
    }
    const rail=rampRail(r.x,r.z,r.y,this.layout,this.size);
    if(rail){
      r.x=rail.x;r.z=rail.z;
      const vx=Math.sin(r.travelAngle),vz=Math.cos(r.travelAngle),out=vx*rail.nx+vz*rail.nz;
      if(out>0){
        // Turn the bike gently along the rail (rate-limited) instead of snapping it, so it scrapes
        // along the edge without zig-zagging or bouncing between the two sides of the deck.
        const ux=vx-out*rail.nx,uz=vz-out*rail.nz,m=Math.hypot(ux,uz)||1,a=Math.atan2(ux/m,uz/m);
        const turn=clamp(Math.atan2(Math.sin(a-r.travelAngle),Math.cos(a-r.travelAngle)),-RAIL_TURN_RATE*dt,RAIL_TURN_RATE*dt);
        r.travelAngle+=turn;r.angle+=turn;
      }
    }
  }
  // Hard bots must reach sudden death unless a human eliminates them.
  canEliminate(r,owner=-1){return r.human||this.difficulty!=='hard'||this.time>=SUDDEN_DEATH.startsAt||!!this.riders[owner]?.human;}
  kill(r,owner=-1){if(!r.alive||!this.canEliminate(r,owner))return;r.rank=this.riders.filter(o=>o.alive).length;r.alive=false;r.killedBy=owner;r.eliminatedAt=this.time;r.speed=0;const killer=this.riders[owner];if(killer&&owner!==r.id)killer.kills++;this.events.push({type:'crash',id:r.id,owner,x:r.x,y:r.y,z:r.z});}
  update(dt,inputs={}){
    const steps=Math.max(1,Math.ceil(Math.min(dt,.035)/(1/120))),events=[];for(let i=0;i<steps&&!this.finished;i++){this.step(Math.min(dt,.035)/steps,inputs);events.push(...this.events);}this.events=events;
  }
  step(dt,inputs={}){
    if(this.finished)return;dt=Math.min(dt,.035);this.time+=dt;this.events=[];
    if(!this.suddenDeath&&this.time>=SUDDEN_DEATH.startsAt){this.suddenDeath=true;this.events.push({type:'sudden-death'});for(const r of this.riders)r.decision=0;}
    // Performance: the trail list and its spatial index are rebuilt ten times a second instead of
    // on every 120 Hz physics step. Collision checks below still ignore trails older than TRAIL_LIFE.
    if(!this.cells||this.time-this.pruneAt>=PRUNE_INTERVAL||this.time<this.pruneAt){this.pruneAt=this.time;this.trails=this.trails.filter(t=>this.time-t.time<TRAIL_LIFE);this.cells=new Map();for(const t of this.trails)this.indexTrail(t);}
    for(const r of this.riders){
      if(!r.alive)continue;r.previous={x:r.x,z:r.z,y:r.y,angle:r.angle};
      r.jumpCD=Math.max(0,r.jumpCD-dt);r.landing=damp(r.landing,0,12,dt);
      let input=inputs[r.id]||{};if(!r.human){this.ai(r,dt);input={turn:r.aiTurn,boost:r.aiBoost,brake:r.aiBrake};}if(input.jump)this.jump(r);
      const wallDistance=this.size-Math.max(Math.abs(r.x),Math.abs(r.z));r.wallLock=Math.max(0,r.wallLock-dt);
      const recovering=r.wallHeading!==null&&(r.wallLock>0||wallDistance<BOUNDARY.releaseDistance);if(!recovering)r.wallHeading=null;
      const steer=recovering?0:clamp(input.turn||0,-1,1);r.turn=damp(r.turn,steer,steer===0?PHYSICS.steeringReturn:PHYSICS.steeringResponse,dt);
      r.boostRemaining=Math.max(0,r.boostRemaining-dt);
      if(input.boost&&!r.boostPressed&&r.boostCharges>0&&r.boostRemaining<=0&&!input.brake){r.boostCharges--;r.boostRemaining=2.8;this.events.push({type:'boost',id:r.id});}
      r.boostPressed=!!input.boost;const boost=r.boostRemaining>0&&!input.brake;r.boost=boost;r.energy=r.boostRemaining/2.8*100;
      const target=input.brake?PHYSICS.brake:boost?PHYSICS.boost:PHYSICS.cruise;
      const acceleration=target<r.speed?(input.brake?PHYSICS.braking:6):boost?PHYSICS.boostAcceleration:input.brake?PHYSICS.brakeAcceleration:PHYSICS.acceleration;
      r.speed=clamp(r.speed+clamp(target-r.speed,-acceleration*dt,acceleration*dt),0,PHYSICS.cruise);
      r.yawRate=damp(r.yawRate,cornerRate(r.speed,r.turn,!r.grounded),28,dt);r.angle-=r.yawRate*dt;
      if(recovering){r.angle=r.travelAngle=r.wallHeading;r.yawRate=0;}
      const headingError=Math.atan2(Math.sin(r.angle-r.travelAngle),Math.cos(r.angle-r.travelAngle));
      r.travelAngle+=headingError*(1-Math.exp(-(r.grounded?32:5)*dt));
      const old={x:r.x,z:r.z,y:r.y,grounded:r.grounded};r.x+=Math.sin(r.travelAngle)*r.speed*dt;r.z+=Math.cos(r.travelAngle)*r.speed*dt;r.dist+=r.speed*dt;
      this.deflectBoundary(r);
      this.rampContact(r,old,dt);
      const nextGround=rideHeight(r.x,r.z,this.size,this.layout,r.y+Math.max(0,r.verticalVelocity)*dt,old),nextSurfaceVelocity=(nextGround-r.ground)/dt;
      if(r.grounded){
        const curvature=(nextSurfaceVelocity-r.surfaceVelocity)/dt;
        if((r.ground>surfaceHeight(old.x,old.z,this.size,this.layout)+.4&&nextGround<r.ground-.9)||(r.speed>22&&r.surfaceVelocity>2&&curvature<-PHYSICS.gravity*.85)){r.grounded=false;r.verticalVelocity=clamp(r.surfaceVelocity,0,PHYSICS.maxRampLaunch);r.jumpTime=.001;r.lastTrail=null;this.events.push({type:'launch',id:r.id});}
        else{r.y=nextGround;r.verticalVelocity=0;r.surfaceVelocity=damp(r.surfaceVelocity,nextSurfaceVelocity,24,dt);}
      }
      r.ground=nextGround;
      if(!r.grounded){r.verticalVelocity-=PHYSICS.gravity*dt;r.y+=r.verticalVelocity*dt;r.jumpTime+=dt;if(r.y<=nextGround&&r.verticalVelocity<=nextSurfaceVelocity){const impact=Math.max(0,-r.verticalVelocity);r.y=nextGround;r.grounded=true;r.verticalVelocity=0;r.surfaceVelocity=nextSurfaceVelocity;r.jumpTime=0;r.landing=clamp(impact*.018,0,.22);this.events.push({type:'land',id:r.id,impact});}}
      r.jumpHeight=Math.max(0,r.y-r.ground);
      const aheadRaw=rideHeight(r.x+Math.sin(r.angle)*1.5,r.z+Math.cos(r.angle)*1.5,this.size,this.layout,r.y+1.5,r);
      const aheadDelta=aheadRaw<r.ground-3?0:aheadRaw-r.ground;
      const pitchTarget=r.grounded?clamp(-Math.atan2(aheadDelta,1.5),-1.15,.85):-Math.atan2(r.verticalVelocity,Math.max(15,r.speed))*.45;
      r.pitch=damp(r.pitch,pitchTarget,r.grounded?10:5,dt);r.lean=damp(r.lean,-clamp(Math.atan2(r.yawRate*r.speed,21),-.72,.72),25,dt);
      {for(const t of this.nearTrails(r.x,r.z)){if(this.time-t.time>=TRAIL_LIFE)continue;if(!this.canEliminate(r,t.owner))continue;if(t.owner===r.id&&this.time-t.time<.85)continue;if(r.y<Math.max(t.a.y||0,t.b.y||0)+PHYSICS.trailHeight&&r.y+1.8>Math.min(t.a.y||0,t.b.y||0)&&segmentDistance(old,r,t.a,t.b)<.62){this.kill(r,t.owner);break;}}}
      if(!r.alive)continue;
      for(const o of this.riders){if(o.id<=r.id||!o.alive||Math.abs(o.y-r.y)>1.7)continue;if(Math.hypot(o.x-r.x,o.z-r.z)<1.3){this.kill(r,o.id);this.kill(o,r.id);}}
      if(!r.alive)continue;
      if(r.grounded&&this.time-r.trailAt>.055){const rear={x:r.x-Math.sin(r.angle)*1.8,z:r.z-Math.cos(r.angle)*1.8,y:r.ground+.05};const a=r.lastTrail||rear;if(Math.hypot(rear.x-a.x,rear.z-a.z)>.04){const t={a,b:rear,time:this.time,owner:r.id,color:r.color};this.trails.push(t);this.indexTrail(t);}r.lastTrail=rear;r.trailAt=this.time;}else if(!r.grounded)r.lastTrail=null;
      for(const p of this.pickups){if(p.active&&r.jumpHeight<3&&Math.hypot(p.x-r.x,p.z-r.z)<4&&(p.type==='boost'?r.boostCharges<1:p.type==='jump'&&r.jumpCharges<1)){p.active=false;if(p.type==='boost')r.boostCharges=1;else r.jumpCharges=1;this.events.push({type:'pickup',id:r.id,power:p.type});}}
    }
    // Resolve zone eliminations together: no array-order winner or false #1 in a tie.
    const outside=this.riders.filter(r=>r.alive&&this.outsideSafeArea(r));
    const zoneRank=this.riders.filter(r=>r.alive).length;
    for(const r of outside){this.kill(r);r.rank=zoneRank;r.deathReason='sudden-death';this.events[this.events.length-1].reason='sudden-death';}
    const collected=this.pickups.filter(p=>!p.active);this.pickups=this.pickups.filter(p=>p.active);
    for(const p of collected)this.pendingPickups.push({previous:p,due:this.time+30});
    for(let i=this.pendingPickups.length-1;i>=0;i--){const pending=this.pendingPickups[i];if(this.time+1e-8>=pending.due&&this.spawnPickup(pending.previous))this.pendingPickups.splice(i,1);}
    const alive=this.riders.filter(r=>r.alive),teams=new Set(alive.map(r=>r.team));if(teams.size<=1){this.finished=true;this.winner=alive[0]?.team??null;}
    // Sudden death tightens the arena; only survival can award victory.
  }
}

export function playerStanding(arena,id=0){const p=arena.riders[id],alive=arena.riders.filter(r=>r.alive);const won=p.alive&&alive.length===1;return {won,rank:won?1:p.rank??alive.length};}
