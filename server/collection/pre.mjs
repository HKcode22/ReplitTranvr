// PRE and Packet B boundary. No provider transformation, signing key,
// production permission or invented label. The independent reviewer supplies
// authenticated field evidence and a pinned, prospectively approved dictionary.
import {createHash,createPublicKey,verify} from "node:crypto";
import {snapshotMutationAck,copyBoundedSourceBytes} from "./receipt.mjs";
// Archive discovery is read-only, but a slow checkout or multi-statement
// read must not consume an independently eligible inline PRE's cutoff. The
// database and signed proof still control every actual claim and write.
// Read-only discovery can be abandoned without repeating any mutation.
// The SQL clock and signed admission still control all actual writes.
async function readPreWithinWindow(read,parent,deadlineMs,reserveMs=0){
 if(typeof read!=="function"||typeof parent?.aborted!=="boolean"||parent.aborted||
    !Number.isSafeInteger(deadlineMs))return null;
 const budget=Math.min(12000,deadlineMs-Date.now()-2000-reserveMs);
 if(budget<=0)return null;
 const controller=new AbortController();
 let timer,stop;
 const cancelled=new Promise(resolve=>{
  stop=()=>{controller.abort();resolve(null)};
  parent.addEventListener("abort",stop,{once:true});
  timer=setTimeout(stop,budget);
  if(parent.aborted)stop();
 });
 try{
  const result=Promise.resolve().then(()=>controller.signal.aborted?null:
   read(controller.signal)).catch(()=>null);
  const value=await Promise.race([result,cancelled]);
  return parent.aborted||controller.signal.aborted?null:value;
 }finally{clearTimeout(timer);parent.removeEventListener("abort",stop);}
}
export async function readPreProofBatchWithinWindow(read,permits,parent,deadlineMs){
 if(typeof read!=="function"||!Array.isArray(permits)||!permits.length)return null;
 const value=await readPreWithinWindow(signal=>read(permits,signal),parent,deadlineMs);
 return value instanceof Map?value:null;
}
// A stalled T24 witness catalog read must not spend the native T6/T90
// write reserve. This is a read-only scheduling bound, not witness approval.
export async function readPreWitnessAdmissionWithinWindow(read,parent,deadlineMs,reserveMs=0){
 if(![0,12000].includes(reserveMs))return false;
 return await readPreWithinWindow(read,parent,deadlineMs,reserveMs)===true;
}
// Optional read-only enrichment must not consume the remaining claim lease
// while the native FIDS custody and signed write still need to run. Use the
// existing 12s SQL statement budget as a conservative reserve and cap.
// The host clock is only a scheduling hint. Database clocks and the signed
// proof recheck every actual write boundary independently.
export async function readOptionalPreSupplementalWithinWindow(read,args,deadlineMs){
 const parent=args?.signal;
 if(typeof read!=="function"||typeof parent?.aborted!=="boolean"||
  !Number.isSafeInteger(deadlineMs)||parent.aborted)return null;
 const budget=Math.min(12000,deadlineMs-Date.now()-12000-2000);
 if(budget<=0)return null;
 const controller=new AbortController();
 let timer,stop;
 const cancelled=new Promise(resolve=>{
  stop=()=>{controller.abort();resolve(null)};
  parent.addEventListener("abort",stop,{once:true});
  timer=setTimeout(stop,budget);
  if(parent.aborted)stop();
 });
 try{
  // Composed readers can return completed independent families before the
  // outer deadline even when a sibling stalls. This deadline only bounds
  // read-only work; the signed/database admission checks remain controlling.
  const readUntilMs=Date.now()+budget;
  const result=Promise.resolve().then(()=>controller.signal.aborted?null:
   read({...args,signal:controller.signal,readUntilMs})).catch(()=>null);
  return await Promise.race([result,cancelled]);
 }finally{
  clearTimeout(timer);parent.removeEventListener("abort",stop);
  // A timed-out reader can only perform read-only work. Its eventual result
  // is ignored and its rejection is already handled.
 }
}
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
const integer=x=>Number.isSafeInteger(x)&&!Object.is(x,-0);
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===keys.slice().sort().join("|");
const enumToken=x=>typeof x==="string"&&x.length>=1&&x.length<=64&&!/[\u0000-\u001f\u007f]/.test(x);
const finite=x=>typeof x==="number"&&Number.isFinite(x)&&!Object.is(x,-0);
const canonicalUtc=x=>{if(typeof x!=="string")return false;const t=Date.parse(x);return Number.isFinite(t)&&new Date(t).toISOString()===x;};
const referenceFields=new Set(["origin_icao","destination_icao","operating_carrier"]);
const utcFields=new Set(["scheduled_arrival_utc","provider_revised_departure_utc"]);
const enumFields=new Set(["reported_pre_departure_status","origin_taf_flight_category","destination_taf_flight_category"]);
const booleanFields=new Set(["prior_aircraft_adsb_not_ground_reported"]);
const numericBounds=Object.freeze({
 origin_metar_visibility_m:Object.freeze([0,100000]),
 origin_metar_wind_kt:Object.freeze([0,250]),
 // The reviewer may prospectively approve the documented 72h same-tail
 // context. Individual signed field rules can always retain a lower ceiling.
 prior_aircraft_turnaround_minutes:Object.freeze([0,4320]),
 prior_aircraft_adsb_position_age_seconds:Object.freeze([0,900]),
 prior_route_departure_delay_median_minutes:Object.freeze([-1440,2880]),
 prior_airport_departure_delay_median_minutes:Object.freeze([-1440,2880]),
 airport_congestion_1h:Object.freeze([0,100000])
});
const tafFields=new Set(["origin_taf_flight_category","destination_taf_flight_category"]);
const tafCategories=new Set(["VFR","MVFR","IFR","LIFR"]);
const referenceValue=(name,x)=>typeof x==="string"&&(
 ["origin_icao","destination_icao"].includes(name)?/^[A-Z0-9]{4}$/.test(x):
 name==="operating_carrier"?/^[A-Z0-9]{2,3}$/.test(x):false);
