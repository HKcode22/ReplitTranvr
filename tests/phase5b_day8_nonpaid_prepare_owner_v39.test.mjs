import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync,mkdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";
import {
 DAY8_PREPARE_REPO,DAY8_PREPARE_WORKFLOW,DAY8_PREPARE_CONFIRM,DAY8_PREPARE_OPENS,DAY8_PREPARE_CLOSES,
 DAY8_PREPARE_REQUIRED_STEPS,DAY8_SUCCESSOR_PREPARE_MODE,day8PrepareGithubEnv,runDay8NonpaidPrepareOwner
} from "../scripts/v39_phase5b_day8_nonpaid_prepare_owner.mjs";
import {DAY8_PREPARE_WAKE_CONFIRM} from "../scripts/v39_phase6_day08_plan_preflight.mjs";
const HEAD="a".repeat(40),ROOT="repos/"+DAY8_PREPARE_REPO,NOW=Date.parse("2026-12-01T18:00:00.000Z"),RUN=8801;
const iso=n=>new Date(n).toISOString(),temp=()=>mkdtempSync(join(tmpdir(),"p5b-day8-prepare-test-"));
function fixture(dir,{fault="",historyCount=0,at=NOW,runMutation,jobMutation,mode}={}){
 const calls=[],posts=[],pages=[],sleeps=[];let mainReads=0;
 let created=at;try{created=Date.parse(JSON.parse(readFileSync(join(dir,"phase5b-day8-nonpaid-prepare-intent.json"),"utf8")).createdAtUtc);}catch{}
 const state={at:Math.max(at,created+2000),polls:0};
 const past=Array.from({length:historyCount},(_,i)=>({id:100+i,head_sha:HEAD,head_branch:"main",path:".github/workflows/"+DAY8_PREPARE_WORKFLOW,status:"completed"}));
 if(fault==="active")past.push({id:999,head_sha:HEAD,head_branch:"main",path:".github/workflows/"+DAY8_PREPARE_WORKFLOW,status:"waiting"});
 const run=()=>({id:RUN,path:".github/workflows/"+DAY8_PREPARE_WORKFLOW,head_sha:HEAD,head_branch:"main",event:"workflow_dispatch",run_attempt:1,
  actor:{login:"HKcode22"},triggering_actor:{login:"HKcode22"},created_at:iso(created),status:fault==="pending"?"in_progress":"completed",conclusion:fault==="failure"?"failure":"success"});
 const jobs=()=>({total_count:4,jobs:[
  {id:9001,run_id:RUN,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"success",name:"protected-main-one-day-nonpaid",started_at:iso(created),completed_at:iso(created+1000),
   steps:DAY8_PREPARE_REQUIRED_STEPS.map((name,i)=>({name,number:i+1,status:"completed",conclusion:"success",started_at:iso(created),completed_at:iso(created+1000)}))},
  {id:9002,run_id:RUN,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"skipped",name:"offline-exact-admission-and-day-selection",steps:[]},
  {id:9003,run_id:RUN,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"skipped",name:"protected-main-day8-staged-readiness",steps:[]},
  {id:9004,run_id:RUN,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"skipped",name:"protected-main-budget-catalog-readonly",steps:[]}
 ]});
 const gh=async(args,input)=>{
  calls.push(args);const p=args[3];
  if(args[2]==="POST"){
   assert.equal(p,ROOT+"/actions/workflows/"+DAY8_PREPARE_WORKFLOW+"/dispatches");
   const intent=JSON.parse(readFileSync(join(dir,"phase5b-day8-nonpaid-prepare-intent.json"),"utf8"));
   assert.equal(intent.dispatchAttempted,true);assert.equal(intent.automaticRetry,false);
   assert.equal(statSync(join(dir,"phase5b-day8-nonpaid-prepare-intent.json")).mode&0o777,0o600);
   const successor=mode===DAY8_SUCCESSOR_PREPARE_MODE;
   const body=JSON.parse(input);assert.deepEqual(body,{ref:"main",return_run_details:true,inputs:{run_day_index:successor?"":"8",confirm:successor?DAY8_PREPARE_WAKE_CONFIRM:DAY8_PREPARE_CONFIRM}});
   assert.equal(intent.confirm,body.inputs.confirm);
   posts.push(body);created=Date.parse(intent.createdAtUtc);state.at+=2000;
   if(fault==="lostAck")throw Error("untrusted secret-bearing response");
   if(fault==="emptyAck")return null;
   const id=fault==="oldAck"?100:RUN;
   return {workflow_run_id:id,run_url:"https://api.github.com/"+ROOT+"/actions/runs/"+id,html_url:(fault==="wrongAckUrl"?"https://wrong.invalid/":"https://github.com/"+DAY8_PREPARE_REPO+"/actions/runs/")+id};
  }
  assert.equal(args[2],"GET");
  if(p==="user")return {login:fault==="owner"?"someone-else":"HKcode22"};
  if(p===ROOT+"/git/ref/heads/main"){
   mainReads++;if(fault==="slowPreflight"&&mainReads===2)state.at+=60001;
   if(fault==="backward"&&mainReads===1)state.at-=5000;
   return {object:{sha:fault==="head"||fault==="headBeforePost"&&mainReads===2||fault==="headAfterRun"&&mainReads===3?"b".repeat(40):HEAD}};
  }
  if(p.includes("/runs?")){
   const u=new URL("https://api.github.com/"+p),page=Number(u.searchParams.get("page"));
   assert.equal(u.searchParams.get("per_page"),"100");assert.equal(u.searchParams.get("head_sha"),HEAD);pages.push(page);
   const rows=past.slice((page-1)*100,page*100);let total=past.length;
   if(fault==="shortPage"&&page===2)rows.pop();
   if(fault==="duplicatePage"&&page===2)rows[0]=past[0];
   if(fault==="changingTotal"&&page===2)total++;
   return {total_count:total,workflow_runs:rows};
  }
  if(p===ROOT+"/actions/runs/"+RUN){
   assert.ok(readdirSync(dir).includes("phase5b-day8-nonpaid-prepare-ack.json"),"known ACK is durable before polling");
   state.polls++;const r=run();runMutation?.(r,state.polls);return r;
  }
  if(p===ROOT+"/actions/runs/"+RUN+"/jobs?filter=latest&per_page=100"){const j=jobs();jobMutation?.(j);return j;}
  throw Error("unexpected API request "+p);
 };
 return {calls,posts,pages,sleeps,state,run:()=>runDay8NonpaidPrepareOwner(HEAD,dir,{gh,mode,now:()=>state.at,sleep:async ms=>{assert.equal(ms,5000);sleeps.push(ms);state.at+=ms;}})};
}

