import test from 'node:test';
import assert from 'node:assert/strict';
import {nestedCancellationMaterial,auditV31FrozenHeadCoherence} from '../scripts/audit-pilot-e08-v31-head-coherence.mjs';

test('E08 nested cancellation union semantics use Material60 but not independent DOT15',()=>{
 const x=nestedCancellationMaterial([
  {cancel:0.15,material:0.18,dot:0.01},
  {cancel:0.45,material:0.20,dot:0.85},
  {cancel:0.30,material:0.29,dot:0.09}]);
 assert.equal(x.rows,3);
 assert.equal(x.cancellationGreaterThanMaterialRows,2);
 assert.equal(x.dot15NotAssumedToIncludeCancellation,true);
 assert.equal(x.materialIncludesCancellationInTargetDefinition,true);
 assert.equal(x.projectionOrScoreCorrectionApplied,false);
 assert.ok(Math.abs(x.maxExcessCancelOverMaterial-0.25)<1e-10);
 assert.ok(Math.abs(x.meanPositiveExcessCancelOverMaterial-(.26/3))<1e-10);
});
test('E08 mismatched or malformed saved model probabilities fail closed',()=>{
 for(const bad of [[],[{cancel:NaN,material:.4,dot:.2}],
  [{cancel:Infinity,material:.4,dot:.2}],
  [{cancel:.5,material:-.4,dot:.2}],
  [{cancel:.5,material:1.001,dot:.2}],
  [{cancel:null,material:.8,dot:.2}],
  [{cancel:.5,material:.8,dot:undefined}]])
   assert.throws(()=>nestedCancellationMaterial(bad),/E08_V31_HEAD_COHERENCE_HOLD/);
});
test('E08 actual saved official V3.1 heads audited against source-masked aligned archive, never promoted',()=>{
 const x=auditV31FrozenHeadCoherence();
 assert.equal(x.schema,'travnr-e08-official-v31-archived-head-coherence-v1');
 assert.equal(x.status,'REAL_SAVED_MODEL_ARCHIVE_DESCRIPTIVE_ONLY');
 assert.equal(x.modelBinding.policy,'travnr-combined-v3.1-faa-plan');
 assert.match(x.archivedParityCompressedSha256,/^[0-9a-f]{64}$/);
 assert.equal(x.actualNewModelFitCount,0);
 assert.deepEqual(x.byHorizon.map(v=>v.horizonHours),[24,6,2]);
 assert.equal(x.originalComponentCount,9);
 assert.equal(x.actualOriginalSourceReceiptVerified,false);
 assert.equal(x.independentProspectiveAccuracyMeasured,false);
 assert.equal(x.customerReady,false);
 assert.equal(x.modelPromotionAllowed,false);
 for(const h of x.byHorizon){
  assert.ok(h.archivedMaterialHeadInputRows>=30);
  assert.ok(h.sourceMaskCells>=h.sourceMaskOriginallyFiniteCells);
  assert.ok(h.sourceMaskOriginallyFiniteCells>=0);
  assert.equal(h.originalSavedModel.rows,h.archivedMaterialHeadInputRows);
  assert.equal(h.officialV31PlanQuarantine.rows,h.archivedMaterialHeadInputRows);
  assert.equal(h.syntheticFaaUnavailability.rows,h.archivedMaterialHeadInputRows);
  for(const bucket of [h.originalSavedModel,h.officialV31PlanQuarantine,h.syntheticFaaUnavailability]){
   assert.ok(bucket.cancellationGreaterThanMaterialRows>=0);
   assert.ok(bucket.maxExcessCancelOverMaterial>=0);
   assert.equal(bucket.projectionOrScoreCorrectionApplied,false);
   assert.equal(bucket.dot15NotAssumedToIncludeCancellation,true);
   assert.equal(bucket.thisIsNotOutcomeAccuracy,true);
  }
 }
 assert.equal(JSON.stringify(x).includes('recordLocator'),false);
});
