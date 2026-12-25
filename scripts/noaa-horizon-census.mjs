// A fixed-denominator, fictional eight-probe census of real bounded NOAA
// original-source research. Source identity/receipt are checked by the shared
// journal audit; this does not establish a forecast for a genuine flight.
import {writeFileSync} from 'node:fs';
import {readBoundedAuditFile,parseAuditJson,noaaOriginalInventory} from './read-bounded-audit-file.mjs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {prospectiveObservation} from '../server/ml/prospective-observation.mjs';
import {reviewNoaaForSchedule,validateNoaaSourceReport,reviewNoaaAtScheduleClock,noaaRequestedStations,latestStationRow} from '../server/ml/noaa-shadow-join.mjs';
import {verifyNoaaOriginalBodies,reviewVerifiedTafSegment} from './review-noaa-shadow-journal.mjs';
import {decodeBoundedTafSegment} from '../server/ml/taf-segment.mjs';

const HORIZONS=Object.freeze([
 {name:'T_MINUS_24',minutes:1440},{name:'T_MINUS_6',minutes:360},
 {name:'T_MINUS_2',minutes:120},{name:'T_MINUS_90',minutes:90}
]);
const STATIONS=Object.freeze([{origin:'STL',dest:'BOS',station:'KSTL'},
 {origin:'BOS',dest:'STL',station:'KBOS'}]);
