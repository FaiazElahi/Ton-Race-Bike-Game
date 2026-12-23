// Both bots and network snapshots carry the authoritative trail owner.
export class KillFeed{
 constructor(root){this.root=root;this.reset();}
 reset(){this.previous=new Map();this.entries=[];this.signature='';this.root.replaceChildren();}
 capture(riders,now){
  for(const victim of riders){
   if(this.previous.get(victim.id)===true&&!victim.alive){
    const killer=riders.find(r=>r.id===victim.killedBy);
    this.entries.push({killer:killer?.name||(victim.deathReason==='sudden-death'?'Sudden Death':'Arena'),killerColor:killer?.color||'#ffffff',victim:victim.name,victimColor:victim.color,expires:now+6500});
   }
   this.previous.set(victim.id,victim.alive);
  }
  this.entries=this.entries.filter(e=>e.expires>now).slice(-3);
  const signature=JSON.stringify(this.entries);if(signature===this.signature)return;this.signature=signature;
  const doc=this.root.ownerDocument;
  this.root.replaceChildren(...this.entries.map(e=>{const row=doc.createElement('div');row.className='kill-row';const killer=doc.createElement('span'),victim=doc.createElement('span');killer.textContent=e.killer;killer.style.color=e.killerColor;victim.textContent=e.victim;victim.style.color=e.victimColor;row.append(killer,doc.createTextNode(' Destroyed '),victim);return row;}));
 }
}
