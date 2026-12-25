// Audit real NOAA product receipts against a locally observed anonymous schedule.
// This never issues a flight prediction, authenticates a commercial flight feed,
// decodes TAF segment forecast values, or treats an METAR observation as issued TAF.
import {validateProspectiveObservation} from './prospective-observation.mjs';
import {qualifyPreIssueEvidence} from './temporal-evidence.mjs';

export const WEATHER_JOIN_SCHEMA='travnr-pilot-shadow-noaa-time-window-v1';
const SHA=/^[0-9a-f]{64}$/;
const LEGACY_STATIONS=Object.freeze(['KSTL','KBOS']);
const EXPANDED_STATIONS=Object.freeze(['KSTL','KBOS','KORD','KATL','KDEN','KDFW','KLAX']);
export function noaaRequestedStations(report){
 if(report?.schema==='travnr-pilot-noaa-research-originals-v1'&&!Object.hasOwn(report,'requestedStations'))return LEGACY_STATIONS;
 if(report?.schema==='travnr-pilot-noaa-research-originals-v2'&&
    Array.isArray(report.requestedStations)&&JSON.stringify(report.requestedStations)===JSON.stringify(EXPANDED_STATIONS))
  return EXPANDED_STATIONS;
 throw Error('NOAA_SHADOW_JOIN_REFUSED: Unknown original station scope');
}
const WINDOWS=Object.freeze([
 ['T_MINUS_24',24*3600000],['T_MINUS_6',6*3600000],
 ['T_MINUS_2',2*3600000],['T_MINUS_90',90*60000]
]);
function instant(value){
 if(typeof value!=='string'||!/^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.\d{1,3})?Z$/.test(value))
  return null;
 const date=new Date(value);
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,19)===value.slice(0,19)?
  date.getTime():null;
}
function refuse(message){throw Error('NOAA_SHADOW_JOIN_REFUSED: '+message);}
export function validateNoaaSourceReport(r){
 const stations=noaaRequestedStations(r);
 if(
    r.status!=='PROSPECTIVE_PUBLIC_SOURCE_CUSTODY_ONLY_NO_MODEL'||
    r.provider!=='NOAA_AWC_EXISTING_PUBLIC_SOURCE'||
    r.customerReady!==false||r.promotionAllowed!==false||
    r.operatingFlightAssociationVerified!==false||
    r.sourceIssueClocksAuthenticatedIndependently!==false||
    r.flightRecordsBound!==0||r.qualifiedTMinusPredictions!==0||
    !Array.isArray(r.products)||r.products.length!==2||
    r.products.map(x=>x?.product).sort().join(',')!=='metar,taf')
  refuse('Unknown/forged source report or missing research-only limits');
 const ordered=r.attemptClockPolicy==='LOCAL_ATTEMPT_CLOCKS_V1';
 if(Object.hasOwn(r,'attemptClockPolicy')&&!ordered)refuse('Unknown attempt clock policy');
 for(const product of r.products){
  if(ordered&&(instant(product.fetchedStartedUtc)===null||instant(product.fetchedFinishedUtc)===null||
    new Date(instant(product.fetchedStartedUtc)).toISOString()!==product.fetchedStartedUtc||
    new Date(instant(product.fetchedFinishedUtc)).toISOString()!==product.fetchedFinishedUtc||
    instant(product.fetchedStartedUtc)>instant(product.fetchedFinishedUtc)))
   refuse('Invalid observed attempt clock');
  if(!Array.isArray(product.rows)||product.rows.length>400)
   refuse('Unbounded or missing product rows');
  if(product.status==='SOURCE_UNAVAILABLE'||product.status==='NO_SOURCE_ROWS'){
   if(product.rows.length!==0||product.originalFile!==null||
      product.originalBytesVerifiedAfterFsync!==false)
    refuse('Missing product has invented original data');
   if(ordered&&(product.durableReadbackUtc!==null||product.originalBodySha256!==null||product.originalBytes!==0||
      (product.status==='NO_SOURCE_ROWS'&&product.httpStatus!==204)))
    refuse('Missing attempt falsely claims original custody');
   continue;
  }
  if(product.status!=='ORIGINAL_FETCHED_RESEARCH_ONLY'||
     product.originalFile!==product.product+'.json'||
     product.originalBytesVerifiedAfterFsync!==true||
     !SHA.test(product.originalBodySha256||'')||
     !Number.isInteger(product.originalBytes)||product.originalBytes<1||
     product.originalBytes>1024*1024||
     [product.fetchedStartedUtc,product.fetchedFinishedUtc,
      product.durableReadbackUtc].some(x=>instant(x)===null)||
     instant(product.fetchedStartedUtc)>instant(product.fetchedFinishedUtc)||
     instant(product.fetchedFinishedUtc)>instant(product.durableReadbackUtc))
   refuse('Original product custody/timestamps not verified');
  for(const row of product.rows){
   if(!row||typeof row!=='object'||!SHA.test(row.originalRowSha256||'')||
     (row.stationIcao!==null&&!stations.includes(row.stationIcao))||
     typeof row.clockCandidate!=='boolean'||
     row.asOfFlightEligible!==false||
     row.airlineScheduleAuthenticated!==false||
     row.externalPayloadAuthenticationVerified!==false||
     row.sourceRightsCommercialVerified!==false)
    refuse('Row provenance falsely qualified or malformed');
  }
 }
}
// Select latest identifiable clock before validity/freshness checks. Never
// rescue a newer invalid product with older weather. Conflicting latest
// originals (including unresolved corrections) abstain.
export function latestStationRow(product,station,start){
 const field=product.product==='taf'?'sourceIssuedUtc':'observedAtUtc';
 const rows=product.rows.filter(r=>r.stationIcao===station);
 if(!rows.length)return {row:null,status:'NO_STATION_ROWS'};
 const timed=rows.map(row=>({row,clock:instant(row[field])}));
 if(timed.some(x=>x.clock===null))
  return {row:null,status:'UNRESOLVED_STATION_ROW_CLOCK'};
 const available=timed.filter(x=>x.clock<=start);
 if(!available.length)return {row:null,status:'NO_PRE_FETCH_ROW_CLOCK'};
 // A row issued/observed after the declared fetch-start clock is present in
 // these same retained original bytes. Its order/eligibility is unqualified;
 // do not silently backfill an older row as the latest candidate.
 if(timed.some(x=>x.clock>start))
  return {row:null,status:'NEWER_ROW_AFTER_FETCH_START_HOLD'};
 const latest=Math.max(...available.map(x=>x.clock));
 const tied=available.filter(x=>x.clock===latest).map(x=>x.row);
 const key=r=>JSON.stringify([r.originalRowSha256,r.clockCandidate,
  r.sourceIssuedUtc??null,r.observedAtUtc??null,r.upstreamReceiptUtc??null,
  r.validFromUtc??null,r.validUntilUtc??null]);
 if(new Set(tied.map(key)).size!==1)
  return {row:null,status:'AMBIGUOUS_LATEST_STATION_ROW'};
 const row=tied[0];
 return row.clockCandidate===true?{row,status:'LATEST_ROW_SELECTED'}:
  {row:null,status:'LATEST_ROW_CLOCK_UNQUALIFIED'};
}
export function reviewNoaaForSchedule(observation,sourceReport,decisionTime=new Date()){
 const capture=validateProspectiveObservation(observation);
 const common=reviewNoaaAtScheduleClock({origin:capture.flight.origin,availableAtUtc:capture.observedAtUtc,
  scheduledDepartureUtc:capture.flight.scheduledDepartureUtc},sourceReport,decisionTime);
 const synthetic=capture.sourceKind==='SYNTHETIC_EXAMPLE';
 return {...common,syntheticSchedule:synthetic,manualScheduleOnly:!synthetic,
  note:'Actual public NOAA originals can be timestamped, but the local schedule was manual or synthetic. No proof of airline-issued schedule, TAF forecast segment, external rights or operating-leg identity. No risk score.'};
}
// Clock/airport feasibility only; callers must verify their own schedule custody.
// This helper does not authenticate a provider or grant any feature eligibility.
export function reviewNoaaAtScheduleClock(schedule,sourceReport,decisionTime){
 validateNoaaSourceReport(sourceReport);
 if(typeof schedule?.origin!=='string'||!/^[A-Z]{3}$/.test(schedule.origin))
  refuse('Invalid schedule origin');
 if(!(decisionTime instanceof Date)||!Number.isFinite(decisionTime.getTime()))
  refuse('Invalid decision clock');
 const decision=decisionTime.toISOString(),now=decisionTime.getTime();
 const at=instant(schedule.availableAtUtc),departure=instant(schedule.scheduledDepartureUtc);
 if(at===null||departure===null||now<at||now>=departure)
  refuse('Decision clock cannot precede schedule capture or follow departure');
 // Optional arrival-validity target is distinct from the departure decision clock.
 const validityTarget=schedule.forecastValidAtUtc===undefined?departure:instant(schedule.forecastValidAtUtc);
 if(validityTarget===null||validityTarget<departure)
  refuse('Forecast validity target cannot precede scheduled departure');
 const leadMs=departure-now;
 const horizonCandidates=WINDOWS.filter(([,ms])=>Math.abs(leadMs-ms)<=15*60000).map(([name])=>name);
 const station=noaaRequestedStations(sourceReport).includes('K'+schedule.origin)?'K'+schedule.origin:null;
 let tafCandidates=0,metarCandidates=0,sourceOriginalRows=0;
 const unavailable=[],selection={};
 for(const product of sourceReport.products){
  if(product.status!=='ORIGINAL_FETCHED_RESEARCH_ONLY'){
   unavailable.push(product.product);selection[product.product]='SOURCE_UNAVAILABLE';continue;
  }
  sourceOriginalRows+=product.rows.length;
  const start=instant(product.fetchedStartedUtc);
  const finished=instant(product.fetchedFinishedUtc);
  const durable=instant(product.durableReadbackUtc);
  if(station===null||start>now||finished>now||durable>now){
   selection[product.product]=station===null?'UNSUPPORTED_STATION':'BODY_NOT_AVAILABLE_AT_DECISION';
   continue;
  }
  const selected=latestStationRow(product,station,start);
  selection[product.product]=selected.status;
  if(!selected.row)continue;
  for(const row of [selected.row]){
   if(product.product==='taf'){
    if(instant(row.sourceIssuedUtc)===null||instant(row.sourceIssuedUtc)>start||
       instant(row.validFromUtc)===null||instant(row.validUntilUtc)===null)
     continue;
    const evidence={kind:'taf',sourceIssuedUtc:row.sourceIssuedUtc,
     receivedUtc:product.fetchedFinishedUtc,
     durableAvailableUtc:product.durableReadbackUtc,
     sourceReceiptSha256:product.originalBodySha256,
     airportIcao:station,validFromUtc:row.validFromUtc,
     validUntilUtc:row.validUntilUtc};
    const result=qualifyPreIssueEvidence(evidence,{
     airportIcao:station,issueUtc:decision,
     scheduledDepartureUtc:new Date(validityTarget).toISOString()});
    if(result.eligible&&
       result.independentPayloadAuthenticationVerifiedByThisFunction===false&&
       result.licensingRightsVerifiedByThisFunction===false)tafCandidates++;
   }else if(product.product==='metar'){
    const observed=instant(row.observedAtUtc),upstream=instant(row.upstreamReceiptUtc);
    // Observation and upstream dissemination are NOT source issuance clocks.
    // Never promote an observation proxy to an authenticated TAF forecast.
    if(observed!==null&&upstream!==null&&observed<=upstream&&upstream<=start&&
       now-observed>=0&&now-observed<=3*3600000)metarCandidates++;
   }
  }
 }
 return {schema:WEATHER_JOIN_SCHEMA,
  status:station===null?'ABSTAIN_UNSUPPORTED_STATION_RESEARCH_ONLY':
   tafCandidates||metarCandidates?'RESEARCH_SOURCE_TIME_CANDIDATES_NOT_MODEL_FEATURES':
   'RESEARCH_NO_SOURCE_TIME_CANDIDATES',
  stationIcao:station,
  decisionObservedAtUtc:decision,
  leadMinutes:Number((leadMs/60000).toFixed(3)),
  horizonWindowCandidates:horizonCandidates,
  originalSourceRowsInventoried:sourceOriginalRows,
  unavailableProducts:unavailable.sort(),
  latestStationRowSelection:selection,
  tafWholeProductValidityCandidates:tafCandidates,
  metarFreshObservationTimeCandidates:metarCandidates,
  weatherDecodedFeatureCount:0,qualifiedModelFeatureCount:0,
  scheduleVersionAuthenticatedByAirline:false,
  originalPayloadReverifiedByThisJoin:false,
  independentSourceIssueAuthenticated:false,
  sourceRightsCommercialVerified:false,
  properForecastSegmentValidityVerified:false,
  genuineFlightTMinusQualified:false,
  actualOutcomeLabelAvailable:false,
  modelInferencePerformed:false,customerReady:false,
  note:'Clock and airport feasibility only. No independent schedule or source authentication, model feature admission or risk score.'};
}
