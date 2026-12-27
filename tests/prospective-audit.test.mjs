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

test('deduplicated manual horizon coverage does not count repeated captures or synthetic examples',()=>{
 const base=sample();
 const manual={...base,sourceKind:'MANUAL_OPERATOR_ENTRY'};
 const again=prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
  sourceKind:'MANUAL_OPERATOR_ENTRY',flight:base.flight},new Date('2026-12-20T00:03:00Z'));
 const manual24=prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
  sourceKind:'MANUAL_OPERATOR_ENTRY',flight:{...base.flight,scheduledDepartureUtc:'2026-12-21T00:00:00Z'}},
  new Date('2026-12-20T00:00:00Z'));
 const report=auditProspectiveObservations([base,manual,again,manual24,again]);
 assert.equal(report.accepted,5);
 assert.equal(report.duplicateExact,1);
 assert.equal(report.uniqueManualScheduleKeys,2);
 assert.deepEqual(report.manualCandidateScheduleKeys,
  {T_MINUS_24:1,T_MINUS_6:1,T_MINUS_2:0,T_MINUS_90:0});
 assert.equal(report.horizonCandidateCounts.T_MINUS_6,4);
 assert.equal(report.qualifiedTMinusObservations,0);
 assert.equal(report.independentlyVerifiedSourceReceipts,0);
});

test('prospective T24/T6/T90 candidate coverage uses one frozen manual schedule key across clocks',()=>{
 const flight={...sample().flight};
 const mk=(when)=>prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
  sourceKind:'MANUAL_OPERATOR_ENTRY',flight},new Date(when));
 const twentyFour=mk('2026-12-19T06:00:00Z');
 const six=mk('2026-12-20T00:00:00Z');
 const ninety=mk('2026-12-20T04:30:00Z');
 const same=mk('2026-12-20T00:03:00Z');
 const result=auditProspectiveObservations([twentyFour,six,same,ninety]);
 assert.equal(result.uniqueManualScheduleKeys,1);
 assert.equal(result.manualOverlapCandidateCoverage.scheduleKeysWithAllThree,1);
 assert.equal(result.manualOverlapCandidateCoverage.scheduleKeysWithT24AndT6,1);
 assert.equal(result.manualOverlapCandidateCoverage.scheduleKeysWithT6AndT90,1);
 assert.equal(result.manualOverlapCandidateCoverage.scheduleKeysWithAnyWindow,1);
 assert.equal(result.manualOverlapCandidateCoverage.scheduleKeysOutsideAllWindows,0);
 assert.equal(result.qualifiedTMinusObservations,0);
 assert.equal(result.manualOverlapCandidateCoverage.airlineIssuedSnapshotTimestampsKnown,false);
});
test('a changed scheduled departure is a different source version, never evidence of same-leg 3 windows',()=>{
 const orig=sample().flight;
 const a=prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
  sourceKind:'MANUAL_OPERATOR_ENTRY',flight:orig},new Date('2026-12-19T06:00:00Z'));
 const b=prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
  sourceKind:'MANUAL_OPERATOR_ENTRY',
  flight:{...orig,scheduledDepartureUtc:'2026-12-20T06:15:00Z'}},
  new Date('2026-12-20T00:15:00Z'));
 const report=auditProspectiveObservations([a,b]);
 assert.equal(report.uniqueManualScheduleKeys,2);
 assert.equal(report.manualOverlapCandidateCoverage.scheduleKeysWithT24AndT6,0);
 assert.equal(report.manualOverlapCandidateCoverage.scheduleKeysWithAllThree,0);
 assert.equal(report.manualOverlapCandidateCoverage.actualQualifiedPredictionCount,0);
});
test('synthetic and out-of-window manual captures never contribute to complete manual schedule coverage',()=>{
 const s=sample();
 const m=prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
  sourceKind:'MANUAL_OPERATOR_ENTRY',flight:s.flight},new Date('2026-12-20T03:00:00Z'));
 const r=auditProspectiveObservations([s,s,m]);
 assert.equal(r.manualOverlapCandidateCoverage.scheduleKeysOutsideAllWindows,1);
 assert.equal(r.manualOverlapCandidateCoverage.scheduleKeysWithAnyWindow,0);
 assert.equal(r.manualOverlapCandidateCoverage.scheduleKeysWithAllThree,0);
 assert.equal(r.qualifiedTMinusObservations,0);
});
test('identical schedule with reordered JSON fields remains one key and one exact capture',()=>{
 const f=sample().flight;
 const reordered={scheduledDepartureUtc:f.scheduledDepartureUtc,dest:f.dest,origin:f.origin,
  flightNumber:f.flightNumber,operatingCarrier:f.operatingCarrier};
 const observe=(flight,at)=>prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
  sourceKind:'MANUAL_OPERATOR_ENTRY',flight},new Date(at));
 const a=observe(f,'2026-12-20T00:00:00Z');
 const b=observe(reordered,'2026-12-20T00:00:00Z');
 const c=observe(reordered,'2026-12-19T06:00:00Z');
 const r=auditProspectiveObservations([a,b,c]);
 assert.equal(r.accepted,3);
 assert.equal(r.duplicateExact,1);
 assert.equal(r.uniqueManualScheduleKeys,1);
 assert.equal(r.manualCandidateScheduleKeys.T_MINUS_6,1);
 assert.equal(r.manualCandidateScheduleKeys.T_MINUS_24,1);
 assert.equal(r.manualOverlapCandidateCoverage.scheduleKeysWithT24AndT6,1);
 assert.equal(r.qualifiedTMinusObservations,0);
});

