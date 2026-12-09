import {readP6StandaloneActivation} from "./phase6ConditionalStandaloneTransition_v39.mjs";
import {p6ReviewedPolicyMatchesRuntime} from "./phase6ReviewedRuntimeCode_v39.mjs";
import {createHash} from "node:crypto";
import {isP6IndependentNonpaidPreExecutionApproved} from "./phase6IndependentNonpaidPreEnrollment_v39.mjs";
import type {P5ConditionalQueueScope} from "./phase5ConditionalPreQueuePacket_v39";
/**
 * Phase5 C+D: one explicit future GitHub-main PRE release gate.
 * This module AUTHORIZES NO paid provider requests, queue enrollment,
 * Phase5 scientific freeze or Phase6 paid GO by itself.
 * In live use, release secrets and reviewed code SHA must be established
 * separately by the owner/independent reviewer. Default is STOP.
 */
import {assertP6CurrentPrivatePreMode,readP6ScopedCurrentPrivateRosterDigest} from "./phase6CurrentPrivatePreScope_v39.mjs";
import {isP6CurrentT24Trigger} from "./phase6LaterCalendarDueDays_v39.mjs";
import {readP6StableSourceTrust} from "./phase6StoredSourceRuntimeTrust_v39.mjs";
import {readP5CdProspectivePreTimingPolicyV1,
 type P5CdProspectivePreTimingPolicyV1,
 type P5CdProspectivePreTimingReviewWireV1} from "./phase5CdDurableQueueClient_v39";
const SHA=/^[a-f0-9]{40}$/;
const SHA256=/^[a-f0-9]{64}$/;
const HOLDER="ONE_SIGNED_SOURCE_BOUND_CD_PRE_NO_PROVIDER";
function hold(reason:string):never{
 throw Error("REFUSED_P5_CD_GITHUB_PRE_"+reason);
}
/** Stable separate approval, never derive this from a flight packet.
 * Empty/disabled is the original witnessed-only default. */
export function readP5CdStandaloneLaterProtocol(env:NodeJS.ProcessEnv):string|undefined{
 const enabled=env.P5_CD_GH_STANDALONE_LATER_APPROVED??"";
 const digest=env.P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256??"";
 if(enabled===""||enabled==="0"){
  if(digest)hold("STANDALONE_PROTOCOL_PRESENT_WITHOUT_APPROVAL");
  return undefined;
 }
 if(enabled!=="1"||!SHA256.test(digest))
  hold("INVALID_SEPARATE_STANDALONE_LATER_APPROVAL");
 return digest;
}
/** Derive the separate conditional scope from the existing protected daily
 * review and prospective SOURCE marker. Never from the packet or a bare
 * marker alone. Absent scope preserves native-only admission. */
