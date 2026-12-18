// Amendment E / Stage14: bounded already-durable NOAA TAF receipt -> optional
// existing 16-field PRE selector input. No provider IO, authority, database,
// new scheduler, signers, or source custody created by this module.
// Source rights and the exact artifact bytes must first be authenticated by
// the existing independent reviewer. Actual PRE issue-time proof is checked
// again by selectBoundPreFeatures/createPreFieldProofVerifier.
import {createHash} from "node:crypto";
import {acquireReviewedNoaaOriginalOnce} from "./noaa-original.mjs";
import {snapshotReviewedSupplementalReceipt,snapshotReviewedSupplementalScope,reviewedSupplementalHorizonMatches} from "./receipt.mjs";
const need=(v,s)=>{if(!v)throw Error("UV022_TAF_"+s)};
const sha=/^[a-f0-9]{64}$/,icao=/^[A-Z]{4}$/;
const scalar=x=>x&&typeof x==="object"&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const utc=x=>{const t=typeof x==="string"?Date.parse(x):NaN;need(Number.isFinite(t)&&new Date(t).toISOString()===x,"CLOCK");return t};
const sec=x=>{need(Number.isSafeInteger(x)&&x>=946684800&&x<=4102444800,"SOURCE_SECONDS");return x*1000};
// AWC has emitted both ISO-Z and space-separated UTC issueTime forms.
// Bind the documented UTC source meaning explicitly; never let Node's host
// timezone interpret a timezone-less provider timestamp as local time.
// Reject offsets, missing precision and invalid calendar rollover.
const issued=x=>{
 need(typeof x==="string","ISSUE_TIME");
 let s=x.replace(" ","T");
 if(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}$/.test(s))
  s+=".000Z";
 else if(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}$/.test(s))
  s+="Z";
 else if(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z$/.test(s))
  s=s.slice(0,-1)+".000Z";
 return utc(s);
};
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
export function compileReviewedDurableNoaaTaf(raw){
 const receipt=snapshotReviewedSupplementalReceipt(raw);
 need(receipt,"REVIEWED_SOURCE_SCOPE");
 const {memberKey,originIcao,destinationIcao,selectedNativeTUtc,predictionIssueUtc,
 fetchedAtUtc,durableReadAtUtc,responseBytes,reviewedResponseSha256,
 reviewedPurposeSha256,independentRightsReviewAccepted}=receipt;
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
 const observations=[],missingReasons={};let malformedAirports=0;
 for(const [field,airport] of [[fields[0],originIcao],[fields[1],destinationIcao]]){
  if(!airport){missingReasons[field]="NO_DESTINATION_AIRPORT";continue}
  const rows=payload.filter(x=>x.icaoId===airport);
  if(!rows.length){missingReasons[field]="NO_AIRPORT_TAF";continue}
  if(stored===null||stored>at){missingReasons[field]="NOT_DURABLY_AVAILABLE_BY_ISSUE";continue}
  // Hold malformed forecasts within their own airport: no older fallback.
  // A sound independent airport still supplies its legitimate PRE field.
  try{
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
  }catch{
   malformedAirports++;
   missingReasons[field]="MALFORMED_TAF_AIRPORT";
  }
 }
 if(malformedAirports>0&&observations.length===0)
  throw Error("UV022_TAF_MALFORMED_AIRPORT_NO_USABLE_PEER");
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
  const scope=snapshotReviewedSupplementalScope(claim,permit);
  need(scope,"READER_SCOPE");
  const raw=await readReviewedTaf({claim,permit,fieldNames:Object.freeze([...selected]),signal});
  if(signal.aborted||raw===null)return [];
  const r=snapshotReviewedSupplementalReceipt(raw);
  need(r&&r.memberKey===scope.flightInstanceId&&r.selectedNativeTUtc===scope.selectedNativeTUtc&&
   r.originIcao===scope.airportIcao&&r.independentlyAuthenticated===true&&
   r.manifestSha256===scope.manifestSha256&&r.rightsSha256===scope.rightsSha256&&
   reviewedSupplementalHorizonMatches(scope,r),"RECEIPT_BINDING");
  // Independently pinned station originals may only contribute their own
  // forecast field, even when the archived response contains a sibling.
  const station=r.reviewedStationIcao;
  if(station!==undefined)need(station===r.originIcao||station===r.destinationIcao,"REVIEWED_STATION_BINDING");
  const compiled=compileReviewedDurableNoaaTaf(r);
  const approved=new Set(selected);
  return compiled.observations.filter(x=>approved.has(x.field)&&(station===undefined||station===x.stationIcao));
 };
}

// Preserve the original TAF API. Both source types now reuse one bounded
// admission, HTTP, temporary custody and independent readback implementation.
export async function acquireReviewedNoaaTafOriginalOnce(args){
 return acquireReviewedNoaaOriginalOnce(args,"TAF");
}
