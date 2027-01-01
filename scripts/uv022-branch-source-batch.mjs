// Branch-owned one-wake bounded SOURCE child dispatcher (NO PROVIDER).
// An existing authorized clock may invoke this in the already registered
// branch workflow. This is NOT a new scheduler, paid GET, signer, database,
// reservation actor, or owner approval. At most four separately admitted
// existing one-original child jobs are requested, never an inline GET.
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {protectedUv022WorkflowRefApproved,registeredUv022ManualDispatchPath,UV022_INERT_MAIN_APPROVAL_INPUT} from "./uv022-branch-workflow-identity.mjs";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {readProductionDueSourceCandidates} from "../server/collection/production.mjs";
import {readBranchPinnedSignedSourceTrust,selectEarliestDueSignedQuery} from "./uv022-branch-source-runtime.mjs";

import {loadDispatchTiming} from "./uv022-dispatch-timing.mjs";
const TARGET="HKcode22/ReplitTranvr",REF=RELEASE_BRANCH;
const WORKFLOW="phase6-autonomous-gh-controller-heartbeat-no-provider.yml";
const GATE="UV022_DISPATCH_UP_TO_FOUR_SIGNED_SOURCE_NO_PROVIDER";
const sha40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const sha64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const fail=c=>{throw Error("UV022_BRANCH_SOURCE_BATCH_"+c)};
const hash=b=>createHash("sha256").update(b).digest("hex");
export const protectedBranchSourceBatchHostApproved=(e,code)=>!!e&&sha40(code)&&
 e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY===TARGET&&
 e.GITHUB_REF==="refs/heads/"+REF&&
 protectedUv022WorkflowRefApproved(e,TARGET+"/.github/workflows/"+WORKFLOW+"@refs/heads/"+REF)&&
 e.GITHUB_JOB==="protected-branch-source-batch-no-provider"&&
 e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.GITHUB_RUN_ATTEMPT==="1"&&
 /^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&
 e.GITHUB_SHA===code&&e.V39_P5_APPROVED_CODE_SHA===code&&
 e.UV022_SOURCE_BATCH_CONFIRM===GATE&&
 e.V39_P5_SOURCE_OWNER_APPROVED==="1"&&
 e.P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED==="1"&&
 e.V39_PHASE5_FREEZE_SIGNED==="1"&&
 e.V39_PHASE5_SOURCE_RIGHTS_APPROVED==="1"&&
 e.V39_P5_SEVEN_REST_BUDGET_SIGNED==="1"&&
 e.V39_P5_SOURCE_DB_ROLE_REVIEWED==="1"&&
 e.V39_PHASE6_PROCESS_ARMED==="1"&&e.ADB_AUTO_COLLECT==="0"&&
 e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
 typeof e.UV022_SOURCE_CHILD_DISPATCH_TOKEN==="string"&&
 e.UV022_SOURCE_CHILD_DISPATCH_TOKEN.length>=16&&
 !["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY",
  "AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","GH_TOKEN","GITHUB_TOKEN"].some(k=>e[k]);

export function chooseBoundedSourceChildren(due,limit=4){
 if(!Number.isSafeInteger(limit)||limit<1||limit>4)fail("PAGE_CAP");
 // The same already reviewed integrity verifier as the native one-due child
 // rejects any invalid, duplicated or ambiguous SOURCE metadata. Never
 // re-filter invalid rows into a cosmetically clean batch.
 selectEarliestDueSignedQuery(due);
 // Requests planned for the same instant share one child (at most four), so
 // waiting children do not exhaust the account's parallel job limit.
 const groups=[];
 for(const x of [...due.privateCandidates].sort((a,b)=>
  a.hardLatestMs-b.hardLatestMs||
  a.plannedStartMs-b.plannedStartMs||
  a.queryDigestSha256.localeCompare(b.queryDigestSha256))){
  const g=groups.at(-1);
  if(g&&g.at===x.plannedStartMs&&g.members.length<4)g.members.push(x.queryDigestSha256);
  else groups.push({at:x.plannedStartMs,members:[x.queryDigestSha256]});
 }
 return Object.freeze(groups.slice(0,limit).map(g=>g.members.join(".")));
}

