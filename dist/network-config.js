// Use the same origin as the page whenever the game is served by this Worker (tonrace.games, www,
// workers.dev, local dev). One connection to the custom domain avoids the extra cross-origin hop to
// workers.dev (separate TLS handshake and CORS preflights). Embeds such as CrazyGames still use the
// Worker address explicitly.
const FALLBACK_ORIGIN='https://tonrace.faiazelahee.workers.dev';
function ownOrigin(){
  try{
    const h=location.hostname;
    if(h==='tonrace.games'||h==='www.tonrace.games'||h==='localhost'||h==='127.0.0.1'||h.endsWith('.workers.dev'))return location.origin;
  }catch{}
  return FALLBACK_ORIGIN;
}
export const BACKEND_ORIGIN=ownOrigin();
export function backendURL(path){return new URL(path,BACKEND_ORIGIN);}
export function socketURL(code){const u=backendURL('/room/'+encodeURIComponent(code));u.protocol=u.protocol==='http:'?'ws:':'wss:';return u;}
