// Independent research acceptance: audit the actual as-captured local journal.
// This code cannot manufacture provider receipts, airline status or T-minus labels.
import {validateProspectiveObservation} from './prospective-observation.mjs';
// JSON object key order is not a flight identity. A reordered but identical
// schedule payload must not inflate distinct manual schedules or hide repeats.
// Input has already passed validateProspectiveObservation. Canonicalize only
// the key, not the historical original: Z and .000Z are the same instant.
export function scheduleKey(f){
 return [f.operatingCarrier,String(Number(f.flightNumber)),f.origin,f.dest,
  new Date(f.scheduledDepartureUtc).toISOString()].join('|');
}
// Offline historical callers can omit a clock for structural diagnostics only.
// The operational CLI must supply its single observed audit clock explicitly.
export function auditProspectiveObservations(records,{asOf=null}={}){
 if(asOf!==null&&(!Number.isSafeInteger(asOf)||asOf<0||asOf>8640000000000000))throw Error('Invalid prospective audit clock');
 if(!Array.isArray(records)||records.length>10000)throw Error('Bounded journal array required');
 const counts={T_MINUS_24:0,T_MINUS_6:0,T_MINUS_2:0,T_MINUS_90:0,NO_WINDOW:0},sources={SYNTHETIC_EXAMPLE:0,MANUAL_OPERATOR_ENTRY:0};
 const errors=[],seen=new Set(),uniqueManualSchedules=new Set();
 const manualWindowSchedules={T_MINUS_24:new Set(),T_MINUS_6:new Set(),T_MINUS_2:new Set(),T_MINUS_90:new Set()};
 // A schedule key includes scheduledDepartureUtc. An amended schedule becomes
 // a different key; do not claim that two versions prove the SAME flight watch.
 const manualWindowsBySchedule=new Map(), manualUnambiguousWindowsBySchedule=new Map();
 let duplicateExact=0,manualAmbiguousWindowRows=0,futureExcluded=0;
 for(let i=0;i<records.length;i++){
  try{
   const observation=validateProspectiveObservation(records[i]);
   if(asOf!==null&&Date.parse(observation.observedAtUtc)>asOf){
    futureExcluded++;
    throw Error('Capture clock is later than observed audit clock');
   }
   sources[observation.sourceKind]++;
   const windows=observation.horizonWindowCandidates;
   if(windows.length===0)counts.NO_WINDOW++;
   else for(const w of windows)counts[w]++;
   const id=[observation.sourceKind,observation.observedAtUtc,scheduleKey(observation.flight)].join('|');
   if(seen.has(id))duplicateExact++;else seen.add(id);
   // Count distinct manually entered schedule keys per candidate window.
   // Repeated captures of one schedule cannot inflate the apparent sample size.
   // Synthetic examples never contribute to manual counts.
   if(observation.sourceKind==='MANUAL_OPERATOR_ENTRY'){
    const schedule=scheduleKey(observation.flight);
    uniqueManualSchedules.add(schedule);
    if(!manualWindowsBySchedule.has(schedule))manualWindowsBySchedule.set(schedule,new Set());
    const observed=manualWindowsBySchedule.get(schedule);
    for(const w of windows){manualWindowSchedules[w].add(schedule);observed.add(w)}
    // Closed +/-15-minute density windows touch at T-105m. One capture
    // must not count as two separate horizon observations in overlap counts.
    if(!manualUnambiguousWindowsBySchedule.has(schedule))manualUnambiguousWindowsBySchedule.set(schedule,new Set());
    if(windows.length===1)manualUnambiguousWindowsBySchedule.get(schedule).add(windows[0]);
    if(windows.length>1)manualAmbiguousWindowRows++;
   }
  }catch(e){if(errors.length<20)errors.push({line:i+1,reason:e.message});}
 }
 const rejected=records.length-sources.SYNTHETIC_EXAMPLE-sources.MANUAL_OPERATOR_ENTRY;
 const withAll=[...manualWindowsBySchedule.values()];
 const unambiguous=[...manualUnambiguousWindowsBySchedule.values()];
 const combination=(...windows)=>unambiguous.filter(set=>windows.every(w=>set.has(w))).length;
 const windowCandidateCoverage={
   scheduleKeysWithAnyWindow:withAll.filter(set=>set.size>0).length,
   scheduleKeysOutsideAllWindows:withAll.filter(set=>set.size===0).length,
   ambiguousWindowRows:manualAmbiguousWindowRows,
   scheduleKeysWithUnambiguousWindow:unambiguous.filter(set=>set.size>0).length,
   overlapPolicy:'DISTINCT_UNAMBIGUOUS_HORIZON_CAPTURES_ONLY',
   scheduleKeysWithT24AndT6:combination('T_MINUS_24','T_MINUS_6'),
   scheduleKeysWithT6AndT90:combination('T_MINUS_6','T_MINUS_90'),
   scheduleKeysWithT6AndT2:combination('T_MINUS_6','T_MINUS_2'),
   scheduleKeysWithT2AndT90:combination('T_MINUS_2','T_MINUS_90'),
   scheduleKeysWithT24AndT90:combination('T_MINUS_24','T_MINUS_90'),
   scheduleKeysWithAllThree:combination('T_MINUS_24','T_MINUS_6','T_MINUS_90'),
   scheduleKeysWithAllFour:combination('T_MINUS_24','T_MINUS_6','T_MINUS_2','T_MINUS_90'),
   interpretation:'MANUAL_SCHEDULE_KEY_CAPTURE_DENSITY_ONLY_NOT_SOURCE_VERIFIED',
   actualQualifiedPredictionCount:0,
   proofOfUnchangedAirlineScheduleVersion:false,
   airlineIssuedSnapshotTimestampsKnown:false
 };
 return {schema:'travnr-pilot-shadow-audit-v1',status:rejected?'INVALID_LOCAL_SHADOW_ROWS':
   records.length?'RESEARCH_CAPTURE_ONLY_NOT_FORECAST_QUALIFIED':'NO_LOCAL_OBSERVATIONS',
  totalLines:records.length,accepted:records.length-rejected,rejected,
  auditAsOfUtc:asOf===null?null:new Date(asOf).toISOString(),futureExcluded,
  captureClockBoundApplied:asOf!==null,
  sourceKinds:sources,horizonCandidateCounts:counts,duplicateExact,
  uniqueManualScheduleKeys:uniqueManualSchedules.size,
  manualOverlapCandidateCoverage:windowCandidateCoverage,
  manualCandidateScheduleKeys:Object.fromEntries(
   Object.entries(manualWindowSchedules).map(([k,v])=>[k,v.size])),
  errorExamples:errors,
  qualifiedTMinusObservations:0,independentlyVerifiedSourceReceipts:0,
  futureOutcomesKnown:0,liveForecastsProduced:0,
  customerReady:false};
}
