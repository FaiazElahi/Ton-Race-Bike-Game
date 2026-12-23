import * as THREE from './vendor/three.module.js';
export function createEveningSky(){
 const geometry=new THREE.SphereGeometry(850,64,32),p=geometry.attributes.position,colors=[];
 const horizon=new THREE.Color('#d7a8bb'),middle=new THREE.Color('#819cce'),top=new THREE.Color('#365e9c'),below=new THREE.Color('#a5adc7'),cloud=new THREE.Color('#b9b4ce');
 for(let i=0;i<p.count;i++){
  const y=p.getY(i)/850,x=p.getX(i)/850,z=p.getZ(i)/850;
  const c=y<0?horizon.clone().lerp(below,Math.min(1,-y*5)):y<.3?horizon.clone().lerp(middle,Math.pow(y/.3,.6)):middle.clone().lerp(top,Math.min(1,(y-.3)/.7));
  const band=Math.max(0,1-Math.abs(y-.18)/.15),wisps=Math.pow(Math.max(0,Math.sin(x*34+z*21+Math.sin(z*43)*.4)),6)*band*.15;
  c.lerp(cloud,wisps);colors.push(c.r,c.g,c.b);
 }
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 const sky=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true,side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:false}));
 sky.name='arena-sky';sky.renderOrder=-10;sky.frustumCulled=false;return sky;
}
