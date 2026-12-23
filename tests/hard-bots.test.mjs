import test from 'node:test';
import assert from 'node:assert/strict';
import {Arena,MAPS,SUDDEN_DEATH} from '../dist/core.js';

function fixture(difficulty='hard',time=10){
 const a=new Arena({count:4,humans:1,difficulty,layout:'grid',size:300,random:()=>.5});a.time=time;a.pickups=[];a.nextPickup=Infinity;
 const bot=a.riders[1];Object.assign(bot,{x:0,z:0,y:0,ground:0,speed:40,angle:0,travelAngle:0,decision:Infinity});return {a,bot};
}
function trail(a,owner){return {a:{x:-5,z:.4,y:0},b:{x:5,z:.4,y:0},time:a.time-1,owner,color:a.riders[owner].color};}

test('Hard bots survive self and bot trails before 03:00, with no crash or kill credit',()=>{
 for(const owner of [1,2]){const {a,bot}=fixture();a.trails.push(trail(a,owner));a.update(.02);assert(bot.alive);assert.equal(a.events.filter(e=>e.type==='crash').length,0);assert(a.riders.every(r=>r.kills===0));}
});
test('player trails still kill Hard bots, even behind a protected bot trail',()=>{
 const {a,bot}=fixture();a.trails.push(trail(a,2),trail(a,0));a.update(.02);assert(!bot.alive);assert.equal(a.riders[0].kills,1);assert.equal(a.events.find(e=>e.type==='crash').owner,0);assert.equal(bot.rank,4);
});
test('Hard bot-to-bot contact is protected; player contact still eliminates both riders',()=>{
 for(const otherId of [0,2]){const {a,bot}=fixture();const other=a.riders[otherId];Object.assign(other,{x:0,z:.4,y:0,ground:0,angle:0,travelAngle:0,speed:0,decision:Infinity});a.update(.001);assert.equal(bot.alive,otherId===2);assert.equal(other.alive,otherId===2);if(otherId===0)assert.equal(other.kills,1);}
});
test('Normal and Medium bots remain vulnerable, and player vulnerability does not change',()=>{
 for(const difficulty of ['easy','normal']){const {a,bot}=fixture(difficulty);a.trails.push(trail(a,2));a.update(.02);assert(!bot.alive);}
 const {a,bot}=fixture();bot.human=true;a.trails.push(trail(a,2));a.update(.02);assert(!bot.alive);
});
test('Hard protection expires at exactly 03:00 for bot trails and bot contact',()=>{
 for(const contact of [false,true]){const {a,bot}=fixture('hard',SUDDEN_DEATH.startsAt-.001);if(contact){Object.assign(a.riders[2],{x:0,z:.4,y:0,ground:0,speed:0,decision:Infinity});}else a.trails.push(trail(a,2));a.update(.002);assert(a.suddenDeath);assert(!bot.alive);}
 const {a,bot}=fixture('hard',240);bot.x=120;a.update(.002);assert(!bot.alive);assert(a.events.some(e=>e.id===bot.id&&e.reason==='sudden-death'));
});
test('a dead human’s remaining trail is still lethal to Hard bots',()=>{
 const {a,bot}=fixture();a.trails.push(trail(a,0));a.kill(a.riders[0],2);a.update(.02);assert(!bot.alive);assert.equal(a.riders[0].kills,1);
});
test('four Hard bots survive three complete minutes on every map without human attacks',()=>{
 for(const [layout,{size}] of Object.entries(MAPS)){
  let seed=318;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  const a=new Arena({count:4,humans:0,difficulty:'hard',layout,size,random});
  while(a.time<179.999&&!a.finished){a.update(Math.min(1/30,179.999-a.time));assert(a.riders.every(r=>r.alive),layout+' lost a bot at '+a.time);}
  // Protection ends at the deadline. Collisions may now eliminate bots.
  assert(!a.finished,layout+' must remain playable until three minutes');
  a.update(.002);assert(a.suddenDeath,layout);assert.equal(a.events.filter(e=>e.type==='sudden-death').length,1);
  // Once protection expires, existing trail/contact collisions may legitimately
  // end the round. The yellow boundary itself must still provide its grace.
  assert(!a.events.some(e=>e.reason==='sudden-death'),layout+' must get the entry grace period');
  assert(a.riders.every(r=>[r.x,r.y,r.z].every(Number.isFinite)),layout);
 }
});
