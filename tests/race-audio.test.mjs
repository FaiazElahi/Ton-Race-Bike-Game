import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {RaceAudio} from '../dist/race-audio.js';

function audioContext(){
 const nodes=[];
 const param=()=>({value:0,setTargetAtTime(v){this.value=v;},setValueAtTime(v){this.value=v;},exponentialRampToValueAtTime(v){this.value=v;}});
 const node=kind=>{const n={kind,type:'sine',gain:param(),frequency:param(),Q:param(),threshold:param(),ratio:param(),connect(){},disconnect(){this.disconnected=true;},start(){this.started=true;},stop(){this.stopped=true;}};nodes.push(n);return n;};
 return {nodes,ctx:{currentTime:0,sampleRate:100,createGain:()=>node('gain'),createDynamicsCompressor:()=>node('compressor'),createOscillator:()=>node('oscillator'),createBiquadFilter:()=>node('filter'),createBufferSource:()=>node('buffer-source'),createBuffer:()=>({getChannelData:()=>new Float32Array(200)}),destination:{}}};
}

test('startup sweep triggers on first movement only and resets between rides',()=>{
 const {ctx,nodes}=audioContext(),audio=new RaceAudio(ctx),engineOscillators=nodes.filter(n=>n.kind==='oscillator').length;
 audio.update({speed:0},false,true);
 assert.equal(nodes.filter(n=>n.kind==='oscillator').length,engineOscillators);
 ctx.currentTime=.1;audio.update({speed:2},true,true,{active:true});
 assert.equal(nodes.filter(n=>n.kind==='oscillator').length,engineOscillators+2);
 const oneShot=nodes.filter(n=>n.kind==='oscillator').slice(engineOscillators);
 ctx.currentTime=.2;audio.update({speed:5},true,true,{active:true});
 assert.equal(nodes.filter(n=>n.kind==='oscillator').length,engineOscillators+2);
 oneShot[1].onended();
 assert(oneShot.every(n=>n.disconnected));
 ctx.currentTime=.3;audio.update({speed:0},false,true,{});
 ctx.currentTime=.4;audio.update({speed:2},true,true,{active:true});
 assert.equal(nodes.filter(n=>n.kind==='oscillator').length,engineOscillators+4);
});

test('engine pitch and filter respond to speed, acceleration, boost, and braking',()=>{
 const {ctx}=audioContext(),audio=new RaceAudio(ctx);
 audio.update({speed:10},true,true,{active:false});
 const cruisePitch=audio.voices[1].o.frequency.value;
 ctx.currentTime=.1;audio.update({speed:25},true,true,{active:false});
 const acceleratingPitch=audio.voices[1].o.frequency.value,fastFilter=audio.engineFilter.frequency.value;
 assert(acceleratingPitch>cruisePitch);
 ctx.currentTime=.2;audio.update({speed:25},true,true,{brake:true});
 const brakingPitch=audio.voices[1].o.frequency.value;
 assert(brakingPitch<acceleratingPitch);
 assert(audio.engineFilter.frequency.value<fastFilter);
 ctx.currentTime=.3;audio.update({speed:25,boost:true},true,true,{});
 assert(audio.voices[1].o.frequency.value>brakingPitch);
});

test('mute gates engine output and one-shot effects dispose their nodes',()=>{
 const {ctx,nodes}=audioContext(),audio=new RaceAudio(ctx);
 audio.update({speed:150/3.6},true,false);
 assert.equal(audio.master.gain.value,0);
 audio.update(null,false,false);
 assert.equal(audio.engine.gain.value,0);
 assert.equal(audio.engineNoise.gain.value,0);
 assert.equal(audio.wind.gain.value,0);
 audio.effect('jump');
 const source=nodes.at(-1);source.onended();
 assert(source.disconnected);
 assert(nodes.at(-2).disconnected);
});

test('game forwards live boost and brake inputs to the engine audio update',()=>{
 const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8'),calls=[],rider={alive:true,speed:18};
 const update=game.match(/^function audioUpdate\(.*$/m)?.[0];
 assert(update);
 const context=vm.createContext({audioGate:{gain:{setValueAtTime(){}}},audioCtx:{currentTime:1},raceAudio:{update:(...args)=>calls.push(args)},state:'playing',networkMenu:false,inputs:()=>[{boost:true,brake:true}],arena:{riders:[rider]},muted:false,platform:{muted:false},adPaused:false,rotationBlocked:()=>false,document:{hidden:false}});
 vm.runInContext(update+'\naudioUpdate()',context);
 assert.equal(calls.length,1);
 assert.equal(calls[0][0],rider);
 assert.equal(calls[0][1],true);
 assert.equal(calls[0][2],true);
 assert.equal(calls[0][3].boost,true);
 assert.equal(calls[0][3].brake,true);
 assert.equal(calls[0][3].active,true);
});
