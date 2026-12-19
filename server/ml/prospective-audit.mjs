// Independent research acceptance: audit the actual as-captured local journal.
// This code cannot manufacture provider receipts, airline status or T-minus labels.
import {validateProspectiveObservation} from './prospective-observation.mjs';
export function auditProspectiveObservations(records){
 if(!Array.isArray(records)||records.length>10000)throw Error('Bounded journal array required');
 const counts={T_MINUS_24:0,T_MINUS_6:0,T_MINUS_90:0,NO_WINDOW:0},sources={SYNTHETIC_EXAMPLE:0,MANUAL_OPERATOR_ENTRY:0};
 const errors=[],seen=new Set(),uniqueManualSchedules=new Set();
 const manualWindowSchedules={T_MINUS_24:new Set(),T_MINUS_6:new Set(),T_MINUS_90:new Set()};
 let duplicateExact=0;
 for(let i=0;i<records.length;i++){
  try{
   const observation=validateProspectiveObservation(records[i]);
   sources[observation.sourceKind]++;
   const windows=observation.horizonWindowCandidates;
   if(windows.length===0)counts.NO_WINDOW++;
   else for(const w of windows)counts[w]++;
   const id=[observation.sourceKind,observation.observedAtUtc,...Object.values(observation.flight)].join('|');
   if(seen.has(id))duplicateExact++;else seen.add(id);
   // Count distinct manually entered schedule keys per candidate window.
   // Repeated captures of one schedule cannot inflate the apparent sample size.
   // Synthetic examples never contribute to manual counts.
   if(observation.sourceKind==='MANUAL_OPERATOR_ENTRY'){
    const schedule=JSON.stringify(observation.flight);
    uniqueManualSchedules.add(schedule);
    for(const w of windows)manualWindowSchedules[w].add(schedule);
   }
  }catch(e){if(errors.length<20)errors.push({line:i+1,reason:e.message});}
 }
 const rejected=records.length-sources.SYNTHETIC_EXAMPLE-sources.MANUAL_OPERATOR_ENTRY;
 return {schema:'travnr-pilot-shadow-audit-v1',status:rejected?'INVALID_LOCAL_SHADOW_ROWS':
   records.length?'RESEARCH_CAPTURE_ONLY_NOT_FORECAST_QUALIFIED':'NO_LOCAL_OBSERVATIONS',
  totalLines:records.length,accepted:records.length-rejected,rejected,
  sourceKinds:sources,horizonCandidateCounts:counts,duplicateExact,
  uniqueManualScheduleKeys:uniqueManualSchedules.size,
  manualCandidateScheduleKeys:Object.fromEntries(
   Object.entries(manualWindowSchedules).map(([k,v])=>[k,v.size])),
  errorExamples:errors,
  qualifiedTMinusObservations:0,independentlyVerifiedSourceReceipts:0,
  futureOutcomesKnown:0,liveForecastsProduced:0,
  customerReady:false};
}
