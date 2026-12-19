// Source-matched, frozen development-only feature ablation. Compare metrics
// from the exact same public BTS schedules and known labels, NOT a prospective
// study, model promotion, or independent unseen test.
import {FAMILY_NAMES} from './family-training.mjs';
const fields=['brier','logLoss','rocAuc','averagePrecision'];
const finite=x=>typeof x==='number'&&Number.isFinite(x);
function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function assert(condition,msg){if(!condition)throw Error('FEATURE_ABLATION_REFUSED: '+msg);}
export function compareFamilyFeatureReports(base,challenger){
 for(const [label,r] of [['baseline',base],['interactions',challenger]]){
  assert(r?.schema==='travnr-pilot-multitarget-research-report-v1',label+' schema');
  assert(r.status==='HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED',label+' release status');
  assert(r.cohort?.holdout?.outcomes==='SEALED',label+' holdout unsealed');
  assert(r.cohort?.sourceSelectionMode==='SCHEDULE_ONLY_ALL_OUTCOMES',label+' source mode');
  assert(r.sourceAudit?.sourceOutcomeAudit?.protectedHoldoutOutcomesAudited===false,
    label+' leakage or unavailable outcome audit');
  assert(r.sourceAudit?.sourceOutcomeAudit?.auditedThrough==='2024-03-31',
    label+' frozen development cutoff');
  assert(r.featureFootprint?.trainOnly===true,label+' train-only feature census');
 }
 assert(base.featureVariant==='BASELINE_9','wrong reference features');
 assert(challenger.featureVariant==='SCHEDULE_INTERACTIONS_V1','wrong new features');
 assert(same(base.sourceSha256,challenger.sourceSha256),'source files or hashes differ');
 assert(same(base.sourceAudit,challenger.sourceAudit),'cleaned source audit differs');
 assert(same(base.boundaries,challenger.boundaries),'chronological cutoff differs');
 assert(same(base.cohort,challenger.cohort),'cohort or sealed-test accounting differs');
 assert(same(base.excludedUnknownOrIneligible,challenger.excludedUnknownOrIneligible),
  'family target denominators differ');
 assert(base.cohort?.comparison>0&&base.cohort?.train>0,'empty train/development');
 const deltas={};
 for(const name of FAMILY_NAMES){
  const a=base.targets?.[name],z=challenger.targets?.[name];
  assert(a&&z,'missing family '+name);
  for(const key of ['trainedOn','trainPositives','comparedOn','comparisonPositives'])
   assert(a[key]===z[key],'mismatched '+name+' '+key);
  assert(a.comparedOn>0&&a.comparedOn===a.model?.rows&&z.comparedOn===z.model?.rows,
   'unmatched development observations '+name);
  assert(same(a.trainOnlyConstant,z.trainOnlyConstant)&&
    same(a.trainOnlySmoothedScheduleRate,z.trainOnlySmoothedScheduleRate),
   'baseline changed between experiments '+name);
  const metrics={};
  for(const key of fields){
   const p=a.model[key],q=z.model[key];
   assert(p===null&&q===null||finite(p)&&finite(q),
    'non-finite or mismatched metric '+name+' '+key);
   metrics[key]={baseline:p,interactions:q,
    deltaInteractionsMinusBaseline:p===null?null:q-p};
  }
  const e1=a.developmentCalibration?.expectedCalibrationError;
  const e2=z.developmentCalibration?.expectedCalibrationError;
  assert(finite(e1)&&finite(e2),'missing calibration diagnostic '+name);
  metrics.expectedCalibrationError={baseline:e1,interactions:e2,
   deltaInteractionsMinusBaseline:e2-e1};
  const paired=a.pairedDevelopmentDayBlock?.modelMinusTrainConstant;
  const pairedNew=z.pairedDevelopmentDayBlock?.modelMinusTrainConstant;
  assert(paired?.noPromotion===true&&pairedNew?.noPromotion===true,
    'paired development CI missing '+name);
  deltas[name]={comparedOn:a.comparedOn,positives:a.comparisonPositives,
   metrics,modelOnlyBrierBetter:z.model.brier<a.model.brier,
   improvesTrainOnlyConstant:z.model.brier<z.trainOnlyConstant.brier,
   pairedBrierVsConstant:{baseline:paired,interactions:pairedNew}};
 }
 const a=base.directMaterialDailyReviewBudget?.fixedBudgetComparisons,
       z=challenger.directMaterialDailyReviewBudget?.fixedBudgetComparisons;
 assert(Array.isArray(a)&&Array.isArray(z)&&a.length===3&&z.length===3,
  'missing predeclared 5/10/20 review budgets');
 const materialReviewBudgets=a.map((prior,i)=>{
  const next=z[i];
  assert(prior.budgetFraction===next.budgetFraction&&
    [0.05,0.10,0.20][i]===prior.budgetFraction&&
    prior.comparisonRows===next.comparisonRows&&
    prior.materialEvents===next.materialEvents&&
    prior.reviewed===next.reviewed&&
    prior.promotionAllowed===false&&next.promotionAllowed===false,
    'unmatched material ranking denominators/budgets');
  return {capacityFraction:prior.budgetFraction,reviewed:prior.reviewed,
   materialEvents:prior.materialEvents,baselineCapture:prior.eventCapture,
   interactionCapture:next.eventCapture,
   captureDifference:next.eventCapture-prior.eventCapture,
   baselineRecall:prior.observedRecall,interactionRecall:next.observedRecall,
   baselineFalseReviews:prior.falseFlags,interactionFalseReviews:next.falseFlags,
   uniformRandomExpectedCapture:prior.uniformRandomExpectedCapture};
 });
 return {status:'DEVELOPMENT_FEATURE_ABLATION_NO_PROMOTION',
  featureVariants:[base.featureVariant,challenger.featureVariant],
  matchedSourceFiles:base.sourceSha256.map(x=>({sha256:x.sha256,rawRows:x.rawRows})),
  cohort:base.cohort,featureFootprints:[base.featureFootprint,challenger.featureFootprint],
  familyMetrics:deltas,materialReviewBudgets,
  headsWithLowerBrier:FAMILY_NAMES.filter(k=>deltas[k].modelOnlyBrierBetter),
  note:'March 2024 development only; exploratory feature comparison, no April labels, no independent T-minus clocks or customer promotion.',
  protectedHoldoutEvaluated:false,liveForecast:false,customerReady:false,
  automaticPromotionAllowed:false};
}
