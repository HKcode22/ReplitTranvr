import test from 'node:test';
import assert from 'node:assert/strict';
import {fit,evaluate,probability} from '../server/ml/model.mjs';
import {train,metrics,predict,collisions,indices,WIDTHS,ORIGINAL_BASELINE_SHAS} from '../scripts/pilot-34month-hash-widths.mjs';
const tokens=[
 'carrier:AA','origin:STL','dest:BOS','route:STL-BOS',
 'month:4','dow:3','hour:12','hourbin:3','distancebin:4'];
const rows=Array.from({length:70},(_,i)=>({
 flightDate:'2025-04-01',identity:String(i),tokens:tokens.map((t,j)=>
  j===0&&i%2?'carrier:DL':t),label:i%4===0?1:0}));
test('three supported width ablations and refusal of arbitrary source width',()=>{
 assert.deepEqual(WIDTHS,[8192,32768,131072]);
 assert.equal(indices(tokens,8192).length,10);
 assert.throws(()=>indices(tokens,10),/supported widths/);
 assert.throws(()=>train(rows,10),/fixed epochs/);
 assert.equal(ORIGINAL_BASELINE_SHAS.cancellation.length,64);
});
test('exact fixed-source 8192 baseline fitting and evaluation parity to old registered algorithm',()=>{
 const old=fit(rows,{epochs:4});
 const newer=train(rows,8192,4);
 assert.deepEqual(Array.from(newer),old);
 assert.equal(predict(newer,rows[0].tokens),probability(old,rows[0].tokens));
 const a=evaluate(rows,old),b=metrics(rows,newer);
 for(const key of ['rows','positives','brier','rocAuc','averagePrecision','logLoss','accuracy05']){
  assert.equal(a[key],b[key],key+' must reproduce old static baseline exactly');
 }
});
test('training-only hash footprint improves weakly with width on fixed tokens',()=>{
 const z=WIDTHS.map(w=>collisions(rows,w));
 assert.ok(z.every(x=>x.trainingOnly&&x.distinctScheduleTokens>0));
 assert.ok(z.every(x=>x.collidingDistinctTokens>=0));
 assert.ok(z.at(-1).collidingDistinctTokens<=z[0].collidingDistinctTokens);
 assert.ok(WIDTHS.every(w=>Number.isFinite(predict(train(rows,w,2),tokens))));
});
