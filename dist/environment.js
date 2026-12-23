import {createStuntRamps} from './ramp-visuals.js?v=34';
import {createEveningSky} from './evening-sky.js?v=34';
import * as THREE from './vendor/three.module.js';
import {surfaceHeight,MAPS,BOUNDARY} from './core.js?v=34';
const TAU=Math.PI*2;
function box(parent,w,h,d,x,y,z,mat){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);parent.add(o);return o;}
function addDayNeonLanes(group,layout,size){
 const strips={
  cyan:{positions:[],indices:[],material:new THREE.MeshBasicMaterial({color:0x40f3ef,toneMapped:false,side:THREE.DoubleSide})},
  pink:{positions:[],indices:[],material:new THREE.MeshBasicMaterial({color:0xff56d7,toneMapped:false,side:THREE.DoubleSide})}
 };
 const line=(ax,az,bx,bz,color,width)=>{
  const length=Math.hypot(bx-ax,bz-az),steps=Math.max(1,Math.ceil(length/12)),data=strips[color];
  for(let i=0;i<steps;i++){
   const x1=ax+(bx-ax)*i/steps,z1=az+(bz-az)*i/steps,x2=ax+(bx-ax)*(i+1)/steps,z2=az+(bz-az)*(i+1)/steps,dx=x2-x1,dz=z2-z1,half=width/2,ox=-dz/length*half,oz=dx/length*half,base=data.positions.length/3;
   for(const [x,z]of [[x1+ox,z1+oz],[x1-ox,z1-oz],[x2+ox,z2+oz],[x2-ox,z2-oz]])data.positions.push(x,surfaceHeight(x,z,size,layout)+.09,z);
   data.indices.push(base,base+2,base+1,base+1,base+2,base+3);
  }
 };
 const edge=size-22,inner=size-36;
 line(-edge,-edge,edge,-edge,'cyan',.52);line(edge,-edge,edge,edge,'pink',.34);
 line(edge,edge,-edge,edge,'cyan',.52);line(-edge,edge,-edge,-edge,'pink',.34);
 line(-inner,-inner,inner,-inner,'pink',.18);line(inner,-inner,inner,inner,'cyan',.18);
 line(inner,inner,-inner,inner,'pink',.18);line(-inner,inner,-inner,-inner,'cyan',.18);
 if(layout==='skyport'){
  for(const x of [-66,-38,38,66])line(x,-58,x,58,Math.abs(x)===66?'cyan':'pink',.28);
 }else if(layout==='coast'){
  for(let i=0;i<96;i++){const a=i/96*TAU,b=(i+1)/96*TAU;line(Math.sin(a)*106,Math.cos(a)*106,Math.sin(b)*106,Math.cos(b)*106,i%2?'cyan':'pink',.3);}
 }else{
  for(const x of [-96,-58,58,96])line(x,-100,x,100,Math.abs(x)>80?'cyan':'pink',.28);
 }
 for(const data of Object.values(strips)){
  if(!data.positions.length)continue;
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));geometry.setIndex(data.indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const mesh=new THREE.Mesh(geometry,data.material);mesh.name='arena-neon-lanes';mesh.frustumCulled=false;group.add(mesh);
 }
}
function addDaySkyline(group,size){
 const structure=new THREE.MeshStandardMaterial({color:0x16233d,metalness:.62,roughness:.38});
 const cyan=new THREE.MeshBasicMaterial({color:0x43f5ef,toneMapped:false}),pink=new THREE.MeshBasicMaterial({color:0xff56d7,toneMapped:false});
 for(let i=0;i<20;i++){
  const a=i/20*TAU,d=(size+72)/Math.max(Math.abs(Math.sin(a)),Math.abs(Math.cos(a))),x=Math.sin(a)*d,z=Math.cos(a)*d,width=10+i%3*3,height=28+i*19%48;
  const tower=box(group,width,height,width,x,height/2-2,z,structure);tower.name='skyline-tower';tower.userData.background=true;
  for(let band=0;band<3;band++)box(group,width+.12,.24,width+.12,x,height*(.28+band*.2),z,(i+band)%3?cyan:pink).userData.background=true;
 }
}
export function createTerrain(layout,size,textures,softwareMode=false){
 const terrainGroup=new THREE.Group(),evening=layout==='harbor',day=!MAPS[layout]?.night&&!evening;const concrete=textures.isTexture?textures:layout==='coast'?textures.grass:layout==='ridge'?textures.slabs:textures.concrete;
 if(evening&&!softwareMode)terrainGroup.add(createEveningSky());
 if(day&&!softwareMode){
  const palette=layout==='coast'?{zenith:0x164c78,horizon:0x2d9caa,lower:0x8dc5cb}:layout==='ridge'?{zenith:0x293065,horizon:0x8c5caa,lower:0x8da1c9}:{zenith:0x183f72,horizon:0x329bb4,lower:0x91bdc9};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(900,32,24),new THREE.ShaderMaterial({
   side:THREE.BackSide,depthWrite:false,uniforms:{uZenith:{value:new THREE.Color(palette.zenith)},uHorizon:{value:new THREE.Color(palette.horizon)},uLower:{value:new THREE.Color(palette.lower)}},
   vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec3 v;uniform vec3 uZenith;uniform vec3 uHorizon;uniform vec3 uLower;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}void main(){vec3 d=normalize(v);float h=clamp(d.y,0.,1.);vec3 color=mix(uHorizon,uZenith,pow(h,.66));color=mix(color,uLower,(1.-smoothstep(-.28,.08,d.y))*.62);vec2 p=d.xz/max(.16,h+.18)*2.8;float n=noise(p)*.55+noise(p*2.)*.25+noise(p*4.)*.13+noise(p*8.)*.07;float clouds=smoothstep(.66,.83,n)*smoothstep(.03,.24,h);color=mix(color,vec3(.72,.88,1.),clouds*.22);float sun=max(dot(d,normalize(vec3(-.25,.28,.92))),0.);color+=vec3(.24,.09,.3)*pow(sun,12.)*.34;color=mix(color,vec3(.8,.98,1.),pow(sun,220.));gl_FragColor=vec4(color,1.);}'
  }));sky.name='arena-sky';sky.renderOrder=-10;terrainGroup.add(sky);
 }
 if(concrete){const tile=layout==='ridge'?28:20;concrete.repeat.set(size*2/tile,size*2/tile);}
 const geometry=new THREE.PlaneGeometry(size*2,size*2,softwareMode?72:192,softwareMode?72:192);geometry.rotateX(-Math.PI/2);const points=geometry.attributes.position,colors=[];
 const surface=layout==='coast'?0x93b4a5:layout==='ridge'?0xa298b7:0x9cacc0,rampSurface=layout==='coast'?0x8ad8c4:layout==='ridge'?0xb48dd5:0x82c9d2;
 for(let i=0;i<points.count;i++){const x=points.getX(i),z=points.getZ(i);points.setY(i,surfaceHeight(x,z,size,layout));const ramp=layout==='skyport'?Math.abs(Math.abs(x)-52)<12&&Math.abs(z)<52:layout==='coast'?Math.hypot(x,z)<95:Math.abs(x)<15&&Math.abs(z)<87;const color=new THREE.Color(day?(ramp?rampSurface:surface):(layout==='harbor'?0xb8b2b6:0x39374e));colors.push(color.r,color.g,color.b);}geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
 // Simple lit terrain avoids bump/environment shader permutations.
 const groundMaterial=layout==='midnight'?new THREE.MeshBasicMaterial({color:0x000000,toneMapped:false,fog:false,side:THREE.DoubleSide}):new THREE.MeshLambertMaterial({color:0xffffff,...(concrete?{map:concrete}:{}),vertexColors:true,side:THREE.DoubleSide});
 const ground=new THREE.Mesh(geometry,groundMaterial);ground.name='arena-ground';ground.receiveShadow=true;ground.frustumCulled=false;ground.userData.isGround=true;terrainGroup.add(ground);
 const wallMat=new THREE.MeshLambertMaterial({color:day?0x10182b:0x050506,fog:false}),seamMat=new THREE.MeshBasicMaterial({color:day?0x52e7e8:0x00f5ff,toneMapped:false});
 for(const side of [-1,1])for(const [w,d,x,z]of [[size*2+BOUNDARY.thickness,BOUNDARY.thickness,0,side*size],[BOUNDARY.thickness,size*2+BOUNDARY.thickness,side*size,0]]){
  const wall=box(terrainGroup,w,BOUNDARY.height,d,x,10+BOUNDARY.height/2-.5,z,wallMat);wall.name='arena-wall';wall.userData.boundary=true;wall.castShadow=wall.receiveShadow=true;
  box(terrainGroup,w+.04,.15,d+.04,x,10+BOUNDARY.height-.5,z,seamMat);
 }
 // Continuous, distant ridgeline: no faceted cone mountains or floating spheres.
 const ridge=new THREE.BufferGeometry(),rp=[],ri=[];for(let i=0;i<=160;i++){const a=i/160*TAU,h=12+Math.sin(a*7)*7+Math.sin(a*13+.4)*5+Math.sin(a*19)*3;rp.push(Math.sin(a)*(size+260),-25,Math.cos(a)*(size+260),Math.sin(a)*(size+260),h,Math.cos(a)*(size+260));if(i<160){const j=i*2;ri.push(j,j+1,j+2,j+1,j+3,j+2);}}ridge.setAttribute('position',new THREE.Float32BufferAttribute(rp,3));ridge.setIndex(ri);ridge.computeVertexNormals();const mountains=new THREE.Mesh(ridge,new THREE.MeshBasicMaterial({color:day?0x58678d:evening?0x68759b:0x070c17,side:THREE.DoubleSide}));mountains.userData.background=true;terrainGroup.add(mountains);
 if(day){addDayNeonLanes(terrainGroup,layout,size);addDaySkyline(terrainGroup,size);}

 if(!day){
  const cyan=new THREE.MeshBasicMaterial({color:0x00f0ff,toneMapped:false}),pink=new THREE.MeshBasicMaterial({color:0xff35ee,toneMapped:false}),white=new THREE.MeshBasicMaterial({color:0xe1f8ff,toneMapped:false});
  const glow=layout==='harbor'?cyan:pink;
  // Emissive strips follow the actual terrain; no invisible collision obstacles.
  const roadMaterials=new Map();
  const line=(ax,az,bx,bz,mat,width=.22)=>{const length=Math.hypot(bx-ax,bz-az),steps=Math.ceil(length/4);for(let i=0;i<steps;i++){if(layout==='midnight'&&i%3!==0)continue;const t=(i+.5)/steps,x=ax+(bx-ax)*t,z=az+(bz-az)*t;if(layout==='midnight'&&!roadMaterials.has(mat))roadMaterials.set(mat,new THREE.MeshBasicMaterial({color:mat.color.clone().multiplyScalar(.20),toneMapped:false}));const roadMat=layout==='midnight'?roadMaterials.get(mat):mat;const o=box(terrainGroup,layout==='midnight'?Math.min(width,.20):width,.025,length/steps+.08,x,surfaceHeight(x,z,size,layout)+.05,z,roadMat);o.rotation.y=Math.atan2(bx-ax,bz-az);const y1=surfaceHeight(ax+(bx-ax)*i/steps,az+(bz-az)*i/steps,size,layout),y2=surfaceHeight(ax+(bx-ax)*(i+1)/steps,az+(bz-az)*(i+1)/steps,size,layout);o.rotation.x=-Math.atan2(y2-y1,length/steps);}};
  for(const sign of [-1,1]){
   line(-size+12,sign*(size-12),size-12,sign*(size-12),glow,.8);line(sign*(size-12),-size+12,sign*(size-12),size-12,glow,.8);
   if(layout==='harbor')for(const x of [44,88])line(sign*x,-95,sign*x,95,sign===1?cyan:pink,.55);
   else if(sign===-1){for(let i=0;i<64;i++){const a=i/64*TAU,b=(i+1)/64*TAU;line(Math.sin(a)*100,Math.cos(a)*100,Math.sin(b)*100,Math.cos(b)*100,glow,.6);}}
  }
  if(layout==='midnight'){
   const lime=new THREE.MeshBasicMaterial({color:0x8dff24,toneMapped:false}),amber=new THREE.MeshBasicMaterial({color:0xffa600,toneMapped:false});
   for(let n=-300;n<=300;n+=100){line(n,-size+18,n,size-18,n<0?cyan:pink,.32);line(-size+18,n,size-18,n,n<0?lime:amber,.32);}
   for(const rx of [-135,135])for(const side of [-1,1])line(rx+side*16,-67,rx+side*16,67,cyan,.65);
  }
  const structure=new THREE.MeshStandardMaterial({color:evening?0x35445c:0x0b1220,roughness:.6,metalness:.4});
  const warm=new THREE.MeshBasicMaterial({color:0xffd39b,toneMapped:false}),cool=new THREE.MeshBasicMaterial({color:0xc2dcff,toneMapped:false});
  const windowPane=(x,y,z,angle,mat)=>{const pane=new THREE.Mesh(new THREE.PlaneGeometry(1.45,1.8),mat);pane.position.set(x,y,z);pane.rotation.y=angle;pane.userData.background=true;terrainGroup.add(pane);};
  for(let i=0;i<36;i++){const a=i/36*TAU,d=(size+50+(i%3)*18)/Math.max(Math.abs(Math.sin(a)),Math.abs(Math.cos(a))),x=Math.sin(a)*d,z=Math.cos(a)*d,h=evening?45+(i*29%90):28+(i*17%65),tw=evening?24+(i*11%20):12,td=evening?22+(i*7%18):14;const tower=box(terrainGroup,tw,h,td,x,h/2-8,z,structure);tower.name='skyline-tower';tower.userData.background=true;if(evening){for(let row=0;row<Math.floor((h-5)/4);row++)for(let col=0;col<Math.floor(tw/3.5);col++){if((i*13+row*7+col*3)%9<3)continue;const wy=-4+row*4,offset=-tw/2+2+col*3.5,mat=(i+row+col)%4?warm:cool;for(const side of [-1,1]){windowPane(x+offset,wy,z+side*(td/2+.025),side>0?0:Math.PI,mat);if(Math.abs(offset)<td/2-1)windowPane(x+side*(tw/2+.025),wy,z+offset,side*Math.PI/2,mat);}}}else for(let j=0;j<3;j++)box(terrainGroup,12.1,.3,14.1,x,h-10-j*7,z,i%3?glow:white).userData.background=true;}
  for(const x of [-size+25,size-25])for(const z of [-size+25,size-25]){box(terrainGroup,.6,23,.6,x,20,z,structure);box(terrainGroup,8,.3,1.4,x,31.5,z,white);}
  if(!evening){const moon=new THREE.Mesh(new THREE.SphereGeometry(9,24,16),new THREE.MeshBasicMaterial({color:0xc3cce0}));moon.position.set(-250,240,-500);moon.userData.background=true;terrainGroup.add(moon);}
 }
 terrainGroup.add(createStuntRamps(layout,size));
 return terrainGroup;
}
