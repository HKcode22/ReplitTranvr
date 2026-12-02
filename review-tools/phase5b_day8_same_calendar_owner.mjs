#!/usr/bin/env node
/** Owner-only, explicit unused same-calendar transfer. No new scheduler,
 * migration stack or signer. Existing independent protected checks remain.
 * Durable stage intents precede mutation; no automatic retry on uncertainty. */
import {execFileSync} from "node:child_process";
import {readFileSync,realpathSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {homedir} from "node:os";
import {fileURLToPath} from "node:url";
import {createRequire} from "node:module";
import {DAY8_MIGRATIONS,validateDay8StagedReadinessReceipt,DAY8_STAGED_READINESS_CONFIRM} from "./v39_phase5b_day8_migration_stack_owner.mjs";
import {DAY8_SAME_CALENDAR_CONFIRM,DAY8_SAME_CALENDAR_DEADLINE,inspectDay8TransferState,replaceUnusedDay8OwnerAuthorityOnce} from "./v39_phase5b_day8_successor_authority.mjs";
import {ORIGINAL_MAIN,variableMap} from "./phase5b_day8_retire_owner.mjs";
import {conditionalOwnerGh,conditionalOwnerGithubEnv,conditionalOwnerPrivateDirectory,conditionalOwnerDurableWrite,conditionalOwnerReadJson,createConditionalOwnerContext,runConditionalOwnerWorkflow} from "../scripts/v39_phase5b_conditional_post_commission_owner.mjs";
import {runDay8NonpaidPrepareOwner,DAY8_SUCCESSOR_PREPARE_MODE,DAY8_PREPARE_REQUIRED_STEPS,DAY8_PREPARE_WORKFLOW} from "../scripts/v39_phase5b_day8_nonpaid_prepare_owner.mjs";
import {readP5BRestBudget} from "../scripts/v39_phase5b_budget_reconcile_owner.mjs";
import {verifyCompletionBudget,assertFencedDay8CustodyClear,acquireCompletionDay8Lock} from "../scripts/v39_phase5b_production_completion_986_owner.mjs";
import {PILOT_PRE_REQUIRED_FLAGS} from "../scripts/v39_phase5b_prospective_source_pilot_owner.mjs";
const REPO="HKcode22/ReplitTranvr",ROOT="repos/"+REPO,RELAY="f66fc6294c16f86fb14aa2f202535992c3701373";
const OLD=ORIGINAL_MAIN,OLD_REVIEW="0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087";
const ENABLE="P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED",SHARED="P6_PRIVATE_SOURCE_PARENT_RO_ENABLED",
 PILOT="P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA",REVIEW="P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256",
 CLAIM="P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM";
const historical={P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:OLD,P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:OLD+":"+OLD,
 P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86"};
const ordinary={P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false"};
const protectedPaths=new Set(["phase5-source-upcoming-queue-main-scheduled-readonly.yml",DAY8_PREPARE_WORKFLOW,"phase5-one-signed-day-source-child-dispatch.yml","phase5b-conditional-post-commission.yml","phase5-one-signed-future-post-v0083-main-manual.yml"].map(x=>".github/workflows/"+x));
const active=["queued","in_progress","waiting","requested","pending"];
const hold=s=>{throw Error("HOLD_DAY8_SAME_CALENDAR_"+s);},need=(x,s)=>{if(!x)hold(s);};
const code=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export const TRANSFER_CI_PATHS=Object.freeze(["phase5-source-upcoming-queue-main-scheduled-readonly.yml","phase6-autonomous-gh-controller-heartbeat-no-provider.yml","phase5b-runtime-successor-compatibility.yml","phase2g-yssy-p25-published-identity-readonly.yml","phase5-public-frozen-private-flight-packet-leak-guard.yml","phase5b-phase7-role-successor.yml","phase2g-yssy-p25-release-no-provider-ci.yml",DAY8_PREPARE_WORKFLOW,"phase5-reviewed-replit-callback-only-build-no-provider.yml","phase2g-yssy-p25-release-postgres-ci.yml","phase5b-source-diagnostics-offline.yml","v39-phase0-offline.yml","phase5-v0082-atomic-segmented-day-pg16-no-provider.yml","phase5b-conditional-post-commission.yml"].map(x=>".github/workflows/"+x));
export function requireExactTransferCi(x,head){
 need(code(head)&&x?.total_count===TRANSFER_CI_PATHS.length&&Array.isArray(x.workflow_runs)&&x.workflow_runs.length===TRANSFER_CI_PATHS.length&&
  JSON.stringify(x.workflow_runs.map(r=>r.path).sort())===JSON.stringify([...TRANSFER_CI_PATHS].sort())&&
  x.workflow_runs.every(r=>r.head_sha===head&&r.event==="pull_request"&&r.status==="completed"&&r.conclusion==="success"&&Number.isSafeInteger(r.run_attempt)&&r.run_attempt>=1),"EXACT_APPLICABLE_CI");
}
export function requireTransferVariables(repo,env,{main,pilot,review,enabled,shared,claim}){
 need(code(main)&&code(pilot)&&hash(review)&&["0","1"].includes(enabled)&&["true","false"].includes(shared),"VARIABLE_SCOPE");
 for(const [k,v] of Object.entries({...historical,[PILOT]:pilot,[REVIEW]:review,[ENABLE]:enabled}))need(repo.get(k)===v&&!env.has(k),"HISTORICAL_OR_HOSTED_PIN_DRIFT");
 need(!env.has(CLAIM)&&(claim===undefined?!repo.has(CLAIM):repo.get(CLAIM)===claim),"SUCCESSOR_CLAIM_DRIFT");
 for(const [k,v] of Object.entries({...ordinary,...PILOT_PRE_REQUIRED_FLAGS,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:main,
  P6_PRIVATE_SOURCE_REVIEW_MODE:"stored",[SHARED]:shared,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",
  P6_FULL_RETENTION_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P7_EXPIRY_ENABLED:"true"})){
  need(repo.get(k)===v&&(!env.has(k)||env.get(k)===v),"EXISTING_ROUTE_OR_RETENTION_PIN_DRIFT");
 }
 for(const m of [repo,env])for(const k of ["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED","P5_T24_AUTO_DISPATCH_ENABLED"])need(!m.has(k)||m.get(k)==="false","LEGACY_ROUTE_ACTIVE");
 need(hash(repo.get("P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256"))&&!env.has("P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256"),"EXISTING_POST_COMMISSION_DRIFT");
}
// This is the observed interrupted owner intent, NOT authorization to
// transfer the historical paid window. Only the no-paid recovery may use it.
const RETIRED_INTENT_HEAD="4e0fc419dc23c0906e9f0e7fce81a8f7e59fab6c";
export function requireRetiredNonpaidIntent(x){
 need(x?.schema==="v39.phase5b.day8-same-calendar-cutover-intent.v1"&&x.head===RETIRED_INTENT_HEAD&&x.oldMain===OLD&&
  x.previousAuthoritySha256===OLD_REVIEW&&x.ownerApproved===true&&x.independentHumanReview===false&&x.automaticRetry===false&&
  typeof x.observedAtUtc==="string"&&Number.isFinite(Date.parse(x.observedAtUtc))&&Date.parse(x.observedAtUtc)<Date.parse(DAY8_SAME_CALENDAR_DEADLINE),
  "ORIGINAL_INTERRUPTED_INTENT");
 return true;
}
function deadline(){need(Date.now()<Date.parse(DAY8_SAME_CALENDAR_DEADLINE),"ORIGINAL_AUTHORIZATION_DEADLINE");}
async function cli(){
 const [mode,head,...extra]=process.argv.slice(2);
 const recovery=mode==="VERIFY_RETIRED_UNUSED_NONPAID";
 need(["PREFLIGHT","STAGE","ARM","VERIFY_RETIRED_UNUSED_NONPAID"].includes(mode)&&code(head)&&!extra.length&&process.env.GITHUB_ACTIONS!=="true"&&process.env.NODE_TLS_REJECT_UNAUTHORIZED!=="0","OWNER_CLI");
 // Paid authority transfer/arm still has its original deadline. A code-only
 // deployment of an already-disabled pilot must not depend on that clock.
 if(!recovery)deadline();
 const ghEnv=conditionalOwnerGithubEnv(process.env);
 const get=p=>JSON.parse(execFileSync("gh",["api","--method","GET",p],{env:ghEnv,encoding:"utf8",timeout:20000,maxBuffer:8*1024*1024,stdio:["ignore","pipe","pipe"]}));
 const gh=conditionalOwnerGh(ghEnv);
 const vars=scope=>variableMap(JSON.parse(execFileSync("gh",["api","--method","GET","--paginate","--slurp",ROOT+(scope?"/environments/phase6-protected-runtime":"/actions")+"/variables?per_page=100"],{env:ghEnv,encoding:"utf8",timeout:20000,maxBuffer:8*1024*1024,stdio:["ignore","pipe","pipe"]})));
 const main=get(ROOT+"/git/ref/heads/main").object.sha,work=realpathSync(process.cwd());
 need(get("user").login==="HKcode22"&&get("repos/HKcode22/TravnrClockRelay/git/ref/heads/main").object.sha===RELAY,"OWNER_OR_RELAY_DRIFT");
 const git=(...args)=>execFileSync("git",args,{encoding:"utf8",timeout:20000,stdio:["ignore","pipe","pipe"]}).trim();
 const premerge=mode==="PREFLIGHT"||(recovery&&main===OLD);
 need(git("rev-parse","HEAD")===(premerge?head:main)&&!git("status","--porcelain"),"EXACT_CLEAN_WORKSPACE");
 const p=get(ROOT+"/pulls/993"),candidate=get(ROOT+"/git/commits/"+head);
 need(p.number===993&&p.user?.login==="HKcode22"&&p.head.sha===head&&p.head.repo?.full_name===REPO&&p.base.ref==="main"&&p.base.repo?.full_name===REPO,"EXACT_OWNER_PR");
 if(premerge)need(main===OLD&&p.base.sha===OLD&&p.state==="open"&&p.merged===false&&p.draft===false&&p.auto_merge===null&&p.mergeable===true,"READY_EXACT_PR");
 else{
  const merge=get(ROOT+"/git/commits/"+main);
  need(main!==OLD&&p.merged===true&&p.merge_commit_sha===main&&merge.tree.sha===candidate.tree.sha&&JSON.stringify(merge.parents.map(x=>x.sha))===JSON.stringify([OLD,head]),"EXACT_MERGED_TREE");
 }
 requireExactTransferCi(get(ROOT+"/actions/runs?head_sha="+head+"&event=pull_request&per_page=100"),head);
 assertFencedDay8CustodyClear(work,main);
 const sqlBytes=DAY8_MIGRATIONS.map(([name])=>readFileSync(join(work,"migrations/staged",name)));
 let u;try{u=new URL(process.env.DATABASE_URL??"");}catch{hold("OWNER_DATABASE_URL");}
 need(["postgresql:","postgres:"].includes(u.protocol)&&decodeURIComponent(u.username)==="neondb_owner"&&u.password&&u.hostname.endsWith(".neon.tech")&&u.pathname==="/neondb"&&!u.hash&&u.searchParams.getAll("sslmode").length===1&&["require","verify-full"].includes(u.searchParams.get("sslmode"))&&[...u.searchParams.keys()].every(k=>["sslmode","channel_binding","connect_timeout","application_name"].includes(k)),"OWNER_TLS");
 u.searchParams.set("sslmode","verify-full");
 // Metadata-only CI imports the pure guards without installing runtime dependencies.
 const {Client}=createRequire(join(work,"package.json"))("pg");
 const open=async()=>{const c=new Client({connectionString:u.toString(),connectionTimeoutMillis:8000,query_timeout:30000,application_name:"phase5b_day8_same_calendar_owner"});try{await c.connect();return c;}catch(e){await c.end().catch(()=>{});throw e;}};
 if(recovery){
  // Reconcile the recorded partial cutover using actual current disabled
  // variables and exact old policy/unused ledger. No new intent, receipt,
  // lock, policy write, claim, provider request or paid activation.
  git("merge-base","--is-ancestor",RETIRED_INTENT_HEAD,head);
  const priorDir=conditionalOwnerPrivateDirectory(join(homedir(),".travnr-day8-same-calendar-"+RETIRED_INTENT_HEAD),{create:false});
  requireRetiredNonpaidIntent(conditionalOwnerReadJson(join(priorDir,"cutover-intent.json")));
  for(const k of ["authority-intent","authority-readback","stage-variable-intent","claim-intent","claim-readback","activation-intent","activation-readback"])
   need(!conditionalOwnerReadJson(join(priorDir,k+".json")),"ORIGINAL_TRANSFER_INTENT_PRESENT_INSPECT");
  const scope={main,pilot:OLD,review:OLD_REVIEW,enabled:"0",shared:"false",claim:undefined};
  requireTransferVariables(vars(false),vars(true),scope);
  const actual=await inspectDay8TransferState({open,sqlBytes,main:OLD,head});
  need(actual.releaseAuthoritySha256===OLD_REVIEW&&get(ROOT+"/git/ref/heads/main").object.sha===main&&get("repos/HKcode22/TravnrClockRelay/git/ref/heads/main").object.sha===RELAY,"ORIGINAL_POLICY_OR_MAIN_DRIFT");
  requireTransferVariables(vars(false),vars(true),scope);
  console.log(JSON.stringify({...actual,status:"RETIRED_UNUSED_NONPAID_RECOVERY_VERIFIED",deployedMain:main,phase6PaidGo:false,paidAuthorizationTransferred:false}));return;
 }
 const dir=join(homedir(),".travnr-day8-same-calendar-"+head);
 conditionalOwnerPrivateDirectory(dir);
 const save=(key,value)=>conditionalOwnerDurableWrite(join(dir,key+".json"),value);
 const prior=key=>conditionalOwnerReadJson(join(dir,key+".json"));
 const releaseLock=acquireCompletionDay8Lock(dir);
 const fixed={main,pilot:OLD,review:OLD_REVIEW,enabled:"0",shared:"false",claim:undefined};
 const verifyMain=()=>{need(get(ROOT+"/git/ref/heads/main").object.sha===main&&get("repos/HKcode22/TravnrClockRelay/git/ref/heads/main").object.sha===RELAY,"MAIN_DRIFT");};
 const state=x=>{deadline();verifyMain();requireTransferVariables(vars(false),vars(true),x);};
 const quiet=()=>{
  for(const status of active){const q=get(ROOT+"/actions/runs?branch=main&status="+status+"&per_page=100");
   need(Number.isSafeInteger(q.total_count)&&q.total_count>=0&&q.total_count<=100&&Array.isArray(q.workflow_runs)&&q.workflow_runs.length===q.total_count&&new Set(q.workflow_runs.map(r=>r.id)).size===q.total_count,"ACTIVE_CENSUS");
   need(q.workflow_runs.every(r=>r.head_branch==="main"&&typeof r.path==="string"&&!protectedPaths.has(r.path.split("@")[0])),"ADMISSION_OR_PREPARATION_ACTIVE");}
 };
 const budget=async()=>{
  need(typeof process.env.AERODATABOX_API_KEY==="string"&&process.env.AERODATABOX_API_KEY.length>=8,"EXISTING_FREE_ACCOUNT_CREDENTIAL");
  const freeEnv={PATH:process.env.PATH??"",HOME:process.env.HOME??"",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0",AERODATABOX_API_KEY:process.env.AERODATABOX_API_KEY};
  const account=JSON.parse(execFileSync(process.execPath,[join(work,"review-tools/p6_launch_free_account_audit_v39.mjs")],{env:freeEnv,encoding:"utf8",timeout:65000,stdio:["ignore","pipe","pipe"]}));
  const c=await open();let ledger;try{ledger=await readP5BRestBudget(c);}finally{await c.end();}
  verifyCompletionBudget(ledger,account,Date.now());need(ledger.unresolvedDatabaseStops===0,"UNRESOLVED_STOP");
  return Math.min(Date.parse(ledger.observedAtUtc),Date.parse(account.observedAtUtc))+120000;
 };
 const patch=async(k,old,value,env=false)=>{
  deadline();verifyMain();const m=vars(env);
  need(m.get(k)===old,"VARIABLE_EXPECTED_PREDECESSOR");
  await gh(["api","--method","PATCH",ROOT+(env?"/environments/phase6-protected-runtime":"/actions")+"/variables/"+k,"--input","-"],JSON.stringify({name:k,value}));
  need(vars(env).get(k)===value,"VARIABLE_ACK_UNKNOWN_NO_REPLAY");
 };
 try{
  if(mode==="PREFLIGHT"){
   need(!prior("cutover-intent"),"PRIOR_CUTOVER_INTENT_NO_REPLAY");
   const before={...fixed,enabled:"1",shared:"true"};state(before);
   const unused=await inspectDay8TransferState({open,sqlBytes,main:OLD,head});
   const until=await budget();state(before);need(Date.now()<until,"BUDGET_STALE");
   save("cutover-intent",{schema:"v39.phase5b.day8-same-calendar-cutover-intent.v1",head,oldMain:OLD,observedAtUtc:unused.observedAtUtc,previousAuthoritySha256:OLD_REVIEW,automaticRetry:false,ownerApproved:true,independentHumanReview:false});
   console.log(JSON.stringify({status:"EXACT_UNUSED_ORIGINAL_AND_BUDGET_PREFLIGHT_NO_GO",head,counts:unused.counts,phase6PaidGo:false}));return;
  }
  const intent=prior("cutover-intent");
  need(intent?.schema==="v39.phase5b.day8-same-calendar-cutover-intent.v1"&&intent.head===head&&intent.oldMain===OLD&&intent.previousAuthoritySha256===OLD_REVIEW&&intent.ownerApproved===true&&intent.independentHumanReview===false&&intent.automaticRetry===false,"EXACT_CUTOVER_INTENT");
  if(mode==="STAGE"){
   need(!prior("authority-intent")&&!prior("authority-readback"),"PRIOR_AUTHORITY_INTENT_NO_REPLAY");
   state(fixed);quiet();
   const until=await budget();
   const result=await replaceUnusedDay8OwnerAuthorityOnce({open,sqlBytes,main,head,actor:"HKcode22",confirmation:DAY8_SAME_CALENDAR_CONFIRM,
    assertScope:async()=>{state(fixed);quiet();need(Date.now()<until,"BUDGET_STALE");},
    persistIntent:async x=>save("authority-intent",x)});
   need(result.status==="SUCCESSOR_POLICY_COMMITTED_NO_PAID_GO","AUTHORITY_READBACK");
   save("authority-readback",result);
   const review=result.releaseAuthoritySha256,staged={...fixed,pilot:main,review};
   save("stage-variable-intent",{main,head,review,automaticRetry:false});state(fixed);
   await patch(PILOT,OLD,main);await patch(REVIEW,OLD_REVIEW,review);state(staged);
   const context=createConditionalOwnerContext(main,dir,{gh});
   const base=context.guard;context.guard=async()=>{const x=await base();state(staged);return x;};
   const ready=await runConditionalOwnerWorkflow(context,{key:"same-calendar-readiness-"+main,workflow:DAY8_PREPARE_WORKFLOW,inputs:{confirm:DAY8_STAGED_READINESS_CONFIRM},
    job:"protected-main-day8-staged-readiness",steps:["Read exact staged hosted Day8 restricted custody without provider","Upload redacted staged hosted Day8 readiness"],
    artifactName:"day8-hosted-readiness",artifactFile:"day8-hosted-readiness.json",stopAt:Date.parse(DAY8_SAME_CALENDAR_DEADLINE),validateReceipt:(x,p)=>validateDay8StagedReadinessReceipt(x,p,review)});
   need(ready.status==="PROTECTED_WORKFLOW_ARTIFACT_VERIFIED","ACTUAL_STAGED_READINESS");
   save("staged-readiness",ready.receipt);state(staged);
   const actual=await inspectDay8TransferState({open,sqlBytes,main,head,successor:true});need(actual.releaseAuthoritySha256===review,"AUTHORITY_DRIFT");
   const claim=main+":"+main;
   save("claim-intent",{main,head,review,claim,createdAtUtc:new Date().toISOString(),automaticRetry:false});
   deadline();state(staged);need(!vars(false).has(CLAIM)&&!vars(true).has(CLAIM),"CLAIM_ALREADY_PRESENT");
   await gh(["api","--method","POST",ROOT+"/actions/variables","--input","-"],JSON.stringify({name:CLAIM,value:claim}));
   state({...staged,claim});save("claim-readback",{main,head,review,claim,observedAtUtc:new Date().toISOString(),automaticRetry:false});
   console.log(JSON.stringify({status:"SAME_CALENDAR_POLICY_AND_CLAIM_STAGED_NO_PAID_GO",head,main,reviewSha256:review,phase6PaidGo:false}));
   // Existing clock relay may already be preparing the exact new claim. The
   // owner launcher never repeats an existing active or uncertain dispatch.
   const prepared=await runDay8NonpaidPrepareOwner(main,dir,{gh,mode:DAY8_SUCCESSOR_PREPARE_MODE}).catch(e=>{
    if(e?.message==="HOLD_P5B_DAY8_PREPARE_ACTIVE_PREPARATION_NO_CANCEL")return {status:"EXISTING_PREPARATION_ACTIVE_INSPECT_ONLY"};
    throw e;
   });
   save("preparation-observation",prepared);console.log(JSON.stringify(prepared));return;
  }
  const authority=prior("authority-readback"),ready=prior("staged-readiness"),claimed=prior("claim-readback"),review=authority?.releaseAuthoritySha256;
  need(authority?.status==="SUCCESSOR_POLICY_COMMITTED_NO_PAID_GO"&&authority.main===main&&authority.head===head&&hash(review)&&
   claimed?.main===main&&claimed.head===head&&claimed.review===review&&claimed.claim===main+":"+main&&
   ready?.status==="EXACT_STAGED_HOSTED_DAY8_RESTRICTED_READBACK_NO_GO"&&ready.headSha===main&&ready.reviewSha256===review&&Date.now()-Date.parse(ready.observedAtUtc)>=0&&Date.now()-Date.parse(ready.observedAtUtc)<=600000&&!prior("activation-intent"),"ACTUAL_STAGED_RECEIPTS_REQUIRED");
  const staged={...fixed,pilot:main,review,claim:main+":"+main};state(staged);
  // Actual protected job success and independent live genesis readback.
  const signed=await inspectDay8TransferState({open,sqlBytes,main,head,successor:true,requirePublished:true});
  need(signed.releaseAuthoritySha256===review,"AUTHORITY_DRIFT");
  const runs=get(ROOT+"/actions/workflows/"+DAY8_PREPARE_WORKFLOW+"/runs?branch=main&head_sha="+main+"&event=workflow_dispatch&per_page=100");
  need(Number.isSafeInteger(runs.total_count)&&runs.total_count>=1&&runs.total_count<=100&&Array.isArray(runs.workflow_runs)&&runs.workflow_runs.length===runs.total_count,"PREPARATION_HISTORY");
  const eligible=runs.workflow_runs.filter(r=>r.head_sha===main&&r.head_branch==="main"&&r.path===".github/workflows/"+DAY8_PREPARE_WORKFLOW&&r.event==="workflow_dispatch"&&r.run_attempt===1&&r.actor?.login==="HKcode22"&&r.triggering_actor?.login==="HKcode22"&&r.status==="completed"&&r.conclusion==="success"&&Date.parse(r.created_at)>=Math.floor(Date.parse(claimed.observedAtUtc)/1000)*1000);
  let proven=false;
  for(const r of eligible){
   const j=get(ROOT+"/actions/runs/"+r.id+"/jobs?filter=latest&per_page=100");
   if(j.total_count!==4||!Array.isArray(j.jobs)||j.jobs.length!==4)continue;
   const job=j.jobs.find(x=>x.name==="protected-main-one-day-nonpaid");
   if(job?.head_sha===main&&job.run_id===r.id&&job.run_attempt===1&&job.status==="completed"&&job.conclusion==="success"&&
    j.jobs.filter(x=>x!==job).every(x=>x.status==="completed"&&x.conclusion==="skipped")&&DAY8_PREPARE_REQUIRED_STEPS.every(n=>job.steps?.filter(s=>s.name===n&&s.conclusion==="success").length===1)){proven=true;break;}
  }
  need(proven,"ACTUAL_PROTECTED_PREPARATION_EXECUTION_REQUIRED");
  const pin=readFileSync(".replit","utf8").match(/^build = \["bash", "scripts\/v39_phase5_callback_release_v6_reviewed_build_v39\.sh", "([a-f0-9]{40})"\]$/m)?.[1];
  need(code(pin),"V6_SOURCE_PIN");
  execFileSync("bash",["scripts/v39_phase5_callback_release_v6_reviewed_build_v39.sh",pin,"--verify-only"],{env:ghEnv,encoding:"utf8",timeout:20000,stdio:["ignore","pipe","pipe"]});
  const response=await fetch("https://replit-tranvr--hk84164.replit.app/__v39/workspace-runtime",{redirect:"error",signal:AbortSignal.timeout(15000)});
  need(response.ok,"PUBLISHED_RECEIVER_READBACK");
  const x=await response.json();
  need(x.schema==="v39.phase2f-workspace-runtime.v1"&&x.status==="PASS"&&x.git_head===pin&&x.published_deployment===true&&x.runtime_owner_mode==="replit-published-deployment"&&x.gate05_durable_custody_ready===true&&x.provider_mutation===false,"EXACT_PUBLISHED_RECEIVER");
  const until=await budget();state(staged);quiet();
  const final=await inspectDay8TransferState({open,sqlBytes,main,head,successor:true,requirePublished:true});
  need(final.releaseAuthoritySha256===review&&Date.now()<until&&Date.now()-Date.parse(ready.observedAtUtc)<=600000,"READINESS_OR_BUDGET_STALE");
  save("activation-intent",{main,head,review,claim:claimed.claim,readinessRunId:ready.runId,sourcePin:pin,automaticRetry:false});
  deadline();await patch(SHARED,"false","true");
  if(vars(true).has(SHARED))await patch(SHARED,"false","true",true);
  state({...staged,shared:"true"});need(Date.now()<until,"BUDGET_STALE");
  await patch(ENABLE,"0","1");state({...staged,shared:"true",enabled:"1"});
  const out={status:"BOUNDED_SAME_CALENDAR_SUCCESSOR_ARMED_NOT_COLLECTION_PROOF",main,head,reviewSha256:review,originalCalendarPreserved:true,maximumApiUnits:32,providerPaidGets:0,phase6PaidGo:false};
  save("activation-readback",out);console.log(JSON.stringify(out));
 }finally{releaseLock();}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(e=>{console.error(/^(HOLD_DAY8|HOLD_P5B|HOLD_P6)_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_DAY8_SAME_CALENDAR_REDACTED_INSPECT_NO_REPLAY");process.exitCode=2;});
