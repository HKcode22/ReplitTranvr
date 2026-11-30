// I155/T152: the latest pause is an audit-only continuation, never a restart
// of the completed release, migration or historical commissioning workflow.
import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,readFileSync,readdirSync,writeFileSync,rmSync,lstatSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {PAUSED_AUDIT_MODE,PAUSED_AUDIT_MAIN,PAUSED_AUDIT_REVIEWED_HEAD,PAUSED_AUDIT_RELAY,
 PAUSED_AUDIT_RELAY_HEAD,PAUSED_AUDIT_COMMISSION_RUN,runPausedProductionAudit,readPausedAuditVariables,
 executePausedAuditHelper} from "../scripts/v39_phase5b_paused_production_audit_owner.mjs";

const root=dirname(dirname(fileURLToPath(import.meta.url))),script=join(root,"scripts/v39_phase5b_paused_production_audit_owner.mjs");
const target="HKcode22/ReplitTranvr",relay="HKcode22/TravnrClockRelay",env="phase6-protected-runtime";
const keys=["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"];
const legacy=["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED"];
const initial=Date.parse("2026-12-01T12:00:00.000Z"),at=new Date(initial).toISOString();
function paused(mode,active=[]){return {
 schema:"v39.phase5b.scientific-pause-receipt.v1",mode,
 status:mode.startsWith("PAUSE_")?"NEW_PAID_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_PAUSED":"PAUSED_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_VERIFIED_READONLY",
 targetMainSha:PAUSED_AUDIT_MAIN,relayMainSha:PAUSED_AUDIT_RELAY,allowedPreviousTargetMainSha:null,
 runtimePinConvergenceCertified:true,existingProtectedOverridesVerified:true,retentionAndRuntimePinsPreserved:true,
 pausedVariables:keys,publicationPauseScope:"FUTURE_SOURCE_DAY_PREPARATION_ONLY",nativePostPublisher:"UNCHANGED_BY_THIS_HELPER",
 snapshotOnly:true,drainCompletionGuaranteed:false,alreadyAdmittedWorkMayStillExecute:true,cutoverReadinessCertified:false,
 automaticResume:false,githubDispatches:0,cancelledRuns:0,providerCalls:0,databaseWrites:0,policyBytesChanged:false,phase6PaidGo:false,
 githubVariableWritesAttempted:0,githubVariableWritesConfirmed:0,activeBefore:active,activeAfter:active,drainState:active.length?"DRAINING":"QUIESCENT",observedAtUtc:at};}
function historical(state="ABSENT"){return {
 status:"CONDITIONAL_POST_COMMISSION_EVIDENCE_RECONCILED_NO_GO",mode:"READ_ONLY_HISTORICAL_RECONCILIATION",
 reviewedMainSha:PAUSED_AUDIT_MAIN,runId:PAUSED_AUDIT_COMMISSION_RUN,protectedJobId:141121432200,
 historicalEvidenceVerified:true,currentActivationState:state,currentPublicActivationVerified:state==="ACTIVE_PUBLIC_PINS",
 actualReadinessObservedAtUtc:"2026-11-28T21:00:00.000Z",observedAtUtc:at,readinessReverified:false,readOnly:true,
 variableWrites:0,workflowDispatches:0,providerCalls:0,databaseWrites:0,secretReads:0,secretWrites:0,phase6PaidGo:false,scientificFamilyClosureGranted:false};}
