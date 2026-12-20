// Detached conditional schedule-revision settlement, not physical gate-out.
// Actual authorization, raw parsing and rights/clock fences belong to the
// independent restricted database/transport adapters. No extra paid request.
import {snapshotMutationAck} from "./receipt.mjs";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Take one immutable snapshot of reviewed conditional POST evidence. A
// Proxy can return a safe descriptor but a different value from ordinary
// property reads; only the descriptor values may qualify the outcome.
function snapshotExactOutcome(x){
 try{
  if(!x||typeof x!=="object"||Array.isArray(x)||
    ![Object.prototype,null].includes(Object.getPrototypeOf(x)))return null;
  const names=["packetId","state","targetKind","value"],keys=Reflect.ownKeys(x);
  if(keys.length!==names.length||keys.some(k=>typeof k!=="string"||!names.includes(k)))return null;
  const values={};
  for(const key of names){
   const d=Object.getOwnPropertyDescriptor(x,key);
   if(!d||d.enumerable!==true||!Object.hasOwn(d,"value"))return null;
   values[key]=d.value;
  }
  if(typeof values.packetId!=="string"||!uuid.test(values.packetId)||
     values.targetKind!=="provider_schedule_revision_abs_ge_15_min"||
     values.state!=="observed"||
     !(values.value===1||values.value===0&&!Object.is(values.value,-0)))return null;
  return Object.freeze(values);
 }catch{return null}
}
// Capture the externally reviewed POST identity before any asynchronous
// callback. A source reader must not be able to retarget an irreversible
// commit or its independent readback by mutating the caller's original ref.
// Preserve ordinary extra owner fields, but never execute getters, symbols
// or hidden source-shaped metadata as part of the operational reference.
function snapshotReviewedPostRef(input){
 try{
  if(!input||typeof input!=="object"||Array.isArray(input)||
     ![Object.prototype,null].includes(Object.getPrototypeOf(input)))return null;
  const descriptors=Object.getOwnPropertyDescriptors(input),keys=Reflect.ownKeys(descriptors);
  // Only a bounded ordinary signed-reference envelope may cross into the
  // reviewer and irreversible POST writer. Prototype-sensitive extra names
  // must not be forwarded to adapters as apparent owner-supplied authority.
  if(keys.length<3||keys.length>12)return null;
  const stable=Object.create(null);
  for(const key of keys){
   if(typeof key!=="string"||["__proto__","constructor","prototype"].includes(key)||
      !descriptors[key].enumerable||!Object.hasOwn(descriptors[key],"value"))return null;
   const value=descriptors[key].value;
   // Frozen outer references are insufficient if an extra metadata value
   // is a mutable object: an async reviewer could retarget a subsequent
   // one-use POST commit through that nested reference. Keep ordinary
   // bounded primitive owner metadata; never forward callbacks, source
   // bodies, nested objects, symbols or non-finite numbers.
   if(!(typeof value==="string"&&value.length<=1024||
    value===null||typeof value==="boolean"||
    Number.isSafeInteger(value)&&!Object.is(value,-0)))return null;
   Object.defineProperty(stable,key,{value,enumerable:true});
  }
  if(typeof stable.studyId!=="string"||!stable.studyId||
     typeof stable.opportunityId!=="string"||!stable.opportunityId||
     !uuid.test(stable.packetId??""))return null;
  return Object.freeze(stable);
 }catch{return null}
}
async function reviewedPost(ref,port,readbackOnly){
 ref=snapshotReviewedPostRef(ref);
 if(!ref)return {status:"HOLD_POST_SCOPE",verified:false};
 let expected;
 try{expected=await port.readReviewedPost(ref)}catch{return {status:"POST_REVIEW_UNAVAILABLE",verified:false}}
 if(expected==null)return {status:"NO_POST_REVIEW",verified:false};
 const reviewed=snapshotExactOutcome(expected);
 if(!reviewed||reviewed.packetId!==ref.packetId)return {status:"HOLD_POST_SCOPE",verified:false};
 // Pin the independently reviewed target BEFORE the asynchronous write.
 // The reader/commit callback may mutate its original return object; a
 // later readback must match the frozen pre-commit values, not those edits.
 // One frozen, descriptor-validated outcome owns this write/readback comparison.
 if(readbackOnly)return verifyConditionalPost(ref,port,reviewed);
 let ack;
 try{ack=await port.commitReviewedPostOnce(ref)}catch{
  // An uncertain COMMIT acknowledgement is not permission for a second
  // write. The original independent reader may prove that the exact frozen
  // reviewed outcome is already durable in the current authorized scope.
  // Missing/conflicting/failed readback leaves the write outcome UNKNOWN.
  const recovered=await verifyConditionalPost(ref,port,reviewed);
  return recovered.verified?
   {...recovered,commitAcknowledged:false,recoveredAfterUnknownCommit:true}:
   {status:"POST_COMMIT_UNKNOWN_NO_REPLAY",verified:false};
 }
 const ackView=snapshotMutationAck(ack);
 if(["NO_POST_REVIEW","HOLD_POST_SCOPE","HOLD_NO_REPLAY"].includes(ackView?.status))return {status:ackView.status,verified:false};
 // A durable exact pending outcome may survive a lost commit acknowledgement.
 // The database returns this status without issuing a second write. A new
 // process can independently verify it while its reviewed custody is live.
 if(!["COMMITTED","COMMITTED_PENDING_READBACK"].includes(ackView?.status))return {status:"POST_COMMIT_UNKNOWN_NO_REPLAY",verified:false};
 return verifyConditionalPost(ref,port,reviewed);
}
async function verifyConditionalPost(ref,port,expected){
 let read;
 try{read=await port.readIndependentPost(ref)}catch{return {status:"POST_READBACK_UNVERIFIED_NO_REPLAY",verified:false}}
 const committed=snapshotExactOutcome(read);
 if(!committed||Object.keys(expected).some(k=>expected[k]!==committed[k]))return {status:"POST_READBACK_UNVERIFIED_NO_REPLAY",verified:false};
 return {status:"CONDITIONAL_OUTCOME_VERIFIED",verified:true,packetId:committed.packetId,value:committed.value,physicalGateOutVerified:false};
}

