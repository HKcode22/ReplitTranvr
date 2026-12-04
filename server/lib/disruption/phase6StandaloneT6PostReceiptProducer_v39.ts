/** Actual source-bound producer for the future-only standalone T6 POST.
 * It reuses the committed Phase5 POST source read and the existing scoped
 * Stage14/V0087 task proof. It never reads T24, calls a provider or writes a
 * database. Durable V0116 settlement is a separate operation. */
import {createHash,type KeyObject} from "node:crypto";
import type {Pool} from "pg";
import type {P6PostCommittedScope,P6PostPreservationAnchor} from "./phase6ActualPostOutcomeObservability_v39";
import type {P6ConditionalPreReceipt,P6ConditionalPreSourceScope} from "./phase6ConditionalScheduleReceipts_v39";
import {readP6ActualConditionalT6Anchor,readP6ActualConditionalPostOriginal,matchP6ActualConditionalPostService} from "./phase6ConditionalScheduleReceiptProducer_v39";
import {P5_CONDITIONAL_STANDALONE_PACKET} from "./phase5ConditionalPreQueuePacket_v39";
import {decideP5LaterPreEvidencePath} from "./phase5StandaloneLaterPreWithoutT24Decision_v39";
import {requireP6StandaloneT6PreReviewResult,signP6StandaloneT6PostReceipt,standaloneT6ReceiptSha256,verifyP6StandaloneT6ConditionalPair,
 readP6StandaloneT6SchedulePolicy,verifyP6StandaloneT6PreAndIndependentReviews,type P6StandaloneT6PreCommit,type P6StandaloneT6PreReviewResult,type P6StandaloneT6ReceiptResult,
 type P6StandaloneT6ScheduleReceiptTrust,type P6StandaloneT6PostReceipt,type P6StandaloneT6PairWire,type P6StandaloneT6PreReviewWire} from "./phase6StandaloneT6ScheduleReceipts_v39";
import {readPhase7ConditionalT6ScopedGroup,type P7ConditionalGroupWatermarkMode} from "./phase7PostScopedGroup_v39";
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

/** Reuse the actual conditional-source census and exact positive-operator
 * POST matcher; native physical-observability SQL excludes leg:g5a by design.
 * Scope metadata is checked against the original retained source and task;
 * it is not an authorization or a substitute for the independent PRE review. */
export async function readP6StandaloneT6ActualEvidence(sourcePool:Pick<Pool,"connect">,taskSha:string,
 pre:Pick<P6ConditionalPreReceipt,"observation"|"sourceScope">,committed:P6PostCommittedScope){
 const o=pre.observation,s=pre.sourceScope,p=committed.packet;
 if(!s||!p||p.manifestSha256!==o.manifestSha256||p.reviewedSourceRightsSha256!==o.rightsSha256||
  p.reviewedFrameSha256!==s.frameSha256||p.reviewedProviderContractSha256!==s.providerContractSha256||
  p.runDayIndex!==o.runDayIndex||p.airportIcao!==o.originIcao||p.slot!==s.slot||p.flightInstanceId!==o.serviceKey||
  p.expectedSelectedTNativeUtc!==o.firstScheduledDepartureUtc||p.plannedSourceFromUtc!==s.serviceWindowStartUtc||
  p.plannedSourceToUtc!==s.serviceWindowEndUtc)hold("EXACT_CONDITIONAL_SOURCE_SCOPE");
 const {anchor,observedDbClockUtc:preClock}=await readP6ActualConditionalT6Anchor(sourcePool,taskSha,pre,"SETTLEMENT_AFTER_FROZEN_W");
 const actual=await readP6ActualConditionalPostOriginal(sourcePool,committed),member=matchP6ActualConditionalPostService(actual,pre);
 if(at(actual.observedDbClockUtc)<at(preClock)||at(actual.observedDbClockUtc)-at(preClock)>120000)hold("ACTUAL_POST_OR_GROUP_DRIFT");
 const row=actual.row,source={queryId:row.population_query_id,responseSha256:row.response_hash,bodySha256:member.sourceBodySha256,
  availableAtUtc:new Date(row.available_at as string).toISOString(),retrievedAtUtc:new Date(row.fids_retrieval_utc as string).toISOString(),
  expiresAtUtc:new Date(new Date(row.fids_retrieval_utc as string).getTime()+23*3600000).toISOString(),plannedAtUtc:p.postDispatchEarliestUtc};
 return {anchor,source,sourceBindingSha256:hash(source),reportedScheduledUtc:member.scheduledDepartureUtc,observedDbClockUtc:actual.observedDbClockUtc};
}
type LiveT6=Awaited<ReturnType<typeof readP6StandaloneT6ActualEvidence>>;
function sameLiveT6(a:LiveT6,b:LiveT6){
 return hash(a.anchor)===hash(b.anchor)&&a.sourceBindingSha256===b.sourceBindingSha256&&a.reportedScheduledUtc===b.reportedScheduledUtc;
}

