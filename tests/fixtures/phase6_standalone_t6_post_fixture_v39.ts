import {createHash,generateKeyPairSync} from "node:crypto";
import {issueP6StandaloneT6PreReceipt,type P6StandaloneT6IndependentReview,type P6StandaloneT6PreReceipt,type P6StandaloneT6SchedulePolicy} from "../../server/lib/disruption/phase6StandaloneT6ScheduleReceipts_v39";
import {serializePhase7DerivedReleasePacket} from "../../server/lib/disruption/phase6DerivedTrainingReleasePacket_v39";
import {buildPhase7DerivedReleasePacket} from "../../server/lib/disruption/phase7DerivedReleaseWriter_v39";
import type {Phase7DerivedReleaseContract} from "../../server/lib/disruption/phase6DerivedTrainingReleaseContract_v39";
import type {Phase7ReviewedTransformationProfile} from "../../server/lib/disruption/phase7ReviewedSourceTransformation_v39";
import {hashPhase7DurableCandidate as hash} from "../../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
import * as receiptFns from "../../server/lib/disruption/phase6StandaloneT6ScheduleReceipts_v39";
import {addCanonicalFidsEnvelopeHashV39} from "../../server/lib/disruption/fidsEnvelopeCanonical_v39";
import {p5ConditionalStage14Id} from "../../server/lib/disruption/phase5ConditionalServiceIdentity_v39";

const sha=(v:string|Buffer)=>createHash("sha256").update(v).digest("hex");

/** Shared signed fixture for the offline producer tests and real disposable
 * V0116 settlement test. Optional clock shifts keep the real PG writer's
 * clock inside the same signed freshness window without changing the fixture
 * geometry or acceptance rules. */