test("exact fixed nonpaid Day8 dispatch has durable intent/ACK and proves execution, not prepared data",async()=>{
 const dir=temp();try{
  const f=fixture(dir,{historyCount:137}),r=await f.run();
  assert.equal(r.status,"DAY8_NONPAID_PREPARATION_EXECUTION_VERIFIED_DB_READBACK_REQUIRED");assert.equal(r.workflowDispatches,1);assert.equal(f.posts.length,1);
  assert.equal(r.workflowExecutionVerified,true);assert.equal(r.preparedQueryCountCertified,false);assert.equal(r.actualDatabaseReadbackRequired,true);assert.equal(r.paidSourceDispatched,false);
  assert.deepEqual(f.pages,[1,2]);assert.equal(r.runId,RUN);assert.equal(r.protectedJobId,9001);
  assert.equal(f.calls.some(a=>["PUT","PATCH","DELETE"].includes(a[2])||a[3].includes("/secrets")||a[3].includes("/variables")),false);
  assert.equal(readdirSync(dir).length,2);for(const p of readdirSync(dir))assert.equal(statSync(join(dir,p)).mode&0o777,0o600);
  const restart=fixture(dir),again=await restart.run();assert.equal(again.workflowDispatches,0);assert.equal(again.status,r.status);assert.equal(restart.posts.length,0);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
for(const [at,status] of [[Date.parse(DAY8_PREPARE_OPENS)-2001,"WAIT_ORIGINAL_DAY8_PREPARATION_WINDOW"],[Date.parse(DAY8_PREPARE_CLOSES)+1,"MISSED_ORIGINAL_DAY8_PREPARATION_WINDOW_NO_BACKFILL"]])
 test(status+" never creates an intent or starts preparation",async()=>{
  const dir=temp();try{const f=fixture(dir,{at}),r=await f.run();assert.equal(r.status,status);assert.equal(f.posts.length,0);assert.deepEqual(readdirSync(dir),[]);}finally{rmSync(dir,{recursive:true,force:true});}
 });
for(const fault of ["owner","head","headBeforePost","active","slowPreflight","backward","shortPage","duplicatePage","changingTotal"])
 test(fault+" prevents the mutation and durable intent",async()=>{
  const dir=temp();try{const f=fixture(dir,{fault,historyCount:137});await assert.rejects(f.run(),/HOLD_P5B_DAY8_PREPARE_/);assert.equal(f.posts.length,0);assert.deepEqual(readdirSync(dir),[]);}finally{rmSync(dir,{recursive:true,force:true});}
 });
for(const fault of ["lostAck","emptyAck","oldAck","wrongAckUrl"])
 test(fault+" preserves sole intent and even a new invocation never POSTs again",async()=>{
  const dir=temp();try{
   const f=fixture(dir,{fault,historyCount:1}),r=await f.run();assert.equal(r.status,"PREPARATION_DISPATCH_ACK_UNKNOWN_NO_REPLAY");assert.equal(f.posts.length,1);
   assert.deepEqual(readdirSync(dir),["phase5b-day8-nonpaid-prepare-intent.json"]);
   const next=fixture(dir),again=await next.run();assert.equal(again.status,"PRIOR_PREPARATION_INTENT_ACK_UNKNOWN_NO_REPLAY");assert.equal(next.posts.length,0);assert.equal(again.workflowDispatches,0);
  }finally{rmSync(dir,{recursive:true,force:true});}
 });
test("unknown, malformed or foreign stored intent never grants a replacement request",async()=>{
 for(const value of ["{",JSON.stringify({schema:"unreviewed"})]){
  const dir=temp();try{writeFileSync(join(dir,"phase5b-day8-nonpaid-prepare-intent.json"),value,{mode:0o600});const f=fixture(dir);await assert.rejects(f.run(),/HOLD_/);assert.equal(f.posts.length,0);}finally{rmSync(dir,{recursive:true,force:true});}
 }
});
for(const [name,mutate] of [
 ["wrong head",r=>{r.head_sha="b".repeat(40);}], ["wrong workflow",r=>{r.path=".github/workflows/paid.yml";}],
 ["rerun",r=>{r.run_attempt=2;}], ["foreign actor",r=>{r.actor.login="foreign";}],
 ["foreign triggering actor",r=>{r.triggering_actor.login="foreign";}], ["scheduled run",r=>{r.event="schedule";}],
 ["preexisting run",r=>{r.created_at=iso(NOW-1000);}], ["wrong ID",r=>{r.id++;}]
])test("acknowledged "+name+" cannot become successful execution evidence",async()=>{
 const dir=temp();try{const f=fixture(dir,{runMutation:mutate});await assert.rejects(f.run(),/RUN_IDENTITY/);assert.equal(f.posts.length,1);assert.equal(readdirSync(dir).length,2);}finally{rmSync(dir,{recursive:true,force:true});}
});
for(const [name,mutate] of [
 ["missing protected job",j=>{j.jobs.shift();j.total_count=3;}], ["duplicate job",j=>{j.jobs[1]=j.jobs[0];}],
 ["old incomplete two-job inventory",j=>{j.jobs=j.jobs.slice(0,2);j.total_count=2;}],
 ["foreign same-size inventory",j=>{j.jobs[3].name="unexpected-readonly";}],
 ["duplicate name distinct ID",j=>{j.jobs[3].name=j.jobs[2].name;}],
 ["readiness mode executed",j=>{j.jobs[2].conclusion="success";}],
 ["budget mode executed",j=>{j.jobs[3].conclusion="success";}],
 ["skipped alternative with executed step",j=>{j.jobs[3].steps=[{name:"unexpected",conclusion:"success"}];}],
 ["foreign skipped job head",j=>{j.jobs[2].head_sha="b".repeat(40);}],
 ["skipped alternative still running",j=>{j.jobs[3].status="in_progress";}],
 ["rerun job",j=>{j.jobs[0].run_attempt=2;}], ["skipped publisher",j=>{j.jobs[0].conclusion="skipped";}],
 ["offline job executed",j=>{j.jobs[1].conclusion="success";}], ["missing publisher step",j=>{j.jobs[0].steps.pop();}],
 ["skipped publisher step",j=>{j.jobs[0].steps[1].conclusion="skipped";}], ["future completion",j=>{j.jobs[0].completed_at=iso(NOW+60000);}],
 ["step outside job",j=>{j.jobs[0].steps[0].completed_at=iso(NOW-5000);}]
])test(name+" never claims the day was prepared",async()=>{
 const dir=temp();try{const f=fixture(dir,{jobMutation:mutate});await assert.rejects(f.run(),/HOLD_/);assert.equal(f.posts.length,1);}finally{rmSync(dir,{recursive:true,force:true});}
});
test("failed run stays failed on restart; main drift after success remains a hold",async()=>{
 for(const fault of ["failure","headAfterRun"]){
  const dir=temp();try{const f=fixture(dir,{fault});if(fault==="failure"){const r=await f.run();assert.equal(r.status,"PREPARATION_FAILED_NO_REPLAY");const again=fixture(dir,{fault});assert.equal((await again.run()).status,r.status);assert.equal(again.posts.length,0);}else await assert.rejects(f.run(),/CURRENT_MAIN_DRIFT/);
   assert.equal(f.posts.length,1);
  }finally{rmSync(dir,{recursive:true,force:true});}
 }
});
test("known pending run polls every five seconds for at most twelve minutes and never retries dispatch",async()=>{
 const dir=temp();try{const f=fixture(dir,{fault:"pending"}),r=await f.run();assert.equal(r.status,"PREPARATION_PENDING_NO_REPLAY");assert.equal(f.posts.length,1);assert.equal(f.sleeps.length,144);assert.equal(f.sleeps.reduce((a,b)=>a+b,0),720000);assert.equal(f.state.polls,145);}finally{rmSync(dir,{recursive:true,force:true});}
});
test("GitHub subprocess environment has no owner/provider/signer/runtime or preload capability",()=>{
 const env=day8PrepareGithubEnv({PATH:"/bin",HOME:"/owner",GH_TOKEN:"fixture-token",DATABASE_URL:"owner",V39_DATABASE_RUNTIME_URL:"runtime",P6_PRIVATE_READER_DATABASE_URL:"reader",
  AERODATABOX_API_KEY:"provider",RAPIDAPI_KEY:"provider2",P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64:"signer",NODE_OPTIONS:"--import evil",GH_HOST:"unreviewed",ADB_AUTO_COLLECT:"1"});
 assert.equal(env.GH_TOKEN,"fixture-token");assert.equal(env.GH_HOST,"github.com");assert.equal(env.ADB_AUTO_COLLECT,"0");
 for(const k of ["DATABASE_URL","V39_DATABASE_RUNTIME_URL","P6_PRIVATE_READER_DATABASE_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY","P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64","NODE_OPTIONS"])assert.equal(env[k],undefined);
});
test("separate CLI processes preserve lost-ACK no-replay and actually strip child credentials",()=>{
 const dir=temp();try{
  const script=resolve("scripts/v39_phase5b_day8_nonpaid_prepare_owner.mjs"),bin=join(dir,"bin"),receipts=join(dir,"receipts"),log=join(dir,"calls.log");mkdirSync(bin);
  writeFileSync(join(dir,"clock.mjs"),`Date.now=()=>${NOW};`);
  writeFileSync(join(bin,"gh"),`#!/usr/bin/env node
const fs=require('node:fs');
for(const k of ['DATABASE_URL','V39_DATABASE_RUNTIME_URL','AERODATABOX_API_KEY','RAPIDAPI_KEY','P6_PRIVATE_READER_DATABASE_URL','NODE_OPTIONS'])if(process.env[k])process.exit(19);
if(process.env.ADB_AUTO_COLLECT!=='0'||process.env.GH_HOST!=='github.com')process.exit(18);
const a=process.argv.slice(2),p=a[3];fs.appendFileSync(${JSON.stringify(log)},a[2]+'\\n');
if(a[2]==='POST'){const b=JSON.parse(fs.readFileSync(0,'utf8'));if(b.inputs.run_day_index!=='8'||b.inputs.confirm!==${JSON.stringify(DAY8_PREPARE_CONFIRM)}||Object.keys(b.inputs).length!==2)process.exit(17);process.exit(1);}
let out;if(p==='user')out={login:'HKcode22'};else if(p.endsWith('/git/ref/heads/main'))out={object:{sha:${JSON.stringify(HEAD)}}};else if(p.includes('/runs?'))out={total_count:0,workflow_runs:[]};else process.exit(16);process.stdout.write(JSON.stringify(out));
`,{mode:0o700});
  const env={PATH:bin+":"+process.env.PATH,HOME:dir,GH_TOKEN:"fixture-token",NODE_OPTIONS:"--import "+join(dir,"clock.mjs"),DATABASE_URL:"postgres://private-owner.invalid/db",AERODATABOX_API_KEY:"fixture-provider-secret",P6_PRIVATE_READER_DATABASE_URL:"private-reader"};
  const args=[script,HEAD,receipts],one=spawnSync(process.execPath,args,{env,encoding:"utf8",timeout:10000}),two=spawnSync(process.execPath,args,{env,encoding:"utf8",timeout:10000});
  assert.equal(one.status,2,one.stderr);assert.equal(JSON.parse(one.stdout).status,"PREPARATION_DISPATCH_ACK_UNKNOWN_NO_REPLAY");
  assert.equal(two.status,2,two.stderr);assert.equal(JSON.parse(two.stdout).status,"PRIOR_PREPARATION_INTENT_ACK_UNKNOWN_NO_REPLAY");
  assert.equal(readFileSync(log,"utf8").split("\n").filter(x=>x==="POST").length,1);
  assert.equal((one.stdout+one.stderr+two.stdout+two.stderr).includes("fixture-provider-secret"),false);
  assert.equal((one.stdout+one.stderr+two.stdout+two.stderr).includes("postgres://"),false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test("actual workflow inventory and owner verifier remain aligned; skipped-job order and null steps are immaterial",async()=>{
 const workflow=readFileSync(".github/workflows/"+DAY8_PREPARE_WORKFLOW,"utf8");
 const jobNames=workflow.slice(workflow.indexOf("\njobs:\n")).split("\n").filter(x=>/^  [a-z][a-z0-9-]+:$/.test(x)).map(x=>x.trim().slice(0,-1));
 const dir=temp();try{
  const f=fixture(dir,{jobMutation:j=>{assert.deepEqual(j.jobs.map(x=>x.name).sort(),jobNames.sort());j.jobs[3].steps=null;j.jobs.reverse();}});
  assert.equal((await f.run()).status,"DAY8_NONPAID_PREPARATION_EXECUTION_VERIFIED_DB_READBACK_REQUIRED");
 }finally{rmSync(dir,{recursive:true,force:true});}
});


test("successor reuses current-calendar protected nonpaid wake without manual day input, paid dispatch or cross-mode replay",async()=>{
 const dir=temp();try{
  const f=fixture(dir,{mode:DAY8_SUCCESSOR_PREPARE_MODE});
  const x=await f.run();
  assert.equal(x.status,"DAY8_NONPAID_PREPARATION_EXECUTION_VERIFIED_DB_READBACK_REQUIRED");
  assert.equal(x.paidSourceDispatched,false);
  assert.equal(x.actualDatabaseReadbackRequired,true);
  assert.equal(f.posts.length,1);
  assert.equal(f.posts[0].inputs.run_day_index,"");
  assert.equal(f.posts[0].inputs.confirm,DAY8_PREPARE_WAKE_CONFIRM);
  const again=fixture(dir,{mode:DAY8_SUCCESSOR_PREPARE_MODE});
  assert.equal((await again.run()).workflowDispatches,0);
  const wrong=fixture(dir);
  await assert.rejects(wrong.run(),/INTENT_SCOPE/);
  assert.equal(wrong.posts.length,0);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test("unknown successor preparation mode cannot dispatch",async()=>{
 const dir=temp();try{
  const f=fixture(dir,{mode:"UNREVIEWED_MODE"});
  await assert.rejects(f.run(),/ARGUMENTS/);
  assert.deepEqual(f.posts,[]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
