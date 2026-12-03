/** Actual source-bound producer for the future-only standalone T6 POST.
 * It reuses the committed Phase5 POST source read and the existing scoped
 * Stage14/V0087 task proof. It never reads T24, calls a provider or writes a
 * database. Durable V0116 settlement is a separate operation. */
import {createHash,type KeyObject} from "node:crypto";
import type {Pool} from "pg";
import {readP6CommittedPostOutcomeObservability,requireP6CommittedPostOutcomeObservability,type P6PostCommittedScope,type P6PostPreservationAnchor} from "./phase6ActualPostOutcomeObservability_v39";
import {requireP6StandaloneT6PreReviewResult,signP6StandaloneT6PostReceipt,standaloneT6ReceiptSha256,verifyP6StandaloneT6ConditionalPair,
 readP6StandaloneT6SchedulePolicy,type P6StandaloneT6PreCommit,type P6StandaloneT6PreReviewResult,type P6StandaloneT6ReceiptResult,
 type P6StandaloneT6ScheduleReceiptTrust,type P6StandaloneT6PostReceipt} from "./phase6StandaloneT6ScheduleReceipts_v39";
import {readPhase7ConditionalT6ScopedGroup} from "./phase7PostScopedGroup_v39";
import type {Phase7DerivedReleaseContract} from "./phase6DerivedTrainingReleaseContract_v39";
import type {Phase7ReviewedTransformationProfile} from "./phase7ReviewedSourceTransformation_v39";
import type {Phase7StoredPreFragment} from "./phase7FinalGroupAssembly_v39";
import {hashPhase7DurableCandidate as hash} from "./phase7DurableDerivedBundleCandidate_v39";

const H=/^[a-f0-9]{64}$/;
const hold=(s:string):never=>{throw Error("HOLD_P6_STANDALONE_T6_POST_PRODUCER_"+s);};
const sha=(v:Buffer|string)=>createHash("sha256").update(v).digest("hex");
const at=(v:string)=>{const n=Date.parse(v);if(!Number.isFinite(n)||new Date(n).toISOString()!==v)hold("CLOCK");return n;};
const issuedResults=new WeakSet<object>();
export function requireP6StandaloneT6ActualPostIssue(result:object){if(!issuedResults.has(result))hold("ACTUAL_POST_ISSUER_REQUIRED");}

type ActualAudit=Awaited<ReturnType<typeof readP6CommittedPostOutcomeObservability>>;
type LiveT6={anchor:P6PostPreservationAnchor;decision:ActualAudit["privateDecisions"][number];sourceBindingSha256:string};
function liveT6(a:ActualAudit,pre:P6StandaloneT6PreReviewResult["privatePreReceipt"]):LiveT6{
 requireP6CommittedPostOutcomeObservability(a);
 const matches=a.privateDecisions.filter(d=>d.draft.flightInstanceId===pre.observation.serviceKey&&d.draft.horizon==="T-6h");
 const anchors=a.privatePreservationAnchors.filter(x=>x.flightInstanceId===pre.observation.serviceKey&&x.horizon==="T-6h");
 if(matches.length!==1||anchors.length!==1)hold("UNIQUE_LIVE_T6_MATCH_REQUIRED");
 const d=matches[0],anchor=anchors[0],o=pre.observation;
 if(d.postMatch!=="EXACT_REPORTED_NATIVE_ID_ROUTE_NUMBER_NOT_INDEPENDENT_PHYSICAL_CERTIFICATION"||
  d.reportedScheduledUtc===null||d.postResponseSha256!==a.privateSourceResponseSha256||d.postDecodedBodySha256!==a.privateSourceBodySha256||
  anchor.ambiguousIdentity||anchor.manifestSha256!==o.manifestSha256||anchor.rightsSha256!==o.rightsSha256||
  anchor.flightInstanceId!==o.serviceKey||anchor.horizon!==o.horizon||anchor.selectedNativeTUtc!==o.firstScheduledDepartureUtc||
  anchor.sourceResponseSha256!==o.sourceResponseSha256||anchor.originalSourceAvailableAtUtc!==o.sourceAvailableUtc||
  anchor.sourceExpiresAtUtc!==o.sourceExpiresUtc||!H.test(anchor.queryDigestSha256)||!H.test(anchor.frameSha256))hold("PRE_TO_ACTUAL_POST_BINDING");
 // The scoped task proof is read between two independent committed-POST
 // snapshots. Bind the whole source identity and freshness tuple across that
 // interval, not just the matched schedule and response body.
 const sourceBindingSha256=hash({queryId:a.privateSourceQueryId,responseSha256:a.privateSourceResponseSha256,
  bodySha256:a.privateSourceBodySha256,availableAtUtc:a.privateOriginalAvailableAtUtc,retrievedAtUtc:a.privateOriginalRetrievedAtUtc,
  expiresAtUtc:a.privateSourceExpiresAtUtc,plannedAtUtc:a.privateSourcePlannedUtc});
 return {anchor,decision:d,sourceBindingSha256};
}
function sameLiveT6(a:LiveT6,b:LiveT6){
 return hash(a.anchor)===hash(b.anchor)&&a.sourceBindingSha256===b.sourceBindingSha256&&a.decision.draft.flightInstanceId===b.decision.draft.flightInstanceId&&
  a.decision.draft.horizon===b.decision.draft.horizon&&a.decision.draft.selectedNativeTUtc===b.decision.draft.selectedNativeTUtc&&
  a.decision.reportedScheduledUtc===b.decision.reportedScheduledUtc&&a.decision.postResponseSha256===b.decision.postResponseSha256&&
  a.decision.postDecodedBodySha256===b.decision.postDecodedBodySha256;
}

