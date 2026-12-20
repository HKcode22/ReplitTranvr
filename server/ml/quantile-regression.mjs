// Conditional operated-departure-delay quantile REGRESSION research challenger.
// Jan-only fixed-epoch, pinball SGD on the *same frozen nine schedule fields*;
// no February/March fitting, no April outcome read, no current weather or PNR.
// Not a real T-minus gate-out forecast, approval, calibrated interval or alert.
import {DIMENSIONS,indexes} from './model.mjs';
import {parseFrozenScheduleTokens} from './schedule-tokens.mjs';
import {scoreTrainOnlyOperatedQuantiles} from './operated-quantiles.mjs';

export const QUANTILE_REGRESSION_SCHEMA='travnr-pilot-operated-pinball-sgd-research-v1';
const TAUS=Object.freeze({q10:.1,median:.5,q90:.9});
const KEYS=Object.keys(TAUS),MIN=-1440,MAX=2880;
function isDate(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const d=new Date(s+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;
}
function delay(row){
 if(row?.cancelled!==0||typeof row.operatedDelayMinutes!=='number'||
  !Number.isFinite(row.operatedDelayMinutes)||
  row.operatedDelayMinutes<MIN||row.operatedDelayMinutes>MAX)return null;
 return row.operatedDelayMinutes;
}
const pinball=(y,q,tau)=>y>=q?tau*(y-q):(1-tau)*(q-y);
const quantile=(values,tau)=>values[Math.max(0,Math.ceil(tau*values.length)-1)];
const clip=x=>Math.max(MIN,Math.min(MAX,x));
function validateRows(rows,{minimumRows=1}={}){
 if(!Array.isArray(rows)||rows.length<minimumRows||rows.length>400000)
  throw Error('Bounded operated-delay training or development rows required');
 const seen=new Set(),accepted=[];
 for(const row of rows){
  if(!isDate(row?.flightDate)||typeof row.identity!=='string'||!row.identity||
     seen.has(row.identity))throw Error('Unique civil-date flight identity required');
  seen.add(row.identity);
  parseFrozenScheduleTokens(row.tokens);
  const minutes=delay(row);
  if(minutes!==null)accepted.push({tokens:row.tokens,minutes,
   flightDate:row.flightDate,identity:row.identity});
 }
 return {accepted,excluded:rows.length-accepted.length};
}
function rawScores(model,tokens){
 const ix=indexes(tokens);
 return Object.fromEntries(KEYS.map(k=>{
  const weights=model.weights[k];
  let total=0;
  for(const i of ix)total+=weights[i];
  return [k,clip(total)];
 }));
}
function checked(model){
 if(model?.schema!==QUANTILE_REGRESSION_SCHEMA||
  model.method!=='FIXED_PINBALL_SGD_NINE_STATIC_SCHEDULE_FIELDS'||
  model.status!=='RETROSPECTIVE_RESEARCH_NOT_PROMOTED'||
  model.trainingOnly!==true||model.customerReady!==false||
  model.asOfTMinusQualified!==false||model.holdoutEvaluated!==false||
  model.quantileRegressionFitted!==true||
  !Number.isSafeInteger(model.eligibleOperatedRows)||model.eligibleOperatedRows<25||
  !model.weights||KEYS.some(k=>!Array.isArray(model.weights[k])||
   model.weights[k].length!==DIMENSIONS||
   model.weights[k].some(x=>typeof x!=='number'||!Number.isFinite(x))))
  throw Error('Unapproved or malformed fitted operated-delay quantile regressor');
 return model;
}
// Fully deterministic fixed-parameter SGD, not tuned by March or selected
// against the research-exposed month. Each quantile slope is independent;
// noncrossing projections are applied ONLY to predicted values at inference.
export function fitOperatedQuantileRegression(rows,{epochs=3,learningRate=.08}={}){
 if(!Number.isSafeInteger(epochs)||epochs<1||epochs>6||
   !Number.isFinite(learningRate)||learningRate<=0||learningRate>.2)
  throw Error('Fixed bounded quantile training hyperparameters required');
 const {accepted,excluded}=validateRows(rows,{minimumRows:25});
 if(accepted.length<25)throw Error('Insufficient known operated-departure delays for quantile fitting');
 const sorted=accepted.map(r=>r.minutes).sort((a,b)=>a-b);
 const weights=Object.fromEntries(KEYS.map(k=>{
  const w=new Float64Array(DIMENSIONS);w[0]=quantile(sorted,TAUS[k]);return [k,w];
 }));
 // Stable schedule+date order with no access to later outcomes; no RNG.
 accepted.sort((a,b)=>a.flightDate.localeCompare(b.flightDate)||
   a.tokens.join('|').localeCompare(b.tokens.join('|'))||
   a.identity.localeCompare(b.identity));
 for(let ep=0;ep<epochs;ep++){
  const step=learningRate/Math.sqrt(ep+1);
  for(const row of accepted){
   const ix=indexes(row.tokens);
   for(const k of KEYS){
    const w=weights[k];let q=0;
    for(const i of ix)q+=w[i];
    const gradient=row.minutes>=q?TAUS[k]:TAUS[k]-1;
    for(const i of ix){
     const shrink=i===0?0:0.00001*w[i];
     w[i]=Math.max(-500,Math.min(500,w[i]+step*(gradient-shrink)));
    }
   }
  }
 }
 return {schema:QUANTILE_REGRESSION_SCHEMA,
  method:'FIXED_PINBALL_SGD_NINE_STATIC_SCHEDULE_FIELDS',
  status:'RETROSPECTIVE_RESEARCH_NOT_PROMOTED',
  epochs,learningRate,trainingRows:rows.length,
  eligibleOperatedRows:accepted.length,excludedCancelledOrUnknown:excluded,
  input:'NINE_STATIC_BTS_FINAL_SCHEDULE_FIELDS',
  trainingOnly:true,quantileRegressionFitted:true,
  asOfTMinusQualified:false,customerReady:false,holdoutEvaluated:false,
  weights:Object.fromEntries(KEYS.map(k=>[k,Array.from(weights[k])]))};
}
export function scoreOperatedQuantileRegression(model,tokens){
 checked(model);
 parseFrozenScheduleTokens(tokens);
 const raw=rawScores(model,tokens);
 const ordered=Object.values(raw).sort((a,b)=>a-b);
 return {status:'RESEARCH_CONDITIONAL_OPERATED_DELAY_ONLY',
  quantiles:{q10:ordered[0],median:ordered[1],q90:ordered[2]},
  rawCrossing:raw.q10>raw.median||raw.median>raw.q90,
  regressionFitted:true,trainingOnly:true,conditionalOnOperation:true,
  asOfTMinusQualified:false,holdoutEvaluated:false,customerReady:false};
}
export function evaluateOperatedQuantileRegression(model,development,empirical){
 checked(model);
 const {accepted,excluded}=validateRows(development);
 if(!accepted.length)throw Error('No independently observed operated development delay for evaluation');
 const losses={regression:{q10:0,median:0,q90:0},
  trainOnlyEmpiricalReference:{q10:0,median:0,q90:0}};
 const cdf={q10:0,median:0,q90:0};
 let rawCrossings=0, intervalCovered=0,intervalWidth=0,referenceIntervalCovered=0,referenceIntervalWidth=0;
 const errors={median:{absolute:0,squared:0,signed:0},reference:{absolute:0,squared:0,signed:0}};
 function addError(acc,pred,actual){
  const e=pred-actual;
  acc.absolute+=Math.abs(e);acc.squared+=e*e;acc.signed+=e;
 }
 for(const row of accepted){
  // Validate complete trained arrays once outside this loop. The same
  // prevalidated model is immutable during this audit; don't scan 3*8192
  // weights again for every March flight (31k*3*8192 unnecessary scans).
  const raw=rawScores(model,row.tokens);
  const ordered=Object.values(raw).sort((a,b)=>a-b);
  const predicted={q10:ordered[0],median:ordered[1],q90:ordered[2]};
  const ref=scoreTrainOnlyOperatedQuantiles(empirical,row.tokens).quantiles;
  rawCrossings+=Number(raw.q10>raw.median||raw.median>raw.q90);
  addError(errors.median,predicted.median,row.minutes);
  addError(errors.reference,ref.median,row.minutes);
  intervalCovered+=Number(row.minutes>=predicted.q10&&row.minutes<=predicted.q90);
  referenceIntervalCovered+=Number(row.minutes>=ref.q10&&row.minutes<=ref.q90);
  intervalWidth+=predicted.q90-predicted.q10;
  referenceIntervalWidth+=ref.q90-ref.q10;
  for(const k of KEYS){
   losses.regression[k]+=pinball(row.minutes,predicted[k],TAUS[k]);
   losses.trainOnlyEmpiricalReference[k]+=pinball(row.minutes,ref[k],TAUS[k]);
   cdf[k]+=Number(row.minutes<=predicted[k]);
  }
 }
 const scaled=values=>Object.fromEntries(KEYS.map(k=>[k,values[k]/accepted.length]));
 const reg=scaled(losses.regression),ref=scaled(losses.trainOnlyEmpiricalReference);
 const errorMetrics=e=>({maeMinutes:e.absolute/accepted.length,
  rmseMinutes:Math.sqrt(e.squared/accepted.length),meanSignedErrorMinutes:e.signed/accepted.length});
 return {schema:'travnr-pilot-conditional-pinball-development-audit-v1',
  status:'RETROSPECTIVE_OPERATED_QUANTILE_REGRESSION_DEVELOPMENT_ONLY',
  eligibleOperatedRows:accepted.length,
  excludedCancelledOrUnknown:excluded,
  rawCrossingRowsBeforeProjection:rawCrossings,
  meanPinballLoss:reg,trainOnlyEmpiricalReferencePinballLoss:ref,
  pinballImprovementVersusEmpirical:Object.fromEntries(KEYS.map(k=>[k,ref[k]-reg[k]])),
  observedCumulativeCoverage:scaled(cdf),
  medianPointErrorMinutes:{model:errorMetrics(errors.median),trainOnlyEmpiricalReference:errorMetrics(errors.reference),
   prediction:'PROJECTED_CONDITIONAL_MEDIAN_NOT_CONDITIONAL_MEAN',
   denominator:accepted.length,sign:'PREDICTED_MINUS_OBSERVED'},
  central80Interval:{nominalCoverage:.8,observedCoverage:intervalCovered/accepted.length,
   meanWidthMinutes:intervalWidth/accepted.length,
   trainOnlyEmpiricalReferenceCoverage:referenceIntervalCovered/accepted.length,
   trainOnlyEmpiricalReferenceMeanWidthMinutes:referenceIntervalWidth/accepted.length,
   denominator:accepted.length,coverageRule:'INCLUSIVE_Q10_TO_Q90',
   independentlyCalibrated:false},
  conditionalOnKnownOperation:true,
  fittedOnlyOnPriorTrainingRows:true,noDevelopmentRefit:true,
  holdoutEvaluated:false,asOfTMinusQualified:false,customerReady:false,
  promotionAllowed:false,
  note:'Research-exposed March pinball is not a release test; low-quality model or crossed raw quantiles must not be promoted.'};
}