export function readP5CdConditionalPreScope(env:NodeJS.ProcessEnv):P5ConditionalQueueScope|undefined{
 const marker=env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256,raw=env.P6_NONPAID_DAILY_POLICY_BASE64,digest=env.P6_NONPAID_DAILY_POLICY_SHA256;
 if(!marker||!raw||!digest)return undefined;
 if(!SHA256.test(marker)||raw.length>46668||!SHA256.test(digest))hold("INVALID_CONDITIONAL_POLICY_PIN");
 const bytes=Buffer.from(raw,"base64");
 if(bytes.toString("base64")!==raw||createHash("sha256").update(bytes).digest("hex")!==digest)hold("INVALID_CONDITIONAL_POLICY_PIN");
 let p:any;try{p=JSON.parse(bytes.toString("utf8"));}catch{return hold("INVALID_CONDITIONAL_POLICY_PIN");}
 const f=p?.conditionalPreFeatureReview;if(f===undefined)return undefined;
 if(p.schema!=="v39.phase6.delegated-daily-source-review-policy.v1"||p.delegatedDailyPacketProductionApproved!==true||
  p.approvedCodeSha!==env.P5_CD_GH_PRE_APPROVED_CODE_SHA||p.manifestSha256!==env.V39_P5_MANIFEST_SHA256||
  p.rightsSha256!==env.V39_P5_RIGHTS_SHA256||p.releaseSha256!==env.V39_P5_RELEASE_SHA256||
  f?.schema!=="v39.phase5.conditional-pre-feature-review-policy.v1"||f.approved!==true||f.rightsSha256!==p.rightsSha256||
  f.protocolSha256!==marker||!SHA256.test(f.externalContentUseReviewSha256??"")||
  Object.keys(f).sort().join("|")!==["approved","externalContentUseReviewSha256","protocolSha256","rightsSha256","schema"].sort().join("|"))
  hold("INVALID_CONDITIONAL_POLICY_PIN");
 const core={protocolSha256:marker,externalContentUseReviewSha256:f.externalContentUseReviewSha256};
 const d=p.conditionalLaterPermitReview;
 if(d===undefined)return Object.freeze(core);
 // Paired-only conditional policy cannot borrow a native fallback pin.
 if(d.standaloneNoT24ProtocolSha256===null)return Object.freeze({...core,standaloneApproval:null});
 const s=p.nativeLaterReview?.conditionalLaterDayAppendPolicy?.conditionalLaterPreScope,tr=p.nativeLaterReview?.nativeT24PolicyTransition;
 const a=readP6StandaloneActivation(p);
 const iso=(v:unknown):v is string=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
 const firstRunDayIndex=a?.firstRunDayIndex??tr?.firstConditionalRunDayIndex,effectiveUtc=a?.effectiveUtc??d.validFromUtc;
 if(d.schema!=="v39.phase5.conditional-later-permit-review-delegation.v1"||d.approved!==true||
  d.protocolSha256!==marker||d.externalContentUseReviewSha256!==core.externalContentUseReviewSha256||
  !SHA256.test(d.standaloneNoT24ProtocolSha256??"")||d.standaloneNoT24ProtocolSha256===marker||
  s?.protocolSha256!==marker||s?.externalContentUseReviewSha256!==core.externalContentUseReviewSha256||
  s?.independentlyApprovedStandaloneProtocolSha256!==d.standaloneNoT24ProtocolSha256||
  !Number.isSafeInteger(firstRunDayIndex)||firstRunDayIndex<1||firstRunDayIndex>31||
  !iso(d.validFromUtc)||!iso(effectiveUtc)||!iso(d.validUntilUtc)||effectiveUtc<d.validFromUtc||effectiveUtc>=d.validUntilUtc)
  hold("INVALID_CONDITIONAL_STANDALONE_POLICY_PIN");
 return Object.freeze({...core,standaloneApproval:Object.freeze({protocolSha256:d.standaloneNoT24ProtocolSha256,
  firstRunDayIndex,effectiveUtc,validUntilUtc:d.validUntilUtc})});
}
export interface P5CdGithubPreRelease{
 schema:"v39.phase5.cd-gh-pre-explicit-release.v1";
 releaseMode:"PHASE5_CANARY"|"PHASE6_APPROVED";
 approvedCodeSha:string;
 rosterSha256:string;
 independentlyApprovedStandaloneProtocolSha256?:string;
 prospectiveTimingPolicy?:P5CdProspectivePreTimingPolicyV1;
 conditionalPreScope?:P5ConditionalQueueScope;
 rightsSha256:string;
 manifestSha256:string;
 stop:false;
 providerCalls:0;
 scientificFreezeEstablishedByThisFunction:false;
}
/** Optional S024 profile. Absence preserves the legacy signed-study timing.
 * A partial, unsigned, or altered profile is a hard HOLD, never a fallback. */
