import test from 'node:test';
import assert from 'node:assert/strict';
import {auditWeatherResearchReport as audit} from '../server/ml/research-result-audit.mjs';
const h='a'.repeat(64);
const metric=(brier,ap=.3)=>({rows:1000,positives:200,prevalence:.2,brier,logLoss:.4,
 rocAuc:.7,averagePrecision:ap,ece:.02,reliabilityBins:[{rows:1000,predicted:.21,observed:.2}]});
const model=(brier,ap)=>({metrics:metric(brier,ap),modelSha256:h,fitSeconds:1.5,
 columns:['carrier','origin','dest','route','month','dow','hour','hourbin','distancebin']});
const paired=delta=>({status:'PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE',
 noPromotion:true,notProspective:true,dateBlocks:30,replicates:320,
 interval95:[delta-.005,delta+.005],catboostMinusNodeBrierPoint:delta});
const sample=()=>({status:'HISTORICAL_PRE_CUTOFF_OBSERVATION_PROXY_ONLY',
 receiptVerified:false,holdoutEvaluated:false,customerReady:false,promotionAllowed:false,
 cohort:{holdoutExported:false,receiptVerified:false,codeSha:'b'.repeat(40)},
 source:[{sha256:h,bytes:800}],knownRows:{comparison:1000},
 comparison:{constant:{metrics:metric(.16,.2)},static:model(.15,.27),weather_proxy:model(.14,.31)},
 pairedWeatherMinusStatic:paired(-.01),
 dailyReview:{status:'RETROSPECTIVE_MATERIAL_EVENT_PROXY_NOT_ADVISOR_UTILITY',
  same_population:true,days:30,rates:Object.fromEntries([.05,.1,.2].map(rate=>{
   const reviews=Math.round(1000*rate),captured=Math.round(reviews*.2);
   return [String(rate),{eligible_rows:1000,material_outcomes:200,reviews,
    rankers:Object.fromEntries(['static','weather_proxy','constant'].map(name=>[name,
     {captured,missed:200-captured,false_reviews:reviews-captured,
      precision:captured/reviews,recall:captured/200}]))}];
  }))}});
test('verified matched research never becomes a live release',()=>{
 const x=audit(sample());
 assert.equal(x.developmentRows,1000);assert.equal(x.customerReady,false);
 assert.deepEqual(x.beatsOwnTrainConstant,['static','weather_proxy']);
 assert.ok(x.comparisons.weatherVsStatic.brierDelta<0);
});
test('fraudulent authority and mismatched rows fail closed',()=>{
 for(const key of ['receiptVerified','holdoutEvaluated','customerReady','promotionAllowed']){
  const r=sample();r[key]=true;assert.throws(()=>audit(r),new RegExp(key));
 }
 const a=sample();a.comparison.weather_proxy.metrics.rows=999;
 assert.throws(()=>audit(a),/matched rows/);
 const b=sample();b.comparison.weather_proxy.metrics.reliabilityBins[0].observed=.99;
 assert.throws(()=>audit(b),/calibration bins/);
});
test('paired uncertainty and reviewer accounting must reconcile',()=>{
 const a=sample();a.pairedWeatherMinusStatic.catboostMinusNodeBrierPoint=0;
 assert.throws(()=>audit(a),/Brier difference/);
 const b=sample();b.dailyReview.rates['0.1'].rankers.weather_proxy.captured=99;
 assert.throws(()=>audit(b),/inconsistent accounting/);
});
test('source, model and feature integrity enforced',()=>{
 const a=sample();a.source[0].sha256='invalid';assert.throws(()=>audit(a),/fingerprints/);
 const b=sample();b.comparison.static.modelSha256='invalid';
 assert.throws(()=>audit(b),/model SHA/);
});
