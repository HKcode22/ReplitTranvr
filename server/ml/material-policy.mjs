// Matched historical policy diagnostics. No tuning on development, no customer
// alerts, no inference that an advisor can prevent a disruption.
import {parseFrozenScheduleTokens} from './schedule-tokens.mjs';
import {probability} from './model.mjs';
import {scheduleRatePrediction} from './rate-baseline.mjs';
export const THRESHOLDS=Object.freeze([.05,.10,.20,.30]);
const div=(a,b)=>b?a/b:null;
const bounded=p=>typeof p==='number'&&Number.isFinite(p)&&p>=0&&p<=1;
function validDay(s){const d=new Date(s+'T00:00:00Z');return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s}
export function auditMaterialPolicy(rows,{weights,rateModel,support,minimumSupport,featureVariant='BASELINE_9',shrinkage=null}={}){
 if(!Array.isArray(rows)||!rows.length||rows.length>400000||
    !Array.isArray(weights)||weights.length!==8192||weights.some(x=>!Number.isFinite(x)))
  throw Error('Bounded material policy cohort and fitted model required');
 const keys=['carrier','origin','dest','route'];
 for(const k of keys)if(!support?.[k]||!Number.isSafeInteger(minimumSupport?.[k])||minimumSupport[k]<1)
  throw Error('Material support required');
 if(shrinkage!==null&&(!bounded(shrinkage.prior)||!bounded(shrinkage.alpha)))
  throw Error('Invalid frozen calibration');
 const seen=new Set(),prepared=[],coverage={DIRECT_MATERIAL:0,CARRIER_ROUTE_REFERENCE:0,CARRIER_REFERENCE:0,ABSTAIN:0};
 for(const r of rows){
  if(!r||!validDay(r.flightDate)||typeof r.identity!=='string'||!r.identity||seen.has(r.identity)||
     ![0,1,null].includes(r.label))throw Error('Unique scheduled row and tri-state outcome required');
  seen.add(r.identity);
  const f=parseFrozenScheduleTokens(r.tokens),n={};
  for(const k of keys){
   n[k]=Object.hasOwn(support[k],f[k])?support[k][f[k]]:0;
   if(!Number.isSafeInteger(n[k])||n[k]<0)throw Error('Invalid frozen support');
  }
  const direct=keys.every(k=>n[k]>=minimumSupport[k]);
  let level='ABSTAIN',p=null,raw=null,reference=null;
  if(direct){
   raw=probability(weights,r.tokens,{featureVariant});p=shrinkage?
    shrinkage.prior+shrinkage.alpha*(raw-shrinkage.prior):raw;level='DIRECT_MATERIAL';
   reference=scheduleRatePrediction(rateModel,r.tokens).score;
  }else if(n.carrier>=minimumSupport.carrier){
   // This is a separately identified training-only reference, not a learned
   // direct-head score, and does not alter six-family scorer eligibility.
   const pred=scheduleRatePrediction(rateModel,r.tokens);
   if(pred.level!=='GLOBAL_TRAIN_PREVALENCE'){
    p=pred.score;reference=p;level=pred.level==='CARRIER_ROUTE_TRAIN_SUPPORT'?'CARRIER_ROUTE_REFERENCE':'CARRIER_REFERENCE';
   }
  }
  if(p!==null&&!bounded(p)||raw!==null&&!bounded(raw)||reference!==null&&!bounded(reference))
   throw Error('Invalid material risk');
  coverage[level]++;
  prepared.push({label:r.label,level,p,raw,reference});
 }
 const total=prepared.length,knownEvents=prepared.filter(r=>r.label===1).length,
  unknown=prepared.filter(r=>r.label===null).length;
 const perLevel=Object.fromEntries(Object.keys(coverage).map(k=>{
  const sub=prepared.filter(r=>r.level===k),known=sub.filter(r=>r.label!==null&&r.p!==null);
  return [k,{scheduled:sub.length,knownOutcomes:sub.filter(r=>r.label!==null).length,
   observedEvents:sub.filter(r=>r.label===1).length,unknownOutcomes:sub.filter(r=>r.label===null).length,
   brier:known.length?known.reduce((s,r)=>s+(r.p-r.label)**2,0)/known.length:null}];
 }));
 function evaluate(threshold,choose){
  let reviews=0,tp=0,fp=0,unknownReviews=0;
  for(const r of prepared)if(choose(r,threshold)){
   reviews++;if(r.label===1)tp++;else if(r.label===0)fp++;else unknownReviews++;
  }
  const w=threshold/(1-threshold);
  // Classical decision-curve net benefit in equivalent true-positive units.
  // Identification bounds vary unknown reviewed labels only. Not a dollar ROI.
  return {reviews,reviewFraction:reviews/total,truePositive:tp,knownFalsePositive:fp,
   unknownReviewed:unknownReviews,knownMissed:knownEvents-tp,
   precisionAmongKnownReviews:div(tp,tp+fp),recallOfKnownEvents:div(tp,knownEvents),
   netBenefitPer100Bounds:{lower:100*(tp-w*(fp+unknownReviews))/total,
    upper:100*(tp+unknownReviews-w*fp)/total}};
 }
 return {schema:'travnr-pilot-material-policy-sensitivity-v1',
  status:'HISTORICAL_HYPOTHETICAL_DECISION_CURVE_NOT_CUSTOMER_UTILITY',
  allScheduled:total,knownMaterialEvents:knownEvents,unknownOutcomes:unknown,
  coverage,coverageFraction:(total-coverage.ABSTAIN)/total,perLevel,
  thresholds:THRESHOLDS.map(t=>({threshold:t,falsePositiveWeight:t/(1-t),
   directOnlyRaw:evaluate(t,r=>r.raw!==null&&r.raw>=t),
   directOnlyFrozen:evaluate(t,r=>r.level==='DIRECT_MATERIAL'&&r.p>=t),
   hybridReferenceFallback:evaluate(t,r=>r.p!==null&&r.p>=t),
   matchedReference:evaluate(t,r=>r.reference!==null&&r.reference>=t),
   reviewNone:evaluate(t,()=>false),reviewAll:evaluate(t,()=>true)})),
  frozenGridNotSelectedOnDevelopment:true,unscoredNeverLowRisk:true,
  allSixSupportPolicyUnchanged:true,referenceFallbackIsNotLearnedDirectHead:true,
  holdoutEvaluated:false,customerReady:false,promotionAllowed:false,
  caveat:'Hypothetical threshold preferences, not real cost, prevented events, review capacity or customer authorization. All policies use identical scheduled denominator; unknown bounds are not confidence intervals.'};
}
