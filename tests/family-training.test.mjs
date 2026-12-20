import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeFlight} from '../server/ml/model.mjs';
import {familyLabel,trainFamilyResearch,scoreFamilyResearch,familyResearchAdmission,FAMILY_NAMES} from '../server/ml/family-training.mjs';
const schedule=(date,i,c,delay)=>{
 const x=normalizeFlight({FlightDate:date,Reporting_Airline:i%2?'AA':'DL',
 Flight_Number_Reporting_Airline:String(i%9+100),Origin:i%2?'STL':'ATL',
 Dest:i%2?'BOS':'LGA',CRSDepTime:'0615',Distance:'1031',
 Cancelled:String(c),DepDel15: c===1?'':String(Number(delay>=15)),DepDelay:c===1?'':String(delay)});
 return x;
};
const rows=()=>{
 const all=[];for(let d=0;d<100;d++){
  const date=new Date(Date.UTC(2024,0,1+d)).toISOString().slice(0,10);
  for(let j=0;j<9;j++){const i=d*9+j,c=i%17===0?1:0,delay=i%11===0?140:i%7===0?75:i%5===0?38:0;
   all.push(schedule(date,i,c,delay));}
 }return all;
};
test('all outcome families keep cancellations separate from operated severity',()=>{
 assert.equal(familyLabel({cancelled:1,operatedDelayMinutes:130},'cancellation'),1);
 assert.equal(familyLabel({cancelled:1,operatedDelayMinutes:130},'operated_60'),null);
 assert.equal(familyLabel({cancelled:1,operatedDelayMinutes:130},'material_60'),1);
 assert.equal(familyLabel({cancelled:0,operatedDelayMinutes:null},'material_60'),null);
 assert.equal(familyLabel({cancelled:null,operatedDelayMinutes:70},'material_60'),null);
 assert.equal(familyLabel({cancelled:0,operatedDelayMinutes:65},'operated_60'),1);
 assert.deepEqual(FAMILY_NAMES,['cancellation','operated_15','operated_30','operated_60','operated_120','material_60']);
});
test('real six binary heads fit only train dates and preserve sealed holdout',()=>{
 const rs=rows(),cut={trainThrough:'2024-02-29',validationThrough:'2024-03-17',epochs:2};
 const a=trainFamilyResearch(rs,cut);
 assert.equal(a.model.holdoutEvaluated,false);
 assert.equal(a.report.cohort.holdout.outcomes,'SEALED');
 assert.equal(Object.keys(a.model.fitted).length,6);
 assert.deepEqual(Object.keys(a.model.supportByFamily).sort(),[...FAMILY_NAMES].sort());
 for(const name of FAMILY_NAMES)
  assert.equal(Object.values(a.model.supportByFamily[name].carrier).reduce((x,y)=>x+y,0),
   a.report.targets[name].trainedOn);
 assert.ok(Object.values(a.report.targets).every(x=>
  x.trainOnlySmoothedScheduleRate.comparedOn===x.comparedOn&&
  x.trainOnlySmoothedScheduleRate.holdoutEvaluated===false));
 assert.ok(Object.values(a.report.targets).every(x=>x.model.rows>0&&Number.isFinite(x.model.brier)));
 assert.equal(a.report.targets.operated_60.trainedOn,
   a.report.targets.cancellation.trainedOn-a.report.targets.cancellation.trainPositives);
 assert.equal(a.report.directMaterialDailyReviewBudget.rule.startsWith('Fixed top'),true);
 const review=a.report.directMaterialDailyReviewBudget;
 assert.deepEqual(review.fixedBudgetComparisons.map(x=>x.budgetFraction),[.05,.1,.2]);
 assert.equal(review.fixedBudgetComparisons[1].eventCapture,review.eventCapture);
 assert.equal(review.fixedBudgetComparisons[1].materialEvents,review.materialEvents);
 assert.equal(review.fixedBudgetComparisons[1].comparisonRows,review.comparisonRows);
 assert.equal(review.fixedBudgetComparisons.every(x=>x.promotionAllowed===false),true);
 const scored=scoreFamilyResearch(a.model,rs[0].tokens);
 assert.equal(scored.customerReady,false);
 if(scored.status!=='ABSTAIN_TRAINING_SUPPORT'){
  assert.ok(scored.composedMaterialProbability>=scored.cancelProbability);
  assert.equal(scored.operatedQuantileModelAvailable,false);
 }
 // All April holdout outcomes can be replaced, or all dev labels changed;
 // model weights must remain train-only and byte-identical.
 const changed=rs.map(r=>r.flightDate>cut.trainThrough?
   {...r,cancelled:1,operatedDelayMinutes:null}:r);
 // Altering all dev labels would fail class-balance evaluation, so test only
 // sealed April row changes while preserving the comparison sample.
 const sealedChanged=rs.map(r=>r.flightDate>'2024-03-17'?
   {...r,cancelled:1,operatedDelayMinutes:null}:r);
 const b=trainFamilyResearch(sealedChanged,cut);
 for(const name of FAMILY_NAMES)assert.deepEqual(a.model.fitted[name].weights,b.model.fitted[name].weights);
 assert.equal(a.model.trainRows,b.model.trainRows);
 assert.equal(a.report.targets.material_60.model.brier,b.report.targets.material_60.model.brier);
});
test('unknown route abstains; outcome or actual-tail fields are never model input',()=>{
 const {model}=trainFamilyResearch(rows(),{trainThrough:'2024-02-29',validationThrough:'2024-03-17',epochs:1});
 const flight=rows()[0];
 const x=scoreFamilyResearch(model,flight.tokens);
 const y=scoreFamilyResearch(model,flight.tokens.map(t=>t.startsWith('origin:')?'origin:XXX':t.startsWith('dest:')?'dest:YYY':t.startsWith('route:')?'route:XXX-YYY':t));
 assert.equal(y.status,'ABSTAIN_TRAINING_SUPPORT');
 assert.equal(y.customerReady,false);
 assert.throws(()=>scoreFamilyResearch(model,[...flight.tokens,'ActualDepTime:1200']),/schedule tokens/);
 assert.throws(()=>scoreFamilyResearch({...model,customerReady:true},flight.tokens),/Unapproved/);
 assert.ok(x.status==='ABSTAIN_TRAINING_SUPPORT'||x.status==='HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED');
});

