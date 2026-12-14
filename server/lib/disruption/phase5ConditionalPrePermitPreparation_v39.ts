import {p6StandaloneSourceApproved,readP6StandaloneActivation} from "./phase6ConditionalStandaloneTransition_v39.mjs";
import {issueP6ConditionalPreReceiptFromActualRead} from "./phase6ConditionalScheduleReceiptProducer_v39";
import {prepareP6OptionalWitnessedPostEnvironment} from "./phase6ConditionalSchedulePolicyCompiler_v39";
import {assertP6ConditionalPreReceiptMatchesPermit} from "./phase6ConditionalScheduleReceipts_v39";
import type {P5ConditionalScheduleWire} from "./phase5ConditionalSignedSchedulePair_v39";
import {readP6ConditionalLaterT24EvidencePage} from "./phase6LaterT24EvidenceBatchReadOnly_v39";
/** Separate conditional Stage14 PRE permit construction. Reuses the
 * authenticated exact SOURCE scope and a fresh restricted original read.
 * An independently protected artifact SHA is mandatory; this function never
 * manufactures a review, signs a production registry or grants paid GO.
 * Legacy Stage14 field names are retained for compatible execution, but
 * the evidence is explicitly conditional service / reported schedule only. */
import {createHash,createPublicKey,verify,sign,type KeyObject} from "node:crypto";
import {attachPhase7SignedProofBeforeRoster,isP7StandaloneConditionalT6,verifyPhase7SignedPreFieldProof,type Phase7SignedPreFieldProofWire} from "./phase7SignedPreFieldProof_v39";
import {readP6StandaloneT6SchedulePolicy,signP6StandaloneT6SourceFreezeReview,signP6StandaloneT6MissingT24Review,issueP6StandaloneT6PreReceipt,privateP6StandaloneT6PreReviewEnvelope,type P6StandaloneT6ScheduleReceiptTrust,type P6StandaloneT6IndependentReview,type P6StandaloneT6IndependentReviews,type P6StandaloneT6PreReceipt,type P6StandaloneT6PreReviewWire} from "./phase6StandaloneT6ScheduleReceipts_v39";
import {parsePhase7ProtectedPrePolicy} from "./phase7ProtectedPreResolver_v39";
import type {P5ConditionalScheduleObservation} from "./phase5ConditionalSignedSchedulePair_v39";
import {hashPhase7DurableCandidate} from "./phase7DurableDerivedBundleCandidate_v39";
import type {Phase7CanonicalFieldDisposition} from "./phase7CanonicalFieldParity_v39";
import {P5_CONDITIONAL_T24_PACKET,P5_CONDITIONAL_WITNESSED_LATER_PACKET,P5_CONDITIONAL_STANDALONE_PACKET} from "./phase5ConditionalPreQueuePacket_v39";
import {readP5SignedConditionalServiceReview,type P5SignedConditionalFeatureReadScope} from "./phase5ConditionalBoundSourceReview_v39";
import {P5_CURRENT_CONDITIONAL_REVIEW_LEAD_SECONDS} from "./phase5ConditionalFidsServiceRecovery_v39";
import type {P5EReadOnlyPgPool} from "./phase5AmendmentEOriginalFidsReadonlyCompiler_v39";
import {preflightP5Stage14ReviewedPermitV39,type P5Stage14SingleFlightPrePermit} from "./phase5V0079SingleBoundFlightPreWriter_v39";
import {P5_STAGE28_GROUPS} from "./phase5Stage28DedicatedRolePool_v39";
import {digestP5Stage24ReviewedReceipt} from "./phase5T24WitnessedLaterHorizonGuard_v39";
import {verifyP5T24PreWitnessCrossReview,type P5IndependentT24WitnessReview} from "./phase5T24PreIndependentWitnessChain_v39";
import {selectP5EReviewedSupplementalFeatures} from "./phase5AmendmentESignedSupplementalFeatures_v39";
const H=/^[a-f0-9]{64}$/,C=/^[a-f0-9]{40}$/;
const hold=(s:string):never=>{throw Error("HOLD_P5_CONDITIONAL_PRE_PERMIT_"+s)};
const hash=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
const time=(x:unknown):number=>{if(typeof x!=="string"||!Number.isFinite(Date.parse(x))||new Date(x).toISOString()!==x)return hold("CLOCK");return Date.parse(x);};
type Bound=Awaited<ReturnType<typeof readP5SignedConditionalServiceReview>>;
type Proposal=Bound["memberReview"]["privateReviewProposals"][number];
type Draft=Bound["privateFeatureDrafts"][number];
/** Stable exact evidence for external review. The final database review clock
 * is intentionally not hashed because an independent reread advances it. */
export function digestP5ConditionalPermitEvidence(p:Proposal,d:Draft,sourceBoundAtUtc:string){
 if(!p||!d||p.flightInstanceId!==d.flightInstanceId||d.identityEvidenceTier!=="CONDITIONAL_QUERY_FILTERED_SERVICE"||
  d.reviewedProtocolSha256!==p.reviewedProtocolAmendmentSha256||d.physicalGateOutCertified!==false||
  d.sourceBodyAndCanonicalEnvelopeIntegrityVerified!==true)return hold("MEMBER_DRAFT_BINDING");
 const {observedDbClockUtc,...stable}=p;
 if(time(sourceBoundAtUtc)>time(observedDbClockUtc))hold("CLOCK");
 return hash(JSON.stringify({schema:"v39.phase5.conditional-pre-member-evidence.v1",sourceBoundAtUtc,member:stable,featureBundle:d.compiled.bundle}));
}
type Review={
 schema:"v39.phase5.external-conditional-pre-permit-review.v1";reviewedCodeSha:string;
 reviewedProtocolSha256:string;reviewedMemberEvidenceSha256:string;reviewedAtUtc:string;
 reviewedFrameSha256:string;reviewedConfigSha256:string;reviewedConditionalServiceEvidenceSha256:string;
 reviewedReportedScheduleEvidenceSha256:string;reviewedRunAndRetentionEvidenceSha256:string;
 frozenBuilderSha256:string;builderFrozenAtUtc:string;selectedTConfig:P5Stage14SingleFlightPrePermit["selectedTConfig"];
 reviewedConditionalScheduleSourceAndUse:true;nativeOperatingLegCertified:false;
 reviewedT24WitnessReceipt?:P5Stage14SingleFlightPrePermit["reviewedT24WitnessReceipt"];
 reviewedStandaloneLaterNoT24?:P5Stage14SingleFlightPrePermit["reviewedStandaloneLaterNoT24"];
};
type Pins={expectedReviewArtifactSha256:string;expectedReviewedCodeSha:string;expectedConditionalProtocolSha256:string;
 expectedExternalContentUseReviewSha256:string;expectedT24ReceiptSha256?:string;separatelyApprovedStandaloneProtocolSha256?:string};
