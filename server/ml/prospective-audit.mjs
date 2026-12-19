// Independent research acceptance: audit the actual as-captured local journal.
// This code cannot manufacture provider receipts, airline status or T-minus labels.
import {prospectiveObservation} from './prospective-observation.mjs';
const ENVELOPE=['schema','observedAtUtc','flight','sourceKind','sourceReceiptProven',
 'sourceIssueProven','actualScheduleVersionProven','providerCallMade',
 'qualifiedTMinusForecast','horizonWindowCandidates','remainingMinutes','observationClass',
 'labelAvailable','modelInferencePerformed','customerReady'];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function accept(record){
 if(!record||typeof record!=='object'||Array.isArray(record)||
    Object.keys(record).sort().join('|')!==ENVELOPE.slice().sort().join('|'))
  throw Error('Observation envelope wrong shape or has extra fields');
 for(const key of ['sourceReceiptProven','sourceIssueProven','actualScheduleVersionProven',
  'providerCallMade','qualifiedTMinusForecast','labelAvailable','modelInferencePerformed','customerReady'])
  if(record[key]!==false)throw Error(key+' is falsely asserted true');
 if(record.observationClass!=='MANUAL_SCHEDULE_SNAPSHOT_UNQUALIFIED')
  throw Error('Cannot relabel unqualified manual schedule observation');
 if(!Number.isFinite(record.remainingMinutes))throw Error('Invalid remainingMinutes');
 if(typeof record.observedAtUtc!=='string'||!record.observedAtUtc.endsWith('Z'))
  throw Error('No UTC capture clock');
 const t=new Date(record.observedAtUtc);
 if(!Number.isFinite(t.getTime())||t.toISOString()!==record.observedAtUtc)
  throw Error('Uncanonical capture UTC timestamp');
 const recomputed=prospectiveObservation({
  schema:'travnr-pilot-schedule-capture-v1',
  flight:record.flight,
  sourceKind:record.sourceKind
 },t);
 for(const key of ['horizonWindowCandidates','remainingMinutes','observationClass','flight','sourceKind'])
  if(!same(record[key],recomputed[key]))throw Error(key+' differs from actual clock-derived schedule');
 return recomputed;
}
export function auditProspectiveObservations(records){
 if(!Array.isArray(records)||records.length>10000)throw Error('Bounded journal array required');
 const counts={T_MINUS_24:0,T_MINUS_6:0,T_MINUS_90:0,NO_WINDOW:0},sources={SYNTHETIC_EXAMPLE:0,MANUAL_OPERATOR_ENTRY:0};
 const errors=[],seen=new Set();
 let duplicateExact=0;
 for(let i=0;i<records.length;i++){
  try{
   const observation=accept(records[i]);
   sources[observation.sourceKind]++;
   const windows=observation.horizonWindowCandidates;
   if(windows.length===0)counts.NO_WINDOW++;
   else for(const w of windows)counts[w]++;
   const id=[observation.sourceKind,observation.observedAtUtc,...Object.values(observation.flight)].join('|');
   if(seen.has(id))duplicateExact++;else seen.add(id);
  }catch(e){if(errors.length<20)errors.push({line:i+1,reason:e.message});}
 }
 const rejected=records.length-sources.SYNTHETIC_EXAMPLE-sources.MANUAL_OPERATOR_ENTRY;
 return {schema:'travnr-pilot-shadow-audit-v1',status:rejected?'INVALID_LOCAL_SHADOW_ROWS':
   records.length?'RESEARCH_CAPTURE_ONLY_NOT_FORECAST_QUALIFIED':'NO_LOCAL_OBSERVATIONS',
  totalLines:records.length,accepted:records.length-rejected,rejected,
  sourceKinds:sources,horizonCandidateCounts:counts,duplicateExact,
  errorExamples:errors,
  qualifiedTMinusObservations:0,independentlyVerifiedSourceReceipts:0,
  futureOutcomesKnown:0,liveForecastsProduced:0,
  customerReady:false};
}
