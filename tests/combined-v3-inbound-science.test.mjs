import test from 'node:test';
import assert from 'node:assert/strict';
import {auditCombinedV3Science} from '../scripts/audit-combined-v3-inbound-science.mjs';

let cached;
const science=()=>cached??=(auditCombinedV3Science());
test('new teammate v3 is nine genuine serialized original LightGBM heads, not a rerun',()=>{
 const r=science();
 assert.equal(r.modelVersion,'travnr-combined-v3');
 assert.equal(r.serializedNineWeightsAndMetadata.length,9);
 assert.ok(r.serializedNineWeightsAndMetadata.every(x=>
   /^[0-9a-f]{64}$/.test(x.compressedModelSha256)&&
   /^[0-9a-f]{64}$/.test(x.compressedMetaSha256)&&
   x.originalTreeCount>=100&&x.modelFeatureCount>=100));
 assert.equal(r.trueOriginalExternalTrainRowCountsAndElapsedSecondsIndependentlyVerified,false);
 assert.equal(r.customerReady,false);
 assert.equal(r.sameFlightSourceAsOfTailAssignmentProven,false);
});
test('v3 2h/6h original stored parity inputs genuinely use inbound feature family; 24h is unchanged v2',()=>{
 const a=science().byHorizon;
 assert.deepEqual(a.map(x=>x.horizonHours),[2,6,24]);
 for(const h of a){
  assert.ok(h.actualSavedTrainingParityRows>=30);
  for(const head of ['cancel','dot','material']){
   const n=h.meanAbsoluteScoreChangeWhenAllInboundInputsMasked[head];
   assert.ok(Number.isFinite(n)&&n>=0&&n<=1);
  }
  assert.equal(h.thisMissingnessIs40StoredFixtureRowsNotPopulation,true);
  assert.equal(h.archivedBtsTailAssignedAtActualCutoffVerified,false);
  if(h.horizonHours===24){
   assert.equal(h.inboundV3FeatureCount,0);
   assert.equal(h.v3T24EqualsV2SavedScoresAtMachinePrecision,true);
   assert.equal(h.meanAbsoluteScoreChangeWhenAllInboundInputsMasked.material,0);
  }else{
   assert.ok(h.inboundV3FeatureCount>=5);
   assert.ok(h.archivedInputExtraInboundFieldsWithFiniteValue>0);
  }
 }
});
test('sealed April/June v3 archived outcome grade distinguishes DOT from ungraded cancellation/material',()=>{
 const r=science();
 assert.equal(r.cancellationAndMaterial60GradeNotInSealedDOTFiles,true);
 assert.equal(r.gradeRecordsOriginalClaimsOnlyNotIndependentlyRecomputedWithOutcomes,true);
 for(const month of ['april','june']){
  const x=r.sealedReportedDOTGrade[month];
  assert.equal(Object.keys(x).length,4);
  for(const item of Object.values(x)){
   assert.ok(item.archivedReportedRows>500_000);
   assert.ok(item.deltaTopDecilePrecision>0);
   assert.ok(item.archivedReportedDailyBootstrapCI95[0]>0);
   assert.equal(item.cancellationMaterialGradeFromThisFile,false);
  }
 }
 assert.equal(r.aprilClaimedOriginalTrainFitCap,3_000_000);
 assert.equal(r.juneClaimedOriginalTrainFitCap,2_000_000);
 assert.equal(r.calendarSplitNotFreshProjectWideProspective,false);
});

test('original v2 versus v3 genuine 40-input matched cancellation/material/DOT scores expose changed probabilities without inventing target accuracy',()=>{
 const data=science().byHorizon;
 assert.deepEqual(data.map(x=>x.horizonHours),[2,6,24]);
 for(const h of data){
  const changes=h.sameSavedInputV2VersusV3ProbabilityDifferencesByHead;
  const rank=h.sameSavedInputV2VersusV3TopDecileMembershipByHead;
  assert.equal(h.noOutcomeBasedCalibrationRankingOrLiveSourceQualification,true);
  for(const head of ['cancel','material','dot']){
   const p=changes[head],q=rank[head];
   assert.ok(p.meanAbsoluteProbabilityDifference>=0 && p.meanAbsoluteProbabilityDifference<=1);
   assert.ok(p.maximumAbsoluteProbabilityDifference>=p.meanAbsoluteProbabilityDifference);
   assert.equal(q.frozenInputRows,h.actualSavedTrainingParityRows);
   assert.equal(q.topDecileSlots,Math.ceil(q.frozenInputRows/10));
   assert.equal(q.changedTopDecileSelections+q.identicalOriginalFrozenRowsInTopDecile,q.topDecileSlots);
   assert.equal(q.basedOnStoredHistoricalInputsWithoutOutcomeLabels,true);
   if(h.horizonHours===24){
    assert.equal(p.meanAbsoluteProbabilityDifference,0);
    assert.equal(q.changedTopDecileSelections,0);
    assert.equal(p.savedRowsWithChangedProbability,0);
   }
  }
 }
 assert.equal(science().customerReady,false);
 assert.equal(science().sameFlightSourceAsOfTailAssignmentProven,false);
 assert.equal(science().cancellationAndMaterial60GradeNotInSealedDOTFiles,true);
});

