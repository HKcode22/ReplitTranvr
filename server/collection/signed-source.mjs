// Translate the EXISTING frozen day registry and source template, without
// importing legacy runtime or creating a second signed request schema.
// All scope pins, actual run identity, rights interval and operational limits
// must originate from the protected authenticated caller, not packet bytes.
// The SQL prearm/reservation still checks the installed original query.
import {createHash} from "node:crypto";
import {loadProductionBinding} from "./production.mjs";
import {copyBoundedSourceBytes} from "./receipt.mjs";
const h=x=>createHash("sha256").update(x).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const pathOk=x=>typeof x==="string"&&/^data-collection\/phase5\/frozen\/[A-Za-z0-9_.-]{8,125}\.json$/.test(x);
const need=(ok,reason)=>{if(!ok)throw Error("UV022_SIGNED_SOURCE_"+reason)};
const stamp=x=>{const ms=typeof x==="string"?Date.parse(x):NaN;need(Number.isFinite(ms)&&new Date(ms).toISOString()===x,"CLOCK");return ms};
const iso=x=>new Date(x).toISOString();
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const json=(bytes,max)=>{need(Buffer.isBuffer(bytes)&&bytes.length>=100&&bytes.length<=max,"BYTES");try{return JSON.parse(bytes.toString("utf8"))}catch{throw Error("UV022_SIGNED_SOURCE_JSON")}};
export function translateSignedSourceChild({registryBytes,packetBytes,registryPath,packetPath,scope}){
 need(scope&&[scope.registrySha256,scope.manifestSha256,scope.queryDigestSha256,scope.releaseSha256,scope.rightsSha256,scope.providerContractSha256,scope.rangeEvidenceSha256].every(sha)&&int(scope.runDayIndex,1,31)&&typeof scope.githubRunId==="string"&&/^[0-9]{5,25}$/.test(scope.githubRunId)&&scope.githubRunId!=="00000"&&int(scope.maxRangeMinutes,1,360),"PROTECTED_PINS");
 need(pathOk(registryPath)&&pathOk(packetPath)&&registryPath!==packetPath,"PATH");
 registryBytes=copyBoundedSourceBytes(registryBytes,100000);
 packetBytes=copyBoundedSourceBytes(packetBytes,200000);
 const registry=json(registryBytes,100000);
 need(h(registryBytes)===scope.registrySha256&&registry?.schema==="v39.phase5.signed-per-day-source-batch-readonly.v1"&&registry.manifestSha256===scope.manifestSha256&&registry.runDayIndex===scope.runDayIndex&&Array.isArray(registry.entries)&&int(registry.entries.length,1,96),"REGISTRY_PIN");
 const seenPaths=new Set(),seenDigests=new Set();let entry;
 for(const e of registry.entries){
  need(e&&pathOk(e.filePath)&&e.filePath!==registryPath&&sha(e.expectedPacketSha256)&&sha(e.expectedQueryDigestSha256)&&!seenPaths.has(e.filePath)&&!seenDigests.has(e.expectedQueryDigestSha256),"REGISTRY_ENTRY");
  seenPaths.add(e.filePath);seenDigests.add(e.expectedQueryDigestSha256);
  if(e.filePath===packetPath)entry=e;
 }
 const packet=json(packetBytes,200000),p=packet?.plan,q=p?.acquisition,partition=p?.sourcePartition,day=p?.day;
 need(entry&&h(packetBytes)===entry.expectedPacketSha256&&entry.expectedQueryDigestSha256===scope.queryDigestSha256&&packet?.schema==="v39.phase5.github-source-one-query-template.v2"&&packet.manifestSha256===scope.manifestSha256&&packet.queryDigestSha256===scope.queryDigestSha256&&!Object.hasOwn(packet,"githubRunId")&&!Object.hasOwn(packet,"approvedCodeSha"),"CHILD_PIN");
 need(p&&q&&day&&p.reviewedReleaseSha256===scope.releaseSha256&&p.reviewedProviderRightsSha256===scope.rightsSha256&&p.openapiSha256===scope.providerContractSha256&&sha(p.expectedEarlyDrawSha256)&&p.independentlyApprovedSourceAndRetention===true&&p.githubOnlyOwnerApproved===true&&q.runDayIndex===scope.runDayIndex&&day.runDayIndex===q.runDayIndex&&q.apiUnitsPerAttempt===2&&q.maxAttempts===1&&q.providerQueryDirection==="Departure"&&/^[A-Z0-9]{4}$/.test(q.icao??"")&&/^[A-Za-z0-9_.:-]{8,150}$/.test(q.queryKey??"")&&["HUB","MID_A","MID_B","REGIONAL"].includes(q.slot)&&["T-24h","T-6h","T-90m"].includes(q.horizon),"REVIEW_SCOPE");
 // The D1 historical recovery is a distinct expired incident contract,
 // not a prospective substitute for the ordinary signed-day route.
 need(p.day1LaterRecovery===undefined,"HISTORICAL_INCIDENT_NOT_REPLAYABLE");
 need(partition?.schema==="v39.phase5.amendment-c.source-segment-partition.v1"&&partition.reviewedProviderRangeEvidenceSha256===scope.rangeEvidenceSha256&&partition.verifiedProviderMaxRangeMinutes===scope.maxRangeMinutes&&["4h","2x2h","up-to-6h"].includes(partition.windowShape)&&int(partition.segmentIndex,1,2)&&int(partition.partitionIndex,1,360),"PARTITION_SCOPE");
 const parent=stamp(day.scheduledStartUtc),hour=3600000,range=scope.maxRangeMinutes*60000;
 const segments=partition.windowShape==="2x2h"?[[parent,parent+2*hour],[parent+3*hour,parent+5*hour]]:[[parent,parent+(partition.windowShape==="4h"?4:6)*hour]];
 const seg=segments[partition.segmentIndex-1];need(seg,"SEGMENT");
 const from=stamp(q.serviceWindowStartUtc),to=stamp(q.serviceWindowEndUtc),start=stamp(q.scheduledRequestUtc),cutoff=stamp(q.earliestPlannedCutoffUtc);
 const partStart=seg[0]+(partition.partitionIndex-1)*range;
 need(partStart<seg[1]&&from===partStart&&to===Math.min(partStart+range,seg[1])&&from<to,"PARTITION_GEOMETRY");
 need(int(q.maxResponseAndPersistSeconds,1,3600)&&stamp(q.plannedAirportSelectionUtc)<start&&cutoff>start&&q.physicalChargeDayUtc===iso(start).slice(0,10),"DISPATCH_GEOMETRY");
 // Exact existing Stage8 deadline derivation. The actual installed row
 // remains authoritative: sourceScope compares it before V0080 and V0079.
 const end=Math.min(start+60000,cutoff-q.maxResponseAndPersistSeconds*1000-120000);
 need(start<end&&end<=cutoff-120000&&iso(start).slice(0,10)===iso(end).slice(0,10),"HARD_LATEST");
 const c=p.conditionalService;
 let conditionalService;
 if(c!==undefined){
  need(c&&c.reviewedConditionalServiceScope===true&&sha(scope.conditionalProtocolSha256)&&c.protocolSha256===scope.conditionalProtocolSha256&&stamp(c.cohortStartUtc)===parent&&stamp(c.effectiveUtc)<=start,"CONDITIONAL_SCOPE");
  conditionalService={protocolSha256:c.protocolSha256,cohortStartUtc:c.cohortStartUtc};
 }
 // These are explicit already-reviewed runtime custody/transport limits,
 // never chosen from the response or silently inferred from a digest.
 const limits=scope.limits;
 need(limits&&int(limits.timeoutMs,1,q.maxResponseAndPersistSeconds*1000)&&int(limits.maxBodyBytes,1,4194304)&&int(limits.maxRows,1,10000)&&int(limits.sourceAccessSeconds,1,82800)&&stamp(limits.rightsNotAfterUtc)>end,"CUSTODY_LIMITS");
 const frame={opportunityId:scope.queryDigestSha256,manifestSha256:scope.manifestSha256,contractSha256:scope.providerContractSha256,airportIcao:q.icao,fromLocal:p.localFrom,toLocal:p.localTo,direction:"Departure",filters:{withCancelled:true,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false,withLeg:true},dispatchStartMs:start,dispatchEndMs:end,timeoutMs:limits.timeoutMs,maxBodyBytes:limits.maxBodyBytes,maxRows:limits.maxRows};
 const binding={kind:"SOURCE",manifestSha256:scope.manifestSha256,providerContractSha256:scope.providerContractSha256,rightsSha256:scope.rightsSha256,githubRunId:scope.githubRunId,physicalRequestSha256:scope.queryDigestSha256,airportIcao:q.icao,fromLocal:p.localFrom,toLocal:p.localTo,airportIanaTimezone:p.ianaTimezone,plannedSourceFromUtc:q.serviceWindowStartUtc,plannedSourceToUtc:q.serviceWindowEndUtc,dispatchStartUtc:q.scheduledRequestUtc,dispatchEndUtc:iso(end),earlyDrawSha256:p.expectedEarlyDrawSha256,reviewedReleaseSha256:p.reviewedReleaseSha256,runDayIndex:q.runDayIndex,slot:q.slot,horizon:q.horizon,queryKey:q.queryKey,predictionCutoffUtc:q.earliestPlannedCutoffUtc,sourceCustody:{providerApiVersion:p.providerApiVersion,fidsProtocolVersion:p.fidsProtocolVersion,sourceAccessSeconds:limits.sourceAccessSeconds,rightsNotAfterUtc:limits.rightsNotAfterUtc,...(conditionalService?{conditionalService}:{})},frame,frameSha256:h(JSON.stringify(frame))};
 const bytes=Buffer.from(JSON.stringify(binding));
 // Internal derivation pin, not independent permission; original registry
 // and query bytes above were checked against the separately trusted pins.
 return Object.freeze({binding:loadProductionBinding(bytes,h(bytes)),packetSha256:entry.expectedPacketSha256,registrySha256:scope.registrySha256,maxResponseAndPersistSeconds:q.maxResponseAndPersistSeconds,providerCalls:0,independentApprovalCreated:false});
}
