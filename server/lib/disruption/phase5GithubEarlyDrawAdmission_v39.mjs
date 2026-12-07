/** One dependency-free admission predicate for the workflow's pre-install gate
 * and existing draw runner. Never reads DB/provider data, grants authority or
 * prints input values. The existing signed study and serializable writer remain
 * authoritative; a ready gate does NOT prove an eligible or committed draw. */
import {p6ReviewedPolicyMatchesRuntime} from "./phase6ReviewedRuntimeCode_v39.mjs";
export const P5_EARLY_DRAW_PAUSED_CONFIRM="ONE_REVIEWED_FUTURE_DRAW_WHILE_PHASE6_PAUSED_NO_PROVIDER";
export const P5_EARLY_DRAW_GATE_READONLY_CONFIRM="VERIFY_EXACT_PAUSED_DRAW_ADMISSION_NO_WRITES";
const ARMED_CONFIRM="ONE_FUTURE_EARLY_DRAW_AFTER_SEPARATE_PHASE6_GO";
export const P5_EARLY_DRAW_CYCLE_CONFIRM="RUN_CURRENT_SIGNED_EARLY_DRAW_NO_PROVIDER";
const CODE=/^[a-f0-9]{40}$/;
const HASH=/^[a-f0-9]{64}$/;
const DAY=/^(?:[1-9]|[12][0-9]|3[01])$/;
const ownerMain=(e)=>e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&
 e.GITHUB_REF==="refs/heads/main"&&CODE.test(e.GITHUB_SHA??"")&&e.GITHUB_RUN_ATTEMPT==="1";
const ownerManual=(e)=>ownerMain(e)&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&
 e.GITHUB_ACTOR==="HKcode22"&&e.GITHUB_TRIGGERING_ACTOR==="HKcode22"&&
 e.P5_EARLY_DRAW_REVIEWED_MAIN===e.GITHUB_SHA;
const ordinaryCycle=(e)=>(e.GITHUB_EVENT_NAME==="schedule"&&!e.P5_EARLY_DRAW_MANUAL_CONFIRM)||
 (e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.P5_EARLY_DRAW_MANUAL_CONFIRM===P5_EARLY_DRAW_CYCLE_CONFIRM&&
  e.GITHUB_ACTOR==="HKcode22"&&e.GITHUB_TRIGGERING_ACTOR==="HKcode22");
const paidRoutesPaused=(e)=>e.P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED==="false"&&
 e.P6_PRIVATE_POST_PARENT_ENABLED==="false"&&
 ["","false"].includes(e.P5_AUTO_SOURCE_DISPATCH_ENABLED??"")&&
 ["","false"].includes(e.P5_POST_AUTO_DISPATCH_ENABLED??"");
