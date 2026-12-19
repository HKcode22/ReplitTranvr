// Real model and two train-only references on the IDENTICAL labeled development
// flights, broken down by scheduled service month. Not a future-outcome test,
// model selection procedure, policy threshold or proof of airline as-of data.
const bounds=p=>typeof p==='number'&&Number.isFinite(p)&&p>=0&&p<=1;
const civilDay=s=>{
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const t=new Date(s+'T00:00:00Z');
 return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===s;
};
function losses(p,y){
 return {brier:(p-y)**2,logLoss:-(y*Math.log(Math.max(p,1e-12))+
  (1-y)*Math.log(Math.max(1-p,1e-12)))};
}
function summarize(group,minimumMonthRows){
 const sums={candidate:{brier:0,logLoss:0},trainConstant:{brier:0,logLoss:0},
  trainSmoothedRate:{brier:0,logLoss:0}};
 let positives=0;
 for(const row of group){
  positives+=row.label;
  for(const [name,p] of [['candidate',row.candidateScore],['trainConstant',row.constant],
    ['trainSmoothedRate',row.smoothed]]){
   const l=losses(p,row.label);
   sums[name].brier+=l.brier;sums[name].logLoss+=l.logLoss;
  }
 }
 const rows=group.length;
 const metrics=Object.fromEntries(Object.entries(sums).map(([name,v])=>[
  name,{brier:v.brier/rows,logLoss:v.logLoss/rows}
 ]));
 const constantLift=metrics.trainConstant.brier-metrics.candidate.brier;
 const smoothedLift=metrics.trainSmoothedRate.brier-metrics.candidate.brier;
 return {rows,positives,prevalence:positives/rows,
  supportStatus:rows>=minimumMonthRows?'DESCRIPTIVE_MONTH':'LOW_SUPPORT_DESCRIPTIVE_ONLY',
  ...metrics,brierLiftVersusTrainConstant:constantLift,
  brierLiftVersusTrainSmoothedRate:smoothedLift,
  candidateBeatsConstant:constantLift>0,candidateBeatsSmoothedRate:smoothedLift>0};
}
export function matchedMonthlyDevelopmentBaselines(rows,{minimumMonthRows=25}={}){
 if(!Array.isArray(rows)||!rows.length||rows.length>400000||
    !Number.isSafeInteger(minimumMonthRows)||minimumMonthRows<2||minimumMonthRows>10000)
  throw Error('Bounded matched development population and support requirement needed');
 const groups=new Map(),seen=new Set();
 for(const row of rows){
  if(!row||!civilDay(row.flightDate)||(row.label!==0&&row.label!==1)||
     typeof row.identity!=='string'||!row.identity||seen.has(row.identity)||
     !bounds(row.candidateScore)||!bounds(row.constant)||!bounds(row.smoothed))
   throw Error('Matched development month requires unique flight identity, observed binary outcome and bounded same-row scores');
  seen.add(row.identity);
  const month=row.flightDate.slice(0,7);
  const g=groups.get(month)||[];g.push(row);groups.set(month,g);
 }
 const months=[...groups.entries()].sort(([a],[b])=>a.localeCompare(b))
   .map(([month,rows])=>({month,...summarize(rows,minimumMonthRows)}));
 const supported=months.filter(m=>m.supportStatus==='DESCRIPTIVE_MONTH');
 return {schema:'travnr-pilot-matched-month-development-v1',
  status:'HISTORICAL_DEVELOPMENT_ONLY_NO_TEST_OR_PROMOTION',
  cohortRows:rows.length,uniqueFlightIdentities:seen.size,minimumMonthRows,
  months,
  supportedMonths:supported.length,lowSupportMonths:months.length-supported.length,
  monthsBeatingTrainConstant:supported.filter(x=>x.candidateBeatsConstant).length,
  monthsBeatingTrainSmoothedRate:supported.filter(x=>x.candidateBeatsSmoothedRate).length,
  comparison:'Same eligible rows for each family, train-only prevalence and carrier-route-smoothed references; no month selection or tuning',
  note:'Month-level gains may reverse or be unstable; no prospective/as-of/customer use; historical released results must be separately rerun.',
  customerReady:false,holdoutEvaluated:false,promotionAllowed:false};
}
