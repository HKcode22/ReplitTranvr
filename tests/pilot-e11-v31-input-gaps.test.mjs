import test from 'node:test';
import assert from 'node:assert/strict';
import {featureFamily,missingFamilies} from '../server/live/provenance.mjs';
import {summarizeMissingSources,auditV31ArchivedInputGaps} from '../scripts/audit-pilot-e11-v31-input-gaps.mjs';

function witness(nonfinite=[],defaulted=[],structural=[]){
 const names=[...new Set([...nonfinite,...defaulted,...structural])].sort();
 const coverageByHead=Object.fromEntries(['cancel','material','dot'].map(h=>[h,{
  components:[{}],total:20,explicitInputKnown:20-names.length,
  nonFiniteFeatureNames:nonfinite,implicitDefaultNames:defaulted,
  structuralWarningNames:structural}]));
 return {complete:names.length===0,missingInputs:names,coverageByHead};
}
test('E11 family counts are unique per archived input, even when heads repeat a feature',()=>{
 const a=summarizeMissingSources([
  witness(['z_o_gs','z_d_gdp'],['recent_rate']),
  witness(['z_o_gs'],['recent_rate']),
  witness([],[],[])
 ]);
 assert.equal(a.archivedHorizonInputs,3);
 assert.equal(a.incompleteInputs,2);
 assert.equal(a.completeInputs,1);
 assert.equal(a.sourceFamiliesByAffectedArchivedRows.faaAdvisories,2);
 assert.equal(a.sourceFamiliesByAffectedArchivedRows.flightHistory,2);
 assert.equal(a.missingFeatures.find(x=>x.name==='z_o_gs').missingRows,2);
 assert.equal(a.missingFeatures.find(x=>x.name==='recent_rate').implicitDefaultRows,2);
 assert.equal(a.perFamilyCountsAreOverlappingNotDistinctFlights,true);
});
test('E11 corruption and fabricated complete input fail closed',()=>{
 for(const x of [[],[{}],[{...witness(['z_o_gs']),complete:true}],
  [{...witness(['z_o_gs']),missingInputs:[]}],
  [witness(['bad/name'])],[{...witness([]),coverageByHead:{}}],
  [{...witness(['z_o_gs']),missingInputs:['z_o_gs','z_o_gs']}]])
   assert.throws(()=>summarizeMissingSources(x),/PILOT_E11_SAVED_INPUT_GAP_HOLD/);
});
test('E11 loaded official saved head inputs yield 120 bounded and unpromoted audits',()=>{
 const r=auditV31ArchivedInputGaps();
 assert.equal(r.schema,'travnr-pilot-e11-official-v31-archived-input-gaps-v1');
 assert.equal(r.modelBinding.artifactSetSha256,
  '49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693');
 assert.equal(r.sampledArchivedHorizonInputs,120);
 assert.deepEqual(r.byHorizon.map(x=>x.horizonHours),[24,6,2]);
 for(const h of r.byHorizon){
  assert.equal(h.archivedHorizonInputs,40);
  assert.equal(h.completeInputs+h.incompleteInputs,40);
  assert.ok(h.missingFeatures.length>0);
  assert.equal(h.perFamilyCountsAreOverlappingNotDistinctFlights,true);
  for(const head of ['cancel','material','dot']){
   assert.equal(h.byHead[head].incompleteRows<=40,true);
   assert.equal(h.byHead[head].totalFeatureCells>0,true);
  }
 }
 for(const key of ['weightsOrScoringAltered','customerReady','modelPromotionAllowed',
 'originalSourceReceiptVerified','independentProspectiveAccuracyMeasured','sourceQualifyingOutputProduced'])
  assert.equal(r[key],false);
});

test('E11 original and inbound FAA plan source families stay distinct from advisory events',()=>{
 for(const k of ['z_o_plan','z_d_plan','z_in_o_plan'])assert.equal(featureFamily(k),'faaPlans');
 for(const k of ['z_o_gs','z_d_gdp','z_in_o_dly'])assert.equal(featureFamily(k),'faaAdvisories');
 const grouped=missingFamilies(['z_o_plan','z_d_plan','z_in_o_plan','z_o_gs']);
 assert.deepEqual(grouped.faaPlans,['z_o_plan','z_d_plan','z_in_o_plan']);
 assert.deepEqual(grouped.faaAdvisories,['z_o_gs']);
});

test('E11 rejects equal-length duplicate union and duplicate or malformed reason arrays',()=>{
 const both=witness(['z_o_gs','z_d_gdp']);
 assert.throws(()=>summarizeMissingSources([{...both,missingInputs:['z_o_gs','z_o_gs']}]),/PILOT_E11_SAVED_INPUT_GAP_HOLD/);
 assert.throws(()=>summarizeMissingSources([witness(['z_o_gs','z_o_gs'])]),/PILOT_E11_SAVED_INPUT_GAP_HOLD/);
 const bad=witness(['z_o_gs']);bad.coverageByHead.dot.nonFiniteFeatureNames=null;
 assert.throws(()=>summarizeMissingSources([bad]),/PILOT_E11_SAVED_INPUT_GAP_HOLD/);
});
test('E11 gap signatures conserve incomplete rows and isolate single-family-only gaps',()=>{
 const a=summarizeMissingSources([witness(['z_o_gs','z_d_gdp']),witness(['z_o_gs'],['recent_rate']),witness(['z_o_plan']),witness([])]);
 assert.deepEqual(a.incompleteInputFamilySignatures,{'faaAdvisories':1,'faaAdvisories+flightHistory':1,'faaPlans':1});
 assert.deepEqual(a.hypotheticalSingleFamilyOnlyGapRows,{faaAdvisories:1,faaPlans:1});
 assert.equal(Object.values(a.incompleteInputFamilySignatures).reduce((x,y)=>x+y,0),a.incompleteInputs);
 assert.equal(a.singleFamilyOnlyGapIsNotSourceRecoveryOrQualifiedScoring,true);
 const r=auditV31ArchivedInputGaps();
 for(const h of r.byHorizon){
  assert.equal(Object.values(h.incompleteInputFamilySignatures).reduce((x,y)=>x+y,0),h.incompleteInputs);
  assert.ok(Object.values(h.hypotheticalSingleFamilyOnlyGapRows).reduce((x,y)=>x+y,0)<=h.incompleteInputs);
 }
});
