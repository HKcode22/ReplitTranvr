// One narrow contract for the original nine static BTS schedule predictors.
// This validates internal consistency; it does not prove an as-of airline issue
// clock, operating-leg assignment, historical booking rights or live readiness.
export const FROZEN_SCHEDULE_KEYS=Object.freeze([
 'carrier','origin','dest','route','month','dow','hour','hourbin','distancebin'
]);
export function parseFrozenScheduleTokens(tokens){
 if(!Array.isArray(tokens)||tokens.length!==FROZEN_SCHEDULE_KEYS.length)
  throw Error('Frozen nine static schedule tokens required');
 const data={};
 for(const token of tokens){
  if(typeof token!=='string'||token.length>150)
   throw Error('Invalid static schedule token');
  const cut=token.indexOf(':'),name=token.slice(0,cut),value=token.slice(cut+1);
  if(cut<1||!FROZEN_SCHEDULE_KEYS.includes(name)||!value||Object.hasOwn(data,name))
   throw Error('Unexpected or repeated static schedule feature');
  data[name]=value;
 }
 const numeric=(s,min,max)=>/^(?:0|[1-9][0-9]*)$/.test(s)&&
   Number.isSafeInteger(Number(s))&&Number(s)>=min&&Number(s)<=max;
 if(FROZEN_SCHEDULE_KEYS.some(key=>!Object.hasOwn(data,key))||
   !/^[A-Z0-9]{2,3}$/.test(data.carrier)||
   !/^[A-Z]{3}$/.test(data.origin)||!/^[A-Z]{3}$/.test(data.dest)||
   data.origin===data.dest||data.route!==data.origin+'-'+data.dest||
   !numeric(data.month,1,12)||!numeric(data.dow,0,6)||
   !numeric(data.hour,0,23)||!numeric(data.hourbin,0,5)||
   Number(data.hourbin)!==Math.floor(Number(data.hour)/4)||
   !(data.distancebin==='missing'||numeric(data.distancebin,0,1000000)))
  throw Error('Inconsistent normalized static schedule tokens or route/hour bin');
 return data;
}
