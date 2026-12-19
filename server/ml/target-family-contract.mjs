// Three flight-disruption outcome families. Research-only probability coherence contract.
// NO inference, training, calibration, booking decision, live source or customer approval.
export const LEVELS=Object.freeze([15,30,60,120]);
function probability(v,label){
 if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1)throw Error(label+' must be a probability in [0,1]');
 return v;
}
function minutes(v,label){
 if(typeof v!=='number'||!Number.isFinite(v)||v < -1440||v > 2880)
  throw Error(label+' is not a bounded finite operated departure delay');
 return v;
}
export function reconcileResearchTargets(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Expected three-family research record');
 const {cancelProbability,operatedDelayExceedance,operatedDelayQuantiles,directMaterialProbability}=input;
 // Explicit missing components: never impute a cancellation or operated risk as zero.
 if(cancelProbability==null||operatedDelayExceedance==null)
  return {status:'ABSTAIN_MISSING_REQUIRED_MODEL_FAMILY',composedMaterialProbability:null,
   noLiveWarning:true,customerReady:false};
 const c=probability(cancelProbability,'cancelProbability');
 if(!operatedDelayExceedance||typeof operatedDelayExceedance!=='object'||
    Array.isArray(operatedDelayExceedance))throw Error('Operated delay risk family missing');
 const thresholds=LEVELS.map(k=>probability(operatedDelayExceedance[String(k)],'operatedDelayExceedance.'+k));
 for(let i=1;i<thresholds.length;i++)if(thresholds[i]>thresholds[i-1]+1e-12)
  throw Error('Non-nested operated delay probabilities; research projection/calibration required');
 let quantiles=null;
 if(operatedDelayQuantiles!=null){
  if(typeof operatedDelayQuantiles!=='object'||Array.isArray(operatedDelayQuantiles))
   throw Error('Quantile family must be a keyed object');
  const q=[.1,.5,.9].map(k=>minutes(operatedDelayQuantiles[String(k)],'q'+k));
  if(q[0]>q[1]||q[1]>q[2])throw Error('Crossing operated delay quantiles');
  quantiles={q10:q[0],median:q[1],q90:q[2]};
 }
 // These are conditional on the flight operating: P(C or delay>=60) = P(C)+(1-P(C))*P(D>=60 | operated).
 const composed=c+(1-c)*thresholds[2];
 const direct=directMaterialProbability==null?null:probability(directMaterialProbability,'directMaterialProbability');
 return {status:'HISTORICAL_RESEARCH_COMPOSITION_ONLY',
  cancelProbability:c,conditionalDelay60Probability:thresholds[2],
  composedMaterialProbability:composed,
  directMaterialProbability:direct,
  // Negative values are possible because these are independently trained models.
  // Exposing disagreement is honest; silently replacing either prediction is not.
  directMinusComposed:direct===null?null:direct-composed,
  directBelowCancellation:direct===null?null:direct+1e-12<c,
  operatedDelayQuantiles:quantiles,
  label:'Cancellation OR reported operated gate departure >=60 minutes late',
  modelComparisonOnly:true,asOfTMinusQualified:false,
  noLiveWarning:true,customerReady:false};
}
