// Original synthesized electric drivetrain, turbine and wind. No sampled game assets.
const MAX_SPEED=180/3.6;
export class RaceAudio{
 constructor(ctx,output=ctx.destination){
  this.ctx=ctx;this.master=ctx.createGain();this.master.gain.value=0;
  const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-18;limiter.ratio.value=5;this.master.connect(limiter);limiter.connect(output);
  this.engine=ctx.createGain();this.engine.gain.value=0;this.engine.connect(this.master);
  this.engineFilter=ctx.createBiquadFilter();this.engineFilter.type='lowpass';this.engineFilter.frequency.value=900;this.engineFilter.Q.value=1.2;this.engineFilter.connect(this.engine);
  this.voices=[];
  for(const [type,ratio,volume] of [['sine',.5,.24],['sawtooth',1,.16],['triangle',1.51,.075],['sine',2.02,.035],['sawtooth',3.03,.012]]){
   const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=48*ratio;g.gain.value=volume;o.connect(g);g.connect(this.engineFilter);o.start();this.voices.push({o,ratio});
  }
  const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buffer.getChannelData(0);let n=0;
  for(let i=0;i<data.length;i++){n=(n+(Math.random()*2-1)*.05)/1.02;data[i]=n;}
  this.noise=buffer;
  const engineNoiseSource=ctx.createBufferSource();engineNoiseSource.buffer=buffer;engineNoiseSource.loop=true;
  this.engineNoiseFilter=ctx.createBiquadFilter();this.engineNoiseFilter.type='bandpass';this.engineNoiseFilter.frequency.value=500;this.engineNoiseFilter.Q.value=.7;
  this.engineNoise=ctx.createGain();this.engineNoise.gain.value=0;engineNoiseSource.connect(this.engineNoiseFilter);this.engineNoiseFilter.connect(this.engineNoise);this.engineNoise.connect(this.master);engineNoiseSource.start();
  const windSource=ctx.createBufferSource();windSource.buffer=buffer;windSource.loop=true;
  this.windFilter=ctx.createBiquadFilter();this.windFilter.type='highpass';this.windFilter.frequency.value=650;
  this.wind=ctx.createGain();this.wind.gain.value=0;windSource.connect(this.windFilter);this.windFilter.connect(this.wind);this.wind.connect(this.master);windSource.start();
  this.lastTime=null;this.lastSpeed=0;this.startupPending=true;
 }
 startup(){
  const c=this.ctx,t=c.currentTime,filter=c.createBiquadFilter(),envelope=c.createGain(),low=c.createOscillator(),shimmer=c.createOscillator();
  filter.type='lowpass';filter.frequency.setValueAtTime(260,t);filter.frequency.exponentialRampToValueAtTime(3200,t+.48);filter.frequency.exponentialRampToValueAtTime(680,t+1.28);
  envelope.gain.setValueAtTime(.001,t);envelope.gain.exponentialRampToValueAtTime(.14,t+.08);envelope.gain.exponentialRampToValueAtTime(.001,t+1.35);
  low.type='sawtooth';low.frequency.setValueAtTime(34,t);low.frequency.exponentialRampToValueAtTime(196,t+.43);low.frequency.exponentialRampToValueAtTime(74,t+1.2);
  shimmer.type='sine';shimmer.frequency.setValueAtTime(82,t);shimmer.frequency.exponentialRampToValueAtTime(510,t+.52);shimmer.frequency.exponentialRampToValueAtTime(126,t+1.18);
  low.connect(filter);shimmer.connect(filter);filter.connect(envelope);envelope.connect(this.master);low.start(t);shimmer.start(t);low.stop(t+1.36);shimmer.stop(t+1.36);
  shimmer.onended=()=>{low.disconnect();shimmer.disconnect();filter.disconnect();envelope.disconnect();};
 }
 update(r,enabled,audible=true,controls={}){
  const t=this.ctx.currentTime,speed=Math.max(0,r?.speed||0),speedRatio=Math.min(1,speed/MAX_SPEED),dt=this.lastTime===null?0:Math.min(.25,Math.max(0,t-this.lastTime));
  const acceleration=dt>0?Math.max(-1,Math.min(1,(speed-this.lastSpeed)/dt/14)):0,braking=!!controls.brake,boosting=!!(r?.boost||controls.boost&&r?.boostCharges>0&&!braking),throttle=Math.max(Math.max(0,acceleration),boosting?1:0);
  this.lastTime=t;this.lastSpeed=speed;
  if(!controls.active&&speed<.7)this.startupPending=true;
  if(controls.active&&speed>.7&&this.startupPending){if(audible)this.startup();this.startupPending=false;}
  const rpm=48+speedRatio*92+throttle*30-(braking?16:0),mod=Math.sin(t*3.1)*1.6+Math.sin(t*4.7)*.7;
  this.master.gain.setTargetAtTime(audible?.22:0,t,.06);
  for(const {o,ratio} of this.voices)o.frequency.setTargetAtTime(Math.max(28,rpm+mod)*ratio,t,.075);
  this.engineFilter.frequency.setTargetAtTime(Math.max(180,420+speedRatio*1900+throttle*900-(braking?260:0)),t,.09);
  this.engineFilter.Q.setTargetAtTime(1.05+throttle*1.5+(braking ? .65 : 0),t,.12);
  this.engine.gain.setTargetAtTime(enabled ? .38+speedRatio*.08 : 0,t,.08);
  this.engineNoiseFilter.frequency.setTargetAtTime(280+speedRatio*900+throttle*460-(braking?90:0),t,.1);
  this.engineNoise.gain.setTargetAtTime(enabled ? .012+speedRatio*.035+throttle*.024+(braking ? .014 : 0) : 0,t,.08);
  this.windFilter.frequency.setTargetAtTime(650+speedRatio*1700+throttle*350,t,.12);
  this.wind.gain.setTargetAtTime(enabled?speedRatio*speedRatio*.065+throttle*.012:0,t,.1);
 }
 effect(kind){
  const c=this.ctx,t=c.currentTime,g=c.createGain();g.connect(this.master);const duration=kind==='crash'?.65:.35;
  g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(kind==='crash'?.18:.06,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+duration);
  let source;
  if(kind==='crash'){source=c.createBufferSource();source.buffer=this.noise;}
  else{source=c.createOscillator();source.type='sine';const lo=kind==='boost'?100:kind==='jump'?180:320;source.frequency.setValueAtTime(lo,t);source.frequency.exponentialRampToValueAtTime(lo*1.6,t+duration);}
  source.connect(g);source.start();source.stop(t+duration);source.onended=()=>{source.disconnect();g.disconnect();};
 }
}