function fixture({activation="ABSENT",alterGet,alterPause,reconcileError,alterCommission,active=[]}={}){
 const calls=[],saved=[],scope={mode:PAUSED_AUDIT_MODE,priorReceiptDirectory:"/tmp/old-986",auditDirectory:"/tmp/new-audit",pauseFile:"/tmp/immutable-pause.sh"};
 const states={
  [target]:{main:PAUSED_AUDIT_MAIN,head:PAUSED_AUDIT_REVIEWED_HEAD,previous:"86fac97f769c8fb3f4cc59ba0c0cca0c617b4269",pr:986,tree:"1".repeat(40)},
  [relay]:{main:PAUSED_AUDIT_RELAY,head:PAUSED_AUDIT_RELAY_HEAD,previous:"2d96b22345908aa4334335aa899aec71b2fec2cb",pr:32,tree:"2".repeat(40)}
 };
 const vars={repo:Object.fromEntries([...keys,...legacy].map(k=>[k,"false"])),env:{[keys[0]]:"false"}};
 for(let i=0;i<30;i++)vars.repo["UNRELATED_"+i]="UNEXPECTED_VALUE_MUST_NOT_BE_PRINTED";
 const ports={now:()=>initial,save:async(name,value)=>saved.push({name,value:structuredClone(value)}),
  gh:async args=>{
   assert.deepEqual(args.slice(0,3),["api","--method","GET"]);assert.equal(args.length,4);const path=args[3];calls.push({get:path});let result;
   if(path==="user")result={login:"HKcode22"};
   else for(const [repo,s] of Object.entries(states)){
    const base="repos/"+repo;
    if(path===base+"/git/ref/heads/main")result={object:{sha:s.main}};
    else if(path===base+"/pulls/"+s.pr)result={number:s.pr,state:"closed",merged:true,merge_commit_sha:s.main,
     head:{sha:s.head,repo:{full_name:repo}},base:{ref:"main",repo:{full_name:repo}}};
    else if(path===base+"/git/commits/"+s.main)result={sha:s.main,tree:{sha:s.tree},parents:[{sha:s.previous},{sha:s.head}]};
    else if(path===base+"/git/commits/"+s.head)result={sha:s.head,tree:{sha:s.tree}};
   }
   if(path.includes("/variables?")){
    const rows=Object.entries(path.includes("/environments/")?vars.env:vars.repo).map(([name,value])=>({name,value}));
    const page=Number(path.match(/&page=(\d+)$/)?.[1]);assert.match(path,/\?per_page=30&page=/);
    result={total_count:rows.length,variables:rows.slice((page-1)*30,page*30)};
   }
   assert.notEqual(result,undefined,"unexpected GET "+path);
   if(alterGet)alterGet(path,result,calls);return result;
  },
  pause:async request=>{calls.push({pause:request});const result=paused(request.mode,active);if(alterPause)alterPause(request,result,calls);return result;},
  reconcile:async(head,directory,runId,opts)=>{
   calls.push({reconcile:{head,directory,runId}});
   assert.equal(head,PAUSED_AUDIT_MAIN);assert.equal(directory,"/tmp/old-986/commission");assert.equal(runId,PAUSED_AUDIT_COMMISSION_RUN);
   if(reconcileError)throw Error(reconcileError);
   const result=historical(activation);if(alterCommission)await alterCommission(result,opts);return result;
  }
 };
 return {scope,ports,calls,saved,vars,run:()=>runPausedProductionAudit(scope,ports)};
}

