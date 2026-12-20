#!/usr/bin/env node
// Shared BTS source parser and predeclared chronological partitions, not live APIs.
import {writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {trainFamilyResearch,scoreFamilyResearch,familyResearchAdmission} from '../server/ml/family-training.mjs';
const args=process.argv.slice(2);let out='',cap=120000,sample=.28,trainThrough='',validationThrough='',calibrationStart=null,sourceSelectionMode='COMPOSITE_LABELED',featureVariant='BASELINE_9';const files=[];
for(let i=0;i<args.length;i++){
 const s=args[i];if(s==='--out')out=args[++i];
 else if(s==='--max-rows')cap=Number(args[++i]);
 else if(s==='--sample')sample=Number(args[++i]);
 else if(s==='--train-through')trainThrough=args[++i];
 else if(s==='--validation-through')validationThrough=args[++i];
 else if(s==='--calibration-start')calibrationStart=args[++i];
 else if(s==='--source-selection')sourceSelectionMode=args[++i];
 else if(s==='--feature-variant')featureVariant=args[++i];
 else if(s.startsWith('-'))throw Error('Unknown option '+s);else files.push(s);
}
if(!out||files.length<3||!Number.isInteger(cap)||cap<1000||cap>400000||
 !(sample>0&&sample<=1)||!trainThrough||!validationThrough)
 throw Error('Usage: node scripts/train-family-research.mjs --out DIR --sample 0.28 --max-rows 120000 --train-through YYYY-MM-DD --validation-through YYYY-MM-DD bts_YYYY_MM.csv...');
if(!['COMPOSITE_LABELED','SCHEDULE_ONLY_ALL_OUTCOMES'].includes(sourceSelectionMode))
 throw Error('Unapproved source selection');
const loaded=await loadPublicCsv(files,{sampleFraction:sample,maxRows:cap,
 selectionMode:sourceSelectionMode,auditThrough:validationThrough});
const {model,report}=trainFamilyResearch(loaded.rows,{trainThrough,validationThrough,
 calibrationStart,sourceSelectionMode,featureVariant});
mkdirSync(out,{recursive:true});
const mod=JSON.stringify(model)+'\n';
const rep=JSON.stringify({...report,sourceAudit:loaded.audit,
 sourceSha256:loaded.sources.map(({filename,sha256,rawRows})=>({filename,sha256,rawRows})),
 codeSha:process.env.GITHUB_SHA||null},null,2)+'\n';
writeFileSync(join(out,'family-models.json'),mod,{flag:'wx'});
writeFileSync(join(out,'family-report.json'),rep,{flag:'wx'});
const sha=s=>createHash('sha256').update(s).digest('hex');
const f=model.support;const sampleFeatures={carrier:'AA',origin:'STL',dest:'BOS',
 route:'STL-BOS',month:'4',dow:'3',hour:'6',hourbin:'1',distancebin:'4'};
const tokens=Object.entries(sampleFeatures).map(([k,v])=>k+':'+v);
const score=scoreFamilyResearch(model,tokens);
console.log(JSON.stringify({status:'REAL_BTS_SAMPLED_MODEL_TRAINED_DEVELOPMENT_ONLY',
 model:resolve(out,'family-models.json'),modelSha256:sha(mod),
 report:resolve(out,'family-report.json'),reportSha256:sha(rep),
 sourceFileCount:files.length,sourceRows:loaded.audit.parsed,
 sourceSelectionMode,featureVariant,featureFootprint:report.featureFootprint,
 sourceAudit:loaded.audit,
 cohort:report.cohort,admission:familyResearchAdmission(report),
 calibration:calibrationStart?'INDEPENDENT_FEB_INTERCEPT_ONLY':'NONE',metrics:Object.fromEntries(Object.entries(report.targets).map(([k,v])=>[k,{
  brier:v.model.brier,baselineBrier:v.trainOnlyConstant.brier,
  smoothedRateBrier:v.trainOnlySmoothedScheduleRate.brier,
  brierLiftVersusSmoothedRate:v.brierLiftVersusSmoothedRate,
  auc:v.model.rocAuc,ap:v.model.averagePrecision,
  supportQualifiedCoverage:{
   eligible:v.trainingSupportDevelopmentCoverage.eligibleLabeledRows,
   qualified:v.trainingSupportDevelopmentCoverage.supportQualifiedRows,
   abstained:v.trainingSupportDevelopmentCoverage.abstainedRows,
   qualifiedFraction:v.trainingSupportDevelopmentCoverage.supportQualifiedFraction,
   supportQualifiedBrier:v.trainingSupportDevelopmentCoverage.supportedRowsModelBrier,
   supportQualifiedConstantBrier:v.trainingSupportDevelopmentCoverage.supportedRowsTrainConstantBrier
  },
  matchedMonths:{cohortRows:v.matchedDevelopmentMonths.cohortRows,
   supportedMonths:v.matchedDevelopmentMonths.supportedMonths,
   lowSupportMonths:v.matchedDevelopmentMonths.lowSupportMonths,
   monthsBeatingConstant:v.matchedDevelopmentMonths.monthsBeatingTrainConstant,
   monthsBeatingSmoothedRate:v.matchedDevelopmentMonths.monthsBeatingTrainSmoothedRate}
 }])),fullSixScheduleCoverage:report.fullSixScheduleCoverage,
 operatedDelayQuantileBaseline:{
  trainingRows:model.operatedDelayQuantileBaseline.trainingRows,
  observedOperatedRows:model.operatedDelayQuantileBaseline.eligibleOperatedRows,
  validation:report.operatedDelayQuantileDevelopment,
  quantileRegressionFitted:false,asOfTMinusQualified:false
 },operatedDelayQuantileRegression:{
   trainingRows:model.operatedDelayQuantileRegression.trainingRows,
   observedOperatedTrainingRows:model.operatedDelayQuantileRegression.eligibleOperatedRows,
   epochs:model.operatedDelayQuantileRegression.epochs,
   learningRate:model.operatedDelayQuantileRegression.learningRate,
   audit:report.operatedDelayQuantileRegressionDevelopment,
   quantileRegressionFitted:true,holdoutEvaluated:false,
   asOfTMinusQualified:false,customerReady:false
 },materialBudget:report.directMaterialDailyReviewBudget,
 supportConstrainedAdvisorCapacity:report.supportConstrainedAdvisorCapacity,
 materialPolicySensitivity:report.materialPolicySensitivity,
 exampleSchedule:{status:score.status},
 liveForecast:false,customerReady:false,holdoutEvaluated:false},null,2));
