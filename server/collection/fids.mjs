// UV022 bounded FIDS request and exact entity parsing. No autonomous paid
// dispatch, production key loading, new study authority or permanent field rights.
import {createHash} from "node:crypto";
import {request as httpsRequest} from "node:https";
import {copyBoundedSourceBytes} from "./receipt.mjs";
import {MARKETPLACES,RAPIDAPI_BASE,marketplaceRequest} from "./marketplace.mjs";
const sha=/^[a-f0-9]{64}$/;
const airport=/^[A-Z0-9]{4}$/;
const integer=Number.isSafeInteger;
const positive=x=>integer(x)&&x>0;
const clock=x=>integer(x)&&x>=0;
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const exact=(x,keys)=>object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const hash=x=>createHash("sha256").update(x).digest("hex");
const frames=new WeakSet();
const flags=["withCancelled","withCodeshared","withCargo","withPrivate","withLocation","withLeg"];
function localMinute(x){
 if(typeof x!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(x))return false;
 const t=Date.parse(x+":00.000Z");
 return Number.isFinite(t)&&new Date(t).toISOString()===x+":00.000Z";
}
function explicitUtc(x){
 if(typeof x!=="string")return null;
 const m=x.match(/^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d)(?::(\d\d)(?:\.(\d{1,3}))?)?(?:Z|\+00:00|\+0000)$/);
 if(!m)return null;
 const iso=m[1]+"T"+m[2]+":"+(m[3]??"00")+"."+(m[4]??"").padEnd(3,"0")+"Z";
 const t=Date.parse(iso);return Number.isFinite(t)&&new Date(t).toISOString()===iso?t:null;
}
// The expected digest must come from actual independently authenticated
// authority. Hashing untrusted input against itself is not authorization.
// A local civil interval is not a UTC interval; its airport/timezone geometry
// is supplied by the reviewed original manifest, never inferred here.
export function loadFidsFrame(bytes,expectedSha256){
 // Decode the same private bytes that match the independently supplied
 // frame pin. A caller-owned Buffer may override its text decoder.
 bytes=copyBoundedSourceBytes(bytes,4194304);
 if(!bytes||!sha.test(expectedSha256??"")||hash(bytes)!==expectedSha256)throw Error("FIDS_FRAME_PIN_MISMATCH");
 const x=JSON.parse(bytes.toString("utf8"));
 const keys=["opportunityId","manifestSha256","contractSha256","airportIcao","fromLocal","toLocal","direction","filters","dispatchStartMs","dispatchEndMs","timeoutMs","maxBodyBytes","maxRows"];
 if(!exact(x,keys)||typeof x.opportunityId!=="string"||!x.opportunityId||!sha.test(x.manifestSha256??"")||!sha.test(x.contractSha256??"")||!airport.test(x.airportIcao??"")||
  !localMinute(x.fromLocal)||!localMinute(x.toLocal)||x.fromLocal>=x.toLocal||
  !["Departure","Arrival","Both"].includes(x.direction)||!exact(x.filters,flags)||!flags.every(k=>typeof x.filters[k]==="boolean")||
  !clock(x.dispatchStartMs)||!clock(x.dispatchEndMs)||x.dispatchStartMs>=x.dispatchEndMs||
  !positive(x.timeoutMs)||x.timeoutMs>2147483647||!positive(x.maxBodyBytes)||!positive(x.maxRows))throw Error("INVALID_FIDS_FRAME");
 const params=new URLSearchParams({direction:x.direction});
 for(const k of flags)params.set(k,String(x.filters[k]));
 const url=RAPIDAPI_BASE+"/flights/airports/icao/"+[x.airportIcao,x.fromLocal,x.toLocal].map(encodeURIComponent).join("/")+"?"+params;
 const f=Object.freeze({...x,filters:Object.freeze({...x.filters}),sha256:expectedSha256,url});
 frames.add(f);return f;
}
const refused=new Set(["HOLD_SCOPE_OR_STOP","HOLD_OVERDUE_RETENTION","HOLD_NO_REPLAY","OUTSIDE_ORIGINAL_WINDOW","HOLD_BUDGET","HOLD_POST_SCOPE"]);
const match=(a,b)=>a?.opportunityId===b.opportunityId&&a?.attemptId===b.attemptId&&a?.requestSha256===b.requestSha256;
// A transport-only primitive, one request, no redirect handling, no retry,
// no persistent connection and no implicit body decompression. A non-200
// outcome does not need a body. Preserve entity bytes, not TCP/TLS framing.
function readEntityOnce(frame,key,requestImpl,marketplace){
 return new Promise((resolve,reject)=>{
  let req,res,timer,done=false;
  const finish=(error,value)=>{
   if(done)return;done=true;clearTimeout(timer);
   if(error){res?.destroy();req?.destroy();reject(Error(error));}
   else resolve(value);
  };
  timer=setTimeout(()=>finish("FIDS_REQUEST_DEADLINE"),frame.timeoutMs);
  try{
   const to=marketplaceRequest(marketplace,frame.url,key);
   req=requestImpl(to.url,{method:"GET",agent:false,headers:{...to.headers,"accept":"application/json","accept-encoding":"identity"}},response=>{
    res=response;
    const httpStatus=res.statusCode;
    if(!integer(httpStatus)||httpStatus<100||httpStatus>599){finish("FIDS_HTTP_STATUS_UNKNOWN");return;}
    if(httpStatus!==200){finish(null,{httpStatus,body:null});res.destroy();return;}
    const coding=res.headers?.["content-encoding"];
    if(coding!==undefined&&String(coding).toLowerCase()!=="identity"){finish(null,{httpStatus,body:null,bodyFailure:"CONTENT_ENCODING_UNSUPPORTED"});res.destroy();return;}
    let size=0;const chunks=[];
    res.on("data",chunk=>{
     if(done)return;
     const b=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);
     size+=b.length;
     if(size>frame.maxBodyBytes){finish(null,{httpStatus,body:null,bodyFailure:"BODY_TOO_LARGE"});res.destroy();return;}
     chunks.push(b);
    });
    res.once("end",()=>finish(null,{httpStatus,body:Buffer.concat(chunks,size)}));
    res.once("aborted",()=>finish("FIDS_RESPONSE_ABORTED"));
    res.once("error",()=>finish("FIDS_RESPONSE_FAILED"));
   });
   req.once("error",()=>finish("FIDS_REQUEST_FAILED"));req.end();
  }catch{finish("FIDS_REQUEST_FAILED");}
 });
}
// Actual protected claim adapter must confirm the exact request hash,
// one-use physical attempt and authoritative fresh DB clock. The credential
// is injected by the authorized runtime, never stored or logged here.
export function createFidsTransport({frame,credential,claimDispatchOnce,requestImpl=httpsRequest,now=Date.now,marketplace="rapidapi"}){
 if(!frames.has(frame)||typeof credential!=="string"||!credential||/[\r\n]/.test(credential)||typeof claimDispatchOnce!=="function"||typeof requestImpl!=="function"||typeof now!=="function"||!Object.hasOwn(MARKETPLACES,marketplace))throw Error("INVALID_FIDS_TRANSPORT");
 const issued=new Set();
 return async claim=>{
  if(!object(claim)||claim.status!=="RESERVED_COMMITTED"||claim.opportunityId!==frame.opportunityId||claim.requestSha256!==frame.sha256||typeof claim.attemptId!=="string"||!claim.attemptId)throw Error("FIDS_CLAIM_SCOPE_MISMATCH");
  if(issued.has(claim.attemptId))return {...claim,status:"HOLD_NO_REPLAY"};
  // Even if the first acknowledgement was lost, never invoke it twice here.
  issued.add(claim.attemptId);
  const ack=await claimDispatchOnce(claim);
  if(!match(ack,claim))throw Error("FIDS_DISPATCH_ACK_SCOPE_MISMATCH");
  if(refused.has(ack.status))return {...claim,status:ack.status};
  if(ack.status!=="DISPATCH_COMMITTED"||!clock(ack.databaseNowMs)||ack.databaseNowMs<frame.dispatchStartMs||ack.databaseNowMs>=frame.dispatchEndMs)throw Error("FIDS_DISPATCH_ACK_UNVERIFIED");
  const current=now();
  if(!clock(current)||current<frame.dispatchStartMs||current>=frame.dispatchEndMs)return {...claim,status:"OUTSIDE_ORIGINAL_WINDOW"};
  return {...claim,...await readEntityOnce(frame,credential,requestImpl,marketplace)};
 };
}
function canonicalNumber(x){
 const m=typeof x==="string"?x.trim().match(/^([A-Z0-9]{2})[ \t]*([0-9]{1,4})$/i):null;
 return m?m[1].toUpperCase()+(m[2].replace(/^0+/,"")||"0"):null;
}
const positiveOperator=row=>row?.codeshareStatus==="IsOperator"||row?.codeshareStatus===1;
const absentId=x=>x===undefined||x===null||(typeof x==="string"&&!x.trim());
function conditionalRoute(row,origin){
 const dep=row?.departure?.airport?.icao,dest=row?.arrival?.airport?.icao;
 const normalize=x=>typeof x==="string"&&/^[A-Z]{4}$/.test(x.trim().toUpperCase())?x.trim().toUpperCase():null;
 const fromRequest=dep===undefined||dep===null||dep==="";
 const actualOrigin=fromRequest?origin:normalize(dep),destination=normalize(dest),flight=canonicalNumber(row?.number);
 if(!/^[A-Z]{4}$/.test(origin)||actualOrigin!==origin||!destination||destination===origin||!flight)return null;
 return {key:JSON.stringify([flight,origin,destination]),fromRequest};
}
const cancelledStatus=x=>typeof x==="string"&&/^cancell?ed( ?uncertain)?$/i.test(x.trim());
// f.8 section 4.3: diverted and cancellation-uncertain are states of their own.
// They are recorded beside the outcome and never change it.
export const reportedState=status=>{const s=typeof status==="string"?status.trim().toLowerCase().replace(/ /g,""):"";
 return s==="diverted"?"PROVIDER_REPORTS_DIVERTED":s==="canceleduncertain"||s==="cancelleduncertain"?"PROVIDER_REPORTS_CANCELLATION_UNCERTAIN":null};
