// F026/S005/S014: authenticated temporary NOAA METAR receipt to existing PRE.
// No source GET, paid operation, persistent store, scheduler or reviewer minted.
import {createHash} from "node:crypto";
import {acquireReviewedNoaaOriginalOnce} from "./noaa-original.mjs";
import {createReviewedNoaaTafSupplementalReader} from "./noaa-taf.mjs";
import {snapshotReviewedSupplementalReceipt,snapshotReviewedSupplementalScope,reviewedSupplementalHorizonMatches} from "./receipt.mjs";
const need=(ok,why)=>{if(!ok)throw Error("UV022_METAR_"+why)};
const digest=x=>createHash("sha256").update(x).digest("hex");
const sha=/^[a-f0-9]{64}$/,icao=/^[A-Z]{4}$/;
const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const time=x=>{need(typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x,"CLOCK");return Date.parse(x)};
const vis=x=>{
 // Inequalities (for example 10+) cannot be called exact observations.
 if(typeof x!=="number"&&(typeof x!=="string"||!/^[0-9]{1,2}(?:\.[0-9]{1,2})?$/.test(x)))return null;
 const n=Number(x);return Number.isFinite(n)&&n>=0&&n<=62?Math.round(n*1609.344):null;
};
const wind=x=>Number.isSafeInteger(x)&&x>=0&&x<=250?x:null;
const fields=Object.freeze(["origin_metar_visibility_m","origin_metar_wind_kt"]);
// A clear-weather report gives only "at least": "10+" statute miles from US
// stations, "6+" where the report itself says 10 km or more. Callers that want
// those kept ask for the reporting ceiling; the value is then that ceiling.
const ceilingVisibility=r=>r.visib==="10+"?16093:
 r.visib==="6+"&&typeof r.rawOb==="string"&&/(^| )(CAVOK|9999)( |$)/.test(r.rawOb)?10000:null;
