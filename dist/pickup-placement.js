import {stuntRamps,rampCoordinates} from './stunt-ramps.js?v=34';
export const PICKUP_COUNT=5;
export const pickupSpacing=size=>size*.34;

// Keep the map-wide spread even when sudden death becomes very small.
// Bounded attempts plus a grid fallback handle repetitive random sources.
export function pickupPosition(arena,previous=null){
 const gap=pickupSpacing(arena.size),limit=(arena.size-35)*.875;
 const occupied=arena.pickups.filter(p=>p.active);
 let best=null,bestScore=-Infinity;
 const inspect=(x,z)=>{
  for(const r of stuntRamps(arena.layout,arena.size)){const p=rampCoordinates(x,z,r);if(Math.abs(p.side)<r.width/2+5&&p.run>-5&&p.run<r.length+5)return false;}
  let spacing=Infinity;
  for(const p of occupied)spacing=Math.min(spacing,Math.hypot(x-p.x,z-p.z));
  if(previous)spacing=Math.min(spacing,Math.hypot(x-previous.x,z-previous.z));
  if(spacing<gap)return false;
  let riders=Infinity;
  for(const r of arena.riders)if(r.alive)riders=Math.min(riders,Math.hypot(x-r.x,z-r.z));
  let trail=Infinity;
  for(const t of arena.nearTrails(x,z)){
   const dx=t.b.x-t.a.x,dz=t.b.z-t.a.z;
   const u=Math.max(0,Math.min(1,((x-t.a.x)*dx+(z-t.a.z)*dz)/(dx*dx+dz*dz||1)));
   trail=Math.min(trail,Math.hypot(x-t.a.x-u*dx,z-t.a.z-u*dz));
  }
  const score=Math.min(riders,36)+Math.min(trail,8);
  if(score>bestScore){best={x,z};bestScore=score;}
  return riders>=36&&trail>=8;
 };
 for(let i=0;i<64;i++){
  const x=(arena.random()*2-1)*limit,z=(arena.random()*2-1)*limit;
  if(inspect(x,z))return {x,z};
 }
 // Four live pickups plus the previous location cannot cover this grid.
 // Prefer clear ground; never relax inter-pickup spacing.
 for(let i=0;i<9;i++)for(let j=0;j<9;j++)inspect(-limit+i*limit/4,-limit+j*limit/4);
 return best;
}
