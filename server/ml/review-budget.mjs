// Development-only, same-calendar-day material-event review capacity benchmark.
// The uniform reference is an analytical EXPECTATION under random daily review,
// NOT a simulated incumbent, actual advisor intervention, or deployment policy.
// Reviewer capacities are predeclared, not selected by holdout outcomes.
export const PREDECLARED_DAILY_BUDGETS=Object.freeze([0.05,0.10,0.20]);
const DATE=/^\d{4}-\d{2}-\d{2}$/;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
function validDate(x){
 if(typeof x!=='string'||!DATE.test(x))return false;
 const d=new Date(x+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===x;
}
export function fixedDailyReviewBudgets(rows){
 if(!Array.isArray(rows)||rows.length===0)throw Error('Nonempty matched development rows required');
 const byDay=new Map(),identities=new Set();
 for(const r of rows){
  if(!r||typeof r.identity!=='string'||!r.identity||identities.has(r.identity)||
    !validDate(r.flightDate)||
    (r.label!==0&&r.label!==1)||!finite(r.score)||r.score<0||r.score>1)
   throw Error('Review benchmark requires unique observed identities, dates, binary labels and bounded scores');
  identities.add(r.identity);
  const list=byDay.get(r.flightDate)||[];list.push(r);byDay.set(r.flightDate,list);
 }
 const days=[...byDay.entries()].sort(([a],[b])=>a.localeCompare(b));
 return PREDECLARED_DAILY_BUDGETS.map(fraction=>{
  let reviewed=0,caught=0,events=0,rowsCount=0,randomExpected=0,randomVariance=0;
  let daysWithFullDailyReview=0;
  for(const [,members] of days){
   const n=members.length,k=Math.ceil(n*fraction);
   if(k===n)daysWithFullDailyReview++;
   const positives=members.reduce((sum,row)=>sum+row.label,0);
   const chosen=[...members].sort((a,b)=>b.score-a.score||a.identity.localeCompare(b.identity)).slice(0,k);
   reviewed+=k;rowsCount+=n;events+=positives;
   caught+=chosen.reduce((sum,row)=>sum+row.label,0);
   const p=positives/n;
   randomExpected+=k*p;
   if(n>1)randomVariance+=k*p*(1-p)*(n-k)/(n-1);
  }
  const falseFlags=reviewed-caught;
  return {
   budgetFraction:fraction,
   comparisonRows:rowsCount,calendarDays:days.length,materialEvents:events,reviewed,
   realizedReviewFraction:reviewed/rowsCount,
   ceilingExcessReviewsOverNominal:reviewed-rowsCount*fraction,
   daysWithFullDailyReview,
   eventCapture:caught,missed:events-caught,falseFlags,
   observedRecall:events?caught/events:null,
   precision:reviewed?caught/reviewed:null,
   uniformRandomExpectedCapture:randomExpected,
   uniformRandomExpectedRecall:events?randomExpected/events:null,
   excessCaptureOverRandomExpected:caught-randomExpected,
   captureLiftOverRandomExpected:randomExpected?caught/randomExpected:null,
   uniformRandomCaptureStdDev:Math.sqrt(randomVariance),
   rule:'Top ceil(fraction * eligible rows) PER BTS REPORTED FLIGHT/SERVICE DATE; stable identity tie-break; no tuning',
   comparison:'Uniform random daily review expected value, NOT actual competitor alerts or advisor outcomes',
   promotionAllowed:false
  };
 });
}