export function inspectP5EarlyDrawAdmission(e){
 const paused=e.P5_EARLY_DRAW_MANUAL_CONFIRM===P5_EARLY_DRAW_PAUSED_CONFIRM;
 const automaticPaused=!paused&&e.V39_PHASE6_PROCESS_ARMED==="0"&&ordinaryCycle(e);
 const reasons=[];
 const check=(ok,reason)=>{if(!ok)reasons.push(reason);};
 check(ownerMain(e),"NOT_FIRST_ATTEMPT_MAIN");
 check(p6ReviewedPolicyMatchesRuntime(e,e.V39_P5_APPROVED_CODE_SHA),"REVIEWED_EXECUTABLE_MISMATCH");
 check(["schedule","workflow_dispatch"].includes(e.GITHUB_EVENT_NAME),"UNSUPPORTED_EVENT");
 if(paused){
  check(ownerManual(e),"EXACT_OWNER_MANUAL_SCOPE_REQUIRED");
  check(e.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA===e.GITHUB_SHA,"CURRENT_RUNTIME_PIN_REQUIRED");
  check(DAY.test(e.P5_EARLY_DRAW_REQUESTED_DAY??""),"EXACT_DAY_REQUIRED");
  check(e.V39_PHASE6_PROCESS_ARMED==="0","PAID_ARM_NOT_CONFIRMED_OFF");
  check(["","0"].includes(e.V39_PHASE6_OWNER_APPROVED??""),"GLOBAL_PAID_OWNER_APPROVAL_NOT_OFF");
  check(e.P6_NONPAID_SOURCE_SCHEDULE_ENABLED==="false"&&paidRoutesPaused(e),"BROAD_ROUTES_NOT_PAUSED");
 }else if(automaticPaused){
  // Ordinary nonpaid preparation authorizes only an original next-day draw.
  // No caller-selected day, new credentials, paid arm or maintenance bypass.
  check(e.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA===e.GITHUB_SHA,"CURRENT_RUNTIME_PIN_REQUIRED");
  check(!e.P5_EARLY_DRAW_REQUESTED_DAY&&!e.P5_EARLY_DRAW_REVIEWED_MAIN,"AUTOMATIC_CYCLE_INPUTS_MUST_BE_EMPTY");
  check(["","0"].includes(e.V39_PHASE6_OWNER_APPROVED??""),"GLOBAL_PAID_OWNER_APPROVAL_NOT_OFF");
  check(e.P6_NONPAID_SOURCE_SCHEDULE_ENABLED==="true","NONPAID_SCHEDULE_NOT_ENABLED");
  check(paidRoutesPaused(e),"BROAD_PAID_ROUTES_NOT_PAUSED");
 }else{
  check(e.GITHUB_EVENT_NAME==="schedule"||ordinaryCycle(e)||
   (e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.P5_EARLY_DRAW_MANUAL_CONFIRM===ARMED_CONFIRM),"ARMED_DRAW_CONFIRM_REQUIRED");
  check(e.V39_PHASE6_PROCESS_ARMED==="1","ARMED_DRAW_NOT_AUTHORIZED");
  // The new neutral relay confirmation must never be interpreted as a
  // caller-selected day or an unpinned executable, even after paid GO.
  if(e.P5_EARLY_DRAW_MANUAL_CONFIRM===P5_EARLY_DRAW_CYCLE_CONFIRM){
   check(e.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA===e.GITHUB_SHA,"CURRENT_RUNTIME_PIN_REQUIRED");
   check(!e.P5_EARLY_DRAW_REQUESTED_DAY&&!e.P5_EARLY_DRAW_REVIEWED_MAIN,"AUTOMATIC_CYCLE_INPUTS_MUST_BE_EMPTY");
  }
 }
 check(e.ADB_AUTO_COLLECT==="0"&&
  ![e.AERODATABOX_API_KEY,e.RAPIDAPI_KEY,e.AERODATABOX_WEBHOOK_SECRET,
    e.DATABASE_URL,e.V39_DATABASE_RUNTIME_URL].some(Boolean)&&
  e.NODE_TLS_REJECT_UNAUTHORIZED!=="0","PROVIDER_OR_GENERAL_DB_SCOPE_NOT_EMPTY");
 check(e.V39_P5_EARLY_DRAW_OWNER_APPROVED==="1","DEDICATED_DRAW_APPROVAL_REQUIRED");
 check(e.V39_PHASE5_FREEZE_SIGNED==="1","SIGNED_FREEZE_REQUIRED");
 check(e.V39_PHASE5_SOURCE_RIGHTS_APPROVED==="1","SOURCE_RIGHTS_APPROVAL_REQUIRED");
 check(Boolean(e.V39_P5_EARLY_DRAW_DATABASE_URL&&e.V39_P5_EARLY_DRAW_EFFECTIVE_ROLE),"RESTRICTED_DRAW_LOGIN_REQUIRED");
 check([e.V39_P5_MANIFEST_SHA256,e.V39_P5_CALENDAR_HASH,e.V39_P5_CONFIG_HASH,e.V39_P5_FRAME_HASH]
  .every(v=>HASH.test(v??"")),"FROZEN_STUDY_PINS_REQUIRED");
 const admitted=reasons.length===0;
 return {admitted,requestedPausedDay:paused&&admitted?Number(e.P5_EARLY_DRAW_REQUESTED_DAY):null,
  drawAuthority:admitted?(paused?"OWNER_EXACT_PAUSED_DRAW_ONLY":automaticPaused?"APPROVED_NONPAID_SCHEDULE_DRAW_ONLY":"EXISTING_ARMED_DRAW"):null,reasons};
}
/** The diagnostic mode never activates the existing writer step, including
 * when every predicate is satisfied. Only the exact owner/main can see the
 * fixed refusal categories; disarmed or unapproved ordinary schedules/PRs remain inert. */
export function planP5EarlyDrawWorkflow(e){
 const diagnostic=e.P5_EARLY_DRAW_MANUAL_CONFIRM===P5_EARLY_DRAW_GATE_READONLY_CONFIRM;
 const explicit=e.P5_EARLY_DRAW_MANUAL_CONFIRM===P5_EARLY_DRAW_PAUSED_CONFIRM;
 const gate=inspectP5EarlyDrawAdmission(diagnostic?{...e,P5_EARLY_DRAW_MANUAL_CONFIRM:P5_EARLY_DRAW_PAUSED_CONFIRM}:e);
 if(diagnostic||explicit){
  if(!ownerManual(e))return {active:false,exitCode:2,status:"HOLD_EXACT_OWNER_PAUSED_DRAW_SCOPE_NO_WRITES",reasons:["EXACT_OWNER_MANUAL_SCOPE_REQUIRED"]};
  if(diagnostic)return {active:false,exitCode:0,status:gate.admitted?"PAUSED_DRAW_ADMISSION_READY_NO_WRITES":"PAUSED_DRAW_ADMISSION_BLOCKED_NO_WRITES",reasons:gate.reasons};
  if(!gate.admitted)return {active:false,exitCode:2,status:"HOLD_EXACT_OWNER_PAUSED_DRAW_SCOPE_NO_WRITES",reasons:gate.reasons};
 }
 if(!gate.admitted)return {active:false,exitCode:0,status:"PHASE5_GH_SIX_SLOT_EARLY_DRAW_INERT_NO_DB_NO_PROVIDER",reasons:[]};
 return {active:true,exitCode:0,status:"EARLY_DRAW_GATE_ADMITTED_NOT_EXECUTED",reasons:[]};
}
