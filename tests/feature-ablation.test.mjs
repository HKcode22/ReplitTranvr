import test from 'node:test';
import assert from 'node:assert/strict';
import {compareFamilyFeatureReports} from '../server/ml/feature-ablation.mjs';
import {FAMILY_NAMES} from '../server/ml/family-training.mjs';
const baselineReport=()=>{
 const head={trainedOn:200,trainPositives:25,comparedOn:100,comparisonPositives:20,
  model:{rows:100,brier:.13,logLoss:.4,rocAuc:.65,averagePrecision:.32},
  trainOnlyConstant:{brier:.16},
  trainOnlySmoothedScheduleRate:{brier:.15},
  developmentCalibration:{expectedCalibrationError:.08},
  pairedDevelopmentDayBlock:{modelMinusTrainConstant:{noPromotion:true,dateBlocks:31}}
 };
 const budgets=[.05,.10,.20].map(x=>({budgetFraction:x,comparisonRows:100,materialEvents:20,
  reviewed:Math.ceil(100*x),eventCapture:1,falseFlags:Math.ceil(100*x)-1,
  observedRecall:.05,uniformRandomExpectedCapture:x*20,promotionAllowed:false}));
 return {schema:'travnr-pilot-multitarget-research-report-v1',
  status:'HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED',featureVariant:'BASELINE_9',
  featureFootprint:{trainOnly:true},cohort:{train:200,comparison:100,holdout:{outcomes:'SEALED'},
   sourceSelectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES'},
  boundaries:{trainThrough:'2024-02-29',validationThrough:'2024-03-31'},
  sourceSha256:[{filename:'jan.csv',sha256:'a',rawRows:300}],
  sourceAudit:{sourceOutcomeAudit:{protectedHoldoutOutcomesAudited:false,auditedThrough:'2024-03-31'}},
  excludedUnknownOrIneligible:Object.fromEntries(FAMILY_NAMES.map(k=>[k,{train:0}])),
  targets:Object.fromEntries(FAMILY_NAMES.map(k=>[k,structuredClone(head)])),
  directMaterialDailyReviewBudget:{fixedBudgetComparisons:budgets}};
};
test('exact matched development cohort comparison keeps negative improvements visible',()=>{
 const a=baselineReport(),b=structuredClone(a);
 b.featureVariant='SCHEDULE_INTERACTIONS_V1';
 b.targets.material_60.model.brier=.15;
 b.targets.material_60.developmentCalibration.expectedCalibrationError=.09;
 b.directMaterialDailyReviewBudget.fixedBudgetComparisons[1].eventCapture=0;
 b.directMaterialDailyReviewBudget.fixedBudgetComparisons[1].falseFlags=10;
 const result=compareFamilyFeatureReports(a,b);
 assert.equal(result.status,'DEVELOPMENT_FEATURE_ABLATION_NO_PROMOTION');
 assert.equal(result.familyMetrics.material_60.metrics.brier.deltaInteractionsMinusBaseline,.01999999999999999);
 assert.equal(result.materialReviewBudgets[1].captureDifference,-1);
 assert.equal(result.customerReady,false);
 assert.equal(result.protectedHoldoutEvaluated,false);
});
test('reject changing source, target composition, chronology, protected outcome state or dates',()=>{
 const a=baselineReport();
 const mutators=[
  b=>{b.sourceSha256[0].sha256='different'},
  b=>{b.cohort.holdout.outcomes='UNSEALED'},
  b=>{b.boundaries.trainThrough='2024-01-31'},
  b=>{b.targets.material_60.comparedOn=101},
  b=>{b.sourceAudit.sourceOutcomeAudit.protectedHoldoutOutcomesAudited=true},
  b=>{b.directMaterialDailyReviewBudget.fixedBudgetComparisons[1].reviewed=11},
  b=>{b.featureVariant='BASELINE_9'},
  b=>{b.targets.cancellation.trainOnlySmoothedScheduleRate.brier=.12}
 ];
 for(const change of mutators){
  const b=structuredClone(a);
  b.featureVariant='SCHEDULE_INTERACTIONS_V1';change(b);
  assert.throws(()=>compareFamilyFeatureReports(a,b),/FEATURE_ABLATION_REFUSED/);
 }
});
