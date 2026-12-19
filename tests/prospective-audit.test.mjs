import test from 'node:test';
import assert from 'node:assert/strict';
import {prospectiveObservation} from '../server/ml/prospective-observation.mjs';
import {auditProspectiveObservations} from '../server/ml/prospective-audit.mjs';
const sample=()=>prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
 sourceKind:'SYNTHETIC_EXAMPLE',flight:{operatingCarrier:'ZZ',flightNumber:'9999',origin:'STL',dest:'BOS',
 scheduledDepartureUtc:'2026-12-20T06:00:00Z'}},new Date('2026-12-20T00:00:00Z'));
test('actual synthetic system-clock event stays unqualified, with exact density denominator',()=>{
 const a=sample(),result=auditProspectiveObservations([a,a]);
 assert.equal(result.totalLines,2);assert.equal(result.accepted,2);assert.equal(result.duplicateExact,1);
 assert.equal(result.horizonCandidateCounts.T_MINUS_6,2);
 assert.equal(result.qualifiedTMinusObservations,0);
 assert.equal(result.independentlyVerifiedSourceReceipts,0);
 assert.equal(result.futureOutcomesKnown,0);
 assert.equal(result.customerReady,false);
});
test('tampering candidate horizon or backdated capture cannot become valid evidence',()=>{
 const s=sample(),changed=[{...s,horizonWindowCandidates:['T_MINUS_24']},
  {...s,observedAtUtc:'2026-12-18T00:00:00.000Z'},
  {...s,remainingMinutes:123},
  {...s,qualifiedTMinusForecast:true},
  {...s,flight:{...s.flight,passengerName:'DO NOT STORE'}}];
 const result=auditProspectiveObservations(changed);
 assert.equal(result.accepted,0);
 assert.equal(result.rejected,5);
 assert.equal(result.status,'INVALID_LOCAL_SHADOW_ROWS');
 assert.equal(result.qualifiedTMinusObservations,0);
});
test('blank journal does not imply source coverage',()=>{
 const r=auditProspectiveObservations([]);
 assert.equal(r.status,'NO_LOCAL_OBSERVATIONS');
 assert.deepEqual(r.sourceKinds,{SYNTHETIC_EXAMPLE:0,MANUAL_OPERATOR_ENTRY:0});
});
