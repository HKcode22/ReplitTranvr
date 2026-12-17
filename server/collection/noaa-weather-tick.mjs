// F026/F048/S019: one optional NOAA weather tick under the existing WEATHER lane.
// The protected owner supplies the exact reviewed due-plan selector, signed
// source/rights admission, one-use fence, temporary custody and readback.
// A tick processes at most ONE original; no scheduler, fallback, extra role,
// extra paid source, implicit signature, duplicate GET, or unsafe replay.
import {acquireReviewedNoaaOriginalOnce} from "./noaa-original.mjs";
const need=(v,s)=>{if(!v)throw Error("UV022_WEATHER_"+s)};
// The selector may be externally backed. Resolve only its own, enumerable
// data descriptor, never a getter that could throw before per-lane isolation.
const reviewedPlanKind=p=>{
 try{
  if(!p||typeof p!=="object"||Array.isArray(p)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(p)))return null;
  const d=Object.getOwnPropertyDescriptor(p,"sourceKind");
  return d?.enumerable===true&&Object.hasOwn(d,"value")&&
   ["NOAA_TAF","NOAA_METAR"].includes(d.value)?d.value:null;
 }catch{return null}
};
const receipt=(status,{selected=0,processed=0,verified=0,missing=0,
 providerCalls=0,databaseWrites=0,httpStatus}={})=>Object.freeze({
 status,selected,processed,verified,missing,providerCalls,databaseWrites,
 originalReadbackVerified:verified===1,paidGo:false,
 ...(Number.isSafeInteger(httpStatus)?{httpStatus}:{})
});
export function createReviewedNoaaWeatherTick({
 readReviewedPlan,authenticateReviewedPlan,admitOriginalOnce,
 persistExactOriginal,readBackExactOriginal,requestImpl,signal
}){
 need(typeof readReviewedPlan==="function"&&
  typeof authenticateReviewedPlan==="function"&&typeof admitOriginalOnce==="function"&&
  typeof persistExactOriginal==="function"&&typeof readBackExactOriginal==="function"&&
  (requestImpl===undefined||typeof requestImpl==="function")&&
  typeof signal?.aborted==="boolean","TICK_CONFIG");
 let running=false;
 return async()=>{
  if(running)return receipt("WEATHER_OVERLAP_HELD");
  if(signal.aborted)return receipt("WEATHER_STOPPED");
  running=true;
  try{
   let plan;
   try{plan=await readReviewedPlan({signal})}
   catch{return receipt("WEATHER_SELECTION_UNAVAILABLE")}
   if(signal.aborted)return receipt("WEATHER_STOPPED");
   if(plan===null)return receipt("NO_DUE_WORK");
   const kind=reviewedPlanKind(plan);
   if(!kind)return receipt("WEATHER_PLAN_SCOPE_HELD");
   const type=kind==="NOAA_TAF"?"TAF":"METAR";
   let result;
   try{
    result=await acquireReviewedNoaaOriginalOnce({
     plan,authenticateReviewedPlan,admitOriginalOnce,
     persistExactOriginal,readBackExactOriginal,signal,
     ...(requestImpl?{requestImpl}:{})
    },type);
   }catch{return receipt("WEATHER_ADMISSION_UNVERIFIED_NO_REPLAY",{selected:1})}
   const disposition=result.status;
   const counters={selected:1,processed:result.providerCalls,
    providerCalls:result.providerCalls,databaseWrites:result.databaseWrites,
    httpStatus:result.httpStatus};
   if(disposition===type+"_ORIGINAL_DURABLY_VERIFIED"&&
      result.originalReadbackVerified===true)
    return receipt("WEATHER_ORIGINAL_VERIFIED",{...counters,verified:1});
   if(disposition===type+"_EMPTY_ORIGINAL_DURABLY_VERIFIED"&&
      result.originalReadbackVerified===true)
    // Preserve the authenticated empty 200 body in temporary custody, but
    // do not count it as usable weather observations for PRE/Packet B.
    return receipt("WEATHER_HTTP_MISSING",{...counters,verified:1,missing:1});
   if(disposition===type+"_HTTP_MISSING_NO_REPLAY")
    // HTTP 204 has a known absent response and is not an unresolved lane.
    // The underlying exact one-use admission still forbids replay.
    return receipt("WEATHER_HTTP_MISSING",{...counters,missing:1});
   if(disposition===type+"_STOPPED")
    return receipt("WEATHER_STOPPED",{...counters});
   if(disposition===type+"_REVIEW_HELD"||disposition===type+"_REVIEW_UNAVAILABLE"||
      disposition===type+"_ADMISSION_HELD_NO_REPLAY")
    return receipt("WEATHER_ADMISSION_HELD",{...counters});
   // Outage, lost COMMIT ACK, unknown request status and failed readback
   // are not normal missingness. Never call this original a second time.
   return receipt("WEATHER_ORIGINAL_UNVERIFIED_NO_REPLAY",{...counters});
  }finally{running=false}
 };
}
