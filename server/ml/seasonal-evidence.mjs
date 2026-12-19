// Read-only, real-model scientific admission for 2023 multi-season CatBoost.
// A green data-integrity CI and relative Brier improvement are NOT customer
// model acceptance. Original April 2024 and T-minus receipts remain unverified.
export const SIX_HEADS=Object.freeze(['cancellation','operated_15','operated_30',
 'operated_60','operated_120','material_60']);
const need=(ok,why)=>{if(!ok)throw Error('SEASONAL_SCIENCE_REFUSED: '+why)};
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const near=(a,b,eps=1e-8)=>finite(a)&&finite(b)&&Math.abs(a-b)<=eps;
const sha=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
function shape(o,keys){return o&&typeof o==='object'&&!Array.isArray(o)&&
 equal(Object.keys(o).sort(),[...keys].sort())}
function auditedLoss(m,n,e,label){
 need(m?.rows===n&&m.positives===e&&n>0&&e>0&&e<n,label+' population');
 for(const key of ['brier','logLoss','ece','rocAuc','averagePrecision','prevalence'])
  need(finite(m[key]),label+' metric '+key);
 need(m.brier>=0&&m.brier<=1&&m.ece>=0&&m.ece<=1&&
  m.rocAuc>=0&&m.rocAuc<=1&&m.averagePrecision>=0&&m.averagePrecision<=1&&
  near(m.prevalence,e/n),label+' metric bounds');
 need(Array.isArray(m.reliabilityBins)&&m.reliabilityBins.length>0&&
  m.reliabilityBins.every(b=>Number.isInteger(b.rows)&&b.rows>0)&&
  m.reliabilityBins.reduce((s,b)=>s+b.rows,0)===n,
  label+' calibration row census');
}
export function auditSeasonalEvidence(original,trained,transfer,hashes){
 need(original?.status==='AUTHENTIC_BTS_SAME_COHORT_CATBOOST_DEVELOPMENT_ONLY',
  'missing original six genuine trained models');
 need(trained?.status==='SIX_HEAD_MATCHED_2023_SEASONS_HISTORICAL_ABLATION_NO_PROMOTION',
  'missing pre-cutoff 2023 trained models');
 need(transfer?.status==='SIX_HEAD_SAME_2024_MAY_JUNE_SEASONAL_TRANSFER_NO_PROMOTION',
  'wrong real later 2024 transfer report');
 need(original.customerReady===false&&trained.customerReady===false&&
  transfer.customerReady===false&&transfer.liveForecast===false&&
  transfer.automaticPromotionAllowed===false&&trained.automaticPromotionAllowed===false&&
  transfer.original2024AprilProtectedOutcomesUnscored===true&&
  trained.heldApril2024OutcomesUsed===false&&
  transfer.mayJuneProjectWideAlreadyExposed===true&&
  transfer.newTMinusIssueEvidence===false&&
  transfer.bothModelsAndFebruaryCalibrationFrozen===true,
  'false customer, pristine source, sealed April or live as-of claim');
 need(trained.originalModelRunId===50477543604&&
  transfer.originalSourceRunId===50477543604&&
  transfer.preCutoffSeasonalRunId===50482298739&&
  transfer.originalTemporalTransferRunId===50479474224,
  'source training/transfer identity');
 // Synthetic micro-cohorts test the validator logic; the real-source CI
 // separately pins exactly 120000 rows against immutable GitHub artifacts.
 need(Number.isInteger(transfer.samples)&&transfer.samples>=1000&&
  shape(original.sixFamilies,SIX_HEADS)&&
  shape(trained.sixHeads,SIX_HEADS)&&
  shape(transfer.sixHeads,SIX_HEADS),'six family target contract');
 need(equal(original.sourceSha256,trained.originalSourceSha256)&&
  equal(original.sourceSha256,transfer.originalSourceSha256)&&
  equal(trained.olderSeasonSources,transfer.seasonalSourceSha256),
  'source SHA catalog mismatch');
 for(const list of [original.sourceSha256,trained.olderSeasonSources,transfer.transferSourceSha256]){
  need(Array.isArray(list)&&list.length>=2&&list.every(x=>sha(x.sha256)),
   'unverifiable original/seasonal/transfer source SHA');
 }
 need(Array.isArray(transfer.materialDailyReview)&&transfer.materialDailyReview.length===3,
  '5/10/20 review budgets unavailable');
 const results={};
 for(const head of SIX_HEADS){
  const o=original.sixFamilies[head],s=trained.sixHeads[head],t=transfer.sixHeads[head];
  need(sha(o.modelSha256)&&sha(s.seasonalModelSha256)&&
   o.modelSha256===s.originalJanOnlyModelSha256&&
   o.modelSha256===t.modelSha256Original&&
   s.seasonalModelSha256===t.modelSha256Seasonal&&
   hashes?.original?.[head]===o.modelSha256&&
   hashes?.seasonal?.[head]===s.seasonalModelSha256,
   head+' CBM bytes/source report SHA mismatch');
  need(s.noAprilOutcomeUse===true&&s.noCustomerModelPromotion===true&&
   t.heldAprilOutcomeScored===false&&
   near(o.calibrationInterceptShift,t.frozenFebruaryShifts.original,1e-12)&&
   near(s.februaryOnlyCalibrationInterceptShift,t.frozenFebruaryShifts.seasonal,1e-12),
   head+' February intercept / April source');
  const n=t.rows,e=t.positives;
  auditedLoss(t.oldJanOnly,n,e,head+' original');
  auditedLoss(t.preCutoffSeasonal,n,e,head+' expanded');
  auditedLoss(t.originalJanTrainConstant,n,e,head+' Jan-only constant');
  need(n<=transfer.samples&&Number.isInteger(n)&&Number.isInteger(e),
   head+' count/ineligible family');
  need(near(t.seasonalMinusJanOnlyBrier,
   t.preCutoffSeasonal.brier-t.oldJanOnly.brier)&&
   near(t.seasonalMinusOriginalConstantBrier,
   t.preCutoffSeasonal.brier-t.originalJanTrainConstant.brier),
   head+' measured Brier difference not reproduced');
  const groups=t.byMonth;
  need(shape(groups,['2024-05','2024-06'])&&
   Object.values(groups).reduce((sum,m)=>sum+m.original.rows,0)===n&&
   Object.values(groups).reduce((sum,m)=>sum+m.original.positives,0)===e,
   head+' month population missing');
  for(const item of Object.values(groups)){
   auditedLoss(item.original,item.original.rows,item.original.positives,head+' monthly reference');
   auditedLoss(item.seasonal,item.original.rows,item.original.positives,head+' monthly expanded');
  }
  need(near(Object.values(groups).reduce((sum,m)=>sum+m.seasonal.rows*m.seasonal.brier,0)/n,
   t.preCutoffSeasonal.brier),head+' month weighted Brier disagreement');
  const interval=t.pairedServiceDateBootstrap;
  need(interval?.noPromotion===true&&interval.notProspective===true&&
   interval.dateBlocks===61&&interval.replicates>=100&&
   Array.isArray(interval.interval95)&&interval.interval95.length===2&&
   interval.interval95.every(finite)&&interval.interval95[0]<=interval.interval95[1]&&
   near(interval.catboostMinusNodeBrierPoint,t.seasonalMinusJanOnlyBrier),
   head+' paired service-date uncertainty invalid');
  results[head]={eligible:n,events:e,
   originalBrier:t.oldJanOnly.brier,expandedBrier:t.preCutoffSeasonal.brier,
   janConstantBrier:t.originalJanTrainConstant.brier,
   changeVersusOriginal:t.seasonalMinusJanOnlyBrier,
   changeVersusJanConstant:t.seasonalMinusOriginalConstantBrier,
   originalRocAuc:t.oldJanOnly.rocAuc,expandedRocAuc:t.preCutoffSeasonal.rocAuc,
   originalAveragePrecision:t.oldJanOnly.averagePrecision,
   expandedAveragePrecision:t.preCutoffSeasonal.averagePrecision,
   expandedECE:t.preCutoffSeasonal.ece,
   pairedDateInterval95:interval.interval95,
   improvedVsOriginal:t.seasonalMinusJanOnlyBrier<0,
   beatenSimpleJanBaseline:t.seasonalMinusOriginalConstantBrier<0};
 }
 const mat=results.material_60;
 need(mat.eligible===transfer.samples,'direct material excludes known cancellation/operated services');
 const budgets=transfer.materialDailyReview;
 const capacity=[.05,.10,.20];
 const reviewed=[];
 for(let i=0;i<3;i++){
  const b=budgets[i];
  need(near(b?.capacityFraction,capacity[i],1e-12)&&b.comparisonRows===mat.eligible&&
   b.materialEvents===mat.events&&b.noPromotion===true&&
   b.calendarDays===61&&Number.isInteger(b.reviewed)&&
   Number.isInteger(b.nodeCaptured)&&Number.isInteger(b.catboostCaptured)&&
   b.nodeCaptured>=0&&b.catboostCaptured>=0&&
   b.nodeCaptured<=b.reviewed&&b.catboostCaptured<=b.reviewed&&
   near(b.nodeRecall,b.nodeCaptured/mat.events,1e-12)&&
   near(b.catboostRecall,b.catboostCaptured/mat.events,1e-12)&&
   b.catboostFalseReviews===b.reviewed-b.catboostCaptured&&
   finite(b.uniformRandomExpectedCaptured)&&b.uniformRandomExpectedCaptured>0,
   'invalid review-budget population or capture '+i);
  reviewed.push({capacity:b.capacityFraction,reviewed:b.reviewed,
   originalCaptured:b.nodeCaptured,expandedCaptured:b.catboostCaptured,
   expandedRecall:b.catboostRecall,expandedFalseReviews:b.catboostFalseReviews,
   expandedMissedEvents:mat.events-b.catboostCaptured,
   randomExpectedCaptured:b.uniformRandomExpectedCaptured});
 }
 return {status:'SIX_HEAD_SOURCE_EVIDENCE_VERIFIED_CUSTOMER_RELEASE_REFUSED',
  acceptedResearchEvidence:true,
  headCount:SIX_HEADS.length,originalTrainingHeadCount:6,
  sourceDates:'2023-Feb-May-Aug-Nov train + 2024-Jan fit + Feb calibration + Mar development + May-Jun historical transfer; April SEALED',
  sourceCohortRows:transfer.samples,
  originalSourceSha256:original.sourceSha256,
  olderSeasonSourceSha256:trained.olderSeasonSources,
  externalSourceSha256:transfer.transferSourceSha256,
  heads:results,reviewBudgets:reviewed,
  headsImprovedAgainstOriginal:SIX_HEADS.filter(x=>results[x].improvedVsOriginal),
  headsBeatingJanOnlyConstant:SIX_HEADS.filter(x=>results[x].beatenSimpleJanBaseline),
  materialModelFailsSimpleBaseline:mat.changeVersusJanConstant>=0,
  materialModelNotReadyForCustomer:true,
  originallySealedAprilStillSealed:true,
  laterSourceProjectWidePristine:false,
  independentlyQualifiedTMinusIssueReceipts:0,
  customerReady:false,automaticPromotionAllowed:false,liveForecast:false,
  blockers:['Material model still fails training-prevalence probability baseline',
   'Historical March and May/June were exposed in earlier project research',
   'No independently timestamped genuine T-minus forecast input receipts',
   'No licensed ticket/waiver/PNR permission and actual advisor outcomes']};
}