const root="https://api.github.com/repos/"+TARGET;
const headers=token=>Object.freeze({Authorization:"Bearer "+token,
 Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"});
export async function requestSourceChildrenOnce({token,code,digests,fetcher=fetch}){
 if(typeof token!=="string"||token.length<16||!sha40(code)||
  !Array.isArray(digests)||digests.length>4||
  !digests.every(x=>typeof x==="string"&&x.split(".").length<=4&&x.split(".").every(sha64))||
  new Set(digests.flatMap(x=>x.split("."))).size!==digests.flatMap(x=>x.split(".")).length||
  typeof fetcher!=="function")fail("DISPATCH_SCOPE");
 if(digests.length===0)return Object.freeze({status:"SOURCE_BATCH_NO_DUE_NO_GET",
  selected:0,acknowledged:0,unknown:0,childRunIds:Object.freeze([]),
  providerCalls:0,databaseWrites:0,paidGo:false});
 const req=async(url,init)=>fetcher(url,{...init,redirect:"error",signal:AbortSignal.timeout(10000)});
 const head=await req(root+"/git/ref/heads/"+REF,{method:"GET",headers:headers(token)});
 let pin;
 try{pin=head.ok?(await head.json()).object?.sha:null}catch{pin=null}
 if(pin!==code)fail("TARGET_BRANCH_SHA_CHANGED_NO_DISPATCH");
 // No retry: a timeout/204/ambiguous 200 may have created a real child.
 // Distinct original digest and existing SQL single physical reservation
 // protect repeated external pulses from double provider GET.
 // Report verified child run IDs, never private query digests or provider
 // data. The identity is a GitHub readback, not evidence of SOURCE paid
 // admission, physical capture or PRE. A malformed run identifier/URL is
 // an unknown dispatch (NO REPLAY), even with HTTP 200.
 const outcomes=await Promise.all(digests.map(async digest=>{
  try{
   const res=await req(root+"/actions/workflows/"+registeredUv022ManualDispatchPath()+"/dispatches",{
    method:"POST",headers:{...headers(token),"Content-Type":"application/json"},
    body:JSON.stringify({ref:REF,return_run_details:true,inputs:{
     confirm:"UV022_ONE_SIGNED_SOURCE_"+digest,approved_main_sha:UV022_INERT_MAIN_APPROVAL_INPUT}})
   });
   if(res.status!==200)return null;
   const j=await res.json(),n=j?.workflow_run_id;
   return Number.isSafeInteger(n)&&n>0&&
    j.run_url===root+"/actions/runs/"+n&&
    j.html_url==="https://github.com/"+TARGET+"/actions/runs/"+n?n:null;
  }catch{return null}
 }));
 const childRunIds=outcomes.filter(x=>Number.isSafeInteger(x));
 // Repeated ACK IDs for different physical children are not distinct
 // verified jobs, so they cannot count as successful dispatch evidence.
 const unique=new Set(childRunIds);
 const acknowledged=unique.size===childRunIds.length?childRunIds.length:0;
 const unknown=digests.length-acknowledged;
 return Object.freeze({status:unknown?"SOURCE_BATCH_CHILD_ACK_UNKNOWN_NO_REPLAY":
  "SOURCE_BATCH_CHILD_DISPATCH_ACK_ONLY_NOT_COLLECTION",
  selected:digests.length,acknowledged,unknown,
  // No raw signed SOURCE digest, PII or restricted endpoint in telemetry.
  childRunIds:Object.freeze([...unique].sort((a,b)=>a-b)),
  providerCalls:0,databaseWrites:0,paidGo:false});
}
// Never return a green coordinator result from a bare status label.
// Unknown child dispatch may have created a paid original; exact counts
// must be internally consistent before the owner reports ACK-only or idle.
export const sourceBatchExitCode=r=>{
 if(r?.paidGo!==false||r?.providerCalls!==0||r?.databaseWrites!==0||
  !Number.isSafeInteger(r.selected)||r.selected<0||r.selected>4||
  !Number.isSafeInteger(r.acknowledged)||r.acknowledged<0||
  !Number.isSafeInteger(r.unknown)||r.unknown<0||
  r.acknowledged+r.unknown!==r.selected||
  !Array.isArray(r.childRunIds)||r.childRunIds.length!==r.acknowledged||
  r.childRunIds.some(x=>!Number.isSafeInteger(x)||x<=0)||
  new Set(r.childRunIds).size!==r.childRunIds.length)return 2;
 if(r.status==="SOURCE_BATCH_NO_DUE_NO_GET")
  return r.selected===0&&r.acknowledged===0&&r.unknown===0?0:2;
 if(r.status==="SOURCE_BATCH_CHILD_DISPATCH_ACK_ONLY_NOT_COLLECTION")
  return r.selected>0&&r.acknowledged===r.selected&&r.unknown===0?0:2;
 return 2;
};

export async function runProtectedBranchSourceBatch(env=process.env,{fetcher=fetch}={}){
 if(env!==process.env)fail("PROTECTED_PROCESS_REQUIRED");
 const code=execFileSync("git",["rev-parse","HEAD"],{
  encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 if(!protectedBranchSourceBatchHostApproved(env,code))fail("HOST");
 if(![env.V39_P5_MANIFEST_SHA256,env.V39_P5_RELEASE_SHA256,
  env.V39_P5_RIGHTS_SHA256,env.V39_P5_PROVIDER_CONTRACT_SHA256].every(sha64))
  fail("PIN");
 const keys=["GITHUB_REF","GITHUB_WORKFLOW_REF","GITHUB_RUN_ID",
  "GITHUB_SHA","GITHUB_JOB","UV022_SOURCE_BATCH_CONFIRM",
  "V39_P5_APPROVED_CODE_SHA","V39_P5_SOURCE_OWNER_APPROVED",
  "P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","V39_PHASE5_FREEZE_SIGNED",
  "V39_PHASE5_SOURCE_RIGHTS_APPROVED","V39_P5_SEVEN_REST_BUDGET_SIGNED",
  "V39_P5_SOURCE_DB_ROLE_REVIEWED","V39_PHASE6_PROCESS_ARMED","ADB_AUTO_COLLECT",
  "V39_P5_MANIFEST_SHA256","V39_P5_RELEASE_SHA256",
  "V39_P5_RIGHTS_SHA256","V39_P5_PROVIDER_CONTRACT_SHA256",
  "P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64","UV022_PROTECTED_ROLE_PLAN_BASE64",
  "UV022_PROTECTED_ROLE_PLAN_SHA256","V39_P5_SOURCE_DATABASE_URL",
  "UV022_SOURCE_CHILD_DISPATCH_TOKEN"];
 const pinned=keys.map(k=>env[k]);
 const stable=()=>protectedBranchSourceBatchHostApproved(env,code)&&
  keys.every((k,i)=>env[k]===pinned[i]);
 const trust=readBranchPinnedSignedSourceTrust(env,code);
 const raw=env.UV022_PROTECTED_ROLE_PLAN_BASE64,pin=env.UV022_PROTECTED_ROLE_PLAN_SHA256;
 if(typeof raw!=="string"||raw.length<136||raw.length>350000||
  !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)||!sha64(pin))
  fail("ROLE_SCOPE");
 const bytes=Buffer.from(raw,"base64");
 if(bytes.toString("base64")!==raw||hash(bytes)!==pin)fail("ROLE_PIN");
 const plan=loadProtectedRolePlan(bytes,pin),role=plan.roles?.SOURCE_WRITE;
 const limits=plan.sourceLimits;
 // Reuse the child owner's existing signed paid scope: do not queue
 // doomed child jobs for an expired rights review or a mismatched plan.
 // The child independently repeats these and all live SQL STOP checks.
 if(plan.reviewedCodeSha!==code||!role||!limits||
  limits.manifestSha256!==trust.manifestSha256||
  limits.rightsSha256!==trust.rightsSha256||
  Date.parse(limits.rightsNotAfterUtc)<=Date.now()||
  role.databaseUrlEnv!=="V39_P5_SOURCE_DATABASE_URL"||
  !env.V39_P5_SOURCE_DATABASE_URL||!stable())fail("RESTRICTED_READER_SCOPE");
 const ports=createProtectedRuntimePorts({plan,
  env:{V39_P5_SOURCE_DATABASE_URL:env.V39_P5_SOURCE_DATABASE_URL},
  actualCodeSha:code});
 const controller=new AbortController(),abort=()=>controller.abort();
 const timer=setTimeout(abort,90000);
 process.once("SIGINT",abort);process.once("SIGTERM",abort);
 try{
  if(!await ports.commission(["SOURCE_WRITE"])||controller.signal.aborted||!stable())
   fail("ROLE_COMMISSION");
  const due=await readProductionDueSourceCandidates({pool:ports.get("SOURCE_WRITE"),
   manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,
   releaseSha256:trust.releaseSha256,
   providerContractSha256:env.V39_P5_PROVIDER_CONTRACT_SHA256,
   githubRunId:env.GITHUB_RUN_ID,prearmLeadSeconds:loadDispatchTiming().sourceLeadSeconds,limit:96});
  if(!stable()||controller.signal.aborted)fail("PRE_DISPATCH_SCOPE_DRIFT");
  const digests=chooseBoundedSourceChildren(due);
  // No child dispatch until the restricted role is CLOSED. A pending
  // immutable reader readback never overlaps with a new child paid GET.
  await ports.close();
  if(!stable()||controller.signal.aborted)fail("POST_READ_SCOPE_DRIFT");
  return requestSourceChildrenOnce({token:env.UV022_SOURCE_CHILD_DISPATCH_TOKEN,
   code,digests,fetcher});
 }finally{
  clearTimeout(timer);process.removeListener("SIGINT",abort);
  process.removeListener("SIGTERM",abort);await ports.close();
 }
}
async function main(){
 if(process.argv.length!==3||process.argv[2]!=="--once")
  fail("USAGE");
 const result=await runProtectedBranchSourceBatch();
 console.log(JSON.stringify(result));
 process.exitCode=sourceBatchExitCode(result);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 main().catch(()=>{console.error("UV022_BRANCH_SOURCE_BATCH_REFUSED_NO_REPLAY");process.exitCode=2});
}
