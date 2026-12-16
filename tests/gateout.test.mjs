import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {assessPhysicalGateOut} from "../server/collection/post.mjs";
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
