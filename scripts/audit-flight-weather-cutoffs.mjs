// Read-only paired original flight + public weather cutoff evidence.
// Never asserts independent airline schedule issuance, source rights or a score.
import {auditSingleFlightOriginal} from '../server/live/single-flight-original-audit.mjs';
import {reviewNoaaAtScheduleClock,latestStationRow} from '../server/ml/noaa-shadow-join.mjs';
import {verifyNoaaOriginalBodies,readNoaaOriginalBundle} from './review-noaa-shadow-journal.mjs';
import {decodeBoundedTafSegment} from '../server/ml/taf-segment.mjs';
import {parseAuditJson} from './read-bounded-audit-file.mjs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const HORIZONS=[['T_MINUS_6',360],['T_MINUS_2',120]];
export function auditFlightWeatherAtCutoffs(root,receiptId,flightArgs,manifest,bodies,{at=Date.now()}={}){
 if(!Number.isSafeInteger(at)||at<0)throw Error('Invalid audit clock');
 const flight=auditSingleFlightOriginal(root,receiptId,flightArgs,{at});
 const source=verifyNoaaOriginalBodies(manifest,bodies);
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
 const horizons=HORIZONS.map(([horizon,minutes])=>{
  const cutoff=dep-minutes*60000;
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
function main(){
 const [receiptId,...args]=process.argv.slice(2);
 if(args.length!==6||!['fs',''].includes(process.env.LIVE_STORE||''))throw Error('Exact receipt, flight, date, route, NOAA manifest and originals directory required');
 const {manifest,bodies}=readNoaaOriginalBundle(args[4],args[5]);
 const report=auditFlightWeatherAtCutoffs(process.env.LIVE_DATA_DIR||'pilot-private/live',receiptId,args.slice(0,4),manifest,bodies);
 console.log(JSON.stringify(report,null,2));
 if(report.horizons.length!==2)process.exitCode=2;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 try{main()}catch{console.error('FLIGHT_WEATHER_CUTOFF_AUDIT_HOLD: inspect existing original receipt, route, NOAA files and clocks; no provider call made.');process.exitCode=2}