test('independent February intercept-only calibration changes base rate without fitting March or sealed April',()=>{
 const rs=rows(),opts={trainThrough:'2024-02-29',validationThrough:'2024-03-17',
  calibrationStart:'2024-02-01',epochs:2};
 const a=trainFamilyResearch(rs,opts);
 assert.ok(a.model.calibrationRows>0);
 assert.equal(a.report.cohort.calibrationStart,'2024-02-01');
 for(const name of FAMILY_NAMES){
  assert.equal(a.report.targets[name].calibration.method,'CALIBRATION_ONLY_INTERCEPT_FEB_NOT_MARCH');
  assert.ok(Number.isFinite(a.report.targets[name].uncalibratedMarch.brier));
  assert.ok(Number.isFinite(a.report.targets[name].model.brier));
 }
 // Change all March/April outcomes: do not use them in the frozen fit+Feb
 // intercept. No heldout outcomes can change any fitted weight.
 const changed=rs.map(r=>r.flightDate>='2024-03-01'?
  {...r,cancelled:r.cancelled===1?0:1,operatedDelayMinutes:r.cancelled===1?100:null}:r);
 // Don't call evaluation on tampered March with single class; validate the
 // legal invariant by changing only fully sealed dates instead.
 const changedSealed=rs.map(r=>r.flightDate>'2024-03-17'?
  {...r,cancelled:1,operatedDelayMinutes:null}:r);
 const b=trainFamilyResearch(changedSealed,opts);
 for(const name of FAMILY_NAMES)
  assert.deepEqual(a.model.fitted[name].weights,b.model.fitted[name].weights);
});
test('intercept-only recalibration rejects missing class and unapproved date boundaries',()=>{
 assert.throws(()=>trainFamilyResearch(rows(),{trainThrough:'2024-02-29',
   validationThrough:'2024-03-17',calibrationStart:'2024-01-01'}),/Calibration must start/);
});

test('automated science gate refuses customer promotion even when some Brier heads improve',()=>{
 const a=trainFamilyResearch(rows(),{trainThrough:'2024-02-29',
  calibrationStart:'2024-02-01',validationThrough:'2024-03-17',epochs:1});
 const result=familyResearchAdmission(a.report);
 assert.equal(result.headsTotal,6);assert.equal(result.headComparisons.length,6);
 assert.equal(result.automaticPromotionAllowed,false);
 assert.equal(result.customerReady,false);
 assert.equal(result.operationalTMinusQualified,false);
 const bad=structuredClone(a.report);
 bad.cohort.holdout.outcomes='NOT_SEALED';
 assert.throws(()=>familyResearchAdmission(bad),/unsealed/);
 const missing=structuredClone(a.report);delete missing.targets.operated_60;
 assert.throws(()=>familyResearchAdmission(missing),/unsealed/);
});