export type P6StandaloneT6ActualPostIssue={
 readonly status:"STANDALONE_T6_POST_ISSUED_FROM_ACTUAL_SOURCE_AND_SCOPED_TASK";
 readonly providerCalls:0;readonly databaseWrites:0;readonly physicalGateOutCertified:false;
 readonly privatePair:P6StandaloneT6ReceiptResult;readonly privateAnchor:P6PostPreservationAnchor;
 readonly privateFragment:Phase7StoredPreFragment;readonly privateTaskPacketSha256:string;
 readonly privateCommittedPost:P6PostCommittedScope;readonly privateObservedDbClockUtc:string;
};
export type P6StandaloneT6PostProducerInput={
 trust:P6StandaloneT6ScheduleReceiptTrust;preReview:P6StandaloneT6PreReviewResult;
 sourcePool:Pick<Pool,"connect">;scopedReader:Pick<Pool,"connect">;scopedReaderRole:string;
 contract:Phase7DerivedReleaseContract;profile:Phase7ReviewedTransformationProfile;
 prePacketBytes:Buffer;committedPost:P6PostCommittedScope;postSigner:KeyObject;
};

/** Build a distinct signed T6 POST only after independently verifying the
 * existing standalone PRE review, the actual committed source read and the
 * Stage14 task/fragment read. The two packet digests remain separate all the
 * way into the signed pair. */
