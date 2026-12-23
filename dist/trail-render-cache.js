// Trail segments are immutable. Only new, shifted or fading slots need matrices.
export class TrailRenderCache{
 constructor(){this.segments=[];this.heights=[];}
 update(trails,time,height,draw,limit=5000){
  const count=Math.min(limit,trails.length);let changed=false;
  for(let i=0;i<count;i++){
   const t=trails[i],h=height*Math.max(.1,Math.min(1,(13-time+t.time)/2));
   if(this.segments[i]===t&&this.heights[i]===h)continue;
   draw(i,t.a,t.b,t.color,h);this.segments[i]=t;this.heights[i]=h;changed=true;
  }
  this.segments.length=this.heights.length=count;
  return {count,changed};
 }
}