export function settleConditionalPostOnce(ref,port){return reviewedPost(ref,port,false)}
// Reconciliation is strictly read-only, even when the previous commit never
// reached the database. Absence is not evidence that another write is safe.
export function reconcileConditionalPostOnce(ref,port){return reviewedPost(ref,port,true)}

// Amendment E physical target. This evaluates the exact existing reviewed
// milestone evidence contract; it is never a provider-data inference or
// independent certification. Generic FIDS scheduled/revised/runway times,
// ADS-B airborne indications and cancellation are not gate-out labels.
const gateOffsets={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
const gateSha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const gateClock=x=>{const n=typeof x==="string"?Date.parse(x):NaN;if(!Number.isFinite(n)||new Date(n).toISOString()!==x)throw Error("UV022_GATEOUT_CLOCK");return n;};
// Snapshot exact ordinary data records before reading any milestone fields.
// Hidden contents, getters, symbols or a changing prototype cannot supply
// scientific evidence. These are candidate-only assertions; a protected
// rights/identity reviewer still owns independent authenticity and tiering.
const gateRecord=(value,keys)=>{
 try{
  if(!value||typeof value!=="object"||Array.isArray(value)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(value)))return null;
  const descriptors=Object.getOwnPropertyDescriptors(value),actual=Reflect.ownKeys(descriptors);
  if(actual.length!==keys.length||actual.some(k=>typeof k!=="string"||!keys.includes(k)))return null;
  const result={};
  for(const key of keys){
   const d=descriptors[key];
   if(!d||d.enumerable!==true||!Object.hasOwn(d,"value"))return null;
   Object.defineProperty(result,key,{value:d.value,enumerable:true});
  }
  // Validate the actual captured descriptor keys. A Proxy can report
  // unrelated configurable keys while answering direct descriptor reads
  // for the expected keys, so a key count alone is insufficient.
  return Object.freeze(result);
 }catch{return null}
};
const gateInputFields=["schema","frozenSourceOriginalSha256","flightInstanceId","horizon","selectedNativeTUtc","preIssuedAtUtc","originalSourceAvailableAtUtc","operatingLegIdentityExternallyVerified","scheduled","outcome"];
const gateScheduledFields=["utc","milestone","externallyVerifiedGateOutMeaning","evidenceSha256"];
const gateOutcomeFields=["operation","event","actualUtc","firstAvailableAtUtc","externallyVerifiedActualOnly","evidenceSha256","recoveryGraceElapsed"];
export function assessPhysicalGateOut(candidate){
 const input=gateRecord(candidate,gateInputFields);
 if(!input)throw Error("UV022_GATEOUT_SHAPE");
 const s=gateRecord(input.scheduled,gateScheduledFields),o=gateRecord(input.outcome,gateOutcomeFields);
 if(!s||!o)throw Error("UV022_GATEOUT_SHAPE");
 if(input.schema!=="v39.phase5.amendment-e-gateout-first-cycle-candidate.v1"||!gateSha(input.frozenSourceOriginalSha256)||typeof input.flightInstanceId!=="string"||!/^[A-Za-z0-9_.:|-]{5,200}$/.test(input.flightInstanceId)||typeof input.horizon!=="string"||!Object.hasOwn(gateOffsets,input.horizon))throw Error("UV022_GATEOUT_SCOPE");
 if(typeof input.operatingLegIdentityExternallyVerified!=="boolean"||typeof s.externallyVerifiedGateOutMeaning!=="boolean"||typeof o.externallyVerifiedActualOnly!=="boolean"||typeof o.recoveryGraceElapsed!=="boolean"||!["SCHEDULED_GATE_OUT","GENERAL_SCHEDULED_DEPARTURE","SCHEDULED_WHEELS_OFF","UNKNOWN"].includes(s.milestone)||!["OPERATED","CONFIRMED_CANCELLED","UNKNOWN"].includes(o.operation)||!["ACTUAL_GATE_OUT","ACTUAL_WHEELS_OFF","ADSBLOL_TAKEOFF_PROXY","ESTIMATED_RUNWAY_OR_REVISED_SCHEDULE","NO_EVENT"].includes(o.event)||(s.evidenceSha256!==null&&!gateSha(s.evidenceSha256))||(o.evidenceSha256!==null&&!gateSha(o.evidenceSha256)))throw Error("UV022_GATEOUT_EVIDENCE");
 const native=gateClock(input.selectedNativeTUtc),issued=gateClock(input.preIssuedAtUtc),available=gateClock(input.originalSourceAvailableAtUtc),cutoff=native-gateOffsets[input.horizon];
 // PRE is admissible only strictly before its immutable scientific cutoff.
 // An issuance exactly at cutoff cannot be revived by a later POST assessment.
 if(available>issued||issued>=cutoff)throw Error("UV022_GATEOUT_PRE_NOT_AS_OF");
 const scheduled=s.utc===null?null:gateClock(s.utc),actual=o.actualUtc===null?null:gateClock(o.actualUtc),observed=o.firstAvailableAtUtc===null?null:gateClock(o.firstAvailableAtUtc);
 if(actual!==null&&(observed===null||observed<actual)||o.operation==="CONFIRMED_CANCELLED"&&(actual!==null||o.event!=="NO_EVENT"||observed===null||!o.evidenceSha256)||(o.event==="NO_EVENT")!==(actual===null))throw Error("UV022_GATEOUT_CONTRADICTORY_EVENT");
 let status,delay=null;
 if(!input.operatingLegIdentityExternallyVerified)status="OPERATING_LEG_IDENTITY_UNVERIFIED";
 else if(o.operation==="CONFIRMED_CANCELLED")status="CANCELLATION_SEPARATE_OUTCOME";
 else if(scheduled===null||scheduled!==native||s.milestone!=="SCHEDULED_GATE_OUT"||!s.externallyVerifiedGateOutMeaning||!s.evidenceSha256)status="SCHEDULED_GATE_OUT_SEMANTICS_UNVERIFIED";
 else if(o.event==="NO_EVENT")status=o.recoveryGraceElapsed?"CENSORED_GATE_OUT_EVIDENCE_MISSING":"PENDING_GATE_OUT_EVIDENCE";
 else if(o.event!=="ACTUAL_GATE_OUT")status="OUTCOME_NOT_ACTUAL_GATE_OUT";
 else if(!o.externallyVerifiedActualOnly||!o.evidenceSha256||o.evidenceSha256===s.evidenceSha256||o.evidenceSha256===input.frozenSourceOriginalSha256||o.operation!=="OPERATED")status="ACTUAL_GATE_OUT_SEMANTICS_UNVERIFIED";
 else if(actual<=issued)status="EARLY_ACTUAL_EVENT_BEFORE_PRE_ISSUE";
 else{status="MATCHED_ACTUAL_GATE_OUT_CANDIDATE";delay=(actual-scheduled)/60000;}
 return Object.freeze({status,metric:"actual_gate_out_minus_originally_scheduled_gate_out_minutes",horizon:input.horizon,cutoffUtc:new Date(cutoff).toISOString(),candidateDelayMinutes:delay,hasNumericalCandidate:delay!==null,isLeadingT6Candidate:input.horizon==="T-6h",physicalMilestoneIndependentlyCertifiedByThisFunction:false,authorizedForModelTrainingOrPrimaryHeadline:false});
}

