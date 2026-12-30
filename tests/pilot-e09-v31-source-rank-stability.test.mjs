import test from 'node:test';
import assert from 'node:assert/strict';
import {compareFrozenReviewRank,auditV31SourceRankStability} from '../scripts/audit-pilot-e09-v31-source-rank-stability.mjs';

test('E09 tied review-capacity ordering is original-row deterministic, paired and no-label',()=>{
 const a=Array(40).fill(.5),b=Array(40).fill(.5);
 const exact=compareFrozenReviewRank(a,b,4);
 assert.equal(exact.fixedReviewSlots,4);
 assert.equal(exact.topKRetained,4);
 assert.equal(exact.topKDisplaced,0);
 assert.equal(exact.meanAbsoluteRankDisplacement,0);
 assert.equal(exact.noUsefulReviewCaptureOrAccuracyMeasured,true);
 const moved=compareFrozenReviewRank(
  Array.from({length:40},(_,i)=>(40-i)/40),
  Array.from({length:40},(_,i)=>(i+1)/40),4);
 assert.equal(moved.archivedInputs,40);
 assert.equal(moved.topKRetained,0);
 assert.equal(moved.topKDisplaced,4);
});
test('E09 invalid samples, unaligned or unbounded fixed capacity refuse',()=>{
 for(const x of [[],[.1],Array(40).fill(NaN),Array(40).fill(-1),
  Array(40).fill(Infinity),Array(40).fill(1.1)]){
  assert.throws(()=>compareFrozenReviewRank(x,x,4),/PILOT_E09_V31_SOURCE_RANK_HOLD/);
 }
 assert.throws(()=>compareFrozenReviewRank(Array(40).fill(.5),Array(39).fill(.5),4),
  /PILOT_E09_V31_SOURCE_RANK_HOLD/);
 assert.throws(()=>compareFrozenReviewRank(Array(40).fill(.5),Array(40).fill(.5),25),
  /PILOT_E09_V31_SOURCE_RANK_HOLD/);
});
test('E09 original native nine-saved-head source family ranking audit no promotion',()=>{
 const r=auditV31SourceRankStability();
 assert.equal(r.originalModelArtifactSetSha256,
  '49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693');
 assert.deepEqual(r.horizons.map(x=>x.horizonHours),[24,6,2]);
 assert.equal(r.originalArchivedHorizonInputs,120);
 for(const h of r.horizons){
  assert.equal(h.originalArchivedInputRows,40);
  assert.equal(h.fixedTenPercentAdvisorSlots,4);
  for(const [f,v] of Object.entries(h.families)){
   assert.ok(['planeLegs','nationalFeed'].includes(f));
   if(v.finiteMaskedExtraCells===0){
    assert.equal(v.status,'NO_FINITE_SOURCE_VALUES_NOT_TESTABLE');
    assert.equal(v.byHead.cancel,null);
   }else for(const head of ['dot','material','cancel']){
    const x=v.byHead[head];
    assert.equal(x.archivedInputs,40);
    assert.equal(x.fixedReviewSlots,4);
    assert.equal(x.topKRetained+x.topKDisplaced,4);
    assert.ok(x.topKOverlapFraction>=0&&x.topKOverlapFraction<=1);
    assert.equal(x.noUsefulReviewCaptureOrAccuracyMeasured,true);
   }
  }
 }
 for(const field of ['sourceMasksSelectedFromOutcomeLabels','modelWeightsOrProbabilityMappingAltered',
  'providerOutagesActuallyObserved','reviewCaptureAccuracyOrCommercialEfficacyMeasured',
  'customerReady','modelPromotionAllowed'])assert.equal(r[field],false);
 assert.equal(r.actualNewBaseModelFits,0);
 assert.equal(JSON.stringify(r).includes('recordLocator'),false);
});
