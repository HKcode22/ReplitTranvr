import {extendP6PairedConditionalDailyPolicy} from "../server/lib/disruption/phase6ConditionalStandaloneTransition_v39.mjs";
/** Deterministic protected policy derivation, intentionally dependency-free.
 * No DB, network, signing, secret mutation or activation.
 */
import {createHash} from "node:crypto";
const H=/^[a-f0-9]{64}$/;
const hash=b=>createHash("sha256").update(b).digest("hex");
const iso=s=>typeof s==="string"&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const hold=s=>{throw Error("HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_"+s)};
const exact=(o,fields)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).sort().join("|")===fields.slice().sort().join("|");
const parse=(b,d,max)=>{
 if(!Buffer.isBuffer(b)||b.length<100||b.length>max||typeof d!=="string"||!H.test(d)||hash(b)!==d)hold("BASE_BYTES");
 try{const x=JSON.parse(b.toString("utf8"));if(!x||Array.isArray(x)||typeof x!=="object")hold("BASE_JSON");return x;}catch{hold("BASE_JSON")}
};
/** The existing exact prospective review may explicitly pin the separate
 * standalone protocol. Null preserves historical paired-only policy bytes.
 * This validates shape only; it grants no signer, activation or paid GO. */
export function hasValidReviewedStandaloneScope(decision){
 const standalone=decision?.standaloneNoT24ProtocolSha256;
 const valid=standalone===null||(typeof standalone==="string"&&H.test(standalone)&&standalone!==decision.protocolSha256);
 const a=decision?.standaloneActivation;
 return valid&&(a===undefined||(standalone!==null&&exact(a,["firstRunDayIndex","effectiveUtc"])&&
  Number.isSafeInteger(a.firstRunDayIndex)&&a.firstRunDayIndex>decision.firstEligibleRunDayIndex&&a.firstRunDayIndex<=31&&
  iso(a.effectiveUtc)&&a.effectiveUtc>decision.effectiveUtc&&a.effectiveUtc<decision.validUntilUtc));
}
export function buildConditionalDailyBytes(p,decision,fp,baseDailySha){
 const v=p.nativeLaterReview,day=v.dayAppendPolicy;
 const scope={protocolSha256:decision.protocolSha256,externalContentUseReviewSha256:decision.externalContentUseReviewSha256};
 if(!hasValidReviewedStandaloneScope(decision))hold("STANDALONE_PROTOCOL_SCOPE");
 const standalone=decision.standaloneActivation?null:decision.standaloneNoT24ProtocolSha256;
 const laterScope=standalone===null?scope:{...scope,independentlyApprovedStandaloneProtocolSha256:standalone};
 const interval={validFromUtc:decision.effectiveUtc,validUntilUtc:decision.validUntilUtc};
 const delegation={approved:true,...scope,reviewerFingerprintSha256:fp,reportedScheduleSemanticsSha256:v.selectedTConfig.semanticsEvidenceSha256,...interval};
 const nextDaily={...p,conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,...scope,rightsSha256:p.rightsSha256},
  conditionalT24PermitReview:{schema:"v39.phase5.conditional-t24-permit-review-delegation.v1",...delegation},
  conditionalLaterPermitReview:{schema:"v39.phase5.conditional-later-permit-review-delegation.v1",...delegation,standaloneNoT24ProtocolSha256:standalone},
  nativeLaterReview:{...v,conditionalT24Scope:scope,conditionalLaterDayAppendPolicy:{...day,...interval,conditionalLaterPreScope:laterScope},
   nativeT24PolicyTransition:{schema:"v39.phase5b.native-t24-policy-transition.v1",previousDailyPolicySha256:baseDailySha,firstConditionalRunDayIndex:decision.firstEligibleRunDayIndex,conditionalEffectiveUtc:decision.effectiveUtc}}};
 return Buffer.from(JSON.stringify(decision.standaloneActivation?extendP6PairedConditionalDailyPolicy(nextDaily,decision.standaloneNoT24ProtocolSha256,decision.standaloneActivation):nextDaily));
}
export function buildConditionalSigningBytes(q,decision){
 return Buffer.from(JSON.stringify({...q,conditionalServicePolicy:{schema:"v39.phase5.conditional-source-signing-policy.v1",
  protocolSha256:decision.protocolSha256,effectiveUtc:decision.effectiveUtc,firstEligibleRunDayIndex:decision.firstEligibleRunDayIndex,reviewedConditionalServiceScope:true}}));
}
export function buildConditionalTransportBytes(r,b,s){
 return Buffer.from(JSON.stringify({...r,dailyPolicySha256:hash(b),signingPolicySha256:hash(s)}));
}
const kinds=["daily","signing","transport"];
const maximum={daily:35000,signing:20000,transport:8000};
export const policyCommit=(kind,side,digest)=>hash(JSON.stringify({schema:"v39.phase5b.conditional-derived-policy-commitment.v1",kind,side,digest}));
export function readReviewedRecipe({reviewBytes,recipe,expectedRecipeSha256}){
 if(!exact(recipe,["schema","reviewSha256","basePolicyCommitmentSha256","candidateCommitmentSha256","commitments"])||
  recipe.schema!=="v39.phase5b.conditional-derivation-recipe.v1"||
  ![recipe.reviewSha256,recipe.basePolicyCommitmentSha256,recipe.candidateCommitmentSha256,expectedRecipeSha256].every(v=>typeof v==="string"&&H.test(v))||
  hash(JSON.stringify(recipe))!==expectedRecipeSha256||!exact(recipe.commitments,kinds)||
  kinds.some(k=>!exact(recipe.commitments[k],["predecessor","successor"])||
    !Object.values(recipe.commitments[k]).every(v=>typeof v==="string"&&H.test(v))))
  hold("DERIVATION_RECIPE_PIN");
 const d=parse(reviewBytes,recipe.reviewSha256,16000);
 if(!exact(d,["schema","ownerDelegatedTechnicalScopeReviewed","protocolSha256","externalContentUseReviewSha256","manifestSha256","rightsSha256","basePolicyCommitmentSha256","firstEligibleRunDayIndex","effectiveUtc","validUntilUtc","standaloneNoT24ProtocolSha256",...(d?.standaloneActivation!==undefined?["standaloneActivation"]:[])])||
  d.schema!=="v39.phase5b.prospective-conditional-commissioning-commitment-review.v1"||
  d.ownerDelegatedTechnicalScopeReviewed!==true||!hasValidReviewedStandaloneScope(d)||
  d.basePolicyCommitmentSha256!==recipe.basePolicyCommitmentSha256||
  ![d.protocolSha256,d.externalContentUseReviewSha256,d.manifestSha256,d.rightsSha256].every(v=>typeof v==="string"&&H.test(v))||
  !Number.isSafeInteger(d.firstEligibleRunDayIndex)||d.firstEligibleRunDayIndex<5||d.firstEligibleRunDayIndex>31||
  !iso(d.effectiveUtc)||!iso(d.validUntilUtc)||d.effectiveUtc>=d.validUntilUtc)
  hold("DERIVATION_REVIEW");
 return d;
}
/** Existing active paired decision is the immutable scientific predecessor.
 * The successor may add only a distinct standalone digest and future-day scope. */
