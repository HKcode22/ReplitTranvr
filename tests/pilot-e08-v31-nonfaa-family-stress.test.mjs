import test from 'node:test';
import assert from 'node:assert/strict';
import {maskNonFaaExtraFamily,auditNonFaaFamilyStress,FAMILIES} from '../scripts/audit-pilot-e08-v31-nonfaa-family-stress.mjs';

test('E08 exact one-family numerical mask is immutable, label-free, excludes FAA',()=>{
 const input={origin:'STL',extra:{z_o_gs:1,z_o_plan:2,z_o_nws_winter:3,
  z_prev_last_arr_late:4,z_tail30_rate:0.25,z_age:23,z_pad:1.1,note:'text'},counts:{n:2}};
 const before=JSON.stringify(input);
 const a=maskNonFaaExtraFamily(input,'nationalFeed');
 assert.equal(a.changedFiniteFeatureCells,1);
 assert.equal(a.input.extra.z_tail30_rate,null);
 for(const key of ['z_o_gs','z_o_plan','z_o_nws_winter','z_prev_last_arr_late','z_age','z_pad'])
  assert.equal(a.input.extra[key],input.extra[key]);
 assert.equal(a.input.counts,input.counts);
 assert.equal(JSON.stringify(input),before,'original archive remains immutable');
 const p=maskNonFaaExtraFamily(input,'planeLegs');
 assert.equal(p.changedFiniteFeatureCells,1);
 assert.equal(p.input.extra.z_prev_last_arr_late,null);
 const w=maskNonFaaExtraFamily(input,'nwsOrigin');
 assert.equal(w.changedFiniteFeatureCells,1);
 assert.equal(w.input.extra.z_o_nws_winter,null);
 for(const bad of ['faaAdvisories','faaPlans','all',null,undefined])
  assert.throws(()=>maskNonFaaExtraFamily(input,bad),/E08_NONFAA_FAMILY_STRESS_HOLD/);
 for(const bad of [null,{},[],{extra:null},{extra:[]}])
  assert.throws(()=>maskNonFaaExtraFamily(bad,'nationalFeed'),/E08_NONFAA_FAMILY_STRESS_HOLD/);
});
test('E08 exact saved nine-head V3.1 non-FAA family stresses remain research-only',()=>{
 const r=auditNonFaaFamilyStress();
 assert.equal(r.schema,'travnr-e08-official-v31-nonfaa-family-stress-v1');
 assert.equal(r.originalOfficialArtifactSetSha256,
  '49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693');
 assert.match(r.archivedParitySha256,/^[a-f0-9]{64}$/);
 assert.equal(r.archivedInputHorizonCount,120);
 assert.deepEqual(r.byHorizon.map(x=>x.horizonHours),[24,6,2]);
 for(const h of r.byHorizon){
  assert.equal(h.archivedInputs,40);
  assert.equal(h.incompleteBeforeStress,40);
  assert.deepEqual(Object.keys(h.families),FAMILIES);
  for(const x of Object.values(h.families)){
   assert.equal(x.archivedHorizonInputs,40);
   assert.ok(x.initiallyFiniteExtraFeatureCellsMasked>=0);
   assert.ok(x.archivedInputsWithFiniteMask<=40);
   assert.equal(x.noSourceOutageOrAccuracyInferred,true);
   for(const val of Object.values(x.meanAbsoluteProbabilityShiftByHead))
    assert.ok(typeof val==='number'&&Number.isFinite(val)&&val>=0&&val<=1);
   assert.ok(x.nestedCancelMaterialViolations>=0&&x.nestedCancelMaterialViolations<=40);
   if(x.initiallyFiniteExtraFeatureCellsMasked===0)
    assert.equal(x.status,'NO_FINITE_FAMILY_VALUES_TO_STRESS');
  }
 }
 assert.equal(r.actualNewBaseModelFits,0);
 for(const k of ['originalModelWeightsAltered',
  'independentlyVerifiedOriginalSourceAvailability','measuredProviderOutageFrequency',
  'measuredPredictiveAccuracy','modelPromoted','customerReady'])assert.equal(r[k],false);
 assert.equal(r.comparedSameArchivedInputsWithoutOutcomeLabels,true);
 assert.ok(!JSON.stringify(r).includes('recordLocator'));
});
