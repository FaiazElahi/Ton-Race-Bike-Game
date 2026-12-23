// Predict a cut-off point ahead of the closest human; alternate approach sides.
export function attackTarget(r,riders,size,time,teams=false){
 let target=null,distance=Infinity;
 for(const other of riders){if(!other.human||!other.alive||other.id===r.id||(teams&&other.team===r.team))continue;const d=Math.hypot(other.x-r.x,other.z-r.z);if(d<distance){target=other;distance=d;}}
 if(!target)return null;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lead=clamp(distance/Math.max(30,r.speed+target.speed),.45,1.8),heading=target.angle-clamp(target.yawRate||0,-1,1)*lead*.35;
 const side=r.id%2?1:-1,offset=side*clamp(distance*.12,7,20),ahead=Math.max(14,target.speed*lead);
 return {id:target.id,distance,x:clamp(target.x+Math.sin(heading)*ahead+Math.cos(heading)*offset,-size+18,size-18),z:clamp(target.z+Math.cos(heading)*ahead-Math.sin(heading)*offset,-size+18,size-18)};
}
