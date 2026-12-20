import test from 'node:test';
import assert from 'node:assert/strict';
import {fitTrainOnlyScheduleRates} from '../server/ml/rate-baseline.mjs';
import {auditSupportConstrainedAdvisorCapacity} from '../server/ml/advisor-capacity.mjs';
import {allSixTrainSupportEligibility} from '../server/ml/support-coverage.mjs';
const names=['cancellation','operated_15','operated_30','operated_60','operated_120','material_60'];
const minimum={carrier:5,origin:5,dest:5,route:5};
const support=()=>({carrier:{AA:120},origin:{STL:120},dest:{BOS:120},route:{'STL-BOS':120}});
const tokens=(carrier='AA')=>['carrier:'+carrier,'origin:STL','dest:BOS',
 'route:STL-BOS','month:3','dow:5','hour:6','hourbin:1','distancebin:4'];
const flights=()=>Array.from({length:2},(_,day)=>Array.from({length:20},(_,i)=>({
 identity:'2024-03-0'+(day+1)+'|'+i,flightDate:'2024-03-0'+(day+1),
 tokens:tokens(i<12?'AA':'DL'),
 label:i===0||i===1||i===12?1:i===2?null:0}))).flat();
function opts(){
 const train=Array.from({length:100},(_,i)=>({
  tokens:tokens(),label:Number(i%8===0)}));
 return {weights:Array(8192).fill(0),
  rateModel:fitTrainOnlyScheduleRates(train),globalSupport:support(),
  supportByFamily:Object.fromEntries(names.map(n=>[n,support()])),
  minimumSupport:minimum,familyNames:names};
}
test('same day all-scheduled budget excludes train-unsupported flights but never denies known event recall',()=>{
 const r=auditSupportConstrainedAdvisorCapacity(flights(),opts());
 assert.equal(r.scheduledDevelopmentRows,40);
 assert.equal(r.supportQualifiedScheduledRows,24);
 assert.equal(r.supportAbstainedScheduledRows,16);
 assert.equal(r.supportAbstainedKnownEvents,2);
 assert.equal(r.unknownOutcomeRows,2);
 assert.equal(r.knownMaterialEvents,6);
 assert.deepEqual(r.byDailyCapacity.map(x=>x.nominalReviewerSlots),[2,4,8]);
 assert.deepEqual(r.byDailyCapacity.map(x=>x.reviewedPerCandidate),[2,4,8]);
 assert.deepEqual(r.byDailyCapacity.map(x=>x.actualReviewFractionOfAllScheduled),[.05,.1,.2]);
 assert.equal(r.byDailyCapacity[1].model.knownMaterialEventsInFullCohort,6);
 assert.equal(r.byDailyCapacity[1].model.missedKnownMaterialEvents+
   r.byDailyCapacity[1].model.eventsCaptured,6);
 assert.equal(r.byDailyCapacity[1].customerReady,false);
 assert.equal(r.unknownNotAssumedOnTime,true);
 assert.equal(r.holdoutEvaluated,false);
});
test('training support determination cannot depend on postflight labels or input ordering',()=>{
 const rows=flights(),o=opts();
 const a=auditSupportConstrainedAdvisorCapacity(rows,o);
 const b=auditSupportConstrainedAdvisorCapacity([...rows].reverse(),o);
 assert.deepEqual(a,b);
 const changed=rows.map(r=>({...r,label:r.label===null?0:r.label===1?0:1}));
 const c=auditSupportConstrainedAdvisorCapacity(changed,o);
 assert.equal(c.supportQualifiedScheduledRows,a.supportQualifiedScheduledRows);
 assert.deepEqual(c.byDailyCapacity.map(x=>x.reviewedPerCandidate),
  a.byDailyCapacity.map(x=>x.reviewedPerCandidate));
 assert.notEqual(c.knownMaterialEvents,a.knownMaterialEvents);
 const noSupport=opts();noSupport.supportByFamily.operated_30.route={};
 const d=auditSupportConstrainedAdvisorCapacity(rows,noSupport);
 assert.equal(d.supportQualifiedScheduledRows,0);
 assert.equal(d.supportAbstainedKnownEvents,6);
 assert.equal(d.byDailyCapacity[1].reviewedPerCandidate,0);
 assert.equal(d.byDailyCapacity[1].unusedCapacityFromSupportAbstentions,4);
 assert.equal(d.byDailyCapacity[1].model.recallOfAllKnownMaterialEvents,0);
 assert.equal(d.byDailyCapacity[1].model.precisionAmongReviewedKnownOutcomes,null);
});
test('missing label cannot create false flag and all-six support parser rejects invalid/outcome token',()=>{
 const rows=flights(),o=opts(),a=auditSupportConstrainedAdvisorCapacity(rows,o);
 for(const c of a.byDailyCapacity){
  assert.equal(c.model.knownFalseReviews+c.model.unknownOutcomeReviews+
    c.model.eventsCaptured,c.reviewedPerCandidate);
  assert.equal(c.trainOnlySmoothedRate.knownFalseReviews+
    c.trainOnlySmoothedRate.unknownOutcomeReviews+
    c.trainOnlySmoothedRate.eventsCaptured,c.reviewedPerCandidate);
 }
 assert.equal(allSixTrainSupportEligibility(tokens(),o.globalSupport,
  o.supportByFamily,o.minimumSupport,names).eligible,true);
 assert.throws(()=>allSixTrainSupportEligibility([...tokens(),'Cancelled:1'],
  o.globalSupport,o.supportByFamily,o.minimumSupport,names));
 for(const bad of [
  [...rows,rows[0]],
  rows.map((r,i)=>i===0?{...r,label:undefined}:r),
  rows.map((r,i)=>i===0?{...r,flightDate:'2024-02-30'}:r)
 ])assert.throws(()=>auditSupportConstrainedAdvisorCapacity(bad,o));
});
