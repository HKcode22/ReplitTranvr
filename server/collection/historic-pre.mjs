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
export function createReviewedHistoricSupplementalReader({readReviewedHistory}){
 need(typeof readReviewedHistory==="function","READER_CONFIG");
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
  return compileReviewedHistoricPreReceipt(r).observations.filter(x=>wanted.has(x.field));
 };
}
