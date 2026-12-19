import test from 'node:test';
import assert from 'node:assert/strict';
import {fixedDailyReviewBudgets,PREDECLARED_DAILY_BUDGETS} from '../server/ml/review-budget.mjs';
const rows=()=>Array.from({length:2},(_,day)=>Array.from({length:20},(_,i)=>({
 identity:`2024-03-0${day+1}|AA|${i}`,
 flightDate:`2024-03-0${day+1}`,
 label:Number(i===0||i===1),
 score:(20-i)/20
}))).flat();
test('predeclared 5/10/20 percent daily budgets compare exact matched denominators to uniform expectation',()=>{
 const all=fixedDailyReviewBudgets(rows());
 assert.deepEqual(all.map(x=>x.budgetFraction),[.05,.1,.2]);
 assert.deepEqual(all.map(x=>x.reviewed),[2,4,8]);
 assert.deepEqual(all.map(x=>x.realizedReviewFraction),[.05,.1,.2]);
 assert.deepEqual(all.map(x=>x.ceilingExcessReviewsOverNominal),[0,0,0]);
 assert.deepEqual(all.map(x=>x.eventCapture),[2,4,4]);
 assert.deepEqual(all.map(x=>x.uniformRandomExpectedCapture),[.2,.4,.8]);
 assert.equal(all[1].comparisonRows,40);
 assert.equal(all[1].materialEvents,4);
 assert.equal(all[1].excessCaptureOverRandomExpected,3.6);
 assert.equal(all[1].captureLiftOverRandomExpected,10);
 assert.equal(all[1].promotionAllowed,false);
 assert.ok(all[1].uniformRandomCaptureStdDev>0);
 assert.deepEqual(PREDECLARED_DAILY_BUDGETS,[.05,.1,.2]);
});
test('weak/reversed ranking can underperform uniform expectation; do not hide negative excess',()=>{
 const weak=rows().map(r=>({...r,score:1-r.score}));
 const r=fixedDailyReviewBudgets(weak);
 assert.equal(r[1].eventCapture,0);
 assert.ok(r[1].excessCaptureOverRandomExpected<0);
 assert.equal(r[1].captureLiftOverRandomExpected,0);
 assert.equal(r[1].uniformRandomExpectedRecall,.1);
});
test('only validation observed labels and unique identities; no duplicates, unknowns or unbounded scores',()=>{
 const clean=rows();
 for(const bad of [
  [...clean,clean[0]],
  clean.map((r,i)=>i===0?{...r,label:null}:r),
  clean.map((r,i)=>i===0?{...r,score:NaN}:r),
  clean.map((r,i)=>i===0?{...r,score:1.5}:r),
  clean.map((r,i)=>i===0?{...r,identity:''}:r),
  clean.map((r,i)=>i===0?{...r,flightDate:'2024-02-30'}:r)
 ])assert.throws(()=>fixedDailyReviewBudgets(bad),/unique observed identities/);
 assert.throws(()=>fixedDailyReviewBudgets([]),/Nonempty/);
});
test('tie-break does not change across reordered input and review capacity resets per date',()=>{
 const tied=rows().map(r=>({...r,score:.1}));
 const a=fixedDailyReviewBudgets(tied),b=fixedDailyReviewBudgets([...tied].reverse());
 assert.deepEqual(a,b);
 assert.equal(a[0].reviewed,2); // not floor(5% * 40) across a combined cohort
});
test('tiny service dates disclose rounding workload instead of reporting five percent as actual',()=>{
 const tiny=Array.from({length:12},(_,i)=>({identity:'2024-03-'+String(i+1).padStart(2,'0')+'|AA|1',
 flightDate:'2024-03-'+String(i+1).padStart(2,'0'),label:Number(i===0),score:.1}));
 const r=fixedDailyReviewBudgets(tiny);
 assert.equal(r[0].reviewed,12);
 assert.equal(r[0].realizedReviewFraction,1);
 assert.equal(r[0].daysWithFullDailyReview,12);
 assert.ok(Math.abs(r[0].ceilingExcessReviewsOverNominal-(12-12*.05))<1e-10);
 assert.equal(r[0].uniformRandomExpectedRecall,1);
});
