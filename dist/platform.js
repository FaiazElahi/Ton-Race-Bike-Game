// CrazyGames SDK v3 adapter: lifecycle, audio mute, ads, multiplayer invites/rooms, user display name, happytime, game context.
export class Platform {
 constructor(){this.sdk=null;this.busy=false;this.gameplay=false;this.onAdState=()=>{};this.lastAd=0;this.muted=false;this.disableChat=false;this.onSettings=()=>{};this.onUser=()=>{};this.onJoinRoom=()=>{};this.loaded=false;this.user=null;this.inRoom=false;}
 shouldLoadSDK(){
  if(window.CrazyGames?.SDK)return true;
  if(typeof location==='undefined'||typeof document==='undefined')return false;
  const host=(location.hostname||'')+' '+(document.referrer||'');
  if(/crazygames/i.test(host))return true;
  try{return window.self!==window.top;}catch{return true;}
 }
 async init(){try{
  if(!this.shouldLoadSDK()){this.sdk=null;return;}
  if(!window.CrazyGames?.SDK)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://sdk.crazygames.com/crazygames-sdk-v3.js';s.async=true;let timer=setTimeout(()=>reject(new Error('SDK loading timeout')),3500);s.onload=()=>{clearTimeout(timer);resolve();};s.onerror=()=>{clearTimeout(timer);reject(new Error('SDK unavailable'));};document.head.append(s);});
  await window.CrazyGames.SDK.init();
  const sdk=window.CrazyGames.SDK;
  if(sdk.environment==='disabled'){this.sdk=null;return;}
  this.sdk=sdk;
  const settings=s=>{this.muted=s?.muteAudio===true;this.disableChat=s?.disableChat===true;this.onSettings({muteAudio:this.muted,disableChat:this.disableChat});};
  settings(this.sdk.game.settings);
  try{this.sdk.game.addSettingsChangeListener?.(settings);}catch{}
  try{this.sdk.game.loadingStart?.();}catch{}
  if(this.loaded){try{this.sdk.game.loadingStop?.();}catch{}}
  try{this.sdk.game.addJoinRoomListener?.(params=>{const code=this.extractRoomCode(params);if(code)this.onJoinRoom(code);});}catch{}
  try{
   if(this.sdk.user?.isUserAccountAvailable){
    const applyUser=u=>{this.user=u||null;if(u?.username)this.onUser(u);};
    this.sdk.user.getUser?.().then(applyUser).catch(()=>{});
    this.sdk.user.addAuthListener?.(applyUser);
   }
  }catch{}
 }catch{this.sdk=null;}}
 ready(){this.loaded=true;try{this.sdk?.game.loadingStop?.();}catch{}}
 start(){if(this.gameplay)return;this.gameplay=true;try{this.sdk?.game.gameplayStart?.();}catch{}}
 stop(){if(!this.gameplay)return;this.gameplay=false;try{this.sdk?.game.gameplayStop?.();}catch{}}
 happytime(){try{this.sdk?.game.happytime?.();}catch{}}
 setContext(ctx){try{this.sdk?.game.setGameContext?.(ctx);}catch{}}
 clearContext(){try{this.sdk?.game.clearGameContext?.();}catch{}}
 isInstantMultiplayer(){try{return this.sdk?.game.isInstantMultiplayer===true;}catch{return false;}}
 extractRoomCode(params){
  if(!params||typeof params!=='object')return null;
  const raw=String(params.roomId||params.room||params.code||'').trim().toUpperCase();
  return /^[0-9]{4}$/.test(raw)?raw:null;
 }
 getInviteRoom(){
  try{
   const p=this.sdk?.game.getInviteParam?.('roomId')||this.sdk?.game.getInviteParam?.('room')||this.sdk?.game.inviteParams?.roomId||this.sdk?.game.inviteParams?.room;
   const fromSdk=this.extractRoomCode({roomId:p});
   if(fromSdk)return fromSdk;
  }catch{}
  try{
   if(typeof location!=='undefined'){
    const q=new URLSearchParams(location.search).get('room')||new URLSearchParams(location.search).get('roomId');
    return this.extractRoomCode({roomId:q});
   }
  }catch{}
  return null;
 }
 inviteLink(code){
  try{if(this.sdk?.game.inviteLink)return this.sdk.game.inviteLink({roomId:String(code)});}catch{}
  try{if(typeof location!=='undefined'){const u=new URL(location.href);u.searchParams.set('room',String(code));return u.href;}}catch{}
  return '';
 }
 updateRoom(code,{isJoinable=true}={}){
  this.inRoom=true;
  const roomId=String(code);
  const inviteParams={roomId};
  try{this.sdk?.game.updateRoom?.({roomId,isJoinable,inviteParams});}catch{}
  try{if(isJoinable)this.sdk?.game.showInviteButton?.(inviteParams);else this.sdk?.game.hideInviteButton?.();}catch{}
 }
 leaveRoom(){
  if(!this.inRoom)return;
  this.inRoom=false;
  try{this.sdk?.game.hideInviteButton?.();}catch{}
  try{this.sdk?.game.leftRoom?.();}catch{}
 }
 async ad(type){if(!this.sdk||this.busy)return false;if(type==='midgame'&&Date.now()-this.lastAd<120000)return false;this.busy=true;this.stop();this.onAdState(true);return new Promise(resolve=>{let done=false;const finish=ok=>{if(done)return;done=true;this.busy=false;this.onAdState(false);if(ok)this.lastAd=Date.now();resolve(ok);};try{this.sdk.ad.requestAd(type,{adStarted:()=>this.onAdState(true),adFinished:()=>finish(true),adError:()=>finish(false)});}catch{finish(false);}});}
}
