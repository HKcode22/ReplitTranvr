import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,rmSync,readdirSync,readFileSync,writeFileSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {runPreActorDiagnosticOwner,preActorDiagnosticDigest,PRE_ACTOR_REPO,PRE_ACTOR_WORKFLOW,
 PRE_ACTOR_CONFIRM,PRE_ACTOR_REQUIRED_STEPS,PRE_ACTOR_SKIPPED_STEPS} from "../scripts/v39_phase5b_pre_actor_diagnostic_owner.mjs";
const HEAD="a".repeat(40),ROOT="repos/"+PRE_ACTOR_REPO,ID=46170000001;
const iso=n=>new Date(n).toISOString();
function fixture(options={}){
 const runDayIndex=options.runDayIndex??5;
 const directory=mkdtempSync(join(tmpdir(),"p5b-pre-actor-")),digest=preActorDiagnosticDigest(HEAD,runDayIndex),title="P5 SOURCE "+digest;
 let clock=Date.parse("2026-11-28T20:00:00.000Z"),created=clock-(options.runCreatedAgeMs??10000),details=0,posts=0,historyReads=0;
 const calls=[],waits=[];
 const row=()=>({id:ID,path:".github/workflows/"+PRE_ACTOR_WORKFLOW,head_sha:HEAD,head_branch:"main",event:"workflow_dispatch",
  actor:{login:"HKcode22"},triggering_actor:{login:"HKcode22"},run_attempt:1,status:"completed",conclusion:options.failed?"failure":"success",
  display_title:title,created_at:iso(created)});
 const intent=()=>join(directory,"phase5b-pre-actor-intent-"+HEAD+"-"+digest+".json");
 const jobs=()=>({total_count:2,jobs:[
  {id:101,run_id:ID,head_sha:HEAD,run_attempt:1,name:"exact-reviewed-source-child",status:"completed",conclusion:"skipped",steps:[]},
  {id:102,run_id:ID,head_sha:HEAD,run_attempt:1,name:"exact-private-source-existing-one-get-child",status:"completed",conclusion:"success",
   started_at:iso(created+1000),completed_at:iso(created+2000),steps:[
    ...PRE_ACTOR_REQUIRED_STEPS.map((name,i)=>({number:i+1,name,status:"completed",conclusion:"success",started_at:iso(created+1000),completed_at:iso(created+2000)})),
    ...PRE_ACTOR_SKIPPED_STEPS.map((name,i)=>({number:i+7,name,status:"completed",conclusion:"skipped"}))]}
 ]});
 const gh=async(args,input)=>{
  calls.push({args,input});assert.equal(args[0],"api");const method=args[2],path=args[3];
  if(method==="POST"){
   posts++;assert.equal(path,ROOT+"/actions/workflows/"+PRE_ACTOR_WORKFLOW+"/dispatches");
   assert.deepEqual(args.slice(4),["--input","-"]);
   assert.deepEqual(JSON.parse(input),{ref:"main",return_run_details:true,inputs:{signed_registry_file:"ACTOR_PREFLIGHT_ONLY",frozen_release_file:"ACTOR_PREFLIGHT_ONLY",
    query_digest:digest,run_day_index:String(runDayIndex),confirm:PRE_ACTOR_CONFIRM,private_transport:"stored",private_confirm:"",routing_intent_sha256:"",day_index_revision:"",day_index_sha256:""}});
   const stored=JSON.parse(readFileSync(intent(),"utf8"));assert.equal(stored.dispatchAttempted,true);assert.equal(stored.automaticRetry,false);
   assert.equal(statSync(intent()).mode&0o777,0o600);
   created=clock;details=0;
   if(options.unknownAck)throw Error("mock unknown acknowledgement");
   if(options.badAck)return {workflow_run_id:ID,run_url:"https://example.invalid"};
   return {workflow_run_id:ID,run_url:"https://api.github.com/"+ROOT+"/actions/runs/"+ID,html_url:"https://github.com/"+PRE_ACTOR_REPO+"/actions/runs/"+ID};
  }
  assert.equal(method,"GET");
  if(options.slowGet)clock+=30000;
  if(path==="user")return {login:options.foreignOwner?"other":"HKcode22"};
  if(path===ROOT+"/git/ref/heads/main")return {object:{sha:options.drift||options.finalDrift&&details>0?"b".repeat(40):HEAD}};
  if(path.startsWith(ROOT+"/actions/workflows/"+PRE_ACTOR_WORKFLOW+"/runs?")){
   historyReads++;assert.match(path,/branch=main&event=workflow_dispatch&head_sha=/);assert.doesNotMatch(path,/actor=/);assert.match(path,/&per_page=100$/);
   if(historyReads>1&&options.advanceFinalHistoryMs)clock+=options.advanceFinalHistoryMs;
   const visible=options.existing||posts>0&&!options.hidden;
   const rows=visible?[row()]:[];
   if(rows.length)options.historyMutation?.(rows[0]);
   if(options.duplicate&&visible)rows.push({...rows[0],id:ID+1});
   const body={total_count:rows.length,workflow_runs:rows};options.pageMutation?.(body);
   return body;
  }
  if(path===ROOT+"/actions/runs/"+ID){
   details++;const r=row();
   if(options.pending||posts>0&&details===1){r.status="queued";r.conclusion=null;}
   if(options.titlePending&&details===1)r.display_title="Phase5 one signed per-day SOURCE child (PAID only after independent GO)";
   if(options.oldAckRun&&posts)r.created_at=iso(created-1000);
   options.runMutation?.(r);return r;
  }
  if(path===ROOT+"/actions/runs/"+ID+"/jobs?filter=latest&per_page=100"){
   const j=jobs();options.jobMutation?.(j);if(options.slowReadback)clock+=60001;return j;
  }
  throw Error("Unexpected mock API route");
 };
 const sleep=async ms=>{assert(ms>0&&ms<=5000);waits.push(ms);clock+=ms;};
 return {directory,digest,title,options,calls,waits,intent,posts:()=>posts,details:()=>details,historyReads:()=>historyReads,
  run:()=>runPreActorDiagnosticOwner(HEAD,directory,{gh,now:()=>clock,sleep,runDayIndex}),close:()=>rmSync(directory,{recursive:true,force:true})};
}
async function withFixture(options,run){const f=fixture(options);try{await run(f);}finally{f.close();}}

