/** Current-calendar V0091/V0100 enrollment and PRE only.
 * Existing protected scope and exact adopted main pin are independent:
 * the policy-bound operational approval is not a second executable pin.
 * No provider, paid GO, new scientific authority, or bypass of original
 * signed packets, restricted roles, clocks, cutoffs, STOP or witnesses.
 */
import {createHash} from "node:crypto";
import {policyCommit,deriveP6ConditionalRuntimeEnvironment} from "../../../scripts/v39_phase5b_conditional_policy_derivation_v39.mjs";
import {readP6StableSourceTrust} from "./phase6StoredSourceRuntimeTrust_v39.mjs";
const workflow=name=>"HKcode22/ReplitTranvr/.github/workflows/"+name+"@refs/heads/main";
const ENROLL=workflow("phase6-private-later-enrollment.yml");
const LATER=workflow("phase5-cd-github-bounded-pre-tick.yml");
const T24=workflow("phase5-cd-github-one-queued-t24-witness-main-manual.yml");
const SHA=/^[a-f0-9]{40}$/;
const HASH=/^[a-f0-9]{64}$/;
const forbiddenCommon=["AERODATABOX_API_KEY","AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY",
 "DATABASE_URL","V39_DATABASE_RUNTIME_URL","V39_P5_SOURCE_DATABASE_URL",
 "P5_V39_OTHER_REST_REVIEW_DATABASE_URL","P5_V39_OTHER_REST_RESERVE_DATABASE_URL",
 "P6_PRIVATE_LATER_REVIEWER_KEY_BASE64","P6_PRIVATE_DAY_REVIEWER_KEY_BASE64"];
