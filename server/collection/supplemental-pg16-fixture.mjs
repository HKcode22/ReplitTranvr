// UV022 isolated PG16 contract adapter: turns actual *disposable* restricted
// SOURCE + independent READER function grants into existing optional producer
// callbacks. No connection string, production table, rights authorization,
// signer, scheduler, paid provider, fallback, retry or new role. The caller
// must supply two already isolated pools and a separately reviewed plan.
import {createHash} from "node:crypto";
const need=(ok,c)=>{if(!ok)throw Error("UV022_SUPPLEMENTAL_FIXTURE_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
function planSnapshot(x){
 need(x&&typeof x==="object"&&!Array.isArray(x)&&
  [Object.prototype,null].includes(Object.getPrototypeOf(x)),"PLAN");
 const ds=Object.getOwnPropertyDescriptors(x),keys=Reflect.ownKeys(ds);
 const adsb=ds.sourceKind?.value==="ADSB_LOL";
 const expected=adsb?
  ["sourceKind","aircraftIcaoHex","manifestSha256","rightsSha256",
   "requestSha256","reviewedODbLUseReviewSha256","reviewedPhysicalAircraftLinkSha256"]:
  ["sourceKind","airportIcao","manifestSha256","rightsSha256","requestSha256"];
 need(keys.length===expected.length&&keys.every(k=>
  typeof k==="string"&&expected.includes(k)&&ds[k].enumerable===true&&
  Object.hasOwn(ds[k],"value")),"PLAN_DATA");
 const p=Object.freeze(Object.fromEntries(keys.map(k=>[k,ds[k].value])));
 need(["NOAA_METAR","NOAA_TAF","ADSB_LOL"].includes(p.sourceKind)&&
  (adsb?/^[a-f0-9]{6}$/.test(p.aircraftIcaoHex):
   /^[A-Z]{4}$/.test(p.airportIcao))&&
  [p.manifestSha256,p.rightsSha256,p.requestSha256,
   ...(adsb?[p.reviewedODbLUseReviewSha256,p.reviewedPhysicalAircraftLinkSha256]:[])
  ].every(sha),"PLAN_SCOPE");
 return p;
}
const Q=Object.freeze({
 due:"SELECT * FROM uv022_test.read_due_supplemental_original($1,$2)",
 claim:"SELECT uv022_test.claim_supplemental_original($1) AS v",
 store:"SELECT uv022_test.store_supplemental_original($1,$2,$3,$4) AS v",
 read:"SELECT * FROM uv022_test.read_supplemental_original($1)"
});
export function createDisposableSupplementalPg16Ports({
 sourcePool,readerPool,studyId,reviewedPlan,authenticateReviewedPlan,
 requestImpl,intervalMs=1000
}){
 need(typeof sourcePool?.query==="function"&&typeof readerPool?.query==="function"&&
  sourcePool!==readerPool&&typeof authenticateReviewedPlan==="function"&&
  typeof requestImpl==="function"&&typeof studyId==="string"&&
  /^[a-z0-9-]{3,80}$/.test(studyId)&&Number.isSafeInteger(intervalMs)&&
  intervalMs>=100&&intervalMs<=2147483647,"ROLE_PORTS");
 const plan=planSnapshot(reviewedPlan),sourceRef=plan.airportIcao??plan.aircraftIcaoHex;
 return Object.freeze({
  intervalMs,
  requestImpl,
  authenticateReviewedPlan,
  async readReviewedPlan(){
   const result=await sourcePool.query(Q.due,[studyId,plan.sourceKind]);
   need(Array.isArray(result?.rows)&&Number.isSafeInteger(result.rowCount)&&
    result.rowCount===result.rows.length&&result.rowCount<=1,"DUE_RESULT");
   if(result.rowCount===0)return null;
   const d=result.rows[0];
   need(d&&d.request_sha256===plan.requestSha256&&
    d.manifest_sha256===plan.manifestSha256&&d.rights_sha256===plan.rightsSha256&&
    d.source_kind===plan.sourceKind&&d.source_ref===sourceRef,"DUE_SCOPE");
   return plan;
  },
  async admitOriginalOnce(p){
   need(p===plan||p?.requestSha256===plan.requestSha256&&
    p.manifestSha256===plan.manifestSha256&&
    p.rightsSha256===plan.rightsSha256,"ADMISSION_SCOPE");
   const r=await sourcePool.query(Q.claim,[plan.requestSha256]);
   need(r?.rowCount===1&&r.rows?.length===1,"ADMISSION_RESULT");
   return r.rows[0].v;
  },
  async persistExactOriginal({plan:p,responseBytes,responseSha256,fetchedAtUtc}){
   need(p?.requestSha256===plan.requestSha256&&
    Buffer.isBuffer(responseBytes)&&responseBytes.length>0&&
    sha(responseSha256)&&
    createHash("sha256").update(responseBytes).digest("hex")===responseSha256&&
    typeof fetchedAtUtc==="string"&&
    Number.isFinite(Date.parse(fetchedAtUtc)),"WRITE_SCOPE");
   const r=await sourcePool.query(Q.store,[plan.requestSha256,
    Buffer.from(responseBytes),responseSha256,fetchedAtUtc]);
   need(r?.rowCount===1&&r.rows?.length===1,"WRITE_RESULT");
   return Object.freeze({committed:r.rows[0].v==="COMMITTED"});
  },
  async readBackExactOriginal({plan:p,responseSha256}){
   need(p?.requestSha256===plan.requestSha256&&sha(responseSha256),"READ_SCOPE");
   const r=await readerPool.query(Q.read,[plan.requestSha256]);
   need(Array.isArray(r?.rows)&&r.rowCount===r.rows.length&&r.rowCount<=1,"READ_RESULT");
   if(r.rowCount===0)return null;
   const v=r.rows[0];
   need(v?.request_sha256===plan.requestSha256&&
    v.manifest_sha256===plan.manifestSha256&&v.rights_sha256===plan.rightsSha256&&
    v.response_sha256===responseSha256&&
    Buffer.isBuffer(v.response_bytes)&&
    v.bytes===v.response_bytes.length&&
    createHash("sha256").update(v.response_bytes).digest("hex")===responseSha256&&
    v.durable_read_at_utc instanceof Date&&
    Number.isFinite(v.durable_read_at_utc.getTime()),"READ_CUSTODY");
   return Object.freeze({responseSha256,
    requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,
    rightsSha256:plan.rightsSha256,bytes:v.bytes,
    durableReadAtUtc:v.durable_read_at_utc.toISOString()});
  }
 });
}


// The existing independent NOAA PRE readers need the ACTUAL fetched and
// durable-read clocks, not an authenticated-looking string invented by this
// adapter. Only the reviewed flight/rights owner can authorize this read.
// Disposable fixture only: the production Packet A/B boundary is not waived.
const own=(x,key)=>Object.getOwnPropertyDescriptor(x,key);
const data=(x,key)=>{const d=own(x,key);return d&&d.enumerable===true&&
 Object.hasOwn(d,"value")?d.value:undefined};
const canonicalUtc=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))&&
 new Date(Date.parse(x)).toISOString()===x;
