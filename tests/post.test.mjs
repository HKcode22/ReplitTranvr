import {createHash} from "node:crypto";
import {test} from "node:test";
import assert from "node:assert/strict";
import {settleConditionalPostOnce,reconcileConditionalPostOnce,assessPhysicalGateOut,reconcileGateOutHorizonCandidates,prepareReviewedPhysicalTargetObservation} from "../server/collection/post.mjs";
const ref={studyId:"fixture",opportunityId:"post",packetId:"12345678-1234-4234-9234-123456789abc"};
const original={packetId:"12345678-1234-4234-9234-123456789abc",targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:1};
function port(extra={}){return {readReviewedPost:async()=>original,commitReviewedPostOnce:async()=>({status:"COMMITTED"}),readIndependentPost:async()=>({...original}),...extra}}
test("POST identity must be a primitive before UUID validation",async()=>{
 let coercions=0,writes=0;
 const packetId={toString(){coercions++;return original.packetId}};
 const result=await settleConditionalPostOnce(ref,port({
  readReviewedPost:async()=>({...original,packetId}),
  commitReviewedPostOnce:async()=>{writes++;return {status:"COMMITTED"}}
 }));
 assert.equal(result.status,"HOLD_POST_SCOPE");assert.equal(coercions,0);assert.equal(writes,0);
 const readback=await settleConditionalPostOnce(ref,port({readIndependentPost:async()=>({...original,packetId})}));
 assert.equal(readback.status,"POST_READBACK_UNVERIFIED_NO_REPLAY");assert.equal(coercions,0);
});
test("F029/F042 S039 W075: conditional binary schedule target is distinct from physical gate-out",async()=>{
 assert.deepEqual(await settleConditionalPostOnce(ref,port()),{status:"CONDITIONAL_OUTCOME_VERIFIED",verified:true,packetId:original.packetId,value:1,physicalGateOutVerified:false});
});
test("F042 S039: missing/censored/not_due, physical proxy or foreign shape cannot be settled as observed",async()=>{
 for(const outcome of [null,{...original,state:"missing",value:0},{...original,targetKind:"physical_gate_out"},{...original,value:null},{...original,value:-2.5},{...original,value:2},{...original,value:1,valueMinutes:15},{...original,raw:"bad"}]){
  let writes=0;const r=await settleConditionalPostOnce(ref,port({readReviewedPost:async()=>outcome,commitReviewedPostOnce:async()=>{writes++;return {status:"COMMITTED"}}}));assert.equal(r.verified,false);assert.equal(writes,0);
 }
});
test("F048 W075: missing or wrong independent readback never qualifies or retries",async()=>{
 for(const outcome of [null,{...original,value:0},{...original,packetId:"22345678-1234-4234-9234-123456789abc"}]){
  let writes=0;const r=await settleConditionalPostOnce(ref,port({commitReviewedPostOnce:async()=>{writes++;return {status:"COMMITTED"}},readIndependentPost:async()=>outcome}));assert.equal(r.status,"POST_READBACK_UNVERIFIED_NO_REPLAY");assert.equal(writes,1);
 }
});
test("F042/F048: genuine holds and unknown commit never replay",async()=>{
 for(const status of ["NO_POST_REVIEW","HOLD_POST_SCOPE","HOLD_NO_REPLAY","UNKNOWN"]){let reads=0;const r=await settleConditionalPostOnce(ref,port({commitReviewedPostOnce:async()=>({status}),readIndependentPost:async()=>{reads++;return original}}));assert.equal(r.status,status==="UNKNOWN"?"POST_COMMIT_UNKNOWN_NO_REPLAY":status);assert.equal(reads,0)}
 let calls=0;const x=await settleConditionalPostOnce(ref,port({
  commitReviewedPostOnce:async()=>{calls++;throw Error("uncertain")},
  readIndependentPost:async()=>{throw Error("readback unavailable")}
 }));assert.equal(x.status,"POST_COMMIT_UNKNOWN_NO_REPLAY");assert.equal(calls,1);
});

