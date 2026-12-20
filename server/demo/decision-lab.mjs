// Pure, anonymous decision-policy lab. All cases and values are synthetic.
// Never treat estimated loss as a real fare, actual savings or approved action.
export const CASES=Object.freeze([
 {id:'A',description:'Flexible nonstop, small consequence',probability:.62,impact:20,windowMinutes:180,reviewCost:8,constraints:'UNKNOWN'},
 {id:'B',description:'Time-sensitive connection, high consequence',probability:.31,impact:240,windowMinutes:35,reviewCost:8,constraints:'UNKNOWN'},
 {id:'C',description:'Material risk but action window has closed',probability:.82,impact:180,windowMinutes:0,reviewCost:8,constraints:'UNKNOWN'},
 {id:'D',description:'Moderate risk, policy prohibits proposed change',probability:.44,impact:150,windowMinutes:60,reviewCost:8,constraints:'PROHIBITED'},
 {id:'E',description:'Important itinerary, missing risk evidence',probability:null,impact:200,windowMinutes:45,reviewCost:8,constraints:'UNKNOWN'}
]);
// Every disposition must identify the next human step, including cases that
// leave the preventive queue. This does not authorize an action.
const NEXT=Object.freeze({
 MISSING_RISK_EVIDENCE:['VERIFY_EVIDENCE','Check current status and itinerary; retain in normal monitoring. No risk estimate.'],
 NO_PREVENTIVE_WINDOW:['RECOVERY_REVIEW','Check actual status and connection or arrival impact; use existing recovery workflow.'],
 PROPOSED_ACTION_BLOCKED:['VERIFY_OTHER_OPTIONS','Do not use the blocked option; verify whether another policy-compliant option exists.'],
 LOW_ESTIMATED_REVIEW_VALUE:['MONITOR','Retain normal monitoring; reassess if status, itinerary impact or action window changes.'],
 ILLUSTRATIVE_REVIEW_CANDIDATE:['REVIEW_NOW','Verify status, connection or arrival deadline, availability, ticket rules, fare difference, waiver and policy before deciding.']
});
export function rankReviewCases(cases,budget=2){
 if(!Array.isArray(cases)||cases.length>50||!Number.isInteger(budget)||budget<0||budget>cases.length)throw Error('Invalid review budget');
 const ids=new Set();
 const rows=cases.map(c=>{
  if(typeof c.id!=='string'||ids.has(c.id))throw Error('Duplicate case ID');ids.add(c.id);
  if(![c.impact,c.windowMinutes,c.reviewCost].every(x=>Number.isFinite(x)&&x>=0)||
    !(c.probability===null||Number.isFinite(c.probability)&&c.probability>=0&&c.probability<=1)||
    !['UNKNOWN','PROHIBITED'].includes(c.constraints))throw Error('Invalid illustrative case');
  // Fixed assumptions: review could address at most half of the modeled loss.
  // No estimated effect from real data. Costs/impact are abstract units.
  const estimatedReviewValue=c.probability===null?null:c.probability*c.impact*.5-c.reviewCost;
  const reason=c.probability===null?'MISSING_RISK_EVIDENCE':c.windowMinutes===0?'NO_PREVENTIVE_WINDOW':c.constraints==='PROHIBITED'?'PROPOSED_ACTION_BLOCKED':estimatedReviewValue<=0?'LOW_ESTIMATED_REVIEW_VALUE':'ILLUSTRATIVE_REVIEW_CANDIDATE';
  return {...c,estimatedReviewValue,reason,eligible:reason==='ILLUSTRATIVE_REVIEW_CANDIDATE',selected:false,actionAuthorized:false};
 });
 // Separate review eligibility from ordering. Earlier closing window breaks ties;
 // no new action approval from a score or a claimed waiver.
 const chosen=rows.filter(c=>c.eligible).sort((a,b)=>b.estimatedReviewValue-a.estimatedReviewValue||a.windowMinutes-b.windowMinutes||a.id.localeCompare(b.id)).slice(0,budget);
 const selected=new Set(chosen.map(c=>c.id));
 const riskOnly=rows.filter(c=>c.probability!==null).sort((a,b)=>b.probability-a.probability||a.id.localeCompare(b.id)).slice(0,budget).map(c=>c.id);
 const dispositions=rows.map(c=>{
  const selectedForReview=selected.has(c.id);
  const [nextStep,nextCheck]=c.eligible&&!selectedForReview?
   ['WAIT_REVIEW_CAPACITY','Retain in the existing monitoring queue; reassess when a slot opens.']:
   NEXT[c.reason];
  return {...c,selected:selectedForReview,nextStep,nextCheck,
   existingMonitoringContinues:true,actionAuthorized:false};
 });
 return {mode:'SYNTHETIC_DECISION_POLICY_EXAMPLE',budget,riskOnly,reviewQueue:chosen.map(c=>c.id),
  cases:dispositions,existingMonitoringReplaced:false,customerReady:false,
  comparisonScope:'ILLUSTRATIVE_RISK_ONLY_BASELINE_NOT_AN_INCUMBENT_PRODUCT_BENCHMARK',
  assumptions:'Invented probabilities, abstract impact and review cost, assumed 50% avoidable impact. No real forecasts, fares, eligibility, savings or actions.',
  actionAuthorized:false};
}