// Phase 7B collection-side quality accounting for the existing Amendment E
// candidate assessor. It does not create a new physical POST label, storage
// table, model release, reviewer, or independent certification. Each horizon
// remains its own immutable PRE clock; T24 absence never vetoes a lawful T6.
// A conflicting physical outcome for one leg is not resolved first-wins.
export function reconcileGateOutHorizonCandidates(candidates){
 const size=Array.isArray(candidates)&&Object.getPrototypeOf(candidates)===Array.prototype?
  Object.getOwnPropertyDescriptor(candidates,"length")?.value:null;
 if(!Number.isSafeInteger(size)||size>9)throw Error("UV022_GATEOUT_COHORT_SCOPE");
 const expected=["T-24h","T-6h","T-90m"],verified=new Map(),conflicted=new Set(),identities=new Set();
 // Record substantive physical evidence before quarantining duplicate
 // horizon rows. Discarding a conflicting comparator must not discard its
 // independently reviewed contradiction to the same leg's physical event.
 const physicalActuals=new Set(),physicalSchedules=new Set(),nativeClocks=new Set();
 let cancelled=false;
 // Only peers with actual gate-out evidence, a pending/censored physical
 // outcome or a genuine cancellation can contradict physical leg identity.
 // An unrelated optional wheels-off/ADS-B/schedule proxy cannot veto T-6.
 const scopedGateOutStatuses=new Set([
  "MATCHED_ACTUAL_GATE_OUT_CANDIDATE","PENDING_GATE_OUT_EVIDENCE",
  "CENSORED_GATE_OUT_EVIDENCE_MISSING","CANCELLATION_SEPARATE_OUTCOME"
 ]);
 let rejected=0,duplicates=0,conflicts=0;
 // A malformed optional horizon must not invoke an accessor/iterator and
 // erase an independent T-6 physical candidate from the review page.
 for(let index=0;index<size;index++){
  let p,s,o,assessed,wire;
  try{
   const slot=Object.getOwnPropertyDescriptor(candidates,String(index));
   if(!slot?.enumerable||!Object.hasOwn(slot,"value"))throw Error("UV022_GATEOUT_COHORT_SLOT");
   const raw=slot.value;
   p=gateRecord(raw,gateInputFields);
   s=p&&gateRecord(p.scheduled,gateScheduledFields);
   o=p&&gateRecord(p.outcome,gateOutcomeFields);
   if(!p||!s||!o)throw Error("UV022_GATEOUT_COHORT_EVIDENCE");
   // Both the standalone assessor and cohort comparison must see the SAME
   // descriptor-projected evidence. A mutating Proxy cannot supply one
   // actual event for the individual assessment and another for grouping.
   assessed=assessPhysicalGateOut(Object.freeze({...p,scheduled:s,outcome:o}));
   wire=JSON.stringify([p.schema,p.frozenSourceOriginalSha256,
    p.flightInstanceId,p.horizon,p.selectedNativeTUtc,p.preIssuedAtUtc,
    p.originalSourceAvailableAtUtc,p.operatingLegIdentityExternallyVerified,s,o]);
  }catch{rejected++;continue}
  if(scopedGateOutStatuses.has(assessed.status)){
   identities.add(p.flightInstanceId);nativeClocks.add(p.selectedNativeTUtc);
   if(assessed.status==="MATCHED_ACTUAL_GATE_OUT_CANDIDATE"){
    physicalActuals.add(o.actualUtc);physicalSchedules.add(s.utc);
   }else if(assessed.status==="CANCELLATION_SEPARATE_OUTCOME")cancelled=true;
  }
  const h=p.horizon;
  if(conflicted.has(h)){rejected++;continue}
  const prior=verified.get(h);
  if(prior){
   if(prior.wire===wire)duplicates++;
   else{verified.delete(h);conflicted.add(h);conflicts++;rejected+=2;}
  }else verified.set(h,{wire,assessed});
 }
 const matched=[...verified.values()].filter(x=>x.assessed.status==="MATCHED_ACTUAL_GATE_OUT_CANDIDATE");
 const identityConflict=identities.size>1,physicalConflict=physicalActuals.size>1;
 // The original frozen native T must agree across meaningful physical
 // gate-out candidates and already-qualified pending/censored peer scopes.
 // A proxy (wheels-off/ADS-B/revised schedule) is explicitly NOT a physical
 // gate-out candidate: it remains optional and cannot veto a lawful T-6.
 // Standalone PRE evidence is never retroactively invalidated.

 const nativeClockConflict=nativeClocks.size>1;
 // A confirmed cancelled service cannot also have a qualified operated
 // physical event for the same immutable operating leg. Keep the separate
 // cancellation disposition but do not turn either assertion into truth.
 const operationConflict=physicalActuals.size>0&&cancelled;
 // A qualified physical outcome must share the SAME originally scheduled
 // gate-out time across horizons; do not manufacture incomparable delays.
 // Unqualified proxy-only and absent comparator peers remain optional.
 const originalScheduleConflict=physicalSchedules.size>1;
 const results=Object.fromEntries(expected.map(h=>{
  const v=verified.get(h),status=conflicted.has(h)?"HORIZON_CONFLICT":
   v?v.assessed.status:"NOT_OBSERVED";
  return [h,Object.freeze({status,candidateDelayMinutes:
   !identityConflict&&!nativeClockConflict&&!physicalConflict&&!operationConflict&&!originalScheduleConflict&&!conflicted.has(h)&&
    status==="MATCHED_ACTUAL_GATE_OUT_CANDIDATE"?v.assessed.candidateDelayMinutes:null})];
 }));
 // Actual physical event candidate counts and honest censoring are
 // separate from independently certified labels. One unobserved optional
 // horizon does not erase a valid original T6 source-backed candidate.
 const scopedObserved=Object.values(results).filter(x=>x.status!=="NOT_OBSERVED"),
  numericCandidates=scopedObserved.filter(x=>x.candidateDelayMinutes!==null),
  pendingPhysical=scopedObserved.filter(x=>x.status==="PENDING_GATE_OUT_EVIDENCE"),
  censoredPhysical=scopedObserved.filter(x=>x.status==="CENSORED_GATE_OUT_EVIDENCE_MISSING"),
  cancellationSeparate=scopedObserved.filter(x=>x.status==="CANCELLATION_SEPARATE_OUTCOME");
 const observedHorizonAccounting=Object.freeze({
  selectedHorizonSlots:expected.length,
  presentHorizonDispositionSlots:scopedObserved.length,
  exactReviewedHorizonRows:verified.size,
  conflictedHorizonSlots:scopedObserved.filter(x=>x.status==="HORIZON_CONFLICT").length,
  absentOptionalHorizonSlots:expected.length-scopedObserved.length,
  consistentNumericalGateOutCandidates:numericCandidates.length,
  pendingOriginalGateOut:pendingPhysical.length,
  censoredOriginalGateOut:censoredPhysical.length,
  cancellationSeparateCount:cancellationSeparate.length,
  sameOperatedLegScientificAcceptance:false,
  actualPhysicalLabelsIndependentlyCertified:0,
  eligibleDatasetRowsHere:0
 });
 return Object.freeze({
  status:identityConflict?"OPERATING_LEG_IDENTITY_CONFLICT":
   physicalConflict?"PHYSICAL_OUTCOME_CROSS_HORIZON_CONFLICT":
   operationConflict?"PHYSICAL_OPERATION_CROSS_HORIZON_CONFLICT":
   originalScheduleConflict?"ORIGINAL_GATE_OUT_SCHEDULE_CROSS_HORIZON_CONFLICT":
   nativeClockConflict?"ORIGINAL_NATIVE_T_CROSS_HORIZON_CONFLICT":
   rejected||conflicts?"PHYSICAL_COHORT_PARTIAL_CANDIDATES_ONLY":
   matched.length?"PHYSICAL_COHORT_CANDIDATES_ONLY":"PHYSICAL_COHORT_UNQUALIFIED",
  observed:size,reviewed:verified.size,
  rejected,duplicates,conflicts,identityConflict,nativeClockConflict,physicalConflict,operationConflict,originalScheduleConflict,
  primary:results["T-6h"],update:results["T-90m"],
  comparator:results["T-24h"],horizonResults:Object.freeze(results),
  observedHorizonAccounting,
  physicalGateOutIndependentlyCertified:false,
  authorizedTrainingLabels:0,providerCalls:0,databaseWrites:0
 });
}