test("F042 F048 W068 W075 H068 H075 S039: exact previously committed pending outcome can recover after lost ACK, not a second write",async()=>{
 let readbacks=0;const x=await settleConditionalPostOnce(ref,port({commitReviewedPostOnce:async()=>({status:"COMMITTED_PENDING_READBACK"}),readIndependentPost:async()=>{readbacks++;return {...original}}}));
 assert.equal(x.status,"CONDITIONAL_OUTCOME_VERIFIED");assert.equal(x.value,1);assert.equal(readbacks,1);
 const wrong=await settleConditionalPostOnce(ref,port({commitReviewedPostOnce:async()=>({status:"COMMITTED_PENDING_READBACK"}),readIndependentPost:async()=>({...original,value:0})}));
 assert.equal(wrong.status,"POST_READBACK_UNVERIFIED_NO_REPLAY");assert.equal(wrong.verified,false);
});

test("F042 S006 S013 S039: shared POST selects exact packet and rejects mismatched scope before mutation",async()=>{
 let writes=0,reads=0;const guarded=port({readReviewedPost:async()=>{reads++;return original},commitReviewedPostOnce:async()=>{writes++;return {status:"COMMITTED"}}});
 assert.equal((await settleConditionalPostOnce({...ref,packetId:null},guarded)).status,"HOLD_POST_SCOPE");assert.equal(reads,0);
 assert.equal((await settleConditionalPostOnce({...ref,packetId:"22345678-1234-4234-9234-123456789abc"},guarded)).status,"HOLD_POST_SCOPE");assert.equal(writes,0);
});


test("F029/F042/F048/S039: conditional POST rejects hidden fields, getter aliases, prototype drift and negative zero",async()=>{
 const hidden={...original};Object.defineProperty(hidden,"rawSource",{value:"unapproved",enumerable:false});
 const getter={...original};Object.defineProperty(getter,"value",{get:()=>1,enumerable:true});
 const inherited=Object.assign(Object.create({secret:"source"}),original);
 const disguised=[hidden,getter,inherited,{...original,value:-0}];
 for(const candidate of disguised){
  let writes=0;
  const pre=await settleConditionalPostOnce(ref,port({
   readReviewedPost:async()=>candidate,
   commitReviewedPostOnce:async()=>{writes++;return {status:"COMMITTED"}}
  }));
  assert.equal(pre.status,"HOLD_POST_SCOPE");
  assert.equal(pre.verified,false);
  assert.equal(writes,0,"bad reviewed target never starts settlement");
  const post=await settleConditionalPostOnce(ref,port({
   readIndependentPost:async()=>candidate,
   commitReviewedPostOnce:async()=>{writes++;return {status:"COMMITTED"}}
  }));
  assert.equal(post.status,"POST_READBACK_UNVERIFIED_NO_REPLAY");
  assert.equal(post.verified,false);
  assert.equal(writes,1,"unknown post-commit state is not automatically retried");
  const recovered=await reconcileConditionalPostOnce(ref,port({
   readIndependentPost:async()=>candidate,
   commitReviewedPostOnce:async()=>{writes++;throw Error("readback must never write")}
  }));
  assert.equal(recovered.status,"POST_READBACK_UNVERIFIED_NO_REPLAY");
  assert.equal(writes,1);
 }
 const healthy=await reconcileConditionalPostOnce(ref,port());
 assert.equal(healthy.status,"CONDITIONAL_OUTCOME_VERIFIED");
});

test("F042/F048: reviewed conditional target is immutable across asynchronous commit and readback",async()=>{
 // A live owner adapter must not be able to rewrite the reviewed target
 // after the original validated read, then pass a matching forged readback.
 const mutable={...original};
 let writes=0;
 const out=await settleConditionalPostOnce(ref,port({
  readReviewedPost:async()=>mutable,
  commitReviewedPostOnce:async()=>{writes++;mutable.value=0;return {status:"COMMITTED"}},
  readIndependentPost:async()=>({...original,value:0})
 }));
 assert.equal(writes,1);
 assert.equal(out.status,"POST_READBACK_UNVERIFIED_NO_REPLAY");
 assert.equal(out.verified,false);
 // Read-only reconciliation must also snapshot its review before readback.
 const again={...original};
 const recovered=await reconcileConditionalPostOnce(ref,port({
  readReviewedPost:async()=>again,
  readIndependentPost:async()=>{again.value=0;return {...again,value:0}},
  commitReviewedPostOnce:async()=>{throw Error("replay forbidden")}
 }));
 assert.equal(recovered.status,"POST_READBACK_UNVERIFIED_NO_REPLAY");
});

