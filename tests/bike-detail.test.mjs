import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.js';
import {createBike,BIKE_PRESENTATION} from '../dist/visuals.js';
import {mergeStatic} from '../dist/scene-shared.js';
import {BOUNDARY} from '../dist/core.js';
function make(lite=false){const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};try{return createBike('#ff30bc',lite);}finally{globalThis.document=previous;}}
test('detailed bike keeps finite geometry and bounded render cost in both quality levels',()=>{
 for(const lite of [false,true]){const b=make(lite);mergeStatic(b.userData.roll);let triangles=0,draws=0;b.userData.roll.traverse(m=>{if(!m.isMesh)return;draws++;triangles+=m.geometry.index.count/3;for(const attr of ['position','normal'])assert([...m.geometry.attributes[attr].array].every(Number.isFinite));});assert(triangles<(lite?21000:60000));assert(draws<=24);assert.equal(b.userData.wheels.length,2);assert(b.userData.wheels.every(w=>w.parent));assert(b.userData.front.children.includes(b.userData.wheels[1]));}
});
test('larger bike clears walls under yaw, banking and slope pitch',()=>{
 const b=make(true),roll=b.userData.roll;
 const points=[];roll.updateMatrixWorld(true);roll.traverse(m=>{if(!m.isMesh)return;const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++)points.push(new THREE.Vector3().fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld));});
 let max=0;
 for(const lean of [-.72,0,.72])for(const pitch of [-.55,0,.55]){
  const rotation=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch,0,lean));
  for(const original of points){const p=original.clone().applyMatrix4(rotation);max=Math.max(max,Math.hypot(p.x,p.z));}
 }
 assert(max<BOUNDARY.clearance-BOUNDARY.thickness/2,`bike envelope ${max} exceeds wall clearance`);
});
test('chase camera keeps whole bike visible on desktop, tablet and landscape phone',()=>{
 const b=make(true);b.updateMatrixWorld(true);
 for(const aspect of [16/9,4/3,19.5/9]){
  const c=new THREE.PerspectiveCamera(BIKE_PRESENTATION.fov,aspect,.1,100);c.position.set(0,BIKE_PRESENTATION.chaseHeight,-BIKE_PRESENTATION.chaseDistance);c.lookAt(0,BIKE_PRESENTATION.lookHeight,BIKE_PRESENTATION.lookAhead);c.updateMatrixWorld(true);
  let minY=Infinity,maxY=-Infinity;b.userData.roll.traverse(m=>{if(!m.isMesh)return;const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++){const p=new THREE.Vector3().fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld).project(c);assert(Math.abs(p.x)<.92);assert(p.y>-.95&&p.y<.6);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);}});
  assert((maxY-minY)/2>.35,'bike should fill at least 35% of view height');
 }
});
