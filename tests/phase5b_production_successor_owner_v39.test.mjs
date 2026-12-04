import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync,execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";

const source=readFileSync(new URL("../scripts/v39_phase5b_source_only_successor_owner.sh",import.meta.url),"utf8");
const successorBase="3fa7ace6ceed8711edf2becb3f4506d1dad684e4";
const candidateFunction=source.slice(source.indexOf("target_989_candidate_ok(){"),source.indexOf("target_989_tree_ok(){"));
test("Day8 successor candidate accepts only the exact open #989 on reviewed #988 main",()=>{
 assert.match(source,/TARGET_PR=989\n OLD=3fa7ace6ceed8711edf2becb3f4506d1dad684e4/);
 const repo={full_name:"HKcode22/ReplitTranvr"},head="a".repeat(40);
 const valid={number:989,state:"open",merged:false,head:{sha:head,repo},base:{ref:"main",sha:successorBase,repo}};
 const shell=`R=HKcode22/ReplitTranvr; SUCCESSOR_BASE=${successorBase}; gh(){ printf '%s\\n' "$P5B_CANDIDATE_JSON"; }; main(){ printf '%s\\n' "$P5B_MAIN"; }; ${candidateFunction}\ntarget_989_candidate_ok "$P5B_HEAD"`;
 const run=(candidate,main=successorBase)=>spawnSync("bash",["-c",shell],{encoding:"utf8",timeout:10000,
  env:{...process.env,P5B_CANDIDATE_JSON:JSON.stringify(candidate),P5B_MAIN:main,P5B_HEAD:head}});
 assert.equal(run(valid).status,0,run(valid).stderr);
 for(const bad of [
  {...valid,number:988},{...valid,state:"closed",merged:true},
  {...valid,head:{...valid.head,sha:"b".repeat(40)}},
  {...valid,base:{...valid.base,sha:"b".repeat(40)}},
  {...valid,base:{...valid.base,ref:"other"}},
 ])assert.notEqual(run(bad).status,0);
 assert.notEqual(run(valid,"b".repeat(40)).status,0);
});
const boundary="stage=EXACT_CI\n";
assert.equal(source.split(boundary).length,2);
// Exercise the actual shell admission, including all real jq predicates.
// Stop immediately before target CI and mutation; the narrow relay gate
// under test is read-only and must not invoke any other API or command.
const admission=source.slice(0,source.indexOf(boundary))+"\nprintf '%s\\n' \"SUCCESSOR_RELAY_ADMITTED target=$TARGET_PR old=$OLD relay=$ROLD mode=$ROUTE_MODE\"\n";
const relayHead="c1fe9bd517bf7227b1408acb641368a497128c76",relayBase="2d96b22345908aa4334335aa899aec71b2fec2cb";
const merged="a".repeat(40),tree="b".repeat(40),target="c".repeat(40);
function run(mutate=()=>{},mode="DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_986"){
 const dir=mkdtempSync(join(tmpdir(),"p5b-successor-relay-")),bin=join(dir,"bin"),fixture=join(dir,"fixture.json"),trace=join(dir,"calls.jsonl");
 mkdirSync(bin);
 const f={head:relayHead,main:merged,pr:{number:32,merged:true,state:"closed",base:{ref:"main"},head:{sha:relayHead},merge_commit_sha:merged},
  commit:{tree:{sha:tree},parents:[{sha:relayBase},{sha:relayHead}]},headTree:tree,
  ci:{id:46187894878,head_sha:relayHead,event:"pull_request",path:".github/workflows/external-clock.yml",run_attempt:1,status:"completed",conclusion:"success"}};
 mutate(f);writeFileSync(fixture,JSON.stringify(f));writeFileSync(join(dir,"admission.sh"),admission);
 const mock=String.raw`
const fs=require('node:fs');const a=process.argv.slice(2),f=JSON.parse(fs.readFileSync(process.env.P5B_RELAY_GATE_FIXTURE,'utf8'));
fs.appendFileSync(process.env.P5B_RELAY_GATE_TRACE,JSON.stringify(a)+'\n');
if(a[0]!=='api')process.exit(97);const p=a[1];let x;
if(p==='user')x='HKcode22';
else if(p==='repos/HKcode22/TravnrClockRelay/pulls/32')x=f.pr;
else if(p==='repos/HKcode22/TravnrClockRelay/git/ref/heads/main')x=f.main;
else if(p==='repos/HKcode22/TravnrClockRelay/git/commits/'+f.head)x=f.headTree;
else if(p==='repos/HKcode22/TravnrClockRelay/git/commits/'+f.pr.merge_commit_sha)x=f.commit;
else if(p==='repos/HKcode22/TravnrClockRelay/actions/runs/46187894878')x=f.ci;
else process.exit(96);
process.stdout.write((typeof x==='string'?x:JSON.stringify(x))+'\n');
`;
 writeFileSync(join(bin,"gh"),"#!"+process.execPath+"\n"+mock,{mode:0o700});
 try{
  const result=spawnSync("bash",[join(dir,"admission.sh"),mode,target],{encoding:"utf8",timeout:10000,
   env:{PATH:bin+":"+process.env.PATH,HOME:process.env.HOME,LANG:"C",P5B_RELAY_GATE_FIXTURE:fixture,P5B_RELAY_GATE_TRACE:trace}});
  assert.equal(result.error,undefined,result.error?.message);
  const calls=readFileSync(trace,"utf8").trim().split("\n").map(JSON.parse);
  assert(calls.every(a=>a[0]==="api"&&!a.includes("POST")&&!a.includes("PATCH")&&!a.includes("PUT")));
  return result;
 }finally{rmSync(dir,{recursive:true,force:true});}
}
for(const mode of ["DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_986","RECOVER_EXACT_MERGED_PAUSED_TARGET_986","VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY"])
 test(mode+" accepts only the exact completed relay and does not repeat #985 or V0115",()=>{
  const r=run(undefined,mode);assert.equal(r.status,0,r.stderr);
  assert.match(r.stdout,new RegExp("target=986 old=86fac97f769c8fb3f4cc59ba0c0cca0c617b4269 relay="+merged+" mode=PAUSED"));
  assert(!r.stdout.includes("V0115"));
 });
