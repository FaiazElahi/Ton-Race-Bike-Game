import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Platform} from '../dist/platform.js';
import {createStuntRamps} from '../dist/ramp-visuals.js';
import {stuntRamps,rampPoint} from '../dist/stunt-ramps.js';
import {Arena,MAPS,PHYSICS} from '../dist/core.js';
import {MinimapRenderer} from '../dist/minimap.js';

test('standalone startup does not block on external CrazyGames SDK script',async()=>{
 const oldWin=globalThis.window,oldLoc=globalThis.location,oldDoc=globalThis.document;
 let injected=0;
 globalThis.window={};globalThis.window.self=globalThis.window;globalThis.window.top=globalThis.window;
 globalThis.location={hostname:'tonrace.faiazelahee.workers.dev'};
 globalThis.document={referrer:'',head:{append(){injected++;}},createElement(){return {};}};
 try{
  const p=new Platform();
  await p.init();
  assert.equal(injected,0);
  assert.equal(p.sdk,null);
 }finally{globalThis.window=oldWin;globalThis.location=oldLoc;globalThis.document=oldDoc;}
});

test('game boot is non-blocking, preloads Three.js, lazy-loads rotate image, and ships cache headers',()=>{
 const game=fs.readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
 const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const headers=fs.readFileSync(new URL('../dist/_headers',import.meta.url),'utf8');
 assert(!game.includes('await platform.init()'));
 assert(game.includes('loadSurfaceTexture'));
 assert(html.includes('rel="modulepreload" href="vendor/three.module.js"'));
 assert(html.includes('rotate-phone.png" loading="lazy"'));
 assert(headers.includes('/vendor/*')&&headers.includes('immutable'));
});

test('ramp entrance materials prevent Z-fighting and mobile alphaToCoverage flicker',()=>{
 const group=createStuntRamps('ridge',380);
 const decks=[];
 group.traverse(o=>{if(o.name==='curved-grated-entrance')decks.push(o);});
 assert.equal(decks.length,6);
 for(const d of decks){
  assert.equal(d.material.polygonOffset,true);
  assert(!d.material.alphaToCoverage);
  const pos=d.geometry.attributes.position;
  let minY=Infinity;
  for(let i=0;i<pos.count;i++)minY=Math.min(minY,pos.getY(i));
  assert(minY>=0.005&&minY<0.02,'entry apron should lift slightly above y=0 to avoid ground Z-fighting');
 }
});

test('bike pitch stays bounded near raised bridge side edges instead of nose-diving',()=>{
 const a=new Arena({layout:'ridge',size:MAPS.ridge.size,count:2,humans:2});
 const r=a.riders[0],ramp=stuntRamps('ridge',MAPS.ridge.size)[0];
 const edge=rampPoint(ramp,ramp.deckWidth/2-.2,ramp.length/2);
 Object.assign(r,{x:edge.x,y:edge.y,z:edge.z,ground:edge.y,grounded:true,angle:ramp.angle+Math.PI/2,travelAngle:ramp.angle+Math.PI/2,speed:PHYSICS.cruise,pitch:0});
 a.update(1/60,{});
 assert(Math.abs(r.pitch)<0.9,'bike should not nose-dive violently at bridge side edge');
});

test('minimap batches trail strokes by rider color instead of per segment',()=>{
 let strokes=0;
 const ctx={
  clearRect(){},save(){},restore(){},beginPath(){},rect(){},clip(){},fillRect(){},
  drawImage(){},lineTo(){},moveTo(){},closePath(){},fill(){},strokeRect(){},arc(){},
  translate(){},rotate(){},fillText(){},
  stroke(){strokes++;},
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData(){}
 };
 const canvas={width:200,height:150,getContext:()=>ctx};
 const map=new MinimapRenderer(canvas,()=>({width:256,height:256,getContext:()=>ctx}));
 const a=new Arena({layout:'skyport',size:300,count:2,humans:2});
 for(let i=0;i<100;i++)a.trails.push({a:{x:i,y:0,z:0},b:{x:i+1,y:0,z:1},color:i%2?'#00e5ff':'#ff1493',owner:i%2,time:0});
 map.draw(a,0);
 assert(strokes<25,'expected batched trail strokes, got '+strokes);
});
