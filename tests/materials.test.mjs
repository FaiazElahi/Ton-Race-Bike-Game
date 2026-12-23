import test from 'node:test';
import assert from 'node:assert/strict';
import {createBike} from '../dist/visuals.js';
import {ShaderLib} from '../dist/vendor/three.module.js';
test('bike basic materials match WebGL common uniforms in both detail levels',()=>{
 const previous=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
 try {for(const lite of [false,true])for(const color of ['#00eaff','#ff208a','#ffbf00','#8b45ff']){
  const bike=createBike(color,lite);
  bike.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(m.isMeshBasicMaterial){for(const [property,uniform] of [['color','diffuse'],['emissive','emissive'],['map','map']])if(m[property])assert(ShaderLib.basic.uniforms[uniform],`unsupported basic material property: ${property}`);}});
  assert.equal(bike.userData.neon.color.getHexString(),color.slice(1));
 }} finally {globalThis.document=previous;}
});