test("T152 completed #986/#32 and dated commissioning yield a paid-paused NO_GO audit with no replay",async()=>{
 const f=fixture(),out=await f.run();
 assert.equal(out.status,"PAUSED_PRODUCTION_AUDIT_COMPLETE_NO_GO");assert.equal(out.paidPauseVerified,true);
 assert.equal(out.actualMainSha,PAUSED_AUDIT_MAIN);assert.equal(out.relayMainSha,PAUSED_AUDIT_RELAY);
 assert.equal(out.historicalCommission.currentActivationState,"ABSENT");assert.equal(out.historicalCommission.currentPublicActivationVerified,false);
 assert.equal(out.historicalCommission.actualReadinessObservedAtUtc,"2026-11-28T21:00:00.000Z");
 assert.equal(out.currentScientificReadinessCertified,false);assert.deepEqual(out.scientificFamiliesClosed,[]);
 for(const key of ["alreadyCompletedReleaseOperationsRepeated","migrationsAttempted","githubDispatches","cancelledRuns","providerCalls","databaseReads","databaseWrites","conditionalActivationWrites","paidWindowWaits","priorReceiptsDeleted"])assert.equal(out[key],0);
 assert.equal(out.phase6PaidGo,false);assert.equal(out.automaticResume,false);assert.equal(out.priorReceiptDirectoryReadOnly,true);
 assert.deepEqual(f.calls.filter(x=>x.pause).map(x=>x.pause.mode),["PAUSE_NEW_PAID_ADMISSIONS_AND_FUTURE_PUBLICATION","VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION"]);
 assert.equal(f.calls.filter(x=>x.reconcile).length,1);assert(f.calls.findIndex(x=>x.pause)<f.calls.findIndex(x=>x.reconcile));
 assert.deepEqual(f.saved.map(x=>x.name),["ALREADY_MERGED_RELEASES_READONLY","PAUSE_INITIAL","ROUTE_FLAGS_INITIAL","HISTORICAL_COMMISSION_READONLY","PAUSE_FINAL","PAUSED_PRODUCTION_AUDIT"]);
 assert.doesNotMatch(JSON.stringify(out),/UNEXPECTED_VALUE_MUST_NOT_BE_PRINTED/);
});
test("T152 the existing pause helper may idempotently disable only its six existing route values",async()=>{
 const f=fixture({alterPause:(request,result)=>{if(request.mode.startsWith("PAUSE_")){result.githubVariableWritesAttempted=6;result.githubVariableWritesConfirmed=6;}}});
 const out=await f.run();assert.equal(out.githubVariableWritesAttempted,6);assert.equal(out.githubVariableWritesConfirmed,6);
 assert.equal(out.conditionalActivationWrites,0);assert.equal(out.phase6PaidGo,false);
});
test("T152 admitted children remain a draining snapshot and never trigger cancellation or paid waiting",async()=>{
 const active=[{id:99,path:".github/workflows/phase5-one-signed-day-source-child-dispatch.yml",status:"in_progress",createdAtUtc:at}];
 const out=await fixture({active}).run();assert.equal(out.status,"PAUSED_PRODUCTION_AUDIT_COMPLETE_NO_GO");
 assert.equal(out.activeSnapshot.drainState,"DRAINING");assert.deepEqual(out.activeSnapshot.active,active);
 assert.equal(out.activeSnapshot.drainCompletionGuaranteed,false);assert.equal(out.paidWindowWaits,0);
});
for(const activation of ["ABSENT","INACTIVE","COMMITMENT_ONLY","ACTIVE_PUBLIC_PINS"])test("T152 historical "+activation+" stays distinct from scientific readiness",async()=>{
 const out=await fixture({activation}).run();assert.equal(out.historicalCommission.currentActivationState,activation);
 assert.equal(out.historicalCommission.currentPublicActivationVerified,activation==="ACTIVE_PUBLIC_PINS");
 assert.equal(out.currentScientificReadinessCertified,false);assert.equal(out.phase6PaidGo,false);assert.equal(out.conditionalActivationWrites,0);
});
test("T152 missing ACK holds historical commissioning but still completes final pause verification without retry",async()=>{
 const f=fixture({reconcileError:"HOLD_P5B_CONDITIONAL_POST_OWNER_READONLY_ACK_REQUIRED"}),out=await f.run();
 assert.equal(out.status,"PAID_PAUSE_VERIFIED_COMMISSION_RECONCILIATION_HOLD_NO_GO");assert.equal(out.paidPauseVerified,true);
 assert.equal(out.historicalCommission.historicalEvidenceVerified,false);assert.equal(out.historicalCommission.currentActivationState,"UNVERIFIED");
 assert.equal(f.calls.filter(x=>x.reconcile).length,1);assert.equal(f.calls.filter(x=>x.pause).length,2);
 assert.equal(out.automaticRetry,false);assert.equal(out.githubDispatches,0);
});
test("T152 unknown historical errors are redacted and never reported as evidence",async()=>{
 const out=await fixture({reconcileError:"postgres://PRIVATE_SECRET@example.invalid/private"}).run();
 assert.equal(out.historicalCommission.historicalEvidenceVerified,false);assert.doesNotMatch(JSON.stringify(out),/PRIVATE_SECRET|postgres:/);
});
test("T152 the imported reconciliation capability is GET-only even if a changed helper attempts activation",async()=>{
 const f=fixture({alterCommission:async(_,ports)=>ports.gh(["api","--method","PATCH","repos/"+target+"/actions/variables/forbidden"],"{}")});
 const out=await f.run();assert.equal(out.historicalCommission.historicalEvidenceVerified,false);
 assert.match(out.historicalCommission.reason,/GET_ONLY_BOUNDARY/);assert(f.calls.every(x=>!x.get||!x.get.includes("forbidden")));
});
for(const [label,change,reason] of [
 ["wrong owner",(path,x)=>{if(path==="user")x.login="other";},"OWNER_LOGIN"],
 ["new actual main",(path,x)=>{if(path.endsWith("ReplitTranvr/git/ref/heads/main"))x.object.sha="a".repeat(40);},"CURRENT_MAIN_DRIFT"],
 ["unmerged target",(path,x)=>{if(path.endsWith("/pulls/986"))x.merged=false;},"MERGED_RELEASE_IDENTITY"],
 ["relay head",(path,x)=>{if(path.endsWith("/pulls/32"))x.head.sha="a".repeat(40);},"MERGED_RELEASE_IDENTITY"],
 ["different merged tree",(path,x)=>{if(path.endsWith("/git/commits/"+PAUSED_AUDIT_MAIN))x.tree.sha="a".repeat(40);},"MERGED_RELEASE_TREE_AND_PARENTS"],
 ["different relay parent",(path,x)=>{if(path.endsWith("/git/commits/"+PAUSED_AUDIT_RELAY))x.parents[0].sha="a".repeat(40);},"MERGED_RELEASE_TREE_AND_PARENTS"]
])test("T152 refuses "+label+" before pause or any historical continuation",async()=>{
 const f=fixture({alterGet:change});await assert.rejects(f.run(),new RegExp(reason));assert(!f.calls.some(x=>x.pause||x.reconcile));
});
for(const [label,change,reason] of [
 ["retention drift",x=>{x.retentionAndRuntimePinsPreserved=false;},"PAUSE_READBACK_SCOPE"],
 ["unknown pause write",x=>{x.githubVariableWritesAttempted=1;},"PAUSE_WRITE_ACCOUNTING"],
 ["unexpected seventh write",x=>{x.githubVariableWritesAttempted=7;x.githubVariableWritesConfirmed=7;},"PAUSE_WRITE_ACCOUNTING"],
 ["mixed runtime pins",x=>{x.runtimePinConvergenceCertified=false;},"PAUSE_READBACK_SCOPE"],
 ["quiet false claim",x=>{x.drainState="DRAINING";},"PAUSE_SNAPSHOT"]
])test("T152 refuses "+label+" without reaching commissioning",async()=>{
 const f=fixture({alterPause:(_,x)=>change(x)});await assert.rejects(f.run(),new RegExp(reason));assert(!f.calls.some(x=>x.reconcile));
});
test("T152 final verification must remain read-only and all pins and flags must remain exact",async()=>{
 const f=fixture({alterPause:(request,x)=>{if(request.mode.startsWith("VERIFY_")){x.githubVariableWritesAttempted=1;x.githubVariableWritesConfirmed=1;}}});
 await assert.rejects(f.run(),/PAUSE_WRITE_ACCOUNTING/);assert(!f.saved.some(x=>x.name==="PAUSED_PRODUCTION_AUDIT"));
 const drift=fixture({alterGet:(path,x,calls)=>{if(path.endsWith("ReplitTranvr/git/ref/heads/main")&&calls.some(c=>c.reconcile))x.object.sha="a".repeat(40);}});
 await assert.rejects(drift.run(),/CURRENT_MAIN_DRIFT/);assert(!drift.saved.some(x=>x.name==="PAUSED_PRODUCTION_AUDIT"));
});
test("T152 current broad parents, protected shadows and legacy paid routes cannot be silently ignored",async()=>{
 for(const [scope,key,value,reason] of [["repo",keys[0],"true","PAID_OR_PREPARATION_ROUTE_DRIFT"],["env",keys[2],"true","PAID_OR_PREPARATION_ROUTE_DRIFT"],["repo",legacy[0],"true","LEGACY_PAID_PARENT_DRIFT"],["env",legacy[1],"UNEXPECTED_VALUE_MUST_NOT_BE_PRINTED","LEGACY_PAID_PARENT_DRIFT"]]){
  const f=fixture();f.vars[scope][key]=value;await assert.rejects(f.run(),new RegExp(reason));assert(!f.calls.some(x=>x.reconcile));
 }
 const f=fixture();for(const k of legacy)delete f.vars.repo[k];const out=await f.run();assert.equal(out.actualRouteFlags.repository[legacy[0]],null);
});
test("T152 complete 30-row pages are required; incomplete, duplicate and changing totals are not absence",async()=>{
 const get=async path=>{const page=Number(path.match(/page=(\d+)$/)[1]);return {total_count:31,variables:Array.from({length:page===1?30:1},(_,i)=>({name:"K"+((page-1)*30+i),value:"false"}))};};
 const v=await readPausedAuditVariables(get,target,env);assert.equal(v.size,31);
 for(const bad of [async()=>({total_count:1,variables:[]}),async()=>({total_count:2,variables:[{name:"X",value:"0"},{name:"X",value:"0"}]}),
  async path=>{const x=await get(path);if(path.endsWith("page=2"))x.total_count=32;return x;}])
  await assert.rejects(readPausedAuditVariables(bad,target,env),/VARIABLE_PAGE|VARIABLE_SET/);
});
test("T152 original receipt tree and new audit tree must not overlap",async()=>{
 for(const auditDirectory of ["/tmp/old-986","/tmp/old-986/new","/tmp/old-986/..new","/tmp"]){
  const f=fixture();f.scope.auditDirectory=auditDirectory;await assert.rejects(f.run(),/ARGUMENTS/);assert.equal(f.calls.length,0);
 }
});