test('genuine original frozen v3 model separates inbound aircraft, FAA and NWS source-missing sensitivities without retraining',()=>{
 const data=science().byHorizon;
 const families={operatingAircraft:5,predecessorOriginFAA:6,predecessorOriginNWS:4};
 for(const h of data){
  assert.equal(h.sourceFamilyAblationIsMissingValueDistributionStressNotNewFittedModel,true);
  assert.equal(h.sourceFamilyEffectsNotCausalAndDoNotSumToAllFeaturesEffect,true);
  const x=h.oneFamilyAtATimeOriginalInboundSourceSensitivity;
  assert.deepEqual(Object.keys(x).sort(),Object.keys(families).sort());
  for(const [family,n] of Object.entries(families)){
   assert.equal(x[family].inputFieldsInOriginalModel,h.horizonHours===24?0:n);
   for(const target of ['cancel','material','dot']){
    const m=x[family].effectByTarget[target];
    assert.ok(m.originalSameInputMeanAbsoluteScoreChange>=0&&
      m.originalSameInputMeanAbsoluteScoreChange<=1);
    assert.ok(m.originalSameInputMaximumAbsoluteScoreChange>=m.originalSameInputMeanAbsoluteScoreChange);
    assert.equal(m.originalTopDecileSlots,4);
    assert.ok(m.originalTopDecileReplacementsWhenOneFamilyMissing>=0&&
      m.originalTopDecileReplacementsWhenOneFamilyMissing<=4);
    if(h.horizonHours===24){
     assert.equal(m.originalSameInputMeanAbsoluteScoreChange,0);
     assert.equal(m.originalTopDecileReplacementsWhenOneFamilyMissing,0);
    }
   }
  }
 }
 assert.equal(science().customerReady,false);
 assert.equal(science().sameFlightSourceAsOfTailAssignmentProven,false);
});

test('nine real frozen original peer heads measure numerical finite versus explicitly present historical feature cells',()=>{
 const a=science().originalSavedParityNumericVsExplicitInputHealth;
 assert.equal(a.length,9);
 assert.deepEqual([...new Set(a.map(x=>x.horizonHours))].sort((p,q)=>p-q),[2,6,24]);
 for(const x of a){
  assert.equal(x.archivedHistoricalParityRows,40);
  assert.ok(x.originalModelColumnCount>=100);
  assert.ok(x.originalNumericallyFiniteCellCount<=x.originalModelColumnCount*40);
  assert.equal(x.originalNumericallyFiniteCellCount,
   x.explicitInputKnownCellCount+x.finiteButImplicitDefaultOrUnknownCellCount);
  assert.ok(x.finiteButImplicitDefaultOrUnknownCellCount>=0);
  assert.equal(x.genuineOriginalSourceReceiptOrRightsVerified,false);
  assert.equal(x.representativeProductionCoverage,false);
  assert.equal(x.originalSavedModelRefitted,false);
 }
});

test('original archived 40 flight-input census documents true UNKNOWN aircraft fields rather than 99 percent source fidelity',()=>{
 const all=science().originalSavedParityNumericVsExplicitInputHealth;
 const expectations={
  2:{cols:159,finite:6019,defaults:50,slack:34,inbound:13},
  6:{cols:163,finite:6151,defaults:79,slack:39,inbound:37},
  24:{cols:118,finite:4468,defaults:83,slack:40,inbound:40}
 };
 for(const [hour,ref] of Object.entries(expectations)){
  const rows=all.filter(x=>x.horizonHours===Number(hour));
  assert.equal(rows.length,3);
  for(const item of rows){
   assert.equal(item.archivedHistoricalParityRows,40);
   assert.equal(item.originalModelColumnCount,ref.cols);
   assert.equal(item.originalNumericallyFiniteCellCount,ref.finite);
   assert.equal(item.finiteButImplicitDefaultOrUnknownCellCount,ref.defaults);
   assert.equal(item.explicitInputKnownCellCount,ref.finite-ref.defaults);
   const d=new Map(item.mostFrequentImplicitDefaultOrUnknownFields.map(x=>
    [x.feature,x.rows]));
   assert.equal(d.get('slack_bucket'),ref.slack);
   assert.equal(d.get('inbound_bucket'),ref.inbound);
   assert.equal(item.representativeProductionCoverage,false);
   assert.equal(item.genuineOriginalSourceReceiptOrRightsVerified,false);
  }
 }
 assert.equal(science().modelVersion,'travnr-combined-v3');
 assert.equal(science().improvementInPredictionAccuracyFromThisCode,false);
});
