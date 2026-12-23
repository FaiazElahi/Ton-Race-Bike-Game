const ALLOWED_HOSTS=['tonrace.games','faiazelahee.workers.dev','crazygames.com','gamemonetize.com','gamemonetize.co','gamemonetize.org'];
export function allowedOrigin(origin,requestURL,extra=''){
 if(!origin||origin==='null')return false;
 if(origin===new URL(requestURL).origin)return true;
 if(origin==='capacitor://app.crazygames.com')return true;
 try{const u=new URL(origin);if(u.origin!==origin)return false;if(u.protocol==='https:'&&ALLOWED_HOSTS.some(h=>u.hostname===h||u.hostname.endsWith('.'+h)))return true;}catch{return false;}
 return extra.split(',').map(v=>v.trim()).filter(Boolean).includes(origin);
}
export function corsHeaders(origin){return {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600','Vary':'Origin','Cache-Control':'no-store'};}