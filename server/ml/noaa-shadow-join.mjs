// Audit real NOAA product receipts against a locally observed anonymous schedule.
// This never issues a flight prediction, authenticates a commercial flight feed,
// decodes TAF segment forecast values, or treats an METAR observation as issued TAF.
import {validateProspectiveObservation} from './prospective-observation.mjs';
import {qualifyPreIssueEvidence} from './temporal-evidence.mjs';

export const WEATHER_JOIN_SCHEMA='travnr-pilot-shadow-noaa-time-window-v1';
const SHA=/^[0-9a-f]{64}$/;
const AIRPORTS=Object.freeze({STL:'KSTL',BOS:'KBOS'});
const WINDOWS=Object.freeze([
 ['T_MINUS_24',24*3600000],['T_MINUS_6',6*3600000],['T_MINUS_90',90*60000]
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
 if(r?.schema!=='travnr-pilot-noaa-research-originals-v1'||
    r.status!=='PROSPECTIVE_PUBLIC_SOURCE_CUSTODY_ONLY_NO_MODEL'||
    r.provider!=='NOAA_AWC_EXISTING_PUBLIC_SOURCE'||
    r.customerReady!==false||r.promotionAllowed!==false||
    r.operatingFlightAssociationVerified!==false||
    r.sourceIssueClocksAuthenticatedIndependently!==false||
    r.flightRecordsBound!==0||r.qualifiedTMinusPredictions!==0||
    !Array.isArray(r.products)||r.products.length!==2||
    r.products.map(x=>x?.product).sort().join(',')!=='metar,taf')
  refuse('Unknown/forged source report or missing research-only limits');
 for(const product of r.products){
  if(!Array.isArray(product.rows)||product.rows.length>400)
   refuse('Unbounded or missing product rows');
  if(product.status==='SOURCE_UNAVAILABLE'||product.status==='NO_SOURCE_ROWS'){
   if(product.rows.length!==0||product.originalFile!==null||
      product.originalBytesVerifiedAfterFsync!==false)
    refuse('Missing product has invented original data');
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
     (row.stationIcao!==null&&!/^K[A-Z]{3}$/.test(row.stationIcao||''))||
     typeof row.clockCandidate!=='boolean'||
     row.asOfFlightEligible!==false||
     row.airlineScheduleAuthenticated!==false||
     row.externalPayloadAuthenticationVerified!==false||
     row.sourceRightsCommercialVerified!==false)
    refuse('Row provenance falsely qualified or malformed');
  }
 }
}
export function reviewNoaaForSchedule(observation,sourceReport,decisionTime=new Date()){
 const capture=validateProspectiveObservation(observation);
 validateNoaaSourceReport(sourceReport);
 if(!(decisionTime instanceof Date)||!Number.isFinite(decisionTime.getTime()))
  refuse('Invalid decision clock');
 const decision=decisionTime.toISOString(),now=decisionTime.getTime();
 const at=instant(capture.observedAtUtc),departure=instant(capture.flight.scheduledDepartureUtc);
 if(at===null||departure===null||now<at||now>=departure)
  refuse('Decision clock cannot precede schedule capture or follow departure');
 const leadMs=departure-now;
 const horizonCandidates=WINDOWS.filter(([,ms])=>Math.abs(leadMs-ms)<=15*60000).map(([name])=>name);
 const station=AIRPORTS[capture.flight.origin]||null;
 let tafCandidates=0,metarCandidates=0,sourceOriginalRows=0;
 const unavailable=[];
 for(const product of sourceReport.products){
  if(product.status!=='ORIGINAL_FETCHED_RESEARCH_ONLY'){
   unavailable.push(product.product);continue;
  }
  sourceOriginalRows+=product.rows.length;
  const start=instant(product.fetchedStartedUtc);
  const finished=instant(product.fetchedFinishedUtc);
  const durable=instant(product.durableReadbackUtc);
  if(station===null||start>now||finished>now||durable>now)continue;
  for(const row of product.rows){
   if(row.stationIcao!==station||row.clockCandidate!==true)continue;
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
     scheduledDepartureUtc:capture.flight.scheduledDepartureUtc});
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
 const synthetic=capture.sourceKind==='SYNTHETIC_EXAMPLE';
 return {schema:WEATHER_JOIN_SCHEMA,
  status:station===null?'ABSTAIN_UNSUPPORTED_STATION_RESEARCH_ONLY':
   tafCandidates||metarCandidates?'RESEARCH_SOURCE_TIME_CANDIDATES_NOT_MODEL_FEATURES':
   'RESEARCH_NO_SOURCE_TIME_CANDIDATES',
  stationIcao:station,syntheticSchedule:synthetic,manualScheduleOnly:!synthetic,
  decisionObservedAtUtc:decision,
  leadMinutes:Number((leadMs/60000).toFixed(3)),
  horizonWindowCandidates:horizonCandidates,
  originalSourceRowsInventoried:sourceOriginalRows,
  unavailableProducts:unavailable.sort(),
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
  note:'Actual public NOAA originals can be timestamped, but the local schedule was manual or synthetic. No proof of airline-issued schedule, TAF forecast segment, external rights or operating-leg identity. No risk score.'};
}
