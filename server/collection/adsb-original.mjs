// F026/F048/S005/S014: OPTIONAL ADSB.lol source original, one authorized
// request under the EXISTING ADS_B lane. Never a source of gate-out truth.
// The protected owner independently authenticates ODbL rights, same-aircraft
// scope, immutable request, quota, one-use admission and temporary retention.
// This module neither grants that authority nor promotes a value to Packet B.
import {createHash} from "node:crypto";

const need=(x,c)=>{if(!x)throw Error("UV022_ADSB_ORIGINAL_"+c)};
const hex=/^[a-f0-9]{6}$/;
const sha=/^[a-f0-9]{64}$/;
const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&
 [Object.prototype,null].includes(Object.getPrototypeOf(x));
const immutablePlan=x=>{
 if(!plain(x))return null;
 const keys=["sourceKind","aircraftIcaoHex","manifestSha256","rightsSha256",
  "requestSha256","reviewedODbLUseReviewSha256","reviewedPhysicalAircraftLinkSha256"];
 const ds=Object.getOwnPropertyDescriptors(x);
 if(Reflect.ownKeys(x).length!==keys.length||keys.some(k=>
  ds[k]?.enumerable!==true||!Object.hasOwn(ds[k],"value")))return null;
 const p=Object.fromEntries(keys.map(k=>[k,ds[k].value]));
 if(p.sourceKind!=="ADSB_LOL"||!hex.test(p.aircraftIcaoHex)||
    keys.slice(2).some(k=>!sha.test(p[k])))return null;
 return Object.freeze(p);
};
const report=(status,{selected=0,processed=0,verified=0,missing=0,
 providerCalls=0,databaseWrites=0,httpStatus}={})=>Object.freeze({
 status,selected,processed,verified,missing,providerCalls,databaseWrites,
 originalReadbackVerified:verified===1,sourceRightsCertifiedHere:false,
 physicalGateOutCertifiedHere:false,paidGo:false,
 ...(Number.isSafeInteger(httpStatus)?{httpStatus}:{})
});

