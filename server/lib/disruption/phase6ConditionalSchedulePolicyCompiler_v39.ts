/** Compile the prospective conditional receipt/request policy from existing
 * protected policies and public key pins. The owner activates only its
 * commitment; no policy copy, new key, native delegation edit or paid GO. */
import {sameP5ConditionalLaterReviewerScope} from "./phase5ExternalEd25519LaterShardReviewerVerify_v39";
import {createHash,createPublicKey} from "node:crypto";
import {readFileSync} from "node:fs";
import {parsePhase7ProtectedPrePolicy} from "./phase7ProtectedPreResolver_v39";
import {hashPhase7DurableCandidate as hash} from "./phase7DurableDerivedBundleCandidate_v39";
import {readP6ConditionalSchedulePolicy,type P6ConditionalSchedulePolicy,type P6ConditionalScheduleReceiptTrust} from "./phase6ConditionalScheduleReceipts_v39";
const H=/^[a-f0-9]{64}$/,C=/^[a-f0-9]{40}$/;
const hold=(s:string):never=>{throw Error("HOLD_P6_CONDITIONAL_POST_COMMISSION_"+s)};
const sha=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
const utc=(x:unknown)=>{if(typeof x!=="string"||!Number.isFinite(Date.parse(x))||new Date(x).toISOString()!==x)return hold("CLOCK");return Date.parse(x)};
export const P6_CONDITIONAL_POST_REVIEW_PATH="data-collection/phase5b/reviews/2026-11-28_CONDITIONAL_POST_TECHNICAL_SCOPE.json";
export const P6_CONDITIONAL_POST_PUBLIC_ENV=Object.freeze(["P6_CONDITIONAL_POST_RECEIPTS_APPROVED","P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256"] as const);
export const P6_CONDITIONAL_POST_COMPILER_ENV=Object.freeze(["P6_PHASE7_POST_PRESERVATION_POLICY_BASE64","P6_PHASE7_POST_PRESERVATION_POLICY_SHA256",
 "P6_NATIVE_POST_POLICY_BASE64","P6_NATIVE_POST_POLICY_SHA256","P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64",
 "P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64","P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256",
 "P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256","P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256",
 "P6_NONPAID_DAILY_POLICY_BASE64","P6_NONPAID_DAILY_POLICY_SHA256","P6_PHASE7_PRE_POLICY_BASE64","P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256",
 "V39_P5_APPROVED_CODE_SHA","V39_P5_POST_APPROVED_CODE_SHA","V39_P5_MANIFEST_SHA256","V39_P5_RIGHTS_SHA256"]);
