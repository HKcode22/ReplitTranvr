// Two-hour versus six-hour research evaluation of separately captured,
// original-as-of candidate scores. NO inbound airline provider integration.
// Strict chronology and denominator checks are necessary, but input claims
// are NOT independent source/provider authentication and cannot trigger alerts.
const SHA=/^[a-f0-9]{64}$/;
const EXACT=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/;
const HORIZONS=Object.freeze([['T_MINUS_6',360],['T_MINUS_2',120]]);
const refuse=why=>{throw Error('PILOT_T2_EVALUATION_REFUSED: '+why)};
function clock(s){
 if(typeof s!=='string'||!EXACT.test(s))refuse('UTC timestamp syntax');
 const date=new Date(s);
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,19)!==s.slice(0,19))
  refuse('impossible UTC timestamp');
 return date.getTime();
}
function keys(x,required,label){
 if(!x||typeof x!=='object'||Array.isArray(x)||
    Object.keys(x).sort().join('|')!==required.slice().sort().join('|'))
  refuse(label+' unknown, missing or private fields');
}
const INPUT=['schema','scope','records'];
const RECORD=['legSha256','scheduleSha256','scheduledDepartureUtc','outcome',
 'T_MINUS_6','T_MINUS_2'];
const OUTCOME=['observed','knownAtUtc','sourceSha256'];
const SCORE=['issuedAtUtc','modelSha256','probability','sourceIssuedUtc',
 'sourceReceivedUtc','sourceDurableUtc','originalSourceSha256'];