type P5CdTimingMemo={inputs?:readonly string[];policy?:P5CdProspectivePreTimingPolicyV1};
function readP5CdProspectiveTimingPolicy(env:NodeJS.ProcessEnv,manifestSha256:string,memo?:P5CdTimingMemo){
 const enabled=env.P5_CD_GH_PROSPECTIVE_PRE_TIMING_ENABLED??"";
 const names=["P5_CD_GH_PROSPECTIVE_PRE_TIMING_POLICY_BASE64",
  "P5_CD_GH_PROSPECTIVE_PRE_TIMING_POLICY_SHA256",
  "P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEW_BASE64",
  "P5_CD_GH_PROSPECTIVE_PRE_TIMING_PROTOCOL_SHA256",
  "P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEWER_PUBLIC_KEY_BASE64",
  "P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEWER_FINGERPRINT_SHA256"] as const;
 const values=names.map(k=>env[k]??"");
 if(enabled===""||enabled==="0"){
  if(values.some(Boolean))hold("PROSPECTIVE_TIMING_PROFILE_PRESENT_WITHOUT_EXPLICIT_ENABLE");
  if(memo){memo.inputs=undefined;memo.policy=undefined;}
  return undefined;
 }
 if(enabled!=="1"||values.some(v=>!v))hold("INCOMPLETE_PROSPECTIVE_TIMING_PROFILE");
 // A memo belongs to ONE bounded waiter, not a process-global cache.
 // Compare every exact input before reusing the immutable verified object.
 // Changed bytes, manifest, key or signature must authenticate again.
 const inputs=[manifestSha256,...values];
 if(memo?.policy&&memo.inputs?.length===inputs.length&&memo.inputs.every((v,i)=>v===inputs[i]))
  return memo.policy;
 const [policyRaw,policySha,reviewRaw,protocolSha,keyRaw,fingerprint]=values;
 const decode=(raw:string,max:number)=>{
  if(raw.length>max*2)hold("PROSPECTIVE_TIMING_INPUT_BOUND");
  const b=Buffer.from(raw,"base64");
  if(!b.length||b.length>max||b.toString("base64")!==raw)hold("PROSPECTIVE_TIMING_INPUT_ENCODING");
  return b;
 };
 const policyBytes=decode(policyRaw!,2048),reviewBytes=decode(reviewRaw!,4096),keyBytes=decode(keyRaw!,4096);
 let review:P5CdProspectivePreTimingReviewWireV1;
 try{review=JSON.parse(reviewBytes.toString("utf8"));}catch{return hold("PROSPECTIVE_TIMING_REVIEW_JSON");}
 const policy=readP5CdProspectivePreTimingPolicyV1(policyBytes,policySha!,manifestSha256,
  protocolSha!,review,keyBytes.toString("utf8"),fingerprint!);
 if(memo){memo.inputs=inputs;memo.policy=policy;}
 return policy;
}
function requireP5CdGithubPreScopeInternal(
 env:NodeJS.ProcessEnv,
 options?:{allowReviewedT24Witness?:true;privateT24Routing?:true;leaseRecoveryOnly?:true},
 timingMemo?:P5CdTimingMemo
):Omit<P5CdGithubPreRelease,"rosterSha256">{
 const current=env.P5_CD_GH_PRIVATE_LATER_MODE==="PRIVATE_CURRENT_SCHEDULE";
 if(current){if(options?.allowReviewedT24Witness)hold("CURRENT_LATER_NEVER_T24");assertP6CurrentPrivatePreMode(env);}
 else if(env.P5_CD_GH_PRIVATE_CURRENT_APPROVED==="1")hold("MIXED_CURRENT_PRIVATE_MODE");
 // A small, no-provider Phase5 PRE pilot can furnish prospective
 // evidence BEFORE final scientific freeze. It requires its own explicit
 // owner/reviewer authorization, never reuses a Phase6 paid GO.
 const canary=env.P5_CD_GH_PRE_MODE==="PHASE5_CANARY"&&
  env.P5_CD_GH_PHASE5_CANARY_APPROVED==="1"&&
  env.V39_PHASE6_PROCESS_ARMED==="0"&&
  env.V39_PHASE5_FREEZE_SIGNED!=="1";
 const phase6=env.P5_CD_GH_PRE_MODE==="PHASE6_APPROVED"&&
  env.P5_CD_GH_PHASE5_CANARY_APPROVED!=="1"&&
  env.V39_PHASE5_FREEZE_SIGNED==="1"&&
  (env.V39_PHASE6_PROCESS_ARMED==="1"||
   // Independently reviewed current no-provider PRE, not legacy checkout or
   // paid authority. The existing authenticated roster and witness remain.
   (current&&isP6IndependentNonpaidPreExecutionApproved(env,"LATER"))||
   (options?.allowReviewedT24Witness===true&&isP6IndependentNonpaidPreExecutionApproved(env,"T24"))||
   // Existing-lease recovery remains independent and never admits new PRE.
   (options?.leaseRecoveryOnly===true&&env.V39_PHASE6_PROCESS_ARMED==="0"));
 if((!canary&&!phase6)||
    env.GITHUB_ACTIONS!=="true"||
    env.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||
    env.GITHUB_REF!=="refs/heads/main"||
    !["schedule","workflow_dispatch"].includes(env.GITHUB_EVENT_NAME??"")||
    env.GITHUB_RUN_ATTEMPT!=="1"||
    !SHA.test(env.GITHUB_SHA??"")||
    !SHA.test(env.P5_CD_GH_PRE_APPROVED_CODE_SHA??"")||
    env.P5_CD_GH_CODE_LINEAGE_VERIFIED!==env.GITHUB_SHA+":"+
      env.P5_CD_GH_PRE_APPROVED_CODE_SHA||
    env.P5_CD_GH_PRE_CONFIRM!==HOLDER||
    env.P5_CD_GH_PRE_ARMED!=="1"||
    env.P5_CD_GH_PRE_STOP!=="0"||
    env.V39_PHASE5_SOURCE_RIGHTS_APPROVED!=="1"||
    env.ADB_AUTO_COLLECT!=="0"||
    env.AERODATABOX_API_KEY||
    env.AERODATABOX_WEBHOOK_SECRET||
    env.DATABASE_URL||env.V39_DATABASE_RUNTIME_URL||
    env.V39_P5_SOURCE_DATABASE_URL||
    env.P5_V39_PREPARE_DATABASE_URL||
    (env.P5_V39_T24_WITNESS_DATABASE_URL&&
     options?.allowReviewedT24Witness!==true)||
    env.P5_V39_OTHER_REST_REVIEW_DATABASE_URL||
    env.P5_V39_OTHER_REST_RESERVE_DATABASE_URL||
    (!current&&!options?.privateT24Routing&&!options?.leaseRecoveryOnly&&!SHA256.test(env.P5_CD_GH_PRE_ROSTER_SHA256??""))||
    !SHA256.test(env.V39_P5_RIGHTS_SHA256??"")||
    !SHA256.test(env.V39_P5_MANIFEST_SHA256??""))
  hold("NO_REVIEWED_MAIN_SOURCE_RIGHTS_FROZEN_GO_OR_STOP_ACTIVE");
 if(options?.allowReviewedT24Witness){
  // T24 is the sole explicit exception to PRE-only process credentials:
  // the 2nd transaction MUST use the already installed Stage30 witness-only
  // login and the same Neon DB host with a distinct identity. No fallback
  // to the PRE application login, admin, or runtime role.
  if(env.P5_CD_GH_T24_WITNESS_APPROVED!=="1")
   hold("SEPARATE_T24_WITNESS_RELEASE_NOT_REVIEWED");
  let w:URL,p:URL;
  try{
   w=new URL(env.P5_V39_T24_WITNESS_DATABASE_URL??"");
   p=new URL(env.P5_V39_PRE_DATABASE_URL??"");
  }catch{hold("INDEPENDENT_STAGE30_T24_WITNESS_CREDENTIAL_MISSING");}
  if(!["postgres:","postgresql:"].includes(w.protocol)||
     decodeURIComponent(w.username)!=="phase5_p30_witness_login_20261107"||
     !w.password||w.pathname!=="/neondb"||w.hash||
     !w.hostname||w.host!==p.host||w.pathname!==p.pathname||
     decodeURIComponent(w.username)===decodeURIComponent(p.username)||
     ["localhost","127.0.0.1","::1"].includes(w.hostname))
   hold("T24_MUST_USE_DISTINCT_EXISTING_WITNESS_ONLY_ROLE");
 }
 const raw=env.P5_V39_PRE_DATABASE_URL;
 if(!raw)hold("MISSING_EXISTING_STAGE30_PRE_LOGIN");
 let url:URL;
 try{url=new URL(raw);}catch{hold("INVALID_PRE_ONLY_CREDENTIAL");}
 if(!["postgres:","postgresql:"].includes(url.protocol)||
    decodeURIComponent(url.username)!=="phase5_p30_pre_login_20261107"||
    !url.password||url.pathname!=="/neondb"||url.hash||
    !url.hostname||
    ["localhost","127.0.0.1","::1"].includes(url.hostname))
  hold("NOT_REAL_EXISTING_RESTRICTED_PRE_LOGIN");
 const standalone=readP5CdStandaloneLaterProtocol(env),conditional=phase6?readP5CdConditionalPreScope(env):undefined;
 const prospectiveTimingPolicy=readP5CdProspectiveTimingPolicy(env,env.V39_P5_MANIFEST_SHA256!,timingMemo);
 return{
  schema:"v39.phase5.cd-gh-pre-explicit-release.v1",
  ...(standalone?{independentlyApprovedStandaloneProtocolSha256:standalone}:{}),
  ...(prospectiveTimingPolicy?{prospectiveTimingPolicy}:{}),
  ...(conditional?{conditionalPreScope:conditional}:{}),
  releaseMode:canary?"PHASE5_CANARY":"PHASE6_APPROVED",
  approvedCodeSha:env.P5_CD_GH_PRE_APPROVED_CODE_SHA!,
  rightsSha256:env.V39_P5_RIGHTS_SHA256!,
  manifestSha256:env.V39_P5_MANIFEST_SHA256!,
  stop:false,
  providerCalls:0,
  scientificFreezeEstablishedByThisFunction:false
 };
}
/** Stable scope does not grant a claim or a roster digest. Only the real
 * private reader's ephemeral authenticated scope can authorize that digest. */