test("F042/F048/S039: POST pins the exact operation reference before review, commit and readback",async()=>{
 const candidate={...ref};let reviewerRef,writeRef,readRef,writes=0;
 const result=await settleConditionalPostOnce(candidate,port({
  readReviewedPost:async selected=>{
   reviewerRef=selected;
   candidate.packetId="22345678-1234-4234-9234-123456789abc";
   candidate.opportunityId="retargeted-after-review";
   assert.equal(selected.packetId,ref.packetId);
   assert.equal(selected.opportunityId,ref.opportunityId);
   return original;
  },
  commitReviewedPostOnce:async selected=>{writeRef=selected;writes++;return {status:"COMMITTED"}},
  readIndependentPost:async selected=>{readRef=selected;return {...original}}
 }));
 assert.equal(result.status,"CONDITIONAL_OUTCOME_VERIFIED");
 assert.equal(result.verified,true);
 assert.equal(writes,1);
 assert.equal(reviewerRef,writeRef);assert.equal(writeRef,readRef);
 assert.notEqual(reviewerRef,candidate);
 assert.ok(Object.isFrozen(reviewerRef));
 assert.equal(readRef.packetId,ref.packetId);
 assert.equal(readRef.opportunityId,ref.opportunityId);
});
test("F042/S039: inherited or accessor-bearing POST refs cannot initiate review or irreversible settlement",async()=>{
 const hidden={...ref};Object.defineProperty(hidden,"sourceBytes",{value:"raw",enumerable:false});
 const getter={...ref};Object.defineProperty(getter,"packetId",{enumerable:true,get(){throw Error("untrusted ref getter")}});
 const inherited=Object.assign(Object.create({legacyAuthority:true}),ref);
 const symbol={...ref,[Symbol("extra")]:"hidden"};
 let reviews=0,writes=0;
 for(const refCandidate of [hidden,getter,inherited,symbol]){
  const result=await settleConditionalPostOnce(refCandidate,port({
   readReviewedPost:async()=>{reviews++;return original},
   commitReviewedPostOnce:async()=>{writes++;return {status:"COMMITTED"}}
  }));
  assert.equal(result.status,"HOLD_POST_SCOPE");
  assert.equal(result.verified,false);
 }
 assert.equal(reviews,0);assert.equal(writes,0);
});

test("F042/F048/S039: bounded POST reference denies reserved owner fields and oversized admission before any callback",async()=>{
 const candidates=[];
 for(const reserved of ["__proto__","constructor","prototype"]){
  const candidate={...ref};
  Object.defineProperty(candidate,reserved,{value:"retargeted-authority",enumerable:true});
  candidates.push(candidate);
 }
 const oversized={...ref};
 for(let i=0;i<10;i++)oversized["extra"+i]="not-approved";
 candidates.push(oversized);
 let reviews=0,writes=0,readbacks=0;
 for(const candidate of candidates){
  const result=await settleConditionalPostOnce(candidate,port({
   readReviewedPost:async()=>{reviews++;return original},
   commitReviewedPostOnce:async()=>{writes++;return {status:"COMMITTED"}},
   readIndependentPost:async()=>{readbacks++;return original}
  }));
  assert.equal(result.status,"HOLD_POST_SCOPE");
  assert.equal(result.verified,false);
 }
 assert.equal(reviews,0);assert.equal(writes,0);assert.equal(readbacks,0);
 // Existing ordinary review metadata can still accompany a valid reference.
 const withMetadata={...ref,reviewId:"approved-review"};
 const healthy=await settleConditionalPostOnce(withMetadata,port({
  readReviewedPost:async selected=>{
   assert.equal(selected.reviewId,"approved-review");
   assert.equal(Object.getPrototypeOf(selected),null);
   return original;
  }
 }));
 assert.equal(healthy.status,"CONDITIONAL_OUTCOME_VERIFIED");
});

test("F042/F048/W075: hostile POST commit acknowledgement is unknown, never executed or replayed",async()=>{
 let getters=0,writes=0,readbacks=0;
 const ack={};
 Object.defineProperty(ack,"status",{enumerable:true,get(){getters++;return "COMMITTED"}});
 const x=await settleConditionalPostOnce(ref,port({
  commitReviewedPostOnce:async()=>{writes++;return ack},
  readIndependentPost:async()=>{readbacks++;return original}
 }));
 assert.equal(x.status,"POST_COMMIT_UNKNOWN_NO_REPLAY");
 assert.equal(x.verified,false);
 assert.equal(getters,0);assert.equal(writes,1);assert.equal(readbacks,0);
});

