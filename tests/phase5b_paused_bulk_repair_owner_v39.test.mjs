import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,basename} from "node:path";
import {spawnSync} from "node:child_process";

const source=new URL("../scripts/v39_phase5b_paused_bulk_repair_985_owner.sh",import.meta.url);
const head="a".repeat(40),relayHead="b".repeat(40),merged="c".repeat(40);
const target="target-cutover",install="v0115",actor="pre-actors",budget="budget",inventory="preservation",account="free-account",relay="relay";
const sequence=[target,install,actor,budget,inventory,account,relay];
const filenames={
 [install]:"v39_phase5b_v0115_owner_once_v39.mjs",
 [actor]:"v39_phase5b_pre_actor_diagnostic_owner.mjs",
 [budget]:"v39_phase5b_budget_reconcile_owner.mjs",
 [inventory]:"v39_phase5b_retention_p7_inventory_owner.mjs",
 [account]:"free-account.mjs",[relay]:"relay-owner.mjs",
};
const output={
 [target]:{status:"EXACT_PAUSED_TARGET_CUTOVER"},
 [install]:{status:"V0115_INSTALLED_EXACT_NO_GO",phase6PaidGo:false,postIssuerCommissioned:false},
 [actor]:{status:"PRE_ACTOR_DIAGNOSTIC_VERIFIED_NO_PROVIDER_NO_WRITES",actorPreflightVerified:true,cleanupVerified:true,paidStepsSkipped:true,phase6PaidGo:false},
 [budget]:{status:"REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO",irreversibleReservedUnits:40,mismatchCount:0,elapsedDateUnreservedUnits:100,currentAndFutureDateUnreservedUpperBound:200,protectedFloor:10,providerCalls:0,databaseWrites:0,phase6PaidGo:false},
 [inventory]:{status:"P5B_RETENTION_AND_P7_STORAGE_METADATA_READONLY",providerCalls:0,databaseWrites:0},
 [account]:{status:"FREE_ACCOUNT_PREARM_STABLE_ZERO_ACTIVE_SUBSCRIPTIONS_NO_PAID_PROVIDER",apiUnitsRemaining:900,providerPaidGets:0,providerMutations:0},
 [relay]:{status:"EXACT_RETENTION_RELAY_SUCCESSOR_VERIFIED",phase6PaidGo:false},
};

