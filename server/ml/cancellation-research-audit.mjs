// Read-only retrospective cancellation/model report consistency, not model admission.
import {checkHistoricalMetric,auditWeatherResearchReport} from './research-result-audit.mjs';
const need=(x,why)=>{if(!x)throw Error('PILOT_CANCELLATION_AUDIT_REFUSED: '+why)};
const num=n=>typeof n==='number'&&Number.isFinite(n);
const near=(a,b)=>num(a)&&num(b)&&Math.abs(a-b)<2e-8;
const sha=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
function paired(p,control,candidate,metrics){
 need(p?.status==='PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE'&&
  p.noPromotion===true&&p.notProspective===true&&
  Number.isInteger(p.dateBlocks)&&p.dateBlocks>=7&&
  Number.isInteger(p.replicates)&&p.replicates>=100&&
  Array.isArray(p.interval95)&&p.interval95.length===2&&
  p.interval95.every(num)&&p.interval95[0]<=p.interval95[1],
  'invalid paired uncertainty');
 need(near(p.catboostMinusNodeBrierPoint,
  metrics[candidate].brier-metrics[control].brier),
  'paired loss contradicts calibrated metrics');
 return {candidate,control,deltaBrier:p.catboostMinusNodeBrierPoint,interval95:p.interval95};
}
export function auditCancellationResearch(report){
 const material=auditWeatherResearchReport(report);
 const c=report.cancellationStudy;
 need(c&&c.customerReady===false,'missing separate cancellation research');
 const heads=['static','combined','combined_weighted'];
 const n=c.knownRows?.comparison,e=c.positives?.comparison;
 need(Number.isInteger(n)&&n>=100&&Number.isInteger(e)&&e>0&&e<n&&
  Object.keys(c.variants||{}).sort().join(',')===heads.slice().sort().join(','),
  'missing matched cancellation heads');
 need(c.knownRows.train>=100&&c.knownRows.calibration>=100&&
  c.positives.train>=20&&c.positives.calibration>=20&&
  Object.values(c.unknownRows||{}).every(x=>Number.isInteger(x)&&x>=0),
  'invalid train/calibration class support or unknowns');
 const results={};
 for(const name of heads){
  const x=c.variants[name];
  need(sha(x.modelSha256)&&Array.isArray(x.columns)&&x.columns.length>=9&&
   num(x.fitSeconds)&&x.fitSeconds>=0&&
   num(x.fitPositiveWeight)&&x.fitPositiveWeight>=1&&
   num(x.calibrationIntercept)&&x.calibrationParameters?.developmentLabelsUsed===false&&
   x.calibrationParameters?.method==='BOUNDED_POSITIVE_SLOPE_LOGISTIC'&&
   x.calibrationParameters.rows===c.knownRows.calibration&&
   x.calibrationParameters.positives===c.positives.calibration,
   name+' source/model/calibration evidence');
  if(name==='combined_weighted')need(x.fitPositiveWeight>1&&x.fitPositiveWeight<=12,
   'weighted model changed predeclared bounded rule');
  else need(x.fitPositiveWeight===1,'unweighted model unexpectedly weighted');
  const versions={};
  for(const key of ['raw','interceptOnly','slopeAndIntercept'])
   versions[key]=checkHistoricalMetric(x[key],n,e,name+' '+key);
  results[name]={modelSha256:x.modelSha256,positiveWeight:x.fitPositiveWeight,
   fitSeconds:x.fitSeconds,...versions};
 }
 const constant=checkHistoricalMetric(c.trainConstant,n,e,'train-only cancellation baseline');
 const calibrated=Object.fromEntries(heads.map(x=>[x,results[x].slopeAndIntercept]));
 const comparisons={
  combinedVsStatic:paired(c.pairedCombinedMinusStatic,'static','combined',calibrated),
  weightedVsCombined:paired(c.pairedWeightedMinusCombined,'combined','combined_weighted',calibrated)};
 const review=c.dailyReview;
 need(review?.status==='RETROSPECTIVE_CANCELLATION_RANKING_NOT_ADVISOR_UTILITY'&&
  review.same_population===true&&Number.isInteger(review.days)&&review.days>=7,
  'missing cancellation-only review policy');
 const quotas={};
 for(const rate of ['0.05','0.1','0.2']){
  const q=review.rates?.[rate],expected=['train_constant',...heads];
  need(q?.eligible_rows===n&&q.material_outcomes===e&&
   Number.isInteger(q.reviews)&&q.reviews>0&&q.reviews<=n&&
   Object.keys(q.rankers||{}).sort().join(',')===expected.sort().join(','),
   'cancellation review denominator or candidates');
  const captured={};
  for(const name of expected){
   const x=q.rankers[name];
   need(Number.isInteger(x.captured)&&x.captured>=0&&
    x.captured<=Math.min(q.reviews,e)&&x.false_reviews===q.reviews-x.captured&&
    x.missed===e-x.captured&&near(x.precision,x.captured/q.reviews)&&
    near(x.recall,x.captured/e),'invalid cancellation review accounting');
   captured[name]=x.captured;
  }
  quotas[rate]={reviewed:q.reviews,captured};
 }
 return {schema:'travnr-pilot-cancellation-and-material-research-readback-v1',
  status:'SEVEN_FITTED_MODELS_HISTORICAL_RESEARCH_ONLY',
  historicalMaterialReadback:{rows:material.developmentRows,events:material.events,
   candidateBrier:material.candidates.weather_proxy.brier},
  cancellation:{rows:n,events:e,trainConstant:constant,models:results,comparisons,
   fixedDailyReview:quotas},
  unweightedCombinedBeatsOwnConstant:
   results.combined.interceptOnly.brier<constant.brier,
  weightingImprovesSlopeBrier:
   results.combined_weighted.slopeAndIntercept.brier<results.combined.slopeAndIntercept.brier,
  independentFutureTest:false,sourceReceiptAuthenticated:false,customerReady:false,
  automaticPromotionAllowed:false};
}