test('equivalent UTC fractional spellings do not inflate schedule identity',()=>{
 const f=sample().flight;
 const capture=(departure,at)=>prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
  sourceKind:'MANUAL_OPERATOR_ENTRY',flight:{...f,scheduledDepartureUtc:departure}},new Date(at));
 const a=capture('2026-12-20T06:00:00Z','2026-12-20T00:00:00Z');
 const b=capture('2026-12-20T06:00:00.000Z','2026-12-20T00:00:00Z');
 const c=capture('2026-12-20T06:00:00.0Z','2026-12-19T06:00:00Z');
 const d=capture('2026-12-20T06:00:00.001Z','2026-12-20T00:00:00Z');
 const r=auditProspectiveObservations([a,b,c,d]);
 assert.equal(r.uniqueManualScheduleKeys,2);
 assert.equal(r.duplicateExact,1);
 assert.equal(r.manualOverlapCandidateCoverage.scheduleKeysWithT24AndT6,1);
 assert.equal(r.qualifiedTMinusObservations,0);
});

test('all four manual T24/T6/T2/T90 clock candidates use one flight schedule key without live qualification',()=>{
 const flight={...sample().flight};
 const at=t=>prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
  sourceKind:'MANUAL_OPERATOR_ENTRY',flight},new Date(t));
 const r=auditProspectiveObservations([at('2026-12-19T06:00:00Z'),
  at('2026-12-20T00:00:00Z'),at('2026-12-20T04:00:00Z'),
  at('2026-12-20T04:30:00Z'),at('2026-12-20T04:00:00Z')]);
 assert.equal(r.uniqueManualScheduleKeys,1);
 assert.equal(r.duplicateExact,1);
 assert.equal(r.horizonCandidateCounts.T_MINUS_2,2);
 assert.equal(r.manualCandidateScheduleKeys.T_MINUS_2,1);
 assert.equal(r.manualOverlapCandidateCoverage.scheduleKeysWithAllFour,1);
 assert.equal(r.manualOverlapCandidateCoverage.scheduleKeysWithT6AndT2,1);
 assert.equal(r.qualifiedTMinusObservations,0);
 assert.equal(r.customerReady,false);
});


test('flight number zero-padding preserves original rows but cannot inflate manual schedule coverage',()=>{
 const flight={...sample().flight};
 const make=(number,clock)=>prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
  sourceKind:'MANUAL_OPERATOR_ENTRY',flight:{...flight,flightNumber:number}},new Date(clock));
 const a=make('0123','2026-12-20T00:00:00Z'),b=make('123','2026-12-20T00:00:00Z');
 const r=auditProspectiveObservations([a,b]);
 assert.equal(r.accepted,2);assert.equal(r.duplicateExact,1);assert.equal(r.uniqueManualScheduleKeys,1);
 assert.equal(r.manualCandidateScheduleKeys.T_MINUS_6,1);assert.equal(a.flight.flightNumber,'0123');
});
test('one touching T2/T90 density window never proves two separate observations',()=>{
 const flight=sample().flight;
 const make=clock=>prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
  sourceKind:'MANUAL_OPERATOR_ENTRY',flight},new Date(clock));
 const overlap=make('2026-12-20T04:15:00Z'),t2=make('2026-12-20T04:00:00Z'),t90=make('2026-12-20T04:30:00Z');
 const a=auditProspectiveObservations([overlap,t2]);
 assert.equal(a.manualCandidateScheduleKeys.T_MINUS_2,1);assert.equal(a.manualCandidateScheduleKeys.T_MINUS_90,1);
 assert.equal(a.manualOverlapCandidateCoverage.ambiguousWindowRows,1);
 assert.equal(a.manualOverlapCandidateCoverage.scheduleKeysWithT2AndT90,0);
 const b=auditProspectiveObservations([overlap,t2,t90]);
 assert.equal(b.manualOverlapCandidateCoverage.scheduleKeysWithT2AndT90,1);
 assert.equal(b.qualifiedTMinusObservations,0);
});

test('clock-bounded audit excludes future manual and synthetic rows from every coverage denominator',()=>{
 const flight=sample().flight;
 const mk=(sourceKind,at)=>prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',sourceKind,flight},new Date(at));
 const early=mk('MANUAL_OPERATOR_ENTRY','2026-12-20T00:00:00Z');
 const future=mk('MANUAL_OPERATOR_ENTRY','2026-12-20T04:30:00Z');
 const synthetic=mk('SYNTHETIC_EXAMPLE','2026-12-20T04:30:00Z');
 const asOf=Date.parse(early.observedAtUtc);
 const r=auditProspectiveObservations([early,future,synthetic,future],{asOf});
 assert.equal(r.totalLines,4);assert.equal(r.accepted,1);assert.equal(r.rejected,3);
 assert.equal(r.futureExcluded,3);assert.equal(r.captureClockBoundApplied,true);
 assert.equal(r.auditAsOfUtc,early.observedAtUtc);assert.equal(r.duplicateExact,0);
 assert.equal(r.manualCandidateScheduleKeys.T_MINUS_90,0);assert.equal(r.horizonCandidateCounts.T_MINUS_90,0);
 assert.equal(r.manualOverlapCandidateCoverage.scheduleKeysWithT6AndT90,0);
 assert.equal(r.sourceKinds.SYNTHETIC_EXAMPLE,0);assert.equal(r.customerReady,false);
 assert.equal(auditProspectiveObservations([early],{asOf:asOf-1}).accepted,0);
 assert.equal(auditProspectiveObservations([early],{asOf}).accepted,1);
 assert.equal(auditProspectiveObservations([early,future]).captureClockBoundApplied,false);
 for(const invalid of [NaN,Infinity,-1,1.5,'2026-12-20',8640000000000001])
  assert.throws(()=>auditProspectiveObservations([],{asOf:invalid}),/Invalid prospective audit clock/);
});