// Second-grade evidence beside the outcome (Amendment E tier C): what the
// provider's departure estimate said at assessment, against the schedule the
// record was made from. One word; never the label, never a time or a number.
export function providerEstimate(row,baselineMs){
 const revised=explicitUtc(row?.departure?.revisedTime?.utc);
 if(revised===null||!Number.isFinite(baselineMs))return "PROVIDER_ESTIMATE_ABSENT";
 const left=/^(departed|enroute|approaching|arrived|diverted)$/i.test(String(row?.status??"").replace(/ /g,""));
 return "PROVIDER_"+(left?"DEPARTED":"PENDING")+(revised-baselineMs>=900000?"_LATE":"_NOT_LATE");
}
const knownOutOfScope=row=>row?.isCargo===true||row?.isPrivate===true||row?.isGeneralAviation===true||row?.isCharter===true;
function readFidsDepartures(body,frame,receipt,members){
 body=copyBoundedSourceBytes(body,frames.has(frame)?frame.maxBodyBytes:0);
 if(!frames.has(frame)||!body||!object(receipt)||receipt.requestSha256!==frame.sha256||receipt.bodySha256!==hash(body)||receipt.opportunityId!==frame.opportunityId||receipt.manifestSha256!==frame.manifestSha256||!clock(receipt.availableMs)||!clock(receipt.expiryMs)||!clock(receipt.observedMs)||receipt.availableMs>receipt.observedMs||receipt.observedMs>=receipt.expiryMs||!Array.isArray(members))throw Error("UNVERIFIED_FIDS_ORIGINAL");
 if(frame.direction==="Arrival")throw Error("DEPARTURE_COMPILER_SCOPE_REQUIRED");
 return readFidsEntity(body,frame).departures;
}
// Departures scheduled on this verified board in the 60 minutes around one
// flight, moved inside the requested window at its edges so it is always a full
// hour. Cancelled, cargo, private, general-aviation, charter and marked
// codeshare rows are not counted; an unmarked row sharing a minute and a
// destination with another is the same aircraft. Null if the window is under an
// hour or does not hold the flight.
export function departuresInHourAround(body,frame,receipt,scheduledMs,{fromMs,toMs}){
 const rows=readFidsDepartures(body,frame,receipt,[]);
 if(!clock(scheduledMs)||!clock(fromMs)||!clock(toMs)||toMs-fromMs<3600000||scheduledMs<fromMs||scheduledMs>=toMs)return null;
 const from=Math.min(Math.max(scheduledMs-1800000,fromMs),toMs-3600000),to=from+3600000;
 const operated=new Map(),unmarked=new Set();
 for(const row of rows){
  if(!object(row)||knownOutOfScope(row)||cancelledStatus(row.status)||row.codeshareStatus==="IsCodeshared"||row.codeshareStatus===2)continue;
  const at=explicitUtc(row.departure?.scheduledTime?.utc);
  if(at===null||at<from||at>=to)continue;
  const key=JSON.stringify([at,row.arrival?.airport?.icao??null]);
  if(positiveOperator(row))operated.set(key,(operated.get(key)??0)+1);else unmarked.add(key);
 }
 let count=0;
 for(const n of operated.values())count+=n;
 for(const key of unmarked)if(!operated.has(key))count++;
 return count;
}
// The board's rows and the one that is this flight, or null when the response
// does not show it exactly once. Read-only; used for extra record inputs.
export function departureBoardFor(body,frame,receipt,{scheduledMs,destinationIcao,flightNumber}){
 const rows=readFidsDepartures(body,frame,receipt,[]).filter(object);
 const own=rows.filter(r=>explicitUtc(r.departure?.scheduledTime?.utc)===scheduledMs&&r.arrival?.airport?.icao===destinationIcao&&canonicalNumber(r.number)===flightNumber&&r.codeshareStatus!=="IsCodeshared"&&r.codeshareStatus!==2);
 return own.length===1?{rows,self:own[0]}:null;
}
const serviceKey=m=>JSON.stringify([m?.flightNumber,m?.originIcao,m?.destinationIcao]);
function positiveServices(rows,origin){
 const index=new Map();
 for(const row of rows){
  if(!positiveOperator(row))continue;
  const route=conditionalRoute(row,origin);if(!route)continue;
  const peers=index.get(route.key)??[];peers.push({row,route});index.set(route.key,peers);
 }
 return index;
}
function countsBy(rows,key){
 const out=new Map();
 for(const row of rows){const k=key(row);out.set(k,(out.get(k)??0)+1);}
 return out;
}
// Draft only; provider-native ID is not independent physical identity.
// Invalid/ambiguous peers have their own dispositions. ID-less matching uses
// a separately reviewed full route and original time, never flight number
// alone or another source. No copied source values in Packet B.
export function draftFidsMembers(body,frame,receipt,members){
 const rows=readFidsDepartures(body,frame,receipt,members);
 const index=new Map(),nativeClaims=new Map(),memberClaims=new Map(),serviceIndex=positiveServices(rows,frame.airportIcao),serviceClaims=new Map();
 for(const row of rows){
  const id=row?.id;if(typeof id==="string"&&!absentId(id)){const peers=index.get(id)??[];peers.push(row);index.set(id,peers);}
 }
 for(const m of members)if(typeof m?.memberKey==="string")memberClaims.set(m.memberKey,(memberClaims.get(m.memberKey)??0)+1);
 // Count physical identity claims only from members admissible for this
 // exact original/cutoff. Duplicate member keys still hold all copies.
 const scopes=members.map(m=>{
  if(!object(m)||typeof m.memberKey!=="string"||!m.memberKey||memberClaims.get(m.memberKey)!==1||m.identityReviewed!==true||m.rightsReviewed!==true||!clock(m.cutoffMs)||receipt.observedMs>=m.cutoffMs||m.originIcao!==frame.airportIcao||!airport.test(m.destinationIcao??"")||!clock(m.originalSelectedDepartureMs))return "HOLD_MEMBER_SCOPE_OR_AS_OF";
  if(absentId(m.providerRecordKey)){
   if(m.conditionalScopeReviewed!==true)return "CONDITIONAL_IDENTITY_REVIEW_REQUIRED";
   const key=serviceKey(m);serviceClaims.set(key,(serviceClaims.get(key)??0)+1);
  }else{
   if(typeof m.providerRecordKey!=="string")return "HOLD_NATIVE_ID_AMBIGUOUS";
   nativeClaims.set(m.providerRecordKey,(nativeClaims.get(m.providerRecordKey)??0)+1);
  }
  return null;
 });
 return members.map((m,i)=>{
  const hold=reason=>({memberKey:typeof m?.memberKey==="string"?m.memberKey:null,status:reason});
  if(scopes[i]!==null)return hold(scopes[i]);
  let row,conditional=false,originFromRequest=false;
  if(absentId(m.providerRecordKey)){
   const key=serviceKey(m),rows=serviceIndex.get(key)??[];
   if(rows.length!==1||serviceClaims.get(key)!==1)return hold("HOLD_CONDITIONAL_SERVICE_AMBIGUOUS");
   ({row}=rows[0]);originFromRequest=rows[0].route.fromRequest;
   if(!absentId(row.id))return hold("HOLD_CONDITIONAL_NATIVE_CONFLICT");
   if(knownOutOfScope(row))return hold("HOLD_CONDITIONAL_SCOPE_CONTRADICTION");
   if(explicitUtc(row.departure?.scheduledTime?.utc)!==m.originalSelectedDepartureMs)return hold("HOLD_ORIGINAL_IDENTITY_DRIFT");
   conditional=true;
  }else{
   const rows=index.get(m.providerRecordKey)??[];
   if(rows.length!==1||nativeClaims.get(m.providerRecordKey)!==1)return hold("HOLD_NATIVE_ID_AMBIGUOUS");
   row=rows[0];
   if(!positiveOperator(row))return hold("HOLD_NOT_POSITIVE_OPERATOR");
   if(knownOutOfScope(row))return hold("HOLD_NATIVE_SCOPE_CONTRADICTION");
   const n=canonicalNumber(row.number);
   if(n===null||n!==m.flightNumber||row.departure?.airport?.icao!==m.originIcao||row.arrival?.airport?.icao!==m.destinationIcao||explicitUtc(row.departure?.scheduledTime?.utc)!==m.originalSelectedDepartureMs)return hold("HOLD_ORIGINAL_IDENTITY_DRIFT");
  }
  const value={origin_icao:m.originIcao,destination_icao:m.destinationIcao,operating_carrier:typeof row.airline?.icao==="string"&&/^[A-Z0-9]{3}$/.test(row.airline.icao)?row.airline.icao:null,scheduled_arrival_utc:explicitUtc(row.arrival?.scheduledTime?.utc),provider_revised_departure_utc:explicitUtc(row.departure?.revisedTime?.utc),reported_pre_departure_status:typeof row.status==="string"&&row.status.trim()?row.status:null};
  const temporaryFields=Object.fromEntries(Object.entries(value).map(([k,v])=>[k,v===null?{state:"missing"}:{state:"observed",value:v,availableMs:receipt.availableMs}]));
  return {memberKey:m.memberKey,status:conditional?"MATCHED_CONDITIONAL_TEMPORARY_FIELD_DRAFT":"MATCHED_TEMPORARY_FIELD_DRAFT",temporaryFields,identityKind:conditional?"conditional_idless":"native_record",originFromRequest,physicalGateOutVerified:false};
 });
}


