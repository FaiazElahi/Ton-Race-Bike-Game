const previousHUDState=new WeakMap();
export function updatePowerupHUD(root,rider){
 const key=[rider.color,rider.alive,rider.boostCharges,rider.jumpCharges].join('|');if(previousHUDState.get(root)===key)return;previousHUDState.set(root,key);
 root.style.setProperty('--bike-color',rider.color);
 for(const [id,charge,active,label,key] of [['boost-btn',rider.boostCharges,false,'Speed boost','SHIFT'],['jump-btn',rider.jumpCharges,false,'Jump','SPACE']]){
  const button=root.querySelector('#'+id),ready=!!rider.alive&&charge>0;
  button.classList.toggle('acquired',ready);
  button.classList.toggle('active-power',ready&&active);
  button.classList.toggle('cooling',!ready);
  button.setAttribute('aria-disabled',String(!ready));
  button.setAttribute('aria-label',label+' · '+(ready?(active?'Active':'Collected'):'Collect to use')+' · '+key);
  button.title=label+' — '+(ready?(active?'Active':key):'Collect to use');
 }
}
