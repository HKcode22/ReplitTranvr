// UV022 F015/W067/H067 — current, *real* existing PostgreSQL primary
// retention inventory readback with only the approved restricted READER.
// This cannot delete an original, change a deadline, admit paid SOURCE,
// substitute a signed SOURCE scope, or run on main. No new database/clock.
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {readProductionRetentionStatus} from "../server/collection/production.mjs";

const branch="refs/heads/phase6b/uv022-clean-restart";
const wf="HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@"+branch;
const confirm="UV022_PRIMARY_RETENTION_INVENTORY_NO_PAID";
const hex40=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x);
const hex64=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const n=x=>Number.isSafeInteger(x)&&x>=0&&x<=100000000;
const code=x=>{throw Error("UV022_PRIMARY_RETENTION_"+x)};

export function approvedPrimaryInventoryHost(e,actualSha){
 return !!e&&hex40(actualSha)&&e.GITHUB_ACTIONS==="true"&&
  e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&e.GITHUB_REF===branch&&
  e.GITHUB_WORKFLOW_REF===wf&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&
  e.GITHUB_JOB==="protected-primary-retention-inventory-readonly"&&
  e.GITHUB_RUN_ATTEMPT==="1"&&/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&
  e.GITHUB_SHA===actualSha&&e.UV022_PRIMARY_RETENTION_INVENTORY_CONFIRM===confirm&&
  e.ADB_AUTO_COLLECT==="0"&&e.V39_PHASE6_PROCESS_ARMED==="0"&&
  e.V39_PHASE6_OWNER_APPROVED==="0"&&e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
  ![e.DATABASE_URL,e.V39_DATABASE_RUNTIME_URL,e.AERODATABOX_API_KEY,
    e.RAPIDAPI_KEY,e.AERODATABOX_WEBHOOK_SECRET,e.GITHUB_TOKEN,e.GH_TOKEN].some(Boolean);
}