export function censusNoaaTafHorizons(manifest,bodies,at=new Date()){
 if(!(at instanceof Date)||!Number.isFinite(at.getTime()))
  throw Error('NOAA_HORIZON_CENSUS_REFUSED: Invalid decision clock');
 const source=verifyNoaaOriginalBodies(manifest,bodies);
 const probes=[],byHorizon={};
 for(const h of HORIZONS)byHorizon[h.name]={
  syntheticProbes:0,wholeProductTimeCandidates:0,boundedDecodedSegments:0,
  metarTimeCandidates:0,tafSegmentAbstentions:0};
 for(const station of STATIONS)for(const horizon of HORIZONS){
  const scheduledDepartureUtc=new Date(at.getTime()+horizon.minutes*60000).toISOString();
  const observation=prospectiveObservation({
   schema:'travnr-pilot-schedule-capture-v1',sourceKind:'SYNTHETIC_EXAMPLE',
   flight:{operatingCarrier:'ZZ',flightNumber:'9999',origin:station.origin,
    dest:station.dest,scheduledDepartureUtc}},at);
  const review=reviewNoaaForSchedule(observation,manifest,at);
  const decoded=reviewVerifiedTafSegment(observation,manifest,bodies,at);
  if(decoded.customerReady!==false||decoded.qualifiedModelFeatureCount!==0||
     review.customerReady!==false||review.qualifiedModelFeatureCount!==0)
   throw Error('NOAA_HORIZON_CENSUS_REFUSED: Unexpected product qualification');
  const group=byHorizon[horizon.name];
  group.syntheticProbes++;
  group.wholeProductTimeCandidates+=review.tafWholeProductValidityCandidates;
  group.metarTimeCandidates+=review.metarFreshObservationTimeCandidates;
  group.boundedDecodedSegments+=Number(decoded.values!==null);
  group.tafSegmentAbstentions+=Number(decoded.values===null);
  probes.push({origin:station.origin,stationIcao:station.station,
   horizon:horizon.name,departureUtc:scheduledDepartureUtc,
   wholeProductTimeCandidate:review.tafWholeProductValidityCandidates===1,
   boundedDecodedSegment:decoded.values!==null,
   segmentStatus:decoded.status,
   latestTafSelection:review.latestStationRowSelection.taf,
   metarTimeCandidate:review.metarFreshObservationTimeCandidates===1});
 }
 const total={syntheticProbes:probes.length,wholeProductTimeCandidates:0,
  boundedDecodedSegments:0,tafSegmentAbstentions:0,metarTimeCandidates:0};
 for(const group of Object.values(byHorizon))for(const k of Object.keys(total).filter(x=>x!=='syntheticProbes'))
  total[k]+=group[k];
 return {schema:'travnr-pilot-public-noaa-eight-synthetic-horizon-census-v2',
  status:'REAL_SOURCE_RESEARCH_ONLY_FICTIONAL_SCHEDULES_NO_ML',
  decisionUtc:at.toISOString(),source,
  sourceBodySha256:manifest.products.filter(p=>p.status==='ORIGINAL_FETCHED_RESEARCH_ONLY')
   .map(p=>({product:p.product,sha256:p.originalBodySha256})).sort((a,b)=>a.product.localeCompare(b.product)),
  total,byHorizon,probes,
  actualFlights:0,actualAirlineScheduleReceipts:0,actualPredictionLabels:0,
  qualifiedModelFeatures:0,modelInferencePerformed:false,
  independentCommercialRightsVerified:false,customerReady:false,
  note:'Exactly two fixed public-source stations times four hypothetical predeparture horizons including T-minus 120 minutes. No real flight, airline schedule, passenger, outcome, licensed provider approval or material-risk estimate. The decoded segment is an as-received *research feasibility* result, not a deployable forecast feature.'};
}
// Source-only station/lead-time validity census. No invented flight identifiers,
// schedules or outcome labels. Target clocks are diagnostic offsets, not
// actual departures. Keep every requested station in the denominator.
export function censusNoaaStationHorizons(manifest,bodies,at=new Date()){
 if(!(at instanceof Date)||!Number.isFinite(at.getTime())||
    !Number.isFinite(at.getTime()+1440*60000)||
    at.getTime()+1440*60000>8640000000000000)
  throw Error('NOAA_STATION_CENSUS_REFUSED: Invalid decision clock');
 const source=verifyNoaaOriginalBodies(manifest,bodies);
 const stations=noaaRequestedStations(manifest);
 const p=manifest.products.find(p=>p.product==='taf');
 const raw=p.status==='ORIGINAL_FETCHED_RESEARCH_ONLY'?parseAuditJson(bodies.taf):[];
 const empty=()=>({stationHorizonProbes:0,wholeProductTimeCandidates:0,boundedDecodedSegments:0,
  metarTimeCandidates:0,tafSegmentAbstentions:0});
 const total=empty(),byHorizon=Object.fromEntries(HORIZONS.map(h=>[h.name,empty()]));
 const probes=[];
 for(const station of stations)for(const h of HORIZONS){
  const target=new Date(at.getTime()+h.minutes*60000);
  const review=reviewNoaaAtScheduleClock({origin:station.slice(1),
   availableAtUtc:at.toISOString(),scheduledDepartureUtc:target.toISOString()},manifest,at);
  let decoded={status:'NO_WHOLE_PRODUCT_TIME_CANDIDATE',values:null};
  if(review.tafWholeProductValidityCandidates===1){
   const {row}=latestStationRow(p,station,Date.parse(p.fetchedStartedUtc));
   if(!row)throw Error('NOAA_STATION_CENSUS_REFUSED: Inconsistent original TAF selection');
   decoded=decodeBoundedTafSegment(raw[p.rows.indexOf(row)],target);
  }
  const whole=review.tafWholeProductValidityCandidates===1,segment=decoded.values!==null,
   metar=review.metarFreshObservationTimeCandidates===1;
  for(const g of [total,byHorizon[h.name]]){
   g.stationHorizonProbes++;g.wholeProductTimeCandidates+=Number(whole);
   g.boundedDecodedSegments+=Number(segment);g.metarTimeCandidates+=Number(metar);
   g.tafSegmentAbstentions+=Number(!segment);
  }
  probes.push({stationIcao:station,horizon:h.name,diagnosticTargetUtc:target.toISOString(),
   wholeProductTimeCandidate:whole,boundedDecodedSegment:segment,segmentStatus:decoded.status,
   tafSelection:review.latestStationRowSelection.taf,metarSelection:review.latestStationRowSelection.metar,
   metarTimeCandidate:metar});
 }
 return {schema:'travnr-pilot-noaa-station-horizon-census-v1',
  status:'ORIGINAL_PUBLIC_WEATHER_STATION_CLOCK_DIAGNOSTIC_ONLY',
  decisionUtc:at.toISOString(),source,requestedStations:[...stations],total,byHorizon,probes,
  sourceBodySha256:manifest.products.filter(p=>p.status==='ORIGINAL_FETCHED_RESEARCH_ONLY')
   .map(p=>({product:p.product,sha256:p.originalBodySha256})).sort((a,b)=>a.product.localeCompare(b.product)),
  actualFlights:0,syntheticFlights:0,actualPredictionLabels:0,qualifiedModelFeatures:0,
  modelInferencePerformed:false,independentCommercialRightsVerified:false,customerReady:false,
  note:'Station-only target clock offsets. Counts are not flights, hazards, independent observations, live forecasts or model features. Repeated METAR candidates across lead times share one decision clock.'};
}
function main(){
 const args=process.argv.slice(2);
 const stationOnly=args[0]==='--station-horizons';
 if(stationOnly)args.shift();
 if(args.length!==3)throw Error('Usage: node scripts/noaa-horizon-census.mjs MANIFEST ORIGINALS_DIR OUTPUT_JSON');
 const [manifestFile,originalsDir,outFile]=args;
 const manifest=parseAuditJson(readBoundedAuditFile(manifestFile,1024*1024));
 const inventory=noaaOriginalInventory(manifest);
 validateNoaaSourceReport(manifest);
 const bodies={};
 for(const {product,filename} of inventory)
  bodies[product]=readBoundedAuditFile(join(originalsDir,filename),1024*1024);
 const result=stationOnly?censusNoaaStationHorizons(manifest,bodies):censusNoaaTafHorizons(manifest,bodies);
 writeFileSync(outFile,JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log((stationOnly?'REAL_NOAA_STATION_HORIZON_CENSUS ':'REAL_NOAA_EIGHT_HORIZON_CENSUS ')+JSON.stringify({
  decisionUtc:result.decisionUtc,total:result.total,byHorizon:result.byHorizon,
  status:result.status,customerReady:result.customerReady}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 try{main()}catch{console.error('NOAA_HORIZON_CENSUS_FAILED: inspect bounded original files, manifest and custody clocks locally.');process.exitCode=1}
