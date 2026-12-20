#!/usr/bin/env node
// Development-only scoring of separately trained official BTS research weights.
// There is no web route, booking feed, token, database, alert, or promotion.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {normalizeFlight} from '../server/ml/model.mjs';
import {scoreFamilyResearch,FAMILY_SCHEMA,FAMILY_NAMES} from '../server/ml/family-training.mjs';
import {scoreOperatedQuantileRegression,QUANTILE_REGRESSION_SCHEMA} from '../server/ml/quantile-regression.mjs';
import {verifyFrozenShrinkageReport,replayFrozenShrinkage} from '../server/ml/frozen-shrinkage-score.mjs';
const allowed=['FlightDate','Reporting_Airline','Flight_Number_Reporting_Airline',
 'Origin','Dest','CRSDepTime','Distance'];
const sha256=b=>createHash('sha256').update(b).digest('hex');
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const boundedBytes=(input,limit,label)=>{
 if(typeof input!=='string'&&!Buffer.isBuffer(input))
  throw Error('Expected '+label+' JSON bytes');
 const bytes=Buffer.isBuffer(input)?input:Buffer.from(input);
 if(!bytes.length||bytes.length>limit)throw Error('Bounded '+label+' research input exceeded');
 return bytes;
};
export function verifyResearchBundle(modelBytes,summaryBytes,reportBytes){
 const modelRaw=boundedBytes(modelBytes,16*1024*1024,'model');
 const summaryRaw=boundedBytes(summaryBytes,512*1024,'summary');
 const reportRaw=boundedBytes(reportBytes,2*1024*1024,'report');
 const m=JSON.parse(modelRaw),summary=JSON.parse(summaryRaw),report=JSON.parse(reportRaw);
 const modelSha256=sha256(modelRaw),reportSha256=sha256(reportRaw);
 if(summary?.modelSha256!==modelSha256||summary?.reportSha256!==reportSha256||
    summary.status!=='REAL_BTS_SAMPLED_MODEL_TRAINED_DEVELOPMENT_ONLY')
  throw Error('Research model/report hash or training summary mismatch');
 if(m?.schema!==FAMILY_SCHEMA||m.status!=='HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED'||
    m.holdoutEvaluated!==false||m.customerReady!==false||m.asOfHorizonQualified!==false||
    m.sourceReceiptProven!==false||summary.customerReady!==false||
    summary.holdoutEvaluated!==false||summary.liveForecast!==false||
    report?.schema!=='travnr-pilot-multitarget-research-report-v1'||
    report.status!==m.status||report.cohort?.holdout?.outcomes!=='SEALED')
  throw Error('Research bundle must remain retrospective, outcome-sealed and unpromoted');
 if(!equal(report.cohort,summary.cohort)||m.trainRows!==report.cohort.train||
    m.calibrationRows!==report.cohort.calibration||
    m.developmentRows!==report.cohort.comparison||
    m.holdoutRows!==report.cohort.holdout.rows||
    m.calibrationStart!==report.cohort.calibrationStart||
    m.trainThrough!==report.boundaries?.trainThrough||
    m.validationThrough!==report.boundaries?.validationThrough||
    m.featureVariant!==report.featureVariant||m.featureVariant!==summary.featureVariant||
    summary.sourceSelectionMode!==report.cohort.sourceSelectionMode)
  throw Error('Research train/calibration/development/sealed cohort or feature mismatch');
 if(!Array.isArray(report.sourceSha256)||report.sourceSha256.length<3||
    report.sourceSha256.length>34||summary.sourceFileCount!==report.sourceSha256.length||
    report.sourceSha256.some(x=>!x||typeof x.filename!=='string'||
     !/^[0-9a-f]{64}$/.test(x.sha256)||!Number.isSafeInteger(x.rawRows)||x.rawRows<1)||
    !plain(report.sourceAudit)||!equal(summary.sourceAudit,report.sourceAudit)||
    summary.sourceRows!==report.sourceAudit.parsed)
  throw Error('Research original source fingerprints or source-row audit mismatch');
 if(report.cohort.sourceSelectionMode==='SCHEDULE_ONLY_ALL_OUTCOMES'&&
    (report.cohort.sampledBeforeOutcomeAvailability!==true||
     report.sourceAudit.outcomeSelectionPerformed!==false))
  throw Error('Research schedule-first selection contradicts source audit');
 const names=Object.keys(report.targets||{}).sort();
 if(!equal(names,[...FAMILY_NAMES].sort())||
    !equal(Object.keys(summary.metrics||{}).sort(),names)||
    !equal(Object.keys(m.fitted||{}).sort(),names))
  throw Error('Research six-family target/model/report membership differs');
 for(const name of FAMILY_NAMES){
  const actual=report.targets[name],shown=summary.metrics[name],fit=m.fitted[name];
  if(!Number.isSafeInteger(actual?.trainedOn)||actual.trainedOn<25||
     !Number.isSafeInteger(actual?.comparedOn)||actual.comparedOn<10||
     actual.model?.rows!==actual.comparedOn||
     actual.trainOnlyConstant?.rows!==actual.comparedOn||
     actual.trainOnlySmoothedScheduleRate?.comparedOn!==actual.comparedOn||
     shown?.brier!==actual.model.brier||
     shown.baselineBrier!==actual.trainOnlyConstant.brier||
     shown.smoothedRateBrier!==actual.trainOnlySmoothedScheduleRate.brier||
     !Array.isArray(fit?.weights)||fit.weights.length!==8192||
     fit.weights.some(x=>typeof x!=='number'||!Number.isFinite(x)))
   throw Error('Research summary/metrics/weights mismatch: '+name);
 }
 const q=modelRaw.length>0?m.operatedDelayQuantileBaseline:null;
 const qr=report.operatedDelayQuantileDevelopment;
 if(!q||q.trainingOnly!==true||q.customerReady!==false||
    q.asOfTMinusQualified!==false||
    qr?.schema!=='travnr-pilot-operated-quantile-audit-v1'||
    qr.customerReady!==false||qr.holdoutEvaluated!==false||
    qr.promotionAllowed!==false||qr.eligibleOperatedRows<1)
  throw Error('Research operated-only quantile audit missing or unverified');
 // Optional new pinball-regression challenger. Archived historical family
 // artifacts remain readable without it; when present, both model and report
 // must prove it describes the SAME operated train/development cohorts.
 const qModel=m.operatedDelayQuantileRegression;
 const qAudit=report.operatedDelayQuantileRegressionDevelopment;
 if(Boolean(qModel)!==Boolean(qAudit))
  throw Error('Fitted quantile research model and audit must be paired');
 if(qModel&&(
   qModel.schema!==QUANTILE_REGRESSION_SCHEMA||
   qModel.quantileRegressionFitted!==true||qModel.trainingOnly!==true||
   qModel.customerReady!==false||qModel.asOfTMinusQualified!==false||
   qModel.holdoutEvaluated!==false||
   qModel.trainingRows!==m.trainRows||
   qModel.eligibleOperatedRows!==q.eligibleOperatedRows||
   qAudit.schema!=='travnr-pilot-conditional-pinball-development-audit-v1'||
   qAudit.eligibleOperatedRows!==qr.eligibleOperatedRows||
   qAudit.fittedOnlyOnPriorTrainingRows!==true||
   qAudit.holdoutEvaluated!==false||qAudit.customerReady!==false||
   qAudit.promotionAllowed!==false))
  throw Error('Fitted quantile model/report source and sealed cohort contract mismatch');
 const frozenShrinkage=verifyFrozenShrinkageReport(m,report);
 return {model:m,summary,report,modelSha256,reportSha256,frozenShrinkage,
  integrity:'LOCAL_MODEL_REPORT_SUMMARY_HASHES_AND_DENOMINATORS_MATCH',
  signatureProven:false,sourceIssueClocksProven:false,customerReady:false};
}
export function scoreBundle(modelBytes,summaryBytes,flightBytes,reportBytes){
 const rawBytes=boundedBytes(flightBytes,8192,'anonymous flight');
 const {model:m,modelSha256,reportSha256,integrity,frozenShrinkage}=verifyResearchBundle(
  modelBytes,summaryBytes,reportBytes);
 const raw=JSON.parse(rawBytes);
 if(raw===null||typeof raw!=='object'||Array.isArray(raw)||
    Object.keys(raw).some(x=>!allowed.includes(x))||
    !allowed.every(k=>Object.hasOwn(raw,k)))
  throw Error('Expected only the seven anonymous schedule fields; no PNR/outcome/PII');
 const row=normalizeFlight(raw);
 if(!row||row.tokens.length!==9)throw Error('Invalid anonymous schedule; refusing a score');
 if(raw.FlightDate<=m.trainThrough||raw.FlightDate>m.validationThrough)
  throw Error('Anonymous schedule outside declared development interval; protected or future dates refused');
 const scored=scoreFamilyResearch(m,row.tokens);
 // Never reveal a quantile research estimate on a historical schedule that
 // this same fitted six-head product scorer explicitly abstains from scoring.
 const operatedQuantileResearch=scored.status==='ABSTAIN_TRAINING_SUPPORT'?
   null:m.operatedDelayQuantileRegression?
   scoreOperatedQuantileRegression(m.operatedDelayQuantileRegression,row.tokens):null;
 return {status:scored.status,trainedOn:'BOUNDED_REAL_BTS_DEVELOPMENT_ONLY',
  trainThrough:m.trainThrough,validationThrough:m.validationThrough,
  artifactSha256:modelSha256,reportSha256,flightDate:raw.FlightDate,
  provenanceIntegrity:integrity,sourceReceiptProven:false,sourceSignatureVerified:false,
  operatedQuantileResearch,
  frozenCalibrationResearch:replayFrozenShrinkage(frozenShrinkage,scored),
  quantileResearchAbstained:scored.status==='ABSTAIN_TRAINING_SUPPORT',
  quantileResearchScope:'OFFLINE_HISTORICAL_CONDITIONAL_ON_OPERATION_NOT_LIVE_T_MINUS',
  ...scored,
  customerReady:false,liveForecast:false,bookingFeedConnected:false,
  limitations:'Research artifact SHA checks local bundle consistency, not a signed vendor or production approval. No preissue source clock is proven.'};
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url){
 const args=process.argv.slice(2);
 if(args.length!==4)throw Error('Usage: node scripts/score-family-research.mjs FAMILY_MODELS_JSON SUMMARY_JSON ANONYMOUS_SCHEDULE_JSON FAMILY_REPORT_JSON');
 try{console.log(JSON.stringify(scoreBundle(...args.map(p=>readFileSync(p))),null,2))}
 catch(e){console.error('FAMILY_RESEARCH_SCORE_REFUSED: '+e.message);process.exitCode=1}
}