const numericRule=(name,rule,integersOnly)=>{
 const bounds=numericBounds[name];if(!bounds||!exact(rule,["mode","min","max"]))return false;
 const valid=integersOnly?integer:finite;
 return valid(rule.min)&&valid(rule.max)&&rule.min<=rule.max&&rule.min>=bounds[0]&&rule.max<=bounds[1];
};
const validRule=(name,rule)=>{
 if(exact(rule,["mode"])&&rule.mode==="not_released")return true;
 if(rule?.mode==="integer")return numericRule(name,rule,true);
 if(rule?.mode==="number")return numericRule(name,rule,false);
 if(exact(rule,["mode"])&&rule.mode==="boolean")return booleanFields.has(name);
 if(exact(rule,["mode"])&&rule.mode==="utc")return utcFields.has(name);
 if(exact(rule,["mode"])&&rule.mode==="reference")return referenceFields.has(name);
 if(!(exact(rule,["mode","values"])&&rule.mode==="enum"&&enumFields.has(name)&&Array.isArray(rule.values)&&
  rule.values.length>=1&&rule.values.length<=32&&rule.values.every(enumToken)&&new Set(rule.values).size===rule.values.length))return false;
 return !tafFields.has(name)||rule.values.every(v=>tafCategories.has(v));
};
const approvedValue=(name,rule,value)=>
 rule.mode==="integer"?integer(value)&&value>=rule.min&&value<=rule.max:
 rule.mode==="number"?finite(value)&&value>=rule.min&&value<=rule.max:
 rule.mode==="boolean"?typeof value==="boolean":
 rule.mode==="utc"?canonicalUtc(value):
 rule.mode==="reference"?referenceValue(name,value):
 rule.mode==="enum"?typeof value==="string"&&rule.values.includes(value):false;
