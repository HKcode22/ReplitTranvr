import test from 'node:test';
import assert from 'node:assert/strict';
import {auditAdvisorThresholds} from '../server/ml/advisor-threshold-audit.mjs';
import {levelOf,buildAlert,inconsistentNestedRiskHeads} from '../server/live/alerts.mjs';
const row=(id,score,outcomes,H=2)=>({identity:id,flightDate:'2026-02-01',horizonHours:H,score,outcomes});
const outcomes=(n)=>({dot:n,cancel:n,material:n});
const rows=[
 row('A',{dot:.85,material:.55,cancel:.30},outcomes(1)),
 row('B',{dot:.65,material:.35,cancel:.15},outcomes(0)),
 row('C',{dot:.20,material:.10,cancel:.05},outcomes(1)),
 row('D',{dot:NaN,material:.60,cancel:.40},outcomes(0)),
 row('E',{dot:.8,material:.6,cancel:.4,abstain:true},outcomes(null)),
];
test('manual rule is explicitly a review-queue heuristic, not a learned probability',()=>{
 const report=auditAdvisorThresholds(rows);
 assert.deepEqual(report.overall.levels,{act:1,watch:1,normal:1,unscored:2});
 assert.equal(report.overall.invalidOrMissingProbabilityRows,1);
 assert.equal(report.overall.outcomes.material.advisorReviewActOrWatch.truePositive,1);
 assert.equal(report.overall.outcomes.material.advisorReviewActOrWatch.falsePositive,1);
 assert.equal(report.overall.outcomes.material.advisorReviewActOrWatch.falseNegative,1);
 assert.equal(report.overall.outcomes.cancel.actOnly.precisionOnKnown,1);
 assert.equal(report.overall.reviewFractionOfAllScheduled,.4);
 assert.equal(report.customerReady,false);
 assert.equal(report.noIncumbentVendorComparison,true);
 assert.ok(!JSON.stringify(report).includes('"identity"'));
 assert.equal(levelOf({dot:NaN,cancel:.1,material:.1}),'unscored');
 assert.equal(levelOf({dot:1.01,cancel:.1,material:.1}),'unscored');
 assert.equal(levelOf({dot:.1,cancel:null,material:.1}),'unscored');
 assert.equal(levelOf({dot:.1,cancel:.1,material:.1}),'normal');
});
test('same flight can have separate 2/6/24 horizon rows but not duplicate one horizon',()=>{
 const group=[rows[0],row('A',{dot:.1,cancel:.02,material:.1},outcomes(1),6)];
 const report=auditAdvisorThresholds(group);
 assert.equal(report.scoredHorizonRows,2);
 assert.equal(report.originalDistinctFlightDateIdentities,1);
 assert.equal(report.byHorizon['2'].advisorReviewsActOrWatch,1);
 assert.equal(report.byHorizon['6'].advisorReviewsActOrWatch,0);
 assert.throws(()=>auditAdvisorThresholds([...group,rows[0]]),/Duplicate flight/);
});
test('missing labels stay missing and contradictory targets never become negatives',()=>{
 const r=auditAdvisorThresholds([rows[4]]);
 assert.equal(r.overall.outcomes.cancel.advisorReviewActOrWatch.unknownOutcomeNotSelected,1);
 assert.equal(r.overall.outcomes.cancel.advisorReviewActOrWatch.precisionOnKnown,null);
 assert.throws(()=>auditAdvisorThresholds([row('F',{dot:.2,material:.2,cancel:.2},{dot:0,material:0,cancel:1})]),/contradicts/);
 for(const bad of [row('x',{},outcomes(0)),row('x',null,outcomes(0))]){
   const r=auditAdvisorThresholds([bad]);assert.equal(r.overall.levels.unscored,1);
 }
 assert.throws(()=>auditAdvisorThresholds([row('x',{dot:0,material:0,cancel:0},{dot:1,material:1,cancel:undefined})]),/tri-state/);
});
test('invalid labels, split, threshold ordering, or dates are refused',()=>{
 assert.throws(()=>auditAdvisorThresholds([]),/Nonempty/);
 assert.throws(()=>auditAdvisorThresholds([row('bad',{}, {dot:null,material:2,cancel:0})]),/tri-state/);
 assert.throws(()=>auditAdvisorThresholds([{...rows[0],flightDate:'2026-02-30'}]),/Unique dated/);
 assert.throws(()=>auditAdvisorThresholds(rows,{cohort:'training'}),/Recognized/);
 assert.throws(()=>auditAdvisorThresholds(rows,{thresholds:{act:{dot:.5,material:.5,cancel:.5},watch:{dot:.6,material:.2,cancel:.1}}}),/Act threshold/);
});
test('malformed score gives meaningful unscored advisor card rather than false normal',()=>{
 const alert=buildAlert({trip:null,flightIndex:0,leg:{key:'leg',flight:'EX123',origin:'SFO',dest:'LAX',schedDep:Date.parse('2026-12-22T10:00:00Z')},score:{dot:NaN,material:.1,cancel:.1},scoredAt:0});
 assert.equal(alert.level,'unscored');
 assert.match(alert.headline,/missing or invalid/);
});

test('incoherent cancellation-versus-material/DOT fitted heads abstain instead of producing an advisor alert',()=>{
 const good={dot:.70,material:.35,cancel:.25,horizonHours:2};
 assert.equal(inconsistentNestedRiskHeads(good),false);
 assert.equal(levelOf(good),'act');
 for(const bad of [
  {...good,cancel:.36},
  {...good,dot:.20},
 ]){
  assert.equal(inconsistentNestedRiskHeads(bad),true);
  assert.equal(levelOf(bad),'unscored');
  const a=buildAlert({trip:null,flightIndex:0,
   leg:{key:'synthetic',flight:'EX123',origin:'SFO',dest:'LAX',
    schedDep:Date.parse('2026-12-22T10:00:00Z')},score:bad,scoredAt:0});
  assert.equal(a.level,'unscored');
  assert.match(a.headline,/cancellation risk exceeds/i);
  assert.equal(a.precisionNote,null);
 }
 assert.equal(levelOf({...good,cancel:.35000000000000003}), 'act');
});
test('historical DOT grade precision is never presented as reliable live TravelPlex precision',()=>{
 const a=buildAlert({trip:null,flightIndex:0,
  leg:{key:'synthetic',flight:'EX123',origin:'SFO',dest:'LAX',
   schedDep:Date.parse('2026-12-22T10:00:00Z')},
  score:{dot:.9,material:.55,cancel:.2,horizonHours:2},scoredAt:0});
 assert.match(a.precisionNote,/Historical research only/);
 assert.match(a.precisionNote,/no independently verified/);
 assert.ok(!a.precisionNote.includes('84%'));
 assert.equal(a.level,'act');
});
