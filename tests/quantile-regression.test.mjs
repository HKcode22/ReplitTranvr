import test from 'node:test';
import assert from 'node:assert/strict';
import {fitOperatedQuantileRegression,scoreOperatedQuantileRegression,
 evaluateOperatedQuantileRegression} from '../server/ml/quantile-regression.mjs';
import {fitTrainOnlyOperatedQuantiles} from '../server/ml/operated-quantiles.mjs';
const tokens=(carrier='AA')=>['carrier:'+carrier,'origin:STL','dest:BOS',
 'route:STL-BOS','month:1','dow:2','hour:6','hourbin:1','distancebin:4'];
const mk=(i,minutes=i,carrier='AA',date='2024-01-02')=>({
 identity:'AA-'+i+'-'+date,flightDate:date,tokens:tokens(carrier),
 cancelled:0,operatedDelayMinutes:minutes});
const t=()=>Array.from({length:100},(_,i)=>mk(i,(i%50)-10,i<75?'AA':'DL'));
test('real trained pinball SGD is deterministic, noncrossing at score time and explicitly NOT a live T-minus regressor',()=>{
 const data=t();
 data.push({...mk(101,999),cancelled:1});
 data.push({...mk(102,50),cancelled:null});
 data.push({...mk(103),operatedDelayMinutes:null});
 const a=fitOperatedQuantileRegression(data);
 const b=fitOperatedQuantileRegression(data);
 assert.deepEqual(a,b);
 assert.deepEqual(a,fitOperatedQuantileRegression([...data].reverse()),
  'Train identity/schedule tie-break must not depend on source row presentation order');
 assert.equal(a.eligibleOperatedRows,100);
 assert.equal(a.excludedCancelledOrUnknown,3);
 assert.equal(a.quantileRegressionFitted,true);
 assert.equal(a.customerReady,false);
 const x=scoreOperatedQuantileRegression(a,tokens());
 assert.ok(x.quantiles.q10<=x.quantiles.median);
 assert.ok(x.quantiles.median<=x.quantiles.q90);
 assert.equal(x.asOfTMinusQualified,false);
 assert.equal(x.regressionFitted,true);
 assert.equal(x.conditionalOnOperation,true);
 assert.throws(()=>scoreOperatedQuantileRegression({...a,customerReady:true},tokens()),/Unapproved/);
});
test('development compares on identical observed operated members and never modifies fitted weights',()=>{
 const data=t(),m=fitOperatedQuantileRegression(data);
 const ref=fitTrainOnlyOperatedQuantiles(data);
 const dev=[mk(201,16,'AA','2024-03-03'),mk(202,-2,'DL','2024-03-04'),
  {...mk(203,90,'AA','2024-03-05'),cancelled:1},
  {...mk(204,90,'AA','2024-03-05'),operatedDelayMinutes:null}];
 const frozen=JSON.stringify(m);
 const a=evaluateOperatedQuantileRegression(m,dev,ref);
 assert.equal(a.eligibleOperatedRows,2);
 assert.equal(a.excludedCancelledOrUnknown,2);
 assert.equal(a.holdoutEvaluated,false);
 assert.equal(a.promotionAllowed,false);
 assert.ok(Object.values(a.meanPinballLoss).every(Number.isFinite));
 assert.ok(Object.values(a.trainOnlyEmpiricalReferencePinballLoss).every(Number.isFinite));
 assert.deepEqual(JSON.stringify(m),frozen);
 const altered=evaluateOperatedQuantileRegression(m,dev.map(r=>r.cancelled===0?
  {...r,operatedDelayMinutes:-3}:r),ref);
 assert.equal(JSON.stringify(m),frozen);
 assert.notDeepEqual(a.meanPinballLoss,altered.meanPinballLoss);
});
test('train refuses unknown, duplicate, invalid tokens and unrealistic epochs',()=>{
 const data=t();
 for(const rows of [
  data.map(r=>({...r,cancelled:null})),
  [...data,data[0]],
  data.map((r,i)=>i===0?{...r,flightDate:'2024-02-30'}:r),
  data.map((r,i)=>i===0?{...r,tokens:r.tokens.map(x=>x.startsWith('hourbin:')?'hourbin:5':x)}:r)
 ])assert.throws(()=>fitOperatedQuantileRegression(rows));
 assert.throws(()=>fitOperatedQuantileRegression(data,{epochs:0}),/Fixed bounded/);
 assert.throws(()=>fitOperatedQuantileRegression(data,{learningRate:2}),/Fixed bounded/);
});

test('one observed operated development record is enough to audit; train still needs 25 observed members',()=>{
 const m=fitOperatedQuantileRegression(t());
 const prior=fitTrainOnlyOperatedQuantiles(t());
 const one=[mk(501,13,'AA','2024-03-09')];
 const audit=evaluateOperatedQuantileRegression(m,one,prior);
 assert.equal(audit.eligibleOperatedRows,1);
 assert.equal(audit.excludedCancelledOrUnknown,0);
 assert.ok(Number.isFinite(audit.meanPinballLoss.median));
 assert.throws(()=>fitOperatedQuantileRegression(one),/Bounded/);
 assert.throws(()=>evaluateOperatedQuantileRegression(m,[],prior),/Bounded/);
});

test('median MAE/RMSE/bias and interval coverage use same known operated rows and match manual computation',()=>{
 const train=t(),model=fitOperatedQuantileRegression(train),ref=fitTrainOnlyOperatedQuantiles(train);
 const dev=[mk(501,13,'AA','2024-03-09'),mk(502,61,'DL','2024-03-10'),
  {...mk(503,999,'AA','2024-03-10'),cancelled:1},
  {...mk(504,3,'AA','2024-03-10'),operatedDelayMinutes:null}];
 const audit=evaluateOperatedQuantileRegression(model,dev,ref);
 const q=dev.slice(0,2).map(r=>scoreOperatedQuantileRegression(model,r.tokens).quantiles);
 const e=q.map((x,i)=>x.median-dev[i].operatedDelayMinutes);
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
 const m=audit.medianPointErrorMinutes;
 assert.equal(m.denominator,2);
 near(m.model.maeMinutes,(Math.abs(e[0])+Math.abs(e[1]))/2);
 near(m.model.rmseMinutes,Math.sqrt((e[0]**2+e[1]**2)/2));
 near(m.model.meanSignedErrorMinutes,(e[0]+e[1])/2);
 near(m.model.maeMinutes,2*audit.meanPinballLoss.median);
 near(m.trainOnlyEmpiricalReference.maeMinutes,2*audit.trainOnlyEmpiricalReferencePinballLoss.median);
 const i=audit.central80Interval;
 near(i.observedCoverage,q.filter((x,j)=>x.q10<=dev[j].operatedDelayMinutes&&dev[j].operatedDelayMinutes<=x.q90).length/2);
 near(i.meanWidthMinutes,q.reduce((s,x)=>s+x.q90-x.q10,0)/2);
 assert.equal(i.denominator,2);
 assert.equal(i.independentlyCalibrated,false);
 assert.equal(audit.customerReady,false);
});
