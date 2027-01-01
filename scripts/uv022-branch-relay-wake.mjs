// One protected existing-workflow dispatch bridge for the EXISTING external
// relay. This file contains NO scheduler, paid API, DB pool, signer, retry or
// scientific approval. The preexisting SOURCE/PREPARE/PRE workers independently
// re-verify their exact signed rights, STOP, role and due-time admission.
// This entrypoint is inert until the current external relay is deliberately
// repinned to call this branch workflow. Never update main or the relay here.
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {protectedUv022WorkflowRefApproved,registeredUv022ManualDispatchPath,UV022_INERT_MAIN_APPROVAL_INPUT} from "./uv022-branch-workflow-identity.mjs";
import {nativePreModeApproved} from "./uv022-branch-pre-runtime.mjs";
import {collectionWindow,readCycleWindows} from "../server/collection/cycle-window.mjs";

const TARGET="HKcode22/ReplitTranvr",BRANCH=RELEASE_BRANCH;
const WORKFLOW="phase6-autonomous-gh-controller-heartbeat-no-provider.yml";
const REF="refs/heads/"+BRANCH;
const ROOT="https://api.github.com/repos/"+TARGET;
export const BRANCH_WAKE_CONFIRM="UV022_BRANCH_ONE_WAKE_NO_PROVIDER";
const SHA40=/^[a-f0-9]{40}$/,SHA64=/^[a-f0-9]{64}$/;
// The no-provider relay ROOT needs only a branch SHA and the built-in
// GitHub actions:write token. These scope variables belong in PROTECTED
// CHILDREN, not an unprivileged GitHub dispatch coordinator. An accidental
// job-level projection of any reviewed/paid secret must fail before API use.
const restrictedRootVars=Object.freeze([
 "V39_P5_APPROVED_CODE_SHA","V39_P5_SOURCE_OWNER_APPROVED",
 "V39_P5_SOURCE_DB_ROLE_REVIEWED","V39_P5_SEVEN_REST_BUDGET_SIGNED",
 "V39_PHASE6_PROCESS_ARMED","V39_PHASE5_FREEZE_SIGNED",
 "V39_PHASE5_SOURCE_RIGHTS_APPROVED",
 "P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED",
 "P5_CD_GH_PRE_APPROVED_CODE_SHA","P5_CD_GH_PRE_ARMED",
 "P5_CD_GH_PRE_STOP","P5_CD_GH_PRE_MODE",
 "P5_CD_GH_PREPARE_ARMED","P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED",
 "P6_PHASE7_POST_RECOVERY_APPROVED",
 "P6_PRIVATE_POST_STORED_REVIEW_APPROVED",
 "P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED",
 "V39_P5_POST_APPROVED_CODE_SHA","UV022_POST_RECOVERY_REFERENCES_SHA256",
 "P6_NONPAID_DAILY_POLICY_SHA256",
 "P6_INDEPENDENT_NONPAID_PRE_APPROVAL",
 "UV022_POST_REVIEWED_ROUTE_BASE64","UV022_POST_REVIEWED_ROUTE_SHA256","UV022_POST_SETTLEMENT_SCOPE_BASE64","UV022_POST_SETTLEMENT_SCOPE_SHA256","UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256","UV022_POST_ASSOCIATION_POLICY_SHA256","UV022_POST_RECOVERY_REFERENCES_BASE64"
]);
// The root is not a signing or SQL actor, including future protected aliases.
const rootPrivateMaterial=e=>Object.keys(e).some(k=>/^(?:UV022_|P6_|P5_|V39_).*(?:PRIVATE_KEY_BASE64|DATABASE_URL|_DSN|ROLE_PLAN_BASE64)$/.test(k)&&e[k]);
const need=(v,c)=>{if(!v)throw Error("UV022_BRANCH_WAKE_"+c)};
const modes=Object.freeze({
 RETENTION:"UV022_APPLY_BRANCH_RETENTION_DUE_ONLY_NO_PROVIDER",
 SOURCE_BATCH:"UV022_DISPATCH_UP_TO_FOUR_SIGNED_SOURCE_NO_PROVIDER",
 POST_RECOVER:"UV022_RECOVER_SIGNED_DETACHED_POST_NO_PROVIDER",
 POST_LIFECYCLE:"UV022_RUN_SIGNED_POST_LIFECYCLE_AUTO",
 POST_SETTLE:"UV022_SETTLE_SIGNED_DETACHED_POST_NO_PROVIDER",
 PREPARE:"UV022_ENROLL_DUE_CURRENT_SIGNED_LATER_NO_PROVIDER",
 PRE:"UV022_RUN_SIGNED_T6_T90_PRE_NO_PROVIDER",
 PRE_ATTESTATION:"UV022_RUN_SIGNED_DETACHED_PRE_ATTESTATION_NO_PROVIDER",
 DRAW:"UV022_DRAW_DUE_DAY_AIRPORTS_NO_PROVIDER",
 SOURCE_DAY:"UV022_PUBLISH_DUE_DAY_SOURCE_NO_PROVIDER",
 LATER_RECORDS:"UV022_PRODUCE_SIGNED_LATER_RECORDS_NO_PROVIDER",
 BUDGET:"UV022_AUDIT_PROVIDER_QUOTA_FREE",
 WATCH:"UV022_HOURLY_WATCH_NO_PROVIDER",
 ROLLOVER:"UV022_CYCLE_ROLLOVER_NO_PROVIDER"
});
export function protectedBranchWakeHostApproved(e,code){
 return !!e&&SHA40.test(code??"")&&e.GITHUB_ACTIONS==="true"&&
  e.GITHUB_REPOSITORY===TARGET&&e.GITHUB_REF===REF&&
  protectedUv022WorkflowRefApproved(e,TARGET+"/.github/workflows/"+WORKFLOW+"@"+REF)&&
  e.GITHUB_JOB==="protected-branch-one-wake-dispatch"&&
  e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.GITHUB_RUN_ATTEMPT==="1"&&
  /^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&e.GITHUB_SHA===code&&
  e.UV022_BRANCH_WAKE_CONFIRM===BRANCH_WAKE_CONFIRM&&
  e.ADB_AUTO_COLLECT==="0"&&e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
  typeof e.UV022_BRANCH_WAKE_DISPATCH_TOKEN==="string"&&
  e.UV022_BRANCH_WAKE_DISPATCH_TOKEN.length>=16&&
  !["DATABASE_URL","V39_DATABASE_RUNTIME_URL","V39_P5_SOURCE_DATABASE_URL",
   "AERODATABOX_API_KEY","AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY",
   "GH_TOKEN","GITHUB_TOKEN","P5_V39_PRE_DATABASE_URL",
   "P5_V39_PREPARE_DATABASE_URL"].some(k=>e[k])&&
  // The original protected-branch selector remains testable, but the
  // live independent intent-only coordinator MUST carry zero restricted
  // approval, signer, POST locator or paid control values.
  (e.UV022_BRANCH_WAKE_INTENT_ONLY!=="1"||
   restrictedRootVars.every(k=>!e[k])&&!rootPrivateMaterial(e));
}
// Only schedule independently eligible _candidates_. This is NOT scientific
// or paid admission; the original child checks signed policy, DB/STOP,
// rights/retention, role catalog and one-use original before mutation.
// Missing SOURCE arm never globally blocks separately approved nonpaid PRE.
export function selectIndependentBranchWakeModes(e,code){
 need(protectedBranchWakeHostApproved(e,code),"HOST_NO_GO");
 if(e.UV022_BRANCH_WAKE_INTENT_ONLY==="1"){
  // No protected environment, restricted PostgreSQL actor, external signer,
  // SOURCE arm, provider or expense. This job dispatches only existing
  // candidate INTENTS; every selected CHILD independently checks its real
  // signed current rights/budget/STOP/role/clock before any mutation.
  // The read-only POST recovery requires independently supplied authentic
  // signed locators, so do not fabricate/schedule one here.
  return Object.freeze([
   // On unless switched off: the child does nothing without an enabled cycle.
   ...(e.UV022_DRAW_INTENT_DISABLED==="1"?[]:[Object.freeze({lane:"DRAW",confirm:modes.DRAW})]),
   // Prepares and publishes a drawn day ahead of its first request.
   ...(e.UV022_SOURCE_DAY_INTENT_DISABLED==="1"?[]:[Object.freeze({lane:"SOURCE_DAY",confirm:modes.SOURCE_DAY})]),
   // Free quota check, about every six hours; runs with or without a cycle.
   ...(e.UV022_BUDGET_AUDIT_DUE==="1"?[Object.freeze({lane:"BUDGET",confirm:modes.BUDGET})]:[]),
   // Due-only deletion on every wake, in or out of the collection window.
   ...(e.UV022_BRANCH_RETENTION_APPLY_ENABLED==="1"?[Object.freeze({lane:"RETENTION",confirm:modes.RETENTION})]:[]),
   // Recent losses, hourly, while some can still be saved.
   ...(e.UV022_HOURLY_WATCH_DUE==="1"?[Object.freeze({lane:"WATCH",confirm:modes.WATCH})]:[]),
   Object.freeze({lane:"SOURCE_BATCH",confirm:modes.SOURCE_BATCH}),
   // Records for T-6h and T-90m, from source responses already bought.
   ...(e.UV022_LATER_RECORDS_INTENT_DISABLED==="1"?[]:[Object.freeze({lane:"LATER_RECORDS",confirm:modes.LATER_RECORDS})]),
   Object.freeze({lane:"PREPARE",confirm:modes.PREPARE}),
   Object.freeze({lane:"PRE",confirm:modes.PRE}),
   // Off until the next cycle is released; also writes nothing without the standing approval.
   ...(e.UV022_ROLLOVER_INTENT_ENABLED==="1"&&e.UV022_BUDGET_AUDIT_DUE==="1"?[Object.freeze({lane:"ROLLOVER",confirm:modes.ROLLOVER})]:[]),
   ...(e.UV022_PRE_ATTESTATION_INTENT_ENABLED==="1"?[Object.freeze({lane:"PRE_ATTESTATION",confirm:modes.PRE_ATTESTATION})]:[]),
   ...(e.UV022_POST_LIFECYCLE_INTENT_ENABLED==="1"?[Object.freeze({lane:"POST_LIFECYCLE",confirm:modes.POST_LIFECYCLE})]:e.UV022_POST_SETTLEMENT_INTENT_ENABLED==="1"?[Object.freeze({lane:"POST_SETTLE",confirm:modes.POST_SETTLE})]:[])
  ]);
 }
 const signed=e.V39_PHASE5_FREEZE_SIGNED==="1"&&
  e.V39_PHASE5_SOURCE_RIGHTS_APPROVED==="1"&&
  e.P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED==="1";
 const activePre=e.P5_CD_GH_PRE_ARMED==="1"&&e.P5_CD_GH_PRE_STOP==="0"&&
  e.P5_CD_GH_PRE_APPROVED_CODE_SHA===code;
 const paidArmed=e.V39_PHASE6_PROCESS_ARMED==="1";
 const nonpaid=nativePreModeApproved(e,code);
 const selected=[];
 if(signed&&paidArmed&&e.V39_P5_APPROVED_CODE_SHA===code&&
   ["V39_P5_SOURCE_OWNER_APPROVED","V39_P5_SEVEN_REST_BUDGET_SIGNED",
    "V39_P5_SOURCE_DB_ROLE_REVIEWED"].every(k=>e[k]==="1"))
  selected.push(Object.freeze({lane:"SOURCE_BATCH",confirm:modes.SOURCE_BATCH}));
 if(signed&&activePre&&(paidArmed||nonpaid)&&
   e.P6_PRIVATE_LATER_ENROLL_ENABLED==="1"&&
   e.P5_CD_GH_PREPARE_ARMED==="1"&&
   e.P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED==="1")
  selected.push(Object.freeze({lane:"PREPARE",confirm:modes.PREPARE}));
 if(signed&&activePre&&nativePreModeApproved(e,code))
  selected.push(Object.freeze({lane:"PRE",confirm:modes.PRE}));
 // Read-only POST is separate: no paid-POST admission or physical-label grant.
 if(e.P6_PHASE7_POST_RECOVERY_APPROVED==="1"&&
  e.P6_PRIVATE_POST_STORED_REVIEW_APPROVED==="1"&&
  e.P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED==="1"&&
  e.V39_P5_POST_APPROVED_CODE_SHA===code&&
  SHA64.test(e.UV022_POST_RECOVERY_REFERENCES_SHA256??""))
  selected.push(Object.freeze({lane:"POST_RECOVER",confirm:modes.POST_RECOVER}));
 return Object.freeze(selected);
}
const headers=t=>({Authorization:"Bearer "+t,Accept:"application/vnd.github+json",
 "X-GitHub-Api-Version":"2022-11-28"});
