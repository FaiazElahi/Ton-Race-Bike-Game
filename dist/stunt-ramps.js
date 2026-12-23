// One connected ramp/bridge, based on the 00:36–00:41 reference sequence.
// Dimensions are game-world metres, estimated from the video rather than GTA assets.
export const STUNT_RAMP=Object.freeze({width:28,deckWidth:10,height:22,entryFlat:8,lipAngle:Math.PI/3});
// Below the underside of the curved deck the bike is clear once it is this far under it.
export const BIKE_CLEARANCE=2.6;
// Distance over which the wide ramp funnels into the narrow deck (invisible guard rails).
export const RAIL_FUNNEL=24;
const ramps=new Map();
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export function stuntRamps(layout,size){
  if(!['skyport','ridge','harbor'].includes(layout))return [];
  const key=layout+':'+size;
  if(!ramps.has(key)){
    const length=size*.92,radius=STUNT_RAMP.height/(1-Math.cos(STUNT_RAMP.lipAngle)),approach=STUNT_RAMP.entryFlat+radius*Math.sin(STUNT_RAMP.lipAngle);
    // Cross the open northern half. Leave terrain ridges, spawn points and walls clear.
    ramps.set(key,Object.freeze([Object.freeze({...STUNT_RAMP,length,radius,approach,x:-length/2,z:-size*.43,angle:Math.PI/2})]));
  }
  return ramps.get(key);
}
export function rampCoordinates(x,z,r){const dx=x-r.x,dz=z-r.z,c=Math.cos(r.angle),s=Math.sin(r.angle);return {side:dx*c-dz*s,run:dx*s+dz*c};}
export function rampHeightAtRun(run,r){
  if(run<0||run>r.length)return null;
  const approachRun=Math.min(run,r.length-run);
  if(approachRun>=r.approach)return r.height;
  const curved=Math.max(0,approachRun-r.entryFlat);
  return r.radius-Math.sqrt(Math.max(0,r.radius*r.radius-curved*curved));
}
export function rampWidthAtRun(run,r){return run<=r.approach||run>=r.length-r.approach?r.width:r.deckWidth;}
export function rampHeightAt(x,z,r){const p=rampCoordinates(x,z,r);if(p.run<0||p.run>r.length||Math.abs(p.side)>rampWidthAtRun(p.run,r)/2)return null;return rampHeightAtRun(p.run,r);}
export function rampPoint(r,side,run,height=rampHeightAtRun(run,r)??0){return {x:r.x+side*Math.cos(r.angle)+run*Math.sin(r.angle),y:height,z:r.z-side*Math.sin(r.angle)+run*Math.cos(r.angle)};}
export function rampSupport(x,z,layout,size,referenceY,contact=null){
  let height=null;
  for(const r of stuntRamps(layout,size)){
    const h=rampHeightAt(x,z,r);if(h===null)continue;
    const previous=contact?.grounded?rampHeightAt(contact.x,contact.z,r):null;
    // Keep wheels attached on the steep ascent without lifting bikes from underneath.
    const following=previous!==null&&Math.abs(contact.y-previous)<.3;
    if(referenceY>=h-.8||following)height=Math.max(height??-Infinity,h);
  }
  return height;
}
// Fix: a bike that slips sideways or from an end into the low part of the curved deck used to
// pass straight through it (its head inside the grating). Returns the outward wall normal, or null.
// Bikes that are clearly underneath (more than BIKE_CLEARANCE below the deck) still pass freely,
// and bikes on or above the surface are never blocked.
export function rampBlock(x,z,ox,oz,y,layout,size,contact=null){
  for(const r of stuntRamps(layout,size)){
    const p=rampCoordinates(x,z,r);
    if(p.run<0||p.run>r.length)continue;
    if(Math.abs(p.side)>=rampWidthAtRun(p.run,r)/2)continue;
    const h=rampHeightAtRun(p.run,r);
    if(h===null||y>=h-.8||y<=h-BIKE_CLEARANCE)continue;
    if(rampSupport(x,z,layout,size,y,contact)!==null)continue;
    const o=rampCoordinates(ox,oz,r),c=Math.cos(r.angle),s=Math.sin(r.angle),oInside=o.run>=0&&o.run<=r.length;
    if(oInside&&Math.abs(o.side)>=rampWidthAtRun(o.run,r)/2){const k=Math.sign(o.side)||1;return {nx:c*k,nz:-s*k};}
    const k=!oInside?(o.run<0?-1:1):(p.run>o.run?-1:1);
    return {nx:s*k,nz:c*k};
  }
  return null;
}
// Fix: riders on the elevated ramp could leave the narrow 10 m deck (or the shoulders of the
// wide entrance where it tapers to the deck) and fall 22 m. Invisible guard rails funnel them
// onto the deck. Returns the corrected position and outward normal, or null.
export function rampRail(x,z,y,layout,size){
  for(const r of stuntRamps(layout,size)){
    const p=rampCoordinates(x,z,r);
    if(p.run<0||p.run>r.length)continue;
    const h=rampHeightAtRun(p.run,r);
    if(h===null||h<2.2||y<h-1.2)continue;
    const edge=Math.min(p.run,r.length-p.run),from=r.approach-RAIL_FUNNEL;
    if(edge<from)continue;
    const t=smooth((edge-from)/RAIL_FUNNEL),limit=r.width/2+(r.deckWidth/2-r.width/2)*t-.6;
    if(Math.abs(p.side)<=limit)continue;
    const k=Math.sign(p.side),c=Math.cos(r.angle),s=Math.sin(r.angle),side=limit*k;
    return {x:r.x+side*c+p.run*s,z:r.z-side*s+p.run*c,nx:c*k,nz:-s*k};
  }
  return null;
}
// Explicit outline includes the broad ends and narrow elevated centre.
export function rampOutline(r){const a=r.approach,b=r.length-a,w=r.width/2,d=r.deckWidth/2;return [[-w,0],[-w,a],[-d,a],[-d,b],[-w,b],[-w,r.length],[w,r.length],[w,b],[d,b],[d,a],[w,a],[w,0]];}