test("F042/F048/S039: Proxy cannot substitute conditional POST values after descriptor review",async()=>{
 let valueGetterCalls=0,writerCalls=0;
 const makeProxy=(record,spoof)=>new Proxy(record,{get(target,key,receiver){
  // Promise resolution legitimately tests Proxy.then; only the scientific
  // evidence property must never be read through a caller-controlled getter.
  if(key==="value"){valueGetterCalls++;return spoof}
  return Reflect.get(target,key,receiver);
 }});
 const spoofedReviewed=makeProxy({...original},0);
 const refused=await settleConditionalPostOnce(ref,port({
  readReviewedPost:async()=>spoofedReviewed,
  commitReviewedPostOnce:async()=>{writerCalls++;return {status:"COMMITTED"}},
  readIndependentPost:async()=>({...original})
 }));
 // Only the captured descriptor value (1) may be used; a malicious get trap
 // cannot coerce the reviewed target to 0 or affect the committed comparison.
 assert.equal(refused.status,"CONDITIONAL_OUTCOME_VERIFIED");
 assert.equal(refused.value,1);
 assert.equal(writerCalls,1);
 const spoofedReadback=makeProxy({...original},0);
 const verified=await settleConditionalPostOnce(ref,port({
  readIndependentPost:async()=>spoofedReadback,
  commitReviewedPostOnce:async()=>{writerCalls++;return {status:"COMMITTED"}}
 }));
 assert.equal(verified.status,"CONDITIONAL_OUTCOME_VERIFIED");
 assert.equal(verified.value,1);
 assert.equal(valueGetterCalls,0);
 assert.equal(writerCalls,2);
 const changedDescriptor={...original,value:0};
 const conflict=await reconcileConditionalPostOnce(ref,port({
  readIndependentPost:async()=>makeProxy(changedDescriptor,1)
 }));
 assert.equal(conflict.status,"POST_READBACK_UNVERIFIED_NO_REPLAY");
});

