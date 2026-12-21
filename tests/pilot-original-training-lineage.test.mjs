import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectOriginalTeamLineage} from '../scripts/audit-pilot-original-training-lineage.mjs';
test('real nine original LightGBM heads have 11 train and one separate calibration month, actual row counts UNKNOWN',()=>{
 const r=inspectOriginalTeamLineage();
 assert.equal(r.heads.length,9);
 assert.deepEqual([...new Set(r.heads.map(x=>x.horizonHours))],[2,6,24]);
 assert.deepEqual([...new Set(r.heads.map(x=>x.target))],['dot','cancel','material']);
 assert.ok(r.heads.every(x=>x.trainingMonths.length===11 &&
   x.calibrationMonths.join(',')==='2026-09'&&x.originalFeatureCount>=10));
 assert.equal(r.originalTrainCapPerHead,3000000);
 assert.equal(r.actualTrainRows,null);
 assert.equal(r.actualCalibrationRows,null);
 assert.equal(r.actualOctoberPredictionRows,null);
 assert.equal(r.originalFullTrainingSeconds,null);
 assert.equal(r.claudeDeletionEstablished,false);
 assert.equal(r.sourceRightsAndActualReceiptsProved,false);
 assert.equal(r.customerReady,false);
});
test('original feature lineage audit refuses to misrepresent temporal leakage risk as passed',()=>{
 const r=inspectOriginalTeamLineage();
 assert.ok(Object.values(r.recordedSourceRisks).every(v=>v===true));
 assert.ok(r.heads.every(h=>h.actualSourceFeatureSnapshotKnownBeforeCutoff===false));
 assert.equal(r.historicalDOTGradeExamples.length,2);
 assert.ok(r.historicalDOTGradeExamples.every(x=>x.archivedTwoHourScoredFlights>500000));
 assert.ok(r.heads.some(h=>Object.keys(h.sourceGroups).some(k=>k.includes('FAA'))));
 assert.ok(r.heads.some(h=>Object.keys(h.sourceGroups).some(k=>k.includes('AIRCRAFT'))));
});
