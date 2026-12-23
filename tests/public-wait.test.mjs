import test from 'node:test';
import assert from 'node:assert/strict';
import {Room} from '../server/worker.js';

function setup(t,capacity=6,publicRoom=true){
 t.mock.timers.enable({apis:['Date','setTimeout','setInterval'],now:100000});
 const room=new Room({}),messages=[];
 room.config={count:capacity,roundCount:3,layout:'grid',size:400};room.public=publicRoom;
 function join(id){const p={id,name:id,score:0,input:{},socket:{send(s){messages.push({id,...JSON.parse(s)});},close(){}}};room.players.set(id,p);room.host??=id;room.schedulePublicStart();room.lobby();return p;}
 return {room,messages,join};
}
test('partly filled public room starts at fifteen seconds from first actual join and backfills bots',t=>{
 const {room,join,messages}=setup(t);join('a');t.mock.timers.tick(10000);join('b');
 assert.equal(messages.at(-1).waitRemainingMs,5000);t.mock.timers.tick(4999);assert.equal(room.phase,'lobby');
 t.mock.timers.tick(1);assert.equal(room.phase,'racing');assert.equal(room.arena.riders.length,6);
 const starts=messages.filter(m=>m.type==='start');assert.equal(starts.length,2);assert.equal(starts[0].config.count,6);assert.equal(starts[0].config.humans,2);assert.equal(room.publicTimer,null);
});
test('a full public room starts immediately and cancels its waiting timer',t=>{
 const {room,join,messages}=setup(t,4);for(const id of ['a','b','c','d'])join(id);
 assert.equal(room.phase,'racing');assert.equal(room.arena.riders.length,4);assert.equal(room.publicTimer,null);
 room.schedulePublicStart();assert.equal(messages.filter(m=>m.type==='start').length,4);assert.equal(room.round,1);
});
test('one rider starts with bots after the fifteen-second deadline',t=>{
 const {room,join}=setup(t);join('a');t.mock.timers.tick(14999);assert.equal(room.phase,'lobby');assert.equal(room.arena,null);
 t.mock.timers.tick(1);assert.equal(room.phase,'racing');assert.equal(room.arena.riders.length,6);assert.equal(room.arena.riders.filter(r=>r.human).length,1);
});
test('departures preserve the original deadline and backfill open seats with bots',t=>{
 const {room,join}=setup(t);join('a');join('b');const c=join('c');t.mock.timers.tick(5000);room.leave(c);
 t.mock.timers.tick(10000);assert.equal(room.phase,'racing');assert.deepEqual(room.roundIds,['a','b','bot-0','bot-1','bot-2','bot-3']);
});
test('empty rooms cancel pending starts; a reused public room gets a new deadline',t=>{
 const {room,join}=setup(t);const config={...room.config};const a=join('a');t.mock.timers.tick(10000);room.leave(a);
 assert.equal(room.publicTimer,null);assert.equal(room.publicDeadline,null);t.mock.timers.tick(20000);assert.equal(room.arena,null);
 room.config=config;join('b');join('c');t.mock.timers.tick(14999);assert.equal(room.phase,'lobby');t.mock.timers.tick(1);assert.equal(room.phase,'racing');
});
test('custom rooms never auto-start from the public waiting deadline',t=>{
 const {room,join}=setup(t,4,false);join('a');join('b');t.mock.timers.tick(60000);assert.equal(room.phase,'lobby');assert.equal(room.arena,null);
});
test('public manual start is ignored and automatic deadline starts once',t=>{
 const {room,join}=setup(t);join('a');join('b');room.message(room.players.get('a'),JSON.stringify({type:'start'}));
 assert.equal(room.phase,'lobby');t.mock.timers.tick(15000);room.schedulePublicStart();assert.equal(room.round,1);
});