for(const [name,change] of [
 ["unmerged relay",f=>{f.pr.merged=false;f.pr.state="open";}],
 ["wrong relay PR",f=>{f.pr.number=31;}],
 ["wrong reviewed relay head",f=>{f.pr.head.sha="d".repeat(40);}],
 ["wrong relay target branch",f=>{f.pr.base.ref="other";}],
 ["relay main moved",f=>{f.main="d".repeat(40);}],
 ["relay tree drift",f=>{f.commit.tree.sha="d".repeat(40);}],
 ["unexpected merge base",f=>{f.commit.parents[0].sha="d".repeat(40);}],
 ["unexpected merge parent",f=>{f.commit.parents[1].sha="d".repeat(40);}],
 ["squash or incomplete merge proof",f=>{f.commit.parents.pop();}],
 ["foreign CI head",f=>{f.ci.head_sha="d".repeat(40);}],
 ["rerun CI",f=>{f.ci.run_attempt=2;}],
 ["wrong CI path",f=>{f.ci.path=".github/workflows/other.yml";}],
 ["failed CI",f=>{f.ci.conclusion="failure";}],
 ["unfinished CI",f=>{f.ci.status="in_progress";f.ci.conclusion=null;}]
])test(name+" holds before target CI, dispatch or any mutation",()=>{
 const r=run(change);assert.equal(r.status,2,r.stdout+r.stderr);assert.match(r.stderr,/HOLD_SOURCE_ONLY_CUTOVER/);
 assert(!r.stdout.includes("SUCCESSOR_RELAY_ADMITTED"));
});

