// Three research outcome families fitted on the SAME original BTS schedule-only
// training partition. Development comparison is never promoted to live alerts.
// Cancellations are NEVER zero-minute operated delays; unknowns never negatives.
import {datePartitions,fit,evaluate,probability,hashFootprint} from './model.mjs';
import {FEATURE_VARIANTS} from './feature-engineering.mjs';
import {reconcileResearchTargets} from './target-family-contract.mjs';
import {fixedDailyReviewBudgets} from './review-budget.mjs';
import {fitTrainOnlyScheduleRates,evaluateTrainOnlyScheduleRates,scheduleRatePrediction} from './rate-baseline.mjs';
import {pairedDayBlockBrierDifference,calibrationAudit,monthlyAudit,subgroupAudit} from './audit.mjs';
import {parseFrozenScheduleTokens,FROZEN_SCHEDULE_KEYS} from './schedule-tokens.mjs';
import {matchedMonthlyDevelopmentBaselines} from './monthly-benchmark.mjs';
import {fitFrozenProbabilityShrinkage,auditFrozenProbabilityShrinkage} from './calibration-shrinkage.mjs';
import {fitTrainOnlyOperatedQuantiles,evaluateTrainOnlyOperatedQuantiles,scoreTrainOnlyOperatedQuantiles} from './operated-quantiles.mjs';
import {auditFamilyDevelopmentSupport,auditAllFamilyScheduleSupport} from './support-coverage.mjs';
import {auditSupportConstrainedAdvisorCapacity} from './advisor-capacity.mjs';
import {auditMaterialPolicy} from './material-policy.mjs';
import {fitOperatedQuantileRegression,evaluateOperatedQuantileRegression} from './quantile-regression.mjs';
export const FAMILY_SCHEMA='travnr-pilot-multitarget-schedule-v1';
export const FAMILY_NAMES=Object.freeze(['cancellation','operated_15','operated_30','operated_60','operated_120','material_60']);
const LEVELS=[15,30,60,120];
const MIN_SUPPORT=Object.freeze({carrier:50,origin:25,dest:25,route:10});
const TOKENS=FROZEN_SCHEDULE_KEYS;
function finiteNumber(x){return typeof x==='number'&&Number.isFinite(x)}
export function familyLabel(row,name){
 const cancel=row?.cancelled;
 if(cancel!==0&&cancel!==1)return null;
 if(name==='cancellation')return cancel;
 const delay=row.operatedDelayMinutes;
 if(name==='material_60'){
  if(cancel===1)return 1;
  return finiteNumber(delay)?Number(delay>=60):null;
 }
 if(cancel!==0||!finiteNumber(delay))return null;
 const level=Number(name.replace('operated_',''));
 if(!LEVELS.includes(level)||name!=='operated_'+level)throw Error('Unknown family '+name);
 return Number(delay>=level);
}
function tokenFields(tokens){
 try{return parseFrozenScheduleTokens(tokens);}
 catch(e){throw Error('Only frozen schedule tokens are permitted: '+e.message);}
}
function baseline(y,prior){
 if(!(prior>0&&prior<1))throw Error('Train prevalence not estimable from both classes');
 let brier=0,loss=0,k=0;
 for(const x of y){
  const a=x.label;k+=a;brier+=(prior-a)**2;
  loss-=a*Math.log(prior)+(1-a)*Math.log(1-prior);
 }
 return {rows:y.length,positives:k,brier:brier/y.length,logLoss:loss/y.length,
  auc:y.length&&k&&k!==y.length?0.5:null,
  averagePrecision:y.length?k/y.length:null};
}
function reportTarget(train,development,weights,{featureVariant='BASELINE_9'}={}){
 const observed=evaluate(development,weights,{featureVariant});
 const count=train.reduce((sum,r)=>sum+r.label,0);
 const constant=baseline(development,count/train.length);
 return {trainedOn:train.length,trainPositives:count,
  comparedOn:development.length,comparisonPositives:development.reduce((s,r)=>s+r.label,0),
  model:observed,trainOnlyConstant:constant,
  brierLiftVersusTrainConstant:constant.brier-observed.brier,
  developmentCalibration:calibrationAudit(development,weights,{featureVariant}),
  byDevelopmentMonth:monthlyAudit(development,weights,{featureVariant}),
  developmentCarrierGroups:subgroupAudit(development,weights,{
   tokenPrefix:'carrier:',minRows:200,limit:12,featureVariant})
 };
}
// Single intercept correction, fitted exclusively on an independent later
// calibration month. It changes no feature slope or ranking and cannot tune
// to the development comparison month or sealed holdout.
export function independentInterceptShift(weights,calibration,{featureVariant='BASELINE_9'}={}){
 if(!Array.isArray(weights)||weights.length!==8192||!Array.isArray(calibration)||calibration.length<10)
  throw Error('Missing independent calibration population');
 const positive=calibration.reduce((sum,r)=>sum+r.label,0);
 if(positive===0||positive===calibration.length)throw Error('Calibration requires both observed classes');
 const logits=calibration.map(r=>{
  const p=Math.max(1e-12,Math.min(1-1e-12,probability(weights,r.tokens,{featureVariant})));
  return Math.log(p/(1-p));
 });
 const target=positive/calibration.length;
 let lo=-20,hi=20;
 for(let k=0;k<64;k++){
  const shift=(lo+hi)/2;
  let mean=0;
  for(const logit of logits)mean+=1/(1+Math.exp(-Math.max(-30,Math.min(30,logit+shift))));
  mean/=logits.length;
  if(mean<target)lo=shift;else hi=shift;
 }
 return {interceptShift:(lo+hi)/2,calibrationRows:calibration.length,
  calibrationPositives:positive,method:'CALIBRATION_ONLY_INTERCEPT_FEB_NOT_MARCH'};
}
function countSupport(train){
 const support={carrier:{},origin:{},dest:{},route:{}};
 for(const r of train){
  const f=tokenFields(r.tokens);
  for(const key of Object.keys(support))
   support[key][f[key]]=(support[key][f[key]]||0)+1;
 }
 return support;
}
function dailyReview(dev,weights,{featureVariant='BASELINE_9'}={}){
 // One matched development population, predeclared 5/10/20% daily capacities.
 // Uniform review expectation provides a transparent non-model comparator.
 // It is not actual incumbent status feed performance or agency validation.
 const budgetComparisons=fixedDailyReviewBudgets(dev.map(r=>({
  flightDate:r.flightDate,identity:r.identity,label:r.label,
  score:probability(weights,r.tokens,{featureVariant})
 })));
 const ten=budgetComparisons[1];
 return {
  comparisonRows:ten.comparisonRows,materialEvents:ten.materialEvents,
  reviewed:ten.reviewed,eventCapture:ten.eventCapture,missed:ten.missed,
  falseFlags:ten.falseFlags,observedRecall:ten.observedRecall,precision:ten.precision,
  rule:'Fixed top ceil(10% of eligible rows) PER CALENDAR DATE; no threshold tuning',
  uniformRandomExpectedCapture:ten.uniformRandomExpectedCapture,
  excessCaptureOverRandomExpected:ten.excessCaptureOverRandomExpected,
  captureLiftOverRandomExpected:ten.captureLiftOverRandomExpected,
  fixedBudgetComparisons:budgetComparisons,
  customerReady:false
 };
}
export function trainFamilyResearch(rows,{trainThrough,validationThrough,
 calibrationStart=null,epochs=4,sourceSelectionMode='COMPOSITE_LABELED',
 featureVariant='BASELINE_9'}={}){
 if(!['COMPOSITE_LABELED','SCHEDULE_ONLY_ALL_OUTCOMES'].includes(sourceSelectionMode))
  throw Error('Unknown family source selection mode');
 if(!FEATURE_VARIANTS.includes(featureVariant))throw Error('Unknown research feature variant');
 if(!Array.isArray(rows)||rows.length<100||!Number.isInteger(epochs)||epochs<1||epochs>8)
  throw Error('Insufficient rows or invalid bounded epoch count');
 if(!trainThrough||!validationThrough||trainThrough>=validationThrough)
  throw Error('Predeclared ordered cutoffs are required');
 const {assignment,boundaries}=datePartitions(rows,{trainThrough,validationThrough});
 const parts={train:[],validation:[],sealed:[]};
 for(const row of rows){
  if(!row?.flightDate||!Array.isArray(row.tokens))throw Error('Malformed cleaned row');
  tokenFields(row.tokens);
  const split=assignment.get(row.flightDate);
  if(split==='train')parts.train.push(row);
  else if(split==='validation')parts.validation.push(row);
  else parts.sealed.push(row);
 }
 if(calibrationStart!==null){
  if(typeof calibrationStart!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(calibrationStart)||
     calibrationStart<=boundaries.trainStart||calibrationStart>trainThrough)
   throw Error('Calibration must start inside predeclared training interval');
  parts.calibration=parts.train.filter(r=>r.flightDate>=calibrationStart);
  parts.train=parts.train.filter(r=>r.flightDate<calibrationStart);
  if(parts.calibration.length<50||parts.train.length<50)
   throw Error('Independent train/calibration cohorts too small');
 }
 const fitted={},metrics={},excluded={},supportByFamily={};
 let materialTrainOnlyRateModel=null;
 for(const name of FAMILY_NAMES){
  const eligible={};
  for(const part of calibrationStart!==null?['train','calibration','validation']:['train','validation']){
   eligible[part]=parts[part].flatMap(row=>{
    const y=familyLabel(row,name);
    return y===null?[]:[{tokens:row.tokens,label:y,
       flightDate:row.flightDate,identity:row.identity}];
   });
  }
  excluded[name]={train:parts.train.length-eligible.train.length,
    validation:parts.validation.length-eligible.validation.length,
    ...(calibrationStart!==null?{calibration:parts.calibration.length-eligible.calibration.length}:{})};
  if(eligible.train.length<25||eligible.validation.length<10||
     !eligible.train.some(r=>r.label===1)||!eligible.train.some(r=>r.label===0)||
     !eligible.validation.some(r=>r.label===1)||!eligible.validation.some(r=>r.label===0))
    throw Error('Both classes and adequate rows required for '+name+'; no synthetic negatives');
  // Support counts must describe members whose labels actually trained THIS
  // head, not schedule-only global rows with missing/unknown outcomes.
  supportByFamily[name]=countSupport(eligible.train);
  const weights=fit(eligible.train,{epochs,featureVariant});
  const uncalibrated=calibrationStart!==null?evaluate(eligible.validation,weights,{featureVariant}):null;
  const cal=calibrationStart!==null?independentInterceptShift(weights,eligible.calibration,{featureVariant}):null;
  if(cal)weights[0]+=cal.interceptShift;
  fitted[name]={weights};
  const rateModel=fitTrainOnlyScheduleRates(eligible.train);
  if(name==='material_60')materialTrainOnlyRateModel=rateModel;
  const trainOnlySmoothed=evaluateTrainOnlyScheduleRates(rateModel,eligible.validation);
  const metric=reportTarget(eligible.train,eligible.validation,weights,{featureVariant});
  const prior=metric.trainPositives/metric.trainedOn;
  const devScores=eligible.validation.map(r=>({
   flightDate:r.flightDate,identity:r.identity,label:r.label,
   candidateScore:probability(weights,r.tokens,{featureVariant}),
   constant:prior,smoothed:scheduleRatePrediction(rateModel,r.tokens).score
  }));
  // Extra frozen challenger: February controls shrinkage to JANUARY train
  // prevalence; March observes its later-date loss but CANNOT select alpha.
  // February also fitted the intercept, so its own Brier is fit-only evidence.
  const shrinkageFit=cal?fitFrozenProbabilityShrinkage(
    eligible.calibration.map(r=>({flightDate:r.flightDate,identity:r.identity,
      label:r.label,score:probability(weights,r.tokens,{featureVariant})})),
    {trainPrevalence:prior,calibrationThrough:trainThrough}):null;
  const shrinkageDevelopment=shrinkageFit?auditFrozenProbabilityShrinkage(
    shrinkageFit,devScores.map(r=>({flightDate:r.flightDate,identity:r.identity,
      label:r.label,score:r.candidateScore}))):null;
  const pairedDevelopmentDayBlock={
   modelMinusTrainConstant:pairedDayBlockBrierDifference(devScores.map(
    r=>({...r,referenceScore:r.constant}))),
   modelMinusTrainSmoothedRate:pairedDayBlockBrierDifference(devScores.map(
    r=>({...r,referenceScore:r.smoothed})))
  };
  metrics[name]={...metric,trainOnlySmoothedScheduleRate:trainOnlySmoothed,
   brierLiftVersusSmoothedRate:trainOnlySmoothed.brier-metric.model.brier,
   pairedDevelopmentDayBlock,
   ...(shrinkageFit?{frozenCalibrationShrinkage:shrinkageFit,shrinkageDevelopment}:{}),
   matchedDevelopmentMonths:matchedMonthlyDevelopmentBaselines(devScores),
   trainingSupportDevelopmentCoverage:auditFamilyDevelopmentSupport(
    eligible.validation,weights,supportByFamily[name],MIN_SUPPORT,
    {featureVariant,trainPrevalence:prior}),
   ...(cal?{calibration:cal,uncalibratedMarch:{brier:uncalibrated.brier,
      logLoss:uncalibrated.logLoss,rocAuc:uncalibrated.rocAuc}}:{})};
 }
 const fullSixScheduleCoverage=auditAllFamilyScheduleSupport(
  parts.validation,countSupport(parts.train),supportByFamily,MIN_SUPPORT,FAMILY_NAMES);
 const operatedDelayQuantileBaseline=fitTrainOnlyOperatedQuantiles(parts.train);
 const operatedDelayQuantileDevelopment=evaluateTrainOnlyOperatedQuantiles(
  operatedDelayQuantileBaseline,parts.validation);
 const operatedDelayQuantileRegression=fitOperatedQuantileRegression(parts.train);
 const operatedDelayQuantileRegressionDevelopment=evaluateOperatedQuantileRegression(
  operatedDelayQuantileRegression,parts.validation,operatedDelayQuantileBaseline);
 const directDev=parts.validation.flatMap(row=>{
  const y=familyLabel(row,'material_60');
  return y===null?[]:[{tokens:row.tokens,flightDate:row.flightDate,identity:row.identity,label:y}];
 });
 const reviewed=dailyReview(directDev,fitted.material_60.weights,{featureVariant});
 const supportConstrainedAdvisorCapacity=auditSupportConstrainedAdvisorCapacity(
  parts.validation.map(r=>({tokens:r.tokens,identity:r.identity,
    flightDate:r.flightDate,label:familyLabel(r,'material_60')})),{
   weights:fitted.material_60.weights,rateModel:materialTrainOnlyRateModel,
   globalSupport:countSupport(parts.train),supportByFamily,
   minimumSupport:MIN_SUPPORT,familyNames:FAMILY_NAMES,featureVariant});
 if(supportConstrainedAdvisorCapacity.supportQualifiedScheduledRows!==
    fullSixScheduleCoverage.allSixSupportQualifiedRows)
  throw Error('Support-qualified advisor capacity conflicts with complete six-head schedule support');
 const materialShrinkage=metrics.material_60.frozenCalibrationShrinkage;
 const materialPolicySensitivity=auditMaterialPolicy(parts.validation.map(r=>({
  tokens:r.tokens,identity:r.identity,flightDate:r.flightDate,label:familyLabel(r,'material_60')})),{
  weights:fitted.material_60.weights,rateModel:materialTrainOnlyRateModel,
  support:supportByFamily.material_60,minimumSupport:MIN_SUPPORT,featureVariant,
  shrinkage:materialShrinkage?{prior:materialShrinkage.trainPrevalence,alpha:materialShrinkage.selectedAlpha}:null});
 const model={
  schema:FAMILY_SCHEMA,status:'HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED',
  task:'Six fitted heads across THREE outcome families: cancellation, conditional operated severity ≥15/30/60/120, direct material cancellation-or-operated-≥60',
  inputContract:TOKENS,featureVariant,trainThrough,validationThrough,calibrationStart,
  timing:'Retrospective BTS schedules only; not authenticated T-24/T-6/T-90 source snapshots',
  trainRows:parts.train.length,calibrationRows:parts.calibration?.length||0,
  developmentRows:parts.validation.length,
  holdoutRows:parts.sealed.length,holdoutEvaluated:false,sourceReceiptProven:false,
  support:countSupport(parts.train),supportByFamily,minimumSupport:MIN_SUPPORT,
  operatedDelayQuantileBaseline,operatedDelayQuantileRegression,
  fitted,decisionReady:false,customerReady:false,asOfHorizonQualified:false
 };
 const report={schema:'travnr-pilot-multitarget-research-report-v1',
  status:model.status,source:'Official BTS historical scheduled flight fields',
  featureVariant,featureFootprint:hashFootprint(parts.train,{featureVariant}),
  boundaries,cohort:{train:parts.train.length,calibration:parts.calibration?.length||0,
   calibrationStart,comparison:parts.validation.length,
    holdout:{rows:parts.sealed.length,outcomes:'SEALED'},
    sourceSelectionMode,
    selectedCompositeEligiblePopulation:sourceSelectionMode==='COMPOSITE_LABELED',
    sampledBeforeOutcomeAvailability:sourceSelectionMode==='SCHEDULE_ONLY_ALL_OUTCOMES'},
  targets:metrics,excludedUnknownOrIneligible:excluded,
  fullSixScheduleCoverage,operatedDelayQuantileDevelopment,
  operatedDelayQuantileRegressionDevelopment,directMaterialDailyReviewBudget:reviewed,
  supportConstrainedAdvisorCapacity,materialPolicySensitivity,
  limitations:['BTS final published schedules are not archived as-of T-minus evidence',
   'No independent outcome clocks, actual physical gate-out or operating-tail proof',
   'No approval to promote or serve these newly trained heads',
   'Development comparison is neither independent future test nor calibration guarantee',
   ...(sourceSelectionMode==='COMPOSITE_LABELED'?['Original BTS composite-eligible cohort may omit other cancellation population']:['Schedule-first sampling includes unknown outcomes; per-head label denominators must be audited and reported separately']),
   'Intercept-only calibration uses February rows when configured; March comparison not used to select the correction',
   'Optional frozen probability shrinkage selects from a predeclared five-alpha grid using the same February calibration outcomes that fitted intercepts. February loss is IN-SAMPLE; March is research-exposed, never promotion.',
   'Empirical operated-delay quantiles are training-only descriptive reference; a separately fitted pinball-SGD quantile challenger is historical and NOT an authenticated T-minus forecast or independently calibrated interval']};
 return {model,report};
}
// A green workflow is NOT a model release. All six research heads must beat
// their training-only constant benchmark before even requesting further
// independent acceptance; no model becomes customer-ready here.
export function familyResearchAdmission(report){
 if(report?.schema!=='travnr-pilot-multitarget-research-report-v1'||
   report.status!=='HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED'||
   report.cohort?.holdout?.outcomes!=='SEALED'||
   !report.targets||Object.keys(report.targets).length!==FAMILY_NAMES.length)
  throw Error('Incomplete or unsealed six-family research report');
 const results=FAMILY_NAMES.map(name=>{
  const x=report.targets?.[name],p=x?.model?.brier,c=x?.trainOnlyConstant?.brier;
  if(!finiteNumber(p)||!finiteNumber(c)||p<0||c<0||!x?.comparedOn||
     x.model.rows!==x.comparedOn||x.trainOnlyConstant.rows!==x.comparedOn)
   throw Error('Invalid matched baseline comparison for '+name);
  return {name,brier:p,constantBrier:c,positiveGain:c-p,beatConstant:p<c};
 });
 const beat=results.filter(x=>x.beatConstant).length;
 return {status:beat===FAMILY_NAMES.length?'BENCHMARKS_BEAT_BUT_UNRELEASED':'RESEARCH_MODEL_FAILS_BASELINE_GATE',
  headsBeatingConstant:beat,headsTotal:FAMILY_NAMES.length,
  headComparisons:results,independentProspectiveValidation:false,
  operationalTMinusQualified:false,automaticPromotionAllowed:false,
  customerReady:false};
}
export function scoreFamilyResearch(model,tokens){
 if(model?.schema!==FAMILY_SCHEMA||model.status!=='HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED'||
  model.customerReady!==false||model.asOfHorizonQualified!==false||
  model.holdoutEvaluated!==false)throw Error('Unapproved or malformed research weights');
 const f=tokenFields(tokens);
 const unsupported=Object.keys(MIN_SUPPORT).filter(key=>
  !Number.isFinite(model.support?.[key]?.[f[key]])||
  model.support[key][f[key]]<(model.minimumSupport?.[key]??Infinity));
 const supportByFamily=model.supportByFamily;
 const unsupportedByFamily={};
 if(supportByFamily!==undefined){
  for(const name of FAMILY_NAMES){
   const group=supportByFamily?.[name];
   if(!group||typeof group!=='object'||Array.isArray(group))
    throw Error('Invalid family-specific training support '+name);
   const misses=Object.keys(MIN_SUPPORT).filter(key=>
    !Number.isInteger(group?.[key]?.[f[key]])||
    group[key][f[key]]<(model.minimumSupport?.[key]??Infinity));
   if(misses.length)unsupportedByFamily[name]=misses;
  }
 }
 if(unsupported.length||Object.keys(unsupportedByFamily).length)return {
  status:'ABSTAIN_TRAINING_SUPPORT',unsupported,unsupportedByFamily,
  familyEligibleTrainSupportMeasured:supportByFamily!==undefined,
  researchOnly:true,customerReady:false};
 const p=Object.fromEntries(FAMILY_NAMES.map(name=>{
  const w=model.fitted?.[name]?.weights;
  if(!Array.isArray(w)||w.length!==8192||w.some(v=>!finiteNumber(v)))
   throw Error('Missing valid family weights '+name);
  return [name,probability(w,tokens,{featureVariant:model.featureVariant||'BASELINE_9'})];
 }));
 const thresholds=[p.operated_15,p.operated_30,p.operated_60,p.operated_120];
 const ordered=thresholds.map((v,i)=>Math.min(...thresholds.slice(0,i+1),v));
 const risk=reconcileResearchTargets({
  cancelProbability:p.cancellation,
  operatedDelayExceedance:{15:ordered[0],30:ordered[1],60:ordered[2],120:ordered[3]},
  directMaterialProbability:p.material_60
 });
 return {status:'HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED',researchOnly:true,
  customerReady:false,asOfHorizonQualified:false,operatedQuantileModelAvailable:false,
  supportVerified:supportByFamily!==undefined,
  familyEligibleTrainSupportMeasured:supportByFamily!==undefined,
  operatedDelayQuantileBaseline:model.operatedDelayQuantileBaseline?
   scoreTrainOnlyOperatedQuantiles(model.operatedDelayQuantileBaseline,tokens):null,
  rawOperatedExceedance:Object.fromEntries(LEVELS.map((v,i)=>[v,thresholds[i]])),
  ...risk,status:'HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED'};
}
