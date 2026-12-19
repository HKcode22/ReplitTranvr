// F026/S005/S014: reviewed historical context handoff, not a new store.
// Owner authenticates exact retained source bytes, rights, support counts,
// and the source policy. Use only genuinely available as-of observations.
import {createHash} from "node:crypto";
import {snapshotReviewedSupplementalReceipt,snapshotReviewedSupplementalScope} from "./receipt.mjs";
const fields=Object.freeze(["prior_aircraft_turnaround_minutes","prior_route_departure_delay_median_minutes","prior_airport_departure_delay_median_minutes","airport_congestion_1h"]);
const medians=new Set(fields.slice(1,3));
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)&&!/^([a-f0-9])\1{63}$/.test(x);
const icao=x=>typeof x==="string"&&/^[A-Z]{4}$/.test(x);
const clock=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x?Date.parse(x):NaN;
const need=(x,c)=>{if(!x)throw Error("UV022_HISTORIC_PRE_"+c)};
const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const hash=x=>createHash("sha256").update(x).digest("hex");
const offsets={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
const finite=Number.isFinite;
function compileEntry(row,r,issue){
 const base=["field","originIcao","destinationIcao","observedAtUtc","publishedAtUtc","availableAtUtc","validFromUtc","validToUtc","evidenceSha256"];
 const turn=row?.field===fields[0],route=row?.field===fields[1];
 if(!exact(row,[...base,...(turn?["incomingLegSha256","outgoingLegSha256","physicalTailLinkSha256","inboundDestinationIcao","inboundGateInUtc","inboundGateInAvailableAtUtc","outboundScheduledGateOutUtc","outboundScheduleAvailableAtUtc","inboundTailAvailableAtUtc","outboundTailAvailableAtUtc"]:["value","supportCount","coverageComplete"])])||!fields.includes(row.field)||!sha(row.evidenceSha256)||!icao(row.originIcao)||row.originIcao!==r.originIcao||(turn||route?(!icao(r.destinationIcao)||row.destinationIcao!==r.destinationIcao):row.destinationIcao!==null&&row.destinationIcao!==r.destinationIcao))return null;
 const obs=clock(row.observedAtUtc),pub=clock(row.publishedAtUtc),avail=clock(row.availableAtUtc),from=clock(row.validFromUtc),to=row.validToUtc===null?Infinity:clock(row.validToUtc);
 // Information was actually published AND available before prediction.
 if(![obs,pub,avail,from].every(finite)||!(finite(to)||to===Infinity)||obs>pub||pub>avail||avail>issue||from>issue||to<=issue)return null;
 let value;
 if(turn){
  const times=[row.inboundGateInUtc,row.inboundGateInAvailableAtUtc,row.outboundScheduledGateOutUtc,row.outboundScheduleAvailableAtUtc,row.inboundTailAvailableAtUtc,row.outboundTailAvailableAtUtc].map(clock);
  const [inGate,inAvailable,outGate,outAvailable,inTail,outTail]=times;
  // Existing reviewed same-tail planned buffer, not an actual outbound gate
  // event or a label. No raw tail, flight number or source bytes in output.
  if(![row.incomingLegSha256,row.outgoingLegSha256,row.physicalTailLinkSha256].every(sha)||row.incomingLegSha256===row.outgoingLegSha256||row.inboundDestinationIcao!==r.originIcao||!times.every(finite)||inGate!==obs||inGate>inAvailable||Math.max(inAvailable,outAvailable,inTail,outTail)>avail||outGate!==clock(r.selectedNativeTUtc))return null;
  value=(outGate-inGate)/60000;
  // The approved same-tail candidate horizon is 72 hours; older actual
  // inbound events remain missing rather than an invented turnaround.
  if(value<0||value>4320)return null;
 }else{
  value=row.value;
  if(!finite(value)||!Number.isSafeInteger(row.supportCount)||row.supportCount<0||row.coverageComplete!==true)return null;
  // Existing historical completeness baseline: five qualifying flights for
  // medians. Zero congestion is meaningful only with complete coverage.
  if(medians.has(row.field)?row.supportCount<5||value< -1440||value>2880:
   !Number.isSafeInteger(value)||value<0||value>100000||row.supportCount<value)return null;
 }
 return Object.freeze({memberKey:r.memberKey,field:row.field,value,source:"REVIEWED_HISTORIC_CONTEXT",// A new independently reviewed sibling row must not change the digest
 // of an unchanged field. The exact outer history bytes are still hash-
 // authenticated at every read; the signed field proof binds the value.
 sourceRecordId:hash(JSON.stringify(["v39.reviewed-historic-field.v1",r.memberKey,r.horizon,r.selectedNativeTUtc,
  r.reviewedRightsSha256,r.reviewedHistoryPolicySha256,row.field,row.evidenceSha256])),observedAtUtc:row.observedAtUtc,availableAtUtc:row.availableAtUtc,validFromUtc:row.validFromUtc,validToUtc:row.validToUtc,airportIcao:row.originIcao,destinationIcao:row.destinationIcao,reviewedHistorySha256:r.reviewedHistorySha256,rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW"});
}
export function compileReviewedHistoricPreReceipt(r){
 // The same independent readback boundary used by NOAA and ADS-B: never
 // evaluate an accessor for history bytes, scope, rights, or issue clocks.
 r=snapshotReviewedSupplementalReceipt(r);
 need(plain(r)&&typeof r.memberKey==="string"&&r.memberKey.length>=5&&r.memberKey.length<=200&&icao(r.originIcao)&&(r.destinationIcao===null||icao(r.destinationIcao))&&[r.reviewedHistorySha256,r.reviewedRightsSha256,r.reviewedHistoryPolicySha256].every(sha)&&r.independentRightsReviewAccepted===true&&r.independentHistoryReviewAccepted===true&&Buffer.isBuffer(r.historyBytes)&&r.historyBytes.length>0&&r.historyBytes.length<=65536&&hash(r.historyBytes)===r.reviewedHistorySha256,"REVIEW_SCOPE");
 const issue=clock(r.predictionIssueUtc),native=clock(r.selectedNativeTUtc),cutoff=clock(r.cutoffUtc);
 need(Object.hasOwn(offsets,r.horizon)&&[issue,native,cutoff].every(finite)&&native-cutoff===offsets[r.horizon]&&issue<cutoff,"CLOCK");
 let rows;try{rows=JSON.parse(r.historyBytes.toString("utf8"))}catch{throw Error("UV022_HISTORIC_PRE_JSON")}
 need(Array.isArray(rows)&&rows.length<=16,"ROW_COUNT");
 const out=new Map(),conflict=new Set();
 for(const row of rows){
  const x=compileEntry(row,r,issue);
  if(!x||conflict.has(x.field))continue;
  if(out.has(x.field)){
   if(JSON.stringify(out.get(x.field))!==JSON.stringify(x)){out.delete(x.field);conflict.add(x.field)}
  }else out.set(x.field,x);
 }
 return Object.freeze({status:out.size?"HISTORIC_OPTIONAL_RECEIPTS_READY":"HISTORIC_OPTIONAL_MISSING_AS_OF",observations:Object.freeze([...out.values()]),missingFields:Object.freeze(fields.filter(f=>!out.has(f))),sourceRightsCertifiedHere:false,physicalLabelQualified:false,providerCalls:0,databaseWrites:0,paidGo:false});
}
// Existing bitemporal store rows do not establish rights, support counts,
// or the physical tail link. Compare the separately reviewed aggregate
// evidence with an independent, explicitly scoped read of the actual store.
async function reconcileHistoricStore(r,observations,readHistoricalAsOfRows,signal){
 const original=JSON.parse(r.historyBytes.toString("utf8"));
 const plans=[];
 const airport=observations.filter(x=>[fields[2],fields[3]].includes(x.field));
 const route=observations.filter(x=>x.field===fields[1]);
 if(airport.length)plans.push({entityType:"airport",entityId:r.originIcao,observations:airport});
 if(route.length)plans.push({entityType:"route",entityId:r.reviewedRouteEntityId,observations:route});
 const verified=new Set(observations.filter(x=>x.field===fields[0]).map(x=>x.field));
 let failed=false;
 const settled=await Promise.allSettled(plans.map(async p=>{
  need(typeof p.entityId==="string"&&p.entityId.length>0&&p.entityId.length<=200,"STORE_ENTITY");
  const names=p.observations.map(x=>x.field);
  const raw=await readHistoricalAsOfRows(Object.freeze({entityType:p.entityType,
   entityId:p.entityId,fieldNames:Object.freeze(names),issuedAtUtc:r.predictionIssueUtc,signal}));
  // Historical-store rows are reviewed *data*, never an iterable protocol
  // or inherited/overridden Array.map implementation. Snapshot exact own
  // indexed descriptors; reject a malformed sibling locally while keeping
  // independently authenticated peers. Do not invoke post-read getters.
  need(Array.isArray(raw)&&Object.getPrototypeOf(raw)===Array.prototype,
   "STORE_RESULT");
  const length=Object.getOwnPropertyDescriptor(raw,"length")?.value;
  need(Number.isSafeInteger(length)&&length>=0&&length<=names.length,"STORE_RESULT");
  let incomplete=Reflect.ownKeys(raw).length!==length+1;
  const rows=[],duplicates=new Set(),seen=new Set();
  for(let i=0;i<length;i++){
   const slot=Object.getOwnPropertyDescriptor(raw,String(i));
   const x=slot?.enumerable&&Object.hasOwn(slot,"value")?
    snapshotReviewedSupplementalReceipt(slot.value):null;
   if(!x||x.entityType!==p.entityType||x.entityId!==p.entityId||
      !names.includes(x.featureName)){
    incomplete=true;continue;
   }
   if(seen.has(x.featureName)){
    duplicates.add(x.featureName);incomplete=true;continue;
   }
   seen.add(x.featureName);rows.push(x);
  }
  const safeRows=rows.filter(x=>!duplicates.has(x.featureName));
  const found=[];
  for(const obs of p.observations){
   const row=safeRows.find(x=>x.featureName===obs.field);
   // Absent/conflicting/retimed evidence cannot be replaced by a caller
   // receipt or inferred from support counts. Keep other valid peers.
   const evidence=original.find(x=>x?.field===obs.field&&
    compileEntry(x,r,clock(r.predictionIssueUtc))?.sourceRecordId===obs.sourceRecordId);
   if(row&&evidence&&row.featureValue===obs.value&&
    row.sourceTimestamp===obs.observedAtUtc&&
    row.informationAvailableTimestamp===obs.availableAtUtc&&row.validFrom===obs.validFromUtc&&
    row.validTo===obs.validToUtc&&row.payloadSha256===evidence.evidenceSha256&&
    typeof row.source==="string"&&row.source.length>0&&
    typeof row.sourceVersion==="string"&&row.sourceVersion.length>0)found.push(obs.field);
  }
  return {found,missing:incomplete||found.length!==names.length};
 }));
 if(signal.aborted)return [];
 for(const x of settled){
  if(x.status!=="fulfilled"){failed=true;continue}
  failed||=x.value.missing;
  for(const field of x.value.found)verified.add(field);
 }
 const out=observations.filter(x=>verified.has(x.field));
 Object.defineProperty(out,"unavailableSources",{value:failed?1:0,enumerable:false});
 return out;
}
export function createReviewedHistoricSupplementalReader({readReviewedHistory,readHistoricalAsOfRows}){
 need(typeof readReviewedHistory==="function"&&(readHistoricalAsOfRows===undefined||typeof readHistoricalAsOfRows==="function"),"READER_CONFIG");
 return async({claim,permit,fieldNames,signal})=>{
  need(plain(claim)&&plain(permit)&&Array.isArray(fieldNames)&&fieldNames.length<=16&&typeof signal?.aborted==="boolean","READER_SCOPE");
  const wanted=new Set(fieldNames.filter(f=>fields.includes(f)));
  if(!wanted.size||signal.aborted)return [];
  const scope=snapshotReviewedSupplementalScope(claim,permit);
  need(scope,"READER_SCOPE");
  const raw=await readReviewedHistory({claim,permit,signal});
  if(signal.aborted||raw===null)return [];
  const r=snapshotReviewedSupplementalReceipt(raw);
  need(r&&r.independentlyAuthenticated===true&&r.memberKey===scope.flightInstanceId&&
   r.selectedNativeTUtc===scope.selectedNativeTUtc&&r.horizon===scope.horizon&&
   r.cutoffUtc===scope.cutoffUtc&&r.manifestSha256===scope.manifestSha256&&
   r.rightsSha256===scope.rightsSha256&&r.originIcao===scope.airportIcao,
   "RECEIPT_BINDING");
  // Snapshot the original bytes before a second independent asynchronous
  // read. Never reconstruct reviewed authority from the store itself.
  const evidence=Object.freeze({...r,historyBytes:Buffer.isBuffer(r.historyBytes)?Buffer.from(r.historyBytes):r.historyBytes});
  const observations=compileReviewedHistoricPreReceipt(evidence).observations.filter(x=>wanted.has(x.field));
  if(readHistoricalAsOfRows)return reconcileHistoricStore(evidence,observations,readHistoricalAsOfRows,signal);
  // Reviewed aggregate bytes establish scope and support, but cannot prove
  // the native bitemporal store contained the same value at prediction time.
  // The separately reviewed same-tail planned buffer has its own evidence.
  const retained=observations.filter(x=>x.field===fields[0]);
  Object.defineProperty(retained,"unavailableSources",{value:observations.length>retained.length?1:0,enumerable:false});
  return retained;
 };
}
