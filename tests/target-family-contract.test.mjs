import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileResearchTargets} from '../server/ml/target-family-contract.mjs';
const sample=()=>({cancelProbability:0.2,operatedDelayExceedance:{15:.5,30:.4,60:.25,120:.1},
 operatedDelayQuantiles:{0.1:-10,0.5:9,0.9:95},directMaterialProbability:0.43});
test('only conditional operated risks compose with cancellation; not a customer alert',()=>{
 const out=reconcileResearchTargets(sample());
 assert.equal(out.status,'HISTORICAL_RESEARCH_COMPOSITION_ONLY');
 assert.ok(Math.abs(out.composedMaterialProbability-.4)<1e-12);
 assert.ok(Math.abs(out.directMinusComposed-.03)<1e-12);
 assert.equal(out.customerReady,false);assert.equal(out.noLiveWarning,true);
 assert.equal(out.asOfTMinusQualified,false);
});
test('missing risk family abstains; no invented zero or eligible probabilities',()=>{
 for(const v of [null,undefined]){
  const out=reconcileResearchTargets({...sample(),cancelProbability:v});
  assert.equal(out.composedMaterialProbability,null);
  assert.match(out.status,/ABSTAIN/);
 }
});
test('reject bad probabilities, nonnested delay thresholds, crossing delay quantiles',()=>{
 for(const x of [{cancelProbability:1.01},{cancelProbability:-.1},{cancelProbability:NaN},
  {operatedDelayExceedance:{15:.1,30:.4,60:.2,120:0}},
  {operatedDelayQuantiles:{0.1:40,0.5:30,0.9:90}},
  {operatedDelayExceedance:{15:.2,30:.1,60:undefined,120:0}}]){
  assert.throws(()=>reconcileResearchTargets({...sample(),...x}));
 }
});
test('independently fit direct model disagreement is exposed without silent projection',()=>{
 const out=reconcileResearchTargets({...sample(),directMaterialProbability:.1,operatedDelayQuantiles:null});
 assert.equal(out.directBelowCancellation,true);
 assert.equal(out.directMaterialProbability,.1);
 assert.equal(out.composedMaterialProbability,.4);
 assert.equal(out.operatedDelayQuantiles,null);
});
