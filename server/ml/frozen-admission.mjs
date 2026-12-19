// Reject unsupported scientific/model-release claims on original source-backed
// training + later-date transfer reports. Pure, offline, deterministic; no labels
// of protected April are loaded, no re-training or customer scoring is performed.
export const FROZEN_HEADS=Object.freeze([
 'cancellation','operated_15','operated_30','operated_60','operated_120','material_60'
]);
const need=(ok,why)=>{if(!ok)throw Error('FROZEN_RESEARCH_ADMISSION_REFUSED: '+why)};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const near=(a,b,eps=2e-8)=>finite(a)&&finite(b)&&Math.abs(a-b)<=eps;
const hex=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const keys=(obj,expected)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&
 Object.keys(obj).sort().join(',')===[...expected].sort().join(',');
function predictedMean(m){
 return m.reliabilityBins.reduce((s,x)=>s+x.rows*x.predicted,0)/m.rows;
}
function safeMetric(m,rows,events,where){
 need(m&&m.rows===rows&&m.positives===events,where+' observation count');
 for(const k of ['brier','logLoss','prevalence','ece'])need(finite(m[k])&&m[k]>=0,where+' '+k);
 need(m.brier<=1&&m.ece<=1&&near(m.prevalence,events/rows),where+' metric bounds');
 for(const k of ['rocAuc','averagePrecision'])
  need(m[k]===null||finite(m[k])&&m[k]>=0&&m[k]<=1,where+' '+k);
 need(Array.isArray(m.reliabilityBins)&&m.reliabilityBins.length>0,where+' calibration');
 need(m.reliabilityBins.every(x=>Number.isInteger(x.rows)&&x.rows>0&&
  finite(x.predicted)&&x.predicted>=0&&x.predicted<=1&&
  finite(x.observed)&&x.observed>=0&&x.observed<=1),
  where+' invalid reliability-bin score or observed rate');
 need(m.reliabilityBins.reduce((sum,x)=>sum+x.rows,0)===rows,
  where+' reliability denominator');
 need(near(m.reliabilityBins.reduce((s,x)=>s+x.rows*x.observed,0)/rows,
  events/rows,2e-7),where+' observed prevalence vs calibration bins');
}
export function auditFrozenResearch(original,reference,transfer,{sha256ByHead=null}={}){
 need(original?.status==='AUTHENTIC_BTS_SAME_COHORT_CATBOOST_DEVELOPMENT_ONLY',
  'unexpected original model research status');
 need(transfer?.status==='POST_MARCH_2024_HISTORICAL_TRANSFER_NO_PROMOTION',
  'unexpected later-date research status');
 for(const k of ['holdoutOutcomesEvaluated','modelServingChanged',
  'independentTMinusQualified','customerReady','automaticPromotionAllowed'])
  need(original[k]===false,'original model must remain unpromoted: '+k);
 for(const k of ['modelsRefitted','februaryRecalibrated','mayJuneFreshProjectWide',
  'liveTMinusQualified','customerReady','automaticPromotionAllowed'])
  need(transfer[k]===false,'changed frozen external evidence: '+k);
 need(transfer.aprilSealed===true&&transfer.historicalFinalScheduleOnly===true,
  'protected April or history boundary');
 need(reference?.cohort?.holdout?.outcomes==='SEALED'&&
  reference.cohort.holdout.rows===original.cohort?.sealed,
  'original reference April seal');
 need(reference.featureVariant==='BASELINE_9'&&
  reference.cohort.sourceSelectionMode==='SCHEDULE_ONLY_ALL_OUTCOMES',
  'original source/feature contract');
 need(transfer.transferDates==='2024-05-01..2024-06-30'&&
  Number.isInteger(transfer.transferRows)&&transfer.transferRows>=1000,
  'unexpected external calendar cohort');
 need(keys(original.sixFamilies,FROZEN_HEADS)&&
  keys(reference.targets,FROZEN_HEADS)&&keys(transfer.sixFamilies,FROZEN_HEADS),
  'missing or additional model target');
 need(Array.isArray(original.sourceSha256)&&original.sourceSha256.length===4&&
   original.sourceSha256.every(x=>hex(x.sha256)),
  'original dataset SHA catalog');
 need(JSON.stringify(original.sourceSha256)===
  JSON.stringify(transfer.originalModelSourceSha256),
  'different original BTS source catalog');
 need(Array.isArray(transfer.transferSourceSha256)&&
  transfer.transferSourceSha256.length===2&&
  transfer.transferSourceSha256.every(x=>hex(x.sha256)),
  'external source SHA catalog');
 need(transfer.transferSourceSha256.map(x=>x.filename).join(',')===
  'bts_2024_05.csv,bts_2024_06.csv','unexpected transfer source month');
 const audit=transfer.sourceAudit;
 const profile=audit?.sourceOutcomeAudit;
 need(audit?.selectionMode==='SCHEDULE_ONLY_ALL_OUTCOMES'&&
  profile?.protectedHoldoutOutcomesAudited===false&&
  profile.auditedThrough==='2024-06-30'&&
  keys(profile.byServiceMonth,['2024-05','2024-06']),
  'source-outcome or April audit contamination');
 const profiles=Object.values(profile.byServiceMonth);
 need(profiles.every(x=>Number.isInteger(x.validScheduleIdentityRows)&&
  x.validScheduleIdentityRows>0&&
  x.knownCancellation+x.unknownCancellation===x.validScheduleIdentityRows&&
  x.rejectedExtremeDelayMinutes>=0),
  'invalid unsampled BTS quality census');
 const headOut={};
 for(const name of FROZEN_HEADS){
  const a=original.sixFamilies[name],f=reference.targets[name],z=transfer.sixFamilies[name];
  need(hex(a.modelSha256)&&a.modelSha256===z.frozenModelSha256&&
   (sha256ByHead===null||sha256ByHead[name]===a.modelSha256),
   name+' model SHA identity');
  need(f.trainedOn===a.trainRows&&
   finite(a.calibrationInterceptShift)&&
   near(a.calibrationInterceptShift,z.febInterceptUnchanged,1e-12),
   name+' frozen January fit / February intercept');
  const n=z.observedRows,e=z.events;
  need(Number.isInteger(n)&&n>0&&n<=transfer.transferRows&&
   Number.isInteger(e)&&e>0&&e<n,name+' target eligibility or event count');
  safeMetric(z.mayJune,n,e,name+' candidate');
  safeMetric(z.janOnlyConstant,n,e,name+' Jan-only constant');
  need(a.catboost&&a.developmentRows===a.catboost.rows&&
   Number.isInteger(a.catboost.positives)&&a.catboost.positives>0,
   name+' original March denominator absent');
  safeMetric(a.catboost,a.developmentRows,a.catboost.positives,name+' March development');
  need(near(z.marchDevelopmentBrier,a.catboost.brier,2e-9)&&
   near(z.mayJuneMinusMarchBrier,z.mayJune.brier-a.catboost.brier,2e-9),
   name+' original March comparison changed');
  const prior=f.trainPositives/f.trainedOn;
  const expectedConstant=e/n*(1-prior)**2+(1-e/n)*prior**2;
  need(prior>0&&prior<1&&near(z.janOnlyConstant.brier,expectedConstant),
   name+' train-only prevalence / constant Brier mismatch');
  need(near(z.brierGainVsTrainConstant,
   z.janOnlyConstant.brier-z.mayJune.brier,1e-9),
   name+' claim of Brier gain contradicts measured loss');
  need(keys(z.byMonth,['2024-05','2024-06']),
   name+' missing month/season breakdown');
  const months=Object.values(z.byMonth);
  need(months.reduce((s,m)=>s+m.rows,0)===n&&
   months.reduce((s,m)=>s+m.positives,0)===e&&
   near(months.reduce((s,m)=>s+m.rows*m.brier,0)/n,z.mayJune.brier),
   name+' by-month grouped loss or target denominators inconsistent');
  for(const m of months)need(m.rows>0&&m.positives>=0&&m.positives<=m.rows&&
    finite(m.brier)&&m.brier>=0&&m.brier<=1,
    name+' invalid month metric');
  const blocks=z.pairedDateBootstrapVsConstant;
  need(blocks?.noPromotion===true&&blocks.notProspective===true&&
   Number.isInteger(blocks.dateBlocks)&&blocks.dateBlocks>=40&&
   Number.isInteger(blocks.replicates)&&blocks.replicates>=100&&
   Array.isArray(blocks.interval95)&&blocks.interval95.length===2&&
   blocks.interval95.every(finite)&&blocks.interval95[0]<=blocks.interval95[1]&&
   near(blocks.catboostMinusNodeBrierPoint,
    z.mayJune.brier-z.janOnlyConstant.brier,1e-9),
   name+' invalid paired date-block Brier audit');
  need(z.byCarrier&&typeof z.byCarrier==='object'&&
   Object.values(z.byCarrier).every(g=>Number.isInteger(g.rows)&&
    g.rows>=200&&Number.isInteger(g.positives)&&g.positives>=0&&
    g.positives<=g.rows&&finite(g.brier)&&g.brier>=0&&g.brier<=1),
   name+' invalid reported carrier subgroup');
  const delta=z.mayJune.brier-z.janOnlyConstant.brier;
  headOut[name]={eligible:n,events:e,candidateBrier:z.mayJune.brier,
   trainOnlyConstantBrier:z.janOnlyConstant.brier,
   candidateMinusConstantBrier:delta,betterThanTrainConstant:delta<0,
   auc:z.mayJune.rocAuc,averagePrecision:z.mayJune.averagePrecision,
   expectedCalibrationError:z.mayJune.ece,
   calibrationInLarge:predictedMean(z.mayJune)-e/n,
   marchDevelopmentCalibratedPredictionMean:predictedMean(a.catboost),
   mayJunePredictionMean:predictedMean(z.mayJune),
   marchDevelopmentEventRate:a.catboost.prevalence,
   mayJuneEventRate:e/n,
   eventRateShiftInPercentagePoints:100*(e/n-a.catboost.prevalence),
   marchDevelopmentBrier:a.catboost.brier,
   laterMonthBrierChange:z.mayJune.brier-a.catboost.brier,
   marchDevelopmentECE:a.catboost.ece,
   laterMonthECEChange:z.mayJune.ece-a.catboost.ece,
   brierSkillVersusJanConstant:1-z.mayJune.brier/z.janOnlyConstant.brier,
   descriptiveDateBlockInterval:blocks.interval95};
 }
 const mat=headOut.material_60;
 need(mat.eligible===transfer.transferRows,
  'direct-material denominator is not every eligible schedule');
 const review=transfer.materialReview;
 need(Array.isArray(review)&&review.length===3,'predeclared capacity comparison incomplete');
 const capacities=[.05,.1,.20],reviewOut=[];
 let lastCaptured=-1,lastReviewed=-1;
 for(let i=0;i<3;i++){
  const b=review[i],count=b?.reviewed,got=b?.captured;
  need(near(b?.capacity,capacities[i],1e-12)&&
   Number.isInteger(count)&&count>lastReviewed&&count<=mat.eligible&&
   Number.isInteger(got)&&got>=lastCaptured&&got<=mat.events&&got<=count&&
   b.materialEvents===mat.events&&
   b.falseReviews===count-got&&b.missedEvents===mat.events-got&&
   near(b.precision,got/count,1e-12)&&near(b.recall,got/mat.events,1e-12)&&
   finite(b.uniformDailyRandomExpected)&&b.uniformDailyRandomExpected>=0,
   'incoherent 5/10/20 percent material review accounting');
  reviewOut.push({capacity:b.capacity,reviewed:count,captured:got,
   recall:b.recall,falseReviews:b.falseReviews,missedEvents:b.missedEvents,
   randomExpectation:b.uniformDailyRandomExpected,
   observedCaptureToRandomExpectedRatio:
    b.uniformDailyRandomExpected>0?got/b.uniformDailyRandomExpected:null});
  lastCaptured=got;lastReviewed=count;
 }
 const beat=FROZEN_HEADS.filter(n=>headOut[n].betterThanTrainConstant);
 const reasons=['Real issue-time/source availability is not proven',
  'April 2024 protected test remains sealed',
  'May-June 2024 was not pristine across the earlier 34-month study',
  'No observed partner-reviewed, policy-valid traveler decision outcomes'];
 if(mat.candidateMinusConstantBrier>=0)
  reasons.unshift('Frozen direct material model has higher later-date Brier than train-only constant');
 if(mat.descriptiveDateBlockInterval[0]>0)
  reasons.unshift('The positive 61-service-day paired Brier difference interval excludes zero');
 return {status:'RESEARCH_EVIDENCE_VERIFIED_CUSTOMER_MODEL_REFUSED',
  engineEvidenceAccepted:true,customerReady:false,liveForecast:false,
  automaticPromotionAllowed:false,protectedAprilSealed:true,
  originalTrainingHeadCount:6,transferRows:transfer.transferRows,
  sourceQuality:profiles.map((m,i)=>({month:['2024-05','2024-06'][i],
   validScheduleIdentities:m.validScheduleIdentityRows,
   extremeDepartureDelayValues:m.rejectedExtremeDelayMinutes})),
  headsBeatingJanOnlyConstant:beat,headsNotBeatingJanOnlyConstant:
  FROZEN_HEADS.filter(n=>!beat.includes(n)),
  eachHead:headOut,materialDailyReview:reviewOut,
  materialProbabilityLossFailsSimpleReference:mat.candidateMinusConstantBrier>=0,
  noReleaseReasons:reasons,
  scope:'Historical fixed 2024 model and exposed later calendar research only; no protected test or T-minus as-of evidence'};
}
