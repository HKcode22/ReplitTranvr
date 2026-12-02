import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,lstatSync,symlinkSync,rmSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync,execFileSync} from "node:child_process";
import {COMPLETION_FILES,COMPLETION_BASE,COMPLETION_RELAY_HEAD,COMPLETION_DEPLOYED_HEAD,COMPLETION_DEPLOYED_MAIN,COMPLETION_DEPLOYED_RELAY,COMPLETION_DAY8_RELAY,COMPLETION_DAY8_MODE,COMPLETION_VALIDATION_MODE,COMPLETION_VALIDATION_PAUSE_BLOB,completionSafeChildDiagnostics} from "../scripts/v39_phase5b_production_completion_986_owner.mjs";

// Run the actual downloaded bootstrap in its own process. Only the external
// GH boundary and delegated helper results are synthetic. No token, database,
// provider, network request or Git mutation is available to these fixtures.
const repo=dirname(dirname(fileURLToPath(import.meta.url))),head="a".repeat(40),main="b".repeat(40);
const self="scripts/v39_phase5b_production_completion_986_owner.mjs",pauseBlob="c47c4d688d746f3e7c8f3119d3eb9068c3840c30";
const shellQuote=s=>"'"+s.replaceAll("'","'\\''")+"'";
test("T156 pause diagnostics expose only fixed structural tokens alongside final holds",()=>{
 const diagnostic="ACTIVE_SNAPSHOT_RECHECK status=queued attempt=3 reason=INCOMPLETE_PAGE (read-only snapshot retry)",
  transition="ACTIVE_SNAPSHOT_TRANSITION status=waiting count=1 relevant_rows_retained_conservatively=true",
  pause="HOLD_SCIENTIFIC_PAUSE stage=FINAL_READBACK reason=ACTIVE_METADATA_MALFORMED variable_writes_attempted=0 variable_writes_confirmed=0 routes_verified=false; inspect current state; no automatic resume",
  sourceHold="HOLD_SOURCE_ONLY_CUTOVER stage=EXACT_SOURCE_ONLY_OWNER_READBACK reason=READONLY_VERIFICATION_UNACKNOWLEDGED";
 const out=completionSafeChildDiagnostics([
  "SYNTHETIC_PRIVATE_ERROR_SENTINEL",diagnostic,transition,
  "ACTIVE_SNAPSHOT_RECHECK status=queued attempt=3 reason=SYNTHETIC_PRIVATE_ERROR_SENTINEL (read-only snapshot retry)",
  "ACTIVE_SNAPSHOT_FAILURE status=private-secret reason=API_READ_FAILED",
  "ACTIVE_SNAPSHOT_TRANSITION status=waiting count=101 relevant_rows_retained_conservatively=true",
  pause,sourceHold,
  "HOLD_SCIENTIFIC_PAUSE stage=FINAL_READBACK reason=ACTIVE_METADATA_MALFORMED token=PRIVATE_SENTINEL variable_writes_attempted=0 variable_writes_confirmed=0 routes_verified=false; inspect current state; no automatic resume",
  "HOLD_SCIENTIFIC_PAUSE stage=FINAL_READBACK reason=PRIVATE_SENTINEL variable_writes_attempted=0 variable_writes_confirmed=0 routes_verified=false; inspect current state; no automatic resume",
  "HOLD_SOURCE_ONLY_CUTOVER stage=PRIVATE_SENTINEL reason=READONLY_VERIFICATION_UNACKNOWLEDGED",
  "SOURCE_ONLY_CUTOVER_INTERRUPTED stage=PRIVATE_SENTINEL; inspect actual main and pins; never blindly replay",
  "HOLD_P5B_PRIVATE_CREDENTIAL DATABASE_URL=PRIVATE_SENTINEL",
  "PHASE5B_PRIVATE_CREDENTIAL PRIVATE_SENTINEL",
  "P5B_RETENTION_AND_P7_STORAGE_METADATA_HOLD {\"databaseUrl\":\"PRIVATE_SENTINEL\"}"
 ].join("\n"));
 assert.equal(out,[diagnostic,transition,pause,sourceHold].join("\n"));
 assert.doesNotMatch(out,/PRIVATE_SENTINEL|SYNTHETIC_PRIVATE_ERROR_SENTINEL|DATABASE_URL/);
 assert.equal(completionSafeChildDiagnostics(null),"");
});
test("CI installs locked project dependencies before actual bootstrap subprocess tests",()=>{
 const workflow=readFileSync(join(repo,".github/workflows/phase5b-source-diagnostics-offline.yml"),"utf8");
 const job=workflow.split(/^  fixed-metadata-only:\s*$/m)[1]?.split(/^  [a-zA-Z0-9_-]+:\s*$/m)[0];
 assert(job,"the mandatory offline metadata job must exist");
 const steps=job.split(/^      - /m).slice(1);
 const install=steps.findIndex(step=>/^run: npm ci --include=dev --no-audit --no-fund\s*$/m.test(step));
 const bootstrap=steps.findIndex(step=>/^\s*node --test .*tests\/phase5b_production_completion_bootstrap_v39\.test\.mjs(?:\s|$)/m.test(step));
 assert(install>=0,"install the locked real pg dependency");
 assert(bootstrap>install,"the actual bootstrap requires pg before its first immutable GitHub GET");
});
function runBootstrap(options={}){
 options={...options,deployedValidation:options.day8||options.deployedValidation};
 const root=mkdtempSync(join(tmpdir(),"p5b-bootstrap-")),home=join(root,"home"),bin=join(root,"bin"),work=join(root,"project"),scratch=join(root,"scratch");
 for(const path of [home,bin,work,scratch])mkdirSync(path,{mode:0o700});
 const file=join(root,"state.json"),driver=join(root,"child.mjs"),bootstrap=join(root,"bootstrap.mjs");
 const original=readFileSync(join(repo,self));writeFileSync(bootstrap,original,{mode:0o600});
 const state={head,main:options.deployedValidation?COMPLETION_DEPLOYED_MAIN:main,releaseHead:options.deployedValidation?COMPLETION_DEPLOYED_HEAD:head,relayMain:COMPLETION_DEPLOYED_RELAY,expectedReadonlyRelay:options.day8?COMPLETION_DAY8_RELAY:COMPLETION_DEPLOYED_RELAY,base:COMPLETION_BASE,relay:COMPLETION_RELAY_HEAD,merged:options.alreadyMerged===true||options.deployedValidation===true,gets:[],children:[],options,files:{}};
 const stageFiles={
  "scripts/v39_phase5b_source_only_successor_owner.sh":"TARGET",
  "scripts/v39_phase5b_v0116_owner_once_v39.mjs":"V0116",
  "scripts/v39_phase5b_conditional_post_commission_owner.mjs":"COMMISSION",
  "scripts/v39_phase5b_pre_actor_diagnostic_owner.mjs":"ACTOR",
  "scripts/v39_phase5b_budget_reconcile_owner.mjs":"BUDGET",
  "review-tools/p6_launch_free_account_audit_v39.mjs":"FREE",
  "scripts/v39_phase5b_retention_p7_inventory_owner.mjs":"PRESERVATION"
 };
 const childSource=stage=>stage==="TARGET"?"#!/usr/bin/env bash\nexec "+shellQuote(process.execPath)+" "+shellQuote(driver)+" TARGET \"$@\"\n":
  "process.argv.splice(2,0,"+JSON.stringify(stage)+");await import("+JSON.stringify(driver)+");\n";
 for(const path of COMPLETION_FILES)state.files[path]=Buffer.from(stageFiles[path]?childSource(stageFiles[path]):"{}\n").toString("base64");
 state.files[self]=original.toString("base64");state.files["owner-retention-relay-cutover.mjs"]=Buffer.from(childSource("RELAY")).toString("base64");
 state.pauseBlob=options.deployedValidation?COMPLETION_VALIDATION_PAUSE_BLOB:pauseBlob;
 // The actual bootstrap verifies the original immutable historical blob,
 // not the subsequently evolved current pause helper. The CI step has
 // already fetched/verified this exact object if checkout was shallow.
 const pauseBytes=options.deployedValidation
  ?execFileSync("git",["cat-file","blob",COMPLETION_VALIDATION_PAUSE_BLOB],{cwd:repo,maxBuffer:65536})
  :readFileSync(join(repo,"tests/fixtures/phase5b_scientific_pause_c47c4d68.sh"));
 state.pause=(options.corruptPause?Buffer.concat([pauseBytes,Buffer.from("synthetic drift")]):pauseBytes).toString("base64");
 writeFileSync(file,JSON.stringify(state));
 writeFileSync(join(work,"package.json"),'{"name":"isolated-bootstrap-fixture","private":true}\n');
 symlinkSync(join(repo,"node_modules"),join(work,"node_modules"),"dir");
 writeFileSync(driver,`
import fs from 'node:fs';
const file=${JSON.stringify(file)},s=JSON.parse(fs.readFileSync(file,'utf8')),stage=process.argv[2],args=process.argv.slice(3);
const readonly=stage==='TARGET'&&args[0]==='VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY';
const scope=stage==='FREE'?'FREE_ACCOUNT_ONLY':['TARGET','V0116','BUDGET','PRESERVATION'].includes(stage)&&!readonly?'DB_AND_GH':'GH_ONLY';
const keys=['DATABASE_URL','V39_DATABASE_RUNTIME_URL','AERODATABOX_API_KEY','RAPIDAPI_KEY','PRE_SIGNING_KEY','POST_SIGNING_KEY','NODE_OPTIONS','NODE_PATH','BASH_ENV','GH_TOKEN','GITHUB_TOKEN'];
const actual=keys.filter(k=>process.env[k]);s.children.push({stage,scope,args,keys:actual,cwd:process.cwd(),pilotDay:process.env.P5B_PROSPECTIVE_PILOT_DAY??null});fs.writeFileSync(file,JSON.stringify(s));
const expected=scope==='FREE_ACCOUNT_ONLY'?['AERODATABOX_API_KEY']:scope==='DB_AND_GH'?['DATABASE_URL','GH_TOKEN']:['GH_TOKEN'];
if(JSON.stringify(actual.sort())!==JSON.stringify(expected.sort())||process.env.GH_HOST!=='github.com'||['ADB_AUTO_COLLECT','V39_PHASE6_PROCESS_ARMED','V39_PHASE6_OWNER_APPROVED'].some(k=>process.env[k]!=='0'))throw Error('SCOPED_CHILD_ENVIRONMENT_FAILURE');
if(s.options.failingStage===stage){
 console.error('SYNTHETIC_PRIVATE_ERROR_SENTINEL');
 if(s.options.metadataDiagnostics){
  console.error('ACTIVE_SNAPSHOT_RECHECK status=queued attempt=3 reason=INCOMPLETE_PAGE (read-only snapshot retry)');
  console.error('ACTIVE_SNAPSHOT_RECHECK status=queued attempt=3 reason=SYNTHETIC_PRIVATE_ERROR_SENTINEL (read-only snapshot retry)');
 }
 console.error('HOLD_BOOTSTRAP_FIXTURE_SAFE_FAILURE');process.exit(2);
}
let r;const at=new Date().toISOString();
if(stage==='RELAY')r={status:'EXACT_RELAY_RETENTION_RECOVERY_DEPLOYED_WITH_PAID_ROUTES_PAUSED',targetMainSha:s.base};
else if(stage==='TARGET'){
 if(readonly)r={status:'EXACT_MERGED_TARGET_986_PAUSED_PINS_VERIFIED_READONLY',reviewedHeadSha:s.releaseHead,targetMainSha:s.main,relayMainSha:s.expectedReadonlyRelay,phase6PaidGo:false};
 else{s.merged=true;fs.writeFileSync(file,JSON.stringify(s));console.log('PAUSED_TARGET_SUCCESSOR_DEPLOYED actual-fixture');process.exit(0);}
}
else if(stage==='V0116')r={status:'V0116_INSTALLED_EXACT_NO_GO',schemaInstalled:true,providerCalls:0,studyDataWrites:0};
else if(stage==='COMMISSION')r=s.options.day8?{status:'ACTIVE_CONDITIONAL_POLICY_VERIFIED_READONLY_NO_PAID_GO',reviewedMainSha:s.main,runId:46200740736,phase6PaidGo:false,readinessReverified:false,workflowDispatches:0,variableWrites:0,providerCalls:0,databaseWrites:0,observedAtUtc:at,policyEffectiveUtc:new Date(Date.now()-60000).toISOString(),policyExpiresUtc:new Date(Date.now()+86400000).toISOString()}:{status:'CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO'};
else if(stage==='ACTOR')r={status:'PRE_ACTOR_DIAGNOSTIC_VERIFIED_NO_PROVIDER_NO_WRITES'};
else if(stage==='BUDGET')r={status:'REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO',mismatchCount:0,providerCalls:0,databaseWrites:0,currentAndFutureDateUnreservedUpperBound:35000,protectedFloor:1000,observedAtUtc:at};
else if(stage==='FREE')r={status:'FREE_ACCOUNT_PREARM_STABLE_ZERO_ACTIVE_SUBSCRIPTIONS_NO_PAID_PROVIDER',balancesStable:true,activeBillableSubscriptions:0,providerFreeReads:3,providerPaidGets:0,providerMutations:0,holdReasons:[],apiUnitsRemaining:59286,observedAtUtc:at};
else if(stage==='PRESERVATION')r={status:'P5B_RETENTION_AND_P7_STORAGE_METADATA_READONLY'};
else throw Error('UNEXPECTED_CHILD');
console.log(JSON.stringify(r));
`,{mode:0o600});
 writeFileSync(join(bin,"gh"),"#!"+process.execPath+"\n"+`
const fs=require('node:fs'),crypto=require('node:crypto'),file=${JSON.stringify(file)},s=JSON.parse(fs.readFileSync(file,'utf8')),a=process.argv.slice(2),p=a[3];
s.gets.push(a);fs.writeFileSync(file,JSON.stringify(s));
if(a[0]!=='api'||a[1]!=='--method'||a[2]!=='GET'||a[a.indexOf('--hostname')+1]!=='github.com')process.exit(91);
if(['DATABASE_URL','V39_DATABASE_RUNTIME_URL','AERODATABOX_API_KEY','RAPIDAPI_KEY','PRE_SIGNING_KEY','POST_SIGNING_KEY','NODE_OPTIONS','NODE_PATH','BASH_ENV'].some(k=>process.env[k]))process.exit(92);
let r;const content=p.match(/^repos\\/(HKcode22\\/(?:ReplitTranvr|TravnrClockRelay))\\/contents\\/(.+)\\?ref=([a-f0-9]{40})$/);
if(content){
 const path=content[2];if(path===s.options.failedDownload)process.exit(93);
 if(content[3]!== (content[1].endsWith('TravnrClockRelay')?s.relay:s.head)||typeof s.files[path]!=='string')process.exit(94);
 const bytes=Buffer.from(s.files[path],'base64'),hash=crypto.createHash('sha1').update('blob '+bytes.length+'\\0').update(bytes).digest('hex');
 r={type:'file',path,encoding:'base64',size:bytes.length,content:s.files[path],sha:s.options.corruptSelf&&path===${JSON.stringify(self)}?'0'.repeat(40):hash};
}else if(p==='repos/HKcode22/ReplitTranvr/git/blobs/'+s.pauseBlob)r={encoding:'base64',content:s.pause};
else if(p==='user')r={login:'HKcode22'};
else if(p==='repos/HKcode22/ReplitTranvr/git/ref/heads/main')r={object:{sha:s.merged?s.main:s.base}};
else if(p==='repos/HKcode22/ReplitTranvr/pulls/986')r={number:986,head:{sha:s.releaseHead,repo:{full_name:'HKcode22/ReplitTranvr'}},base:{ref:'main',repo:{full_name:'HKcode22/ReplitTranvr'}},state:s.merged?'closed':'open',merged:s.merged,merge_commit_sha:s.merged?s.main:null};
else if(p==='repos/HKcode22/TravnrClockRelay/pulls/32')r={number:32,head:{sha:s.relay,repo:{full_name:'HKcode22/TravnrClockRelay'}},base:{ref:'main',repo:{full_name:'HKcode22/TravnrClockRelay'}},state:s.merged?'closed':'open',merged:s.merged,merge_commit_sha:s.relayMain};
else process.exit(95);
process.stdout.write(JSON.stringify(r)+'\\n');
`,{mode:0o700});
 const receiptHead=options.deployedValidation?COMPLETION_DEPLOYED_HEAD:head;
 const oldCommission=join(home,".phase5b-production-evidence-986",receiptHead,"commission");
 const pausedAudit=join(home,"PAUSED_PRODUCTION_AUDIT.json");
 if(options.deployedValidation&&!options.day8){
  if(!options.missingOriginal){mkdirSync(oldCommission,{recursive:true,mode:0o700});writeFileSync(join(oldCommission,"original-intent-sentinel"),"original preserved\n",{mode:0o600});}
  writeFileSync(pausedAudit,"{}\n",{mode:options.publicReceipt?0o644:0o600});
 }
 try{
  const args=options.day8?[bootstrap,head,COMPLETION_DAY8_MODE]:options.deployedValidation?[bootstrap,head,COMPLETION_VALIDATION_MODE,pausedAudit]:[bootstrap,head,"REPAIR_AUDIT"];
  const result=spawnSync(process.execPath,args,{cwd:work,encoding:"utf8",timeout:30000,
   env:{PATH:bin+":"+process.env.PATH,HOME:home,LANG:"C",TMPDIR:scratch,
    DATABASE_URL:"postgresql://synthetic-owner@invalid.invalid/fixture",V39_DATABASE_RUNTIME_URL:"RUNTIME_SENTINEL",AERODATABOX_API_KEY:"FREE_SENTINEL",RAPIDAPI_KEY:"FORBIDDEN_SENTINEL",
    PRE_SIGNING_KEY:"PRE_SENTINEL",POST_SIGNING_KEY:"POST_SENTINEL",GH_TOKEN:"SYNTHETIC_GH_NO_NETWORK",GH_HOST:"wrong.invalid",NODE_OPTIONS:"--no-warnings",NODE_PATH:"/forbidden",BASH_ENV:"/forbidden"}});
  assert.equal(result.error,undefined,result.error?.message);
  const after=JSON.parse(readFileSync(file,"utf8")),receipts=join(home,options.day8?".phase5b-day8-production-evidence":".phase5b-production-evidence-986",receiptHead);
  assert(after.gets.every(a=>a[2]==="GET"));assert.deepEqual(readdirSync(scratch),[],"download scratch is always removed");
  assert.equal(readFileSync(join(work,"package.json"),"utf8"),'{"name":"isolated-bootstrap-fixture","private":true}\n');
  assert.doesNotMatch(result.stdout+result.stderr,/SYNTHETIC_PRIVATE_ERROR_SENTINEL|SCOPED_CHILD_ENVIRONMENT_FAILURE|RUNTIME_SENTINEL|FREE_SENTINEL|PRE_SENTINEL|POST_SENTINEL/);
  const saved=existsSync(receipts)?readdirSync(receipts):[];
  const completion=existsSync(join(receipts,"COMPLETION.json"))?JSON.parse(readFileSync(join(receipts,"COMPLETION.json"),"utf8")):null;
  if(completion){
   assert.equal(lstatSync(receipts).mode&0o077,0);assert.equal(lstatSync(join(receipts,"COMPLETION.json")).mode&0o077,0);
   assert(existsSync(join(receipts,"audit-history")));assert(readdirSync(join(receipts,"audit-history")).some(x=>x.startsWith("COMPLETION-")));
  }
  if(options.deployedValidation&&!options.day8&&!options.missingOriginal){
   assert.equal(readFileSync(join(oldCommission,"original-intent-sentinel"),"utf8"),"original preserved\n");
   assert(!existsSync(join(home,".phase5b-production-evidence-986",head)),"helper updates must not create a new pilot scope");
  }
  return {...result,after,saved,completion};
 }finally{rmSync(root,{recursive:true,force:true});}
}
test("actual bootstrap refuses a mismatched self blob before any child effect",()=>{
 const r=runBootstrap({corruptSelf:true});assert.equal(r.status,2,r.stdout+r.stderr);assert.equal(r.after.children.length,0);assert.equal(r.after.gets.length,1);assert.equal(r.completion,null);
});
test("F025/T156 actual deployed bootstrap rejects drift from immutable historical pause bytes before any delegated effect",()=>{
 const r=runBootstrap({deployedValidation:true,corruptPause:true});
 assert.equal(r.status,2,r.stdout+r.stderr);
 assert.equal(r.after.children.length,0);assert.equal(r.completion,null);
 assert.match(r.stderr,/PAUSE_BLOB/);
});
test("failed immutable dependency download starts no relay, target, DB or provider child",()=>{
 const r=runBootstrap({failedDownload:COMPLETION_FILES[0]});assert.equal(r.status,2,r.stdout+r.stderr);assert.equal(r.after.children.length,0);assert.equal(r.completion,null);
 assert(r.saved.every(name=>!name.endsWith(".json")&&!name.endsWith(".log")));
});
test("actual bootstrap captures helper JSON, scopes every credential and preserves private receipts",()=>{
 const r=runBootstrap();assert.equal(r.status,0,r.stdout+r.stderr);
 assert.deepEqual(r.after.children.map(x=>x.stage),["RELAY","TARGET","V0116","COMMISSION","ACTOR","BUDGET","FREE","PRESERVATION"]);
 assert.equal(r.completion.status,"REPAIRED_AND_AUDITED_PRODUCTION_EVIDENCE_NOT_YET_COLLECTED");assert.deepEqual(r.completion.scientificFamiliesClosed,[]);
 assert(r.after.children.every(x=>resolve(x.cwd)!==repo));assert.match(r.stdout,/PHASE5B_STEP V0116 V0116_INSTALLED_EXACT_NO_GO/);
});
test("actual bootstrap resumes completed target through GH-only readonly verification",()=>{
 const r=runBootstrap({alreadyMerged:true});assert.equal(r.status,0,r.stdout+r.stderr);
 assert(!r.after.children.some(x=>x.stage==="RELAY"));const target=r.after.children.filter(x=>x.stage==="TARGET");
 assert.equal(target.length,1);assert.equal(target[0].scope,"GH_ONLY");assert.equal(target[0].args[0],"VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY");
});
test("actual mutation stage failure stops all downstream children and redacts private error details",()=>{
 const r=runBootstrap({failingStage:"V0116"});assert.equal(r.status,2,r.stdout+r.stderr);assert.deepEqual(r.after.children.map(x=>x.stage),["RELAY","TARGET","V0116"]);
 assert.equal(r.completion,null);assert.match(r.stderr,/STEP_V0116_FAILED_NO_AUTOMATIC_RETRY/);
 assert.doesNotMatch(r.stderr,/HOLD_BOOTSTRAP_FIXTURE_SAFE_FAILURE|SYNTHETIC_PRIVATE_ERROR_SENTINEL/);
});
test("T156 actual bootstrap prints a sanitized pause failure reason before the outer hold",()=>{
 const r=runBootstrap({deployedValidation:true,failingStage:"TARGET",metadataDiagnostics:true});
 assert.equal(r.status,2,r.stdout+r.stderr);assert.deepEqual(r.after.children.map(x=>x.stage),["TARGET"]);
 assert.match(r.stderr,/ACTIVE_SNAPSHOT_RECHECK status=queued attempt=3 reason=INCOMPLETE_PAGE/);
 assert.match(r.stderr,/DEPLOYED_READONLY_REQUIRED_NO_RELEASE_REPLAY/);
 assert.equal(r.completion,null);
});