function pinned(e:NodeJS.ProcessEnv,stem:string,max=35000){
 const raw=e[stem+"_BASE64"]??"",b=Buffer.from(raw,"base64"),expected=e[stem+"_SHA256"];
 const shared=stem==="P6_NONPAID_DAILY_POLICY";
 const invalid=()=>{throw Error(shared?"HOLD_P6_CONDITIONAL_SHARED_PRE_DAILY_POLICY":"HOLD_P6_CONDITIONAL_POST_COMMISSION_PROTECTED_BASE_POLICY");};
 if(b.length<100||b.length>max||raw.length>Math.ceil(max/3)*4||b.toString("base64")!==raw||!H.test(expected??"")||sha(b)!==expected)return invalid();
 let value;try{value=JSON.parse(b.toString("utf8"));}catch{return invalid();}
 if(!value||typeof value!=="object"||Array.isArray(value))return invalid();
 return {bytes:b,sha256:expected!,value};
}
function pem(e:NodeJS.ProcessEnv,stem:string){
 const raw=e[stem+"_PUBLIC_KEY_BASE64"]??"",b=Buffer.from(raw,"base64");
 const shared=stem==="P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY";
 const invalid=(reason:string)=>{throw Error(shared?"HOLD_P6_CONDITIONAL_SHARED_PRE_"+reason:"HOLD_P6_CONDITIONAL_POST_COMMISSION_"+reason);};
 if(!raw||raw.length>4096||b.toString("base64")!==raw)return invalid("PUBLIC_KEY");
 let k;try{k=createPublicKey(b);}catch{return invalid("PUBLIC_KEY");}
 if(k.asymmetricKeyType!=="ed25519"||sha(k.export({format:"der",type:"spki"}))!==e[stem+"_FINGERPRINT_SHA256"])return invalid("PUBLIC_KEY_PIN");
 return b.toString("utf8");
}
export function conditionalPostPolicyCommitment(policySha256:string){if(!H.test(policySha256))return hold("POLICY_HASH");return sha(JSON.stringify({schema:"v39.phase5b.conditional-post-policy-commitment.v1",policySha256}));}
export function compileP6ConditionalSchedulePolicy(e:NodeJS.ProcessEnv,reviewBytes=readFileSync(P6_CONDITIONAL_POST_REVIEW_PATH),allowStandaloneOnly=false){
 // Read shared PRE inputs before optional POST inputs. A malformed shared
 // policy or independent PRE authority remains a hard failure, not optional
 // missingness. Decode each exact input only once.
 const pre=parsePhase7ProtectedPrePolicy(e),daily=pinned(e,"P6_NONPAID_DAILY_POLICY"),
  prePublicKeyPem=pem(e,"P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY"),
  post=pinned(e,"P6_PHASE7_POST_PRESERVATION_POLICY"),native=pinned(e,"P6_NATIVE_POST_POLICY");
 const r=JSON.parse(reviewBytes.toString("utf8")),p=post.value,n=native.value,d=daily.value,delegation=d.conditionalLaterPermitReview,f=d.conditionalPreFeatureReview;
 if(reviewBytes.length<100||reviewBytes.length>8000||r.schema!=="v39.phase5b.conditional-post-prospective-technical-scope.v1"||r.ownerDelegatedTechnicalScopeReviewed!==true||
  r.manifestSha256!==e.V39_P5_MANIFEST_SHA256||r.rightsSha256!==e.V39_P5_RIGHTS_SHA256||r.firstRunDayIndex!==5||r.lastRunDayIndex!==31||
  r.endpoint!=="PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN"||r.primaryHorizon!=="T-6h"||r.assessment!=="FIRST_T_PLUS_2H"||r.prearmLeadSeconds!==900||r.dispatchLeadSeconds!==300||r.dispatchWindowSeconds!==240||
  ["originalProspectivePreReviewRequired","actualV0087CommitAndV0115GroupRequired","independentT24WitnessRequired","separateExistingPostOutcomeSignerRequired","selectedExactGroupOnly","existingV0083OutcomeReservationRequired","existingResearchExpiryRequired"].some(k=>r[k]!==true)||
  r.maximumApiUnitsPerRequest!==2||typeof r.automaticPostParentApproved!=="boolean"||
  (r.automaticPostParentApproved===true?!r.automaticPostParentScope:Object.hasOwn(r,"automaticPostParentScope"))||
  r.physicalGateOutApproved!==false||r.sourceMappingPersisted!==false)hold("REVIEWED_SCOPE");
 if(p.schema!=="v39.phase7.independent-post-settlement-policy.v1"||p.independentBoundedSettlementApproved!==true||p.unverifiedLabelDisposition!=="CENSOR_AFTER_REVIEWED_POST_OBSERVATION"||
  p.manifestSha256!==r.manifestSha256||p.rightsSha256!==r.rightsSha256||p.prePolicySha256!==e.P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256||
  p.contractSha256!==hash(pre.contract)||p.profileSha256!==hash(pre.profile)||p.nativePostPolicySha256!==native.sha256||
  ![p.sourceParityReviewSha256,p.reconstructionReviewSha256,p.associationReviewSha256].every(x=>typeof x==="string"&&H.test(x)))hold("EXISTING_POST_DERIVED_RIGHTS");
 if(n.schema!=="v39.phase6.native-post-physical-window-policy.v1"||n.independentPostRequestGeometryApproved!==true||n.delegatedPostPacketAndDayAppendApproved!==true||
  n.independentSourceContentsUseAndRESTReleaseAttested!==true||n.independentProviderContentRetentionApproved!==true||n.expectedApiUnitsPerGet!==2||
  !C.test(n.reviewedCodeSha??"")||n.reviewedCodeSha!==e.V39_P5_POST_APPROVED_CODE_SHA||n.reviewedCodeSha!==e.V39_P5_APPROVED_CODE_SHA||
  n.manifestSha256!==r.manifestSha256||n.rightsSha256!==r.rightsSha256||d.approvedCodeSha!==n.reviewedCodeSha||
  d.manifestSha256!==r.manifestSha256||d.rightsSha256!==r.rightsSha256||d.calendarSha256!==n.calendarSha256||d.releaseSha256!==n.releaseSha256)hold("EXISTING_RELEASE_BINDING");
 const witnessedT24CustodyApproved=d.nativeLaterReview?.t24Custody?.independentT24CustodyTrustApproved===true;
 if(d.schema!=="v39.phase6.delegated-daily-source-review-policy.v1"||d.delegatedDailyPacketProductionApproved!==true||
  f?.schema!=="v39.phase5.conditional-pre-feature-review-policy.v1"||f.approved!==true||f.rightsSha256!==r.rightsSha256||!H.test(f.protocolSha256??"")||!H.test(f.externalContentUseReviewSha256??"")||
  delegation?.schema!=="v39.phase5.conditional-later-permit-review-delegation.v1"||delegation.approved!==true||delegation.protocolSha256!==f.protocolSha256||delegation.externalContentUseReviewSha256!==f.externalContentUseReviewSha256||
  // A separately reviewed standalone PRE scope can coexist with the
  // unchanged witnessed-only pair. It never grants a standalone label.
  (delegation.standaloneNoT24ProtocolSha256!==null&&(
   !H.test(delegation.standaloneNoT24ProtocolSha256??"")||
   delegation.standaloneNoT24ProtocolSha256===delegation.protocolSha256||
   !sameP5ConditionalLaterReviewerScope(d.nativeLaterReview?.conditionalLaterDayAppendPolicy?.conditionalLaterPreScope,{
    protocolSha256:delegation.protocolSha256,externalContentUseReviewSha256:delegation.externalContentUseReviewSha256,
    independentlyApprovedStandaloneProtocolSha256:delegation.standaloneNoT24ProtocolSha256
   })))||delegation.reviewerFingerprintSha256!==e.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256||
  (!witnessedT24CustodyApproved&&!(allowStandaloneOnly&&H.test(delegation.standaloneNoT24ProtocolSha256??""))))hold("PROSPECTIVE_CONDITIONAL_PRE_POLICY");
 const fps=[e.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256,e.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256,e.P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256,n.queryReviewerFingerprintSha256,n.dayReviewerFingerprintSha256,n.postReviewerFingerprintSha256];
 if(fps.some(x=>typeof x!=="string"||!H.test(x))||new Set(fps).size!==6)hold("SIX_DISTINCT_REVIEWER_PINS");
 const postPublicKeyPem=pem(e,"P6_PHASE7_POST_OUTCOME_REVIEWER");
 const effectiveUtc=new Date(Math.max(utc(delegation.validFromUtc),utc(p.validFromUtc),utc(n.validFromUtc))).toISOString(),
 expiresUtc=new Date(Math.min(utc(delegation.validUntilUtc),utc(p.validUntilUtc),utc(n.validUntilUtc),utc(pre.contract.researchExpiryUtc))).toISOString();
 const policy:P6ConditionalSchedulePolicy={schema:"v39.phase6.conditional-schedule-production-policy.v1",reviewedCodeSha:n.reviewedCodeSha,
  pairPolicy:{schema:"v39.phase5.conditional-schedule-pair-policy.v1",manifestSha256:r.manifestSha256,protocolSha256:f.protocolSha256,rightsSha256:r.rightsSha256,effectiveUtc,expiresUtc,
   preSignerSpkiSha256:fps[1]!,postSignerSpkiSha256:fps[2]!,endpoint:"PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN",approvedSeparateTier:true,witnessedFrozenT24RetimeApproved:true},
  prePolicySha256:e.P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256!,postPolicySha256:post.sha256,contractSha256:p.contractSha256,profileSha256:p.profileSha256,
  sourceParityReviewSha256:p.sourceParityReviewSha256,reconstructionReviewSha256:p.reconstructionReviewSha256,associationReviewSha256:p.associationReviewSha256,
  conditionalEndpointReviewSha256:sha(reviewBytes),researchExpiryUtc:pre.contract.researchExpiryUtc,firstRunDayIndex:5,lastRunDayIndex:31,
  approvedDerivedConditionalTarget:true,physicalGateOutApproved:false,sourceMappingPersisted:false,
  requestPolicy:{schema:"v39.phase6.conditional-post-one-group-request-policy.v1",nativeDelegationSha256:native.sha256,prearmLeadSeconds:900,dispatchLeadSeconds:300,dispatchWindowSeconds:240,maximumGroupsPerRequest:1,existingV0083OutcomeReservationRequired:true,automaticPostParentApproved:r.automaticPostParentApproved,
   ...(r.automaticPostParentApproved?{automaticPostParentScope:structuredClone(r.automaticPostParentScope)}:{})}};
 // A standalone dispatch scope cannot be inferred from a witnessed-only
 // review. Its already independently reviewed standalone protocol must exist.
 if(policy.requestPolicy.automaticPostParentScope?.approvedTiers?.includes("STANDALONE_T6")&&
  !H.test(delegation.standaloneNoT24ProtocolSha256??""))hold("STANDALONE_AUTOMATIC_SCOPE");
 if(policy.requestPolicy.automaticPostParentScope?.approvedTiers?.includes("WITNESSED_CONDITIONAL")&&!witnessedT24CustodyApproved)
  hold("WITNESSED_AUTOMATIC_SCOPE");
 const policyBytes=Buffer.from(JSON.stringify(policy)),policySha256=sha(policyBytes),policyCommitmentSha256=conditionalPostPolicyCommitment(policySha256);
 readP6ConditionalSchedulePolicy(policyBytes,policySha256);
 const trust:P6ConditionalScheduleReceiptTrust={policyBytes,expectedPolicySha256:policySha256,prePublicKeyPem,postPublicKeyPem};
 return {policy,policyBytes,policySha256,policyCommitmentSha256,trust,prePolicy:pre,nativePolicy:n,dailyPolicy:d,
  preProofReviewerFingerprintSha256:fps[0]!,witnessedT24CustodyApproved};
}
export function deriveP6ConditionalPostEnvironment(e:NodeJS.ProcessEnv,allowStandaloneOnly=false){
 if(e.P6_CONDITIONAL_POST_RECEIPTS_APPROVED!=="1"){
  if(e.P6_CONDITIONAL_POST_POLICY_BASE64||e.P6_CONDITIONAL_POST_POLICY_SHA256)hold("UNREVIEWED_POLICY_INJECTION");
  return e;
 }
 const c=compileP6ConditionalSchedulePolicy(e,undefined,allowStandaloneOnly);
 if(c.policyCommitmentSha256!==e.P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256)hold("EXACT_ACTIVATION_COMMITMENT");
 if((e.P6_CONDITIONAL_POST_POLICY_BASE64&&e.P6_CONDITIONAL_POST_POLICY_BASE64!==c.policyBytes.toString("base64"))||
  (e.P6_CONDITIONAL_POST_POLICY_SHA256&&e.P6_CONDITIONAL_POST_POLICY_SHA256!==c.policySha256))hold("POLICY_INJECTION");
 return {...e,P6_CONDITIONAL_POST_POLICY_BASE64:c.policyBytes.toString("base64"),P6_CONDITIONAL_POST_POLICY_SHA256:c.policySha256};
}

