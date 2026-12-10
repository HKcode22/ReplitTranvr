import {readP6StandaloneActivation} from "../server/lib/disruption/phase6ConditionalStandaloneTransition_v39.mjs";
/** Read-only custody verification of exact reviewed policy commitments.
 * New policy preparation uses the existing tokenless derivation recipe.
 * Historical policy readback remains available; this module cannot write
 * GitHub secrets, activate a policy, sign, publish or call a provider.
 */
import {createHash} from "node:crypto";
import {deriveP6NativeT24PolicyTransition,deriveP6ConditionalT24Scope} from "../server/lib/disruption/phase6PrivateT24RegistryTransport_v39.mjs";
import {admitP6ConditionalT24Reviewer,admitP6ConditionalLaterReviewer} from "./v39_phase6_stored_source_postcommit_native_later_v39.mjs";
import {hasValidReviewedStandaloneScope} from "./v39_phase5b_conditional_policy_derivation_v39.mjs";
import {encodeP6PublicPolicyCommitment} from "./v39_phase5b_conditional_review_metadata_v39.mjs";
const H=/^[a-f0-9]{64}$/,C=/^[a-f0-9]{40}$/;
const hash=b=>createHash("sha256").update(b).digest("hex");
const hold=s=>{throw Error("HOLD_P6_CONDITIONAL_INSTALL_"+s)};
const REPO="HKcode22/ReplitTranvr";
export const P6_CONDITIONAL_INSTALL_ACTIONS=Object.freeze({
 PREVIEW:"PREVIEW",
 VERIFY_STAGED:"VERIFY_STAGED_CONDITIONAL_SUCCESSOR",VERIFY_ACTIVE:"VERIFY_ACTIVE_CONDITIONAL_SUCCESSOR"});
const stems=Object.freeze({daily:"DAILY_POLICY",signing:"SIGNING_POLICY",transport:"TRANSPORT_TRUST"});

export function p6ConditionalCommitment(kind,digests){
 if(!["base","candidate"].includes(kind)||!Object.keys(stems).every(k=>H.test(digests?.[k]??"")))hold("COMMITMENT_SHAPE");
 return hash(JSON.stringify({schema:"v39.phase5b.custody-"+kind+"-commitment.v1",daily:digests.daily,signing:digests.signing,transport:digests.transport}));
}
export function admitP6ConditionalInstallAction(env,mode){
 const a=env.P6_PHASE5B_CONDITIONAL_INSTALL_ACTION||P6_CONDITIONAL_INSTALL_ACTIONS.PREVIEW;
 const token=env.P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN??"",expected=env.P6_PHASE5B_CONDITIONAL_EXPECTED_CANDIDATE_SHA256??"",protocol=env.P6_PHASE5B_CONDITIONAL_REVIEW_PROTOCOL_SHA256??"";
 if(!Object.values(P6_CONDITIONAL_INSTALL_ACTIONS).includes(a))hold("ACTION");
 if(a===P6_CONDITIONAL_INSTALL_ACTIONS.PREVIEW){
  if(token||expected||protocol)hold("PREVIEW_SCOPE");return a;
 }
 if(mode!=="conditional_custody"||env.GITHUB_REPOSITORY!==REPO||env.GITHUB_REF!=="refs/heads/main"||
  env.GITHUB_EVENT_NAME!=="workflow_dispatch"||env.GITHUB_ACTOR!=="HKcode22"||env.GITHUB_RUN_ATTEMPT!=="1"||
  !C.test(env.GITHUB_SHA??"")||env.GITHUB_SHA!==env.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA||
  !H.test(expected)||!H.test(protocol)||!H.test(env.P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256??"")||
  !env.P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64)hold("EXACT_OWNER_PROTECTED_SCOPE");
 const active=env.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256??"";
 if(a===P6_CONDITIONAL_INSTALL_ACTIONS.VERIFY_ACTIVE?active!==protocol:Boolean(active))hold("ACTIVE_SELECTOR_DRIFT");
 if(token)hold("READBACK_WRITE_CAPABILITY_FORBIDDEN");
 return a;
}
/** Readback uses actual restricted custody, authenticated policy bytes and
 * the already reviewed exact preview commitment. It never stages or writes.
 */