function reviewedFlightSnapshot(x){
 need(x&&typeof x==="object"&&!Array.isArray(x)&&
  [Object.prototype,null].includes(Object.getPrototypeOf(x)),"FLIGHT");
 const keys=["memberKey","originIcao","destinationIcao","selectedNativeTUtc",
  "predictionIssueUtc","reviewedPurposeSha256"];
 const d=Object.getOwnPropertyDescriptors(x),ownKeys=Reflect.ownKeys(d);
 need(ownKeys.length===keys.length&&keys.every(k=>Object.hasOwn(d,k)&&
  d[k].enumerable===true&&Object.hasOwn(d[k],"value")),"FLIGHT_FIELDS");
 const f=Object.freeze(Object.fromEntries(keys.map(k=>[k,d[k].value])));
 need(typeof f.memberKey==="string"&&f.memberKey.length>=5&&
  f.memberKey.length<=200&&/^[A-Z]{4}$/.test(f.originIcao)&&
  (f.destinationIcao===null||/^[A-Z]{4}$/.test(f.destinationIcao))&&
  f.originIcao!==f.destinationIcao&&
  canonicalUtc(f.selectedNativeTUtc)&&canonicalUtc(f.predictionIssueUtc)&&
  Date.parse(f.predictionIssueUtc)<Date.parse(f.selectedNativeTUtc)&&
  sha(f.reviewedPurposeSha256),"FLIGHT_SCOPE");
 return f;
}
export function createDisposableSupplementalPg16ReviewedNoaaReader(config){
 return createDisposableReviewedOriginalReader(config,false);
}
// Same existing restricted original read and clocks, no second SQL path.
// The fixture owner supplies external same-tail/ODbL/airport evidence.
export function createDisposableSupplementalPg16ReviewedAdsbReader(config){
 return createDisposableReviewedOriginalReader(config,true);
}
function createDisposableReviewedOriginalReader({
 readerPool,reviewedPlan,reviewedFlight,authenticateReviewedFlight,reviewedAdsb,reviewedWeatherHorizon
},adsb){
 need(typeof readerPool?.query==="function"&&
  typeof authenticateReviewedFlight==="function","REVIEW_READER_PORT");
 const plan=planSnapshot(reviewedPlan),f=reviewedFlightSnapshot(reviewedFlight);
 let leg;
 if(adsb){
  const keys=["horizon","cutoffUtc","originLatitude","originLongitude","maxDistanceKm",
   "reviewedIncomingLegSha256","reviewedOutgoingLegSha256",
   "inboundTailAssignmentAvailableAtUtc","outboundTailAssignmentAvailableAtUtc"];
  const d=reviewedAdsb&&Object.getOwnPropertyDescriptors(reviewedAdsb);
  need(plan.sourceKind==="ADSB_LOL"&&d&&Reflect.ownKeys(d).length===keys.length&&
   keys.every(k=>d[k]?.enumerable===true&&Object.hasOwn(d[k],"value")),"REVIEW_ADSB_SCOPE");
  leg=Object.freeze(Object.fromEntries(keys.map(k=>[k,d[k].value])));
  const offsets={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
  need(Object.hasOwn(offsets,leg.horizon)&&canonicalUtc(leg.cutoffUtc)&&
   Date.parse(f.selectedNativeTUtc)-Date.parse(leg.cutoffUtc)===offsets[leg.horizon]&&
   Date.parse(f.predictionIssueUtc)<Date.parse(leg.cutoffUtc)&&
   [leg.reviewedIncomingLegSha256,leg.reviewedOutgoingLegSha256].every(sha)&&
   leg.reviewedIncomingLegSha256!==leg.reviewedOutgoingLegSha256&&
   [leg.inboundTailAssignmentAvailableAtUtc,leg.outboundTailAssignmentAvailableAtUtc].every(x=>canonicalUtc(x)&&Date.parse(x)<=Date.parse(f.predictionIssueUtc))&&
   Number.isFinite(leg.originLatitude)&&Math.abs(leg.originLatitude)<=90&&
   Number.isFinite(leg.originLongitude)&&Math.abs(leg.originLongitude)<=180&&
   Number.isFinite(leg.maxDistanceKm)&&leg.maxDistanceKm>0&&leg.maxDistanceKm<=30,"REVIEW_ADSB_SCOPE");
 }else{
  need(["NOAA_METAR","NOAA_TAF"].includes(plan.sourceKind)&&
   (plan.airportIcao===f.originIcao||plan.sourceKind==="NOAA_TAF"&&plan.airportIcao===f.destinationIcao),"REVIEW_WEATHER_SCOPE");
  if(reviewedWeatherHorizon!==undefined){
   const d=Object.getOwnPropertyDescriptors(reviewedWeatherHorizon),keys=["horizon","cutoffUtc"];
   need(Reflect.ownKeys(d).length===2&&keys.every(k=>d[k]?.enumerable&&Object.hasOwn(d[k],"value")),"REVIEW_WEATHER_HORIZON");
   leg=Object.freeze(Object.fromEntries(keys.map(k=>[k,d[k].value])));
   const offsets={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
   need(Object.hasOwn(offsets,leg.horizon)&&canonicalUtc(leg.cutoffUtc)&&Date.parse(f.selectedNativeTUtc)-Date.parse(leg.cutoffUtc)===offsets[leg.horizon]&&Date.parse(f.predictionIssueUtc)<Date.parse(leg.cutoffUtc),"REVIEW_WEATHER_HORIZON");
  }
 }
 return async({claim,permit,signal})=>{
  need(typeof signal?.aborted==="boolean"&&
   claim&&typeof claim==="object"&&permit&&typeof permit==="object"&&
   [Object.prototype,null].includes(Object.getPrototypeOf(claim))&&
   [Object.prototype,null].includes(Object.getPrototypeOf(permit))&&
   data(claim,"flightInstanceId")===f.memberKey&&
   data(claim,"selectedNativeTUtc")===f.selectedNativeTUtc&&
   data(claim,"manifestSha256")===plan.manifestSha256&&
   data(claim,"rightsSha256")===plan.rightsSha256&&
   data(permit,"airportIcao")===f.originIcao&&(leg?data(claim,"horizon")===leg.horizon&&data(claim,"cutoffUtc")===leg.cutoffUtc:data(claim,"horizon")===undefined&&data(claim,"cutoffUtc")===undefined),"REVIEW_BINDING");
  if(signal.aborted)return null;
  const allowed=await authenticateReviewedFlight(Object.freeze({
   plan,flight:f,claim,permit,signal,...(adsb?{reviewedAdsb:leg}:leg?{reviewedWeatherHorizon:leg}:{})
  }));
  if(allowed!==true||signal.aborted)return null;
  const r=await readerPool.query(Q.read,[plan.requestSha256]);
  need(Array.isArray(r?.rows)&&r.rowCount===r.rows.length&&r.rowCount<=1,
   "REVIEW_READ_RESULT");
  if(r.rowCount===0||signal.aborted)return null;
  const v=r.rows[0],bytes=v?.response_bytes;
  need(v.request_sha256===plan.requestSha256&&
   v.manifest_sha256===plan.manifestSha256&&
   v.rights_sha256===plan.rightsSha256&&
   Buffer.isBuffer(bytes)&&bytes.length>=2&&bytes.length<=1000000&&
   v.bytes===bytes.length&&sha(v.response_sha256)&&
   createHash("sha256").update(bytes).digest("hex")===v.response_sha256&&
   v.fetched_at_utc instanceof Date&&
   v.durable_read_at_utc instanceof Date&&
   Number.isFinite(v.fetched_at_utc.getTime())&&
   Number.isFinite(v.durable_read_at_utc.getTime())&&
   v.fetched_at_utc.getTime()<=v.durable_read_at_utc.getTime(),
   "REVIEW_READ_CUSTODY");
  // Reuse the existing METAR/TAF compiler. Neither source rights nor same
  // operating-flight identity are proved by database bytes or this code.
  return Object.freeze({...f,...(adsb?{...leg,
   aircraftIcaoHex:plan.aircraftIcaoHex,reviewedRequestSha256:plan.requestSha256,
   reviewedPhysicalAircraftLinkSha256:plan.reviewedPhysicalAircraftLinkSha256,
   reviewedODbLUseReviewSha256:plan.reviewedODbLUseReviewSha256,
   independentPhysicalLinkAccepted:true}:{...leg,reviewedStationIcao:plan.airportIcao}),
   fetchedAtUtc:v.fetched_at_utc.toISOString(),
   durableReadAtUtc:v.durable_read_at_utc.toISOString(),
   responseBytes:Buffer.from(bytes),
   reviewedResponseSha256:v.response_sha256,
   independentlyAuthenticated:true,
   independentRightsReviewAccepted:true,
   manifestSha256:plan.manifestSha256,
   rightsSha256:plan.rightsSha256
  });
 };
}
