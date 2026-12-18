// Pure, anonymous decision-policy lab. All cases and values are synthetic.
// Never treat estimated loss as a real fare, actual savings or approved action.
export const CASES=Object.freeze([
 {id:'A',description:'Flexible nonstop, small consequence',probability:.62,impact:20,windowMinutes:180,reviewCost:8,constraints:'UNKNOWN'},
 {id:'B',description:'Time-sensitive connection, high consequence',probability:.31,impact:240,windowMinutes:35,reviewCost:8,constraints:'UNKNOWN'},
 {id:'C',description:'Material risk but action window has closed',probability:.82,impact:180,windowMinutes:0,reviewCost:8,constraints:'UNKNOWN'},
 {id:'D',description:'Moderate risk, policy prohibits proposed change',probability:.44,impact:150,windowMinutes:60,reviewCost:8,constraints:'PROHIBITED'},
 {id:'E',description:'Important itinerary, missing risk evidence',probability:null,impact:200,windowMinutes:45,reviewCost:8,constraints:'UNKNOWN'}
]);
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
 return {mode:'SYNTHETIC_DECISION_POLICY_EXAMPLE',budget,riskOnly,reviewQueue:chosen.map(c=>c.id),cases:rows.map(c=>({...c,selected:selected.has(c.id)})),
  assumptions:'Invented probabilities, abstract impact and review cost, assumed 50% avoidable impact. No real forecasts, fares, eligibility, savings or actions.',
  actionAuthorized:false};
}