const result=(status,selected=0,acknowledged=0,unknown=0,children=[])=>Object.freeze({
 status,selected,acknowledged,unknown,
 // Only public GitHub run IDs and lane names, never signed request digests,
 // source bodies, token, secrets, PII, or private scientific fields.
 children:Object.freeze(children.map(x=>Object.freeze(x))),
 providerCalls:0,databaseWrites:0,paidGo:false
});
export function branchWakeExitCode(r){
 if(r?.paidGo!==false||r.providerCalls!==0||r.databaseWrites!==0||
   !Number.isSafeInteger(r.selected)||r.selected<0||r.selected>Object.keys(modes).length||
   !Number.isSafeInteger(r.acknowledged)||r.acknowledged<0||
   !Number.isSafeInteger(r.unknown)||r.unknown<0||
   r.acknowledged+r.unknown!==r.selected||!Array.isArray(r.children)||
   r.children.length!==r.selected)return 2;
 if(r.status==="BRANCH_WAKE_NO_ENABLED_CHILDREN_NO_GO")
  return r.selected===0?0:2;
 if(r.status==="BRANCH_WAKE_CHILD_DISPATCH_ACK_ONLY_NOT_COLLECTION")
  return r.selected>0&&r.unknown===0?0:2;
 return 2;
}
// Jobs that collect for a running cycle. POST lanes are not listed: outcomes of
// flights already collected are settled whether or not a cycle is running.
const CYCLE_LANES=Object.freeze(["DRAW","SOURCE_DAY","SOURCE_BATCH","LATER_RECORDS","PREPARE","PRE","PRE_ATTESTATION","WATCH"]);
export async function dispatchIndependentBranchWake(e,code,{fetcher=fetch,window={open:true}}={}){
 need(protectedBranchWakeHostApproved(e,code)&&typeof fetcher==="function","HOST_NO_GO");
 const choose=()=>selectIndependentBranchWakeModes(e,code).filter(x=>window.open!==false||!CYCLE_LANES.includes(x.lane));
 const selected=choose();
 if(!selected.length)return result("BRANCH_WAKE_NO_ENABLED_CHILDREN_NO_GO");
 // Pin the exact authenticated owner before any network await. All other
 // independent children must be on the same reviewed immutable branch SHA.
 const keys=["GITHUB_ACTIONS","GITHUB_REPOSITORY","GITHUB_REF","GITHUB_WORKFLOW_REF",
  "GITHUB_JOB","GITHUB_EVENT_NAME","GITHUB_RUN_ATTEMPT","GITHUB_RUN_ID",
  "GITHUB_SHA","UV022_BRANCH_WAKE_CONFIRM","UV022_BRANCH_WAKE_INTENT_ONLY","UV022_BRANCH_WAKE_DISPATCH_TOKEN",
  "ADB_AUTO_COLLECT","NODE_TLS_REJECT_UNAUTHORIZED","V39_PHASE6_PROCESS_ARMED","UV022_POST_LIFECYCLE_INTENT_ENABLED","UV022_POST_SETTLEMENT_INTENT_ENABLED","UV022_PRE_ATTESTATION_INTENT_ENABLED","UV022_BRANCH_RETENTION_APPLY_ENABLED","UV022_DRAW_INTENT_DISABLED","UV022_ROLLOVER_INTENT_ENABLED","UV022_SOURCE_DAY_INTENT_DISABLED","UV022_LATER_RECORDS_INTENT_DISABLED","UV022_WAKE_WINDOW_GATE_DISABLED",
  "V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED",
  "P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","V39_P5_APPROVED_CODE_SHA",
  "V39_P5_SOURCE_OWNER_APPROVED","V39_P5_SEVEN_REST_BUDGET_SIGNED",
  "V39_P5_SOURCE_DB_ROLE_REVIEWED","P5_CD_GH_PRE_APPROVED_CODE_SHA",
  "P5_CD_GH_PRE_ARMED","P5_CD_GH_PRE_STOP","P5_CD_GH_PRE_MODE",
  "P5_CD_GH_PREPARE_ARMED","P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED",
  "P6_PRIVATE_LATER_ENROLL_ENABLED","P6_NONPAID_DAILY_POLICY_SHA256",
  "P6_INDEPENDENT_NONPAID_PRE_APPROVAL",
 "P6_PHASE7_POST_RECOVERY_APPROVED","P6_PRIVATE_POST_STORED_REVIEW_APPROVED",
 "P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED","V39_P5_POST_APPROVED_CODE_SHA",
 "UV022_POST_RECOVERY_REFERENCES_SHA256"];
 const pinned=keys.map(k=>e[k]),token=e.UV022_BRANCH_WAKE_DISPATCH_TOKEN;
 const stable=()=>protectedBranchWakeHostApproved(e,code)&&
  keys.every((k,i)=>e[k]===pinned[i])&&
  JSON.stringify(choose())===JSON.stringify(selected);
 let head;
 try{
  const response=await fetcher(ROOT+"/git/ref/heads/"+BRANCH,{
   method:"GET",headers:headers(token),redirect:"error",signal:AbortSignal.timeout(10000)});
  head=response.ok?(await response.json())?.object?.sha:null;
 }catch{head=null}
 need(head===code&&stable(),"CODE_OR_SCOPE_DRIFT_NO_DISPATCH");
 // Exactly one dispatch attempt per selected independent lane. No retries
 // after HTTP/ACK uncertainty; a subsequent relay pulse is a new intent and
 // the existing durable SQL task/original reservation is the sole authority.
 const children=await Promise.all(selected.map(async lane=>{
  let runId=null;
  try{
   if(!stable())throw Error("SCOPE_DRIFT");
   const response=await fetcher(ROOT+"/actions/workflows/"+registeredUv022ManualDispatchPath()+"/dispatches",{
    method:"POST",headers:{...headers(token),"Content-Type":"application/json"},
    body:JSON.stringify({ref:BRANCH,return_run_details:true,inputs:{confirm:lane.confirm,approved_main_sha:UV022_INERT_MAIN_APPROVAL_INPUT}}),
    redirect:"error",signal:AbortSignal.timeout(10000)});
   if(response.status===200){
    const j=await response.json(),n=j?.workflow_run_id;
    if(Number.isSafeInteger(n)&&n>0&&
      j.run_url===ROOT+"/actions/runs/"+n&&
      j.html_url==="https://github.com/"+TARGET+"/actions/runs/"+n)
       runId=n;
   }
  }catch{/* ACK unknown, NEVER re-dispatch inside this wake */}
  return Object.freeze({lane:lane.lane,runId,status:runId?
    "ACK_NOT_COLLECTION_PROOF":"DISPATCH_ACK_UNKNOWN_NO_REPLAY"});
 }));
 const ids=children.filter(x=>x.runId!==null).map(x=>x.runId);
 const unique=new Set(ids),ack=unique.size===ids.length?ids.length:0;
 const unknown=selected.length-ack;
 return result(unknown?"BRANCH_WAKE_CHILD_ACK_UNKNOWN_NO_REPLAY":
  "BRANCH_WAKE_CHILD_DISPATCH_ACK_ONLY_NOT_COLLECTION",
  selected.length,ack,unknown,children);
}
async function main(){
 need(process.argv.length===3&&process.argv[2]==="--once","USAGE");
 const e=process.env,code=execFileSync("git",["rev-parse","HEAD"],{
  encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 const window=e.UV022_WAKE_WINDOW_GATE_DISABLED==="1"?{open:true,reason:"GATE_SWITCHED_OFF"}:
  collectionWindow(readCycleWindows("."),Date.now());
 const r=await dispatchIndependentBranchWake(e,code,{window});
 console.log(JSON.stringify({...r,collectionWindow:window}));
 process.exitCode=branchWakeExitCode(r);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 main().catch(()=>{console.error("UV022_BRANCH_WAKE_REFUSED_NO_REPLAY");process.exitCode=2});
}