// Actual provider-shaped conditional schedule draft. One original can serve
// many independently reviewed T6 associations; no paid call or database
// mutation. The protected adapter must authenticate the prior PRE association,
// source receipt, independently reviewed latest-as-of baseline and fixed scope.
// A draft is not independent approval, release rights or a qualified bundle.
export function draftConditionalPostMembers(body,frame,receipt,members){
 const rows=readFidsDepartures(body,frame,receipt,members);
 if(frame.direction!=="Departure"||frame.filters.withLeg!==true||frame.filters.withCancelled!==true||frame.filters.withCodeshared!==true||frame.filters.withCargo!==false||frame.filters.withPrivate!==false||frame.filters.withLocation!==false||!sha.test(receipt.originalSha256??"")||receipt.availableMs<frame.dispatchStartMs)throw Error("CONDITIONAL_POST_FRAME_OR_ORIGINAL_SCOPE");
 const index=positiveServices(rows,frame.airportIcao),serviceClaims=new Map(),packetClaims=countsBy(members,m=>m?.packetId);
 // An unrelated foreign-frame or expired association is not a competing
 // eligible service claim. Preserve genuine same-scope ambiguity and all
 // duplicate packet-ID refusals, rather than first-wins selection.
 const scopes=members.map(m=>{
  if(!object(m)||typeof m.packetId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(m.packetId)||packetClaims.get(m.packetId)!==1||
     m.horizon!=="T-6h"||m.identityReviewed!==true||m.rightsReviewed!==true||m.conditionalScopeReviewed!==true||m.latestAsOfReviewed!==true||
     m.manifestSha256!==frame.manifestSha256||m.postFrameSha256!==frame.sha256||m.originIcao!==frame.airportIcao||
     !absentId(m.providerRecordKey)||typeof m.preOpportunityId!=="string"||!m.preOpportunityId||m.preOpportunityId===receipt.opportunityId||!sha.test(m.preOriginalSha256??"")||m.preOriginalSha256===receipt.originalSha256||
     ![m.firstScheduledDepartureMs,m.asOfScheduledDepartureMs,m.preAvailableMs,m.preVerifiedMs,m.associationExpiryMs].every(clock))return "HOLD_POST_MEMBER_SCOPE";
  const T=m.firstScheduledDepartureMs,C=T-21600000,W=T+7200000;
  if(!clock(C)||!clock(W)||m.preAvailableMs>m.preVerifiedMs||m.preVerifiedMs>=C||m.asOfScheduledDepartureMs!==T&&m.frozenReferenceReviewed!==true||
     frame.dispatchStartMs<T||receipt.availableMs<=C||receipt.availableMs>W||receipt.observedMs>=m.associationExpiryMs)return "HOLD_POST_CLOCK_OR_CUSTODY";
  if(receipt.observedMs<W)return "POST_ASSESSMENT_NOT_DUE";
  const key=serviceKey(m);serviceClaims.set(key,(serviceClaims.get(key)??0)+1);
  return null;
 });
 return members.map((m,i)=>{
  const hold=status=>({packetId:typeof m?.packetId==="string"?m.packetId:null,status,physicalGateOutVerified:false});
  if(scopes[i]!==null)return hold(scopes[i]);
  const key=serviceKey(m),matched=index.get(key)??[];
  if(matched.length===0)return hold("NO_POST_MEMBER");
  if(matched.length!==1||serviceClaims.get(key)!==1)return hold("HOLD_POST_MEMBER_AMBIGUOUS");
  const row=matched[0].row,state=reportedState(row.status),also=state?{reportedState:state}:{};
  if(!absentId(row.id)||knownOutOfScope(row))return hold("HOLD_POST_IDENTITY_OR_SCOPE");
  // Amendment E: cancellation is a separate outcome. A cancelled service
  // keeps its old scheduled time, so it must never become "not revised".
  if(cancelledStatus(row.status))return {...hold("CANCELLATION_SEPARATE_OUTCOME"),...also};
  // The comparator is scheduledTime, NEVER revisedTime, runwayTime or
  // physical gate-out.
  const scheduled=explicitUtc(row.departure?.scheduledTime?.utc),estimateState=providerEstimate(row,m.asOfScheduledDepartureMs);
  if(scheduled===null)return {...hold("UNKNOWN_POST_SCHEDULE"),estimateState};
  const delta=scheduled-m.asOfScheduledDepartureMs;
  if(!integer(delta))return {...hold("UNKNOWN_POST_SCHEDULE"),estimateState};
  return {...also,estimateState,packetId:m.packetId,status:"OBSERVED_CONDITIONAL_TARGET_DRAFT",
   outcomeDraft:{packetId:m.packetId,targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:Math.abs(delta)>=900000?1:0},
   // Exact signed difference is temporary reviewer evidence, NOT durable.
   privateDeltaMs:delta,physicalGateOutVerified:false};
 });
}

