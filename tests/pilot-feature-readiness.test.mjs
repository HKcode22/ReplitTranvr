import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFeatureAtlas} from '../scripts/report-combined-feature-atlas.mjs';
import {inspectSourceQualification,readinessMarkdown,GROUP_RISK} from '../scripts/audit-pilot-feature-readiness.mjs';
test('read all 18 original saved model head manifests and every one of the actual 163 feature names',()=>{
 const q=inspectSourceQualification(buildFeatureAtlas());
 assert.equal(q.totalDistinctSourceModelFeatureNames,163);
 assert.equal(q.originalHeadMetadataCount,18);
 assert.equal(new Set(q.allFields.map(x=>x.name)).size,163);
 assert.equal(Object.values(q.sourceGroupCounts).reduce((a,b)=>a+b,0),163);
 assert.equal(q.bySavedVersionAndHead.v2.length,9);
 assert.equal(q.bySavedVersionAndHead.v3.length,9);
 assert.equal(q.all20mBtsSourceRowsTrainedOnThis163FeatureMatrix,false);
 assert.equal(q.qualifiesForLiveCustomerPrediction,false);
 assert.ok(q.allFields.every(x=>x.providerReceiptBeforeOriginalFlightCutoffVerified===false));
 assert.equal(q.dataScopeReference.originalBTSFAA_IEM_TAF7dayOriginalDistinctFlights,14764);
 assert.match(readinessMarkdown(q),/not evidence 20m flights/i);
});
test('unknown source class or missing saved metadata must fail, no future-data proof from a name',()=>{
 const a=buildFeatureAtlas();
 const copy=structuredClone(a);copy.fields[0].group='INVENTED_DATASET';
 assert.throws(()=>inspectSourceQualification(copy),/Unknown or ungrouped/);
 const missing=structuredClone(a);missing.fields.pop();
 assert.throws(()=>inspectSourceQualification(missing),/163/);
 assert.equal(typeof GROUP_RISK.METAR_OBSERVATION_RECEIPT.finding,'string');
 assert.equal(typeof GROUP_RISK.AIRCRAFT_ASSIGNMENT_AND_PREV_LEG_NEEDS_ASOF.finding,'string');
});