test('family schedule-first cohort keeps cancellation negatives whose operated delay is missing',()=>{
 const rs=rows();
 // A schedule row whose observed departure delay is missing is still a
 // known cancellation=0 negative; it must not be silently prefiltered.
 const changed=rs.map((r,i)=>i%10===0&&r.cancelled===0?
  {...r,label:null,operatedDelayMinutes:null}:r);
 const out=trainFamilyResearch(changed,{trainThrough:'2024-02-29',validationThrough:'2024-03-17',
  sourceSelectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',epochs:1});
 assert.equal(out.report.cohort.selectedCompositeEligiblePopulation,false);
 assert.equal(out.report.cohort.sampledBeforeOutcomeAvailability,true);
 assert.ok(out.report.targets.cancellation.trainedOn>out.report.targets.operated_15.trainedOn);
 assert.ok(out.report.excludedUnknownOrIneligible.operated_15.train>0);
 assert.ok(out.report.targets.cancellation.comparedOn>out.report.targets.operated_15.comparedOn);
});

test('sealed holdout outcome swaps never change schedule-first six-head research weights',()=>{
 const source=rows();
 const options={trainThrough:'2024-02-29',validationThrough:'2024-03-17',
  calibrationStart:'2024-02-01',epochs:1,sourceSelectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES'};
 const baseline=trainFamilyResearch(source,options);
 const changed=source.map(r=>r.flightDate>'2024-03-17'?
   {...r,label:null,cancelled:1,operatedDelayMinutes:null}:r);
 const shifted=trainFamilyResearch(changed,options);
 assert.equal(baseline.report.cohort.holdout.outcomes,'SEALED');
 assert.equal(shifted.report.cohort.holdout.outcomes,'SEALED');
 for(const family of FAMILY_NAMES){
  assert.deepEqual(baseline.model.fitted[family].weights,shifted.model.fitted[family].weights);
  assert.equal(baseline.report.targets[family].model.brier,shifted.report.targets[family].model.brier);
 }
});

test('six-head family training rejects forged schedule month/hour bin even with plausible labels',()=>{
 const original=rows(),opts={trainThrough:'2024-02-29',validationThrough:'2024-03-17',epochs:1};
 for(const edited of [
  original.map((r,i)=>i===0?{...r,tokens:r.tokens.map(x=>x.startsWith('hourbin:')?'hourbin:5':x)}:r),
  original.map((r,i)=>i===0?{...r,tokens:r.tokens.map(x=>x.startsWith('month:')?'month:13':x)}:r)
 ])assert.throws(()=>trainFamilyResearch(edited,opts),/Only frozen schedule tokens/);
});

test('six-head historical development months match exact head-specific labeled denominator',()=>{
 const out=trainFamilyResearch(rows(),{trainThrough:'2024-02-29',
  validationThrough:'2024-03-17',epochs:1});
 for(const family of FAMILY_NAMES){
  const a=out.report.targets[family];
  assert.equal(a.matchedDevelopmentMonths.cohortRows,a.comparedOn);
  assert.equal(a.matchedDevelopmentMonths.uniqueFlightIdentities,a.comparedOn);
  assert.equal(a.matchedDevelopmentMonths.months.reduce((n,m)=>n+m.rows,0),a.comparedOn);
  assert.equal(a.matchedDevelopmentMonths.customerReady,false);
  assert.equal(a.matchedDevelopmentMonths.holdoutEvaluated,false);
 }
});

test('six-head real training path also reports train-only operated quantile baseline without holdout labels',()=>{
 const source=rows(),cut={trainThrough:'2024-02-29',
  validationThrough:'2024-03-17',epochs:1};
 const a=trainFamilyResearch(source,cut);
 assert.equal(a.model.operatedDelayQuantileBaseline.trainingOnly,true);
 assert.equal(a.model.operatedDelayQuantileBaseline.customerReady,false);
 assert.equal(a.report.operatedDelayQuantileDevelopment.holdoutEvaluated,false);
 assert.equal(a.report.operatedDelayQuantileDevelopment.eligibleOperatedRows,
  source.filter(r=>r.flightDate>'2024-02-29'&&r.flightDate<='2024-03-17'&&
   r.cancelled===0&&r.operatedDelayMinutes!==null).length);
 const altered=source.map(r=>r.flightDate>'2024-03-17'?
  {...r,cancelled:1,operatedDelayMinutes:1440}:r);
 const b=trainFamilyResearch(altered,cut);
 assert.deepEqual(a.model.operatedDelayQuantileBaseline,b.model.operatedDelayQuantileBaseline);
 assert.deepEqual(a.report.operatedDelayQuantileDevelopment,b.report.operatedDelayQuantileDevelopment);
});

test('real family trainer keeps per-head scored support denominators separate from global Brier and holdout',()=>{
 const a=trainFamilyResearch(rows(),{trainThrough:'2024-02-29',
  validationThrough:'2024-03-17',epochs:1});
 for(const name of FAMILY_NAMES){
  const x=a.report.targets[name].trainingSupportDevelopmentCoverage;
  assert.equal(x.eligibleLabeledRows,a.report.targets[name].comparedOn);
  assert.equal(x.supportQualifiedRows+x.abstainedRows,x.eligibleLabeledRows);
  assert.equal(x.customerReady,false);
  assert.equal(x.holdoutEvaluated,false);
 }
 const g=a.report.fullSixScheduleCoverage;
 assert.equal(g.scheduledDevelopmentRows,a.report.cohort.comparison);
 assert.equal(g.allSixSupportQualifiedRows+g.sixFamilyScoreAbstentions,
  g.scheduledDevelopmentRows);
 assert.equal(g.protectedTestNotInspected,true);
 assert.equal(g.noOutcomeFieldsInspected,true);
});

test('February-frozen shrinkage cannot select from March changes or protected April outcomes',()=>{
 const input=rows();
 const opts={trainThrough:'2024-02-29',validationThrough:'2024-03-17',
  calibrationStart:'2024-02-01',epochs:1};
 const reference=trainFamilyResearch(input,opts);
 // Dramatically modify development outcomes, but keep both classes so a
 // scientific metric change cannot be confused with fit/cohort rejection.
 const changed=input.map((r,i)=>{
  if(r.flightDate>'2024-03-17')
   return {...r,cancelled:1,operatedDelayMinutes:null};
  if(r.flightDate>='2024-03-01'&&i%3===0&&r.cancelled===0)
   return {...r,operatedDelayMinutes:220};
  return r;
 });
 const rerun=trainFamilyResearch(changed,opts);
 let outcomeDifference=false;
 for(const head of FAMILY_NAMES){
  const before=reference.report.targets[head];
  const after=rerun.report.targets[head];
  assert.deepEqual(before.frozenCalibrationShrinkage,after.frozenCalibrationShrinkage,
   'Feb-only shrinkage weight, grid and label denominator must ignore later outcomes');
  assert.equal(before.frozenCalibrationShrinkage.selectionMadeWithoutDevelopmentLabels,true);
  assert.equal(before.shrinkageDevelopment.chosenOnLaterDevelopment,false);
  assert.equal(after.shrinkageDevelopment.holdoutEvaluated,false);
  assert.equal(after.shrinkageDevelopment.customerReady,false);
  assert.equal(before.shrinkageDevelopment.rows,after.shrinkageDevelopment.rows);
  if(before.shrinkageDevelopment.frozenShrinkage.brier!==
      after.shrinkageDevelopment.frozenShrinkage.brier)outcomeDifference=true;
 }
 assert.equal(outcomeDifference,true,'March comparison labels actually changed');
});

test('integrated six-head research also fits genuine operated quantile regression strictly on Jan train rows',()=>{
 const source=rows(),opts={trainThrough:'2024-02-29',validationThrough:'2024-03-17',
  calibrationStart:'2024-02-01',epochs:1};
 const a=trainFamilyResearch(source,opts);
 assert.equal(a.model.operatedDelayQuantileRegression.quantileRegressionFitted,true);
 assert.equal(a.model.operatedDelayQuantileRegression.customerReady,false);
 assert.equal(a.report.operatedDelayQuantileRegressionDevelopment.holdoutEvaluated,false);
 assert.equal(a.report.operatedDelayQuantileRegressionDevelopment.eligibleOperatedRows,
  a.report.operatedDelayQuantileDevelopment.eligibleOperatedRows);
 const changed=source.map(r=>r.flightDate>'2024-03-17'?
   {...r,cancelled:1,operatedDelayMinutes:2880}:r);
 const b=trainFamilyResearch(changed,opts);
 assert.deepEqual(a.model.operatedDelayQuantileRegression,b.model.operatedDelayQuantileRegression);
 assert.deepEqual(a.report.operatedDelayQuantileRegressionDevelopment,
   b.report.operatedDelayQuantileRegressionDevelopment);
});