export function verifyP6ConditionalSuccessorReadback({ctx,receipt,review,env}){
 const a=admitP6ConditionalInstallAction(env,"conditional_custody"),active=a===P6_CONDITIONAL_INSTALL_ACTIONS.VERIFY_ACTIVE;
 if(!active&&a!==P6_CONDITIONAL_INSTALL_ACTIONS.VERIFY_STAGED)hold("READBACK_ACTION");
 const protocol=env.P6_PHASE5B_CONDITIONAL_REVIEW_PROTOCOL_SHA256,expected=env.P6_PHASE5B_CONDITIONAL_EXPECTED_CANDIDATE_SHA256;
 const actual=p6ConditionalCommitment("candidate",{daily:env.P6_NONPAID_DAILY_POLICY_SHA256,signing:env.P6_NONPAID_SIGNING_POLICY_SHA256,transport:env.P6_NONPAID_TRANSPORT_TRUST_SHA256});
 const base=p6ConditionalCommitment("base",{daily:env.P6_PHASE5B_BASE_DAILY_SHA256,signing:env.P6_PHASE5B_BASE_SIGNING_SHA256,transport:env.P6_PHASE5B_BASE_TRANSPORT_SHA256});
 const p=ctx.p,q=ctx.q,v=p.nativeLaterReview,tr=deriveP6NativeT24PolicyTransition(p),scope=deriveP6ConditionalT24Scope(p);
 if(receipt.status!=="P6_ACTUAL_PROTECTED_CONDITIONAL_POLICY_CUSTODY_READONLY"||
  !["exactThreePolicyDigestsValidated","exact31PlanPinsValidated","canonicalNativePredecessorBytes","nativePolicyPresent","baseIntervalCoversRemainingStudy","publicActorsVerified","conditionalProtocolVarMatchesPolicy","conditionalMetadataEnabled"].every(k=>receipt[k]===true)||
  receipt.conditionalPolicyFieldState!=="ALL_FIELDS_PRESENT_NOT_COMMISSIONED_PROOF"||
  receipt.signingOrPublishingCapabilityPresent!==false||receipt.actualConditionalPreCommitVerified!==false||
  !["providerCalls","databaseWrites","githubWrites","signaturesIssued"].every(k=>receipt[k]===0)||
  actual!==expected||base!==review?.basePolicyCommitmentSha256||
  review.schema!=="v39.phase5b.prospective-conditional-commissioning-commitment-review.v1"||
  review.ownerDelegatedTechnicalScopeReviewed!==true||!hasValidReviewedStandaloneScope(review)||
  review.manifestSha256!==ctx.trust.manifestSha256||review.rightsSha256!==ctx.trust.rightsSha256||
  (review.standaloneActivation?.firstRunDayIndex??review.firstEligibleRunDayIndex)!==receipt.prospective.runDayIndex||review.protocolSha256!==protocol||
  !tr||tr.previousDailyPolicySha256!==env.P6_PHASE5B_BASE_DAILY_SHA256||
  tr.firstConditionalRunDayIndex!==review.firstEligibleRunDayIndex||tr.conditionalEffectiveUtc!==review.effectiveUtc||
  !scope||scope.protocolSha256!==protocol||scope.externalContentUseReviewSha256!==review.externalContentUseReviewSha256||
  p.conditionalLaterPermitReview?.standaloneNoT24ProtocolSha256!==review.standaloneNoT24ProtocolSha256||
  (review.standaloneActivation?(!readP6StandaloneActivation(p)||p.conditionalLaterPermitReview.standaloneActivation.firstRunDayIndex!==review.standaloneActivation.firstRunDayIndex||p.conditionalLaterPermitReview.standaloneActivation.effectiveUtc!==review.standaloneActivation.effectiveUtc):readP6StandaloneActivation(p)!==undefined)||
  q.conditionalServicePolicy?.firstEligibleRunDayIndex!==review.firstEligibleRunDayIndex||
  q.conditionalServicePolicy?.effectiveUtc!==review.effectiveUtc||
  [p.conditionalT24PermitReview,p.conditionalLaterPermitReview,v.conditionalLaterDayAppendPolicy].some(x=>x?.validFromUtc!==review.effectiveUtc||x?.validUntilUtc!==review.validUntilUtc)||
  !admitP6ConditionalT24Reviewer(env,p,ctx.trust)||!admitP6ConditionalLaterReviewer(env,p,ctx.trust))hold("READBACK_COMMITMENT_OR_SCOPE_DRIFT");
 return Object.freeze({...receipt,status:active?"P6_ACTUAL_ACTIVE_CONDITIONAL_POLICY_READBACK_NO_PROVIDER":"P6_ACTUAL_STAGED_CONDITIONAL_POLICY_READBACK_INACTIVE",
  basePolicyCommitmentSha256:base,basePolicyPublicCommitmentLetters:encodeP6PublicPolicyCommitment(base),
  reviewSha256:env.P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256,candidateCommitmentSha256:actual,candidatePublicCommitmentLetters:encodeP6PublicPolicyCommitment(actual),
  actualConditionalPolicyStagedVerified:true,actualConditionalPolicyInstalledVerified:active,
  actualConditionalPreCommitVerified:false,activeSelectorChanged:false});
}
