// Research-only all-frozen advisor capacity accounting. Never rank using labels.
// UTC departure dates are explicit proxy review-day buckets, not agency shifts.
import {conflictingFrozenHashes,modelArtifactIdentity} from './grading.mjs';
import {levelOf} from './alerts.mjs';
const HEADS=['cancel','material','dot'];
const validP=p=>Number.isFinite(p)&&p>=0&&p<=1;
const knownY=y=>y===0||y===1;
// Same inclusive upper / exclusive lower 15-minute window as dueHorizon.
const inNominalWindow=s=>{const lead=s.departure-s.scoredAt;return lead<=s.horizon*3_600_000&&lead>(s.horizon-.25)*3_600_000;};
const version=r=>typeof r.modelVersion==='string'&&r.modelVersion?r.modelVersion:null;
const probabilities=r=>HEADS.map(h=>validP(r.score?.[h])?r.score[h]:null);
const labels=r=>HEADS.map(h=>knownY(r.outcome?.[h])?r.outcome[h]:null);
const scoreSignature=r=>JSON.stringify([Boolean(r.score?.abstain),...probabilities(r)]);
const gradeSignature=r=>JSON.stringify(labels(r));
// A flightKey alone is only a lookup hint. Legacy rows without the frozen
// operating route/flight cannot establish a consistent advisor review unit.
const flightIdentity=r=>{
 const i=r.input;
 return i&&typeof i.origin==='string'&&i.origin&&typeof i.dest==='string'&&i.dest&&
   i.origin!==i.dest&&typeof i.flight==='string'&&i.flight&&
   typeof i.carrier==='string'&&i.carrier
   ?JSON.stringify([i.origin,i.dest,i.flight,i.carrier]):null;
};