const targets={
 enroll:{LATER:"scripts/v39_phase6_private_later_restartable_enrollment_v39.ts",T24:"scripts/v39_phase6_private_t24_restartable_enrollment_v39.mjs"},
 execute:{LATER:"scripts/v39_phase6_private_current_later_pre_schedule_v39.ts",T24:"scripts/v39_phase6_private_current_t24_worker_v39.mjs"}
};
const t24Singleton=new WeakMap();
// Only fixed field names/categories are returned. Never return an env value,
// raw exception, digest, secret, policy bytes or database connection string.
function checkCommon(e,expectedWorkflow,execution,add){
 const equal=(k,v)=>add(e[k]===v,k);
 equal("GITHUB_ACTIONS","true");equal("GITHUB_REPOSITORY","HKcode22/ReplitTranvr");
 equal("GITHUB_REF","refs/heads/main");equal("GITHUB_WORKFLOW_REF",expectedWorkflow);
 equal("GITHUB_RUN_ATTEMPT","1");
 add(SHA.test(e.GITHUB_SHA??""),"GITHUB_SHA");
 add(SHA.test(e.GITHUB_SHA??"")&&e.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA===e.GITHUB_SHA,"RUNTIME_EXECUTABLE_PIN");
 equal("P5_CD_GH_PRE_MODE","PHASE6_APPROVED");
 add(e.P5_CD_GH_PHASE5_CANARY_APPROVED!=="1","MIXED_PHASE5_CANARY");
 // Independently commissioned no-provider PRE has its own approval.
 // Do not import or test a historical paid-owner flag here. Paid arm and
 // both paid parents must still be off; STOP, roles and policy still apply.
 equal("V39_PHASE6_PROCESS_ARMED","0");
 equal("P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","false");equal("P6_PRIVATE_POST_PARENT_ENABLED","false");
 for(const k of ["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED"])add(["","false"].includes(e[k]??""),k);
 equal("ADB_AUTO_COLLECT","0");
 for(const k of forbiddenCommon)add(!e[k],"FORBIDDEN_"+k);
 add(e.NODE_TLS_REJECT_UNAUTHORIZED!=="0","TLS_VERIFICATION_REQUIRED");
 equal("V39_PHASE5_FREEZE_SIGNED","1");equal("V39_PHASE5_SOURCE_RIGHTS_APPROVED","1");
 equal("P5_CD_GH_PRE_STOP","0");equal("P5_CD_GH_PRE_ARMED","1");
 add(!e.P6_PRIVATE_LATER_RUN_DAYS&&!e.P6_PRIVATE_T24_RUN_DAYS,"ARBITRARY_RUN_DAY");
 const digest=e.P6_NONPAID_DAILY_POLICY_SHA256,raw=e.P6_NONPAID_DAILY_POLICY_BASE64;
 if(!HASH.test(digest??"")||typeof raw!=="string"||raw.length>46668||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw)){
  add(false,"DAILY_POLICY_ENCODING_OR_DIGEST");return;
 }
 const bytes=Buffer.from(raw,"base64");
 if(bytes.length<100||bytes.length>35000||bytes.toString("base64")!==raw||createHash("sha256").update(bytes).digest("hex")!==digest){
  add(false,"DAILY_POLICY_BYTES_DRIFT");return;
 }
 const approval=e.P6_INDEPENDENT_NONPAID_PRE_APPROVAL,commitment=policyCommit("daily","successor",digest);
 const exact=(scope,pin)=>approval===scope+":"+e.GITHUB_SHA+":"+pin;
 const direct=exact("v39.nonpaid-pre-preservation.v1",digest)||(!execution&&exact("v39.nonpaid-pre-enroll.v1",digest));
 const committed=exact("v39.nonpaid-pre-preservation.commitment.v1",commitment)||
   (!execution&&exact("v39.nonpaid-pre-enroll.commitment.v1",commitment));
 // Explicit owner commissioning of the same reviewed policy survives a
 // subsequent coordinated executable adoption. The exact main pin above
 // remains mandatory, and every policy/role/STOP check still applies.
 const stable=approval==="v39.nonpaid-pre-preservation.commitment.v2:"+commitment||
   (!execution&&approval==="v39.nonpaid-pre-enroll.commitment.v2:"+commitment);
 add(Boolean(approval),"SCOPED_APPROVAL_MISSING");
 if(approval)add(direct||committed||stable,"SCOPED_APPROVAL_BINDING_MISMATCH");
 let trust,policy;
 try{trust=readP6StableSourceTrust(e);}catch(err){
  const known=new Set(["SEPARATE_STORED_MODE_APPROVAL_REQUIRED","MISSING_BOUNDED_TRUST","NONCANONICAL_TRUST","INVALID_TRUST_JSON","DRIFTED_STABLE_STUDY_PINS","NOT_PUBLIC_KEY_ONLY","WRONG_APPROVED_SIGNER","INVALID_PINNED_PUBLIC_KEY"]);
  const m=String(err?.message??"").match(/^HOLD_P6_STORED_SOURCE_TRUST_([A-Z0-9_]+)$/);
  add(false,m&&known.has(m[1])?"STABLE_TRUST_"+m[1]:"STABLE_TRUST_REJECTED");return;
 }
 try{policy=JSON.parse(bytes.toString("utf8"));}catch{add(false,"DAILY_POLICY_JSON");return;}
 add(policy?.schema==="v39.phase6.delegated-daily-source-review-policy.v1","DAILY_POLICY_SCHEMA");
 if(!direct)add(policy?.conditionalPreFeatureReview?.approved===true&&policy?.conditionalT24PermitReview?.approved===true&&policy?.conditionalLaterPermitReview?.approved===true,"CONDITIONAL_REVIEW_SCOPE");
 add(policy?.delegatedDailyPacketProductionApproved===true,"DAILY_POLICY_REVIEW_APPROVAL");
 add(policy?.approvedCodeSha===trust.reviewedCodeSha,"DAILY_POLICY_REVIEWED_CODE");
 add(e.P5_CD_GH_PRE_APPROVED_CODE_SHA===trust.reviewedCodeSha,"PRE_REVIEWED_CODE");
 for(const k of ["manifestSha256","calendarSha256","releaseSha256","rightsSha256"])add(policy?.[k]===trust[k],"DAILY_POLICY_"+k.replace(/Sha256$/,"").toUpperCase()+"_DRIFT");
}
function enrollmentChecks(e,lane,add){
 const equal=(k,v)=>add(e[k]===v,k);
 for(const k of ["P5_V39_PRE_DATABASE_URL","P5_V39_T24_WITNESS_DATABASE_URL","P6_PRIVATE_PUBLISHER_DATABASE_URL","P6_PRIVATE_T24_CUSTODY_REVIEWER_KEY_BASE64"])add(!e[k],"FORBIDDEN_"+k);
 equal("P5_CD_GH_PREPARE_ARMED","1");equal("P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED","1");
 equal("P5_CD_GH_PREPARE_CONFIRM","REGISTER_ONE_ALREADY_BOUND_SOURCE_FLIGHT_NO_PROVIDER");
 add(e.P5_CD_GH_PREPARE_EXECUTE!=="1","MIXED_LEGACY_PREPARE");
 for(const k of ["P5_CD_GH_PRE_ROSTER_SHA256","P5_CD_GH_PRE_ROSTER_PATH","P5_CD_GH_ROSTER_PATH","P6_PRIVATE_CURRENT_PRE_DISPATCH_CONFIRM","P6_PRIVATE_CURRENT_T24_DISPATCH_CONFIRM"])add(!e[k],"FORBIDDEN_"+k);
 if(lane==="T24"){
  equal("P5_CD_GH_REGISTER_HORIZON","T-24h");
  add(e.P6_PRIVATE_LATER_ENROLL_ENTRYPOINT!=="1","MIXED_LATER_ENROLLMENT");
  equal("P6_PRIVATE_T24_ENROLL_ENABLED","1");equal("P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED","1");
  equal("P5_CD_GH_T24_PREPARE_APPROVED","1");equal("P5_CD_GH_T24_WITNESS_APPROVED","1");
 }else{
  add(!e.P5_CD_GH_REGISTER_HORIZON,"MIXED_T24_ENROLLMENT");
  equal("P6_PRIVATE_LATER_ENROLL_ENTRYPOINT","1");equal("P6_PRIVATE_LATER_ENROLL_ENABLED","1");equal("P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED","1");
 }
 if(e.GITHUB_EVENT_NAME==="schedule")equal("P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM","REGISTER_CURRENT_SIGNED_"+lane+"_DAY_NO_PROVIDER");
 else if(e.GITHUB_EVENT_NAME==="workflow_dispatch"){
  equal("GITHUB_ACTOR","HKcode22");equal("GITHUB_TRIGGERING_ACTOR","HKcode22");
  equal("P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM","ENROLL_DUE_CURRENT_SIGNED_"+lane+"_NO_PROVIDER");
 }else add(false,"UNSUPPORTED_EVENT");
}
function executionChecks(e,lane,add){
 const equal=(k,v)=>add(e[k]===v,k);
 equal("P5_CD_GH_PRE_CONFIRM","ONE_SIGNED_SOURCE_BOUND_CD_PRE_NO_PROVIDER");
 for(const k of ["P5_V39_PREPARE_DATABASE_URL","P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM","P5_CD_GH_PREPARE_CONFIRM","P5_CD_GH_REGISTER_HORIZON","P5_CD_GH_PRE_ROSTER_PATH","P5_CD_GH_ROSTER_PATH","P5_CD_GH_PRIVATE_DAY","P5_CD_GH_PRIVATE_REVISION","P5_CD_GH_PRIVATE_SHARD","P5_CD_GH_PRIVATE_INDEX_SHA","P5_CD_GH_PRIVATE_REGISTRY_SHA"])add(!e[k],"FORBIDDEN_"+k);
 for(const k of ["P5_CD_GH_PREPARE_EXECUTE","P6_PRIVATE_LATER_ENROLL_ENTRYPOINT","P5_CD_GH_PRIVATE_LATER_APPROVED","P5_CD_GH_QUEUED_T24_EXECUTE"])add(e[k]!=="1","MIXED_"+k);
 let key,other,value;
 if(lane==="LATER"){
  equal("P5_CD_GH_PRE_SCHEDULE_ENABLED","1");equal("P5_CD_GH_PRIVATE_LATER_MODE","PRIVATE_CURRENT_SCHEDULE");
  equal("P5_CD_GH_PRIVATE_CURRENT_APPROVED","1");equal("P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED","1");equal("P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED","1");
  for(const k of ["P5_CD_GH_PRE_ROSTER_SHA256","P5_V39_T24_WITNESS_DATABASE_URL","P6_PRIVATE_PUBLISHER_DATABASE_URL","P6_PRIVATE_T24_CUSTODY_REVIEWER_KEY_BASE64"])add(!e[k],"FORBIDDEN_"+k);
  key="P6_PRIVATE_CURRENT_PRE_DISPATCH_CONFIRM";other="P6_PRIVATE_CURRENT_T24_DISPATCH_CONFIRM";value="RUN_CURRENT_SIGNED_PRE_TICK_NO_PROVIDER";
 }else{
  equal("P6_PRIVATE_T24_EXECUTION_ENABLED","1");equal("P5_CD_GH_T24_SCHEDULE_ENABLED","1");equal("P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED","1");
  add(e.P5_T24_AUTO_DISPATCH_ENABLED!=="true","MIXED_LEGACY_T24_DISPATCH");
  equal("P5_CD_GH_T24_WITNESS_APPROVED","1");equal("P5_CD_GH_T24_ONE_FLIGHT_CONFIRM","ONE_REVIEWED_SOURCE_QUEUED_T24_PRE_AND_INDEPENDENT_WITNESS_NO_PROVIDER");
  add(!e.P5_CD_GH_PRIVATE_LATER_MODE&&e.P5_CD_GH_PRIVATE_CURRENT_APPROVED!=="1","MIXED_CURRENT_LATER");
  add(!e.P5_CD_GH_PRE_ROSTER_SHA256||t24Singleton.get(e)===e.P5_CD_GH_PRE_ROSTER_SHA256,"UNBOUND_T24_SINGLETON");
  key="P6_PRIVATE_CURRENT_T24_DISPATCH_CONFIRM";other="P6_PRIVATE_CURRENT_PRE_DISPATCH_CONFIRM";value="RUN_CURRENT_SIGNED_T24_WITH_WITNESS_NO_PROVIDER";
 }
 add(!e[other],"MIXED_CURRENT_DISPATCH");
 if(e.GITHUB_EVENT_NAME==="schedule")add(!e[key],key);
 else if(e.GITHUB_EVENT_NAME==="workflow_dispatch"){
  equal("GITHUB_ACTOR","HKcode22");equal("GITHUB_TRIGGERING_ACTOR","HKcode22");equal(key,value);
 }else add(false,"UNSUPPORTED_EVENT");
}
export function inspectP6IndependentNonpaidPreAdmission(e,lane,mode){
 const reasons=[];
 const add=(ok,code)=>{if(!ok)reasons.push(code);};
 try{
  if(!["LATER","T24"].includes(lane)||!["enroll","execute"].includes(mode))return {admitted:false,reasons:["INVALID_SCOPE"]};
  const execution=mode==="execute";
  checkCommon(e,execution?(lane==="LATER"?LATER:T24):ENROLL,execution,add);
  if(execution)executionChecks(e,lane,add);else enrollmentChecks(e,lane,add);
 }catch{reasons.push("REDACTED_INTERNAL_ERROR");}
 return {admitted:reasons.length===0,reasons:[...new Set(reasons)]};
}
// The shell and the real worker share the same predicate. The shell also
// authenticates the actual conditional derivation, before any DB access.
export function inspectP6IndependentNonpaidPrePreflight(e,lane,mode){
 try{
  if(!Object.hasOwn(targets,mode)||!Object.hasOwn(targets[mode],lane))return {admitted:false,reasons:["INVALID_SCOPE"]};
  return inspectP6IndependentNonpaidPreAdmission(deriveP6ConditionalRuntimeEnvironment(e,targets[mode][lane]).env,lane,mode);
 }catch(err){
  const known=new Set(["BASE_BYTES","BASE_JSON","STANDALONE_PROTOCOL_SCOPE","DERIVATION_RECIPE_PIN","DERIVATION_REVIEW","DERIVATION_PREDECESSOR","DERIVATION_DAILY_SCOPE","DERIVATION_SIGNING_SCOPE","DERIVATION_TRANSPORT_SCOPE","DERIVATION_SUCCESSOR","DERIVATION_APPROVAL_BYTES","DERIVATION_HOSTED_DAY8_ACTIVE_RECIPE_REQUIRED","DERIVATION_RUNTIME_SCOPE","DERIVATION_RUNTIME_ACTION","DERIVATION_APPROVAL_SHAPE","DERIVATION_READBACK_REVIEW_DRIFT","DERIVATION_PROTOCOL_DRIFT","DERIVATION_SOURCE_SCOPE","DERIVATION_COMPOSITE_DRIFT"]);
  const m=String(err?.message??"").match(/^HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_([A-Z0-9_]+)$/);
  return {admitted:false,reasons:[m&&known.has(m[1])?"CONDITIONAL_"+m[1]:"CONDITIONAL_DERIVATION_REDACTED"]};
 }
}
export function isP6IndependentNonpaidPreEnrollmentApproved(e,horizonMode){
 return inspectP6IndependentNonpaidPreAdmission(e,horizonMode??(e.P5_CD_GH_REGISTER_HORIZON==="T-24h"?"T24":"LATER"),"enroll").admitted;
}
export function isP6IndependentNonpaidPreExecutionApproved(e,lane){
 return inspectP6IndependentNonpaidPreAdmission(e,lane,"execute").admitted;
}
export function createP6IndependentNonpaidT24SingletonEnv(parent,digest){
 if(parent.P5_CD_GH_PRE_ROSTER_SHA256||!HASH.test(digest??"")||!isP6IndependentNonpaidPreExecutionApproved(parent,"T24"))
  throw Error("HOLD_P6_CURRENT_T24_INDEPENDENT_NONPAID_SCOPE");
 const local={...parent,P5_CD_GH_PRE_ROSTER_SHA256:digest};
 t24Singleton.set(local,digest);
 return local;
}