test("T152 the actual subprocess strips database/provider/signer/preload environments and captures bounded JSON privately",async()=>{
 const d=mkdtempSync(join(tmpdir(),"p5b-paused-env-"));
 try{
  const probe=join(d,"probe.sh"),log=join(d,"pause.log");
  writeFileSync(probe,"#!/usr/bin/env bash\nset -euo pipefail\nfor key in DATABASE_URL V39_DATABASE_RUNTIME_URL AERODATABOX_API_KEY RAPIDAPI_KEY PRE_SIGNING_KEY POST_SIGNING_KEY NODE_OPTIONS NODE_PATH BASH_ENV; do [[ ! -v $key ]] || exit 90; done\n[[ $GH_TOKEN == TEST_ONLY && $GH_HOST == github.com && $ADB_AUTO_COLLECT == 0 && $V39_PHASE6_PROCESS_ARMED == 0 && $V39_PHASE6_OWNER_APPROVED == 0 ]]\nprintf '%s\\n' '{\"status\":\"SCOPED_ONLY\"}'\n",{mode:0o600});
  const ambient={PATH:process.env.PATH,HOME:d,GH_TOKEN:"TEST_ONLY",GH_HOST:"untrusted.invalid",DATABASE_URL:"OWNER_SECRET",V39_DATABASE_RUNTIME_URL:"RUNTIME_SECRET",
   AERODATABOX_API_KEY:"PROVIDER_SECRET",RAPIDAPI_KEY:"OTHER_SECRET",PRE_SIGNING_KEY:"PRE_SECRET",POST_SIGNING_KEY:"POST_SECRET",NODE_OPTIONS:"--require=forbidden",NODE_PATH:"/forbidden",BASH_ENV:"/forbidden"};
  const out=await executePausedAuditHelper({mode:"unused",file:probe,main:PAUSED_AUDIT_MAIN,relay:PAUSED_AUDIT_RELAY},ambient,log);
  assert.equal(out.status,"SCOPED_ONLY");assert.doesNotMatch(readFileSync(log,"utf8"),/SECRET|forbidden/);
 }finally{rmSync(d,{recursive:true,force:true});}
});

