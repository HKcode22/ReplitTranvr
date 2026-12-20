// Empirical development-only support/abstention denominator audit.
// A high global BTS Brier/AUC does not imply the fitted model could serve
// that fraction of flights: the research scorer independently abstains when
// any training-only carrier, airport or route support is too small.
import {evaluate} from './model.mjs';
import {parseFrozenScheduleTokens} from './schedule-tokens.mjs';
const KEYS=['carrier','origin','dest','route'];
const REQUIRED_FAMILIES=['cancellation','operated_15','operated_30','operated_60','operated_120','material_60'];
function validDay(day){
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
 const d=new Date(day+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day;
}
function validFamilies(names){
 return Array.isArray(names)&&names.length===REQUIRED_FAMILIES.length&&
  new Set(names).size===names.length&&REQUIRED_FAMILIES.every(name=>names.includes(name));
}
const dimensionCounts=()=>Object.fromEntries(KEYS.map(key=>[key,0]));
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function policyCheck(support,minimumSupport){
 if(!isObject(support)||!isObject(minimumSupport))throw Error('Incomplete fitted training support');
 for(const k of KEYS){
  if(!isObject(support[k])||!Number.isSafeInteger(minimumSupport[k])||minimumSupport[k]<1)
   throw Error('Incomplete fitted training support '+k);
 }
}
function unsupported(f,support,minimumSupport){
 return KEYS.filter(k=>{
  const count=support[k][f[k]];
  if(count!==undefined&&(!Number.isSafeInteger(count)||count<0))
   throw Error('Malformed nonnegative train-only support '+k);
  return (count??0)<minimumSupport[k];
 });
}
// Deployment-like eligibility is computed from frozen training support ONLY.
// No cancellation/operated delay/POST fields can change this result.
export function allSixTrainSupportEligibility(tokens,globalSupport,supportByFamily,
 minimumSupport,names){
 const f=parseFrozenScheduleTokens(tokens);
 policyCheck(globalSupport,minimumSupport);
 if(!validFamilies(names)||!isObject(supportByFamily))
  throw Error('All six research target support maps required');
 const globalMissing=unsupported(f,globalSupport,minimumSupport);
 const missingByFamily={};
 for(const name of names){
  policyCheck(supportByFamily[name],minimumSupport);
  const absent=unsupported(f,supportByFamily[name],minimumSupport);
  if(absent.length)missingByFamily[name]=absent;
 }
 return {eligible:globalMissing.length===0&&Object.keys(missingByFamily).length===0,
  globalMissing,missingByFamily,sourceIssuedAtQualified:false,
  outcomeNotInspected:true,customerReady:false};
}
export function auditFamilyDevelopmentSupport(rows,weights,support,minimumSupport,{
 featureVariant='BASELINE_9',trainPrevalence}={}){
 if(!Array.isArray(rows)||!rows.length||rows.length>400000||
    typeof trainPrevalence!=='number'||!Number.isFinite(trainPrevalence)||
    trainPrevalence<=0||trainPrevalence>=1)
  throw Error('Observed bounded development rows and train-only prevalence needed');
 policyCheck(support,minimumSupport);
 const accepted=[],missByDimension=Object.fromEntries(KEYS.map(k=>[k,0])),seen=new Set();
 let totalPositives=0;
 const monthly=new Map();
 for(const r of rows){
  if(!r||!Array.isArray(r.tokens)||(r.label!==0&&r.label!==1)||
     typeof r.identity!=='string'||!r.identity||seen.has(r.identity)||
     !validDay(r.flightDate))
   throw Error('One unique labeled development identity/date required for support audit');
  seen.add(r.identity);totalPositives+=r.label;
  const f=parseFrozenScheduleTokens(r.tokens);
  const absent=unsupported(f,support,minimumSupport);
  const month=r.flightDate.slice(0,7),m=monthly.get(month)||{month,rows:0,qualified:0,abstained:0};
  m.rows++;if(absent.length){m.abstained++;for(const key of absent)missByDimension[key]++;}
  else {m.qualified++;accepted.push(r);}
  monthly.set(month,m);
 }
 const estimate=accepted.length?evaluate(accepted,weights,{featureVariant}):null;
 const naiveBrier=accepted.length?
  accepted.reduce((sum,r)=>sum+(trainPrevalence-r.label)**2,0)/accepted.length:null;
 return {schema:'travnr-pilot-family-development-support-v1',
  status:'RETROSPECTIVE_TRAIN_SUPPORT_AUDIT_NOT_PROSPECTIVE',
  eligibleLabeledRows:rows.length,events:totalPositives,
  supportQualifiedRows:accepted.length,abstainedRows:rows.length-accepted.length,
  supportQualifiedFraction:accepted.length/rows.length,
  missingSupportByDimension:missByDimension,
  byServiceMonth:[...monthly.values()].sort((a,b)=>a.month.localeCompare(b.month)),
  supportedRowsModelBrier:estimate?.brier??null,
  supportedRowsTrainConstantBrier:naiveBrier,
  supportedRowsModelAuc:estimate?.rocAuc??null,
  supportedRowsPositiveOutcomes:estimate?.positives??0,
  abstentionNeverImputedAsLowRisk:true,
  notAsOfQualified:true,holdoutEvaluated:false,customerReady:false,promotionAllowed:false,
  interpretation:'All-row development Brier is descriptive; support-qualified Brier uses a smaller, selected population and is not customer forecast accuracy.'};
}
export function auditAllFamilyScheduleSupport(rows,globalSupport,supportByFamily,
 minimumSupport,names){
 if(!Array.isArray(rows)||!rows.length||rows.length>400000||
    !validFamilies(names)||!isObject(supportByFamily))
  throw Error('Six-head bounded development schedule support census required');
 policyCheck(globalSupport,minimumSupport);
 for(const name of names)policyCheck(supportByFamily[name],minimumSupport);
 const abstentions=Object.fromEntries(names.map(n=>[n,0]));
 const globalMissingByDimension=dimensionCounts();
 const perHeadMissingByDimension=Object.fromEntries(names.map(n=>[n,dimensionCounts()]));
 const anyMissingByDimension=dimensionCounts(),soleMissingDimension=dimensionCounts();
 const dayCounts=new Map();
 let qualified=0;const seen=new Set();
 for(const r of rows){
  if(!r||!Array.isArray(r.tokens)||typeof r.identity!=='string'||!r.identity||
    seen.has(r.identity)||!validDay(r.flightDate))
   throw Error('Unique scheduled development flight required');
  seen.add(r.identity);
  const f=parseFrozenScheduleTokens(r.tokens);
  const globalMisses=unsupported(f,globalSupport,minimumSupport);
  const missingDimensions=new Set(globalMisses);
  for(const key of globalMisses)globalMissingByDimension[key]++;
  for(const name of names){
   const missing=unsupported(f,supportByFamily[name],minimumSupport);
   if(missing.length)abstentions[name]++;
   for(const key of missing){
    perHeadMissingByDimension[name][key]++;
    missingDimensions.add(key);
   }
  }
  const all=missingDimensions.size===0;
  for(const key of missingDimensions)anyMissingByDimension[key]++;
  if(missingDimensions.size===1)soleMissingDimension[[...missingDimensions][0]]++;
  if(all)qualified++;
  const day=dayCounts.get(r.flightDate)||{flightDate:r.flightDate,scheduledRows:0,qualifiedRows:0,abstainedRows:0};
  day.scheduledRows++;if(all)day.qualifiedRows++;else day.abstainedRows++;
  dayCounts.set(r.flightDate,day);
 }
 return {schema:'travnr-pilot-six-family-schedule-coverage-v1',
  status:'SCHEDULE_SUPPORT_ONLY_NOT_QUALIFIED_FOR_T_MINUS',
  scheduledDevelopmentRows:rows.length,
  allSixSupportQualifiedRows:qualified,
  sixFamilyScoreAbstentions:rows.length-qualified,
  allSixSupportQualifiedFraction:qualified/rows.length,
  perHeadTrainingSupportAbstentions:abstentions,
  supportBottlenecks:{
   globalMissingByDimension,perHeadMissingByDimension,anyMissingByDimension,
   soleMissingDimension,
   byServiceDay:[...dayCounts.values()].sort((a,b)=>a.flightDate.localeCompare(b.flightDate)),
   countsOverlapAcrossDimensions:true,
   soleDimensionDoesNotAuthorizeLowerSupport:true,
   interpretation:'Counts use only frozen training support and schedule tokens. A sole dimension may fail multiple heads. No missing support threshold is relaxed.'
  },
  noOutcomeFieldsInspected:true,protectedTestNotInspected:true,
  noCustomerPredictionProof:true,customerReady:false};
}
