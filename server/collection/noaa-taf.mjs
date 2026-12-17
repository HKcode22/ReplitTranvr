// Amendment E / Stage14: bounded already-durable NOAA TAF receipt -> optional
// existing 16-field PRE selector input. No provider IO, authority, database,
// new scheduler, signers, or source custody created by this module.
// Source rights and the exact artifact bytes must first be authenticated by
// the existing independent reviewer. Actual PRE issue-time proof is checked
// again by selectBoundPreFeatures/createPreFieldProofVerifier.
import {createHash} from "node:crypto";
const need=(v,s)=>{if(!v)throw Error("UV022_TAF_"+s)};
const sha=/^[a-f0-9]{64}$/,icao=/^[A-Z]{4}$/;
const scalar=x=>x&&typeof x==="object"&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const utc=x=>{const t=typeof x==="string"?Date.parse(x):NaN;need(Number.isFinite(t)&&new Date(t).toISOString()===x,"CLOCK");return t};
const sec=x=>{need(Number.isSafeInteger(x)&&x>=946684800&&x<=4102444800,"SOURCE_SECONDS");return x*1000};
const issued=x=>utc(typeof x==="string"?x.replace(" ","T"):x);
const vis=x=>{
 if(x==="6+"||x==="P6")return 6.01;
 if(typeof x==="number")return Number.isFinite(x)&&x>=0&&x<=100?x:null;
 if(typeof x!=="string"||!/^(?:[0-9]{1,2})(?:\.[0-9]{1,2})?$/.test(x))return null;
 const n=Number(x);return n>=0&&n<=100?n:null;
};
function category(row){
 const visibility=vis(row.visib);
 if(visibility===null||!Array.isArray(row.clouds)||!row.clouds.length||row.clouds.length>16)return null;
 let ceiling=Infinity;
 for(const cloud of row.clouds){
  if(!scalar(cloud)||typeof cloud.cover!=="string")return null;
  if(["FEW","SCT","SKC","CLR","NSC"].includes(cloud.cover))continue;
  if(!["BKN","OVC","VV"].includes(cloud.cover)||typeof cloud.base!=="number"||
   !Number.isFinite(cloud.base)||cloud.base<0||cloud.base>65000)return null;
  ceiling=Math.min(ceiling,cloud.base);
 }
 if(visibility<1||ceiling<500)return "LIFR";
 if(visibility<3||ceiling<1000)return "IFR";
 if(visibility<=5||ceiling<=3000)return "MVFR";
 return "VFR";
}
const fields=Object.freeze(["origin_taf_flight_category","destination_taf_flight_category"]);
export function compileReviewedDurableNoaaTaf({
 memberKey,originIcao,destinationIcao,selectedNativeTUtc,predictionIssueUtc,
 fetchedAtUtc,durableReadAtUtc,responseBytes,reviewedResponseSha256,
 reviewedPurposeSha256,independentRightsReviewAccepted
}){
 need(typeof memberKey==="string"&&memberKey.length>=5&&memberKey.length<=200&&
  icao.test(originIcao??"")&&(destinationIcao===null||icao.test(destinationIcao??""))&&
  destinationIcao!==originIcao&&sha.test(reviewedResponseSha256??"")&&
  sha.test(reviewedPurposeSha256??"")&&independentRightsReviewAccepted===true&&
  Buffer.isBuffer(responseBytes)&&responseBytes.length>0&&responseBytes.length<=1000000,
  "REVIEWED_SOURCE_SCOPE");
 const native=utc(selectedNativeTUtc),at=utc(predictionIssueUtc),fetched=utc(fetchedAtUtc);
 const stored=durableReadAtUtc===null?null:utc(durableReadAtUtc);
 need(native>at&&fetched<=at+259200000&&(stored===null||stored>=fetched),"SOURCE_CLOCK");
 need(createHash("sha256").update(responseBytes).digest("hex")===reviewedResponseSha256,
  "REVIEWED_BYTES_MISMATCH");
 let payload;try{payload=JSON.parse(responseBytes.toString("utf8"))}catch{throw Error("UV022_TAF_SOURCE_JSON")}
 need(Array.isArray(payload)&&payload.length<=40&&payload.every(scalar),"SOURCE_ROWS");
 const observations=[],missingReasons={};
 for(const [field,airport] of [[fields[0],originIcao],[fields[1],destinationIcao]]){
  if(!airport){missingReasons[field]="NO_DESTINATION_AIRPORT";continue}
  const rows=payload.filter(x=>x.icaoId===airport);
  if(!rows.length){missingReasons[field]="NO_AIRPORT_TAF";continue}
  if(stored===null||stored>at){missingReasons[field]="NOT_DURABLY_AVAILABLE_BY_ISSUE";continue}
  const eligible=[];
  for(const row of rows){
   need(typeof row.issueTime==="string","ISSUE_TIME");
   const issue=issued(row.issueTime),from=sec(row.validTimeFrom),to=sec(row.validTimeTo);
   need(to>from&&issue<=fetched,"ISSUE_OR_VALIDITY");
   if(issue>at||native<from||native>=to)continue;
   need(Array.isArray(row.fcsts)&&row.fcsts.length<=70,"FORECAST_SEGMENTS");
   eligible.push({row,issue});
  }
  if(!eligible.length){missingReasons[field]="NO_VALID_PREISSUE_TAF";continue}
  const newest=Math.max(...eligible.map(x=>x.issue));
  const latest=eligible.filter(x=>x.issue===newest);
  if(latest.length!==1){missingReasons[field]="AMBIGUOUS_LATEST_TAF";continue}
  const row=latest[0].row,periods=[];
  for(const p of row.fcsts){
   need(scalar(p),"FORECAST_SEGMENT_SHAPE");
   const from=sec(p.timeFrom),to=sec(p.timeTo);need(to>from,"FORECAST_INTERVAL");
   if(native>=from&&native<to)periods.push({p,from,to});
  }
  if(periods.length!==1||!([null,"FM"].includes(periods[0].p.fcstChange))){
   missingReasons[field]="AMBIGUOUS_FORECAST_PERIOD";continue
  }
  const flightCategory=category(periods[0].p);
  if(!flightCategory){missingReasons[field]="NO_UNAMBIGUOUS_CEILING_VISIBILITY";continue}
  observations.push(Object.freeze({
   memberKey,field,value:flightCategory,source:"NOAA_TAF",
   sourceRecordId:createHash("sha256").update(JSON.stringify(row)).digest("hex"),
   observedAtUtc:new Date(newest).toISOString(),
   availableAtUtc:new Date(stored).toISOString(),
   validFromUtc:new Date(periods[0].from).toISOString(),
   validToUtc:new Date(periods[0].to).toISOString(),
   airportIcao:airport,stationIcao:airport,rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW"
  }));
 }
 return Object.freeze({
  status:observations.length?"TAF_OPTIONAL_RECEIPTS_READY":"TAF_OPTIONAL_MISSING",
  observations:Object.freeze(observations),
  missingFields:Object.freeze(fields.filter(f=>!observations.some(o=>o.field===f))),
  missingReasons:Object.freeze(missingReasons),
  responseSha256:reviewedResponseSha256,
  // The caller must use its actual separate signed proof and reviewed rights.
  sourceRightsCertifiedHere:false,durableAuthenticityCertifiedHere:false,
  providerCalls:0,databaseWrites:0,paidGo:false
 });
}
// Adapter for the EXISTING PRE queue's readReviewedSupplemental callback.
// The archive/receipt reader is an owner-commissioned, independently reviewed
// source, not a new acquisition lane. Missing optional receipts do not veto
// base FIDS PRE. No signed permit or approval is minted here.
export function createReviewedNoaaTafSupplementalReader({readReviewedTaf}){
 need(typeof readReviewedTaf==="function","READER_CONFIG");
 return async({claim,permit,fieldNames,signal})=>{
  need(claim&&permit&&Array.isArray(fieldNames)&&fieldNames.length<=16&&
   fieldNames.every(f=>typeof f==="string"&&/^[a-z][a-z0-9_]{2,80}$/.test(f))&&
   new Set(fieldNames).size===fieldNames.length&&typeof signal?.aborted==="boolean","READER_SCOPE");
  // The existing signed PRE proof covers a mixed 16-field roster. One
  // source-specific NOAA adapter should never veto unrelated peer fields.
  const selected=fieldNames.filter(f=>fields.includes(f));
  if(signal.aborted||!selected.length)return [];
  const r=await readReviewedTaf({claim,permit,signal});
  if(signal.aborted||r===null)return [];
  need(scalar(r)&&r.memberKey===claim.flightInstanceId&&r.selectedNativeTUtc===claim.selectedNativeTUtc&&
   r.originIcao===permit.airportIcao&&r.independentlyAuthenticated===true&&
   r.manifestSha256===claim.manifestSha256&&r.rightsSha256===claim.rightsSha256,
   "RECEIPT_BINDING");
  const compiled=compileReviewedDurableNoaaTaf(r);
  const approved=new Set(selected);
  return compiled.observations.filter(x=>approved.has(x.field));
 };
}