test("actual deployed validation bootstrap uses candidate bytes and original receipt scope without release or migration",()=>{
 const r=runBootstrap({deployedValidation:true,failingStage:"COMMISSION"});
 assert.equal(r.status,2,r.stdout+r.stderr);assert.deepEqual(r.after.children.map(x=>x.stage),["TARGET","COMMISSION"]);
 assert.equal(r.after.children[0].args[1],COMPLETION_DEPLOYED_HEAD);
 const child=r.after.children[1];assert.equal(child.scope,"GH_ONLY");assert.equal(child.args[0],"--fresh-after-paused-audit");
 assert.equal(child.args[1],COMPLETION_DEPLOYED_MAIN);assert(child.args[2].endsWith("/"+COMPLETION_DEPLOYED_HEAD+"/commission"));
 assert(child.args[3].endsWith("/PAUSED_PRODUCTION_AUDIT.json"));
 assert(!r.after.gets.some(a=>a[3].includes("/contents/owner-retention-relay-cutover.mjs")));
 assert.match(r.stderr,/STEP_CONDITIONAL_POST_FRESH_COMMISSION_FAILED_NO_AUTOMATIC_RETRY/);
 assert.equal(r.completion,null);
});

test("actual deployed validation refuses missing original commission journal before any delegated effect",()=>{
 const r=runBootstrap({deployedValidation:true,missingOriginal:true});assert.equal(r.status,2,r.stdout+r.stderr);
 assert.equal(r.after.children.length,0);assert.match(r.stderr,/ORIGINAL_COMMISSION_DIRECTORY_REQUIRED/);
});

