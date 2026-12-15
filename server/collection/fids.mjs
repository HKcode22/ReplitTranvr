// UV022 bounded FIDS request and exact entity parsing. No autonomous paid
// dispatch, production key loading, new study authority or permanent field rights.
import {createHash} from "node:crypto";
import {request as httpsRequest} from "node:https";
const HOST="aerodatabox.p.rapidapi.com";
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
 if(!Buffer.isBuffer(bytes)||!sha.test(expectedSha256??"")||hash(bytes)!==expectedSha256)throw Error("FIDS_FRAME_PIN_MISMATCH");
 const x=JSON.parse(bytes.toString("utf8"));
 const keys=["opportunityId","manifestSha256","contractSha256","airportIcao","fromLocal","toLocal","direction","filters","dispatchStartMs","dispatchEndMs","timeoutMs","maxBodyBytes","maxRows"];
 if(!exact(x,keys)||typeof x.opportunityId!=="string"||!x.opportunityId||!sha.test(x.manifestSha256??"")||!sha.test(x.contractSha256??"")||!airport.test(x.airportIcao??"")||
  !localMinute(x.fromLocal)||!localMinute(x.toLocal)||x.fromLocal>=x.toLocal||
  !["Departure","Arrival","Both"].includes(x.direction)||!exact(x.filters,flags)||!flags.every(k=>typeof x.filters[k]==="boolean")||
  !clock(x.dispatchStartMs)||!clock(x.dispatchEndMs)||x.dispatchStartMs>=x.dispatchEndMs||
  !positive(x.timeoutMs)||x.timeoutMs>2147483647||!positive(x.maxBodyBytes)||!positive(x.maxRows))throw Error("INVALID_FIDS_FRAME");
 const params=new URLSearchParams({direction:x.direction});
 for(const k of flags)params.set(k,String(x.filters[k]));
 const url="https://"+HOST+"/flights/airports/icao/"+[x.airportIcao,x.fromLocal,x.toLocal].map(encodeURIComponent).join("/")+"?"+params;
 const f=Object.freeze({...x,filters:Object.freeze({...x.filters}),sha256:expectedSha256,url});
 frames.add(f);return f;
}
const refused=new Set(["HOLD_SCOPE_OR_STOP","HOLD_OVERDUE_RETENTION","HOLD_NO_REPLAY","OUTSIDE_ORIGINAL_WINDOW","HOLD_BUDGET","HOLD_POST_SCOPE"]);
const match=(a,b)=>a?.opportunityId===b.opportunityId&&a?.attemptId===b.attemptId&&a?.requestSha256===b.requestSha256;
// A transport-only primitive, one request, no redirect handling, no retry,
// no persistent connection and no implicit body decompression. A non-200
// outcome does not need a body. Preserve entity bytes, not TCP/TLS framing.
function readEntityOnce(frame,key,requestImpl){
 return new Promise((resolve,reject)=>{
  let req,res,timer,done=false;
  const finish=(error,value)=>{
   if(done)return;done=true;clearTimeout(timer);
   if(error){res?.destroy();req?.destroy();reject(Error(error));}
   else resolve(value);
  };
  timer=setTimeout(()=>finish("FIDS_REQUEST_DEADLINE"),frame.timeoutMs);
  try{
   req=requestImpl(frame.url,{method:"GET",agent:false,headers:{"x-rapidapi-host":HOST,"x-rapidapi-key":key,"accept":"application/json","accept-encoding":"identity"}},response=>{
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
export function createFidsTransport({frame,credential,claimDispatchOnce,requestImpl=httpsRequest,now=Date.now}){
 if(!frames.has(frame)||typeof credential!=="string"||!credential||/[\r\n]/.test(credential)||typeof claimDispatchOnce!=="function"||typeof requestImpl!=="function"||typeof now!=="function")throw Error("INVALID_FIDS_TRANSPORT");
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
  return {...claim,...await readEntityOnce(frame,credential,requestImpl)};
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
const knownOutOfScope=row=>row?.isCargo===true||row?.isPrivate===true||row?.isGeneralAviation===true||row?.isCharter===true;
function readFidsDepartures(body,frame,receipt,members){
 if(!frames.has(frame)||!Buffer.isBuffer(body)||!body.length||body.length>frame.maxBodyBytes||!object(receipt)||receipt.requestSha256!==frame.sha256||receipt.bodySha256!==hash(body)||receipt.opportunityId!==frame.opportunityId||receipt.manifestSha256!==frame.manifestSha256||!clock(receipt.availableMs)||!clock(receipt.expiryMs)||!clock(receipt.observedMs)||receipt.availableMs>receipt.observedMs||receipt.observedMs>=receipt.expiryMs||!Array.isArray(members))throw Error("UNVERIFIED_FIDS_ORIGINAL");
 if(frame.direction==="Arrival")throw Error("DEPARTURE_COMPILER_SCOPE_REQUIRED");
 let raw;try{raw=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(body));}catch{throw Error("INVALID_FIDS_ENTITY")}
 if(!object(raw)||!Array.isArray(raw.departures)||(frame.direction==="Both"&&!Array.isArray(raw.arrivals))||raw.departures.length>frame.maxRows||(Array.isArray(raw.arrivals)&&raw.arrivals.length>frame.maxRows))throw Error("INVALID_FIDS_POPULATION");
 return raw.departures;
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
 for(const m of members){
  if(typeof m?.providerRecordKey==="string"&&!absentId(m.providerRecordKey))nativeClaims.set(m.providerRecordKey,(nativeClaims.get(m.providerRecordKey)??0)+1);
  if(absentId(m?.providerRecordKey)){const key=serviceKey(m);serviceClaims.set(key,(serviceClaims.get(key)??0)+1);}
  if(typeof m?.memberKey==="string")memberClaims.set(m.memberKey,(memberClaims.get(m.memberKey)??0)+1);
 }
 return members.map(m=>{
  const hold=reason=>({memberKey:typeof m?.memberKey==="string"?m.memberKey:null,status:reason});
  if(!object(m)||typeof m.memberKey!=="string"||!m.memberKey||memberClaims.get(m.memberKey)!==1||m.identityReviewed!==true||m.rightsReviewed!==true||!clock(m.cutoffMs)||receipt.observedMs>=m.cutoffMs||m.originIcao!==frame.airportIcao||!airport.test(m.destinationIcao??"")||!clock(m.originalSelectedDepartureMs))return hold("HOLD_MEMBER_SCOPE_OR_AS_OF");
  let row,conditional=false,originFromRequest=false;
  if(absentId(m.providerRecordKey)){
   if(m.conditionalScopeReviewed!==true)return hold("CONDITIONAL_IDENTITY_REVIEW_REQUIRED");
   const key=serviceKey(m),rows=serviceIndex.get(key)??[];
   if(rows.length!==1||serviceClaims.get(key)!==1)return hold("HOLD_CONDITIONAL_SERVICE_AMBIGUOUS");
   ({row}=rows[0]);originFromRequest=rows[0].route.fromRequest;
   if(!absentId(row.id))return hold("HOLD_CONDITIONAL_NATIVE_CONFLICT");
   if(knownOutOfScope(row))return hold("HOLD_CONDITIONAL_SCOPE_CONTRADICTION");
   if(explicitUtc(row.departure?.scheduledTime?.utc)!==m.originalSelectedDepartureMs)return hold("HOLD_ORIGINAL_IDENTITY_DRIFT");
   conditional=true;
  }else{
   if(typeof m.providerRecordKey!=="string")return hold("HOLD_NATIVE_ID_AMBIGUOUS");
   const rows=index.get(m.providerRecordKey)??[];
   if(rows.length!==1||nativeClaims.get(m.providerRecordKey)!==1)return hold("HOLD_NATIVE_ID_AMBIGUOUS");
   row=rows[0];
   if(!positiveOperator(row))return hold("HOLD_NOT_POSITIVE_OPERATOR");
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
 const index=positiveServices(rows,frame.airportIcao),serviceClaims=countsBy(members,serviceKey),packetClaims=countsBy(members,m=>m?.packetId);
 return members.map(m=>{
  const hold=status=>({packetId:typeof m?.packetId==="string"?m.packetId:null,status,physicalGateOutVerified:false});
  if(!object(m)||typeof m.packetId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(m.packetId)||packetClaims.get(m.packetId)!==1||
     m.horizon!=="T-6h"||m.identityReviewed!==true||m.rightsReviewed!==true||m.conditionalScopeReviewed!==true||m.latestAsOfReviewed!==true||
     m.manifestSha256!==frame.manifestSha256||m.postFrameSha256!==frame.sha256||m.originIcao!==frame.airportIcao||
     !absentId(m.providerRecordKey)||typeof m.preOpportunityId!=="string"||!m.preOpportunityId||m.preOpportunityId===receipt.opportunityId||!sha.test(m.preOriginalSha256??"")||m.preOriginalSha256===receipt.originalSha256||
     ![m.firstScheduledDepartureMs,m.asOfScheduledDepartureMs,m.preAvailableMs,m.preVerifiedMs,m.associationExpiryMs].every(clock))return hold("HOLD_POST_MEMBER_SCOPE");
  const T=m.firstScheduledDepartureMs,C=T-21600000,W=T+7200000;
  if(!clock(C)||!clock(W)||m.preAvailableMs>m.preVerifiedMs||m.preVerifiedMs>C||m.asOfScheduledDepartureMs!==T&&m.frozenReferenceReviewed!==true||
     frame.dispatchStartMs<T||receipt.availableMs<=C||receipt.availableMs>W||receipt.observedMs>=m.associationExpiryMs)return hold("HOLD_POST_CLOCK_OR_CUSTODY");
  if(receipt.observedMs<W)return hold("POST_ASSESSMENT_NOT_DUE");
  const key=serviceKey(m),matched=index.get(key)??[];
  if(matched.length===0)return hold("NO_POST_MEMBER");
  if(matched.length!==1||serviceClaims.get(key)!==1)return hold("HOLD_POST_MEMBER_AMBIGUOUS");
  const row=matched[0].row;
  if(!absentId(row.id)||knownOutOfScope(row))return hold("HOLD_POST_IDENTITY_OR_SCOPE");
  // The comparator is scheduledTime, NEVER revisedTime, runwayTime or
  // physical gate-out. Keep cancellation/status a separate outcome.
  const scheduled=explicitUtc(row.departure?.scheduledTime?.utc);
  if(scheduled===null)return hold("UNKNOWN_POST_SCHEDULE");
  const delta=scheduled-m.asOfScheduledDepartureMs;
  if(!integer(delta))return hold("UNKNOWN_POST_SCHEDULE");
  return {packetId:m.packetId,status:"OBSERVED_CONDITIONAL_TARGET_DRAFT",
   outcomeDraft:{packetId:m.packetId,targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:Math.abs(delta)>=900000?1:0},
   // Exact signed difference is temporary reviewer evidence, NOT durable.
   privateDeltaMs:delta,physicalGateOutVerified:false};
 });
}
