// Pilot-only as-of research feature primitive. It does NOT query flight status,
// establish source rights, qualify a production receiver, or serve a live alert.
// Uses ORIGINAL timed event disclosures, never final BTS tail/outcome records.
const HORIZONS=new Set([90,120,360,1440]);
const STATUS=new Set(['CANCELLED','DEPARTURE_DELAY_GE_60','DEPARTED_LT_60','OUTCOME_UNKNOWN']);
function utc(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value))
   throw Error('Original canonical UTC timestamp required');
 const ms=Date.parse(value);
 if(!Number.isFinite(ms)||new Date(ms).toISOString()!==
    (value.length===20?value.slice(0,-1)+'.000Z':value))
   throw Error('Nonexistent or invalid UTC source timestamp');
 return ms;
}
function exact(o,keys,label){
 if(!o||typeof o!=='object'||Array.isArray(o)||
    Object.keys(o).sort().join('|')!==keys.slice().sort().join('|'))
   throw Error(label+' must have exact allowlisted fields');
}
function station(x){return typeof x==='string'&&/^[A-Z]{3}$/.test(x);}
function carrier(x){return typeof x==='string'&&/^[A-Z0-9]{2,3}$/.test(x);}
// A single bounded scored-flight context with timed other-flight source events.
// The sample is from an authorised PRIVATE source stream only in an approved
// future prospective trial; use synthetic events for initial offline tests.
export function researchNetworkPressure(target,receipts,{horizonMinutes,windowMinutes=180}={}){
 exact(target,['operatingLegKey','carrier','origin','dest','scheduledDepartureUtc'],'target');
 if(typeof target.operatingLegKey!=='string'||!target.operatingLegKey||
    !carrier(target.carrier)||!station(target.origin)||!station(target.dest)||
    target.origin===target.dest||!HORIZONS.has(horizonMinutes)||
    !Number.isSafeInteger(windowMinutes)||windowMinutes<30||windowMinutes>1440||
    !Array.isArray(receipts)||receipts.length>10000)
   throw Error('Research-only operating-service/horizon/receipt scope required');
 const scheduled=utc(target.scheduledDepartureUtc);
 const cutoff=scheduled-horizonMinutes*60000,lower=cutoff-windowMinutes*60000;
 const latest=new Map();
 let late=0,old=0,selfExcluded=0,unknown=0;
 for(const r of receipts){
   exact(r,['operatingLegKey','carrier','origin','dest','status',
     'observedAtUtc','publishedAtUtc','receivedAtUtc','durableAtUtc',
     'sourceType','rightsScope'],'source receipt');
   if(typeof r.operatingLegKey!=='string'||!r.operatingLegKey||
       !carrier(r.carrier)||!station(r.origin)||!station(r.dest)||
       !STATUS.has(r.status)||r.sourceType!=='OPERATOR_EVENT_RESEARCH_SHAPE'||
       r.rightsScope!=='RESEARCH_ONLY')
      throw Error('Unapproved or incomplete source event receipt');
   const observed=utc(r.observedAtUtc),published=utc(r.publishedAtUtc),
       received=utc(r.receivedAtUtc),durable=utc(r.durableAtUtc);
   if(!(observed<=published&&published<=received&&received<=durable))
     throw Error('Invalid event issue/receipt/durable chronology');
   if(r.operatingLegKey===target.operatingLegKey){selfExcluded++;continue;}
   if(durable>cutoff){late++;continue;}
   if(observed<lower){old++;continue;}
   // Never allow latest unavailable POST event to suppress the last valid
   // earlier event. Conflicts at the same durable clock are quarantined.
   const prior=latest.get(r.operatingLegKey);
   if(prior&&prior.durable===durable&&
     JSON.stringify(prior.event)!==JSON.stringify(r))
       throw Error('Conflicting same-leg same-time source event');
   if(!prior||durable>prior.durable)latest.set(r.operatingLegKey,{durable,event:r});
 }
 const counts=()=>({known:0,cancelled:0,delayed60:0,negativeConfirmed:0,unknown:0});
 const byCarrier=counts(),byOrigin=counts(),byCarrierOrigin=counts();
 const observe=(bucket,status)=>{
   if(status==='OUTCOME_UNKNOWN'){bucket.unknown++;return;}
   bucket.known++;
   if(status==='CANCELLED')bucket.cancelled++;
   else if(status==='DEPARTURE_DELAY_GE_60')bucket.delayed60++;
   else bucket.negativeConfirmed++;
 };
 for(const {event:r} of latest.values()){
   if(r.carrier===target.carrier)observe(byCarrier,r.status);
   if(r.origin===target.origin)observe(byOrigin,r.status);
   if(r.carrier===target.carrier&&r.origin===target.origin)
     observe(byCarrierOrigin,r.status);
   if(r.status==='OUTCOME_UNKNOWN')unknown++;
 }
 return {
   schema:'travnr-pilot-precutoff-network-pressure-research-v1',
   status:latest.size?'SOURCE_SHAPED_PRE_CUTOFF_HISTORY_ONLY':'NO_ELIGIBLE_SOURCE_RECEIPTS',
   horizonMinutes,windowMinutes,cutoffUtc:new Date(cutoff).toISOString(),
   distinctOtherLegEvents:latest.size,lateReceiptsExcluded:late,
   staleEventReceiptsExcluded:old,selfLegReceiptsExcluded:selfExcluded,
   unknownEventsNotNegatives:unknown,
   byCarrier,byOrigin,byCarrierOrigin,
   receiptsNotIndependentlyAuthenticated:true,
   originalOperatingLegIdentityNotIndependentlyVerified:true,
   originalForecastAndAirlineScheduleIssuesNotVerified:true,
   onlyResearchShapedEventsAccepted:true,
   datasetOrModelTrained:false,customerReady:false,
   livePredictionQualified:false,commercialUseApproved:false
 };
}
