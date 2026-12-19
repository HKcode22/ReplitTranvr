import test from 'node:test';
import assert from 'node:assert/strict';
import {fitTrainOnlyOperatedQuantiles,scoreTrainOnlyOperatedQuantiles,evaluateTrainOnlyOperatedQuantiles} from '../server/ml/operated-quantiles.mjs';
const tokens=(carrier='AA',origin='STL',dest='BOS')=>[
 'carrier:'+carrier,'origin:'+origin,'dest:'+dest,'route:'+origin+'-'+dest,
 'month:3','dow:4','hour:6','hourbin:1','distancebin:4'];
const mk=(i,carrier='AA',delay=i)=>({tokens:tokens(carrier),cancelled:0,operatedDelayMinutes:delay,
 flightDate:'2024-01-05',identity:carrier+String(i)});
test('quantiles use training-only known operated delays and remain naturally noncrossing',()=>{
 const train=Array.from({length:120},(_,i)=>mk(i,i<80?'AA':'DL',i-20));
 train.push({...mk(123),cancelled:1,operatedDelayMinutes:2000});
 train.push({...mk(124),cancelled:null,operatedDelayMinutes:2000});
 train.push({...mk(125),cancelled:0,operatedDelayMinutes:null});
 const m=fitTrainOnlyOperatedQuantiles(train);
 assert.equal(m.eligibleOperatedRows,120);
 assert.equal(m.excludedCancelledOrUnknown,3);
 assert.equal(m.global.n,120);
 assert.equal(m.global.q10,-9);
 assert.ok(m.global.q10<=m.global.median&&m.global.median<=m.global.q90);
 const byRoute=scoreTrainOnlyOperatedQuantiles(m,tokens('AA'));
 const byCarrier=scoreTrainOnlyOperatedQuantiles(m,tokens('AA','SFO','LAX'));
 const fallback=scoreTrainOnlyOperatedQuantiles(m,tokens('UA','SFO','LAX'));
 assert.equal(byRoute.supportLevel,'CARRIER_ROUTE_TRAIN_REFERENCE');
 assert.equal(byCarrier.supportLevel,'CARRIER_TRAIN_REFERENCE');
 assert.equal(fallback.supportLevel,'GLOBAL_TRAIN_REFERENCE');
 assert.equal(fallback.customerReady,false);
 assert.equal(fallback.quantileRegressionFitted,false);
});
test('development pinball is same-row conditional operated only; withheld validation outcomes never refit reference',()=>{
 const train=Array.from({length:100},(_,i)=>mk(i,'AA',i));
 const frozen=fitTrainOnlyOperatedQuantiles(train);
 const val=[mk(301,'AA',50),mk(302,'AA',90),
  {...mk(303,'AA',100),cancelled:1},
  {...mk(304,'AA',20),cancelled:0,operatedDelayMinutes:null},
  {...mk(305,'AA',20),cancelled:null}];
 const before=JSON.stringify(frozen);
 const a=evaluateTrainOnlyOperatedQuantiles(frozen,val);
 assert.equal(a.eligibleOperatedRows,2);
 assert.equal(a.excludedCancelledOrUnknown,3);
 assert.equal(Object.values(a.coverage).reduce((x,y)=>x+y,0),2);
 assert.equal(a.holdoutEvaluated,false);
 assert.equal(a.promotionAllowed,false);
 assert.ok(Object.values(a.meanPinballLoss).every(Number.isFinite));
 evaluateTrainOnlyOperatedQuantiles(frozen,val.map(r=>({...r,operatedDelayMinutes:-10})));
 assert.equal(JSON.stringify(frozen),before);
});
test('malformed/static leakage and unapproved reference are rejected',()=>{
 const train=Array.from({length:100},(_,i)=>mk(i));
 const baseline=fitTrainOnlyOperatedQuantiles(train);
 assert.throws(()=>scoreTrainOnlyOperatedQuantiles({...baseline,customerReady:true},tokens()),/Unapproved/);
 assert.throws(()=>scoreTrainOnlyOperatedQuantiles(baseline,
  tokens().map(x=>x.startsWith('hourbin:')?'hourbin:5':x)),/Inconsistent/);
 assert.throws(()=>fitTrainOnlyOperatedQuantiles(train.map(r=>({...r,operatedDelayMinutes:null}))),/Too few/);
 assert.throws(()=>evaluateTrainOnlyOperatedQuantiles(baseline,train.map(r=>({...r,cancelled:1}))),/No observed/);
});