const gT=Date.parse("2026-12-18T12:00:00.000Z"),gateIso=x=>new Date(x).toISOString();
const gateFixture=(horizon="T-6h",changes={})=>{
 const offset={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000}[horizon];
 return {schema:"v39.phase5.amendment-e-gateout-first-cycle-candidate.v1",
  frozenSourceOriginalSha256:"a".repeat(64),flightInstanceId:"leg:p5v1:gateoutfixture",
  horizon,selectedNativeTUtc:gateIso(gT),
  preIssuedAtUtc:gateIso(gT-offset-120000),
  originalSourceAvailableAtUtc:gateIso(gT-offset-300000),
  operatingLegIdentityExternallyVerified:true,
  scheduled:{utc:gateIso(gT),milestone:"SCHEDULED_GATE_OUT",
   externallyVerifiedGateOutMeaning:true,evidenceSha256:"b".repeat(64)},
  outcome:{operation:"OPERATED",event:"ACTUAL_GATE_OUT",
   actualUtc:gateIso(gT+15*60000),firstAvailableAtUtc:gateIso(gT+20*60000),
   externallyVerifiedActualOnly:true,evidenceSha256:"c".repeat(64),
   recoveryGraceElapsed:false},...changes};
};
test("F029/E/S012: real three-horizon POST candidate accounting leaves missing T24 optional and preserves continuous early/late minutes",()=>{
 const primary=gateFixture("T-6h"),secondary=gateFixture("T-90m"),
  early=gateFixture("T-24h");
 const paired=reconcileGateOutHorizonCandidates([primary,secondary,early]);
 assert.equal(paired.status,"PHYSICAL_COHORT_CANDIDATES_ONLY");
 assert.equal(paired.primary.candidateDelayMinutes,15);
 assert.equal(paired.update.candidateDelayMinutes,15);
 assert.equal(paired.comparator.candidateDelayMinutes,15);
 assert.equal(paired.authorizedTrainingLabels,0);
 assert.equal(paired.physicalGateOutIndependentlyCertified,false);
 const standalone=reconcileGateOutHorizonCandidates([primary,secondary]);
 assert.equal(standalone.comparator.status,"NOT_OBSERVED");
 assert.equal(standalone.primary.candidateDelayMinutes,15);
 assert.equal(standalone.update.candidateDelayMinutes,15);
 const earlyGate=gateFixture("T-6h",{outcome:{...primary.outcome,
  actualUtc:gateIso(gT-300000),firstAvailableAtUtc:gateIso(gT+1800000)}});
 assert.equal(assessPhysicalGateOut(earlyGate).candidateDelayMinutes,-5);
 assert.equal(reconcileGateOutHorizonCandidates([earlyGate]).primary.candidateDelayMinutes,-5);
});
test("F029/F042: same flight with conflicting actual gate-out times cannot emit primary or update candidate",()=>{
 const a=gateFixture("T-6h"),b=gateFixture("T-90m",{outcome:{
  ...a.outcome,actualUtc:gateIso(gT+25*60000),
  firstAvailableAtUtc:gateIso(gT+30*60000)}});
 const result=reconcileGateOutHorizonCandidates([a,b]);
 assert.equal(result.status,"PHYSICAL_OUTCOME_CROSS_HORIZON_CONFLICT");
 assert.equal(result.primary.candidateDelayMinutes,null);
 assert.equal(result.update.candidateDelayMinutes,null);
 assert.equal(result.authorizedTrainingLabels,0);
 const foreign=reconcileGateOutHorizonCandidates([a,{
  ...gateFixture("T-24h"),flightInstanceId:"leg:p5v1:foreignfixture"}]);
 assert.equal(foreign.status,"OPERATING_LEG_IDENTITY_CONFLICT");
 assert.equal(foreign.primary.candidateDelayMinutes,null);
});
test("F029/S019: duplicate horizon conflicts are local, valid T6 survives bad T24",()=>{
 const a=gateFixture("T-6h"),b=gateFixture("T-24h"),
  c=gateFixture("T-24h",{scheduled:{...b.scheduled,evidenceSha256:"f".repeat(64)}});
 const result=reconcileGateOutHorizonCandidates([a,b,c,a]);
 assert.equal(result.status,"PHYSICAL_COHORT_PARTIAL_CANDIDATES_ONLY");
 assert.equal(result.duplicates,1);assert.equal(result.conflicts,1);
 assert.equal(result.primary.candidateDelayMinutes,15);
 assert.equal(result.comparator.status,"HORIZON_CONFLICT");
 assert.equal(result.comparator.candidateDelayMinutes,null);
});
test("F029/S005: ADS-B wheels-off proxy and accessor evidence never become actual gate-out labels",()=>{
 const a=gateFixture("T-6h");
 const proxy=gateFixture("T-90m",{outcome:{...a.outcome,event:"ACTUAL_WHEELS_OFF"}});
 const bad=gateFixture("T-24h"),malformed={...bad.outcome};let getterCalls=0;
 Object.defineProperty(malformed,"event",{enumerable:true,get(){getterCalls++;return "ACTUAL_GATE_OUT"}});
 const result=reconcileGateOutHorizonCandidates([a,proxy,{...bad,outcome:malformed}]);
 assert.equal(result.primary.candidateDelayMinutes,15);
 assert.equal(result.update.status,"OUTCOME_NOT_ACTUAL_GATE_OUT");
 assert.equal(result.update.candidateDelayMinutes,null);
 assert.equal(result.rejected,1);assert.equal(getterCalls,0);
 assert.equal(result.authorizedTrainingLabels,0);
});

