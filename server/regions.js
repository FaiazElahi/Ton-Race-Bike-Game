// Durable Objects live where they are first used. Previously every room was created by the single
// Matchmaker object, so all rooms sat wherever that one object happened to run (often far from the
// players = high ping). Rooms are now created in the region of the player who creates them.
export const HINTS=['apac','oc','me','weur','eeur','enam','wnam','sam','afr'];
const MIDDLE_EAST=new Set(['AE','SA','IL','TR','QA','KW','OM','BH','IR','IQ','JO','LB','YE','SY','CY','EG']);
const EAST_EUROPE=new Set(['PL','CZ','SK','HU','RO','BG','UA','RU','BY','LT','LV','EE','FI','GR','RS','HR','SI','BA','MD','AL','MK','ME','XK']);
export function regionHint(cf){
  if(!cf)return null;
  const continent=cf.continent,country=cf.country;
  if(MIDDLE_EAST.has(country))return 'me';
  if(continent==='AS')return 'apac';
  if(continent==='OC')return 'oc';
  if(continent==='AF')return 'afr';
  if(continent==='SA')return 'sam';
  if(continent==='EU')return EAST_EUROPE.has(country)?'eeur':'weur';
  if(continent==='NA'){const lon=Number(cf.longitude);return Number.isFinite(lon)&&lon<-100?'wnam':'enam';}
  return null;
}
export const validHint=h=>HINTS.includes(h)?h:null;
// 4-digit custom room codes start with a digit that names their region (9 = unknown), so the code
// itself tells every server which region the room object must live in, even for a joiner.
export const hintDigit=h=>{const i=HINTS.indexOf(h);return i<0?9:i;};
export const hintFromDigit=d=>HINTS[d]||null;
// "r2:" starts a fresh set of room objects, so old 4-digit rooms that were created in a bad
// location are never reused.
export function roomStub(env,code,hint=null){
  const id=env.ROOMS.idFromName('r2:'+code);
  const h=/^[0-9]{4}$/.test(code)?hintFromDigit(Number(code[0])):validHint(hint);
  return h?env.ROOMS.get(id,{locationHint:h}):env.ROOMS.get(id);
}
