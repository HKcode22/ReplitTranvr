import {originalReviewedLaterScope} from "../scripts/uv022-prepare-runtime.mjs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {runBoundedProductionSourcePacingPages,advanceProductionSourceScanCursor,readProductionSignedDay,readProductionSignedSourceChild,runStoredProductionSourceChild,readProductionSignedSourceBatch,reconcileAuthenticatedSourcePages,sameCanonicalSignedReviewValue,readProductionSignedLaterPreRoster,createStoredProductionLaterPreInput,createStoredProductionEnrollmentInput,createProductionLaterPreLanes,readProductionSignedT24Roster,createStoredProductionT24PreInput,partitionDetachedReviewPageByReadbackClock,projectAuthenticatedDetachedPostRouteRows,P6_EPOCH_RETIREMENT_REVIEW_SCHEMA,p6AdvanceEpochRetirementPreimage,p6AdvanceEpochInventorySha256,prepareP6AdvanceEpochRetirementPlan,verifyP6AdvanceEpochRetirementPlan,verifyP6AdvanceEpochRetirementMetadata,readProductionP6AdvanceEpochRetirementMetadata} from "../server/collection/signed-day.mjs";
import {runCollectorLanes} from "../server/collection/worker.mjs";
import {buildT24Packet,buildT24Shard} from "../server/collection/t24-producer.mjs";
import {readProductionEnrollmentPacket} from "../server/collection/production.mjs";
import {bindProtectedPreReviewRole} from "../server/collection/protected-runtime.mjs";
import {cfg as packetPolicyFixture} from "./packet-fixture.mjs";
import {conditionalReviewTimingPreimage} from "../scripts/uv022-conditional-review-timing-preview.mjs";
import {loadPacketBPolicy,researchDigest} from "../server/collection/packet.mjs";
const H=x=>x.repeat(64),hash=x=>createHash("sha256").update(x).digest("hex"),T=Date.parse("2026-12-15T06:00:00.000Z"),iso=x=>new Date(x).toISOString();
const {publicKey,privateKey}=generateKeyPairSync("ed25519"),pem=publicKey.export({type:"spki",format:"pem"}).toString();
const trust={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:"phase6_private_reader_login_fixture",reviewedCodeSha:"a".repeat(40),manifestSha256:hash("uv022-signed-day-fixture-manifest"),calendarSha256:H("c"),releaseSha256:H("d"),rightsSha256:hash("uv022-signed-day-fixture-rights"),dayReviewerFingerprintSha256:hash(publicKey.export({type:"spki",format:"der"})),dayReviewerPublicKeyPem:pem};
const entry=(i,lane="SOURCE")=>({lane,runDayIndex:18,shardIndex:i,filePath:"data-collection/phase5/frozen/fixture_"+i+"_registry.json",fileSha256:H("1"),publishedAtUtc:iso(T-2000),notBeforeUtc:iso(T+1000),hardLatestUtc:iso(T+60000),reviewEvidenceSha256:H("2"),sourceRegistryFilePath:lane==="SOURCE"?null:entry(1).filePath,sourceRegistrySha256:lane==="SOURCE"?null:H("1")});
function row(revision,previous,entries,{valid=T+120000,expiry=T+3600000}={}){
 const index={schema:"v39.phase6.run-day-scoped-append-only-index.v1",runDayIndex:18,revision,previousIndexSha256:previous,manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,reviewedCodeSha:trust.reviewedCodeSha,reviewedReleaseSha256:trust.releaseSha256,reviewedRightsSha256:trust.rightsSha256,entries};
 const payload_bytes=Buffer.from(JSON.stringify(index)),content_sha256=hash(payload_bytes);
 const review={schema:"v39.phase6.day-epoch-index-external-review-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_DAY_EPOCH_INDEX_EXTERNAL_REVIEW",runDayIndex:18,indexRevision:revision,indexSha256:content_sha256,previousIndexSha256:previous,reviewedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,releaseSha256:trust.releaseSha256,rightsSha256:trust.rightsSha256,externalReviewEvidenceSha256:H("3"),reviewedAtUtc:iso(T-1000),validUntilUtc:iso(valid),retentionNotAfterUtc:iso(expiry),reviewerPublicKeyFingerprintSha256:trust.dayReviewerFingerprintSha256};
 const signatureBase64=sign(null,Buffer.from(review.audience+":v1\n"+JSON.stringify(review)),privateKey).toString("base64");
 return {run_day_index:18,revision,previous_index_sha256:previous,content_sha256,reviewed_code_sha:trust.reviewedCodeSha,manifest_sha256:trust.manifestSha256,calendar_sha256:trust.calendarSha256,release_sha256:trust.releaseSha256,rights_sha256:trust.rightsSha256,external_review_sha256:H("3"),externally_reviewed_at_utc:new Date(T-1000),retention_not_after_utc:new Date(expiry),committed_at_utc:new Date(T-500),payload_bytes,review_wire_bytes:Buffer.from(JSON.stringify({review,signatureBase64}))};
}
function fixture({head,prior,dbNow=T,claim=false,badRole=false,badAcl=false,final=T+5,rollbackFail=false,selected,packets=[]}={}){
 const calls=[];let releases=0;
 const id={db:"neondb",ver:160016,ro:"on",replica:false,actor:"phase6_private_frozen_reader_v39",login:trust.expectedReaderSessionLogin,now:new Date(dbNow),login_enabled:true,login_super:false,login_createrole:false,login_createdb:false,login_bypass:false,group_login:false,group_super:false,group_bypass:false};
 for(let i=0;i<3;i++){id["acl_"+i+"_select"]=true;for(const p of ["insert","update","delete","truncate"])id["acl_"+i+"_"+p]=false;}
 if(badRole)id.actor="neondb_owner";if(badAcl)id.acl_1_insert=true;
 const res=(v)=>({rowCount:v?1:0,rows:v?[v]:[]});
 const pool={connect:async()=>({release:discard=>{assert.equal(discard,true);releases++},query:async(sql,args=[])=>{
  calls.push(sql);
  if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL"))return res({});
  if(sql==="ROLLBACK"){if(rollbackFail)throw Error("lost rollback");return res({})}
  if(sql.startsWith("SELECT current_database"))return res(id);
  if(sql.includes("signed_run_day_epoch_claim"))return res(claim?{run_day_index:18,first_committed_at_utc:new Date(T-10000)}:null);
  if(sql.includes("ORDER BY revision DESC")){assert.deepEqual(args,[18]);return res(head)}
  if(sql.includes("AND revision=$2")){if(sql.includes("AS review_wire_bytes")){assert.deepEqual(args,[18,selected?.revision]);return res(selected)}assert.deepEqual(args,[18,1]);return res(prior)}
  if(sql.includes("FROM pg_constraint"))return res({n:1});
  if(sql.includes("kind='T24_PRE_DAY_REGISTRY'")){
   const rows=packets.filter(x=>x.kind==="T24_PRE_DAY_REGISTRY"&&x.run_day_index===args[0]&&x.manifest_sha256===args[1]);
   if(sql.includes("sum(octet_length"))return res({n:rows.length,bytes:String(rows.reduce((n,x)=>n+x.payload_bytes.length+x.review_wire_bytes.length,0))});
   return {rowCount:rows.length,rows};
  }
  if(sql.includes("FROM phase6_private.frozen_native_packet_v39")){if(Array.isArray(args[0])){const rows=packets.filter(x=>args[0].includes(x.logical_path)&&x.kind===args[1]);return {rowCount:rows.length,rows}}return res(packets.find(x=>x.logical_path===args[0]&&x.kind===args[1]));}
  if(sql==="SELECT clock_timestamp() AS now")return res({now:new Date(final)});
  throw Error("unexpected SQL");
 }})};return {pool,calls,releases:()=>releases};
}
const read=f=>readProductionSignedDay({pool:f.pool,trust,runDayIndex:18});
test("W074/F034/F048: restricted current append-only index uses actual Ed25519, exact private bytes, one read-only snapshot",async()=>{
 const prior=row(1,null,[entry(1)]),head=row(2,prior.content_sha256,[entry(1),entry(2,"LATER_PRE")]),f=fixture({head,prior}),r=await read(f);
 assert.equal(r.status,"SIGNED_DAY_INDEX_VERIFIED_NO_GO");assert.equal(r.entryCount,2);assert.equal(r.paidGo,false);
 assert.equal(r.privateIndex.entries[1].lane,"LATER_PRE");r.privateIndex.entries.pop();assert.equal(r.privateIndex.entries.length,2);
 assert.ok(!JSON.stringify(r).includes("fixture_1"));assert.equal(f.calls.filter(x=>x.startsWith("BEGIN")).length,1);assert.equal(f.releases(),1);
});
test("F048: wrong signature, changed payload, non-append-only and unrelated role refuse",async()=>{
 const prior=row(1,null,[entry(1)]),head=row(2,prior.content_sha256,[entry(1),entry(2)]);
 const bad={...head,review_wire_bytes:Buffer.from(JSON.stringify({...JSON.parse(head.review_wire_bytes),signatureBase64:Buffer.alloc(64).toString("base64")}))};
 for(const cfg of [{head:bad,prior},{head:{...head,payload_bytes:Buffer.concat([head.payload_bytes,Buffer.from(" ")])},prior},{head:row(2,prior.content_sha256,[entry(3),entry(2)]),prior},{head,prior,badRole:true},{head,prior,badAcl:true},{head,prior,final:T+120000},{head,prior,rollbackFail:true}]){
  const f=fixture(cfg);await assert.rejects(read(f));assert.equal(f.releases(),1);
 }
});
test("F015/F042/F048: missing claimed day never falls back, unclaimed missing distinct, expired review is not current authority",async()=>{
 assert.equal((await read(fixture({claim:true}))).status,"CLAIMED_SIGNED_DAY_INDEX_UNAVAILABLE_NO_REPLAY");
 assert.equal((await read(fixture())).status,"SIGNED_DAY_NOT_PUBLISHED");
 const expired=row(1,null,[entry(1)],{valid:T-600,expiry:T-1});
 assert.equal((await read(fixture({head:expired}))).status,"SIGNED_DAY_INDEX_EXPIRED_NO_REPLAY");
 const stale=row(1,null,[entry(1)],{valid:T-1});
 assert.equal((await read(fixture({head:stale}))).status,"SIGNED_DAY_REVIEW_EXPIRED_NO_REPLAY");
});

