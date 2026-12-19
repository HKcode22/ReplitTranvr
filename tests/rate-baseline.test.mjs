import test from 'node:test';
import assert from 'node:assert/strict';
import {fitTrainOnlyScheduleRates,scheduleRatePrediction,evaluateTrainOnlyScheduleRates} from '../server/ml/rate-baseline.mjs';
const tokens=(carrier,origin='STL',dest='BOS')=>[
 'carrier:'+carrier,'origin:'+origin,'dest:'+dest,'route:'+origin+'-'+dest,
 'month:3','dow:4','hour:6','hourbin:1','distancebin:4'];
const train=()=>Array.from({length:100},(_,i)=>({label:Number(i%5===0),
 tokens:tokens(i%2?'AA':'DL')}));
test('train-only smoothed rates fall back from carrier-route to carrier then global',()=>{
 const m=fitTrainOnlyScheduleRates(train());
 const known=scheduleRatePrediction(m,tokens('AA'));
 const carrier=scheduleRatePrediction(m,tokens('AA','SFO','LAX'));
 const unknown=scheduleRatePrediction(m,tokens('UA'));
 assert.equal(known.level,'CARRIER_ROUTE_TRAIN_SUPPORT');
 assert.equal(carrier.level,'CARRIER_TRAIN_SUPPORT');
 assert.equal(unknown.level,'GLOBAL_TRAIN_PREVALENCE');
 assert.equal(unknown.score,m.trainPrevalence);
 assert.ok(known.score>0&&known.score<1);
 assert.equal(m.customerReady,false);
});
test('same development rows; no test cohort evaluated and no development labels included in fit',()=>{
 const rs=train(),m=fitTrainOnlyScheduleRates(rs);
 const dev=[{tokens:tokens('AA'),label:1},{tokens:tokens('UA'),label:0}];
 const report=evaluateTrainOnlyScheduleRates(m,dev);
 assert.equal(report.comparedOn,2);
 assert.equal(report.holdoutEvaluated,false);
 assert.equal(report.customerReady,false);
 assert.equal(report.coverage.CARRIER_ROUTE_TRAIN_SUPPORT,1);
 assert.equal(report.coverage.GLOBAL_TRAIN_PREVALENCE,1);
 assert.ok(report.brier>0&&report.brier<1);
 const p=scheduleRatePrediction(m,tokens('AA')).score;
 const altered=dev.map(x=>({...x,label:1-x.label}));
 evaluateTrainOnlyScheduleRates(m,altered);
 assert.equal(scheduleRatePrediction(m,tokens('AA')).score,p);
});
test('forbidden outcome and aircraft tokens cannot become research predictor inputs',()=>{
 const m=fitTrainOnlyScheduleRates(train());
 for(const extra of ['Cancelled:1','Tail_Number:N123XX','DepDelay:80']){
  assert.throws(()=>scheduleRatePrediction(m,[...tokens('AA'),extra]),/Frozen schedule tokens/);
 }
 assert.throws(()=>scheduleRatePrediction(m,tokens('AA').map(x=>x.startsWith('route:')?'route:SFO-LAX':x)),/mismatched/);
 assert.throws(()=>fitTrainOnlyScheduleRates(train().map(r=>({...r,label:null}))),/observed train/);
 assert.throws(()=>evaluateTrainOnlyScheduleRates(m,[{tokens:tokens('AA'),label:null}]),/Observed development/);
});
