import test from 'node:test';
import assert from 'node:assert/strict';
import {Arena,MAPS} from '../dist/core.js';
import {pickupSpacing} from '../dist/pickup-placement.js';
import {TrailRenderCache} from '../dist/trail-render-cache.js';
import {Room} from '../server/worker.js';

test('every map waits a full 30 simulation seconds before relocating a collected pickup',()=>{
 for(const {size} of Object.values(MAPS)){
  const a=new Arena({count:2,humans:2,layout:'grid',size,random:()=>.5}),old=a.pickups[0],others=a.pickups.slice(1);
  Object.assign(a.riders[0],{x:old.x,z:old.z,y:0,ground:0,speed:0});a.update(.001);
  assert.equal(a.pickups.length,4);assert.equal(a.pendingPickups.length,1);assert(!a.pickups.includes(old));
  assert.equal(a.pendingPickups[0].due,a.time+30);
  a.time=a.pendingPickups[0].due-.01;a.update(.005);assert.equal(a.pickups.length,4);
  a.update(.005);assert.equal(a.pickups.length,5);assert.equal(a.pendingPickups.length,0);
  assert(others.every(p=>a.pickups.includes(p)));
  const p=a.pickups.find(p=>!others.includes(p));assert.equal(p.type,old.type);
  assert(Math.hypot(p.x-old.x,p.z-old.z)>=pickupSpacing(size));
  for(const o of others)assert(Math.hypot(p.x-o.x,p.z-o.z)>=pickupSpacing(size));
  a.update(.035);assert.equal(a.pickups.length,5);
 }
});
test('five simultaneous collections each respawn once after their cooldown, with no refill before it',()=>{
 const a=new Arena({count:6,humans:6,layout:'grid',random:()=>.5});
 a.pickups.forEach((p,i)=>Object.assign(a.riders[i],{x:p.x,z:p.z,y:0,ground:0,speed:0}));a.update(.001);
 assert.equal(a.pickups.length,0);assert.equal(a.pendingPickups.length,5);
 a.time+=29.9;a.update(.035);assert.equal(a.pickups.length,0);
 a.time=a.pendingPickups[0].due;a.update(.001);assert.equal(a.pickups.length,5);assert.equal(a.pendingPickups.length,0);
 assert.equal(a.pickups.filter(p=>p.type==='boost').length,3);assert.equal(a.pickups.filter(p=>p.type==='jump').length,2);
 for(let i=0;i<5;i++)for(let j=0;j<i;j++)assert(Math.hypot(a.pickups[i].x-a.pickups[j].x,a.pickups[i].z-a.pickups[j].z)>=pickupSpacing(a.size));
});
test('online snapshots remove collected pickups during cooldown and publish only the server respawn',()=>{
 const room=new Room({}),packets=[];room.config={count:2,layout:'grid',size:300};
 room.send=p=>packets.push(JSON.parse(JSON.stringify(p)));room.sendActive=room.send;
 for(const id of ['a','b'])room.players.set(id,{id,name:id,input:{},socket:{send(){}}});
 room.begin();clearInterval(room.timer);const a=room.arena,p=a.pickups[0];
 Object.assign(a.riders[0],{x:p.x,z:p.z,y:0,ground:0,speed:0});a.update(.001);room.snapshot();
 assert.equal(packets.at(-1).pickups.length,4);
 a.time=a.pendingPickups[0].due-.1;room.snapshot();assert.equal(packets.at(-1).pickups.length,4);
 a.time+=.1;a.update(.001);room.snapshot();assert.equal(packets.at(-1).pickups.length,5);
 assert.deepEqual(packets.at(-1).pickups,a.pickups);assert(!a.pickups.some(o=>o.x===p.x&&o.z===p.z));
});
test('trail cache skips unchanged matrices but updates new segments, fading, removal and next rounds',()=>{
 const cache=new TrailRenderCache(),calls=[];const draw=(...args)=>calls.push(args);
 const first={a:{x:0,z:0},b:{x:0,z:2},color:'#0ff',time:0},second={...first,time:1};
 assert.deepEqual(cache.update([first],0,1.65,draw),{count:1,changed:true});assert.equal(calls.length,1);
 assert.deepEqual(cache.update([first],.1,1.65,draw),{count:1,changed:false});assert.equal(calls.length,1);
 cache.update([first,second],1,1.65,draw);assert.equal(calls.length,2);assert.equal(calls.at(-1)[0],1);
 cache.update([first,second],12,1.65,draw);assert.equal(calls.length,3);assert.equal(calls.at(-1)[4],.825);
 cache.update([second],13.01,1.65,draw);assert.equal(calls.length,4);assert.equal(cache.segments.length,1);
 cache.update([],13.1,1.65,draw);assert.equal(cache.segments.length,0);
 cache.update([{...first}],0,1.65,draw);assert.equal(calls.length,5);
});
test('cached trail geometry matches an uncached draw through network tail changes',()=>{
 const cache=new TrailRenderCache(),slots=[],height=1.65;
 let trails=Array.from({length:100},(_,i)=>({a:{x:i,z:0},b:{x:i,z:2},color:'#0ff',time:i*.05}));
 for(let frame=0;frame<300;frame++){
  const time=frame/20;trails=trails.filter(t=>time-t.time<13);
  const tail={a:{x:100,z:time},b:{x:100,z:time+1},time,color:'#f0f'},visible=[...trails,tail];
  const result=cache.update(visible,time,height,(i,a,b,color,h)=>slots[i]={a,b,color,h});
  assert.equal(result.count,visible.length);
  for(let i=0;i<visible.length;i++){const t=visible[i];assert.deepEqual(slots[i],{a:t.a,b:t.b,color:t.color,h:height*Math.max(.1,Math.min(1,(13-time+t.time)/2))});}
 }
});
