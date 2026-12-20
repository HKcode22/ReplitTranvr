// UV022 SOURCE orchestration contract, exercised only with offline adapters.
// Production ports must bind existing protected roles, actual signed scope,
// database clock, rights, STOP and the irreversible reservation ledger.
// No automatic retry, provider credentials, scheduler or independent signer.
import {createHash} from "node:crypto";
import {classifySource} from "./policy.mjs";
import {copyBoundedSourceBytes} from "./receipt.mjs";
// A caller-controlled identifier must not cross a one-use reservation or
// original custody boundary with SQL NUL/control bytes or whitespace aliases.
// Do not normalize it: a changed identity would be a different attempt.
const validId=x=>typeof x==="string"&&x.length>0&&x.length<=256&&
 x.trim()===x&&!/[\x00-\x1f\x7f]/.test(x);
// The signed due selector and the irreversible SOURCE reservation must use
// the same identity admission rule, including the direct runOriginalOnce path.
export const validSourceOpportunityId=validId;
// One descriptor-only snapshot of external SOURCE capabilities and receipts.
// Never reread a getter, hidden field, symbol, inherited status, or mutable
// Proxy property after the irreversible reservation, HTTP or commit boundary.
// Keep the original opaque transport/body references until the exact bytes
// are independently copied and SHA checked. No extra source or DB operation.
const snapshotSourceEvidence=(value,limit=64)=>{
 try{
  if(!value||typeof value!=="object"||Array.isArray(value)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(value)))return null;
  const descriptors=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(descriptors);
  if(!keys.length||keys.length>limit||keys.some(k=>typeof k!=="string"||
    ["__proto__","constructor","prototype"].includes(k)||
    descriptors[k].enumerable!==true||!Object.hasOwn(descriptors[k],"value")))
   return null;
  return Object.freeze(Object.fromEntries(keys.map(k=>[k,descriptors[k].value])));
 }catch{return null}
};
const safeCount=x=>Number.isSafeInteger(x)&&x>=0;
const refusals=new Set(["HOLD_SCOPE_OR_STOP","HOLD_OVERDUE_RETENTION","HOLD_NO_REPLAY","OUTSIDE_ORIGINAL_WINDOW","HOLD_BUDGET","HOLD_POST_SCOPE","RESERVATION_PREFLIGHT_UNAVAILABLE"]);
const sameClaim=(x,c)=>x?.opportunityId===c.opportunityId&&x?.attemptId===c.attemptId&&(c.requestSha256===undefined||x?.requestSha256===c.requestSha256);
const validCounts=x=>safeCount(x?.memberCount)&&safeCount(x?.eligibleCount)&&safeCount(x?.enqueuedCount)&&x.eligibleCount<=x.memberCount&&x.enqueuedCount===x.eligibleCount;
export async function collectOriginalOnce(opportunityId,port){
 if(!validId(opportunityId))throw Error("INVALID_OPPORTUNITY");
 // Copy and validate the existing exact port before any paid reservation.
 // Do not evaluate caller-supplied getters while selecting capabilities.
 port=snapshotSourceEvidence(port,16);
 if(typeof port?.reserveOriginalOnce!=="function"||typeof port?.requestOriginalOnce!=="function"||typeof port?.recordOutcomeOnce!=="function")return {status:"SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY",originalVerified:false};
 // Refuse partially bound custody before a paid reservation or HTTP request.
 // The split SOURCE/reader pair cannot silently fall back to a legacy writer.
 const splitBind=typeof port?.bindOriginalOnce==="function";
 const splitRead=typeof port?.readIndependentOriginal==="function";
 if(splitBind!==splitRead||!splitBind&&(typeof port?.bindOriginalAndEnqueueOnce!=="function"||typeof port?.readIndependentOriginalAndEnrollment!=="function"))return {status:"ORIGINAL_BINDING_UNAVAILABLE_NO_REPLAY",originalVerified:false};
 let claim;
 try{claim=snapshotSourceEvidence(await port.reserveOriginalOnce(opportunityId))}catch{return {status:"RESERVATION_UNKNOWN_NO_REPLAY",originalVerified:false}}
 if(claim?.opportunityId!==opportunityId)return {status:"RESERVATION_UNKNOWN_NO_REPLAY",originalVerified:false};
 if(refusals.has(claim.status))return {status:claim.status,originalVerified:false};
 if(claim.status!=="RESERVED_COMMITTED"||!validId(claim.attemptId))return {status:"RESERVATION_UNKNOWN_NO_REPLAY",originalVerified:false};
 // The transport must independently enforce the final dispatch clock and
 // original one-use claim. If it throws, there is no second request.
 // Exact descriptor snapshot already owns the immutable reservation identity.
 let response;
 try{response=snapshotSourceEvidence(await port.requestOriginalOnce(claim))}catch{return {status:"REQUEST_UNCERTAIN_NO_REPLAY",originalVerified:false}}
 if(!sameClaim(response,claim))return {status:"RESPONSE_SCOPE_UNRESOLVED_NO_REPLAY",originalVerified:false};
 // A known, positively acknowledged final admission refusal is not an HTTP failure.
 if(refusals.has(response.status)){
  // A final-dispatch refusal and an HTTP response cannot both describe
  // the same reviewed one-use attempt. Never count it as a captured
  // original or a normal known provider failure; preserve NO_REPLAY.
  if(response.httpStatus!==undefined)return {status:"RESPONSE_SCOPE_UNRESOLVED_NO_REPLAY",originalVerified:false};
  return {status:response.status,originalVerified:false};
 }
 // Actual transport returns the immutable reserved claim plus the observed
 // HTTP status. A different status is contradictory, not evidence that an
 // HTTP response was successfully admitted. Do not write its outcome or raw
 // bytes under the old reservation identity.
 if(response.status!==undefined&&response.status!=="RESERVED_COMMITTED")
  return {status:"RESPONSE_SCOPE_UNRESOLVED_NO_REPLAY",originalVerified:false};
 const status=response.httpStatus;
 if(status!==200){
  // HTTP status, not an unreviewed body field, determines a known non-200.
  // In particular 204 is missingness even if a malicious transport exposes
  // an ignored body; never inspect its contents or attempt source custody.
  const classification=classifySource({reserved:true,httpStatus:status});
  if(!Number.isInteger(status)||status<100||status>599)return {status:"RESPONSE_SCOPE_UNRESOLVED_NO_REPLAY",originalVerified:false};
  const observation={httpStatus:status,classification,providerResponseObserved:true,originalVerified:false,scientificPreVerified:false};
  const uncertain={...observation,status:"OUTCOME_ACK_UNKNOWN_NO_REPLAY",outcomeAcknowledged:false};
  try{
   const ack=snapshotSourceEvidence(await port.recordOutcomeOnce(claim,{httpStatus:status,classification}));
   if(!sameClaim(ack,claim)||ack.status!=="COMMITTED"||ack.httpStatus!==status||ack.classification!==classification)return uncertain;
  }catch{return uncertain}
  // Acknowledged by the configured outcome sink is not independently
  // verified durable database evidence, provider billing or a PRE.
  return {...observation,status:classification,outcomeAcknowledged:true};
 }
 // HTTP 200 is transport evidence, NOT independently committed source custody.
 // Retain it even when parsing or post-COMMIT readback fails; no new attempt.
 const observed200=receipt=>({...receipt,httpStatus:200,providerResponseObserved:true});
 if(response.bodyFailure!==undefined||!Buffer.isBuffer(response.body)||!response.body.length)
  return observed200({status:"MALFORMED_ORIGINAL_NO_REPLAY",originalVerified:false});
 // One atomic commit of the exact original and its eligible PRE candidate
 // work. A queue descriptor is not a verified PRE or a scientific fragment.
 // The transport may retain its original Buffer and mutate it after the
 // request resolves. Freeze custody bytes by value BEFORE any awaited writer.
 // A subsequent owner-side write/readback still authenticates that exact SHA.
 const originalBytes=copyBoundedSourceBytes(response.body,4194304);
 if(!originalBytes)return observed200({status:"MALFORMED_ORIGINAL_NO_REPLAY",originalVerified:false});
 const originalSha256=createHash("sha256").update(originalBytes).digest("hex");
 // The deployed roles separate SOURCE custody from PREPARE registration.
 // An exact bound original is useful evidence even if registration is not
 // yet complete. Do not fake atomic task counts or let a failed PRE erase it.
 if(splitBind){
  let ack,read,ackLost=false;
  try{ack=snapshotSourceEvidence(await port.bindOriginalOnce(claim,originalBytes))}
  catch{ackLost=true}
  // An exception can follow a durable COMMIT. The exact existing restricted
  // reader may authenticate it without issuing a second GET or SQL mutation.
  // A malformed but returned ACK is contradictory evidence and stays held.
  if(!ackLost&&(!sameClaim(ack,claim)||
     !["COMMITTED","COMMIT_UNCERTAIN"].includes(ack.status)||
     !validId(ack.originalId)||ack.originalSha256!==originalSha256||
     !safeCount(ack.memberCount)||ack.enrollmentPending!==true))
   return observed200({status:"ORIGINAL_READBACK_UNVERIFIED_NO_REPLAY",originalVerified:false});
  try{read=snapshotSourceEvidence(await port.readIndependentOriginal(claim))}
  catch{return observed200({status:ackLost?"PERSISTENCE_UNCERTAIN_NO_REPLAY":"ORIGINAL_READBACK_UNVERIFIED_NO_REPLAY",originalVerified:false})}
  if(!sameClaim(read,claim)||read.status!=="VERIFIED_COMMIT"||
     !validId(read.originalId)||read.originalSha256!==originalSha256||
     !safeCount(read.memberCount)||read.enrollmentPending!==true||
     (!ackLost&&(read.originalId!==ack.originalId||read.memberCount!==ack.memberCount)))
   return observed200({status:ackLost?"PERSISTENCE_UNCERTAIN_NO_REPLAY":"ORIGINAL_READBACK_UNVERIFIED_NO_REPLAY",originalVerified:false});
  return observed200({status:"ORIGINAL_BOUND_ENROLLMENT_PENDING",originalVerified:true,memberCount:read.memberCount,enrollmentPending:true,scientificPreVerified:false});
 }
 let ack,ackLost=false;
 try{ack=snapshotSourceEvidence(await port.bindOriginalAndEnqueueOnce(claim,originalBytes))}
 catch{ackLost=true}
 // A lost COMMIT acknowledgement does not prove the database rolled back.
 // This is one read-only recovery of the SAME reserved physical original
 // and atomic PRE enrollment. Never issue a second GET or bind/enqueue.
 // A returned but contradictory acknowledgement is not a lost ACK.
 if(!ackLost&&(!sameClaim(ack,claim)||ack.status!=="COMMITTED"||
  !validId(ack.originalId)||ack.originalSha256!==originalSha256||!validCounts(ack)))
  return observed200({status:"ORIGINAL_OR_ENROLLMENT_UNVERIFIED_NO_REPLAY",originalVerified:false});
 let read;
 try{read=snapshotSourceEvidence(await port.readIndependentOriginalAndEnrollment(claim))}
 catch{return observed200({status:ackLost?"PERSISTENCE_UNCERTAIN_NO_REPLAY":"ORIGINAL_READBACK_UNVERIFIED_NO_REPLAY",originalVerified:false})}
 if(!sameClaim(read,claim)||read.status!=="VERIFIED_COMMIT"||
    !validId(read.originalId)||read.originalSha256!==originalSha256||!validCounts(read)||
    !ackLost&&(read.originalId!==ack.originalId||
    ["memberCount","eligibleCount","enqueuedCount"].some(k=>read[k]!==ack[k])))
  return observed200({status:ackLost?"PERSISTENCE_UNCERTAIN_NO_REPLAY":"ORIGINAL_READBACK_UNVERIFIED_NO_REPLAY",originalVerified:false});
 return observed200({status:"ORIGINAL_BOUND_PRE_WORK_REGISTERED",originalVerified:true,memberCount:read.memberCount,eligibleCount:read.eligibleCount,enqueuedCount:read.enqueuedCount,scientificPreVerified:false,
  ...(ackLost?{commitAcknowledged:false,recoveredAfterUnknownCommit:true}:{})});
}