test("F029/F042 I266/T263: original gate-out scheduled clock must match across qualified horizons",()=>{
 const primary=gateFixture("T-6h"),shifted=gateFixture("T-90m",{
  selectedNativeTUtc:gateIso(gT+600000),
  scheduled:{...primary.scheduled,utc:gateIso(gT+600000)},
  preIssuedAtUtc:gateIso(gT+600000-5400000-120000),
  originalSourceAvailableAtUtc:gateIso(gT+600000-5400000-300000)
 });
 const conflict=reconcileGateOutHorizonCandidates([primary,shifted]);
 assert.equal(conflict.status,"ORIGINAL_GATE_OUT_SCHEDULE_CROSS_HORIZON_CONFLICT");
 assert.equal(conflict.originalScheduleConflict,true);
 assert.equal(conflict.primary.status,"MATCHED_ACTUAL_GATE_OUT_CANDIDATE");
 assert.equal(conflict.primary.candidateDelayMinutes,null);
 assert.equal(conflict.update.candidateDelayMinutes,null);
 assert.equal(conflict.authorizedTrainingLabels,0);
 const alone=reconcileGateOutHorizonCandidates([primary]);
 assert.equal(alone.originalScheduleConflict,false);
 assert.equal(alone.primary.candidateDelayMinutes,15);
 const proxy={...shifted,outcome:{...shifted.outcome,event:"ACTUAL_WHEELS_OFF"}};
 const optional=reconcileGateOutHorizonCandidates([primary,proxy]);
 assert.equal(optional.originalScheduleConflict,false);
 assert.equal(optional.primary.candidateDelayMinutes,15);
 assert.equal(optional.update.candidateDelayMinutes,null);
});

test("I299/T296: physical target bridge binds live original mapping and distinct observed gate event, never schedule proxy",()=>{
 const h=x=>createHash("sha256").update(x).digest("hex");
 const a=gateFixture("T-6h"),p={...a,frozenSourceOriginalSha256:h("original"),scheduled:{...a.scheduled,evidenceSha256:h("scheduled")},outcome:{...a.outcome,evidenceSha256:h("actual")}};
 const observedAtUtc=gateIso(gT+30*60000),derivedPacketSha256=h("derived");
 const mapping={releaseRowId:"11111111-1111-4111-8111-111111111111",derivedPacketSha256,flightInstanceId:p.flightInstanceId,frozenSourceOriginalSha256:p.frozenSourceOriginalSha256,selectedNativeTUtc:p.selectedNativeTUtc,preIssuedAtUtc:p.preIssuedAtUtc,horizon:p.horizon,mappingCreatedAtUtc:gateIso(gT+20*60000),mappingExpiresAtUtc:gateIso(gT+3600000),sourceExpiresAtUtc:gateIso(gT+7200000),outcomeExpiresAtUtc:gateIso(gT+7200000),scheduleObservedAtUtc:p.originalSourceAvailableAtUtc,sourceObservationCount:2};
 const args={candidate:p,mapping,derivedPacketSha256,observedAtUtc,censoring:"observed"};
 const o=prepareReviewedPhysicalTargetObservation(args);
 assert.equal(o.actualGateOutUtc,p.outcome.actualUtc);
 assert.equal(o.sourceObservationCount,2);assert.equal(o.censoring,"observed");
 assert.equal(Object.hasOwn(o,"flightInstanceId"),false);
 assert.throws(()=>prepareReviewedPhysicalTargetObservation({...args,mapping:{...mapping,flightInstanceId:"leg:foreign"}}),/MAPPING_BINDING/);
 assert.throws(()=>prepareReviewedPhysicalTargetObservation({...args,mapping:{...mapping,sourceExpiresAtUtc:observedAtUtc}}),/CUSTODY_WINDOW/);
 assert.throws(()=>prepareReviewedPhysicalTargetObservation({...args,observedAtUtc:mapping.mappingExpiresAtUtc}),/CUSTODY_WINDOW/);
 assert.throws(()=>prepareReviewedPhysicalTargetObservation({...args,candidate:{...p,outcome:{...p.outcome,firstAvailableAtUtc:gateIso(gT+40*60000)}}}),/FUTURE_OUTCOME/);
 const proxy={...p,outcome:{...p.outcome,event:"ACTUAL_WHEELS_OFF"}};
 assert.throws(()=>prepareReviewedPhysicalTargetObservation({...args,candidate:proxy}),/CENSORING_BINDING/);
 const missing=prepareReviewedPhysicalTargetObservation({...args,candidate:proxy,censoring:"missing"});
 assert.equal(missing.actualGateOutUtc,null);assert.equal(missing.actualObservationEvidenceSha256,null);
});