export function assertP6StandaloneSuccessorDecision(prior,next){
 const {standaloneActivation:activation,standaloneNoT24ProtocolSha256:digest,...rest}=next??{};
 if(!prior||prior.standaloneNoT24ProtocolSha256!==null||prior.standaloneActivation!==undefined||
  !activation||!hasValidReviewedStandaloneScope(next)||!H.test(digest??"")||
  !exact(prior,[...Object.keys(rest),"standaloneNoT24ProtocolSha256"])||
  Object.keys(rest).some(k=>rest[k]!==prior[k]))hold("STANDALONE_SUCCESSOR_SCOPE");
 return activation;
}
export function deriveP6ConditionalPolicyFromReviewedRecipe(input){
 if(!kinds.includes(input?.kind))hold("DERIVATION_RECIPE_PIN");
 return deriveWithReviewedRecipe(input,readReviewedRecipe(input));
}
// The full runtime already authenticates this exact recipe and decision.
// Reuse within the same synchronous invocation only; no exported bypass.
function deriveWithReviewedRecipe({kind,baseBytes,expectedBaseSha256,recipe,laneFingerprintSha256,derivedDailyBytes,derivedSigningBytes},d){
 const p=parse(baseBytes,expectedBaseSha256,maximum[kind]);
 if(policyCommit(kind,"predecessor",expectedBaseSha256)!==recipe.commitments[kind].predecessor)
  hold("DERIVATION_PREDECESSOR");
 let out;
 if(kind==="daily"){
  if(typeof laneFingerprintSha256!=="string"||!H.test(laneFingerprintSha256)||derivedDailyBytes!==undefined||derivedSigningBytes!==undefined||
   p.manifestSha256!==d.manifestSha256||p.rightsSha256!==d.rightsSha256||!p.nativeLaterReview?.selectedTConfig||!p.nativeLaterReview?.dayAppendPolicy)
   hold("DERIVATION_DAILY_SCOPE");
  out=buildConditionalDailyBytes(p,d,laneFingerprintSha256,expectedBaseSha256);
 }else if(kind==="signing"){
  if(laneFingerprintSha256!==undefined||derivedDailyBytes!==undefined||derivedSigningBytes!==undefined||
   p.manifestSha256!==d.manifestSha256||p.rightsSha256!==d.rightsSha256)
   hold("DERIVATION_SIGNING_SCOPE");
  out=buildConditionalSigningBytes(p,d);
 }else{
  if(laneFingerprintSha256!==undefined||![derivedDailyBytes,derivedSigningBytes].every(Buffer.isBuffer)||
   policyCommit("daily","successor",hash(derivedDailyBytes))!==recipe.commitments.daily.successor||
   policyCommit("signing","successor",hash(derivedSigningBytes))!==recipe.commitments.signing.successor||
   policyCommit("daily","predecessor",p.dailyPolicySha256)!==recipe.commitments.daily.predecessor||
   policyCommit("signing","predecessor",p.signingPolicySha256)!==recipe.commitments.signing.predecessor)
   hold("DERIVATION_TRANSPORT_SCOPE");
  out=buildConditionalTransportBytes(p,derivedDailyBytes,derivedSigningBytes);
 }
 if(out.length>maximum[kind]||policyCommit(kind,"successor",hash(out))!==recipe.commitments[kind].successor)
  hold("DERIVATION_SUCCESSOR");
 return out;
}

