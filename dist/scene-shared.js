import * as THREE from './vendor/three.module.js';
export function mergeStatic(group){
 for(const child of [...group.children])if(child.isGroup)mergeStatic(child);
 const buckets=new Map();
 for(const o of [...group.children]){if(!o.isMesh||o.material.map)continue;const key=o.material.uuid+Boolean(o.userData.background)+Boolean(o.userData.isGround);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(o);}
 for(const items of buckets.values()){if(items.length<2)continue;
  let totalVerts=0,totalIndices=0;
  for(const o of items){const pos=o.geometry.attributes.position;totalVerts+=pos.count;totalIndices+=o.geometry.index?o.geometry.index.count:pos.count;}
  const positions=new Float32Array(totalVerts*3),normals=new Float32Array(totalVerts*3),indices=totalVerts>65535?new Uint32Array(totalIndices):new Uint16Array(totalIndices);
  let vOffset=0,iOffset=0;
  for(const o of items){
   o.updateMatrix();const geom=o.geometry.clone().applyMatrix4(o.matrix);
   const pArr=geom.attributes.position.array,nArr=geom.attributes.normal.array,count=geom.attributes.position.count;
   positions.set(pArr,vOffset*3);normals.set(nArr,vOffset*3);
   if(geom.index){const idx=geom.index.array;for(let k=0;k<idx.length;k++)indices[iOffset++]=idx[k]+vOffset;}
   else{for(let k=0;k<count;k++)indices[iOffset++]=k+vOffset;}
   vOffset+=count;geom.dispose();o.geometry.dispose();group.remove(o);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));geo.setAttribute('normal',new THREE.BufferAttribute(normals,3));geo.setIndex(new THREE.BufferAttribute(indices,1));geo.computeBoundingSphere();const mesh=new THREE.Mesh(geo,items[0].material);mesh.userData={...items[0].userData};mesh.castShadow=items[0].castShadow;mesh.receiveShadow=items[0].receiveShadow;group.add(mesh);
 }
}
export function pickupIcon(type){const group=new THREE.Group();const backing=new THREE.Mesh(new THREE.CircleGeometry(1.76,40),new THREE.MeshBasicMaterial({color:0x030508,side:THREE.DoubleSide,toneMapped:false}));backing.position.z=-.09;group.add(backing);const color=type==='boost'?0xffbf00:0x00eaff;const ring=new THREE.Mesh(new THREE.TorusGeometry(1.55,.09,8,36),new THREE.MeshBasicMaterial({color,toneMapped:false}));group.add(ring);const points=type==='boost'?[[.15,.98],[-.6,-.1],[-.04,-.1],[-.26,-1],[.65,.18],[.05,.18]]:[[-.7,.12],[0,.9],[.7,.12],[.25,.12],[.25,-.8],[-.25,-.8],[-.25,.12]];const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));const icon=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({color,toneMapped:false,side:THREE.DoubleSide}));group.add(icon);return group;}
