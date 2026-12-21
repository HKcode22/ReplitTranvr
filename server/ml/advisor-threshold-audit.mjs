// Aggregate-only retrospective / validation diagnostic for the EXISTING manual advisor thresholds.
// NOT a new model, auto-threshold optimizer, live activation, or partner intervention approval.
import {levelOf, THRESHOLDS} from '../live/alerts.mjs';
const targets=['cancel','material','dot'];
const validProbability=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1;
const ratio=(n,d)=>d?n/d:null;
const dateOk=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&
  Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const counts=(items,pick,target)=>{
 let tp=0,fp=0,fn=0,tn=0,unknownOutcomeSelected=0,unknownOutcomeNotSelected=0;
 for(const r of items){
  const selected=pick(r.level),y=r.outcomes[target];
  if(y===null){if(selected)unknownOutcomeSelected++;else unknownOutcomeNotSelected++;continue;}
  if(selected){if(y===1)tp++;else fp++;}
  else if(y===1)fn++;else tn++;
 }
 return {truePositive:tp,falsePositive:fp,falseNegative:fn,trueNegative:tn,
   unknownOutcomeSelected,unknownOutcomeNotSelected,
   precisionOnKnown:ratio(tp,tp+fp),recallOnKnown:ratio(tp,tp+fn),
   falseAlarmFractionOfKnownReviews:ratio(fp,tp+fp),
   observedEventPrevalence:ratio(tp+fn,tp+fp+fn+tn),
   interpretation:'Retrospective classification counts; no causal value, statistical confidence interval or waiver validation'};
};
function summarize(rows){
 const levels={act:0,watch:0,normal:0,unscored:0};
 let missingOrInvalidScore=0;
 for(const r of rows){levels[r.level]++;if(r.invalidScore)missingOrInvalidScore++;}
 const targetsReport=Object.fromEntries(targets.map(k=>[k,{
  actOnly:counts(rows,l=>l==='act',k),
  advisorReviewActOrWatch:counts(rows,l=>l==='act'||l==='watch',k)
 }]));
 return {scheduledHorizonRows:rows.length,levels,
  advisorReviewsActOrWatch:levels.act+levels.watch,
  reviewFractionOfAllScheduled:ratio(levels.act+levels.watch,rows.length),
  unscoredFraction:ratio(levels.unscored,rows.length),
  invalidOrMissingProbabilityRows:missingOrInvalidScore,
  outcomes:targetsReport};
}
/** Rows must come from a genuinely held-out or training-independent, privately stored labeled evaluation.
 * Schema: {identity,flightDate,horizonHours,score:{dot,cancel,material,abstain?},
 *          outcomes:{dot:0|1|null,cancel:0|1|null,material:0|1|null}}.
 * Never export identities: only aggregate counts are returned.
 */
export function auditAdvisorThresholds(rows,{thresholds=THRESHOLDS,cohort='validation'}={}){
 if(!Array.isArray(rows)||!rows.length||rows.length>400000)throw Error('Nonempty bounded labeled scheduled cohort required');
 if(!['validation','historical-test','prospective'].includes(cohort))throw Error('Recognized evidence cohort required');
 for(const tier of ['act','watch'])for(const k of targets)if(!validProbability(thresholds?.[tier]?.[k]))
  throw Error('Complete bounded advisor thresholds required');
 for(const k of targets)if(thresholds.act[k]<thresholds.watch[k])
  throw Error('Act threshold must not be below watch threshold');
 const seen=new Set(),normalized=[],allFlightIds=new Set(),perHorizon=new Map();
 for(const r of rows){
  if(!r||typeof r.identity!=='string'||!r.identity||!dateOk(r.flightDate)||
      ![2,6,24].includes(r.horizonHours)||!r.outcomes||
      targets.some(k=>![0,1,null].includes(r.outcomes[k])))
   throw Error('Unique dated flight-horizon identity and independent tri-state outcome labels required');
  const identity=r.flightDate+'|'+r.identity+'|'+r.horizonHours;
  if(seen.has(identity))throw Error('Duplicate flight within same prediction horizon');
  seen.add(identity);allFlightIds.add(r.flightDate+'|'+r.identity);
  if(r.outcomes.cancel===1 && (r.outcomes.material===0||r.outcomes.dot===0))
   throw Error('Cancellation outcome contradicts inclusive disruption targets');
  const invalidScore=!r.score||targets.some(k=>!validProbability(r.score[k]));
  const level=levelOf(r.score,thresholds);
  if(level!=='unscored'&&invalidScore)throw Error('Invalid score cannot produce Normal');
  const x={level,invalidScore,outcomes:r.outcomes};
  normalized.push(x);const group=perHorizon.get(r.horizonHours)||[];
  group.push(x);perHorizon.set(r.horizonHours,group);
 }
 return {schema:'travnr-pilot-manual-advisor-threshold-validation-audit-v1',
  evidenceCohort:cohort,originalDistinctFlightDateIdentities:allFlightIds.size,
  scoredHorizonRows:rows.length,perFlightHorizonCopiesNotIndependentFlights:true,
  thresholds:{act:{...thresholds.act},watch:{...thresholds.watch}},
  overall:summarize(normalized),
  byHorizon:Object.fromEntries([...perHorizon.entries()].sort((a,b)=>a[0]-b[0]).map(([h,g])=>[h,summarize(g)])),
  thresholdsAreHandChosenNotValidatedByThisReport:true,
  noThresholdOptimizationOnHeldoutOutcomes:true,
  noIncumbentVendorComparison:true,noMoneyOrPreventedFlightClaims:true,
  customerReady:false,authorizationForLiveEmailBookingOrPaidProviders:false};
}