const ENV_KEYS=["P6_PHASE5B_STANDALONE_PREVIEW_ACTIVE_APPROVAL_BASE64","P6_PHASE5B_DERIVATION_APPROVAL_BASE64","P6_PHASE5B_DERIVATION_STAGED_APPROVAL_BASE64","P6_PHASE5B_DERIVATION_LEGACY_SELECTOR","P6_PHASE5B_DERIVATION_LANE_FINGERPRINT_SHA256","P6_PHASE5B_DERIVATION_EXECUTABLE_SHA"];
const FULL="scripts/v39_phase6_nonpaid_source_day_github_runtime_v39.mjs";
const SOURCE="scripts/v39_phase6_private_source_one_original_child_github_v39.mjs";
const REPO="HKcode22/ReplitTranvr",C=/^[a-f0-9]{40}$/;
const CUSTODY="VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER";
const STAGED="VERIFY_STAGED_CONDITIONAL_SUCCESSOR",ACTIVE="VERIFY_ACTIVE_CONDITIONAL_SUCCESSOR";
const decode=(x,max)=>{
 if(typeof x!=="string"||x.length<8||x.length>Math.ceil(max/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(x))hold("DERIVATION_APPROVAL_BYTES");
 const b=Buffer.from(x,"base64");
 if(b.length>max||b.toString("base64")!==x)hold("DERIVATION_APPROVAL_BYTES");return b;
};
const stems={daily:"DAILY_POLICY",signing:"SIGNING_POLICY",transport:"TRANSPORT_TRUST"};
export function readP6ConditionalDerivationApproval(encoded){
 const a=JSON.parse(decode(encoded,24000).toString("utf8"));
 if(!exact(a,["schema","reviewBase64","recipe","recipeSha256"])||a.schema!=="v39.phase5b.conditional-derivation-approval.v1")
  hold("DERIVATION_APPROVAL_SHAPE");
 const reviewBytes=decode(a.reviewBase64,16000),args={reviewBytes,recipe:a.recipe,expectedRecipeSha256:a.recipeSha256};
 return {approval:a,args,decision:readReviewedRecipe(args)};
}
export function deriveP6ConditionalRuntimeEnvironment(env,target){
 const active=env.P6_PHASE5B_DERIVATION_APPROVAL_BASE64||"",staged=env.P6_PHASE5B_DERIVATION_STAGED_APPROVAL_BASE64||"";
 const out={...env};for(const k of [...ENV_KEYS,"P6_PHASE5B_DERIVATION_READBACK_MODE"])delete out[k];
 const custody=target===FULL&&env.P6_NONPAID_SOURCE_CONFIRM===CUSTODY;
 const legacy=Boolean(env.P6_PHASE5B_DERIVATION_LEGACY_SELECTOR||env.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256);
 // Operational legacy selection is retired, not a native fallback.
 // Explicit historical read-only custody retains its existing admission.
 if(target===FULL&&env.GITHUB_EVENT_NAME==="schedule"&&env.P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA&&(!active||staged))
  hold("DERIVATION_HOSTED_DAY8_ACTIVE_RECIPE_REQUIRED");
 if(!active&&!staged){
  if(legacy&&!custody)hold("DERIVATION_RUNTIME_SCOPE");
  return {env:out,maskValues:[],derived:false};
 }
 const activePreview=Boolean(active&&!staged&&custody&&(!env.P6_PHASE5B_CONDITIONAL_INSTALL_ACTION||env.P6_PHASE5B_CONDITIONAL_INSTALL_ACTION==="PREVIEW")&&env.P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64);
 // A current custody inspection may authenticate the existing active recipe
 // without repeating the historical commissioning input or staging a successor.
 // Empty input is inspection only; partial or conflicting input remains a hold.
 const activeCustodyOnly=Boolean(active&&!staged&&custody&&
  (!env.P6_PHASE5B_CONDITIONAL_INSTALL_ACTION||env.P6_PHASE5B_CONDITIONAL_INSTALL_ACTION==="PREVIEW")&&
  !env.P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64&&!env.P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256&&
  !env.P6_PHASE5B_CONDITIONAL_EXPECTED_CANDIDATE_SHA256&&!env.P6_PHASE5B_CONDITIONAL_REVIEW_PROTOCOL_SHA256);
 const successorStage=Boolean(active&&staged&&custody&&env.P6_PHASE5B_CONDITIONAL_INSTALL_ACTION===STAGED);
 const selectedActive=Boolean(active&&!staged);
 if(active&&staged&&!successorStage||legacy||
    env.GITHUB_ACTIONS!=="true"||env.GITHUB_REPOSITORY!==REPO||env.GITHUB_REF!=="refs/heads/main"||
    env.GITHUB_RUN_ATTEMPT!=="1"||!C.test(env.GITHUB_SHA??"")||env.GITHUB_SHA!==env.P6_PHASE5B_DERIVATION_EXECUTABLE_SHA)
  hold("DERIVATION_RUNTIME_SCOPE");
 if(staged&&(!custody||env.P6_PHASE5B_CONDITIONAL_INSTALL_ACTION!==STAGED)||
    active&&custody&&env.P6_PHASE5B_CONDITIONAL_INSTALL_ACTION!==ACTIVE&&!activePreview&&!activeCustodyOnly&&!successorStage||
    custody&&(env.GITHUB_EVENT_NAME!=="workflow_dispatch"||env.GITHUB_ACTOR!=="HKcode22")||
    env.P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN)
  hold("DERIVATION_RUNTIME_ACTION");
 const {approval:a,args,decision:d}=readP6ConditionalDerivationApproval(staged||active);
 if(activePreview){
  const proposed=parse(decode(env.P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64,16000),env.P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256,16000);
  assertP6StandaloneSuccessorDecision(d,proposed);
  out.P6_PHASE5B_STANDALONE_PREVIEW_ACTIVE_APPROVAL_BASE64=active;
 }
 if(successorStage){
  const {approval:prior,decision:priorDecision}=readP6ConditionalDerivationApproval(active);
  assertP6StandaloneSuccessorDecision(priorDecision,d);
  if(kinds.some(k=>prior.recipe.commitments[k].predecessor!==a.recipe.commitments[k].predecessor)||
   prior.recipe.commitments.signing.successor!==a.recipe.commitments.signing.successor)hold("STANDALONE_SUCCESSOR_PREDECESSOR");
 }
 if(custody&&!activePreview&&!activeCustodyOnly&&(env.P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64!==a.reviewBase64||
    env.P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256!==a.recipe?.reviewSha256||
    env.P6_PHASE5B_CONDITIONAL_EXPECTED_CANDIDATE_SHA256!==a.recipe?.candidateCommitmentSha256||
    env.P6_PHASE5B_CONDITIONAL_REVIEW_PROTOCOL_SHA256!==d.protocolSha256))
  hold("DERIVATION_READBACK_REVIEW_DRIFT");
 if(env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256&&env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256!==d.protocolSha256)
  hold("DERIVATION_PROTOCOL_DRIFT");
 if(target===SOURCE){
  // The existing paid child needs only the public protocol pin. Its earlier
  // independent PRE steps validate the derived policies in their own scopes;
  // never give the provider process those policies or signing/write roles.
  // Original signed-query, rights, clock, budget and one-GET admission remain
  // mandatory in that child. This projection grants no paid authorization.
  const forbidden=["DATABASE_URL","V39_DATABASE_RUNTIME_URL","P5_V39_PRE_DATABASE_URL","P5_V39_PREPARE_DATABASE_URL","P5_V39_T24_WITNESS_DATABASE_URL",
   "P5_V39_OTHER_REST_RESERVE_DATABASE_URL","P5_V39_OTHER_REST_REVIEW_DATABASE_URL","P6_PRIVATE_PUBLISHER_DATABASE_URL","P6_PHASE7_POST_BUNDLE_WRITER_DATABASE_URL"];
  if(env.GITHUB_EVENT_NAME!=="workflow_dispatch"||env.P6_PRIVATE_SOURCE_TRANSPORT_INPUT!=="stored"||
     env.P6_PRIVATE_SOURCE_CHILD_RUNTIME_ENTRYPOINT!=="1"||env.V39_P5_CHILD_CONFIRM!=="ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET"||
     d.manifestSha256!==env.V39_P5_MANIFEST_SHA256||d.rightsSha256!==env.V39_P5_RIGHTS_SHA256||forbidden.some(k=>env[k])||
     Object.keys(env).some(k=>env[k]&&(k.startsWith("P6_NONPAID_")||/(?:_PRIVATE_KEY_BASE64|_REVIEWER_KEY_BASE64)$/.test(k))))
   hold("DERIVATION_SOURCE_SCOPE");
  out.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256=d.protocolSha256;
  return {env:out,maskValues:[],derived:true};
 }
 const base={},next={},digests={},maskValues=[];
 for(const k of target===FULL?kinds:["daily"]){
  const prefix="P6_NONPAID_"+stems[k],b=decode(env[prefix+"_BASE64"],maximum[k]),expectedBaseSha256=env[prefix+"_SHA256"];
  // deriveWithReviewedRecipe verifies the bytes against this digest.
  base[k]=expectedBaseSha256;
  next[k]=deriveWithReviewedRecipe({...args,kind:k,baseBytes:b,expectedBaseSha256,
   ...(k==="daily"?{laneFingerprintSha256:env.P6_PHASE5B_DERIVATION_LANE_FINGERPRINT_SHA256}:{}),
   ...(k==="transport"?{derivedDailyBytes:next.daily,derivedSigningBytes:next.signing}:{})},d);
  const b64=next[k].toString("base64"),digest=hash(next[k]);
  digests[k]=digest;out[prefix+"_BASE64"]=b64;out[prefix+"_SHA256"]=digest;maskValues.push(b64,digest);
 }
 if(custody)out.P6_PHASE5B_DERIVATION_READBACK_MODE=activeCustodyOnly?"ACTIVE_RECIPE_CUSTODY_ONLY":selectedActive?"ACTIVE_RECIPE":"INACTIVE_RECIPE";
 if(target===FULL){
  const composite=(side,digests)=>hash(JSON.stringify({schema:"v39.phase5b.custody-"+side+"-commitment.v1",...digests}));
  if(composite("base",base)!==a.recipe.basePolicyCommitmentSha256||
     composite("candidate",digests)!==a.recipe.candidateCommitmentSha256)
   hold("DERIVATION_COMPOSITE_DRIFT");
  if(selectedActive)out.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256=d.protocolSha256;
 }
 if(Object.hasOwn(out,"P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256")||target===FULL)out.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256=d.protocolSha256;
 if(Object.hasOwn(out,"P6_CONDITIONAL_LATER_METADATA_READ_ENABLED")||custody)out.P6_CONDITIONAL_LATER_METADATA_READ_ENABLED="1";
 return {env:out,maskValues,derived:true};
}
