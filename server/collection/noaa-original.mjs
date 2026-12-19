// F026/F048/S005: one common bounded NOAA source acquisition transaction.
// Existing independent owner supplies exact product-scoped signed admission,
// one-use fence, temporary original custody and independent committed readback.
// No scheduler, credential, source policy, paid API, storage grant or retry.
import {createHash} from "node:crypto";
import {snapshotOriginalCommitAcknowledged} from "./receipt.mjs";
const scalar=x=>x&&typeof x==="object"&&!Array.isArray(x)&&
 [Object.prototype,null].includes(Object.getPrototypeOf(x));
const sha=/^[a-f0-9]{64}$/,icao=/^[A-Z]{4}$/;
// Snapshot the exact reviewed top-level source controls before any await.
// Mutating a due selector while rights/admission run must not redirect the GET
// or retarget the original custody proof. No accessor is executed here.
export const snapshotReviewedNoaaPlan=x=>{
 try{
  if(!scalar(x))return null;
  const ds=Object.getOwnPropertyDescriptors(x),keys=Reflect.ownKeys(ds);
  if(keys.length<4||keys.length>16||keys.some(k=>typeof k!=="string"||
     ds[k].enumerable!==true||!Object.hasOwn(ds[k],"value")||
     !["string","number","boolean"].includes(typeof ds[k].value)))return null;
  return Object.freeze(Object.fromEntries(keys.map(k=>[k,ds[k].value])));
 }catch{return null}
};
export async function acquireReviewedNoaaOriginalOnce({
 plan,authenticateReviewedPlan,admitOriginalOnce,persistExactOriginal,
 readBackExactOriginal,signal,requestImpl=fetch,maxBytes=1000000,timeoutMs=12000
},product){
 const need=(v,s)=>{if(!v)throw Error('UV022_'+product+'_'+s)};
 plan=snapshotReviewedNoaaPlan(plan);
 need((product==='TAF'||product==='METAR')&&plan&&icao.test(plan.airportIcao??"")&&
  sha.test(plan.manifestSha256??"")&&sha.test(plan.rightsSha256??"")&&
  sha.test(plan.requestSha256??"")&&
  (product==="METAR"?plan.sourceKind==="NOAA_METAR":
   plan.sourceKind===undefined||plan.sourceKind==="NOAA_TAF")&&
  typeof authenticateReviewedPlan==="function"&&
  typeof admitOriginalOnce==="function"&&typeof persistExactOriginal==="function"&&
  typeof readBackExactOriginal==="function"&&typeof requestImpl==="function"&&
  typeof signal?.aborted==="boolean"&&Number.isSafeInteger(maxBytes)&&maxBytes>=128&&maxBytes<=1000000&&
  Number.isSafeInteger(timeoutMs)&&timeoutMs>=1000&&timeoutMs<=15000,"ACQUISITION_SCOPE");
 const empty=status=>Object.freeze({status,providerCalls:0,databaseWrites:0,originalReadbackVerified:false,paidGo:false});
 if(signal.aborted)return empty(product+"_STOPPED");
 // Protected owner must authenticate exact signed request and rights before
 // the one-use fence. Hash-only "reviews" never grant authority here.
 try{if(await authenticateReviewedPlan(plan,signal)!==true||signal.aborted)return empty(product+"_REVIEW_HELD")}
 catch{return empty(product+"_REVIEW_UNAVAILABLE")}
 let admitted;
 try{admitted=await admitOriginalOnce(plan,signal)}catch{return empty(product+"_ADMISSION_UNKNOWN_NO_REPLAY")}
 // The one-use DB receipt must scope the SAME reviewed source request,
 // manifest and rights, not merely repeat the opaque request hash. The
 // restricted admission port returns data, never executable getters.
 let approved=false;
 try{
  if(admitted&&typeof admitted==="object"&&!Array.isArray(admitted)&&
     [Object.prototype,null].includes(Object.getPrototypeOf(admitted))){
   const ds=Object.getOwnPropertyDescriptors(admitted);
   const keys=Reflect.ownKeys(ds);
   approved=keys.length===4&&
    ["status","requestSha256","manifestSha256","rightsSha256"].every(k=>
     Object.hasOwn(ds,k)&&ds[k].enumerable===true&&
     Object.hasOwn(ds[k],"value"))&&
    ds.status.value==="ADMITTED_ONE_GET"&&
    ds.requestSha256.value===plan.requestSha256&&
    ds.manifestSha256.value===plan.manifestSha256&&
    ds.rightsSha256.value===plan.rightsSha256;
  }
 }catch{/* malformed admission cannot issue a GET */}
 if(!approved||signal.aborted)
  return empty(product+"_ADMISSION_HELD_NO_REPLAY");
 const url="https://aviationweather.gov/api/data/"+(product==="TAF"?"taf":"metar")+"?ids="+plan.airportIcao+"&format=json";
 const controller=new AbortController(),stop=()=>controller.abort();
 if(signal.aborted)stop();else signal.addEventListener("abort",stop,{once:true});
 const timeout=setTimeout(stop,timeoutMs);
 let called=false,responseBytes=null,httpStatus=null,fetchedAtUtc=null,emptyWeatherOriginal=false;
 try{
  // No redirect: a signed airport cannot redirect to an arbitrary host.
  called=true;
  const response=await requestImpl(url,{method:"GET",redirect:"error",signal:controller.signal,
   headers:{accept:"application/json"}});
  httpStatus=response?.status;
  need(Number.isSafeInteger(httpStatus)&&httpStatus>=100&&httpStatus<=599,"HTTP_STATUS");
  if(httpStatus!==200){
   // Non-200 evidence is terminal for this one-use reservation. Do not
   // continue downloading an unneeded body after recording its HTTP status.
   controller.abort();
   return Object.freeze({status:product+(httpStatus===204?"_HTTP_MISSING_NO_REPLAY":"_HTTP_FAILURE_NO_REPLAY"),httpStatus,
    providerCalls:1,databaseWrites:0,originalReadbackVerified:false,paidGo:false});
  }
  // A deliberately uncooperative transport mock (or a race after headers)
  // cannot turn an owner STOP/timeout into a subsequent custody write.
  need(!controller.signal.aborted&&!signal.aborted,"HTTP_CANCELLED");
  need(response.body&&typeof response.body.getReader==="function","HTTP_BODY");
  const chunks=[],reader=response.body.getReader();let length=0;
  try{
   while(true){
    const {done,value}=await reader.read();
    if(done)break;
    need(value instanceof Uint8Array,"BODY_CHUNK");
    length+=value.length;need(length<=maxBytes,"BODY_TOO_LARGE");
    chunks.push(Buffer.from(value));
   }
  }finally{reader.releaseLock()}
  need(length>0,"BODY_EMPTY");
  responseBytes=Buffer.concat(chunks,length);
  // Bound shape before any custody write. No TAF forecast decoding here:
  // it must use the true independently observed durable-read timestamp.
  let parsed;try{parsed=JSON.parse(responseBytes.toString("utf8"))}catch{throw Error("UV022_"+product+"_SOURCE_JSON")}
  need(Array.isArray(parsed)&&parsed.length<=40&&parsed.every(scalar),"HTTP_TAF_ROWS");
  // A valid 200 [] is a real response to retain, but contains no weather
  // observations. Keep its exact temporary custody and distinguish its
  // scientific missingness only AFTER an independent committed readback.
  emptyWeatherOriginal=parsed.length===0;
  need(!controller.signal.aborted&&!signal.aborted,"HTTP_CANCELLED");
  fetchedAtUtc=new Date(Date.now()).toISOString();
 }catch{
  // An oversized, malformed or interrupted body must terminate the actual
  // one-shot network transport. Clearing its timeout alone can leave an
  // unconsumed response downloading after its source attempt is held.
  // Never use this abort as permission for a second request or write.
  controller.abort();
  return Object.freeze({status:product+"_HTTP_UNKNOWN_NO_REPLAY",
   ...(Number.isSafeInteger(httpStatus)&&httpStatus>=100&&httpStatus<=599?{httpStatus}:{}),providerCalls:called?1:0,
   databaseWrites:0,originalReadbackVerified:false,paidGo:false});
 }finally{
  clearTimeout(timeout);signal.removeEventListener("abort",stop);
 }
 const responseSha256=createHash("sha256").update(responseBytes).digest("hex");
 // Once a storage transaction may have begun, never repeat it. Lost COMMIT
 // ACK is resolved only by the separately restricted readback owner.
 let acknowledged=false;
 try{
  // Pass a distinct copy to the storage port. A delayed/mutating writer
  // cannot change the captured source bytes used for the original digest.
  const v=await persistExactOriginal({plan,responseBytes:Buffer.from(responseBytes),responseSha256,fetchedAtUtc},signal);
  acknowledged=snapshotOriginalCommitAcknowledged(v);
 }catch{/* Outcome unknown; readback alone determines preservation. */}
 let read;
 try{read=await readBackExactOriginal({plan,responseSha256},signal)}catch{
  return Object.freeze({status:product+"_CUSTODY_READBACK_UNKNOWN_NO_REPLAY",
   providerCalls:1,databaseWrites:1,originalReadbackVerified:false,paidGo:false});
 }
 // External independent readback occurs AFTER the one-use network request
 // and possible COMMIT. Never execute a returned getter or Proxy trap here:
 // an invalid receipt is a scoped reconciliation hold, not proof of bytes.
 let custody=null;
 try{
  if(scalar(read)){
   const required=["responseSha256","requestSha256","manifestSha256",
    "rightsSha256","bytes","durableReadAtUtc"];
   const descriptors=Object.getOwnPropertyDescriptors(read);
   if(required.every(k=>Object.hasOwn(descriptors,k)&&
      descriptors[k].enumerable===true&&Object.hasOwn(descriptors[k],"value")))
    custody=Object.freeze(Object.fromEntries(required.map(k=>[k,descriptors[k].value])));
  }
 }catch{/* No unsafe readback property access after a write. */}
 const durable=custody?.responseSha256===responseSha256&&
  custody.requestSha256===plan.requestSha256&&custody.manifestSha256===plan.manifestSha256&&
  custody.rightsSha256===plan.rightsSha256&&custody.bytes===responseBytes.length&&
  typeof custody.durableReadAtUtc==="string"&&
  Number.isFinite(Date.parse(custody.durableReadAtUtc))&&
  new Date(Date.parse(custody.durableReadAtUtc)).toISOString()===custody.durableReadAtUtc&&
  Date.parse(custody.durableReadAtUtc)>=Date.parse(fetchedAtUtc);
 if(!durable)return Object.freeze({status:product+"_CUSTODY_UNVERIFIED_NO_REPLAY",
  providerCalls:1,databaseWrites:1,originalReadbackVerified:false,paidGo:false});
 return Object.freeze({status:product+(emptyWeatherOriginal?"_EMPTY_ORIGINAL_DURABLY_VERIFIED":"_ORIGINAL_DURABLY_VERIFIED"),httpStatus:200,
  requestSha256:plan.requestSha256,responseSha256,
  fetchedAtUtc,durableReadAtUtc:custody.durableReadAtUtc,
  bytes:responseBytes.length,commitAcknowledged:acknowledged,
  sourceRightsCertifiedHere:false,providerCalls:1,databaseWrites:1,
  originalReadbackVerified:true,paidGo:false});
}
