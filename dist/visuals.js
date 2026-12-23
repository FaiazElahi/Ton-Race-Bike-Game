import * as THREE from './vendor/three.module.js';

let lowDetail=false;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
function rounded(parent,scale,position,mat,segments=24){if(lowDetail)segments=Math.min(segments,12);const m=new THREE.Mesh(new THREE.SphereGeometry(1,segments,Math.max(8,segments/2)),mat);m.scale.set(...scale);m.position.set(...position);parent.add(m);return m;}
function tube(parent,points,radius,mat,segments=30){const curve=new THREE.CatmullRomCurve3(points.map(p=>V(...p)));const m=new THREE.Mesh(new THREE.TubeGeometry(curve,lowDetail?Math.max(4,Math.floor(segments/2)):segments,radius,lowDetail?4:7,false),mat);parent.add(m);return m;}
function limb(parent,a,b,r1,r2,mat){const av=V(...a),bv=V(...b),d=bv.clone().sub(av);const m=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,d.length(),lowDetail?6:12),mat);m.position.copy(av).add(bv).multiplyScalar(.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());parent.add(m);if(r1>.05){rounded(parent,[r1,r1,r1],a,mat,12);rounded(parent,[r2,r2,r2],b,mat,12);}return m;}
function loft(parent,sections,material,lite=false){
 const curves=[0,1,2].map(k=>new THREE.CatmullRomCurve3(sections.map(s=>V(s[0],s[k+1],0))));
 const n=lite?12:40,rings=lite?10:24,p=[],uv=[],index=[];
 for(let i=0;i<=n;i++){const t=i/n,a=curves[0].getPoint(t),b=curves[1].getPoint(t),c=curves[2].getPoint(t);for(let j=0;j<=rings;j++){const angle=j/rings*Math.PI*2;p.push(Math.cos(angle)*a.y,b.y+Math.sin(angle)*c.y,a.x);uv.push(j/rings,t);}}
 for(let i=0;i<n;i++)for(let j=0;j<rings;j++){const a=i*(rings+1)+j,b=a+rings+1;index.push(a,a+1,b,b,a+1,b+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();const mesh=new THREE.Mesh(g,material);parent.add(mesh);return mesh;
}
export const BIKE_PRESENTATION=Object.freeze({modelScale:1.12,wheelRadius:.81,chaseDistance:9.2,chaseHeight:4.15,lookAhead:7,lookHeight:2.1,fov:55,boostFov:58});
export function createBike(color,lite=false){
 lowDetail=lite;
 const g=new THREE.Group(),roll=new THREE.Group();g.add(roll);roll.scale.setScalar(BIKE_PRESENTATION.modelScale);
 const paint=new THREE.MeshPhysicalMaterial({color:0x171c24,metalness:.62,roughness:.24,clearcoat:1,clearcoatRoughness:.16});
 const composite=new THREE.MeshStandardMaterial({color:0x111317,roughness:.54,metalness:.22});
 const aluminum=new THREE.MeshStandardMaterial({color:0x56616c,metalness:.92,roughness:.28});
 const tire=new THREE.MeshStandardMaterial({color:0x101112,metalness:.02,roughness:.88});
 const suit=new THREE.MeshStandardMaterial({color:0x171b21,roughness:.72,metalness:.04});
 const seam=new THREE.MeshStandardMaterial({color:0x454d57,roughness:.6,metalness:.18});
 const visor=new THREE.MeshPhysicalMaterial({color:0x06121c,metalness:.85,roughness:.1,clearcoat:1});
 const neon=new THREE.MeshBasicMaterial({color,toneMapped:false});
 const accent=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.45,metalness:.48,roughness:.30});
 const rollSegments=lite?24:48;const wheels=[];let front;
 function ring(parent,radius,width,x,material){const m=new THREE.Mesh(new THREE.TorusGeometry(radius,width,lite?4:8,rollSegments),material);m.rotation.y=Math.PI/2;m.position.x=x;parent.add(m);return m;}
 function disc(parent,radius,width,x,material){const m=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,width,rollSegments),material);m.rotation.z=Math.PI/2;m.position.x=x;parent.add(m);return m;}
 function bolt(parent,x,y,z,r=.025){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.025,6),aluminum);m.rotation.z=Math.PI/2;m.position.set(x,y,z);parent.add(m);}
 function belt(parent,x,width){const profile=[new THREE.Vector2(.792,x-width/2),new THREE.Vector2(.814,x-width*.34),new THREE.Vector2(.814,x+width*.34),new THREE.Vector2(.792,x+width/2)];const m=new THREE.Mesh(new THREE.LatheGeometry(profile,rollSegments),accent);m.rotation.z=Math.PI/2;parent.add(m);ring(parent,.817,.008,-x,neon);}
 // Broad enclosed wheels with two luminous bands visible from the chase camera.
 for(const z of [-1.52,1.52]){
  const rear=z<0,half=rear?.39:.33;
  const assembly=new THREE.Group();assembly.name=rear?'rear-assembly':'front-assembly';assembly.position.set(0,.82,z);roll.add(assembly);if(z>0)front=assembly;
  const wheel=new THREE.Group();wheel.name=rear?'rear-wheel':'front-wheel';assembly.add(wheel);wheels.push(wheel);
  const profile=[new THREE.Vector2(.59,-half),new THREE.Vector2(.72,-half*.98),new THREE.Vector2(.79,-half*.78),new THREE.Vector2(.808,-half*.46),new THREE.Vector2(.81,0),new THREE.Vector2(.808,half*.46),new THREE.Vector2(.79,half*.78),new THREE.Vector2(.72,half*.98),new THREE.Vector2(.59,half)];
  const rubber=new THREE.Mesh(new THREE.LatheGeometry(profile,rollSegments),tire);rubber.rotation.z=Math.PI/2;wheel.add(rubber);
  belt(wheel,-half*.53,rear?.115:.095);belt(wheel,half*.53,rear?.115:.095);ring(wheel,.813,.012,0,neon);
  for(const side of [-1,1]){
   const x=side*(half+.012);
   disc(wheel,.66,.034,x,composite);disc(wheel,.46,.05,x+side*.02,paint);
   ring(wheel,.69,.036,x,accent);ring(wheel,.695,.012,x+side*.026,neon);
   ring(wheel,.49,.014,x+side*.037,aluminum);ring(wheel,.23,.02,x+side*.055,aluminum);
   disc(wheel,.18,.07,x+side*.04,composite);disc(wheel,.095,.085,x+side*.06,aluminum);
   for(let n=0;n<(lite?6:10);n++){const a=n/(lite?6:10)*Math.PI*2;bolt(wheel,x+side*.042,Math.sin(a)*.55,Math.cos(a)*.55,.021);}
   if(!lite)for(let n=0;n<10;n++){const a=n/10*Math.PI*2;tube(wheel,[[x+side*.031,Math.sin(a)*.27,Math.cos(a)*.27],[x+side*.031,Math.sin(a+.1)*.43,Math.cos(a+.1)*.43]],.009,composite,3);}
  }
  // Sculpted upper cheek panels fit against the tire instead of hovering.
  for(const side of [-1,1]){
   const vertices=[],indices=[],arch=[],steps=lite?20:40,x=side*(half+.045);
   for(let j=0;j<=steps;j++){const a=.2+j/steps*(Math.PI-.4);for(const radius of [.72,.85])vertices.push(x,.82+Math.sin(a)*radius,z+Math.cos(a)*radius);arch.push([x+side*.012,.82+Math.sin(a)*.848,z+Math.cos(a)*.848]);if(j<steps){const k=j*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();const cover=new THREE.Mesh(geo,paint);cover.material.side=THREE.DoubleSide;roll.add(cover);tube(roll,arch,.009,neon,24);
  }
 }
 loft(roll,[[-1.62,.04,1.27,.05],[-1.35,.34,1.3,.22],[-.8,.50,1.22,.42],[0,.52,1.17,.48],[.8,.44,1.33,.42],[1.35,.3,1.42,.23],[1.7,.04,1.42,.03]],paint,lite);
 loft(roll,[[-1.3,.03,.68,.02],[-.85,.4,.7,.15],[.3,.43,.69,.16],[.95,.27,.86,.13],[1.25,.03,1.0,.02]],composite,lite);
 const seat=rounded(roll,[.35,.12,.58],[0,1.72,-.52],suit,24);seat.rotation.x=-.12;
 const tank=rounded(roll,[.37,.3,.6],[0,1.64,.33],paint,24);tank.rotation.x=.12;
 for(const side of [-1,1]){
  tube(roll,[[side*.22,1.55,-1.4],[side*.46,1.5,-.85],[side*.53,1.34,-.05],[side*.46,1.58,.78],[side*.24,1.58,1.52]],.028,neon,40);
  tube(roll,[[side*.28,.83,-1.2],[side*.47,.78,-.7],[side*.49,.75,.3],[side*.37,1.04,.95]],.017,neon,32);
  limb(roll,[side*.27,.83,-1.52],[side*.32,1.26,-.3],.065,.065,aluminum);
  limb(roll,[side*.25,.82,1.52],[side*.31,1.74,.92],.045,.055,aluminum);
  for(let n=0;n<5;n++){tube(roll,[[side*.505,1.12+n*.048,-.55],[side*.52,1.15+n*.048,-.15]],.009,composite,3);}
 }
 for(const side of [-1,1]){
  limb(roll,[side*.42,.83,-1.52],[side*.41,1.26,-.3],.07,.08,composite);
  limb(roll,[side*.38,1.04,-1.24],[side*.38,1.6,-.84],.031,.031,aluminum);
  if(!lite){const pts=[],a=V(side*.38,1.08,-1.21),b=V(side*.38,1.56,-.87),axis=b.clone().sub(a),perp=V(0,-axis.z,axis.y).normalize();for(let i=0;i<=56;i++){const t=i/56,angle=t*Math.PI*12;pts.push(a.clone().addScaledVector(axis,t).addScaledVector(V(1,0,0),Math.cos(angle)*.068).addScaledVector(perp,Math.sin(angle)*.068).toArray());}tube(roll,pts,.012,aluminum,56);}
  tube(roll,[[side*.31,1.74,.92],[side*.36,1.36,1.16],[side*.4,.94,1.48]],.009,composite,16);
  for(const [y,z] of [[1.16,-.68],[1.16,.42],[1.48,.85]])bolt(roll,side*.51,y,z);
  limb(roll,[side*.3,.72,-.5],[side*.56,.72,-.5],.035,.035,aluminum);
  rounded(roll,[.125,.055,.045],[side*.145,1.47,-1.55],accent,16);
 }
 const fuel=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.015,20),aluminum);fuel.position.set(0,1.94,.32);roll.add(fuel);
 rounded(roll,[.23,.055,.09],[0,1.55,-1.32],accent,20);
 const headlight=new THREE.Mesh(new THREE.SphereGeometry(1,16,8),new THREE.MeshStandardMaterial({color:0xf4f5e9,emissive:0xe3f1ff,emissiveIntensity:3}));headlight.scale.set(.24,.045,.045);headlight.position.set(0,1.49,1.71);roll.add(headlight);
 rounded(roll,[.2,.032,.035],[0,1.39,-1.58],new THREE.MeshStandardMaterial({color:0xf73339,emissive:0xff2229,emissiveIntensity:2}),16);
 limb(roll,[-.59,1.94,.92],[.59,1.94,.92],.04,.04,composite);
 const riderStart=roll.children.length;
 // Human proportions, curved shoulders, fitted suit and a forward riding posture.
 loft(roll,[[-.75,.08,1.96,.12],[-.58,.29,2.07,.25],[-.28,.36,2.25,.27],[.02,.31,2.43,.24],[.15,.12,2.48,.12]],suit,lite);
 rounded(roll,[.32,.24,.29],[0,1.89,-.66],suit,20);
 for(const side of [-1,1]){
  const shoulder=[side*.31,2.41,-.02],elbow=[side*.49,2.08,.33],hand=[side*.51,1.94,.92];
  limb(roll,shoulder,elbow,.135,.105,suit);limb(roll,elbow,hand,.11,.075,suit);rounded(roll,[.1,.08,.15],hand,composite,12);
  rounded(roll,[.15,.12,.18],shoulder,composite,16);
  const hip=[side*.23,1.92,-.64],knee=[side*.5,1.35,.04],ankle=[side*.45,.68,-.65];
  limb(roll,hip,knee,.17,.125,suit);limb(roll,knee,ankle,.125,.08,suit);rounded(roll,[.14,.08,.26],[side*.45,.61,-.54],composite,16);
  rounded(roll,[.13,.17,.12],knee,composite,16);
  tube(roll,[[side*.35,2.47,-.03],[side*.44,2.22,.18],[side*.51,2.09,.34]],.012,seam,16);
  tube(roll,[[side*.34,1.84,-.63],[side*.47,1.5,-.14],[side*.5,1.35,.07]],.011,accent,18);
 }
 function surfaceLine(targets,points,radius,material,segments=28,axis='rear'){
  g.updateMatrixWorld(true);const ray=new THREE.Raycaster(),curve=new THREE.CatmullRomCurve3(points.map(p=>V(...p))),fitted=[];
  for(let i=0;i<=segments;i++){const q=curve.getPoint(i/segments);let hit;
   for(let attempt=0;attempt<9&&!hit;attempt++){const side=points[0][0]<0?-1:1,origin=roll.localToWorld(axis==='rear'?V(q.x,q.y,-5):V(side*5,q.y,q.z));ray.set(origin,axis==='rear'?V(0,0,1):V(-side,0,0));hit=ray.intersectObjects(targets,false)[0];if(!hit)q.x*=.94;}
   if(hit){const p=roll.worldToLocal(hit.point);if(axis==='rear')p.z-=radius*.8;else p.x+=(points[0][0]<0?-1:1)*radius*.8;fitted.push(p.toArray());}
  }
  if(fitted.length>1)tube(roll,fitted,radius,material,segments);
 }
 const cloth=roll.children.slice(riderStart).filter(o=>o.isMesh&&(o.material===suit||o.material===composite));
 for(const side of [-1,1]){
  surfaceLine(cloth,[[side*.28,2.55,-.12],[side*.28,2.36,-.39],[side*.21,2.21,-.59]],.022,neon,24);
  surfaceLine(cloth,[[side*.21,2.21,-.59],[side*.32,2.05,-.79],[side*.35,1.83,-.89]],.012,neon,22);
  surfaceLine(cloth,[[side*.36,1.88,-.68],[side*.49,1.56,-.27],[side*.52,1.36,.0],[side*.52,1.16,-.19]],.017,neon,24,'side');
  surfaceLine(cloth,[[side*.46,2.2,.14],[side*.55,2.14,.25],[side*.56,2.08,.34]],.008,accent,12,'side');
  surfaceLine(cloth,[[side*.49,.86,-.53],[side*.51,.66,-.7],[side*.52,.62,-.44]],.009,neon,12,'side');
 }
 surfaceLine(cloth,[[-.17,2.59,-.10],[-.095,2.43,-.31],[-.095,2.25,-.58],[0,2.22,-.64],[.095,2.25,-.58],[.095,2.43,-.31],[.17,2.59,-.10]],.009,neon,36);
 surfaceLine(cloth,[[-.31,2.53,-.1],[-.17,2.61,-.13],[0,2.54,-.23],[.17,2.61,-.13],[.31,2.53,-.1]],.011,accent,28);
 const helmet=rounded(roll,[.265,.31,.32],[0,2.77,.31],paint,lite?16:32);helmet.rotation.x=.12;
 const glass=new THREE.Mesh(new THREE.SphereGeometry(.273,lite?12:28,lite?8:14,-Math.PI*.46,Math.PI*.92,Math.PI*.31,Math.PI*.32),visor);glass.scale.set(1,1.1,1.19);glass.position.set(0,2.77,.31);glass.rotation.y=Math.PI*.5;roll.add(glass);
 surfaceLine([helmet],[[0,2.53,0],[0,2.78,0],[0,3.06,0]],.007,neon,28);
 surfaceLine([helmet],[[-.14,2.57,0],[0,2.54,0],[.14,2.57,0]],.024,accent,20);
 // Soft fallback contact shadow; hardware rendering also uses real shadow maps.
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d'),rad=ctx.createRadialGradient(64,64,3,64,64,62);rad.addColorStop(0,'rgba(0,0,0,.46)');rad.addColorStop(.45,'rgba(0,0,0,.26)');rad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=rad;ctx.fillRect(0,0,128,128);
 const shadowMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,opacity:.65});const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.7,5.8),shadowMat);shadow.rotation.x=-Math.PI/2;shadow.position.y=.025;g.add(shadow);
 const glow=new THREE.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false});
 g.userData={roll,neon,shell:accent,glow,shadow,wheels,front};
 roll.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 return g;
}

export function reflectionEnvironment(renderer){
 const sky=new THREE.Scene();sky.background=new THREE.Color(0xb6c7d6);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(500,500),new THREE.MeshBasicMaterial({color:0x73766f}));ground.rotation.x=-Math.PI/2;ground.position.y=-20;sky.add(ground);
 for(const [x,y,z,w,h]of [[-30,30,10,35,14],[40,18,-20,16,30],[0,45,-40,60,8]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:0xe6edf2,side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);sky.add(m);}
 const pmrem=new THREE.PMREMGenerator(renderer);const env=pmrem.fromScene(sky,.04,.1,500).texture;pmrem.dispose();sky.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});return env;
}

export function setBikeNightVisibility(bike,night){bike.traverse(mesh=>{const mat=mesh.material;if(!mat?.isMeshStandardMaterial)return;if(!mat.userData.dayColor)mat.userData.dayColor=mat.color.clone();mat.color.copy(mat.userData.dayColor);if(night)mat.color.lerp(new THREE.Color(0xadb9ce),.22);});}
