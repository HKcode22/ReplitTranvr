import test from 'node:test';
import assert from 'node:assert/strict';
import {auditCancellationResearch as audit} from '../server/ml/cancellation-research-audit.mjs';
const h='a'.repeat(64);
const m=(b,n=1000,e=20)=>({rows:n,positives:e,prevalence:e/n,brier:b,logLoss:.12,
 rocAuc:.7,averagePrecision:.08,ece:.02,reliabilityBins:[{rows:n,predicted:.02,observed:e/n}]});
const wm=(b,n=1000,e=200)=>({...m(b,n,e),logLoss:.4,averagePrecision:.3});
const pp=(d)=>({status:'PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE',
 noPromotion:true,notProspective:true,dateBlocks:30,replicates:320,
 interval95:[d-.003,d+.003],catboostMinusNodeBrierPoint:d});
const fields=['carrier','origin','dest','route','month','dow','hour','hourbin','distancebin'];
const candidate=(b,w=1)=>({modelSha256:h,columns:fields,fitSeconds:1.5,fitPositiveWeight:w,
 calibrationIntercept:.1,calibrationParameters:{method:'BOUNDED_POSITIVE_SLOPE_LOGISTIC',
  developmentLabelsUsed:false,rows:500,positives:30},
 raw:m(b+.001),interceptOnly:m(b+.0003),slopeAndIntercept:m(b)});
function sample(){
 const v={static:candidate(.018),combined:candidate(.017),combined_weighted:candidate(.0185,5)};
 const weather={constant:{metrics:wm(.16)},static:{metrics:wm(.15),columns:fields,fitSeconds:1.1,modelSha256:h},
  weather_proxy:{metrics:wm(.14),columns:fields,fitSeconds:1.1,modelSha256:h}};
 const report={status:'HISTORICAL_PRE_CUTOFF_OBSERVATION_PROXY_ONLY',receiptVerified:false,
  holdoutEvaluated:false,customerReady:false,promotionAllowed:false,
  source:[{sha256:h,bytes:800}],knownRows:{comparison:1000},
  cohort:{holdoutExported:false,receiptVerified:false,codeSha:'b'.repeat(40),variant:'seasonal_trends'},
  comparison:weather,pairedWeatherMinusStatic:pp(-.01),
  byComparisonMonth:Object.fromEntries(['2026-04','2026-05','2026-06'].map((month,i)=>{
   const n=i===2?334:333,e=i===2?68:66;
   return [month,Object.fromEntries(Object.entries(weather).map(([k,x])=>[k,wm(x.metrics.brier,n,e)]))];
  })),
  cancellationStudy:{customerReady:false,knownRows:{train:600,calibration:500,comparison:1000},
   positives:{train:45,calibration:30,comparison:20},
   unknownRows:{train:0,calibration:0,comparison:0},variants:v,
   trainConstant:m(.019),
   pairedCombinedMinusStatic:pp(-.001),pairedWeightedMinusCombined:pp(.0015)},
  dailyReview:{status:'RETROSPECTIVE_MATERIAL_EVENT_PROXY_NOT_ADVISOR_UTILITY',days:30,
   same_population:true,rates:{}}
 };
 const rates=(names,e,status)=>({status,days:30,same_population:true,
  rates:Object.fromEntries([.05,.1,.2].map(rate=>{
   const reviews=Math.round(1000*rate),captured=Math.min(e,Math.round(rate*e));
   return [String(rate),{reviews,eligible_rows:1000,material_outcomes:e,
    rankers:Object.fromEntries(names.map(name=>[name,{captured,missed:e-captured,
      false_reviews:reviews-captured,precision:captured/reviews,recall:captured/e}]))}];
  }))});
 report.dailyReview=rates(['constant','static','weather_proxy'],200,'RETROSPECTIVE_MATERIAL_EVENT_PROXY_NOT_ADVISOR_UTILITY');
 report.cancellationStudy.dailyReview=rates(['train_constant','static','combined','combined_weighted'],20,'RETROSPECTIVE_CANCELLATION_RANKING_NOT_ADVISOR_UTILITY');
 return report;
}
test('independent seven-model report detects cancellation gains but blocks release',()=>{
 const x=audit(sample());
 assert.equal(x.cancellation.rows,1000);
 assert.equal(x.customerReady,false);
 assert.equal(x.unweightedCombinedBeatsOwnConstant,true);
 assert.equal(x.weightingImprovesSlopeBrier,false);
});
test('changed labels, rankers and fitted calibration leak fail closed',()=>{
 const x=sample();x.cancellationStudy.variants.combined.slopeAndIntercept.positives=19;
 assert.throws(()=>audit(x),/matched rows/);
 const y=sample();y.cancellationStudy.variants.combined.calibrationParameters.developmentLabelsUsed=true;
 assert.throws(()=>audit(y),/calibration evidence/);
 const z=sample();z.cancellationStudy.dailyReview.rates['0.1'].rankers.combined.captured=100;
 assert.throws(()=>audit(z),/review accounting/);
});
