// Mode-independent selection. Dead players can never become camera targets.
export function spectatorTarget(riders,selectedId,localId=0){return riders.find(r=>r.id===selectedId&&r.id!==localId&&r.alive)||riders.find(r=>r.id!==localId&&r.alive)||null;}
export function cycleSpectator(riders,selectedId,direction=1,localId=0){const alive=riders.filter(r=>r.alive&&r.id!==localId);if(!alive.length)return null;const index=alive.findIndex(r=>r.id===selectedId);return alive[index<0?0:(index+(direction<0?-1:1)+alive.length)%alive.length];}
export function canSpectate(arena,localId=0){return Boolean(arena&&!arena.finished&&arena.riders.find(r=>r.id===localId)?.alive===false&&spectatorTarget(arena.riders,null,localId));}
