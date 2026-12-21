import test from 'node:test';
import assert from 'node:assert/strict';
import {auditActualV2ParityFeatures} from '../scripts/audit-combined-v2-parity-feature-health.mjs';
test('actual 9-head archived LightGBM parity features have measured sample missingness and split-index use',()=>{
 const r=auditActualV2ParityFeatures();
 assert.equal(r.fixtureHeadCount,9);
 assert.deepEqual([...new Set(r.evidenceViews.map(x=>x.horizonHours))].sort((a,b)=>a-b),[2,6,24]);
 assert.ok(r.evidenceViews.every(x=>x.fixtureRows>=25&&x.featureCount>10&&
   x.observedFeatureCells+x.missingFeatureCells===x.fixtureRows*x.featureCount));
 assert.ok(r.evidenceViews.every(x=>Object.values(x.groups).reduce(
   (a,b)=>a+b.features,0)===x.featureCount));
 assert.ok(r.evidenceViews.every(x=>!x.performanceReestimated&&!x.sourceReceiptTimeVerified));
 assert.equal(r.modelFittedThisRun,false);
 assert.equal(r.inputRowsContainHistoricalPostflightSourceRisk,true);
});