// F029/F042: temporary bridge to the ORIGINAL continuous Packet B target
// builder. The protected owner must authenticate the exact physical source
// and mapping independently. This function does not establish that trust,
// settle a PRE fragment, grant a rights profile, or persist anything.
const physicalMappingFields=["releaseRowId","derivedPacketSha256","flightInstanceId",
 "frozenSourceOriginalSha256","selectedNativeTUtc","preIssuedAtUtc","horizon",
 "mappingCreatedAtUtc","mappingExpiresAtUtc","sourceExpiresAtUtc","outcomeExpiresAtUtc",
 "scheduleObservedAtUtc","sourceObservationCount"];
const realPhysicalSha=x=>gateSha(x)&&!/^([a-f0-9])\1{63}$/.test(x);
// The native target owner authenticates this exact descriptor-projected
// tuple, never JSON-normalized provider objects or accessor-derived values.
export function snapshotReviewedPhysicalEvidence(raw){
 const envelope=gateRecord(raw,["candidate","mapping"]);
 const p=envelope&&gateRecord(envelope.candidate,gateInputFields);
 const m=envelope&&gateRecord(envelope.mapping,physicalMappingFields);
 const s=p&&gateRecord(p.scheduled,gateScheduledFields),o=p&&gateRecord(p.outcome,gateOutcomeFields);
 const primitive=v=>v===null||typeof v==="string"||typeof v==="boolean"||
  typeof v==="number"&&Number.isFinite(v)&&!Object.is(v,-0);
 if(!p||!m||!s||!o||
  !Object.entries(p).every(([k,v])=>k==="scheduled"||k==="outcome"||primitive(v))||
  ![m,s,o].every(r=>Object.values(r).every(primitive)))
  throw Error("P7_PHYSICAL_TARGET_READBACK_REQUIRED");
 return Object.freeze({candidate:Object.freeze({...p,scheduled:s,outcome:o}),mapping:m});
}
export function prepareReviewedPhysicalTargetObservation({candidate,mapping,derivedPacketSha256,observedAtUtc,censoring}){
 const p=gateRecord(candidate,gateInputFields),m=gateRecord(mapping,physicalMappingFields);
 const s=p&&gateRecord(p.scheduled,gateScheduledFields),o=p&&gateRecord(p.outcome,gateOutcomeFields);
 const need=(ok,c)=>{if(!ok)throw Error("UV022_PHYSICAL_TARGET_"+c)};
 need(p&&s&&o&&m,"SHAPE");
 const stable=Object.freeze({...p,scheduled:s,outcome:o}),assessment=assessPhysicalGateOut(stable);
 need(uuid.test(m.releaseRowId??"")&&realPhysicalSha(derivedPacketSha256)&&
  m.derivedPacketSha256===derivedPacketSha256&&m.horizon==="T-6h"&&
  ["flightInstanceId","frozenSourceOriginalSha256","selectedNativeTUtc","preIssuedAtUtc","horizon"].every(k=>m[k]===p[k])&&
  realPhysicalSha(p.frozenSourceOriginalSha256)&&realPhysicalSha(s.evidenceSha256)&&
  p.operatingLegIdentityExternallyVerified===true&&s.externallyVerifiedGateOutMeaning===true&&
  s.milestone==="SCHEDULED_GATE_OUT"&&s.utc===p.selectedNativeTUtc,"MAPPING_BINDING");
 const now=gateClock(observedAtUtc),created=gateClock(m.mappingCreatedAtUtc),expires=gateClock(m.mappingExpiresAtUtc),
  sourceExpiry=gateClock(m.sourceExpiresAtUtc),outcomeExpiry=gateClock(m.outcomeExpiresAtUtc),
  scheduleSeen=gateClock(m.scheduleObservedAtUtc),issued=gateClock(p.preIssuedAtUtc);
 need(scheduleSeen<=gateClock(p.originalSourceAvailableAtUtc)&&scheduleSeen<=issued&&issued<=created&&
  created<=now&&now<expires&&expires<=Math.min(sourceExpiry,outcomeExpiry)&&
  expires-created<=86400000,"CUSTODY_WINDOW");
 need(Number.isSafeInteger(m.sourceObservationCount)&&m.sourceObservationCount>=1&&m.sourceObservationCount<=64,"OBSERVATION_COUNT");
 const status=assessment.status,observed=status==="MATCHED_ACTUAL_GATE_OUT_CANDIDATE";
 // A reviewed recovery-grace assertion cannot logically be mature before
 // the original scheduled gate-out. Do not invent or change the signed
 // grace length; the independent reviewer still owns that later boundary.
 need(status!=="CENSORED_GATE_OUT_EVIDENCE_MISSING"||now>=gateClock(p.selectedNativeTUtc),"PREMATURE_CENSORING");
 const expected=observed?"observed":status==="PENDING_GATE_OUT_EVIDENCE"?"not_due":
  ["CENSORED_GATE_OUT_EVIDENCE_MISSING","CANCELLATION_SEPARATE_OUTCOME"].includes(status)?"censored":"missing";
 // The existing strict caller may bind a target-specific packet disposition.
 // A separately reviewed physical target derives its own disposition instead.
 // Never use a conditional timetable outcome as physical censoring evidence.
 need(censoring===undefined||censoring===expected,"CENSORING_BINDING");
 if(o.firstAvailableAtUtc!==null)need(gateClock(o.firstAvailableAtUtc)<=now,"FUTURE_OUTCOME");
 if(observed)need(realPhysicalSha(o.evidenceSha256)&&m.sourceObservationCount>=2&&
  gateClock(o.firstAvailableAtUtc)>scheduleSeen,"INDEPENDENT_OBSERVATION");
 return Object.freeze({releaseRowId:m.releaseRowId,scheduledGateOutUtc:s.utc,
  actualGateOutUtc:observed?o.actualUtc:null,scheduleObservedAtUtc:m.scheduleObservedAtUtc,
  actualObservedAtUtc:observed?o.firstAvailableAtUtc:null,scheduleObservationEvidenceSha256:s.evidenceSha256,
  actualObservationEvidenceSha256:observed?o.evidenceSha256:null,sourceObservationCount:m.sourceObservationCount,
  mappingCreatedAtUtc:m.mappingCreatedAtUtc,mappingExpiresAtUtc:m.mappingExpiresAtUtc,
  derivedAtUtc:observedAtUtc,censoring:expected});
}