// Exercise the real Bash control flow, pipelines, downloads, and Git blob
// checks. Child programs and GitHub are isolated test doubles: no provider,
// database, network, or operator-home write can occur. Only the receipt
// directory is relocated in the executable copy; HOME is never changed.
const ghMock=String.raw`
const fs=require("node:fs"),crypto=require("node:crypto");
const f=JSON.parse(fs.readFileSync(process.env.P5B_BULK_SMOKE_FIXTURE,"utf8"));
const a=process.argv.slice(2),p=a[1],out=x=>process.stdout.write(typeof x==="string"?x+"\n":JSON.stringify(x)+"\n");
fs.appendFileSync(process.env.P5B_BULK_SMOKE_TRACE,JSON.stringify({kind:"gh",args:a})+"\n");
if(a[0]!=="api"||a.some(x=>["POST","PATCH","DELETE","PUT"].includes(x)))process.exit(98);
if(p==="user")out("HKcode22");
else if(p==="repos/HKcode22/ReplitTranvr/pulls/985")out({head:{sha:f.wrongTargetHead?"d".repeat(40):f.head},base:{ref:"main"},state:f.targetMerged?"closed":"open",merged:!!f.targetMerged,merge_commit_sha:f.merged});
else if(p==="repos/HKcode22/TravnrClockRelay/pulls/32")out({head:{sha:f.relayHead},base:{ref:"main"},state:f.relayMerged?"closed":"open",merged:!!f.relayMerged});
else if(p==="repos/HKcode22/TravnrClockRelay/actions/runs/123")out({head_sha:f.relayHead,event:"pull_request",run_attempt:1,status:"completed",conclusion:f.failedCi?"failure":"success",path:".github/workflows/external-clock.yml"});
else if(p==="repos/HKcode22/ReplitTranvr/git/ref/heads/main")out(f.merged);
else if(p.includes("/contents/")){
 const [path,ref]=p.split("/contents/")[1].split("?ref=");
 if(ref!==(p.includes("/TravnrClockRelay/")?f.relayHead:f.head))process.exit(97);
 if(path===f.failedDownload)process.exit(71);
 let text;
 if(path==="scripts/v39_phase5b_paused_bulk_repair_985_owner.sh")text=fs.readFileSync(f.executable,"utf8")+(f.wrongSelf?"\n# different immutable file\n":"");
 else if(path==="scripts/v39_phase5b_source_only_successor_owner.sh")text='#!/usr/bin/env bash\nexec node __target_cutover__ "$@"\n';
 else text="// Reviewed child fixture; execution is intercepted by the test node shim.\n";
 const b=Buffer.from(text),sha=crypto.createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
 out({type:"file",encoding:"base64",sha:path===f.wrongDigest?"e".repeat(40):sha,content:b.toString("base64")});
}else if(p.includes("/git/blobs/")){
 const b=f.fixedBlobs[p.split("/git/blobs/")[1]];if(!b)process.exit(96);out(b);
}else process.exit(95);
`;
const nodeMock=String.raw`
const fs=require("node:fs"),path=require("node:path");
const f=JSON.parse(fs.readFileSync(process.env.P5B_BULK_SMOKE_FIXTURE,"utf8"));
const a=process.argv.slice(2),file=path.basename(a[0]);
const stage=file==="__target_cutover__"?"target-cutover":Object.entries(f.filenames).find(([,v])=>v===file)?.[0];
if(!stage)process.exit(94);
const keys=["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET"];
const env=Object.fromEntries(keys.map(k=>[k,!!process.env[k]]));
for(const k of ["ADB_AUTO_COLLECT","V39_PHASE6_PROCESS_ARMED","V39_PHASE6_OWNER_APPROVED"])env[k]=process.env[k]??null;
fs.appendFileSync(process.env.P5B_BULK_SMOKE_TRACE,JSON.stringify({kind:"child",stage,args:a.slice(1),env})+"\n");
const result=Object.hasOwn(f.outputs,stage)?f.outputs[stage]:f.defaults[stage];
process.stdout.write((typeof result==="string"?result:JSON.stringify(result))+"\n");
process.exit(f.failStage===stage?17:0);
`;