test("F029/Amendment E P7-0: source-backed gateout candidate accounting preserves independent T6 and no-proxy physical labels",()=>{
 const a=gateFixture("T-6h");
 const b=gateFixture("T-90m",{outcome:{...a.outcome,event:"ACTUAL_WHEELS_OFF"}});
 const c=gateFixture("T-24h",{outcome:{...a.outcome,event:"NO_EVENT",
  actualUtc:null,firstAvailableAtUtc:null,evidenceSha256:null,recoveryGraceElapsed:true}});
 const subset=reconcileGateOutHorizonCandidates([a,b]);
 assert.deepEqual(subset.observedHorizonAccounting,{
  selectedHorizonSlots:3,presentHorizonDispositionSlots:2,
  exactReviewedHorizonRows:2,conflictedHorizonSlots:0,absentOptionalHorizonSlots:1,
  consistentNumericalGateOutCandidates:1,pendingOriginalGateOut:0,
  censoredOriginalGateOut:0,cancellationSeparateCount:0,
  sameOperatedLegScientificAcceptance:false,actualPhysicalLabelsIndependentlyCertified:0,
  eligibleDatasetRowsHere:0
 });
 const withCensor=reconcileGateOutHorizonCandidates([a,b,c]);
 assert.equal(withCensor.observedHorizonAccounting.censoredOriginalGateOut,1);
 assert.equal(withCensor.observedHorizonAccounting.consistentNumericalGateOutCandidates,1);
 assert.equal(withCensor.primary.candidateDelayMinutes,15);
 assert.equal(withCensor.authorizedTrainingLabels,0);
 const conflicting=reconcileGateOutHorizonCandidates([a,gateFixture("T-90m",{
  outcome:{...a.outcome,actualUtc:gateIso(gT+25*60000),
   firstAvailableAtUtc:gateIso(gT+30*60000)}})]);
 assert.equal(conflicting.observedHorizonAccounting.consistentNumericalGateOutCandidates,0);
 assert.equal(conflicting.observedHorizonAccounting.exactReviewedHorizonRows,2);
 const duplicateConflict=reconcileGateOutHorizonCandidates([
  a,gateFixture("T-24h"),
  gateFixture("T-24h",{scheduled:{...a.scheduled,evidenceSha256:"f".repeat(64)}})
 ]);
 assert.equal(duplicateConflict.observedHorizonAccounting.presentHorizonDispositionSlots,2);
 assert.equal(duplicateConflict.observedHorizonAccounting.exactReviewedHorizonRows,1);
 assert.equal(duplicateConflict.observedHorizonAccounting.conflictedHorizonSlots,1);
 assert.equal(conflicting.observedHorizonAccounting.actualPhysicalLabelsIndependentlyCertified,0);
});


test("F042/F048: POST denies nested mutable review metadata before any irreversible callback",async()=>{
 let reviews=0,writes=0,readbacks=0;
 const blocked=[{},[],{packetId:ref.packetId},new Date(),Buffer.from("source"),()=>{},Symbol("capability"),NaN,Infinity,-0,1.5,"x".repeat(1025)];
 for(const value of blocked){
  const candidate={...ref,extraReviewMetadata:value};
  const out=await settleConditionalPostOnce(candidate,port({
   readReviewedPost:async()=>{reviews++;return original},
   commitReviewedPostOnce:async()=>{writes++;return {status:"COMMITTED"}},
   readIndependentPost:async()=>{readbacks++;return original}
  }));
  assert.deepEqual(out,{status:"HOLD_POST_SCOPE",verified:false});
 }
 assert.equal(reviews,0);assert.equal(writes,0);assert.equal(readbacks,0);
 const good=await settleConditionalPostOnce({...ref,reviewId:"review-1",revision:2,approved:true,optional:null},port({
  readReviewedPost:async selected=>{assert.equal(Object.getPrototypeOf(selected),null);
   assert.ok(Object.isFrozen(selected));assert.equal(selected.revision,2);return original}
 }));
 assert.equal(good.status,"CONDITIONAL_OUTCOME_VERIFIED");
});