test("T152 CLI rejects modified pause bytes and receipt overlap before remote access, preserving old files byte-for-byte",()=>{
 const d=mkdtempSync(join(tmpdir(),"p5b-paused-cli-"));
 try{
  const prior=join(d,".phase5b-production-evidence-986",PAUSED_AUDIT_REVIEWED_HEAD),commission=join(prior,"commission"),pause=join(d,"pause.sh");
  mkdirSync(commission,{recursive:true,mode:0o700});writeFileSync(join(commission,"conditional-post-commission-ack.json"),'{"historical":"unchanged"}\n',{mode:0o600});
  const original=readFileSync(join(commission,"conditional-post-commission-ack.json"));writeFileSync(pause,"echo unsafe\n");
  const run=audit=>spawnSync(process.execPath,[script,PAUSED_AUDIT_MODE,prior,audit,pause],{encoding:"utf8",timeout:10000,env:{PATH:process.env.PATH,HOME:d}});
  const overlap=run(join(prior,"audit"));assert.equal(overlap.status,2);assert.match(overlap.stderr,/RECEIPT_DIRECTORIES/);
  const modified=run(join(d,"new-audit"));assert.equal(modified.status,2);assert.match(modified.stderr,/IMMUTABLE_PAUSE_HELPER/);
  assert.deepEqual(readFileSync(join(commission,"conditional-post-commission-ack.json")),original);assert.deepEqual(readdirSync(commission),["conditional-post-commission-ack.json"]);
  assert(!readdirSync(d).includes("new-audit"));
 }finally{rmSync(d,{recursive:true,force:true});}
});