export type P6StandaloneT6ActualPostIssue={
 readonly status:"STANDALONE_T6_POST_ISSUED_FROM_ACTUAL_SOURCE_AND_SCOPED_TASK"|"STANDALONE_T6_POST_ENVELOPE_VERIFIED_FROM_ACTUAL_SOURCE_AND_SCOPED_TASK";
 readonly providerCalls:0;readonly databaseWrites:0;readonly physicalGateOutCertified:false;
 readonly privatePair:P6StandaloneT6ReceiptResult;readonly privateAnchor:P6PostPreservationAnchor;
 readonly privateFragment:Phase7StoredPreFragment;readonly privateTaskPacketSha256:string;
 readonly privateTaskProof:Readonly<{packetSha256:string;postCommitReceiptSha256:string}>;
 readonly privateGroupObservedAtUtc:string;readonly privateSourceEvidence:LiveT6;
};
export type P6StandaloneT6VerifiedPostIssue=P6StandaloneT6ActualPostIssue&{
 readonly status:"STANDALONE_T6_POST_ENVELOPE_VERIFIED_FROM_ACTUAL_SOURCE_AND_SCOPED_TASK";
};
export type P6StandaloneT6PreGroupInput={
 trust:P6StandaloneT6ScheduleReceiptTrust;preReview:P6StandaloneT6PreReviewResult;
 sourcePool:Pick<Pool,"connect">;scopedReader:Pick<Pool,"connect">;scopedReaderRole:string;
 contract:Phase7DerivedReleaseContract;profile:Phase7ReviewedTransformationProfile;
 prePacketBytes:Buffer;sourceScope:P6ConditionalPreSourceScope;
};
export type P6StandaloneT6PostProducerInput=P6StandaloneT6PreGroupInput&{committedPost:P6PostCommittedScope;postSigner:KeyObject};
export type P6StandaloneT6ActualPostVerificationInput=Omit<P6StandaloneT6PreGroupInput,"preReview"|"sourceScope">&{
 committedPost:P6PostCommittedScope;envelope:P6StandaloneT6PairWire;nowUtc:string
}&({sourceScope:P6ConditionalPreSourceScope;sourceScopeForPreReview?:never}|
 {sourceScope?:never;sourceScopeForPreReview:(preReview:P6StandaloneT6PreReviewResult)=>P6ConditionalPreSourceScope});

