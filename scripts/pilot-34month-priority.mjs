#!/usr/bin/env node
// 34 genuine monthly public BTS originals, outcome-blind 800k maximum sampler,
// train-only two distinct binary departure targets and July-Oct 2026 SEALED.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {loadPublicCsv,datePartitions,fit,evaluate,probability,hashFootprint,MODEL_SCHEMA,DIMENSIONS} from '../server/ml/model.mjs';
import {familyLabel} from '../server/ml/family-training.mjs';
import {fixedDailyReviewBudgets} from '../server/ml/review-budget.mjs';
export const START_MONTH='2024-01';
export const END_MONTH='2026-10';
export const TRAIN_THROUGH='2025-12-31';
export const VALIDATE_THROUGH='2026-06-30';
export const MAX_SAMPLE_ROWS=800000;
export const SAMPLE_FRACTION=0.3;
export const FEATURE_TOKENS=Object.freeze(['carrier','origin','dest','route','month','dow','hour','hourbin','distancebin']);
export const HEADS=Object.freeze(['cancellation','material_60']);
export const SOURCE_MONTHS=Object.freeze([
 ...Array.from({length:12},(_,i)=>'2024-'+String(i+1).padStart(2,'0')),
 ...Array.from({length:12},(_,i)=>'2025-'+String(i+1).padStart(2,'0')),
 ...Array.from({length:10},(_,i)=>'2026-'+String(i+1).padStart(2,'0'))
]);
const refuse=(ok,msg)=>{if(!ok)throw Error('PILOT_34MONTH_PRIORITY_REFUSED: '+msg);};
const sha=s=>createHash('sha256').update(s).digest('hex');
export function checkOriginals(inventory){
 refuse(Array.isArray(inventory?.sources)&&inventory.sources.length===34,
  'Expected 34 original BTS source files');
 const months=inventory.sources.map(x=>x.month);
 refuse(JSON.stringify(months)===JSON.stringify(SOURCE_MONTHS),
  'Expected exact Jan 2024 through Oct 2026 source order');
 refuse(inventory.sources.every(x=>typeof x.csv_sha256==='string'&&
  /^[0-9a-f]{64}$/.test(x.csv_sha256)),'Original monthly SHA missing');
 return months;
}
export function splitLabelsByScope(rows,assignment,head){
 refuse(HEADS.includes(head),'Unknown distinct target');
 const train=[],validation=[];let holdoutRows=0;
 const calendar={train:{},validation:{}};
 const unknown={train:0,validation:0};
 for(const row of rows){
  const part=assignment.get(row.flightDate);
  refuse(part==='train'||part==='validation'||part==='test',
   'Unexpected flight date/scope');
  if(part==='test'){
   // Do not touch postflight labels for sealed July-Oct source rows.
   holdoutRows++;
   continue;
  }
  const y=familyLabel(row,head);
  if(y!==0&&y!==1){unknown[part]++;continue;}
  const record={flightDate:row.flightDate,identity:row.identity,tokens:row.tokens,label:y};
  (part==='train'?train:validation).push(record);
  const month=row.flightDate.slice(0,7),stat=calendar[part][month]||{rows:0,events:0};
  stat.rows++;stat.events+=y;calendar[part][month]=stat;
 }
 return {train,validation,holdoutRows,unknown,
  monthlyKnownEvents:calendar};
}
export function trainAndReport(rows,assignment,{epochs=4}={}){
 refuse(Array.isArray(rows)&&rows.length>=100&&Number.isInteger(epochs)&&epochs>=1&&epochs<=8,
  'Complete source cohort or bounded epochs missing');
 const result={};
 for(const head of HEADS){
  const group=splitLabelsByScope(rows,assignment,head);
  refuse(group.train.length>100&&group.validation.length>50&&
   group.train.some(x=>x.label===0)&&group.train.some(x=>x.label===1)&&
   group.validation.some(x=>x.label===0)&&group.validation.some(x=>x.label===1),
   'Actual distinct training and validation outcomes required '+head);
  const t=performance.now(),weights=fit(group.train,{epochs});
  const seconds=(performance.now()-t)/1000;
  const trained=evaluate(group.train,weights);
  const validated=evaluate(group.validation,weights);
  const prior=trained.positives/trained.rows;
  const valprevalence=validated.positives/validated.rows;
  const brierConstant=valprevalence*(1-prior)**2+(1-valprevalence)*prior**2;
  const workload=fixedDailyReviewBudgets(group.validation.map(row=>({
   flightDate:row.flightDate,identity:row.identity,label:row.label,
   score:probability(weights,row.tokens)
  })));
  result[head]={
   trainRows:group.train.length,trainEvents:trained.positives,
   validationRows:group.validation.length,validationEvents:validated.positives,
   trainUnknownOutcome:group.unknown.train,
   validationUnknownOutcome:group.unknown.validation,
   holdoutScheduleRowsWithoutReadbackOfOutcomes:group.holdoutRows,
   monthlyKnownCounts:group.monthlyKnownEvents,
   trainFitSecondsMeasured:Number(seconds.toFixed(4)),
   train:trained,validation:validated,
   trainPrevalenceConstantBaseline:{
    prevalence:prior,validationBrier:brierConstant,
    validationAveragePrecisionBaseline:valprevalence,
    brierImprovement:modelToConstantImprovement(brierConstant,validated.brier)
   },
   reviewerBudgetsValidationOnly:workload,
   actualSourceFeatures:FEATURE_TOKENS,
   trainOnlyHashFootprint:hashFootprint(group.train),
   frozenWeightsSha256:sha(JSON.stringify(weights)),
   modelWeights:weights,
   actualPreCutoffSourcesOrOriginalScheduleIssueVerified:false,
   separateCancellationAndMaterialTargetsNotCombined:true,
   eligibleForLiveCustomerServing:false
  };
 }
 return result;
}
export function modelToConstantImprovement(a,b){
 refuse(Number.isFinite(a)&&Number.isFinite(b),'Finite baseline and model losses');
 return a-b;
}
async function main(){
 const args=process.argv.slice(2);
 if(args.length<3||args[0]!=='--out')throw Error('Usage: node scripts/pilot-34month-priority.mjs --out NEW_DIR pilot-data/bts_2024_01.csv ... 34 months');
 const out=args[1],inputs=args.slice(2);
 refuse(inputs.length===34,'Exactly 34 original BTS monthly files must be supplied');
 refuse(inputs.every((s,i)=>s.endsWith('bts_'+SOURCE_MONTHS[i].replace('-','_')+'.csv')),
  'Expected sorted 34 monthly source paths');
 const sourceManifest=JSON.parse(readFileSync(join(inputs[0].slice(0,inputs[0].lastIndexOf('/')),'download-manifest.json'),'utf8'));
 checkOriginals(sourceManifest);
 const t=performance.now();
 const loaded=await loadPublicCsv(inputs,{sampleFraction:SAMPLE_FRACTION,
  maxRows:MAX_SAMPLE_ROWS,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',
  auditThrough:VALIDATE_THROUGH,sealedOutcomeFrom:'2026-07-01'});
 const dataSeconds=(performance.now()-t)/1000;
 refuse(loaded.sources.length===34&&loaded.rows.length>1000&&
  loaded.rows.length<=MAX_SAMPLE_ROWS&&
  loaded.audit.outcomeSelectionPerformed===false&&
  loaded.audit.sourceOutcomeAudit?.protectedHoldoutOutcomesAudited===false&&
  loaded.rows.filter(r=>r.flightDate>='2026-07-01').every(r=>
   r.cancelled===null&&r.operatedDelayMinutes===null&&r.label===null),
  'All months, outcome-independent sampling and truly suppressed holdout source outcomes');
 for(let i=0;i<34;i++)refuse(loaded.sources[i].expectedMonth===SOURCE_MONTHS[i]&&
  loaded.sources[i].sha256===sourceManifest.sources[i].csv_sha256,
  'Original source SHA changed before training '+SOURCE_MONTHS[i]);
 const {assignment,boundaries}=datePartitions(loaded.rows,{
  trainThrough:TRAIN_THROUGH,validationThrough:VALIDATE_THROUGH});
 const monthPop={train:{},validation:{},test:{}};
 for(const row of loaded.rows){
  const part=assignment.get(row.flightDate),month=row.flightDate.slice(0,7);
  monthPop[part][month]=(monthPop[part][month]||0)+1;
 }
 const actualMonths=Object.values(monthPop).flatMap(Object.keys).sort();
 refuse(JSON.stringify(actualMonths)===JSON.stringify(SOURCE_MONTHS),
  'Every one of 34 original source months must survive outcome-blind sampling');
 const full=trainAndReport(loaded.rows,assignment);
 mkdirSync(out,{recursive:false});
 const models={schema:'travnr-pilot-34month-two-target-research-models-v1',
  sourceShaByMonth:Object.fromEntries(loaded.sources.map(s=>[s.expectedMonth,s.sha256])),
  modelFeatureFamilies:FEATURE_TOKENS,hashDimensions:DIMENSIONS,
  heads:Object.fromEntries(HEADS.map(h=>[h,{weights:full[h].modelWeights,
   sha256:full[h].frozenWeightsSha256}]))};
 for(const head of HEADS)delete full[head].modelWeights;
 const report={
  schema:'travnr-pilot-34-month-schedule-only-two-priority-heads-v1',
  status:'ALL_34_MONTHS_SOURCE_SCANNED_800K_SAMPLED_TWO_TARGETS_RESEARCH_ONLY',
  originalMonthlyFiles:34,originalSourceMonths:SOURCE_MONTHS,
  originalSourceShaByMonth:models.sourceShaByMonth,
  sourceRowsActuallyParsed:loaded.audit.parsed,
  totalSourceEligibleScheduleRows:loaded.audit.scheduleIdentityEligible,
  sampledBeforeDedup:loaded.audit.sampledBeforeDedup,
  sampledAfterDedup:loaded.rows.length,
  sourceSelectionWithoutOutcomeFiltering:true,
  sourceScanSecondsMeasured:Number(dataSeconds.toFixed(3)),
  sampleFraction:SAMPLE_FRACTION,sampleHardCap:MAX_SAMPLE_ROWS,
  samplingNotes:'Every original source month scanned, but not all 20 million flights were fitted. Uniform seeded 30% draw then max 800k reservoir cap; no flight label selection; sampled identity duplicates quarantined.',
  boundaries,monthPop,
  featureFamilies:FEATURE_TOKENS,hashDimensions:DIMENSIONS,
  headMetrics:full,
  trulyNewFutureHoldoutEvaluated:false,
  julyOctober2026HoldoutOutcomesRead:false,
  holdoutOutcomeColumnsExcludedBeforeRowNormalization:true,
  dynamicPredictionTimeSourcesUsed:false,
  actualOriginalPublishedScheduleVersionVerified:false,
  weatherOrFAAInputsUsed:false,
  originalTeamCombinedV2OrV3WeightsReplaced:false,
  customerReady:false,modelPromotionAllowed:false,
  noPrivateFlightRowsUploaded:true,
  modelFileSha256:sha(JSON.stringify(models)),
  sourceAudit:loaded.audit.sourceOutcomeAudit
 };
 writeFileSync(join(out,'model.json'),JSON.stringify(models));
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
 let markdown='# 34-month BTS two-head CPU model experiment — measured actual original sources\n\n';
 markdown+='**Research-only; NOT customer ready.** All 34 official months Jan 2024–Oct 2026 were scanned, but at most 800k representative rows were selected for CPU model fitting; protected Jul–Oct 2026 outcomes were not inspected.\n\n';
 markdown+='Source raw rows scanned: **'+report.sourceRowsActuallyParsed.toLocaleString('en-US')+'**. Selected schedule rows after dedup: **'+report.sampledAfterDedup.toLocaleString('en-US')+'**. Raw-data scan time: '+report.sourceScanSecondsMeasured+' seconds (excludes downloading original monthly files).\n\n';
 markdown+='Train 2024–2025, validate Jan–Jun 2026, protect Jul–Oct 2026. Nine static token families hashed into 8192 model positions; NOT the old 163-feature combined model. Two independent targets: cancellation and cancelled OR reported operated departure delay >=60m.\n\n';
 markdown+='| Target | Trained | Validation | Train positives | Validation positives | Validation ROC AUC | Average precision | Brier | Baseline Brier | Fit seconds |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|\n';
 for(const h of HEADS){const x=full[h];markdown+='| '+h+' | '+x.trainRows+' | '+x.validationRows+' | '+x.trainEvents+' | '+x.validationEvents+' | '+(x.validation.rocAuc?.toFixed(4)??'n/a')+' | '+(x.validation.averagePrecision?.toFixed(4)??'n/a')+' | '+x.validation.brier.toFixed(4)+' | '+x.trainPrevalenceConstantBaseline.validationBrier.toFixed(4)+' | '+x.trainFitSecondsMeasured+' |\n';}
 markdown+='\nTraining-model artifacts are frozen research-only public BTS static-model weights. This study does not establish actual 2h aircraft/weather data, live FlightAware comparison or TravelPlex operational forecast. Per-month raw lineage and known-event counts for TRAIN and VALIDATION only are in report.json.\n';
 writeFileSync(join(out,'report.md'),markdown);
 console.log('PILOT_34MONTH_800K_SAMPLED_TWO_HEADS_REAL_CPU_FIT',JSON.stringify({
  originalSourceMonths:34,sourceRows:report.sourceRowsActuallyParsed,
  sampleRows:report.sampledAfterDedup,split:boundaries,
  labels:Object.fromEntries(HEADS.map(h=>[h,{train:full[h].trainRows,
   val:full[h].validationRows,fitSeconds:full[h].trainFitSecondsMeasured}])),
  holdoutLabelsRead:false,customerReady:false
 }));
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url)await main();