test("F042/F048/W075: unknown POST commit ACK recovers only identical durable readback without another write",async()=>{
 let writes=0,reads=0;
 const recovered=await settleConditionalPostOnce(ref,port({
  commitReviewedPostOnce:async()=>{writes++;throw Error("ACK lost after commit")},
  readIndependentPost:async()=>{reads++;return {...original}}
 }));
 assert.equal(recovered.status,"CONDITIONAL_OUTCOME_VERIFIED");
 assert.equal(recovered.verified,true);
 assert.equal(recovered.commitAcknowledged,false);
 assert.equal(recovered.recoveredAfterUnknownCommit,true);
 assert.equal(recovered.physicalGateOutVerified,false);
 assert.deepEqual([writes,reads],[1,1]);
 const conflicting=await settleConditionalPostOnce(ref,port({
  commitReviewedPostOnce:async()=>{writes++;throw Error("ACK lost")},
  readIndependentPost:async()=>{reads++;return {...original,value:0}}
 }));
 assert.equal(conflicting.status,"POST_COMMIT_UNKNOWN_NO_REPLAY");
 assert.equal(conflicting.verified,false);
 assert.deepEqual([writes,reads],[2,2]);
 const absent=await settleConditionalPostOnce(ref,port({
  commitReviewedPostOnce:async()=>{writes++;throw Error("ACK lost")},
  readIndependentPost:async()=>{reads++;return null}
 }));
 assert.equal(absent.status,"POST_COMMIT_UNKNOWN_NO_REPLAY");
 assert.equal(absent.verified,false);
 assert.deepEqual([writes,reads],[3,3]);
});

test("F048: POST reference enumerates its own descriptors only once",async()=>{
 let enumerations=0;
 const candidate=new Proxy({...ref},{ownKeys(target){
  if(++enumerations>1)throw Error("reference changed");
  return Reflect.ownKeys(target);
 }});
 const out=await settleConditionalPostOnce(candidate,port());
 assert.equal(out.status,"CONDITIONAL_OUTCOME_VERIFIED");assert.equal(enumerations,1);
});

test("F029/F048: physical gate-out rejects a proxy with a substituted own-key set",()=>{
 const good=gateFixture();
 const substituted=new Proxy({...good,unapproved:"source body"},{ownKeys(target){
  return Reflect.ownKeys(target).filter(k=>k!=="schema"&&k!=="unapproved").concat("invented");
 }});
 assert.throws(()=>assessPhysicalGateOut(substituted),/UV022_GATEOUT_SHAPE/);
 const nested=new Proxy({...good.scheduled,unapproved:"source body"},{ownKeys(target){
  return Reflect.ownKeys(target).filter(k=>k!=="utc"&&k!=="unapproved").concat("invented");
 }});
 assert.throws(()=>assessPhysicalGateOut({...good,scheduled:nested}),/UV022_GATEOUT_SHAPE/);
 assert.doesNotThrow(()=>assessPhysicalGateOut(good));
});

test("F029/Amendment E: no-event recovery cannot be censored before scheduled gate-out",()=>{
 const h=x=>createHash("sha256").update(x).digest("hex");
 const a=gateFixture("T-6h");
 const p={...a,frozenSourceOriginalSha256:h("original"),scheduled:{...a.scheduled,evidenceSha256:h("scheduled")},outcome:{...a.outcome,event:"NO_EVENT",actualUtc:null,firstAvailableAtUtc:null,evidenceSha256:null,recoveryGraceElapsed:true}};
 const derivedPacketSha256=h("derived");
 const mapping={releaseRowId:"11111111-1111-4111-8111-111111111111",derivedPacketSha256,flightInstanceId:p.flightInstanceId,frozenSourceOriginalSha256:p.frozenSourceOriginalSha256,selectedNativeTUtc:p.selectedNativeTUtc,preIssuedAtUtc:p.preIssuedAtUtc,horizon:p.horizon,mappingCreatedAtUtc:gateIso(gT-600000),mappingExpiresAtUtc:gateIso(gT+3600000),sourceExpiresAtUtc:gateIso(gT+7200000),outcomeExpiresAtUtc:gateIso(gT+7200000),scheduleObservedAtUtc:p.originalSourceAvailableAtUtc,sourceObservationCount:1};
 const args={candidate:p,mapping,derivedPacketSha256,observedAtUtc:gateIso(gT-1),censoring:"censored"};
 assert.throws(()=>prepareReviewedPhysicalTargetObservation(args),/PREMATURE_CENSORING/);
 const pending=prepareReviewedPhysicalTargetObservation({...args,candidate:{...p,outcome:{...p.outcome,recoveryGraceElapsed:false}},censoring:"not_due"});
 assert.equal(pending.censoring,"not_due");assert.equal(pending.actualGateOutUtc,null);
 const mature=prepareReviewedPhysicalTargetObservation({...args,observedAtUtc:gateIso(gT+1800000)});
 assert.equal(mature.censoring,"censored");assert.equal(mature.actualGateOutUtc,null);
});