function world(options={}){
 const root=mkdtempSync(join(tmpdir(),"p5b-bulk-owner-")),bin=join(root,"bin"),project=join(root,"project"),trace=join(root,"trace.jsonl"),fixture=join(root,"fixture.json"),executable=join(root,basename(source.pathname));
 mkdirSync(bin);mkdirSync(join(project,"node_modules","pg"),{recursive:true});
 writeFileSync(join(project,"package.json"),'{"type":"module"}');
 const bytes=readFileSync(source,"utf8"),receiptLine='RECEIPTS="$HOME/travnr-phase5b-repair-receipts-$H"';
 assert.equal(bytes.split(receiptLine).length,2,"test relocation must affect exactly the receipt path");
 writeFileSync(executable,bytes.replace(receiptLine,'RECEIPTS="${P5B_BULK_SMOKE_ROOT}/receipts-$H"'));
 const fixedBlobs={
  c47c4d688d746f3e7c8f3119d3eb9068c3840c30:readFileSync(new URL("../scripts/v39_phase5b_scientific_pause_owner.sh",import.meta.url)).toString("base64"),
  bf6dff6e0f654836069b4cc289e5c7e750b28213:readFileSync(new URL("../review-tools/p6_launch_free_account_prearm_current_v39.mjs",import.meta.url)).toString("base64"),
 };
 writeFileSync(fixture,JSON.stringify({head,relayHead,merged,executable,fixedBlobs,filenames,defaults:output,outputs:{},...options}));
 writeFileSync(join(bin,"gh"),"#!"+process.execPath+"\n"+ghMock,{mode:0o700});
 writeFileSync(join(bin,"node"),"#!"+process.execPath+"\n"+nodeMock,{mode:0o700});
 const env={PATH:bin+":"+process.env.PATH,HOME:process.env.HOME,LANG:"C",TMPDIR:root,
  P5B_BULK_SMOKE_ROOT:root,P5B_BULK_SMOKE_FIXTURE:fixture,P5B_BULK_SMOKE_TRACE:trace,
  DATABASE_URL:"postgres://fixture-owner:fixture-password@invalid/fixture",V39_DATABASE_RUNTIME_URL:"fixture-runtime-url",
  AERODATABOX_API_KEY:"fixture-api-secret",RAPIDAPI_KEY:"fixture-rapid-secret",AERODATABOX_WEBHOOK_SECRET:"fixture-webhook-secret",
  ADB_AUTO_COLLECT:"1",V39_PHASE6_PROCESS_ARMED:"1",V39_PHASE6_OWNER_APPROVED:"1",NODE_TLS_REJECT_UNAUTHORIZED:"1"};
 return {
  run:()=>spawnSync("bash",[executable,head,relayHead,"32","123"],{cwd:project,encoding:"utf8",timeout:30000,env}),
  trace:()=>existsSync(trace)?readFileSync(trace,"utf8").trim().split("\n").filter(Boolean).map(x=>JSON.parse(x)):[],
  close:()=>rmSync(root,{recursive:true,force:true}),
 };
}
function exercise(options,verify){const w=world(options);try{const r=w.run();assert.equal(r.error,undefined,r.error?.message);const events=w.trace();verify(r,events.filter(x=>x.kind==="child"),events);}finally{w.close();}}
const stages=rows=>rows.map(x=>x.stage);
function stopped(r){assert.notEqual(r.status,0,r.stdout+r.stderr);assert.doesNotMatch(r.stdout,/PAUSED_BULK_ENGINEERING_REPAIR_AND_AUDIT_COMPLETE/);}

test("bulk owner executes reviewed repair, audits, then relay with distinct credential scopes",()=>exercise({},(r,children,events)=>{
 assert.equal(r.status,0,r.stderr+r.stdout);assert.deepEqual(stages(children),sequence);
 assert.deepEqual(children[0].args,["DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_985",head]);
 assert.deepEqual(children[1].args.slice(0,3),["INSTALL_V0115_ONCE",merged,head]);
 assert.deepEqual(children.at(-1).args,["APPLY_EXACT_RETENTION_RELAY_SUCCESSOR",merged,relayHead,"32","123"]);
 for(const child of children){
  for(const key of ["ADB_AUTO_COLLECT","V39_PHASE6_PROCESS_ARMED","V39_PHASE6_OWNER_APPROVED"])assert.equal(child.env[key],"0",child.stage+" "+key);
  assert.equal(child.env.V39_DATABASE_RUNTIME_URL,false,child.stage);
  assert.equal(child.env.DATABASE_URL,[target,install,budget,inventory].includes(child.stage),child.stage);
  for(const key of ["AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET"])assert.equal(child.env[key],child.stage===account,child.stage+" "+key);
 }
 assert.ok(events.filter(x=>x.kind==="gh").every(x=>x.args[0]==="api"));
 assert.match(r.stdout,/paidGo=false automaticResume=false/);
 assert.doesNotMatch(r.stdout+r.stderr,/fixture-(?:api|rapid|webhook)-secret|fixture-password/);
}));

test("bulk owner rejects failed or mismatching immutable downloads before any child effects",()=>{
 for(const options of [
  {failedDownload:"scripts/v39_phase5b_v0115_owner_once_v39.mjs"},
  {wrongDigest:"scripts/v39_phase5b_budget_reconcile_owner.mjs"},
  {wrongSelf:true},
 ])exercise(options,(r,children)=>{stopped(r);assert.deepEqual(children,[]);});
});