// No broad aircraft/airport sweep or silent fallback if the original is late,
// unavailable, malformed, denied, or already claimed. The independent reader
// uses authenticated exact original bytes; only the separate reviewed PRE
// adapter may derive optional feature values and missingness from them.
export function createReviewedAdsbOriginalTick({
 readReviewedPlan,authenticateReviewedPlan,admitOriginalOnce,
 persistExactOriginal,readBackExactOriginal,requestImpl=fetch,
 signal,maxBytes=131072,timeoutMs=12000
}){
 need([readReviewedPlan,authenticateReviewedPlan,admitOriginalOnce,
  persistExactOriginal,readBackExactOriginal,requestImpl].every(x=>typeof x==="function")&&
  typeof signal?.aborted==="boolean"&&Number.isSafeInteger(maxBytes)&&
  maxBytes>=1024&&maxBytes<=262144&&Number.isSafeInteger(timeoutMs)&&
  timeoutMs>=1000&&timeoutMs<=15000,"CONFIG");
 let running=false;
 return async()=>{
  if(running)return report("ADSB_OVERLAP_HELD");
  if(signal.aborted)return report("ADSB_STOPPED");
  running=true;
  try{
   let originalPlan;
   try{originalPlan=await readReviewedPlan({signal})}
   catch{return report("ADSB_SELECTION_UNAVAILABLE")}
   if(signal.aborted)return report("ADSB_STOPPED");
   if(originalPlan===null)return report("NO_DUE_WORK");
   const plan=immutablePlan(originalPlan);
   if(!plan)return report("ADSB_PLAN_SCOPE_HELD");
   // Rights and request signatures are verified by an OUTSIDE trust owner,
   // not by the fact these hash strings are well formed.
   let authenticated;
   try{authenticated=await authenticateReviewedPlan(plan,signal)}
   catch{return report("ADSB_REVIEW_UNAVAILABLE",{selected:1})}
   if(authenticated!==true||signal.aborted)
    return report("ADSB_REVIEW_HELD",{selected:1});
   let admitted;
   try{admitted=await admitOriginalOnce(plan,signal)}
   catch{return report("ADSB_ADMISSION_UNKNOWN_NO_REPLAY",{selected:1})}
   if(signal.aborted||!plain(admitted)||admitted.status!=="ADMITTED_ONE_GET"||
      admitted.requestSha256!==plan.requestSha256||
      admitted.manifestSha256!==plan.manifestSha256||
      admitted.rightsSha256!==plan.rightsSha256)
    return report("ADSB_ADMISSION_HELD_NO_REPLAY",{selected:1});
   const controller=new AbortController(),abort=()=>controller.abort();
   signal.addEventListener("abort",abort,{once:true});
   if(signal.aborted)abort();
   const timer=setTimeout(abort,timeoutMs);
   let bytes=null,code=null,fetchedAtUtc=null,empty=false;
   try{
    const response=await requestImpl(
     "https://api.adsb.lol/v2/icao/"+plan.aircraftIcaoHex,
     {method:"GET",redirect:"error",signal:controller.signal,
      headers:{accept:"application/json"}}
    );
    code=response?.status;
    need(Number.isSafeInteger(code)&&code>=100&&code<=599,"HTTP_STATUS");
    if(code!==200)return report(code===204?"ADSB_HTTP_MISSING_NO_REPLAY":"ADSB_HTTP_FAILURE_NO_REPLAY",
      {selected:1,processed:1,providerCalls:1,httpStatus:code,missing:code===204?1:0});
    need(typeof response.body?.getReader==="function","BODY");
    const reader=response.body.getReader(),chunks=[];let size=0;
    try{
     while(true){
      const {value,done}=await reader.read();if(done)break;
      need(value instanceof Uint8Array,"CHUNK");
      size+=value.length;need(size<=maxBytes,"SIZE");
      chunks.push(Buffer.from(value));
     }
    }finally{reader.releaseLock()}
    need(size>0,"EMPTY_BODY");
    bytes=Buffer.concat(chunks,size);
    let payload;try{payload=JSON.parse(bytes.toString("utf8"))}
    catch{throw Error("UV022_ADSB_ORIGINAL_JSON")}
    need(plain(payload)&&Array.isArray(payload.ac)&&
     Number.isSafeInteger(payload.total)&&payload.total===payload.ac.length&&
     payload.ac.length<=1&&Number.isSafeInteger(payload.now)&&
     payload.now>=0&&payload.ac.every(plain),"V2_SHAPE");
    // Foreign aircraft are NOT an ambiguous first-match candidate.
    // Do not create a physical label or substitute a different aircraft.
    need(payload.ac.every(a=>a.hex===plan.aircraftIcaoHex),"HEX_MISMATCH");
    empty=payload.ac.length===0;
    fetchedAtUtc=new Date().toISOString();
   }catch{
    return report("ADSB_HTTP_UNKNOWN_NO_REPLAY",{selected:1,processed:1,providerCalls:1,
     ...(Number.isSafeInteger(code)?{httpStatus:code}:{})});
   }finally{clearTimeout(timer);signal.removeEventListener("abort",abort)}
   const responseSha256=createHash("sha256").update(bytes).digest("hex");
   let committed=false;
   try{
    const r=await persistExactOriginal({plan,responseBytes:Buffer.from(bytes),
     responseSha256,fetchedAtUtc},signal);
    committed=r?.committed===true;
   }catch{/* Read-only exact committed readback, never replay mutation. */}
   let read;
   try{read=await readBackExactOriginal({plan,responseSha256},signal)}
   catch{return report("ADSB_CUSTODY_UNKNOWN_NO_REPLAY",
    {selected:1,processed:1,providerCalls:1,databaseWrites:1,httpStatus:200})}
   if(!plain(read)||read.responseSha256!==responseSha256||
      read.requestSha256!==plan.requestSha256||
      read.manifestSha256!==plan.manifestSha256||
      read.rightsSha256!==plan.rightsSha256||read.bytes!==bytes.length||
      typeof read.durableReadAtUtc!=="string"||
      !Number.isFinite(Date.parse(read.durableReadAtUtc))||
      new Date(Date.parse(read.durableReadAtUtc)).toISOString()!==read.durableReadAtUtc||
      Date.parse(read.durableReadAtUtc)<Date.parse(fetchedAtUtc))
    return report("ADSB_CUSTODY_UNVERIFIED_NO_REPLAY",
     {selected:1,processed:1,providerCalls:1,databaseWrites:1,httpStatus:200});
   // Only source custody is verified. The as-of issue clock, same physical
   // tail, actual position, rights for Packet B and feature proof remain open.
   void committed;
   return report(empty?"ADSB_EMPTY_ORIGINAL_DURABLY_VERIFIED":"ADSB_ORIGINAL_DURABLY_VERIFIED",
    {selected:1,processed:1,verified:1,missing:empty?1:0,
     providerCalls:1,databaseWrites:1,httpStatus:200});
  }finally{running=false}
 };
}
