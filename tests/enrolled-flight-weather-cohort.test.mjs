import test from 'node:test';
import assert from 'node:assert/strict';
import {auditEnrolledCohort,validateCohortPlan} from '../scripts/audit-enrolled-flight-weather-cohort.mjs';
import {flightWeatherHorizonPlan} from '../scripts/audit-flight-weather-cutoffs.mjs';
const dep=Date.parse('2026-12-27T20:00:00.000Z'),at=dep;
const f=(n,ids=[])=>({flight:'WN'+n,date:'2026-12-27',origin:'STL',dest:'DEN',referenceDepartureUtc:new Date(dep).toISOString(),receiptIds:ids});
const plan=(flights)=>({schema:'travnr-pilot-enrolled-public-flight-cohort-v1',plannedAtUtc:new Date(dep-26*3600000).toISOString(),flights});
const replay=(offset=0,status='UNCHANGED_RETAINED_VERSION_RESEARCH_ONLY')=>({horizons:flightWeatherHorizonPlan(dep+offset,true).map(({horizon,cutoff})=>({horizon,cutoffUtc:new Date(cutoff).toISOString(),status,weatherReplay:{products:{taf:{originBoundedTafSegmentCandidates:1,destinationBoundedTafSegmentCandidates:1},metar:{originTimeCandidates:1,destinationTimeCandidates:0}}}}))});
test('all planned flights stay in each horizon denominator even if source missing or refused',()=>{
 const p=plan([f(100,['a']),f(101),f(102,['b']),f(103,['c']),f(104,['d'])]);
 const r=auditEnrolledCohort(p,{at,audit:x=>{if(x.flight==='WN102')throw Error('invalid receipt');if(x.flight==='WN103')return replay(60000);if(x.flight==='WN104')return replay(0,'SCHEDULE_REVISION_HOLD_AT_FIXED_REFERENCE_CUTOFF');return replay()}});
 for(const c of Object.values(r.byHorizon))assert.deepEqual(c,{enrolled:5,notYetDue:0,planAfterCutoff:0,noOriginal:1,receiptAuditHold:1,referenceVersionMismatch:1,sourceSelectionHold:1,unchangedOriginal:1,bothEndsBoundedTaf:1,bothEndsMetar:0});
 assert.equal(r.actualPredictionsIssued,0);assert.equal(r.customerReady,false);
});
test('pending horizons and late plan are separate; receipt changes do not alter plan fingerprint',()=>{
 const p=plan([f(100)]),b=auditEnrolledCohort(p,{at:dep-10*3600000,audit:()=>{throw Error('unexpected')}});
 assert.equal(b.byHorizon.T_MINUS_24.noOriginal,1);assert.equal(b.byHorizon.T_MINUS_6.notYetDue,1);
 const updated=plan([f(100,['a'])]);
 const c=auditEnrolledCohort(updated,{at,audit:()=>replay()});
 assert.equal(c.planSha256,b.planSha256);assert.notEqual(c.inventorySha256,b.inventorySha256);
 const late={...p,plannedAtUtc:new Date(dep-5*3600000).toISOString()};
 const d=auditEnrolledCohort(late,{at,audit:()=>replay()});
 assert.equal(d.byHorizon.T_MINUS_24.planAfterCutoff,1);assert.equal(d.byHorizon.T_MINUS_6.planAfterCutoff,1);
 assert.equal(d.byHorizon.T_MINUS_90.noOriginal,1);
});
test('duplicate flight, reused receipt, extra passenger data, invalid time refuse',()=>{
 for(const p of [plan([f(100),f(100)]),plan([f(100,['a']),f(101,['a'])]),plan([{...f(100),pnr:'REFUSED'}]),plan([{...f(100),referenceDepartureUtc:'2026-12-27T20:00:00Z'}])])
  assert.throws(()=>validateCohortPlan(p,at));
});
