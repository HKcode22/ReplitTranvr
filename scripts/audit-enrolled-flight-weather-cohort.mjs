// Fixed enrolled denominator, read-only original flight/weather receipt audit.
// No provider requests, no prediction or outcome claims, no fictional flight generator.
import {auditFlightWeatherInventory,flightWeatherHorizonPlan} from './audit-flight-weather-cutoffs.mjs';
import {readNoaaOriginalBundle} from './review-noaa-shadow-journal.mjs';
import {readBoundedAuditFile,parseAuditJson} from './read-bounded-audit-file.mjs';
import {canonical,sha256} from '../server/live/util.mjs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join('|')===[...keys].sort().join('|');
const clock=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x?Date.parse(x):NaN;
const H=['T_MINUS_24','T_MINUS_6','T_MINUS_2','T_MINUS_90'];
export function validateCohortPlan(plan,at){
 if(!Number.isSafeInteger(at)||!exact(plan,['schema','plannedAtUtc','flights'])||
    plan.schema!=='travnr-pilot-enrolled-public-flight-cohort-v1'||
    !Number.isFinite(clock(plan.plannedAtUtc))||clock(plan.plannedAtUtc)>at||
    !Array.isArray(plan.flights)||!plan.flights.length||plan.flights.length>100)
   throw Error('Invalid bounded enrolled cohort');
 const identities=new Set(),receipts=new Set();
 for(const f of plan.flights){
  if(!exact(f,['flight','date','origin','dest','referenceDepartureUtc','receiptIds'])||
     typeof f.flight!=='string'||!/^[A-Z0-9]{2}[1-9][0-9]{0,3}$/.test(f.flight)||
     typeof f.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(f.date)||
     !Number.isFinite(Date.parse(f.date+'T00:00:00Z'))||
     new Date(f.date+'T00:00:00Z').toISOString().slice(0,10)!==f.date||
     ![f.origin,f.dest].every(x=>typeof x==='string'&&/^[A-Z]{3}$/.test(x))||f.origin===f.dest||
     !Number.isFinite(clock(f.referenceDepartureUtc))||
     clock(f.referenceDepartureUtc)<=clock(plan.plannedAtUtc)||
     clock(f.referenceDepartureUtc)-clock(plan.plannedAtUtc)>31*86400000||
     !Array.isArray(f.receiptIds)||f.receiptIds.length>32||
     f.receiptIds.some(x=>typeof x!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(x)))
    throw Error('Invalid public flight enrollment (no passenger or booking fields allowed)');
  const id=canonical([f.flight,f.date,f.origin,f.dest]);
  if(identities.has(id))throw Error('Duplicate enrolled flight identity');
  identities.add(id);
  for(const receipt of f.receiptIds){
   if(receipts.has(receipt))throw Error('Reused original receipt across enrollment inventory');
   receipts.add(receipt);
  }
 }
 return plan;
}
const empty=()=>({enrolled:0,notYetDue:0,planAfterCutoff:0,noOriginal:0,receiptAuditHold:0,
 referenceVersionMismatch:0,sourceSelectionHold:0,unchangedOriginal:0,
 bothEndsBoundedTaf:0,bothEndsMetar:0});