// Execute the entire unchanged owner shell and the actual immutable pause
// helper. The fake GH boundary implements GET metadata only; a variable write,
// workflow dispatch, cancellation, merge, DB helper or quiet wait is fatal.
const readonlyMode="VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY";
const relay32Actual="4a061e1521c786d579dec1ccfa32ed0adec83a34",relay33Actual="f66fc6294c16f86fb14aa2f202535992c3701373",relay33Head="3faa9a5757fb66f5d569217a14102b30546b74bd",relay33Tree="0fa6e03d20a3ebb5776e8d87abda433a0c57f0d0";
function successor33Fixture(s){
 s.relayPr.merge_commit_sha=relay32Actual;s.relayMain=relay33Actual;
 const repo={full_name:"HKcode22/TravnrClockRelay"};
 s.relay33Pr={number:33,merged:true,state:"closed",base:{ref:"main",sha:relay32Actual,repo},head:{sha:relay33Head,repo},merge_commit_sha:relay33Actual};
 s.relay33Commit={sha:relay33Actual,tree:{sha:relay33Tree},parents:[{sha:relay32Actual},{sha:relay33Head}]};s.relay33HeadTree=relay33Tree;
 s.relay33Ci={id:46331580752,head_sha:relay33Head,event:"pull_request",path:".github/workflows/external-clock.yml",run_attempt:1,status:"completed",conclusion:"success"};
 s.vars["relay/repo"].P6_RELAY_APPROVED_EXECUTABLE_SHA=relay33Actual;
}
const fullScript=fileURLToPath(new URL("../scripts/v39_phase5b_source_only_successor_owner.sh",import.meta.url));
// The historical owner shell downloads this exact immutable Git blob.
// Do not substitute the current, independently evolving pause helper.
const pauseBlob="4a29c7bb9ae3286d86fb7101ddbbf3a7b32b54a0";
const pauseBytes=execFileSync("git",["cat-file","blob",pauseBlob],{cwd:fileURLToPath(new URL("../",import.meta.url)),maxBuffer:65536});
assert.equal(createHash("sha1").update("blob "+pauseBytes.length+"\0").update(pauseBytes).digest("hex"),pauseBlob);
const targetMain="e".repeat(40),targetTree="f".repeat(40);
const ciPaths=[
 "v39-phase0-offline.yml","phase5b-source-diagnostics-offline.yml","phase5b-phase7-role-successor.yml","phase5b-runtime-successor-compatibility.yml",
 "phase5-one-signed-future-post-v0083-main-manual.yml","phase6-source-existing-p5-child-admission-offline-no-provider.yml","phase5-source-upcoming-queue-main-scheduled-readonly.yml",
 "phase5-public-frozen-private-flight-packet-leak-guard.yml","phase5-actual-source-native-flight-candidates-readonly-manual.yml","phase2g-yssy-p25-published-identity-readonly.yml",
 "phase2g-yssy-p25-release-no-provider-ci.yml","phase2g-yssy-p25-release-postgres-ci.yml","phase6-private-later-enrollment.yml","phase6-nonpaid-source-day-prepare-publish.yml",
 "phase5-github-fids-source-release-guard-offline.yml","phase5-cd-github-one-queued-t24-witness-main-manual.yml","phase5-source-login-and-manual-owner-disposable-pg16.yml",
 "phase5-v0080-github-runtime-prearm-real-pg16.yml","phase5-amendment-c-segmented-day-stage6-stage8-offline.yml","phase3-gate4-owned-handoff-ci.yml",
 "phase5-v0082-atomic-segmented-day-pg16-no-provider.yml","phase5-stage9-v0079-db-prepare-offline.yml","phase5-stage8-v0079-daily-prepare-proposals-offline.yml",
 "phase5b-conditional-t24-witness-pg16.yml","phase5-v0088-real-queue-stage14-disposable-pg16.yml","phase5-v0091-source-bound-registration-disposable-pg16.yml",
 "phase5-amendment-e-endpoint-evidence-review-offline.yml","phase6-admission-diagnostics-offline.yml","phase5-reviewed-replit-callback-only-build-no-provider.yml",
 "phase7-inert-storage-disposable-pg16.yml","phase7-durable-derived-bundle-disposable-pg16.yml","phase5-v0083-five-rest-category-atomic-pg16-no-provider.yml",
 "phase5b-conditional-post-commission.yml"
];
const runFor=path=>100+ciPaths.indexOf(path);
function fullFixture(){
 const rows=ciPaths.map((name,n)=>({id:100+n,head_sha:target,path:".github/workflows/"+name,status:"completed",conclusion:"success",run_attempt:1}));
 let jobId=1000;
 const job=(name,run_id,conclusion="success",steps=[])=>({id:++jobId,run_id,run_attempt:1,head_sha:target,name,status:"completed",conclusion,steps});
 const step=(name,conclusion="success")=>({name,conclusion,status:"completed"});
 const callbackId=runFor("phase5-reviewed-replit-callback-only-build-no-provider.yml"),pgId=runFor("phase7-durable-derived-bundle-disposable-pg16.yml"),postId=runFor("phase5b-conditional-post-commission.yml");
 const vars={
  "target/repo":{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:targetMain,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:targetMain,P7_EXPIRY_APPROVED_MAIN_SHA:targetMain,
   P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P5_AUTO_SOURCE_DISPATCH_ENABLED:"false",P5_POST_AUTO_DISPATCH_ENABLED:"false",
   P6_FULL_RETENTION_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P7_EXPIRY_ENABLED:"true",
   P5_PRIMARY_FIDS_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER",P6_PRIVATE_EPOCH_EXPIRY_MODE:"APPLY_DUE_ONLY",P6_PRIVATE_EPOCH_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER",
   P7_EXPIRY_APPROVAL:"APPLY_P7_DUE_ONLY_NO_PROVIDER",P6_ROLLING_CONTROLLER_ENABLED:"1",P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0"},
  "target/phase6-protected-runtime":{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:targetMain,P7_EXPIRY_APPROVED_MAIN_SHA:targetMain,P6_PRIVATE_POST_PARENT_ENABLED:"false"},
  "relay/repo":{P6_RELAY_APPROVED_EXECUTABLE_SHA:merged,TRAVNR_APPROVED_TARGET_MAIN_SHA:targetMain,TRAVNR_RELAY_PRIMARY_ENABLED:"1",TRAVNR_RELAY_ROLLING_ENABLED:"1",TRAVNR_RELAY_ROLLING_ROUTE:"INDEPENDENT_WAKE"}
 };
 for(const e of ["travnr-target-forward","travnr-cron-audit","travnr-cron-management","travnr-cron-lease-renewal"])vars["relay/"+e]={TRAVNR_APPROVED_TARGET_MAIN_SHA:targetMain};
 return {main:targetMain,relayMain:merged,targetTree,targetHeadTree:targetTree,
  targetPr:{headRefOid:target,baseRefOid:"86fac97f769c8fb3f4cc59ba0c0cca0c617b4269",state:"MERGED",mergeCommit:{oid:targetMain}},
  relayPr:{number:32,merged:true,state:"closed",base:{ref:"main"},head:{sha:relayHead},merge_commit_sha:merged},
  relayCommit:{tree:{sha:tree},parents:[{sha:relayBase},{sha:relayHead}]},relayHeadTree:tree,
  relayCi:{id:46187894878,head_sha:relayHead,event:"pull_request",path:".github/workflows/external-clock.yml",run_attempt:1,status:"completed",conclusion:"success"},
  ci:{total_count:rows.length,workflow_runs:rows},jobs:{
   [callbackId]:{total_count:1,jobs:[job("verify-offline-reviewed-receiver-build",callbackId,"success",[
    step("Prove source-equivalent callback-only build and historical constraints"),step("Explicit worker-only callback admission or exact reviewed source"),step("Build reviewed callback-only binary without provider or production credentials","skipped")])]},
   [pgId]:{total_count:2,jobs:[job("disposable-only",pgId),job("conditional-v0116-owner-real-pg16",pgId,"success",[step("Actual nonsuperuser V0116 install, rollback, readback, ACL and expiry")])]},
   [postId]:{total_count:3,jobs:[job("conditional-post-offline-contract",postId,"success",[step("Conditional producer signatures clocks scope and workflow contracts")]),job("verify-conditional-post-commission",postId,"skipped"),job("publish-one-conditional-post",postId,"skipped")]}
  },vars,calls:[],active:[{id:50001,head_branch:"main",head_sha:targetMain,path:".github/workflows/phase5-one-signed-day-source-child-dispatch.yml",status:"in_progress",created_at:"2026-11-29T14:20:00Z"}],
  blob:pauseBytes.toString("base64"),config:{},mainReads:0};
}
const fullMock=String.raw`
const fs=require('node:fs'),file=process.env.P5B_READONLY_FIXTURE,a=process.argv.slice(2),s=JSON.parse(fs.readFileSync(file,'utf8'));
s.calls.push(a);
function done(x,code=0){fs.writeFileSync(file,JSON.stringify(s));if(x!==undefined)process.stdout.write((typeof x==='string'?x:JSON.stringify(x))+'\n');process.exit(code);}
function unexpected(){done('UNEXPECTED_GH_OPERATION',97);}
if(a[0]==='pr'&&a[1]==='view'&&(a[2]==='986'||a[2]==='987'))done(s.targetPr);
if(a[0]!=='api'||a.some(x=>['POST','PATCH','PUT','DELETE','--input','-F','-f'].includes(x)))unexpected();
const p=a.find(x=>x==='user'||x.startsWith('repos/'));
if(p==='user')done(s.config.owner??'HKcode22');
const t='repos/HKcode22/ReplitTranvr',r='repos/HKcode22/TravnrClockRelay';
if(p===r+'/pulls/32')done(s.relayPr);
if(p===r+'/pulls/33'&&s.relay33Pr)done(s.relay33Pr);
if(p===r+'/git/commits/f66fc6294c16f86fb14aa2f202535992c3701373'&&s.relay33Commit)done(s.relay33Commit);
if(p===r+'/git/commits/3faa9a5757fb66f5d569217a14102b30546b74bd'&&s.relay33HeadTree)done(s.relay33HeadTree);
if(p===r+'/actions/runs/46331580752'&&s.relay33Ci)done(s.relay33Ci);
if(p===r+'/git/ref/heads/main')done(s.relayMain);
if(p===r+'/git/commits/c1fe9bd517bf7227b1408acb641368a497128c76')done(s.relayHeadTree);
if(p===r+'/git/commits/'+s.relayPr.merge_commit_sha)done(s.relayCommit);
if(p===r+'/actions/runs/46187894878')done(s.relayCi);
if(p===t+'/git/ref/heads/main'){s.mainReads++;done(s.config.finalMainDrift&&s.mainReads>3?'9'.repeat(40):s.main);}
if(p===t+'/git/commits/'+s.targetPr.headRefOid)done(s.targetHeadTree);
if(p===t+'/pulls/987'&&s.targetRestPr)done(s.targetRestPr);
if(p===t+'/git/commits/'+s.targetPr.mergeCommit.oid)done(s.targetCommit&&!a.includes('--jq')?s.targetCommit:s.targetTree);
if(p.startsWith(t+'/actions/runs?head_sha='))done(s.ci);
const jm=p.match(/\/actions\/runs\/(\d+)\/jobs\?per_page=100$/);if(jm&&s.jobs[jm[1]])done(s.jobs[jm[1]]);
if(p===t+'/git/blobs/4a29c7bb9ae3286d86fb7101ddbbf3a7b32b54a0')done(s.blob);
if(p.includes('/variables?')){
 const repo=p.startsWith(t+'/')?'target':p.startsWith(r+'/')?'relay':null,env=p.match(/\/environments\/([^/]+)\/variables/),scope=repo+'/'+(env?env[1]:'repo');
 if(!Object.hasOwn(s.vars,scope)||s.config.failScope===scope)done(undefined,5);
 const variables=Object.entries(s.vars[scope]).map(([name,value])=>({name,value}));
 if(s.config.duplicateScope===scope)variables.push(variables[0]);
 const count=variables.length+(s.config.incompleteScope===scope?1:0),pages=[];
 for(let n=0;n<variables.length||n===0;n+=30)pages.push({total_count:count,variables:variables.slice(n,n+30)});
 done(pages);
}
if(p.startsWith(t+'/actions/runs?branch=main&status=')&&p.endsWith('&per_page=100')){
 const status=p.match(/[?&]status=([^&]+)/)[1],runs=s.active.filter(x=>x.status===status);
 done({total_count:s.config.badActive?runs.length+1:runs.length,workflow_runs:runs});
}
unexpected();
`;
function fullReadonly(change=()=>{},mode=readonlyMode){
 const dir=mkdtempSync(join(tmpdir(),"p5b-full-readonly-")),fixturePath=join(dir,"fixture.json");
 const fixture=fullFixture();change(fixture);const before=structuredClone(fixture.vars);writeFileSync(fixturePath,JSON.stringify(fixture));
 writeFileSync(join(dir,"gh"),"#!"+process.execPath+"\n"+fullMock,{mode:0o700});
 try{
  const out=spawnSync("bash",[fullScript,mode,target],{encoding:"utf8",timeout:30000,
   env:{PATH:dir+":"+process.env.PATH,HOME:process.env.HOME,LANG:"C",P5B_READONLY_FIXTURE:fixturePath}});
  assert.equal(out.error,undefined,out.error?.message);
  const after=JSON.parse(readFileSync(fixturePath,"utf8"));
  assert.deepEqual(after.vars,before,"a readonly probe must not change any variable");
  assert(after.calls.every(a=>a[0]==="api"||a[0]==="pr"&&a[1]==="view"),"no mutation command is permitted");
  assert(after.calls.every(a=>!a.some(x=>["POST","PATCH","PUT","DELETE"].includes(x))));
  assert(after.calls.every(a=>!a.some(x=>x.includes("per_page=1")&&!x.includes("per_page=100"))),"no mutation quiet gate");
  assert(after.calls.filter(a=>a.some(x=>x.includes("/git/blobs/"))).every(a=>a.some(x=>x.endsWith(pauseBlob))),"no DB, retention or pin helper downloaded");
  assert.doesNotMatch(out.stdout+out.stderr,/UNEXPECTED_GH_OPERATION/);
  return {...out,after,receipt:out.status===0?JSON.parse(out.stdout):null};
 }finally{rmSync(dir,{recursive:true,force:true});}
}
test("actual full readonly #986 path verifies active SOURCE without quiet, writes, retention or cancellation",()=>{
 const out=fullReadonly();assert.equal(out.status,0,out.stdout+out.stderr);
 assert.equal(out.receipt.status,"EXACT_MERGED_TARGET_986_PAUSED_PINS_VERIFIED_READONLY");
 assert.equal(out.receipt.reviewedHeadSha,target);assert.equal(out.receipt.targetMainSha,targetMain);assert.equal(out.receipt.relayMainSha,merged);
 assert.equal(out.receipt.drainState,"DRAINING");assert.equal(out.receipt.activeAfter[0].id,50001);
 assert.equal(out.receipt.cutoverReadinessCertified,false);assert.equal(out.receipt.githubDispatches,0);assert.equal(out.receipt.databaseWrites,0);
 assert.match(out.stderr,/EXACT_CI_PASS/);assert.doesNotMatch(out.stdout,/EXACT_CI_PASS/);
});
for(const [name,change] of [
 ["open target",s=>{s.targetPr.state="OPEN";s.main=s.targetPr.baseRefOid;}],
 ["target reviewed tree drift",s=>{s.targetTree="9".repeat(40);}],["target main moved",s=>{s.main="9".repeat(40);}],
 ["unmerged relay",s=>{s.relayPr.merged=false;}],
 ["failed exact CI",s=>{s.ci.workflow_runs[0].conclusion="failure";}],
 ["missing conditional POST workflow",s=>{s.ci.workflow_runs.pop();s.ci.total_count--;}],
 ["missing actual V0116 PG job",s=>{const j=s.jobs[runFor("phase7-durable-derived-bundle-disposable-pg16.yml")];j.jobs.pop();j.total_count--;}],
 ["skipped V0116 PG execution",s=>{s.jobs[runFor("phase7-durable-derived-bundle-disposable-pg16.yml")].jobs[1].conclusion="skipped";}],
 ["skipped actual V0116 test step",s=>{s.jobs[runFor("phase7-durable-derived-bundle-disposable-pg16.yml")].jobs[1].steps[0].conclusion="skipped";}],
 ["missing offline POST step",s=>{s.jobs[runFor("phase5b-conditional-post-commission.yml")].jobs[0].steps=[];}],
 ["protected POST ran during PR",s=>{s.jobs[runFor("phase5b-conditional-post-commission.yml")].jobs[2].conclusion="success";}],
 ["retried offline POST job",s=>{s.jobs[runFor("phase5b-conditional-post-commission.yml")].jobs[0].run_attempt=2;}],
 ["partial target pin",s=>{s.vars["target/repo"].P7_EXPIRY_APPROVED_MAIN_SHA=s.targetPr.baseRefOid;}],
 ["protected route enabled",s=>{s.vars["target/phase6-protected-runtime"].P6_PRIVATE_POST_PARENT_ENABLED="true";}],
 ["relay shadow drift",s=>{s.vars["relay/travnr-cron-audit"].TRAVNR_APPROVED_TARGET_MAIN_SHA=s.targetPr.baseRefOid;}],
 ["incomplete variable metadata",s=>{s.config.incompleteScope="target/repo";}],
 ["unknown variable read",s=>{s.config.failScope="target/phase6-protected-runtime";}],
 ["unverified active metadata",s=>{s.config.badActive=true;}],
 ["main drift after pause readback",s=>{s.config.finalMainDrift=true;}],
 ["immutable helper download corruption",s=>{s.blob=Buffer.from("#!/bin/bash\nexit 0\n").toString("base64");}]
])test("readonly #986 holds code2 and zero mutations for "+name,()=>{
 const out=fullReadonly(change);assert.equal(out.status,2,out.stdout+out.stderr);assert.equal(out.receipt,null);
 assert.doesNotMatch(out.stdout,/EXACT_MERGED_TARGET_986_PAUSED_PINS_VERIFIED_READONLY/);
});


test("T167/T169 exact #33 successor verifies existing #986 pause without mutation",()=>{
 const out=fullReadonly(successor33Fixture);assert.equal(out.status,0,out.stdout+out.stderr);assert.equal(out.receipt.relayMainSha,relay33Actual);assert.equal(out.receipt.targetMainSha,targetMain);assert.equal(out.receipt.githubDispatches,0);assert.equal(out.receipt.providerCalls,0);assert.equal(out.receipt.databaseWrites,0);
});
for(const [name,change] of [
 ["wrong successor main",s=>s.relayMain="9".repeat(40)],
 ["unmerged #33",s=>s.relay33Pr.merged=false],
 ["wrong #33 base",s=>s.relay33Pr.base.sha="9".repeat(40)],
 ["wrong #33 merge tree",s=>s.relay33Commit.tree.sha="9".repeat(40)],
 ["wrong #33 parent",s=>s.relay33Commit.parents[0].sha="9".repeat(40)],
 ["wrong #33 CI",s=>s.relay33Ci.run_attempt=2],
 ["old relay executable pin",s=>s.vars["relay/repo"].P6_RELAY_APPROVED_EXECUTABLE_SHA=relay32Actual],
 ["old relay protected override",s=>s.vars["relay/travnr-target-forward"].P6_RELAY_APPROVED_EXECUTABLE_SHA=relay32Actual]
])test("T167/T169 #33 read-only verifier refuses "+name,()=>{
 const out=fullReadonly(s=>{successor33Fixture(s);change(s);});assert.equal(out.status,2,out.stdout+out.stderr);assert.equal(out.receipt,null);
});

const mode987="VERIFY_EXACT_MERGED_PAUSED_TARGET_987_READONLY";
function successor987Fixture(s){
 successor33Fixture(s);
 const old="b7ca27f81d85525a0f473b25859748b5b68ab854";
 s.targetPr.baseRefOid=old;
 s.targetRestPr={number:987,state:"closed",merged:true,base:{sha:old,ref:"main",repo:{full_name:"HKcode22/ReplitTranvr"}},head:{sha:target,ref:"phase5b/20261128-pause-commission-reconcile",repo:{full_name:"HKcode22/ReplitTranvr"}},merge_commit_sha:targetMain,merged_at:"2026-11-30T04:10:00Z"};
 s.targetCommit={sha:targetMain,tree:{sha:targetTree},parents:[{sha:old},{sha:target}]};
 // #987 requires the full 34-path CI set, including the V0089 owner guard.
 s.ci.workflow_runs.push({id:100+ciPaths.length,head_sha:target,path:".github/workflows/phase5-v0089-guard-owner-disposable-pg16.yml",event:"pull_request",status:"completed",conclusion:"success",run_attempt:1});
 s.ci.total_count=s.ci.workflow_runs.length;
 assert.equal(s.ci.total_count,34);
 for(const row of s.ci.workflow_runs)row.event="pull_request";
}
test("T168 successor #987 verifies exact merged tree and paused pins without owner custody or mutation",()=>{
 const out=fullReadonly(successor987Fixture,mode987);
 assert.equal(out.status,0,out.stdout+out.stderr);
 assert.equal(out.receipt.status,"EXACT_MERGED_TARGET_987_PAUSED_PINS_VERIFIED_READONLY");
 assert.equal(out.receipt.githubDispatches,0);assert.equal(out.receipt.databaseWrites,0);
});
for(const [name,change,reason] of [
 ["wrong merge parent",s=>s.targetCommit.parents[0].sha="9".repeat(40),"EXACT_987_TESTED_TREE"],
 ["wrong merge tree",s=>s.targetCommit.tree.sha="9".repeat(40),"EXACT_987_TESTED_TREE"],
 ["duplicate exact CI path",s=>s.ci.workflow_runs.at(-1).path=s.ci.workflow_runs[0].path,"EXACT_987_CI_PATHS"],
 ["non-PR CI",s=>s.ci.workflow_runs[0].event="push","EXACT_987_CI_PATHS"],
 ["missing V0089 guard CI",s=>{s.ci.workflow_runs.pop();s.ci.total_count--;},"EXACT_987_CI_PATHS"]
])test("T168 successor #987 refuses "+name,()=>{
 const out=fullReadonly(s=>{successor987Fixture(s);change(s);},mode987);
 assert.equal(out.status,2,out.stdout+out.stderr);
 assert.match(out.stderr,new RegExp("reason="+reason+"(?:\\s|$)"));
});

// T172: exercise the actual split pin guard independently of the owner API.
test("Day8 successor permits only the separately evidenced runtime and retention predecessors",()=>{
 const defs=source.slice(source.indexOf("pin_candidates_ok(){"),source.indexOf("# Database time,"));
 const script=defs+'\nR=target; L=relay; ENV=protected; RUNTIME_OLD=c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027;\n'+
 'v(){ if [[ "$2" == P6_PHASE5B_RUNTIME_EXECUTABLE_SHA ]];then echo "$RUNTIME_VALUE";else echo "$RETENTION_VALUE";fi; }; vars(){ echo "[]"; }; value(){ echo __ABSENT__; };\n'+
 'target_980_pins_ok 3fa7ace6ceed8711edf2becb3f4506d1dad684e4 "$NEW_PIN"';
 const run=(runtime,retention)=>spawnSync("bash",["-c",script],{encoding:"utf8",env:{...process.env,RUNTIME_VALUE:runtime,RETENTION_VALUE:retention,NEW_PIN:"f".repeat(40)}});
 assert.equal(run("c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027","3fa7ace6ceed8711edf2becb3f4506d1dad684e4").status,0);
 assert.equal(run("f".repeat(40),"f".repeat(40)).status,0);
 assert.notEqual(run("3fa7ace6ceed8711edf2becb3f4506d1dad684e4","3fa7ace6ceed8711edf2becb3f4506d1dad684e4").status,0);
 assert.notEqual(run("c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027","c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027").status,0);
 assert.notEqual(run("a".repeat(40),"3fa7ace6ceed8711edf2becb3f4506d1dad684e4").status,0);
});

test("990 exact CI demands distinct mandatory paths, successful real job steps and no draft auto-promotion",()=>{
 const head="a".repeat(40);
 const start=source.indexOf("target_990_ci_ok(){"),end=source.indexOf("target_990_review_ok(){");
 assert(start>=0&&end>start);
 const defs=source.slice(start,end),filterPath=fileURLToPath(new URL("../review-tools/phase5b_day8_offline_ci.jq",import.meta.url));
 const filterText=readFileSync(filterPath,"utf8"),paths=[...filterText.matchAll(/"(\.github\/workflows\/[a-z0-9-]+\.yml)"/g)].map(m=>m[1]);
 assert.equal(paths.length,37);assert.equal(new Set(paths).size,37);
 const historical=".github/workflows/phase5-amendment-e-endpoint-evidence-review-offline.yml";
 assert.ok(!paths.includes(historical));
 const rows=paths.map(path=>({path,head_sha:head,event:"pull_request",run_attempt:1,status:"completed",conclusion:"success"}));
 const check=workflow_runs=>({total_count:workflow_runs.length,workflow_runs});
 const run=x=>spawnSync("bash",["-c",defs+'\ntarget_990_ci_ok "$CHECKS" "$HEAD" "$FILTER"'],{encoding:"utf8",env:{...process.env,HEAD:head,CHECKS:JSON.stringify(x),FILTER:filterPath}}).status;
 assert.equal(run(check(rows)),0);
 assert.notEqual(run(check([...rows.slice(0,-1),rows[0]])),0);
 assert.notEqual(run(check(rows.slice(0,-1))),0);
 assert.notEqual(run(check([...rows,rows[0]])),0);
 assert.equal(run(check([...rows.slice(0,-1),{...rows.at(-1),run_attempt:2}])),0);
 for(const bad of [{run_attempt:0},{run_attempt:1.5},{run_attempt:null},{head_sha:"b".repeat(40)},{event:"workflow_dispatch"},{status:"in_progress"},{conclusion:"failure"}])assert.notEqual(run(check([...rows.slice(0,-1),{...rows.at(-1),...bad}])),0);
 const extra={...rows[0],path:historical,conclusion:"failure"};
 assert.equal(run(check([...rows,extra])),0);
 assert.equal(run(check([...rows,{...extra,path:".github/workflows/unrelated-fixture.yml",status:"in_progress",conclusion:null}])),0);
 assert.notEqual(run({total_count:rows.length+1,workflow_runs:rows}),0);
 assert.notEqual(run(check([...rows,{...extra,head_sha:"b".repeat(40)}])),0);
 const job=(x)=>spawnSync("bash",["-c",defs+'\n target_990_job_ok "$CHECKS" "$HEAD" 12 2 check step'],{encoding:"utf8",env:{...process.env,HEAD:head,CHECKS:JSON.stringify({total_count:1,jobs:[{head_sha:head,run_id:12,name:"check",status:"completed",conclusion:"success",run_attempt:2,steps:[{name:"step",status:"completed",conclusion:"success"}],...x}]})}}).status;
 assert.equal(job({}),0);
 for(const bad of [{run_attempt:1},{run_attempt:3},{run_attempt:0},{run_attempt:1.5},{run_attempt:null},{run_id:13},{head_sha:"b".repeat(40)},{steps:[]},{conclusion:"failure"}])assert.notEqual(job(bad),0);
 assert.match(source,/if \[\[ "\$num" == 990 \]\];then[\s\S]*?EXACT_990_DRAFT_NO_AUTO_REVIEW[\s\S]*?target_990_release_authority_ok "\$head"/);
 assert.match(source,/actions\/runs\/\$run\/attempts\/\$attempt\/jobs/);
 assert.match(source,/TARGET_PR=990\n OLD=d01dfe5e28e45a0bc44467d438007b9eff112759/);
});

test("staged hosted readiness receipt is exact, redacted, fresh and never a paid GO",async()=>{
 const {validateDay8StagedReadinessReceipt}=await import("../review-tools/v39_phase5b_day8_migration_stack_owner.mjs");
 const head="b".repeat(40),review="c".repeat(64),at=Date.parse("2026-12-01T08:00:00.000Z"),p={head,runId:123456,startedAt:at-1000,completedAt:at+1000,now:at+2000};
 const x={schema:"v39.phase5b.hosted-day8-staged-readiness.v1",status:"EXACT_STAGED_HOSTED_DAY8_RESTRICTED_READBACK_NO_GO",headSha:head,reviewSha256:review,runId:"123456",observedAtUtc:new Date(at).toISOString(),restrictedReaderVerified:true,restrictedPublisherVerified:true,originalCustodyKeys:11,emptyOriginalCustody:true,budgetLedgerVerified:true,t24CatalogVerified:true,settlementCatalogVerified:true,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
 assert.equal(validateDay8StagedReadinessReceipt(x,p,review),true);
 for(const v of [{...x,phase6PaidGo:true},{...x,emptyOriginalCustody:false},{...x,reviewSha256:"a".repeat(64)},{...x,originalCustodyKeys:10},{...x,privateMapping:"never"}])assert.throws(()=>validateDay8StagedReadinessReceipt(v,p,review),/ACTUAL_STAGED_READINESS_RECEIPT/);
 assert.throws(()=>validateDay8StagedReadinessReceipt(x,{...p,now:at+600001},review),/ACTUAL_STAGED_READINESS_RECEIPT/);
});

test("S009 single owner launcher has named failures and skips exact installed stack without replay",()=>{
 const path="review-tools/phase5b_day8_release_owner.sh",launcher=readFileSync(path,"utf8");
 assert.equal(spawnSync("bash",["-n",path]).status,0);
 const invalid=spawnSync("bash",[path,"bad"],{encoding:"utf8"});
 assert.equal(invalid.status,2);assert.match(invalid.stderr,/stage=PRECHECK reason=EXACT_HEAD_REQUIRED/);
 assert.match(launcher,/INDEPENDENT_EXACT_HEAD_REVIEW_MISSING/);
 assert.match(launcher,/DRAFT_NO_AUTO_PROMOTION/);
 assert.match(launcher,/EXACT_STACK_ALREADY_INSTALLED_NOT_REPEATED/);
 assert.match(launcher,/EXACT_POLICY_EXISTS_VERIFY_STAGED_PINS_BEFORE_ARM_NO_REPLAY/);
 assert.match(launcher,/PAID_EXECUTION_NOT_ARMED/);
 assert.match(launcher,/EXACT_MERGE_REQUIRED/);
 assert.match(launcher,/LOCAL_CHANGES_PRESERVED/);
 assert.match(launcher,/V6_WORKSPACE_READY_FOR_PUBLICATION/);
 assert.match(launcher,/phase5b_day8_offline_ci\.jq/);
 assert.match(readFileSync(new URL("../review-tools/v39_phase5b_day8_migration_stack_owner.mjs",import.meta.url),"utf8"),/phase5b_day8_offline_ci\.jq/);
 assert.match(launcher,/assertFencedDay8CustodyClear/);
 assert.match(launcher,/git switch --detach "\$M"/);
 assert.doesNotMatch(launcher,/\bgh pr ready\b|\bgit reset\b|\bgit checkout\b|VERIFY_AND_ARM_STAGED_HOSTED_DAY8_ONCE/);
});


test("owner-authorized nonpaid cutover is exact-owner only, and every hosted authority key is refused",()=>{
 const start=source.indexOf("target_990_owner_pr_ok(){"),end=source.indexOf("target_990_release_authority_ok(){");
 assert(start>=0&&end>start);
 const defs=source.slice(start,end),head="a".repeat(40),repo="HKcode22/ReplitTranvr";
 const pr={number:990,head:{sha:head,repo:{full_name:repo}},base:{ref:"main",repo:{full_name:repo}},user:{login:"HKcode22"},state:"open",merged:false};
 const run=(p,actor,rows)=>spawnSync("bash",["-c",defs+'\nR=HKcode22/ReplitTranvr; target_990_owner_pr_ok "$PR" "$HEAD" "$ACTOR" && target_990_owner_disarmed_ok "$ROWS"'],{encoding:"utf8",env:{...process.env,PR:JSON.stringify(p),HEAD:head,ACTOR:actor,ROWS:JSON.stringify(rows)}}).status;
 assert.equal(run(pr,"HKcode22",[]),0);
 assert.equal(run({...pr,state:"closed",merged:true},"HKcode22",[{name:"unrelated",value:"1"}]),0);
 assert.notEqual(run(pr,"another-user",[]),0);
 for(const p of [{...pr,number:989},{...pr,user:{login:"another-user"}},{...pr,head:{...pr.head,sha:"b".repeat(40)}},{...pr,head:{...pr.head,repo:{full_name:"fork/repo"}}},{...pr,base:{...pr.base,ref:"other"}},{...pr,state:"closed"}])assert.notEqual(run(p,"HKcode22",[]),0);
 for(const name of ["P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA","P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA","P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256","P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED","P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM"])assert.notEqual(run(pr,"HKcode22",[{name,value:"0"}]),0);
 const auth=source.slice(end,source.indexOf("target_990_tree_ok(){",end));
 assert.match(auth,/target_990_review_ok "\$h";return/);
 assert.match(auth,/TARGET_PR.*990.*ROUTE_MODE.*PAUSED/);
 assert.match(auth,/for scope in repo "\$ENV"/);
 assert.match(source,/DEPLOY_EXACT_OWNER_APPROVED_PAUSED_TARGET_990\) OWNER_NONPAID=1/);
});

test("owner-only authority is restricted to inert schema, never staged policy or paid arm",async()=>{
 const {isDay8OwnerNonpaidSchemaMode}=await import("../review-tools/v39_phase5b_day8_migration_stack_owner.mjs");
 assert.equal(isDay8OwnerNonpaidSchemaMode("INSTALL_OWNER_APPROVED_NONPAID_STACK_ONCE"),true);
 for(const mode of ["INSTALL_REVIEWED_STACK_ONCE","INSPECT_STACK_READONLY","INSPECT_HOSTED_POLICY_READONLY","STAGE_REVIEWED_HOSTED_DAY8_ONCE","VERIFY_AND_ARM_STAGED_HOSTED_DAY8_ONCE","OWNER_APPROVED_NONPAID",undefined])assert.equal(isDay8OwnerNonpaidSchemaMode(mode),false);
 const code=readFileSync("review-tools/v39_phase5b_day8_migration_stack_owner.mjs","utf8");
 assert.match(code,/if\(ownerNonpaid\)return null/);
 assert.match(code,/const review=await assertPinned\(\);\s*need\(hash\(review\),"INDEPENDENT_EXACT_REVIEW"\)/);
 assert.match(code,/OWNER_NONPAID_HOSTED_AUTHORITY_PRESENT/);
 const launcher=readFileSync("review-tools/phase5b_day8_release_owner.sh","utf8");
 assert.match(launcher,/stage=HOSTED_POLICY\nif \[\[ "\$AUTHORITY" == INDEPENDENT_REVIEW \]\];then[\s\S]*?STAGE_REVIEWED_HOSTED_DAY8_ONCE[\s\S]*?HOSTED_PAID_POLICY_NOT_STAGED_INDEPENDENT_AUTHORITY_REQUIRED/);
 assert.match(launcher,/INSTALL_OWNER_APPROVED_NONPAID_STACK_ONCE/);
 assert.match(launcher,/independentReview=false paidAdmission=false/);
 assert.match(launcher,/DRAFT_NO_AUTO_PROMOTION/);
 assert.doesNotMatch(launcher,/\bgh pr ready\b|VERIFY_AND_ARM_STAGED_HOSTED_DAY8_ONCE/);
});


test("typed owner paid authority binds the original exact pilot, never claims independent human review",async()=>{
 const {day8OwnerAdmissionAuthority,day8OwnerPaidMode,day8OwnerAuthorityMigrationBody,DAY8_OWNER_AUTHORITY_MIGRATION}=await import("../review-tools/v39_phase5b_day8_migration_stack_owner.mjs");
 const scope={actor:"HKcode22",main:"3984639013b4672e0fa4690c8e5b0eb78f91a453",head:"5cb08049526732c3ba93f2ab9a2db347858cbfa9",amendment:"e".repeat(40)};
 const x=day8OwnerAdmissionAuthority(scope),receipt=JSON.parse(x.receipt);
 assert.equal(x.kind,"OWNER_APPROVED_BOUNDED_PAID");assert.equal(receipt.independentHumanReview,false);
 assert.equal(receipt.maximumSourceGets,12);assert.equal(receipt.maximumPostGets,4);assert.equal(receipt.maximumApiUnits,32);
 assert.equal(receipt.ordinaryPhase6Paused,true);assert.equal(receipt.automaticReplay,false);
 assert.equal(day8OwnerAdmissionAuthority(scope).digest,x.digest);
 for(const bad of [{actor:"different"},{main:"a".repeat(40)},{head:"a".repeat(40)},{amendment:scope.main},{amendment:"bad"}])assert.throws(()=>day8OwnerAdmissionAuthority({...scope,...bad}),/OWNER_PAID_EXACT_SCOPE/);
 assert.equal(day8OwnerPaidMode("COMMISSION_AND_ARM_OWNER_APPROVED_DAY8_ONCE"),true);
 assert.equal(day8OwnerPaidMode("INSTALL_OWNER_APPROVED_NONPAID_STACK_ONCE"),false);
 const sql=day8OwnerAuthorityMigrationBody(readFileSync(DAY8_OWNER_AUTHORITY_MIGRATION[0]));
 assert.match(sql,/GENERATED ALWAYS AS \(release_authority_sha256\) STORED/);
 assert.match(sql,/independentHumanReview.*false/);
 assert.throws(()=>day8OwnerAuthorityMigrationBody(Buffer.from("changed")),/OWNER_AUTHORITY_SQL_BLOB_DRIFT/);
 const source=readFileSync("review-tools/v39_phase5b_day8_migration_stack_owner.mjs","utf8");
 assert.match(source,/if\(ownerPaid\)return authority.digest/);
 assert.match(source,/OWNER_ADMISSION_FRESH_BUDGET_VERIFIED_NO_PAID_GO/);
 assert.match(source,/Date.now\(\)<budgetUntil/);
 assert.match(source,/EXACT_PUBLISHED_RECEIVER/);
});


test("one owner paid command reuses the adopted release without cutover, schema reinstall or direct child dispatch",()=>{
 const path="review-tools/phase5b_day8_owner_paid_once.sh",s=readFileSync(path,"utf8");
 assert.equal(spawnSync("bash",["-n",path]).status,0);
 const bad=spawnSync("bash",[path,"bad","1"],{encoding:"utf8"});assert.equal(bad.status,2);assert.match(bad.stderr,/HOLD_DAY8_OWNER_PAID_EXACT_AMENDMENT/);
 assert.match(s,/COMMISSION_AND_ARM_OWNER_APPROVED_DAY8_ONCE/);
 assert.doesNotMatch(s,/gh pr merge|git switch|INSTALL_REVIEWED_STACK_ONCE|gh workflow run/);
 const code=readFileSync("review-tools/v39_phase5b_day8_migration_stack_owner.mjs","utf8");
 assert.match(code,/ownerBudget\("preclaim"\)[\s\S]*?const fresh=await safeFence\(\)[\s\S]*?claimFencedDay8SuccessorOnce/);
 assert.match(code,/ownerBudget\("prearm"\)/);
});


test("S009 original owner amendment retained byte-for-byte outside callback census; historical executable path and launchers remain pinned",()=>{
 const old="scripts/v39_phase5b_day8_migration_stack_owner.mjs",copy="review-tools/v39_phase5b_day8_migration_stack_owner.mjs";
 const hash=(p)=>spawnSync("git",["hash-object",p],{encoding:"utf8"}).stdout.trim();
 assert.equal(hash(old),"b56453ccc73dd96d752185b418d4834921e20980");
 assert.equal(hash(copy),"ad3dae22ffd3345d2d4966268e8962427887070b");
 const paid=readFileSync("review-tools/phase5b_day8_owner_paid_once.sh","utf8");
 assert(paid.includes('fetch_exact "$A" '+old+' "$D/stack.mjs"'));
 const artifact=readFileSync(copy,"utf8");
 assert(artifact.includes('fetchBytes("'+old+'",ownerPaid?amendment:head)'));
 // The current candidate callback pin is intentionally not fixed by this
 // historical owner-amendment test. The dedicated V6 release test verifies
 // the single committed .replit pin, exact ancestor and executable/config
 // equivalence. Keep the original owner helper hashes and launchers above.
 for(const workflow of [".github/workflows/phase5b-source-diagnostics-offline.yml",".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml"]){
  const w=readFileSync(workflow,"utf8");assert(w.includes("'"+old+"'"));assert(w.includes("'"+copy+"'"));
 }
});