type StandaloneActualPostMaterial=Awaited<ReturnType<typeof readStandaloneActualPostMaterial>>;
async function readStandaloneActualPostMaterial(input:P6StandaloneT6PreGroupInput&{committedPost:P6PostCommittedScope}){
 if(!input.committedPost||typeof input.committedPost.populationQueryId!=="string")hold("EXACT_PRODUCER_SCOPE");
 const scope=validateStandalonePreInput(input),{pre,preWire,o,s,taskSha,sourcePre}=scope;
 const first=await readP6StandaloneT6ActualEvidence(input.sourcePool,taskSha,sourcePre,input.committedPost);
 const {group,t6}=await readStandaloneScopedT6(input,scope,first.anchor,first.observedDbClockUtc,"SETTLEMENT_AFTER_FROZEN_W");
 const final=await readP6StandaloneT6ActualEvidence(input.sourcePool,taskSha,sourcePre,input.committedPost);
 if(!sameLiveT6(first,final)||at(final.observedDbClockUtc)<at(group.observedAtUtc)||
  at(final.observedDbClockUtc)-at(first.observedDbClockUtc)>120000)hold("ACTUAL_POST_OR_GROUP_DRIFT");
 const committedPostScopeSha256=hash(input.committedPost),commit:P6StandaloneT6PreCommit={receiptSha256:group.conditionalTaskProof.postCommitReceiptSha256,issuedAtUtc:first.anchor.preIssuedAtUtc};
 const post:P6StandaloneT6PostReceipt={schema:"v39.phase6.standalone-t6-conditional-post-review.v1",policySha256:input.trust.expectedPolicySha256,
  preReviewSha256:standaloneT6ReceiptSha256(preWire),t6OriginalPacketSha256:pre.t6OriginalPacketSha256,stage14TaskPacketSha256:taskSha,
  sourceFreezeReviewPolicySha256:pre.sourceFreezeReviewPolicySha256,sourceFreezeReviewSha256:pre.sourceFreezeReviewSha256,
  missingT24ReviewPolicySha256:pre.missingT24ReviewPolicySha256,missingT24ReviewSha256:pre.missingT24ReviewSha256,
  committedPostScopeSha256,preAnchorSha256:hash(first.anchor),fragmentsSha256:hash(t6),
  observation:{...o,lane:"POST",sourceQueryId:final.source.queryId,sourceResponseSha256:final.source.responseSha256,
   sourceBodySha256:final.source.bodySha256,sourceAvailableUtc:final.source.availableAtUtc,
   sourceExpiresUtc:final.source.expiresAtUtc,sourcePlannedUtc:final.source.plannedAtUtc,
   reviewedAtUtc:final.observedDbClockUtc,scheduledDepartureUtc:final.reportedScheduledUtc,
   preIssueReceiptSha256:commit.receiptSha256,preIssuedUtc:commit.issuedAtUtc,postReservationSha256:input.committedPost.reservationSha256}};
 return {scope,first,group,t6,final,commit,post,committedPostScopeSha256,
  independentReviews:{sourceFreezeWire:input.preReview.privateIndependentReviews.sourceFreezeWire,
   missingT24Wire:input.preReview.privateIndependentReviews.missingT24Wire}};
}

/** The exact same signed task/permit and source scope are required at
 * publication planning and POST settlement; neither path can invent T24. */
