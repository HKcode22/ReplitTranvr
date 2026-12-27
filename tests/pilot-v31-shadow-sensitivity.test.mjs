import test from 'node:test';
import assert from 'node:assert/strict';
import {auditShadowSensitivity} from '../scripts/audit-pilot-v31-shadow-sensitivity.mjs';
test('exact actual shadow model sensitivity on archived inputs, three heads and horizons',()=>{
 const r=auditShadowSensitivity();
 assert.equal(r.binding.policy,'travnr-combined-v3.1-faa-plan');
 assert.deepEqual(r.byHorizon.map(x=>x.horizonHours),[24,6,2]);
 assert.ok(r.archivedFlightHorizonRows>=90);
 assert.equal(r.actualRefits,0);assert.equal(r.independentOutcomeLabels,0);
 assert.equal(r.customerReady,false);
 for(const h of r.byHorizon)for(const k of ['planEffect','jointMissingEffect','allNewInboundMissingEffect','incremental']){
  const s=h[k];assert.ok(s.levelChanges<=h.archivedRows);
  assert.equal(Object.values(s.scenarioLevels).reduce((a,b)=>a+b,0),h.archivedRows);
  for(const v of Object.values(s.byHead))assert.ok(v.maxAbsolute<=1&&v.changedRows<=h.archivedRows&&v.rawTopDecileReplacements<=v.rawTopDecileSlots);
 }
});
