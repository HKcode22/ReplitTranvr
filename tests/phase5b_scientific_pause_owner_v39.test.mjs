// I141/T137: exercise the complete owner helper with persistent gh metadata
// and mutations. No credentials, database, provider, or actual GitHub access.
import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,delimiter} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

const script=fileURLToPath(new URL("../scripts/v39_phase5b_scientific_pause_owner.sh",import.meta.url));
const main="697501b9443837018414082434cbe798ab835f92";
const relay="2d96b22345908aa4334335aa899aec71b2fec2cb";
const mode="PAUSE_NEW_PAID_ADMISSIONS_AND_FUTURE_PUBLICATION";
const protectedScope="target/phase6-protected-runtime";
const keys=["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"];
const row=(id,path,status="in_progress")=>({id,path:`.github/workflows/${path}`,status,head_branch:"main",created_at:"2026-11-28T08:00:00Z"});
function fixture(){
 const target={P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:main,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:main,P7_EXPIRY_APPROVED_MAIN_SHA:main,
  [keys[0]]:"true",[keys[1]]:"false",[keys[2]]:"true",P5_AUTO_SOURCE_DISPATCH_ENABLED:"false",
  P6_FULL_RETENTION_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P7_EXPIRY_ENABLED:"true",
  P5_PRIMARY_FIDS_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER",P6_PRIVATE_EPOCH_EXPIRY_MODE:"APPLY_DUE_ONLY",
  P6_PRIVATE_EPOCH_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER",P7_EXPIRY_APPROVAL:"APPLY_P7_DUE_ONLY_NO_PROVIDER",
  P6_ROLLING_CONTROLLER_ENABLED:"1",P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0"};
 const vars={"target/repo":target,[protectedScope]:{[keys[0]]:"true",[keys[1]]:"false",[keys[2]]:"true",P7_EXPIRY_ENABLED:"true"},
  "relay/repo":{P6_RELAY_APPROVED_EXECUTABLE_SHA:relay,TRAVNR_APPROVED_TARGET_MAIN_SHA:main,TRAVNR_RELAY_PRIMARY_ENABLED:"1",TRAVNR_RELAY_ROLLING_ENABLED:"1",TRAVNR_RELAY_ROLLING_ROUTE:"INDEPENDENT_WAKE"}};
 for(const name of ["travnr-target-forward","travnr-cron-audit","travnr-cron-management","travnr-cron-lease-renewal"])vars[`relay/${name}`]={};
 return {main,relay,vars,writes:[],calls:[],metadataReads:{},targetMainReads:0,runReads:0,config:{},active:[]};
}
const mock=String.raw`#!/usr/bin/env node
const fs=require("node:fs");
const file=process.env.MOCK_GH_STATE;
const s=JSON.parse(fs.readFileSync(file,"utf8"));
const a=process.argv.slice(2),c=s.config;s.calls.push(a);
function done(value,code=0){fs.writeFileSync(file,JSON.stringify(s));if(value!==undefined)process.stdout.write(typeof value==="string"?value+"\n":JSON.stringify(value)+"\n");process.exit(code);}
function fail(){process.stderr.write("WITHHELD_API_SECRET_SENTINEL\n");done(undefined,5);}
if(a[0]==="api"){
 const endpoint=a.find(x=>x==="user"||x.startsWith("repos/"));
 if(endpoint==="user")done(c.owner??"HKcode22");
 if(endpoint.endsWith("/git/ref/heads/main")){
  if(endpoint.includes("/ReplitTranvr/")){s.targetMainReads++;done(c.initialMainDrift||(c.mainDriftAfterWrites&&s.writes.length>0)||(c.mainDriftBeforeWrite&&s.targetMainReads>=2)?"c".repeat(40):s.main);}
  done(s.relay);
 }
 if(endpoint.includes("/compare/")){
  const repo=endpoint.includes("/ReplitTranvr/")?"target":"relay";
  const [previous,current]=endpoint.split("/compare/")[1].split("...");
  if(current!==(repo==="target"?s.main:s.relay)||!/^([a-f0-9]{40})$/.test(previous))fail();
  const ok=c.ancestryFault!==repo;
  done({status:ok?"ahead":"diverged",ahead_by:1,behind_by:ok?0:1,base_commit:{sha:previous},merge_base_commit:{sha:ok?previous:"f".repeat(40)}});
 }
 if(endpoint.includes("/variables?")){
  const repo=endpoint.includes("/ReplitTranvr/")?"target":"relay";
  const env=endpoint.match(/\/environments\/([^/]+)\/variables/);
  const scope=repo+"/"+(env?env[1]:"repo");
  s.metadataReads[scope]=(s.metadataReads[scope]??0)+1;
  if(c.failScope===scope&&(!c.failAfterWrites||s.writes.length>0))fail();
  const v={...s.vars[scope]};
  if(c.staleReadback&&s.writes.length>0){const w=s.writes.at(-1);if(w.scope===scope)v[w.key]="true";}
  if(c.retentionDriftAfterWrites&&s.writes.length>0&&scope==="target/repo")v.P7_EXPIRY_ENABLED="false";
  const entries=Object.entries(v).map(([name,value])=>({name,value}));
  if(c.duplicateScope===scope)entries.push(entries[0]);
  if(c.malformedScope===scope)done([{total_count:0,unexpected:[]}]);
  done([{total_count:entries.length+(c.incompleteScope===scope?1:0),variables:entries}]);
 }
 if(endpoint.includes("/actions/workflows/")&&endpoint.includes("/runs?")){
  const path=".github/workflows/"+endpoint.split("/actions/workflows/")[1].split("/runs?")[0];
  const status=endpoint.match(/[?&]status=([^&]+)/)[1];
  s.scopedReads=(s.scopedReads??0)+1;
  const runs=s.active.filter(x=>x.status===status&&x.path.split("@")[0]===path);
  if(c.scopedFault==="api")fail();
  if(c.scopedFault==="foreign")done({total_count:1,workflow_runs:[{id:990,path:".github/workflows/unrelated.yml",status,head_branch:"main",created_at:"2026-11-28T08:00:00Z"}]});
  done({total_count:runs.length+(c.scopedFault==="partial"?1:0),workflow_runs:runs});
 }
 if(endpoint.includes("/actions/runs?")){
  s.runReads++;
  if(c.failPostPauseRuns&&s.runReads>5)fail();
  const status=endpoint.match(/[?&]status=([^&]+)/)[1];
  if(c.runPages&&Object.hasOwn(c.runPages,status))done(c.runPages[status]);
  const runs=s.active.filter(x=>x.status===status);
  if(c.repoQueuedIncomplete&&status==="queued")done({total_count:runs.length+1,workflow_runs:runs});
  if(c.repoPostPauseIncomplete&&s.runReads>5&&status==="in_progress")
    done({total_count:runs.length+1,workflow_runs:runs});
  done({total_count:c.badRuns?101:c.badRunsAt===s.runReads?runs.length+1:runs.length,workflow_runs:runs});
 }
}
if(a[0]==="run"&&a[1]==="list"){done([]);}
if(a[0]==="variable"&&a[1]==="set"){
 const key=a[2],env=a.indexOf("--env"),scope="target/"+(env<0?"repo":a[env+1]);
 if(a[a.indexOf("-R")+1]!=="HKcode22/ReplitTranvr"||a[a.indexOf("--body")+1]!=="false"||
   !["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"].includes(key))fail();
 s.writes.push({scope,key,value:"false"});
 s.vars[scope][key]="false";
 if(c.failWriteAt===s.writes.length)fail();
 done();
}
if(a[0]==="variable"&&a[1]==="delete"){
 const key=a[2],env=a.indexOf("--env"),scope="target/"+a[env+1];
 if(a[a.indexOf("-R")+1]!=="HKcode22/ReplitTranvr"||scope!=="target/phase6-protected-runtime"||
   !["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"].includes(key)||
   s.vars["target/repo"][key]!=="false"||s.vars[scope][key]!=="false")fail();
 s.writes.push({scope,key,value:null,operation:"delete"});
 delete s.vars[scope][key];
 if(c.repoRouteDriftAfterDelete)s.vars["target/repo"][key]="true";
 if(c.failWriteAt===s.writes.length)fail();
 done();
}
done("UNEXPECTED_GH_OPERATION",99);
`;
function execute(change=()=>{},requestedMode=mode,previousTarget,previousRuntime,previousRelay){
 const d=mkdtempSync(join(tmpdir(),"p5b-pause-test-"));
 try{
  const s=fixture();change(s);const initial=structuredClone(s.vars);
  const state=join(d,"state.json");writeFileSync(state,JSON.stringify(s));writeFileSync(join(d,"gh"),mock,{mode:0o700});
  const args=[script,requestedMode,main,relay];if(previousTarget!==undefined)args.push(previousTarget);if(previousRuntime!==undefined)args.push(previousRuntime);if(previousRelay!==undefined)args.push(previousRelay);
  const r=spawnSync("bash",args,{encoding:"utf8",timeout:30000,
   env:{...process.env,PATH:d+delimiter+process.env.PATH,MOCK_GH_STATE:state}});
  const actual=JSON.parse(readFileSync(state,"utf8"));
  assert.doesNotMatch(r.stdout+r.stderr,/WITHHELD_API_SECRET_SENTINEL|UNEXPECTED_GH_OPERATION/);
  return {...r,actual,initial,receipt:r.status===0?JSON.parse(r.stdout):null};
 }finally{rmSync(d,{recursive:true,force:true});}
}
function held(r,reason,writes=0){
 assert.equal(r.status,2,r.stdout+r.stderr);assert.match(r.stderr,new RegExp(reason));
 assert.equal(r.actual.writes.length,writes);assert.doesNotMatch(r.stdout,/NEW_PAID_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_PAUSED|PUBLICATION_VERIFIED_READONLY|RECOVERY_INVARIANTS_VERIFIED_READONLY|"QUIESCENT"/);
}
test("T137 actual helper pauses only the three routes and existing shadows; active children remain untouched",()=>{
 const child=row(101,"phase5-one-signed-day-source-child-dispatch.yml");
 const parent=row(102,"phase5-source-upcoming-queue-main-scheduled-readonly.yml","queued");
 const r=execute(s=>s.active=[child,parent,row(103,"v39-phase0-offline.yml")]);
 assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(r.receipt.drainState,"DRAINING");
 assert.deepEqual(r.receipt.activeAfter.map(x=>x.id),[101,102]);assert.equal(r.actual.writes.length,4);
 assert.equal(r.receipt.githubVariableWritesConfirmed,4);assert.equal(r.receipt.cancelledRuns,0);
 const diag=r.stderr.split("\n").filter(x=>x.startsWith("P6_ROUTE_PAUSE_DIAG "));
 assert.equal(diag.filter(x=>x.includes("state=CONFIRMED_FALSE_AFTER_WRITE")).length,4);
 for(const line of diag){
  assert.match(line,/variable=P6_(?:PRIVATE_SOURCE_STORED_DISPATCH_ENABLED|PRIVATE_POST_PARENT_ENABLED|NONPAID_SOURCE_SCHEDULE_ENABLED) scope=(?:repo|phase6-protected-runtime) state=(?:CONFIRMED_FALSE_AFTER_WRITE|ALREADY_FALSE_NOT_CHANGE_ACTOR_PROOF) observedAtUtc=\S+/);
  assert.match(line,/automaticResume=false$/);
 }
 assert.equal(r.receipt.status,"NEW_PAID_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_PAUSED");
 assert.equal(r.receipt.publicationPauseScope,"FUTURE_SOURCE_DAY_PREPARATION_ONLY");
 assert.equal(r.receipt.nativePostPublisher,"UNCHANGED_BY_THIS_HELPER");
 assert.equal(r.receipt.drainCompletionGuaranteed,false);assert.equal(r.receipt.automaticResume,false);
 for(const [scope,vars] of Object.entries(r.initial))for(const [key,value] of Object.entries(vars))
  assert.equal(r.actual.vars[scope][key],scope.startsWith("target/")&&keys.includes(key)?"false":value);
 assert.deepEqual(Object.keys(r.actual.vars[protectedScope]).sort(),Object.keys(r.initial[protectedScope]).sort());
 assert.deepEqual(r.actual.active,[child,parent,row(103,"v39-phase0-offline.yml")]);
 assert.ok(r.actual.calls.every(a=>a[0]==="api"||(a[0]==="variable"&&a[1]==="set")));
 assert.equal(r.actual.runReads,10);
});
test("T137 an already paused same scope is idempotent; unrelated active CI does not block the snapshot",()=>{
 const r=execute(s=>{for(const scope of ["target/repo",protectedScope])for(const k of keys)if(k in s.vars[scope])s.vars[scope][k]="false";
  s.active=[row(104,"v39-phase0-offline.yml")];});
 assert.equal(r.status,0,r.stderr);assert.equal(r.actual.writes.length,0);
 assert.equal(r.receipt.drainState,"QUIESCENT");assert.equal(r.receipt.snapshotOnly,true);
 assert.equal(r.receipt.drainCompletionGuaranteed,false);assert.equal(r.receipt.githubVariableWritesAttempted,0);
});
test("T137 unknown or incomplete environment metadata never becomes absent",()=>{
 for(const config of [{failScope:protectedScope},{malformedScope:protectedScope},{incompleteScope:protectedScope},{duplicateScope:protectedScope}])
  held(execute(s=>s.config=config),"VARIABLE_METADATA_");
});
test("T137 unexpected routes, legacy admissions and retention overrides refuse before mutation",()=>{
 held(execute(s=>s.vars["target/repo"][keys[0]]="DO_NOT_PRINT_UNEXPECTED_VALUE"),"UNEXPECTED_ROUTE_VALUE");
 const r=execute(s=>s.vars[protectedScope][keys[2]]="DO_NOT_PRINT_UNEXPECTED_VALUE");held(r,"UNEXPECTED_ENV_ROUTE_VALUE");
 assert.doesNotMatch(r.stderr+r.stdout,/DO_NOT_PRINT_UNEXPECTED_VALUE/);
 held(execute(s=>s.vars[protectedScope].P5_POST_AUTO_DISPATCH_ENABLED="true"),"LEGACY_PAID_ROUTE_ACTIVE");
 held(execute(s=>s.vars[protectedScope].P7_EXPIRY_ENABLED="false"),"ENVIRONMENT_OVERRIDE_DRIFT");
 held(execute(s=>s.vars["relay/travnr-cron-audit"].TRAVNR_APPROVED_TARGET_MAIN_SHA="c".repeat(40)),"TARGET_BINDING_DRIFT");
});
test("T137 a literal former absence sentinel is a present override, never inherited configuration",()=>{
 for(const [scope,key,reason] of [
  [protectedScope,"P7_EXPIRY_ENABLED","ENVIRONMENT_OVERRIDE_DRIFT"],
  ["relay/travnr-cron-audit","P6_RELAY_APPROVED_EXECUTABLE_SHA","ENVIRONMENT_OVERRIDE_DRIFT"],
  [protectedScope,keys[2],"UNEXPECTED_ENV_ROUTE_VALUE"],
  [protectedScope,"P5_POST_AUTO_DISPATCH_ENABLED","LEGACY_PAID_ROUTE_ACTIVE"]
 ])held(execute(s=>s.vars[scope][key]="__ABSENT__"),reason);
});
test("T137 exact main drift is refused initially and immediately before writes",()=>{
 for(const config of [{initialMainDrift:true},{mainDriftBeforeWrite:true}])held(execute(s=>s.config=config),"EXACT_MAIN_DRIFT");
 const r=execute(s=>s.config={mainDriftAfterWrites:true});held(r,"EXACT_MAIN_DRIFT",1);
 assert.equal(r.actual.vars["target/repo"][keys[0]],"false");
 assert.match(r.stderr,/variable_writes_confirmed=1/);
});
test("T137 a partial write with unknown API outcome never resumes or claims completion",()=>{
 const r=execute(s=>s.config={failWriteAt:2});held(r,"VARIABLE_WRITE_OUTCOME_UNKNOWN",2);
 assert.match(r.stderr,/variable_writes_attempted=2 variable_writes_confirmed=1 routes_verified=false/);
 assert.equal(r.actual.vars["target/repo"][keys[0]],"false");
 assert.equal(r.actual.vars[protectedScope][keys[0]],"false");
 assert.equal(r.actual.vars["target/repo"][keys[2]],"true");
});
test("T137 failed or inconsistent write readback is not a verified pause",()=>{
 const unknown=execute(s=>s.config={failScope:"target/repo",failAfterWrites:true});held(unknown,"VARIABLE_METADATA_UNVERIFIED",1);
 assert.match(unknown.stderr,/variable_writes_confirmed=0 routes_verified=false/);
 const stale=execute(s=>s.config={staleReadback:true});held(stale,"REQUIRED_VARIABLE_DRIFT",1);
 assert.equal(stale.actual.vars["target/repo"][keys[0]],"false");
});
test("T137 incomplete active enumeration holds; post-pause metadata failure preserves verified route pause without a drain claim",()=>{
 held(execute(s=>s.config={badRuns:true}),"ACTIVE_METADATA_MALFORMED");
 const r=execute(s=>s.config={failPostPauseRuns:true});held(r,"ACTIVE_METADATA_UNVERIFIED",4);
 assert.match(r.stderr,/routes_verified=true/);
 for(const k of keys)assert.equal(r.actual.vars["target/repo"][k],"false");
});
test("T137 external retention drift during pause is detected with no automatic rollback",()=>{
 const r=execute(s=>s.config={retentionDriftAfterWrites:true});held(r,"REQUIRED_VARIABLE_DRIFT",4);
 assert.equal(r.actual.vars["target/repo"].P7_EXPIRY_ENABLED,"true");
 assert.ok(r.actual.writes.every(w=>keys.includes(w.key)&&w.value==="false"));
});
test("T137 VERIFY requires all three repository and protected routes already false and never mutates",()=>{
 const verify="VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION";
 held(execute(()=>{},verify),"REQUIRED_VARIABLE_DRIFT");
 const prep=execute(s=>{for(const scope of ["target/repo",protectedScope])for(const k of keys)if(k in s.vars[scope])s.vars[scope][k]="false";
  s.vars["target/repo"][keys[2]]="true";},verify);
 held(prep,"REQUIRED_VARIABLE_DRIFT");
 const r=execute(s=>{for(const k of keys)s.vars["target/repo"][k]="false";},verify);
 held(r,"ENVIRONMENT_OVERRIDE_DRIFT");
 assert.equal(r.actual.calls.filter(a=>a[0]==="variable").length,0);
});
test("T137 VERIFY produces read-only quiet or draining snapshots with zero write attempts",()=>{
 for(const active of [[],[row(201,"phase5-one-signed-day-source-child-dispatch.yml","queued")]]){
  const r=execute(s=>{
   for(const scope of ["target/repo",protectedScope])for(const k of keys)if(k in s.vars[scope])s.vars[scope][k]="false";
   s.active=active;
  },"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION");
  assert.equal(r.status,0,r.stderr+r.stdout);assert.equal(r.receipt.status,"PAUSED_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_VERIFIED_READONLY");
  assert.equal(r.receipt.githubVariableWritesAttempted,0);assert.equal(r.receipt.githubVariableWritesConfirmed,0);
  assert.equal(r.receipt.drainState,active.length?"DRAINING":"QUIESCENT");assert.equal(r.receipt.drainCompletionGuaranteed,false);
  assert.deepEqual(r.actual.vars,r.initial);assert.ok(r.actual.calls.every(a=>a[0]==="api"));
 }
});

const recoveryMode="VERIFY_PAUSED_RECOVERY_INVARIANTS",previousTarget="d".repeat(40);
function mixedRecovery(s){
 for(const scope of ["target/repo",protectedScope])for(const k of keys)if(k in s.vars[scope])s.vars[scope][k]="false";
 s.vars["target/repo"].P6_PHASE5B_RUNTIME_EXECUTABLE_SHA=previousTarget;
 s.vars["target/repo"].P7_EXPIRY_APPROVED_MAIN_SHA=previousTarget;
 s.vars[protectedScope].P6_PHASE5B_RUNTIME_EXECUTABLE_SHA=main;
 s.vars[protectedScope].P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA=previousTarget;
 s.vars["relay/repo"].TRAVNR_APPROVED_TARGET_MAIN_SHA=previousTarget;
 s.vars["relay/travnr-target-forward"].TRAVNR_APPROVED_TARGET_MAIN_SHA=main;
 s.vars["relay/travnr-cron-audit"].TRAVNR_APPROVED_TARGET_MAIN_SHA=previousTarget;
 s.vars["relay/travnr-cron-management"].TRAVNR_APPROVED_TARGET_MAIN_SHA=main;
 s.vars["relay/travnr-cron-lease-renewal"].TRAVNR_APPROVED_TARGET_MAIN_SHA=previousTarget;
}
test("T137 recovery invariant verification accepts only the exact mixed target bindings without convergence or deployment claims",()=>{
 const r=execute(mixedRecovery,recoveryMode,previousTarget);
 assert.equal(r.status,0,r.stderr+r.stdout);assert.equal(r.receipt.status,"PAUSED_RECOVERY_INVARIANTS_VERIFIED_READONLY");
 assert.equal(r.receipt.allowedPreviousTargetMainSha,previousTarget);assert.equal(r.receipt.targetMainSha,main);
 assert.equal(r.receipt.runtimePinConvergenceCertified,false);assert.equal(r.receipt.deploymentEvidence,false);
 assert.equal(r.receipt.githubVariableWritesAttempted,0);assert.equal(r.receipt.githubVariableWritesConfirmed,0);
 assert.deepEqual(r.actual.vars,r.initial);assert.ok(r.actual.calls.every(a=>a[0]==="api"));
 held(execute(mixedRecovery,"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION"),"TARGET_BINDING_DRIFT");
});
test("T137 recovery invariant verification still refuses retention, relay, sentinel and paid/preparation drift before any write",()=>{
 for(const [change,reason] of [
  [s=>s.vars["target/repo"].P6_PHASE5B_RUNTIME_EXECUTABLE_SHA="e".repeat(40),"TARGET_BINDING_DRIFT"],
  [s=>s.vars["relay/travnr-cron-management"].TRAVNR_APPROVED_TARGET_MAIN_SHA="e".repeat(40),"TARGET_BINDING_DRIFT"],
  [s=>s.vars[protectedScope].P7_EXPIRY_ENABLED="false","ENVIRONMENT_OVERRIDE_DRIFT"],
  [s=>s.vars[protectedScope].P7_EXPIRY_ENABLED="__ABSENT__","ENVIRONMENT_OVERRIDE_DRIFT"],
  [s=>s.vars[protectedScope].P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA="__ABSENT__","TARGET_BINDING_DRIFT"],
  [s=>s.vars["relay/repo"].P6_RELAY_APPROVED_EXECUTABLE_SHA=previousTarget,"REQUIRED_VARIABLE_DRIFT"],
  [s=>s.vars["target/repo"][keys[0]]="true","REQUIRED_VARIABLE_DRIFT"],
  [s=>s.vars[protectedScope][keys[2]]="true","ENVIRONMENT_OVERRIDE_DRIFT"]
 ]){
  const r=execute(s=>{mixedRecovery(s);change(s);},recoveryMode,previousTarget);held(r,reason);
  assert.ok(r.actual.calls.every(a=>a[0]==="api"));
 }
});
test("T137 recovery scoped census ignores incomplete unrelated repo index, retains exact admitted child",()=>{
 const child=row(909,"phase5-one-signed-day-source-child-dispatch.yml","queued");
 const r=execute(s=>{mixedRecovery(s);s.config.repoQueuedIncomplete=true;s.active=[child,row(910,"v39-phase0-offline.yml","queued")];},recoveryMode,previousTarget);
 assert.equal(r.status,0,r.stderr);assert.equal(r.actual.scopedReads,10);assert.equal(r.receipt.drainState,"DRAINING");
 assert.deepEqual(r.receipt.activeAfter.map(x=>x.id),[909]);assert.match(r.stderr,/ACTIVE_RECOVERY_SCOPED_CENSUS status=queued reason=INCOMPLETE_PAGE/);
 assert.deepEqual(r.actual.vars,r.initial);assert.equal(r.actual.writes.length,0);
});
test("T137 recovery scoped census fails closed on incomplete, foreign or unavailable relevant workflow metadata",()=>{
 for(const fault of ["partial","foreign","api"]){
  const r=execute(s=>{mixedRecovery(s);s.config.repoQueuedIncomplete=true;s.config.scopedFault=fault;},recoveryMode,previousTarget);
  held(r,fault==="api"?"ACTIVE_METADATA_UNVERIFIED":"ACTIVE_METADATA_MALFORMED");
  assert.ok(r.actual.scopedReads>0);assert.equal(r.actual.writes.length,0);
 }
});
test("T137 recovery mode requires an exact distinct previous target and the actual current main",()=>{
 for(const previous of [undefined,"bad",main]){
  const r=execute(mixedRecovery,recoveryMode,previous);held(r,"EXACT_SCOPE");assert.equal(r.actual.calls.length,0);
 }
 held(execute(s=>{mixedRecovery(s);s.config.initialMainDrift=true;},recoveryMode,previousTarget),"EXACT_MAIN_DRIFT");
});

// S001: a single inconsistent status response does not force a repeat of
// a previously completed protected policy stage. Persistent drift still holds.
test("T137 S001 fresh whole-snapshot retry recovers one inconsistent active page, never hides an active child",()=>{
 const r=execute(s=>{for(const scope of ["target/repo",protectedScope])for(const k of keys)if(k in s.vars[scope])s.vars[scope][k]="false";s.config.badRunsAt=6;s.active=[row(301,"phase5-one-signed-day-source-child-dispatch.yml","queued")];},"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION");
 assert.equal(r.status,0,r.stderr);assert.equal(r.receipt.drainState,"DRAINING");assert.deepEqual(r.receipt.activeAfter.map(x=>x.id),[301]);assert.equal(r.actual.writes.length,0);assert.match(r.stderr,/ACTIVE_SNAPSHOT_RECHECK status=queued attempt=1/);assert.equal(r.actual.runReads,11);
});

function alreadyPaused(s){
 for(const scope of ["target/repo",protectedScope])for(const key of keys)if(key in s.vars[scope])s.vars[scope][key]="false";
}
// These public metadata fields were read from actual main run 46198483607.
// Placing its completed row in an active-filter page models index/run-state
// movement; it is not evidence of the unretained owner failure response.
const observedMainParent={id:46198483607,path:".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml",
 status:"completed",head_branch:"main",created_at:"2026-11-28T22:48:30Z",updated_at:"2026-11-28T22:49:06Z",conclusion:"success"};
test("T156 valid lifecycle transitions remain conservatively draining, including a completed active-index row",()=>{
 const runs=["requested","queued","waiting","pending","in_progress"].map((status,i)=>row(400+i,"phase5-one-signed-day-source-child-dispatch.yml",status));
 runs.push(observedMainParent);
 const r=execute(s=>{alreadyPaused(s);s.config.runPages={queued:{total_count:runs.length,workflow_runs:runs}};},"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION");
 assert.equal(r.status,0,r.stderr+r.stdout);assert.equal(r.receipt.drainState,"DRAINING");
 assert.deepEqual(r.receipt.activeAfter.map(x=>x.id),runs.map(x=>x.id));
 assert.equal(r.receipt.activeAfter.find(x=>x.id===observedMainParent.id).status,"completed");
 assert.equal(r.receipt.activeAfter.find(x=>x.id===observedMainParent.id).listedByStatus,"queued");
 assert.match(r.stderr,/ACTIVE_SNAPSHOT_TRANSITION status=queued count=5/);
 assert.equal(r.actual.runReads,10);assert.deepEqual(r.actual.vars,r.initial);
 assert.equal(r.receipt.githubVariableWritesAttempted,0);assert.ok(r.actual.calls.every(a=>a[0]==="api"));
});
test("T156 matching identity across successive active pages is deduplicated without losing the run",()=>{
 const child=row(420,"phase5-one-signed-day-source-child-dispatch.yml","queued");
 const r=execute(s=>{alreadyPaused(s);s.config.runPages={
  queued:{total_count:1,workflow_runs:[child]},
  in_progress:{total_count:1,workflow_runs:[{...child,status:"in_progress"}]}
 };},"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION");
 assert.equal(r.status,0,r.stderr);assert.equal(r.receipt.drainState,"DRAINING");
 assert.deepEqual(r.receipt.activeAfter.map(x=>x.id),[420]);
 assert.equal(r.receipt.activeAfter[0].status,"in_progress");assert.equal(r.actual.writes.length,0);
});
test("T156 documented ref-qualified workflow paths cannot hide a matching active route",()=>{
 // GitHub REST workflow-runs documentation includes path: build.yml@main.
 const child=row(421,"phase5-one-signed-day-source-child-dispatch.yml@main","waiting");
 const r=execute(s=>{alreadyPaused(s);s.active=[child];},"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION");
 assert.equal(r.status,0,r.stderr);assert.equal(r.receipt.drainState,"DRAINING");
 assert.deepEqual(r.receipt.activeAfter.map(x=>x.id),[421]);assert.equal(r.actual.writes.length,0);
});
test("T156 malformed, incomplete, duplicate or unknown active metadata still holds with fixed redacted diagnostics",()=>{
 const child=row(430,"phase5-one-signed-day-source-child-dispatch.yml","queued");
 const page=run=>({total_count:1,workflow_runs:[run]});
 for(const [body,reason] of [
  ["not-json WITHHELD_API_SECRET_SENTINEL","INVALID_JSON"],
  ["{\"total_count\":0,\"workflow_runs\":[]}\n{\"total_count\":0,\"workflow_runs\":[]}","JSON_DOCUMENT_COUNT"],
  [[],"RESPONSE_OBJECT"],
  [{total_count:"0",workflow_runs:[]},"COUNT_TYPE"],
  [{total_count:-1,workflow_runs:[]},"COUNT_BOUND"],
  [{total_count:0.5,workflow_runs:[]},"COUNT_BOUND"],
  [{total_count:0,workflow_runs:null},"RUNS_ARRAY"],
  [page(null),"RUN_OBJECT"],
  [page({...child,id:"430"}),"RUN_ID"],
  [page({...child,id:0}),"RUN_ID"],
  [page({...child,id:9007199254740992}),"RUN_ID"],
  [{total_count:2,workflow_runs:[child,child]},"DUPLICATE_RUN_ID"],
  [page({...child,status:["queued"]}),"RUN_STATUS"],
  [page({...child,status:"WITHHELD_API_SECRET_SENTINEL"}),"RUN_STATUS"],
  [page({...child,head_branch:"WITHHELD_API_SECRET_SENTINEL"}),"RUN_BRANCH"],
  [page({...child,path:null}),"RUN_PATH"],
  [page({...child,created_at:null}),"RUN_CREATED_AT"]
 ]){
  const r=execute(s=>{alreadyPaused(s);s.config.runPages={queued:body};},"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION");
  held(r,"ACTIVE_METADATA_MALFORMED");
  assert.match(r.stderr,new RegExp("ACTIVE_SNAPSHOT_RECHECK status=queued attempt=3 reason="+reason));
  assert.equal(r.actual.runReads,3);assert.deepEqual(r.actual.vars,r.initial);
  assert.ok(r.actual.calls.every(a=>a[0]==="api"));
 }
});
test("T156 conflicting run identity across complete active pages cannot be deduplicated into quiet",()=>{
 const child=row(440,"phase5-one-signed-day-source-child-dispatch.yml","queued");
 for(const drift of [{path:".github/workflows/v39-phase0-offline.yml"},{created_at:"2026-11-28T08:01:00Z"}]){
  const r=execute(s=>{alreadyPaused(s);s.config.runPages={
   queued:{total_count:1,workflow_runs:[child]},
   in_progress:{total_count:1,workflow_runs:[{...child,...drift,status:"in_progress"}]}
  };},"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION");
  held(r,"ACTIVE_METADATA_MALFORMED");
  assert.match(r.stderr,/ACTIVE_SNAPSHOT_RECHECK status=all attempt=3 reason=RUN_IDENTITY_DRIFT/);
  assert.equal(r.actual.runReads,15);assert.deepEqual(r.actual.vars,r.initial);
 }
});

// Dec4 owner cutover stopped at POST_PAUSE_ACTIVE_SNAPSHOT when unrelated
// in-progress repo metadata repeatedly reported an incomplete page.
test("T137 F034/F041 exact premerge paused verification recovers incomplete repo snapshot via all five complete workflow pages",()=>{
 const verify="VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION";
 const child=row(460,"phase5-one-signed-day-source-child-dispatch.yml");
 for(const relevant of [false,true]){
  const r=execute(s=>{
   alreadyPaused(s);s.config.repoPostPauseIncomplete=true;
   s.active=[row(461,"v39-phase0-offline.yml"),...(relevant?[child]:[])];
  },verify);
  assert.equal(r.status,0,r.stderr+r.stdout);
  assert.equal(r.receipt.drainState,relevant?"DRAINING":"QUIESCENT");
  assert.deepEqual(r.receipt.activeAfter.map(x=>x.id),relevant?[460]:[]);
  assert.equal(r.actual.scopedReads,5);
  assert.match(r.stderr,/ACTIVE_SNAPSHOT_RECHECK status=in_progress attempt=1 reason=INCOMPLETE_PAGE/);
  assert.match(r.stderr,/ACTIVE_PAUSED_SCOPED_CENSUS status=in_progress reason=INCOMPLETE_PAGE/);
  assert.deepEqual(r.actual.vars,r.initial);assert.equal(r.actual.writes.length,0);
 }
});
test("T137 F034/F041 exact premerge verification never treats missing or malformed relevant scoped metadata as quiet",()=>{
 const verify="VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION";
 for(const fault of ["partial","foreign","api"]){
  const r=execute(s=>{alreadyPaused(s);s.config.repoPostPauseIncomplete=true;s.config.scopedFault=fault;},verify);
  held(r,fault==="api"?"ACTIVE_METADATA_UNVERIFIED":"ACTIVE_METADATA_MALFORMED");
  assert.ok(r.actual.scopedReads>0);
  assert.match(r.stderr,/ACTIVE_PAUSED_SCOPED_CENSUS status=in_progress reason=INCOMPLETE_PAGE/);
  assert.deepEqual(r.actual.vars,r.initial);
 }
});
test("T137 F034/F041 bounded oversized unrelated repo index uses exact scoped inventory only in verification",()=>{
 const verify="VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION";
 const child=row(462,"phase5-one-signed-day-source-child-dispatch.yml","queued");
 const r=execute(s=>{alreadyPaused(s);s.config.runPages={queued:{total_count:101,workflow_runs:[]}};s.active=[child];},verify);
 assert.equal(r.status,0,r.stderr+r.stdout);
 assert.deepEqual(r.receipt.activeAfter.map(x=>x.id),[462]);
 assert.equal(r.actual.scopedReads,10);
 assert.match(r.stderr,/ACTIVE_PAUSED_SCOPED_CENSUS status=queued reason=COUNT_BOUND/);
 assert.equal(r.actual.writes.length,0);
 const refused=execute(s=>{s.config.runPages={queued:{total_count:101,workflow_runs:[]}};});
 held(refused,"ACTIVE_METADATA_MALFORMED");
 assert.equal(refused.actual.scopedReads??0,0);
});

// T172: the independent pause helper must also validate the split pins, not just the outer shell.
test("Day8 split predecessor pause proof accepts exact scoped pins and refuses cross-scope drift",()=>{
 const target="3fa7ace6ceed8711edf2becb3f4506d1dad684e4",runtime="c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027";
 const split=s=>{mixedRecovery(s);for(const vars of Object.values(s.vars))for(const k of Object.keys(vars))if(vars[k]===previousTarget)vars[k]=k==="P6_PHASE5B_RUNTIME_EXECUTABLE_SHA"?runtime:target;};
 const ok=execute(split,recoveryMode,target,runtime);assert.equal(ok.status,0,ok.stderr+ok.stdout);
 assert.equal(ok.receipt.allowedPreviousRuntimeMainSha,runtime);assert.equal(ok.receipt.allowedPreviousTargetMainSha,target);assert.deepEqual(ok.actual.vars,ok.initial);
 for(const change of [s=>s.vars["target/repo"].P6_PHASE5B_RUNTIME_EXECUTABLE_SHA=target,s=>s.vars["target/repo"].P7_EXPIRY_APPROVED_MAIN_SHA=runtime,s=>s.vars["relay/repo"].TRAVNR_APPROVED_TARGET_MAIN_SHA=runtime])held(execute(s=>{split(s);change(s);},recoveryMode,target,runtime),"TARGET_BINDING_DRIFT");
 held(execute(split,recoveryMode,target,"a".repeat(40)),"EXACT_SCOPE");
});

const shadowMode="CONSOLIDATE_PAUSED_ROUTE_SHADOWS";
function inactiveShadows(s){
 alreadyPaused(s);
 for(const key of keys)s.vars[protectedScope][key]="false";
 for(const scope of ["target/repo",protectedScope])s.vars[scope].P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED="0";
}
test("T206 S023 existing pause helper removes only matching inactive protected route shadows",()=>{
 const active=row(901,"phase5-one-signed-day-source-child-dispatch.yml","queued");
 const r=execute(s=>{inactiveShadows(s);s.active=[active];},shadowMode);
 assert.equal(r.status,0,r.stderr+r.stdout);
 assert.equal(r.receipt.status,"PAUSED_ROUTE_SHADOWS_RETIRED_REPOSITORY_FALSE");
 assert.equal(r.receipt.repositoryRouteAuthority,true);
 assert.equal(r.receipt.protectedRouteShadowsAbsent,true);
 assert.equal(r.receipt.paidArmChanged,false);
 assert.equal(r.receipt.protectedRouteShadowDeletes,3);
 assert.equal(r.receipt.githubVariableWritesAttempted,3);
 assert.equal(r.receipt.drainState,"DRAINING");
 assert.deepEqual(r.actual.active,[active]);
 assert.equal(r.receipt.automaticResume,false);
 for(const key of keys){
  assert.equal(r.actual.vars["target/repo"][key],"false");
  assert(!Object.hasOwn(r.actual.vars[protectedScope],key));
 }
 const expected=structuredClone(r.initial);for(const key of keys)delete expected[protectedScope][key];
 assert.deepEqual(r.actual.vars,expected);
 assert.deepEqual(r.actual.writes,keys.map(key=>({scope:protectedScope,key,value:null,operation:"delete"})));
});
test("T206 already absent shadows are an idempotent no-op; ordinary paused verification never deletes",()=>{
 const r=execute(s=>{inactiveShadows(s);for(const k of keys)delete s.vars[protectedScope][k];},shadowMode);
 assert.equal(r.status,0,r.stderr);assert.equal(r.receipt.protectedRouteShadowDeletes,0);
 assert.deepEqual(r.actual.vars,r.initial);assert.equal(r.actual.writes.length,0);
 const v=execute(inactiveShadows,"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION");
 assert.equal(v.status,0,v.stderr);assert.deepEqual(v.actual.vars,v.initial);
});
test("T206 no shadow retirement on active, divergent, unknown or legacy paid configuration",()=>{
 for(const [change,reason] of [
  [s=>s.vars["target/repo"][keys[0]]="true","REQUIRED_VARIABLE_DRIFT"],
  [s=>s.vars[protectedScope][keys[1]]="true","ENVIRONMENT_OVERRIDE_DRIFT"],
  [s=>s.vars["target/repo"].P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED="1","HOSTED_PILOT_NOT_PAUSED"],
  [s=>s.vars[protectedScope].P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED="unknown","HOSTED_PILOT_NOT_PAUSED"],
  [s=>s.vars["target/repo"].P5_T24_AUTO_DISPATCH_ENABLED="true","LEGACY_PAID_ROUTE_ACTIVE"],
  [s=>s.config={incompleteScope:protectedScope},"VARIABLE_METADATA_MALFORMED"],
  [s=>s.config={mainDriftBeforeWrite:true},"EXACT_MAIN_DRIFT"]
 ])held(execute(s=>{inactiveShadows(s);change(s);},shadowMode),reason);
});
test("T206 uncertain deletion or repository drift stops without restoring, retrying or arming",()=>{
 const uncertain=execute(s=>{inactiveShadows(s);s.config.failWriteAt=1;},shadowMode);
 held(uncertain,"VARIABLE_DELETE_OUTCOME_UNKNOWN",1);
 assert.match(uncertain.stderr,/variable_writes_attempted=1 variable_writes_confirmed=0/);
 assert.equal(uncertain.actual.vars["target/repo"][keys[0]],"false");
 const drift=execute(s=>{inactiveShadows(s);s.config.repoRouteDriftAfterDelete=true;},shadowMode);
 held(drift,"REQUIRED_VARIABLE_DRIFT",1);
 assert.equal(drift.actual.writes.length,1);
});
test("T206 already paused route verification reuses complete no-op scope census",()=>{
 const r=execute(inactiveShadows);
 assert.equal(r.status,0,r.stderr);
 assert.equal(r.actual.writes.length,0);
 // Initial, immediate post-pause and final independent full readbacks.
 // No additional per-key metadata GET for the six disabled scope entries.
 assert.equal(r.actual.metadataReads["target/repo"],3);
 assert.equal(r.actual.metadataReads[protectedScope],3);
 assert.deepEqual(r.actual.vars,r.initial);
});

test("S009/T137 dual-repository paused recovery verifies both exact prior ancestors and existing shadows without mutating or certifying deployment",()=>{
 const priorRelay="b".repeat(40);
 const dual=s=>{mixedRecovery(s);
  s.vars["relay/repo"].P6_RELAY_APPROVED_EXECUTABLE_SHA=priorRelay;
  s.vars["relay/travnr-cron-audit"].P6_RELAY_APPROVED_EXECUTABLE_SHA=priorRelay;
  s.vars["relay/travnr-target-forward"].P6_RELAY_APPROVED_EXECUTABLE_SHA=relay;
  s.vars["target/repo"].P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED="0";
  s.vars[protectedScope].P5_T24_AUTO_DISPATCH_ENABLED="false";
 };
 const r=execute(dual,recoveryMode,previousTarget,previousTarget,priorRelay);
 assert.equal(r.status,0,r.stderr+r.stdout);
 assert.equal(r.receipt.allowedPreviousRelayMainSha,priorRelay);
 assert.equal(r.receipt.allowedPreviousTargetMainSha,previousTarget);
 assert.equal(r.receipt.runtimePinConvergenceCertified,false);
 assert.equal(r.receipt.deploymentEvidence,false);
 assert.equal(r.receipt.drainState,"QUIESCENT");
 assert.deepEqual(r.actual.vars,r.initial);
 assert.equal(r.actual.writes.length,0);
 assert.equal(r.actual.calls.filter(a=>a.some(v=>v.includes("/compare/"))).length,2);
 for(const [change,reason] of [
  [s=>s.config.ancestryFault="target","RECOVERY_ANCESTRY_UNVERIFIED"],
  [s=>s.config.ancestryFault="relay","RECOVERY_ANCESTRY_UNVERIFIED"],
  [s=>s.vars["relay/repo"].P6_RELAY_APPROVED_EXECUTABLE_SHA="e".repeat(40),"RELAY_EXECUTABLE_BINDING_DRIFT"],
  [s=>s.vars["relay/travnr-cron-management"].P6_RELAY_APPROVED_EXECUTABLE_SHA="e".repeat(40),"RELAY_EXECUTABLE_BINDING_DRIFT"],
  [s=>s.vars["relay/travnr-cron-lease-renewal"].P6_RELAY_APPROVED_EXECUTABLE_SHA="__ABSENT__","RELAY_EXECUTABLE_BINDING_DRIFT"],
  [s=>s.vars[protectedScope].P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED="1","HOSTED_PILOT_NOT_PAUSED"],
  [s=>s.vars["target/repo"].P5_T24_AUTO_DISPATCH_ENABLED="true","LEGACY_PAID_ROUTE_ACTIVE"]
 ])held(execute(s=>{dual(s);change(s);},recoveryMode,previousTarget,previousTarget,priorRelay),reason);
 held(execute(dual,recoveryMode,previousTarget,"a".repeat(40),priorRelay),"EXACT_SCOPE");
 held(execute(dual,recoveryMode,previousTarget,previousTarget,relay),"EXACT_SCOPE");
 held(execute(dual,recoveryMode,previousTarget),"REQUIRED_VARIABLE_DRIFT");
 const active=execute(s=>{dual(s);s.active=[row(931,"phase5-one-signed-day-source-child-dispatch.yml","queued")];},recoveryMode,previousTarget,previousTarget,priorRelay);
 assert.equal(active.status,0,active.stderr);
 assert.equal(active.receipt.drainState,"DRAINING");
 assert.equal(active.receipt.cutoverReadinessCertified,false);
 assert.equal(active.actual.writes.length,0);
});

/** #1059 owner pre-pause failure: three bounded INCOMPLETE_PAGE reads.
 * Exercise real pause bytes and preserve any active observation across the
 * scoped census. Never count a partial page itself as quiescence. */
test("T137 F034/F041 normal pause recovers bounded incomplete index via complete scoped census",()=>{
 const r=execute(s=>{
  s.config.runPages={in_progress:{total_count:2,workflow_runs:[row(980,"v39-phase0-offline.yml")]}};
 });
 assert.equal(r.status,0,r.stderr+r.stdout);
 assert.equal(r.receipt.drainState,"QUIESCENT");
 assert.equal(r.actual.scopedReads,10);
 assert.equal(r.actual.writes.length,4);
 assert.equal(r.receipt.phase6PaidGo,false);
 assert.match(r.stderr,/ACTIVE_PAUSE_SCOPED_CENSUS status=in_progress reason=INCOMPLETE_PAGE observed_rows_retained=true/);
 assert.match(r.stderr,/ACTIVE_SNAPSHOT_RECHECK status=in_progress attempt=1 reason=INCOMPLETE_PAGE/);
});
test("T137 pause retains observed active child even if scoped index moved; finds other relevant child",()=>{
 const observed=row(981,"phase5-one-signed-day-source-child-dispatch.yml");
 const scoped=row(982,"phase6-nonpaid-source-day-prepare-publish.yml");
 const r=execute(s=>{
  s.config.runPages={in_progress:{total_count:2,workflow_runs:[observed]}};
  s.active=[scoped];
 });
 assert.equal(r.status,0,r.stderr+r.stdout);
 assert.deepEqual(r.receipt.activeBefore.map(x=>x.id),[981,982]);
 assert.deepEqual(r.receipt.activeAfter.map(x=>x.id),[981,982]);
 assert.equal(r.receipt.drainState,"DRAINING");
 assert.equal(r.actual.scopedReads,10);
 assert.equal(r.actual.writes.length,4);
});
test("T137 normal pause incomplete index still refuses malformed observed or scoped rows before any write",()=>{
 const child=row(983,"phase5-one-signed-day-source-child-dispatch.yml");
 for(const [body,fault,reason] of [
  [{total_count:2,workflow_runs:[{...child,id:0}]},null,"ACTIVE_METADATA_MALFORMED"],
  [{total_count:1,workflow_runs:[child,{...child,id:984}]},null,"ACTIVE_METADATA_MALFORMED"],
  [{total_count:2,workflow_runs:[child]},"partial","ACTIVE_METADATA_MALFORMED"],
  [{total_count:2,workflow_runs:[child]},"foreign","ACTIVE_METADATA_MALFORMED"],
  [{total_count:2,workflow_runs:[child]},"api","ACTIVE_METADATA_UNVERIFIED"]
 ]){
  const r=execute(s=>{s.config.runPages={in_progress:body};if(fault)s.config.scopedFault=fault;});
  held(r,reason);
  assert.deepEqual(r.actual.vars,r.initial);
  if(fault)assert.ok(r.actual.scopedReads>0);
  else assert.equal(r.actual.scopedReads??0,0);
 }
});

test("queued repository snapshots: ordinary maintenance creates only missing false protected route mirrors",()=>{
 const r=execute(s=>{
  for(const k of keys)s.vars["target/repo"][k]="true";
  delete s.vars[protectedScope][keys[0]];
  delete s.vars[protectedScope][keys[2]];
  s.vars[protectedScope][keys[1]]="true";
  s.active=[row(990,"phase5-source-upcoming-queue-main-scheduled-readonly.yml","queued")];
 });
 assert.equal(r.status,0,r.stderr);
 assert.equal(r.receipt.drainState,"DRAINING");
 assert.equal(r.receipt.protectedJobStartPauseMirrorsVerified,true);
 assert.equal(r.receipt.githubVariableWritesConfirmed,6);
 assert.equal(r.receipt.alreadyAdmittedWorkMayStillExecute,true);
 assert.equal(r.receipt.cancelledRuns,0);
 for(const scope of ["target/repo",protectedScope])
  for(const k of keys)assert.equal(r.actual.vars[scope][k],"false");
 assert.deepEqual(r.actual.active.map(x=>x.id),[990]);
 assert.deepEqual(r.receipt.activeAfter.map(x=>x.id),[990]);
 assert.ok(r.actual.writes.every(w=>keys.includes(w.key)&&w.value==="false"));
 const again=execute(s=>{
  for(const scope of ["target/repo",protectedScope])for(const k of keys)s.vars[scope][k]="false";
 });
 assert.equal(again.status,0,again.stderr);assert.equal(again.actual.writes.length,0);
});
test("missing protected mirror remains a write requirement only in maintenance mutation, not legacy readback",()=>{
 const r=execute(s=>{
  for(const scope of ["target/repo",protectedScope])for(const k of keys)s.vars[scope][k]="false";
  delete s.vars[protectedScope][keys[0]];
 },"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION");
 assert.equal(r.status,0,r.stderr);
 assert.equal(r.receipt.protectedJobStartPauseMirrorsVerified,false);
 assert.equal(r.actual.writes.length,0);
});

 
// Live pin readback is deliberately read-only. Reuse the existing mock
// authenticated metadata and run-list interface, not actual credentials.
function livePinReadback(change=()=>{},requestedMode="ACTIVE_BOTH"){
 const d=mkdtempSync(join(tmpdir(),"p5b-live-pin-test-"));
 try{
  const s=fixture();
  for(const scope of ["target/repo",protectedScope]){
   for(const k of keys)s.vars[scope][k]="true";
   s.vars[scope].P6_NATIVE_POST_PRODUCER_ENABLED="1";
  }
  change(s);
  const initial=structuredClone(s.vars);
  const state=join(d,"state.json");writeFileSync(state,JSON.stringify(s));writeFileSync(join(d,"gh"),mock,{mode:0o700});
  const p=fileURLToPath(new URL("../scripts/v39_phase5b_post_cutover_pin_readonly.sh",import.meta.url));
  const r=spawnSync("bash",[p,main,relay,requestedMode],{encoding:"utf8",timeout:30000,env:{...process.env,PATH:d+delimiter+process.env.PATH,MOCK_GH_STATE:state}});
  const actual=JSON.parse(readFileSync(state,"utf8"));
  assert.deepEqual(actual.vars,initial);assert.equal(actual.writes.length,0);
  assert.ok(actual.calls.every(a=>a[0]==="api"||(a[0]==="run"&&a[1]==="list")));
  assert.doesNotMatch(r.stdout+r.stderr,/WITHHELD_API_SECRET_SENTINEL|UNEXPECTED_GH_OPERATION|DO_NOT_PRINT_UNEXPECTED_VALUE/);
  return r;
 }finally{rmSync(d,{recursive:true,force:true});}
}
test("ACTIVE_BOTH readback verifies both admitted routes, nonpaid preparation, native POST and exact pins without mutation",()=>{
 const r=livePinReadback(s=>{delete s.vars[protectedScope][keys[0]];delete s.vars[protectedScope].P6_NATIVE_POST_PRODUCER_ENABLED;});
 assert.equal(r.status,0,r.stdout+r.stderr);
 assert.match(r.stdout,/P6_POST_CUTOVER_VARIABLE_READBACK_PASS_ACTIVE_BOTH_NO_WRITES/);
});
test("ACTIVE_BOTH readback refuses paused, mixed, stale or incomplete metadata without touching live routes",()=>{
 for(const change of [
  s=>s.vars["target/repo"][keys[0]]="false",
  s=>s.vars[protectedScope][keys[1]]="false",
  s=>s.vars[protectedScope][keys[2]]="DO_NOT_PRINT_UNEXPECTED_VALUE",
  s=>delete s.vars["target/repo"].P6_NATIVE_POST_PRODUCER_ENABLED,
  s=>s.vars["relay/travnr-cron-audit"].TRAVNR_APPROVED_TARGET_MAIN_SHA="c".repeat(40),
  s=>s.config.incompleteScope=protectedScope]){
   const r=livePinReadback(change);
   assert.notEqual(r.status,0,r.stdout+r.stderr);
   assert.doesNotMatch(r.stdout,/P6_POST_CUTOVER_VARIABLE_READBACK_PASS_ACTIVE_BOTH/);
 }
});
test("legacy PAUSED and SOURCE_ONLY pin modes keep their original route expectations",()=>{
 for(const [m,source] of [["PAUSED","false"],["SOURCE_ONLY","true"]]){
  const r=livePinReadback(s=>{for(const scope of ["target/repo",protectedScope]){s.vars[scope][keys[0]]=source;s.vars[scope][keys[1]]="false";}},m);
  assert.equal(r.status,0,r.stdout+r.stderr);
  assert.match(r.stdout,new RegExp("P6_POST_CUTOVER_VARIABLE_READBACK_PASS_"+m+"_NO_WRITES"));
 }
});
