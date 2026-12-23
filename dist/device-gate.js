// Run before body paint: touch laptops and narrow desktop windows stay exempt.
(()=>{
 const n=navigator,ua=n.userAgent||'';
 const mobile=/Android|iPhone|iPad|iPod|Windows Phone|Silk|Kindle/i.test(ua)||(n.platform==='MacIntel'&&n.maxTouchPoints>1)||n.userAgentData?.mobile===true;
 function update(){
  const blocked=mobile&&(innerHeight>=innerWidth||screen.orientation?.type?.startsWith('portrait'));
  const changed=document.documentElement.classList.contains('rotate-required')!==Boolean(blocked);
  document.documentElement.classList.toggle('rotate-required',Boolean(blocked));
  const shell=document.getElementById('game-shell'),gate=document.getElementById('rotate-screen');
  if(shell){shell.inert=Boolean(blocked);shell.setAttribute('aria-hidden',String(Boolean(blocked)));}
  if(gate)gate.setAttribute('aria-hidden',String(!blocked));
  if(changed)window.dispatchEvent(new CustomEvent('ton-orientation',{detail:{blocked:Boolean(blocked)}}));
 }
 update();document.addEventListener('DOMContentLoaded',update);window.addEventListener('resize',update);window.addEventListener('orientationchange',update);screen.orientation?.addEventListener('change',update);
})();
