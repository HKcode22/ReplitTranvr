// Read-only original-byte flight/registration association at a fixed T-minus cutoff.
// Provider corroboration is not independent airline assignment or verified outcome.
import {readVerifiedOriginalReceipt} from '../server/live/source-receipt-audit.mjs';
import {auditSingleFlightOriginal} from '../server/live/single-flight-original-audit.mjs';
import {legFromAdb,consistentRotationDays} from '../server/live/normalize.mjs';
import {normalizedRegistration,inboundState} from '../server/live/inputs.mjs';
import {localDate,addDays} from '../server/live/util.mjs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

function rows(bytes,seenAt){
 const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 const list=Array.isArray(raw)?raw:[raw];
 if(!list.length||list.length>400)throw Error('Bounded nonempty original row inventory required');
 return list.map(r=>legFromAdb(r,{seenAt}));
}
const candidate=r=>r&&r.originalDesignatorStatus==='SAME_CARRIER_DESIGNATOR_CANDIDATE_ONLY'&&
 !r.identityConflict&&r.originCountry==='US'&&r.destCountry==='US'&&r.originTz&&r.destTz&&
 Number.isFinite(r.schedDep)&&Number.isFinite(r.schedArr)&&r.schedArr>r.schedDep;
export function auditOriginalAircraftRotation(root,flightId,todayId,yesterdayId,flightArgs,{at=Date.now(),horizon=120}={}){
 if(![360,120,90].includes(horizon)||new Set([flightId,todayId,...(yesterdayId?[yesterdayId]:[])]).size!==(yesterdayId?3:2))
  throw Error('Distinct original receipts and declared horizon required');
 const base={schema:'travnr-pilot-original-aircraft-rotation-v1',horizonMinutes:horizon,
  independentlyAuthenticatedAirlineAssignment:false,completeVersionInventoryProven:false,
  commercialRightsVerified:false,qualifiedDynamicModelFeatures:0,qualifiedTMinusPredictions:0,
  modelScoringPerformed:false,providerCallMade:false,customerReady:false,promotionAllowed:false};
 const flight=auditSingleFlightOriginal(root,flightId,flightArgs,{at});
 if(flight.status!=='RETAINED_FUTURE_SCHEDULE_CANDIDATE_ONLY')return {...base,status:'HOLD_NO_UNIQUE_ORIGINAL_FLIGHT'};
 const original=readVerifiedOriginalReceipt(root,flightId,{at});
 if(original.manifest.originalSha256!==flight.originalResponse.originalSha256)throw Error('Flight original changed during replay');
 const cutoff=Date.parse(flight.scheduleDepartureUtc)-horizon*60000;
 const result={...base,cutoffUtc:new Date(cutoff).toISOString(),flightOriginalSha256:original.manifest.originalSha256};
 if(cutoff>at)return {...result,status:'CUTOFF_NOT_REACHED'};
 if(Date.parse(original.manifest.bodyDurableReadbackUtc)>cutoff)return {...result,status:'FLIGHT_ORIGINAL_AFTER_CUTOFF'};
 const targets=rows(original.body,Date.parse(original.manifest.receivedAtUtc)).filter(r=>
   candidate(r)&&r.flight===flightArgs[0]&&r.origin===flightArgs[2]&&r.dest===flightArgs[3]&&
   r.schedDep===Date.parse(flight.scheduleDepartureUtc)&&r.schedArr===Date.parse(flight.scheduleArrivalUtc));
 if(targets.length!==1)return {...result,status:'HOLD_TARGET_IDENTITY'};
 const target=targets[0],reg=normalizedRegistration(target.reg);
 if(!reg)return {...result,status:'HOLD_NO_EXPLICIT_TARGET_REGISTRATION'};
 const day=localDate(target.schedDep,target.originTz);
 function rotation(id,date){
  const r=readVerifiedOriginalReceipt(root,id,{at}),m=r.manifest;
  const expected='/flights/reg/'+encodeURIComponent(reg)+'/'+date+'?dateLocalRole=Departure&withAircraftImage=false&withLocation=false';
  if(m.kind!=='reg'||m.requestPath!==expected||m.httpStatus!==200||m.provider!==original.manifest.provider)
   return {status:'HOLD_ROTATION_REQUEST_SCOPE',rows:null};
  if(Date.parse(m.bodyDurableReadbackUtc)>cutoff)return {status:'ROTATION_ORIGINAL_AFTER_CUTOFF',rows:null};
  // Do not corroborate a newly observed assignment with an older rotation.
  if(Date.parse(m.requestedAtUtc)<Date.parse(original.manifest.bodyDurableReadbackUtc))
   return {status:'ROTATION_REQUEST_PRECEDES_TARGET_ORIGINAL',rows:null};
  let list;
  try{list=rows(r.body,Date.parse(m.receivedAtUtc))}catch{return {status:'HOLD_ROTATION_BODY',rows:null}}
  if(list.some(l=>!candidate(l)||normalizedRegistration(l.reg)!==reg||
    ['actDep','actArr'].some(k=>l[k]!=null&&(!Number.isFinite(l[k])||l[k]>l.seenAt))))
   return {status:'HOLD_ROTATION_ROW_IDENTITY_OR_CLOCK',rows:null};
  return {status:'ROTATION_ORIGINAL_READBACK_ONLY',rows:list,originalSha256:m.originalSha256};
 }
 const today=rotation(todayId,day);
 if(!today.rows)return {...result,status:today.status};
 const yesterday=yesterdayId?rotation(yesterdayId,addDays(day,-1)):null;
 if(yesterday&&!yesterday.rows)return {...result,status:yesterday.status};
 const q=consistentRotationDays(today.rows,yesterday?.rows??null,target,cutoff,day,addDays(day,-1));
 // Existing helper permits missing previous day, but an explicitly provided
 // contradictory previous day must not be silently ignored.
 if(!q.today||(yesterday&&!q.yesterday))return {...result,status:'HOLD_ROTATION_CONSISTENCY'};
 // The rotation was requested after the target original. Its explicit state
 // must not be ignored merely because the scheduled clocks match.
 const current=q.today.find(l=>l.key===target.key);
 if(!current||current.originTz!==target.originTz||current.destTz!==target.destTz)
  return {...result,status:'HOLD_ROTATION_TARGET_CLOCK_SCOPE'};
 if(current.cancelled===true||current.status==='Canceled')
  return {...result,status:'HOLD_ROTATION_TARGET_ALREADY_CANCELLED'};
 if(current.cancelUncertain===true||current.status==='CanceledUncertain'||
    !['Scheduled','Delayed','Boarding','CheckIn','Expected'].includes(current.status)||
    Number.isFinite(current.actDep)||Number.isFinite(current.actArr))
  return {...result,status:'HOLD_ROTATION_TARGET_OPERATION_STATE'};
 const prior=inboundState(target,[...q.today,...(q.yesterday??[])],cutoff);
 return {...result,status:'CORROBORATED_PROVIDER_ROTATION_RESEARCH_ONLY',
   todayOriginalSha256:today.originalSha256,yesterdayOriginalSha256:yesterday?.originalSha256??null,
   todayRows:q.today.length,yesterdayRows:q.yesterday?.length??0,
   predecessorCandidatePresent:Boolean(prior.prevLeg),
   inboundTimingProxyAvailable:!prior.sourceUncertain&&prior.inboundBucket!=='none_known',
   independentlyVerifiedInboundOutcome:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [flight,today,yesterday,horizon,...args]=process.argv.slice(2);
  if(args.length!==4||!['','fs'].includes(process.env.LIVE_STORE||''))throw Error('Invalid scope');
  const r=auditOriginalAircraftRotation(process.env.LIVE_DATA_DIR||'pilot-private/live',flight,today,yesterday==='-'?null:yesterday,args,{horizon:Number(horizon)});
  console.log(JSON.stringify(r,null,2));if(r.status!=='CORROBORATED_PROVIDER_ROTATION_RESEARCH_ONLY')process.exitCode=2;
 }catch{console.error('ORIGINAL_AIRCRAFT_ROTATION_HOLD: inspect retained original scope, clocks and identity; no provider call made.');process.exitCode=2}
}
