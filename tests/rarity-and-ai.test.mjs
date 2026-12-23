import test from 'node:test';
import assert from 'node:assert/strict';
import {Arena,MAPS} from '../dist/core.js';
import {pickupSpacing} from '../dist/pickup-placement.js';
function seeded(seed){return ()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);}
function spread(a){
 assert.equal(a.pickups.length,5);
 for(let i=0;i<5;i++){
  const p=a.pickups[i];assert(p.active);assert(['boost','jump'].includes(p.type));
  assert(Math.max(Math.abs(p.x),Math.abs(p.z))<a.size-30);
  for(let j=0;j<i;j++)assert(Math.hypot(p.x-a.pickups[j].x,p.z-a.pickups[j].z)>=pickupSpacing(a.size)-1e-8);
 }
}
test('every map and room size starts with five separated pickups, even with repetitive RNG',()=>{
 for(const [layout,{size}] of Object.entries(MAPS))for(const count of [2,4,6,10,15])for(const random of [()=>0,()=>.5,()=>.999999,seeded(count)]){
  const a=new Arena({count,humans:count,layout,size,random});spread(a);
  assert.equal(a.pickups.filter(p=>p.type==='boost').length,3);assert.equal(a.pickups.filter(p=>p.type==='jump').length,2);
  for(const p of a.pickups)assert(a.riders.every(r=>Math.hypot(p.x-r.x,p.z-r.z)>=36));
  a.spawnPickup();spread(a);
 }
});
test('hundreds of respawns retain spacing and move at least one spacing away',()=>{
 for(const [layout,{size}] of Object.entries(MAPS)){
  const a=new Arena({layout,size,random:seeded(size)});
  for(let i=0;i<100;i++){
   const old=a.pickups.shift(),p=a.spawnPickup(old);assert(p);
   assert.equal(p.type,old.type);assert(Math.hypot(p.x-old.x,p.z-old.z)>=pickupSpacing(size));spread(a);
  }
 }
});
test('simultaneous collections schedule only consumed items, preserving five total slots',()=>{
 const a=new Arena({count:4,humans:4,layout:'grid',random:seeded(123)}),before=a.pickups.slice();
 for(let i=0;i<3;i++)Object.assign(a.riders[i],{x:before[i].x,z:before[i].z,ground:0,y:0,speed:0});
 a.update(.001);assert.equal(a.pickups.length,2);assert.equal(a.pendingPickups.length,3);assert.equal(a.events.filter(e=>e.type==='pickup').length,3);
 for(let i=0;i<3;i++)assert(!a.pickups.includes(before[i]));
 assert(a.pickups.includes(before[3]));assert(a.pickups.includes(before[4]));
});
test('bots and humans store at most one of each; full inventory leaves pickups available',()=>{
 for(const human of [true,false]){
  const a=new Arena({count:2,humans:human?2:1,difficulty:'hard',layout:'grid',random:seeded(3)}),r=a.riders[human?0:1];
  Object.assign(r,{x:0,z:0,y:0,ground:0,speed:0,angle:0,travelAngle:0,decision:Infinity});
  a.pickups=[{x:0,z:0,type:'boost',active:true},{x:0,z:0,type:'jump',active:true}];a.update(.001);
  assert.equal(r.boostCharges,1);assert.equal(r.jumpCharges,1);
  const full=[{x:r.x,z:r.z,type:'boost',active:true},{x:r.x,z:r.z,type:'jump',active:true}];a.pickups=full;a.update(.001);
  assert.equal(r.boostCharges,1);assert.equal(r.jumpCharges,1);assert(full.every(p=>p.active));
  assert(a.jump(r));assert.equal(r.jumpCharges,0);assert(!a.jump(r));
  a.pickups=[];if(!human)r.aiBoost=true;
  a.update(.001,{[r.id]:{boost:true}});assert.equal(r.boostCharges,0);assert(r.boostRemaining>0);
 }
});
function ambush(distance,jumps=0){
 const a=new Arena({count:2,humans:1,layout:'grid',difficulty:'hard',random:()=>.5});a.time=10;a.pickups=[];
 Object.assign(a.riders[0],{x:0,z:200,y:0,ground:0,speed:50,angle:Math.PI/2,travelAngle:Math.PI/2});
 const bot=a.riders[1];Object.assign(bot,{x:0,z:0,y:0,ground:0,speed:50,angle:0,travelAngle:0,jumpCharges:jumps});
 a.trails=[{a:{x:-80,z:distance,y:0},b:{x:80,z:distance,y:0},owner:0,time:10,color:'#fff'}];return {a,bot};
}
test('hard bots evade a human trail across their attack route at 30/60/120 Hz',()=>{
 for(const hz of [30,60,120])for(const distance of [30,40,60]){
  const {a,bot}=ambush(distance);for(let i=0;i<hz*2&&!a.finished;i++)a.update(1/hz);
  assert(bot.alive,`${distance}m at ${hz}Hz`);assert(Math.abs(bot.x)>40);assert.equal(bot.jumpCharges,0);
 }
});
test('a trapped hard bot uses its collected jump; without one the human still earns the kill',()=>{
 for(const jumps of [0,1]){
  const {a,bot}=ambush(20,jumps);let used=0;
  for(let i=0;i<120&&!a.finished;i++){a.update(1/60);used+=a.events.filter(e=>e.type==='jump'&&e.id===bot.id).length;}
  assert.equal(bot.alive,!!jumps);assert.equal(bot.jumpCharges,0);assert.equal(used,jumps);
  if(!jumps){assert.equal(bot.killedBy,0);assert.equal(a.riders[0].kills,1);}
 }
});
test('hard bots anticipate a crossing human before the new trail exists',()=>{
 const {a,bot}=ambush(100);a.trails=[];Object.assign(a.riders[0],{x:-12,z:30,speed:50,angle:Math.PI/2,yawRate:0});
 const forecast=a.forecastHumanTrails(bot);assert.equal(forecast.length,6);assert(a.hardDanger(bot,0,100,forecast)<40);
 a.ai(bot,.02);assert.notEqual(bot.aiTurn,0);assert.equal(bot.attackTargetId,0);
});
