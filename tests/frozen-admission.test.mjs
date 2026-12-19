import test from 'node:test';
import assert from 'node:assert/strict';
import {auditFrozenResearch,FROZEN_HEADS} from '../server/ml/frozen-admission.mjs';
const hash=x=>String(x).repeat(64);
function sample(){
 const n=2000,e=200,p=.1,loss=.095,constant=.09,dates=['2024-05','2024-06'];
 const x={rows:n,positives:e,prevalence:p,brier:loss,logLoss:.35,rocAuc:.6,
  averagePrecision:.18,ece:.05,reliabilityBins:[{bin:0,rows:n,predicted:.08,observed:p}]};
 const baseline={...x,brier:constant};
 const original={status:'AUTHENTIC_BTS_SAME_COHORT_CATBOOST_DEVELOPMENT_ONLY',
  holdoutOutcomesEvaluated:false,modelServingChanged:false,
  independentTMinusQualified:false,customerReady:false,
  automaticPromotionAllowed:false,cohort:{train:100,calibration:100,comparison:100,sealed:31},
  sourceSha256:Array.from({length:4},(_,i)=>({sha256:hash(i+1)})),
  sixFamilies:Object.fromEntries(FROZEN_HEADS.map((head,i)=>[head,{
   modelSha256:hash('a'),trainRows:100,calibrationInterceptShift:.25,
   developmentRows:n,catboost:structuredClone(x)}]))};
 const reference={cohort:{holdout:{outcomes:'SEALED',rows:31},
   sourceSelectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES'},
   featureVariant:'BASELINE_9',
   targets:Object.fromEntries(FROZEN_HEADS.map(head=>[head,{
    trainedOn:100,trainPositives:10}]))};
 const transfer={status:'POST_MARCH_2024_HISTORICAL_TRANSFER_NO_PROMOTION',
  modelsRefitted:false,februaryRecalibrated:false,mayJuneFreshProjectWide:false,
  liveTMinusQualified:false,customerReady:false,automaticPromotionAllowed:false,
  aprilSealed:true,historicalFinalScheduleOnly:true,
  originalModelSourceSha256:structuredClone(original.sourceSha256),
  transferSourceSha256:dates.map((d,i)=>({
   filename:'bts_'+d.replace('-','_')+'.csv',sha256:hash(i+5)})),
  transferDates:'2024-05-01..2024-06-30',transferRows:n,
  sourceAudit:{selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',
   sourceOutcomeAudit:{protectedHoldoutOutcomesAudited:false,
   auditedThrough:'2024-06-30',byServiceMonth:Object.fromEntries(dates.map(d=>[d,{
    validScheduleIdentityRows:10000,knownCancellation:10000,unknownCancellation:0,
    rejectedExtremeDelayMinutes:0}]))}},
  sixFamilies:Object.fromEntries(FROZEN_HEADS.map(head=>[head,{
   frozenModelSha256:hash('a'),febInterceptUnchanged:.25,observedRows:n,events:e,
   mayJune:structuredClone(x),janOnlyConstant:structuredClone(baseline),
   brierGainVsTrainConstant:constant-loss,
   marchDevelopmentBrier:loss,mayJuneMinusMarchBrier:0,
   byMonth:Object.fromEntries(dates.map(d=>[d,{rows:n/2,positives:e/2,brier:loss}])),
   byCarrier:{AA:{rows:n,positives:e,brier:loss}},
   pairedDateBootstrapVsConstant:{notProspective:true,noPromotion:true,
    dateBlocks:61,replicates:320,interval95:[.001,.01],
    catboostMinusNodeBrierPoint:loss-constant}}])),
  materialReview:[.05,.10,.20].map((capacity,i)=>{
   const reviewed=[100,200,400][i],captured=[10,20,40][i];
   return {capacity,reviewed,captured,materialEvents:e,
    falseReviews:reviewed-captured,missedEvents:e-captured,
    precision:captured/reviewed,recall:captured/e,
    uniformDailyRandomExpected:reviewed*e/n};
  })};
 return {original,reference,transfer};
}
test('complete authentic historical evidence is verified but never promotes poor model',()=>{
 const {original,reference,transfer}=sample();
 const g=auditFrozenResearch(original,reference,transfer);
 assert.equal(g.status,'RESEARCH_EVIDENCE_VERIFIED_CUSTOMER_MODEL_REFUSED');
 assert.equal(g.customerReady,false);
 assert.equal(g.engineEvidenceAccepted,true);
 assert.equal(g.headsBeatingJanOnlyConstant.length,0);
 assert.equal(g.materialProbabilityLossFailsSimpleReference,true);
 assert.equal(g.materialDailyReview[1].missedEvents,180);
 assert.ok(g.eachHead.material_60.brierSkillVersusJanConstant<0);
 assert.ok(Math.abs(g.eachHead.material_60.calibrationInLarge+.02)<1e-10);
 assert.ok(g.materialDailyReview[1].observedCaptureToRandomExpectedRatio>0);
});
test('real evidence cannot be replaced by unsealed or uncalibrated research',()=>{
 for(const mutate of [
  ({original})=>original.customerReady=true,
  ({reference})=>reference.cohort.holdout.outcomes='UNSEALED',
  ({transfer})=>transfer.aprilSealed=false,
  ({transfer})=>transfer.mayJuneFreshProjectWide=true,
  ({transfer})=>transfer.modelsRefitted=true,
  ({transfer})=>transfer.sixFamilies.material_60.febInterceptUnchanged=0,
  ({transfer})=>transfer.sixFamilies.material_60.frozenModelSha256=hash('d'),
  ({transfer})=>transfer.sixFamilies.material_60.brierGainVsTrainConstant=100,
  ({transfer})=>transfer.sixFamilies.material_60.mayJune.brier=0.01,
  ({transfer})=>transfer.sixFamilies.material_60.marchDevelopmentBrier=.001,
  ({transfer})=>transfer.sixFamilies.material_60.mayJune.reliabilityBins[0].observed=.25,
  ({transfer})=>transfer.sixFamilies.material_60.byMonth['2024-05'].rows=901,
  ({transfer})=>transfer.materialReview[1].captured=100,
  ({transfer})=>transfer.sourceAudit.sourceOutcomeAudit.byServiceMonth['2024-04']={},
  ({transfer})=>transfer.transferSourceSha256[0].filename='bts_2024_04.csv'
 ]){
  const v=sample();mutate(v);
  assert.throws(()=>auditFrozenResearch(v.original,v.reference,v.transfer),
   /FROZEN_RESEARCH_ADMISSION_REFUSED/);
 }
});
test('verified model weight hash and simple training-only prevalence cannot be silently altered',()=>{
 const v=sample();const correct=Object.fromEntries(FROZEN_HEADS.map(h=>[h,hash('a')]));
 assert.equal(auditFrozenResearch(v.original,v.reference,v.transfer,
  {sha256ByHead:correct}).customerReady,false);
 correct.material_60=hash('f');
 assert.throws(()=>auditFrozenResearch(v.original,v.reference,v.transfer,
  {sha256ByHead:correct}),/SHA identity/);
 v.reference.targets.material_60.trainPositives=99;
 assert.throws(()=>auditFrozenResearch(v.original,v.reference,v.transfer),
  /constant Brier mismatch/);
});