type ReviewInput={flightInstanceId:string;reviewBytes:Buffer;pins:Pins;conditionalSchedulePreReceipt?:P5ConditionalScheduleWire};
const preparedBindings=new WeakMap<object,{code:string;artifact:string;permitHash:string;witnessHash:string;conditionalSchedulePreReceipt?:P5ConditionalScheduleWire}>();
const previews=new WeakSet<object>();
const proofPages=new WeakSet<object>();
const proofAttachedPackets=new WeakSet<object>();
function parseIndependentReview(scope:P5SignedConditionalFeatureReadScope,flightInstanceId:string,reviewBytes:Buffer,pins:Pins){
 if(!pins||![pins.expectedReviewArtifactSha256,pins.expectedConditionalProtocolSha256,pins.expectedExternalContentUseReviewSha256].every(x=>H.test(x??""))||
  !C.test(pins.expectedReviewedCodeSha??"")||!Buffer.isBuffer(reviewBytes)||reviewBytes.length<100||reviewBytes.length>200000||
  hash(reviewBytes)!==pins.expectedReviewArtifactSha256||scope?.protocolSha256!==pins.expectedConditionalProtocolSha256||
  scope.externalContentUseReviewSha256!==pins.expectedExternalContentUseReviewSha256||!/^leg:g5a:[a-f0-9]{64}$/.test(flightInstanceId))
  return hold("INDEPENDENT_REVIEW_PINS");
 let r:Review;try{r=JSON.parse(reviewBytes.toString("utf8"));}catch{return hold("REVIEW_JSON");}
 const keys=["schema","reviewedCodeSha","reviewedProtocolSha256","reviewedMemberEvidenceSha256","reviewedAtUtc","reviewedFrameSha256","reviewedConfigSha256","reviewedConditionalServiceEvidenceSha256","reviewedReportedScheduleEvidenceSha256","reviewedRunAndRetentionEvidenceSha256","frozenBuilderSha256","builderFrozenAtUtc","selectedTConfig","reviewedConditionalScheduleSourceAndUse","nativeOperatingLegCertified"];
 if(!r||r.schema!=="v39.phase5.external-conditional-pre-permit-review.v1"||
  r.reviewedCodeSha!==pins.expectedReviewedCodeSha||r.reviewedProtocolSha256!==scope.protocolSha256||
  r.reviewedConditionalScheduleSourceAndUse!==true||r.nativeOperatingLegCertified!==false||
  ![r.reviewedMemberEvidenceSha256,r.reviewedFrameSha256,r.reviewedConfigSha256,r.reviewedConditionalServiceEvidenceSha256,r.reviewedReportedScheduleEvidenceSha256,r.reviewedRunAndRetentionEvidenceSha256,r.frozenBuilderSha256].every(x=>H.test(x??""))||
  Object.keys(r).some(k=>!keys.includes(k)&&k!=="reviewedT24WitnessReceipt"&&k!=="reviewedStandaloneLaterNoT24")||keys.some(k=>!Object.hasOwn(r,k)))
  return hold("EXACT_CONDITIONAL_REVIEW");
 time(r.reviewedAtUtc);time(r.builderFrozenAtUtc);
 return r;
}
function constructFromBound(scope:P5SignedConditionalFeatureReadScope,read:Bound,p:Proposal|undefined,d:Draft|undefined,r:Review,pins:Pins,validationClockUtc=read.observedDbClockUtc){
 const at=time(r.reviewedAtUtc),frozen=time(r.builderFrozenAtUtc),q=scope.source;
  if(!p||!d||read.conditionalFeatureReview.actualPreIssued!==false||read.report.predictionTimingReviewed!==true||p.forecastReferenceEvidence==="PENDING_T24_REVIEW")return hold("CURRENT_ELIGIBLE_MEMBER_REQUIRED");
 const cutoff=time(p.predictionCutoffUtc),now=time(validationClockUtc);
 if(now>time(read.observedDbClockUtc))return hold("MEMBER_REVIEW_OR_PROSPECTIVE_CLOCK");
 if(digestP5ConditionalPermitEvidence(p,d,read.privateSourceBoundAtUtc)!==r.reviewedMemberEvidenceSha256||
  at<time(read.privateSourceBoundAtUtc)||at<time(p.sourceMemberAvailableUtc)||at>now||frozen>at||
  cutoff-now<=scope.minimumReviewLeadSeconds*1000||p.horizon!==q.horizon||p.manifestSha256!==q.manifestSha256)
  return hold("MEMBER_REVIEW_OR_PROSPECTIVE_CLOCK");
 const cfg=r.selectedTConfig;
 if(!cfg||cfg.verifiedProviderNativeSchedule!==true||cfg.milestone!=="departure.scheduledTime.utc"||
  cfg.semanticsEvidenceSha256!==r.reviewedReportedScheduleEvidenceSha256||!H.test(cfg.artifactHash??"")||!cfg.version?.trim())
  return hold("REPORTED_SCHEDULE_SEMANTICS");
 const bundle=d.compiled.bundle;
 selectP5EReviewedSupplementalFeatures({flightInstanceId:p.flightInstanceId,horizon:q.horizon,selectedNativeTUtc:p.selectedTNativeUtc,
  cutoffUtc:p.predictionCutoffUtc,issuedAtUtc:r.reviewedAtUtc,sourceOriginalSha256:p.expectedSourceResponseSha256,
  sourcePopulationQueryId:p.expectedSourcePopulationQueryId,memberAvailableAtUtc:p.sourceMemberAvailableUtc,
  originIcao:q.airportIcao,destinationIcao:p.expectedDestinationIcao,bundle});
 const pre:P5Stage14SingleFlightPrePermit={
  manifestSha256:q.manifestSha256,queryDigestSha256:q.queryDigestSha256,expectedSourcePopulationQueryId:p.expectedSourcePopulationQueryId,
  expectedSourceResponseSha256:p.expectedSourceResponseSha256,runDayIndex:q.runDayIndex,slot:q.slot,horizon:q.horizon,airportIcao:q.airportIcao,
  flightInstanceId:p.flightInstanceId,expectedGithubSourceRunId:p.expectedGithubSourceRunId,expectedReviewedReleaseSha256:q.reviewedReleaseSha256,
  expectedReviewedSourceRightsSha256:q.rightsReviewSha256,expectedProviderContractSha256:q.providerContractSha256,expectedEarlyDrawSha256:q.earlyDrawSha256,
  reviewedFrameSha256:r.reviewedFrameSha256,reviewedConfigSha256:r.reviewedConfigSha256,
  independentlyReviewedOperatingLegEvidenceSha256:r.reviewedConditionalServiceEvidenceSha256,
  independentlyReviewedNativeTEvidenceSha256:r.reviewedReportedScheduleEvidenceSha256,
  independentlyReviewedRunAndRetentionEvidenceSha256:r.reviewedRunAndRetentionEvidenceSha256,
  frozenBuilderSha256:r.frozenBuilderSha256,builderFrozenAtUtc:r.builderFrozenAtUtc,selectedTConfig:cfg,
  selectedTNativeUtc:p.selectedTNativeUtc,maxPopulationStalenessSeconds:q.maxPopulationStalenessSeconds,expectedRestrictedPreWriterRole:P5_STAGE28_GROUPS.pre,
  identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",externalConditionalScheduleSourceAndUseReviewed:true,requireProspectiveConditionalSourceMarker:true,
  reviewedProtocolAmendmentSha256:scope.protocolSha256,reviewedStableServiceKeySha256:p.reviewedStableServiceKeySha256,
  expectedOperatorFlightNumber:p.expectedOperatorFlightNumber,expectedDestinationIcao:p.expectedDestinationIcao,reviewedSupplementalFeatureBundle:bundle};
 let witnessReview:P5IndependentT24WitnessReview|null=null;
 if(q.horizon==="T-24h"){
  if(Object.hasOwn(r,"reviewedT24WitnessReceipt")||Object.hasOwn(r,"reviewedStandaloneLaterNoT24")||
   pins.expectedT24ReceiptSha256!==undefined||pins.separatelyApprovedStandaloneProtocolSha256!==undefined)return hold("T24_NO_SUBSTITUTE");
  witnessReview={flightInstanceId:pre.flightInstanceId,sourcePopulationQueryId:pre.expectedSourcePopulationQueryId,
   expectedSourceResponseSha256:pre.expectedSourceResponseSha256,expectedSourceQueryDigestSha256:pre.queryDigestSha256,
   expectedFrameSha256:pre.reviewedFrameSha256,expectedConfigSha256:pre.reviewedConfigSha256,selectedTNativeUtc:pre.selectedTNativeUtc,
   expectedT24CutoffUtc:p.predictionCutoffUtc,expectedSelectedTVersion:cfg.milestone+":"+cfg.version+":"+cfg.artifactHash,
   expectedWitnessOnlyRole:P5_STAGE28_GROUPS.witness,reviewedConditionalProtocolSha256:scope.protocolSha256};
  verifyP5T24PreWitnessCrossReview(pre,witnessReview);
 }else{
  const w=r.reviewedT24WitnessReceipt,s=r.reviewedStandaloneLaterNoT24;
  if(Boolean(w)===Boolean(s))return hold("EXACT_T24_EVIDENCE_TIER");
  if(w){
   if(!H.test(pins.expectedT24ReceiptSha256??"")||pins.separatelyApprovedStandaloneProtocolSha256!==undefined||
     w.receiptSha256!==pins.expectedT24ReceiptSha256||digestP5Stage24ReviewedReceipt(w)!==w.receiptSha256||
     p.forecastReferenceEvidence!=="REVIEWED_T24_REFERENCE"||p.referenceT24ReceiptSha256!==w.receiptSha256||
    w.flightInstanceId!==pre.flightInstanceId||w.selectedTNativeUtc!==pre.selectedTNativeUtc||
    w.frozenT24CutoffUtc!==new Date(time(pre.selectedTNativeUtc)-86400000).toISOString()||
    w.t24FrameSha256!==pre.reviewedFrameSha256||w.t24ConfigSha256!==pre.reviewedConfigSha256||
    w.expectedSelectedTVersion!==cfg.milestone+":"+cfg.version+":"+cfg.artifactHash)return hold("WITNESS_BINDING");
   pre.reviewedT24WitnessReceipt=w;
  }else{
   if(pins.expectedT24ReceiptSha256!==undefined||!H.test(pins.separatelyApprovedStandaloneProtocolSha256??""))return hold("STANDALONE_REVIEW_PIN");
   pre.reviewedStandaloneLaterNoT24=s;
  }
 }
 if(preflightP5Stage14ReviewedPermitV39(pre,pins.separatelyApprovedStandaloneProtocolSha256)!==p.selectedTNativeUtc)return hold("STAGE14_PREFLIGHT");
 const summary={status:"CONDITIONAL_STAGE14_PERMIT_PREPARED_NOT_SIGNED",identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",nativeOperatingLegCertified:false,
  physicalGateOutCertified:false,signedPrePacketsIssued:0,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
 const out=Object.freeze(Object.defineProperties(summary,{privatePermit:{value:Object.freeze(pre),enumerable:false},
  privateWitnessReview:{value:witnessReview?Object.freeze(witnessReview):null,enumerable:false}})) as typeof summary&{
  readonly privatePermit:Readonly<P5Stage14SingleFlightPrePermit>;readonly privateWitnessReview:Readonly<P5IndependentT24WitnessReview>|null};
 preparedBindings.set(out,{code:r.reviewedCodeSha,artifact:pins.expectedReviewArtifactSha256,permitHash:hash(JSON.stringify(pre)),witnessHash:hash(JSON.stringify(witnessReview))});
 return out;
}

/** C+D page: validate every external artifact and unique flight before SQL,
 * then read the actual original and member population once. No first-match
 * behavior, no caller-supplied source readback, no extra paid acquisition.
 * A failed member rejects this page before any signing/publication; callers
 * must preserve honest censoring and may not synthesize replacement permits. */
export async function prepareP5ConditionalPrePermitPageForIndependentSigning(pool:P5EReadOnlyPgPool,scope:P5SignedConditionalFeatureReadScope,inputs:readonly ReviewInput[]){
 return prepareConditionalPermitPage(pool,scope,inputs,false);
}
async function prepareConditionalPermitPage(pool:P5EReadOnlyPgPool,scope:P5SignedConditionalFeatureReadScope,inputs:readonly ReviewInput[],censorElapsedPeers:boolean){
 if(!Array.isArray(inputs)||inputs.length<1||inputs.length>96||new Set(inputs.map(x=>x?.flightInstanceId)).size!==inputs.length)
  return hold("EXACT_PAGE_SCOPE");
 const parsed=inputs.map(x=>parseIndependentReview(scope,x.flightInstanceId,x.reviewBytes,x.pins));
  const receipts=parsed.flatMap(r=>r.reviewedT24WitnessReceipt?[r.reviewedT24WitnessReceipt]:[]);
  const read=await readP5SignedConditionalServiceReview(pool,scope,receipts.length?receipts:undefined,inputs.map(x=>x.flightInstanceId));
 const proposals=new Map(read.memberReview.privateReviewProposals.map(p=>[p.flightInstanceId,p]));
 const drafts=new Map(read.privateFeatureDrafts.map(d=>[d.flightInstanceId,d]));
 if(proposals.size!==read.memberReview.privateReviewProposals.length||drafts.size!==read.privateFeatureDrafts.length)
  return hold("AMBIGUOUS_PAGE_SOURCE");
 const elapsed=new Map(read.privateElapsedFeaturePairs.map(x=>[x.proposal.flightInstanceId,x]));
 if(elapsed.size!==read.privateElapsedFeaturePairs.length)return hold("AMBIGUOUS_PAGE_SOURCE");
 const prepared:ReturnType<typeof constructFromBound>[]=[];
 // Ordered exact permit commitments include authenticated elapsed peers;
 // these are private comparison metadata, never new signable permits.
 const verifiedPermitSha256s:string[]=[];
 let reviewClockHeldCount=0;
 for(const [i,x] of inputs.entries()){
  let member=proposals.get(x.flightInstanceId),draft=drafts.get(x.flightInstanceId);
  // Only the authenticated signed-page publication caller can censor an
  // exact member proven to have crossed the lead boundary during this
  // same actual read. Validate its full signed artifact, evidence digest,
  // tier, optional receipt and Stage14 preflight against the earlier
  // actual read clock and verified immutable availability; immediately
  // discard the unsigned result. Never pass that clock or permit to the
  // independent proof port.
  const lost=censorElapsedPeers&&!member&&!draft?elapsed.get(x.flightInstanceId):undefined;
  if(lost){member=lost.proposal;draft=lost.draft;}
  const result=constructFromBound(scope,read,member,draft,parsed[i],x.pins,lost?.validationClockUtc);
  if(x.conditionalSchedulePreReceipt){assertP6ConditionalPreReceiptMatchesPermit(x.conditionalSchedulePreReceipt,result.privatePermit);preparedBindings.get(result)!.conditionalSchedulePreReceipt=Object.freeze({...x.conditionalSchedulePreReceipt});}
  verifiedPermitSha256s.push(hashPhase7DurableCandidate(result.privatePermit));
  if(lost){reviewClockHeldCount++;continue;}
  prepared.push(result);
 }
 const summary={status:"CONDITIONAL_STAGE14_PERMIT_PAGE_PREPARED_NOT_SIGNED",preparedCount:prepared.length,reviewClockHeldCount,originalBodyReadCount:1,
  identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",nativeOperatingLegCertified:false,physicalGateOutCertified:false,
  signedPrePacketsIssued:0,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
 return Object.freeze(Object.defineProperties(summary,{privatePrepared:{value:Object.freeze(prepared),enumerable:false},privateSourceExpiresAtUtc:{value:read.privateSourceExpiresAtUtc,enumerable:false},privateBound:{value:read,enumerable:false},
  privateVerifiedPermitSha256s:{value:Object.freeze(verifiedPermitSha256s),enumerable:false}})) as typeof summary&{
  readonly privatePrepared:readonly ReturnType<typeof constructFromBound>[];readonly privateSourceExpiresAtUtc:string;readonly privateBound:Bound;
  readonly privateVerifiedPermitSha256s:readonly string[]};
}
export async function prepareP5ConditionalPrePermitForIndependentSigning(pool:P5EReadOnlyPgPool,scope:P5SignedConditionalFeatureReadScope,
 flightInstanceId:string,reviewBytes:Buffer,pins:Pins){
 return (await prepareP5ConditionalPrePermitPageForIndependentSigning(pool,scope,[{flightInstanceId,reviewBytes,pins}])).privatePrepared[0];
}

/** Produce the exact private packet for the independent Phase7 proof preview.
 * No new signature, registry publication or native-identity attestation. */
export function buildP5ConditionalPrePacketPreview(prepared:ReturnType<typeof constructFromBound>){
 const pin=preparedBindings.get(prepared),p=prepared.privatePermit,w=prepared.privateWitnessReview;
 if(!pin||hash(JSON.stringify(p))!==pin.permitHash||hash(JSON.stringify(w))!==pin.witnessHash)return hold("ACTUAL_PREPARED_PERMIT_REQUIRED");
 const schema=p.horizon==="T-24h"?P5_CONDITIONAL_T24_PACKET:p.reviewedT24WitnessReceipt?P5_CONDITIONAL_WITNESSED_LATER_PACKET:P5_CONDITIONAL_STANDALONE_PACKET;
 const packet={schema,reviewedCodeSha:pin.code,reviewArtifactSha256:pin.artifact,independentlyReviewedConditionalScheduleServiceAndSourceAttested:true as const,
  reviewedConditionalProtocolSha256:p.reviewedProtocolAmendmentSha256!,prePermit:structuredClone(p) as P5Stage14SingleFlightPrePermit,...(pin.conditionalSchedulePreReceipt?{conditionalSchedulePreReceipt:pin.conditionalSchedulePreReceipt}:{}),...(w?{witnessReview:structuredClone(w)}:{})};
 const packetBytes=Buffer.from(JSON.stringify(packet),"utf8");
 if(packetBytes.length>200000)return hold("PACKET_BOUND");
 const out=Object.freeze(Object.defineProperties({status:"CONDITIONAL_PRE_PACKET_PREVIEW_NO_SIGNATURE",packetSha256:hash(packetBytes),providerCalls:0,databaseWrites:0,phase6PaidGo:false},
  {packet:{value:packet,enumerable:false},packetBytes:{value:packetBytes,enumerable:false}})) as {status:string;packetSha256:string;providerCalls:number;databaseWrites:number;phase6PaidGo:boolean;readonly packet:typeof packet;readonly packetBytes:Buffer};
 previews.add(out);return out;
}
/** Bounded adapter to the existing independent proof-publication port.
 * Only genuine prepared permits can enter; no registry signature is issued.
 * Keep all flight identities and packet bytes in the nonenumerable handoff. */
export function buildP5ConditionalPreProofPage(prepared:readonly ReturnType<typeof constructFromBound>[]){
 if(!Array.isArray(prepared)||prepared.length<1||prepared.length>96)return hold("EXACT_PROOF_PAGE_SCOPE");
 const packets=prepared.map(buildP5ConditionalPrePacketPreview);
 const permits=packets.map(x=>x.packet.prePermit);
 const first=permits[0];
 if(!first||new Set(permits.map(p=>p.flightInstanceId)).size!==permits.length||
  permits.some(p=>p.manifestSha256!==first.manifestSha256||p.runDayIndex!==first.runDayIndex||
   p.horizon!==first.horizon||p.queryDigestSha256!==first.queryDigestSha256||
   p.expectedSourceResponseSha256!==first.expectedSourceResponseSha256||
   p.expectedSourcePopulationQueryId!==first.expectedSourcePopulationQueryId||
   p.expectedReviewedSourceRightsSha256!==first.expectedReviewedSourceRightsSha256||
   p.reviewedProtocolAmendmentSha256!==first.reviewedProtocolAmendmentSha256))
  return hold("EXACT_PROOF_PAGE_SCOPE");
 const completed=Object.freeze(packets.map(p=>Object.freeze({completed:p})));
 const result={phase7ProofPreviewOnly:true as const,signatureIssued:false as const,providerCalls:0 as const,databaseWrites:0 as const,
  phase6PaidGo:false as const,packetCount:packets.length};
 const page=Object.freeze(Object.defineProperty(result,"privateCompletedPackets",{value:completed,enumerable:false})) as typeof result&{
  readonly privateCompletedPackets:typeof completed};
 proofPages.add(page);return page;
}

/** Existing independent field-proof verification is reused before the
 * separately authenticated registry signer can sign the packet digest. */
export function attachP5ConditionalPreFieldProof(preview:ReturnType<typeof buildP5ConditionalPrePacketPreview>,
 env:NodeJS.ProcessEnv,policySha256:string,dispositions:readonly Phase7CanonicalFieldDisposition[],wire:unknown){
 if(!previews.has(preview))return hold("ACTUAL_CONDITIONAL_PACKET_PREVIEW");
 const out=attachPhase7SignedProofBeforeRoster(preview,env,policySha256,dispositions,wire);
 const attached=Object.freeze(Object.defineProperties({...out,status:"CONDITIONAL_PRE_PACKET_AWAIT_INDEPENDENT_REGISTRY_SIGNATURE"},
  {packet:{value:out.packet,enumerable:false},packetBytes:{value:out.packetBytes,enumerable:false}}));
 proofAttachedPackets.add(attached);return attached;
}

/** Complete the exact bounded page after the independent proof port returns.
 * Reject missing, extra or substituted proof keys. No registry signature or
 * publication occurs; all private completed packets remain nonenumerable. */
export function completeP5ConditionalPreProofPage(page:ReturnType<typeof buildP5ConditionalPreProofPage>,
 env:NodeJS.ProcessEnv,policySha256:string,dispositions:readonly Phase7CanonicalFieldDisposition[],wires:ReadonlyMap<string,unknown>){
 if(!proofPages.has(page)||!(wires instanceof Map))return hold("ACTUAL_CONDITIONAL_PROOF_PAGE_REQUIRED");
 const list=page.privateCompletedPackets.map(x=>x.completed),keys=list.map(x=>hashPhase7DurableCandidate(x.packet.prePermit));
 if(wires.size!==keys.length||new Set(keys).size!==keys.length||keys.some(k=>!wires.has(k)))return hold("EXACT_CONDITIONAL_PROOF_SET");
 const attached=Object.freeze(list.map((p,i)=>attachP5ConditionalPreFieldProof(p,env,policySha256,dispositions,wires.get(keys[i]))));
 const summary={status:"CONDITIONAL_PROOF_PAGE_AWAIT_INDEPENDENT_REGISTRY_SIGNATURE",packetCount:attached.length,
  signatureIssued:false,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
 return Object.freeze(Object.defineProperty(summary,"privateAttachedPackets",{value:attached,enumerable:false})) as typeof summary&{
  readonly privateAttachedPackets:typeof attached};
}
export type P5ProofAttachedConditionalPacket=ReturnType<typeof attachP5ConditionalPreFieldProof>;
export function assertP5ProofAttachedConditionalPacket(x:P5ProofAttachedConditionalPacket){
 if(!proofAttachedPackets.has(x)||!Buffer.isBuffer(x.packetBytes)||hash(x.packetBytes)!==x.packetSha256||
    !Buffer.from(JSON.stringify(x.packet),"utf8").equals(x.packetBytes))
  return hold("ACTUAL_PROOF_ATTACHED_PACKET_REQUIRED");
}

/** F027: authenticate the dynamically supplied review artifact page, rather
 * than accepting a publisher-selected digest as an independent approval.
 * The signing key is held outside this consumer. Protected caller pins
 * the separate reviewer, code, exact SOURCE and standalone policy. */
export type P5ConditionalReviewPagePins={
 expectedReviewerFingerprintSha256:string;reviewerPublicKeyPem:string;expectedReviewedCodeSha:string;
 forbiddenSignerFingerprints:readonly string[];independentlyApprovedStandaloneProtocolSha256?:string;
};
export type P5ConditionalReviewPage={
 schema:"v39.phase5.conditional-pre-external-review-page.v1";
 reviewedCodeSha:string;manifestSha256:string;rightsSha256:string;protocolSha256:string;externalContentUseReviewSha256:string;
 queryDigestSha256:string;populationQueryId:string;responseSha256:string;runDayIndex:number;horizon:string;sourceGithubRunId:string;
 reviews:{flightInstanceId:string;reviewArtifactBase64:string;reviewArtifactSha256:string;expectedT24ReceiptSha256?:string;separatelyApprovedStandaloneProtocolSha256?:string;conditionalSchedulePreReceipt?:P5ConditionalScheduleWire}[];
};
export type P5ConditionalReviewPageWire={page:P5ConditionalReviewPage;signatureBase64:string};
export function p5ConditionalReviewPagePreimage(page:P5ConditionalReviewPage){
 return Buffer.concat([Buffer.from("HKcode22/ReplitTranvr:PHASE6_CONDITIONAL_PRE_EXTERNAL_PERMIT_REVIEW_PAGE:v1\n","utf8"),Buffer.from(JSON.stringify(page),"utf8")]);
}
export async function prepareP5ConditionalPrePermitPageFromSignedReviews(pool:P5EReadOnlyPgPool,scope:P5SignedConditionalFeatureReadScope,
 requestedFlightIds:readonly string[],wire:P5ConditionalReviewPageWire,authority:P5ConditionalReviewPagePins,mode?:"CENSOR_AUTHENTIC_ELAPSED_PEERS"|"STANDALONE_FINAL_EXACT_SUBSET"){
 if(mode!==undefined&&mode!=="CENSOR_AUTHENTIC_ELAPSED_PEERS"&&mode!=="STANDALONE_FINAL_EXACT_SUBSET")return hold("EXACT_SIGNED_REVIEW_PAGE_SCOPE");
 const p=wire?.page,q=scope?.source,subset=mode==="STANDALONE_FINAL_EXACT_SUBSET";
 // The optional final T6 receipt may review an exact ordered subset of
 // preserved tasks. Authenticate the ENTIRE unchanged signed page and all
 // artifact bytes. Omitted IDs grant no eligibility or missingness claim.
 if(subset&&(q?.horizon!=="T-6h"||!H.test(authority?.independentlyApprovedStandaloneProtocolSha256??"")))return hold("EXACT_SIGNED_REVIEW_PAGE_SCOPE");
 if(!q||!authority||!H.test(authority.expectedReviewerFingerprintSha256??"")||!C.test(authority.expectedReviewedCodeSha??"")||
  !Array.isArray(authority.forbiddenSignerFingerprints)||authority.forbiddenSignerFingerprints.some(k=>!H.test(k)||k===authority.expectedReviewerFingerprintSha256)||
  (authority.independentlyApprovedStandaloneProtocolSha256!==undefined&&!H.test(authority.independentlyApprovedStandaloneProtocolSha256))||
  typeof authority.reviewerPublicKeyPem!=="string"||authority.reviewerPublicKeyPem.length>5000||
  !authority.reviewerPublicKeyPem.includes("BEGIN PUBLIC KEY")||authority.reviewerPublicKeyPem.includes("PRIVATE KEY")||
  !Array.isArray(requestedFlightIds)||requestedFlightIds.length<1||requestedFlightIds.length>96||
  requestedFlightIds.some(id=>!/^leg:g5a:[a-f0-9]{64}$/.test(id))||new Set(requestedFlightIds).size!==requestedFlightIds.length||
  !p||Object.keys(wire).sort().join("|")!=="page|signatureBase64"||
  Object.keys(p).sort().join("|")!==["schema","reviewedCodeSha","manifestSha256","rightsSha256","protocolSha256","externalContentUseReviewSha256","queryDigestSha256","populationQueryId","responseSha256","runDayIndex","horizon","sourceGithubRunId","reviews"].sort().join("|")||
  p.schema!=="v39.phase5.conditional-pre-external-review-page.v1"||p.reviewedCodeSha!==authority.expectedReviewedCodeSha||
  p.manifestSha256!==q.manifestSha256||p.rightsSha256!==q.rightsReviewSha256||p.protocolSha256!==scope.protocolSha256||
  p.externalContentUseReviewSha256!==scope.externalContentUseReviewSha256||p.queryDigestSha256!==q.queryDigestSha256||
  p.populationQueryId!==scope.expectedPopulationQueryId||p.responseSha256!==scope.expectedResponseSha256||
  p.runDayIndex!==q.runDayIndex||p.horizon!==q.horizon||p.sourceGithubRunId!==q.expectedSourceGithubRunId||
  !Array.isArray(p.reviews)||p.reviews.length>96||p.reviews.length<requestedFlightIds.length||(!subset&&p.reviews.length!==requestedFlightIds.length)||
  typeof wire.signatureBase64!=="string"||!/^[A-Za-z0-9+/]{86}==$/.test(wire.signatureBase64))
  return hold("EXACT_SIGNED_REVIEW_PAGE_SCOPE");
 const wanted=new Set(requestedFlightIds),seen=new Set<string>(),inputs:ReviewInput[]=[];
 for(const x of p.reviews){
  if(!x||Object.keys(x).some(k=>!["flightInstanceId","reviewArtifactBase64","reviewArtifactSha256","expectedT24ReceiptSha256","separatelyApprovedStandaloneProtocolSha256","conditionalSchedulePreReceipt"].includes(k))||
   !/^leg:g5a:[a-f0-9]{64}$/.test(x.flightInstanceId)||(!subset&&!wanted.has(x.flightInstanceId))||seen.has(x.flightInstanceId)||!H.test(x.reviewArtifactSha256??"")||
   typeof x.reviewArtifactBase64!=="string"||x.reviewArtifactBase64.length<100||x.reviewArtifactBase64.length>266668||
   (x.expectedT24ReceiptSha256!==undefined&&!H.test(x.expectedT24ReceiptSha256))||
   (x.separatelyApprovedStandaloneProtocolSha256!==undefined&&(!H.test(x.separatelyApprovedStandaloneProtocolSha256)||
    x.separatelyApprovedStandaloneProtocolSha256!==authority.independentlyApprovedStandaloneProtocolSha256)))
   return hold("EXACT_SIGNED_REVIEW_ARTIFACT_SET");
  const bytes=Buffer.from(x.reviewArtifactBase64,"base64");
  if(bytes.length>200000||bytes.toString("base64")!==x.reviewArtifactBase64||hash(bytes)!==x.reviewArtifactSha256)
   return hold("EXACT_SIGNED_REVIEW_ARTIFACT_BYTES");
  seen.add(x.flightInstanceId);
  inputs.push({flightInstanceId:x.flightInstanceId,reviewBytes:bytes,...(x.conditionalSchedulePreReceipt?{conditionalSchedulePreReceipt:x.conditionalSchedulePreReceipt}:{}),pins:{expectedReviewArtifactSha256:x.reviewArtifactSha256,
   expectedReviewedCodeSha:authority.expectedReviewedCodeSha,expectedConditionalProtocolSha256:scope.protocolSha256,
   expectedExternalContentUseReviewSha256:scope.externalContentUseReviewSha256,expectedT24ReceiptSha256:x.expectedT24ReceiptSha256,
   separatelyApprovedStandaloneProtocolSha256:x.separatelyApprovedStandaloneProtocolSha256}});
 }
 const sig=Buffer.from(wire.signatureBase64,"base64");
 if(sig.length!==64||sig.toString("base64")!==wire.signatureBase64)return hold("SIGNED_REVIEW_PAGE_SIGNATURE");
 try{
  const key=createPublicKey(authority.reviewerPublicKeyPem);
  if(key.asymmetricKeyType!=="ed25519"||hash(key.export({format:"der",type:"spki"}))!==authority.expectedReviewerFingerprintSha256||
    !verify(null,p5ConditionalReviewPagePreimage(p),key,sig))return hold("SIGNED_REVIEW_PAGE_SIGNATURE");
 }catch{return hold("SIGNED_REVIEW_PAGE_SIGNATURE");}
 // No SQL before exact signed authority and complete unique review set.
 // Only the optional final receipt may select an ordered subset. Validate
 // omitted artifacts' signed shape too, but do not try to reconstruct an
 // elapsed or unpreserved peer or imply its T24 absence.
 const selected=subset?inputs.filter(x=>wanted.has(x.flightInstanceId)):inputs;
 if(selected.length!==requestedFlightIds.length||
    subset&&selected.some((x,i)=>x.flightInstanceId!==requestedFlightIds[i]))return hold("EXACT_SIGNED_REVIEW_ARTIFACT_SET");
 if(subset)for(const x of inputs)if(!wanted.has(x.flightInstanceId))parseIndependentReview(scope,x.flightInstanceId,x.reviewBytes,x.pins);
 // Existing fresh restricted original read revalidates each selected member,
 // clock, feature bundle, witness or standalone protocol and Stage14 preflight.
 return prepareConditionalPermitPage(pool,scope,selected,mode==="CENSOR_AUTHENTIC_ELAPSED_PEERS"||subset);
}

/** Independent restricted SOURCE lane, not the registry publisher. An
 * explicit prospective protected T24 delegation may use the existing
 * independent lane authority key in this distinct review domain. No
 * automatic standalone later/missingness or native identity assertion. */
export type P5ConditionalT24ReviewDelegation={
 schema:"v39.phase5.conditional-t24-permit-review-delegation.v1";approved:true;
 protocolSha256:string;externalContentUseReviewSha256:string;reviewerFingerprintSha256:string;
 reportedScheduleSemanticsSha256:string;validFromUtc:string;validUntilUtc:string;
};
export function readP5ConditionalT24ReviewDelegation(policyBytes:Buffer,expectedPolicySha256:string,
 scope:P5SignedConditionalFeatureReadScope,expectedReviewedCodeSha:string,expectedReviewerFingerprintSha256:string){
 if(!Buffer.isBuffer(policyBytes)||policyBytes.length<100||policyBytes.length>35000||!H.test(expectedPolicySha256??"")||
   hash(policyBytes)!==expectedPolicySha256||!C.test(expectedReviewedCodeSha??"")||!H.test(expectedReviewerFingerprintSha256??""))
  return hold("UNPINNED_CONDITIONAL_T24_DELEGATION");
 let p:any;try{p=JSON.parse(policyBytes.toString("utf8"));}catch{return hold("UNPINNED_CONDITIONAL_T24_DELEGATION");}
 const q=scope?.source,v=p?.nativeLaterReview,d=p?.conditionalT24PermitReview as P5ConditionalT24ReviewDelegation,
  f=p?.conditionalPreFeatureReview,cfg=v?.selectedTConfig;
 const keys=["schema","approved","protocolSha256","externalContentUseReviewSha256","reviewerFingerprintSha256","reportedScheduleSemanticsSha256","validFromUtc","validUntilUtc"];
 if(!q||q.horizon!=="T-24h"||p.schema!=="v39.phase6.delegated-daily-source-review-policy.v1"||
   p.delegatedDailyPacketProductionApproved!==true||p.approvedCodeSha!==expectedReviewedCodeSha||
   p.manifestSha256!==q.manifestSha256||p.rightsSha256!==q.rightsReviewSha256||p.releaseSha256!==q.reviewedReleaseSha256||
   p.providerContractSha256!==q.providerContractSha256||!d||Object.keys(d).sort().join("|")!==keys.sort().join("|")||
   d.schema!=="v39.phase5.conditional-t24-permit-review-delegation.v1"||d.approved!==true||
   d.protocolSha256!==scope.protocolSha256||d.externalContentUseReviewSha256!==scope.externalContentUseReviewSha256||
   d.reviewerFingerprintSha256!==expectedReviewerFingerprintSha256||!H.test(d.reportedScheduleSemanticsSha256??"")||
   f?.schema!=="v39.phase5.conditional-pre-feature-review-policy.v1"||f.approved!==true||f.rightsSha256!==p.rightsSha256||
   f.protocolSha256!==d.protocolSha256||f.externalContentUseReviewSha256!==d.externalContentUseReviewSha256||
   v?.approved!==true||v.nativeT24ReviewApproved!==true||v.independentT24WitnessProtocolReviewed!==true||
   v.reviewedWitnessOnlyRole!==P5_STAGE28_GROUPS.witness||
   v.conditionalT24Scope?.protocolSha256!==d.protocolSha256||v.conditionalT24Scope?.externalContentUseReviewSha256!==d.externalContentUseReviewSha256||
   Object.keys(v.conditionalT24Scope??{}).length!==2||
   v.frameSha256!==p.frameSha256||v.configSha256!==p.configSha256||
   ![v.frameSha256,v.configSha256,v.builderSha256,v.runAndRetentionEvidenceSha256,v.laterReviewerFingerprintSha256,cfg?.artifactHash].every(x=>H.test(x??""))||
   v.laterReviewerFingerprintSha256===d.reviewerFingerprintSha256||cfg?.verifiedProviderNativeSchedule!==true||
   cfg.milestone!=="departure.scheduledTime.utc"||cfg.semanticsEvidenceSha256!==d.reportedScheduleSemanticsSha256||
   typeof cfg.version!=="string"||!cfg.version.trim()||time(d.validFromUtc)>=time(d.validUntilUtc)||
   time(d.validFromUtc)<time(v.validFromUtc)||time(d.validUntilUtc)>time(v.validUntilUtc)||time(d.validFromUtc)>time(q.plannedRequestUtc)||
   time(v.builderFrozenAtUtc)>time(q.plannedRequestUtc))
  return hold("EXACT_CONDITIONAL_T24_DELEGATION_REQUIRED");
 return {delegation:d,frameSha256:v.frameSha256 as string,configSha256:v.configSha256 as string,
  builderSha256:v.builderSha256 as string,builderFrozenAtUtc:v.builderFrozenAtUtc as string,
  runAndRetentionEvidenceSha256:v.runAndRetentionEvidenceSha256 as string,selectedTConfig:cfg as Review["selectedTConfig"]};
}
export async function issueP5ConditionalT24SignedReviewPage(pool:P5EReadOnlyPgPool,scope:P5SignedConditionalFeatureReadScope,
 requestedFlightIds:readonly string[],input:{policyBytes:Buffer;expectedPolicySha256:string;expectedReviewedCodeSha:string;
  expectedReviewerFingerprintSha256:string;forbiddenSignerFingerprints:readonly string[];signer:KeyObject;env:NodeJS.ProcessEnv}){
 const q=scope?.source;
 if(!q||!input||input.env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_APPROVED!=="1"||
   input.env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256!==input.expectedReviewerFingerprintSha256||
   input.env.P6_NONPAID_DAILY_POLICY_SHA256!==input.expectedPolicySha256||
   input.env.V39_P5_MANIFEST_SHA256!==q.manifestSha256||input.env.V39_P5_RIGHTS_SHA256!==q.rightsReviewSha256||
   input.env.AERODATABOX_API_KEY||input.env.RAPIDAPI_KEY||input.env.AERODATABOX_WEBHOOK_SECRET||
   input.env.P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64||input.env.P6_PRIVATE_LATER_REVIEWER_KEY_BASE64||
   input.env.P6_PRIVATE_DAY_REVIEWER_KEY_BASE64||input.env.P6_PRIVATE_PUBLISHER_DATABASE_URL||
   !Array.isArray(input.forbiddenSignerFingerprints)||input.forbiddenSignerFingerprints.some(k=>!H.test(k)||k===input.expectedReviewerFingerprintSha256)||
   input.expectedReviewerFingerprintSha256===input.env.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256||
   !Array.isArray(requestedFlightIds)||requestedFlightIds.length<1||requestedFlightIds.length>96||
   requestedFlightIds.some(id=>!/^leg:g5a:[a-f0-9]{64}$/.test(id))||new Set(requestedFlightIds).size!==requestedFlightIds.length)
  return hold("INDEPENDENT_T24_ISSUER_SCOPE");
 try{if(input.signer?.type!=="private"||input.signer.asymmetricKeyType!=="ed25519"||
   hash(createPublicKey(input.signer).export({format:"der",type:"spki"}))!==input.expectedReviewerFingerprintSha256)
  return hold("INDEPENDENT_T24_ISSUER_KEY");}catch{return hold("INDEPENDENT_T24_ISSUER_KEY");}
 const v=readP5ConditionalT24ReviewDelegation(input.policyBytes,input.expectedPolicySha256,scope,input.expectedReviewedCodeSha,input.expectedReviewerFingerprintSha256);
 const actual=await readP5SignedConditionalServiceReview(pool,scope,undefined,requestedFlightIds),now=time(actual.observedDbClockUtc);
 if(now<time(v.delegation.validFromUtc)||now>=time(v.delegation.validUntilUtc))return hold("CONDITIONAL_T24_DELEGATION_CLOCK");
 const proposals=new Map(actual.memberReview.privateReviewProposals.map(p=>[p.flightInstanceId,p])),
  drafts=new Map(actual.privateFeatureDrafts.map(d=>[d.flightInstanceId,d]));
 if(proposals.size!==actual.memberReview.privateReviewProposals.length||drafts.size!==actual.privateFeatureDrafts.length)
  return hold("AMBIGUOUS_PAGE_SOURCE");
 // A member may lose eligibility between page selection and this fresh
 // source read. Censor only that member before any signature; structural
 // custody, policy, signature and permit errors still abort the page.
 const reviews:P5ConditionalReviewPage["reviews"]=[];
 for(const flightInstanceId of requestedFlightIds){
  const member=proposals.get(flightInstanceId),draft=drafts.get(flightInstanceId);
  if(!member||!draft||time(member.predictionCutoffUtc)>=time(v.delegation.validUntilUtc))continue;
  const evidence=digestP5ConditionalPermitEvidence(member,draft,actual.privateSourceBoundAtUtc);
  const review:Review={schema:"v39.phase5.external-conditional-pre-permit-review.v1",reviewedCodeSha:input.expectedReviewedCodeSha,
   reviewedProtocolSha256:scope.protocolSha256,reviewedMemberEvidenceSha256:evidence,reviewedAtUtc:actual.observedDbClockUtc,
   reviewedFrameSha256:v.frameSha256,reviewedConfigSha256:v.configSha256,
   reviewedConditionalServiceEvidenceSha256:hash(JSON.stringify({schema:"v39.phase5.delegated-conditional-t24-evidence.v1",policySha256:input.expectedPolicySha256,memberEvidenceSha256:evidence})),
   reviewedReportedScheduleEvidenceSha256:v.delegation.reportedScheduleSemanticsSha256,reviewedRunAndRetentionEvidenceSha256:v.runAndRetentionEvidenceSha256,
   frozenBuilderSha256:v.builderSha256,builderFrozenAtUtc:v.builderFrozenAtUtc,selectedTConfig:v.selectedTConfig,
   reviewedConditionalScheduleSourceAndUse:true,nativeOperatingLegCertified:false};
  const b=Buffer.from(JSON.stringify(review));
  // Independently prove the exact prospective permit can be constructed
  // before signing the review. No PRE/witness claim is issued here.
  constructFromBound(scope,actual,member,draft,review,{expectedReviewArtifactSha256:hash(b),expectedReviewedCodeSha:input.expectedReviewedCodeSha,
   expectedConditionalProtocolSha256:scope.protocolSha256,expectedExternalContentUseReviewSha256:scope.externalContentUseReviewSha256});
  reviews.push({flightInstanceId,reviewArtifactBase64:b.toString("base64"),reviewArtifactSha256:hash(b)});
 }
 if(!reviews.length)return null;
 const page:P5ConditionalReviewPage={schema:"v39.phase5.conditional-pre-external-review-page.v1",reviewedCodeSha:input.expectedReviewedCodeSha,
  manifestSha256:q.manifestSha256,rightsSha256:q.rightsReviewSha256,protocolSha256:scope.protocolSha256,externalContentUseReviewSha256:scope.externalContentUseReviewSha256,
  queryDigestSha256:q.queryDigestSha256,populationQueryId:scope.expectedPopulationQueryId,responseSha256:scope.expectedResponseSha256,runDayIndex:q.runDayIndex,
  horizon:q.horizon,sourceGithubRunId:q.expectedSourceGithubRunId,reviews};
 return {page,signatureBase64:sign(null,p5ConditionalReviewPagePreimage(page),input.signer).toString("base64")} satisfies P5ConditionalReviewPageWire;
}

/** Separately delegated conditional later review. No native approval or
 * T24-only delegation can silently authorize a standalone later packet.
 * The actual custody/PRE reader is invoked here, never supplied as a
 * caller-asserted absence or witness. A fresh SOURCE reread follows it. */
/** Aggregate outcomes only; never authorizes a permit or exports source records. */
export type P5ConditionalLaterReviewDiagnostics={
 requestedCount:number;reviewedCount:number;custodyCounts:Record<string,number>;
 /** Whole-original initial timing screen, NOT the requested page denominator.
  * Repeated pages may report the same original; never sum as unique flights. */
 sourceTimingScreen?:NonNullable<Bound["report"]["initialTimingScreen"]>;
 optionalWitnessedPostPolicy?:{status:"READY"|"UNAVAILABLE";reason?:string;receiptsIssued:number};
 heldCounts:{sourceOrTimingNotEligible:number;outsideReviewWindow:number;sourceOrPolicyExpiry:number;missingT24WithoutStandalone:number;standaloneT24NotYetDue:number;otherWitnessHold:number};
};
export async function issueP5ConditionalLaterSignedReviewPage(
 pool:P5EReadOnlyPgPool,prePool:Parameters<typeof readP6ConditionalLaterT24EvidencePage>[1],
 scope:P5SignedConditionalFeatureReadScope,requestedFlightIds:readonly string[],
 custody:Parameters<typeof readP6ConditionalLaterT24EvidencePage>[5],
 input:Parameters<typeof issueP5ConditionalT24SignedReviewPage>[3]){
 const q=scope?.source;
 if(!q||!["T-6h","T-90m"].includes(q.horizon)||!input||!Buffer.isBuffer(input.policyBytes)||
   input.policyBytes.length<100||input.policyBytes.length>35000||!H.test(input.expectedPolicySha256??"")||
   hash(input.policyBytes)!==input.expectedPolicySha256||!C.test(input.expectedReviewedCodeSha??"")||
   !H.test(input.expectedReviewerFingerprintSha256??"")||
   input.env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_APPROVED!=="1"||
   input.env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256!==input.expectedReviewerFingerprintSha256||
   input.env.P6_NONPAID_DAILY_POLICY_SHA256!==input.expectedPolicySha256||
   input.env.V39_P5_MANIFEST_SHA256!==q.manifestSha256||input.env.V39_P5_RIGHTS_SHA256!==q.rightsReviewSha256||
   input.env.AERODATABOX_API_KEY||input.env.RAPIDAPI_KEY||input.env.AERODATABOX_WEBHOOK_SECRET||
   input.env.P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64||input.env.P6_PRIVATE_LATER_REVIEWER_KEY_BASE64||
   input.env.P6_PRIVATE_DAY_REVIEWER_KEY_BASE64||input.env.P6_PRIVATE_PUBLISHER_DATABASE_URL||
   !Array.isArray(input.forbiddenSignerFingerprints)||input.forbiddenSignerFingerprints.some(k=>!H.test(k)||k===input.expectedReviewerFingerprintSha256)||
   input.expectedReviewerFingerprintSha256===input.env.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256||
   !Array.isArray(requestedFlightIds)||requestedFlightIds.length<1||requestedFlightIds.length>96||
   requestedFlightIds.some(id=>!/^leg:g5a:[a-f0-9]{64}$/.test(id))||new Set(requestedFlightIds).size!==requestedFlightIds.length)
  return hold("INDEPENDENT_LATER_ISSUER_SCOPE");
 try{if(input.signer?.type!=="private"||input.signer.asymmetricKeyType!=="ed25519"||
   hash(createPublicKey(input.signer).export({format:"der",type:"spki"}))!==input.expectedReviewerFingerprintSha256)
  return hold("INDEPENDENT_LATER_ISSUER_KEY");}catch{return hold("INDEPENDENT_LATER_ISSUER_KEY");}
 let p:any;try{p=JSON.parse(input.policyBytes.toString("utf8"));}catch{return hold("EXACT_CONDITIONAL_LATER_DELEGATION_REQUIRED");}
 const v=p?.nativeLaterReview,d=p?.conditionalLaterPermitReview,f=p?.conditionalPreFeatureReview,cfg=v?.selectedTConfig,day=v?.conditionalLaterDayAppendPolicy,cs=day?.conditionalLaterPreScope;
 const standalone=d?.standaloneNoT24ProtocolSha256;
 const keys=["schema","approved","protocolSha256","externalContentUseReviewSha256","reviewerFingerprintSha256","reportedScheduleSemanticsSha256","validFromUtc","validUntilUtc","standaloneNoT24ProtocolSha256",...(d&&Object.hasOwn(d,"standaloneActivation")?["standaloneActivation"]:[])];
 if(p?.schema!=="v39.phase6.delegated-daily-source-review-policy.v1"||p.delegatedDailyPacketProductionApproved!==true||
   p.approvedCodeSha!==input.expectedReviewedCodeSha||p.manifestSha256!==q.manifestSha256||p.rightsSha256!==q.rightsReviewSha256||
   p.releaseSha256!==q.reviewedReleaseSha256||p.providerContractSha256!==q.providerContractSha256||
   !d||Object.keys(d).sort().join("|")!==keys.sort().join("|")||d.schema!=="v39.phase5.conditional-later-permit-review-delegation.v1"||d.approved!==true||
   d.protocolSha256!==scope.protocolSha256||d.externalContentUseReviewSha256!==scope.externalContentUseReviewSha256||
   d.reviewerFingerprintSha256!==input.expectedReviewerFingerprintSha256||
   f?.schema!=="v39.phase5.conditional-pre-feature-review-policy.v1"||f.approved!==true||f.rightsSha256!==p.rightsSha256||
   f.protocolSha256!==d.protocolSha256||f.externalContentUseReviewSha256!==d.externalContentUseReviewSha256||
   v?.approved!==true||v.frameSha256!==p.frameSha256||v.configSha256!==p.configSha256||
   ![v.frameSha256,v.configSha256,v.builderSha256,v.runAndRetentionEvidenceSha256,v.laterReviewerFingerprintSha256,cfg?.artifactHash,d.reportedScheduleSemanticsSha256].every(x=>H.test(x??""))||
   v.laterReviewerFingerprintSha256===d.reviewerFingerprintSha256||cfg?.verifiedProviderNativeSchedule!==true||
   cfg.milestone!=="departure.scheduledTime.utc"||cfg.semanticsEvidenceSha256!==d.reportedScheduleSemanticsSha256||
   typeof cfg.version!=="string"||!cfg.version.trim()||
   day?.schema!=="v39.phase6.delegated-later-day-append-review-policy.v1"||day.delegatedAutomatedLaterDayAppendApproved!==true||
   day.approvedCodeSha!==p.approvedCodeSha||day.manifestSha256!==p.manifestSha256||day.rightsSha256!==p.rightsSha256||
   day.releaseSha256!==p.releaseSha256||day.laterReviewerFingerprintSha256!==v.laterReviewerFingerprintSha256||
   ![day.dayReviewerFingerprintSha256,day.queryReviewerFingerprintSha256].every(x=>H.test(x??""))||
   new Set([day.dayReviewerFingerprintSha256,day.queryReviewerFingerprintSha256,v.laterReviewerFingerprintSha256,d.reviewerFingerprintSha256]).size!==4||
   !cs||cs.protocolSha256!==d.protocolSha256||cs.externalContentUseReviewSha256!==d.externalContentUseReviewSha256||
   (standalone===null?Object.hasOwn(cs,"independentlyApprovedStandaloneProtocolSha256"):
    !H.test(standalone??"")||cs.independentlyApprovedStandaloneProtocolSha256!==standalone)||
   Object.keys(cs).length!==(standalone===null?2:3)||
   time(d.validFromUtc)>=time(d.validUntilUtc)||time(d.validFromUtc)<Math.max(time(v.validFromUtc),time(day.validFromUtc))||
   time(d.validUntilUtc)>Math.min(time(v.validUntilUtc),time(day.validUntilUtc))||
   time(d.validFromUtc)>time(q.plannedRequestUtc)||time(v.builderFrozenAtUtc)>time(q.plannedRequestUtc))
  return hold("EXACT_CONDITIONAL_LATER_DELEGATION_REQUIRED");
 readP6StandaloneActivation(p);
 const standaloneForSource=p6StandaloneSourceApproved(p,q);
 // Bind custody authority even for an absent receipt: a caller-selected
 // alternate archive key/retention window cannot certify missingness.
 const ct=v.t24Custody,actualTrust=custody?.trust,readerLogin=input.env.P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN;
 const presenceOnly=ct==null&&actualTrust===undefined&&standaloneForSource&&
  input.env.P6_CONDITIONAL_LATER_METADATA_READ_ENABLED==="1";
 if(!/^phase6_private_reader_login_[a-z0-9_]{6,50}$/.test(readerLogin??"")||
   custody?.scope?.expectedSessionLogin!==readerLogin)return hold("CONDITIONAL_LATER_CUSTODY_POLICY_DRIFT");
 if(!presenceOnly){
  if(!ct||ct.independentT24CustodyTrustApproved!==true||!actualTrust||
   !H.test(ct.policySha256??"")||!H.test(ct.reviewerFingerprintSha256??"")||
   !Number.isSafeInteger(ct.maximumRetentionHours)||ct.maximumRetentionHours<1||ct.maximumRetentionHours>168||
   time(ct.policyValidFromUtc)>=time(ct.policyValidUntilUtc)||
   !["independentT24CustodyTrustApproved","policySha256","reviewerFingerprintSha256","reviewerPublicKeyPem",
     "maximumRetentionHours","policyValidFromUtc","policyValidUntilUtc"].every(k=>actualTrust[k as keyof typeof actualTrust]===ct[k]))
   return hold("CONDITIONAL_LATER_CUSTODY_POLICY_DRIFT");
  try{
   const pub=createPublicKey(ct.reviewerPublicKeyPem);
   if(pub.asymmetricKeyType!=="ed25519"||hash(pub.export({format:"der",type:"spki"}))!==ct.reviewerFingerprintSha256)
    return hold("CONDITIONAL_LATER_CUSTODY_KEY_DRIFT");
  }catch{return hold("CONDITIONAL_LATER_CUSTODY_KEY_DRIFT");}
 }
 const evidence=await readP6ConditionalLaterT24EvidencePage(pool,prePool,scope,requestedFlightIds,{
  independentConditionalLaterEvidenceReadApproved:true,existingPaidDispatchApproved:false,expectedReviewedCodeSha:p.approvedCodeSha,
  expectedProtocolSha256:d.protocolSha256,expectedContentUseReviewSha256:d.externalContentUseReviewSha256,
  expectedFrameSha256:v.frameSha256,expectedConfigSha256:v.configSha256,expectedSelectedTVersion:cfg.milestone+":"+cfg.version+":"+cfg.artifactHash,
  ...(input.env.P6_CONDITIONAL_LATER_METADATA_READ_ENABLED==="1"?{conditionalMetadataReaderLogin:readerLogin}: {}),
  ...(presenceOnly?{standaloneNoT24ProtocolSha256:standalone}:{})},custody);
 // Custody decisions are authenticated before any second original read.
 // Only the witnessed route or an already approved standalone absence can
 // ever reach independent signing. Do not compile features for an absent
 // witness under a witnessed-only policy, or for ambiguous/expired custody.
 // This is a restriction of work, not a new route or a missingness claim.
 const evidenceAt=time(evidence.observedDbClockUtc),requestedSet=new Set(requestedFlightIds);
 if(evidenceAt<time(d.validFromUtc)||evidenceAt>=time(d.validUntilUtc))return hold("CONDITIONAL_LATER_DELEGATION_CLOCK");
 if(evidence.privateDecisions.length!==requestedFlightIds.length||
    new Set(evidence.privateDecisions.map(x=>x.flightInstanceId)).size!==requestedSet.size||
    evidence.privateDecisions.some(x=>!requestedSet.has(x.flightInstanceId)||x.horizon!==q.horizon))
  return hold("AMBIGUOUS_PAGE_SOURCE");
 const heldCounts={sourceOrTimingNotEligible:0,outsideReviewWindow:0,sourceOrPolicyExpiry:0,missingT24WithoutStandalone:0,standaloneT24NotYetDue:0,otherWitnessHold:0};
 const reviewable=evidence.privateDecisions.filter(decision=>{
  if(decision.status==="CONDITIONAL_CURRENT_SOURCE_MEMBER_NOT_MATCHED"){heldCounts.sourceOrTimingNotEligible++;return false;}
  if(decision.status==="T24_PERSISTED_AND_SEPARATE_RECEIPT_MATCH_REVIEW_REQUIRED")return true;
  if(decision.status==="T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED"){
   if(standaloneForSource)return true;
   heldCounts.missingT24WithoutStandalone++;return false;
  }
  heldCounts.otherWitnessHold++;return false;
 });
 const witnessedIds=new Set(reviewable.filter(x=>x.status==="T24_PERSISTED_AND_SEPARATE_RECEIPT_MATCH_REVIEW_REQUIRED").map(x=>x.flightInstanceId));
 const frozenReceipts=evidence.privateCustodyReceipts.filter(r=>witnessedIds.has(r.receipt.flightInstanceId)).map(r=>r.receipt);
 const matchedIds=reviewable.map(x=>x.flightInstanceId);
 if(!matchedIds.length){
  // Keep the original empty-membership contradiction check. A matched but
  // unresolved custody page may legitimately have custody records.
  if(heldCounts.sourceOrTimingNotEligible===requestedFlightIds.length&&(
     evidence.counts.CONDITIONAL_CURRENT_SOURCE_MEMBER_NOT_MATCHED!==requestedFlightIds.length||
     evidence.privateCustodyReceipts.length||evidence.privateCustodyVerifiedCount||
     evidence.privateCustodyAbsentCount||evidence.privateCustodyUnresolvedCount))return hold("AMBIGUOUS_PAGE_SOURCE");
  const diagnostics:P5ConditionalLaterReviewDiagnostics={requestedCount:requestedFlightIds.length,reviewedCount:0,
   custodyCounts:{...evidence.counts},heldCounts};
  const summary={status:"CONDITIONAL_LATER_INDEPENDENT_REVIEW_NO_PUBLICATION",reviewedCount:0,
   heldCount:requestedFlightIds.length,diagnostics,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
  return Object.freeze(Object.defineProperty(summary,"privateWire",{value:null,enumerable:false})) as typeof summary&{readonly privateWire:P5ConditionalReviewPageWire|null};
 }
 // Re-read the authentic current original and member clocks only for the
 // exact subset that can still be signed; all reference-time and proof
 // checks below remain unchanged.
 const actual=await readP5SignedConditionalServiceReview(pool,scope,frozenReceipts.length?frozenReceipts:undefined,matchedIds),now=time(actual.observedDbClockUtc);
 if(now<time(evidence.observedDbClockUtc)||now<time(d.validFromUtc)||now>=time(d.validUntilUtc))return hold("CONDITIONAL_LATER_DELEGATION_CLOCK");
 const proposals=new Map(actual.memberReview.privateReviewProposals.map(x=>[x.flightInstanceId,x])),
  drafts=new Map(actual.privateFeatureDrafts.map(x=>[x.flightInstanceId,x])),
  receipts=new Map(evidence.privateCustodyReceipts.map(x=>[x.receipt.flightInstanceId,x]));
 if(proposals.size!==actual.memberReview.privateReviewProposals.length||drafts.size!==actual.privateFeatureDrafts.length||
    receipts.size!==evidence.privateCustodyReceipts.length)return hold("AMBIGUOUS_PAGE_SOURCE");
 const reviews:P5ConditionalReviewPage["reviews"]=[];
 let paired:ReturnType<typeof prepareP6OptionalWitnessedPostEnvironment>|undefined,pairedReceiptCount=0;
 for(const decision of reviewable){
  const flightInstanceId=decision.flightInstanceId,member=proposals.get(flightInstanceId),draft=drafts.get(flightInstanceId);
  // Preserve the existing runtime's three-hour review window, now checked
  // against the authenticated reference rather than the reported retime.
  if(decision.status==="CONDITIONAL_CURRENT_SOURCE_MEMBER_NOT_MATCHED"||!member||!draft){heldCounts.sourceOrTimingNotEligible++;continue;}
  if(time(member.predictionCutoffUtc)>now+10800000){heldCounts.outsideReviewWindow++;continue;}
  if(time(member.predictionCutoffUtc)>=Math.min(time(d.validUntilUtc),time(actual.privateSourceExpiresAtUtc))){heldCounts.sourceOrPolicyExpiry++;continue;}
  let tier:Partial<Review>,extra:Pick<Pins,"expectedT24ReceiptSha256"|"separatelyApprovedStandaloneProtocolSha256">;
  if(decision.status==="T24_PERSISTED_AND_SEPARATE_RECEIPT_MATCH_REVIEW_REQUIRED"){
   const w=receipts.get(flightInstanceId);
   if(!w||w.expectedReceiptSha256!==decision.receiptSha256)return hold("LATER_WITNESS_BINDING");
   tier={reviewedT24WitnessReceipt:w.receipt};extra={expectedT24ReceiptSha256:w.expectedReceiptSha256};
  }else if(decision.status==="T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED"&&standaloneForSource&&now>=time(member.selectedTNativeUtc)-86400000){
   tier={reviewedStandaloneLaterNoT24:{schema:"v39.phase5.standalone-later-asof-no-t24.v1",reviewedProtocolSha256:standalone,
    reviewedOriginalResponseSha256:scope.expectedResponseSha256,reviewedNativeTSemanticsSha256:cfg.semanticsEvidenceSha256,
    missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",independentLaterAsOfAndMissingnessReviewAttested:true}};
   extra={separatelyApprovedStandaloneProtocolSha256:standalone};
  }else{
   if(decision.status==="T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED"){
    if(!standaloneForSource)heldCounts.missingT24WithoutStandalone++;
    else heldCounts.standaloneT24NotYetDue++;
   }else heldCounts.otherWitnessHold++;
   continue;
  }
  const digest=digestP5ConditionalPermitEvidence(member,draft,actual.privateSourceBoundAtUtc);
  const review:Review={schema:"v39.phase5.external-conditional-pre-permit-review.v1",reviewedCodeSha:p.approvedCodeSha,
   reviewedProtocolSha256:scope.protocolSha256,reviewedMemberEvidenceSha256:digest,reviewedAtUtc:actual.observedDbClockUtc,
   reviewedFrameSha256:v.frameSha256,reviewedConfigSha256:v.configSha256,
   reviewedConditionalServiceEvidenceSha256:hash(JSON.stringify({schema:"v39.phase5.delegated-conditional-later-evidence.v1",policySha256:input.expectedPolicySha256,memberEvidenceSha256:digest,decision:decision.status,receiptSha256:decision.receiptSha256})),
   reviewedReportedScheduleEvidenceSha256:d.reportedScheduleSemanticsSha256,reviewedRunAndRetentionEvidenceSha256:v.runAndRetentionEvidenceSha256,
   frozenBuilderSha256:v.builderSha256,builderFrozenAtUtc:v.builderFrozenAtUtc,selectedTConfig:cfg,reviewedConditionalScheduleSourceAndUse:true,nativeOperatingLegCertified:false,...tier};
  const b=Buffer.from(JSON.stringify(review)),sha=hash(b);
  const prepared=constructFromBound(scope,actual,member,draft,review,{expectedReviewArtifactSha256:sha,expectedReviewedCodeSha:p.approvedCodeSha,
   expectedConditionalProtocolSha256:scope.protocolSha256,expectedExternalContentUseReviewSha256:scope.externalContentUseReviewSha256,...extra});
  // The base permit has already passed exact independent review. Compile
  // optional witnessed POST once per applicable page, not at role startup
  // or for standalone/T90 members. No wire is issued on a commissioning
  // refusal; the strict actual receipt signer is unchanged when available.
  let conditionalSchedulePreReceipt:P5ConditionalScheduleWire|undefined;
  if(q.horizon==="T-6h"&&prepared.privatePermit.reviewedT24WitnessReceipt&&input.env.P6_CONDITIONAL_POST_RECEIPTS_APPROVED==="1"){
   paired??=prepareP6OptionalWitnessedPostEnvironment(input.env);
   if(paired.status==="READY"){
    conditionalSchedulePreReceipt=issueP6ConditionalPreReceiptFromActualRead(paired.env,input.signer,scope,actual,flightInstanceId,prepared.privatePermit);
    if(conditionalSchedulePreReceipt)pairedReceiptCount++;
   }
  }
  reviews.push({flightInstanceId,reviewArtifactBase64:b.toString("base64"),reviewArtifactSha256:sha,...extra,...(conditionalSchedulePreReceipt?{conditionalSchedulePreReceipt}:{})});
 }
 const diagnostics:P5ConditionalLaterReviewDiagnostics={requestedCount:requestedFlightIds.length,reviewedCount:reviews.length,custodyCounts:{...evidence.counts},heldCounts,
  ...(actual.report.initialTimingScreen?{sourceTimingScreen:actual.report.initialTimingScreen}:{}),
  ...(paired?{optionalWitnessedPostPolicy:{status:paired.status,...(paired.status==="UNAVAILABLE"?{reason:paired.reason}:{}),receiptsIssued:pairedReceiptCount}}:{})};
 const summary={status:"CONDITIONAL_LATER_INDEPENDENT_REVIEW_NO_PUBLICATION",reviewedCount:reviews.length,
  heldCount:requestedFlightIds.length-reviews.length,diagnostics,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
 if(!reviews.length)return Object.freeze(Object.defineProperty(summary,"privateWire",{value:null,enumerable:false})) as typeof summary&{readonly privateWire:P5ConditionalReviewPageWire|null};
 const page:P5ConditionalReviewPage={schema:"v39.phase5.conditional-pre-external-review-page.v1",reviewedCodeSha:p.approvedCodeSha,
  manifestSha256:q.manifestSha256,rightsSha256:q.rightsReviewSha256,protocolSha256:scope.protocolSha256,externalContentUseReviewSha256:scope.externalContentUseReviewSha256,
  queryDigestSha256:q.queryDigestSha256,populationQueryId:scope.expectedPopulationQueryId,responseSha256:scope.expectedResponseSha256,runDayIndex:q.runDayIndex,
  horizon:q.horizon,sourceGithubRunId:q.expectedSourceGithubRunId,reviews};
 const wire={page,signatureBase64:sign(null,p5ConditionalReviewPagePreimage(page),input.signer).toString("base64")};
 return Object.freeze(Object.defineProperty(summary,"privateWire",{value:wire,enumerable:false})) as typeof summary&{readonly privateWire:P5ConditionalReviewPageWire|null};
}

/** Final standalone review uses the actual signed later page and its exact
 * field-proof-attached task bytes. Both existing signers independently
 * reconstruct those bytes from the restricted original SOURCE. A short
 * retention window or an out-of-window optional POST policy does not remove
 * a valid base PRE. No per-flight policy, key, or new storage is introduced. */
export type P5StandaloneT6FinalTask={permitSha256:string;taskPacketSha256:string;fieldProof:Phase7SignedPreFieldProofWire};
export type P5StandaloneT6FinalPage={reviewWire:P5ConditionalReviewPageWire;tasks:P5StandaloneT6FinalTask[]};
export type P5StandaloneT6IndependentRow={taskPacketSha256:string;reviews:P6StandaloneT6IndependentReviews};
export type P5StandaloneT6PublicationRow={taskPacketSha256:string;wire:P6StandaloneT6PreReviewWire};

/** Necessary immutable source lifetime for the optional paired schedule
 * outcome, not an admission or proof of a future POST. Shared by the
 * already-authenticated PRE resolver and the independent final issuer.
 * Exact boundary remains excluded; do not extend or retime the original. */
// Both final standalone stages retain the legacy paired-receipt floor.
// The exact prospective 300s base-PRE profile may be admitted separately
// in future; it grants no shorter paired-POST lead here. A stricter
// reviewed scope remains stricter. This predicate does not activate a
// timing profile, authenticate a scope, or grant POST authority.
export function p5StandaloneT6ReviewLeadAllowsPair(observedAtUtc:string,selectedTNativeUtc:string,minimumReviewLeadSeconds:number){
 if(!Number.isSafeInteger(minimumReviewLeadSeconds)||
    (minimumReviewLeadSeconds!==300&&minimumReviewLeadSeconds<P5_CURRENT_CONDITIONAL_REVIEW_LEAD_SECONDS)||minimumReviewLeadSeconds>3600)
  return hold("STANDALONE_FINAL_REVIEW_LEAD");
 const pairLead=Math.max(P5_CURRENT_CONDITIONAL_REVIEW_LEAD_SECONDS,minimumReviewLeadSeconds);
 return time(observedAtUtc)+pairLead*1000<time(selectedTNativeUtc)-21600000;
}
export function p5StandaloneT6SourceLifetimeAllowsPair(sourceExpiresAtUtc:string,selectedTNativeUtc:string){
 return time(sourceExpiresAtUtc)>time(selectedTNativeUtc)+7200000;
}

async function readP5StandaloneT6FinalReviewPage(pool:P5EReadOnlyPgPool,scope:P5SignedConditionalFeatureReadScope,
 request:P5StandaloneT6FinalPage,authority:P5ConditionalReviewPagePins,env:NodeJS.ProcessEnv,trust:P6StandaloneT6ScheduleReceiptTrust,
 selectedFlightIds?:readonly string[]){
 const policy=readP6StandaloneT6SchedulePolicy(trust.policyBytes,trust.expectedPolicySha256),q=scope.source,p7=parsePhase7ProtectedPrePolicy(env);
 if(env.P6_CONDITIONAL_POST_RECEIPTS_APPROVED!=="1"||env.P6_STANDALONE_T6_SCHEDULE_POLICY_SHA256!==trust.expectedPolicySha256||
    policy.reviewedCodeSha!==authority.expectedReviewedCodeSha||policy.reviewedCodeSha!==env.V39_P5_APPROVED_CODE_SHA||
    policy.pairPolicy.manifestSha256!==q.manifestSha256||policy.pairPolicy.rightsSha256!==q.rightsReviewSha256||
    policy.pairPolicy.protocolSha256!==scope.protocolSha256||policy.standaloneNoT24ProtocolSha256!==authority.independentlyApprovedStandaloneProtocolSha256||
    policy.contractSha256!==hashPhase7DurableCandidate(p7.contract)||policy.profileSha256!==hashPhase7DurableCandidate(p7.profile)||
    policy.researchExpiryUtc!==p7.contract.researchExpiryUtc||q.horizon!=="T-6h")return hold("STANDALONE_FINAL_POLICY");
 const originalIds=request.reviewWire.page.reviews.map(x=>x.flightInstanceId),ids=selectedFlightIds??originalIds,tasks=request.tasks;
 if(!Array.isArray(tasks)||tasks.length!==ids.length||tasks.length<1||tasks.length>96||
    new Set(tasks.map(t=>t.permitSha256)).size!==tasks.length||new Set(tasks.map(t=>t.taskPacketSha256)).size!==tasks.length||
    tasks.some(t=>!H.test(t.permitSha256??"")||!H.test(t.taskPacketSha256??"")))return hold("STANDALONE_FINAL_TASK_SET");
 const prepared=await prepareP5ConditionalPrePermitPageFromSignedReviews(pool,scope,ids,request.reviewWire,authority,
  selectedFlightIds!==undefined?"STANDALONE_FINAL_EXACT_SUBSET":"CENSOR_AUTHENTIC_ELAPSED_PEERS");
 // Every requested task still corresponds to the ordered, authenticated
 // permit reassembly, including members positively censored within this
 // same read. Never send their proofs or reconstructed permits to signing.
 if(prepared.privateVerifiedPermitSha256s.length!==tasks.length||
    prepared.privateVerifiedPermitSha256s.some((digest,i)=>digest!==tasks[i].permitSha256))
  return hold("STANDALONE_FINAL_PACKET_DRIFT");
 const actual=prepared.privateBound,now=time(actual.observedDbClockUtc);
 const byPermit=new Map(tasks.map(t=>[t.permitSha256,t]));
 const liveTasks=prepared.privatePrepared.map(p=>byPermit.get(hashPhase7DurableCandidate(p.privatePermit))!);
 const liveTaskKeys=new Set(liveTasks.map(t=>t.taskPacketSha256));
 const elapsedTaskPacketSha256s=new Set(tasks.filter(t=>!liveTaskKeys.has(t.taskPacketSha256)).map(t=>t.taskPacketSha256));
 if(elapsedTaskPacketSha256s.size!==prepared.reviewClockHeldCount)return hold("STANDALONE_FINAL_PACKET_DRIFT");
 if(!liveTasks.length)return {policy,rows:[],actual,elapsedTaskPacketSha256s};
 const preview=buildP5ConditionalPreProofPage(prepared.privatePrepared);
 const attached=completeP5ConditionalPreProofPage(preview,env,p7.reviewSha256,p7.dispositions,new Map(liveTasks.map(t=>[t.permitSha256,t.fieldProof])));
 const members=new Map(actual.memberReview.privateReviewProposals.map(v=>[v.flightInstanceId,v]));
 const drafts=new Map(actual.privateFeatureDrafts.map(v=>[v.flightInstanceId,v]));
 const rows=attached.privateAttachedPackets.flatMap((packet,i)=>{
  const p=packet.packet.prePermit,t=liveTasks[i];
  if(hashPhase7DurableCandidate(p)!==t.permitSha256||packet.packetSha256!==t.taskPacketSha256) return hold("STANDALONE_FINAL_PACKET_DRIFT");
  if(!isP7StandaloneConditionalT6(p))return [];
  const proof=verifyPhase7SignedPreFieldProof(env,p,p7.reviewSha256,p7.dispositions,t.fieldProof),fragment=proof.preparedFragment;
  const m=members.get(p.flightInstanceId),draft=drafts.get(p.flightInstanceId);
  if(!m||!draft||!fragment||time(proof.issuedAtUtc)>now||time(proof.validUntilUtc)<=now||m.currentReportedScheduleUtc!==p.selectedTNativeUtc||
     m.expectedSourceResponseSha256!==p.expectedSourceResponseSha256||m.expectedSourcePopulationQueryId!==p.expectedSourcePopulationQueryId||
     m.expectedOperatorFlightNumber!==p.expectedOperatorFlightNumber||m.expectedDestinationIcao!==p.expectedDestinationIcao)
   return hold("STANDALONE_FINAL_SOURCE_OR_FRAGMENT");
  const available=time(actual.privateOriginalSourceAvailableAtUtc),expiry=time(actual.privateSourceExpiresAtUtc),first=time(p.selectedTNativeUtc);
  // This is optional paired-outcome eligibility, not a new base PRE gate.
  if(p.runDayIndex<policy.firstRunDayIndex||p.runDayIndex>policy.lastRunDayIndex||
     time(q.plannedRequestUtc)<time(policy.pairPolicy.effectiveUtc)||now>=time(policy.pairPolicy.expiresUtc)||
     !p5StandaloneT6SourceLifetimeAllowsPair(actual.privateSourceExpiresAtUtc,p.selectedTNativeUtc)||time(policy.pairPolicy.expiresUtc)<=first+7200000)return [];
  if(available>now||expiry>available+23*3600000)return hold("STANDALONE_FINAL_CLOCK");
  // Under an independently admitted shorter base-PRE profile, an exact
  // packet can remain valid for PRE after its optional paired-receipt
  // lead has elapsed. Censor only this authenticated task. The final
  // signer may discard its earlier independent review, never sign it.
  if(!p5StandaloneT6ReviewLeadAllowsPair(actual.observedDbClockUtc,p.selectedTNativeUtc,scope.minimumReviewLeadSeconds)){
   elapsedTaskPacketSha256s.add(t.taskPacketSha256);return [];
  }
  const observation:P5ConditionalScheduleObservation={schema:"v39.phase5.conditional-schedule-receipt.v1",lane:"PRE",manifestSha256:q.manifestSha256,
   protocolSha256:scope.protocolSha256,rightsSha256:q.rightsReviewSha256,runDayIndex:q.runDayIndex,serviceKey:p.flightInstanceId,
   operatorFlightNumber:m.expectedOperatorFlightNumber,originIcao:q.airportIcao,destinationIcao:m.expectedDestinationIcao,
   sourceQueryId:scope.expectedPopulationQueryId,sourceResponseSha256:scope.expectedResponseSha256,sourceBodySha256:m.sourceBodySha256,
   sourceAvailableUtc:actual.privateOriginalSourceAvailableAtUtc,sourceExpiresUtc:actual.privateSourceExpiresAtUtc,sourcePlannedUtc:q.plannedRequestUtc!,
   reviewedAtUtc:actual.observedDbClockUtc,scheduledDepartureUtc:m.currentReportedScheduleUtc,firstScheduledDepartureUtc:p.selectedTNativeUtc,
   horizon:"T-6h",preIssueReceiptSha256:null,preIssuedUtc:null,postReservationSha256:null,positiveOperatorUnique:true,nativeOperatingLegCertified:false};
  const sourceFreezeReviewSha256=hashPhase7DurableCandidate({schema:"v39.phase6.standalone-t6-source-freeze-evidence.v1",
   policySha256:policy.sourceFreezeReviewPolicySha256,memberEvidenceSha256:digestP5ConditionalPermitEvidence(m,draft,actual.privateSourceBoundAtUtc),
   signedReviewPageSha256:hashPhase7DurableCandidate(request.reviewWire),fieldProofSha256:hashPhase7DurableCandidate(t.fieldProof),
   taskPacketSha256:t.taskPacketSha256,originalFragmentSha256:fragment.packetSha256,sourceBodySha256:m.sourceBodySha256});
  return [{permit:p,taskPacketSha256:t.taskPacketSha256,t6OriginalPacketSha256:fragment.packetSha256,sourceFreezeReviewSha256,observation}];
 });
 return {policy,rows,actual,elapsedTaskPacketSha256s};
}
function missingArtifact(policySha256:string,taskPacketSha256:string,flightInstanceId:string,reviewedAtUtc:string){
 return hashPhase7DurableCandidate({schema:"v39.phase6.standalone-t6-missing-t24-evidence.v1",policySha256,taskPacketSha256,flightInstanceId,
  decision:"T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED",reviewedAtUtc});
}
/** The proof signer has no publisher or lane key. It authenticates the
 * exact signed lane review and proof, then independently reads the actual
 * T24 snapshot, witness and private custody presence under existing PG16
 * restricted roles. Invalid/expired/partial custody is not absence. */
export async function issueP5StandaloneT6IndependentReviews(pool:P5EReadOnlyPgPool,prePool:Parameters<typeof readP6ConditionalLaterT24EvidencePage>[1],
 scope:P5SignedConditionalFeatureReadScope,request:P5StandaloneT6FinalPage,authority:P5ConditionalReviewPagePins,
 env:NodeJS.ProcessEnv,trust:P6StandaloneT6ScheduleReceiptTrust,signer:KeyObject,custody:Parameters<typeof readP6ConditionalLaterT24EvidencePage>[5],
 selectedFlightIds?:readonly string[]){
 const {policy,rows}=await readP5StandaloneT6FinalReviewPage(pool,scope,request,authority,env,trust,selectedFlightIds);
 if(!rows.length)return [];
 const p=rows[0].permit,login=env.P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN;
 if(env.P6_PHASE7_PRE_PROOF_ISSUER_APPROVED!=="1"||env.P6_CONDITIONAL_LATER_METADATA_READ_ENABLED!=="1"||!login||custody.trust!==undefined||
    custody.scope.expectedSessionLogin!==login||rows.some(x=>x.permit.reviewedFrameSha256!==p.reviewedFrameSha256||
     x.permit.reviewedConfigSha256!==p.reviewedConfigSha256||hashPhase7DurableCandidate(x.permit.selectedTConfig)!==hashPhase7DurableCandidate(p.selectedTConfig)))
  return hold("STANDALONE_INDEPENDENT_CUSTODY_SCOPE");
 const evidence=await readP6ConditionalLaterT24EvidencePage(pool,prePool,scope,rows.map(x=>x.permit.flightInstanceId),{
  independentConditionalLaterEvidenceReadApproved:true,existingPaidDispatchApproved:false,expectedReviewedCodeSha:policy.reviewedCodeSha,
  expectedProtocolSha256:scope.protocolSha256,expectedContentUseReviewSha256:scope.externalContentUseReviewSha256,expectedFrameSha256:p.reviewedFrameSha256,
  expectedConfigSha256:p.reviewedConfigSha256,expectedSelectedTVersion:p.selectedTConfig.milestone+":"+p.selectedTConfig.version+":"+p.selectedTConfig.artifactHash,
  conditionalMetadataReaderLogin:login,standaloneNoT24ProtocolSha256:policy.standaloneNoT24ProtocolSha256},custody);
 const decisions=new Map(evidence.privateDecisions.map(d=>[d.flightInstanceId,d])),at=evidence.observedDbClockUtc;
 // Structural/clock failures remain hard HOLDs. A member with unresolved
 // optional T24 custody is not absence and gets no paired POST authority;
 // it must not discard independently established absence for other members
 // or invalidate the already authenticated base PRE page.
 if(decisions.size!==rows.length||evidence.privateDecisions.length!==rows.length||
    evidence.privateCustodyVerifiedCount!==0||
    evidence.privateCustodyAbsentCount+evidence.privateCustodyUnresolvedCount!==rows.length||
    rows.some(x=>!decisions.has(x.permit.flightInstanceId)||time(at)<time(x.observation.reviewedAtUtc)))
  return hold("STANDALONE_INDEPENDENT_MISSINGNESS_UNRESOLVED");
 const eligible=rows.filter(x=>decisions.get(x.permit.flightInstanceId)?.status==="T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED"&&
    p5StandaloneT6ReviewLeadAllowsPair(at,x.observation.firstScheduledDepartureUtc,scope.minimumReviewLeadSeconds));
 if(eligible.length>evidence.privateCustodyAbsentCount)return hold("STANDALONE_INDEPENDENT_MISSINGNESS_UNRESOLVED");
 return eligible.map((x):P5StandaloneT6IndependentRow=>{
  const common={schema:"v39.phase6.standalone-t6-independent-review.v1" as const,policySha256:trust.expectedPolicySha256,
   t6OriginalPacketSha256:x.t6OriginalPacketSha256,stage14TaskPacketSha256:x.taskPacketSha256,manifestSha256:x.observation.manifestSha256,
   runDayIndex:x.observation.runDayIndex,sourceQueryIdSha256:hash(x.observation.sourceQueryId),reviewedAtUtc:at};
  const freeze:P6StandaloneT6IndependentReview={...common,kind:"SOURCE_FREEZE",reviewPolicySha256:policy.sourceFreezeReviewPolicySha256,artifactSha256:x.sourceFreezeReviewSha256};
  const missing:P6StandaloneT6IndependentReview={...common,kind:"T24_MISSINGNESS",reviewPolicySha256:policy.missingT24ReviewPolicySha256,
   artifactSha256:missingArtifact(policy.missingT24ReviewPolicySha256,x.taskPacketSha256,x.permit.flightInstanceId,at)};
  return {taskPacketSha256:x.taskPacketSha256,reviews:{sourceFreezeWire:signP6StandaloneT6SourceFreezeReview(trust,freeze,signer,at),
   missingT24Wire:signP6StandaloneT6MissingT24Review(trust,missing,signer,at)}};
 });
}
/** The separate lane authority independently reconstructs the final task
 * from SOURCE and verifies both review signatures before signing the PRE.
 * It receives no independent-review signing or publishing credential. */
export async function issueP5StandaloneT6FinalPreReviews(pool:P5EReadOnlyPgPool,scope:P5SignedConditionalFeatureReadScope,
 request:P5StandaloneT6FinalPage,authority:P5ConditionalReviewPagePins,env:NodeJS.ProcessEnv,trust:P6StandaloneT6ScheduleReceiptTrust,
 signer:KeyObject,independent:readonly P5StandaloneT6IndependentRow[],selectedFlightIds?:readonly string[]){
 const {policy,rows,elapsedTaskPacketSha256s}=await readP5StandaloneT6FinalReviewPage(pool,scope,request,authority,env,trust,selectedFlightIds);
 const eligibleTasks=new Set(rows.map(x=>x.taskPacketSha256));
 // A previously requested peer can expire during this final read after
 // the independent reviewer returned. Discard only that positively
 // censored task's input, including an authenticated base PRE which lost
 // only its optional paired-receipt lead; no receipt is signed for it.
 // All eligible rows still require two independently authenticated reviews.
 if(env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_APPROVED!=="1"||!Array.isArray(independent)||independent.length>rows.length+elapsedTaskPacketSha256s.size||
    new Set(independent.map(x=>x.taskPacketSha256)).size!==independent.length||
    independent.some(x=>!eligibleTasks.has(x.taskPacketSha256)&&!elapsedTaskPacketSha256s.has(x.taskPacketSha256)))return hold("STANDALONE_INDEPENDENT_REVIEW_SET");
 const byTask=new Map(independent.map(x=>[x.taskPacketSha256,x.reviews]));
 return rows.filter(x=>byTask.has(x.taskPacketSha256)).map((x):P5StandaloneT6PublicationRow=>{
  const reviews=byTask.get(x.taskPacketSha256);
  if(!reviews)return hold("STANDALONE_INDEPENDENT_REVIEW_SET");
  // Decode only bounded untrusted metadata; issueP6... authenticates both
  // independent signatures, exact task/fragment, scope and clock before use.
  const raw=reviews.missingT24Wire?.bodyBase64;
  if(typeof raw!=="string"||raw.length<100||raw.length>32768)return hold("STANDALONE_INDEPENDENT_REVIEW_BYTES");
  const bytes=Buffer.from(raw,"base64");if(bytes.toString("base64")!==raw)return hold("STANDALONE_INDEPENDENT_REVIEW_BYTES");
  const at=JSON.parse(bytes.toString("utf8"))?.reviewedAtUtc;time(at);
  const receipt:P6StandaloneT6PreReceipt={schema:"v39.phase6.standalone-t6-conditional-pre-review.v1",policySha256:trust.expectedPolicySha256,
   t6OriginalPacketSha256:x.t6OriginalPacketSha256,stage14TaskPacketSha256:x.taskPacketSha256,
   sourceFreezeReviewPolicySha256:policy.sourceFreezeReviewPolicySha256,sourceFreezeReviewSha256:x.sourceFreezeReviewSha256,
   missingT24ReviewPolicySha256:policy.missingT24ReviewPolicySha256,missingT24ReviewSha256:missingArtifact(policy.missingT24ReviewPolicySha256,x.taskPacketSha256,x.permit.flightInstanceId,at),
   missingT24ReviewAsOfUtc:at,observation:x.observation};
  const verified=issueP6StandaloneT6PreReceipt(trust,receipt,reviews,signer,x.observation.reviewedAtUtc);
  return {taskPacketSha256:x.taskPacketSha256,wire:privateP6StandaloneT6PreReviewEnvelope(verified)};
 });
}
