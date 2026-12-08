/** Candidate narrow current-calendar V0091/V0100 enrollment only.
 * Replaces the global paid arm for separately reviewed, exact protected
 * nonpaid enrollment. Never authorizes PRE execution or paid acquisition.
 * The existing signed day, restricted roles, clock, cutoff, and registration
 * checks are still mandatory; no authority is minted by this function.
 */
import {createHash} from "node:crypto";
import {readP6StableSourceTrust} from "./phase6StoredSourceRuntimeTrust_v39.mjs";
const WORKFLOW="HKcode22/ReplitTranvr/.github/workflows/phase6-private-later-enrollment.yml@refs/heads/main";
const SHA=/^[a-f0-9]{40}$/;
const HASH=/^[a-f0-9]{64}$/;
const forbidden=["AERODATABOX_API_KEY","AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY",
 "DATABASE_URL","V39_DATABASE_RUNTIME_URL","V39_P5_SOURCE_DATABASE_URL",
 "P5_V39_PRE_DATABASE_URL","P5_V39_T24_WITNESS_DATABASE_URL",
 "P5_V39_OTHER_REST_REVIEW_DATABASE_URL","P5_V39_OTHER_REST_RESERVE_DATABASE_URL",
 "P6_PRIVATE_PUBLISHER_DATABASE_URL","P6_PRIVATE_LATER_REVIEWER_KEY_BASE64",
 "P6_PRIVATE_DAY_REVIEWER_KEY_BASE64","P6_PRIVATE_T24_CUSTODY_REVIEWER_KEY_BASE64"];
export function isP6IndependentNonpaidPreEnrollmentApproved(e,horizonMode){
 try{
  if(e.GITHUB_ACTIONS!=="true"||e.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||
     e.GITHUB_REF!=="refs/heads/main"||e.GITHUB_WORKFLOW_REF!==WORKFLOW||
     e.GITHUB_RUN_ATTEMPT!=="1"||!SHA.test(e.GITHUB_SHA??"")||
     e.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA!==e.GITHUB_SHA||
     e.P5_CD_GH_PRE_MODE!=="PHASE6_APPROVED"||e.P5_CD_GH_PHASE5_CANARY_APPROVED==="1"||
     e.V39_PHASE6_PROCESS_ARMED!=="0"||e.V39_PHASE6_OWNER_APPROVED!=="0"||
     e.P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED!=="false"||e.P6_PRIVATE_POST_PARENT_ENABLED!=="false"||
     !["","false"].includes(e.P5_AUTO_SOURCE_DISPATCH_ENABLED??"")||
     !["","false"].includes(e.P5_POST_AUTO_DISPATCH_ENABLED??"")||
     e.ADB_AUTO_COLLECT!=="0"||forbidden.some(k=>e[k])||e.NODE_TLS_REJECT_UNAUTHORIZED==="0"||
     e.V39_PHASE5_FREEZE_SIGNED!=="1"||e.V39_PHASE5_SOURCE_RIGHTS_APPROVED!=="1"||
     e.P5_CD_GH_PRE_STOP!=="0"||e.P5_CD_GH_PRE_ARMED!=="1"||
     e.P5_CD_GH_PREPARE_ARMED!=="1"||e.P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED!=="1"||
     e.P5_CD_GH_PREPARE_CONFIRM!=="REGISTER_ONE_ALREADY_BOUND_SOURCE_FLIGHT_NO_PROVIDER"||
     e.P5_CD_GH_PREPARE_EXECUTE==="1"||e.P5_CD_GH_PRE_ROSTER_SHA256||
     e.P5_CD_GH_PRE_ROSTER_PATH||e.P5_CD_GH_ROSTER_PATH||
     e.P6_PRIVATE_LATER_RUN_DAYS||e.P6_PRIVATE_T24_RUN_DAYS||
     e.P6_PRIVATE_CURRENT_PRE_DISPATCH_CONFIRM||e.P6_PRIVATE_CURRENT_T24_DISPATCH_CONFIRM)
   return false;
  const t24=e.P5_CD_GH_REGISTER_HORIZON==="T-24h",lane=t24?"T24":"LATER";
  if(horizonMode!==undefined&&horizonMode!==lane)return false;
  if(t24){
   if(e.P6_PRIVATE_LATER_ENROLL_ENTRYPOINT==="1"||
      e.P6_PRIVATE_T24_ENROLL_ENABLED!=="1"||e.P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED!=="1"||
      e.P5_CD_GH_T24_PREPARE_APPROVED!=="1"||e.P5_CD_GH_T24_WITNESS_APPROVED!=="1")return false;
  }else if(e.P5_CD_GH_REGISTER_HORIZON||e.P6_PRIVATE_LATER_ENROLL_ENTRYPOINT!=="1"||
           e.P6_PRIVATE_LATER_ENROLL_ENABLED!=="1"||e.P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED!=="1")return false;
  const confirm=e.P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM;
  if(e.GITHUB_EVENT_NAME==="schedule"){
   if(confirm!=="REGISTER_CURRENT_SIGNED_"+lane+"_DAY_NO_PROVIDER")return false;
  }else if(e.GITHUB_EVENT_NAME==="workflow_dispatch"){
   if(e.GITHUB_ACTOR!=="HKcode22"||e.GITHUB_TRIGGERING_ACTOR!=="HKcode22"||
      confirm!=="ENROLL_DUE_CURRENT_SIGNED_"+lane+"_NO_PROVIDER")return false;
  }else return false;
  // Exact protected review of executable and effective daily policy,
  // not a bare enable bit or a caller-selected scope.
  const digest=e.P6_NONPAID_DAILY_POLICY_SHA256,raw=e.P6_NONPAID_DAILY_POLICY_BASE64;
  if(!HASH.test(digest??"")||
     e.P6_INDEPENDENT_NONPAID_PRE_ENROLL_APPROVAL!==("v39.nonpaid-pre-enroll.v1:"+e.GITHUB_SHA+":"+digest)||
     typeof raw!=="string"||raw.length>46668||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))return false;
  const bytes=Buffer.from(raw,"base64");
  if(bytes.length<100||bytes.length>35000||bytes.toString("base64")!==raw||
     createHash("sha256").update(bytes).digest("hex")!==digest)return false;
  const trust=readP6StableSourceTrust(e),policy=JSON.parse(bytes.toString("utf8"));
  return policy?.schema==="v39.phase6.delegated-daily-source-review-policy.v1"&&
    policy.delegatedDailyPacketProductionApproved===true&&policy.approvedCodeSha===trust.reviewedCodeSha&&
    e.P5_CD_GH_PRE_APPROVED_CODE_SHA===trust.reviewedCodeSha&&
    ["manifestSha256","calendarSha256","releaseSha256","rightsSha256"].every(k=>policy[k]===trust[k]);
 }catch{return false;}
}