/** Optional witnessed receipt configuration only, never base PRE admission.
 * Call after the original independently reviewed witnessed T6 permit exists.
 * No DB operation, signature, paid route or policy activation occurs here.
 * Explicit optional commissioning refusal yields no paired authority.
 * Unexpected errors and shared PRE-policy faults remain hard failures. */
export function prepareP6OptionalWitnessedPostEnvironment(e:NodeJS.ProcessEnv):
 {status:"READY";env:NodeJS.ProcessEnv}|{status:"UNAVAILABLE";reason:string}{
 if(e.P6_CONDITIONAL_POST_RECEIPTS_APPROVED!=="1")
  return {status:"UNAVAILABLE",reason:"OPTIONAL_RECEIPTS_DISABLED"};
 const optional=["P6_PHASE7_POST_PRESERVATION_POLICY_BASE64","P6_PHASE7_POST_PRESERVATION_POLICY_SHA256",
  "P6_NATIVE_POST_POLICY_BASE64","P6_NATIVE_POST_POLICY_SHA256","V39_P5_POST_APPROVED_CODE_SHA",
  "P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64","P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256"];
 if(optional.some(k=>!e[k]))return {status:"UNAVAILABLE",reason:"OPTIONAL_POST_CONFIGURATION_MISSING"};
 try{return {status:"READY",env:deriveP6ConditionalPostEnvironment(e)};}
 catch(err){
  const m=err instanceof Error?err.message:"";
  // These typed-prefix holds arise only in the pure optional compiler.
  // Never catch actual base permit, signer, source or database failures.
  if(/^HOLD_P6_CONDITIONAL_(?:POST_COMMISSION|RECEIPT)_[A-Z0-9_]+$/.test(m))
   return {status:"UNAVAILABLE",reason:m};
  throw err;
 }
}
