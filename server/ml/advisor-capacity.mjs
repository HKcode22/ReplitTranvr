// Policy-specific retrospective advisor research: fixed DAILY review capacity
// measured over ALL scheduled members, even when source outcomes are UNKNOWN.
// This prevents selecting only labeled flights or silently shrinking the
// review budget denominator to the half of flights a fitted head can score.
// Equal-capacity model and smoothed-rate comparators; never live alerting.
import {PREDECLARED_DAILY_BUDGETS} from './review-budget.mjs';
import {allSixTrainSupportEligibility} from './support-coverage.mjs';
import {probability} from './model.mjs';
import {scheduleRatePrediction} from './rate-baseline.mjs';
const date=/^\d{4}-\d{2}-\d{2}$/;
function validDate(s){
 if(typeof s!=='string'||!date.test(s))return false;
 const d=new Date(s+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;
}
// All unknown outcomes remain genuinely unknown. These extreme allocations
// are deterministic identification bounds, NOT bootstrap confidence intervals.
const ratio=(n,d)=>d>0?n/d:null;
const outcomeBounds=(reviewed,caught,unknown,knownEvents,unknownTotal)=>({
 totalMaterialEvents:{lower:knownEvents,upper:knownEvents+unknownTotal},
 eventCaptures:{lower:caught,upper:caught+unknown},
 missedMaterialEvents:{lower:knownEvents-caught,
  upper:knownEvents-caught+unknownTotal-unknown},
 precisionAcrossAllReviews:{lower:ratio(caught,reviewed),
  upper:ratio(caught+unknown,reviewed)},
 recallAcrossAllScheduled:{lower:ratio(caught,knownEvents+unknownTotal-unknown),
  upper:ratio(caught+unknown,knownEvents+unknown)},
 identificationOnly:true,notStatisticalConfidenceInterval:true
});
const metric=(reviewed,caught,unknown,allEvents,unknownTotal,randomExpected,
 randomExpectedUpper)=>({
 reviewed,eventsCaptured:caught,knownFalseReviews:reviewed-caught-unknown,
 unknownOutcomeReviews:unknown,knownMaterialEventsInFullCohort:allEvents,
 unknownOutcomesInFullCohort:unknownTotal,
 possibleTrueEventOutcomeBounds:outcomeBounds(reviewed,caught,unknown,allEvents,unknownTotal),
 uniformRandomEligibleExpectedCaptureBounds:{
  lower:randomExpected,upper:randomExpectedUpper},
 recallOfAllKnownMaterialEvents:allEvents?caught/allEvents:null,
 precisionAmongReviewedKnownOutcomes:reviewed>unknown?caught/(reviewed-unknown):null,
 missedKnownMaterialEvents:allEvents-caught,
 randomEligibleExpectation:randomExpected,
 excessCaptureVersusUniformEligible: caught-randomExpected,
 comparatorIsIncumbentStatusFeed:false,customerReady:false
});
export function auditSupportConstrainedAdvisorCapacity(rows,{
 weights,rateModel,globalSupport,supportByFamily,minimumSupport,
 familyNames,featureVariant='BASELINE_9'
}={}){
 if(!Array.isArray(rows)||!rows.length||rows.length>400000||
    !Array.isArray(weights)||weights.length!==8192||
    weights.some(x=>typeof x!=='number'||!Number.isFinite(x)))
  throw Error('Bounded schedule cohort and original fitted material weights required');
 const dates=new Map(),seen=new Set();
 let eligible=0,abstained=0,knownOutcomes=0,unknownOutcomes=0,
     observedEvents=0,unsupportedEvents=0;
 for(const row of rows){
  if(!row||typeof row.identity!=='string'||!row.identity||seen.has(row.identity)||
     !validDate(row.flightDate)||!Array.isArray(row.tokens)||
     (row.label!==0&&row.label!==1&&row.label!==null))
   throw Error('Unique scheduled flight identity, valid day and tri-state outcome needed');
  seen.add(row.identity);
  const eligibility=allSixTrainSupportEligibility(row.tokens,globalSupport,
   supportByFamily,minimumSupport,familyNames);
  const day=dates.get(row.flightDate)||[];
  const item={identity:row.identity,label:row.label,eligible:eligibility.eligible};
  if(eligibility.eligible){
   eligible++;
   item.model=probability(weights,row.tokens,{featureVariant});
   item.smoothed=scheduleRatePrediction(rateModel,row.tokens).score;
   if(!Number.isFinite(item.model)||!Number.isFinite(item.smoothed)||
      item.model<0||item.model>1||item.smoothed<0||item.smoothed>1)
    throw Error('Model/reference score not a bounded probability');
  }else{
   abstained++;
   if(row.label===1)unsupportedEvents++;
  }
  if(row.label===null)unknownOutcomes++;
  else{knownOutcomes++;observedEvents+=row.label;}
  day.push(item);dates.set(row.flightDate,day);
 }
 const ordered=[...dates.entries()].sort(([a],[b])=>a.localeCompare(b));
 const dailyBudget=PREDECLARED_DAILY_BUDGETS.map(fraction=>{
  let reviewerSlots=0,unfilledSlots=0,reviewed=0,
   modelCaptured=0,modelUnknown=0,rateCaptured=0,rateUnknown=0,
   uniformlyExpected=0,uniformlyExpectedUpper=0;
  for(const [,day] of ordered){
   const slots=Math.ceil(day.length*fraction),qualified=day.filter(x=>x.eligible);
   const k=Math.min(slots,qualified.length);
   reviewerSlots+=slots;unfilledSlots+=slots-k;reviewed+=k;
   const by=(field)=>[...qualified].sort((a,b)=>b[field]-a[field]||
     a.identity.localeCompare(b.identity)).slice(0,k);
   for(const x of by('model')){modelCaptured+=Number(x.label===1);
    modelUnknown+=Number(x.label===null);}
   for(const x of by('smoothed')){rateCaptured+=Number(x.label===1);
    rateUnknown+=Number(x.label===null);}
   if(qualified.length){
    const known=qualified.filter(x=>x.label===1).length;
    const unknown=qualified.filter(x=>x.label===null).length;
    uniformlyExpected+=k*known/qualified.length;
    uniformlyExpectedUpper+=k*(known+unknown)/qualified.length;
   }
  }
  return {budgetFraction:fraction,
   capacityScope:'ALL_SCHEDULED_FLIGHTS_PER_DAY_INCLUDING_UNKNOWN_LABELS',
   nominalReviewerSlots:reviewerSlots,reviewedPerCandidate:reviewed,
   unusedCapacityFromSupportAbstentions:unfilledSlots,
   actualReviewFractionOfAllScheduled:reviewed/rows.length,
   candidateSetIdentical:true,matchedDailyCapacity:true,
   model:metric(reviewed,modelCaptured,modelUnknown,observedEvents,
    unknownOutcomes,uniformlyExpected,uniformlyExpectedUpper),
   trainOnlySmoothedRate:metric(reviewed,rateCaptured,rateUnknown,observedEvents,
    unknownOutcomes,uniformlyExpected,uniformlyExpectedUpper),
   modelMinusSmoothedCaptured: modelCaptured-rateCaptured,
   comparison:'Fixed support-qualified pool and ALL-scheduled daily slots; uniform reference is analytical, NOT a customer status provider',
   promotionAllowed:false,customerReady:false};
 });
 return {schema:'travnr-pilot-support-constrained-review-capacity-v1',
  status:'HISTORICAL_DEVELOPMENT_ONLY_NOT_A_LIVE_ADVISOR_BENCHMARK',
  scheduledDevelopmentRows:rows.length,observedOutcomeRows:knownOutcomes,
  unknownOutcomeRows:unknownOutcomes,knownMaterialEvents:observedEvents,
  supportQualifiedScheduledRows:eligible,
  supportAbstainedScheduledRows:abstained,
  supportAbstainedKnownEvents:unsupportedEvents,
  supportQualifiedFraction:eligible/rows.length,
  byDailyCapacity:dailyBudget,allDailyCapacities:[...PREDECLARED_DAILY_BUDGETS],
  supportDeterminedFromFrozenTrainOnlyMaps:true,
  unknownNotAssumedOnTime:true,nonqualifiedNeverGivenLowRiskScore:true,
  missingOutcomeBoundsAreIdentificationNotConfidenceIntervals:true,
  noCustomerAlerts:true,holdoutEvaluated:false,customerReady:false,
  notes:'Event capture divides by ALL known outcomes, including out-of-training-support flights; source outcome missingness never becomes a negative. Historical BTS schedules are not issued T-minus snapshots.'};
}