test("one actor-only dispatch uses durable intent then verifies actual roles, readiness, cleanup and skipped paid steps",async()=>{
 await withFixture({},async f=>{
  const out=await f.run();assert.equal(out.status,"PRE_ACTOR_DIAGNOSTIC_VERIFIED_NO_PROVIDER_NO_WRITES");
  assert.equal(out.workflowDispatches,1);assert.equal(out.runId,ID);assert.equal(out.privateJobId,102);assert.equal(out.legacyJobId,101);
  assert.equal(out.actorPreflightVerified,true);assert.equal(out.cleanupVerified,true);assert.equal(out.paidStepsSkipped,true);
  assert.equal(out.actualCompletedAtUtc,"2026-11-28T20:00:02.000Z");assert.equal(out.observedAtUtc,"2026-11-28T20:00:05.000Z");
  assert.equal(out.actualSourcePrePostEvidence,false);assert.equal(out.phase6PaidGo,false);assert.equal(out.providerCalls,0);assert.equal(out.databaseWrites,0);
  assert.equal(f.posts(),1);assert.equal(f.details(),2);assert.deepEqual(f.waits,[5000]);
  assert.equal(readdirSync(f.directory).length,1);
 });
});
test("existing exact completed run is observed only and creates no dispatch intent",async()=>{
 await withFixture({existing:true},async f=>{const out=await f.run();assert.equal(out.workflowDispatches,0);assert.equal(out.actorPreflightVerified,true);assert.equal(f.posts(),0);assert.deepEqual(readdirSync(f.directory),[]);});
});
test("actual run46186071702 masked PG***6 metadata reuses the exact I087 paid-step classifier",async()=>{
 await withFixture({existing:true,jobMutation:j=>{j.jobs[1].steps[7].name=PRE_ACTOR_SKIPPED_STEPS[1].replace("PG16","PG***6");}},async f=>{
  const out=await f.run();assert.equal(out.status,"PRE_ACTOR_DIAGNOSTIC_VERIFIED_NO_PROVIDER_NO_WRITES");
  assert.equal(out.paidStepsSkipped,true);assert.equal(f.posts(),0);
 });
});
for(const [label,change] of [
 ["masked paid execution",steps=>{steps[7].name=steps[7].name.replace("PG16","PG***6");steps[7].conclusion="success";}],
 ["duplicate masked and unmasked paid step",steps=>{steps.push({...steps[7],name:steps[7].name.replace("PG16","PG***6"),number:99});}],
 ["unrecognized broad mask",steps=>{steps[7].name=steps[7].name.replace("PG16","PG***");}],
 ["paid step suffix drift",steps=>{steps[7].name=steps[7].name.replace("PG16","PG***6")+" extra";}]
])test(label+" remains unverified without dispatch",async()=>{
 await withFixture({existing:true,jobMutation:j=>change(j.jobs[1].steps)},async f=>{
  await assert.rejects(f.run(),/ACTOR_CLEANUP_OR_PAID_STEP$/);assert.equal(f.posts(),0);
 });
});
test("same-main success older than15 minutes stays historical and never causes a refresh dispatch",async()=>{
 await withFixture({existing:true,runCreatedAgeMs:86400000},async f=>{
  const out=await f.run();assert.equal(out.status,"PRE_ACTOR_DIAGNOSTIC_STALE_EXISTING_SUCCESS_NO_REPLAY");
  assert.equal(out.runId,ID);assert.equal(out.workflowDispatches,0);assert.equal(out.actorPreflightVerified,undefined);
  assert.equal(out.actualCompletedAtUtc,"2026-11-27T20:00:02.000Z");assert.equal(f.posts(),0);assert.deepEqual(readdirSync(f.directory),[]);
 });
});
test("completed freshness is inclusive at15 minutes and rechecked after final API reads",async()=>{
 await withFixture({existing:true,runCreatedAgeMs:902000},async f=>{assert.equal((await f.run()).actorPreflightVerified,true);assert.equal(f.posts(),0);});
 await withFixture({existing:true,runCreatedAgeMs:900000,advanceFinalHistoryMs:5000},async f=>{
  assert.equal((await f.run()).status,"PRE_ACTOR_DIAGNOSTIC_STALE_EXISTING_SUCCESS_NO_REPLAY");assert.equal(f.posts(),0);
 });
});
test("an existing failed run is never rerun or reported as a passed actor preflight",async()=>{
 await withFixture({existing:true,failed:true},async f=>{const out=await f.run();assert.equal(out.status,"PRE_ACTOR_DIAGNOSTIC_FAILED_NO_REPLAY");assert.equal(out.runId,ID);assert.equal(out.actorPreflightVerified,undefined);assert.equal(f.posts(),0);});
});
test("accepted dispatch with failed execution stays failed and a repeated invocation observes it only",async()=>{
 await withFixture({failed:true},async f=>{assert.equal((await f.run()).status,"PRE_ACTOR_DIAGNOSTIC_FAILED_NO_REPLAY");assert.equal(f.posts(),1);assert.equal((await f.run()).workflowDispatches,0);assert.equal(f.posts(),1);});
});
for(const option of ["unknownAck","badAck"])test(option+" is never retried after durable intent, including a new invocation",async()=>{
 await withFixture({[option]:true,hidden:true},async f=>{
  const first=await f.run();assert.equal(first.status,"PRE_ACTOR_DIAGNOSTIC_ACK_UNKNOWN_NO_REPLAY");assert.equal(first.workflowDispatches,1);
  assert.equal(f.posts(),1);assert.equal(JSON.parse(readFileSync(f.intent())).automaticRetry,false);
  await assert.rejects(f.run(),/PRIOR_DISPATCH_INTENT_REQUIRES_READONLY_RECONCILIATION$/);assert.equal(f.posts(),1);
  f.options.hidden=false;f.options.existing=true;
  // A newly visible exact run can only be observed; no second POST is sent.
  const later=await f.run();assert.equal(later.status,"PRE_ACTOR_DIAGNOSTIC_VERIFIED_NO_PROVIDER_NO_WRITES");assert.equal(later.workflowDispatches,0);assert.equal(f.posts(),1);
 });
});
test("queued ACK remains pending after bounded five-second observations, without replay",async()=>{
 await withFixture({pending:true},async f=>{const out=await f.run();assert.equal(out.status,"PRE_ACTOR_DIAGNOSTIC_PENDING_NO_REPLAY");assert.equal(out.actorPreflightVerified,undefined);assert.equal(out.runId,ID);assert.equal(f.posts(),1);assert.equal(f.waits.length,119);});
});
test("same acknowledged run may acquire its evaluated title while queued",async()=>{
 await withFixture({titlePending:true},async f=>{assert.equal((await f.run()).actorPreflightVerified,true);assert.equal(f.posts(),1);});
});
for(const [name,options] of [
 ["foreign owner",{foreignOwner:true}],
 ["current main drift",{drift:true}],
 ["stale dispatch preflight",{slowGet:true}],
 ["duplicate diagnostic runs",{existing:true,duplicate:true}],
 ["incomplete history",{pageMutation:j=>{j.total_count=1;}}],
 ["overlarge history",{pageMutation:j=>{j.total_count=101;}}],
 ["malformed history",{pageMutation:j=>{j.workflow_runs=null;}}],
 ["wrong diagnostic actor",{existing:true,historyMutation:r=>{r.actor.login="other";}}],
 ["wrong triggering actor",{existing:true,historyMutation:r=>{r.triggering_actor.login="other";}}],
 ["missing triggering actor",{existing:true,historyMutation:r=>{delete r.triggering_actor;}}],
 ["wrong main head",{existing:true,historyMutation:r=>{r.head_sha="b".repeat(40);}}],
 ["wrong branch",{existing:true,historyMutation:r=>{r.head_branch="work";}}],
 ["second attempt",{existing:true,historyMutation:r=>{r.run_attempt=2;}}],
 ["future run clock",{existing:true,historyMutation:r=>{r.created_at="2027-01-01T00:00:00Z";}}]
])test(name+" holds before POST",async()=>{
 await withFixture(options,async f=>{await assert.rejects(f.run(),/HOLD_P5B_PRE_ACTOR_DIAGNOSTIC_/);assert.equal(f.posts(),0);});
});
test("an ACK pointing to a run created before this dispatch cannot certify the new preflight",async()=>{
 await withFixture({oldAckRun:true},async f=>{await assert.rejects(f.run(),/RUN_IDENTITY$/);assert.equal(f.posts(),1);});
});
for(const [name,change] of [
 ["missing job",j=>{j.jobs.pop();j.total_count=1;}],
 ["duplicate job ID",j=>{j.jobs[0].id=j.jobs[1].id;}],
 ["wrong job head",j=>{j.jobs[1].head_sha="b".repeat(40);}],
 ["rerun job",j=>{j.jobs[1].run_attempt=2;}],
 ["executed legacy paid job",j=>{j.jobs[0].conclusion="success";}],
 ["unproven skipped legacy",j=>{j.jobs[0].steps=[{name:"paid"}];}],
 ["missing cleanup",j=>{j.jobs[1].steps=j.jobs[1].steps.filter(s=>!s.name.startsWith("Stop private"));}],
 ["skipped lane actor",j=>{j.jobs[1].steps[1].conclusion="skipped";}],
 ["skipped readiness",j=>{j.jobs[1].steps[4].conclusion="skipped";}],
 ["paid GET executed",j=>{j.jobs[1].steps[7].conclusion="success";}],
 ["duplicate required step",j=>{j.jobs[1].steps.push({...j.jobs[1].steps[0],number:99});}],
 ["duplicate step number",j=>{j.jobs[1].steps[1].number=1;}],
 ["step outside job",j=>{j.jobs[1].steps[0].started_at="2026-11-28T00:00:00Z";}]
])test(name+" cannot turn green workflow metadata into a verified preflight",async()=>{
 await withFixture({existing:true,jobMutation:change},async f=>{await assert.rejects(f.run(),/HOLD_P5B_PRE_ACTOR_DIAGNOSTIC_/);assert.equal(f.posts(),0);});
});
for(const [name,options] of [["final main drift",{existing:true,finalDrift:true}],["stale completed readback",{existing:true,slowReadback:true}]])
 test(name+" refuses a final pass",async()=>{await withFixture(options,async f=>{await assert.rejects(f.run(),/HOLD_P5B_PRE_ACTOR_DIAGNOSTIC_/);assert.equal(f.posts(),0);});});
