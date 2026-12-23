import * as THREE from './vendor/three.module.js';
import {stuntRamps,rampPoint,rampHeightAtRun} from './stunt-ramps.js?v=34';
function perforatedSteel(){
 const n=256,pixels=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const border=x<9||x>246||y<9||y>246,cx=(x-12)%24,cy=(y-12)%24;
  const hole=!border&&Math.hypot(cx-12,cy-12)<7.8;
  const noise=((x*73+y*151+x*y*3)%19)-9,seam=x<3||x>252||y<3||y>252;
  const bolt=[18,237].some(bx=>Math.abs(x-bx)<4)&&[18,237].some(by=>Math.abs(y-by)<4);
  const v=bolt?224:seam?110:184+noise;
  pixels.set([v,Math.min(255,v+2),Math.max(0,v-15),hole?0:255],(y*n+x)*4);
 }
 const map=new THREE.DataTexture(pixels,n,n);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=true;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.anisotropy=4;map.needsUpdate=true;return map;
}
export function createStuntRamps(layout,size){
 const group=new THREE.Group();group.name='stunt-ramps';const ramps=stuntRamps(layout,size);if(!ramps.length)return group;
 const map=perforatedSteel(),steel=new THREE.MeshStandardMaterial({color:0x8b8c7e,metalness:.64,roughness:.58});
 // Polygon offset + subtle ground-level lift prevent coplanar Z-fighting at flat entrances;
 // omitting alphaToCoverage avoids dithering/flicker on mobile and non-MSAA WebGL contexts.
 const grate=new THREE.MeshStandardMaterial({color:0xded6ac,map,metalness:.55,roughness:.62,side:THREE.DoubleSide,alphaTest:.45,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 const painted=new THREE.MeshStandardMaterial({color:0x171a1e,map,metalness:.3,roughness:.76,side:THREE.DoubleSide,alphaTest:.45,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 const black=new THREE.MeshStandardMaterial({color:0x101317,metalness:.24,roughness:.78,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map,alphaTest:.45,side:THREE.DoubleSide});
 const beam=(parent,a,b,width,depth=width,material=steel)=>{const av=new THREE.Vector3(a.x,a.y,a.z),bv=new THREE.Vector3(b.x,b.y,b.z),delta=bv.clone().sub(av);if(delta.length()<.01)return;const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,delta.length(),depth),material);mesh.position.copy(av).add(bv).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);};
 for(const r of ramps){
  const structure=new THREE.Group();structure.name='main-ramp-bridge';structure.userData.ramp=r;group.add(structure);
  const center=r.width*.25;
  for(const end of [0,1]){
   const runs=Array.from({length:65},(_,i)=>r.approach*i/64);
   // Both entrances have the same shape; one is reversed at the far end.
   for(const [left,right,material]of [[-r.width/2,-center,grate],[-center,center,painted],[center,r.width/2,grate]]){
    const positions=[],uv=[],indices=[];
    for(let i=0;i<runs.length;i++){
     const run=end?r.length-r.approach+runs[i]:runs[i],h=rampHeightAtRun(run,r);
     const lift=h<1?.012*(1-h):0;
     for(const side of [left,right]){const p=rampPoint(r,side,run,h+lift);positions.push(p.x,p.y,p.z);uv.push(side/2.4,run/2.4);}
     if(i<runs.length-1){const n=i*2;indices.push(n,n+2,n+1,n+1,n+2,n+3);}
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
    const deck=new THREE.Mesh(geo,material);deck.name='curved-grated-entrance';deck.castShadow=deck.receiveShadow=true;deck.customDepthMaterial=depth;structure.add(deck);
   }
   // Flush metal support ribs kept cleanly beneath the driving surface to prevent surface clipping.
   const start=end?r.length-r.approach:0;
   for(const side of [-r.width/2,-center,center,r.width/2])for(let i=0;i<48;i++){
    const a=start+r.approach*i/48,b=start+r.approach*(i+1)/48;
    const ha=rampHeightAtRun(a,r),hb=rampHeightAtRun(b,r);
    if(ha<.15&&hb<.15)continue;
    beam(structure,rampPoint(r,side,a,ha-.13),rampPoint(r,side,b,hb-.13),.14,.12);
   }
   for(let i=1;i<=8;i++){
    const run=start+r.approach*i/9,h=rampHeightAtRun(run,r);if(h<.6)continue;
    beam(structure,rampPoint(r,-r.width/2,run,h-.22),rampPoint(r,r.width/2,run,h-.22),.18,.2);
    for(const side of [-r.width/2+.35,r.width/2-.35]){
     beam(structure,rampPoint(r,side,run,0),rampPoint(r,side,run,h-.22),.2);
     const prev=Math.max(start,run-r.approach/9),ph=rampHeightAtRun(prev,r);
     if(ph>.6){beam(structure,rampPoint(r,side,prev,.2),rampPoint(r,side,run,h-.32),.13);beam(structure,rampPoint(r,side,run,.2),rampPoint(r,side,prev,ph-.32),.13);}
    }
   }
  }
  // A real continuous road connects the two curved ends (not a disconnected jump).
  const a=r.approach,b=r.length-r.approach,mid=rampPoint(r,0,(a+b)/2,r.height-.55);
  const bridge=new THREE.Mesh(new THREE.BoxGeometry(r.deckWidth,1.1,b-a),black);bridge.position.set(mid.x,mid.y,mid.z);bridge.rotation.y=r.angle;bridge.name='raised-black-bridge';bridge.castShadow=bridge.receiveShadow=true;structure.add(bridge);
  for(const side of [-r.deckWidth/2,r.deckWidth/2])beam(structure,rampPoint(r,side,a,r.height-.11),rampPoint(r,side,b,r.height-.11),.11,.12,black);
  const sections=Math.ceil((b-a)/32);
  for(let i=0;i<=sections;i++){
   const run=a+(b-a)*i/sections;
   beam(structure,rampPoint(r,-r.deckWidth/2,run,r.height-1.2),rampPoint(r,r.deckWidth/2,run,r.height-1.2),.24);
   for(const side of [-r.deckWidth/2+.4,r.deckWidth/2-.4])beam(structure,rampPoint(r,side,run,0),rampPoint(r,side,run,r.height-1.1),.24);
   // Upper truss leaves the crossing lane below open for bikes.
   if(i>0){const prev=a+(b-a)*(i-1)/sections;for(const side of [-r.deckWidth/2+.4,r.deckWidth/2-.4]){beam(structure,rampPoint(r,side,prev,r.height-1.2),rampPoint(r,side,run,r.height-4),.15);beam(structure,rampPoint(r,side,prev,r.height-4),rampPoint(r,side,run,r.height-1.2),.15);}}
  }
 }
 return group;
}
