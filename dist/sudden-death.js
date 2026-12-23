import * as THREE from './vendor/three.module.js';
import {surfaceHeight} from './core.js?v=34';

// Three reusable draws. All yellow surfaces follow the same terrain as the bikes.
export function createSuddenDeathZone(){
 const group=new THREE.Group();group.name='sudden-death-area';group.visible=false;
 const segments=192,rings=32;
 function mesh(rows,opacity){
  const geometry=new THREE.BufferGeometry(),positions=new Float32Array((rows+1)*(segments+1)*3),indices=[];
  for(let j=0;j<rows;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+segments+1;indices.push(a,b,a+1,b,b+1,a+1);}
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geometry.setIndex(indices);
  const object=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:0xffdf25,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,toneMapped:false,fog:false}));
  object.frustumCulled=false;group.add(object);return object;
 }
 const floor=mesh(rings,.065),wall=mesh(1,.14),edge=mesh(1,.95);
 floor.renderOrder=1;wall.renderOrder=2;edge.renderOrder=3;
 let lastArena=null,lastTime=-Infinity;
 function write(object,rows,radius,arena,kind){
  const attr=object.geometry.attributes.position;
  for(let j=0;j<=rows;j++)for(let i=0;i<=segments;i++){
   const a=i/segments*Math.PI*2,r=kind==='floor'?radius*j/rows:kind==='edge'?radius-j*Math.min(1.4,radius*.2):radius;
   const x=Math.sin(a)*r,z=Math.cos(a)*r;
   // Outside the square is decorative only: do not extrapolate its bank formula.
   const y=surfaceHeight(Math.max(-arena.size,Math.min(arena.size,x)),Math.max(-arena.size,Math.min(arena.size,z)),arena.size,arena.layout);
   attr.setXYZ(j*(segments+1)+i,x,y+(kind==='wall'?j*42+.12:kind==='edge'?.18:.1),z);
  }
  attr.needsUpdate=true;
 }
 return {group,reset(){group.visible=false;lastArena=null;lastTime=-Infinity;},update(arena){
  group.visible=!!arena?.suddenDeath;if(!group.visible)return;
  if(lastArena===arena&&arena.time-lastTime<.05&&arena.time>=lastTime)return;
  lastArena=arena;lastTime=arena.time;
  write(floor,rings,arena.safeRadius,arena,'floor');write(wall,1,arena.safeRadius,arena,'wall');write(edge,1,arena.safeRadius,arena,'edge');
 }};
}