function validateStandalonePreInput(input:P6StandaloneT6PreGroupInput){
 requireP6StandaloneT6PreReviewResult(input.preReview);
 const policy=readP6StandaloneT6SchedulePolicy(input.trust.policyBytes,input.trust.expectedPolicySha256),pre=input.preReview.privatePreReceipt,
  preWire=input.preReview.privatePreWire,o=pre.observation;
 if(input.sourcePool===input.scopedReader||input.scopedReaderRole!=="phase7_post_scoped_prod20261120"||
  hash(input.contract)!==policy.contractSha256||hash(input.profile)!==policy.profileSha256||input.contract.researchExpiryUtc!==policy.researchExpiryUtc||
  !Buffer.isBuffer(input.prePacketBytes)||input.prePacketBytes.length<300||input.prePacketBytes.length>200000||
  !input.sourceScope||input.preReview.policySha256!==input.trust.expectedPolicySha256)hold("EXACT_PRODUCER_SCOPE");
 const taskSha=sha(input.prePacketBytes);
 if(taskSha!==pre.stage14TaskPacketSha256)hold("SIGNED_STAGE14_TASK_PACKET_DIGEST");
 let packet:Record<string,any>;try{packet=JSON.parse(input.prePacketBytes.toString("utf8"));}catch{return hold("STAGE14_TASK_PACKET_JSON");}
 const permitValue=packet.prePermit as unknown;
 if(!permitValue||typeof permitValue!=="object"||Array.isArray(permitValue))hold("STAGE14_PRE_PERMIT_REQUIRED");
 const permit=permitValue as Record<string,any>;
 const s=Object.freeze({...input.sourceScope}),cfg=permit.selectedTConfig;
 if(packet.schema!==P5_CONDITIONAL_STANDALONE_PACKET||packet.reviewedCodeSha!==policy.reviewedCodeSha||
  !cfg||s.queryDigestSha256!==permit.queryDigestSha256||s.frameSha256!==permit.reviewedFrameSha256||
  s.configSha256!==permit.reviewedConfigSha256||s.selectedTVersion!==cfg.milestone+":"+cfg.version+":"+cfg.artifactHash||
  s.releaseSha256!==permit.expectedReviewedReleaseSha256||s.providerContractSha256!==permit.expectedProviderContractSha256||s.slot!==permit.slot||
  permit?.flightInstanceId!==o.serviceKey||permit?.horizon!=="T-6h"||permit?.selectedTNativeUtc!==o.firstScheduledDepartureUtc||
  permit?.identityEvidenceTier!=="CONDITIONAL_QUERY_FILTERED_SERVICE"||permit?.reviewedProtocolAmendmentSha256!==o.protocolSha256||
  permit?.expectedSourcePopulationQueryId?.toLowerCase()!==o.sourceQueryId.toLowerCase()||permit?.expectedSourceResponseSha256!==o.sourceResponseSha256||
  permit?.manifestSha256!==o.manifestSha256||permit?.queryDigestSha256===undefined||permit?.expectedReviewedSourceRightsSha256!==o.rightsSha256||
  permit?.runDayIndex!==o.runDayIndex||permit?.airportIcao!==o.originIcao||permit?.expectedOperatorFlightNumber!==o.operatorFlightNumber||
  permit?.expectedDestinationIcao!==o.destinationIcao||permit?.reviewedFrameSha256===undefined||
  permit?.reviewedT24WitnessReceipt!==undefined)hold("STANDALONE_PRE_TASK_PACKET");
 // Use the already reviewed standalone decision, not a second, weaker
 // approximation or the distinct conditional SOURCE protocol digest.
 if(decideP5LaterPreEvidencePath({horizon:permit.horizon,expectedSourceResponseSha256:permit.expectedSourceResponseSha256,
  independentlyReviewedNativeTEvidenceSha256:permit.independentlyReviewedNativeTEvidenceSha256,
  reviewedStandaloneLaterNoT24:permit.reviewedStandaloneLaterNoT24},policy.standaloneNoT24ProtocolSha256)!=="STANDALONE_ASOF_LATER_MISSING_T24")
  hold("STANDALONE_PRE_TASK_PACKET");

 const sourcePre={observation:o,sourceScope:s};
 return {pre,preWire,o,s,taskSha,sourcePre};
}
type StandalonePreScope=ReturnType<typeof validateStandalonePreInput>;
async function readStandaloneScopedT6(input:P6StandaloneT6PreGroupInput,scope:StandalonePreScope,anchor:P6PostPreservationAnchor,
 startedAt:string,mode:P7ConditionalGroupWatermarkMode){
 const {pre,o,s,taskSha}=scope;
 const group=await readPhase7ConditionalT6ScopedGroup(input.scopedReader,input.scopedReaderRole,input.contract,input.profile,anchor,o.protocolSha256,taskSha,mode);
 const t6=group.fragments.filter(f=>f.packet.rows.length===1&&f.packet.rows[0].horizon==="T-6h");
 if(t6.length!==1||hash(t6[0].packet)!==pre.t6OriginalPacketSha256||
  anchor.queryDigestSha256!==s.queryDigestSha256||anchor.frameSha256!==s.frameSha256||
  group.conditionalTaskProof.packetSha256!==taskSha||!H.test(group.conditionalTaskProof.postCommitReceiptSha256))hold("SCOPED_T6_FRAGMENT_OR_TASK_PROOF");
 const now=at(group.observedAtUtc),W=at(o.firstScheduledDepartureUtc)+7200000,issued=at(anchor.preIssuedAtUtc);
 if(now<at(startedAt)||now-at(startedAt)>120000||(mode==="PLANNING_BEFORE_W"?now>=W:now<W)||
  issued<at(o.reviewedAtUtc)||issued>=at(o.firstScheduledDepartureUtc)-21600000||now>=at(o.sourceExpiresUtc))
  hold("SCOPED_T6_CLOCK_OR_COMMIT");
 return {group,t6};
}
/** Actual standalone pre-publication evidence, not a paid authorization.
 * Reuses the same restricted conditional census, scoped task/fragment read
 * and independent signature verifier. No original POST or T24 witness read. */
