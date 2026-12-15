// PRE and Packet B boundary. No provider transformation, signing key,
// production permission or invented label. The independent reviewer supplies
// authenticated field evidence and a pinned, prospectively approved dictionary.
import {createHash} from "node:crypto";
export const FEATURE_NAMES=Object.freeze([
 "origin_icao","destination_icao","operating_carrier","scheduled_arrival_utc",
 "provider_revised_departure_utc","reported_pre_departure_status",
 "origin_metar_visibility_m","origin_metar_wind_kt","origin_taf_flight_category",
 "destination_taf_flight_category","prior_aircraft_turnaround_minutes",
 "prior_aircraft_adsb_not_ground_reported","prior_aircraft_adsb_position_age_seconds",
 "prior_route_departure_delay_median_minutes","prior_airport_departure_delay_median_minutes",
 "airport_congestion_1h"
]);
const sha=/^[a-f0-9]{64}$/;
const integer=Number.isSafeInteger;
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===keys.slice().sort().join("|");
const profiles=new WeakSet();
export function loadFeaturePolicy(bytes,expectedSha256){
 if(!Buffer.isBuffer(bytes)||!sha.test(expectedSha256??"")||createHash("sha256").update(bytes).digest("hex")!==expectedSha256)throw Error("FEATURE_POLICY_PIN_MISMATCH");
 const p=JSON.parse(bytes.toString("utf8"));
 const keys=["manifestSha256","dictionarySha256","termsSha256","derivedReviewSha256","fieldRules"];
 if(!exact(p,keys)||!keys.slice(0,4).every(k=>sha.test(p[k]??""))||!exact(p.fieldRules,FEATURE_NAMES))throw Error("INVALID_FEATURE_POLICY");
 for(const name of FEATURE_NAMES){
  const rule=p.fieldRules[name];
  if(!(exact(rule,["mode"])&&rule.mode==="not_released")&&!(exact(rule,["mode","min","max"])&&rule.mode==="integer"&&integer(rule.min)&&integer(rule.max)&&rule.min<=rule.max))throw Error("INVALID_FEATURE_RULE");
  Object.freeze(rule);
 }
 Object.freeze(p.fieldRules);Object.freeze(p);profiles.add(p);return p;
}
export function buildPrePacket(scope,evidence,profile){
 if(!profiles.has(profile)||scope.manifestSha256!==profile.manifestSha256||
    !["T-24h","T-6h","T-90m"].includes(scope.horizon)||!["train","validation","test"].includes(scope.split)||
    !integer(scope.cohortBucket)||scope.cohortBucket<0||!integer(scope.asOfMs)||scope.asOfMs<0||
    !integer(scope.qualityMask)||scope.qualityMask<0)throw Error("INVALID_PRE_SCOPE");
 const featureValues={},fieldDispositions={},missingness={},diagnostics={};
 for(const name of FEATURE_NAMES){
  const rule=profile.fieldRules[name],e=evidence?.[name];
  let state="missing";
  if(rule.mode==="not_released")state="LONG_TERM_RIGHTS_REQUIRED";
  else if(e?.state==="observed"){
   // No coercion, future value, raw timestamp, or unapproved bucket. An
   // unavailable/invalid optional field remains missing, not a base veto.
   if(integer(e.value)&&e.value>=rule.min&&e.value<=rule.max&&integer(e.availableMs)&&e.availableMs>=0&&e.availableMs<=scope.asOfMs){
    state="observed";featureValues[name]=e.value;
   }else diagnostics[name]="INVALID_OR_NOT_AS_OF";
  }else if(["missing","censored","not_due"].includes(e?.state))state=e.state;
  else if(e!==undefined)diagnostics[name]="UNKNOWN_FEATURE_STATE";
  fieldDispositions[name]=state;missingness[name]=state!=="observed";
 }
 return {packet:{horizon:scope.horizon,cohortBucket:scope.cohortBucket,split:scope.split,
  dictionarySha256:profile.dictionarySha256,termsSha256:profile.termsSha256,derivedReviewSha256:profile.derivedReviewSha256,
  qualityMask:scope.qualityMask,featureValues,fieldDispositions,missingness,labelState:"not_due"},diagnostics};
}
// A writer cannot create its own independent review. The adapter reads a
// preexisting authenticated review and commits it under the database's actual
// clock. The atomic transaction fences the write; independent observation
// of the committed row must also precede cutoff and expiry.
function canonical(x){
 if(x===null||typeof x!=="object")return JSON.stringify(x);
 if(Array.isArray(x))return "["+x.map(canonical).join(",")+"]";
 return "{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const holds=new Set(["NO_REVIEW","HOLD_NO_REPLAY","HOLD_CUTOFF_OR_CUSTODY","HOLD_REVIEW_SCOPE"]);
export async function preserveReviewedPreOnce(ref,port){
 let expected;
 try{expected=await port.readReviewedPre(ref)}catch{return {status:"PRE_REVIEW_UNAVAILABLE",verified:false}}
 if(!expected)return {status:"NO_REVIEW",verified:false};
 let ack;
 try{ack=await port.commitReviewedPreOnce(ref)}catch{return {status:"PRE_COMMIT_UNKNOWN_NO_REPLAY",verified:false}}
 if(holds.has(ack?.status))return {status:ack.status,verified:false};
 if(ack?.status!=="COMMITTED"||!uuid.test(ack.packetId??""))return {status:"PRE_COMMIT_UNKNOWN_NO_REPLAY",verified:false};
 return verifyCommittedPre(ref,port,ack.packetId,expected);
}
async function verifyCommittedPre(ref,port,packetId,expected){
 let read;
 try{read=await port.readIndependentPre(ref,packetId)}catch{return {status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false,packetId}}
 if(read?.status!=="VERIFIED_COMMIT"||read.packetId!==packetId||canonical(read.packet)!==canonical(expected))return {status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false,packetId};
 return {status:"PRE_FRAGMENT_VERIFIED",verified:true,packetId,labelQualified:false};
}
// Only for an existing exact pending packet returned by authoritative due
// selection. No provider call, new review or second preservation write.
export async function reconcileReviewedPreOnce(ref,port,packetId){
 if(!uuid.test(packetId??""))return {status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false};
 let expected;
 try{expected=await port.readReviewedPre(ref)}catch{return {status:"PRE_REVIEW_UNAVAILABLE",verified:false}}
 if(!expected)return {status:"NO_REVIEW",verified:false};
 return verifyCommittedPre(ref,port,packetId,expected);
}

export const PRE_FEATURE_SOURCES=Object.freeze({
 origin_icao:"AERODATABOX_FIDS",destination_icao:"AERODATABOX_FIDS",operating_carrier:"AERODATABOX_FIDS",
 scheduled_arrival_utc:"AERODATABOX_FIDS",provider_revised_departure_utc:"AERODATABOX_FIDS",reported_pre_departure_status:"AERODATABOX_FIDS",
 origin_metar_visibility_m:"NOAA_METAR",origin_metar_wind_kt:"NOAA_METAR",origin_taf_flight_category:"NOAA_TAF",destination_taf_flight_category:"NOAA_TAF",
 prior_aircraft_turnaround_minutes:"REVIEWED_HISTORIC_CONTEXT",prior_aircraft_adsb_not_ground_reported:"ADSB_LOL",prior_aircraft_adsb_position_age_seconds:"ADSB_LOL",
 prior_route_departure_delay_median_minutes:"REVIEWED_HISTORIC_CONTEXT",prior_airport_departure_delay_median_minutes:"REVIEWED_HISTORIC_CONTEXT",airport_congestion_1h:"REVIEWED_HISTORIC_CONTEXT"
});

// Amendment E as-of selection. The actual authenticated source/rights
// caller supplies the matched original draft and reviewed supplements.
// This is a single feature-selection path, not independent authorization.
const offsets={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
const timestampFields=new Set(["scheduled_arrival_utc","provider_revised_departure_utc"]);
const fidsNames=FEATURE_NAMES.slice(0,6);
const utcMs=x=>{const t=typeof x==="string"?Date.parse(x):NaN;return Number.isFinite(t)&&new Date(t).toISOString()===x?t:null;};
const scalar=x=>x===null||typeof x==="string"||typeof x==="boolean"||typeof x==="number"&&Number.isFinite(x);
export function selectBoundPreFeatures({memberKey,horizon,selectedNativeTUtc,cutoffUtc,issuedAtUtc,sourceDraft,sourceRecordId,supplemental=[]}){
 const t=utcMs(selectedNativeTUtc),cutoff=utcMs(cutoffUtc),issued=utcMs(issuedAtUtc);
 if(typeof memberKey!=="string"||!memberKey||!Object.hasOwn(offsets,horizon)||t===null||cutoff===null||issued===null||t-cutoff!==offsets[horizon]||issued>=cutoff||!sourceDraft||sourceDraft.memberKey!==memberKey||!["MATCHED_TEMPORARY_FIELD_DRAFT","MATCHED_CONDITIONAL_TEMPORARY_FIELD_DRAFT"].includes(sourceDraft.status)||!sha.test(sourceRecordId??"")||!Array.isArray(supplemental)||supplemental.length>512)throw Error("PRE_SELECTED_SOURCE_SCOPE");
 const candidates=new Map(FEATURE_NAMES.map(name=>[name,[]])),diagnostics={};
 for(const field of fidsNames){
  const e=sourceDraft.temporaryFields?.[field];
  if(e?.state!=="observed"){diagnostics[field]="NO_RECORD";continue;}
  if(!integer(e.availableMs)||e.availableMs<0||e.availableMs>issued){diagnostics[field]="NOT_AVAILABLE_BY_ISSUE";continue;}
  let value=e.value;
  // Provider parser uses milliseconds; the scientific profile uses exact
  // UTC strings for frozen-T deltas. Never treat milliseconds as minutes.
  if(timestampFields.has(field)){
   if(!integer(value)||value<0||value>8640000000000000){diagnostics[field]="SOURCE_VALUE_INVALID";continue;}
   value=new Date(value).toISOString();
  }
  if(!scalar(value)||value===null){diagnostics[field]="SOURCE_VALUE_MISSING";continue;}
  candidates.get(field).push({value,source:"AERODATABOX_FIDS",sourceVersion:sourceRecordId,at:e.availableMs});
 }
 for(const x of supplemental){
  const field=x?.field;
  if(!FEATURE_NAMES.includes(field)||fidsNames.includes(field))continue;
  if(x.memberKey!==memberKey||x.source!==PRE_FEATURE_SOURCES[field]||typeof x.sourceRecordId!=="string"||x.sourceRecordId.length<5||x.sourceRecordId.length>200||!scalar(x.value)){diagnostics[field]="SOURCE_SCOPE_INVALID";continue;}
  const at=utcMs(x.availableAtUtc),observed=x.observedAtUtc===null?null:utcMs(x.observedAtUtc);
  if(x.rightsDisposition!=="EXTERNALLY_REVIEWED_ALLOW"){diagnostics[field]="RIGHTS_UNVERIFIED";continue;}
  if(at===null||x.observedAtUtc!==null&&observed===null||observed!==null&&observed>at){diagnostics[field]="MISSING_OR_INVALID_TIMESTAMP";continue;}
  if(at>issued){diagnostics[field]="NOT_AVAILABLE_BY_ISSUE";continue;}
  candidates.get(field).push({value:x.value,source:x.source,sourceVersion:x.sourceRecordId,at});
 }
 const features=FEATURE_NAMES.map(featureName=>{
  const all=candidates.get(featureName),newest=all.length?Math.max(...all.map(x=>x.at)):null;
  const peers=all.filter(x=>x.at===newest),keys=new Set(peers.map(x=>JSON.stringify([x.value,x.source,x.sourceVersion])));
  const selected=keys.size===1?peers[0]:null;
  if(!selected||selected.value===null){
   diagnostics[featureName]=keys.size>1?"AMBIGUOUS_LATEST_SOURCE":selected?"SOURCE_VALUE_MISSING":diagnostics[featureName]??"NO_RECORD";
   return {featureName,value:null,informationAvailableAt:null,source:null,sourceVersion:null};
  }
  diagnostics[featureName]="OBSERVED_AS_OF";
  return {featureName,value:selected.value,informationAvailableAt:new Date(selected.at),source:selected.source,sourceVersion:selected.sourceVersion};
 });
 return {features,diagnostics,sourceRightsIndependentlyVerifiedHere:false};
}