export function phase6StandaloneT6PostFixture(standaloneReview:Record<string,unknown>={},postObservationUtc?:string,bindSyntheticOriginal=false){
 const shiftMs=postObservationUtc?Date.parse(postObservationUtc)-Date.parse("2035-11-25T14:00:01.000Z"):0,
  at=(value:string)=>new Date(Date.parse(value)+shiftMs).toISOString(),
  stamp=(h:string)=>at("2035-11-25T"+h+":00.000Z"),
  preSigner=generateKeyPairSync("ed25519"),postSigner=generateKeyPairSync("ed25519"),reviewer=generateKeyPairSync("ed25519"),
  fp=(k:typeof preSigner.publicKey)=>sha(k.export({format:"der",type:"spki"})),H=(s:string)=>sha(s),
  contract:Phase7DerivedReleaseContract={schema:"v39.phase6.phase7-derived-release-contract.v2",version:"v01",featureDictionarySha256:H("dict"),termsReviewSha256:H("terms"),derivedWorkReviewSha256:H("work"),
   sourceToReleaseMappingExpiryHours:24,researchExpiryUtc:at("2035-11-30T00:00:00.000Z"),cohortBucketCount:31,
   features:[{name:"context_bin",bucketCount:3,fieldClass:"approved_derived",transformEvidenceSha256:H("feature"),nonReconstructable:true}],
   labels:[{name:"delay_bin",bucketCount:4,fieldClass:"approved_derived",transformEvidenceSha256:H("label"),nonReconstructable:true}],allowedHorizons:["T-6h"]},
  profile:Phase7ReviewedTransformationProfile={schema:"v39.phase7.reviewed-source-transformation.v1",version:"v01",featureDictionarySha256:H("dict"),termsReviewSha256:H("terms"),derivedWorkReviewSha256:H("work"),mappingExpiryHours:24,approvedForUse:true,fields:[]},
  groupId="12345678-1234-4123-8123-123456789abc",row={horizon:"T-6h" as const,cohortBucket:1,split:"train" as const,featureBuckets:{context_bin:1},labelBuckets:{delay_bin:null},missingness:{context_bin:false,delay_bin:true},qualityFlags:0,censoring:"not_due" as const},
  packet=buildPhase7DerivedReleasePacket(contract,[row],groupId),packetBytes=Buffer.from(serializePhase7DerivedReleasePacket(contract,packet)),originalPacketSha256=sha(packetBytes),
  serviceKey=bindSyntheticOriginal?p5ConditionalStage14Id({carrier:"SQ",number:"78",origin:"WSSS",destination:"YSSY"},stamp("10:00")):"leg:g5a:"+H("service"),
  queryDigestSha256=H("query"),frameSha256=H("frame"),sourceQueryId="c23e4567-e89b-42d3-a456-426614174013",
  preMember={number:"SQ78",codeshareStatus:"IsOperator",isCargo:false,airline:{icao:"SIA"},departure:{airport:{icao:"WSSS"},scheduledTime:{utc:stamp("12:00")}},arrival:{airport:{icao:"YSSY"}},status:"Expected"},
  originalBody=Buffer.from(JSON.stringify({departures:[preMember],arrivals:[]})),
  original=addCanonicalFidsEnvelopeHashV39({airport:"WSSS",fromLocal:new Date(Date.parse(stamp("11:00"))+28800000).toISOString().slice(0,16),
   toLocal:new Date(Date.parse(stamp("15:00"))+28800000).toISOString().slice(0,16),ianaTimezone:"Asia/Singapore",
   phase5PopulationIdentityVersion:"P5_CANONICAL_SHA256_V1",
   fidsRequestContract:{schema:"v39.fids-request-frame.application-intent.v1",endpointKind:"airport_local_fids",direction:"Departure",airportIcao:"WSSS",
    fromLocal:new Date(Date.parse(stamp("11:00"))+28800000).toISOString().slice(0,16),toLocal:new Date(Date.parse(stamp("15:00"))+28800000).toISOString().slice(0,16),
    openapiSha256:H("provider"),withLeg:true,withCargo:false,withPrivate:false,withCancelled:true,withCodeshared:true,withLocation:false,
    phase5ConditionalService:{cohortStartUtc:stamp("10:00"),protocolSha256:H("protocol")}},
   payloadRepresentation:"RECONSTRUCTED_RESPONSE_JSON_NOT_VERBATIM_HTTP_BYTES",originalHttpWireBytesPreserved:false,originalDecodedEntityBodyPreserved:true,
   originalDecodedEntityBodyEvidence:{schema:"v39.fids-fetch-decoded-source-body.v1",representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",
    bodySha256:sha(originalBody),bodyLengthBytes:originalBody.length,bodyBase64:originalBody.toString("base64")},
   departures:[preMember],arrivals:[],fetchedAtUtc:stamp("05:00")}),
  sourceResponseSha256=bindSyntheticOriginal?sha(JSON.stringify(original)):H("pre response"),
  sourceBodySha256=bindSyntheticOriginal?sha(originalBody):H("pre body"),task={
   schema:"v39.phase5.github-conditional-standalone-later-pre-asof-reviewed.v1",reviewedCodeSha:"0123456789abcdef0123456789abcdef01234567",
   prePermit:{flightInstanceId:serviceKey,horizon:"T-6h",selectedTNativeUtc:stamp("12:00"),identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",
    reviewedProtocolAmendmentSha256:H("protocol"),expectedSourcePopulationQueryId:sourceQueryId,expectedSourceResponseSha256:sourceResponseSha256,
    manifestSha256:H("manifest"),queryDigestSha256,expectedReviewedSourceRightsSha256:H("rights"),runDayIndex:2,airportIcao:"WSSS",
    expectedOperatorFlightNumber:"SQ78",expectedDestinationIcao:"YSSY",reviewedFrameSha256:frameSha256,reviewedT24WitnessReceipt:undefined,
    reviewedConfigSha256:H("config"),selectedTConfig:{milestone:"scheduled",version:"v1",artifactHash:H("selected")},
    expectedReviewedReleaseSha256:H("release"),expectedProviderContractSha256:H("provider"),slot:"HUB",
    independentlyReviewedNativeTEvidenceSha256:H("native T"),
    reviewedStandaloneLaterNoT24:{schema:"v39.phase5.standalone-later-asof-no-t24.v1",reviewedProtocolSha256:H("standalone protocol"),
     reviewedOriginalResponseSha256:sourceResponseSha256,reviewedNativeTSemanticsSha256:H("native T"),missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",
     independentLaterAsOfAndMissingnessReviewAttested:true,...standaloneReview}}
  },prePacketBytes=Buffer.from(JSON.stringify(task)),stage14TaskPacketSha256=sha(prePacketBytes),
  p:P6StandaloneT6SchedulePolicy={schema:"v39.phase6.standalone-t6-conditional-schedule-policy.v1",reviewedCodeSha:task.reviewedCodeSha,
   pairPolicy:{schema:"v39.phase5.conditional-schedule-pair-policy.v1",manifestSha256:H("manifest"),protocolSha256:H("protocol"),rightsSha256:H("rights"),effectiveUtc:stamp("04:00"),expiresUtc:at("2035-11-26T00:00:00.000Z"),
    preSignerSpkiSha256:fp(preSigner.publicKey),postSignerSpkiSha256:fp(postSigner.publicKey),endpoint:"PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN",approvedSeparateTier:true},
   standaloneNoT24ProtocolSha256:H("standalone protocol"),contractSha256:hash(contract),profileSha256:hash(profile),sourceFreezeReviewPolicySha256:H("freeze policy"),missingT24ReviewPolicySha256:H("missing policy"),independentReviewerSpkiSha256:fp(reviewer.publicKey),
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
  freeze=review("SOURCE_FREEZE",pre.sourceFreezeReviewPolicySha256,pre.sourceFreezeReviewSha256,stamp("05:20")),
  missing=review("T24_MISSINGNESS",pre.missingT24ReviewPolicySha256,pre.missingT24ReviewSha256,stamp("05:30"));
 const preReview=issueP6StandaloneT6PreReceipt(trust,pre,{
  sourceFreezeWire:receiptFns.signP6StandaloneT6SourceFreezeReview(trust,freeze,reviewer.privateKey,stamp("05:20")),
  missingT24Wire:receiptFns.signP6StandaloneT6MissingT24Review(trust,missing,reviewer.privateKey,stamp("05:30"))
 },preSigner.privateKey,stamp("05:40"));
 const sourceScope={queryDigestSha256,frameSha256,configSha256:H("config"),selectedTVersion:"scheduled:v1:"+H("selected"),
  releaseSha256:H("release"),providerContractSha256:H("provider"),slot:"HUB" as const,cohortStartUtc:stamp("10:00"),
  serviceWindowStartUtc:stamp("11:00"),serviceWindowEndUtc:stamp("15:00")};
 const anchor={manifestSha256:observation.manifestSha256,rightsSha256:observation.rightsSha256,queryDigestSha256,snapshotId:"42",runDayIndex:2,airportIcao:"WSSS",frameSha256,
  flightInstanceId:serviceKey,horizon:"T-6h" as const,selectedNativeTUtc:stamp("12:00"),preIssuedAtUtc:stamp("05:45"),originalSourceAvailableAtUtc:observation.sourceAvailableUtc,
  sourceExpiresAtUtc:observation.sourceExpiresUtc,sourceResponseSha256,ambiguousIdentity:false},
  committedPost={packet:{manifestSha256:observation.manifestSha256,reviewedSourceRightsSha256:observation.rightsSha256,reviewedFrameSha256:frameSha256,
   reviewedProviderContractSha256:sourceScope.providerContractSha256,runDayIndex:2,airportIcao:"WSSS",slot:"HUB",flightInstanceId:serviceKey,
   expectedSelectedTNativeUtc:stamp("12:00"),plannedSourceFromUtc:sourceScope.serviceWindowStartUtc,plannedSourceToUtc:sourceScope.serviceWindowEndUtc,
   postDispatchEarliestUtc:stamp("13:50")} as any,populationQueryId:"c23e4567-e89b-42d3-a456-426614174014",responseSha256:H("post response"),normalizedMembers:1,reservationSha256:H("reservation")},
  sourceBodyPostSha=H("post body"),scheduledPost=stamp("12:25"),audit={observedDbClockUtc:at("2035-11-25T14:00:01.000Z"),
   row:{population_query_id:committedPost.populationQueryId,response_hash:committedPost.responseSha256,available_at:stamp("13:55"),fids_retrieval_utc:stamp("13:54")}},
  fragment={groupId,contractSha256:hash(contract),profileSha256:hash(profile),packetSha256:originalPacketSha256,packet},
  group={fragments:[fragment],observedAtUtc:audit.observedDbClockUtc,conditionalTaskProof:{packetSha256:stage14TaskPacketSha256,postCommitReceiptSha256:H("Stage14 commit")}};
 return {preReview,prePacketBytes,sourceScope,trust,contract,profile,committedPost,postSigner:postSigner.privateKey,
  preFixtureSigner:preSigner.privateKey,independentFixtureSigner:reviewer.privateKey,stage14TaskPacketSha256,originalPacketSha256,
  serviceKey,audit,anchor,anchorClockUtc:stamp("14:00"),sourceBodyPostSha,scheduledPost,group,p,original};
}
