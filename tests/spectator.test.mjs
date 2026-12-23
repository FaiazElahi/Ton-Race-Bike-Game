import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {spectatorTarget,cycleSpectator,canSpectate} from '../dist/spectator.js';
for(const mode of ['solo','online','custom'])test(mode+': spectator cycle includes every living rider and skips eliminated riders',()=>{
 const riders=Array.from({length:15},(_,id)=>({id,name:'Rider '+id,alive:id!==0&&id!==4,human:mode!=='solo'}));
 let id=1;const seen=new Set();for(let i=0;i<13;i++){seen.add(id);id=cycleSpectator(riders,id).id;}
 assert.equal(seen.size,13);assert.ok(seen.has(14));assert.ok(!seen.has(4));assert.equal(id,1);assert.equal(cycleSpectator(riders,1,-1).id,14);
 assert.equal(spectatorTarget(riders,12).id,12);riders[12].alive=false;assert.notEqual(spectatorTarget(riders,12).id,12);
 assert.equal(canSpectate({riders,finished:false}),true);assert.equal(canSpectate({riders,finished:true}),false);riders[0].alive=true;assert.equal(canSpectate({riders,finished:false}),false);
 for(const r of riders)r.alive=false;assert.equal(spectatorTarget(riders,3),null);assert.equal(cycleSpectator(riders,3),null);
});
test('actual death dialog enters spectator mode and offers no spectate action after match ends',()=>{
 const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8'),nodes=new Map();
 const node=id=>{if(!nodes.has(id))nodes.set(id,{classList:{add(){},remove(){}},hidden:false,disabled:false});return nodes.get(id);};
 const arena={riders:[{id:0,alive:false,rank:3},{id:1,alive:true},{id:2,alive:true}],finished:false};let selected=null,title='',html='',boards=0;
 const context=vm.createContext({mobileDevice:false,network:null,state:'playing',arena,resultRecorded:false,rounds:0,watchedId:null,keys:{},touch:{},accumulator:1,$:node,document:{body:{classList:{add(){},remove(){}}}},platform:{start(){},stop(){},busy:false},canSpectate,spectatorTarget,playerStanding:()=>({won:false,rank:3}),showLeaderboard:()=>boards++,beep(){},dialog:(t,h)=>{title=t;html=h;},beginSpectating:null,rotationBlocked:()=>false,chooseSpectator:id=>selected=id,menu(){}});
 for(const name of ['result','beginSpectating'])vm.runInContext(game.match(new RegExp('^function '+name+'\\(.*$','m'))[0],context);
 vm.runInContext('result()',context);assert.equal(context.state,'result');assert.equal(title,"Defeat! You're #3");assert.match(html,/SPECTATE RIDERS/);assert.equal(boards,0);arena.finished=true;vm.runInContext('result()',context);assert.equal(boards,0);arena.finished=false;
 node('watch-riders').onclick();assert.equal(context.state,'spectating');assert.equal(selected,1);assert.equal(node('overlay').hidden,true);assert.equal(context.accumulator,0);
 arena.finished=true;vm.runInContext('result()',context);assert.equal(context.state,'result');assert.doesNotMatch(html,/SPECTATE RIDERS/);assert.equal(context.rounds,1);assert.equal(boards,1);
});
