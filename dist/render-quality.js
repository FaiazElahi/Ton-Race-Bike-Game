// Render resolution never changes physics, input sampling, or network timing.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const positive=(value,fallback)=>Number.isFinite(value)&&value>0?value:fallback;
export const UHD_PIXELS=3840*2160;
export function normalizeQuality(value){return ['auto','high','low'].includes(value)?value:'auto';}

export function renderProfile({width,height,devicePixelRatio=1,mobile=false,quality='auto',software=false,maxTextureSize=8192,deviceMemory=8}){
 width=Math.max(1,Math.floor(positive(width,1)));height=Math.max(1,Math.floor(positive(height,1)));
 quality=normalizeQuality(quality);
 const low=quality==='low',high=quality==='high',area=width*height;
 const modestMemory=mobile&&positive(deviceMemory,8)<=4;
 const pixels=software?960*540:low?(mobile?1280*720:1920*1080):mobile?(modestMemory&&!high?1600*900:1920*1080):UHD_PIXELS;
 const longSide=software?1280:mobile?2560:3840,shortSide=software?720:mobile?1440:2160;
 const maxRatio=Math.min(positive(devicePixelRatio,1),software||low?1:mobile?(high?2:1.75):3,
  Math.sqrt(pixels/area),longSide/Math.max(width,height),shortSide/Math.min(width,height),positive(maxTextureSize,8192)/Math.max(width,height));
 const initialRatio=quality==='auto'?Math.min(maxRatio,Math.sqrt((mobile?1280*720:2560*1440)/area)):maxRatio;
 const minRatio=Math.min(initialRatio,Math.sqrt((mobile||software?960*540:1280*720)/area));
 return {width,height,quality,mobile,software,maxRatio,initialRatio,minRatio,pixelBudget:pixels,
  shadows:!software&&!low,shadowSize:Math.min(mobile?1024:2048,positive(maxTextureSize,8192)),
  anisotropy:software?1:low?2:mobile?(high?8:4):16};
}

export function applyRenderSize(renderer,canvas,profile,ratio){
 const {width,height,minRatio,maxRatio}=profile;ratio=clamp(positive(ratio,minRatio),minRatio,maxRatio);
 // Three's setPixelRatio + setSize allocates the drawing buffer twice. Set once.
 if(renderer.setDrawingBufferSize)renderer.setDrawingBufferSize(width,height,ratio);
 else {renderer.setPixelRatio(ratio);renderer.setSize(width,height);}
 canvas.style.width=width+'px';canvas.style.height=height+'px';
 return {width:Math.floor(width*ratio),height:Math.floor(height*ratio)};
}

export class AdaptiveResolution{
 constructor(profile){this.clock=0;this.lastRise=-Infinity;this.nextRise=0;this.configure(profile,true);}
 configure(profile,reset=false){
  const fraction=this.profile?this.ratio/this.profile.maxRatio:1;
  this.profile=profile;
  this.ratio=reset?profile.initialRatio:clamp(profile.maxRatio*fraction,profile.minRatio,profile.maxRatio);
  this.shadows=profile.shadows&&(reset||this.shadows!==false);
  if(reset){this.clock=0;this.lastRise=-Infinity;this.nextRise=0;}
  this.cooldown=2;this.resetSamples();
 }
 resetSamples(){this.average=1/60;this.slow=0;this.fast=0;}
 sample(seconds,active=true){
  // Ignore tab wake-up, loading stalls, paused menus, and invalid timestamps.
  if(!active||!Number.isFinite(seconds)||seconds<=0||seconds>.12){this.resetSamples();return false;}
  this.clock+=seconds;
  this.average+=(seconds-this.average)*(1-Math.exp(-seconds/.4));
  if(this.cooldown>0){this.cooldown-=seconds;this.slow=this.fast=0;return false;}
  this.slow=this.average>1/52?this.slow+seconds:Math.max(0,this.slow-seconds*2);
  this.fast=this.average<=1/57?this.fast+seconds:0;
  const p=this.profile;
  if(this.slow>=1.75){
   const next=Math.max(p.minRatio,this.ratio*.85);
   let changed=false;
   if(next<this.ratio-.001){this.ratio=next;changed=true;}
   else if(this.shadows){this.shadows=false;changed=true;}
   this.nextRise=this.clock+(this.clock-this.lastRise<8?60:20);
   this.cooldown=3;this.resetSamples();return changed;
  }
  if(this.fast>=9&&this.clock>=this.nextRise){
   let changed=false;
   if(p.shadows&&!this.shadows){this.shadows=true;changed=true;}
   else if(this.ratio<p.maxRatio-.001){this.ratio=Math.min(p.maxRatio,this.ratio*1.12);changed=true;}
   if(changed){this.lastRise=this.clock;this.cooldown=3;}
   this.resetSamples();return changed;
  }
  return false;
 }
}
