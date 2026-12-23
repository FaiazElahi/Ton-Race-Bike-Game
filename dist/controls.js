export const isMobileDevice=n=>/Android|iPhone|iPad|iPod|Windows Phone|Silk|Kindle/i.test(n.userAgent||'')||(n.platform==='MacIntel'&&n.maxTouchPoints>1)||n.userAgentData?.mobile===true;
export const meterSpeed=speed=>Math.round(Math.max(0,Math.min(120,speed*3.6*(2/3))));
export function screenTilt(beta,gamma,angle){if(!Number.isFinite(beta)||!Number.isFinite(gamma))return null;const a=angle*Math.PI/180;return gamma*Math.cos(a)+beta*Math.sin(a);}
export function tiltSteering(value,center){const delta=((value-center+540)%360)-180;return Math.sign(delta)*Math.min(1,Math.max(0,Math.abs(delta)-2)/23);}
export class GyroSteering{
 constructor(host,onFailure=()=>{}){this.host=host;this.onFailure=onFailure;this.active=false;this.value=0;this.center=null;this.last=null;this.pending=0;this.listener=e=>{const tilt=screenTilt(e.beta,e.gamma,this.host.screen.orientation?.angle??this.host.orientation??90);if(tilt===null)return;this.last=tilt;this.lastTime=Date.now();if(this.center===null)this.center=tilt;this.value=tiltSteering(tilt,this.center);};}
 async enable(){const token=++this.pending;const Event=this.host.DeviceOrientationEvent;if(!this.host.isSecureContext||!Event)throw Error('Gyroscope unavailable. Use left/right controls.');if(Event.requestPermission&&await Event.requestPermission()!=='granted')throw Error('Motion permission denied. Use left/right controls.');if(token!==this.pending)return false;this.disable(false);this.active=true;this.center=null;this.last=null;this.lastTime=Date.now();this.host.addEventListener('deviceorientation',this.listener);this.timer=this.host.setInterval(()=>{if(Date.now()-this.lastTime>3500){this.disable();this.onFailure('No motion data. Left/right controls restored.');}},1000);return true;}
 disable(cancel=true){if(cancel)this.pending++;this.host.removeEventListener('deviceorientation',this.listener);this.host.clearInterval(this.timer);this.active=false;this.value=0;}
 calibrate(){this.center=this.last;this.value=0;}
 read(){return this.active&&Date.now()-this.lastTime<700?this.value:0;}
}