// Exercise the real CLI, real immutable pause shell, real scoped gh launcher
// and durable receipt writer together. The original commission verification
// has its own artifact/ZIP integration tests; only that result is substituted
// here. All GitHub API responses are local and every request is recorded.
function fullCli(initiallyEnabled){
 const d=mkdtempSync(join(tmpdir(),"p5b-paused-full-"));
 try{
  const home=join(d,"home"),bin=join(d,"bin"),materialized=join(d,"reviewed"),scripts=join(materialized,"scripts");
  for(const p of [home,bin,scripts])mkdirSync(p,{recursive:true,mode:0o700});
  const prior=join(home,".phase5b-production-evidence-986",PAUSED_AUDIT_REVIEWED_HEAD),commission=join(prior,"commission");
  mkdirSync(commission,{recursive:true,mode:0o700});
  const originalFiles={"V0116.json":"{\"status\":\"V0116_INSTALLED_EXACT_NO_GO\"}\n",
   "commission/conditional-post-commission-intent.json":"{\"historicalIntent\":true}\n",
   "commission/conditional-post-commission-ack.json":"{\"runId\":46193071338}\n"};
  for(const [p,bytes] of Object.entries(originalFiles))writeFileSync(join(prior,p),bytes,{mode:0o600});
  writeFileSync(join(scripts,"v39_phase5b_paused_production_audit_owner.mjs"),readFileSync(script),{mode:0o600});
  const review="data-collection/phase5b/reviews/2026-11-28_CONDITIONAL_POST_TECHNICAL_SCOPE.json",sql="migrations/staged/V0116__phase7_conditional_schedule_settlement_v39.sql";
  for(const p of [review,sql]){mkdirSync(dirname(join(materialized,p)),{recursive:true,mode:0o700});writeFileSync(join(materialized,p),readFileSync(join(root,p)),{mode:0o600});}
  writeFileSync(join(scripts,"v39_phase5b_conditional_post_commission_owner.mjs"),
   "export {conditionalOwnerGh,conditionalOwnerGithubEnv,conditionalOwnerDurableWrite,CONDITIONAL_REVIEW_PATH,CONDITIONAL_MIGRATION_PATH} from "+JSON.stringify(join(root,"scripts/v39_phase5b_conditional_post_commission_owner.mjs"))+";\n"+
   "export async function reconcileConditionalPostCommissionEvidence(head,directory,expectedRunId,{gh}) { if(head!=="+JSON.stringify(PAUSED_AUDIT_MAIN)+"||expectedRunId!==46193071338)throw Error('HOLD_P5B_CONDITIONAL_POST_OWNER_SCOPE'); await gh(['api','--method','GET','user']); return "+JSON.stringify(historical())+"; }\n",{mode:0o600});
  const pause=join(d,"pause.sh");writeFileSync(pause,readFileSync(join(root,"tests/fixtures/phase5b_scientific_pause_c47c4d68.sh")),{mode:0o600});
  const targetVars={P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:PAUSED_AUDIT_MAIN,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:PAUSED_AUDIT_MAIN,P7_EXPIRY_APPROVED_MAIN_SHA:PAUSED_AUDIT_MAIN,
   P6_FULL_RETENTION_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P7_EXPIRY_ENABLED:"true",
   P5_PRIMARY_FIDS_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER",P6_PRIVATE_EPOCH_EXPIRY_MODE:"APPLY_DUE_ONLY",
   P6_PRIVATE_EPOCH_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER",P7_EXPIRY_APPROVAL:"APPLY_P7_DUE_ONLY_NO_PROVIDER",
   P6_ROLLING_CONTROLLER_ENABLED:"1",P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0",
   ...Object.fromEntries([...keys,...legacy].map(k=>[k,initiallyEnabled&&[keys[0],keys[2]].includes(k)?"true":"false"]))};
  const vars={"target/repo":targetVars,["target/"+env]:{[keys[0]]:initiallyEnabled?"true":"false"},
   "relay/repo":{P6_RELAY_APPROVED_EXECUTABLE_SHA:PAUSED_AUDIT_RELAY,TRAVNR_APPROVED_TARGET_MAIN_SHA:PAUSED_AUDIT_MAIN,TRAVNR_RELAY_ROLLING_ROUTE:"INDEPENDENT_WAKE",TRAVNR_RELAY_PRIMARY_ENABLED:"1",TRAVNR_RELAY_ROLLING_ENABLED:"1"}};
  for(const name of ["travnr-target-forward","travnr-cron-audit","travnr-cron-management","travnr-cron-lease-renewal"])vars["relay/"+name]={};
  const stateFile=join(d,"state.json"),state={vars,calls:[],writes:[],main:PAUSED_AUDIT_MAIN,relay:PAUSED_AUDIT_RELAY,head:PAUSED_AUDIT_REVIEWED_HEAD,relayHead:PAUSED_AUDIT_RELAY_HEAD};
  writeFileSync(stateFile,JSON.stringify(state),{mode:0o600});
  writeFileSync(join(bin,"gh"),"#!"+process.execPath+"\n"+String.raw`
const fs=require('node:fs'),file=STATE_FILE,s=JSON.parse(fs.readFileSync(file,'utf8')),a=process.argv.slice(2);
s.calls.push(a);
const forbidden=['DATABASE_URL','V39_DATABASE_RUNTIME_URL','AERODATABOX_API_KEY','RAPIDAPI_KEY','PRE_SIGNING_KEY','POST_SIGNING_KEY','NODE_OPTIONS','NODE_PATH','BASH_ENV'];
function done(result,code=0){fs.writeFileSync(file,JSON.stringify(s));if(result!==undefined)process.stdout.write(typeof result==='string'?result+'\n':JSON.stringify(result)+'\n');process.exit(code);}
if(forbidden.some(k=>process.env[k])||process.env.GH_HOST!=='github.com'||process.env.GH_TOKEN!=='TEST_ONLY')done(undefined,92);
if(a[0]==='variable'&&a[1]==='set'){
 const key=a[2],environment=a.indexOf('--env'),scope='target/'+(environment<0?'repo':a[environment+1]);
 if(a[a.indexOf('-R')+1]!=='HKcode22/ReplitTranvr'||a[a.indexOf('--body')+1]!=='false'||!['P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED','P6_PRIVATE_POST_PARENT_ENABLED','P6_NONPAID_SOURCE_SCHEDULE_ENABLED'].includes(key))done(undefined,93);
 s.writes.push({scope,key,value:'false'});s.vars[scope][key]='false';done();
}
if(a[0]!=='api'||a.includes('--method')&&a[a.indexOf('--method')+1]!=='GET')done(undefined,94);
const p=a.find(x=>x==='user'||x.startsWith('repos/')),q=a.indexOf('--jq');
if(p==='user')done(q<0?{login:'HKcode22'}:'HKcode22');
const r=p.includes('/ReplitTranvr/')?'target':'relay',repo='HKcode22/'+(r==='target'?'ReplitTranvr':'TravnrClockRelay'),main=r==='target'?s.main:s.relay,head=r==='target'?s.head:s.relayHead,pr=r==='target'?986:32,tree=(r==='target'?'1':'2').repeat(40);
if(p.endsWith('/git/ref/heads/main'))done(q<0?{object:{sha:main}}:main);
if(p.endsWith('/pulls/'+pr))done({number:pr,state:'closed',merged:true,merge_commit_sha:main,head:{sha:head,repo:{full_name:repo}},base:{ref:'main',repo:{full_name:repo}}});
if(p.endsWith('/git/commits/'+head))done({sha:head,tree:{sha:tree}});
if(p.endsWith('/git/commits/'+main))done({sha:main,tree:{sha:tree},parents:[{sha:r==='target'?'86fac97f769c8fb3f4cc59ba0c0cca0c617b4269':'2d96b22345908aa4334335aa899aec71b2fec2cb'},{sha:head}]});
if(p.includes('/variables?')){
 const environment=p.match(/\/environments\/([^/]+)\/variables/),entries=Object.entries(s.vars[r+'/'+(environment?environment[1]:'repo')]).map(([name,value])=>({name,value}));
 if(a.includes('--slurp'))done([{total_count:entries.length,variables:entries}]);
 const page=Number(p.match(/&page=(\d+)$/)[1]);done({total_count:entries.length,variables:entries.slice((page-1)*30,page*30)});
}
if(p.includes('/actions/runs?'))done({total_count:0,workflow_runs:[]});
done(undefined,95);
`.replace("STATE_FILE",JSON.stringify(stateFile)),{mode:0o700});
  const audit=join(home,"new-paused-audit");
  const result=spawnSync(process.execPath,[join(scripts,"v39_phase5b_paused_production_audit_owner.mjs"),PAUSED_AUDIT_MODE,prior,audit,pause],
   {encoding:"utf8",timeout:60000,cwd:d,env:{PATH:bin+":"+process.env.PATH,HOME:home,GH_TOKEN:"TEST_ONLY",GH_HOST:"wrong.invalid",
    DATABASE_URL:"OWNER_SECRET",AERODATABOX_API_KEY:"PROVIDER_SECRET",RAPIDAPI_KEY:"OTHER_SECRET",PRE_SIGNING_KEY:"PRE_SECRET",POST_SIGNING_KEY:"POST_SECRET",
    NODE_OPTIONS:"--no-warnings",NODE_PATH:"/forbidden",BASH_ENV:"/forbidden"}});
  assert.equal(result.status,0,result.stdout+result.stderr);const out=JSON.parse(result.stdout),actual=JSON.parse(readFileSync(stateFile,"utf8"));
  assert.equal(out.status,"PAUSED_PRODUCTION_AUDIT_COMPLETE_NO_GO");assert.equal(out.githubVariableWritesConfirmed,initiallyEnabled?3:0);
  assert.equal(actual.writes.length,initiallyEnabled?3:0);assert.equal(out.conditionalActivationWrites,0);assert.equal(out.githubDispatches,0);
  assert(actual.calls.every(a=>a[0]==="api"||a[0]==="variable"&&a[1]==="set"));
  for(const [p,bytes] of Object.entries(originalFiles))assert.equal(readFileSync(join(prior,p),"utf8"),bytes);
  assert.deepEqual(readdirSync(prior).sort(),["V0116.json","commission"]);assert.equal(readdirSync(commission).length,2);
  assert.equal(lstatSync(audit).mode&0o077,0);assert(readdirSync(audit).includes("PAUSED_PRODUCTION_AUDIT.json"));
  for(const p of readdirSync(audit))assert.equal(lstatSync(join(audit,p)).mode&0o077,0);
  assert.doesNotMatch(result.stdout+result.stderr,/OWNER_SECRET|PROVIDER_SECRET|PRE_SECRET|POST_SECRET|forbidden/);
  assert.equal(actual.vars["target/repo"].P7_EXPIRY_ENABLED,"true");assert.equal(actual.vars["relay/repo"].TRAVNR_RELAY_PRIMARY_ENABLED,"1");
 }finally{rmSync(d,{recursive:true,force:true});}
}
test("T152 actual CLI audit with already paused real helper performs zero remote writes and preserves all old receipts",()=>fullCli(false));
test("T152 actual CLI audit converges only enabled existing pause flags and preserves retention, releases and old receipts",()=>fullCli(true));
