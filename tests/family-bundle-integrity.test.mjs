import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {scoreBundle,verifyResearchBundle} from '../scripts/score-family-research.mjs';
import {FAMILY_SCHEMA,FAMILY_NAMES} from '../server/ml/family-training.mjs';
import {fitOperatedQuantileRegression,evaluateOperatedQuantileRegression} from '../server/ml/quantile-regression.mjs';
import {fitTrainOnlyOperatedQuantiles} from '../server/ml/operated-quantiles.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const encoded=x=>Buffer.from(JSON.stringify(x));
function fixture(){
 const names=FAMILY_NAMES;
 const fitted=Object.fromEntries(names.map(k=>[k,{weights:Array(8192).fill(0)}]));
 const support={carrier:{AA:200},origin:{STL:200},dest:{BOS:200},route:{'STL-BOS':200}};
 const q={schema:'travnr-pilot-train-only-operated-quantiles-v1',
  status:'TRAIN_ONLY_HISTORICAL_REFERENCE_NOT_QUANTILE_REGRESSION',method:'REFERENCE',
  trainingOnly:true,customerReady:false,asOfTMinusQualified:false,
  minimumSupport:{carrier:30,route:20},
  global:{n:120,q10:-3,median:12,q90:70},carriers:{},carrierRoutes:{}};
 const m={schema:FAMILY_SCHEMA,status:'HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED',
  holdoutEvaluated:false,customerReady:false,sourceReceiptProven:false,
  asOfHorizonQualified:false,trainRows:200,calibrationRows:100,
  developmentRows:50,holdoutRows:50,trainThrough:'2024-02-29',
  validationThrough:'2024-03-31',calibrationStart:'2024-02-01',
  featureVariant:'BASELINE_9',support,
  minimumSupport:{carrier:50,origin:25,dest:25,route:10},
  fitted,operatedDelayQuantileBaseline:q};
 const cohort={train:200,calibration:100,calibrationStart:'2024-02-01',
  comparison:50,holdout:{rows:50,outcomes:'SEALED'},
  sourceSelectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',sampledBeforeOutcomeAvailability:true};
 const sourceAudit={parsed:400,outcomeSelectionPerformed:false,
  selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES'};
 const targets=Object.fromEntries(names.map(k=>[k,{trainedOn:190,comparedOn:40,
  model:{rows:40,brier:.23},trainOnlyConstant:{rows:40,brier:.21},
  trainOnlySmoothedScheduleRate:{comparedOn:40,brier:.20}}]));
 const report={schema:'travnr-pilot-multitarget-research-report-v1',status:m.status,
  cohort,boundaries:{trainThrough:'2024-02-29',validationThrough:'2024-03-31'},
  featureVariant:'BASELINE_9',
  targets,sourceAudit,sourceSha256:Array.from({length:4},(_,i)=>({
   filename:'pilot-data/bts_2024_0'+(i+1)+'.csv',sha256:'a'.repeat(64),rawRows:100})),
  operatedDelayQuantileDevelopment:{schema:'travnr-pilot-operated-quantile-audit-v1',
   eligibleOperatedRows:30,holdoutEvaluated:false,customerReady:false,promotionAllowed:false}};
 const summary={status:'REAL_BTS_SAMPLED_MODEL_TRAINED_DEVELOPMENT_ONLY',
  modelSha256:hash(encoded(m)),reportSha256:hash(encoded(report)),
  sourceRows:400,sourceFileCount:4,sourceAudit,
  sourceSelectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',featureVariant:'BASELINE_9',
  cohort,metrics:Object.fromEntries(names.map(k=>[k,{
   brier:.23,baselineBrier:.21,smoothedRateBrier:.20}])),
  customerReady:false,holdoutEvaluated:false,liveForecast:false};
 const flight={FlightDate:'2024-03-20',Reporting_Airline:'AA',
  Flight_Number_Reporting_Airline:'1234',Origin:'STL',Dest:'BOS',
  CRSDepTime:'0615',Distance:'1031'};
 return {m,report,summary,flight};
}
const b=f=>[encoded(f.m),encoded(f.summary),encoded(f.flight),encoded(f.report)];
test('offline scorer verifies both trained weights and original matched report; no release',()=>{
 const f=fixture(),[m,s,flight,r]=b(f);
 const checked=verifyResearchBundle(m,s,r);
 assert.equal(checked.integrity,'LOCAL_MODEL_REPORT_SUMMARY_HASHES_AND_DENOMINATORS_MATCH');
 assert.equal(checked.signatureProven,false);
 const result=scoreBundle(m,s,flight,r);
 assert.equal(result.artifactSha256,hash(m));
 assert.equal(result.reportSha256,hash(r));
 assert.equal(result.sourceSignatureVerified,false);
 assert.equal(result.customerReady,false);
 assert.equal(result.liveForecast,false);
 assert.equal(result.provenanceIntegrity,checked.integrity);
 assert.equal(result.flightDate,'2024-03-20');
 assert.ok(result.composedMaterialProbability>=result.cancelProbability);
});
test('no report, broken SHA, changed cohort or metric and arbitrary personal fields refuse scoring',()=>{
 const f=fixture();
 assert.throws(()=>scoreBundle(...b(f).slice(0,3)),/Expected report JSON bytes/);
 const tampered={...f,report:{...f.report,sourceSha256:[]}};
 assert.throws(()=>scoreBundle(...b(tampered)),/hash or training summary mismatch/);
 const changed=fixture();
 changed.summary.reportSha256=hash(encoded(changed.report));
 changed.report.targets.cancellation.model.brier=.01;
 changed.summary.reportSha256=hash(encoded(changed.report));
 assert.throws(()=>scoreBundle(...b(changed)),/summary\/metrics\/weights mismatch/);
 const forged=fixture();
 forged.report.cohort={...forged.report.cohort,holdout:{rows:50,outcomes:'OBSERVED'}};
 forged.summary.reportSha256=hash(encoded(forged.report));
 assert.throws(()=>scoreBundle(...b(forged)),/retrospective, outcome-sealed/);
 const privateData=fixture();privateData.flight.passengerName='PRIVATE';
 assert.throws(()=>scoreBundle(...b(privateData)),/seven anonymous schedule fields/);
 const wrong=fixture();wrong.summary.cohort={...wrong.summary.cohort,train:201};
 assert.throws(()=>scoreBundle(...b(wrong)),/cohort or feature mismatch/);
});

test('SHA-verified offline bundle scores fitted operated-delay regression only on supported anonymous schedules',()=>{
 const f=fixture();
 const train=Array.from({length:200},(_,i)=>({
   identity:'train-'+i,flightDate:'2024-01-15',
   tokens:['carrier:AA','origin:STL','dest:BOS','route:STL-BOS',
    'month:1','dow:1','hour:6','hourbin:1','distancebin:4'],
   cancelled:0,operatedDelayMinutes:(i%50)-12}));
 const reference=fitTrainOnlyOperatedQuantiles(train);
 const fit=fitOperatedQuantileRegression(train);
 const dev=Array.from({length:30},(_,i)=>({
  ...train[i],identity:'dev-'+i,flightDate:'2024-03-15'}));
 const audit=evaluateOperatedQuantileRegression(fit,dev,reference);
 f.m.operatedDelayQuantileBaseline.eligibleOperatedRows=fit.eligibleOperatedRows;
 f.m.operatedDelayQuantileRegression=fit;
 f.report.operatedDelayQuantileRegressionDevelopment=audit;
 const refresh=()=>{f.summary.modelSha256=hash(encoded(f.m));
   f.summary.reportSha256=hash(encoded(f.report));};
 refresh();
 const result=scoreBundle(...b(f));
 assert.equal(result.customerReady,false);
 assert.equal(result.liveForecast,false);
 assert.equal(result.operatedQuantileResearch.regressionFitted,true);
 assert.equal(result.operatedQuantileResearch.conditionalOnOperation,true);
 assert.equal(result.operatedQuantileResearch.asOfTMinusQualified,false);
 assert.equal(result.operatedQuantileResearch.customerReady,false);
 assert.equal(result.quantileResearchAbstained,false);
 const unknown=structuredClone(f);unknown.flight.Origin='ZZZ';unknown.flight.Dest='YYY';
 const denied=scoreBundle(...b(unknown));
 assert.equal(denied.status,'ABSTAIN_TRAINING_SUPPORT');
 assert.equal(denied.operatedQuantileResearch,null);
 assert.equal(denied.quantileResearchAbstained,true);
 const missing=structuredClone(f);
 delete missing.report.operatedDelayQuantileRegressionDevelopment;
 missing.summary.reportSha256=hash(encoded(missing.report));
 assert.throws(()=>scoreBundle(...b(missing)),/model and audit must be paired/);
 const forged=structuredClone(f);
 forged.m.operatedDelayQuantileRegression.customerReady=true;
 forged.summary.modelSha256=hash(encoded(forged.m));
 assert.throws(()=>scoreBundle(...b(forged)),/quantile model\/report source/);
});

test('research scorer refuses dates outside the declared development interval, including sealed dates',()=>{
 for(const date of ['2024-02-29','2024-04-01','2026-12-20']){
  const f=fixture();f.flight.FlightDate=date;
  assert.throws(()=>scoreBundle(...b(f)),/outside declared development interval/);
 }
});
test('immutable fitted calibration report is replayed separately; missing or forged fit is refused',()=>{
 const f=fixture();
 for(const name of FAMILY_NAMES){
  const t=f.report.targets[name];t.trainPositives=38;
  t.frozenCalibrationShrinkage={
   schema:'travnr-pilot-frozen-probability-shrinkage-v1',
   status:'FROZEN_CALIBRATION_ONLY_RESEARCH_CHALLENGER',
   method:'FIXED_GRID_BRIER_BLEND_TO_PRIOR_AFTER_INTERCEPT_CALIBRATION',
   customerReady:false,promotionAllowed:false,holdoutEvaluated:false,
   selectionMadeWithoutDevelopmentLabels:true,calibrationFitNotIndependentValidation:true,
   calibrationThrough:'2024-02-29',calibrationRows:100,calibrationPositives:20,
   trainPrevalence:.2,selectedAlpha:.75,
   calibrationFitBrierByAlpha:[0,.25,.5,.75,1].map(alpha=>({alpha,brier:.2+(alpha-.75)**2}))
  };
  t.shrinkageDevelopment={
   schema:'travnr-pilot-shrinkage-matched-development-audit-v1',
   status:'RETROSPECTIVE_DEVELOPMENT_COMPARISON_NO_PROMOTION',
   rows:40,selectedAlphaFromCalibration:.75,calibrationThrough:'2024-02-29',
   chosenOnLaterDevelopment:false,comparisonSameObservedRows:true,
   calibrationFitNotIndependentValidation:true,customerReady:false,
   promotionAllowed:false,holdoutEvaluated:false,
   originalCalibratedModel:{brier:.23},trainOnlyConstant:{brier:.21}
  };
 }
 const refresh=x=>{x.summary.reportSha256=hash(encoded(x.report));};
 refresh(f);
 const out=scoreBundle(...b(f));
 assert.equal(out.directMaterialProbability,.5);
 assert.ok(Math.abs(out.frozenCalibrationResearch.rawShrinkageHeads.material_60-.425)<1e-12);
 assert.equal(out.frozenCalibrationResearch.customerReady,false);
 assert.equal(out.frozenCalibrationResearch.projectionIndependentlyValidated,false);
 const unsupported=structuredClone(f);unsupported.flight.Origin='ZZZ';
 assert.equal(scoreBundle(...b(unsupported)).frozenCalibrationResearch,null);
 for(const edit of [
  x=>delete x.report.targets.material_60.shrinkageDevelopment,
  x=>x.report.targets.material_60.frozenCalibrationShrinkage.selectedAlpha=.5,
  x=>x.report.targets.material_60.frozenCalibrationShrinkage.trainPrevalence=.3,
  x=>x.report.targets.material_60.shrinkageDevelopment.customerReady=true
 ]){
  const bad=structuredClone(f);edit(bad);refresh(bad);
  assert.throws(()=>scoreBundle(...b(bad)),/Frozen shrinkage research metadata mismatch/);
 }
});
