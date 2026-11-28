import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {deflateRawSync} from "node:zlib";
import {existsSync,mkdtempSync,mkdirSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {CONDITIONAL_OWNER_REPO,CONDITIONAL_OWNER_WORKFLOW,CONDITIONAL_COMMISSION_CONFIRM,CONDITIONAL_COMMISSION_STEPS,
 CONDITIONAL_REVIEW_PATH,CONDITIONAL_MIGRATION_PATH,CONDITIONAL_COMMITMENT_VARIABLE,CONDITIONAL_APPROVAL_VARIABLE,
 conditionalOwnerSha,conditionalOwnerGh,conditionalOwnerGithubEnv,readConditionalOwnerArtifactZip,runConditionalPostCommissionOwner}
 from "../scripts/v39_phase5b_conditional_post_commission_owner.mjs";
const HEAD="a".repeat(40),POLICY="b".repeat(64),ROOT="repos/"+CONDITIONAL_OWNER_REPO,RUN=883311,NOW=Date.parse("2026-11-28T23:00:00.000Z");
const review=Buffer.from(JSON.stringify({schema:"fixture-review",scope:"prospective-existing-roles".repeat(6)}));
const sql=Buffer.from("BEGIN;\n-- existing exact conditional bundle shape\n".repeat(4)+"COMMIT;\n");
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
const iso=n=>new Date(n).toISOString(),temp=()=>mkdtempSync(join(tmpdir(),"p5b-post-commission-test-"));
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let n=0;n<8;n++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
export function fixtureZip(value,file="conditional-post-commission.json",descriptor=false){
 const data=Buffer.from(JSON.stringify(value)+"\n"),name=Buffer.from(file),packed=deflateRawSync(data),crc=crc32(data),local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
 local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(descriptor?8:0,6);local.writeUInt16LE(8,8);local.writeUInt16LE(name.length,26);
 if(!descriptor){local.writeUInt32LE(crc,14);local.writeUInt32LE(packed.length,18);local.writeUInt32LE(data.length,22);}
 const tail=descriptor?Buffer.alloc(16):Buffer.alloc(0);if(descriptor){tail.writeUInt32LE(0x08074b50);tail.writeUInt32LE(crc,4);tail.writeUInt32LE(packed.length,8);tail.writeUInt32LE(data.length,12);}
 central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,6);central.writeUInt16LE(descriptor?8:0,8);central.writeUInt16LE(8,10);
 central.writeUInt32LE(crc,16);central.writeUInt32LE(packed.length,20);central.writeUInt32LE(data.length,24);central.writeUInt16LE(name.length,28);
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(central.length+name.length,12);end.writeUInt32LE(local.length+name.length+packed.length+tail.length,16);
 return Buffer.concat([local,name,packed,tail,central,name,end]);
}
function fixture(dir,{fault="",receiptMutation,runMutation,jobMutation,artifactMutation,historyCount=137}={}){
 let created=NOW;try{created=Date.parse(JSON.parse(readFileSync(join(dir,"conditional-post-commission-intent.json"))).createdAtUtc);}catch{}
 const state={now:Math.max(NOW,created+2000),calls:[],posts:[],writes:[],sleeps:[],pages:[],historyPages:[],afterArtifact:false,delayed:false};
 const repo={P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:HEAD},env={};
 for(const table of [repo,env])for(let i=0;Object.keys(table).length<67;i++)table["A_PADDING_"+String(i).padStart(3,"0")]="fixture";
 if(fault==="shadow")env[CONDITIONAL_APPROVAL_VARIABLE]="1";
 if(fault==="unexpected")repo[CONDITIONAL_COMMITMENT_VARIABLE]="c".repeat(64);
 if(fault==="paidParent")repo.P6_PRIVATE_POST_PARENT_ENABLED="true";
 const history=Array.from({length:historyCount},(_,i)=>({id:100+i,head_sha:HEAD,head_branch:"main",path:".github/workflows/"+CONDITIONAL_OWNER_WORKFLOW,status:"completed"}));
 if(fault==="active")history[0].status="queued";
 const receipt=()=>{const x={schema:"v39.phase5b.conditional-post-commission-readback.v1",status:"CONDITIONAL_POST_POLICY_AND_RESTRICTED_ACTORS_VERIFIED_NO_GO",
  repository:CONDITIONAL_OWNER_REPO,headSha:HEAD,runId:String(RUN),runAttempt:1,observedAtUtc:iso(created+1000),policyCommitmentSha256:POLICY,policyEffectiveUtc:iso(NOW+86400000),policyExpiresUtc:iso(NOW+31*86400000),
  reviewSha256:conditionalOwnerSha(review),migrationSha256:conditionalOwnerSha(sql),providerCalls:0,databaseWrites:0,signaturesIssued:0,paidParentEnabled:false,physicalGateOutCertified:false};receiptMutation?.(x);return x;};
 const run=()=>{const r={id:RUN,head_sha:HEAD,head_branch:"main",path:".github/workflows/"+CONDITIONAL_OWNER_WORKFLOW,event:"workflow_dispatch",run_attempt:1,
  actor:{login:"HKcode22"},triggering_actor:{login:"HKcode22"},created_at:iso(created),status:fault==="pending"?"in_progress":"completed",conclusion:fault==="failed"?"failure":"success"};runMutation?.(r);return r;};
 const jobs=()=>{const j={total_count:2,jobs:[{id:99001,run_id:RUN,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"success",name:"verify-conditional-post-commission",
  started_at:iso(created),completed_at:iso(created+2000),steps:CONDITIONAL_COMMISSION_STEPS.map((name,i)=>({name,number:i+1,status:"completed",conclusion:"success",started_at:iso(created),completed_at:iso(created+1000)}))},
  {id:99002,run_id:RUN,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"skipped",name:"publish-one-conditional-post",steps:[]}]};jobMutation?.(j);return j;};
 const gh=async(args,input)=>{
  state.calls.push(args);const p=args[3],method=args[2];
  if(method!=="GET"){
   const body=JSON.parse(input);
   if(p.includes("/dispatches")){
    assert.equal(method,"POST");assert.deepEqual(body,{ref:"main",return_run_details:true,inputs:{confirm:CONDITIONAL_COMMISSION_CONFIRM,expected_main_sha:HEAD}});
    const intent=JSON.parse(readFileSync(join(dir,"conditional-post-commission-intent.json")));assert.equal(intent.dispatchAttempted,true);assert.equal(intent.automaticRetry,false);
    state.posts.push(body);created=Date.parse(intent.createdAtUtc);state.now=created+2000;
    if(fault==="lostDispatch")throw Error("provider DSN must not be rendered");if(fault==="emptyDispatch")return null;
    return {workflow_run_id:RUN,run_url:"https://api.github.com/"+ROOT+"/actions/runs/"+RUN,html_url:"https://github.com/"+CONDITIONAL_OWNER_REPO+"/actions/runs/"+RUN};
   }
   assert.ok([CONDITIONAL_COMMITMENT_VARIABLE,CONDITIONAL_APPROVAL_VARIABLE].includes(body.name));assert.equal(p,ROOT+"/actions/variables"+(method==="PATCH"?"/"+body.name:""));
   assert.equal(JSON.parse(readFileSync(join(dir,"activate-"+body.name+"-intent.json"))).value,body.value);
   if(body.name===CONDITIONAL_APPROVAL_VARIABLE)assert.equal(repo[CONDITIONAL_COMMITMENT_VARIABLE],POLICY);
   state.writes.push(body);
   if(fault!=="lostVariableAbsent")repo[body.name]=body.value;
   if(fault==="lostVariable"||fault==="lostVariableAbsent")throw Error("unknown variable response");
   return null;
  }
  if(p==="user")return {login:fault==="owner"?"foreign":"HKcode22"};
  if(p.endsWith("/git/ref/heads/main"))return {object:{sha:fault==="main"?"d".repeat(40):HEAD}};
  if(p.includes("/contents/")){const bytes=p.includes(CONDITIONAL_REVIEW_PATH)?review:sql;return {sha:fault==="blob"?"d".repeat(40):blob(bytes)};}
  if(p.includes("/variables?")){
   const u=new URL("https://api.github.com/"+p),page=Number(u.searchParams.get("page"));assert.equal(u.searchParams.get("per_page"),"30");
   const rows=Object.entries(p.includes("/environments/")?env:repo).sort(([a],[b])=>a.localeCompare(b)).map(([name,value])=>({name,value}));
   const data={total_count:rows.length,variables:rows.slice((page-1)*30,page*30)};state.pages.push(page);
   if(fault==="shortPage"&&page===2)data.variables.pop();if(fault==="duplicatePage"&&page===2)data.variables[0]=rows[0];
   if(["slowFirstVariable","slowSecondVariable"].includes(fault)&&state.afterArtifact&&page===3&&p.includes("/environments/"))state.now+=55000;
   return data;
  }
  if(p.includes("/runs?")){const u=new URL("https://api.github.com/"+p),page=Number(u.searchParams.get("page"));assert.equal(u.searchParams.get("per_page"),"100");state.historyPages.push(page);return {total_count:history.length,workflow_runs:history.slice((page-1)*100,page*100)};}
  if(p===ROOT+"/actions/runs/"+RUN)return run();
  if(p.includes("/jobs?"))return jobs();
  if(p.includes("/artifacts?")){
   const x={total_count:1,artifacts:[{id:112233,name:"conditional-post-commission",expired:false,size_in_bytes:1024,created_at:iso(created+2000),expires_at:iso(created+3*86400000),workflow_run:{id:RUN,head_sha:HEAD,head_branch:"main"}}]};artifactMutation?.(x);return x;
  }
  if(p.endsWith("/zip")){state.afterArtifact=true;if(fault==="slowArtifact")state.now+=60001;if(fault==="staleArtifact")state.now+=900001;return fixtureZip(receipt(),fault==="wrongFilename"?"../conditional-post-commission.json":"conditional-post-commission.json",true);}
  throw Error("unexpected fixture endpoint "+p);
 };
 return {state,repo,env,run:()=>runConditionalPostCommissionOwner(HEAD,dir,{gh,now:()=>{
  const key=fault==="slowFirstVariable"?CONDITIONAL_COMMITMENT_VARIABLE:fault==="slowSecondVariable"?CONDITIONAL_APPROVAL_VARIABLE:null;
  if(key&&!state.delayed&&existsSync(join(dir,"activate-"+key+"-intent.json"))){state.delayed=true;state.now+=40000;}return state.now;
 },sleep:async ms=>{assert.equal(ms,5000);state.sleeps.push(ms);state.now+=ms;}},{reviewBytes:review,sqlBytes:sql})};
}
test("bounded real ZIP methods and descriptor have one exact bounded JSON member",()=>{
 const value={schema:"fixture",detail:"a".repeat(150)};
 for(const d of [false,true])assert.deepEqual(readConditionalOwnerArtifactZip(fixtureZip(value,undefined,d),"conditional-post-commission.json"),value);
 assert.throws(()=>readConditionalOwnerArtifactZip(fixtureZip(value,"../conditional-post-commission.json"),"conditional-post-commission.json"),/ARTIFACT/);
 const corrupt=fixtureZip(value);corrupt[60]^=1;assert.throws(()=>readConditionalOwnerArtifactZip(corrupt,"conditional-post-commission.json"),/ARTIFACT/);
 assert.throws(()=>readConditionalOwnerArtifactZip(fixtureZip({detail:"x".repeat(9000)}),"conditional-post-commission.json"),/ARTIFACT/);
 const two=fixtureZip(value);two.writeUInt16LE(2,two.length-14);assert.throws(()=>readConditionalOwnerArtifactZip(two,"conditional-post-commission.json"),/ARTIFACT/);
});
test("one exact nonpaid run, actual steps+artifact, then commitment before approval, with private durable intents",async()=>{
 const dir=temp();try{const f=fixture(dir),r=await f.run();assert.equal(r.status,"CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO");assert.equal(r.workflowDispatches,1);assert.equal(r.variableWrites,2);
  assert.deepEqual(f.state.writes.map(x=>x.name),[CONDITIONAL_COMMITMENT_VARIABLE,CONDITIONAL_APPROVAL_VARIABLE]);assert.deepEqual(f.state.historyPages,[1,2]);assert.ok(f.state.pages.includes(3));
  assert.equal(r.phase6PaidGo,false);assert.equal(r.providerCalls,0);assert.equal(r.secretReads,0);for(const p of readdirSync(dir))assert.equal(statSync(join(dir,p)).mode&0o777,0o600);
  assert.equal(r.policyEffectiveUtc,iso(NOW+86400000));assert.ok(Date.parse(r.actualReadinessObservedAtUtc)<Date.parse(r.policyEffectiveUtc));assert.equal(r.policyExpiresUtc,iso(NOW+31*86400000));
  const again=await f.run();assert.equal(again.workflowDispatches,0);assert.equal(again.variableWrites,0);assert.equal(f.state.posts.length,1);assert.equal(f.state.writes.length,2);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
for(const fault of ["owner","main","shadow","paidParent","blob","shortPage","duplicatePage"])
 test(fault+" refuses every mutation",async()=>{const d=temp();try{const f=fixture(d,{fault});await assert.rejects(f.run(),/HOLD_/);assert.equal(f.state.posts.length,0);assert.equal(f.state.writes.length,0);assert.deepEqual(readdirSync(d),[]);}finally{rmSync(d,{recursive:true,force:true});}});
for(const fault of ["lostDispatch","emptyDispatch"])
 test(fault+" remains read-only on a new invocation",async()=>{const d=temp();try{const f=fixture(d,{fault});assert.equal((await f.run()).status,"WORKFLOW_ACK_UNKNOWN_NO_REPLAY");const g=fixture(d);assert.equal((await g.run()).status,"WORKFLOW_ACK_UNKNOWN_NO_REPLAY");assert.equal(g.state.posts.length,0);assert.equal(g.state.writes.length,0);}finally{rmSync(d,{recursive:true,force:true});}});
for(const [name,mutate] of [["numeric run ID",r=>{r.runId=RUN;}],["wrong head",r=>{r.headSha="f".repeat(40);}],["wrong review",r=>{r.reviewSha256="f".repeat(64);}],["wrong SQL",r=>{r.migrationSha256="f".repeat(64);}],["provider call",r=>{r.providerCalls=1;}],["extra field",r=>{r.extra=true;}],["future clock",r=>{r.observedAtUtc=iso(NOW+10000);}],["physical label",r=>{r.physicalGateOutCertified=true;}],
 ["reversed original policy interval",r=>{r.policyEffectiveUtc=r.policyExpiresUtc;}],["already expired original policy",r=>{r.policyEffectiveUtc=iso(NOW-20000);r.policyExpiresUtc=iso(NOW-10000);}],["missing original policy clock",r=>{delete r.policyEffectiveUtc;}]])
 test(name+" artifact cannot activate policy",async()=>{const d=temp();try{const f=fixture(d,{receiptMutation:mutate});await assert.rejects(f.run(),/HOLD_/);assert.equal(f.state.posts.length,1);assert.equal(f.state.writes.length,0);}finally{rmSync(d,{recursive:true,force:true});}});
for(const [name,options] of [
 ["rerun",{runMutation:r=>{r.run_attempt=2;}}],["foreign owner",{runMutation:r=>{r.actor.login="foreign";}}],
 ["skipped key custody",{jobMutation:j=>{j.jobs[0].steps[0].conclusion="skipped";}}],["missing restricted check",{jobMutation:j=>{j.jobs[0].steps.pop();}}],
 ["unexpected executed job",{jobMutation:j=>{j.jobs[1].conclusion="success";}}],["expired artifact",{artifactMutation:a=>{a.artifacts[0].expired=true;}}],
 ["wrong artifact run",{artifactMutation:a=>{a.artifacts[0].workflow_run.id++;}}],["extra artifact",{artifactMutation:a=>{a.total_count=2;a.artifacts.push(a.artifacts[0]);}}],
 ["wrong filename",{fault:"wrongFilename"}],["stale artifact",{fault:"staleArtifact"}],["slow artifact",{fault:"slowArtifact"}],["unexpected preexisting commitment",{fault:"unexpected"}]
 ])test(name+" cannot claim commission or write public variables",async()=>{const d=temp();try{const f=fixture(d,options);await assert.rejects(f.run(),/HOLD_/);assert.equal(f.state.writes.length,0);}finally{rmSync(d,{recursive:true,force:true});}});
test("pending, active and failed workflows never activate or repeat POST",async()=>{
 for(const fault of ["pending","active","failed"]){const d=temp();try{const f=fixture(d,{fault}),r=await f.run();assert.notEqual(r.status,"CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO");assert.equal(f.state.writes.length,0);
  const again=await f.run();assert.equal(again.status,r.status);assert.equal(f.state.posts.length,fault==="active"?0:1);if(fault==="pending")assert.equal(f.state.sleeps.length,288);
 }finally{rmSync(d,{recursive:true,force:true});}}
});
test("unknown variable ACK never retries that mutation, but actual accepted value permits next ordered step",async()=>{
 const d=temp();try{const f=fixture(d,{fault:"lostVariable"});assert.equal((await f.run()).status,"VARIABLE_ACK_UNKNOWN_NO_REPLAY");assert.equal(f.state.writes.length,1);
  assert.equal((await f.run()).status,"VARIABLE_ACK_UNKNOWN_NO_REPLAY");assert.equal(f.state.writes.length,2);
  assert.equal((await f.run()).status,"CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO");assert.equal(f.state.writes.length,2);assert.equal(f.state.posts.length,1);
 }finally{rmSync(d,{recursive:true,force:true});}
 const e=temp();try{const f=fixture(e,{fault:"lostVariableAbsent"});assert.equal((await f.run()).status,"VARIABLE_ACK_UNKNOWN_NO_REPLAY");await assert.rejects(f.run(),/VARIABLE_ACK_UNKNOWN_NO_REPLAY/);assert.equal(f.state.writes.length,1);}finally{rmSync(e,{recursive:true,force:true});}
});
test("next-day fully activated restart preserves historical readiness and performs no mutation",async()=>{
 const d=temp();try{const f=fixture(d),first=await f.run();f.state.now+=86400000;const again=await f.run();
  assert.equal(again.status,first.status);assert.equal(again.variableWrites,0);assert.equal(again.workflowDispatches,0);assert.equal(again.alreadyActivatedReadOnly,true);assert.equal(again.readinessReverified,false);
  assert.equal(again.actualReadinessObservedAtUtc,first.actualReadinessObservedAtUtc);assert.equal(f.state.posts.length,1);assert.equal(f.state.writes.length,2);
 }finally{rmSync(d,{recursive:true,force:true});}
});
test("stale partial activation never writes the remaining approval or starts a replacement workflow",async()=>{
 const d=temp();try{const f=fixture(d,{fault:"lostVariable"});await f.run();f.state.now+=900001;await assert.rejects(f.run(),/COMMISSION_READINESS_STALE/);assert.equal(f.state.posts.length,1);assert.equal(f.state.writes.length,1);
 }finally{rmSync(d,{recursive:true,force:true});}
});
for(const [fault,writes] of [["slowFirstVariable",0],["slowSecondVariable",1]])test(fault+" counts the full census age through durable-intent work",async()=>{
 const d=temp();try{const f=fixture(d,{fault});await assert.rejects(f.run(),/VARIABLE_PREFLIGHT_STALE_INTENT_PRESERVED/);assert.equal(f.state.writes.length,writes);assert.equal(f.state.posts.length,1);
 }finally{rmSync(d,{recursive:true,force:true});}
});
test("actual gh subprocess has no DB/provider/signer/preload capabilities",async()=>{
 const d=temp();try{mkdirSync(join(d,"bin"));writeFileSync(join(d,"bin/gh"),`#!/usr/bin/env node
for(const k of ['DATABASE_URL','AERODATABOX_API_KEY','P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64','NODE_OPTIONS'])if(process.env[k])process.exit(9);
if(process.env.GH_HOST!=='github.com'||process.env.V39_PHASE6_PROCESS_ARMED!=='0')process.exit(8);process.stdout.write('{"login":"HKcode22"}');
`,{mode:0o700});
  const env={PATH:join(d,"bin")+":"+process.env.PATH,GH_TOKEN:"fixture-gh",DATABASE_URL:"fixture-db",AERODATABOX_API_KEY:"fixture-provider",P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"fixture-signer",NODE_OPTIONS:"--invalid-option",GH_HOST:"other.invalid"};
  assert.equal(conditionalOwnerGithubEnv(env).DATABASE_URL,undefined);assert.deepEqual(await conditionalOwnerGh(env)(["api","--method","GET","user"]),{login:"HKcode22"});
 }finally{rmSync(d,{recursive:true,force:true});}
});
