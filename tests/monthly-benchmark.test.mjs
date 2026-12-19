import test from 'node:test';
import assert from 'node:assert/strict';
import {matchedMonthlyDevelopmentBaselines} from '../server/ml/monthly-benchmark.mjs';
const row=(date,id,y,model,constant,smoothed)=>({
 flightDate:date,identity:id,label:y,candidateScore:model,constant,smoothed
});
test('month-matched baseline evaluates all three scores on the identical date/label denominator',()=>{
 const x=[
  row('2024-03-01','a',1,.8,.5,.4),row('2024-03-01','b',0,.2,.5,.4),
  row('2024-04-01','c',1,.4,.5,.7),row('2024-04-01','d',0,.6,.5,.7)
 ];
 const out=matchedMonthlyDevelopmentBaselines(x,{minimumMonthRows:2});
 assert.equal(out.cohortRows,4);assert.equal(out.uniqueFlightIdentities,4);
 assert.equal(out.months.length,2);
 assert.deepEqual(out.months.map(m=>m.month),['2024-03','2024-04']);
 assert.ok(Math.abs(out.months[0].candidate.brier-.04)<1e-12,
  'Brier is a floating point mean; compare within a declared numerical tolerance');
 assert.equal(out.months[0].trainConstant.brier,.25);
 assert.ok(out.months[0].brierLiftVersusTrainSmoothedRate>0);
 assert.ok(out.months[1].brierLiftVersusTrainConstant<0);
 assert.equal(out.monthsBeatingTrainConstant,1);
 assert.equal(out.monthsBeatingTrainSmoothedRate,1);
 assert.equal(out.customerReady,false);assert.equal(out.holdoutEvaluated,false);
 assert.equal(out.promotionAllowed,false);
 const reversed=matchedMonthlyDevelopmentBaselines([...x].reverse(),{minimumMonthRows:2});
 assert.deepEqual(out.months.map(m=>[m.month,m.rows,m.positives,m.candidate.brier]),
  reversed.months.map(m=>[m.month,m.rows,m.positives,m.candidate.brier]));
});
test('a tiny month cannot be misrepresented as supported evidence',()=>{
 const a=matchedMonthlyDevelopmentBaselines([row('2024-03-01','a',1,.3,.5,.2)]);
 assert.equal(a.lowSupportMonths,1);
 assert.equal(a.supportedMonths,0);
 assert.equal(a.months[0].supportStatus,'LOW_SUPPORT_DESCRIPTIVE_ONLY');
 assert.equal(a.monthsBeatingTrainConstant,0);
});
test('duplicate, invalid, unobserved and inconsistent benchmark input fail closed',()=>{
 const valid=[row('2024-03-01','a',1,.3,.5,.2),row('2024-03-02','b',0,.2,.5,.5)];
 const bad=[
  [...valid,valid[0]],
  valid.map((r,i)=>i===0?{...r,flightDate:'2024-02-30'}:r),
  valid.map((r,i)=>i===0?{...r,label:null}:r),
  valid.map((r,i)=>i===0?{...r,smoothed:NaN}:r),
  valid.map((r,i)=>i===0?{...r,candidateScore:1.5}:r),
  valid.map((r,i)=>i===0?{...r,identity:''}:r)
 ];
 for(const item of bad)assert.throws(()=>matchedMonthlyDevelopmentBaselines(item),/Matched development month/);
 assert.throws(()=>matchedMonthlyDevelopmentBaselines([]),/Bounded/);
 assert.throws(()=>matchedMonthlyDevelopmentBaselines(valid,{minimumMonthRows:0}),/Bounded/);
});