export function requireP5CdGithubCurrentPrivatePreScope(env:NodeJS.ProcessEnv){
 assertP6CurrentPrivatePreMode(env);
 return requireP5CdGithubPreScopeInternal(env);
}
/** Stable T24 routing admission before any reader connection. This does
 * NOT supply a roster SHA. Original singleton worker still requires its
 * exact independently authenticated private packet digest in a local copy. */
export function requireP5CdGithubCurrentPrivateT24Scope(env:NodeJS.ProcessEnv){
 if(env.P6_PRIVATE_T24_EXECUTION_ENABLED!=="1"||!isP6CurrentT24Trigger(env)||
    env.P5_CD_GH_T24_SCHEDULE_ENABLED!=="1"||env.P5_T24_AUTO_DISPATCH_ENABLED==="true"||
    env.P5_CD_GH_PRIVATE_LATER_MODE||env.P5_CD_GH_PRIVATE_CURRENT_APPROVED==="1"||
    env.P5_CD_GH_PRE_ROSTER_SHA256||env.P5_CD_GH_ROSTER_PATH||env.RAPIDAPI_KEY||
    env.P5_CD_GH_QUEUED_T24_EXECUTE==="1"||env.P5_CD_GH_PRE_MODE!=="PHASE6_APPROVED")
  hold("NO_SEPARATE_CURRENT_PRIVATE_T24_SCOPE");
 return requireP5CdGithubPreScopeInternal(env,{allowReviewedT24Witness:true,privateT24Routing:true});
}
/** Recovery has no roster/flight claim capability. Keep the same stable
 * reviewed study, STOP, lineage, and restricted PRE actor; a changing
 * daily roster hash is NOT a prerequisite for the existing reaper. */
