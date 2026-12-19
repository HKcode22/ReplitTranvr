import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {translateSignedSourceChild} from "../server/collection/signed-source.mjs";
const H=x=>x.repeat(64),h=x=>createHash("sha256").update(x).digest("hex");
const registryPath="data-collection/phase5/frozen/day18_registry_signed.json",packetPath="data-collection/phase5/frozen/day18_wsss_t24_signed.json";
const T=Date.parse("2026-12-16T00:00:00.000Z"),iso=x=>new Date(x).toISOString();
function fixture(){
 const scope={manifestSha256:H("a"),queryDigestSha256:H("b"),releaseSha256:H("c"),rightsSha256:H("d"),providerContractSha256:H("e"),rangeEvidenceSha256:H("f"),conditionalProtocolSha256:H("1"),runDayIndex:18,githubRunId:"12345678",maxRangeMinutes:240,limits:{timeoutMs:10000,maxBodyBytes:100000,maxRows:100,sourceAccessSeconds:72000,rightsNotAfterUtc:iso(T+86400000)}};
 const plan={acquisition:{runDayIndex:18,slot:"HUB",horizon:"T-24h",icao:"WSSS",queryKey:"P5_D18_WSSS_T24_PART01",apiUnitsPerAttempt:2,maxAttempts:1,providerQueryDirection:"Departure",serviceWindowStartUtc:iso(T),serviceWindowEndUtc:iso(T+14400000),scheduledRequestUtc:iso(T-86400000-900000),earliestPlannedCutoffUtc:iso(T-86400000),physicalChargeDayUtc:iso(T-86400000-900000).slice(0,10),plannedAirportSelectionUtc:iso(T-86400000-7200000),maxResponseAndPersistSeconds:180},day:{runDayIndex:18,scheduledStartUtc:iso(T)},expectedEarlyDrawSha256:H("2"),reviewedReleaseSha256:scope.releaseSha256,reviewedProviderRightsSha256:scope.rightsSha256,openapiSha256:scope.providerContractSha256,independentlyApprovedSourceAndRetention:true,githubOnlyOwnerApproved:true,sourcePartition:{schema:"v39.phase5.amendment-c.source-segment-partition.v1",reviewedProviderRangeEvidenceSha256:scope.rangeEvidenceSha256,verifiedProviderMaxRangeMinutes:240,windowShape:"4h",segmentIndex:1,partitionIndex:1},localFrom:"2026-12-16T08:00",localTo:"2026-12-16T12:00",ianaTimezone:"Asia/Singapore",providerApiVersion:"1.15.4",fidsProtocolVersion:"v39",conditionalService:{protocolSha256:scope.conditionalProtocolSha256,cohortStartUtc:iso(T),effectiveUtc:iso(T-172800000),reviewedConditionalServiceScope:true}};
 const packet={schema:"v39.phase5.github-source-one-query-template.v2",manifestSha256:scope.manifestSha256,queryDigestSha256:scope.queryDigestSha256,plan};
 const registry={schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",manifestSha256:scope.manifestSha256,runDayIndex:18,entries:[{filePath:packetPath,expectedPacketSha256:"",expectedQueryDigestSha256:scope.queryDigestSha256}]};
 const encode=()=>{const packetBytes=Buffer.from(JSON.stringify(packet));registry.entries[0].expectedPacketSha256=h(packetBytes);const registryBytes=Buffer.from(JSON.stringify(registry));scope.registrySha256=h(registryBytes);return {registryBytes,packetBytes,registryPath,packetPath,scope}};
 return {scope,plan,packet,registry,encode};
}
test("F003/F010 W063: existing signed registry/template translates exact one-use SOURCE geometry and conditional scope",()=>{
 const f=fixture(),r=translateSignedSourceChild(f.encode()),p=r.binding;
 assert.equal(p.physicalRequestSha256,f.scope.queryDigestSha256);assert.equal(p.githubRunId,f.scope.githubRunId);assert.equal(p.end-p.start,60000);assert.equal(p.frame.direction,"Departure");assert.equal(p.sourceCustody.conditionalService.protocolSha256,f.scope.conditionalProtocolSha256);assert.equal(r.providerCalls,0);assert.equal(r.independentApprovalCreated,false);
});
test("F003/F010/F048: altered registry, foreign packet, runtime identity, limits and partition drift never translate",()=>{
 const f=fixture(),base=f.encode();assert.throws(()=>translateSignedSourceChild({...base,packetBytes:Buffer.concat([base.packetBytes,Buffer.from(" ")])}),/CHILD_PIN/);
 assert.throws(()=>translateSignedSourceChild({...base,scope:{...f.scope,registrySha256:H("0")}}),/REGISTRY_PIN/);
 assert.throws(()=>translateSignedSourceChild({...base,scope:{...f.scope,queryDigestSha256:H("0")}}),/CHILD_PIN/);
 assert.throws(()=>translateSignedSourceChild({...base,scope:{...f.scope,githubRunId:"00000"}}),/PROTECTED_PINS/);
 assert.throws(()=>translateSignedSourceChild({...base,scope:{...f.scope,limits:{...f.scope.limits,sourceAccessSeconds:90000}}}),/CUSTODY_LIMITS/);
 for(const change of [x=>x.plan.acquisition.maxAttempts=2,x=>x.plan.sourcePartition.partitionIndex=2,x=>x.plan.conditionalService.protocolSha256=H("0"),x=>x.githubRunId="12345678",x=>x.plan.localFrom="2026-12-16T09:00",x=>x.plan.day1LaterRecovery={}]){const g=fixture();change(g.packet);assert.throws(()=>translateSignedSourceChild(g.encode()));}
 const g=fixture();g.registry.entries.push({...g.registry.entries[0]});assert.throws(()=>translateSignedSourceChild(g.encode()),/REGISTRY_ENTRY/);
});

test("Signed registry and packet use the same private bytes for parsing and pin verification",()=>{
 const input=fixture().encode(),expected=translateSignedSourceChild(input);
 for(const b of [input.registryBytes,input.packetBytes]){
  b.toString=()=>{throw Error("CALLER_DECODE")};b.valueOf=()=>{throw Error("CALLER_COPY")};
 }
 assert.deepEqual(translateSignedSourceChild(input),expected);
});
