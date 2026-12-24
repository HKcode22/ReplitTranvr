// Bounded, schedule-only first real provider capture. No scoring or customer action.
import { sourceReceiptFor } from './source-receipt-link.mjs';
const DAY=86400000;
export function parseSingleFlightCapture(args, at=Date.now()) {
  const [flight,date,origin,dest]=args;
  if(args.length!==4||!Number.isSafeInteger(at)||!/^([A-Z0-9]{2})([1-9]\d{0,3})$/.test(flight??'')||
     !/[A-Z]/.test(flight.slice(0,2))||!/^\d{4}-\d{2}-\d{2}$/.test(date??'')||
     !/^[A-Z]{3}$/.test(origin??'')||! /^[A-Z]{3}$/.test(dest??'')||origin===dest)
    throw Error('Expected FLIGHT_NUMBER LOCAL_DEPARTURE_DATE ORIGIN_IATA DEST_IATA');
  const day=Date.parse(date+'T00:00:00Z');
  if(!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==date||
     day<Math.floor(at/DAY)*DAY-DAY||day>Math.floor(at/DAY)*DAY+2*DAY)
    throw Error('Invalid or out-of-scope local departure date');
  return {flight,date,origin,dest};
}
export function singleFlightDailyCap(env) {
  const configured=Number(env.AERODATABOX_DAILY_UNIT_CAP??1200);
  if(!Number.isSafeInteger(configured)||configured<2)throw Error('Existing daily cap does not permit a two-unit flight request');
  // Existing daily ledger still applies; even an explicit HTTP failure cannot
  // reserve a second flight request with this cap. Never loosen a smaller cap.
  return '2';
}
export async function captureSingleFlight({adb,spec,normalize,now=Date.now}) {
  const raw=await adb.flight(spec.flight,spec.date);
  const at=now();
  if(!Number.isSafeInteger(at))throw Error('Invalid capture clock');
  const link=raw===null?null:sourceReceiptFor(raw,'flight',at);
  return assessSingleFlightPayload(raw,{spec,normalize,link,at});
}
// Shared deterministic assessment at the original available clock; no network.
export function assessSingleFlightPayload(raw,{spec,normalize,link,at}){
  if(!Number.isSafeInteger(at))throw Error('Invalid capture clock');
  const base={customerReady:false,qualifiedTMinusPredictions:0,sourceIssueTimeVerified:false,
    independentOperatingIdentityVerified:false,commercialRightsVerifiedByCapture:false,
    scored:false,customerDataAccessed:false};
  if(raw===null)return {...base,status:'NO_PROVIDER_FLIGHT_PAYLOAD',matchingRows:0};
  if(!link)throw Error('Flight original response linkage missing');
  const list=Array.isArray(raw)?raw:[raw];
  const matching=[];
  for(const row of list){
    let leg;
    try{leg=normalize(row,{seenAt:Date.parse(link.receivedAtUtc)});}catch{
      return {...base,status:'FLIGHT_IDENTITY_OR_CLOCK_HOLD',matchingRows:0,originalResponse:link};
    }
    if(!leg||leg.origin!==spec.origin||leg.dest!==spec.dest||
       (leg.flight!==spec.flight&&`${leg.marketing}${leg.digits}`!==spec.flight))continue;
    // A regional callsign prefix plus marketing digits is not a verified
    // operating number. Suffixes and conflicting carrier metadata stay HOLD.
    if(leg.originalDesignatorStatus!=='SAME_CARRIER_DESIGNATOR_CANDIDATE_ONLY')
      return {...base,status:'FLIGHT_IDENTITY_OR_CLOCK_HOLD',matchingRows:0,originalResponse:link};
    // No inferred local timezone, missing country, conflicting schedule or
    // retrospective target may become a future schedule candidate.
    if(!leg.originTz||!leg.key?.endsWith('|'+spec.date)||leg.identityConflict||
       leg.originCountry!=='US'||leg.destCountry!=='US'||!Number.isFinite(leg.schedDep)||
       leg.schedDep<=at||!Number.isFinite(leg.schedArr)||leg.schedArr<=leg.schedDep)
      return {...base,status:'FLIGHT_IDENTITY_OR_CLOCK_HOLD',matchingRows:0,originalResponse:link};
    matching.push(leg);
  }
  if(matching.length!==1)return {...base,status:matching.length?'AMBIGUOUS_FLIGHT_RESPONSE':'NO_MATCHING_FUTURE_FLIGHT',matchingRows:matching.length,originalResponse:link};
  const leg=matching[0];
  // A future scheduled clock does not imply the event is still at risk.
  // Explicit cancellation/uncertain cancellation or an already departed
  // movement must not become a future prediction-source candidate.
  if(leg.cancelled===true||leg.status==='Canceled')
    return {...base,status:'FLIGHT_ALREADY_CANCELLED_IN_ORIGINAL',matchingRows:1,originalResponse:link};
  if(leg.cancelUncertain===true||leg.status==='CanceledUncertain'||
     ['Departed','EnRoute','Approaching','Arrived','Diverted'].includes(leg.status)||
     Number.isFinite(leg.actDep)||Number.isFinite(leg.actArr))
    return {...base,status:'FLIGHT_OPERATION_STATE_HOLD',matchingRows:1,originalResponse:link};
  return {...base,status:'RETAINED_FUTURE_SCHEDULE_CANDIDATE_ONLY',matchingRows:1,originalResponse:link,
    operatingFlightCandidate:leg.flight,departureUtc:new Date(leg.schedDep).toISOString(),
    arrivalUtc:new Date(leg.schedArr).toISOString(),aircraftRegistrationPresent:typeof leg.reg==='string'&&leg.reg.length>0};
}
