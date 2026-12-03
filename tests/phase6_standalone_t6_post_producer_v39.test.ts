import {createHash,generateKeyPairSync} from "node:crypto";
import {beforeEach,describe,expect,it,vi} from "vitest";

const mocks=vi.hoisted(()=>({readActual:vi.fn(),requireActual:vi.fn(),readGroup:vi.fn(),assertStorage:vi.fn()}));
vi.mock("../server/lib/disruption/phase6ActualPostOutcomeObservability_v39",()=>({
 readP6CommittedPostOutcomeObservability:mocks.readActual,requireP6CommittedPostOutcomeObservability:mocks.requireActual
}));
vi.mock("../server/lib/disruption/phase7PostScopedGroup_v39",()=>({readPhase7ConditionalT6ScopedGroup:mocks.readGroup}));
vi.mock("../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39",async importOriginal=>{
 const original=await importOriginal<typeof import("../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39")>();
 return {...original,assertPhase7DerivedStorageActor:mocks.assertStorage};
});

import {issueP6StandaloneT6PostReceipt} from "../server/lib/disruption/phase6StandaloneT6PostReceiptProducer_v39";
import {settleP7StandaloneT6ConditionalSchedule} from "../server/lib/disruption/phase7ConditionalScheduleSettlement_v39";
import {issueP6StandaloneT6PreReceipt,type P6StandaloneT6IndependentReview,type P6StandaloneT6PreReceipt,type P6StandaloneT6SchedulePolicy} from "../server/lib/disruption/phase6StandaloneT6ScheduleReceipts_v39";
import {serializePhase7DerivedReleasePacket} from "../server/lib/disruption/phase6DerivedTrainingReleasePacket_v39";
import {buildPhase7DerivedReleasePacket} from "../server/lib/disruption/phase7DerivedReleaseWriter_v39";
import type {Phase7DerivedReleaseContract} from "../server/lib/disruption/phase6DerivedTrainingReleaseContract_v39";
import type {Phase7ReviewedTransformationProfile} from "../server/lib/disruption/phase7ReviewedSourceTransformation_v39";
import {hashPhase7DurableCandidate as hash} from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";