export async function issueP6StandaloneT6PostReceipt(input:P6StandaloneT6PostProducerInput):Promise<P6StandaloneT6ActualPostIssue>{
 requireP6StandaloneT6PreReviewResult(input.preReview);
 const policy=readP6StandaloneT6SchedulePolicy(input.trust.policyBytes,input.trust.expectedPolicySha256),pre=input.preReview.privatePreReceipt,
  preWire=input.preReview.privatePreWire,o=pre.observation;
 if(input.sourcePool===input.scopedReader||input.scopedReaderRole!=="phase7_post_scoped_prod20261120"||
  hash(input.contract)!==policy.contractSha256||hash(input.profile)!==policy.profileSha256||input.contract.researchExpiryUtc!==policy.researchExpiryUtc||
  !Buffer.isBuffer(input.prePacketBytes)||input.prePacketBytes.length<300||input.prePacketBytes.length>200000||
  !input.committedPost||typeof input.committedPost.populationQueryId!=="string")hold("EXACT_PRODUCER_SCOPE");
 const taskSha=sha(input.prePacketBytes);
 if(taskSha!==pre.stage14TaskPacketSha256)hold("SIGNED_STAGE14_TASK_PACKET_DIGEST");
 let packet:Record<string,any>;try{packet=JSON.parse(input.prePacketBytes.toString("utf8"));}catch{return hold("STAGE14_TASK_PACKET_JSON");}
 const permitValue=packet.prePermit as unknown;
 if(!permitValue||typeof permitValue!=="object"||Array.isArray(permitValue))hold("STAGE14_PRE_PERMIT_REQUIRED");
 const permit=permitValue as Record<string,any>,standalone=permit.reviewedStandaloneLaterNoT24;
 if(packet.schema!=="v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1"||packet.reviewedCodeSha!==policy.reviewedCodeSha||
  permit?.flightInstanceId!==o.serviceKey||permit?.horizon!=="T-6h"||permit?.selectedTNativeUtc!==o.firstScheduledDepartureUtc||
  permit?.identityEvidenceTier!=="CONDITIONAL_QUERY_FILTERED_SERVICE"||permit?.reviewedProtocolAmendmentSha256!==o.protocolSha256||
  permit?.expectedSourcePopulationQueryId?.toLowerCase()!==o.sourceQueryId.toLowerCase()||permit?.expectedSourceResponseSha256!==o.sourceResponseSha256||
  permit?.manifestSha256!==o.manifestSha256||permit?.queryDigestSha256===undefined||permit?.expectedReviewedSourceRightsSha256!==o.rightsSha256||
  permit?.runDayIndex!==o.runDayIndex||permit?.airportIcao!==o.originIcao||permit?.expectedOperatorFlightNumber!==o.operatorFlightNumber||
  permit?.expectedDestinationIcao!==o.destinationIcao||permit?.reviewedFrameSha256===undefined||
  permit?.reviewedT24WitnessReceipt!==undefined||standalone?.schema!=="v39.phase5.standalone-later-asof-no-t24.v1"||
  standalone?.missingT24Class!=="HONEST_T24_UNOBSERVED_NOT_BACKFILLED"||standalone?.reviewedProtocolSha256!==o.protocolSha256||
  standalone?.reviewedOriginalResponseSha256!==o.sourceResponseSha256)hold("STANDALONE_PRE_TASK_PACKET");

 const firstAudit=await readP6CommittedPostOutcomeObservability(input.sourcePool,input.committedPost),first=liveT6(firstAudit,pre);
 const firstGroup=await readPhase7ConditionalT6ScopedGroup(input.scopedReader,input.scopedReaderRole,input.contract,input.profile,first.anchor,o.protocolSha256,taskSha,"SETTLEMENT_AFTER_FROZEN_W");
 const t6=firstGroup.fragments.filter(f=>f.packet.rows.length===1&&f.packet.rows[0].horizon==="T-6h");
 if(t6.length!==1||hash(t6[0].packet)!==pre.t6OriginalPacketSha256||
  first.anchor.queryDigestSha256!==permit.queryDigestSha256||first.anchor.frameSha256!==permit.reviewedFrameSha256||
  firstGroup.conditionalTaskProof.packetSha256!==taskSha||!H.test(firstGroup.conditionalTaskProof.postCommitReceiptSha256))hold("SCOPED_T6_FRAGMENT_OR_TASK_PROOF");
 const finalAudit=await readP6CommittedPostOutcomeObservability(input.sourcePool,input.committedPost),final=liveT6(finalAudit,pre);
 if(!sameLiveT6(first,final)||at(finalAudit.privateObservedDbClockUtc)<at(firstGroup.observedAtUtc)||
  at(finalAudit.privateObservedDbClockUtc)-at(firstAudit.privateObservedDbClockUtc)>120000)hold("ACTUAL_POST_OR_GROUP_DRIFT");
 const committedPostScopeSha256=hash(input.committedPost),commit:P6StandaloneT6PreCommit={receiptSha256:firstGroup.conditionalTaskProof.postCommitReceiptSha256,issuedAtUtc:first.anchor.preIssuedAtUtc};
 const post:P6StandaloneT6PostReceipt={schema:"v39.phase6.standalone-t6-conditional-post-review.v1",policySha256:input.trust.expectedPolicySha256,
  preReviewSha256:standaloneT6ReceiptSha256(preWire),t6OriginalPacketSha256:pre.t6OriginalPacketSha256,stage14TaskPacketSha256:taskSha,
  sourceFreezeReviewPolicySha256:pre.sourceFreezeReviewPolicySha256,sourceFreezeReviewSha256:pre.sourceFreezeReviewSha256,
  missingT24ReviewPolicySha256:pre.missingT24ReviewPolicySha256,missingT24ReviewSha256:pre.missingT24ReviewSha256,
  committedPostScopeSha256,preAnchorSha256:hash(first.anchor),fragmentsSha256:hash(t6),
  observation:{...o,lane:"POST",sourceQueryId:finalAudit.privateSourceQueryId,sourceResponseSha256:finalAudit.privateSourceResponseSha256,
   sourceBodySha256:finalAudit.privateSourceBodySha256,sourceAvailableUtc:finalAudit.privateOriginalAvailableAtUtc,
   sourceExpiresUtc:finalAudit.privateSourceExpiresAtUtc,sourcePlannedUtc:finalAudit.privateSourcePlannedUtc,
   reviewedAtUtc:finalAudit.privateObservedDbClockUtc,scheduledDepartureUtc:final.decision.reportedScheduledUtc,
   preIssueReceiptSha256:commit.receiptSha256,preIssuedUtc:commit.issuedAtUtc,postReservationSha256:input.committedPost.reservationSha256}};
 const independentReviews={sourceFreezeWire:input.preReview.privateIndependentReviews.sourceFreezeWire,missingT24Wire:input.preReview.privateIndependentReviews.missingT24Wire};
 const postWire=signP6StandaloneT6PostReceipt(input.trust,preWire,post,commit,committedPostScopeSha256,independentReviews,input.postSigner,finalAudit.privateObservedDbClockUtc);
 const pair=verifyP6StandaloneT6ConditionalPair(input.trust,{preWire,postWire,commit,committedPostScopeSha256,
  independentReviews},finalAudit.privateObservedDbClockUtc);
 const result=Object.freeze(Object.defineProperties({status:"STANDALONE_T6_POST_ISSUED_FROM_ACTUAL_SOURCE_AND_SCOPED_TASK" as const,
  providerCalls:0 as const,databaseWrites:0 as const,physicalGateOutCertified:false as const},
  {privatePair:{value:pair},privateAnchor:{value:first.anchor},privateFragment:{value:t6[0]},privateTaskPacketSha256:{value:taskSha},
   privateCommittedPost:{value:input.committedPost},privateObservedDbClockUtc:{value:finalAudit.privateObservedDbClockUtc}})) as unknown as P6StandaloneT6ActualPostIssue;
 issuedResults.add(result);return result;
}
