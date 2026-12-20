// F026/F029/S005/S014: reviewed, temporary ADSB.lol PRE evidence adapter.
// Uses the existing PRE readReviewedSupplemental callback; no API requests,
// new worker, scheduler, database, raw Packet B fields or physical labels.
// Independent source/leg/rights authentication belongs to the protected owner.
import {createHash} from "node:crypto";
import {createReviewedNoaaWeatherSupplementalReader} from "./noaa-metar.mjs";
import {createReviewedHistoricSupplementalReader} from "./historic-pre.mjs";
import {snapshotReviewedSupplementalReceipt,snapshotReviewedSupplementalScope,reviewedSupplementalHorizonMatches,copyBoundedSourceBytes} from "./receipt.mjs";
import {PRE_FEATURE_SOURCES} from "./pre.mjs";
const need=(x,c)=>{if(!x)throw Error("UV022_ADSB_PRE_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)&&!/^([a-f0-9])\1{63}$/.test(x);
const icao=x=>typeof x==="string"&&/^[A-Z]{4}$/.test(x);
const clock=x=>{
 need(typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x,"CLOCK");
 return Date.parse(x);
};
const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const ownData=(x,k)=>{const d=Object.getOwnPropertyDescriptor(x,k);return d&&d.enumerable===true&&Object.hasOwn(d,"value")?d.value:undefined};
const fields=Object.freeze(["prior_aircraft_adsb_not_ground_reported","prior_aircraft_adsb_position_age_seconds"]);
const digest=x=>createHash("sha256").update(x).digest("hex");

// Mechanical, no-I/O adapter from exact retained ADSB.lol V2 original to
// a TEMPORARY 4-field position candidate. Source timestamp, reported ground
// status and airport proximity are checked; actual same-tail authenticity,
// independently reviewed ODbL use, physical milestones and PRE field-proof
// signing remain external and are NEVER granted by this conversion.
export function compileReviewedAdsbV2PositionCandidate(input){
 const fields=["responseBytes","responseSha256","aircraftIcaoHex","originIcao",
  "originLatitude","originLongitude","maxDistanceKm","fetchedAtUtc",
  "durableReadAtUtc","predictionIssueUtc"];
 need(plain(input),"V2_INPUT_SHAPE");
 const descriptors=Object.getOwnPropertyDescriptors(input);
 need(Reflect.ownKeys(descriptors).length===fields.length&&fields.every(k=>
  descriptors[k]?.enumerable===true&&Object.hasOwn(descriptors[k],"value")),"V2_INPUT_SHAPE");
 const r=Object.fromEntries(fields.map(k=>[k,descriptors[k].value]));
 r.responseBytes=copyBoundedSourceBytes(r.responseBytes,131072);
 need(Buffer.isBuffer(r.responseBytes)&&r.responseBytes.length>=2&&r.responseBytes.length<=131072&&
  sha(r.responseSha256)&&digest(r.responseBytes)===r.responseSha256&&
  typeof r.aircraftIcaoHex==="string"&&/^[0-9a-f]{6}$/.test(r.aircraftIcaoHex)&&
  icao(r.originIcao)&&Number.isFinite(r.originLatitude)&&Math.abs(r.originLatitude)<=90&&
  Number.isFinite(r.originLongitude)&&Math.abs(r.originLongitude)<=180&&
  Number.isFinite(r.maxDistanceKm)&&r.maxDistanceKm>0&&r.maxDistanceKm<=30,"V2_SOURCE_SCOPE");
 const fetched=clock(r.fetchedAtUtc),durable=clock(r.durableReadAtUtc),
  issue=clock(r.predictionIssueUtc);
 need(fetched<=durable,"V2_CUSTODY_CLOCK");
 let body;try{body=JSON.parse(r.responseBytes.toString("utf8"))}
 catch{throw Error("UV022_ADSB_PRE_V2_JSON")}
 need(plain(body)&&Array.isArray(body.ac)&&body.ac.length<=1&&
  Number.isSafeInteger(body.total)&&body.total===body.ac.length&&
  Number.isSafeInteger(body.now)&&body.now>=0&&
  body.ac.every(plain),"V2_RESPONSE");
 const missing=status=>Object.freeze({status,positionBytes:null,positionSha256:null,
  sourceRightsCertifiedHere:false,physicalGateOutCertifiedHere:false,
  independentlyAuthenticated:false,eligibleForPacketB:false,
  providerCalls:0,databaseWrites:0,paidGo:false});
 if(body.ac.length===0)return missing("ADSB_V2_OPTIONAL_MISSING_AS_OF");
 const a=body.ac[0],now=body.now;
 if(a.hex!==r.aircraftIcaoHex||typeof a.lat!=="number"||!Number.isFinite(a.lat)||
    Math.abs(a.lat)>90||typeof a.lon!=="number"||!Number.isFinite(a.lon)||
    Math.abs(a.lon)>180||typeof a.seen_pos!=="number"||!Number.isFinite(a.seen_pos)||
    a.seen_pos<0||a.seen_pos>120||
    !(a.alt_baro==="ground"||typeof a.alt_baro==="number"&&
      Number.isFinite(a.alt_baro)&&a.alt_baro>0&&a.alt_baro<=65000))
  return missing("ADSB_V2_OPTIONAL_MISSING_AS_OF");
 // The aircraft is physically near the independently pinned airport, but
 // that alone never proves the exact inbound/outbound flight-leg link.
 const rad=Math.PI/180,dlat=(a.lat-r.originLatitude)*rad,
  dlon=(a.lon-r.originLongitude)*rad;
 const sinLat=Math.sin(dlat/2),sinLon=Math.sin(dlon/2);
 const arc=sinLat*sinLat+Math.cos(r.originLatitude*rad)*Math.cos(a.lat*rad)*sinLon*sinLon;
 const km=6371.0088*2*Math.asin(Math.min(1,Math.sqrt(Math.max(0,arc))));
 const observed=now-Math.round(a.seen_pos*1000);
 if(km>r.maxDistanceKm||issue<fetched||issue<durable||now>fetched||
    observed<0||observed>now||issue-observed>900000||durable-observed>120000)
  return missing("ADSB_V2_OPTIONAL_MISSING_AS_OF");
 const positionBytes=Buffer.from(JSON.stringify({
  airportIcao:r.originIcao,observedAtUtc:new Date(observed).toISOString(),
  // Provider generation time is not the actual local receipt clock.
  receivedAtUtc:r.fetchedAtUtc,onGround:a.alt_baro==="ground"
 }));
 return Object.freeze({status:"ADSB_V2_TEMPORARY_POSITION_CANDIDATE",
  positionBytes,positionSha256:digest(positionBytes),
  sourceRightsCertifiedHere:false,physicalGateOutCertifiedHere:false,
  independentlyAuthenticated:false,eligibleForPacketB:false,
  providerCalls:0,databaseWrites:0,paidGo:false});
}

// A retained-source readback is necessary but not self-authenticating.
// The protected reader must already have independently checked original leg
// binding, same aircraft, signed policy, source rights, and source custody.
export function compileReviewedAdsbPreReceipt(r){
 r=snapshotReviewedSupplementalReceipt(r);
 need(r&&typeof ownData(r,"memberKey")==="string"&&r.memberKey.length>=5&&r.memberKey.length<=200&&
  icao(ownData(r,"originIcao"))&&Buffer.isBuffer(ownData(r,"positionBytes"))&&
  r.positionBytes.length>0&&r.positionBytes.length<=8192&&
  [r.reviewedPositionSha256,r.reviewedPhysicalAircraftLinkSha256,
   r.reviewedODbLUseReviewSha256,r.reviewedIncomingLegSha256,
   r.reviewedOutgoingLegSha256].every(sha)&&
  r.reviewedIncomingLegSha256!==r.reviewedOutgoingLegSha256&&
  r.independentPhysicalLinkAccepted===true&&r.independentRightsReviewAccepted===true,
  "INDEPENDENT_SCOPE");
 const issue=clock(r.predictionIssueUtc),native=clock(r.selectedNativeTUtc);
 const inAssigned=clock(r.inboundTailAssignmentAvailableAtUtc),
       outAssigned=clock(r.outboundTailAssignmentAvailableAtUtc);
 need(issue<native&&inAssigned<=issue&&outAssigned<=issue,"ASSIGNMENT_NOT_AS_OF");
 need(digest(r.positionBytes)===r.reviewedPositionSha256,"POSITION_BYTES");
 let p;try{p=JSON.parse(r.positionBytes.toString("utf8"))}catch{throw Error("UV022_ADSB_PRE_POSITION_JSON")}
 need(plain(p)&&Reflect.ownKeys(p).length===4&&
  ["airportIcao","observedAtUtc","receivedAtUtc","onGround"].every(k=>ownData(p,k)!==undefined)&&
  icao(p.airportIcao)&&p.airportIcao===r.originIcao&&typeof p.onGround==="boolean",
  "POSITION_SCOPE");
 const observed=clock(p.observedAtUtc),received=clock(p.receivedAtUtc),durable=clock(r.durableReadAtUtc);
 // The position was *received and durably readable* at issue, not
 // retroactively reconstructed from a later query. An ADS-B ground flag
 // is never gate-in/gate-out, wheels-off or a departure delay label.
 if(observed>received||received>durable||durable>issue||
    issue-observed>900000||durable-observed>120000)
  return Object.freeze({status:"ADSB_OPTIONAL_MISSING_AS_OF",observations:Object.freeze([]),
   missingFields:fields,sourceRightsCertifiedHere:false,physicalGateOutCertifiedHere:false,
   providerCalls:0,databaseWrites:0,paidGo:false});
 const common={memberKey:r.memberKey,source:"ADSB_LOL",sourceRecordId:r.reviewedPositionSha256,
  observedAtUtc:p.observedAtUtc,availableAtUtc:r.durableReadAtUtc,
  airportIcao:r.originIcao,reviewedPhysicalAircraftLinkSha256:r.reviewedPhysicalAircraftLinkSha256,
  reviewedODbLUseReviewSha256:r.reviewedODbLUseReviewSha256,
  rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW"};
 const observations=Object.freeze([
  Object.freeze({...common,field:fields[0],value:!p.onGround}),
  Object.freeze({...common,field:fields[1],value:(issue-observed)/1000})
 ]);
 return Object.freeze({status:"ADSB_OPTIONAL_RECEIPTS_READY",observations,
  missingFields:Object.freeze([]),sourceRightsCertifiedHere:false,
  physicalGateOutCertifiedHere:false,providerCalls:0,databaseWrites:0,paidGo:false});
}

// Read-only existing PRE extension. A failed ADS-B read must never veto
// independently eligible FIDS PRE, POST, NOAA, or expiry work.
export function createReviewedAdsbSupplementalReader({readReviewedAdsb}){
 need(typeof readReviewedAdsb==="function","READER_CONFIG");
 return async({claim,permit,fieldNames,signal})=>{
  need(plain(claim)&&plain(permit)&&Array.isArray(fieldNames)&&fieldNames.length<=16&&
   fieldNames.every(f=>typeof f==="string"&&/^[a-z][a-z0-9_]{2,80}$/.test(f))&&
   new Set(fieldNames).size===fieldNames.length&&typeof signal?.aborted==="boolean","READER_SCOPE");
  const selected=new Set(fieldNames.filter(f=>fields.includes(f)));
  if(signal.aborted||!selected.size)return [];
  const scope=snapshotReviewedSupplementalScope(claim,permit);
  need(scope,"READER_SCOPE");
  const raw=await readReviewedAdsb({claim,permit,signal});
  if(signal.aborted||raw===null)return [];
  const r=snapshotReviewedSupplementalReceipt(raw);
  need(r&&r.independentlyAuthenticated===true&&
   r.memberKey===scope.flightInstanceId&&
   r.selectedNativeTUtc===scope.selectedNativeTUtc&&
   r.originIcao===scope.airportIcao&&
   r.manifestSha256===scope.manifestSha256&&
   r.rightsSha256===scope.rightsSha256&&
   reviewedSupplementalHorizonMatches(scope,r),"RECEIPT_BINDING");
  // The original reader may supply the exact independently authenticated
  // V2 bytes instead of a separately materialized position receipt. Both
  // paths retain the same independent physical-leg and ODbL requirements.
  let receipt=r;
  if(Object.hasOwn(r,"responseBytes")){
   need(!Object.hasOwn(r,"positionBytes")&&!Object.hasOwn(r,"reviewedPositionSha256")&&
    r.independentPhysicalLinkAccepted===true&&r.independentRightsReviewAccepted===true&&
    [r.reviewedPhysicalAircraftLinkSha256,r.reviewedODbLUseReviewSha256,
     r.reviewedIncomingLegSha256,r.reviewedOutgoingLegSha256,r.reviewedRequestSha256].every(sha)&&
    r.reviewedIncomingLegSha256!==r.reviewedOutgoingLegSha256,"ORIGINAL_REVIEW_SCOPE");
   const candidate=compileReviewedAdsbV2PositionCandidate({
    responseBytes:r.responseBytes,responseSha256:r.reviewedResponseSha256,
    aircraftIcaoHex:r.aircraftIcaoHex,originIcao:r.originIcao,
    originLatitude:r.originLatitude,originLongitude:r.originLongitude,maxDistanceKm:r.maxDistanceKm,
    fetchedAtUtc:r.fetchedAtUtc,durableReadAtUtc:r.durableReadAtUtc,predictionIssueUtc:r.predictionIssueUtc});
   if(candidate.status!=="ADSB_V2_TEMPORARY_POSITION_CANDIDATE")return [];
   receipt={...r,positionBytes:candidate.positionBytes,reviewedPositionSha256:candidate.positionSha256};
  }
  return compileReviewedAdsbPreReceipt(receipt).observations.filter(x=>selected.has(x.field));
 };
}

// Combine two *existing* receipt readers into ONE PRE callback. Return
// optional peer failures in the existing non-enumerable bounded diagnostic.
// No new original acquisition, retries, authorization or second scheduler.
// The PRE claim and permit are the immutable reviewed selector for all
// independent optional readers. A fast peer may await network/DB I/O while
// another actor mutates the caller's original; every sibling must continue
// against the same exact pre-I/O evidence. This captures ordinary JSON-style
// data without evaluating getters, iterators or inherited capabilities.
const snapshotSupplementalSelection=(value,depth=0,budget={count:0})=>{
 need(++budget.count<=512&&depth<=12,"COMPOSE_SELECTION_SCOPE");
 if(value===null||typeof value==="string"||typeof value==="boolean"||
  typeof value==="number"&&Number.isFinite(value)||value===undefined)return value;
 need(typeof value==="object","COMPOSE_SELECTION_SCOPE");
 const array=Array.isArray(value);
 need(array?Object.getPrototypeOf(value)===Array.prototype:plain(value),"COMPOSE_SELECTION_SCOPE");
 const d=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(d);
 need(keys.length<=256&&keys.every(k=>typeof k==="string"&&
  (array&&k==="length"||d[k].enumerable===true&&Object.hasOwn(d[k],"value")&&
   !["__proto__","constructor","prototype"].includes(k))),"COMPOSE_SELECTION_SCOPE");
 if(array){
  const n=d.length?.value;
  need(Number.isSafeInteger(n)&&n>=0&&n<=256&&keys.length===n+1,
   "COMPOSE_SELECTION_SCOPE");
  const result=[];
  for(let i=0;i<n;i++){
   need(Object.hasOwn(d,String(i)),"COMPOSE_SELECTION_SCOPE");
   result.push(snapshotSupplementalSelection(d[String(i)].value,depth+1,budget));
  }
  return Object.freeze(result);
 }
 const result=Object.create(null);
 for(const k of keys)result[k]=snapshotSupplementalSelection(d[k].value,depth+1,budget);
 return Object.freeze(result);
};
// Source families are the actual signed Packet B 16-feature dictionary.
// A reader returning a sibling family's field must never take first-wins
// precedence over the correct rights-reviewed optional source.
const reviewedFamilies=Object.freeze({
 weather:new Set(Object.keys(PRE_FEATURE_SOURCES).filter(k=>
  ["NOAA_METAR","NOAA_TAF"].includes(PRE_FEATURE_SOURCES[k]))),
 adsb:new Set(Object.keys(PRE_FEATURE_SOURCES).filter(k=>
  PRE_FEATURE_SOURCES[k]==="ADSB_LOL")),
 history:new Set(Object.keys(PRE_FEATURE_SOURCES).filter(k=>
  PRE_FEATURE_SOURCES[k]==="REVIEWED_HISTORIC_CONTEXT"))
});
export function composeReviewedPreSupplementalReaders({readWeather,readAdsb,readHistory}){
 need((readWeather===undefined||typeof readWeather==="function")&&
  (readAdsb===undefined||typeof readAdsb==="function")&&
  (readHistory===undefined||typeof readHistory==="function")&&
  (readWeather!==undefined||readAdsb!==undefined||readHistory!==undefined),"COMPOSE_CONFIG");
 const peers=[["weather",readWeather],["adsb",readAdsb],["history",readHistory]]
  .filter(([,read])=>typeof read==="function");
 // Snapshot one observation; never invoke a reviewed receipt's getter,
 // inherited transport method, hidden key or symbol.
 const snapshotPeer=x=>{
  need(plain(x),"COMPOSE_FIELD");
  const ds=Object.getOwnPropertyDescriptors(x),keys=Reflect.ownKeys(ds);
  need(keys.length>0&&keys.length<=32&&keys.every(k=>typeof k==="string"&&
   ds[k].enumerable===true&&Object.hasOwn(ds[k],"value")),"COMPOSE_FIELD");
  return Object.freeze(Object.fromEntries(keys.map(k=>[k,ds[k].value])));
 };
 // The optional reader owns only an array of independently reviewed data.
 // Never use its iterator, .filter, index getter or array-wide structuredClone.
 // A malicious/missing index is local optional missingness, not lost peers.
 const snapshotRows=raw=>{
  need(Array.isArray(raw)&&Object.getPrototypeOf(raw)===Array.prototype,"COMPOSE_RESULT");
  const len=Object.getOwnPropertyDescriptor(raw,"length")?.value;
  need(Number.isSafeInteger(len)&&len>=0&&len<=16,"COMPOSE_RESULT");
  const rows=[];let partial=false;
  for(let i=0;i<len;i++){
   try{
    const d=Object.getOwnPropertyDescriptor(raw,String(i));
    need(d?.enumerable===true&&Object.hasOwn(d,"value"),"COMPOSE_ROW");
    rows.push(snapshotPeer(d.value));
   }catch{partial=true;}
  }
  const meta=Object.getOwnPropertyDescriptor(raw,"unavailableSources");
  let failures=partial?1:0;
  if(meta){
   if(!Object.hasOwn(meta,"value")||!Number.isSafeInteger(meta.value)||
    meta.value<0||meta.value>2)failures++;
   else failures+=meta.value;
  }
  return {rows,failures};
 };
 return async args=>{
  need(Array.isArray(args?.fieldNames)&&typeof args?.signal?.aborted==="boolean","COMPOSE_SCOPE");
  // Copy one pre-approved field selection BEFORE any optional I/O.
  const requested=Object.freeze(Array.from(args.fieldNames));
  need(requested.length<=16&&requested.every(f=>typeof f==="string"&&
   /^[a-z][a-z0-9_]{2,80}$/.test(f))&&
   new Set(requested).size===requested.length,"COMPOSE_SCOPE");
  const allowed=new Set(requested);
  // Scope is copied and frozen before any source callback starts; the
  // AbortSignal remains live so shutdown is never hidden by the snapshot.
  const readArgs=Object.freeze({
   claim:snapshotSupplementalSelection(args.claim),
   permit:snapshotSupplementalSelection(args.permit),
   fieldNames:requested,signal:args.signal
  });
  // Start independent, requested families together: a slow NOAA read must
  // not postpone ADS-B/history acquisition until the end of its latency.
  // Snapshot each family's rows AS ITS promise resolves; do not leave a fast
  // mutable response exposed while waiting for another source. The existing
  // owner signal/timeout still bounds the wake; no new scheduler, deadline,
  // API request, database role or source authorization is created here.
  // Cancellation before starting optional work is not an admission
  // to query any source, even though the sources are read-only.
  if(args.signal.aborted){
   const empty=[];
   Object.defineProperty(empty,"unavailableSources",{value:0,enumerable:false});
   return empty;
  }
  const selectedPeers=peers.filter(([name])=>
   requested.some(f=>reviewedFamilies[name].has(f)));
  // The PRE owner's own deadline is projected into the NOAA child. This
  // cannot extend the source cutoff or authorize a new retrieval. Preserve
  // legacy direct readers that are not running under a bounded PRE wake.
  const until=Object.getOwnPropertyDescriptor(args,"readUntilMs");
  if(until)need(until.enumerable===true&&Object.hasOwn(until,"value")&&
   Number.isSafeInteger(until.value),"COMPOSE_SCOPE");
  // The outer PRE owner bounds this read. Allow a small portion of that
  // existing budget to project completed peers before the outer timeout.
  // Each child can be stopped independently; a stalled weather read cannot
  // discard an already authenticated ADS-B or history observation.
  const readPeer=async read=>{
   if(!Number.isSafeInteger(args.readUntilMs))return snapshotRows(await read(readArgs));
   const remaining=args.readUntilMs-Date.now();
   if(remaining<=0)throw Error("UV022_SUPPLEMENTAL_READ_TIMEOUT");
   const child=new AbortController(),parent=readArgs.signal;
   let timer,stop;
   const cancelled=new Promise((_,reject)=>{
    stop=()=>{child.abort();reject(Error("UV022_SUPPLEMENTAL_READ_TIMEOUT"))};
    parent.addEventListener("abort",stop,{once:true});
    timer=setTimeout(stop,Math.max(1,remaining-Math.min(50,Math.floor(remaining/10))));
    if(parent.aborted)stop();
   });
   try{
    const result=Promise.resolve().then(()=>child.signal.aborted?null:
     read(Object.freeze({...readArgs,signal:child.signal,readUntilMs:until.value}))).then(snapshotRows);
    return await Promise.race([result,cancelled]);
   }finally{clearTimeout(timer);parent.removeEventListener("abort",stop);}
  };
  const results=await Promise.allSettled(selectedPeers.map(async([,read])=>readPeer(read)));
  const out=[],seen=new Set();let unavailableSources=0;
  // Stable source-family selection is independent of network/DB completion
  // order. A failed optional peer counts once and never erases healthy fields.
  for(let i=0;i<selectedPeers.length;i++){
   if(results[i].status!=="fulfilled"){unavailableSources++;continue}
   const [name]=selectedPeers[i],permitted=reviewedFamilies[name];
   const {rows,failures}=results[i].value;
   const local=new Map(),conflicted=new Set();
   let partial=failures>0;
   for(const x of rows){
    const field=x.field;
    if(typeof field!=="string"||!allowed.has(field)||!permitted.has(field)||
      seen.has(field)||conflicted.has(field)){partial=true;continue}
    if(local.has(field)){
     // Two conflicting same-source observations remain missing.
     local.delete(field);conflicted.add(field);partial=true;
    }else local.set(field,x);
   }
   for(const x of local.values()){out.push(x);seen.add(x.field)}
   unavailableSources+=failures+(partial&&failures===0?1:0);
  }
  Object.defineProperty(out,"unavailableSources",{value:Math.min(unavailableSources,4),enumerable:false});
  return out;
 };
}

// Owner-side PRE adapter connection for the EXISTING PRE lane factory.
// Either use its established readReviewedSupplemental callback unchanged,
// or a named set of independently authenticated temporary NOAA/ADSB readers.
// Never silently add two conflicting sources for the same feature.
export function bindReviewedPreSupplementalConnection({readReviewedSupplemental,reviewedSupplementalSources}={}){
 need(readReviewedSupplemental===undefined||typeof readReviewedSupplemental==="function","CONNECTION_CALLBACK");
 if(reviewedSupplementalSources===undefined)return readReviewedSupplemental;
 need(readReviewedSupplemental===undefined&&plain(reviewedSupplementalSources),"CONNECTION_SCOPE");
 const descriptors=Object.getOwnPropertyDescriptors(reviewedSupplementalSources);
 const keys=Reflect.ownKeys(descriptors),allowed=["readReviewedMetar","readReviewedTaf","readReviewedDestinationTaf","readReviewedAdsb","readReviewedHistory","readHistoricalAsOfRows"];
 need(keys.length>0&&keys.length<=6&&keys.every(k=>typeof k==="string"&&
  allowed.includes(k)&&descriptors[k].enumerable===true&&
  Object.hasOwn(descriptors[k],"value")&&typeof descriptors[k].value==="function"),"CONNECTION_READERS");
 const get=k=>Object.hasOwn(descriptors,k)?descriptors[k].value:undefined;
 const weather=get("readReviewedMetar")||get("readReviewedTaf")||get("readReviewedDestinationTaf")?
  createReviewedNoaaWeatherSupplementalReader({readReviewedMetar:get("readReviewedMetar"),readReviewedTaf:get("readReviewedTaf"),readReviewedDestinationTaf:get("readReviewedDestinationTaf")}):undefined;
 const adsb=get("readReviewedAdsb")?
  createReviewedAdsbSupplementalReader({readReviewedAdsb:get("readReviewedAdsb")}):undefined;
 need(!get("readHistoricalAsOfRows")||get("readReviewedHistory"),"CONNECTION_HISTORY_REVIEW_REQUIRED");
 const history=get("readReviewedHistory")?createReviewedHistoricSupplementalReader({readReviewedHistory:get("readReviewedHistory"),readHistoricalAsOfRows:get("readHistoricalAsOfRows")}):undefined;
 return composeReviewedPreSupplementalReaders({readWeather:weather,readAdsb:adsb,readHistory:history});
}