export async function readP6ActualStandaloneT6PreGroup(input:P6StandaloneT6PreGroupInput){
 const scope=validateStandalonePreInput(input),{sourcePre,taskSha,preWire}=scope;
 const {anchor,observedDbClockUtc}=await readP6ActualConditionalT6Anchor(input.sourcePool,taskSha,sourcePre,"PLANNING_BEFORE_W");
 const {group,t6}=await readStandaloneScopedT6(input,scope,anchor,observedDbClockUtc,"PLANNING_BEFORE_W");
 const verified=verifyP6StandaloneT6PreAndIndependentReviews(input.trust,{preWire,independentReviews:{
  sourceFreezeWire:input.preReview.privateIndependentReviews.sourceFreezeWire,
  missingT24Wire:input.preReview.privateIndependentReviews.missingT24Wire}},group.observedAtUtc);
 return Object.freeze(Object.defineProperties({status:"ACTUAL_STANDALONE_T6_PRE_GROUP_VERIFIED_NO_PAID_GO" as const,
  observedDbClockUtc:group.observedAtUtc,providerCalls:0 as const,databaseWrites:0 as const,phase6PaidGo:false as const},
  {privatePre:{value:verified.privatePreReceipt},privateAnchor:{value:anchor},privateFragments:{value:Object.freeze(t6)},
   privateTaskPacketSha256:{value:taskSha},privateTaskProof:{value:group.conditionalTaskProof},privateSourceScope:{value:scope.s}})) as {
   readonly status:"ACTUAL_STANDALONE_T6_PRE_GROUP_VERIFIED_NO_PAID_GO";readonly observedDbClockUtc:string;readonly providerCalls:0;readonly databaseWrites:0;readonly phase6PaidGo:false;
   readonly privatePre:typeof verified.privatePreReceipt;readonly privateAnchor:P6PostPreservationAnchor;readonly privateFragments:readonly Phase7StoredPreFragment[];
   readonly privateTaskPacketSha256:string;readonly privateTaskProof:typeof group.conditionalTaskProof;readonly privateSourceScope:Readonly<P6ConditionalPreSourceScope>};
}

/** Build a distinct signed T6 POST only after independently verifying the
 * existing standalone PRE review, the actual committed source read and the
 * Stage14 task/fragment read. The two packet digests remain separate all the
 * way into the signed pair. */
export async function issueP6StandaloneT6PostReceipt(input:P6StandaloneT6PostProducerInput):Promise<P6StandaloneT6ActualPostIssue>{
 const material=await readStandaloneActualPostMaterial(input);
 const postWire=signP6StandaloneT6PostReceipt(input.trust,material.scope.preWire,material.post,material.commit,material.committedPostScopeSha256,
  material.independentReviews,input.postSigner,material.final.observedDbClockUtc);
 const pair=verifyP6StandaloneT6ConditionalPair(input.trust,{preWire:material.scope.preWire,postWire,commit:material.commit,
  committedPostScopeSha256:material.committedPostScopeSha256,independentReviews:material.independentReviews},material.final.observedDbClockUtc);
 return brandActualPostIssue("STANDALONE_T6_POST_ISSUED_FROM_ACTUAL_SOURCE_AND_SCOPED_TASK",material,pair);
}

function brandActualPostIssue<S extends P6StandaloneT6ActualPostIssue["status"]>(status:S,material:StandaloneActualPostMaterial,
 pair:P6StandaloneT6ReceiptResult):P6StandaloneT6ActualPostIssue&{readonly status:S}{
 const result=Object.freeze(Object.defineProperties({status,providerCalls:0 as const,databaseWrites:0 as const,physicalGateOutCertified:false as const},
  {privatePair:{value:pair},privateAnchor:{value:material.first.anchor},privateFragment:{value:material.t6[0]},privateTaskPacketSha256:{value:material.scope.taskSha},
   privateTaskProof:{value:Object.freeze({...material.group.conditionalTaskProof})},privateGroupObservedAtUtc:{value:material.group.observedAtUtc},
   privateSourceEvidence:{value:Object.freeze({anchor:Object.freeze({...material.final.anchor}),source:Object.freeze({...material.final.source}),
    sourceBindingSha256:material.final.sourceBindingSha256,reportedScheduledUtc:material.final.reportedScheduledUtc,
    observedDbClockUtc:material.final.observedDbClockUtc})}})) as unknown as P6StandaloneT6ActualPostIssue&{readonly status:S};
 issuedResults.add(result);return result;
}

export function requireP6StandaloneT6VerifiedPostIssue(result:P6StandaloneT6ActualPostIssue):asserts result is P6StandaloneT6VerifiedPostIssue{
 requireP6StandaloneT6ActualPostIssue(result);
 if(result.status!=="STANDALONE_T6_POST_ENVELOPE_VERIFIED_FROM_ACTUAL_SOURCE_AND_SCOPED_TASK")hold("RECEIVER_VERIFIED_POST_ISSUE_REQUIRED");
}

