import test from 'node:test';
import assert from 'node:assert/strict';
import {auditSeasonalEvidence,SIX_HEADS} from '../server/ml/seasonal-evidence.mjs';
const h=x=>String(x).repeat(64);
function fixture(){
 const n=2000,e=200,rate=e/n,months=['2024-05','2024-06'];
 const met=(brier)=>({rows:n,positives:e,prevalence:rate,brier,logLoss:.32,
  ece:.04,rocAuc:.61,averagePrecision:.14,
  reliabilityBins:[{bin:0,rows:n,predicted:.08,observed:rate}]});
 const sub=(brier)=>({...met(brier),rows:1000,positives:100,
  reliabilityBins:[{bin:0,rows:1000,predicted:.08,observed:.1}]});
 const original={status:'AUTHENTIC_BTS_SAME_COHORT_CATBOOST_DEVELOPMENT_ONLY',
  customerReady:false,sourceSha256:[{sha256:h('0')},{sha256:h('1')}],
  sixFamilies:Object.fromEntries(SIX_HEADS.map(key=>[key,
   {modelSha256:h('a'),calibrationInterceptShift:.1}]))};
 const seasonal={status:'SIX_HEAD_MATCHED_2023_SEASONS_HISTORICAL_ABLATION_NO_PROMOTION',
  customerReady:false,automaticPromotionAllowed:false,heldApril2024OutcomesUsed:false,
  originalModelRunId:50477543604,originalSourceSha256:structuredClone(original.sourceSha256),
  olderSeasonSources:[{sha256:h('2')},{sha256:h('3')}],
  sixHeads:Object.fromEntries(SIX_HEADS.map(k=>[k,
   {seasonalModelSha256:h('b'),originalJanOnlyModelSha256:h('a'),
    februaryOnlyCalibrationInterceptShift:.2,noAprilOutcomeUse:true,noCustomerModelPromotion:true}]))};
 const transfer={status:'SIX_HEAD_SAME_2024_MAY_JUNE_SEASONAL_TRANSFER_NO_PROMOTION',
  customerReady:false,liveForecast:false,automaticPromotionAllowed:false,
  original2024AprilProtectedOutcomesUnscored:true,mayJuneProjectWideAlreadyExposed:true,
  newTMinusIssueEvidence:false,bothModelsAndFebruaryCalibrationFrozen:true,
  originalSourceRunId:50477543604,preCutoffSeasonalRunId:50482298739,
  originalTemporalTransferRunId:50479474224,samples:n,
  originalSourceSha256:structuredClone(original.sourceSha256),
  seasonalSourceSha256:structuredClone(seasonal.olderSeasonSources),
  transferSourceSha256:[{sha256:h('4')},{sha256:h('5')}],
  sixHeads:Object.fromEntries(SIX_HEADS.map(k=>[k,{
   rows:n,positives:e,oldJanOnly:met(.1),preCutoffSeasonal:met(.095),
   originalJanTrainConstant:met(.09),seasonalMinusJanOnlyBrier:-.005,
   seasonalMinusOriginalConstantBrier:.005,
   modelSha256Original:h('a'),modelSha256Seasonal:h('b'),
   heldAprilOutcomeScored:false,frozenFebruaryShifts:{original:.1,seasonal:.2},
   byMonth:Object.fromEntries(months.map(m=>[m,{
    original:sub(.1),seasonal:sub(.095)}])),
   pairedServiceDateBootstrap:{dateBlocks:61,replicates:320,
    notProspective:true,noPromotion:true,catboostMinusNodeBrierPoint:-.005,
    interval95:[-.01,-.001]}
  }])),
  materialDailyReview:[.05,.10,.20].map((capacityFraction,i)=>{
   const reviewed=[100,200,400][i],nodeCaptured=[10,20,40][i],catboostCaptured=[15,30,50][i];
   return {capacityFraction,comparisonRows:n,materialEvents:e,calendarDays:61,reviewed,
    nodeCaptured,catboostCaptured,nodeRecall:nodeCaptured/e,catboostRecall:catboostCaptured/e,
    catboostFalseReviews:reviewed-catboostCaptured,
    uniformRandomExpectedCaptured:reviewed*rate,noPromotion:true};
  })
 };
 const hashes={original:Object.fromEntries(SIX_HEADS.map(k=>[k,h('a')])),
  seasonal:Object.fromEntries(SIX_HEADS.map(k=>[k,h('b')]))};
 return {original,seasonal,transfer,hashes};
}
test('six real research-head numbers can be valid without any customer model admission',()=>{
 const s=fixture(),a=auditSeasonalEvidence(s.original,s.seasonal,s.transfer,s.hashes);
 assert.equal(a.status,'SIX_HEAD_SOURCE_EVIDENCE_VERIFIED_CUSTOMER_RELEASE_REFUSED');
 assert.equal(a.headsImprovedAgainstOriginal.length,6);
 assert.equal(a.headsBeatingJanOnlyConstant.length,0);
 assert.equal(a.materialModelFailsSimpleBaseline,true);
 assert.equal(a.reviewBudgets[1].expandedMissedEvents,170);
 assert.equal(a.customerReady,false);
});
test('falsified six-model hash, source chronology or changed Brier/reviewer counts always fail',()=>{
 const edits=[
  x=>x.original.sixFamilies.material_60.modelSha256=h('f'),
  x=>x.hashes.seasonal.material_60=h('f'),
  x=>x.transfer.original2024AprilProtectedOutcomesUnscored=false,
  x=>x.transfer.mayJuneProjectWideAlreadyExposed=false,
  x=>x.transfer.originalSourceSha256[0].sha256=h('e'),
  x=>x.transfer.sixHeads.material_60.seasonalMinusOriginalConstantBrier=-100,
  x=>x.transfer.sixHeads.material_60.byMonth['2024-06'].seasonal.brier=.01,
  x=>x.transfer.sixHeads.material_60.preCutoffSeasonal.reliabilityBins[0].rows=1999,
  x=>x.transfer.materialDailyReview[1].catboostCaptured=190,
  x=>x.transfer.customerReady=true,
  x=>x.transfer.samples=999
 ];
 for(const edit of edits){
  const s=fixture();edit(s);
  assert.throws(()=>auditSeasonalEvidence(s.original,s.seasonal,s.transfer,s.hashes),
   /SEASONAL_SCIENCE_REFUSED/);
 }
});