export function requireP5CdGithubCurrentLeaseRecoveryScope(env:NodeJS.ProcessEnv){
 // Existing-lease cleanup changes no SOURCE/POST authority and must remain
 // usable after daily admission was disabled. The independent watchdog
 // switch, STOP, reviewed code, restricted role and V0092 grants still apply.
 const scheduled=env.P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED??"";
 if(!["","0","1"].includes(scheduled)||
    (scheduled!=="1"&&(env.P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED||
     env.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64||env.V39_P5_RELEASE_SHA256))||
    env.P5_CD_GH_WATCHDOG_ENABLED!=="1"||env.P5_CD_GH_WATCHDOG_EXECUTE!=="1"||
    env.P5_CD_GH_WATCHDOG_CONFIRM!=="REAP_EXISTING_CD_LEASES_ONLY_NO_REPLAY_NO_PROVIDER"||
    env.P5_CD_GH_PRE_MODE!=="PHASE6_APPROVED"||
    env.P5_CD_GH_PRIVATE_LATER_MODE||env.P5_CD_GH_PRIVATE_CURRENT_APPROVED==="1"||
    env.P5_CD_GH_PRE_ROSTER_SHA256||env.P5_CD_GH_PRE_ROSTER_PATH||env.P5_CD_GH_ROSTER_PATH||
    env.RAPIDAPI_KEY||env.P6_PRIVATE_PUBLISHER_DATABASE_URL||
    !p6ReviewedPolicyMatchesRuntime(env,env.P5_CD_GH_PRE_APPROVED_CODE_SHA))
  hold("NO_SEPARATE_CURRENT_LEASE_RECOVERY_SCOPE");
 const base=requireP5CdGithubPreScopeInternal(env,{leaseRecoveryOnly:true});
 // Active daily SOURCE must retain its independently reviewed trust. When
 // the daily schedule is off there is no SOURCE read or flight admission.
 if(scheduled==="1")readP6StableSourceTrust(env);
 return base;
}
function requireP5CdGithubPreReleaseInternal(
 env:NodeJS.ProcessEnv,options?:{allowReviewedT24Witness?:true},timingMemo?:P5CdTimingMemo
):P5CdGithubPreRelease{
 const base=requireP5CdGithubPreScopeInternal(env,options,timingMemo);
 const rosterSha256=env.P5_CD_GH_PRIVATE_LATER_MODE==="PRIVATE_CURRENT_SCHEDULE"?
  readP6ScopedCurrentPrivateRosterDigest(env):env.P5_CD_GH_PRE_ROSTER_SHA256!;
 return {...base,rosterSha256};
}
export function requireP5CdGithubPreRelease(
 env:NodeJS.ProcessEnv,options?:{allowReviewedT24Witness?:true}
):P5CdGithubPreRelease{
 return requireP5CdGithubPreReleaseInternal(env,options);
}
/** Only reuse the authenticated immutable timing bytes within one bounded
 * wait. Every call still runs the actual release, STOP, roster, mode,
 * rights and credential predicates against current inputs. */
export function createP5CdGithubPreReleasePoller(
 env:NodeJS.ProcessEnv,options?:{allowReviewedT24Witness?:true}
):()=>P5CdGithubPreRelease{
 const memo:P5CdTimingMemo={};
 return ()=>requireP5CdGithubPreReleaseInternal(env,options,memo);
}
export function requireP5CdGithubEFeatures(
 env:NodeJS.ProcessEnv,
 options?:{allowReviewedT24Witness?:true}
):P5CdGithubPreRelease{
 const gate=requireP5CdGithubPreRelease(env,options);
 if(env.P5_CD_GH_E_ROUTE_FEATURES_APPROVED!=="1")
  hold("AMENDMENT_E_SOURCE_FEATURE_RELEASE_NOT_APPROVED");
 return gate;
}