export function compileReviewedDurableNoaaMetar(raw,{reportingCeiling=false}={}){
 const receipt=snapshotReviewedSupplementalReceipt(raw);
 need(receipt,"REVIEWED_SOURCE_SCOPE");
 const {memberKey,originIcao,selectedNativeTUtc,predictionIssueUtc,
 fetchedAtUtc,durableReadAtUtc,responseBytes,reviewedResponseSha256,reviewedPurposeSha256,
 independentRightsReviewAccepted}=receipt;
 need(typeof memberKey==="string"&&memberKey.length>=5&&memberKey.length<=200&&icao.test(originIcao??"")&&
  sha.test(reviewedResponseSha256??"")&&sha.test(reviewedPurposeSha256??"")&&
  independentRightsReviewAccepted===true&&Buffer.isBuffer(responseBytes)&&
  responseBytes.length>0&&responseBytes.length<=1000000,"REVIEWED_SOURCE_SCOPE");
 const native=time(selectedNativeTUtc),issue=time(predictionIssueUtc),fetched=time(fetchedAtUtc);
 const stored=durableReadAtUtc===null?null:time(durableReadAtUtc);
 need(native>issue&&fetched<=issue&&(stored===null||stored>=fetched),"SOURCE_CLOCK");
 need(digest(responseBytes)===reviewedResponseSha256,"REVIEWED_BYTES_MISMATCH");
 let rows;try{rows=JSON.parse(responseBytes.toString("utf8"))}catch{throw Error("UV022_METAR_SOURCE_JSON")}
 need(Array.isArray(rows)&&rows.length<=40&&rows.every(plain),"SOURCE_ROWS");
 const valid=rows.filter(r=>r.icaoId===originIcao&&["METAR","SPECI"].includes(r.metarType)&&
  Number.isSafeInteger(r.obsTime)&&r.obsTime>=946684800&&r.obsTime<=4102444800&&
  r.obsTime*1000<=issue&&r.obsTime*1000<=fetched&&issue-r.obsTime*1000<=21600000);
 const observations=[],missingReasons={};
 if(stored===null||stored>issue){
  for(const f of fields)missingReasons[f]="NOT_DURABLY_AVAILABLE_BY_ISSUE";
 }else if(!valid.length){
  for(const f of fields)missingReasons[f]="NO_VALID_PREISSUE_METAR";
 }else{
  const newest=Math.max(...valid.map(r=>r.obsTime)),matches=valid.filter(r=>r.obsTime===newest);
  if(matches.length!==1){for(const f of fields)missingReasons[f]="AMBIGUOUS_LATEST_METAR"}
  else{
   const r=matches[0],values=[vis(r.visib)??(reportingCeiling?ceilingVisibility(r):null),wind(r.wspd)];
   for(let i=0;i<fields.length;i++){
    const field=fields[i],value=values[i];
    if(value===null){missingReasons[field]="NO_EXACT_VALID_METAR_VALUE";continue}
    observations.push(Object.freeze({memberKey,field,value,source:"NOAA_METAR",
     sourceRecordId:digest(JSON.stringify(r)),observedAtUtc:new Date(newest*1000).toISOString(),
     availableAtUtc:new Date(stored).toISOString(),airportIcao:originIcao,
     stationIcao:originIcao,stationDistanceKm:0,rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW"}));
   }
  }
 }
 return Object.freeze({status:observations.length?"METAR_OPTIONAL_RECEIPTS_READY":"METAR_OPTIONAL_MISSING",
  observations:Object.freeze(observations),missingFields:Object.freeze(fields.filter(f=>!observations.some(x=>x.field===f))),
  missingReasons:Object.freeze(missingReasons),responseSha256:reviewedResponseSha256,
  sourceRightsCertifiedHere:false,durableAuthenticityCertifiedHere:false,providerCalls:0,databaseWrites:0,paidGo:false});
}
// Slot directly into existing PRE queue readReviewedSupplemental callback only
// after an independent owner-commissioned authenticated temporary receipt reader.
export function createReviewedNoaaMetarSupplementalReader({readReviewedMetar}){
 need(typeof readReviewedMetar==="function","READER_CONFIG");
 return async({claim,permit,fieldNames,signal})=>{
  need(claim&&permit&&Array.isArray(fieldNames)&&fieldNames.length<=16&&
   fieldNames.every(f=>typeof f==="string"&&/^[a-z][a-z0-9_]{2,80}$/.test(f))&&
   new Set(fieldNames).size===fieldNames.length&&typeof signal?.aborted==="boolean","READER_SCOPE");
  const selected=fieldNames.filter(f=>fields.includes(f));
  if(signal.aborted||!selected.length)return [];
  const scope=snapshotReviewedSupplementalScope(claim,permit);
  need(scope,"READER_SCOPE");
  const raw=await readReviewedMetar({claim,permit,signal});
  if(signal.aborted||raw===null)return [];
  const r=snapshotReviewedSupplementalReceipt(raw);
  need(r&&r.independentlyAuthenticated===true&&r.memberKey===scope.flightInstanceId&&
   r.selectedNativeTUtc===scope.selectedNativeTUtc&&r.originIcao===scope.airportIcao&&
   r.manifestSha256===scope.manifestSha256&&r.rightsSha256===scope.rightsSha256&&
   reviewedSupplementalHorizonMatches(scope,r),"RECEIPT_BINDING");
  return compileReviewedDurableNoaaMetar(r).observations.filter(x=>selected.includes(x.field));
 };
}

// Reuse the existing single PRE readReviewedSupplemental callback for both
// independently authenticated NOAA sources. One optional peer failure must
// not lose a valid counterpart. Only a bounded count, never source material,
// is returned as diagnostic metadata for the existing PRE worker receipt.
// A bounded sub-reader reuses the PRE owner's existing read-until instant.
// Do not let a stalled origin/destination METAR/TAF query discard a sibling's
// already-reviewed as-of field. A timeout cancels only that read-only child;
// no source request, authority, replay or additional worker is created.
async function readNoaaPeerWithinExistingWindow(read,args){
 const deadline=Object.getOwnPropertyDescriptor(args,"readUntilMs");
 if(deadline===undefined)return read(args);
 need(deadline.enumerable===true&&Object.hasOwn(deadline,"value")&&
  Number.isSafeInteger(deadline.value),"COMBINED_READER_DEADLINE");
 const budget=deadline.value-Date.now()-125;
 if(budget<=0)throw Error("UV022_NOAA_PEER_DEADLINE");
 const child=new AbortController(),parent=args.signal;
 let timeout,stop;
 const cancelled=new Promise((_,reject)=>{
  stop=()=>{child.abort();reject(Error("UV022_NOAA_PEER_DEADLINE"))};
  parent.addEventListener("abort",stop,{once:true});
  timeout=setTimeout(stop,Math.min(budget,2147483647));
  if(parent.aborted)stop();
 });
 try{
  const observed=Promise.resolve().then(()=>child.signal.aborted?
   Promise.reject(Error("UV022_NOAA_PEER_DEADLINE")):
   read({...args,signal:child.signal}));
  return await Promise.race([observed,cancelled]);
 }finally{clearTimeout(timeout);parent.removeEventListener("abort",stop)}
}
export function createReviewedNoaaWeatherSupplementalReader({readReviewedMetar,readReviewedTaf,readReviewedDestinationTaf}={}){
 need((readReviewedMetar===undefined||typeof readReviewedMetar==="function")&&
  (readReviewedTaf===undefined||typeof readReviewedTaf==="function")&&
  (readReviewedDestinationTaf===undefined||typeof readReviewedDestinationTaf==="function")&&
  (readReviewedMetar!==undefined||readReviewedTaf!==undefined||readReviewedDestinationTaf!==undefined),"COMBINED_READER_CONFIG");
 const tafReaders=[
  ...(readReviewedTaf?[{read:createReviewedNoaaTafSupplementalReader({readReviewedTaf}),field:readReviewedDestinationTaf?"origin_taf_flight_category":null}]:[]),
  ...(readReviewedDestinationTaf?[{read:createReviewedNoaaTafSupplementalReader({readReviewedTaf:readReviewedDestinationTaf}),field:"destination_taf_flight_category"}]:[])
 ];
 const readTaf=async args=>{
  const applicable=tafReaders.filter(({field})=>!field||args.fieldNames.includes(field));
  const results=await Promise.allSettled(applicable.map(({read,field})=>
   readNoaaPeerWithinExistingWindow(read,field?
    {...args,fieldNames:args.fieldNames.filter(f=>f===field)}:args)));
  const out=[];let failed=false;
  for(const result of results){if(result.status==="fulfilled")out.push(...result.value);else failed=true}
  if(failed&&applicable.length===1)throw Error("UV022_TAF_READER_UNAVAILABLE");
  Object.defineProperty(out,"unavailableSources",{value:failed?1:0,enumerable:false});
  return out;
 };
 const readers=[
  ...(readReviewedMetar?[{read:createReviewedNoaaMetarSupplementalReader({readReviewedMetar}),
   fields:["origin_metar_visibility_m","origin_metar_wind_kt"],bounded:true}]:[]),
  ...(tafReaders.length?[{read:readTaf,
   fields:["origin_taf_flight_category","destination_taf_flight_category"],bounded:false}]:[])
 ];
 return async args=>{
  need(Array.isArray(args?.fieldNames)&&typeof args.signal?.aborted==="boolean","COMBINED_READER_SCOPE");
  if(args.signal.aborted){
   const empty=[];
   Object.defineProperty(empty,"unavailableSources",{value:0,enumerable:false,writable:false,configurable:false});
   return empty;
  }
  // Selection must originate with the immutable signed PRE feature roster.
  // Do not call even a read-only sibling when no field from it was selected.
  const selectedReaders=readers.filter(x=>x.fields.some(f=>args.fieldNames.includes(f)));
  const results=await Promise.allSettled(selectedReaders.map(async({read,bounded})=>{
   const got=await (bounded?readNoaaPeerWithinExistingWindow(read,args):read(args));
   need(Array.isArray(got)&&got.length<=16,"COMBINED_READER_RESULT");
   // Snapshot a completed sibling before awaiting the slower peer.
   const local=new Set(),copied=[];
   for(const v of got){
    need(v&&typeof v.field==="string"&&!local.has(v.field),"COMBINED_READER_DUPLICATE");
    local.add(v.field);copied.push(v);
   }
   return {copied,failed:got.unavailableSources===1};
  }));
  const values=[],selected=new Set();let unavailableSources=0;
  for(const result of results){
   if(result.status!=="fulfilled"){unavailableSources++;continue}
   const {copied:got,failed}=result.value;
   if(failed)unavailableSources++;
   if(got.some(v=>selected.has(v.field))){if(!failed)unavailableSources++;continue}
   for(const v of got){values.push(v);selected.add(v.field)}
  }
  Object.defineProperty(values,"unavailableSources",{value:Math.min(unavailableSources,2),
   enumerable:false,writable:false,configurable:false});
  return values;
 };
}

// One optional free NOAA METAR GET, only with an independently authenticated
// exact product-scoped plan and durable one-use admission/custody/readback.
export async function acquireReviewedNoaaMetarOriginalOnce(args){
 return acquireReviewedNoaaOriginalOnce(args,"METAR");
}
