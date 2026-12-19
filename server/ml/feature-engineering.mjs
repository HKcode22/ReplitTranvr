// Frozen schedule-only feature experiment. Input is ONLY nine normalized
// pre-departure static schedule tokens. No raw BTS outcome or final tail fields,
// no weather source and no import from the protected original collection.
import {parseFrozenScheduleTokens,FROZEN_SCHEDULE_KEYS} from './schedule-tokens.mjs';
export const FEATURE_VARIANTS=Object.freeze(['BASELINE_9','SCHEDULE_INTERACTIONS_V1']);
const KEYS=FROZEN_SCHEDULE_KEYS;
export function expandScheduleTokens(tokens,variant='BASELINE_9'){
 if(!FEATURE_VARIANTS.includes(variant))throw Error('Unapproved feature variant');
 if(!Array.isArray(tokens))throw Error('Schedule token array required');
 if(variant==='BASELINE_9')return tokens;
 if(tokens.length!==KEYS.length)throw Error('Frozen nine schedule tokens required');
 let data;
 try{data=parseFrozenScheduleTokens(tokens);}
 catch(e){throw Error('Malformed normalized nine-schedule feature contract: '+e.message);}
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
