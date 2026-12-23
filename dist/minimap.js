import {stuntRamps,rampPoint,rampOutline} from './stunt-ramps.js?v=34';
import {surfaceHeight,clamp} from './core.js?v=34';
export function mapView(size,width,height,focus){const span=size*1.35,scale=width/span,halfX=span/2,halfZ=height/scale/2,cx=clamp(focus?.x||0,-size+halfX,size-halfX),cz=clamp(focus?.z||0,-size+halfZ,size-halfZ);return {scale,x:x=>width/2+(x-cx)*scale,y:z=>height/2+(z-cz)*scale};}
export function arrowRotation(angle){return Math.PI-angle;}
export function mapFocus(riders,watchedId){return riders.find(r=>r.id===0&&r.alive)||riders.find(r=>r.id===watchedId&&r.alive)||riders.find(r=>r.alive)||null;}
export class MinimapRenderer{
 constructor(canvas,makeCanvas=()=>document.createElement('canvas')){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.makeCanvas=makeCanvas;this.cacheKey='';}
 terrain(arena){const key=arena.layout+':'+arena.size;if(key===this.cacheKey)return;this.cacheKey=key;
  const c=this.makeCanvas(),n=256;c.width=c.height=n;const ctx=c.getContext('2d'),pixels=ctx.createImageData(n,n),s=arena.size,step=2*s/n;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(i+.5)/n*2*s-s,z=(j+.5)/n*2*s-s,h=surfaceHeight(x,z,s,arena.layout),dx=surfaceHeight(x+step,z,s,arena.layout)-h,dz=surfaceHeight(x,z+step,s,arena.layout)-h;
   const shade=clamp(1-dx*.12-dz*.18,.67,1.12),t=clamp((h+5)/23,0,1),contour=(Math.abs(dx)+Math.abs(dz)>.025&&(Math.floor(h/2)!==Math.floor((h+dx)/2)||Math.floor(h/2)!==Math.floor((h+dz)/2)))?.82:1,base=[222-59*t,218-57*t,190-44*t],offset=(j*n+i)*4;
   for(let k=0;k<3;k++)pixels.data[offset+k]=clamp(base[k]*shade*contour,0,255);pixels.data[offset+3]=230;
  }ctx.putImageData(pixels,0,0);this.background=c;
 }
 draw(arena,watchedId){this.terrain(arena);const ctx=this.ctx,w=this.canvas.width,h=this.canvas.height,focus=mapFocus(arena.riders,watchedId),v=mapView(arena.size,w,h,focus),s=arena.size;
  ctx.clearRect(0,0,w,h);ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();ctx.fillStyle='#7f8580';ctx.fillRect(0,0,w,h);ctx.drawImage(this.background,v.x(-s),v.y(-s),2*s*v.scale,2*s*v.scale);
  for(const r of stuntRamps(arena.layout,s)){ctx.beginPath();for(const [i,[side,run]]of rampOutline(r).entries()){const p=rampPoint(r,side,run);if(i)ctx.lineTo(v.x(p.x),v.y(p.z));else ctx.moveTo(v.x(p.x),v.y(p.z));}ctx.closePath();ctx.fillStyle='#303638';ctx.fill();ctx.strokeStyle='#e0dfcd';ctx.lineWidth=1;ctx.stroke();}
  ctx.strokeStyle='#545955';ctx.lineWidth=3;ctx.strokeRect(v.x(-s),v.y(-s),2*s*v.scale,2*s*v.scale);
  if(arena.suddenDeath){ctx.beginPath();ctx.arc(v.x(0),v.y(0),arena.safeRadius*v.scale,0,Math.PI*2);ctx.fillStyle='#ffdf2535';ctx.fill();ctx.strokeStyle='#ffdf25';ctx.lineWidth=3;ctx.stroke();}
  ctx.globalAlpha=.85;ctx.lineWidth=2;ctx.lineCap='round';
  const byColor=new Map();
  for(const t of arena.trails){let list=byColor.get(t.color);if(!list){list=[];byColor.set(t.color,list);}list.push(t);}
  for(const [color,list] of byColor){ctx.strokeStyle=color;ctx.beginPath();for(const t of list){ctx.moveTo(v.x(t.a.x),v.y(t.a.z));ctx.lineTo(v.x(t.b.x),v.y(t.b.z));}ctx.stroke();}
  ctx.globalAlpha=1;
  for(const p of arena.pickups){if(p.active===false)continue;ctx.fillStyle=p.type==='boost'?'#ffb924':'#00cddd';ctx.strokeStyle='#222a2b';ctx.lineWidth=1;ctx.beginPath();ctx.arc(v.x(p.x),v.y(p.z),3,0,Math.PI*2);ctx.fill();ctx.stroke();}
  for(const r of arena.riders){if(!r.alive||r===focus)continue;ctx.fillStyle=r.color;ctx.strokeStyle='#24272a';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(v.x(r.x),v.y(r.z),5,0,Math.PI*2);ctx.fill();ctx.stroke();}
  if(focus){ctx.save();ctx.translate(v.x(focus.x),v.y(focus.z));ctx.rotate(arrowRotation(focus.angle));ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(8,9);ctx.lineTo(0,5);ctx.lineTo(-8,9);ctx.closePath();ctx.strokeStyle='#ffffff';ctx.lineWidth=5;ctx.stroke();ctx.fillStyle=focus.color;ctx.fill();ctx.strokeStyle='#151c22';ctx.lineWidth=2;ctx.stroke();ctx.restore();}
  ctx.restore();ctx.fillStyle='#131b20';ctx.beginPath();ctx.arc(12,12,9,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.font='12px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('N',12,12);
 }
}