export function auditEnrolledCohort(plan,{at=Date.now(),audit}={}){
 validateCohortPlan(plan,at);
 if(typeof audit!=='function')throw Error('Original receipt auditor required');
 const byHorizon=Object.fromEntries(H.map(h=>[h,empty()]));
 const states=[];
 for(const f of plan.flights){
  const dep=clock(f.referenceDepartureUtc),planned=clock(plan.plannedAtUtc);
  let replay=null;
  // Do not drop no-receipt or failed cases from the fixed denominator.
  if(f.receiptIds.length)try{replay=audit(f)}catch{replay=null}
  const observed=replay?.horizons;
  const validReplay=Array.isArray(observed)&&observed.length===4&&new Set(observed.map(x=>x.horizon)).size===4;
  const rows=[];
  for(const {horizon,cutoff} of flightWeatherHorizonPlan(dep,true)){
   const counts=byHorizon[horizon];counts.enrolled++;
   let state,weather=null;
   if(cutoff>at)state='notYetDue';
   else if(planned>cutoff)state='planAfterCutoff';
   else if(!f.receiptIds.length)state='noOriginal';
   else if(!validReplay)state='receiptAuditHold';
   else{
    const h=observed.find(x=>x.horizon===horizon);
    if(!h||clock(h.cutoffUtc)!==cutoff)state='referenceVersionMismatch';
    else if(h.status!=='UNCHANGED_RETAINED_VERSION_RESEARCH_ONLY')state='sourceSelectionHold';
    else{
     state='unchangedOriginal';weather=h.weatherReplay?.products??null;
     if(weather?.taf?.originBoundedTafSegmentCandidates===1&&weather?.taf?.destinationBoundedTafSegmentCandidates===1)counts.bothEndsBoundedTaf++;
     if(weather?.metar?.originTimeCandidates===1&&weather?.metar?.destinationTimeCandidates===1)counts.bothEndsMetar++;
    }
   }
   counts[state]++;
   rows.push({horizon,cutoffUtc:new Date(cutoff).toISOString(),state});
  }
  // No public flight designators or private receipt paths in aggregate output.
  states.push({enrolledIdentitySha256:sha256(canonical([f.flight,f.date,f.origin,f.dest,f.referenceDepartureUtc])),horizons:rows});
 }
 for(const c of Object.values(byHorizon)){
  if(c.enrolled!==c.notYetDue+c.planAfterCutoff+c.noOriginal+c.receiptAuditHold+c.referenceVersionMismatch+c.sourceSelectionHold+c.unchangedOriginal)
   throw Error('Cohort denominator accounting drift');
  if(c.bothEndsBoundedTaf>c.unchangedOriginal||c.bothEndsMetar>c.unchangedOriginal)throw Error('Weather coverage accounting drift');
 }
 return {schema:'travnr-pilot-enrolled-flight-weather-census-v1',status:'ORIGINAL_RECEIPT_RESEARCH_AUDIT_ONLY',
  planSha256:sha256(canonical({schema:plan.schema,plannedAtUtc:plan.plannedAtUtc,
   flights:plan.flights.map(({receiptIds,...f})=>f)})),
  inventorySha256:sha256(canonical(plan)),auditAtUtc:new Date(at).toISOString(),enrolledFlightCount:plan.flights.length,
  byHorizon,states,planTimeIndependentlyAttested:false,flightEnrollmentIndependentlyVerified:false,
  actualPredictionsIssued:0,independentOutcomeLabels:0,qualifiedTMinusPredictions:0,customerReady:false,promotionAllowed:false,providerCallMade:false};
}
function main(){
 const [planPath,...args]=process.argv.slice(2);
 if(!planPath||args.length<2||args.length>16||args.length%2||!['fs',''].includes(process.env.LIVE_STORE||''))throw Error('Usage: PLAN.json NOAA_MANIFEST ORIGINALS_DIR [additional pairs]');
 const plan=parseAuditJson(readBoundedAuditFile(planPath,1024*1024,{privateOnly:true}));
 const at=Date.now();validateCohortPlan(plan,at);
 const bundles=[];
 for(let i=0;i<args.length;i+=2)bundles.push(readNoaaOriginalBundle(args[i],args[i+1]));
 const root=process.env.LIVE_DATA_DIR||'pilot-private/live';
 const r=auditEnrolledCohort(plan,{at,audit:f=>auditFlightWeatherInventory(root,f.receiptIds,
  [f.flight,f.date,f.origin,f.dest],bundles,{at,allHorizons:true})});
 console.log(JSON.stringify(r,null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 try{main()}catch{console.error('ENROLLED_COHORT_AUDIT_HOLD: inspect private plan, retained receipts and NOAA originals; no provider call made.');process.exitCode=2}
