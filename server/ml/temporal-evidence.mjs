// Future optional dynamic-feature admissibility: borrowed scientific principles from
// UV022 Amendment E / Stage14, NOT a live data adapter and NOT used by BTS V1.
// Fail-closed: neither event time nor a joined flight number alone proves as-of availability.
// Preserve millisecond precision exactly. More than three decimal places could
// round a source event across an issue cutoff, and Date.parse normalizes some
// impossible dates (e.g. February 30 or 24:00) rather than rejecting them.
const UTC=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
function time(s) {
 if(typeof s!=='string'||!UTC.test(s))return null;
 const ms=Date.parse(s);
 if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,19)!==s.slice(0,19))return null;
 return ms;
}
export function qualifyPreIssueEvidence(e,ctx) {
 const issue=time(ctx?.issueUtc);
 if(issue===null)return {eligible:false,reason:'ISSUE_UTC_MISSING_OR_INVALID'};
 const issued=time(e?.sourceIssuedUtc),received=time(e?.receivedUtc),available=time(e?.durableAvailableUtc);
 if(issued===null||received===null||available===null)
  return {eligible:false,reason:'SOURCE_CLOCKS_NOT_PROVEN'};
 if(!(issued<=received&&received<=available&&available<=issue))
  return {eligible:false,reason:'AFTER_CUTOFF_OR_REVERSED_AVAILABILITY'};
 if(!e?.sourceReceiptSha256||! /^[a-f0-9]{64}$/.test(e.sourceReceiptSha256))
  return {eligible:false,reason:'SOURCE_RECEIPT_NOT_PROVEN'};
 if(e.kind==='operating_flight_status'){
  if(!ctx.operatingLegId||e.operatingLegId!==ctx.operatingLegId)
   return {eligible:false,reason:'OPERATING_LEG_IDENTITY_MISMATCH'};
 }else if(e.kind==='taf'){
  if(!ctx.airportIcao||ctx.airportIcao!==e.airportIcao)
   return {eligible:false,reason:'FORECAST_STATION_IDENTITY_MISMATCH'};
  const start=time(e.validFromUtc),end=time(e.validUntilUtc),scheduled=time(ctx.scheduledDepartureUtc);
  if(start===null||end===null||scheduled===null||!(start<=scheduled&&scheduled<end))
   return {eligible:false,reason:'FORECAST_NOT_VALID_AT_DEPARTURE'};
 }else if(e.kind==='airport_observation'){
  // This only validates *caller-supplied* clock and identity claims; it is not
  // evidence that an independent provider authenticated those claims.
  const allowed=['kind','sourceIssuedUtc','receivedUtc','durableAvailableUtc',
   'sourceReceiptSha256','airportIcao','observedAtUtc','values'];
  if(Object.keys(e).some(k=>!allowed.includes(k)))
   return {eligible:false,reason:'WEATHER_EVIDENCE_UNSUPPORTED_FIELDS'};
  if(!/^[A-Z]{4}$/.test(ctx.airportIcao||'')||e.airportIcao!==ctx.airportIcao)
   return {eligible:false,reason:'WEATHER_STATION_IDENTITY_MISMATCH'};
  const observed=time(e.observedAtUtc);
  if(observed===null||observed>issued||observed>issue)
   return {eligible:false,reason:'WEATHER_OBSERVATION_CLOCK_UNPROVEN'};
  if(issue-observed>3*60*60_000)
   return {eligible:false,reason:'WEATHER_OBSERVATION_TOO_OLD'};
  const fields=['temperatureF','windSpeedKts','visibilityMiles','dewpointF','windGustKts'];
  const v=e.values;
  if(!v||typeof v!=='object'||Array.isArray(v)||
    Object.keys(v).some(k=>!fields.includes(k))||
    !Number.isFinite(v.temperatureF)||v.temperatureF< -100||v.temperatureF>150||
    !Number.isFinite(v.windSpeedKts)||v.windSpeedKts<0||v.windSpeedKts>200||
    !Number.isFinite(v.visibilityMiles)||v.visibilityMiles<0||v.visibilityMiles>100||
    ![null,undefined].includes(v.dewpointF)&&(!Number.isFinite(v.dewpointF)||v.dewpointF< -100||v.dewpointF>100)||
    ![null,undefined].includes(v.windGustKts)&&(!Number.isFinite(v.windGustKts)||v.windGustKts<0||v.windGustKts>250))
   return {eligible:false,reason:'WEATHER_VALUES_MISSING_OR_OUT_OF_RANGE'};
 }else if(e.kind==='tail_previous_leg'){
  // A prior leg can differ from the target, but requires independent aircraft/
  // operating-leg link proof. Callsign, carrier/date and airport co-location are insufficient.
  if(!ctx.operatingLegId||!e.priorOperatingLegId||
   e.priorOperatingLegId===ctx.operatingLegId||
   !ctx.aircraftIcao24||e.aircraftIcao24!==ctx.aircraftIcao24||
   e.linkVerified!==true||! /^[a-f0-9]{64}$/.test(e.linkEvidenceSha256||''))
    return {eligible:false,reason:'TAIL_CHAIN_LINK_NOT_VERIFIED'};
  const priorArrived=time(e.priorLegArrivalKnownUtc);
  if(priorArrived===null||priorArrived>issued||priorArrived>received||priorArrived>available||priorArrived>issue)
   return {eligible:false,reason:'PRIOR_AIRCRAFT_ARRIVAL_NOT_KNOWN_AS_OF_ISSUE'};
 }else{
  return {eligible:false,reason:'UNSUPPORTED_SOURCE_KIND'};
 }
 return {eligible:true,reason:'CUTOFF_SAFE_RECEIPT_AND_IDENTITY',
  independentPayloadAuthenticationVerifiedByThisFunction:false,
  licensingRightsVerifiedByThisFunction:false};
}