const sha=(v:string|Buffer)=>createHash("sha256").update(v).digest("hex"),stamp=(h:string)=>`2035-11-25T${h}:00.000Z`;
function fixture(){
 const preSigner=generateKeyPairSync("ed25519"),postSigner=generateKeyPairSync("ed25519"),reviewer=generateKeyPairSync("ed25519"),
  fp=(k:typeof preSigner.publicKey)=>sha(k.export({format:"der",type:"spki"})),H=(s:string)=>sha(s),
  contract:Phase7DerivedReleaseContract={schema:"v39.phase6.phase7-derived-release-contract.v2",version:"v01",featureDictionarySha256:H("dict"),termsReviewSha256:H("terms"),derivedWorkReviewSha256:H("work"),
   sourceToReleaseMappingExpiryHours:24,researchExpiryUtc:"2035-11-30T00:00:00.000Z",cohortBucketCount:31,
   features:[{name:"context_bin",bucketCount:3,fieldClass:"approved_derived",transformEvidenceSha256:H("feature"),nonReconstructable:true}],
   labels:[{name:"delay_bin",bucketCount:4,fieldClass:"approved_derived",transformEvidenceSha256:H("label"),nonReconstructable:true}],allowedHorizons:["T-6h"]},
  profile:Phase7ReviewedTransformationProfile={schema:"v39.phase7.reviewed-source-transformation.v1",version:"v01",featureDictionarySha256:H("dict"),termsReviewSha256:H("terms"),derivedWorkReviewSha256:H("work"),mappingExpiryHours:24,approvedForUse:true,fields:[]},
  groupId="12345678-1234-4123-8123-123456789abc",row={horizon:"T-6h" as const,cohortBucket:1,split:"train" as const,featureBuckets:{context_bin:1},labelBuckets:{delay_bin:null},missingness:{context_bin:false,delay_bin:true},qualityFlags:0,censoring:"not_due" as const},
  packet=buildPhase7DerivedReleasePacket(contract,[row],groupId),packetBytes=Buffer.from(serializePhase7DerivedReleasePacket(contract,packet)),originalPacketSha256=sha(packetBytes),
  serviceKey=`leg:g5a:${H("service")}`,queryDigestSha256=H("query"),frameSha256=H("frame"),sourceQueryId="c23e4567-e89b-42d3-a456-426614174013",
  sourceResponseSha256=H("pre response"),sourceBodySha256=H("pre body"),task={
   schema:"v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1",reviewedCodeSha:"0123456789abcdef0123456789abcdef01234567",
   prePermit:{flightInstanceId:serviceKey,horizon:"T-6h",selectedTNativeUtc:stamp("12:00"),identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",
    reviewedProtocolAmendmentSha256:H("protocol"),expectedSourcePopulationQueryId:sourceQueryId,expectedSourceResponseSha256:sourceResponseSha256,
    manifestSha256:H("manifest"),queryDigestSha256,expectedReviewedSourceRightsSha256:H("rights"),runDayIndex:2,airportIcao:"WSSS",
    expectedOperatorFlightNumber:"SQ78",expectedDestinationIcao:"YSSY",reviewedFrameSha256:frameSha256,reviewedT24WitnessReceipt:undefined,
    reviewedStandaloneLaterNoT24:{schema:"v39.phase5.standalone-later-asof-no-t24.v1",reviewedProtocolSha256:H("protocol"),
     reviewedOriginalResponseSha256:sourceResponseSha256,reviewedNativeTSemanticsSha256:H("native T"),missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED"}}
  },prePacketBytes=Buffer.from(JSON.stringify(task)),stage14TaskPacketSha256=sha(prePacketBytes),
  p:P6StandaloneT6SchedulePolicy={schema:"v39.phase6.standalone-t6-conditional-schedule-policy.v1",reviewedCodeSha:task.reviewedCodeSha,
   pairPolicy:{schema:"v39.phase5.conditional-schedule-pair-policy.v1",manifestSha256:H("manifest"),protocolSha256:H("protocol"),rightsSha256:H("rights"),effectiveUtc:stamp("04:00"),expiresUtc:"2035-11-26T00:00:00.000Z",
    preSignerSpkiSha256:fp(preSigner.publicKey),postSignerSpkiSha256:fp(postSigner.publicKey),endpoint:"PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN",approvedSeparateTier:true},
   contractSha256:hash(contract),profileSha256:hash(profile),sourceFreezeReviewPolicySha256:H("freeze policy"),missingT24ReviewPolicySha256:H("missing policy"),independentReviewerSpkiSha256:fp(reviewer.publicKey),
   researchExpiryUtc:contract.researchExpiryUtc,firstRunDayIndex:1,lastRunDayIndex:4,independentSourceFreezeReviewRequired:true,independentT24MissingnessReviewRequired:true,physicalGateOutApproved:false,sourceMappingPersisted:false},
  policyBytes=Buffer.from(JSON.stringify(p)),trust={policyBytes,expectedPolicySha256:sha(policyBytes),prePublicKeyPem:preSigner.publicKey.export({format:"pem",type:"spki"}).toString(),
   postPublicKeyPem:postSigner.publicKey.export({format:"pem",type:"spki"}).toString(),independentReviewerPublicKeyPem:reviewer.publicKey.export({format:"pem",type:"spki"}).toString()},
  observation={schema:"v39.phase5.conditional-schedule-receipt.v1" as const,lane:"PRE" as const,manifestSha256:H("manifest"),protocolSha256:H("protocol"),rightsSha256:H("rights"),runDayIndex:2,
   serviceKey,operatorFlightNumber:"SQ78",originIcao:"WSSS",destinationIcao:"YSSY",sourceQueryId,sourceResponseSha256,sourceBodySha256,sourceAvailableUtc:stamp("05:00"),
   sourceExpiresUtc:stamp("23:00"),sourcePlannedUtc:stamp("04:50"),reviewedAtUtc:stamp("05:40"),scheduledDepartureUtc:stamp("12:00"),firstScheduledDepartureUtc:stamp("12:00"),
   horizon:"T-6h" as const,preIssueReceiptSha256:null,preIssuedUtc:null,postReservationSha256:null,positiveOperatorUnique:true as const,nativeOperatingLegCertified:false as const},
  pre:P6StandaloneT6PreReceipt={schema:"v39.phase6.standalone-t6-conditional-pre-review.v1",policySha256:trust.expectedPolicySha256,t6OriginalPacketSha256:originalPacketSha256,
   stage14TaskPacketSha256,sourceFreezeReviewPolicySha256:p.sourceFreezeReviewPolicySha256,sourceFreezeReviewSha256:H("freeze artifact"),
   missingT24ReviewPolicySha256:p.missingT24ReviewPolicySha256,missingT24ReviewSha256:H("missing artifact"),missingT24ReviewAsOfUtc:stamp("05:30"),observation},
  review=(kind:"SOURCE_FREEZE"|"T24_MISSINGNESS",reviewPolicySha256:string,artifactSha256:string,reviewedAtUtc:string):P6StandaloneT6IndependentReview=>({
   schema:"v39.phase6.standalone-t6-independent-review.v1",policySha256:trust.expectedPolicySha256,kind,reviewPolicySha256,artifactSha256,
   t6OriginalPacketSha256:pre.t6OriginalPacketSha256,stage14TaskPacketSha256,manifestSha256:observation.manifestSha256,runDayIndex:2,sourceQueryIdSha256:H(sourceQueryId),reviewedAtUtc}),
  reviews={sourceFreezeWire:undefined as any,missingT24Wire:undefined as any},
  freeze=review("SOURCE_FREEZE",pre.sourceFreezeReviewPolicySha256,pre.sourceFreezeReviewSha256,stamp("05:20")),
  missing=review("T24_MISSINGNESS",pre.missingT24ReviewPolicySha256,pre.missingT24ReviewSha256,stamp("05:30"));
 const preReview=issueP6StandaloneT6PreReceipt(trust,pre,{
  sourceFreezeWire:(()=>{const {signP6StandaloneT6SourceFreezeReview}=requireReceipts();return signP6StandaloneT6SourceFreezeReview(trust,freeze,reviewer.privateKey,stamp("05:20"));})(),
  missingT24Wire:(()=>{const {signP6StandaloneT6MissingT24Review}=requireReceipts();return signP6StandaloneT6MissingT24Review(trust,missing,reviewer.privateKey,stamp("05:30"));})()
 },preSigner.privateKey,stamp("05:40"));
 const anchor={manifestSha256:observation.manifestSha256,rightsSha256:observation.rightsSha256,queryDigestSha256,snapshotId:"42",runDayIndex:2,airportIcao:"WSSS",frameSha256,
  flightInstanceId:serviceKey,horizon:"T-6h" as const,selectedNativeTUtc:stamp("12:00"),preIssuedAtUtc:stamp("05:45"),originalSourceAvailableAtUtc:observation.sourceAvailableUtc,
  sourceExpiresAtUtc:observation.sourceExpiresUtc,sourceResponseSha256,ambiguousIdentity:false},
  committedPost={packet:{postDispatchEarliestUtc:stamp("13:50")} as any,populationQueryId:"c23e4567-e89b-42d3-a456-426614174014",responseSha256:H("post response"),normalizedMembers:1,reservationSha256:H("reservation")},
  sourceBodyPostSha=H("post body"),scheduledPost=stamp("12:25"),audit=Object.defineProperties({schema:"v39.phase6.actual-post-outcome-observability.v1"},
   {privateObservedDbClockUtc:{value:"2035-11-25T14:00:01.000Z",enumerable:false},privateOriginalAvailableAtUtc:{value:stamp("13:55"),enumerable:false},
    privateOriginalRetrievedAtUtc:{value:stamp("13:54"),enumerable:false},privateSourceExpiresAtUtc:{value:"2035-11-26T12:54:00.000Z",enumerable:false},
    privateSourceQueryId:{value:committedPost.populationQueryId,enumerable:false},privateSourceResponseSha256:{value:committedPost.responseSha256,enumerable:false},
    privateSourcePlannedUtc:{value:stamp("13:50"),enumerable:false},privateSourceBodySha256:{value:sourceBodyPostSha,enumerable:false},
    privateDecisions:{value:[{draft:{flightInstanceId:serviceKey,horizon:"T-6h",selectedNativeTUtc:stamp("12:00")},
     postMatch:"EXACT_REPORTED_NATIVE_ID_ROUTE_NUMBER_NOT_INDEPENDENT_PHYSICAL_CERTIFICATION",reportedScheduledUtc:scheduledPost,
     postResponseSha256:committedPost.responseSha256,postDecodedBodySha256:sourceBodyPostSha}]},privatePreservationAnchors:{value:[anchor]},privateAmbiguousPreservationFlightIds:{value:[]}}),
  fragment={groupId,contractSha256:hash(contract),profileSha256:hash(profile),packetSha256:originalPacketSha256,packet},
  group={fragments:[fragment],observedAtUtc:"2035-11-25T14:00:00.000Z",conditionalTaskProof:{packetSha256:stage14TaskPacketSha256,postCommitReceiptSha256:H("Stage14 commit")}};
 mocks.readActual.mockResolvedValue(audit);mocks.readGroup.mockResolvedValue(group);
 return {preReview,prePacketBytes,trust,contract,profile,committedPost,postSigner:postSigner.privateKey,stage14TaskPacketSha256,originalPacketSha256,serviceKey,audit};
}
function requireReceipts(){return receiptFns;}
import * as receiptFns from "../server/lib/disruption/phase6StandaloneT6ScheduleReceipts_v39";

beforeEach(()=>{mocks.readActual.mockReset();mocks.requireActual.mockReset();mocks.readGroup.mockReset();mocks.assertStorage.mockReset();});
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
  expect(mocks.readActual).toHaveBeenCalledTimes(2);expect(mocks.readGroup).toHaveBeenCalledWith(expect.anything(),"phase7_post_scoped_prod20261120",
   f.contract,f.profile,expect.objectContaining({flightInstanceId:f.serviceKey}),expect.any(String),f.stage14TaskPacketSha256,"SETTLEMENT_AFTER_FROZEN_W");
 });
 it("refuses a changed original Stage14 packet before either protected read",async()=>{
  const f=fixture(),changed=Buffer.from(f.prePacketBytes);changed[changed.length-2]^=1;
  await expect(issueP6StandaloneT6PostReceipt({...f,prePacketBytes:changed,sourcePool:{connect:vi.fn()},scopedReader:{connect:vi.fn()},scopedReaderRole:"phase7_post_scoped_prod20261120"}))
   .rejects.toThrow(/SIGNED_STAGE14_TASK_PACKET_DIGEST/);
  expect(mocks.readActual).not.toHaveBeenCalled();expect(mocks.readGroup).not.toHaveBeenCalled();
 });
 it("refuses POST source identity or freshness drift while reading the scoped task",async()=>{
  const f=fixture(),sourcePool={connect:vi.fn()},scopedReader={connect:vi.fn()},descriptors=Object.getOwnPropertyDescriptors(f.audit);
  // Keep the same schedule/body but change the source query identity between
  // the before/after snapshots around the scoped task read.
  descriptors.privateSourceQueryId.value="c23e4567-e89b-42d3-a456-426614174099";
  const drifted=Object.defineProperties({},descriptors) as typeof f.audit;
  mocks.readActual.mockResolvedValueOnce(f.audit).mockResolvedValueOnce(drifted);
  await expect(issueP6StandaloneT6PostReceipt({...f,sourcePool,scopedReader,scopedReaderRole:"phase7_post_scoped_prod20261120"}))
   .rejects.toThrow(/ACTUAL_POST_OR_GROUP_DRIFT/);
  expect(mocks.readActual).toHaveBeenCalledTimes(2);expect(mocks.readGroup).toHaveBeenCalledTimes(1);
 });
 it("settles through one V0116 insert and exact independent readback; lost COMMIT acknowledgement never replays",async()=>{
  const f=fixture(),sourcePool={connect:vi.fn()},scopedReader={connect:vi.fn()},issued=await issueP6StandaloneT6PostReceipt({...f,sourcePool,scopedReader,scopedReaderRole:"phase7_post_scoped_prod20261120"});
  let stored:any=null,pending:any=null,insertCount=0,commitAckLost=false;
  const writerCalls:string[]=[];
  mocks.assertStorage.mockImplementation(async(_c,role,readOnly,expiry)=>{expect(["phase7_bundle_reader_prod20261120","phase7_bundle_writer_prod20261120"]).toContain(role);
   expect(Date.parse(expiry)).toBeLessThanOrEqual(Date.parse(f.contract.researchExpiryUtc));return new Date("2035-11-25T14:00:02.000Z");});
  const writer={connect:async()=>({query:async(sql:string,args:unknown[]=[]):Promise<any>=>{
   writerCalls.push(sql);
   if(sql.startsWith("INSERT INTO phase7_private.derived_release_bundle_v39")){insertCount++;const [packetId,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes]=args;pending={packetId,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes};return {rowCount:1,rows:[]};}
   if(sql==="COMMIT"){stored=pending;pending=null;if(commitAckLost)throw Error("COMMIT_ACK_LOST");return {rowCount:null,rows:[]};}
   if(sql==="ROLLBACK"){pending=null;return {rowCount:null,rows:[]};}
   return {rowCount:null,rows:[]};},release:vi.fn()})};
  const reader={connect:async()=>({query:async(sql:string,args:unknown[]=[]):Promise<any>=>{
   if(sql.startsWith("SELECT bundle_sha256"))return stored?{rowCount:1,rows:[{bundle_sha256:stored.bundle_sha256,approval_sha256:stored.approval_sha256,row_count:stored.row_count,
    research_expiry_utc:stored.research_expiry_utc,payload_bytes:stored.payload_bytes}]}:{rowCount:0,rows:[]};
   return {rowCount:null,rows:[]};},release:vi.fn()})};
  const settle=()=>settleP7StandaloneT6ConditionalSchedule({trust:f.trust,issued,committedPost:f.committedPost,contract:f.contract,profile:f.profile,
   sourcePool,scopedReader,bundleWriter:writer,bundleReader:reader});
  commitAckLost=true;
  const first=await settle();
  expect(first).toMatchObject({status:"STANDALONE_T6_BUNDLE_EXACT_READBACK_NO_REPLAY",databaseWrites:1,insertAttempts:1,independentlyReadBack:true,providerCalls:0});
  expect(insertCount).toBe(1);
  expect(writerCalls.filter(q=>q.startsWith("SET LOCAL"))).toEqual(["SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'"]);
  expect(writerCalls.filter(q=>q==="COMMIT")).toHaveLength(1);expect(writerCalls.filter(q=>q==="ROLLBACK")).toHaveLength(0);
  const retry=await settle();
  expect(retry).toMatchObject({status:"STANDALONE_T6_BUNDLE_EXACT_READBACK_NO_REPLAY",databaseWrites:0,insertAttempts:0,independentlyReadBack:true});
  expect(insertCount).toBe(1);
  expect(writerCalls.filter(q=>q.startsWith("SET LOCAL"))).toHaveLength(1);
 });
});