const profiles=new WeakSet();
export function loadFeaturePolicy(bytes,expectedSha256){
 bytes=copyBoundedSourceBytes(bytes,4194304);
 if(!Buffer.isBuffer(bytes)||!sha.test(expectedSha256??"")||createHash("sha256").update(bytes).digest("hex")!==expectedSha256)throw Error("FEATURE_POLICY_PIN_MISMATCH");
 const p=JSON.parse(bytes.toString("utf8"));
 const keys=["manifestSha256","dictionarySha256","termsSha256","derivedReviewSha256","fieldRules"];
 if(!exact(p,keys)||!keys.slice(0,4).every(k=>sha.test(p[k]??""))||!exact(p.fieldRules,FEATURE_NAMES))throw Error("INVALID_FEATURE_POLICY");
 for(const name of FEATURE_NAMES){
  const rule=p.fieldRules[name];
  if(!validRule(name,rule))throw Error("INVALID_FEATURE_RULE");
  if(rule.mode==="enum")Object.freeze(rule.values);
  Object.freeze(rule);
 }
 Object.freeze(p.fieldRules);Object.freeze(p);profiles.add(p);return p;
}
// Each Packet B candidate must be an own, enumerable data snapshot.
// A malformed optional field is missing, not evidence against a valid peer.
const safePacketBEvidence=(source,field)=>{
 const invalid=()=>({state:"INVALID_EVIDENCE_SHAPE"});
 if(source===undefined||source===null)return undefined;
 try{
  if(typeof source!=="object"||Array.isArray(source)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(source)))return invalid();
  const d=Object.getOwnPropertyDescriptor(source,field);
  if(!d)return undefined;
  if(!d.enumerable||!Object.hasOwn(d,"value"))return invalid();
  const e=d.value;
  if(e===undefined||e===null)return e;
  if(typeof e!=="object"||Array.isArray(e)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(e)))return invalid();
  const props=Object.getOwnPropertyDescriptors(e),keys=Reflect.ownKeys(props);
  if(keys.length>32||keys.some(k=>typeof k!=="string"||
    !props[k].enumerable||!Object.hasOwn(props[k],"value")))return invalid();
  return {state:props.state?.value,value:props.value?.value,
   availableMs:props.availableMs?.value};
 }catch{return invalid()}
};
export function buildPrePacket(scope,evidence,profile){
 if(!profiles.has(profile)||scope.manifestSha256!==profile.manifestSha256||
    !["T-24h","T-6h","T-90m"].includes(scope.horizon)||!["train","validation","test"].includes(scope.split)||
    !integer(scope.cohortBucket)||scope.cohortBucket<0||!integer(scope.asOfMs)||scope.asOfMs<0||
    !integer(scope.qualityMask)||scope.qualityMask<0)throw Error("INVALID_PRE_SCOPE");
 const featureValues={},fieldDispositions={},missingness={},diagnostics={};
 for(const name of FEATURE_NAMES){
  const rule=profile.fieldRules[name],e=safePacketBEvidence(evidence,name);
  let state="missing";
  if(rule.mode==="not_released")state="LONG_TERM_RIGHTS_REQUIRED";
  else if(e?.state==="observed"){
   // No coercion, future value, raw timestamp, or unapproved bucket. An
   // unavailable/invalid optional field remains missing, not a base veto.
   if(approvedValue(name,rule,e.value)&&integer(e.availableMs)&&e.availableMs>=0&&e.availableMs<=scope.asOfMs){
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
 // Independent readback compares real JSON, never aliases JS-only values
 // (negative zero, accessors, Date, holes or hidden properties).
 const seen=new WeakSet();
 const encode=v=>{
  if(v===null)return "null";
  if(typeof v==="number"){
   if(!Number.isFinite(v)||Object.is(v,-0))throw Error("INVALID_CANONICAL_PRE");
   return JSON.stringify(v);
  }
  if(typeof v==="string"||typeof v==="boolean")return JSON.stringify(v);
  if(typeof v!=="object"||seen.has(v))throw Error("INVALID_CANONICAL_PRE");
  const array=Array.isArray(v),proto=Object.getPrototypeOf(v);
  if(array?proto!==Array.prototype:proto!==Object.prototype&&proto!==null)throw Error("INVALID_CANONICAL_PRE");
  seen.add(v);
  try{
   const keys=Reflect.ownKeys(v);
   if(array){
    if(keys.length!==v.length+1||keys.some(k=>k!=="length"&&
      (typeof k!=="string"||!/^(0|[1-9][0-9]*)$/.test(k)||Number(k)>=v.length)))
     throw Error("INVALID_CANONICAL_PRE");
    return "["+Array.from({length:v.length},(_,i)=>{
     const d=Object.getOwnPropertyDescriptor(v,String(i));
     if(!d||!Object.hasOwn(d,"value")||d.enumerable!==true)throw Error("INVALID_CANONICAL_PRE");
     return encode(d.value);
    }).join(",")+"]";
   }
   if(keys.some(k=>typeof k!=="string"))throw Error("INVALID_CANONICAL_PRE");
   return "{"+keys.sort().map(k=>{
    const d=Object.getOwnPropertyDescriptor(v,k);
    if(!d||!Object.hasOwn(d,"value")||d.enumerable!==true)throw Error("INVALID_CANONICAL_PRE");
    return JSON.stringify(k)+":"+encode(d.value);
   }).join(",")+"}";
  }finally{seen.delete(v)}
 };
 return encode(x);
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const holds=new Set(["NO_REVIEW","HOLD_NO_REPLAY","HOLD_CUTOFF_OR_CUSTODY","HOLD_REVIEW_SCOPE"]);
// Freeze the identity passed to independent PRE review, the one-use writer
// and the post-commit reader. Never resolve an inherited or accessor-backed
// member key after an asynchronous acknowledgement.
const snapshotReviewedPreRef=input=>{
 try{
  if(!input||typeof input!=="object"||Array.isArray(input)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(input)))return null;
  const d=Object.getOwnPropertyDescriptors(input),keys=Reflect.ownKeys(d);
  if(keys.length>32||keys.some(k=>typeof k!=="string"||
    !d[k].enumerable||!Object.hasOwn(d[k],"value")||
    ["__proto__","constructor","prototype"].includes(k)))return null;
  // PRE packet scope is a bounded identity/reference envelope, not a
  // vehicle for mutable nested source objects or executable capabilities.
  // Freezing only the outer ref permits another lane to mutate nested
  // metadata between the restricted review and irreversible writer.
  const result=Object.create(null);
  for(const key of keys){
   const value=d[key].value;
   if(!(typeof value==="string"&&value.length<=1024||
    value===null||typeof value==="boolean"||
    Number.isSafeInteger(value)&&!Object.is(value,-0)))return null;
   result[key]=value;
  }
  if(["studyId","opportunityId","memberKey"].some(k=>
    typeof result[k]!=="string"||!result[k]||result[k].length>256)||
    result.packetId!==undefined&&result.packetId!==null&&
    !uuid.test(result.packetId))return null;
  return Object.freeze(result);
 }catch{return null}
};

export async function preserveReviewedPreOnce(ref,port){
 ref=snapshotReviewedPreRef(ref);
 if(!ref)return {status:"HOLD_REVIEW_SCOPE",verified:false};
 let expected;
 try{expected=await port.readReviewedPre(ref)}catch{return {status:"PRE_REVIEW_UNAVAILABLE",verified:false}}
 if(!expected)return {status:"NO_REVIEW",verified:false};
 // Validate the authenticated review as exact JSON before any irreversible
 // write. Post-commit readback still independently compares actual custody.
 // A malformed review is a known pre-write hold, not a lost COMMIT ACK.
 let expectedCanonical;
 try{
  if(typeof expected!=="object"||Array.isArray(expected))throw Error("INVALID_REVIEW_PACKET");
  // Snapshot the reviewed bytes before crossing an async mutation boundary.
  expectedCanonical=canonical(expected);
 }catch{return {status:"PRE_REVIEW_INVALID",verified:false}}
 let ack;
 try{ack=await port.commitReviewedPreOnce(ref)}catch{
  // Only an already reviewed, exact packet identity permits read-only
  // recovery after a lost COMMIT ACK. No new identity can be inferred and
  // the irreversible PRE writer must never be called a second time.
  if(!uuid.test(ref.packetId??""))
   return {status:"PRE_COMMIT_UNKNOWN_NO_REPLAY",verified:false};
  const recovered=await verifyCommittedPre(ref,port,ref.packetId,expectedCanonical);
  return recovered.verified?
   {...recovered,commitAcknowledged:false,recoveredAfterUnknownCommit:true}:
   {status:"PRE_COMMIT_UNKNOWN_NO_REPLAY",verified:false};
 }
 const ackView=snapshotMutationAck(ack);
 if(holds.has(ackView?.status))return {status:ackView.status,verified:false};
 if(ackView?.status!=="COMMITTED"||!uuid.test(ackView.packetId??"")||
    ref.packetId!==undefined&&ref.packetId!==null&&ref.packetId!==ackView.packetId)
  return {status:"PRE_COMMIT_UNKNOWN_NO_REPLAY",verified:false};
 return verifyCommittedPre(ref,port,ackView.packetId,expectedCanonical);
}
async function verifyCommittedPre(ref,port,packetId,expectedCanonical){
 let read;
 try{read=await port.readIndependentPre(ref,packetId)}catch{return {status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false,packetId}}
 const ackView=snapshotMutationAck(read);
 if(ackView?.status!=="VERIFIED_COMMIT"||ackView.packetId!==packetId)return {status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false,packetId};
 // An unreadable/malformed independent packet must not erase an acknowledged
 // commit identity. Keep the exact packet ID for read-only reconciliation.
 try{
  const packet=Object.getOwnPropertyDescriptor(read,"packet");
  if(!packet?.enumerable||!Object.hasOwn(packet,"value")||canonical(packet.value)!==expectedCanonical)
   return {status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false,packetId};
 }
 catch{return {status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false,packetId};}
 return {status:"PRE_FRAGMENT_VERIFIED",verified:true,packetId,labelQualified:false};
}
// Only for an existing exact pending packet returned by authoritative due
// selection. No provider call, new review or second preservation write.
export async function reconcileReviewedPreOnce(ref,port,packetId){
 ref=snapshotReviewedPreRef(ref);
 if(!ref)return {status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false};
 if(!uuid.test(packetId??""))return {status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false};
 let expected;
 try{expected=await port.readReviewedPre(ref)}catch{return {status:"PRE_REVIEW_UNAVAILABLE",verified:false}}
 if(!expected)return {status:"NO_REVIEW",verified:false};
 let expectedCanonical;
 try{expectedCanonical=canonical(expected)}catch{return {status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false,packetId}}
 return verifyCommittedPre(ref,port,packetId,expectedCanonical);
}

export const PRE_FEATURE_SOURCES=Object.freeze({
 origin_icao:"AERODATABOX_FIDS",destination_icao:"AERODATABOX_FIDS",operating_carrier:"AERODATABOX_FIDS",
 scheduled_arrival_utc:"AERODATABOX_FIDS",provider_revised_departure_utc:"AERODATABOX_FIDS",reported_pre_departure_status:"AERODATABOX_FIDS",
 origin_metar_visibility_m:"NOAA_METAR",origin_metar_wind_kt:"NOAA_METAR",origin_taf_flight_category:"NOAA_TAF",destination_taf_flight_category:"NOAA_TAF",
 prior_aircraft_turnaround_minutes:"REVIEWED_HISTORIC_CONTEXT",prior_aircraft_adsb_not_ground_reported:"ADSB_LOL",prior_aircraft_adsb_position_age_seconds:"ADSB_LOL",
 prior_route_departure_delay_median_minutes:"REVIEWED_HISTORIC_CONTEXT",prior_airport_departure_delay_median_minutes:"REVIEWED_HISTORIC_CONTEXT",airport_congestion_1h:"REVIEWED_HISTORIC_CONTEXT"
});
// Frozen original sixteen-slot source-family denominator, shared by actual
// snapshot readback and the bounded operational coverage aggregator.
export const PRE_SOURCE_SLOT_COUNTS=Object.freeze(Object.fromEntries(
 [...new Set(FEATURE_NAMES.map(name=>PRE_FEATURE_SOURCES[name]))]
  .map(source=>[source,FEATURE_NAMES.filter(name=>PRE_FEATURE_SOURCES[name]===source).length])
));

// Amendment E as-of selection. The actual authenticated source/rights
// caller supplies the matched original draft and reviewed supplements.
// This is a single feature-selection path, not independent authorization.

 // One physical value-domain and latest-eligible tie rule for clean PRE and
 // the exact staged legacy Stage14 selector/independent issuer. Context,
 // signed policy, rights and horizon admission remain with each caller.
 export function validOptionalPreValue(field,value){
  if(!Object.hasOwn(PRE_FEATURE_SOURCES,field)||PRE_FEATURE_SOURCES[field]==="AERODATABOX_FIDS")return false;
  if(value===null)return true;
  if(tafFields.has(field))return tafCategories.has(value);
  if(booleanFields.has(field))return typeof value==="boolean";
  const bounds=numericBounds[field];
  return !!bounds&&finite(value)&&(field!=="airport_congestion_1h"||integer(value))&&value>=bounds[0]&&value<=bounds[1];
 }
 export function selectLatestPreObservation(candidates){
  if(!candidates.length)return {selected:null,reason:"NO_RECORD"};
  const at=Math.max(...candidates.map(x=>x.at)),peers=candidates.filter(x=>x.at===at);
  const keys=new Set(peers.map(x=>JSON.stringify([x.value,x.source,x.sourceVersion])));
  if(keys.size!==1)return {selected:null,reason:"AMBIGUOUS_LATEST_SOURCE"};
  if(peers[0].value===null)return {selected:null,reason:"SOURCE_VALUE_MISSING"};
  return {selected:peers[0],reason:null};
 }

const offsets={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
const timestampFields=new Set(["scheduled_arrival_utc","provider_revised_departure_utc"]);
const fidsNames=FEATURE_NAMES.slice(0,6);
// Use one operational value domain at selection, write and readback.
// A lawful missing slot is distinct from a malformed observed value.
export function validSelectedPreValue(field,value){
 if(!Object.hasOwn(PRE_FEATURE_SOURCES,field))return false;
 if(value===null)return true;
 if(!fidsNames.includes(field))return validOptionalPreValue(field,value);
 if(timestampFields.has(field)){
  const n=utcMs(value);
  return n!==null&&n>=0&&new Date(n).toISOString()===value;
 }
 if(referenceFields.has(field))return referenceValue(field,value);
 return typeof value==="string"&&value.length>=1&&value.length<=80&&/^[A-Za-z0-9_: .-]+$/.test(value);
}
const utcMs=x=>{const t=typeof x==="string"?Date.parse(x):NaN;return Number.isFinite(t)&&new Date(t).toISOString()===x?t:null;};
const scalar=x=>x===null||typeof x==="string"||typeof x==="boolean"||typeof x==="number"&&Number.isFinite(x);
 // Optional sources are not allowed to inject execution capabilities through
 // getters, hidden fields, symbols, inherited rows or mutable handoff objects.
 // Refuse the local optional observation, never an independent FIDS PRE.
const snapshotOptionalObservation=entry=>{
 try{
  if(!entry||typeof entry!=="object"||Array.isArray(entry)||
     ![Object.prototype,null].includes(Object.getPrototypeOf(entry)))return null;
  const descriptors=Object.getOwnPropertyDescriptors(entry),keys=Reflect.ownKeys(descriptors);
  if(keys.length>32||keys.some(k=>typeof k!=="string"||
     descriptors[k]?.enumerable!==true||!Object.hasOwn(descriptors[k],"value")))return null;
  return Object.freeze(Object.fromEntries(keys.map(k=>[k,descriptors[k].value])));
 }catch{return null}
};
// Capture the source-derived FIDS identity and its six base feature slots
// before joining NOAA, ADS-B or historical sources. The caller owns real
// source/rights authentication; this snapshot prevents a changing selector or
// accessor from introducing a false airport, route, schedule or clock.
const snapshotPreSourceDraft=draft=>{
 try{
  if(!draft||typeof draft!=="object"||Array.isArray(draft)||
    ![Object.prototype,null].includes(Object.getPrototypeOf(draft)))return null;
  const ds=Object.getOwnPropertyDescriptors(draft);
  const get=k=>Object.hasOwn(ds,k)&&ds[k].enumerable&&
    Object.hasOwn(ds[k],"value")?ds[k].value:undefined;
  const original=get("temporaryFields");
  if(!original||typeof original!=="object"||Array.isArray(original)||
    ![Object.prototype,null].includes(Object.getPrototypeOf(original)))return null;
  const frozen=Object.create(null);
  for(const field of fidsNames)frozen[field]=safePacketBEvidence(original,field);
  return Object.freeze({memberKey:get("memberKey"),status:get("status"),
    temporaryFields:Object.freeze(frozen)});
 }catch{return null}
};
// An optional producer cannot override the iterable protocol or supply an
// accessor-backed array slot that vetoes authenticated base FIDS PRE. Copy
// only own data-index descriptors; an unsafe optional peer is locally absent.
// No independent rights/cutoff approval is minted by this defensive snapshot.
const snapshotOptionalSelection=raw=>{
 try{
  if(!Array.isArray(raw)||Object.getPrototypeOf(raw)!==Array.prototype)return [];
  const len=Object.getOwnPropertyDescriptor(raw,"length")?.value;
  if(!Number.isSafeInteger(len)||len<0||len>512)return [];
  const selected=[];
  for(let i=0;i<len;i++){
   try{
    const d=Object.getOwnPropertyDescriptor(raw,String(i));
    if(!d?.enumerable||!Object.hasOwn(d,"value"))continue;
    const row=snapshotOptionalObservation(d.value);
    if(row)selected.push(row);
   }catch{/* One optional peer is not authority over independent FIDS. */}
  }
  return selected;
 }catch{return []}
};
export function selectBoundPreFeatures({memberKey,horizon,selectedNativeTUtc,cutoffUtc,issuedAtUtc,sourceDraft,sourceRecordId,supplemental=[]}){
 const t=utcMs(selectedNativeTUtc),cutoff=utcMs(cutoffUtc),issued=utcMs(issuedAtUtc);
 sourceDraft=snapshotPreSourceDraft(sourceDraft);
 if(typeof memberKey!=="string"||!memberKey||!Object.hasOwn(offsets,horizon)||t===null||cutoff===null||issued===null||t-cutoff!==offsets[horizon]||issued>=cutoff||!sourceDraft||sourceDraft.memberKey!==memberKey||!["MATCHED_TEMPORARY_FIELD_DRAFT","MATCHED_CONDITIONAL_TEMPORARY_FIELD_DRAFT"].includes(sourceDraft.status)||!sha.test(sourceRecordId??""))throw Error("PRE_SELECTED_SOURCE_SCOPE");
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
  if(value===null||value===undefined){diagnostics[field]="SOURCE_VALUE_MISSING";continue;}
  // Match the original Stage14 value domains: ICAO identifiers and
  // categorical FIDS values are strings, never booleans/numeric aliases.
  // A malformed optional base field remains missing; no extra source read.
  if(!validSelectedPreValue(field,value)){
   diagnostics[field]="SOURCE_VALUE_INVALID";continue;
  }
  candidates.get(field).push({value,source:"AERODATABOX_FIDS",sourceVersion:sourceRecordId,at:e.availableMs});
 }
 for(const x of snapshotOptionalSelection(supplemental)){
  const field=x.field;
  if(!FEATURE_NAMES.includes(field)||fidsNames.includes(field))continue;
  if(x.memberKey!==memberKey||x.source!==PRE_FEATURE_SOURCES[field]||typeof x.sourceRecordId!=="string"||x.sourceRecordId.length<5||x.sourceRecordId.length>200||!scalar(x.value)){diagnostics[field]="SOURCE_SCOPE_INVALID";continue;}
  const at=utcMs(x.availableAtUtc),observed=x.observedAtUtc===null?null:utcMs(x.observedAtUtc);
  if(x.rightsDisposition!=="EXTERNALLY_REVIEWED_ALLOW"){diagnostics[field]="RIGHTS_UNVERIFIED";continue;}
  if(at===null||observed===null||observed>at){diagnostics[field]="MISSING_OR_INVALID_TIMESTAMP";continue;}
  if(at>issued){diagnostics[field]="NOT_AVAILABLE_BY_ISSUE";continue;}
  if(!validOptionalPreValue(field,x.value)){diagnostics[field]="SOURCE_VALUE_INVALID";continue;}
  // The original Stage14 signed supplemental contract requires station
  // identity, observation age and distance for METAR; an as-of receipt
  // alone is insufficient proof of weather at the flight's origin.
  if(x.source==="NOAA_METAR"){
   const bound=sourceDraft.temporaryFields?.origin_icao;
   if(bound?.state!=="observed"||!/^[A-Z]{4}$/.test(bound.value??"")||
      !integer(bound.availableMs)||bound.availableMs>issued||
      x.airportIcao!==bound.value||x.stationIcao!==bound.value||
      typeof x.stationDistanceKm!=="number"||!Number.isFinite(x.stationDistanceKm)||
      x.stationDistanceKm<0||x.stationDistanceKm>30){
    diagnostics[field]="METAR_STATION_UNVERIFIED";continue;
   }
   if(observed>issued||issued-observed>21600000){
    diagnostics[field]="METAR_STALE_OR_FUTURE";continue;
   }
  }
  // The existing separately reviewed ADS-B leg/ODbL receipts must be
  // bound to this original origin airport. A position age is calculated
  // from the actual PRE issue clock, never accepted as an arbitrary claim.
  if(x.source==="ADSB_LOL"){
   const bound=sourceDraft.temporaryFields?.origin_icao;
   if(bound?.state!=="observed"||!/^[A-Z]{4}$/.test(bound.value??"")||
      !integer(bound.availableMs)||bound.availableMs>issued||
      x.airportIcao!==bound.value||!sha.test(x.reviewedPhysicalAircraftLinkSha256??"")||
      !sha.test(x.reviewedODbLUseReviewSha256??"")){
    diagnostics[field]="ADSB_LINK_OR_RIGHTS_UNVERIFIED";continue;
   }
   if(observed>issued||issued-observed>900000||at-observed>120000){
    diagnostics[field]="ADSB_POSITION_NOT_AS_OF";continue;
   }
   if(field==="prior_aircraft_adsb_position_age_seconds"&&x.value!==null&&
      (typeof x.value!=="number"||Math.abs(x.value-(issued-observed)/1000)>0.001)){
    diagnostics[field]="ADSB_POSITION_AGE_MISMATCH";continue;
   }
  }
  // Historical aggregate provenance must be independently bound to the
  // exact reviewed original bytes and the frozen operating station/route.
  // An old optional row with no authenticated history receipt must remain
  // missing; a rightsDispostion string alone is not history authority.
  if(x.source==="REVIEWED_HISTORIC_CONTEXT"){
   const origin=sourceDraft.temporaryFields?.origin_icao,destination=sourceDraft.temporaryFields?.destination_icao;
   const routeBound=field==="prior_route_departure_delay_median_minutes"||field==="prior_aircraft_turnaround_minutes";
   if(!sha.test(x.reviewedHistorySha256)||origin?.state!=="observed"||
      !integer(origin.availableMs)||origin.availableMs>issued||origin.value!==x.airportIcao||
      routeBound&&(destination?.state!=="observed"||!integer(destination.availableMs)||
       destination.availableMs>issued||destination.value!==x.destinationIcao)){
    diagnostics[field]="HISTORY_ROUTE_UNVERIFIED";continue;
   }
   const from=utcMs(x.validFromUtc),to=x.validToUtc==null?null:utcMs(x.validToUtc);
   if(from===null||from>issued||x.validToUtc!=null&&(to===null||to<=issued)){
    diagnostics[field]="HISTORY_NOT_VALID_AT_ISSUE";continue;
   }
  }
  // NOAA TAF is a forecast for the original frozen native departure, not
  // observed weather or a generic airport label. A pre-issue TAF with the
  // wrong airport or a forecast period covering a different time is missing,
  // independently of otherwise eligible FIDS/METAR/POST work.
  if(x.source==="NOAA_TAF"){
   const airport=field==="origin_taf_flight_category"?"origin_icao":"destination_icao";
   const bound=sourceDraft.temporaryFields?.[airport];
   if(bound?.state!=="observed"||!/^[A-Z]{4}$/.test(bound.value??"")||
      !integer(bound.availableMs)||bound.availableMs>issued||
      x.airportIcao!==bound.value||x.stationIcao!==bound.value){
    diagnostics[field]="TAF_AIRPORT_UNVERIFIED";continue;
   }
   const from=utcMs(x.validFromUtc),to=utcMs(x.validToUtc);
   if(observed===null||observed>issued||from===null||to===null||
      from>t||to<=t||from>=to){
    diagnostics[field]="TAF_NOT_VALID_AT_NATIVE_T";continue;
   }
  }
  candidates.get(field).push({value:x.value,source:x.source,sourceVersion:x.sourceRecordId,at});
 }
 const features=FEATURE_NAMES.map(featureName=>{
  const {selected,reason}=selectLatestPreObservation(candidates.get(featureName));
  if(!selected){
   diagnostics[featureName]=reason==="NO_RECORD"?diagnostics[featureName]??reason:reason;
   return {featureName,value:null,informationAvailableAt:null,source:null,sourceVersion:null};
  }
  diagnostics[featureName]="OBSERVED_AS_OF";
  return {featureName,value:selected.value,informationAvailableAt:new Date(selected.at),source:selected.source,sourceVersion:selected.sourceVersion};
 });
 return {features,diagnostics,sourceRightsIndependentlyVerifiedHere:false};
}

 // The original Phase7 signed field-proof wire. Keep one canonical
 // digest and one public-key verification; no new schema or signer.
 const evidenceHash=x=>typeof x==="string"&&sha.test(x)&&!/^([a-f0-9])\1{63}$/.test(x);
 const scientificHash=x=>createHash("sha256").update(canonical(x),"utf8").digest("hex");
 const proofNeed=(v,s)=>{if(!v)throw Error("UV022_PRE_FIELD_PROOF_"+s)};
 function proofDecode(s,max){
  proofNeed(typeof s==="string"&&s.length>=4&&s.length<=Math.ceil(max/3)*4&&/^[A-Za-z0-9+/]+={0,2}$/.test(s),"ENCODING");
  const b=Buffer.from(s,"base64");proofNeed(b.length<=max&&b.toString("base64")===s,"ENCODING");return b;
 }
 const proofClock=s=>{const n=utcMs(s);proofNeed(n!==null,"CLOCK");return n};
 export function selectedPreFeatureDigest(f){
  proofNeed(f&&FEATURE_NAMES.includes(f.featureName)&&f.value!==null&&f.value!==undefined&&scalar(f.value)&&f.informationAvailableAt instanceof Date&&Number.isFinite(f.informationAvailableAt.getTime())&&typeof f.source==="string"&&f.source.length>0&&typeof f.sourceVersion==="string"&&f.sourceVersion.length>0,"SELECTED_FEATURE");
  return scientificHash({field:f.featureName,value:f.value,availableAtUtc:f.informationAvailableAt.toISOString(),source:f.source,sourceVersion:f.sourceVersion});
 }
 // Compile the existing protected public key and policy pin once per
 // PRE worker, then authenticate the exact permit from its reviewed bytes.
 export function createPreFieldProofVerifier({policySha256,reviewerPublicKeyPem,reviewerFingerprintSha256}){
  proofNeed(evidenceHash(policySha256)&&evidenceHash(reviewerFingerprintSha256)&&typeof reviewerPublicKeyPem==="string"&&reviewerPublicKeyPem.length<=4096&&reviewerPublicKeyPem.startsWith("-----BEGIN PUBLIC KEY-----"),"TRUST");
  const key=createPublicKey(reviewerPublicKeyPem);
  proofNeed(key.asymmetricKeyType==="ed25519"&&createHash("sha256").update(key.export({type:"spki",format:"der"})).digest("hex")===reviewerFingerprintSha256,"KEY_PIN");
  return ({permit,wire,policy})=>{
   proofNeed(permit&&Object.hasOwn(offsets,permit.horizon)&&policy?.reviewSha256===policySha256&&scientificHash(policy.review)===policySha256&&policy.review.manifestSha256===permit.manifestSha256&&policy.review.rightsSha256===permit.expectedReviewedSourceRightsSha256&&scientificHash(policy.dispositions)===policy.review.dispositionsSha256&&Array.isArray(policy.dispositions),"POLICY");
   proofNeed(exact(wire,["payloadBase64","signatureBase64"]),"WIRE");
   const bytes=proofDecode(wire.payloadBase64,16384),sig=proofDecode(wire.signatureBase64,64);
   proofNeed(sig.length===64&&verify(null,bytes,key,sig),"SIGNATURE");
   const x=JSON.parse(bytes.toString("utf8")),prepared=Object.hasOwn(x??{},"preparedFragment");
   proofNeed(exact(x,["schema","manifestSha256","rightsSha256","policySha256","permitSha256","issuedAtUtc","validUntilUtc","fields",...(prepared?["preparedFragment"]:[])])&&x.schema==="v39.phase7.separate-pre-field-proof.v1"&&[x.manifestSha256,x.rightsSha256,x.policySha256,x.permitSha256].every(evidenceHash)&&x.manifestSha256===permit.manifestSha256&&x.rightsSha256===permit.expectedReviewedSourceRightsSha256&&x.policySha256===policySha256&&x.permitSha256===scientificHash(permit)&&Array.isArray(x.fields)&&x.fields.length<=16&&new Set(x.fields.map(f=>f.field)).size===x.fields.length,"PERMIT");
   const from=proofClock(x.issuedAtUtc),until=proofClock(x.validUntilUtc),cutoff=proofClock(permit.selectedTNativeUtc)-offsets[permit.horizon];
   proofNeed(from<until&&until<=cutoff&&until-from<=86400000,"WINDOW");
   for(const f of x.fields)proofNeed(exact(f,["field","selectedFeatureSha256","independentEvidenceSha256"])&&FEATURE_NAMES.includes(f.field)&&evidenceHash(f.selectedFeatureSha256)&&evidenceHash(f.independentEvidenceSha256)&&policy.dispositions.some(d=>d.field===f.field&&(["INDEPENDENT_SOURCE_EXACT_LANE","PURPOSE_BOUND_REFERENCE_LANE"].includes(d.disposition)||
     // An independently signed observation may feed the already-reviewed
     // ephemeral transformation into a derived Packet B bucket. The raw
     // observed source value is never granted long-term rights by signing.
     d.disposition==="REVIEWED_DERIVED_BUCKET"&&policy.profile.fields.some(t=>t.role==="feature"&&t.sourceField===f.field&&t.outputField===d.outputField&&t.transformEvidenceSha256===d.reviewSha256))),"FIELD_SCOPE");
   if(prepared){
    const f=x.preparedFragment;
    proofNeed(permit.horizon==="T-6h"&&permit.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE"&&permit.reviewedStandaloneLaterNoT24&&!permit.reviewedT24WitnessReceipt&&exact(f,["packetId","rowId","packetSha256"])&&uuid.test(f.packetId)&&uuid.test(f.rowId)&&f.packetId!==f.rowId&&evidenceHash(f.packetSha256),"PREPARED_FRAGMENT");
   }
   // No caller-supplied proof-name list. Recompute every independently
   // reviewed selected-value digest against the real write issue clock.
   const bindFeatures=(features,issuedAtUtc,sourceExpiryUtc)=>{
    const now=proofClock(issuedAtUtc),expiry=proofClock(sourceExpiryUtc);
    proofNeed(Array.isArray(features)&&now>=from&&now<until&&until<=expiry,"LIVE_WINDOW");
    const proven=new Set(x.fields.map(f=>f.field));
    // Original source fields have their own V0079 binding; any optional
    // retained value MUST have its exact independent signed field digest.
    proofNeed(features.every(f=>f?.source==="AERODATABOX_FIDS"||f?.value===null||proven.has(f.featureName)),"UNREVIEWED_SUPPLEMENTAL");
    const actual=[];
    for(const f of x.fields){
     const matches=features.filter(v=>v.featureName===f.field);
     // A reviewed optional source becoming unavailable must remain an
     // explicit null, not a fabricated value or reason to lose genuine
     // independently eligible FIDS PRE. Unused proof fields cannot claim
     // separate scientific verification or durable field coverage.
     if(!fidsNames.includes(f.field)&&matches.length===1&&matches[0].value===null&&
       matches[0].source===null&&matches[0].informationAvailableAt===null)continue;
     proofNeed(matches.length===1&&selectedPreFeatureDigest(matches[0])===f.selectedFeatureSha256&&matches[0].informationAvailableAt.getTime()<=from,"SELECTED_VALUE_DRIFT");
     actual.push(f.field);
    }
    // Preserve the Packet B rights classification: a signed ephemeral NOAA
    // observation may be transformed into a reviewed derived bucket, but
    // it is NOT itself a separately licensed long-lived exact-value field.
    const separatelyVerifiedFields=actual.filter(name=>policy.dispositions.some(d=>
     d.field===name&&["INDEPENDENT_SOURCE_EXACT_LANE","PURPOSE_BOUND_REFERENCE_LANE"].includes(d.disposition)));
    return {separatelyVerifiedFields,...(prepared?{preparedFragment:{...x.preparedFragment}}:{})};
   };
   // Independent attestation of an already prepared packet cannot silently
   // claim a signed optional exact/reference value that was not reread.
   // Ordinary PRE selection retains its independent missingness behavior.
   const bindCompleteFeatures=(features,issuedAtUtc,sourceExpiryUtc)=>{
    const bound=bindFeatures(features,issuedAtUtc,sourceExpiryUtc);
    proofNeed(x.fields.every(f=>features.some(v=>v.featureName===f.field&&v.value!==null&&v.value!==undefined)),"SIGNED_FIELD_READBACK_MISSING");
    return bound;
   };
   // The production selector may omit ONLY optional fields with no matching
   // independent proof. Every surviving observation is then checked by the
   // same strict verifier; signed FIDS values are never rewritten.
   const selectFeatures=(features,issuedAtUtc,sourceExpiryUtc)=>{
    const now=proofClock(issuedAtUtc),expiry=proofClock(sourceExpiryUtc);
    proofNeed(Array.isArray(features)&&features.length<=16&&features.every(f=>f&&FEATURE_NAMES.includes(f.featureName))&&new Set(features.map(f=>f.featureName)).size===features.length&&now>=from&&now<until&&until<=expiry,"LIVE_WINDOW");
    const byField=new Map(x.fields.map(f=>[f.field,f]));
    let omitted=0;
    const selected=features.map(f=>{
     if(fidsNames.includes(f.featureName)||f.value===null)return f;
     const signed=byField.get(f.featureName);
     try{
      if(signed&&f.source===PRE_FEATURE_SOURCES[f.featureName]&&selectedPreFeatureDigest(f)===signed.selectedFeatureSha256&&f.informationAvailableAt.getTime()<=from)return f;
     }catch{/* invalid optional evidence cannot enter Packet B */}
     omitted++;
     return {featureName:f.featureName,value:null,source:null,sourceVersion:null,informationAvailableAt:null};
    });
    return {features:selected,verifiedFields:bindFeatures(selected,issuedAtUtc,sourceExpiryUtc),optionalOmitted:omitted>0};
   };
   return Object.freeze({validFromMs:from,validUntilMs:until,
    reviewedSupplementalFields:Object.freeze(x.fields.map(f=>f.field).filter(f=>!fidsNames.includes(f))),
    bindFeatures,bindCompleteFeatures,selectFeatures});
  };
 }