const queryKeyPair=generateKeyPairSync("ed25519"),queryFingerprint=hash(queryKeyPair.publicKey.export({type:"spki",format:"der"}));
const sourceTrust={...trust,queryReviewerFingerprintSha256:queryFingerprint,queryReviewerPublicKeyPem:queryKeyPair.publicKey.export({type:"spki",format:"pem"}).toString()};
test("UV022 T-24h: the packet and signed list the producer builds are the ones the collector reads",async()=>{
 const source=sourceFixture(),route=JSON.parse(source.selected.payload_bytes.toString()).entries[0],day=18;
 route.notBeforeUtc=iso(T-2000);route.hardLatestUtc=iso(T-1000);
 const later=generateKeyPairSync("ed25519"),fp=hash(later.publicKey.export({type:"spki",format:"der"})),frame=hash("uv022 frame"),config=hash("uv022 config");
 const selectedTConfig={milestone:"departure.scheduledTime.utc",version:"fixture",artifactHash:hash("uv022 time"),semanticsEvidenceSha256:hash("uv022 time"),verifiedProviderNativeSchedule:true};
 const conditionalScope={protocolSha256:hash("uv022 protocol"),externalContentUseReviewSha256:hash("uv022 contents")};
 const policy={schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,frameSha256:frame,configSha256:config,nativePreFeatureReview:{approved:true,rightsSha256:trust.rightsSha256,externalContentUseReviewSha256:hash("uv022 native review")},conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:trust.rightsSha256,...conditionalScope},nativeLaterReview:{approved:true,nativeT24ReviewApproved:true,independentT24WitnessProtocolReviewed:true,reviewedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",frameSha256:frame,configSha256:config,laterReviewerFingerprintSha256:fp,selectedTConfig,conditionalT24Scope:conditionalScope,maximumPrivateRetentionHours:1,validFromUtc:iso(T-3600000),validUntilUtc:iso(T+3600000)}};
 const policyBytes=Buffer.from(JSON.stringify(policy)),policySha256=hash(policyBytes);
 const facts={frameSha256:frame,configSha256:config,runAndRetentionEvidenceSha256:hash("uv022 retention"),selectedTConfig,maximumPopulationStalenessSeconds:86400,
  contentUseSha256:conditionalScope.externalContentUseReviewSha256,conditionalProtocolSha256:conditionalScope.protocolSha256,standaloneProtocolSha256:hash("uv022 standalone"),
  leadSeconds:{"T-24h":300,"T-6h":300,"T-90m":300},laterReviewerFingerprintSha256:fp};
 const stable=hash("uv022 service"),selectedT=iso(T+1000000+86400000);
 const candidate={manifestSha256:trust.manifestSha256,queryDigestSha256:source.config.queryDigestSha256,expectedSourcePopulationQueryId:"12345678-1234-4234-9234-123456789abc",
  expectedSourceResponseSha256:hash("uv022 response"),runDayIndex:day,slot:"HUB",horizon:"T-24h",airportIcao:"WSSS",flightInstanceId:"leg:g5a:"+stable,
  expectedGithubSourceRunId:"12345678",expectedReviewedReleaseSha256:trust.releaseSha256,expectedReviewedSourceRightsSha256:trust.rightsSha256,
  expectedProviderContractSha256:hash("uv022 contract"),expectedEarlyDrawSha256:hash("uv022 draw"),candidateIdentityTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",
  candidateProtocolSha256:conditionalScope.protocolSha256,candidateStableServiceKeySha256:stable,candidateOperatorFlightNumber:"AA 1",candidateDestinationIcao:"KJFK",
  selectedTNativeUtc:selectedT,sourceAvailableAtUtc:iso(T-2000),sourceBoundAtUtc:iso(T-1500)};
 const build={candidate,facts,codeSha:trust.reviewedCodeSha,builderSha256:hash("uv022 builder"),builderFrozenAtUtc:iso(T-3600000),witnessDocumentSha256:hash("uv022 witness review")};
 assert.throws(()=>buildT24Packet({...build,witnessDocumentSha256:undefined}),/UV022_T24_WITNESS_REVIEW_NOT_APPROVED/);
 assert.throws(()=>buildT24Packet({...build,candidate:{...candidate,horizon:"T-6h"}}),/UV022_T24_CANDIDATE_SCOPE/);
 const item=buildT24Packet(build);
 assert.equal(item.prePermit.reviewedStandaloneLaterNoT24,undefined,"a witnessed flight never says it was not observed");
 const scope={approvedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,conditionalPreScope:conditionalScope};
 const enrolled=await readProductionEnrollmentPacket({bytes:item.bytes,packetSha256:hash(item.bytes)},scope,async()=>true);
 assert.equal(enrolled.key,candidate.flightInstanceId+"|T-24h");
 const shard=(changes={})=>buildT24Shard({items:[item],facts,sourceRoute:route,runDayIndex:day,shardIndex:2,trust,policySha256,
  reviewedAtUtc:iso(T-1000),validUntilUtc:iso(T+1200000),retentionNotAfterUtc:iso(T+1800000),sourceExpiresAtUtc:iso(T+1800000),
  reviewerKeyPem:later.privateKey.export({type:"pkcs8",format:"pem"}),...changes});
 assert.throws(()=>shard({reviewerKeyPem:generateKeyPairSync("ed25519").privateKey.export({type:"pkcs8",format:"pem"})}),/UV022_T24_REVIEWER_KEY/);
 assert.throws(()=>shard({reviewedAtUtc:iso(T+200000),validUntilUtc:iso(T+1200000)}),/UV022_T24_MEMBER_CLOCK/);
 const built=shard();
 const meta=(logical_path,kind,payload_bytes,review_wire_bytes,committed)=>({logical_path,kind,payload_bytes,review_wire_bytes,run_day_index:day,shard_index:2,content_sha256:hash(payload_bytes),reviewed_code_sha:trust.reviewedCodeSha,manifest_sha256:trust.manifestSha256,rights_sha256:trust.rightsSha256,external_review_sha256:built.wireSha256,externally_reviewed_at_utc:new Date(T-1000),retention_not_after_utc:new Date(T+1800000),committed_at_utc:new Date(committed)});
 const rows=[meta(built.registry.path,"T24_PRE_DAY_REGISTRY",built.registry.bytes,built.wire,T-500),meta(built.packets[0].path,"T24_PRE_PACKET",built.packets[0].bytes,null,T-600)];
 const head=row(1,null,[route],{valid:T+2400000,expiry:T+3600000}),f=fixture({head,packets:[source.registry,source.packet,...rows]});
 const read=await readProductionSignedT24Roster({pool:f.pool,trust:sourceTrust,runDayIndex:day,scope,t24Policy:{policyBytes,policySha256,reviewerPublicKeyPem:later.publicKey.export({type:"spki",format:"pem"}).toString()}});
 assert.equal(read.selected,1,JSON.stringify(read));assert.equal(read.rejected,0);assert.equal(read.heldShards,0);
 // Past the list's own validity but still stored: finished, never held.
 const late=fixture({head,packets:[source.registry,source.packet,...rows],dbNow:T+1200001,final:T+1200006});
 const done=await readProductionSignedT24Roster({pool:late.pool,trust:sourceTrust,runDayIndex:day,scope,t24Policy:{policyBytes,policySha256,reviewerPublicKeyPem:later.publicKey.export({type:"spki",format:"pem"}).toString()}});
 assert.equal(done.heldShards,0,JSON.stringify(done));assert.equal(done.selected??0,0);assert.equal(done.elapsedOrExpired,1,JSON.stringify(done));
});

function sourceFixture(){
 const day=18,start=T+10000,end=start+60000,cutoff=start+900000,service=cutoff+86400000,query=H("9"),registryPath="data-collection/phase5/frozen/source_fixture_day18.json",packetPath="data-collection/phase5/frozen/sourceq_fixture_day18.json";
 const scope={githubRunId:"12345678",providerContractSha256:H("7"),rangeEvidenceSha256:H("8"),maxRangeMinutes:240,limits:{timeoutMs:5000,maxBodyBytes:100000,maxRows:100,sourceAccessSeconds:72000,rightsNotAfterUtc:iso(T+172800000)}};
 // Use an exact minute-aligned local service window. The physical SOURCE
 // slot and cutoff are independent signed UTC instants.
 const serviceStart=Math.ceil(service/60000)*60000,serviceEnd=serviceStart+14400000;
 const local=x=>new Date(x+28800000).toISOString().slice(0,16);
 const plan={day:{runDayIndex:day,scheduledStartUtc:iso(serviceStart)},acquisition:{runDayIndex:day,slot:"HUB",horizon:"T-24h",icao:"WSSS",queryKey:"P5_D18_WSSS_T24_PART01",apiUnitsPerAttempt:2,maxAttempts:1,providerQueryDirection:"Departure",serviceWindowStartUtc:iso(serviceStart),serviceWindowEndUtc:iso(serviceEnd),scheduledRequestUtc:iso(start),earliestPlannedCutoffUtc:iso(cutoff),physicalChargeDayUtc:iso(start).slice(0,10),plannedAirportSelectionUtc:iso(T-3600000),maxResponseAndPersistSeconds:120},sourcePartition:{schema:"v39.phase5.amendment-c.source-segment-partition.v1",reviewedProviderRangeEvidenceSha256:scope.rangeEvidenceSha256,verifiedProviderMaxRangeMinutes:240,windowShape:"4h",segmentIndex:1,partitionIndex:1},expectedEarlyDrawSha256:H("6"),reviewedReleaseSha256:trust.releaseSha256,reviewedProviderRightsSha256:trust.rightsSha256,openapiSha256:scope.providerContractSha256,independentlyApprovedSourceAndRetention:true,githubOnlyOwnerApproved:true,localFrom:local(serviceStart),localTo:local(serviceEnd),ianaTimezone:"Asia/Singapore",providerApiVersion:"1.15.4",fidsProtocolVersion:"v39"};
 // Match the exact physical earliest cutoff to the local service start.
 plan.acquisition.earliestPlannedCutoffUtc=iso(serviceStart-86400000);
 const pb=Buffer.from(JSON.stringify({schema:"v39.phase5.github-source-one-query-template.v2",manifestSha256:trust.manifestSha256,queryDigestSha256:query,plan}));
 const rb=Buffer.from(JSON.stringify({schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",manifestSha256:trust.manifestSha256,runDayIndex:day,entries:[{filePath:packetPath,expectedPacketSha256:hash(pb),expectedQueryDigestSha256:query}]}));
 const route={...entry(1),filePath:registryPath,fileSha256:hash(rb),notBeforeUtc:iso(T-100),hardLatestUtc:iso(end+1000)};
 const selected=row(1,null,[route]);
 const meta=(logical_path,kind,payload_bytes,reviewed,committed)=>({logical_path,kind,payload_bytes,content_sha256:hash(payload_bytes),run_day_index:day,shard_index:1,reviewed_code_sha:trust.reviewedCodeSha,manifest_sha256:trust.manifestSha256,rights_sha256:trust.rightsSha256,external_review_sha256:route.reviewEvidenceSha256,externally_reviewed_at_utc:new Date(reviewed),committed_at_utc:new Date(committed),retention_not_after_utc:new Date(T+3600000)});
 const registry=meta(registryPath,"SOURCE_DAY_REGISTRY",rb,T-5000,T-3000);
 const packet=meta(packetPath,"SOURCE_QUERY_PACKET",pb,T-9000,T-8000);
 const r={schema:"v39.phase6.external-source-post-review-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_PRIVATE_SOURCE_POST_REVIEW",kind:packet.kind,logicalPath:packetPath,contentSha256:packet.content_sha256,reviewedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,runDayIndex:day,shardIndex:1,externalReviewEvidenceSha256:packet.external_review_sha256,reviewedAtUtc:iso(T-9000),retentionNotAfterUtc:iso(T+3600000),validUntilUtc:iso(T+120000),reviewerPublicKeyFingerprintSha256:queryFingerprint};
 packet.review_wire_bytes=Buffer.from(JSON.stringify({review:r,signatureBase64:sign(null,Buffer.from(r.audience+":v1\n"+JSON.stringify(r)),queryKeyPair.privateKey).toString("base64")}));
 const routeHash=hash(JSON.stringify(["phase6-reviewed-shard-handoff-v39","SOURCE",day,1,route.filePath,route.fileSha256,null,null,route.notBeforeUtc,route.hardLatestUtc]));
 const config={trust:sourceTrust,runDayIndex:day,indexRevision:1,indexSha256:selected.content_sha256,routingIntentSha256:routeHash,queryDigestSha256:query,scope};
 return {selected,registry,packet,config};
}
test("W063/W074/F034/F048 S038: exact admitted revision, selected private registry and separate Ed25519 query translate in one read",async()=>{
 const s=sourceFixture(),f=fixture({selected:s.selected,packets:[s.registry,s.packet]});
 const r=await readProductionSignedSourceChild({pool:f.pool,...s.config});
 assert.equal(r.status,"SIGNED_SOURCE_CHILD_BOUND_NO_GO");assert.equal(r.privateBinding.physicalRequestSha256,s.config.queryDigestSha256);assert.equal(r.providerCalls,0);assert.equal(r.paidGo,false);
 assert.equal(f.calls.filter(x=>x.includes("FROM phase6_private.frozen_native_packet_v39")).length,2);
 assert.equal(f.calls.filter(x=>x.startsWith("BEGIN")).length,1);assert.equal(f.calls.filter(x=>x.includes("ORDER BY revision DESC")).length,0);
 assert.ok(!JSON.stringify(r).includes(s.config.queryDigestSha256));assert.equal(f.releases(),1);
});
test("F003/F034/F048: invalid selected query, registry, reviewer or exact revision never produces a binding",async()=>{
 for(const type of ["missing","signature","hash","foreign","expired","wrongRoute","wrongIndex","wrongKey"]){
  const s=sourceFixture();
  if(type==="signature"){const w=JSON.parse(s.packet.review_wire_bytes);w.signatureBase64=Buffer.alloc(64).toString("base64");s.packet.review_wire_bytes=Buffer.from(JSON.stringify(w))}
  if(type==="hash")s.registry.payload_bytes=Buffer.concat([s.registry.payload_bytes,Buffer.from(" ")]);
  if(type==="foreign")s.packet.shard_index=2;
  if(type==="expired")s.packet.retention_not_after_utc=new Date(T-1);
  if(type==="wrongRoute")s.config.routingIntentSha256=H("0");
  if(type==="wrongIndex")s.config.indexSha256=H("0");
  if(type==="wrongKey")s.config.trust={...sourceTrust,queryReviewerPublicKeyPem:pem};
  const f=fixture({selected:s.selected,packets:type==="missing"?[s.registry]:[s.registry,s.packet]});
  await assert.rejects(readProductionSignedSourceChild({pool:f.pool,...s.config}));assert.equal(f.releases(),1);
 }
});

test("F003/F034: unauthenticated stored child never opens a SOURCE writer or provider",async()=>{
 const s=sourceFixture(),f=fixture({selected:s.selected,packets:[s.registry,s.packet]});let writes=0;
 const runtime={signal:new AbortController().signal,pool:{connect:async()=>{writes++;throw Error("forbidden")}}};
 const r=await runStoredProductionSourceChild({reader:{pool:f.pool,...s.config,indexSha256:H("0")},runtime});
 assert.equal(r.status,"SIGNED_SOURCE_CHILD_UNVERIFIED_NO_REPLAY");assert.equal(writes,0);assert.equal(r.originalVerified,false);
});

function laterFixture(horizon8="T-6h"){
 const s=sourceFixture(),source=JSON.parse(s.selected.payload_bytes).entries[0],scope={approvedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,independentlyApprovedStandaloneProtocolSha256:H("6")};
 const registryPath="data-collection/phase5/frozen/later_fixture_day18.json",evidence=H("4");
 const permit=(i)=>({manifestSha256:trust.manifestSha256,expectedReviewedSourceRightsSha256:trust.rightsSha256,expectedReviewedReleaseSha256:trust.releaseSha256,runDayIndex:18,queryDigestSha256:s.config.queryDigestSha256,flightInstanceId:"leg:p5v1:"+H(i),horizon:i==="8"?horizon8:"T-6h",selectedTNativeUtc:iso(T+(i==="8"&&horizon8==="T-90m"?5400000:21600000)+60000),expectedSourcePopulationQueryId:"12345678-1234-4234-9234-123456789012",identityEvidenceTier:"PROVIDER_NATIVE_OPERATING_LEG",externalNativeTPhysicalLegAndSourceUseReviewed:true,reviewedStandaloneLaterNoT24:{fixture:true}});
 const packets=["5","8"].map(i=>{const v=permit(i),bytes=Buffer.from(JSON.stringify({schema:"v39.phase5.github-standalone-later-pre-asof-reviewed.v2",reviewedCodeSha:scope.approvedCodeSha,reviewArtifactSha256:H("7"),independentlyReviewedLaterWithoutT24AsOfAttested:true,prePermit:v,...(i==="5"?{}:{phase7FieldProof:{fixture:true}})}));return {...s.registry,kind:"LATER_PRE_PACKET",logical_path:"data-collection/phase5/frozen/later_member_"+i+".json",shard_index:2,content_sha256:hash(bytes),payload_bytes:bytes,external_review_sha256:evidence,externally_reviewed_at_utc:new Date(T-4800),committed_at_utc:new Date(T-4500)};});
 const entries=packets.map(r=>{const p=JSON.parse(r.payload_bytes).prePermit;return {filePath:r.logical_path,expectedPacketSha256:r.content_sha256,expectedQueryDigestSha256:p.queryDigestSha256,expectedFlightInstanceId:p.flightInstanceId,expectedHorizon:p.horizon,expectedSelectedTNativeUtc:p.selectedTNativeUtc,expectedSourcePopulationQueryId:p.expectedSourcePopulationQueryId}});
 const bytes=Buffer.from(JSON.stringify({schema:"v39.phase5.signed-later-pre-day-registry.v1",manifestSha256:trust.manifestSha256,reviewedCodeSha:scope.approvedCodeSha,sourceDayRegistrySha256:source.fileSha256,sourceDayRegistryFilePath:source.filePath,runDayIndex:18,shardIndex:2,entries}));
 const registry={...s.registry,kind:"LATER_PRE_DAY_REGISTRY",logical_path:registryPath,shard_index:2,content_sha256:hash(bytes),payload_bytes:bytes,external_review_sha256:evidence};
 const route={...entry(2,"LATER_PRE"),filePath:registryPath,fileSha256:registry.content_sha256,sourceRegistryFilePath:source.filePath,sourceRegistrySha256:source.fileSha256,reviewEvidenceSha256:evidence,notBeforeUtc:iso(T+1000),hardLatestUtc:iso(T+60000)};
 // An expired SOURCE dispatch window does not prevent a valid later read.
 source.notBeforeUtc=iso(T-1800);source.hardLatestUtc=iso(T-100);
 return {head:row(1,null,[source,route]),packets:[s.registry,registry,...packets],scope,packetsOnly:packets};
}
test("S199: an attestation horizon scope removes out-of-scope members before selection, production scope unchanged",async()=>{
 const s=laterFixture("T-90m"),f=fixture(s),config={pool:f.pool,trust,runDayIndex:18,shardIndex:2,scope:s.scope};
 const all=await readProductionSignedLaterPreRoster(config);assert.equal(all.selected,2);
 const scoped=await readProductionSignedLaterPreRoster({...config,attestHorizons:["T-6h"]});assert.equal(scoped.status,"SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO");assert.equal(scoped.selected,1);assert.equal(scoped.privateEntries.length,1);assert.equal(JSON.parse(scoped.privateEntries[0].bytes.toString("utf8")).prePermit.horizon,"T-6h");
 await assert.rejects(readProductionSignedLaterPreRoster({...config,attestHorizons:["T-24h"]}),/LATER_HORIZON_SCOPE/);
});
test("F026 W064/W065 S019: exact signed later registry reads one batch, excludes bad peers and carries its review expiry",async()=>{
 const s=laterFixture(),f=fixture(s),config={pool:f.pool,trust,runDayIndex:18,shardIndex:2,scope:s.scope};
 const r=await readProductionSignedLaterPreRoster(config);assert.equal(r.status,"SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO");assert.equal(r.selected,2);assert.equal(r.rejected,0);assert.equal(r.providerCalls,0);assert.equal(f.calls.filter(x=>x.includes("FROM phase6_private.frozen_native_packet_v39")).length,3);assert.equal(f.calls.filter(x=>x.startsWith("BEGIN")).length,1);assert.ok(!JSON.stringify(r).includes(s.packetsOnly[0].content_sha256));
 const input=createStoredProductionLaterPreInput(config),opts={limit:96,signal:new AbortController().signal};
 assert.equal(await input.authenticatePacket({bytes:s.packetsOnly[0].payload_bytes,packetSha256:s.packetsOnly[0].content_sha256,scope:s.scope}),false);
 const entries=await input.readReviewedEntries(opts);assert.equal(entries.length,2);assert.equal(Object.hasOwn(JSON.parse(entries.find(x=>x.packetSha256===s.packetsOnly[0].content_sha256).bytes),"phase7FieldProof"),false);
 assert.deepEqual(await input.authenticatePacket({...entries[0],scope:s.scope}),{authenticated:true,validUntilMs:T+60000});
 assert.equal(await input.authenticatePacket({...entries[0],bytes:Buffer.from("wrong"),scope:s.scope}),false);
 assert.equal(await input.authenticatePacket({...entries[0],scope:{...s.scope,independentlyApprovedStandaloneProtocolSha256:H("0")}}),false);
 s.packetsOnly[0].payload_bytes=Buffer.from("tampered");
 const bad=await readProductionSignedLaterPreRoster({...config,pool:fixture(s).pool});assert.equal(bad.selected,1);assert.equal(bad.rejected,1);
 const absent=await readProductionSignedLaterPreRoster({...config,pool:fixture({...s,packets:s.packets.slice(0,2)}).pool});assert.equal(absent.selected,0);assert.equal(absent.rejected,2);
 await assert.rejects(readProductionSignedLaterPreRoster({...config,shardIndex:3}),/LATER_ROUTE/);
});

function calendarFixture(){
 const dayPlans=Array.from({length:31},(_,i)=>{
  const day=i+1,at=day===18?T:T+day*86400000;
  return Buffer.from(JSON.stringify({schema:"v39.phase6.reviewed-future-day-source-plan.v1",runDayIndex:day,templates:Array.from({length:12},()=>({runDayIndex:day,horizon:"T-6h",scheduledRequestUtc:iso(at-60000),earliestPlannedCutoffUtc:iso(at+60000),serviceWindowEndUtc:iso(at+21600000+180000)}))}));
 });
 const policyBytes=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,releaseSha256:trust.releaseSha256,rightsSha256:trust.rightsSha256,validFromUtc:iso(T-86400000),validUntilUtc:iso(T+30000),dayPlanSha256s:dayPlans.map((b,i)=>({runDayIndex:i+1,sha256:hash(b)}))}));
 return {policyBytes,policySha256:hash(policyBytes),dayPlans};
}
test("F026/F048 W064 S019: smaller review page rotates exact signed peers without widening authority or refusing whole shard",async()=>{
 const s=laterFixture(),calendar=calendarFixture(),f=fixture(s),input=createStoredProductionLaterPreInput({pool:f.pool,trust,scope:s.scope,calendar,selectionPurpose:"ENROLLMENT"});
 const opts={limit:1,signal:new AbortController().signal};
 const a=await input.readReviewedEntries(opts);assert.equal(a.length,1);assert.equal(input.selectionSummary().deferredMembers,1);
 const b=await input.readReviewedEntries(opts);assert.equal(b.length,1);assert.notEqual(a[0].packetSha256,b[0].packetSha256);
 assert.equal(await input.authenticatePacket({...a[0],scope:s.scope}),false);
 assert.equal((await input.authenticatePacket({...b[0],scope:s.scope})).authenticated,true);
 assert.equal((await input.readReviewedEntries(opts))[0].packetSha256,a[0].packetSha256);
 // Explicit diagnostic shard execution also honors the signed notBefore.
 const early=await readProductionSignedLaterPreRoster({pool:f.pool,trust,scope:s.scope,runDayIndex:18,shardIndex:2,selectionPurpose:"PRE_EXECUTION"});
 assert.equal(early.selected,0);
});
test("F026/F048 S019: PREPARE day scan retries a failed live roster before rotating independent days",async()=>{
 const s=laterFixture(),calendar=calendarFixture(),policy=JSON.parse(calendar.policyBytes);
 // Two independently prospective study days are active at this DB clock.
 // Day 17 is absent after a transient checkout; Day 18 has a valid
 // signed current roster. An unobserved Day 17 must not be skipped.
 const planned=JSON.parse(calendar.dayPlans[16]);
 planned.templates=planned.templates.map(t=>({...t,scheduledRequestUtc:iso(T-60000),earliestPlannedCutoffUtc:iso(T+60000),serviceWindowEndUtc:iso(T+21600000+180000)}));
 calendar.dayPlans[16]=Buffer.from(JSON.stringify(planned));
 policy.dayPlanSha256s[16].sha256=hash(calendar.dayPlans[16]);
 calendar.policyBytes=Buffer.from(JSON.stringify(policy));
 calendar.policySha256=hash(calendar.policyBytes);
 const f=fixture(s),days=[];let connects=0;
 const pool={connect:async()=>{
  if(++connects===2)throw Error("transient day-17 restricted reader checkout");
  const c=await f.pool.connect();
  return {release:discard=>c.release(discard),query:async(sql,args)=>{
   if(sql.includes("ORDER BY revision DESC")){
    days.push(args[0]);
    if(args[0]===17)return {rowCount:0,rows:[]};
   }
   return c.query(sql,args);
  }};
 }};
 const input=createStoredProductionLaterPreInput({pool,trust,scope:s.scope,calendar,selectionPurpose:"ENROLLMENT"}),opts={limit:96,signal:new AbortController().signal};
 await assert.rejects(()=>input.readReviewedEntries(opts),/transient day-17 restricted reader checkout/);
 // The next wake must retry Day 17, establishing genuine absence
 // before advancing; the third wake must still serve independent Day 18.
 await assert.rejects(()=>input.readReviewedEntries(opts),/LATER_ROSTER_UNAVAILABLE_OR_TOO_LARGE/);
 assert.deepEqual(days,[17]);
 const day18=await input.readReviewedEntries(opts);
 assert.equal(day18.length,2);assert.deepEqual(days,[17,18]);
 assert.equal(input.selectionSummary().runDayIndex,18);
});
test("F026/F033 W064/W065 S019/S024: automatic current calendar and signed shard selection use DB clock and bounded authority",async()=>{
 const s=laterFixture(),calendar=calendarFixture(),f=fixture(s),config={pool:f.pool,trust,scope:s.scope,calendar,selectionPurpose:"ENROLLMENT"},opts={limit:96,signal:new AbortController().signal};
 const input=createStoredProductionLaterPreInput(config),entries=await input.readReviewedEntries(opts);
 assert.equal(entries.length,2);assert.equal(f.calls.filter(x=>x.startsWith("BEGIN")).length,2);
 assert.deepEqual(await input.authenticatePacket({...entries[0],scope:s.scope}),{authenticated:true,validUntilMs:T+30000});
 assert.throws(()=>createStoredProductionLaterPreInput({...config,runDayIndex:18}),/CALENDAR_INPUT_SCOPE/);
 const drift=calendarFixture();drift.dayPlans[17]=Buffer.from("wrong");assert.throws(()=>createStoredProductionLaterPreInput({...config,calendar:drift}),/CALENDAR_DAY_PIN/);
 // PRE execution respects its actual signed route notBefore. Same
 // calendar can enroll before that execution route becomes due.
 assert.equal((await createStoredProductionLaterPreInput({...config,selectionPurpose:"PRE_EXECUTION"}).readReviewedEntries(opts)).length,0);
 // The proposed earlier SQL window cannot override the signed route's
 // actual notBefore fence. A profile is not authority to edit a route.
 const prospectiveTiming={manifestSha256:config.scope.manifestSha256,protocolSha256:hash("timing protocol"),policySha256:hash("timing policy"),reviewSha256:hash("timing review"),reviewerFingerprintSha256:hash("timing reviewer")};
 assert.equal((await createStoredProductionLaterPreInput({...config,prospectiveTiming,selectionPurpose:"PRE_EXECUTION"}).readReviewedEntries(opts)).length,0);
});
test("F026/F048 S019: automatic selection isolates absent registries, rotates eligible shards and holds conflicting member pins",async()=>{
 const s=laterFixture(),index=JSON.parse(s.head.payload_bytes),r2=index.entries[1];
 r2.notBeforeUtc=iso(T-100);
 const base=s.packets.find(x=>x.kind==="LATER_PRE_DAY_REGISTRY"),reg=JSON.parse(base.payload_bytes);
 const p0=s.packetsOnly[0],p1=JSON.parse(p0.payload_bytes);
 const secondPermit={...p1.prePermit,flightInstanceId:"leg:p5v1:"+H("9")};
 const secondBytes=Buffer.from(JSON.stringify({...p1,prePermit:secondPermit})),secondPath="data-collection/phase5/frozen/later_member_nine.json";
 const nextMember={...reg.entries[0],filePath:secondPath,expectedFlightInstanceId:secondPermit.flightInstanceId,expectedPacketSha256:hash(secondBytes)};
 const r3path="data-collection/phase5/frozen/later_fixture_shard3.json";
 const nextReg={...reg,shardIndex:3,entries:[nextMember]},nextRaw=Buffer.from(JSON.stringify(nextReg));
 const r3={...r2,shardIndex:3,filePath:r3path,fileSha256:hash(nextRaw)};
 const missing={...r2,shardIndex:4,filePath:"data-collection/phase5/frozen/later_missing_shard.json",fileSha256:H("0")};
 const reg3={...base,shard_index:3,logical_path:r3path,payload_bytes:nextRaw,content_sha256:r3.fileSha256};
 const packet3={...p0,shard_index:3,logical_path:secondPath,payload_bytes:secondBytes,content_sha256:hash(secondBytes)};
 const make=()=>fixture({head:row(1,null,[index.entries[0],r2,r3,missing]),packets:[...s.packets,reg3,packet3]}).pool;
 const conf={trust,runDayIndex:18,scope:s.scope,selectionPurpose:"PRE_EXECUTION"};
 const a=await readProductionSignedLaterPreRoster({...conf,pool:make()});
 assert.equal(a.shardIndex,2);assert.equal(a.selected,2);assert.equal(a.heldShards,1);assert.equal(a.deferredShards,1);
 const b=await readProductionSignedLaterPreRoster({...conf,pool:make(),afterShardIndex:2});
 assert.equal(b.shardIndex,3);assert.equal(b.selected,1);
 // An authenticated different packet pin for the same immutable
 // flight/horizon is held on BOTH shards, without blocking the peer.
 const conflicting={...nextMember,expectedFlightInstanceId:reg.entries[0].expectedFlightInstanceId};
 reg3.payload_bytes=Buffer.from(JSON.stringify({...nextReg,entries:[conflicting]}));reg3.content_sha256=hash(reg3.payload_bytes);r3.fileSha256=reg3.content_sha256;
 const c=await readProductionSignedLaterPreRoster({...conf,pool:make()});
 assert.equal(c.conflictingMembers,1);assert.equal(c.selected,1);assert.equal(c.shardIndex,2);assert.equal(c.privateEntries[0].packetSha256,reg.entries[1].expectedPacketSha256);
});

test("W064/W065 S005/S019/S038: existing supervisor consumes authenticated calendar PREPARE and PRE lanes without shared authority",async()=>{
 const s=laterFixture(),calendar=calendarFixture(),f=fixture(s),controller=new AbortController();
 const reviewed=structuredClone(packetPolicyFixture);
 reviewed.dispositions=reviewed.dispositions.map(d=>d.disposition==="LONG_TERM_RIGHTS_REQUIRED"?{...d,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:d);
 reviewed.review={...reviewed.review,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,dispositionsSha256:researchDigest(reviewed.dispositions)};
 // Exercise the exact policy boundary before composing lanes. A repeated
 // synthetic digest is not an acceptable study/rights pin, even in CI.
 const invalid=structuredClone(reviewed);invalid.review.manifestSha256=H("b");
 assert.throws(()=>loadPacketBPolicy(invalid,researchDigest(invalid.review)),/REVIEW_BINDING/);
 const compiled=loadPacketBPolicy(reviewed,researchDigest(reviewed.review));
 assert.equal(compiled.review.manifestSha256,trust.manifestSha256);
 assert.equal(compiled.review.rightsSha256,trust.rightsSha256);
 const fieldProofTrust={policy:reviewed,policySha256:compiled.reviewSha256,reviewerPublicKeyPem:pem,reviewerFingerprintSha256:trust.dayReviewerFingerprintSha256};
 let writerOpens=0;
 const forbidden=()=>({connect:async()=>{writerOpens++;throw Error("must not open writer")}});
 const config={readerPool:f.pool,preparePool:forbidden(),prePool:forbidden(),sourcePool:forbidden(),fragmentReader:forbidden(),fragmentReaderLogin:"phase7_pre_reader_fixture",trust,scope:originalReviewedLaterScope(trust,s.scope),calendar,fieldProofTrust,sourceReadTrust:{manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256},assertEnrollmentCommissioned:async()=>false,assertPreCommissioned:async()=>false,livePreAdmission:async()=>false,signal:controller.signal,prepareIntervalMs:100,preIntervalMs:100,owner:"uv022-fixture",claimLimit:2,leaseSeconds:120};
 // The current executable SHA is not a substitute for signed study authority.
 const distinctExecutable="b".repeat(40);
 assert.notEqual(distinctExecutable,trust.reviewedCodeSha);
 assert.deepEqual(config.scope,s.scope);
 assert.throws(()=>createProductionLaterPreLanes({...config,scope:{...config.scope,approvedCodeSha:distinctExecutable}},["PREPARE"]),/LATER_LANE_TRUST/);
 assert.throws(()=>createProductionLaterPreLanes({...config,scope:{...config.scope,approvedCodeSha:distinctExecutable}},["PRE"]),/LATER_LANE_TRUST/);
 assert.throws(()=>createProductionLaterPreLanes({...config,prePool:config.preparePool}),/LATER_LANE_SCOPE/);
 // Construction of the enrollment worker must not depend on a configured
 // PRE writer, independent fragment reader or field preservation policy.
 const enrollOnly=createProductionLaterPreLanes({...config,prePool:undefined,sourcePool:undefined,fragmentReader:undefined,fieldProofTrust:undefined,sourceReadTrust:undefined},["PREPARE"]);
 assert.deepEqual(Object.keys(enrollOnly),["PREPARE"]);
 const enrolledOnly=await enrollOnly.PREPARE.tick();
 assert.equal(enrolledOnly.status,"ENROLLMENT_SIGNED_ROSTER_REJECTED");assert.equal(enrolledOnly.newlyRegistered,0);assert.equal(enrolledOnly.rejected,2);assert.equal(enrolledOnly.selection.selected,2);
 const preOnly=createProductionLaterPreLanes({...config,preparePool:undefined,assertEnrollmentCommissioned:undefined},["PRE"]);
 assert.deepEqual(Object.keys(preOnly),["PRE"]);
 const preservedOnly=await preOnly.PRE.tick();
 assert.equal(preservedOnly.claimed,0);assert.equal(preservedOnly.verified,0);
 assert.equal(writerOpens,0);
 const lanes=createProductionLaterPreLanes(config),reports=[];
 const result=await runCollectorLanes({lanes,signal:controller.signal,wait:async()=>new Promise(resolve=>setImmediate(resolve)),report:(name,r)=>{reports.push([name,r]);if(new Set(reports.map(x=>x[0])).size===2)controller.abort();}});
 assert.equal(result.PREPARE.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 // PRE independently saw no claimable work; cancellation after both reports
 // must not invent a failed PRE preservation attempt.
 assert.equal(result.PRE.status,"LANE_STOPPED");
 const pre=reports.find(x=>x[0]==="PRE")[1],enroll=reports.find(x=>x[0]==="PREPARE")[1];
 // The synthetic fixture packets deliberately lack scientific permit
 // material. Transport is genuine; they must not become enrolled tasks.
 assert.equal(pre.claimed,0);assert.equal(pre.verified,0);
 assert.equal(enroll.status,"ENROLLMENT_SIGNED_ROSTER_REJECTED");assert.equal(enroll.newlyRegistered,0);assert.equal(enroll.rejected,2);assert.equal(enroll.selection.selected,2);
 assert.equal(writerOpens,0);assert.ok(!JSON.stringify(reports).includes(s.packetsOnly[0].content_sha256));
});

test("F003/F010 W063 S008/S038: current signed SOURCE batch resolves actual due geometry once per registry, missing peers stay held",async()=>{
 const s=sourceFixture(),f=fixture({head:s.selected,packets:[s.registry,s.packet]});
 const candidate={queryDigestSha256:s.config.queryDigestSha256,runDayIndex:18,plannedStartMs:T+10000,hardLatestMs:T+70000};
 const c={pool:f.pool,trust:s.config.trust,runDayIndex:18,scope:s.config.scope,candidates:[candidate,{...candidate,queryDigestSha256:hash("not in registry")}]};
 const result=await readProductionSignedSourceBatch(c);
 assert.equal(result.status,"SIGNED_SOURCE_BATCH_VERIFIED_NO_GO");assert.equal(result.selected,1);assert.equal(result.rejected,1);assert.equal(result.paidGo,false);
 assert.equal(result.privateEntries[0].binding.physicalRequestSha256,candidate.queryDigestSha256);
 assert.equal(f.calls.filter(x=>x.includes("FROM phase6_private.frozen_native_packet_v39")).length,2);
 assert.equal(f.calls.filter(x=>x.startsWith("BEGIN")).length,1);
 assert.ok(!JSON.stringify(result).includes(candidate.queryDigestSha256));
 const wrong=await readProductionSignedSourceBatch({...c,candidates:[{...candidate,hardLatestMs:T+69999}]});assert.equal(wrong.selected,0);assert.equal(wrong.rejected,1);
});


test("S024/W076/F033: signed prospective lead reaches the actual conditional T24 registry; native and legacy floor stay separate",async()=>{
 const source=sourceFixture(),route=JSON.parse(source.selected.payload_bytes.toString()).entries[0],day=18;
 route.notBeforeUtc=iso(T-2000);route.hardLatestUtc=iso(T-1000);
 const later=generateKeyPairSync("ed25519"),fp=hash(later.publicKey.export({type:"spki",format:"der"})),frame=hash("S024 T24 frame"),config=hash("S024 T24 config"),contentReview=hash("S024 conditional source contents"),protocol=hash("S024 conditional protocol"),selectedTConfig={milestone:"departure.scheduledTime.utc",version:"fixture",artifactHash:hash("S024 time artifact"),semanticsEvidenceSha256:hash("S024 time semantics"),verifiedProviderNativeSchedule:true};
 const conditionalScope={protocolSha256:protocol,externalContentUseReviewSha256:contentReview};
 const policy={schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,frameSha256:frame,configSha256:config,nativePreFeatureReview:{approved:true,rightsSha256:trust.rightsSha256,externalContentUseReviewSha256:hash("native feature review")},conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:trust.rightsSha256,...conditionalScope},nativeLaterReview:{approved:true,nativeT24ReviewApproved:true,independentT24WitnessProtocolReviewed:true,reviewedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",frameSha256:frame,configSha256:config,laterReviewerFingerprintSha256:fp,selectedTConfig,conditionalT24Scope:conditionalScope,maximumPrivateRetentionHours:1,validFromUtc:iso(T-3600000),validUntilUtc:iso(T+3600000)}};
 const policyBytes=Buffer.from(JSON.stringify(policy)),policySha256=hash(policyBytes),timingReviewer=generateKeyPairSync("ed25519"),effective=T-10000,profileUntil=T+1800000,firstRequest=T-2000;
 const activePins={manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,protocolSha256:protocol,activePolicyCommitmentSha256:policySha256,legacyFirstRunDayIndex:5,legacyEffectiveUtc:iso(T-86400000),validUntilUtc:iso(T+3600000)};
 const custodyBytes=Buffer.from(JSON.stringify({schema:"v39.phase6b.conditional-review-timing-future-custody.v1",manifestSha256:trust.manifestSha256,activePolicyCommitmentSha256:policySha256,observedDbClockUtc:iso(T-11000),runDayIndex:day,genesisAbsent:true,preparedQueryCount:0,preparationOpensUtc:iso(T-9000),firstRequestUtc:iso(firstRequest),lastServiceWindowEndUtc:iso(T+900000)}));
 const reviewBytes=Buffer.from(JSON.stringify({schema:"v39.phase6b.prospective-conditional-review-timing.v1",manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,protocolSha256:protocol,activePolicyCommitmentSha256:policySha256,futureCustodySha256:hash(custodyBytes),firstEligibleRunDayIndex:day,effectiveUtc:iso(effective),validUntilUtc:iso(profileUntil),minimumReviewLeadSeconds:300,independentTimingReviewSha256:hash("S024 independent lead review")}));
 const prospectiveConditionalReview={reviewBytes,signature:sign(null,conditionalReviewTimingPreimage(reviewBytes),timingReviewer.privateKey),reviewerPublicKey:timingReviewer.publicKey,expectedReviewerFingerprintSha256:hash(timingReviewer.publicKey.export({type:"spki",format:"der"})),activePins,custodyBytes,expectedCustodySha256:hash(custodyBytes)};
 const t24Policy={policyBytes,policySha256,reviewerPublicKeyPem:later.publicKey.export({type:"spki",format:"pem"}).toString(),prospectiveConditionalReview};
 const scope={approvedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,conditionalPreScope:conditionalScope};
 function stored(cutoffOffsetMs){
  const cutoffMs=T+cutoffOffsetMs,selectedTMs=cutoffMs+86400000,reviewedAt=T-1000,valid=T+1200000,expiry=T+1800000,stable=hash("S024 conditional T24 service key"),flight="leg:g5a:"+stable,version=selectedTConfig.milestone+":"+selectedTConfig.version+":"+selectedTConfig.artifactHash;
  const permit={manifestSha256:trust.manifestSha256,expectedReviewedSourceRightsSha256:trust.rightsSha256,expectedReviewedReleaseSha256:trust.releaseSha256,runDayIndex:day,horizon:"T-24h",flightInstanceId:flight,reviewedStableServiceKeySha256:stable,queryDigestSha256:source.config.queryDigestSha256,selectedTNativeUtc:iso(selectedTMs),expectedSourcePopulationQueryId:"12345678-1234-4234-9234-123456789abc",expectedSourceResponseSha256:hash("S024 original response"),reviewedFrameSha256:frame,reviewedConfigSha256:config,selectedTConfig,expectedRestrictedPreWriterRole:"phase5_fids_pre_writer_prod_20261107",identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",externalConditionalScheduleSourceAndUseReviewed:true,requireProspectiveConditionalSourceMarker:true,reviewedProtocolAmendmentSha256:protocol,reviewedSupplementalFeatureBundle:{externalSourceAndContentsReviewReceiptSha256:contentReview}};
  const witnessReview={expectedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",flightInstanceId:flight,sourcePopulationQueryId:permit.expectedSourcePopulationQueryId,expectedSourceResponseSha256:permit.expectedSourceResponseSha256,expectedSourceQueryDigestSha256:permit.queryDigestSha256,expectedFrameSha256:frame,expectedConfigSha256:config,selectedTNativeUtc:permit.selectedTNativeUtc,expectedT24CutoffUtc:iso(cutoffMs),expectedSelectedTVersion:version,reviewedConditionalProtocolSha256:protocol};
  const packet={schema:"v39.phase5.github-conditional-t24-pre-witness-reviewed.v1",reviewedCodeSha:trust.reviewedCodeSha,independentlyReviewedConditionalScheduleServiceAndSourceAttested:true,reviewedConditionalProtocolSha256:protocol,prePermit:permit,witnessReview,reviewArtifactSha256:hash("S024 independent T24 packet review")};
  const filePath="data-collection/phase5/frozen/t24p_uv022_profile_fixture.json",registryPath="data-collection/phase5/frozen/t24r_uv022_profile_fixture.json",packetBytes=Buffer.from(JSON.stringify(packet)),packetSha256=hash(packetBytes);
  const reg={schema:"v39.phase6.conditional-t24-private-registry.v1",runDayIndex:day,shardIndex:2,reviewedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,sourceRegistryPath:route.filePath,sourceRegistrySha256:route.fileSha256,sourceReviewEvidenceSha256:route.reviewEvidenceSha256,conditionalT24Scope:conditionalScope,sourceExpiresAtUtc:iso(expiry),entries:[{filePath,packetSha256,flightInstanceId:flight,queryDigestSha256:permit.queryDigestSha256,selectedTNativeUtc:permit.selectedTNativeUtc,cutoffUtc:iso(cutoffMs)}]};
  const registryBytes=Buffer.from(JSON.stringify(reg)),review={schema:"v39.phase6.conditional-t24-registry-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_T24_CONDITIONAL_PRE_REGISTRY_ONLY",logicalPath:registryPath,runDayIndex:day,shardIndex:2,registrySha256:hash(registryBytes),reviewedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,policySha256,reviewedAtUtc:iso(reviewedAt),validUntilUtc:iso(valid),retentionNotAfterUtc:iso(expiry),reviewerFingerprintSha256:fp,conditionalT24Scope:conditionalScope};
  const domain="HKcode22/ReplitTranvr:PHASE6_T24_CONDITIONAL_PRE_REGISTRY",wireBytes=Buffer.from(JSON.stringify({review,signatureBase64:sign(null,Buffer.from(domain+":v1\n"+JSON.stringify(review)),later.privateKey).toString("base64")})),wireDigest=hash(wireBytes);
  const meta=(logical_path,kind,payload_bytes,review_wire_bytes,committed_at_utc)=>({logical_path,kind,payload_bytes,review_wire_bytes,run_day_index:day,shard_index:2,content_sha256:hash(payload_bytes),reviewed_code_sha:trust.reviewedCodeSha,manifest_sha256:trust.manifestSha256,rights_sha256:trust.rightsSha256,external_review_sha256:wireDigest,externally_reviewed_at_utc:new Date(reviewedAt),retention_not_after_utc:new Date(expiry),committed_at_utc:new Date(committed_at_utc)});
  return [meta(registryPath,"T24_PRE_DAY_REGISTRY",registryBytes,wireBytes,T-500),meta(filePath,"T24_PRE_PACKET",packetBytes,null,T-600)];
 }
 async function read(cutoffOffsetMs,withProfile=true){
  const head=row(1,null,[route],{valid:T+2400000,expiry:T+3600000}),f=fixture({head,packets:[source.registry,source.packet,...stored(cutoffOffsetMs)]});
  return readProductionSignedT24Roster({pool:f.pool,trust:sourceTrust,runDayIndex:day,scope,t24Policy:withProfile?t24Policy:{...t24Policy,prospectiveConditionalReview:undefined}});
 }
 const configured=await read(600000);assert.equal(configured.selected,1,JSON.stringify(configured));assert.equal(configured.rejected,0);assert.equal(configured.providerCalls,0);assert.equal(configured.databaseWrites,0);
 const exactBoundary=await read(299000);assert.equal(exactBoundary.selected,0);assert.equal(exactBoundary.heldShards,1);
 assert.equal(exactBoundary.heldShardCodes.length,1);assert.match(exactBoundary.heldShardCodes[0],/^[A-Z0-9_]+$/);assert.equal(configured.heldShardCodes,undefined);
 console.log("HELD_CODE",exactBoundary.heldShardCodes[0]);
 const legacyFloor=await read(600000,false);assert.equal(legacyFloor.selected,0);assert.equal(legacyFloor.heldShards,1);
});

test("F026/F027 W064/W065 S008/S019: V0101 T24 registry uses retained SOURCE provenance and exact distinct witness cross-review",async()=>{
 const s=sourceFixture(),route=JSON.parse(s.selected.payload_bytes.toString()).entries[0],day=18;
 // The source dispatch has ended; it is still lawfully retained. This is
 // a PRE read, never permission to dispatch another SOURCE GET.
 route.notBeforeUtc=iso(T-2000);route.hardLatestUtc=iso(T-1000);
 const head=row(1,null,[route],{valid:T+2400000,expiry:T+3600000});
 const later=generateKeyPairSync("ed25519"),fp=hash(later.publicKey.export({type:"spki",format:"der"})),frame=hash("frame"),config=hash("config"),contentReview=hash("native purpose review"),selectedTConfig={milestone:"departure.scheduledTime.utc",version:"fixture",artifactHash:hash("time artifact"),semanticsEvidenceSha256:hash("time semantics"),verifiedProviderNativeSchedule:true};
 const p={schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,frameSha256:frame,configSha256:config,nativePreFeatureReview:{approved:true,rightsSha256:trust.rightsSha256,externalContentUseReviewSha256:contentReview},nativeLaterReview:{approved:true,nativeT24ReviewApproved:true,independentT24WitnessProtocolReviewed:true,reviewedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",frameSha256:frame,configSha256:config,laterReviewerFingerprintSha256:fp,selectedTConfig,maximumPrivateRetentionHours:1,validFromUtc:iso(T-3600000),validUntilUtc:iso(T+3600000)}};
 const policyBytes=Buffer.from(JSON.stringify(p)),t24Policy={policyBytes,policySha256:hash(policyBytes),reviewerPublicKeyPem:later.publicKey.export({type:"spki",format:"pem"}).toString()};
 const scope={approvedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256},native=iso(T+86400000+1200000),cutoff=iso(T+1200000),version=selectedTConfig.milestone+":"+selectedTConfig.version+":"+selectedTConfig.artifactHash;
 const permit={manifestSha256:trust.manifestSha256,expectedReviewedSourceRightsSha256:trust.rightsSha256,expectedReviewedReleaseSha256:trust.releaseSha256,runDayIndex:day,horizon:"T-24h",flightInstanceId:"leg:p5v1:fixture",queryDigestSha256:s.config.queryDigestSha256,selectedTNativeUtc:native,expectedSourcePopulationQueryId:"12345678-1234-4234-9234-123456789abc",expectedSourceResponseSha256:hash("original"),reviewedFrameSha256:frame,reviewedConfigSha256:config,selectedTConfig,expectedRestrictedPreWriterRole:"phase5_fids_pre_writer_prod_20261107",externalNativeTPhysicalLegAndSourceUseReviewed:true,reviewedSupplementalFeatureBundle:{externalSourceAndContentsReviewReceiptSha256:contentReview}};
 const witnessReview={expectedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",flightInstanceId:permit.flightInstanceId,sourcePopulationQueryId:permit.expectedSourcePopulationQueryId,expectedSourceResponseSha256:permit.expectedSourceResponseSha256,expectedSourceQueryDigestSha256:permit.queryDigestSha256,expectedFrameSha256:frame,expectedConfigSha256:config,selectedTNativeUtc:native,expectedT24CutoffUtc:cutoff,expectedSelectedTVersion:version};
 const packet={schema:"v39.phase5.github-native-t24-pre-witness-reviewed.v1",reviewedCodeSha:trust.reviewedCodeSha,independentNativeT24AndSourceReviewAttested:true,prePermit:permit,witnessReview,reviewArtifactSha256:hash("independent packet review")};
 function stored(changes={}){
  const pb=Buffer.from(JSON.stringify({...packet,...changes})),filePath="data-collection/phase5/frozen/t24p_fixture_packet.json",packetSha256=hash(pb);
  const reg={schema:"v39.phase6.native-t24-private-registry.v1",runDayIndex:day,shardIndex:2,reviewedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,sourceRegistryPath:route.filePath,sourceRegistrySha256:route.fileSha256,sourceReviewEvidenceSha256:route.reviewEvidenceSha256,entries:[{filePath,packetSha256,flightInstanceId:permit.flightInstanceId,queryDigestSha256:permit.queryDigestSha256,selectedTNativeUtc:native,cutoffUtc:cutoff}]};
  const rb=Buffer.from(JSON.stringify(reg)),review={schema:"v39.phase6.native-t24-registry-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_T24_NATIVE_PRE_REGISTRY_ONLY",logicalPath:"data-collection/phase5/frozen/t24r_fixture_registry.json",runDayIndex:day,shardIndex:2,registrySha256:hash(rb),reviewedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,policySha256:t24Policy.policySha256,reviewedAtUtc:iso(T-1000),validUntilUtc:iso(T+1800000),retentionNotAfterUtc:iso(T+1800000),reviewerFingerprintSha256:fp};
  const wb=Buffer.from(JSON.stringify({review,signatureBase64:sign(null,Buffer.from("HKcode22/ReplitTranvr:PHASE6_T24_NATIVE_PRE_REGISTRY:v1\n"+JSON.stringify(review)),later.privateKey).toString("base64")}));
  const meta=(logical_path,kind,payload_bytes,review_wire_bytes,committed_at_utc)=>({logical_path,kind,payload_bytes,review_wire_bytes,run_day_index:day,shard_index:2,content_sha256:hash(payload_bytes),reviewed_code_sha:trust.reviewedCodeSha,manifest_sha256:trust.manifestSha256,rights_sha256:trust.rightsSha256,external_review_sha256:hash(wb),externally_reviewed_at_utc:new Date(T-1000),retention_not_after_utc:new Date(T+1800000),committed_at_utc:new Date(committed_at_utc)});
  return [meta(review.logicalPath,"T24_PRE_DAY_REGISTRY",rb,wb,T-100),meta(filePath,"T24_PRE_PACKET",pb,null,T-200)];
 }
 const configInput={trust:sourceTrust,runDayIndex:day,scope,t24Policy};
 // The pinned policy must be decoded from its own bytes, even if the
 // transport Buffer has overridden methods.
 const hostilePolicy=Buffer.from(policyBytes);
 hostilePolicy.toString=()=>{throw Error("CALLER_DECODE")};
 hostilePolicy.valueOf=()=>{throw Error("CALLER_COPY")};
 const hostileFixture=fixture({head,packets:[s.registry,...stored()]});
 const hostileResult=await readProductionSignedT24Roster({...configInput,pool:hostileFixture.pool,t24Policy:{...t24Policy,policyBytes:hostilePolicy}});
 assert.equal(hostileResult.status,"SIGNED_T24_PRE_ROSTER_VERIFIED_NO_GO");assert.equal(hostileResult.selected,1);
 const f=fixture({head,packets:[s.registry,...stored()]});
 const got=await readProductionSignedT24Roster({...configInput,pool:f.pool});
 assert.equal(got.status,"SIGNED_T24_PRE_ROSTER_VERIFIED_NO_GO");assert.equal(got.selected,1);assert.equal(got.paidGo,false);assert.equal(JSON.stringify(got).includes(permit.flightInstanceId),false);
 assert.equal(f.calls.filter(x=>x.includes("WHERE logical_path=$1 AND kind=$2")).length,1);assert.equal(f.releases(),1);
 const input=createStoredProductionT24PreInput({...configInput,pool:f.pool});
 const entries=await input.readReviewedEntries({limit:96,signal:new AbortController().signal});assert.equal(entries.length,1);
 assert.equal((await input.authenticatePacket({...entries[0],scope})).authenticated,true);
 const early=await readProductionSignedT24Roster({...configInput,pool:f.pool,selectionPurpose:"PRE_EXECUTION"});assert.equal(early.selected,0);
 const bad=fixture({head,packets:[s.registry,...stored({witnessReview:{...witnessReview,sourcePopulationQueryId:"foreign"}})]});
 const refused=await readProductionSignedT24Roster({...configInput,pool:bad.pool});assert.equal(refused.selected,0);assert.equal(refused.rejected,1);
 const drift=stored();drift[0].review_wire_bytes[20]^=1;
 const corrupt=fixture({head,packets:[s.registry,...drift]});assert.equal((await readProductionSignedT24Roster({...configInput,pool:corrupt.pool})).heldShards,1);
 // Actual shared supervisor composition: one signed policy, two existing
 // roster formats, and no second PRE queue or worker. Synthetic packet
 // material is intentionally not eligible to write scientific records.
 const cal=calendarFixture();
 const dayPlans=cal.dayPlans.map(b=>{const d=JSON.parse(b);d.templates.push(...d.templates.map(x=>({...x,horizon:"T-24h",serviceWindowEndUtc:iso(Date.parse(x.serviceWindowEndUtc)+64800000)})));return Buffer.from(JSON.stringify(d));});
 const bothPolicy={...p,validFromUtc:iso(T-3600000),validUntilUtc:iso(T+30000),dayPlanSha256s:dayPlans.map((b,i)=>({runDayIndex:i+1,sha256:hash(b)}))};
 t24Policy.policyBytes=Buffer.from(JSON.stringify(bothPolicy));t24Policy.policySha256=hash(t24Policy.policyBytes);
 const calendar={policyBytes:t24Policy.policyBytes,policySha256:t24Policy.policySha256,dayPlans};
 const laterData=laterFixture(),laterRoute=JSON.parse(laterData.head.payload_bytes).entries[1],bothHead=row(1,null,[route,laterRoute],{valid:T+2400000,expiry:T+3600000});
 const both=fixture({head:bothHead,packets:[...laterData.packets,...stored()]});
 const reviewed=structuredClone(packetPolicyFixture);reviewed.dispositions=reviewed.dispositions.map(d=>d.disposition==="LONG_TERM_RIGHTS_REQUIRED"?{...d,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:d);
 reviewed.review={...reviewed.review,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,dispositionsSha256:researchDigest(reviewed.dispositions)};
 const fieldProofTrust={policy:reviewed,policySha256:researchDigest(reviewed.review),reviewerPublicKeyPem:pem,reviewerFingerprintSha256:trust.dayReviewerFingerprintSha256};
 let opens=0;const forbidden=()=>({connect:async()=>{opens++;throw Error("forbidden")}});
 const conf={readerPool:both.pool,preparePool:forbidden(),prePool:forbidden(),sourcePool:forbidden(),fragmentReader:forbidden(),fragmentReaderLogin:"phase7_pre_reader_fixture",witnessPool:forbidden(),assertWitnessCommissioned:async()=>false,t24ReviewerPublicKeyPem:t24Policy.reviewerPublicKeyPem,trust:sourceTrust,scope:laterData.scope,calendar,fieldProofTrust,sourceReadTrust:{manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256},assertEnrollmentCommissioned:async()=>false,assertPreCommissioned:async()=>false,livePreAdmission:async()=>false,signal:new AbortController().signal,prepareIntervalMs:100,preIntervalMs:100,owner:"uv022-fixture",claimLimit:2,leaseSeconds:120};
 const lanes=createProductionLaterPreLanes(conf);
 const first=await lanes.PREPARE.tick(),second=await lanes.PREPARE.tick();
 assert.equal(first.t24Configuration,"T24_CONFIGURED");assert.equal(first.selection.selectedDomain,"LATER");assert.equal(first.selection.selected,2);
 assert.equal(second.selection.selectedDomain,"T24");assert.equal(second.selection.selected,1);
 const unavailable=createProductionLaterPreLanes({...conf,witnessPool:conf.prePool});
 const fallback=await unavailable.PREPARE.tick(),eligibleT24=await unavailable.PREPARE.tick(),heldPre=await unavailable.PRE.tick();
 assert.equal(fallback.t24Configuration,"T24_CONFIGURED");assert.equal(fallback.selection.selected,2);
 assert.equal(eligibleT24.selection.selectedDomain,"T24");assert.equal(eligibleT24.selection.selected,1);
 assert.equal(heldPre.t24Configuration,"T24_WITNESS_CONFIGURATION_HELD");assert.equal(heldPre.claimed,0);
 const onlyEnrollment=createProductionLaterPreLanes({...conf,witnessPool:undefined,assertWitnessCommissioned:undefined,prePool:undefined,sourcePool:undefined,fragmentReader:undefined},["PREPARE"]);
 await onlyEnrollment.PREPARE.tick();assert.equal((await onlyEnrollment.PREPARE.tick()).selection.selectedDomain,"T24");
 assert.equal(opens,0);
 const tampered=stored();tampered[0].review_wire_bytes[20]^=1;
 const held=createProductionLaterPreLanes({...conf,readerPool:fixture({head:bothHead,packets:[...laterData.packets,...tampered]}).pool});
 await held.PREPARE.tick();const other=await held.PREPARE.tick();assert.equal(other.selection.selectedDomain,"LATER");assert.deepEqual(other.selection.heldDomains,["T24"]);assert.equal(other.rosterHeldDomains,1);assert.match(other.rosterReconciliationCodes,/HELD_DOMAIN/);assert.equal(opens,0);

 // The same read-only failure rotation also applies to independently
 // signed T24 shards. Re-sign the second fixture registry, keeping each
 // packet and its witness internally consistent.
 const [r2,p2]=stored(),p2body=JSON.parse(p2.payload_bytes),reg2=JSON.parse(r2.payload_bytes),wire2=JSON.parse(r2.review_wire_bytes);
 p2body.prePermit.selectedTNativeUtc=iso(T+86400000+60000);
 p2body.witnessReview.selectedTNativeUtc=p2body.prePermit.selectedTNativeUtc;
 p2body.witnessReview.expectedT24CutoffUtc=iso(T+60000);
 p2.payload_bytes=Buffer.from(JSON.stringify(p2body));p2.content_sha256=hash(p2.payload_bytes);
 Object.assign(reg2.entries[0],{packetSha256:p2.content_sha256,selectedTNativeUtc:p2body.prePermit.selectedTNativeUtc,cutoffUtc:iso(T+60000)});
 r2.payload_bytes=Buffer.from(JSON.stringify(reg2));r2.content_sha256=hash(r2.payload_bytes);wire2.review.registrySha256=r2.content_sha256;
 wire2.review.reviewedAtUtc=iso(T-1000000);r2.externally_reviewed_at_utc=p2.externally_reviewed_at_utc=new Date(T-1000000);
 wire2.signatureBase64=sign(null,Buffer.from("HKcode22/ReplitTranvr:PHASE6_T24_NATIVE_PRE_REGISTRY:v1\n"+JSON.stringify(wire2.review)),later.privateKey).toString("base64");
 r2.review_wire_bytes=Buffer.from(JSON.stringify(wire2));r2.external_review_sha256=p2.external_review_sha256=hash(r2.review_wire_bytes);
 const p3=structuredClone(p2body);
 p3.prePermit.flightInstanceId="leg:p5v1:second";p3.witnessReview.flightInstanceId=p3.prePermit.flightInstanceId;
 const p3bytes=Buffer.from(JSON.stringify(p3)),p3path="data-collection/phase5/frozen/t24p_fixture_second.json";
 const reg3=JSON.parse(r2.payload_bytes);reg3.shardIndex=3;
 Object.assign(reg3.entries[0],{filePath:p3path,packetSha256:hash(p3bytes),flightInstanceId:p3.prePermit.flightInstanceId});
 const reg3bytes=Buffer.from(JSON.stringify(reg3)),wire3=JSON.parse(r2.review_wire_bytes);
 wire3.review.shardIndex=3;wire3.review.logicalPath="data-collection/phase5/frozen/t24r_fixture_second.json";wire3.review.registrySha256=hash(reg3bytes);
 wire3.signatureBase64=sign(null,Buffer.from("HKcode22/ReplitTranvr:PHASE6_T24_NATIVE_PRE_REGISTRY:v1\n"+JSON.stringify(wire3.review)),later.privateKey).toString("base64");
 const wire3bytes=Buffer.from(JSON.stringify(wire3)),r3={...r2,shard_index:3,logical_path:wire3.review.logicalPath,payload_bytes:reg3bytes,content_sha256:hash(reg3bytes),review_wire_bytes:wire3bytes,external_review_sha256:hash(wire3bytes)};
 const secondT24={...p2,shard_index:3,logical_path:p3path,payload_bytes:p3bytes,content_sha256:hash(p3bytes),external_review_sha256:hash(wire3bytes)};
 const tf=fixture({head:bothHead,packets:[s.registry,s.packet,r2,p2,r3,secondT24]});
 let failT24=true;
 const tpool={connect:async()=>{const c=await tf.pool.connect();return {release:x=>c.release(x),query:async(sql,args=[])=>{
  if(args[1]==="T24_PRE_PACKET"&&failT24){failT24=false;throw Error("T24 hydration unavailable")}
  return c.query(sql,args);
 }}}};
 const tinput=createStoredProductionT24PreInput({pool:tpool,trust:sourceTrust,scope,t24Policy,calendar,selectionPurpose:"PRE_EXECUTION"});
 const opts={limit:96,signal:new AbortController().signal};
 await assert.rejects(()=>tinput.readReviewedEntries(opts),/T24 hydration unavailable/);
 assert.equal(tinput.selectionSummary().heldShards,1);
 assert.equal((await tinput.readReviewedEntries(opts)).length,1);assert.equal(tinput.selectionSummary().shardIndex,3);
 assert.equal((await tinput.readReviewedEntries(opts)).length,1);assert.equal(tinput.selectionSummary().shardIndex,2);
});

test("C009/W064: protected proof actor binds only authenticated read roles and rejects publisher or paid capability",async()=>{
 const s=laterFixture(),calendar=calendarFixture(),f=fixture(s),signal=new AbortController().signal;
 const authority=generateKeyPairSync("ed25519"),proof=generateKeyPairSync("ed25519"),fp=k=>hash(k.export({type:"spki",format:"der"})),pub=k=>k.export({type:"spki",format:"pem"}).toString();
 const policy=structuredClone(packetPolicyFixture);policy.dispositions=policy.dispositions.map(d=>d.disposition==="LONG_TERM_RIGHTS_REQUIRED"?{...d,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:d);
 policy.review={...policy.review,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,dispositionsSha256:researchDigest(policy.dispositions)};
 const archive={policy,policySha256:researchDigest(policy.review),authorityPublicKeyPem:pub(authority.publicKey),authorityFingerprintSha256:fp(authority.publicKey),proofReviewerPublicKeyPem:pub(proof.publicKey),proofReviewerFingerprintSha256:fp(proof.publicKey),forbiddenSignerFingerprints:[sourceTrust.dayReviewerFingerprintSha256,sourceTrust.queryReviewerFingerprintSha256,hash("other later signer"),hash("other POST signer")]};
 const timingPolicyBytes=Buffer.from(JSON.stringify({manifestSha256:trust.manifestSha256,effectiveMs:T-1000000,validUntilMs:T+3600000,reviewLeadSecondsByHorizon:{"T-24h":300,"T-6h":300,"T-90m":300}}));
 const {proofReviewerPublicKeyPem,...publicReview}=archive;
 const review={...publicReview,timingPolicyBytes,timingPolicySha256:hash(timingPolicyBytes),sourceReadTrust:{manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256},proofSigningKey:proof.privateKey};
 const requested=[],commissions=[],sourcePool={connect:async()=>{throw Error("uncommissioned source")}};
 const ports={get:n=>{requested.push(n);if(n==="DAY_READER")return f.pool;if(n==="SOURCE_READ")return sourcePool;throw Error("forbidden role")},commission:async names=>{commissions.push([...names]);return true},expectedLogin:n=>n==="DAY_READER"?sourceTrust.expectedReaderSessionLogin:undefined};
 const input={trust:sourceTrust,archive,review,scope:s.scope,calendar,limit:96,assertCommissioned:async()=>false};
 const tick=bindProtectedPreReviewRole(ports,"proof",input,signal);
 assert.deepEqual(requested,["DAY_READER","SOURCE_READ"]);
 assert.equal((await tick()).status,"PRE_REVIEW_HOLD");assert.equal(f.calls.length,0);
 assert.deepEqual(commissions,[["DAY_READER","SOURCE_READ"]]);
 // The real protected proof factory can receive named reviewed source
 // readers without adding any paid, writer or witness role.
 let optionalReads=0;
 const withHistory=bindProtectedPreReviewRole(ports,"proof",{...input,review:{...review,reviewedSupplementalSources:{readReviewedHistory:async()=>{optionalReads++;return null}}}},signal);
 assert.equal((await withHistory()).status,"PRE_REVIEW_HOLD");
 assert.equal(optionalReads,0);assert.equal(f.calls.length,0);
 assert.deepEqual(requested,["DAY_READER","SOURCE_READ","DAY_READER","SOURCE_READ"]);
 assert.throws(()=>bindProtectedPreReviewRole(ports,"proof",{...input,credential:"no"},signal),/PRE_REVIEW_ROLE_CONFIG/);
 assert.throws(()=>bindProtectedPreReviewRole(ports,"publisher",{trust:sourceTrust,archive:{...archive,proofSigningKey:proof.privateKey},assertCommissioned:async()=>true},signal),/PRE_REVIEW_ROLE_CONFIG/);
 assert.throws(()=>bindProtectedPreReviewRole(ports,"proof",{...input,review:{...review,writerPool:sourcePool}},signal),/PRE_REVIEW_PROOF_CONFIG/);
 assert.throws(()=>bindProtectedPreReviewRole(ports,"proof",{...input,trust:{...sourceTrust,expectedReaderSessionLogin:"foreign"}},signal),/PRE_REVIEW_ROLE_CONFIG/);
});

test("W076/S024: later PRE execution discovery honors the exact prospective earlier window without bypassing signed route time",async()=>{
 const s=laterFixture(),index=JSON.parse(s.head.payload_bytes),route=index.entries[1],registry=s.packets.find(x=>x.kind==="LATER_PRE_DAY_REGISTRY"),reg=JSON.parse(registry.payload_bytes);
 for(const [i,r] of s.packetsOnly.entries()){
  const p=JSON.parse(r.payload_bytes);p.prePermit.selectedTNativeUtc=iso(T+21600000+600000);
  r.payload_bytes=Buffer.from(JSON.stringify(p));r.content_sha256=hash(r.payload_bytes);
  reg.entries[i].expectedPacketSha256=r.content_sha256;reg.entries[i].expectedSelectedTNativeUtc=p.prePermit.selectedTNativeUtc;
 }
 registry.payload_bytes=Buffer.from(JSON.stringify(reg));registry.content_sha256=hash(registry.payload_bytes);route.fileSha256=registry.content_sha256;
 route.notBeforeUtc=iso(T-100);
 const config={trust,scope:s.scope,runDayIndex:18,shardIndex:2,selectionPurpose:"PRE_EXECUTION"},prospectiveTiming={manifestSha256:config.scope.manifestSha256,protocolSha256:hash("timing protocol"),policySha256:hash("timing policy"),reviewSha256:hash("timing review"),reviewerFingerprintSha256:hash("timing reviewer")};
 const opts={limit:96,signal:new AbortController().signal};
 const open=extra=>createStoredProductionLaterPreInput({...config,...extra,pool:fixture({head:row(1,null,index.entries),packets:s.packets}).pool});
 assert.equal((await open({}).readReviewedEntries(opts)).length,0);
 assert.equal((await open({prospectiveTiming}).readReviewedEntries(opts)).length,2);
 route.notBeforeUtc=iso(T+1000);
 assert.equal((await open({prospectiveTiming}).readReviewedEntries(opts)).length,0);
});

test("S019/F034: signed SOURCE page isolation preserves verified peers without first-match duplicated paid requests",()=>{
 const first=hash("source query on independently admitted day one"),other=hash("other verified source query");
 const selectedAt=iso(T),later=iso(T+50),earlier=iso(T-1);
 const entry=id=>({opportunityId:id,binding:{physicalRequestSha256:id},
  maxResponseAndPersistSeconds:120,reviewNotAfterMs:T+90000});
 const page=(items,at=later)=>({status:"fulfilled",value:{status:"SIGNED_SOURCE_BATCH_VERIFIED_NO_GO",observedDbClockUtc:at,
  privateEntries:items.map(entry),heldShards:0,conflictingMembers:0}});
 const results=[
  {status:"rejected",reason:Error("fixture other day unavailable")},
  page([first,other]),
  page([first]),
  page([hash("clock regression must stay held")],earlier)
 ];
 const outcome=reconcileAuthenticatedSourcePages(results,selectedAt);
 assert.equal(outcome.unavailableDays,2);
 assert.equal(outcome.conflicts,1);
 assert.equal(outcome.verified.has(first),false,"duplicate original cannot be paid");
 assert.equal(outcome.verified.has(other),true,"independent verified peer survives");
 assert.equal(outcome.verified.size,1);
 assert.equal(outcome.observedMs,T+50);
 const invalid=reconcileAuthenticatedSourcePages([{
  status:"fulfilled",value:{status:"SIGNED_SOURCE_BATCH_VERIFIED_NO_GO",observedDbClockUtc:later,
   privateEntries:[{...entry(first),binding:{physicalRequestSha256:other}}],heldShards:0,conflictingMembers:0}
 }],selectedAt);
 assert.equal(invalid.unavailableDays,0);
 assert.equal(invalid.rejectedMembers,1,"bad member is not a full-day outage");
 assert.equal(invalid.verified.size,0);
});


test("F003/F048/S019: hostile SOURCE child does not execute getters or discard independently lawful original",()=>{
 const first=hash("bad accessor original"),other=hash("valid original");
 const good=id=>Object.freeze({opportunityId:id,binding:Object.freeze({physicalRequestSha256:id}),
  maxResponseAndPersistSeconds:120,reviewNotAfterMs:T+80000});
 let calls=0;
 const hostile={...good(first)};
 Object.defineProperty(hostile,"opportunityId",{enumerable:true,get(){calls++;throw Error("untrusted signed source getter")}});
 const page={status:"fulfilled",value:{status:"SIGNED_SOURCE_BATCH_VERIFIED_NO_GO",
  observedDbClockUtc:iso(T+100),privateEntries:[hostile,good(other)],heldShards:0,
  conflictingMembers:0,rejected:0}};
 const x=reconcileAuthenticatedSourcePages([page],iso(T));
 assert.equal(calls,0);assert.equal(x.unavailableDays,0);
 assert.equal(x.rejectedMembers,1);assert.equal(x.verified.size,1);
 assert.equal(x.verified.has(other),true);
 assert.equal(x.verified.has(first),false);
 assert.equal(x.observedMs,T+100);
});
test("F003/F048/S019: signed SOURCE page conflicts remain all-copy held without double billing",()=>{
 const id=hash("one exact immutable original"),other=hash("healthy independent original");
 const item=x=>({opportunityId:x,binding:{physicalRequestSha256:x},
  maxResponseAndPersistSeconds:120,reviewNotAfterMs:T+80000});
 const page=entries=>({status:"fulfilled",value:{status:"SIGNED_SOURCE_BATCH_VERIFIED_NO_GO",
  observedDbClockUtc:iso(T+10),privateEntries:entries,heldShards:0,conflictingMembers:0}});
 const x=reconcileAuthenticatedSourcePages([page([item(id),item(other)]),page([item(id)])],iso(T));
 assert.equal(x.conflicts,1);assert.equal(x.verified.has(id),false);
 assert.equal(x.verified.has(other),true);
 assert.equal(x.rejectedMembers,0);
});

test("F026/F048 S019: a fresh bounded PREPARE owner reads the independent signed day after an unavailable earlier day",async()=>{
 const s=laterFixture(),calendar=calendarFixture(),policy=JSON.parse(calendar.policyBytes);
 const planned=JSON.parse(calendar.dayPlans[16]);
 planned.templates=planned.templates.map(t=>({...t,scheduledRequestUtc:iso(T-60000),earliestPlannedCutoffUtc:iso(T+60000),serviceWindowEndUtc:iso(T+21600000+180000)}));
 calendar.dayPlans[16]=Buffer.from(JSON.stringify(planned));policy.dayPlanSha256s[16].sha256=hash(calendar.dayPlans[16]);calendar.policyBytes=Buffer.from(JSON.stringify(policy));calendar.policySha256=hash(calendar.policyBytes);
 const f=fixture(s),days=[];
 const pool={connect:async()=>{const c=await f.pool.connect();return {release:x=>c.release(x),query:async(sql,args)=>{
  if(sql.includes("ORDER BY revision DESC")){days.push(args[0]);if(args[0]===17)return {rowCount:0,rows:[]};}
  return c.query(sql,args);
 }}}};
 const input=createStoredProductionEnrollmentInput({pool,trust,scope:s.scope,calendar});
 const entries=await input.readReviewedEntries({limit:384,signal:new AbortController().signal});
 assert.equal(entries.length,2);assert.equal(input.selectionSummary().selectedDays,2);assert.equal(input.selectionSummary().selectedShards,1);assert.equal(input.selectionSummary().unavailableDays,1);assert.deepEqual(input.selectionSummary().heldDomains,["LATER_DAY"]);
 assert.match(input.selectionSummary().rosterReconciliationCodes,/DAY_INDEX_NOT_PUBLISHED|CLAIMED_DAY_INDEX_UNAVAILABLE_NO_REPLAY/);
 assert.ok(days.includes(17)&&days.includes(18)&&days.length<=4);
 assert.equal((await input.authenticatePacket({...entries[0],scope:s.scope})).authenticated,true);
 assert.equal(await input.authenticatePacket({...entries[0],scope:{...s.scope,manifestSha256:H("0")}}),false);
 assert.equal(await input.authenticatePacket({...entries[0],bytes:Buffer.from("changed"),scope:s.scope}),false);
});

test("F015/W067/H067 I254/T251: signed epoch retirement prepares full-chain and closed metadata plans without deletion",()=>{
 const first=row(1,null,[entry(1)]),head=row(2,first.content_sha256,[entry(1),entry(2,"LATER_PRE")]);
 const sourceRows=[first,head],revisions=sourceRows.map(x=>({wire:JSON.parse(x.review_wire_bytes),pins:trust,publicKeyPem:pem,
  row:{run_day_index:x.run_day_index,revision:x.revision,previous_index_sha256:x.previous_index_sha256,content_sha256:x.content_sha256,
   reviewed_code_sha:x.reviewed_code_sha,manifest_sha256:x.manifest_sha256,calendar_sha256:x.calendar_sha256,
   release_sha256:x.release_sha256,rights_sha256:x.rights_sha256,external_review_sha256:x.external_review_sha256,
   externally_reviewed_at_utc:x.externally_reviewed_at_utc,retention_not_after_utc:x.retention_not_after_utc,
   committed_at_utc:x.committed_at_utc},indexBytes:x.payload_bytes}));
 const independent=generateKeyPairSync("ed25519"),retirementPublicKeyPem=independent.publicKey.export({type:"spki",format:"pem"}).toString();
 const reviewerFingerprint=hash(independent.publicKey.export({type:"spki",format:"der"}));
 const review={schema:P6_EPOCH_RETIREMENT_REVIEW_SCHEMA,manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,
  rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,runDayIndex:18,headRevision:2,headSha256:head.content_sha256,
  epochInventorySha256:p6AdvanceEpochInventorySha256(revisions),dependencyClosureEvidenceSha256:H("9"),
  reviewerPublicKeyFingerprintSha256:reviewerFingerprint,reviewedAtUtc:iso(T+5000),accessNotAfterUtc:iso(T+120000),
  physicalNotAfterUtc:iso(T+3600000),minimumCleanupMarginSeconds:600};
 const signed=r=>({review:r,signatureBase64:sign(null,p6AdvanceEpochRetirementPreimage(r),independent.privateKey).toString("base64")});
 const retirementPins={independentProspectiveRetirementReviewApproved:true,expectedRunDayIndex:18,expectedManifestSha256:trust.manifestSha256,
  expectedCalendarSha256:trust.calendarSha256,expectedRightsSha256:trust.rightsSha256,expectedReleaseSha256:trust.releaseSha256,
  expectedHeadSha256:head.content_sha256,expectedEpochInventorySha256:review.epochInventorySha256,
  expectedDependencyClosureEvidenceSha256:review.dependencyClosureEvidenceSha256,
  expectedReviewerPublicKeyFingerprintSha256:reviewerFingerprint,expectedMinimumCleanupMarginSeconds:600};
 const args={revisions,retirementWire:signed(review),retirementPublicKeyPem,retirementPins};
 const prepared=prepareP6AdvanceEpochRetirementPlan({...args,observedDbClockUtc:iso(T+20000)});
 assert.deepEqual({status:prepared.status,full:prepared.fullIndexByteChainVerifiedHere,locked:prepared.actualLockedDependencyClosureVerifiedHere,
  deletion:prepared.physicalDeletionAuthorizedHere,writes:prepared.databaseWrites,provider:prepared.providerCalls},
 {status:"PROSPECTIVE_EPOCH_RETIREMENT_PLAN_PREPARED_NO_DELETE",full:true,locked:false,deletion:false,writes:0,provider:0});
 const closed=verifyP6AdvanceEpochRetirementPlan({...args,observedDbClockUtc:iso(T+120000)});
 assert.equal(closed.status,"CLOSED_EPOCH_ADVANCE_PLAN_VERIFIED_NO_DELETE");assert.equal(closed.remainingPhysicalMarginSeconds,3480);
 const metadataRevisions=revisions.map(({wire,pins,publicKeyPem,row})=>({wire,pins,publicKeyPem,row:{...row,
  review_wire_sha256:hash(Buffer.from(JSON.stringify(wire),"utf8"))}}));
 const metadataArgs={...args,revisions:metadataRevisions};
 const metadata=verifyP6AdvanceEpochRetirementMetadata({...metadataArgs,observedDbClockUtc:iso(T+130000)});
 assert.equal(metadata.status,"CLOSED_EPOCH_METADATA_RECHECK_NO_DELETE");assert.equal(metadata.fullIndexByteChainVerifiedHere,false);
 assert.equal(metadata.detachedReviewMetadataVerifiedHere,true);assert.equal(metadata.independentLockedDependencyRecheckRequired,true);
 assert.equal(metadata.actualLockedDependencyClosureVerifiedHere,false);assert.equal(metadata.physicalDeletionAuthorizedHere,false);
 assert.equal(metadata.databaseWrites,0);assert.equal(metadata.providerCalls,0);
 assert.equal(verifyP6AdvanceEpochRetirementMetadata({...metadataArgs,observedDbClockUtc:iso(T+3000000)}).remainingPhysicalMarginSeconds,600);
 const urgent=verifyP6AdvanceEpochRetirementMetadata({...metadataArgs,observedDbClockUtc:iso(T+3000001)});
 assert.equal(urgent.status,"CLOSED_EPOCH_URGENT_METADATA_RECHECK_NO_DELETE");assert.equal(urgent.cleanupMarginMissedAtObservation,true);
 assert.equal(urgent.remainingPhysicalMarginSeconds,599);assert.equal(urgent.physicalDeletionAuthorizedHere,false);
});

test("F015 I254/T251: epoch retirement refuses bad scope, clocks, chain, signatures and any closed payload",()=>{
 const first=row(1,null,[entry(1)]),head=row(2,first.content_sha256,[entry(1),entry(2,"LATER_PRE")]);
 const sourceRows=[first,head],revisions=sourceRows.map(x=>({wire:JSON.parse(x.review_wire_bytes),pins:trust,publicKeyPem:pem,
  row:{run_day_index:x.run_day_index,revision:x.revision,previous_index_sha256:x.previous_index_sha256,content_sha256:x.content_sha256,
   reviewed_code_sha:x.reviewed_code_sha,manifest_sha256:x.manifest_sha256,calendar_sha256:x.calendar_sha256,
   release_sha256:x.release_sha256,rights_sha256:x.rights_sha256,external_review_sha256:x.external_review_sha256,
   externally_reviewed_at_utc:x.externally_reviewed_at_utc,retention_not_after_utc:x.retention_not_after_utc,
   committed_at_utc:x.committed_at_utc},indexBytes:x.payload_bytes}));
 const independent=generateKeyPairSync("ed25519"),retirementPublicKeyPem=independent.publicKey.export({type:"spki",format:"pem"}).toString();
 const reviewerFingerprint=hash(independent.publicKey.export({type:"spki",format:"der"})),headSha=head.content_sha256;
 const review={schema:P6_EPOCH_RETIREMENT_REVIEW_SCHEMA,manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,
  rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,runDayIndex:18,headRevision:2,headSha256:headSha,
  epochInventorySha256:p6AdvanceEpochInventorySha256(revisions),dependencyClosureEvidenceSha256:H("9"),
  reviewerPublicKeyFingerprintSha256:reviewerFingerprint,reviewedAtUtc:iso(T+5000),accessNotAfterUtc:iso(T+120000),
  physicalNotAfterUtc:iso(T+3600000),minimumCleanupMarginSeconds:600};
 const signed=r=>({review:r,signatureBase64:sign(null,p6AdvanceEpochRetirementPreimage(r),independent.privateKey).toString("base64")});
 const pins={independentProspectiveRetirementReviewApproved:true,expectedRunDayIndex:18,expectedManifestSha256:trust.manifestSha256,
  expectedCalendarSha256:trust.calendarSha256,expectedRightsSha256:trust.rightsSha256,expectedReleaseSha256:trust.releaseSha256,
  expectedHeadSha256:headSha,expectedEpochInventorySha256:review.epochInventorySha256,
  expectedDependencyClosureEvidenceSha256:review.dependencyClosureEvidenceSha256,
  expectedReviewerPublicKeyFingerprintSha256:reviewerFingerprint,expectedMinimumCleanupMarginSeconds:600};
 const args={revisions,retirementWire:signed(review),retirementPublicKeyPem,retirementPins:pins,observedDbClockUtc:iso(T+120000)};
 const reject=patch=>assert.throws(()=>verifyP6AdvanceEpochRetirementPlan({...args,...patch}),/UV022_SIGNED_DAY_/);
 reject({retirementWire:{...args.retirementWire,signatureBase64:Buffer.alloc(64).toString("base64")}});
 reject({retirementPins:{...pins,expectedHeadSha256:H("0")}});
 reject({retirementPins:{...pins,independentProspectiveRetirementReviewApproved:false}});
 assert.throws(()=>prepareP6AdvanceEpochRetirementPlan({...args,observedDbClockUtc:iso(T+120000)}),/RETIREMENT_CLOCK_OR_MARGIN/);
 assert.throws(()=>verifyP6AdvanceEpochRetirementPlan({...args,observedDbClockUtc:iso(T+119999)}),/RETIREMENT_CLOCK_OR_MARGIN/);
 assert.throws(()=>verifyP6AdvanceEpochRetirementPlan({...args,observedDbClockUtc:iso(T+3600000)}),/RETIREMENT_CLOCK_OR_MARGIN/);
 const lessMargin={...review,minimumCleanupMarginSeconds:3600};
 assert.throws(()=>verifyP6AdvanceEpochRetirementPlan({...args,retirementWire:signed(lessMargin)}),/RETIREMENT_CLOCK_OR_MARGIN/);
 const metadataRevisions=revisions.map(({wire,pins,publicKeyPem,row})=>({wire,pins,publicKeyPem,row:{...row,
  review_wire_sha256:hash(Buffer.from(JSON.stringify(wire),"utf8"))}}));
 const metadataArgs={...args,revisions:metadataRevisions};
 for(const bad of [
  {...metadataArgs,revisions:metadataRevisions.slice(1)},
  {...metadataArgs,revisions:[...metadataRevisions].reverse()},
  {...metadataArgs,revisions:[metadataRevisions[0],{...metadataRevisions[1],indexBytes:Buffer.from("closed content")} ]},
  {...metadataArgs,revisions:[metadataRevisions[0],{...metadataRevisions[1],row:{...metadataRevisions[1].row,content_sha256:H("0")}}]},
  {...metadataArgs,retirementPins:{...pins,expectedDependencyClosureEvidenceSha256:H("0")}}
 ]) assert.throws(()=>verifyP6AdvanceEpochRetirementMetadata({...bad,observedDbClockUtc:iso(T+130000)}),/UV022_SIGNED_DAY_/);
 const tamperedHead={...revisions[1],indexBytes:Buffer.concat([revisions[1].indexBytes,Buffer.from(" ")])};
 assert.throws(()=>verifyP6AdvanceEpochRetirementPlan({...args,revisions:[revisions[0],tamperedHead]}),/RETIREMENT_CHAIN_OR_LIVE_REVIEW/);
});

test("F015/W067/H067 I254/T251: metadata recheck cleans up uncertain BEGIN once and quarantines unknown rollback",async()=>{
 const retirementPins={expectedRunDayIndex:18};
 const makePool=({beginFails=false,rollbackFails=false}={})=>{
  const calls=[];let released=null;
  const pool={connect:async()=>({query:async sql=>{
   calls.push(sql);
   if(sql.startsWith("BEGIN")&&beginFails)throw Error("lost BEGIN acknowledgement");
   if(sql==="ROLLBACK"&&rollbackFails)throw Error("lost ROLLBACK acknowledgement");
   if(sql.includes("FROM pg_roles"))throw Error("injected reader identity failure");
   return {rowCount:0,rows:[]};
  },release:discard=>{released=discard}})};
  return {pool,calls,released:()=>released};
 };
 const begin=makePool({beginFails:true}),beginArgs={pool:begin.pool,trust,runDayIndex:18,retirementWire:{},retirementPublicKeyPem:pem,retirementPins};
 await assert.rejects(readProductionP6AdvanceEpochRetirementMetadata(beginArgs),/READ_FAILED_NO_DELETE/);
 assert.equal(begin.calls.filter(x=>x==="ROLLBACK").length,1,"an uncertain BEGIN gets one cleanup rollback");
 assert.equal(begin.calls.includes("COMMIT"),false);assert.equal(begin.released(),true);
 const rollback=makePool({rollbackFails:true});
 const held=await readProductionP6AdvanceEpochRetirementMetadata({...beginArgs,pool:rollback.pool});
 assert.equal(held.status,"EPOCH_RETIREMENT_ROLLBACK_UNACKNOWLEDGED_NO_DELETE");
 assert.equal(rollback.calls.filter(x=>x==="ROLLBACK").length,1,"an unknown rollback is never retried");
 assert.equal(rollback.calls.includes("COMMIT"),false);assert.equal(rollback.released(),true);
 assert.equal(held.physicalDeletionAuthorizedHere,false);assert.equal(held.databaseWrites,0);assert.equal(held.providerCalls,0);
});

test("F042/W068/S039: final restricted POST readback counts expired signed review as missingness",()=>{
 const at=Date.parse("2026-12-16T12:00:00.000Z");
 const signed=[{id:"late",expiry:at-1},{id:"boundary",expiry:at},
  {id:"live",expiry:at+1},{id:"invalidClock",expiry:null}];
 const result=partitionDetachedReviewPageByReadbackClock(signed,at);
 assert.deepEqual(result.rows,[signed[2]]);
 assert.equal(result.expiredRows,3);
 assert.equal(result.rows.length+result.expiredRows,signed.length);
 assert.equal(signed.length,4,"read-only final-clock partition never mutates source inventory");
 assert.deepEqual(partitionDetachedReviewPageByReadbackClock([],at),{rows:[],expiredRows:0});
 assert.throws(()=>partitionDetachedReviewPageByReadbackClock(signed,NaN),/DETACHED_REVIEW_FINAL_CLOCK/);
});

test("F003/F010/S024: signed SOURCE original retains its actual 3600s review bound without silent 600s local exclusion",()=>{
 const at=iso(T+100),ok=hash("signed original 3600s"),bad=hash("foreign excessive pacing");
 const entry=(id,seconds)=>Object.freeze({opportunityId:id,
  binding:Object.freeze({physicalRequestSha256:id}),
  maxResponseAndPersistSeconds:seconds,reviewNotAfterMs:T+60000});
 const x=reconcileAuthenticatedSourcePages([{status:"fulfilled",value:{
  status:"SIGNED_SOURCE_BATCH_VERIFIED_NO_GO",observedDbClockUtc:at,
  privateEntries:Object.freeze([entry(ok,3600),entry(bad,3601)]),
  selected:2,rejected:0,heldShards:0,conflictingMembers:0
 }}],iso(T));
 assert.equal(x.unavailableDays,0);
 assert.equal(x.rejectedMembers,1);
 assert.equal(x.verified.size,1);
 assert.equal(x.verified.has(ok),true);
 assert.equal(x.verified.has(bad),false);
 assert.equal(x.verified.get(ok).maxResponseAndPersistSeconds,3600);
});

test("F042/F048/S039: fast exact signed PRE/POST readback equality is invariant to JSON key order but rejects changed evidence",()=>{
 const original={schema:"v39.review.fixture",
  route:{requestSha256:hash("original reviewed physical request"),runDayIndex:18},
  wire:{payloadBase64:"test-original-base64",signatureBase64:"test-signature"},
  members:[{horizon:"T-6h",value:1},{horizon:"T-90m",value:null}]};
 const reordered={members:[{value:1,horizon:"T-6h"},{value:null,horizon:"T-90m"}],
  wire:{signatureBase64:"test-signature",payloadBase64:"test-original-base64"},
  route:{runDayIndex:18,requestSha256:hash("original reviewed physical request")},
  schema:"v39.review.fixture"};
 assert.equal(sameCanonicalSignedReviewValue(original,reordered),true);
 assert.equal(sameCanonicalSignedReviewValue(original,{
  ...reordered,wire:{...reordered.wire,signatureBase64:"altered"}
 }),false,"changed signature is a conflict, not idempotence");
 assert.equal(sameCanonicalSignedReviewValue(original,{
  ...reordered,members:[{value:0,horizon:"T-6h"},{value:null,horizon:"T-90m"}]
 }),false,"changed scientific source is a conflict");
 let calls=0;const getter={...reordered};
 Object.defineProperty(getter,"wire",{enumerable:true,get(){calls++;return original.wire}});
 assert.equal(sameCanonicalSignedReviewValue(original,getter),false);
 assert.equal(calls,0,"untrusted getter cannot synthesize signed review evidence");
 const hidden={...reordered};Object.defineProperty(hidden,"sourceBody",{value:"private",enumerable:false});
 assert.equal(sameCanonicalSignedReviewValue(original,hidden),false);
 assert.equal(sameCanonicalSignedReviewValue(original,{...reordered,sourceTime:new Date()}),false);
});

test("F042/F048 I276/T273: signed POST route projection preserves expired custody and counts only absent archive rows",()=>{
 const signed={githubRunId:"123456",route:{postDispatchHardLatestUtc:"2026-12-15T06:01:00.000Z",requestSha256:hash("signed route")},wire:{review:{schema:"fixture"}}};
 const rows=[{wire:signed,ref:{trust:{scope:"pinned-review"}},observedAtMs:Date.parse("2026-12-15T06:02:00.000Z")}];
 const out=projectAuthenticatedDetachedPostRouteRows(rows,2);
 assert.equal(out.length,1,"an archived signed route is kept after its dispatch window");
 assert.equal(out[0].input.route.postDispatchHardLatestUtc,signed.route.postDispatchHardLatestUtc);
 assert.deepEqual(out[0].trust,{scope:"pinned-review"});
 assert.equal(out.unverifiedRoutes,1,"only the other missing signed archive reference is unverified");
 assert.equal(Object.keys(out).includes("unverifiedRoutes"),false);
 assert.equal(JSON.stringify(out).includes("unverifiedRoutes"),false);
 assert.throws(()=>projectAuthenticatedDetachedPostRouteRows(rows,0),/POST_ROUTE_SELECTED_READBACK_COUNT/);
});

test("F003/F048/S019 Phase6B: SOURCE page ignores hostile iterator and preserves independent signed originals",()=>{
 const good=hash("signed independently reviewed primary source original");
 let iterated=0,accessed=0;
 const poisoned=[{opportunityId:good,binding:{physicalRequestSha256:good},
  maxResponseAndPersistSeconds:120,reviewNotAfterMs:T+90000},null];
 Object.defineProperty(poisoned,Symbol.iterator,{configurable:true,get(){
  iterated++;throw Error("never evaluate untrusted SOURCE iterator");
 }});
 Object.defineProperty(poisoned,"1",{configurable:true,enumerable:true,get(){
  accessed++;throw Error("never evaluate untrusted SOURCE slot");
 }});
 const result=reconcileAuthenticatedSourcePages([{status:"fulfilled",value:{
  status:"SIGNED_SOURCE_BATCH_VERIFIED_NO_GO",observedDbClockUtc:iso(T+50),
  privateEntries:poisoned,heldShards:0,conflictingMembers:0,rejected:0
 }}],iso(T));
 assert.equal(iterated,0);assert.equal(accessed,0);
 assert.equal(result.unavailableDays,0);
 assert.equal(result.verified.size,1);
 assert.equal(result.verified.has(good),true);
 assert.equal(result.rejectedMembers,2,"one unsafe slot and one unsafe array control");
 const corrupt=Array(1);
 Object.setPrototypeOf(corrupt,{});
 const held=reconcileAuthenticatedSourcePages([{status:"fulfilled",value:{
  status:"SIGNED_SOURCE_BATCH_VERIFIED_NO_GO",observedDbClockUtc:iso(T+50),
  privateEntries:corrupt,heldShards:0,conflictingMembers:0,rejected:0
 }}],iso(T));
 assert.equal(held.unavailableDays,1);
 assert.equal(held.verified.size,0);
});

// Phase 6B: bounded SOURCE cursor must yield after full prearm-only pages.
// An immutable V0080 prearm is not a provider GET and must not monopolize
// the next due original's physical deadline.
test("I334/T331: prearm-only SOURCE page advances to independent due pages and wraps",()=>{
 const a="a".repeat(64),b="b".repeat(64);
 const first=advanceProductionSourceScanCursor({resultStatus:"SOURCE_WAITING_FOR_PACING",
  pageEnd:a,previousCursor:null,previousUnavailableRetry:null,unavailableDays:0});
 assert.deepEqual(first,{afterQueryDigest:a,unverifiedPageRetried:null,advanced:true});
 const next=advanceProductionSourceScanCursor({resultStatus:"COLLECTION_TICK_COMPLETE",
  pageEnd:b,previousCursor:first.afterQueryDigest,previousUnavailableRetry:null,unavailableDays:0});
 assert.deepEqual(next,{afterQueryDigest:b,unverifiedPageRetried:null,advanced:true});
 const wrap=advanceProductionSourceScanCursor({resultStatus:"NO_DUE_WORK",
  pageEnd:null,previousCursor:next.afterQueryDigest,previousUnavailableRetry:null,unavailableDays:0});
 assert.deepEqual(wrap,{afterQueryDigest:null,unverifiedPageRetried:null,advanced:true});
});
test("I334/T331: one held archive read retries, unknown physical write never advances",()=>{
 const page="d".repeat(64),prior="c".repeat(64);
 const first=advanceProductionSourceScanCursor({resultStatus:"SOURCE_WAITING_FOR_PACING",
  pageEnd:page,previousCursor:prior,previousUnavailableRetry:null,unavailableDays:1});
 assert.deepEqual(first,{afterQueryDigest:prior,unverifiedPageRetried:page,advanced:false});
 const second=advanceProductionSourceScanCursor({resultStatus:"SOURCE_WAITING_FOR_PACING",
  pageEnd:page,previousCursor:first.afterQueryDigest,previousUnavailableRetry:first.unverifiedPageRetried,unavailableDays:1});
 assert.deepEqual(second,{afterQueryDigest:page,unverifiedPageRetried:null,advanced:true});
 for(const status of ["PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY","PAID_LANE_RESERVATION_UNKNOWN_NO_REPLAY","DUE_SELECTION_UNAVAILABLE","COLLECTION_STOPPED"]){
  const held=advanceProductionSourceScanCursor({resultStatus:status,
   pageEnd:page,previousCursor:prior,previousUnavailableRetry:page,unavailableDays:0});
  assert.deepEqual(held,{afterQueryDigest:prior,unverifiedPageRetried:page,advanced:false},status);
 }
});

// SOURCE is one externally admitted tick per GitHub wake, even if earlier
// full pages contain only independently verified prearms. The next page can
// contain at most one paid batch; no second paid page or separate scheduler.
test("I336/T333: single SOURCE wake reaches second signed physical page after zero-GET verified prearms",async()=>{
 const waiting={status:"SOURCE_WAITING_FOR_PACING",sourcePageContinues:true,
  selected:2,processed:2,dueCandidates:2,authenticated:2,pacingDeferred:2,
  unverified:0,unavailableDays:0,heldShards:0,conflicts:0,rejectedMembers:0,
  invalidPacing:0,readyToDispatch:0,unacknowledgedOutcomes:0,
  outcomes:{SOURCE_PREARMED_WAITING_FOR_PACING:2},non200HttpStatusCounts:{},
  waitingForPacing:2,nextWakeMs:40000};
 const paid={status:"COLLECTION_TICK_COMPLETE",sourcePageContinues:true,
  selected:2,processed:2,dueCandidates:2,authenticated:2,pacingDeferred:0,
  unverified:0,unavailableDays:0,heldShards:0,conflicts:0,rejectedMembers:0,
  invalidPacing:0,readyToDispatch:2,unacknowledgedOutcomes:0,
  outcomes:{PROVIDER_NO_CONTENT:2},non200HttpStatusCounts:{"204":2},
  waitingForPacing:0};
 const signal=new AbortController().signal,sequence=[waiting,paid,paid];let index=0;
 const result=await runBoundedProductionSourcePacingPages({pageTick:async()=>sequence[index++],
  pagesPerWake:3,limit:2,signal});
 assert.equal(index,2,"no second paid provider-request page");
 assert.equal(result.status,"COLLECTION_TICK_COMPLETE");
 assert.equal(result.pagesScanned,2);
 assert.equal(result.selected,4);
 assert.equal(result.processed,4);
 assert.equal(result.dueCandidates,4);
 assert.equal(result.pacingDeferred,2);
 assert.equal(result.readyToDispatch,2);
 assert.equal(result.outcomes.SOURCE_PREARMED_WAITING_FOR_PACING,2);
 assert.equal(result.outcomes.PROVIDER_NO_CONTENT,2);
 assert.equal(result.non200HttpStatusCounts["204"],2);
 assert.equal(result.nextWakeMs,40000,"keep the earlier signed pacing deadline hint");
 const exhausted={status:"SOURCE_SCAN_PAGE_EXHAUSTED",sourcePageContinues:false,
  selected:0,processed:0,dueCandidates:0,authenticated:0,pacingDeferred:0,
  unverified:0,unavailableDays:0,heldShards:0,conflicts:0,rejectedMembers:0,
  invalidPacing:0,readyToDispatch:0,unacknowledgedOutcomes:0,
  outcomes:{},non200HttpStatusCounts:{},waitingForPacing:0};
 let calls=0;
 const onlyPrearmed=await runBoundedProductionSourcePacingPages({
  pageTick:async()=>++calls<3?waiting:exhausted,pagesPerWake:3,limit:2,signal});
 assert.equal(calls,3);
 assert.equal(onlyPrearmed.status,"SOURCE_WAITING_FOR_PACING","prearm-only cannot mean provider original");
 assert.equal(onlyPrearmed.processed,4);
 assert.equal(onlyPrearmed.pacingDeferred,4);
 assert.equal(onlyPrearmed.nextWakeMs,40000);
});
test("I336/T333: no SOURCE continuation after unknown paid status, partial prearm, held archive, or malformed page",async()=>{
 const complete={status:"SOURCE_WAITING_FOR_PACING",sourcePageContinues:true,
  selected:2,processed:2,dueCandidates:2,authenticated:2,pacingDeferred:2,
  unverified:0,unavailableDays:0,heldShards:0,conflicts:0,rejectedMembers:0,
  invalidPacing:0,readyToDispatch:0,unacknowledgedOutcomes:0,
  outcomes:{SOURCE_PREARMED_WAITING_FOR_PACING:2},non200HttpStatusCounts:{},
  waitingForPacing:2};
 const signal=new AbortController().signal;
 for(const first of [
  {...complete,sourcePageContinues:false},
  {...complete,pacingDeferred:1},
  {...complete,processed:1},
  {...complete,authenticated:1,unverified:1},
  {...complete,unavailableDays:1},
  {...complete,conflicts:1},
  {...complete,rejectedMembers:1},
  {...complete,unacknowledgedOutcomes:1},
  {...complete,non200HttpStatusCounts:{"204":1}},
  {...complete,waitingForPacing:1},
  {...complete,outcomes:{SOURCE_PREARMED_WAITING_FOR_PACING:1}},
  {...complete,outcomes:{SOURCE_PREARMED_WAITING_FOR_PACING:2,PROVIDER_NO_CONTENT:1}},
  {...complete,status:"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY"}
 ]){
  let calls=0;
  const result=await runBoundedProductionSourcePacingPages({
   pageTick:async()=>{if(++calls!==1)throw Error("unsafe retry");return first},
   pagesPerWake:3,limit:2,signal});
  assert.equal(calls,1);
  assert.equal(result.status,first.status);
 }
 await assert.rejects(()=>runBoundedProductionSourcePacingPages({
  pageTick:async()=>complete,pagesPerWake:4,limit:2,signal}),
  /UV022_SIGNED_DAY_SOURCE_PAGING_SCOPE/);
 const stopped=new AbortController();stopped.abort();
 let calls=0;
 const s=await runBoundedProductionSourcePacingPages({pageTick:async()=>{calls++;return complete},
  pagesPerWake:3,limit:2,signal:stopped.signal});
 assert.equal(calls,0);
 assert.equal(s.status,"COLLECTION_STOPPED");
});


test("F026/S008/S019: one short-lived PREPARE wake uses remaining shard reads after a held independent day",async()=>{
 const s=laterFixture(),calendar=calendarFixture(),policy=JSON.parse(calendar.policyBytes);
 const planned=JSON.parse(calendar.dayPlans[16]);
 planned.templates=planned.templates.map(t=>({...t,scheduledRequestUtc:iso(T-60000),earliestPlannedCutoffUtc:iso(T+60000),serviceWindowEndUtc:iso(T+21600000+180000)}));
 calendar.dayPlans[16]=Buffer.from(JSON.stringify(planned));policy.dayPlanSha256s[16].sha256=hash(calendar.dayPlans[16]);calendar.policyBytes=Buffer.from(JSON.stringify(policy));calendar.policySha256=hash(calendar.policyBytes);
 const index=JSON.parse(s.head.payload_bytes),route=index.entries[1],base=s.packets.find(x=>x.kind==="LATER_PRE_DAY_REGISTRY"),registry=JSON.parse(base.payload_bytes),p0=s.packetsOnly[0];
 const routes=[...index.entries],packets=[...s.packets];
 for(const [shard,letter] of [[3,"6"],[4,"9"]]){
  const orig=JSON.parse(p0.payload_bytes),prePermit={...orig.prePermit,flightInstanceId:"leg:p5v1:"+H(letter)};
  const bytes=Buffer.from(JSON.stringify({...orig,prePermit})),path="data-collection/phase5/frozen/enroll_member_"+letter+".json";
  const entry={...registry.entries[0],filePath:path,expectedFlightInstanceId:prePermit.flightInstanceId,expectedPacketSha256:hash(bytes)};
  const raw=Buffer.from(JSON.stringify({...registry,shardIndex:shard,entries:[entry]})),rpath="data-collection/phase5/frozen/enroll_shard_"+shard+".json";
  routes.push({...route,shardIndex:shard,filePath:rpath,fileSha256:hash(raw)});
  packets.push({...base,shard_index:shard,logical_path:rpath,payload_bytes:raw,content_sha256:hash(raw)},{...p0,shard_index:shard,logical_path:path,payload_bytes:bytes,content_sha256:hash(bytes)});
 }
 const f=fixture({head:row(1,null,routes),packets}),days=[];
 const pool={connect:async()=>{const c=await f.pool.connect();return {release:x=>c.release(x),query:async(sql,args)=>{
  if(sql.includes("ORDER BY revision DESC")){days.push(args[0]);if(args[0]===17)return {rowCount:0,rows:[]};}
  return c.query(sql,args);
 }}}};
 const input=createStoredProductionEnrollmentInput({pool,trust,scope:s.scope,calendar});
 const entries=await input.readReviewedEntries({limit:384,signal:new AbortController().signal});
 assert.deepEqual(days,[17,18,18,18]);
 assert.equal(entries.length,4);assert.equal(input.selectionSummary().selectedShards,3);
 assert.equal(input.selectionSummary().unavailableDays,1);assert.equal(input.selectionSummary().deferredShards,0);
 for(const e of entries)assert.equal((await input.authenticatePacket({...e,scope:s.scope})).authenticated,true);
});

test("Signed calendar hashes and decodes private bytes for policy and all day plans",()=>{
 const calendar=calendarFixture(),f=laterFixture(),pool={connect:async()=>{throw Error("no database access")}};
 const hostile=b=>{b.toString=()=>{throw Error("CALLER_DECODE")};b.valueOf=()=>{throw Error("CALLER_COPY")}};
 hostile(calendar.policyBytes);for(const b of calendar.dayPlans)hostile(b);
 assert.doesNotThrow(()=>createStoredProductionLaterPreInput({pool,trust,scope:f.scope,calendar,selectionPurpose:"ENROLLMENT"}));
 let calls=0;const bad={...calendar,dayPlans:[...calendar.dayPlans]};
 Object.defineProperty(bad.dayPlans,"0",{enumerable:true,get(){calls++;return calendar.dayPlans[0]}});
 assert.throws(()=>createStoredProductionLaterPreInput({pool,trust,scope:f.scope,calendar:bad,selectionPurpose:"ENROLLMENT"}),/CALENDAR_DAY_PIN/);
 assert.equal(calls,0);
});

test("F026/F048 S019: a failed PRE execution day does not starve the next independent day",async()=>{
 const s=laterFixture(),calendar=calendarFixture(),policy=JSON.parse(calendar.policyBytes);
 const planned=JSON.parse(calendar.dayPlans[16]);
 planned.templates=planned.templates.map(t=>({...t,scheduledRequestUtc:iso(T-60000),earliestPlannedCutoffUtc:iso(T+60000),serviceWindowEndUtc:iso(T+21600000+180000)}));
 calendar.dayPlans[16]=Buffer.from(JSON.stringify(planned));policy.dayPlanSha256s[16].sha256=hash(calendar.dayPlans[16]);
 calendar.policyBytes=Buffer.from(JSON.stringify(policy));calendar.policySha256=hash(calendar.policyBytes);
 const f=fixture(s),days=[];let failDay=true;
 const pool={connect:async()=>{const c=await f.pool.connect();return {release:x=>c.release(x),query:async(sql,args)=>{
  if(sql.includes("ORDER BY revision DESC")){
   days.push(args[0]);if(args[0]===17&&failDay){failDay=false;throw Error("day 17 roster unavailable")}
  }
  return c.query(sql,args);
 }}}};
 const input=createStoredProductionLaterPreInput({pool,trust,scope:s.scope,calendar,selectionPurpose:"PRE_EXECUTION"});
 const opts={limit:96,signal:new AbortController().signal};
 await assert.rejects(()=>input.readReviewedEntries(opts),/day 17 roster unavailable/);
 assert.equal(input.selectionSummary().unavailableDays,1);
 await input.readReviewedEntries(opts);
 assert.deepEqual(days,[17,18]);
 try{await input.readReviewedEntries(opts)}catch{}
 assert.deepEqual(days,[17,18,17],"failed day is revisited without replaying any mutation");
});

test("F026/F048 S019: failed PRE shard hydration yields to its independent same-day peer and is revisited",async()=>{
 const s=laterFixture(),index=JSON.parse(s.head.payload_bytes),route=index.entries[1];
 route.notBeforeUtc=iso(T-100);
 const base=s.packets.find(x=>x.kind==="LATER_PRE_DAY_REGISTRY"),reg=JSON.parse(base.payload_bytes);
 const p0=s.packetsOnly[0],packet=JSON.parse(p0.payload_bytes);
 const permit={...packet.prePermit,flightInstanceId:"leg:p5v1:"+H("9")};
 const bytes=Buffer.from(JSON.stringify({...packet,prePermit:permit}));
 const path="data-collection/phase5/frozen/later_member_nine.json";
 const nextReg={...reg,shardIndex:3,entries:[{...reg.entries[0],filePath:path,expectedFlightInstanceId:permit.flightInstanceId,expectedPacketSha256:hash(bytes)}]};
 const regBytes=Buffer.from(JSON.stringify(nextReg)),regPath="data-collection/phase5/frozen/later_fixture_shard3.json";
 const nextRoute={...route,shardIndex:3,filePath:regPath,fileSha256:hash(regBytes)};
 const f=fixture({head:row(1,null,[index.entries[0],route,nextRoute]),packets:[
  ...s.packets,{...base,shard_index:3,logical_path:regPath,payload_bytes:regBytes,content_sha256:hash(regBytes)},
  {...p0,shard_index:3,logical_path:path,payload_bytes:bytes,content_sha256:hash(bytes)}
 ]});
 let fail=true;const hydrated=[];
 const pool={connect:async()=>{const c=await f.pool.connect();return {release:x=>c.release(x),query:async(sql,args=[])=>{
  if(args[1]==="LATER_PRE_PACKET"){
   hydrated.push(args[0][0]);
   if(fail){fail=false;throw Error("restricted shard hydration unavailable")}
  }
  return c.query(sql,args);
 }}}};
 const input=createStoredProductionLaterPreInput({pool,trust,scope:s.scope,calendar:calendarFixture(),selectionPurpose:"PRE_EXECUTION"});
 const opts={limit:96,signal:new AbortController().signal};
 await assert.rejects(()=>input.readReviewedEntries(opts),/restricted shard hydration unavailable/);
 assert.equal(input.selectionSummary().heldShards,1);
 assert.equal(input.selectionSummary().unavailableDays,1);
 assert.equal((await input.readReviewedEntries(opts)).length,1);
 assert.equal(input.selectionSummary().shardIndex,3);
 assert.equal((await input.readReviewedEntries(opts)).length,2);
 assert.equal(input.selectionSummary().shardIndex,2);
 assert.equal(hydrated.length,3);
});


test("I419/T416: bounded PREPARE continues the independent signed day after a thrown restricted roster read",async()=>{
 const s=laterFixture(),calendar=calendarFixture(),policy=JSON.parse(calendar.policyBytes);
 const planned=JSON.parse(calendar.dayPlans[16]);
 planned.templates=planned.templates.map(t=>({...t,scheduledRequestUtc:iso(T-60000),earliestPlannedCutoffUtc:iso(T+60000),serviceWindowEndUtc:iso(T+21600000+180000)}));
 calendar.dayPlans[16]=Buffer.from(JSON.stringify(planned));policy.dayPlanSha256s[16].sha256=hash(calendar.dayPlans[16]);calendar.policyBytes=Buffer.from(JSON.stringify(policy));calendar.policySha256=hash(calendar.policyBytes);
 const f=fixture(s),days=[];
 const pool={connect:async()=>{const c=await f.pool.connect();return {release:x=>c.release(x),query:async(sql,args)=>{
  if(sql.includes("ORDER BY revision DESC")){days.push(args[0]);if(args[0]===17)throw Error("restricted day read unavailable");}
  return c.query(sql,args);
 }}}};
 const input=createStoredProductionEnrollmentInput({pool,trust,scope:s.scope,calendar});
 const entries=await input.readReviewedEntries({limit:384,signal:new AbortController().signal});
 assert.equal(entries.length,2);assert.equal(input.selectionSummary().selectedDays,2);assert.equal(input.selectionSummary().selectedShards,1);assert.equal(input.selectionSummary().unavailableDays,1);assert.deepEqual(input.selectionSummary().heldDomains,["LATER_DAY"]);
 assert.deepEqual(days,[17,18]);
 assert.equal(input.selectionSummary().heldShards,0,"no shard selected before the failed day read");
 assert.match(input.selectionSummary().rosterReconciliationCodes,/ROSTER_READ_UNAVAILABLE/);
 assert.equal((await input.authenticatePacket({...entries[0],scope:s.scope})).authenticated,true);
 assert.equal(await input.authenticatePacket({...entries[0],scope:{...s.scope,manifestSha256:H("0")}}),false);
 assert.equal(await input.authenticatePacket({...entries[0],bytes:Buffer.from("changed"),scope:s.scope}),false);
});