test("bulk owner rejects changed target identity or unsuccessful relay CI before child effects",()=>{
 for(const options of [{wrongTargetHead:true},{failedCi:true}])exercise(options,(r,children)=>{stopped(r);assert.deepEqual(children,[]);});
});

test("bulk owner target mutation failure prevents V0115, diagnostics, and relay",()=>exercise({failStage:target},(r,children)=>{
 stopped(r);assert.deepEqual(stages(children),[target]);assert.match(r.stderr,/stage=EXACT_985_CI_AND_PAUSED_CUTOVER/);
}));

test("bulk owner unknown V0115 commit or invalid receipt prevents all later actions",()=>{
 for(const options of [{failStage:install},{outputs:{[install]:{status:"UNKNOWN_COMMIT",phase6PaidGo:false,postIssuerCommissioned:false}}}])exercise(options,(r,children)=>{
  stopped(r);assert.deepEqual(stages(children),[target,install]);assert.match(r.stderr,/stage=EXACT_V0115_INSTALL_OR_READBACK/);
 });
});

for(const stage of [actor,budget,inventory,account])test("bulk owner "+stage+" audit failure still repairs retention but finishes truthfully with exit 2",()=>exercise({failStage:stage},(r,children)=>{
 assert.equal(r.status,2,r.stderr+r.stdout);assert.deepEqual(stages(children),sequence);
 assert.match(r.stdout,/PAUSED_ENGINEERING_DEPLOYMENT_VERIFIED.*audit_failed=1/);
 assert.match(r.stderr,/AUDIT_INCOMPLETE/);assert.doesNotMatch(r.stdout,/PAUSED_BULK_ENGINEERING_REPAIR_AND_AUDIT_COMPLETE/);
}));

test("bulk owner malformed audit counters cannot strand retention or claim successful accounting",()=>{
 for(const options of [
  {outputs:{[budget]:{...output[budget],protectedFloor:"bad-counter"}}},
  {outputs:{[account]:{...output[account],apiUnitsRemaining:-1}}},
 ])exercise(options,(r,children)=>{
  assert.equal(r.status,2,r.stderr+r.stdout);assert.deepEqual(stages(children),sequence);
  assert.match(r.stderr,/AUDIT_INCOMPLETE/);assert.doesNotMatch(r.stdout,/PAUSED_BULK_ENGINEERING_REPAIR_AND_AUDIT_COMPLETE/);
 });
});

test("bulk owner relay mutation failure never reports complete deployment",()=>exercise({failStage:relay},(r,children)=>{
 stopped(r);assert.deepEqual(stages(children),sequence);assert.match(r.stderr,/stage=EXACT_RETENTION_RELAY_CUTOVER/);
 assert.doesNotMatch(r.stdout,/PAUSED_ENGINEERING_DEPLOYMENT_VERIFIED/);
}));

test("bulk owner recovers target merge without requesting a second deploy",()=>exercise({targetMerged:true},(r,children)=>{
 assert.equal(r.status,0,r.stderr+r.stdout);assert.deepEqual(stages(children),sequence);
 assert.deepEqual(children[0].args,["RECOVER_EXACT_MERGED_PAUSED_TARGET_985",head]);
}));

test("bulk owner already merged relay only recovers pins, never repeats database or audit work",()=>exercise({targetMerged:true,relayMerged:true},(r,children)=>{
 assert.equal(r.status,0,r.stderr+r.stdout);assert.deepEqual(stages(children),[relay]);
 assert.deepEqual(children[0].args,["RECOVER_EXACT_MERGED_RETENTION_RELAY_SUCCESSOR",merged,relayHead,"32","123"]);
 for(const key of ["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET"])assert.equal(children[0].env[key],false,key);
 assert.match(r.stdout,/PREVIOUS_TARGET_AUDITS_NOT_REPLAYED_NO_PAID_RESTART/);
 assert.doesNotMatch(r.stdout,/PAUSED_BULK_ENGINEERING_REPAIR_AND_AUDIT_COMPLETE/);
}));
