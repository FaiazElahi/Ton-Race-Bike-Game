import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {renderProfile,normalizeQuality,AdaptiveResolution,applyRenderSize,UHD_PIXELS} from '../dist/render-quality.js';
import {mapLighting} from '../dist/lighting.js';
import {createTerrain} from '../dist/environment.js';
import {mergeStatic} from '../dist/scene-shared.js';

const desktop=(options={})=>renderProfile({width:3840,height:2160,quality:'high',...options});
function frames(controller,seconds,fps){const changes=[];for(let i=0;i<seconds*fps;i++)if(controller.sample(1/fps))changes.push({ratio:controller.ratio,shadows:controller.shadows,time:controller.clock});return changes;}

test('High renders native UHD on 4K screens and 2x Retina desktops',()=>{
 for(const options of [{width:3840,height:2160,devicePixelRatio:1},{width:1920,height:1080,devicePixelRatio:2},{width:2160,height:3840,devicePixelRatio:1}]){
  const p=desktop(options);assert.equal(p.width*p.height*p.initialRatio**2,UHD_PIXELS);
 }
 const fullHD=desktop({width:1920,height:1080,devicePixelRatio:1});assert.equal(fullHD.initialRatio,1);
});
test('ultrawide, 8K, zoomed and low-limit GPUs never exceed native size, UHD or GPU bounds',()=>{
 for(const [width,height] of [[7680,4320],[5120,1440],[3440,1440],[600,1000],[1,1]])for(const dpr of [.8,1,2,3,4])for(const maxTextureSize of [1024,4096,8192]){
  const p=desktop({width,height,devicePixelRatio:dpr,maxTextureSize}),w=Math.floor(width*p.maxRatio),h=Math.floor(height*p.maxRatio);
  assert(w*h<=UHD_PIXELS);assert(Math.max(w,h)<=3840);assert(Math.min(w,h)<=2160);assert(Math.max(w,h)<=maxTextureSize);assert(p.maxRatio<=dpr);
  assert(p.minRatio<=p.initialRatio&&p.initialRatio<=p.maxRatio);
 }
});
test('phones and iPads stay within their smaller budgets even at high device pixel ratios',()=>{
 for(const [width,height] of [[844,390],[932,430],[1024,768],[1366,1024],[2732,2048]])for(const quality of ['auto','high','low']){
  const p=renderProfile({width,height,mobile:true,devicePixelRatio:3,quality});
  assert(width*height*p.maxRatio**2<=1920*1080+.001);assert(p.maxRatio<=2);assert.equal(p.shadowSize,1024);
 }
 const small=renderProfile({width:1366,height:1024,mobile:true,devicePixelRatio:2,deviceMemory:4});assert.equal(small.pixelBudget,1600*900);
});
test('automatic mode starts conservatively and legacy settings still work',()=>{
 const p=desktop({quality:'auto'});assert.equal(p.width*p.height*p.initialRatio**2,2560*1440);
 assert.equal(normalizeQuality('high'),'high');assert.equal(normalizeQuality('low'),'low');assert.equal(normalizeQuality(null),'auto');
 const low=desktop({quality:'low'});assert.equal(low.shadows,false);assert(low.maxRatio<=1);
 const fallback=desktop({software:true});assert.equal(fallback.shadows,false);assert(fallback.width*fallback.height*fallback.maxRatio**2<=960*540+.001);
 const malformed=renderProfile({width:NaN,height:0,devicePixelRatio:Infinity,maxTextureSize:NaN});assert(Number.isFinite(malformed.maxRatio));assert(malformed.maxRatio>0);
});
test('one-off hitches do not lower quality; sustained slowdown does',()=>{
 const c=new AdaptiveResolution(desktop()),before=c.ratio;frames(c,3,60);c.sample(.1);frames(c,5,60);assert.equal(c.ratio,before);
 const changes=frames(c,12,30);assert(changes.length>=2);assert(c.ratio<before);assert(c.ratio>=c.profile.minRatio);
 for(let i=1;i<changes.length;i++)assert(changes[i].time-changes[i-1].time>=3);
});
test('sustained overload reaches a bounded floor then disables dynamic shadows',()=>{
 const c=new AdaptiveResolution(desktop({mobile:true,devicePixelRatio:3}));frames(c,70,25);
 assert.equal(c.ratio,c.profile.minRatio);assert.equal(c.shadows,false);
 frames(c,10,25);assert.equal(c.ratio,c.profile.minRatio);
});
test('stable frame rate restores shadows and resolution without exceeding the device ceiling',()=>{
 const c=new AdaptiveResolution(desktop());frames(c,90,30);assert.equal(c.shadows,false);
 const changes=frames(c,180,60);assert(changes.some(x=>x.shadows));assert.equal(c.shadows,true);assert.equal(c.ratio,c.profile.maxRatio);
 for(const item of changes)assert(item.ratio<=c.profile.maxRatio);
});
test('failed upward probes back off rather than flickering quality up and down',()=>{
 const c=new AdaptiveResolution(desktop({quality:'auto'}));frames(c,12,60);const raised=c.ratio;
 frames(c,7,30);assert(c.ratio<raised);const reduced=c.ratio;frames(c,35,60);assert.equal(c.ratio,reduced);
});
test('paused or hidden windows and tab wake-up do not penalize graphics',()=>{
 const c=new AdaptiveResolution(desktop()),before=c.ratio;
 for(let i=0;i<500;i++)c.sample(1/30,false);
 for(const seconds of [30,.25,0,-1,NaN,Infinity])c.sample(seconds);
 assert.equal(c.ratio,before);assert.equal(c.shadows,true);
});
test('orientation and screen changes preserve adaptive level but obey the new render budget',()=>{
 const c=new AdaptiveResolution(desktop());frames(c,8,30);const fraction=c.ratio/c.profile.maxRatio;
 const p=renderProfile({width:844,height:390,mobile:true,devicePixelRatio:3});c.configure(p);
 assert.equal(c.ratio,Math.max(p.minRatio,Math.min(p.maxRatio,p.maxRatio*fraction)));
 c.configure(desktop({quality:'low'}),true);assert.equal(c.shadows,false);
 c.configure(desktop(),true);assert.equal(c.ratio,1);assert.equal(c.shadows,true);
});
test('buffer sizing allocates once and keeps CSS dimensions independent of render pixels',()=>{
 const calls=[],canvas={style:{}},renderer={setDrawingBufferSize:(...args)=>calls.push(args),setPixelRatio(){assert.fail('double allocation');},setSize(){assert.fail('double allocation');}};
 const p=desktop({width:1920,height:1080,devicePixelRatio:2});assert.deepEqual(applyRenderSize(renderer,canvas,p,p.maxRatio),{width:3840,height:2160});
 assert.deepEqual(calls,[[1920,1080,2]]);assert.deepEqual(canvas.style,{width:'1920px',height:'1080px'});
});
test('live graphics integration applies GPU limits, reuses buffers, and frees resized shadow maps',()=>{
 const source=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8'),canvas={style:{}},calls=[];let disposed=0;
 const c=vm.createContext({renderProfile,AdaptiveResolution,applyRenderSize,renderQuality:null,renderSize:{},renderViewport:null,innerWidth:1920,innerHeight:1080,window:{devicePixelRatio:2},navigator:{deviceMemory:8},mobileDevice:false,softwareMode:false,quality:'high',$:()=>canvas,surfaceTextures:{ground:{anisotropy:1}},terrainGroup:{traverse(){}},sun:{shadow:{map:{dispose(){disposed++;}},mapSize:{x:1024,set(x,y){this.x=x;this.y=y;}}}},renderer:{capabilities:{maxTextureSize:4096,getMaxAnisotropy:()=>8},shadowMap:{enabled:false},setDrawingBufferSize:(...args)=>calls.push(args)}});
 for(const name of ['syncRenderQuality','applyTextureQuality','applyQuality'])vm.runInContext(source.match(new RegExp('^function '+name+'\\(.*$','m'))[0],c);
 vm.runInContext('applyQuality()',c);assert.equal(c.renderSize.width,3840);assert.equal(c.renderSize.height,2160);assert.equal(c.renderer.shadowMap.enabled,true);assert.equal(disposed,1);assert.equal(c.surfaceTextures.ground.anisotropy,8);
 vm.runInContext('syncRenderQuality(); syncRenderQuality()',c);assert.equal(calls.length,1);
 c.innerWidth=7680;c.innerHeight=4320;vm.runInContext('applyQuality(false)',c);assert(c.renderSize.width<=3840);assert(c.renderSize.height<=2160);
});
test('all three day maps have brighter light, softer fill and clearer long views',()=>{
 for(const map of ['skyport','coast','ridge']){
  const light=mapLighting(map);assert(light.day);assert(light.sunIntensity>2.6);assert(light.hemisphereIntensity>1.15);assert(light.exposure>1.05);assert(light.fogDensity<.0013);
  const scene=createTerrain(map,map==='ridge'?380:340,{},false);mergeStatic(scene);assert(scene.getObjectByName('arena-sky'));assert(scene.getObjectByName('arena-ground').receiveShadow);
 }
});
test('Harbor evening and Midnight lighting retain every previous parameter',()=>{
 assert.deepEqual(mapLighting('harbor'),{day:false,evening:true,background:0x91a7d1,fog:0xb0a4be,fogDensity:.00052,sunColor:0xffcfad,sunIntensity:1.65,sunDirection:[-38,65,25],skyColor:0xb8c9ee,groundColor:0x777887,hemisphereIntensity:1.8,sideColor:0xb8caff,sideIntensity:.8,sideDirection:[25,15,-30],environmentIntensity:.9,exposure:1.08});
 assert.deepEqual(mapLighting('midnight'),{day:false,evening:false,background:0x070c18,fog:0x0b1325,fogDensity:.001,sunColor:0xb4c9ff,sunIntensity:2.35,sunDirection:[-38,65,25],skyColor:0xd6e0ff,groundColor:0x46516b,hemisphereIntensity:2.35,sideColor:0xc09aff,sideIntensity:1.55,sideDirection:[25,15,-30],environmentIntensity:1.05,exposure:1.1});
});