const goodProb=p=>typeof p==='number'&&Number.isFinite(p)&&p>=0&&p<=1;
function item(record){
 keys(record,RECORD,'flight record');
 if(!SHA.test(record.legSha256)||!SHA.test(record.scheduleSha256))
  refuse('opaque hashed leg and schedule version needed');
 const departure=clock(record.scheduledDepartureUtc);
 keys(record.outcome,OUTCOME,'outcome');
 const label=record.outcome.observed;
 if(![0,1,null].includes(label)||!SHA.test(record.outcome.sourceSha256))
  refuse('expected binary material-outcome label, explicit missingness or source SHA');
 const outcomeAt=record.outcome.knownAtUtc===null?null:clock(record.outcome.knownAtUtc);
 if((label===null)!==(outcomeAt===null))refuse('unknown outcomes must have no known-at clock');
 const predictions={};
 for(const [name,lead] of HORIZONS){
  const p=record[name];
  if(p===null){predictions[name]=null;continue}
  keys(p,SCORE,name);
  if(!SHA.test(p.modelSha256)||!SHA.test(p.originalSourceSha256)||!goodProb(p.probability))
   refuse('immutable model, source and valid risk required '+name);
  const issued=clock(p.issuedAtUtc),sourceIssued=clock(p.sourceIssuedUtc),
   received=clock(p.sourceReceivedUtc),durable=clock(p.sourceDurableUtc);
  if(!(sourceIssued<=received&&received<=durable&&durable<=issued))
   refuse('later-than-issue or backwards source receipt '+name);
  const observedLead=(departure-issued)/60000;
  if(!(observedLead>0&&Math.abs(observedLead-lead)<=15))
   refuse('out-of-window or postdeparture issue '+name);
  if(outcomeAt!==null&&outcomeAt<=issued)
   refuse('outcome available before issue (leakage or already-disrupted status)');
  predictions[name]={issued,score:p.probability,modelSha256:p.modelSha256};
 }
 if(predictions.T_MINUS_6&&predictions.T_MINUS_2&&
  predictions.T_MINUS_6.issued>=predictions.T_MINUS_2.issued)
  refuse('6-hour prediction must precede 2-hour prediction');
 if(outcomeAt!==null&&outcomeAt<departure-24*3600000)
  refuse('outcome recorded implausibly early');
 return {identity:record.legSha256,label,day:new Date(departure).toISOString().slice(0,10),predictions};
}
function stats(labels,scores){
 const n=labels.length,positives=labels.reduce((s,y)=>s+y,0);
 if(!n||!positives||positives===n)return null;
 const eps=1e-9;
 const brier=scores.reduce((s,p,i)=>s+(p-labels[i])**2,0)/n;
 const logLoss=scores.reduce((s,p,i)=>s-labels[i]*Math.log(Math.max(eps,p))-
  (1-labels[i])*Math.log(Math.max(eps,1-p)),0)/n;
 const sorted=scores.map((p,i)=>({p,y:labels[i],i})).sort((a,b)=>b.p-a.p||a.i-b.i);
 let tp=0,fp=0,ap=0,aucWins=0;
 // Handle score ties as a whole block for legitimate average precision and AUC.
 for(let i=0;i<sorted.length;){
  let j=i;
  while(j<sorted.length&&sorted[j].p===sorted[i].p)j++;
  const add=sorted.slice(i,j).reduce((s,x)=>s+x.y,0);
  const neg=j-i-add;
  aucWins+=add*(fp+neg/2);
  tp+=add;fp+=neg;
  if(add)ap+=add/positives*(tp/(tp+fp));
  i=j;
 }
 // Descending blocks accumulate lower-score negatives in fp, so AUC
 // uses the complement pair count to count positives ranking above negatives.
 const auc=1-aucWins/(positives*(n-positives));
 return {rows:n,events:positives,prevalence:positives/n,brier,logLoss,
  rocAuc:auc,averagePrecision:ap};
}
function review(days,labels,scores,identities,capacity){
 const dates=[...new Set(days)].sort();let reviewed=0,captured=0,expected=0;
 for(const day of dates){
  const ids=[];for(let i=0;i<days.length;i++)if(days[i]===day)ids.push(i);
  const take=Math.floor(ids.length*capacity); // no fractional slots
  ids.sort((a,b)=>scores[b]-scores[a]||identities[a].localeCompare(identities[b]));
  for(const i of ids.slice(0,take))captured+=labels[i];
  reviewed+=take;
  expected+=take*ids.reduce((s,i)=>s+labels[i],0)/ids.length;
 }
 const events=labels.reduce((s,v)=>s+v,0);
 return {capacityFraction:capacity,serviceDayUtcProxy:true,days:dates.length,
  reviews:reviewed,events,captured,missed:events-captured,
  falseReviews:reviewed-captured,
  precision:reviewed?captured/reviewed:null,
  recall:events?captured/events:null,randomExpectedCaptured:expected};
}
// Separate operational-capacity diagnostic: no shrinking the schedule denominator
// to labeled/paired rows. Missing predictions are never ranked as low risk.
function allScheduledReview(flights,horizon,fraction){
 const groups=new Map();
 for(const f of flights){const g=groups.get(f.day)||[];g.push(f);groups.set(f.day,g);}
 let slots=0,reviewed=0,captured=0,knownFalse=0,unknownReviews=0,unscored=0,unscoredEvents=0;
 for(const rows of groups.values()){
  const k=Math.ceil(rows.length*fraction);slots+=k;
  const eligible=rows.filter(x=>x.predictions[horizon]!==null);
  unscored+=rows.length-eligible.length;
  unscoredEvents+=rows.filter(x=>x.predictions[horizon]===null&&x.label===1).length;
  eligible.sort((a,b)=>b.predictions[horizon].score-a.predictions[horizon].score||a.identity.localeCompare(b.identity));
  for(const f of eligible.slice(0,k)){
   reviewed++;if(f.label===1)captured++;else if(f.label===0)knownFalse++;else unknownReviews++;
  }
 }
 const events=flights.filter(f=>f.label===1).length,unknown=flights.filter(f=>f.label===null).length;
 return {capacityFraction:fraction,scheduledFlights:flights.length,serviceDayUtcProxy:true,
  nominalSlots:slots,reviewed,unusedSlots:slots-reviewed,knownEvents:events,unknownOutcomes:unknown,
  capturedKnownEvents:captured,knownFalseReviews:knownFalse,unknownOutcomeReviews:unknownReviews,
  missedKnownEvents:events-captured,unscoredFlights:unscored,unscoredKnownEvents:unscoredEvents,
  recallOfAllKnownEvents:events?captured/events:null,precisionAmongReviewedKnown:reviewed>unknownReviews?captured/(reviewed-unknownReviews):null,
  tieBreak:'stable opaque leg identity',denominator:'ALL_SCHEDULED_INCLUDING_UNKNOWN_AND_UNSCORED',customerReady:false};
}
export function auditTwoHourComparison(input){
 keys(input,INPUT,'audit input');
 if(input.schema!=='travnr-pilot-t2-comparison-input-v1'||
  input.scope!=='OPERATOR_SUPPLIED_CLOCKS_UNVERIFIED_RESEARCH_ONLY')
  refuse('only explicitly unverified synthetic or local shadow input admitted');
 if(!Array.isArray(input.records)||input.records.length>10000)
  refuse('bounded record array required');
 const seenLeg=new Set(),covered={T_MINUS_6:0,T_MINUS_2:0,paired:0,
  knownOutcome:0,pairedWithKnownOutcome:0,missingT6:0,missingT2:0,missingOutcome:0};
 const paired=[],all=[],modelSets=Object.fromEntries(HORIZONS.map(([name])=>[name,new Set()]));
 for(const record of input.records){
  const f=item(record);
  if(seenLeg.has(record.legSha256))refuse('same operating leg duplicated across schedule versions');
  seenLeg.add(record.legSha256);all.push(f);
  for(const [name] of HORIZONS)if(f.predictions[name])modelSets[name].add(f.predictions[name].modelSha256);
  const a=f.predictions.T_MINUS_6,c=f.predictions.T_MINUS_2;
  if(a)covered.T_MINUS_6++;else covered.missingT6++;
  if(c)covered.T_MINUS_2++;else covered.missingT2++;
  if(f.label!==null)covered.knownOutcome++;else covered.missingOutcome++;
  if(a&&c){
   covered.paired++;
   if(f.label!==null){covered.pairedWithKnownOutcome++;paired.push(f)}
  }
 }
 if(Object.values(modelSets).some(s=>s.size>1))refuse('mixed model versions within a horizon; evaluate separately');
 // Descriptive paired outcomes ONLY. No fabricated missing outcomes,
 // no denominator inflation from separate models' unequal coverage.
 // Canonical ordering also stabilizes floating-point accumulation of paired losses.
 paired.sort((a,b)=>a.identity.localeCompare(b.identity));
 let measured=null;
 if(paired.length>=40&&paired.some(x=>x.label===1)&&paired.some(x=>x.label===0)){
  const y=paired.map(x=>x.label),days=paired.map(x=>x.day),identities=paired.map(x=>x.identity);
  const six=paired.map(x=>x.predictions.T_MINUS_6.score);
  const two=paired.map(x=>x.predictions.T_MINUS_2.score);
  const s6=stats(y,six),s2=stats(y,two);
  measured={comparisonCohortAlreadyObserved:true,rows:paired.length,
   sixHour:s6,twoHour:s2,pairedBrierDifferenceTwoMinusSix:s2.brier-s6.brier,
   pairedKnownOnlyReviewDenominator:true,
   tenPercentDailyReviewSixHour:review(days,y,six,identities,.1),
   tenPercentDailyReviewTwoHour:review(days,y,two,identities,.1)};
 }
 return {schema:'travnr-pilot-t2-comparison-result-v1',
  status:measured?'DESCRIPTIVE_UNVERIFIED_SOURCE_PAIRED_ANALYSIS':
   'NO_COMPLETE_SOURCE_QUALIFIED_PAIRED_MODEL_EVALUATION',
  inputFlightCount:input.records.length,coverage:covered,
  measured,minimumMeasuredPairRows:40,
  allScheduledReviewCapacity:Object.fromEntries(HORIZONS.map(([name])=>[name,[.05,.1,.2].map(f=>allScheduledReview(all,name,f))])),
  singleModelVersionPerHorizon:true,
  modelSourceAndOutcomeAuthenticityIndependentlyProven:false,
  modelIssueSourceRightsCommercialVerified:false,
  sameFlightOperatingLegVerifiedExternally:false,
  trueTMinusTwoForecastQualified:false,customerReady:false,
  promotionAllowed:false,liveAlertsAllowed:false,
  note:'Operator-supplied receipts and scores are not independently authenticated. No BTS pseudo-T2 replay, no post-cutoff backfill, no silent missing-outcome zeros and no operational claims.'};
}
