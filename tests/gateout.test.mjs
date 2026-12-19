import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {assessPhysicalGateOut,reconcileGateOutHorizonCandidates} from "../server/collection/post.mjs";
const h=x=>createHash("sha256").update(x).digest("hex"),t=Date.parse("2026-12-15T20:00:00.000Z"),iso=n=>new Date(n).toISOString();
function sample(delta=0){return {schema:"v39.phase5.amendment-e-gateout-first-cycle-candidate.v1",frozenSourceOriginalSha256:h("original"),flightInstanceId:"leg:synthetic",horizon:"T-6h",selectedNativeTUtc:iso(t),preIssuedAtUtc:iso(t-21600000-60000),originalSourceAvailableAtUtc:iso(t-21600000-120000),operatingLegIdentityExternallyVerified:true,scheduled:{utc:iso(t),milestone:"SCHEDULED_GATE_OUT",externallyVerifiedGateOutMeaning:true,evidenceSha256:h("schedule")},outcome:{operation:"OPERATED",event:"ACTUAL_GATE_OUT",actualUtc:iso(t+delta),firstAvailableAtUtc:iso(t+delta+1000),externallyVerifiedActualOnly:true,evidenceSha256:h("actual"),recoveryGraceElapsed:false}};}
test("Amendment E exact signed fractional physical gate-out delay",()=>{
 for(const d of [-900001,-899999,0,899999,900000]){const r=assessPhysicalGateOut(sample(d));assert.equal(r.candidateDelayMinutes,d/60000);assert.equal(r.hasNumericalCandidate,true);assert.equal(r.physicalMilestoneIndependentlyCertifiedByThisFunction,false);}
});
test("no movement estimate, airborne proxy, generic schedule, same evidence or missing outcome becomes physical truth",()=>{
 for(const event of ["ACTUAL_WHEELS_OFF","ADSBLOL_TAKEOFF_PROXY","ESTIMATED_RUNWAY_OR_REVISED_SCHEDULE"]){const x=sample();x.outcome.event=event;assert.equal(assessPhysicalGateOut(x).candidateDelayMinutes,null);}
 const a=sample();a.scheduled.milestone="GENERAL_SCHEDULED_DEPARTURE";assert.equal(assessPhysicalGateOut(a).status,"SCHEDULED_GATE_OUT_SEMANTICS_UNVERIFIED");
 const b=sample();b.outcome.evidenceSha256=b.frozenSourceOriginalSha256;assert.equal(assessPhysicalGateOut(b).status,"ACTUAL_GATE_OUT_SEMANTICS_UNVERIFIED");
 const c=sample();Object.assign(c.outcome,{event:"NO_EVENT",actualUtc:null,firstAvailableAtUtc:null,evidenceSha256:null});assert.equal(assessPhysicalGateOut(c).status,"PENDING_GATE_OUT_EVIDENCE");c.outcome.recoveryGraceElapsed=true;assert.equal(assessPhysicalGateOut(c).status,"CENSORED_GATE_OUT_EVIDENCE_MISSING");
 const d=sample();Object.assign(d.outcome,{operation:"CONFIRMED_CANCELLED",event:"NO_EVENT",actualUtc:null});assert.equal(assessPhysicalGateOut(d).status,"CANCELLATION_SEPARATE_OUTCOME");
 const e=sample(-22000000);assert.equal(assessPhysicalGateOut(e).status,"EARLY_ACTUAL_EVENT_BEFORE_PRE_ISSUE");
 const f=sample();f.preIssuedAtUtc=iso(t-21600000+1);assert.throws(()=>assessPhysicalGateOut(f),/PRE_NOT_AS_OF/);
});

