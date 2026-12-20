// Frozen posterior-risk shrinkage challenger, NOT a promoted prediction.
// A fixed alpha grid is selected on the calibration month, never on
// the later development/holdout outcomes. No new provider or live score.
import {pairedDayBlockBrierDifference} from './audit.mjs';
export const SHRINKAGE_SCHEMA='travnr-pilot-frozen-probability-shrinkage-v1';
export const SHRINKAGE_ALPHAS=Object.freeze([0,0.25,0.5,0.75,1]);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const civilDate=s=>{
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const d=new Date(s+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;
};
const mix=(prior,score,alpha)=>prior+alpha*(score-prior);
function checkPopulation(rows,kind,cutoff){
 if(!Array.isArray(rows)||rows.length<1||rows.length>400000)
  throw Error('Bounded '+kind+' probability population required');
 const seen=new Set();let positives=0;
 for(const row of rows){
  if(!row||!civilDate(row.flightDate)||
     (kind==='calibration'?row.flightDate>cutoff:row.flightDate<=cutoff)||
     typeof row.identity!=='string'||!row.identity||seen.has(row.identity)||
     (row.label!==0&&row.label!==1)||!finite(row.score)||row.score<0||row.score>1)
   throw Error('Invalid, overlapping or duplicate '+kind+' flight, label or probability');
  seen.add(row.identity);positives+=row.label;
 }
 return positives;
}
function metrics(rows,prior,alpha){
 let brier=0,logLoss=0,mean=0;
 for(const row of rows){
  const p=mix(prior,row.score,alpha),y=row.label;
  brier+=(p-y)**2;
  logLoss-=y*Math.log(Math.max(p,1e-12))+(1-y)*Math.log(Math.max(1-p,1e-12));
  mean+=p;
 }
 return {brier:brier/rows.length,logLoss:logLoss/rows.length,
  averagePredictedRisk:mean/rows.length};
}
export function fitFrozenProbabilityShrinkage(rows,{trainPrevalence,calibrationThrough}={}){
 if(!finite(trainPrevalence)||trainPrevalence<=0||trainPrevalence>=1||
    !civilDate(calibrationThrough))throw Error('Frozen train-only reference and calibration cutoff required');
 const positives=checkPopulation(rows,'calibration',calibrationThrough);
 if(rows.length<25||positives===0||positives===rows.length)
  throw Error('Calibration requires sufficient known positive and negative observations');
 const grid=SHRINKAGE_ALPHAS.map(alpha=>({alpha,...metrics(rows,trainPrevalence,alpha)}));
 // Brier-minimal fit on calibration only, deterministic favoring MORE
 // shrinkage for exact ties. The same month also fitted the intercept;
 // reported calibration loss is a FIT statistic, not unbiased validation.
 let selected=grid[0];
 for(const option of grid.slice(1))if(option.brier<selected.brier-1e-12)selected=option;
 return {schema:SHRINKAGE_SCHEMA,status:'FROZEN_CALIBRATION_ONLY_RESEARCH_CHALLENGER',
  method:'FIXED_GRID_BRIER_BLEND_TO_PRIOR_AFTER_INTERCEPT_CALIBRATION',
  trainPrevalence,calibrationThrough,calibrationRows:rows.length,
  calibrationPositives:positives,selectedAlpha:selected.alpha,
  calibrationFitBrierByAlpha:grid,
  selectionMadeWithoutDevelopmentLabels:true,
  calibrationFitNotIndependentValidation:true,holdoutEvaluated:false,
  customerReady:false,promotionAllowed:false};
}
export function auditFrozenProbabilityShrinkage(fit,rows){
 if(fit?.schema!==SHRINKAGE_SCHEMA||
  fit.status!=='FROZEN_CALIBRATION_ONLY_RESEARCH_CHALLENGER'||
  fit.method!=='FIXED_GRID_BRIER_BLEND_TO_PRIOR_AFTER_INTERCEPT_CALIBRATION'||
  !civilDate(fit.calibrationThrough)||!finite(fit.trainPrevalence)||
  fit.trainPrevalence<=0||fit.trainPrevalence>=1||
  !SHRINKAGE_ALPHAS.includes(fit.selectedAlpha)||
  fit.selectionMadeWithoutDevelopmentLabels!==true||
  fit.calibrationFitNotIndependentValidation!==true||
  fit.customerReady!==false||fit.promotionAllowed!==false||
  fit.holdoutEvaluated!==false)
  throw Error('Unapproved or incomplete frozen calibration shrinkage candidate');
 const positives=checkPopulation(rows,'development',fit.calibrationThrough);
 const selected=metrics(rows,fit.trainPrevalence,fit.selectedAlpha);
 const raw=metrics(rows,fit.trainPrevalence,1);
 const constant=metrics(rows,fit.trainPrevalence,0);
 // Paired comparison on EXACT same flight outcome and date. This is only
 // DESCRIPTIVE grouped uncertainty over already exposed March 2024 days;
 // it may cross zero even if aggregate Brier improved. No refit or alpha
 // selection is permitted on these labels.
 const paired=(referenceAlpha)=>pairedDayBlockBrierDifference(rows.map(r=>({
  flightDate:r.flightDate,identity:r.identity,label:r.label,
  candidateScore:mix(fit.trainPrevalence,r.score,fit.selectedAlpha),
  referenceScore:mix(fit.trainPrevalence,r.score,referenceAlpha)
 })));
 const pairedShrinkageMinusOriginal=paired(1);
 const pairedShrinkageMinusTrainConstant=paired(0);
 const near=(a,b)=>Math.abs(a-b)<=1e-9;
 if(!near(pairedShrinkageMinusOriginal.pointDifference,
          selected.brier-raw.brier)||
    !near(pairedShrinkageMinusTrainConstant.pointDifference,
          selected.brier-constant.brier))
  throw Error('Paired-date Brier and aggregate Brier are inconsistent');
 return {schema:'travnr-pilot-shrinkage-matched-development-audit-v1',
  status:'RETROSPECTIVE_DEVELOPMENT_COMPARISON_NO_PROMOTION',
  rows:rows.length,positives,observedPrevalence:positives/rows.length,
  selectedAlphaFromCalibration:fit.selectedAlpha,calibrationThrough:fit.calibrationThrough,
  frozenShrinkage:selected,originalCalibratedModel:raw,trainOnlyConstant:constant,
  brierImprovementOverOriginal:raw.brier-selected.brier,
  brierImprovementOverTrainConstant:constant.brier-selected.brier,
  logLossImprovementOverOriginal:raw.logLoss-selected.logLoss,
  pairedShrinkageMinusOriginal,pairedShrinkageMinusTrainConstant,
  comparisonSameObservedRows:true,chosenOnLaterDevelopment:false,
  calibrationFitNotIndependentValidation:true,holdoutEvaluated:false,
  customerReady:false,promotionAllowed:false,
  interpretation:'Predeclared alpha selected on previously available calibration data, evaluated on later research-exposed development dates; may collapse to constant or worsen. No independent future test, T-minus evidence or customer release.'};
}
