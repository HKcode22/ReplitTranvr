import {createHash,createPublicKey,generateKeyPairSync} from "node:crypto";
import {chmodSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {beforeEach,describe,expect,it,vi} from "vitest";

const mocks=vi.hoisted(()=>({readActual:vi.fn(),readAnchor:vi.fn(),matchActual:vi.fn(),readGroup:vi.fn(),assertStorage:vi.fn(),readClock:vi.fn()}));
vi.mock("../server/lib/disruption/phase6ConditionalScheduleReceiptProducer_v39",async original=>({
 ...await original<any>(),readP6ActualConditionalPostOriginal:mocks.readActual,readP6ActualConditionalT6Anchor:mocks.readAnchor,
 matchP6ActualConditionalPostService:mocks.matchActual
}));
vi.mock("../server/lib/disruption/phase7PostScopedGroup_v39",()=>({readPhase7ConditionalT6ScopedGroup:mocks.readGroup}));
vi.mock("../server/lib/disruption/phase7ExactSourcePreProofProducer_v39",async original=>({
 ...await original<any>(),readP7RestrictedSourceClock:mocks.readClock
}));
vi.mock("../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39",async importOriginal=>{
 const original=await importOriginal<typeof import("../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39")>();
 return {...original,assertPhase7DerivedStorageActor:mocks.assertStorage};
});

import {issueP6StandaloneT6PostReceipt,privateP6StandaloneT6ActualPostEnvelope,verifyP6StandaloneT6ActualPostEnvelope,
 requireP6StandaloneT6ActualPostIssue,readP6ActualStandaloneT6PreGroup} from "../server/lib/disruption/phase6StandaloneT6PostReceiptProducer_v39";
import {bindP6StandaloneT6PlanningSourceScope,verifyP6StandaloneT6PostEnvelopeAgainstReviewedPage} from "../server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39";
import {issueP6StandaloneT6PostRoleReview,receiveP6StandaloneT6PostReview,readP6AuthenticatedConditionalPostPre} from "../server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39";
import {settleP7StandaloneT6ConditionalSchedule,prepareP7StandaloneT6ConditionalBundle,validateP7StandaloneT6ConditionalBundle} from "../server/lib/disruption/phase7ConditionalScheduleSettlement_v39";
import {buildP6ConditionalPostPacket,readP6ConditionalPostExactPre} from "../server/lib/disruption/phase6ConditionalPostSignedPublication_v39";
import {buildP6PostDayAppend} from "../server/lib/disruption/phase6NativePostSignedPublication_v39.mjs";
import {readP6StandaloneT6PostBinding} from "../server/lib/disruption/phase6ConditionalPostRequestBinding_v39";
import {callP7PostRole,listenP7PostRole} from "../server/lib/disruption/phase7LocalPrivatePostHandoff_v39";
import {phase6StandaloneT6PostFixture} from "./fixtures/phase6_standalone_t6_post_fixture_v39";

const sha=(v:string|Buffer)=>createHash("sha256").update(v).digest("hex"),H=(v:string)=>sha("synthetic:"+v),stamp=(h:string)=>`2035-11-25T${h}:00.000Z`;
function fixture(standaloneReview:Record<string,unknown>={}){
 const f=phase6StandaloneT6PostFixture(standaloneReview);
 mocks.readActual.mockResolvedValue(f.audit);mocks.readAnchor.mockResolvedValue({anchor:f.anchor,observedDbClockUtc:f.anchorClockUtc});
 mocks.matchActual.mockReturnValue({sourceBodySha256:f.sourceBodyPostSha,scheduledDepartureUtc:f.scheduledPost});mocks.readGroup.mockResolvedValue(f.group);
 return f;
}

beforeEach(()=>{mocks.readActual.mockReset();mocks.readAnchor.mockReset();mocks.matchActual.mockReset();mocks.readGroup.mockReset();mocks.assertStorage.mockReset();mocks.readClock.mockReset();});
describe("F042/F015 exact conditional POST PRE packet read",()=>{
 const before=stamp("11:00"),during="2035-11-25T11:00:01.000Z",after="2035-11-25T11:00:02.000Z";
 const login="phase6_private_reader_login_ci_post",payload=Buffer.from("synthetic packet"),digest=sha(payload);
 const trust={expectedReaderSessionLogin:login,reviewedCodeSha:"a".repeat(40),manifestSha256:H("manifest"),rightsSha256:H("rights")};
 const found={entry:{runDayIndex:5},f:{filePath:"data-collection/phase5/frozen/synthetic_pre.json"}};
 function packetRead(delta:Record<string,unknown>={},mode=""){
  const row={kind:"LATER_PRE_PACKET",run_day_index:5,content_sha256:digest,reviewed_code_sha:trust.reviewedCodeSha,manifest_sha256:trust.manifestSha256,rights_sha256:trust.rightsSha256,
   retention_not_after_utc:new Date(stamp("12:00")),committed_at_utc:new Date(stamp("10:00")),packet_read_at:new Date(during),payload_read_allowed:true,payload_bytes:Buffer.from(payload),...delta};
  let clocks=0;const calls:string[]=[],duplicateBytes=Buffer.from(payload);
  const client={query:async(sql:string,args?:unknown[])=>{
   calls.push(sql);
   if(sql.startsWith("SELECT current_database()")&&mode==="final-clock"&&clocks>0)throw Error("synthetic final clock failure");
   if(sql.startsWith("SELECT current_database()"))return {rowCount:1,rows:[{db:"neondb",version:160016,ro:"on",replica:false,actor:"phase6_private_frozen_reader_v39",login,
    db_now:new Date(clocks++?after:before),index_select:true,index_insert:false,index_update:false,index_delete:false,packet_select:true,packet_insert:false,packet_update:false,packet_delete:false,
    login_enabled:true,login_superuser:false,login_createrole:false,login_bypassrls:false,group_login:false,group_superuser:false,group_bypassrls:false}]};
   if(sql.startsWith("WITH read_clock")){
    expect(args).toEqual([found.f.filePath]);expect(sql).toContain("CASE WHEN p.retention_not_after_utc>read_clock.at THEN p.payload_bytes ELSE NULL END");
    return mode==="missing"?{rowCount:0,rows:[]}:mode==="duplicate"?{rowCount:2,rows:[row,{...row,payload_bytes:duplicateBytes}]}:{rowCount:1,rows:[row]};
   }
   if(sql==="ROLLBACK"&&mode==="rollback")throw Error("synthetic lost rollback");
   return {rowCount:0,rows:[]};
  }};
  return {client,row,calls,duplicateBytes};
 }
 it("returns only exact unexpired bytes from the existing read-only snapshot",async()=>{
  const f=packetRead(),z=await readP6ConditionalPostExactPre(f.client,trust,found,digest);
  expect(z).toMatchObject({status:"RETAINED",bytes:payload,observedDbClockUtc:after});
  expect(f.calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
  expect(f.calls.filter(s=>s.startsWith("WITH read_clock"))).toHaveLength(1);
 });
 it("recognizes exact expired metadata with SQL withholding all packet bytes",async()=>{
  const f=packetRead({retention_not_after_utc:new Date(during),payload_read_allowed:false,payload_bytes:null});
  const z=await readP6ConditionalPostExactPre(f.client,trust,found,digest);
  expect(z).toEqual({status:"EXPIRED_NO_USE",expiresAtUtc:during,observedDbClockUtc:after});
  expect(f.calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
 });
 it("discards bytes when the retention boundary passes during the read",async()=>{
  const f=packetRead({retention_not_after_utc:new Date(after)});
  const z=await readP6ConditionalPostExactPre(f.client,trust,found,digest);
  expect(z).toMatchObject({status:"EXPIRED_NO_USE"});expect("bytes" in z).toBe(false);
  expect(f.row.payload_bytes).toEqual(Buffer.alloc(payload.length));
 });
 it("does not substitute missing, corrupt, mismatched or uncertain evidence for known expiry",async()=>{
  for(const [delta,mode] of [
   [{rights_sha256:H("foreign")},""],[{payload_bytes:Buffer.from("different")},""],
   [{retention_not_after_utc:new Date(during),payload_read_allowed:false},""],
   [{payload_read_allowed:false,payload_bytes:null},""],[{packet_read_at:new Date(stamp("10:59"))},""],
   [{},"missing"],[{},"rollback"],[{},"final-clock"],[{},"duplicate"]
  ] as const){
   const f=packetRead(delta,mode);
   await expect(readP6ConditionalPostExactPre(f.client,trust,found,digest)).rejects.toThrow();
   expect(f.calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
   if(mode!=="missing"&&Buffer.isBuffer(f.row.payload_bytes))
    expect(f.row.payload_bytes).toEqual(Buffer.alloc(f.row.payload_bytes.length));
   if(mode==="duplicate")expect(f.duplicateBytes).toEqual(Buffer.alloc(payload.length));
  }
 });
});
describe("S012 source-bound standalone T6 POST producer",()=>{
 it("binds the independent Stage14 task digest separately from the T6 fragment and signs only the actual matched schedule",async()=>{
  const f=fixture(),issued=await issueP6StandaloneT6PostReceipt({...f,sourcePool:{connect:vi.fn()},scopedReader:{connect:vi.fn()},scopedReaderRole:"phase7_post_scoped_prod20261120"});
  expect(issued.status).toBe("STANDALONE_T6_POST_ISSUED_FROM_ACTUAL_SOURCE_AND_SCOPED_TASK");
  expect(issued.privateTaskPacketSha256).toBe(f.stage14TaskPacketSha256);
  expect(issued.privateTaskPacketSha256).not.toBe(f.originalPacketSha256);
  expect(issued.privatePair.privatePostReceipt.stage14TaskPacketSha256).toBe(f.stage14TaskPacketSha256);
  expect(issued.privatePair.privatePostReceipt.t6OriginalPacketSha256).toBe(f.originalPacketSha256);
  expect(issued.privatePair.privatePostReceipt.observation.scheduledDepartureUtc).toBe(stamp("12:25"));
  expect(issued.providerCalls).toBe(0);expect(issued.databaseWrites).toBe(0);
  expect(mocks.readActual).toHaveBeenCalledTimes(2);expect(mocks.readAnchor).toHaveBeenCalledTimes(2);expect(mocks.readGroup).toHaveBeenCalledWith(expect.anything(),"phase7_post_scoped_prod20261120",
   f.contract,f.profile,expect.objectContaining({flightInstanceId:f.serviceKey}),expect.any(String),f.stage14TaskPacketSha256,"SETTLEMENT_AFTER_FROZEN_W");
 });
 it("integrates the reviewed standalone PRE through signed publication, actual POST transport, and V0116 readback",async()=>{
  const f=fixture(),preClock=stamp("13:42"),publishClock="2035-11-25T13:42:01.000Z",readbackClock="2035-11-25T13:42:02.000Z",appendClock="2035-11-25T13:42:03.000Z",
   sourcePool={connect:vi.fn()},scopedReader={connect:vi.fn()},{committedPost,postSigner,...preInput}=f;
  mocks.readAnchor.mockResolvedValue({anchor:f.anchor,observedDbClockUtc:preClock});mocks.readGroup.mockResolvedValue({...f.group,observedAtUtc:preClock});
  const actual=await readP6ActualStandaloneT6PreGroup({...preInput,sourcePool,scopedReader,scopedReaderRole:"phase7_post_scoped_prod20261120"});
  const sourceRegistryPath="data-collection/phase5/frozen/source_standalone_integration.json",sourceRegistryBytes=Buffer.from(JSON.stringify({
   schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",manifestSha256:f.p.pairPolicy.manifestSha256,runDayIndex:2,
   entries:[{filePath:"data-collection/phase5/frozen/source_query_standalone_integration.json",expectedPacketSha256:H("source query"),expectedQueryDigestSha256:f.sourceScope.queryDigestSha256}]})),
   sourceRegistrySha256=sha(sourceRegistryBytes),sourceEntry={lane:"SOURCE",runDayIndex:2,shardIndex:1,filePath:sourceRegistryPath,fileSha256:sourceRegistrySha256,
    publishedAtUtc:stamp("04:59"),notBeforeUtc:stamp("05:00"),hardLatestUtc:stamp("05:30"),reviewEvidenceSha256:H("source review"),sourceRegistryFilePath:null,sourceRegistrySha256:null},
   parsedIndex={schema:"v39.phase6.run-day-scoped-append-only-index.v1",runDayIndex:2,revision:3,previousIndexSha256:H("prior index"),
    manifestSha256:f.p.pairPolicy.manifestSha256,calendarSha256:H("calendar"),reviewedCodeSha:f.p.reviewedCodeSha,reviewedReleaseSha256:f.sourceScope.releaseSha256,
    reviewedRightsSha256:f.p.pairPolicy.rightsSha256,entries:[sourceEntry]},indexBytes=Buffer.from(JSON.stringify(parsedIndex)),indexSha256=sha(indexBytes);
  const makeCurrent=(observedDbClockUtc:string)=>{
   const index:any={redactedSummary:{status:"SIGNED_DAY_EPOCH_FULL_REGISTRY_READONLY_NO_DISPATCH",externalEd25519ReviewerVerified:true,
    restrictedPrivatePg16ReaderVerified:true,actualPrivateRegistryBytesRead:true,providerCalls:0,databaseWrites:0,phase6PaidGo:false,
    runDayIndex:2,indexRevision:3,indexSha256,observedDbClockUtc}};
   Object.defineProperties(index,{privateParsedIndex:{value:parsedIndex},privateCurrentIndexBytes:{value:indexBytes},getFrozen:{value:(path:string)=>path===sourceRegistryPath?sourceRegistryBytes:undefined}});
   return {index,day:{wire:{review:{indexSha256,retentionNotAfterUtc:"2035-11-25T23:00:00.000Z",validUntilUtc:"2035-11-25T23:00:00.000Z"}}}};
  };
  const sourceQuery={schema:"v39.phase5.github-source-one-query-template.v2",manifestSha256:f.p.pairPolicy.manifestSha256,queryDigestSha256:f.sourceScope.queryDigestSha256,
   plan:{openapiSha256:f.sourceScope.providerContractSha256,localFrom:"2035-11-25T19:00",localTo:"2035-11-25T23:00",ianaTimezone:"Asia/Singapore",
    acquisition:{icao:"WSSS",slot:f.sourceScope.slot,runDayIndex:2,horizon:"T-6h",serviceWindowStartUtc:f.sourceScope.serviceWindowStartUtc,serviceWindowEndUtc:f.sourceScope.serviceWindowEndUtc}}},
   page={status:"ACTUAL_CONDITIONAL_T6_POST_PRE_CANDIDATE_PAGE_NO_GO",providerCalls:0,databaseWrites:0,postPacketsIssued:0,phase6PaidGo:false,
    privateCandidates:[{flightInstanceId:f.serviceKey,expectedPacketSha256:f.stage14TaskPacketSha256,expectedSelectedTNativeUtc:stamp("12:00")}],
    privateDecisions:[{flightInstanceId:f.serviceKey,status:"ACTUAL_RETAINED_CONDITIONAL_T6_FOR_POST_REVIEW",expectedSignedPacketSha256:f.stage14TaskPacketSha256,
     queryDigestSha256:f.sourceScope.queryDigestSha256,originalPopulationQueryId:f.preReview.privatePreReceipt.observation.sourceQueryId,
     originalSourceResponseSha256:f.preReview.privatePreReceipt.observation.sourceResponseSha256,
     originalSourceAvailableAtUtc:f.preReview.privatePreReceipt.observation.sourceAvailableUtc,sourceExpiresAtUtc:f.preReview.privatePreReceipt.observation.sourceExpiresUtc,
     selectedScheduledDepartureUtc:f.preReview.privatePreReceipt.observation.firstScheduledDepartureUtc,
     reportedScheduledDepartureUtc:f.preReview.privatePreReceipt.observation.scheduledDepartureUtc,configSha256:f.sourceScope.configSha256,selectedTVersion:f.sourceScope.selectedTVersion}],
    privateSourceScope:{manifestSha256:f.p.pairPolicy.manifestSha256,rightsReviewSha256:f.p.pairPolicy.rightsSha256,reviewedReleaseSha256:f.sourceScope.releaseSha256,
     providerContractSha256:f.sourceScope.providerContractSha256,runDayIndex:2,airportIcao:"WSSS",horizon:"T-6h",queryDigestSha256:f.sourceScope.queryDigestSha256,
     expectedServiceWindowStartUtc:f.sourceScope.serviceWindowStartUtc,expectedServiceWindowEndUtc:f.sourceScope.serviceWindowEndUtc,slot:"HUB",
     conditionalServiceScope:{reviewedConditionalServiceScope:true,protocolSha256:f.preReview.privatePreReceipt.observation.protocolSha256,cohortStartUtc:f.sourceScope.cohortStartUtc}},
    privateReviewedFrameSha256:f.sourceScope.frameSha256,runDayIndex:2,
    privateSourceQueryBytes:Buffer.from(JSON.stringify(sourceQuery)),privateIndexSha256:indexSha256,privateSourceRegistryPath:sourceRegistryPath,privateSourceRegistrySha256:sourceRegistrySha256,
    privateSourceQueryRetentionNotAfterUtc:"2035-11-25T23:00:00.000Z"};
  const publisherKeys={post:generateKeyPairSync("ed25519"),day:generateKeyPairSync("ed25519"),query:generateKeyPairSync("ed25519")},fp=(k:any)=>sha(k.export({format:"der",type:"spki"})),
   publicationTrust={independentStudyTrustPinsApproved:true,independentPostReviewerPinsApproved:true,reviewedCodeSha:f.p.reviewedCodeSha,
    manifestSha256:f.p.pairPolicy.manifestSha256,rightsSha256:f.p.pairPolicy.rightsSha256,releaseSha256:f.sourceScope.releaseSha256,calendarSha256:H("calendar"),
    expectedReaderSessionLogin:"phase6_private_reader_login_integration",postReviewerFingerprintSha256:fp(publisherKeys.post.publicKey),
    postReviewerPublicKeyPem:publisherKeys.post.publicKey.export({format:"pem",type:"spki"}).toString(),
    dayReviewerFingerprintSha256:fp(publisherKeys.day.publicKey),dayReviewerPublicKeyPem:publisherKeys.day.publicKey.export({format:"pem",type:"spki"}).toString(),
    queryReviewerFingerprintSha256:fp(publisherKeys.query.publicKey),queryReviewerPublicKeyPem:publisherKeys.query.publicKey.export({format:"pem",type:"spki"}).toString()},
   nativePolicy={schema:"v39.phase6.native-post-physical-window-policy.v1",independentPostRequestGeometryApproved:true,delegatedPostPacketAndDayAppendApproved:true,
    independentSourceContentsUseAndRESTReleaseAttested:true,independentProviderContentRetentionApproved:true,reviewedCodeSha:f.p.reviewedCodeSha,
    manifestSha256:publicationTrust.manifestSha256,rightsSha256:publicationTrust.rightsSha256,releaseSha256:publicationTrust.releaseSha256,calendarSha256:publicationTrust.calendarSha256,
    reviewedFrameSha256:f.sourceScope.frameSha256,reviewedProviderPriceSha256:H("price"),reviewedCategoryBudgetSha256:H("budget"),
    reviewedProviderContractSha256:f.sourceScope.providerContractSha256,externalPostContentsAndBudgetEvidenceSha256:H("contents and budget"),
    postReviewerFingerprintSha256:publicationTrust.postReviewerFingerprintSha256,dayReviewerFingerprintSha256:publicationTrust.dayReviewerFingerprintSha256,
    queryReviewerFingerprintSha256:publicationTrust.queryReviewerFingerprintSha256,expectedPublisherSessionLogin:"phase6_private_publisher_login_integration",
    maximumPrivateRetentionHours:48,maximumIndexRevision:1024,maximumPopulationStalenessSeconds:3600,followupAfterPartitionEndSeconds:1800,
    dispatchWindowSeconds:1200,expectedApiUnitsPerGet:2,validFromUtc:stamp("00:00"),validUntilUtc:"2035-11-26T00:00:00.000Z"},
   authority:any={policyBytes:Buffer.from(JSON.stringify(nativePolicy)),postReviewerKey:publisherKeys.post.privateKey,dayReviewerKey:publisherKeys.day.privateKey,
    independentDelegatedPostAndDayAppendApproved:true,noProviderCredentialsInReviewer:true};
  authority.expectedPolicySha256=sha(authority.policyBytes);
  const compiled:any={policy:{schema:"v39.phase6.conditional-schedule-production-policy.v1",reviewedCodeSha:f.p.reviewedCodeSha,
    pairPolicy:{...f.p.pairPolicy},contractSha256:f.p.contractSha256,profileSha256:f.p.profileSha256,researchExpiryUtc:f.p.researchExpiryUtc,
    firstRunDayIndex:f.p.firstRunDayIndex,lastRunDayIndex:f.p.lastRunDayIndex,
    requestPolicy:{nativeDelegationSha256:authority.expectedPolicySha256,prearmLeadSeconds:900,dispatchLeadSeconds:300,dispatchWindowSeconds:240}},
   policySha256:H("conditional policy"),trust:{policyBytes:Buffer.from("compiled policy"),expectedPolicySha256:H("conditional policy"),
    prePublicKeyPem:f.trust.prePublicKeyPem,postPublicKeyPem:f.trust.postPublicKeyPem},
   nativePolicy:{releaseSha256:f.sourceScope.releaseSha256,reviewedProviderContractSha256:f.sourceScope.providerContractSha256,reviewedFrameSha256:f.sourceScope.frameSha256},
   dailyPolicy:{conditionalLaterPermitReview:{protocolSha256:f.p.pairPolicy.protocolSha256,standaloneNoT24ProtocolSha256:f.p.standaloneNoT24ProtocolSha256}},
   preProofReviewerFingerprintSha256:fp(createPublicKey(f.trust.independentReviewerPublicKeyPem)),prePolicy:{contract:f.contract,profile:f.profile}};
  const resources:any={compiled,readStandalonePre:vi.fn(),preflight:vi.fn()};
  const args={resources,actual,page,current:makeCurrent(publishClock),authority,trust:publicationTrust,githubRunId:"1234567890",prePacketExpiresAtUtc:"2035-11-25T23:00:00.000Z",
   standalone:{trust:f.trust,preReviewWire:{preWire:f.preReview.privatePreWire,independentReviews:{sourceFreezeWire:f.preReview.privateIndependentReviews.sourceFreezeWire,
    missingT24Wire:f.preReview.privateIndependentReviews.missingT24Wire}},prePacketBytes:f.prePacketBytes,
    independentReviewerPublicKeyPem:f.trust.independentReviewerPublicKeyPem}};
  const publication=buildP6ConditionalPostPacket(args),packet=JSON.parse(publication.privatePacketBytes.toString("utf8"));
  const binding=readP6StandaloneT6PostBinding(packet,compiled,publishClock,"1234567890");
  expect(publication).toMatchObject({status:"CONDITIONAL_POST_PACKET_AWAIT_PUBLICATION_NO_GO",providerCalls:0,phase6PaidGo:false});
  expect(binding.prePacketBytes.equals(f.prePacketBytes)).toBe(true);expect(binding.packet.flightInstanceId).toBe(f.serviceKey);
  expect(publication.privateWire.review.retentionNotAfterUtc).toBe("2035-11-25T23:00:00.000Z");
  const receipt:any={redactedSummary:{status:"VERIFIED_ONE_PRIVATE_PACKET_BYTE_TRANSPORT_NO_GO",verifiedEd25519Review:true,kind:"POST_PACKET",runDayIndex:2,shardIndex:1,
   contentSha256:publication.privateWire.review.contentSha256,observedDatabaseClockUtc:readbackClock,providerCalls:0,databaseWrites:0}};
  Object.defineProperties(receipt,{privateBytes:{value:publication.privatePacketBytes},privateLogicalPath:{value:publication.privateWire.review.logicalPath}});
  const append=buildP6PostDayAppend({currentDay:makeCurrent(appendClock),signedPacket:publication,receipt,
   authority:{...authority,conditionalProductionCompiled:compiled,conditionalProductionTrust:compiled.trust,githubRunId:args.githubRunId},trust:publicationTrust});
  const indexed=JSON.parse(append.privateIndexBytes.toString("utf8"));
  expect(indexed.entries.at(-1)).toMatchObject({lane:"POST",filePath:publication.privateWire.review.logicalPath,notBeforeUtc:stamp("13:45"),hardLatestUtc:stamp("13:59"),sourceRegistryFilePath:sourceRegistryPath});
  const committed={...f.committedPost,packet:binding.packet,reservationSha256:H("committed POST reservation")};
  mocks.readAnchor.mockResolvedValue({anchor:f.anchor,observedDbClockUtc:stamp("14:00")});mocks.readGroup.mockResolvedValue({...f.group,observedAtUtc:"2035-11-25T14:00:01.000Z"});
  mocks.readClock.mockResolvedValue(publishClock);
  const roleScope={runId:"1234567890",codeSha:f.p.reviewedCodeSha,manifestSha256:publicationTrust.manifestSha256,rightsSha256:publicationTrust.rightsSha256,
   originalRunId:"1234567890",day:2,packetSha256:sha(publication.privatePacketBytes)},roleRoot=mkdtempSync(join(tmpdir(),"standalone-t6-review-")),
   socket=join(roleRoot,"review.sock"),roleResources:any={compiled,source:sourcePool,scoped:scopedReader};
  chmodSync(roleRoot,0o700);
  let reviewer:Awaited<ReturnType<typeof listenP7PostRole>>|undefined,reviewError:unknown;
  let envelope:any;
  try{
   reviewer=await listenP7PostRole(socket,roleScope,"reviewer",async q=>{
    expect(q.op).toBe("standalone");expect(q.body).toEqual({committed});
    try{return await issueP6StandaloneT6PostRoleReview({packet,resources:roleResources,committedPost:q.body.committed,postSigner});}
    catch(err){reviewError=err;throw err;}
   },20*60000);
   try{envelope=await callP7PostRole(socket,roleScope,"standalone",{committed},120000);}
   catch(err){throw reviewError??err;}
  }finally{await reviewer?.close();rmSync(roleRoot,{recursive:true,force:true});}
  const verified=await verifyP6StandaloneT6ActualPostEnvelope({...f,committedPost:committed,envelope,nowUtc:stamp("14:01"),sourcePool,scopedReader,
   scopedReaderRole:"phase7_post_scoped_prod20261120"});
  requireP6StandaloneT6ActualPostIssue(verified);
  const prepared=prepareP7StandaloneT6ConditionalBundle({trust:f.trust,result:verified.privatePair,
   contract:f.contract,fragment:verified.privateFragment,preAnchor:verified.privateAnchor,fragments:[verified.privateFragment]});
  const target=prepared.bundle.conditional.rows[0],originalTarget=target.value;
  expect(Object.isFrozen(target)).toBe(true);
  expect(Reflect.set(target,"value",originalTarget===0?1:0)).toBe(false);
  expect(target.value).toBe(originalTarget);
  expect(validateP7StandaloneT6ConditionalBundle(f.contract,prepared.bundle)).toMatchObject({
   bytes:prepared.bytes,bundleSha256:prepared.bundleSha256,packetId:prepared.packetId,rowCount:1,researchExpiryUtc:prepared.researchExpiryUtc});
  let stored:any=null,pending:any=null,insertCount=0;
  const writer={connect:async()=>({query:async(sql:string,args:unknown[]=[]):Promise<any>=>{
   if(sql.startsWith("SELECT clock_timestamp() AS at,"))return {rowCount:1,rows:[{at:new Date("2035-11-25T14:00:02.000Z"),actor:"phase7_bundle_writer_prod20261120",login:"phase7_bundle_writer_prod20261120",db:"neondb",ro:false?"on":"off",replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_use:true,can_create:false,can_read:false,can_read_any:false,can_write:!false,can_write_any:!false,can_update:false,can_reference:false,can_mutate:false}]};
   if(sql.startsWith("INSERT INTO phase7_private.derived_release_bundle_v39")){insertCount++;const [packetId,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes]=args;
    pending={packetId,bundle_sha256,approval_sha256,row_count,research_expiry_utc:new Date(research_expiry_utc as string),payload_bytes};return {rowCount:1,rows:[]};}
   if(sql==="COMMIT"){stored=pending;pending=null;return {rowCount:null,rows:[]};}if(sql==="ROLLBACK"){pending=null;return {rowCount:null,rows:[]};}
   return {rowCount:null,rows:[]};},release:vi.fn()})},
   reader={connect:async()=>({query:async(sql:string):Promise<any>=>{
   if(sql.startsWith("SELECT clock_timestamp() AS at,"))return {rowCount:1,rows:[{at:new Date("2035-11-25T14:00:02.000Z"),actor:"phase7_bundle_reader_prod20261120",login:"phase7_bundle_reader_prod20261120",db:"neondb",ro:true?"on":"off",replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_use:true,can_create:false,can_read:true,can_read_any:true,can_write:!true,can_write_any:!true,can_update:false,can_reference:false,can_mutate:false}]};
   return sql.startsWith("SELECT bundle_sha256")&&stored?
    {rowCount:1,rows:[{bundle_sha256:stored.bundle_sha256,approval_sha256:stored.approval_sha256,row_count:stored.row_count,
     research_expiry_utc:stored.research_expiry_utc,payload_bytes:stored.payload_bytes}]}:sql.startsWith("SELECT bundle_sha256")?{rowCount:0,rows:[]}:{rowCount:null,rows:[]};},release:vi.fn()})};
  mocks.assertStorage.mockImplementation(async(_client:any,role:string,_readOnly:boolean,expiry:string)=>{
   expect(["phase7_bundle_reader_prod20261120","phase7_bundle_writer_prod20261120"]).toContain(role);
   expect(Date.parse(expiry)).toBeLessThanOrEqual(Date.parse(f.contract.researchExpiryUtc));return new Date("2035-11-25T14:01:01.000Z");
  });
  const settled=await settleP7StandaloneT6ConditionalSchedule({trust:f.trust,issued:verified,committedPost:committed,contract:f.contract,profile:f.profile,
   bundleWriter:writer,bundleReader:reader});
  expect(settled).toMatchObject({status:"STANDALONE_T6_BUNDLE_DURABLE_INDEPENDENT_READBACK",databaseWrites:1,insertAttempts:1,independentlyReadBack:true,
   conditionalObserved:1,physicalObserved:0,providerCalls:0});
  expect(insertCount).toBe(1);expect(stored.bundle_sha256).toBe(prepared.bundleSha256);
  expect(stored.payload_bytes).toEqual(Buffer.from(prepared.bytes));
  // Separate synthetic prospective observation of the same signed route;
  // exercise the shared verifier using the real standalone PRE reader.
  // This fixture-only clock is NOT a production replay or later approval.
  const checkClock=stamp("13:50");
  mocks.readClock.mockResolvedValue(checkClock);
  mocks.readAnchor.mockResolvedValue({anchor:f.anchor,observedDbClockUtc:checkClock});
  mocks.readGroup.mockResolvedValue({...f.group,observedAtUtc:checkClock});
  const readonlyResources:any={compiled,source:sourcePool,withPre:async()=>{throw Error("wrong scientific tier")},
   readStandalonePre:async(b:any)=>readP6ActualStandaloneT6PreGroup({...preInput,trust:b.trust,preReview:b.preReview,
    prePacketBytes:b.prePacketBytes,sourceScope:bindP6StandaloneT6PlanningSourceScope(compiled,b.page,b.trust,b.preReview),
    sourcePool,scopedReader,scopedReaderRole:"phase7_post_scoped_prod20261120"})};
  const pre=await readP6AuthenticatedConditionalPostPre(readonlyResources,packet,binding.packet,true);
  expect(pre).toEqual({observedDbClockUtc:checkClock,observedValidHorizonCount:1,missingPreHorizons:["T-24h","T-90m"]});
  await expect(readP6AuthenticatedConditionalPostPre(readonlyResources,packet,binding.packet,false)).rejects.toThrow("SIGNED_DISPATCH_CLOCK");
  expect(insertCount).toBe(1);
 });
 it("uses the actual post-review receiver clock, never the earlier watermark clock",async()=>{
  const f=fixture(),sourcePool={connect:vi.fn()},scopedReader={connect:vi.fn()},
   input={...f,sourcePool,scopedReader,scopedReaderRole:"phase7_post_scoped_prod20261120"};
  const watermarkObservedAtUtc=stamp("14:00"),issue=vi.fn(async()=>privateP6StandaloneT6ActualPostEnvelope(await issueP6StandaloneT6PostReceipt(input))),
   verify=vi.fn((envelope:ReturnType<typeof privateP6StandaloneT6ActualPostEnvelope>,nowUtc:string)=>verifyP6StandaloneT6ActualPostEnvelope({...input,envelope,nowUtc}));
  mocks.readClock.mockImplementation(async()=>{expect(issue).toHaveBeenCalledTimes(1);return f.audit.observedDbClockUtc});
  const verified=await receiveP6StandaloneT6PostReview({source:sourcePool,watermarkObservedAtUtc,issue,verify});
  expect(verify).toHaveBeenCalledWith(expect.anything(),f.audit.observedDbClockUtc);
  expect(verified.status).toBe("STANDALONE_T6_POST_ENVELOPE_VERIFIED_FROM_ACTUAL_SOURCE_AND_SCOPED_TASK");
  mocks.readClock.mockResolvedValue("2035-11-25T13:59:59.999Z");verify.mockClear();
  await expect(receiveP6StandaloneT6PostReview({source:sourcePool,watermarkObservedAtUtc,issue,verify})).rejects.toThrow("STANDALONE_REVIEW_HANDOFF_CLOCK");
  expect(verify).not.toHaveBeenCalled();
  // Use a valid signed wire with a fresh receiver observation, but regress
  // its subsequent independent SOURCE/group reads behind that observation.
  mocks.readClock.mockResolvedValue("2035-11-25T14:00:02.000Z");
  await expect(receiveP6StandaloneT6PostReview({source:sourcePool,watermarkObservedAtUtc,issue,verify})).rejects.toThrow("STANDALONE_REVIEW_RECEIVER_CLOCK");
 });
 it("refuses a changed original Stage14 packet before either protected read",async()=>{
  const f=fixture(),changed=Buffer.from(f.prePacketBytes);changed[changed.length-2]^=1;
  await expect(issueP6StandaloneT6PostReceipt({...f,prePacketBytes:changed,sourcePool:{connect:vi.fn()},scopedReader:{connect:vi.fn()},scopedReaderRole:"phase7_post_scoped_prod20261120"}))
   .rejects.toThrow(/SIGNED_STAGE14_TASK_PACKET_DIGEST/);
  expect(mocks.readActual).not.toHaveBeenCalled();expect(mocks.readGroup).not.toHaveBeenCalled();
 });
 it("refuses POST source identity or freshness drift while reading the scoped task",async()=>{
  const f=fixture(),sourcePool={connect:vi.fn()},scopedReader={connect:vi.fn()};
  // Keep the same schedule/body but change the source query identity between
  // the before/after snapshots around the scoped task read.
  const drifted={...f.audit,row:{...f.audit.row,population_query_id:"c23e4567-e89b-42d3-a456-426614174099"}};
  mocks.readActual.mockResolvedValueOnce(f.audit).mockResolvedValueOnce(drifted);
  await expect(issueP6StandaloneT6PostReceipt({...f,sourcePool,scopedReader,scopedReaderRole:"phase7_post_scoped_prod20261120"}))
   .rejects.toThrow(/ACTUAL_POST_OR_GROUP_DRIFT/);
  expect(mocks.readActual).toHaveBeenCalledTimes(2);expect(mocks.readGroup).toHaveBeenCalledTimes(1);
 });
 it("reverifies the signed standalone POST envelope and actual source/task after JSON role transport",async()=>{
  const f=fixture(),sourcePool={connect:vi.fn()},scopedReader={connect:vi.fn()},issued=await issueP6StandaloneT6PostReceipt({...f,sourcePool,scopedReader,
   scopedReaderRole:"phase7_post_scoped_prod20261120"}),envelope=JSON.parse(JSON.stringify(privateP6StandaloneT6ActualPostEnvelope(issued)));
  expect(Object.keys(envelope).sort()).toEqual(["commit","committedPostScopeSha256","independentReviews","postWire","preWire"]);
  expect(JSON.stringify(envelope)).not.toContain("privateAnchor");
  mocks.readActual.mockClear();mocks.readAnchor.mockClear();mocks.readGroup.mockClear();
  const verified=await verifyP6StandaloneT6ActualPostEnvelope({...f,envelope,nowUtc:stamp("14:01"),sourcePool,scopedReader,
   scopedReaderRole:"phase7_post_scoped_prod20261120"});
  requireP6StandaloneT6ActualPostIssue(verified);
  expect(verified.status).toBe("STANDALONE_T6_POST_ENVELOPE_VERIFIED_FROM_ACTUAL_SOURCE_AND_SCOPED_TASK");
  expect(verified.privateTaskPacketSha256).toBe(f.stage14TaskPacketSha256);
  expect(verified.privatePair.privatePostReceipt.observation.scheduledDepartureUtc).toBe(stamp("12:25"));
  expect(mocks.readActual).toHaveBeenCalledTimes(2);expect(mocks.readAnchor).toHaveBeenCalledTimes(2);
  expect(mocks.readGroup).toHaveBeenCalledTimes(1);
  mocks.readActual.mockClear();mocks.readAnchor.mockClear();mocks.readGroup.mockClear();
  const tampered={...envelope,postWire:{...envelope.postWire,signatureBase64:envelope.preWire.signatureBase64}};
  await expect(verifyP6StandaloneT6ActualPostEnvelope({...f,envelope:tampered,nowUtc:stamp("14:01"),sourcePool,scopedReader,
   scopedReaderRole:"phase7_post_scoped_prod20261120"})).rejects.toThrow(/SIGNATURE/);
  expect(mocks.readActual).not.toHaveBeenCalled();expect(mocks.readAnchor).not.toHaveBeenCalled();expect(mocks.readGroup).not.toHaveBeenCalled();
 });
 it("preserves signed review time across later receiver reads and rejects stale transport",async()=>{
  const f=fixture(),sourcePool={connect:vi.fn()},scopedReader={connect:vi.fn()},issued=await issueP6StandaloneT6PostReceipt({...f,sourcePool,scopedReader,
   scopedReaderRole:"phase7_post_scoped_prod20261120"}),envelope=JSON.parse(JSON.stringify(privateP6StandaloneT6ActualPostEnvelope(issued)));
  const signedReview=issued.privatePair.privatePostReceipt.observation.reviewedAtUtc;
  mocks.readAnchor.mockResolvedValue({anchor:f.anchor,observedDbClockUtc:"2035-11-25T14:00:30.000Z"});
  mocks.readActual.mockResolvedValue({...f.audit,observedDbClockUtc:"2035-11-25T14:00:31.000Z"});
  mocks.readGroup.mockResolvedValue({...f.group,observedAtUtc:"2035-11-25T14:00:31.000Z"});
  const verified=await verifyP6StandaloneT6ActualPostEnvelope({...f,envelope,nowUtc:"2035-11-25T14:00:30.000Z",sourcePool,scopedReader,
   scopedReaderRole:"phase7_post_scoped_prod20261120"});
  expect(verified.privatePair.privatePostReceipt.observation.reviewedAtUtc).toBe(signedReview);
  expect(verified.privateSourceEvidence.observedDbClockUtc).toBe("2035-11-25T14:00:31.000Z");
  mocks.readAnchor.mockResolvedValue({anchor:f.anchor,observedDbClockUtc:"2035-11-25T14:02:00.000Z"});
  mocks.readActual.mockResolvedValue({...f.audit,observedDbClockUtc:"2035-11-25T14:02:01.001Z"});
  mocks.readGroup.mockResolvedValue({...f.group,observedAtUtc:"2035-11-25T14:02:01.001Z"});
  await expect(verifyP6StandaloneT6ActualPostEnvelope({...f,envelope,nowUtc:signedReview,sourcePool,scopedReader,
   scopedReaderRole:"phase7_post_scoped_prod20261120"})).rejects.toThrow(/COMMIT_OR_POST_FRESHNESS/);
 });
 it("settles through one V0116 insert and exact independent readback; lost COMMIT acknowledgement never replays",async()=>{
  const f=fixture(),sourcePool={connect:vi.fn()},scopedReader={connect:vi.fn()},issued=await issueP6StandaloneT6PostReceipt({...f,sourcePool,scopedReader,scopedReaderRole:"phase7_post_scoped_prod20261120"}),
   envelope=JSON.parse(JSON.stringify(privateP6StandaloneT6ActualPostEnvelope(issued))),
   verified=await verifyP6StandaloneT6ActualPostEnvelope({...f,envelope,nowUtc:stamp("14:01"),sourcePool,scopedReader,scopedReaderRole:"phase7_post_scoped_prod20261120"});
  let stored:any=null,pending:any=null,insertCount=0,commitAckLost=false;
  const writerCalls:string[]=[];
  mocks.assertStorage.mockImplementation(async(_c,role,readOnly,expiry)=>{expect(["phase7_bundle_reader_prod20261120","phase7_bundle_writer_prod20261120"]).toContain(role);
   expect(Date.parse(expiry)).toBeLessThanOrEqual(Date.parse(f.contract.researchExpiryUtc));return new Date("2035-11-25T14:00:02.000Z");});
  const writer={connect:async()=>({query:async(sql:string,args:unknown[]=[]):Promise<any>=>{
   writerCalls.push(sql);
   if(sql.startsWith("SELECT clock_timestamp() AS at,"))return {rowCount:1,rows:[{at:new Date("2035-11-25T14:00:02.000Z"),actor:"phase7_bundle_writer_prod20261120",login:"phase7_bundle_writer_prod20261120",db:"neondb",ro:false?"on":"off",replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_use:true,can_create:false,can_read:false,can_read_any:false,can_write:!false,can_write_any:!false,can_update:false,can_reference:false,can_mutate:false}]};
   if(sql.startsWith("INSERT INTO phase7_private.derived_release_bundle_v39")){insertCount++;const [packetId,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes]=args;pending={packetId,bundle_sha256,approval_sha256,row_count,research_expiry_utc:new Date(research_expiry_utc as string),payload_bytes};return {rowCount:1,rows:[]};}
   if(sql==="COMMIT"){stored=pending;pending=null;if(commitAckLost)throw Error("COMMIT_ACK_LOST");return {rowCount:null,rows:[]};}
   if(sql==="ROLLBACK"){pending=null;return {rowCount:null,rows:[]};}
   return {rowCount:null,rows:[]};},release:vi.fn()})};
  const reader={connect:async()=>({query:async(sql:string,args:unknown[]=[]):Promise<any>=>{
   if(sql.startsWith("SELECT clock_timestamp() AS at,"))return {rowCount:1,rows:[{at:new Date("2035-11-25T14:00:02.000Z"),actor:"phase7_bundle_reader_prod20261120",login:"phase7_bundle_reader_prod20261120",db:"neondb",ro:"on",replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_use:true,can_create:false,can_read:true,can_read_any:true,can_write:false,can_write_any:false,can_update:false,can_reference:false,can_mutate:false}]};
   if(sql.startsWith("SELECT bundle_sha256"))return stored?{rowCount:1,rows:[{bundle_sha256:stored.bundle_sha256,approval_sha256:stored.approval_sha256,row_count:stored.row_count,
    research_expiry_utc:stored.research_expiry_utc,payload_bytes:stored.payload_bytes}]}:{rowCount:0,rows:[]};
   return {rowCount:null,rows:[]};},release:vi.fn()})};
  const settle=(postIssue:typeof verified=verified)=>settleP7StandaloneT6ConditionalSchedule({trust:f.trust,issued:postIssue,committedPost:f.committedPost,contract:f.contract,profile:f.profile,
   bundleWriter:writer,bundleReader:reader});
  await expect(settle(issued as typeof verified)).rejects.toThrow("RECEIVER_VERIFIED_POST_ISSUE_REQUIRED");
  expect(insertCount).toBe(0);
  const sourceReads={actual:mocks.readActual.mock.calls.length,anchor:mocks.readAnchor.mock.calls.length,group:mocks.readGroup.mock.calls.length};
  commitAckLost=true;
  const first=await settle();
  expect({actual:mocks.readActual.mock.calls.length,anchor:mocks.readAnchor.mock.calls.length,group:mocks.readGroup.mock.calls.length}).toEqual(sourceReads);
  expect(first).toMatchObject({status:"STANDALONE_T6_BUNDLE_EXACT_READBACK_NO_REPLAY",databaseWrites:0,insertAttempts:1,independentlyReadBack:true,providerCalls:0});
  expect(insertCount).toBe(1);
  expect(writerCalls.filter(q=>q.startsWith("SET LOCAL"))).toEqual(["SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'"]);
  expect(writerCalls.filter(q=>q==="COMMIT")).toHaveLength(1);expect(writerCalls.filter(q=>q==="ROLLBACK")).toHaveLength(0);
  const retry=await settle();
  expect({actual:mocks.readActual.mock.calls.length,anchor:mocks.readAnchor.mock.calls.length,group:mocks.readGroup.mock.calls.length}).toEqual(sourceReads);
  expect(retry).toMatchObject({status:"STANDALONE_T6_BUNDLE_EXACT_READBACK_NO_REPLAY",databaseWrites:0,insertAttempts:0,independentlyReadBack:true});
  expect(insertCount).toBe(1);
  expect(writerCalls.filter(q=>q.startsWith("SET LOCAL"))).toHaveLength(1);
 });
});

describe("S012/T224 shared actual standalone PRE planning",()=>{
 const input=(f:ReturnType<typeof fixture>)=>({...f,sourcePool:{connect:vi.fn()},scopedReader:{connect:vi.fn()},scopedReaderRole:"phase7_post_scoped_prod20261120"});
 function planning(f:ReturnType<typeof fixture>){
  mocks.readAnchor.mockResolvedValue({anchor:f.anchor,observedDbClockUtc:stamp("13:46")});
  mocks.readGroup.mockResolvedValue({...f.group,observedAtUtc:stamp("13:46")});
 }
 it("reads one original T6 and exact task before W without any POST, T24 witness or write",async()=>{
  const f=fixture();planning(f);
  const {committedPost,postSigner,...preInput}=input(f);
  const result=await readP6ActualStandaloneT6PreGroup(preInput);
  expect(result).toMatchObject({status:"ACTUAL_STANDALONE_T6_PRE_GROUP_VERIFIED_NO_PAID_GO",providerCalls:0,databaseWrites:0,phase6PaidGo:false});
  expect(result.privateTaskPacketSha256).toBe(f.stage14TaskPacketSha256);
  expect(result.privateFragments).toHaveLength(1);
  expect(result.privateFragments[0].packetSha256).toBe(f.originalPacketSha256);
  expect(mocks.readAnchor).toHaveBeenCalledTimes(1);
  expect(mocks.readAnchor).toHaveBeenCalledWith(preInput.sourcePool,f.stage14TaskPacketSha256,expect.anything(),"PLANNING_BEFORE_W");
  expect(mocks.readGroup).toHaveBeenCalledTimes(1);
  expect(mocks.readGroup).toHaveBeenCalledWith(preInput.scopedReader,preInput.scopedReaderRole,f.contract,f.profile,f.anchor,expect.any(String),f.stage14TaskPacketSha256,"PLANNING_BEFORE_W");
  expect(mocks.readActual).not.toHaveBeenCalled();expect(mocks.matchActual).not.toHaveBeenCalled();expect(mocks.assertStorage).not.toHaveBeenCalled();
  expect(JSON.stringify(result)).not.toMatch(/leg:g5a:|privateAnchor|privateFragments|SQ78/);
 });
 it("rejects incomplete or mismatched signed task scope before source reads",async()=>{
  const f=fixture();planning(f);
  await expect(readP6ActualStandaloneT6PreGroup({...input(f),sourceScope:{...f.sourceScope,frameSha256:sha("wrong frame")}})).rejects.toThrow("STANDALONE_PRE_TASK_PACKET");
  expect(mocks.readAnchor).not.toHaveBeenCalled();expect(mocks.readGroup).not.toHaveBeenCalled();
 });
 it("uses the distinct approved no-T24 protocol and existing missingness/native-semantics decision before any source read",async()=>{
  for(const review of [{reviewedProtocolSha256:sha("protocol")},{reviewedProtocolSha256:sha("unapproved")},
   {reviewedNativeTSemanticsSha256:sha("wrong semantics")},{independentLaterAsOfAndMissingnessReviewAttested:false}]){
   const f=fixture(review);planning(f);
   await expect(readP6ActualStandaloneT6PreGroup(input(f))).rejects.toThrow("MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW");
  }
  expect(mocks.readAnchor).not.toHaveBeenCalled();expect(mocks.readGroup).not.toHaveBeenCalled();
 });
 it("refuses wrong task or fragment even with a valid independent PRE receipt",async()=>{
  const f=fixture();planning(f);
  mocks.readGroup.mockResolvedValue({...f.group,observedAtUtc:stamp("13:46"),conditionalTaskProof:{...f.group.conditionalTaskProof,packetSha256:sha("wrong task")}});
  await expect(readP6ActualStandaloneT6PreGroup(input(f))).rejects.toThrow("SCOPED_T6_FRAGMENT_OR_TASK_PROOF");
  mocks.readGroup.mockResolvedValue({...f.group,observedAtUtc:stamp("13:46"),fragments:[]});
  await expect(readP6ActualStandaloneT6PreGroup(input(f))).rejects.toThrow("SCOPED_T6_FRAGMENT_OR_TASK_PROOF");
  expect(mocks.readActual).not.toHaveBeenCalled();
 });
 it("does not turn a stale or crossed-W read into planning evidence",async()=>{
  const f=fixture();planning(f);
  for(const clock of [stamp("13:45"),stamp("13:49"),stamp("14:00")]){
   mocks.readGroup.mockResolvedValue({...f.group,observedAtUtc:clock});
   await expect(readP6ActualStandaloneT6PreGroup(input(f))).rejects.toThrow("SCOPED_T6_CLOCK_OR_COMMIT");
  }
  mocks.readAnchor.mockResolvedValue({anchor:f.anchor,observedDbClockUtc:stamp("13:59")});
  mocks.readGroup.mockResolvedValue({...f.group,observedAtUtc:stamp("14:00")});
  await expect(readP6ActualStandaloneT6PreGroup(input(f))).rejects.toThrow("SCOPED_T6_CLOCK_OR_COMMIT");
  expect(mocks.readActual).not.toHaveBeenCalled();
 });
 it("reverifies independent signatures against the current trust before returning planning evidence",async()=>{
  const f=fixture();planning(f);
  const wrong=generateKeyPairSync("ed25519").publicKey.export({format:"pem",type:"spki"}).toString();
  await expect(readP6ActualStandaloneT6PreGroup({...input(f),trust:{...f.trust,independentReviewerPublicKeyPem:wrong}})).rejects.toThrow("SIGNER_PIN");
  expect(mocks.readActual).not.toHaveBeenCalled();
 });
});

describe("S012/T224 shared protected planning scope projection",()=>{
 function scoped(f:ReturnType<typeof fixture>){
  const o=f.preReview.privatePreReceipt.observation,s=f.sourceScope,compiled:any={policy:f.p,
   dailyPolicy:{conditionalLaterPermitReview:{standaloneNoT24ProtocolSha256:f.p.standaloneNoT24ProtocolSha256}},
   nativePolicy:{releaseSha256:s.releaseSha256,reviewedProviderContractSha256:s.providerContractSha256,reviewedFrameSha256:s.frameSha256},
   preProofReviewerFingerprintSha256:f.p.independentReviewerSpkiSha256};
  const candidate={flightInstanceId:o.serviceKey,expectedPacketSha256:f.stage14TaskPacketSha256,expectedSelectedTNativeUtc:o.firstScheduledDepartureUtc},
   decision={flightInstanceId:o.serviceKey,status:"ACTUAL_RETAINED_CONDITIONAL_T6_FOR_POST_REVIEW",expectedSignedPacketSha256:f.stage14TaskPacketSha256,
    queryDigestSha256:s.queryDigestSha256,originalPopulationQueryId:o.sourceQueryId,originalSourceResponseSha256:o.sourceResponseSha256,
    originalSourceAvailableAtUtc:o.sourceAvailableUtc,sourceExpiresAtUtc:o.sourceExpiresUtc,selectedScheduledDepartureUtc:o.firstScheduledDepartureUtc,
    reportedScheduledDepartureUtc:o.scheduledDepartureUtc,configSha256:s.configSha256,selectedTVersion:s.selectedTVersion};
  const page={status:"ACTUAL_CONDITIONAL_T6_POST_PRE_CANDIDATE_PAGE_NO_GO",providerCalls:0,databaseWrites:0,postPacketsIssued:0,phase6PaidGo:false,
   runDayIndex:o.runDayIndex,privateReviewedFrameSha256:s.frameSha256,privateCandidates:[candidate],privateDecisions:[decision],
   privateSourceScope:{manifestSha256:o.manifestSha256,rightsReviewSha256:o.rightsSha256,reviewedReleaseSha256:s.releaseSha256,providerContractSha256:s.providerContractSha256,
    queryDigestSha256:s.queryDigestSha256,runDayIndex:o.runDayIndex,airportIcao:o.originIcao,horizon:"T-6h",slot:s.slot,
    conditionalServiceScope:{reviewedConditionalServiceScope:true,protocolSha256:o.protocolSha256,cohortStartUtc:s.cohortStartUtc},
    expectedServiceWindowStartUtc:s.serviceWindowStartUtc,expectedServiceWindowEndUtc:s.serviceWindowEndUtc}};
  return {compiled,page,candidate,decision};
 }
 it("reuses the existing SOURCE scope and actual decision metadata for the exact independently reviewed task",async()=>{
  const f=fixture(),{compiled,page}=scoped(f);
  const sourceScope=bindP6StandaloneT6PlanningSourceScope(compiled,page,f.trust,f.preReview);
  expect(sourceScope).toEqual(f.sourceScope);expect(Object.isFrozen(sourceScope)).toBe(true);
  mocks.readAnchor.mockResolvedValue({anchor:f.anchor,observedDbClockUtc:stamp("13:46")});
  mocks.readGroup.mockResolvedValue({...f.group,observedAtUtc:stamp("13:46")});
  const actual=await readP6ActualStandaloneT6PreGroup({...f,sourceScope,sourcePool:{connect:vi.fn()},scopedReader:{connect:vi.fn()},scopedReaderRole:"phase7_post_scoped_prod20261120"});
  expect(actual.phase6PaidGo).toBe(false);expect(actual.privateFragments).toHaveLength(1);
  expect(mocks.readActual).not.toHaveBeenCalled();
 });
 it("binds a transported standalone POST envelope to the protected source page before source/task verification",async()=>{
  const f=fixture(),{compiled,page}=scoped(f),sourcePool={connect:vi.fn()},scopedReader={connect:vi.fn()},
   issued=await issueP6StandaloneT6PostReceipt({...f,sourcePool,scopedReader,scopedReaderRole:"phase7_post_scoped_prod20261120"}),
   envelope=JSON.parse(JSON.stringify(privateP6StandaloneT6ActualPostEnvelope(issued)));
  mocks.readActual.mockClear();mocks.readAnchor.mockClear();mocks.readGroup.mockClear();
  const verified=await verifyP6StandaloneT6PostEnvelopeAgainstReviewedPage({trust:f.trust,prePacketBytes:f.prePacketBytes,
   committedPost:f.committedPost,envelope,nowUtc:stamp("14:01"),sourcePool,scopedReader,scopedReaderRole:"phase7_post_scoped_prod20261120",
   contract:f.contract,profile:f.profile,compiled,page});
  expect(verified.status).toBe("STANDALONE_T6_POST_ENVELOPE_VERIFIED_FROM_ACTUAL_SOURCE_AND_SCOPED_TASK");
  expect(mocks.readAnchor.mock.calls[0]?.[2]?.sourceScope).toEqual(f.sourceScope);
  expect(verified.privateSourceEvidence.source).toMatchObject({queryId:f.committedPost.populationQueryId,
   responseSha256:f.committedPost.responseSha256,bodySha256:f.sourceBodyPostSha});
  expect(verified.privateSourceEvidence.reportedScheduledUtc).toBe(f.scheduledPost);
  expect(mocks.readActual).toHaveBeenCalledTimes(2);expect(mocks.readAnchor).toHaveBeenCalledTimes(2);expect(mocks.readGroup).toHaveBeenCalledTimes(1);
  mocks.readActual.mockClear();mocks.readAnchor.mockClear();mocks.readGroup.mockClear();
  const tampered={...envelope,postWire:{...envelope.postWire,signatureBase64:envelope.preWire.signatureBase64}};
  await expect(verifyP6StandaloneT6PostEnvelopeAgainstReviewedPage({trust:f.trust,prePacketBytes:f.prePacketBytes,
   committedPost:f.committedPost,envelope:tampered,nowUtc:stamp("14:01"),sourcePool,scopedReader,scopedReaderRole:"phase7_post_scoped_prod20261120",
   contract:f.contract,profile:f.profile,compiled,page:{}})).rejects.toThrow(/SIGNATURE/);
  expect(mocks.readActual).not.toHaveBeenCalled();expect(mocks.readAnchor).not.toHaveBeenCalled();expect(mocks.readGroup).not.toHaveBeenCalled();
 });
 it("refuses a separate no-T24 policy that was not actually approved by the existing daily review",()=>{
  const f=fixture(),{compiled,page}=scoped(f);
  for(const protocol of [null,sha("unapproved"),f.p.pairPolicy.protocolSha256]){
   compiled.dailyPolicy.conditionalLaterPermitReview.standaloneNoT24ProtocolSha256=protocol;
   expect(()=>bindP6StandaloneT6PlanningSourceScope(compiled,page,f.trust,f.preReview)).toThrow("STANDALONE_EXISTING_REVIEW_SCOPE");
  }
 });
 it("requires the standalone PRE signatures to use the already pinned independent PRE reviewer",()=>{
  const f=fixture(),{compiled,page}=scoped(f),wrong=generateKeyPairSync("ed25519").publicKey.export({format:"pem",type:"spki"}).toString();
  const cases:any[]=[
   [compiled,{...f.trust,independentReviewerPublicKeyPem:wrong}],
   [{...compiled,preProofReviewerFingerprintSha256:sha("different reviewer")},f.trust],
   [compiled,{...f.trust,independentReviewerPublicKeyPem:""}]
  ];
  for(const [candidate,trust] of cases)expect(()=>bindP6StandaloneT6PlanningSourceScope(candidate,page,trust,f.preReview)).toThrow("STANDALONE_EXISTING_REVIEW_SCOPE");
  expect(mocks.readAnchor).not.toHaveBeenCalled();
 });
 it("does not project another task, witnessed candidate, original response or SOURCE policy as standalone scope",()=>{
  const f=fixture(),{compiled,page,candidate,decision}=scoped(f);
  for(const patch of [
   {privateCandidates:[{...candidate,expectedPacketSha256:sha("other task")}]},
   {privateCandidates:[{...candidate,expectedT24ReceiptSha256:sha("witness")}]},
   {privateCandidates:[candidate,candidate]},
   {privateDecisions:[{...decision,originalSourceResponseSha256:sha("other original")}]},
   {privateDecisions:[{...decision,status:"CONDITIONAL_T6_UNAVAILABLE_OR_AMBIGUOUS"}]},
   {privateSourceScope:{...page.privateSourceScope,conditionalServiceScope:{...page.privateSourceScope.conditionalServiceScope,protocolSha256:sha("other source")}}}
  ])expect(()=>bindP6StandaloneT6PlanningSourceScope(compiled,{...page,...patch},f.trust,f.preReview)).toThrow(/STANDALONE_(EXACT_TASK_AND_ORIGINAL|ORIGINAL_CANDIDATE_SCOPE)/);
  expect(mocks.readAnchor).not.toHaveBeenCalled();
 });
});