export function frozenReviewCapacity(scoreRows,gradeRows,statusByHash){
 if(!Array.isArray(scoreRows)||!Array.isArray(gradeRows)||!statusByHash||typeof statusByHash!=='object')
   throw Error('Invalid frozen review inputs');
 const hashConflicts=conflictingFrozenHashes(scoreRows);
 const grades=new Map();
 for(const g of gradeRows){
   if(typeof g?.hash!=='string'||!g.hash)continue;
   if(!grades.has(g.hash))grades.set(g.hash,[]);
   grades.get(g.hash).push(g);
 }
 const groups=new Map();
 let invalidFrozenRows=0,unversionedFrozenRows=0,unmatchedGradeReceipts=0,invalidModelArtifactRows=0;
 for(const s of scoreRows){
   if(typeof s?.flightKey!=='string'||!s.flightKey||typeof s.hash!=='string'||!s.hash||
      ![2,6,24].includes(s.horizon)||!Number.isFinite(s.departure)||
      Math.abs(s.departure)>8.64e15||!Number.isFinite(s.scoredAt)||
      s.scoredAt>=s.departure){invalidFrozenRows++;continue;}
   const v=version(s);
   if(v===null){unversionedFrozenRows++;continue;}
   const artifact=modelArtifactIdentity(s);
   if(artifact===null){invalidModelArtifactRows++;continue;}
   const key=JSON.stringify([v,artifact,s.horizon,s.flightKey]);
   if(!groups.has(key))groups.set(key,[]);
   const receipts=grades.get(s.hash)??[];
   const matching=receipts.filter(g=>g.flightKey===s.flightKey&&g.horizon===s.horizon&&
     g.departure===s.departure&&version(g)===v&&modelArtifactIdentity(g)===artifact&&g.scoredAt===s.scoredAt&&
     scoreSignature(g)===scoreSignature(s));
   const status=Object.hasOwn(statusByHash,s.hash)?statusByHash[s.hash]:undefined;
   const valid=!hashConflicts.has(s.hash)&&status==='graded'&&matching.length>0&&
     matching.length===receipts.length&&matching.every(g=>gradeSignature(g)===gradeSignature(matching[0]));
   if(status==='graded'&&!valid)unmatchedGradeReceipts++;
   groups.get(key).push({s,y:valid?labels(matching[0]):HEADS.map(()=>null)});
 }
 const partitions=new Map();
 for(const copies of groups.values()){
   const {s,y}=copies[0],v=version(s);
   const artifact=modelArtifactIdentity(s);
   const partitionKey=JSON.stringify([v,artifact,s.horizon]);
   if(!partitions.has(partitionKey))partitions.set(partitionKey,{modelVersion:v,modelArtifactIdentity:artifact,horizon:s.horizon,rows:[]});
   // Conflicting departure versions cannot be assigned a review day. Preserve
   // the conflict count but exclude from daily capacity, never choose a version.
   const sameDeparture=copies.every(x=>x.s.departure===s.departure);
   const sameScore=copies.every(x=>scoreSignature(x.s)===scoreSignature(s));
   const sameLabel=copies.every(x=>JSON.stringify(x.y)===JSON.stringify(y));
   // Multiple travelers can freeze the same operating flight at different
   // instants. Never pick a favorable receipt/identity after seeing outcomes.
   const sameScoringTime=copies.every(x=>x.s.scoredAt===s.scoredAt);
   const id=flightIdentity(s);
   const sameIdentity=id!==null&&copies.every(x=>flightIdentity(x.s)===id);
   const withinHorizon=copies.every(x=>inNominalWindow(x.s));
   const hashConflict=copies.some(x=>hashConflicts.has(x.s.hash));
   // Advisor readback abstains if any head is invalid or the nested risks
   // contradict one another. Do not simulate reviews for those scores.
   const scoreUnscored=copies.some(x=>levelOf(x.s.score)==='unscored');
   const stable=!hashConflict&&sameScore&&sameScoringTime&&sameIdentity&&withinHorizon;
   partitions.get(partitionKey).rows.push({id:s.flightKey,
     day:sameDeparture?new Date(s.departure).toISOString().slice(0,10):null,
     p:stable&&!scoreUnscored?probabilities(s):HEADS.map(()=>null),
     y:!hashConflict&&sameLabel&&sameDeparture&&sameScoringTime&&sameIdentity?y:HEADS.map(()=>null),
     hashConflict,
     identityUnqualified:!sameIdentity,scoringTimeConflict:!sameScoringTime,scoreUnscored,
     outsideNominalHorizon:!withinHorizon,
     conflict:hashConflict||!sameDeparture||!sameScore||!sameLabel||!sameScoringTime||!sameIdentity});
 }
 const result=[];
 for(const part of [...partitions.values()].sort((a,b)=>a.modelVersion.localeCompare(b.modelVersion)||a.horizon-b.horizon||a.modelArtifactIdentity.localeCompare(b.modelArtifactIdentity))){
   const eligible=part.rows.filter(r=>r.day!==null),days=new Map();
   for(const r of eligible){if(!days.has(r.day))days.set(r.day,[]);days.get(r.day).push(r);}
   const byHead={};
   HEADS.forEach((head,i)=>{
     const events=eligible.filter(r=>r.y[i]===1).length;
     const unknown=eligible.filter(r=>r.y[i]===null).length;
     const rankable=eligible.filter(r=>r.p[i]!==null).length;
     const capacities={},outcomeUncertainty={};
     for(const rate of [.05,.1,.2]){
       let slots=0,caught=0,falseReviews=0,unknownReviews=0,unfilled=0;
       let randomExpectedKnownCatches=0;
       for(const day of days.values()){
         const k=Math.ceil(day.length*rate);slots+=k;
         const selected=day.filter(r=>r.p[i]!==null)
           .sort((a,b)=>b.p[i]-a.p[i]||a.id.localeCompare(b.id)).slice(0,k);
         unfilled+=k-selected.length;
         // Same-date, SAME-RANKABLE-POOL random reviewer expectation.
         // This is a descriptive baseline of *known* events, not a simulated
         // draw or an assumption about missing labels.
         const rankableDay=day.filter(r=>r.p[i]!==null);
         const rankableKnownEvents=rankableDay.filter(r=>r.y[i]===1).length;
         if(rankableDay.length)
           randomExpectedKnownCatches+=selected.length*rankableKnownEvents/rankableDay.length;
         for(const r of selected){if(r.y[i]===1)caught++;else if(r.y[i]===0)falseReviews++;else unknownReviews++;}
       }
       capacities[String(rate)]={reviewSlots:slots,caughtKnownEvents:caught,
         knownFalseReviews:falseReviews,unknownOutcomeReviews:unknownReviews,
         unfilledSlots:unfilled,missedKnownEvents:events-caught,
         knownEventRecall:events?caught/events:null};
       // Missing outcomes can be positive or negative. These are SHARP
       // worst/best possible descriptive bounds across all assigned frozen
       // review units; do not silently delete pending or censored flights.
       const reviewed=slots-unfilled;
       const unknownNotReviewed=unknown-unknownReviews;
       const lowerDenominator=events+unknownNotReviewed;
       const upperDenominator=events+unknownReviews;
       outcomeUncertainty[String(rate)]={
         reviewedFlights:reviewed,
         reviewedKnownOutcomes:caught+falseReviews,
         reviewedUnknownOutcomes:unknownReviews,
         unreviewedUnknownOutcomes:unknownNotReviewed,
         knownEventRecallObservedOnly:events?caught/events:null,
         recallLowerBoundAllMissingLabelAssignments:
           lowerDenominator?caught/lowerDenominator:null,
         recallUpperBoundAllMissingLabelAssignments:
           upperDenominator?(caught+unknownReviews)/upperDenominator:null,
         precisionLowerBoundAllMissingLabelAssignments:reviewed?caught/reviewed:null,
         precisionUpperBoundAllMissingLabelAssignments:
           reviewed?(caught+unknownReviews)/reviewed:null,
         randomExpectedKnownCatchesSameDatedRankablePool:randomExpectedKnownCatches,
         knownCatchesMinusRandomExpected:caught-randomExpectedKnownCatches,
         independentCausalBenefitProven:false
       };
     }
     byHead[head]={knownEvents:events,unknownOutcomes:unknown,rankableFlights:rankable,
       unrankableFlights:eligible.length-rankable,capacities,outcomeUncertainty};
   });
   result.push({modelVersion:part.modelVersion,modelArtifactIdentity:part.modelArtifactIdentity,horizon:part.horizon,
     distinctFrozenFlights:part.rows.length,datedFrozenFlights:eligible.length,
     ambiguousDepartureGroups:part.rows.length-eligible.length,
     conflictingGroups:part.rows.filter(r=>r.conflict).length,
     conflictingHashGroups:part.rows.filter(r=>r.hashConflict).length,
     identityUnqualifiedGroups:part.rows.filter(r=>r.identityUnqualified).length,
     scoringTimeConflictGroups:part.rows.filter(r=>r.scoringTimeConflict).length,
     unscoredAdvisorGroups:part.rows.filter(r=>r.scoreUnscored).length,
     outsideNominalHorizonGroups:part.rows.filter(r=>r.outsideNominalHorizon).length,byHead});
 }
 return {schema:'travnr-pilot-frozen-review-capacity-v1',
   denominator:'DATED_FROZEN_FLIGHT_HORIZON_PER_MODEL_VERSION_NOT_ALL_ELIGIBLE_FLIGHTS',
   reviewDay:'UTC_SCHEDULED_DEPARTURE_DATE_PROXY',selectedUsingLabels:false,
   invalidFrozenRows,unversionedFrozenRows,invalidModelArtifactRows,unmatchedGradeReceipts,conflictingFrozenHashCount:hashConflicts.size,
   partitions:result,customerReady:false,qualifiedGateOutTruth:false,
   note:'Descriptive research only; distinct model versions may have different cohorts. Out-of-window and advisor-unscored frozen scores retain dated workload but cannot fill review slots. Outcome bounds allocate pending/censored labels adversarially; same-rankable-pool random comparator assumes known-label observation is unbiased, which is NOT proven. No advisor intervention or customer benefit inferred.'};
}
