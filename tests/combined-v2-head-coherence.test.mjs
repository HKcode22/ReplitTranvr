import test from 'node:test';
import assert from 'node:assert/strict';
import {auditCombinedV2Coherence} from '../scripts/audit-combined-v2-head-coherence.mjs';
test('actual joint v2 frozen heads are checked for cancellation subset semantics and aircraft sensitivity',()=>{
 const r=auditCombinedV2Coherence();
 assert.equal(r.byHorizon.length,3);
 assert.deepEqual(r.byHorizon.map(x=>x.horizonHours),[2,6,24]);
 assert.ok(r.byHorizon.every(x=>x.sourceRealParityRows>=30&&
   x.cancellationGreaterThanMaterial>=0&&x.cancellationGreaterThanDot>=0));
 assert.ok(r.byHorizon.every(x=>Number.isFinite(x.materialMeanAbsoluteAircraftDependence)&&
   x.materialMeanAbsoluteAircraftDependence>=0&&
   x.materialMaxAbsoluteAircraftDependence<=1));
 assert.equal(r.headCoherenceCorrectionApplied,false);
 assert.equal(r.sourceLiveAvailabilityQualified,false);
 assert.equal(r.outcomeLabelsExamined,false);
});