// Single strict entity reader for source custody and scientific drafts.
// A missing requested list is not an empty census. An optional opposite
// list is not an authority for another physical request.
function readFidsEntity(body,frame){
 if(!frames.has(frame)||!Buffer.isBuffer(body)||!body.length||body.length>frame.maxBodyBytes)throw Error("INVALID_FIDS_ENTITY");
 let raw;try{raw=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(body));}catch{throw Error("INVALID_FIDS_ENTITY")}
 if(!object(raw)||!Array.isArray(raw.departures)||(frame.direction==="Both"&&!Array.isArray(raw.arrivals))||raw.departures.length>frame.maxRows||(Array.isArray(raw.arrivals)&&raw.arrivals.length>frame.maxRows))throw Error("INVALID_FIDS_POPULATION");
 return raw;
}
const isoOrNull=t=>t===null?null:new Date(t).toISOString();
const normalizedIcao=v=>typeof v==="string"&&/^[A-Z]{4}$/.test(v.trim().toUpperCase())?v.trim().toUpperCase():null;
const field=v=>typeof v==="string"&&v.trim()?v:null;
const stableJson=x=>Array.isArray(x)?x.map(stableJson):object(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stableJson(x[k])])):x;
// Existing supplementary JSONB-stable checksum (not a provider signature).
export function fidsEnvelopeDigest(value){
 const v={...value};delete v.canonicalEnvelopeSha256;delete v.canonicalEnvelopeHashSchema;
 return hash(JSON.stringify(stableJson(JSON.parse(JSON.stringify(v)))));
}
function scopeClass(r){
 if(r.isCargo===true||r.isPrivate===true||r.isGeneralAviation===true)return "auxiliary";
 if(r.isCharter===true)return "unknown";
 return r.isCargo===false&&r.isPrivate===false&&r.isCharter===false?"confirmed_core":"unknown";
}
// Draft exact source envelope + normalized appearance rows. The database
// adapter authenticates the reviewed geometry, role, original reservation,
// bytes, and clocks. This function confers no scientific approval.
export function compileFidsSource(body,binding,originalId,retrievalMs){
 if(binding.kind!=="SOURCE")throw Error("SOURCE_CUSTODY_FRAME");
 return compileFidsEntity(body,binding,originalId,retrievalMs,false);
}
export function compileFidsPost(body,binding,originalId,retrievalMs){
 if(binding.kind!=="POST"||!sha.test(binding.token??"")||binding.postCustody?.conditionalService!==undefined)throw Error("POST_CUSTODY_FRAME");
 return compileFidsEntity(body,binding,originalId,retrievalMs,true);
}
function compileFidsEntity(body,binding,originalId,retrievalMs,post){
 const p=binding,frame=p.frame,m=post?p.postCustody:p.sourceCustody;
 // The hash, parsed rows and retained base64 must all describe one entity.
 body=copyBoundedSourceBytes(body,4194304);
 if(!body||!m||frame.direction!=="Departure"||!clock(retrievalMs)||!clock(p.from)||!clock(p.to)||p.from>=p.to||typeof originalId!=="string"||!/^[-a-f0-9]{36}$/.test(originalId)||body.length>4194304)throw Error("SOURCE_CUSTODY_FRAME");
 const raw=readFidsEntity(body,frame),departures=raw.departures,arrivals=Array.isArray(raw.arrivals)?raw.arrivals:[];
 if(departures.length+arrivals.length>10000)throw Error("SOURCE_MEMBER_BOUND");
 const originalSha256=hash(body);
 const envelope={airport:frame.airportIcao,fromLocal:frame.fromLocal,toLocal:frame.toLocal,ianaTimezone:p.airportIanaTimezone,
  fidsRequestContract:{schema:"v39.fids-request-frame.application-intent.v1",originalHttpBytesPreserved:false,sourceTransportRequestReceiptVerified:false,
   endpointKind:"airport_local_fids",airportIcao:frame.airportIcao,fromLocal:frame.fromLocal,toLocal:frame.toLocal,direction:"Departure",...frame.filters,
   providerApiVersion:m.providerApiVersion,fidsProtocolVersion:m.fidsProtocolVersion,openapiSha256:p.providerContractSha256,
   ...(m.conditionalService?{phase5ConditionalService:m.conditionalService}:{}),...(post?{phase5PostReservationSha256:p.token}:{})},
  ...(post?{phase5PostReservationSha256:p.token,phase5PostPurpose:"FUTURE_POST_SOURCE_OBSERVATION_NOT_AN_ACTUAL_PHYSICAL_LABEL"}:{}),
  phase5PopulationIdentityVersion:"P5_CANONICAL_SHA256_V1",g5aProtocol:null,payloadRepresentation:"RECONSTRUCTED_RESPONSE_JSON_NOT_VERBATIM_HTTP_BYTES",
  originalDecodedEntityBodyPreserved:true,originalHttpWireBytesPreserved:false,
  originalDecodedEntityBodyEvidence:{schema:"v39.fids-fetch-decoded-source-body.v1",representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",bodySha256:originalSha256,bodyLengthBytes:body.length,bodyBase64:body.toString("base64")},
  departures,arrivals,fetchedAtUtc:new Date(retrievalMs).toISOString()};
 envelope.canonicalEnvelopeHashSchema="v39.fids-envelope-canonical-sha256.v1";envelope.canonicalEnvelopeSha256=fidsEnvelopeDigest(envelope);
 const responseHash=hash(JSON.stringify(envelope)),serviceIndex=positiveServices(departures,frame.airportIcao),rows=[];
 const all=[...departures.map((r,i)=>({r,i,d:"departure"})),...arrivals.map((r,i)=>({r,i,d:"arrival"}))];
 for(const {r,i,d} of all){
  if(!object(r))continue;
  const selected=explicitUtc(r[d]?.scheduledTime?.utc);
  if(selected===null||selected<p.from||selected>=p.to||r.isCargo===true||r.isPrivate===true||r.isGeneralAviation===true)continue;
  const number=canonicalNumber(r.number),dep=normalizedIcao(r.departure?.airport?.icao),dest=normalizedIcao(r.arrival?.airport?.icao);
  const fromRequest=d==="departure"&&(r.departure?.airport?.icao===undefined||r.departure?.airport?.icao===null||r.departure?.airport?.icao==="");
  const origin=dep??(fromRequest?frame.airportIcao:null),schedule=explicitUtc(r.departure?.scheduledTime?.utc);
  let scope=scopeClass(r);
  const providerKey=typeof r.id==="string"&&r.id.trim()?r.id.trim():"fidsrec:"+hash(JSON.stringify({direction:d,index:i,number:r.number??null,departure:r.departure??null,arrival:r.arrival??null})).slice(0,24);
  const role=d==="departure"?"requested_airport_primary":"opposite_movement_context";
  let canonical=null,status="ambiguous_distinct_leg";
  const route=d==="departure"?conditionalRoute(r,frame.airportIcao):null;
  const operator=positiveOperator(r),marketing=r.codeshareStatus==="IsCodeshared"||r.codeshareStatus===2;
  if(number&&origin&&dest&&schedule!==null){
   // Only this identity can be verified and labelled when there is no leg
   // ID, so it is used even if the provider starts marking such flights as
   // not private and not charter. Its records keep the "unknown" scope.
   if(m.conditionalService&&route&&operator&&absentId(r.id)&&!knownOutOfScope(r)){
    scope="unknown";
    const [flight,o,destIcao]=JSON.parse(route.key);
    if((serviceIndex.get(route.key)??[]).length===1){
     canonical="leg:g5a:"+hash(JSON.stringify({protocol:"G5A_CONDITIONAL_IDLESS_OPERATOR_V2",frozenStudyStartUtc:m.conditionalService.cohortStartUtc,carrier:flight.slice(0,2),flightNumber:flight.slice(2),origin:o,destination:destIcao}));
     status="g5a_conditional_operator_composite_no_native_id";
    }else status="g5a_composite_duplicate_ambiguous";
   }else if(d==="departure"&&operator&&dep===frame.airportIcao){
    const date=new Intl.DateTimeFormat("en-CA",{timeZone:p.airportIanaTimezone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(schedule);
    const part=k=>date.find(x=>x.type===k).value;
    const localDate=part("year")+"-"+part("month")+"-"+part("day");
    canonical="leg:p5v1:"+hash([number,origin,dest,localDate,isoOrNull(schedule)].join("|"));
    status="confirmed_operating_leg";
   }else status=marketing?"resolved_marketing":!operator?"ambiguous_codeshare":fromRequest?"context_departure_origin_unverified":"foreign_departure_origin_unverified";
  }
  const provisional="provisional:"+hash(JSON.stringify({originalId,responseHash,d,i,providerKey}));
  rows.push({population_role:role,flight_number:number??field(r.number),carrier_iata:number?number.slice(0,2):null,carrier_icao:field(r.airline?.icao),call_sign:field(r.callSign),
   dep_airport_icao:origin,dep_airport_iata:field(r.departure?.airport?.iata),arr_airport_icao:dest,arr_airport_iata:field(r.arrival?.airport?.iata),
   dep_scheduled_utc:isoOrNull(schedule),arr_scheduled_utc:isoOrNull(explicitUtc(r.arrival?.scheduledTime?.utc)),provider_record_key:providerKey,
   scope_classification:scope,codeshare_resolution_status:status,canonical_flight_instance_id:canonical,analytic_identity_id:canonical??provisional});
 }
 const identities=countsBy(rows,r=>r.population_role+"|"+r.analytic_identity_id),keys=countsBy(rows,r=>r.provider_record_key);
 for(const [i,r] of rows.entries()){
  const identityRepeated=identities.get(r.population_role+"|"+r.analytic_identity_id)>1,keyRepeated=keys.get(r.provider_record_key)>1;
  if(!identityRepeated&&!keyRepeated)continue;
  const appearance=hash(JSON.stringify({protocol:"P5_ONE_ORIGINAL_AMBIGUOUS_IDENTITY_V1",populationQueryId:originalId,responseHash,index:i,originalIdentity:r.analytic_identity_id}));
  if(identityRepeated||keyRepeated&&r.canonical_flight_instance_id!==null){r.canonical_flight_instance_id=null;r.analytic_identity_id="provisional:"+appearance;r.codeshare_resolution_status=identityRepeated?"phase5_duplicate_identity_ambiguous":"phase5_duplicate_provider_record_ambiguous";}
  if(keyRepeated)r.provider_record_key="fidsrec:p5amb:"+appearance;
 }
 return {envelope,responseHash,originalSha256,rows};
}
