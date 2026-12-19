// Frozen schedule-only feature experiment. Input is ONLY nine normalized
// pre-departure static schedule tokens. No raw BTS outcome or final tail fields,
// no weather source and no import from the protected original collection.
export const FEATURE_VARIANTS=Object.freeze(['BASELINE_9','SCHEDULE_INTERACTIONS_V1']);
const KEYS=Object.freeze(['carrier','origin','dest','route','month','dow','hour','hourbin','distancebin']);
export function expandScheduleTokens(tokens,variant='BASELINE_9'){
 if(!FEATURE_VARIANTS.includes(variant))throw Error('Unapproved feature variant');
 if(!Array.isArray(tokens))throw Error('Schedule token array required');
 if(variant==='BASELINE_9')return tokens;
 if(tokens.length!==KEYS.length)throw Error('Frozen nine schedule tokens required');
 const data={};
 for(const token of tokens){
  if(typeof token!=='string'||token.length>150)throw Error('Invalid schedule feature token');
  const at=token.indexOf(':'),key=token.slice(0,at),value=token.slice(at+1);
  if(at<1||!KEYS.includes(key)||!value||Object.hasOwn(data,key))
    throw Error('Unexpected or duplicated schedule feature');
  data[key]=value;
 }
 if(KEYS.some(k=>!Object.hasOwn(data,k))||
    data.route!==data.origin+'-'+data.dest||
    !/^[A-Z0-9]{2,3}$/.test(data.carrier)||
    !/^[A-Z]{3}$/.test(data.origin)||
    !/^[A-Z]{3}$/.test(data.dest)||
    !/^(?:[0-9]|1[0-9]|2[0-3])$/.test(data.hour)||
    !/^[0-6]$/.test(data.dow))
  throw Error('Malformed normalized nine-schedule feature contract');
 const enc=(a,b)=>a+'~'+b;
 // These interactions are predeclared prior to looking at March labels.
 // All inputs are original BTS retrospective schedule fields, never actuals.
 return [...tokens,
  'x-carrier-route:'+enc(data.carrier,data.route),
  'x-origin-hour:'+enc(data.origin,data.hour),
  'x-carrier-hourbin:'+enc(data.carrier,data.hourbin),
  'x-route-weekday:'+enc(data.route,data.dow),
  'x-dest-departure-hourbin:'+enc(data.dest,data.hourbin)
 ];
}
