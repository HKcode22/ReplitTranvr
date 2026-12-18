// Single common assessment for CLI and local-only advisor demonstration.
import { MODEL_SCHEMA,normalizeFlight,probability,indexes } from './model.mjs';

export function assessFlight(model,flight) {
  if (model?.schema !== MODEL_SCHEMA || model?.dimensions !== 8192 || model?.weights?.length !== 8192)
    throw new Error('Incompatible pilot model');
  const r=normalizeFlight(flight);
  if(!r)throw new Error('Missing or invalid predeparture scheduled flight fields');
  const applicability=[];
  if(model.support&&model.minimumSupport){
    for(const key of ['carrier','origin','dest','route']){
      const tok=r.tokens.find(t=>t.startsWith(key+':'));
      const item=tok?tok.slice(key.length+1):'';
      const count=model.support?.[key]?.[item]??0;
      if(count<(model.minimumSupport[key]??1))
        applicability.push({dimension:key,support:count,required:model.minimumSupport[key]});
    }
  }
  const inDomain=applicability.length===0;
  const p=inDomain?probability(model.weights,r.tokens):null;
  // Waiver eligibility is never established by a local checkbox or a client assertion.
  const original=String(flight.Reporting_Airline || flight.OperatingCarrier || '').toUpperCase();
  const replacement=String(flight.proposedCarrier || original).toUpperCase();
  const crossAirline=original!==replacement;
  return {
    schema:MODEL_SCHEMA,flightDate:r.flightDate,
    riskProbability:p===null?null:Math.round(p*10000)/10000,
    riskBand:p===null?'NO_ESTIMATE_OUT_OF_DOMAIN':p>=0.55?'RESEARCH_HIGH':p>=0.35?'RESEARCH_ELEVATED':'RESEARCH_LOWER',
    applicability:model.support?{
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