// An actual scoped role/check + REPEATABLE READ READ ONLY SQL transaction
// produces one bounded observation; it is NEVER an authoritative GO token.
// Current due work is not the same as a missed hard expiry deadline.
export function projectPrimaryRetentionInventory(v,nowMs=Date.now()){
 const columns=["status","dueCount","hardOverdue","foreignHardOverdue",
  "deletionStopUnresolved","invalid","observedAtUtc","providerCalls","databaseWrites"];
 if(!v||typeof v!=="object"||Array.isArray(v)||
    ![Object.prototype,null].includes(Object.getPrototypeOf(v))||
    Reflect.ownKeys(v).length!==columns.length)
  code("INVALID_RECEIPT_NO_GO");
 const d=Object.getOwnPropertyDescriptors(v);
 if(!columns.every(k=>d[k]?.enumerable===true&&Object.hasOwn(d[k],"value")))
  code("INVALID_RECEIPT_NO_GO");
 const a=Object.fromEntries(columns.map(k=>[k,d[k].value]));
 const ms=Date.parse(a.observedAtUtc);
 if(a.status!=="RETENTION_VERIFY_ONLY"||!n(a.dueCount)||!n(a.hardOverdue)||
    !n(a.foreignHardOverdue)||!n(a.invalid)||a.hardOverdue>a.dueCount||
    typeof a.deletionStopUnresolved!=="boolean"||a.providerCalls!==0||
    a.databaseWrites!==0||typeof a.observedAtUtc!=="string"||
    !Number.isSafeInteger(nowMs)||!Number.isFinite(ms)||ms>nowMs+60000||
    ms<nowMs-120000)
  code("INVALID_OR_STALE_RECEIPT_NO_GO");
 const state=a.deletionStopUnresolved||a.invalid>0||a.foreignHardOverdue>0?
  "PRIMARY_RETENTION_STOP_INVALID_OR_FOREIGN_DUE_NO_GO":
  a.hardOverdue>0?"PRIMARY_RETENTION_HARD_OVERDUE_NO_GO":
  a.dueCount>0?"PRIMARY_RETENTION_DUE_WORK_OBSERVED_NO_GO":
  "PRIMARY_RETENTION_FRESH_EMPTY_OBSERVED_NOT_PAID_GO";
 return Object.freeze({
  status:state,observedAtUtc:a.observedAtUtc,dueCount:a.dueCount,
  hardOverdue:a.hardOverdue,foreignHardOverdue:a.foreignHardOverdue,
  invalid:a.invalid,deletionStopUnresolved:a.deletionStopUnresolved,
  observedNotDeleted:true,primaryBackupPitrVerified:false,
  secondaryPrivateExpiryVerified:false,sourceAuthorized:false,
  phase6PaidGo:false,providerCalls:0,databaseWrites:0
 });
}
export async function readUv022CurrentPrimaryInventory(env=process.env){
 const codeSha=execFileSync("git",["rev-parse","HEAD"],{
  encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 if(!approvedPrimaryInventoryHost(env,codeSha))code("HOST_REFUSED_NO_GO");
 const names=["GITHUB_SHA","GITHUB_RUN_ID","GITHUB_REF","GITHUB_WORKFLOW_REF",
  "GITHUB_JOB","GITHUB_RUN_ATTEMPT","UV022_PRIMARY_RETENTION_INVENTORY_CONFIRM",
  "ADB_AUTO_COLLECT","V39_PHASE6_PROCESS_ARMED","V39_PHASE6_OWNER_APPROVED",
  "DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY",
  "RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","NODE_TLS_REJECT_UNAUTHORIZED",
  "UV022_PROTECTED_ROLE_PLAN_BASE64","UV022_PROTECTED_ROLE_PLAN_SHA256",
  "P5_RETENTION_READER_DATABASE_URL"];
 const pinned=names.map(k=>env[k]);
 const body=env.UV022_PROTECTED_ROLE_PLAN_BASE64,pin=env.UV022_PROTECTED_ROLE_PLAN_SHA256;
 if(typeof body!=="string"||body.length<136||body.length>350000||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(body)||!hex64(pin))
  code("REVIEWED_PLAN_REQUIRED_NO_GO");
 const raw=Buffer.from(body,"base64");
 if(raw.toString("base64")!==body||createHash("sha256").update(raw).digest("hex")!==pin)
  code("PLAN_PIN_REFUSED_NO_GO");
 const plan=loadProtectedRolePlan(raw,pin);
 if(plan.reviewedCodeSha!==codeSha||
    plan.roles?.PRIMARY_READER?.databaseUrlEnv!=="P5_RETENTION_READER_DATABASE_URL"||
    !env.P5_RETENTION_READER_DATABASE_URL)
  code("RESTRICTED_READER_SCOPE_HOLD_NO_GO");
 // Only the one scoped existing reader credential enters the role pools.
 // Never pass generic DATABASE_URL or the expiry writer credential.
 const ports=createProtectedRuntimePorts({plan,actualCodeSha:codeSha,
  env:{P5_RETENTION_READER_DATABASE_URL:env.P5_RETENTION_READER_DATABASE_URL}});
 try{
  if(!approvedPrimaryInventoryHost(env,codeSha)||
     !names.every((k,i)=>env[k]===pinned[i])||
     !await ports.commission(["PRIMARY_READER"]))
   code("RESTRICTED_READER_CATALOG_HOLD_NO_GO");
  const rawStatus=await readProductionRetentionStatus({
   lane:"primary",reader:ports.get("PRIMARY_READER")});
  if(!approvedPrimaryInventoryHost(env,codeSha)||
     !names.every((k,i)=>env[k]===pinned[i]))
   code("OWNER_SCOPE_DRIFT_NO_GO");
  return projectPrimaryRetentionInventory(rawStatus);
 }finally{await ports.close()}
}
async function main(){
 if(process.argv.length!==3||process.argv[2]!=="--once-readonly")
  code("USAGE_NO_GO");
 const result=await readUv022CurrentPrimaryInventory();
 console.log(JSON.stringify(result));
 if(result.status!=="PRIMARY_RETENTION_FRESH_EMPTY_OBSERVED_NOT_PAID_GO")
  process.exitCode=2;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 main().catch(()=>{
  // The diagnostic is allowed to expose ONLY the fixed refusal marker.
  // Database DSNs, role plans, SQL errors and provider contents stay private.
  console.error("UV022_PRIMARY_RETENTION_READONLY_REFUSED_NO_GO");
  process.exitCode=2;
 });
}