test("actual deployed validation refuses a public prior audit receipt before GitHub access",()=>{
 const r=runBootstrap({deployedValidation:true,publicReceipt:true});assert.equal(r.status,2,r.stdout+r.stderr);
 assert.equal(r.after.gets.length,0);assert.equal(r.after.children.length,0);assert.match(r.stderr,/PRIVATE_PAUSED_AUDIT_RECEIPT/);
});

test("actual Day8 bootstrap uses active read-only commissioning and a Day8 actor environment",()=>{
 const result=runBootstrap({day8:true,failingStage:"ACTOR"});
 assert.equal(result.status,2,result.stdout+result.stderr);
 assert.deepEqual(result.after.children.map(c=>c.stage),["TARGET","COMMISSION","ACTOR"]);
 const commission=result.after.children.find(c=>c.stage==="COMMISSION"),actor=result.after.children.find(c=>c.stage==="ACTOR");
 assert.equal(commission.args[0],"--verify-active-read-only");
 assert.equal(commission.args.at(-1),"46200740736");
 assert.equal(commission.pilotDay,null);assert.equal(actor.pilotDay,"8");
 assert(commission.args[2].includes(".phase5b-day8-production-evidence"));
 assert(!result.saved.includes("day8-validation.lock"));
});

test("T172 exact Day8 claim inventory transport combines real 30+13 page shape without weakening the original claim",async()=>{
 const {combineClaimInventory}=await import("../scripts/v39_phase5b_claim_inventory_gh.mjs");
 const {completionFencedSuccessorClaimState,COMPLETION_FENCED_CLAIM,COMPLETION_FENCED_PREDECESSOR_CLAIM_VALUE,COMPLETION_SUCCESSOR_CLAIM}=await import("../scripts/v39_phase5b_production_completion_986_owner.mjs");
 const rows=Array.from({length:42},(_,i)=>({name:"UNRELATED_"+i,value:"synthetic"}));
 rows.splice(34,0,{name:COMPLETION_FENCED_CLAIM,value:COMPLETION_FENCED_PREDECESSOR_CLAIM_VALUE});
 const pages=[{total_count:43,variables:rows.slice(0,30)},{total_count:43,variables:rows.slice(30)}];
 assert(completionFencedSuccessorClaimState(combineClaimInventory(pages)));
 assert.throws(()=>completionFencedSuccessorClaimState(pages[0]),/CLAIM_LIST_INCOMPLETE/);
 const next={name:COMPLETION_SUCCESSOR_CLAIM,value:"a".repeat(40)+":"+"a".repeat(40)};
 const after=[{total_count:44,variables:rows.slice(0,30)},{total_count:44,variables:[...rows.slice(30),next]}];
 assert(completionFencedSuccessorClaimState(combineClaimInventory(after),next.value));
 assert.throws(()=>completionFencedSuccessorClaimState(combineClaimInventory(after)),/PREDECESSOR_OR_ABSENCE/);
 const bad=[
  [pages[0]], [pages[0],{...pages[1],total_count:44}],
  [pages[0],{...pages[1],variables:[...rows.slice(30,42),rows[0]]}],
  [pages[0],{...pages[1],variables:[...rows.slice(30,42),{name:"INVALID",value:null}]}],
  [{total_count:101,variables:rows}],
  [...pages,{total_count:43,variables:[]}]
 ];
 for(const p of bad)assert.throws(()=>combineClaimInventory(p),/HOLD_P5B_CLAIM_INVENTORY_PAGINATION/);
 const wrong=structuredClone(pages);wrong[1].variables.find(v=>v.name===COMPLETION_FENCED_CLAIM).value="wrong";
 assert.throws(()=>completionFencedSuccessorClaimState(combineClaimInventory(wrong)),/PREDECESSOR_OR_ABSENCE/);
});
test("T172 executable transport intercepts only the exact authenticated GET and forwards create untouched",()=>{
 const dir=mkdtempSync(join(tmpdir(),"phase5b-pagination-test-"));
 try{
  const wrapper=join(dir,"gh"),fake=join(dir,"fake-gh.cjs"),log=join(dir,"argv.json");
  writeFileSync(join(dir,"package.json"),JSON.stringify({type:"module"}));
  writeFileSync(wrapper,readFileSync(join(repo,"scripts/v39_phase5b_claim_inventory_gh.mjs")),{mode:0o700});
  writeFileSync(fake,`#!/usr/bin/env node
const fs=require("node:fs");
const args=process.argv.slice(2);fs.writeFileSync(${JSON.stringify(log)},JSON.stringify(args));
if(args.includes("--paginate")){console.log(JSON.stringify([{total_count:2,variables:[{name:"A",value:"1"}]},{total_count:2,variables:[{name:"B",value:"2"}]}]));}
else if(args.includes("POST")){const s=fs.readFileSync(0,"utf8");process.stdout.write(s);}
else{console.log("forwarded");}
`,{mode:0o700});
  symlinkSync(fake,join(dir,"real-gh"));
  const a=["api","--method","GET","repos/HKcode22/ReplitTranvr/actions/variables?per_page=100","--hostname","github.com","-H","Accept: application/vnd.github+json","-H","X-GitHub-Api-Version: 2022-11-28"];
  const p=spawnSync(wrapper,a,{encoding:"utf8"});assert.equal(p.status,0,p.stderr);assert.equal(JSON.parse(p.stdout).variables.length,2);
  assert.deepEqual(JSON.parse(readFileSync(log)),[...a,"--paginate","--slurp"]);
  const post=["api","--method","POST","repos/HKcode22/ReplitTranvr/actions/variables","--input","-"];
  const q=spawnSync(wrapper,post,{encoding:"utf8",input:"synthetic-create-intent"});assert.equal(q.status,0,q.stderr);assert.equal(q.stdout,"synthetic-create-intent");assert.deepEqual(JSON.parse(readFileSync(log)),post);
  const other=["api","--method","GET","repos/other/repo/actions/variables?per_page=100"];
  const z=spawnSync(wrapper,other,{encoding:"utf8"});assert.equal(z.status,0,z.stderr);assert.equal(z.stdout.trim(),"forwarded");assert.deepEqual(JSON.parse(readFileSync(log)),other);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

// S009 / I175/T172: future coordinated release removes the external PATH adapter.
// Synthetic ports only; actual #989 and its separately reviewed adapter remain unchanged.
test("native owner transport uses complete authentic-shaped pagination only on claim inventory GET",async()=>{
 const {completionGithubRead,completionChildEnvironment,completionFencedSuccessorClaimState,COMPLETION_FENCED_CLAIM,COMPLETION_FENCED_PREDECESSOR_CLAIM_VALUE,COMPLETION_SUCCESSOR_CLAIM}=await import("../scripts/v39_phase5b_production_completion_986_owner.mjs");
 const path="repos/HKcode22/ReplitTranvr/actions/variables?per_page=100",other="repos/HKcode22/ReplitTranvr/git/ref/heads/main";
 const rows=Array.from({length:42},(_,i)=>({name:"FIXTURE_"+i,value:"synthetic"}));
 rows.push({name:COMPLETION_FENCED_CLAIM,value:COMPLETION_FENCED_PREDECESSOR_CLAIM_VALUE});
 const pages=items=>Array.from({length:Math.max(1,Math.ceil(items.length/30))},(_,i)=>({total_count:items.length,variables:items.slice(i*30,(i+1)*30)}));
 const env=completionChildEnvironment("GH_ONLY",{PATH:"/synthetic",GH_TOKEN:"synthetic",DATABASE_URL:"forbidden",AERODATABOX_API_KEY:"forbidden"});
 const calls=[],reader=(value,extra={})=>(cmd,args,opts)=>{calls.push({cmd,args,opts});return {status:0,stdout:JSON.stringify(value),...extra};};
 const first=completionGithubRead(path,env,reader(pages(rows)));assert.equal(first.total_count,43);assert(completionFencedSuccessorClaimState(first));
 assert.deepEqual(calls[0].args.slice(-2),["--paginate","--slurp"]);assert.equal(calls[0].cmd,"gh");assert.equal(calls[0].opts.env,env);assert(!("DATABASE_URL" in env));assert(!("AERODATABOX_API_KEY" in env));
 const claim={name:COMPLETION_SUCCESSOR_CLAIM,value:"a".repeat(40)+":"+"a".repeat(40)};
 assert(completionFencedSuccessorClaimState(completionGithubRead(path,env,reader(pages([...rows,claim]))),claim.value));
 assert.deepEqual(completionGithubRead(other,env,reader({object:{sha:"a".repeat(40)}})),{object:{sha:"a".repeat(40)}});assert(!calls.at(-1).args.includes("--paginate"));
 for(const bad of [[pages(rows)[0]],[...pages(rows).slice(0,1),{total_count:44,variables:rows.slice(30)}],pages([...rows.slice(0,42),rows[0]]),pages([...rows.slice(0,42),{name:"bad",value:null}]),[{total_count:101,variables:rows}],[],[{total_count:0,variables:[]},{total_count:0,variables:[]}]] ){
  assert.throws(()=>completionGithubRead(path,env,reader(bad)),/CLAIM_INVENTORY_PAGINATION/);
 }
 assert.throws(()=>completionGithubRead(path,env,reader(pages(rows),{status:2,stderr:"PRIVATE_SENTINEL"})),/GITHUB_READ_FAILED/);
 assert.throws(()=>completionGithubRead(path,env,reader(pages(rows),{stdout:"not-json"})),/GITHUB_JSON/);
 const hundred=Array.from({length:100},(_,i)=>({name:"K"+i,value:"x"}));assert.equal(completionGithubRead(path,env,reader(pages(hundred))).total_count,100);
});