test("malformed durable intent blocks instead of being overwritten",async()=>{
 await withFixture({},async f=>{writeFileSync(f.intent(),"{}\n",{mode:0o600});await assert.rejects(f.run(),/INTENT_SHAPE$/);assert.equal(f.posts(),0);assert.equal(readFileSync(f.intent(),"utf8"),"{}\n");});
});
test("concurrent invocations share one exclusive intent and can send at most one POST",async()=>{
 await withFixture({},async f=>{const values=await Promise.allSettled([f.run(),f.run()]);assert.equal(f.posts(),1);assert(values.some(x=>x.status==="fulfilled"&&x.value.actorPreflightVerified));assert(values.some(x=>x.status==="rejected"));});
});
test("step and confirmation pins exactly match SOURCE-independent PRE and protected paid admission",()=>{
 const yaml=readFileSync(new URL("../.github/workflows/"+PRE_ACTOR_WORKFLOW,import.meta.url),"utf8");
 for(const name of [...PRE_ACTOR_REQUIRED_STEPS,...PRE_ACTOR_SKIPPED_STEPS])assert(yaml.includes("- name: "+name),name);
 assert(yaml.includes(PRE_ACTOR_CONFIRM));
 const start=yaml.indexOf("  exact-private-source-existing-one-get-child:");
 const child=yaml.slice(start),source=child.indexOf("name: Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child");
 const lane=child.indexOf("name: Preflight independent PRE lane role (no provider, no DB writes)");
 const ready=child.indexOf("name: "+PRE_ACTOR_REQUIRED_STEPS[4]),cleanup=child.indexOf("name: "+PRE_ACTOR_REQUIRED_STEPS[5]);
 assert(start>=0&&source>0&&lane>source&&ready>lane&&cleanup>ready,"SOURCE_PRE_INDEPENDENT_ORDER");
 const paid=child.slice(source,lane),pre=child.slice(lane,cleanup);
 assert(paid.includes("ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET")&&!paid.includes("P6_PHASE7_PRE_POLICY_BASE64"),"SOURCE_PAID_ROLE_ISOLATION");
 assert(pre.includes("ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER")&&pre.includes("steps.original_source.outputs.source_no_content != 'true'"),"PRE_NO_CONTENT_AND_ROLE_GATES");
 assert(child.slice(cleanup).includes("always() && steps.pre_actor_dependencies.outcome == 'success'"),"ROLE_SCRATCH_CLEANUP");
});
for(const response of ["lost","empty204"])test("separate CLI processes cannot replay after "+response+" dispatch response",()=>{
 const directory=mkdtempSync(join(tmpdir(),"p5b-pre-actor-cli-")),bin=join(directory,"bin"),receipts=join(directory,"receipts"),state=join(directory,"state.json");
 mkdirSync(bin);writeFileSync(state,JSON.stringify({head:HEAD,posts:0,response}));
 const mock=String.raw`
const fs=require('node:fs'),p=__FIXTURE_STATE__,s=JSON.parse(fs.readFileSync(p,'utf8'));
const a=process.argv.slice(2),method=a[2],path=a[3],out=x=>process.stdout.write(JSON.stringify(x)+'\n');
for(const key of ['DATABASE_URL','AERODATABOX_API_KEY','NODE_OPTIONS','P5B_PRE_ACTOR_MOCK_STATE'])if(process.env[key])process.exit(97);
if(a[0]!=='api'||!a.includes('github.com'))process.exit(96);
if(method==='POST'){
 const body=JSON.parse(fs.readFileSync(0,'utf8'));
 if(body.inputs.confirm!=='ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER')process.exit(95);
 s.posts++;fs.writeFileSync(p,JSON.stringify(s));process.exit(s.response==='lost'?1:0);
}
if(method!=='GET')process.exit(94);
if(path==='user')out({login:'HKcode22'});
else if(path.endsWith('/git/ref/heads/main'))out({object:{sha:s.head}});
else if(path.includes('/runs?'))out({total_count:0,workflow_runs:[]});
else process.exit(93);
`;
 writeFileSync(join(bin,"gh"),"#!"+process.execPath+"\n"+mock.replace("__FIXTURE_STATE__",JSON.stringify(state)),{mode:0o700});
 const script=new URL("../scripts/v39_phase5b_pre_actor_diagnostic_owner.mjs",import.meta.url).pathname;
 const run=()=>spawnSync(process.execPath,[script,HEAD,receipts],{encoding:"utf8",timeout:15000,
  env:{...process.env,PATH:bin+":"+process.env.PATH,P5B_PRE_ACTOR_MOCK_STATE:state}});
 try{
  const first=run();assert.equal(first.status,2,first.stderr);assert.equal(JSON.parse(first.stdout).status,"PRE_ACTOR_DIAGNOSTIC_ACK_UNKNOWN_NO_REPLAY");
  const second=run();assert.equal(second.status,2,second.stderr);assert.match(JSON.parse(second.stdout).reason,/PRIOR_DISPATCH_INTENT_REQUIRES_READONLY_RECONCILIATION$/);
  assert.equal(JSON.parse(readFileSync(state)).posts,1);assert.equal(readdirSync(receipts).length,1);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

 test("Day8 preflight dispatch and durable receipt retain their own day and digest",async()=>{
 await withFixture({runDayIndex:8},async f=>{
 const result=await f.run();
 assert.equal(result.runDayIndex,8);
 assert.notEqual(result.queryDigest,preActorDiagnosticDigest(HEAD));
 assert.equal(JSON.parse(readFileSync(f.intent(),"utf8")).runDayIndex,8);
 assert.equal(result.providerCalls,0);
 });
 });
 test("unreviewed actor diagnostic day is refused",()=>{assert.throws(()=>preActorDiagnosticDigest(HEAD,7),/SIGNED_DAY_SCOPE/);});

test("Day8 unknown ACK retains original intent and restart never redispatches",async()=>{
 await withFixture({runDayIndex:8,unknownAck:true,hidden:true},async f=>{
  assert.equal((await f.run()).status,"PRE_ACTOR_DIAGNOSTIC_ACK_UNKNOWN_NO_REPLAY");
  const before=readFileSync(f.intent(),"utf8");
  await assert.rejects(f.run(),/PRIOR_DISPATCH_INTENT_REQUIRES_READONLY_RECONCILIATION/);
  assert.equal(f.posts(),1);assert.equal(readFileSync(f.intent(),"utf8"),before);
 });
});
test("Day8 refuses a Day5 intent in its journal before dispatch",async()=>{
 await withFixture({runDayIndex:8,unknownAck:true,hidden:true},async f=>{
  assert.equal((await f.run()).status,"PRE_ACTOR_DIAGNOSTIC_ACK_UNKNOWN_NO_REPLAY");
  const intent=JSON.parse(readFileSync(f.intent(),"utf8"));intent.runDayIndex=5;
  writeFileSync(f.intent(),JSON.stringify(intent));
  await assert.rejects(f.run(),/INTENT_SHAPE/);assert.equal(f.posts(),1);
 });
});