test("F029/S024: exact scientific cutoff is not prospective for any PRE horizon",()=>{
 const offset={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
 for(const [horizon,ms] of Object.entries(offset)){
  const x=sample();x.horizon=horizon;
  x.preIssuedAtUtc=iso(t-ms);
  x.originalSourceAvailableAtUtc=iso(t-ms-1);
  assert.throws(()=>assessPhysicalGateOut(x),/PRE_NOT_AS_OF/,horizon+" exact cutoff");
  x.preIssuedAtUtc=iso(t-ms-1);
  assert.equal(assessPhysicalGateOut(x).status,"MATCHED_ACTUAL_GATE_OUT_CANDIDATE",horizon+" one millisecond before");
  x.originalSourceAvailableAtUtc=iso(t-ms);
  assert.throws(()=>assessPhysicalGateOut(x),/PRE_NOT_AS_OF/,horizon+" source after issue");
 }
});

test("F029/F042: exact Amendment E gate-out candidate refuses hidden source contents and accessor substitution",()=>{
 let getters=0;
 const hidden=sample();Object.defineProperty(hidden.scheduled,"rawProviderResponse",{value:"private-source",enumerable:false});
 const external=sample();external.outcome.unreviewedSource="forbidden";
 const top=sample();Object.defineProperty(top,"secret",{value:"private",enumerable:false});
 const accessor=sample();Object.defineProperty(accessor.outcome,"actualUtc",{enumerable:true,get(){getters++;return iso(t)}});
 const inherited=sample();Object.setPrototypeOf(inherited.scheduled,{raw:"foreign"});
 const symbols=sample();symbols.outcome[Symbol("private-source")]="leaked";
 const tests=[hidden,external,top,accessor,inherited,symbols];
 for(const candidate of tests)assert.throws(()=>assessPhysicalGateOut(candidate),/UV022_GATEOUT_SHAPE/);
 assert.equal(getters,0);
 const accepted=assessPhysicalGateOut(sample(-90000));
 assert.equal(accepted.candidateDelayMinutes,-1.5);
 assert.equal(accepted.physicalMilestoneIndependentlyCertifiedByThisFunction,false);
 assert.equal(accepted.authorizedForModelTrainingOrPrimaryHeadline,false);
});
test("F029/F042: no fallback from source-shaped milestone or accessor to physical truth",()=>{
 const x=sample();
 Object.defineProperty(x.outcome,"evidenceSha256",{enumerable:true,get(){throw Error("private source read") }});
 assert.throws(()=>assessPhysicalGateOut(x),/UV022_GATEOUT_SHAPE/);
 const y=sample();y.scheduled.utc=undefined;
 assert.throws(()=>assessPhysicalGateOut(y),/UV022_GATEOUT_CLOCK/);
});


test("F029 I287/T284: cross-horizon cancellation contradicts a matched actual event, but missing comparators do not veto T6",()=>{
 const t6=sample(600000),t90=sample(600000);
 t90.horizon="T-90m";t90.preIssuedAtUtc=iso(t-5400000-60000);t90.originalSourceAvailableAtUtc=iso(t-5400000-120000);
 const matched=reconcileGateOutHorizonCandidates([t6,t90]);assert.equal(matched.primary.candidateDelayMinutes,10);assert.equal(matched.update.candidateDelayMinutes,10);assert.equal(matched.operationConflict,false);assert.equal(matched.comparator.status,"NOT_OBSERVED");
 const cancelled=structuredClone(t90);Object.assign(cancelled.outcome,{operation:"CONFIRMED_CANCELLED",event:"NO_EVENT",actualUtc:null,firstAvailableAtUtc:iso(t+600000),evidenceSha256:h("cancelled")});
 const conflict=reconcileGateOutHorizonCandidates([t6,cancelled]);assert.equal(conflict.status,"PHYSICAL_OPERATION_CROSS_HORIZON_CONFLICT");assert.equal(conflict.operationConflict,true);assert.equal(conflict.primary.candidateDelayMinutes,null);assert.equal(conflict.update.status,"CANCELLATION_SEPARATE_OUTCOME");assert.equal(conflict.authorizedTrainingLabels,0);
 const pending=structuredClone(t90);Object.assign(pending.outcome,{operation:"UNKNOWN",event:"NO_EVENT",actualUtc:null,firstAvailableAtUtc:null,evidenceSha256:null});
 const independent=reconcileGateOutHorizonCandidates([t6,pending]);assert.equal(independent.primary.candidateDelayMinutes,10);assert.equal(independent.operationConflict,false);
});

test("F029/Amendment E I312/T309: cross-horizon frozen native-T drift quarantines numeric candidates",()=>{
 const primary=sample(600000),update=sample(600000);
 update.horizon="T-90m";update.preIssuedAtUtc=iso(t-5400000-60000);
 update.originalSourceAvailableAtUtc=iso(t-5400000-120000);
 const pending=structuredClone(update);
 Object.assign(pending.outcome,{operation:"UNKNOWN",event:"NO_EVENT",actualUtc:null,firstAvailableAtUtc:null,evidenceSha256:null});
 const good=reconcileGateOutHorizonCandidates([primary,pending]);
 assert.equal(good.nativeClockConflict,false);
 assert.equal(good.primary.candidateDelayMinutes,10);
 assert.equal(good.update.status,"PENDING_GATE_OUT_EVIDENCE");
 const shifted=t+10*60000,foreign=structuredClone(pending);
 foreign.selectedNativeTUtc=iso(shifted);
 foreign.scheduled.utc=iso(shifted);
 foreign.preIssuedAtUtc=iso(shifted-5400000-60000);
 foreign.originalSourceAvailableAtUtc=iso(shifted-5400000-120000);
 const drift=reconcileGateOutHorizonCandidates([primary,foreign]);
 assert.equal(drift.status,"ORIGINAL_NATIVE_T_CROSS_HORIZON_CONFLICT");
 assert.equal(drift.nativeClockConflict,true);
 assert.equal(drift.primary.status,"MATCHED_ACTUAL_GATE_OUT_CANDIDATE");
 assert.equal(drift.primary.candidateDelayMinutes,null);
 assert.equal(drift.update.status,"PENDING_GATE_OUT_EVIDENCE");
 assert.equal(drift.authorizedTrainingLabels,0);
 const latest=structuredClone(foreign);latest.outcome=structuredClone(update.outcome);
 const pair=reconcileGateOutHorizonCandidates([primary,latest]);
 assert.equal(pair.nativeClockConflict,true);
 // Existing fully observed schedule disagreement retains its prior
 // specific diagnosis; the new clock diagnosis covers pending peers.
 assert.equal(pair.status,"ORIGINAL_GATE_OUT_SCHEDULE_CROSS_HORIZON_CONFLICT");
 assert.equal(pair.primary.candidateDelayMinutes,null);
 assert.equal(pair.update.candidateDelayMinutes,null);
 // An independently observed but physically unqualified proxy, with a
 // retimed schedule, does not become a gate-out candidate or block T6.
 const proxy=structuredClone(foreign);
 proxy.outcome=structuredClone(update.outcome);
 proxy.outcome.event="ACTUAL_WHEELS_OFF";
 const optional=reconcileGateOutHorizonCandidates([primary,proxy]);
 assert.equal(optional.nativeClockConflict,false);
 assert.equal(optional.primary.candidateDelayMinutes,10);
 assert.equal(optional.update.status,"OUTCOME_NOT_ACTUAL_GATE_OUT");
 assert.equal(optional.update.candidateDelayMinutes,null);
 assert.equal(reconcileGateOutHorizonCandidates([primary]).primary.candidateDelayMinutes,10);
});

test("F029 I312/T309: foreign unqualified physical proxy cannot veto lawful T6",()=>{
 const primary=sample(600000),proxy=sample(600000);
 proxy.horizon="T-90m";
 proxy.preIssuedAtUtc=iso(t-5400000-60000);
 proxy.originalSourceAvailableAtUtc=iso(t-5400000-120000);
 proxy.flightInstanceId="leg:unrelated-proxy-only";
 proxy.outcome.event="ADSBLOL_TAKEOFF_PROXY";
 const result=reconcileGateOutHorizonCandidates([primary,proxy]);
 assert.equal(result.identityConflict,false);
 assert.equal(result.primary.candidateDelayMinutes,10);
 assert.equal(result.update.status,"OUTCOME_NOT_ACTUAL_GATE_OUT");
 assert.equal(result.update.candidateDelayMinutes,null);
 // A different physical cancellation identity IS a substantive contradiction.
 proxy.outcome={...proxy.outcome,operation:"CONFIRMED_CANCELLED",event:"NO_EVENT",
  actualUtc:null,firstAvailableAtUtc:iso(t+600000),evidenceSha256:h("cancelled")};
 const meaningful=reconcileGateOutHorizonCandidates([primary,proxy]);
 assert.equal(meaningful.identityConflict,true);
 assert.equal(meaningful.primary.candidateDelayMinutes,null);
 assert.equal(meaningful.status,"OPERATING_LEG_IDENTITY_CONFLICT");
});

test("F029/F042: malformed optional physical horizon cannot execute an array getter or erase T-6",()=>{
 const selected=sample(600000),peers=[selected,sample()];
 let getterCalls=0,iteratorCalls=0;
 Object.defineProperty(peers,"1",{enumerable:true,configurable:true,get(){
  getterCalls++;throw Error("malformed optional physical source");
 }});
 Object.defineProperty(peers,Symbol.iterator,{value(){iteratorCalls++;throw Error("unreviewed iterable");}});
 const result=reconcileGateOutHorizonCandidates(peers);
 assert.equal(getterCalls,0);
 assert.equal(iteratorCalls,0);
 assert.equal(result.observed,2);
 assert.equal(result.reviewed,1);
 assert.equal(result.rejected,1);
 assert.equal(result.primary.candidateDelayMinutes,10);
 assert.equal(result.update.status,"NOT_OBSERVED");
 assert.equal(result.authorizedTrainingLabels,0);
});

test("F029/I287/T284: conflicting same-horizon actual events cannot disappear before cross-horizon physical reconciliation",()=>{
 const primary=sample(600000),update=sample(600000);
 update.horizon="T-90m";update.preIssuedAtUtc=iso(t-5400000-60000);
 update.originalSourceAvailableAtUtc=iso(t-5400000-120000);
 const differing=structuredClone(update);
 differing.outcome.actualUtc=iso(t+1200000);differing.outcome.firstAvailableAtUtc=iso(t+1201000);
 differing.outcome.evidenceSha256=h("conflicting actual");
 for(const page of [[primary,update,differing],[differing,primary,update],[update,differing,primary]]){
  const result=reconcileGateOutHorizonCandidates(page);
  assert.equal(result.physicalConflict,true);
  assert.equal(result.status,"PHYSICAL_OUTCOME_CROSS_HORIZON_CONFLICT");
  assert.equal(result.primary.candidateDelayMinutes,null);
  assert.equal(result.update.status,"HORIZON_CONFLICT");
  assert.equal(result.authorizedTrainingLabels,0);
 }
 // The same problem arises when conflicting comparator rows include
 // an independently reviewed cancellation versus actual gate-out.
 const cancelled=structuredClone(update);
 Object.assign(cancelled.outcome,{operation:"CONFIRMED_CANCELLED",event:"NO_EVENT",actualUtc:null,
  firstAvailableAtUtc:iso(t+2000000),evidenceSha256:h("cancelled")});
 const conflict=reconcileGateOutHorizonCandidates([primary,cancelled,update]);
 assert.equal(conflict.operationConflict,true);
 assert.equal(conflict.primary.candidateDelayMinutes,null);
 // Unqualified proxies remain non-blocking even if their own horizon conflicts.
 const proxy=structuredClone(update);proxy.outcome.event="ACTUAL_WHEELS_OFF";
 const proxy2=structuredClone(differing);proxy2.outcome.event="ADSBLOL_TAKEOFF_PROXY";
 const independent=reconcileGateOutHorizonCandidates([primary,proxy,proxy2]);
 assert.equal(independent.physicalConflict,false);
 assert.equal(independent.primary.candidateDelayMinutes,10);
});

test("Physical gate-out horizon must not execute object coercion",()=>{
 let coercions=0;
 const candidate=sample();
 candidate.horizon={toString(){coercions++;return "T-6h"}};
 assert.throws(()=>assessPhysicalGateOut(candidate),/UV022_GATEOUT_SCOPE/);
 assert.equal(coercions,0);
});
