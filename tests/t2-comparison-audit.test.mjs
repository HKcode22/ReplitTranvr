import test from 'node:test';
import assert from 'node:assert/strict';
import {auditTwoHourComparison} from '../server/ml/t2-comparison-audit.mjs';
const sha=i=>i.toString(16).padStart(64,'0');
const dep='2026-12-20T18:00:00Z';
const score=(lead,p,hash=3)=>({
 issuedAtUtc:lead===360?'2026-12-20T12:00:00Z':'2026-12-20T16:00:00Z',
 modelSha256:sha(lead),probability:p,originalSourceSha256:sha(hash),
 sourceIssuedUtc:'2026-12-20T11:55:00Z',
 sourceReceivedUtc:'2026-12-20T11:57:00Z',
 sourceDurableUtc:'2026-12-20T11:58:00Z'});
const row=(i,{p6=.1,p2=.2,label=i%7===0}={})=>({
 legSha256:sha(i+10),scheduleSha256:sha(i+101),scheduledDepartureUtc:dep,
 outcome:{observed:Number(label),knownAtUtc:'2026-12-20T20:30:00Z',sourceSha256:sha(900)},
 T_MINUS_6:score(360,p6),T_MINUS_2:score(120,p2)
});
const input=records=>({schema:'travnr-pilot-t2-comparison-input-v1',
 scope:'OPERATOR_SUPPLIED_CLOCKS_UNVERIFIED_RESEARCH_ONLY',records});
test('strict fixed flights and two distinct model issue times produce paired descriptive metrics only',()=>{
 const events=Array.from({length:70},(_,i)=>row(i,{p6:i%7===0?.2:.08,p2:i%7===0?.6:.05}));
 const a=auditTwoHourComparison(input(events));
 assert.equal(a.coverage.paired,70);
 assert.equal(a.coverage.pairedWithKnownOutcome,70);
 assert.equal(a.measured.rows,70);
 assert.ok(a.measured.twoHour.brier<a.measured.sixHour.brier);
 assert.ok(a.measured.twoHour.rocAuc>.9);
 assert.equal(a.measured.twoHour.averagePrecision,1);
 assert.equal(a.measured.tenPercentDailyReviewTwoHour.reviews,7);
 assert.equal(a.measured.tenPercentDailyReviewTwoHour.falseReviews,0);
 assert.equal(a.customerReady,false);
 assert.equal(a.modelSourceAndOutcomeAuthenticityIndependentlyProven,false);
});
test('missing horizon or missing outcome cannot masquerade as negative or 2h improvement',()=>{
 const r=row(0);r.T_MINUS_2=null;
 const b=row(1);b.outcome={observed:null,knownAtUtc:null,sourceSha256:sha(900)};
 const a=auditTwoHourComparison(input([r,b]));
 assert.equal(a.coverage.missingT2,1);
 assert.equal(a.coverage.missingOutcome,1);
 assert.equal(a.coverage.paired,1);
 assert.equal(a.coverage.pairedWithKnownOutcome,0);
 assert.equal(a.measured,null);
});
test('prevent after-cutoff weather, duplicate leg, customer data, changed model timestamps and outcome leakage',()=>{
 const r=row(0);
 for(const bad of [
  {...r,T_MINUS_2:{...r.T_MINUS_2,sourceDurableUtc:'2026-12-20T16:00:01Z'}},
  {...r,T_MINUS_2:{...r.T_MINUS_2,sourceIssuedUtc:'2026-12-20T18:00:00Z'}},
  {...r,T_MINUS_2:{...r.T_MINUS_2,issuedAtUtc:'2026-12-20T15:20:00Z'}},
  {...r,outcome:{...r.outcome,knownAtUtc:'2026-12-20T15:00:00Z'}},
  {...r,passengerName:'DO NOT STORE'},
  {...r,T_MINUS_2:{...r.T_MINUS_2,probability:NaN}}
 ])assert.throws(()=>auditTwoHourComparison(input([bad])),/REFUSED/);
 assert.throws(()=>auditTwoHourComparison(input([r,{...r,scheduleSha256:sha(12)}])),/duplicated/);
 assert.throws(()=>auditTwoHourComparison(input([{...r,outcome:{...r.outcome,observed:null}}])),/unknown outcomes/);
 assert.throws(()=>auditTwoHourComparison({...input([r]),scope:'CUSTOMER_READY'}),/REFUSED/);
});
test('no real source is allowed to be inferred from no records',()=>{
 const a=auditTwoHourComparison(input([]));
 assert.equal(a.status,'NO_COMPLETE_SOURCE_QUALIFIED_PAIRED_MODEL_EVALUATION');
 assert.equal(a.coverage.paired,0);
 assert.equal(a.measured,null);
 assert.equal(a.liveAlertsAllowed,false);
});

test('equal scores are stable under reorder and full schedule capacity includes unknown and unscored',()=>{
 const a=Array.from({length:40},(_,i)=>row(i,{p6:.3,p2:.3,label:i===0||i===39}));
 a[0].outcome={observed:null,knownAtUtc:null,sourceSha256:sha(900)};
 a[39].T_MINUS_2=null;
 const r=auditTwoHourComparison(input(a)),s=auditTwoHourComparison(input([...a].reverse()));
 assert.deepEqual(r,s);
 const x=r.allScheduledReviewCapacity.T_MINUS_2[1];
 assert.equal(x.scheduledFlights,40);assert.equal(x.nominalSlots,4);assert.equal(x.reviewed,4);
 assert.equal(x.unknownOutcomeReviews,1);assert.equal(x.unscoredKnownEvents,1);
 assert.equal(x.missedKnownEvents,1);assert.equal(x.knownFalseReviews,3);
 const paired=Array.from({length:70},(_,i)=>row(i,{p6:.3,p2:.3,label:i===0}));
 assert.deepEqual(auditTwoHourComparison(input(paired)),auditTwoHourComparison(input([...paired].reverse())));
});
test('do not pool distinct model versions at one horizon',()=>{
 const a=row(0),b=row(1);b.T_MINUS_2.modelSha256=sha(999);
 assert.throws(()=>auditTwoHourComparison(input([a,b])),/mixed model versions/);
});
