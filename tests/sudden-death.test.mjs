import test from 'node:test';
import assert from 'node:assert/strict';
import {Arena,MAPS,SUDDEN_DEATH,suddenDeathRadius,suddenDeathState,playerStanding,surfaceHeight} from '../dist/core.js';
import {createSuddenDeathZone} from '../dist/sudden-death.js';
function arena(layout='ridge',count=3){return new Arena({layout,size:MAPS[layout].size,count,humans:count,random:()=>.5});}
function place(r,x,z,y=0){Object.assign(r,{x,z,y,ground:y,speed:0,angle:0,travelAngle:0,lastTrail:null});}

test('sudden death starts once at exactly 180 seconds, without a timer victory',()=>{
 const a=arena();a.time=179.98;a.update(.01);assert.equal(a.suddenDeath,false);
 a.update(.02);assert.equal(a.suddenDeath,true);assert.equal(a.finished,false);
 assert.equal(a.events.filter(e=>e.type==='sudden-death').length,1);
 a.update(.02);assert.equal(a.events.filter(e=>e.type==='sudden-death').length,0);
});
test('all maps use fixed ten-second targets that get smaller without continuous movement',()=>{
 for(const {size} of Object.values(MAPS)){
  for(let stage=0;stage<20;stage++){
   const time=180+stage*10,radius=suddenDeathRadius(size,time);
   assert.equal(suddenDeathRadius(size,time+9.999),radius);
   assert(suddenDeathRadius(size,time+10)<radius);
   assert.equal(suddenDeathState(size,time).secondsLeft,10);
   assert.equal(suddenDeathState(size,time+9.999).secondsLeft,1);
  }
 }
});
test('each target allows ten seconds to enter; expired boundary remains lethal',()=>{
 for(const [layout,{size}] of Object.entries(MAPS)){
  const a=arena(layout);a.time=189.99;place(a.riders[0],size*.9,0);place(a.riders[1],0,0);place(a.riders[2],-10,0);
  a.update(.001);assert(a.riders[0].alive);a.update(.02);assert(!a.riders[0].alive);
  const b=arena(layout);b.time=190.01;place(b.riders[0],size*.65,0);place(b.riders[1],0,0);place(b.riders[2],-10,0);
  b.update(.001);assert(b.riders[0].alive,'new smaller target must allow entry time');
  b.time=199.99;b.update(.02);assert(!b.riders[0].alive,'second target is enforced after ten seconds');
  const c=arena(layout);c.time=195;place(c.riders[0],size*.9,0);place(c.riders[1],0,0);place(c.riders[2],-10,0);
  c.update(.001);assert(!c.riders[0].alive,'expired outer boundary stays lethal');
 }
});
test('warning lasts only the first 2.5 seconds and never reappears on later stages',()=>{
 assert(!suddenDeathState(300,179.999).notice);
 for(const time of [180,181,182.499])assert(suddenDeathState(300,time).notice);
 for(const time of [182.5,183,190,200,300])assert(!suddenDeathState(300,time).notice);
});
test('yellow-zone exits destroy human and bot riders, including airborne riders, without awarding a kill',()=>{
 const a=arena();a.time=189.99;place(a.riders[0],a.size*.9,0);place(a.riders[1],-a.size*.9,0,50);a.riders[1].human=false;a.riders[1].grounded=false;place(a.riders[2],0,0);
 a.update(.02);assert.equal(a.riders[0].alive,false);assert.equal(a.riders[1].alive,false);assert.equal(a.riders[2].alive,true);
 assert.equal(a.finished,true);assert.equal(a.winner,2);assert(a.events.filter(e=>e.type==='crash').every(e=>e.reason==='sudden-death'&&e.owner===-1));
 assert(a.riders.every(r=>r.kills===0));assert.equal(a.riders[0].rank,3);assert.equal(a.riders[1].rank,3);
});
test('being outside the future zone is harmless before the timer ends',()=>{
 const a=arena();place(a.riders[0],100,0);a.time=179;a.update(.02);assert(a.riders[0].alive);assert(!a.suddenDeath);
});
test('simultaneous outside eliminations cannot invent a winner, and new rounds reset the zone',()=>{
 const a=arena();a.time=240;place(a.riders[0],100,0);place(a.riders[1],-100,0);place(a.riders[2],0,100);a.update(.01);
 assert(a.finished);assert.equal(a.winner,null);assert(a.riders.every(r=>!r.alive&&r.rank===3));assert.equal(playerStanding(a).won,false);assert.equal(arena().suddenDeath,false);
});
test('bots anticipate the shrinking boundary instead of following pickups outside it',()=>{
 const a=arena();a.time=240;a.suddenDeath=true;const r=a.riders[0];place(r,0,a.safeRadius-6);r.speed=180/3.6;r.human=false;
 assert(a.danger(r,0,40)<10);a.ai(r,.02);assert.notEqual(r.aiTurn,0);
 a.pickups=[];a.random=()=>.99;for(let i=0;i<5;i++)a.spawnPickup();assert.equal(a.pickups.length,5);for(let i=0;i<5;i++)for(let j=0;j<i;j++)assert(Math.hypot(a.pickups[i].x-a.pickups[j].x,a.pickups[i].z-a.pickups[j].z)>=a.size*.34);
});
test('yellow terrain, outline and curtain follow all five maps with finite reusable geometry',()=>{
 const zone=createSuddenDeathZone();assert(!zone.group.visible);const geometries=zone.group.children.map(m=>m.geometry);
 for(const layout of Object.keys(MAPS)){
  const a=arena(layout);a.time=215;a.suddenDeath=true;zone.update(a);assert(zone.group.visible);
  for(const [i,mesh] of zone.group.children.entries()){
   assert.equal(mesh.geometry,geometries[i]);assert.equal(mesh.material.emissive,undefined);assert.equal(mesh.material.depthWrite,false);
   assert([...mesh.geometry.attributes.position.array].every(Number.isFinite));
  }
  const edge=zone.group.children[2].geometry.attributes.position;
  for(let i=0;i<193;i++){
   const x=edge.getX(i),z=edge.getZ(i);assert(Math.abs(Math.hypot(x,z)-a.safeRadius)<.001);
   assert(Math.abs(edge.getY(i)-surfaceHeight(x,z,a.size,layout)-.18)<.001);
  }
 }
 zone.reset();assert(!zone.group.visible);zone.update(arena());assert(!zone.group.visible);
});

test('the circle stops changing once the last rider wins',()=>{
 const a=arena();a.time=210;a.kill(a.riders[1]);a.kill(a.riders[2]);a.update(.001);
 assert(a.finished);const radius=a.safeRadius,time=a.time;a.update(.03);assert.equal(a.time,time);assert.equal(a.safeRadius,radius);
});
test('very small target meshes remain finite and inside their outer edge',()=>{
 const a=arena();a.time=600;a.suddenDeath=true;const zone=createSuddenDeathZone();zone.update(a);
 for(const mesh of zone.group.children)assert([...mesh.geometry.attributes.position.array].every(Number.isFinite));
 const edge=zone.group.children[2].geometry.attributes.position;
 for(let i=193;i<edge.count;i++)assert(Math.hypot(edge.getX(i),edge.getZ(i))<=a.safeRadius);
});