// A single real, *free* NOAA TAF GET for the existing optional WEATHER lane.
// The protected owner supplies an already reviewed request, a durable one-use
// admission fence, the existing temporary source-custody writer, and an
// independent readback. The module does not provision a ledger, run a cron,
// manufacture signatures or access AeroDataBox. UNKNOWN never triggers retry.
export async function acquireReviewedNoaaTafOriginalOnce({
 plan,authenticateReviewedPlan,admitOriginalOnce,persistExactOriginal,
 readBackExactOriginal,signal,requestImpl=fetch,maxBytes=1000000,timeoutMs=12000
}){
 need(plan&&scalar(plan)&&icao.test(plan.airportIcao??"")&&
  sha.test(plan.manifestSha256??"")&&sha.test(plan.rightsSha256??"")&&
  sha.test(plan.requestSha256??"")&&typeof authenticateReviewedPlan==="function"&&
  typeof admitOriginalOnce==="function"&&typeof persistExactOriginal==="function"&&
  typeof readBackExactOriginal==="function"&&typeof requestImpl==="function"&&
  typeof signal?.aborted==="boolean"&&Number.isSafeInteger(maxBytes)&&maxBytes>=128&&maxBytes<=1000000&&
  Number.isSafeInteger(timeoutMs)&&timeoutMs>=1000&&timeoutMs<=15000,"ACQUISITION_SCOPE");
 const empty=status=>Object.freeze({status,providerCalls:0,databaseWrites:0,originalReadbackVerified:false,paidGo:false});
 if(signal.aborted)return empty("TAF_STOPPED");
 // Protected owner must authenticate exact signed request and rights before
 // the one-use fence. Hash-only "reviews" never grant authority here.
 try{if(await authenticateReviewedPlan(plan,signal)!==true||signal.aborted)return empty("TAF_REVIEW_HELD")}
 catch{return empty("TAF_REVIEW_UNAVAILABLE")}
 let admitted;
 try{admitted=await admitOriginalOnce(plan,signal)}catch{return empty("TAF_ADMISSION_UNKNOWN_NO_REPLAY")}
 if(!admitted||admitted.status!=="ADMITTED_ONE_GET"||
  admitted.requestSha256!==plan.requestSha256||signal.aborted)
  return empty("TAF_ADMISSION_HELD_NO_REPLAY");
 const url="https://aviationweather.gov/api/data/taf?ids="+plan.airportIcao+"&format=json";
 const controller=new AbortController(),stop=()=>controller.abort();
 if(signal.aborted)stop();else signal.addEventListener("abort",stop,{once:true});
 const timeout=setTimeout(stop,timeoutMs);
 let called=false,responseBytes=null,httpStatus=null,fetchedAtUtc=null;
 try{
  // No redirect: a signed airport cannot redirect to an arbitrary host.
  called=true;
  const response=await requestImpl(url,{method:"GET",redirect:"error",signal:controller.signal,
   headers:{accept:"application/json"}});
  httpStatus=response?.status;
  need(Number.isSafeInteger(httpStatus)&&httpStatus>=100&&httpStatus<=599,"HTTP_STATUS");
  if(httpStatus!==200)return Object.freeze({status:"TAF_HTTP_MISSING_NO_REPLAY",httpStatus,
   providerCalls:1,databaseWrites:0,originalReadbackVerified:false,paidGo:false});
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
  let parsed;try{parsed=JSON.parse(responseBytes.toString("utf8"))}catch{throw Error("UV022_TAF_SOURCE_JSON")}
  need(Array.isArray(parsed)&&parsed.length<=40&&parsed.every(scalar),"HTTP_TAF_ROWS");
  fetchedAtUtc=new Date(Date.now()).toISOString();
 }catch{
  return Object.freeze({status:"TAF_HTTP_UNKNOWN_NO_REPLAY",providerCalls:called?1:0,
   databaseWrites:0,originalReadbackVerified:false,paidGo:false});
 }finally{
  clearTimeout(timeout);signal.removeEventListener("abort",stop);
 }
 const responseSha256=createHash("sha256").update(responseBytes).digest("hex");
 // Once a storage transaction may have begun, never repeat it. Lost COMMIT
 // ACK is resolved only by the separately restricted readback owner.
 let acknowledged=false;
 try{
  const v=await persistExactOriginal({plan,responseBytes,responseSha256,fetchedAtUtc},signal);
  acknowledged=v?.committed===true;
 }catch{/* Outcome unknown; readback alone determines preservation. */}
 let read;
 try{read=await readBackExactOriginal({plan,responseSha256},signal)}catch{
  return Object.freeze({status:"TAF_CUSTODY_READBACK_UNKNOWN_NO_REPLAY",
   providerCalls:1,databaseWrites:1,originalReadbackVerified:false,paidGo:false});
 }
 const durable=read?.responseSha256===responseSha256&&
  read.requestSha256===plan.requestSha256&&read.manifestSha256===plan.manifestSha256&&
  read.rightsSha256===plan.rightsSha256&&read.bytes===responseBytes.length&&
  typeof read.durableReadAtUtc==="string"&&
  Number.isFinite(Date.parse(read.durableReadAtUtc))&&
  Date.parse(read.durableReadAtUtc)>=Date.parse(fetchedAtUtc);
 if(!durable)return Object.freeze({status:"TAF_CUSTODY_UNVERIFIED_NO_REPLAY",
  providerCalls:1,databaseWrites:1,originalReadbackVerified:false,paidGo:false});
 return Object.freeze({status:"TAF_ORIGINAL_DURABLY_VERIFIED",httpStatus:200,
  requestSha256:plan.requestSha256,responseSha256,
  fetchedAtUtc,durableReadAtUtc:read.durableReadAtUtc,
  bytes:responseBytes.length,commitAcknowledged:acknowledged,
  sourceRightsCertifiedHere:false,providerCalls:1,databaseWrites:1,
  originalReadbackVerified:true,paidGo:false});
}