/** Private local-IPC envelope. The receiver must verify the signed PRE/POST
 * and independent review wires, then reread the original POST and exact task
 * before a branded issue can reach durable settlement. */
export function privateP6StandaloneT6ActualPostEnvelope(issue:P6StandaloneT6ActualPostIssue):P6StandaloneT6PairWire{
 requireP6StandaloneT6ActualPostIssue(issue);
 const pair=issue.privatePair;
 return Object.freeze({preWire:Object.freeze({...pair.privatePreWire}),postWire:Object.freeze({...pair.privatePostWire}),
  commit:Object.freeze({...pair.privateCommit}),committedPostScopeSha256:pair.privatePostReceipt.committedPostScopeSha256,
  independentReviews:Object.freeze({sourceFreezeWire:Object.freeze({...pair.privateIndependentReviews.sourceFreezeWire}),
   missingT24Wire:Object.freeze({...pair.privateIndependentReviews.missingT24Wire})})});
}

/** Rebuild the private issuer brand in the protected consumer process. JSON
 * transport alone never confers authority: both independent review wires,
 * the exact PRE task, scoped T6 fragment, committed POST and all source
 * identity/freshness fields are checked again with the consumer's read-only
 * actors before the result is accepted. */
export async function verifyP6StandaloneT6ActualPostEnvelope(input:P6StandaloneT6ActualPostVerificationInput):Promise<P6StandaloneT6VerifiedPostIssue>{
 // Reject a forged receipt before opening the bounded source and group reads.
 // The pair is verified again after those reads at the database observation
 // clock, so this fast check can never admit stale evidence by trusting
 // caller-provided time.
 const earlyPair=verifyP6StandaloneT6ConditionalPair(input.trust,input.envelope,input.nowUtc);
 const sourceScope="sourceScopeForPreReview" in input&&input.sourceScopeForPreReview?
  input.sourceScopeForPreReview(earlyPair.privatePreReview):input.sourceScope;
 if(!sourceScope)hold("RECEIVER_SOURCE_SCOPE_REQUIRED");
 const material=await readStandaloneActualPostMaterial({trust:input.trust,sourcePool:input.sourcePool,scopedReader:input.scopedReader,
  scopedReaderRole:input.scopedReaderRole,contract:input.contract,profile:input.profile,prePacketBytes:input.prePacketBytes,
  committedPost:input.committedPost,preReview:earlyPair.privatePreReview,sourceScope});
 const pair=verifyP6StandaloneT6ConditionalPair(input.trust,input.envelope,material.final.observedDbClockUtc),post=pair.privatePostReceipt;
 const {scope,first,group,t6,final,commit,committedPostScopeSha256}=material;
 // The signed issuer review precedes transport; pair verification above checks its freshness
 // against the receiver database clock without rewriting the signed observation time.
 if(input.envelope.committedPostScopeSha256!==committedPostScopeSha256||post.committedPostScopeSha256!==committedPostScopeSha256||
  pair.privateCommit.receiptSha256!==commit.receiptSha256||pair.privateCommit.issuedAtUtc!==commit.issuedAtUtc||
  post.stage14TaskPacketSha256!==scope.taskSha||post.t6OriginalPacketSha256!==scope.pre.t6OriginalPacketSha256||
  post.preAnchorSha256!==hash(first.anchor)||post.fragmentsSha256!==hash(t6)||
  group.conditionalTaskProof.packetSha256!==scope.taskSha||group.conditionalTaskProof.postCommitReceiptSha256!==pair.privateCommit.receiptSha256||
  post.observation.sourceQueryId!==final.source.queryId||post.observation.sourceResponseSha256!==final.source.responseSha256||
  post.observation.sourceBodySha256!==final.source.bodySha256||post.observation.sourceAvailableUtc!==final.source.availableAtUtc||
  post.observation.sourceExpiresUtc!==final.source.expiresAtUtc||post.observation.sourcePlannedUtc!==final.source.plannedAtUtc||
  post.observation.scheduledDepartureUtc!==final.reportedScheduledUtc||
  post.observation.postReservationSha256!==input.committedPost.reservationSha256)hold("ACTUAL_POST_ENVELOPE_BINDING");
 return brandActualPostIssue("STANDALONE_T6_POST_ENVELOPE_VERIFIED_FROM_ACTUAL_SOURCE_AND_SCOPED_TASK",material,pair);
}
