// Single common assessment for CLI and local-only advisor demonstration.
import { MODEL_SCHEMA,normalizeFlight,probability,indexes } from './model.mjs';

export function assessFlight(model,flight) {
  if (model?.schema !== MODEL_SCHEMA || model?.dimensions !== 8192 || model?.weights?.length !== 8192)
    throw new Error('Incompatible pilot model');
  const r=normalizeFlight(flight);
  if(!r)throw new Error('Missing or invalid predeparture scheduled flight fields');
  const applicability=[];
  const hasSupportPolicy=model.support!==undefined||model.minimumSupport!==undefined;
  if(hasSupportPolicy){
    if(!model.support||!model.minimumSupport||
       typeof model.support!=='object'||typeof model.minimumSupport!=='object')
      throw Error('Incomplete training support policy');
    for(const key of ['carrier','origin','dest','route']){
      if(!model.support[key]||typeof model.support[key]!=='object'||Array.isArray(model.support[key]))
        throw Error('Incomplete training support catalogue');
      const required=model.minimumSupport[key];
      if(!Number.isSafeInteger(required)||required<1)
        throw Error('Incomplete training support policy');
      const tok=r.tokens.find(t=>t.startsWith(key+':'));
      const item=tok?tok.slice(key.length+1):'';
      const count=model.support[key][item]??0;
      if(!Number.isSafeInteger(count)||count<0)
        throw Error('Invalid training support count');
      if(count<required)
        applicability.push({dimension:key,support:count,required});
    }
  }
  const inDomain=applicability.length===0;
  const p=inDomain?probability(model.weights,r.tokens):null;
  // Use the same normalized flight identity as the model scorer: free-text
  // case/whitespace must not invent a cross-airline ticket-change warning.
  const original=r.tokens.find(token=>token.startsWith('carrier:')).slice('carrier:'.length);
  const rawProposed=flight.proposedCarrier;
  const replacement=rawProposed==null||String(rawProposed).trim()===''?
    original:String(rawProposed).trim().toUpperCase();
  if(!/^[A-Z0-9]{2,3}$/.test(replacement))throw Error('Invalid proposed carrier');
  const crossAirline=original!==replacement;
  return {
    schema:MODEL_SCHEMA,flightDate:r.flightDate,
    riskProbability:p===null?null:Math.round(p*10000)/10000,
    riskBand:p===null?'NO_ESTIMATE_OUT_OF_DOMAIN':p>=0.55?'RESEARCH_HIGH':p>=0.35?'RESEARCH_ELEVATED':'RESEARCH_LOWER',
    applicability:hasSupportPolicy?{
      status:inDomain?'TRAINING_DOMAIN_SUPPORTED':'INSUFFICIENT_TRAINING_SUPPORT',
      unsupported:applicability
    }:{status:'LEGACY_MODEL_SUPPORT_NOT_RECORDED',unsupported:[]},
    explanation:{
      method:'Feature-hashed logistic regression; additive contributions on log-odds scale, not causal explanations.',
      intercept:model.weights[0],
      terms:r.tokens.map((token,i)=>({token,weightIndex:indexes([token])[1],logOddsWeight:model.weights[indexes([token])[1]]})),
      unavailable:['Live airline status','Archived forecast at requested issue time','Verified inbound aircraft assignment','Actual seat/fare inventory','Waiver and client policy verification'],
      liveForecast:false
    },
    // An exploratory threshold is not customer alert authorization.
    advisorReviewSuggested:false,
    researchReviewCandidate:p!==null&&p>=0.35,
    readiness:'EXPERIMENT_ONLY_NO_LIVE_ALERTS',
    alert:'Human advisor review only; no autonomous rebooking',
    limitations:'Historical US domestic static-schedule proxy; NOT live flight status, T-6h forecast or customer-calibrated risk',
    policy:{
      corporatePolicy:'CHECK_REQUIRED',
      airlineWaiver:'UNKNOWN_CHECK_AIRLINE',
      changeCost:'FARE_DIFFERENCE_OR_FEES_MAY_APPLY',
      crossAirline:crossAirline?'SEPARATE_TICKET_AND_POLICY_APPROVAL_REQUIRED':'SAME_CARRIER',
      bookingAction:'NO_AUTOMATIC_PURCHASE_OR_REISSUE'
    }
  };
}
