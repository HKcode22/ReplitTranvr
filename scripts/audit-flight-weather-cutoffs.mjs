// Read-only paired original flight + public weather cutoff evidence.
// Never asserts independent airline schedule issuance, source rights or a score.
import {auditSingleFlightOriginal} from '../server/live/single-flight-original-audit.mjs';
import {reviewNoaaAtScheduleClock,latestStationRow,noaaRequestedStations} from '../server/ml/noaa-shadow-join.mjs';
import {verifyNoaaOriginalBodies,readNoaaOriginalBundle} from './review-noaa-shadow-journal.mjs';
import {decodeBoundedTafSegment} from '../server/ml/taf-segment.mjs';
import {parseAuditJson} from './read-bounded-audit-file.mjs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const HORIZONS=[['T_MINUS_6',360],['T_MINUS_2',120]];
const ALL_HORIZONS=[['T_MINUS_24',1440],...HORIZONS,['T_MINUS_90',90]];
// Opt-in extended scope keeps the legacy two-horizon report contract stable.
export function flightWeatherHorizonPlan(departure,allHorizons=false){
 if(!Number.isSafeInteger(departure)||typeof allHorizons!=='boolean')throw Error('Invalid horizon plan');
 return (allHorizons?ALL_HORIZONS:HORIZONS).map(([horizon,minutes])=>({horizon,cutoff:departure-minutes*60000}));
}
export function auditFlightWeatherAtCutoffs(root,receiptId,flightArgs,manifest,bodies,{at=Date.now(),allHorizons=false}={}){
 if(!Number.isSafeInteger(at)||at<0)throw Error('Invalid audit clock');
 const flight=auditSingleFlightOriginal(root,receiptId,flightArgs,{at});
 const source=verifyNoaaOriginalBodies(manifest,bodies);
 return reviewFlightWeather(flight,flightArgs,manifest,bodies,source,at,allHorizons);
}
function reviewFlightWeather(flight,flightArgs,manifest,bodies,source,at,allHorizons){
 const base={schema:'travnr-pilot-original-flight-weather-cutoffs-v1',
  flightReceiptStatus:flight.status,originalAirlineBodySha256:flight.originalResponse.originalSha256,
  originalAirlineDurableUtc:flight.assessedAtOriginalDurableClock,weatherOriginals:source,
  scheduleVersionIndependentlyAuthenticated:false,sourceRightsCommercialVerified:false,
  independentlyVerifiedOperatingFlight:false,actualPredictionsIssued:0,
  qualifiedDynamicModelFeatures:0,qualifiedTMinusPredictions:0,
  independentOutcomeLabels:0,providerCallMade:false,modelScoringPerformed:false,
  customerReady:false,promotionAllowed:false};
 if(flight.status!=='RETAINED_FUTURE_SCHEDULE_CANDIDATE_ONLY'||flight.matchingRows!==1)
  return {...base,status:'HOLD_NO_UNIQUE_ORIGINAL_SCHEDULE',horizons:[]};
 const dep=Date.parse(flight.scheduleDepartureUtc),available=Date.parse(flight.assessedAtOriginalDurableClock);
 const arr=Date.parse(flight.scheduleArrivalUtc);
 if(!Number.isFinite(dep)||!Number.isFinite(available)||!Number.isFinite(arr)||arr<=dep)
  throw Error('Invalid retained schedule clock');
 const horizons=flightWeatherHorizonPlan(dep,allHorizons).map(({horizon,cutoff})=>{
  const result={horizon,cutoffUtc:new Date(cutoff).toISOString(),
   originalAirlineAvailableByCutoff:available<=cutoff,
   actualPredictionIssued:false,tafWholeProductCandidates:0,metarObservationCandidates:0,
   boundedTafSegmentCandidates:0,tafSegmentStatus:null,weatherSelection:null,
   destinationWeather:null};
  if(cutoff>at)return {...result,status:'CUTOFF_NOT_REACHED'};
  if(available>cutoff)return {...result,status:'AIRLINE_ORIGINAL_AFTER_CUTOFF'};
  const r=reviewNoaaAtScheduleClock({origin:flightArgs[2],availableAtUtc:flight.assessedAtOriginalDurableClock,
   scheduledDepartureUtc:flight.scheduleDepartureUtc},manifest,new Date(cutoff));
  let decoded=null;
  if(r.tafWholeProductValidityCandidates===1){
   const p=manifest.products.find(x=>x.product==='taf');
   const {row}=latestStationRow(p,r.stationIcao,Date.parse(p.fetchedStartedUtc));
   if(!row)throw Error('Inconsistent original TAF selection');
   decoded=decodeBoundedTafSegment(parseAuditJson(bodies.taf)[p.rows.indexOf(row)],new Date(dep));
  }
  // Destination TAF must cover scheduled arrival, but all original bytes and
  // destination METAR observation age are evaluated at the departure cutoff.
  const destination=reviewNoaaAtScheduleClock({origin:flightArgs[3],
   availableAtUtc:flight.assessedAtOriginalDurableClock,
   scheduledDepartureUtc:flight.scheduleDepartureUtc,
   forecastValidAtUtc:flight.scheduleArrivalUtc},manifest,new Date(cutoff));
  let destinationSegment=null;
  if(destination.tafWholeProductValidityCandidates===1){
   const p=manifest.products.find(x=>x.product==='taf');
   const {row}=latestStationRow(p,destination.stationIcao,Date.parse(p.fetchedStartedUtc));
   if(!row)throw Error('Inconsistent destination TAF selection');
   destinationSegment=decodeBoundedTafSegment(parseAuditJson(bodies.taf)[p.rows.indexOf(row)],new Date(arr));
  }
  return {...result,status:r.status,stationIcao:r.stationIcao,
   destinationWeather:{status:destination.status,stationIcao:destination.stationIcao,
    forecastValidityTargetUtc:flight.scheduleArrivalUtc,
    tafWholeProductCandidates:destination.tafWholeProductValidityCandidates,
    metarObservationCandidates:destination.metarFreshObservationTimeCandidates,
    boundedTafSegmentCandidates:Number(destinationSegment?.values!=null),
    tafSegmentStatus:destinationSegment?.status??null,
    weatherSelection:destination.latestStationRowSelection},
   tafWholeProductCandidates:r.tafWholeProductValidityCandidates,
   metarObservationCandidates:r.metarFreshObservationTimeCandidates,
   boundedTafSegmentCandidates:Number(decoded?.values!=null),
   tafSegmentStatus:decoded?.status??null,weatherSelection:r.latestStationRowSelection};
 });
 return {...base,status:'ORIGINAL_SCHEDULE_AND_WEATHER_REPLAY_RESEARCH_ONLY',horizons,
  note:'Exact historical cutoff replay of one retained provider schedule; not proof of contemporaneous model issue or latest airline schedule version.'};
}
// Explicit retained receipt inventory for one requested route/date. No claim
// that the operator supplied every airline version, no retrospective clock shift.
export function auditFlightScheduleVersions(root,receiptIds,flightArgs,manifest,bodies,{at=Date.now(),allHorizons=false}={}){
 const weather=verifyNoaaOriginalBodies(manifest,bodies);
 const originals=readFlightVersions(root,receiptIds,flightArgs,at);
 return reviewFlightVersions(originals,weather,at,allHorizons,(selected,horizon)=>
  reviewFlightWeather(selected,flightArgs,manifest,bodies,weather,at,allHorizons).horizons.find(h=>h.horizon===horizon));
}
function readFlightVersions(root,receiptIds,flightArgs,at){
 if(!Number.isSafeInteger(at)||at<0)throw Error('Invalid audit clock');
 if(!Array.isArray(receiptIds)||receiptIds.length<1||receiptIds.length>32||
    new Set(receiptIds).size!==receiptIds.length)throw Error('Unique bounded original receipt inventory required');
 return receiptIds.map(id=>({id,...auditSingleFlightOriginal(root,id,flightArgs,{at})}));
}
// Inputs have passed the byte-level original receipt audit. Completion order
// alone is not a reliable ordering of source observations if requests overlap.
// A later durable, non-overlapping request may resolve older ambiguity; an
// original not yet durable at the cutoff must not rewrite an earlier replay.
export function selectFlightReceiptAtCutoff(originals,cutoff){
 const clock=r=>Date.parse(r.assessedAtOriginalDurableClock);
 const start=r=>Date.parse(r.originalRequestedAtUtc);
 if(!Number.isSafeInteger(cutoff)||!Array.isArray(originals)||!originals.length||
    originals.some(r=>!Number.isFinite(clock(r))||!Number.isFinite(start(r))||start(r)>clock(r)))
  throw Error('Invalid flight receipt ordering clocks');
 const available=originals.filter(r=>clock(r)<=cutoff);
 const result={originalsAvailable:available.length,selected:null};
 if(!available.length)return {...result,status:'NO_ORIGINAL_AVAILABLE_AT_REFERENCE_CUTOFF'};
 const latest=Math.max(...available.map(clock));
 const tied=available.filter(r=>clock(r)===latest);
 if(tied.length!==1)return {...result,status:'AMBIGUOUS_LATEST_RECEIPT_CLOCK'};
 const selected=tied[0];
 if(available.some(r=>r!==selected&&clock(r)>start(selected)))
  return {...result,status:'OVERLAPPING_FLIGHT_RECEIPT_REQUESTS_HOLD'};
 return {...result,status:'LATEST_NONOVERLAPPING_RECEIPT',selected};
}
function reviewFlightVersions(originals,weather,at,allHorizons,replay){
 const reference=originals[0],clock=r=>Date.parse(r.assessedAtOriginalDurableClock);
 if(originals.some(r=>!Number.isFinite(clock(r))||clock(r)<clock(reference)))
  throw Error('First receipt must be earliest fixed reference');
 const base={schema:'travnr-pilot-original-schedule-version-cutoffs-v1',receiptCount:originals.length,
  weatherOriginals:weather,completeAirlineVersionInventoryProven:false,
  originalScheduleVersionAuthenticated:false,qualifiedTMinusPredictions:0,customerReady:false,
  modelScoringPerformed:false,providerCallMade:false};
 if(reference.status!=='RETAINED_FUTURE_SCHEDULE_CANDIDATE_ONLY')
  return {...base,status:'HOLD_REFERENCE_SCHEDULE',horizons:[]};
 const departure=Date.parse(reference.scheduleDepartureUtc);
 const horizons=flightWeatherHorizonPlan(departure,allHorizons).map(({horizon,cutoff})=>{
  const result={horizon,cutoffUtc:new Date(cutoff).toISOString(),originalsAvailable:0,weatherReplay:null};
  if(cutoff>at)return {...result,status:'CUTOFF_NOT_REACHED'};
  const choice=selectFlightReceiptAtCutoff(originals,cutoff);
  result.originalsAvailable=choice.originalsAvailable;
  const selected=choice.selected;
  if(!selected)return {...result,status:choice.status};
  if(selected.status!=='RETAINED_FUTURE_SCHEDULE_CANDIDATE_ONLY')
   return {...result,status:'LATEST_ORIGINAL_SCHEDULE_UNQUALIFIED'};
  if(selected.scheduleDepartureUtc!==reference.scheduleDepartureUtc||
     selected.scheduleArrivalUtc!==reference.scheduleArrivalUtc)
   return {...result,status:'SCHEDULE_REVISION_HOLD_AT_FIXED_REFERENCE_CUTOFF',
     selectedOriginalSha256:selected.originalResponse.originalSha256};
  return {...result,status:'UNCHANGED_RETAINED_VERSION_RESEARCH_ONLY',
   selectedOriginalSha256:selected.originalResponse.originalSha256,
   weatherReplay:replay(selected,horizon,cutoff)};
 });
 return {...base,status:'FIXED_REFERENCE_CUTOFF_REPLAY_RESEARCH_ONLY',
  referenceOriginalSha256:reference.originalResponse.originalSha256,horizons};
}
// Select separately per product; only actually available original bodies can
// establish a positive candidate. Legacy missing attempts lack trusted local
// ordering metadata and hold all cutoffs. New observed attempt clocks can
// exclude failures that started strictly after a historical cutoff.
export function selectWeatherInventoryProduct(entries,product,cutoff){
 if(!['taf','metar'].includes(product)||!Number.isSafeInteger(cutoff))
  throw Error('Invalid weather inventory selection scope');
 const items=entries.map((entry,index)=>{
  const p=entry.manifest.products.find(x=>x.product===product);
  return {index,p,start:Date.parse(p.fetchedStartedUtc),end:Date.parse(p.fetchedFinishedUtc),
   durable:Date.parse(p.durableReadbackUtc),ordered:entry.manifest.attemptClockPolicy==='LOCAL_ATTEMPT_CLOCKS_V1'};
 });
 const missing=x=>x.p.status!=='ORIGINAL_FETCHED_RESEARCH_ONLY';
 if(items.some(x=>missing(x)&&(!x.ordered||![x.start,x.end].every(Number.isFinite)||x.start>x.end)))
  return {status:'UNORDERED_MISSING_PRODUCT_ATTEMPT_HOLD',index:null,availableOriginals:0};
 const originals=items.filter(x=>!missing(x)&&x.durable<=cutoff);
 // A locally observed missing attempt starting by the cutoff is a HOLD
 // unless a non-overlapping successful request superseded it by cutoff.
 // Its completion after cutoff does not become an invented durable receipt.
 const eligible=items.filter(x=>missing(x)?x.start<=cutoff:x.durable<=cutoff);
 const count=originals.length;
 if(!eligible.length)return {status:'NO_ORIGINAL_PRODUCT_AVAILABLE_AT_CUTOFF',index:null,availableOriginals:0};
 const latest=Math.max(...eligible.map(x=>x.start));
 const tied=eligible.filter(x=>x.start===latest);
 if(tied.length!==1||eligible.some(x=>x!==tied[0]&&x.end>latest))
  return {status:'AMBIGUOUS_LATEST_PRODUCT_REQUEST_HOLD',index:null,availableOriginals:count};
 if(missing(tied[0]))return {status:'LATEST_OBSERVED_MISSING_PRODUCT_ATTEMPT_HOLD',index:null,availableOriginals:count};
 return {status:'LATEST_AVAILABLE_ORIGINAL_PRODUCT',index:tied[0].index,availableOriginals:count};
}
// Every supplied bundle is independently reverified before selection.
// No merged/fabricated provider manifest is produced. Weather receipts remain
// distinct even when TAF and METAR select different bundle files.
export function auditFlightWeatherInventory(root,receiptIds,flightArgs,bundles,{at=Date.now(),allHorizons=false}={}){
 if(!Array.isArray(bundles)||bundles.length<1||bundles.length>8)
  throw Error('One to eight original NOAA bundles required');
 const entries=bundles.map(b=>({manifest:b.manifest,bodies:b.bodies,source:verifyNoaaOriginalBodies(b.manifest,b.bodies)}));
 const scope=JSON.stringify(noaaRequestedStations(entries[0].manifest));
 if(entries.some(x=>JSON.stringify(noaaRequestedStations(x.manifest))!==scope))
  throw Error('Weather inventory station scope differs');
 const weather={status:'BOUNDED_ORIGINAL_WEATHER_INVENTORY_REVERIFIED_RESEARCH_ONLY',
  suppliedBundles:entries.length,originalFiles:entries.reduce((n,x)=>n+x.source.originalFiles,0),
  sourceRows:entries.reduce((n,x)=>n+x.source.sourceRows,0),
  totalBytes:entries.reduce((n,x)=>n+x.source.totalBytes,0),
  completeWeatherAttemptInventoryProven:false,customerReady:false};
 const originals=readFlightVersions(root,receiptIds,flightArgs,at);
 const result=reviewFlightVersions(originals,weather,at,allHorizons,(selected,horizon,cutoff)=>{
  const out={horizon,cutoffUtc:new Date(cutoff).toISOString(),customerReady:false,
   qualifiedDynamicModelFeatures:0,actualPredictionIssued:false,products:{}};
  const cache=new Map();
  for(const product of ['taf','metar']){
   const choice=selectWeatherInventoryProduct(entries,product,cutoff);
   const base={status:choice.status,availableOriginals:choice.availableOriginals,
    originalBodySha256:null,originalDurableUtc:null,originTimeCandidates:0,destinationTimeCandidates:0};
   if(choice.index===null){out.products[product]=base;continue}
   const b=entries[choice.index],p=b.manifest.products.find(x=>x.product===product);
   if(!cache.has(choice.index))
    cache.set(choice.index,reviewFlightWeather(selected,flightArgs,b.manifest,b.bodies,b.source,at,allHorizons)
     .horizons.find(h=>h.horizon===horizon));
   const r=cache.get(choice.index),d=r.destinationWeather;
   const count=product==='taf'?'tafWholeProductCandidates':'metarObservationCandidates';
   out.products[product]={...base,originalBodySha256:p.originalBodySha256,originalDurableUtc:p.durableReadbackUtc,
    originalFetchStartedUtc:p.fetchedStartedUtc,originSelection:r.weatherSelection[product],
    destinationSelection:d.weatherSelection[product],originTimeCandidates:r[count],destinationTimeCandidates:d[count],
    ...(product==='taf'?{originBoundedTafSegmentCandidates:r.boundedTafSegmentCandidates,
      destinationBoundedTafSegmentCandidates:d.boundedTafSegmentCandidates,
      originTafSegmentStatus:r.tafSegmentStatus,destinationTafSegmentStatus:d.tafSegmentStatus}:{})};
  }
  return out;
 });
 return {...result,schema:'travnr-pilot-original-schedule-weather-inventory-v1',
  weatherInventoryCompleteIndependentlyProven:false};
}
function main(){
 const cli=process.argv.slice(2);
 const allHorizons=cli[0]==='--all-horizons';
 if(allHorizons)cli.shift();
 const [receiptId,...args]=cli;
 if(args.length<6||args.length>20||args.length%2!==0||!receiptId||
    !['fs',''].includes(process.env.LIVE_STORE||''))throw Error('Exact receipt inventory, flight, date, route and one to eight NOAA manifest/originals pairs required');
 const root=process.env.LIVE_DATA_DIR||'pilot-private/live';
 const bundles=[];
 for(let i=4;i<args.length;i+=2)bundles.push(readNoaaOriginalBundle(args[i],args[i+1]));
 const {manifest,bodies}=bundles[0];
 const report=bundles.length>1?auditFlightWeatherInventory(root,receiptId.split(','),args.slice(0,4),bundles,{allHorizons}):
  receiptId.includes(',')?auditFlightScheduleVersions(root,receiptId.split(','),args.slice(0,4),manifest,bodies,{allHorizons}):
  auditFlightWeatherAtCutoffs(root,receiptId,args.slice(0,4),manifest,bodies,{allHorizons});
 console.log(JSON.stringify(report,null,2));
 if(report.horizons.length!==(allHorizons?4:2))process.exitCode=2;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 try{main()}catch{console.error('FLIGHT_WEATHER_CUTOFF_AUDIT_HOLD: inspect existing original receipt, route, NOAA files and clocks; no provider call made.');process.exitCode=2}
