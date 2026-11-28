import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {deflateRawSync} from "node:zlib";
import {existsSync,mkdtempSync,mkdirSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {CONDITIONAL_OWNER_REPO,CONDITIONAL_OWNER_WORKFLOW,CONDITIONAL_COMMISSION_CONFIRM,CONDITIONAL_COMMISSION_STEPS,
 CONDITIONAL_REVIEW_PATH,CONDITIONAL_MIGRATION_PATH,CONDITIONAL_COMMITMENT_VARIABLE,CONDITIONAL_APPROVAL_VARIABLE,
 conditionalOwnerSha,conditionalOwnerGh,conditionalOwnerGithubEnv,readConditionalOwnerArtifactZip,runConditionalPostCommissionOwner,
 createConditionalOwnerContext,runConditionalOwnerWorkflow,reconcileConditionalPostCommissionEvidence,validateConditionalCommissionReceipt}
 from "../scripts/v39_phase5b_conditional_post_commission_owner.mjs";
const HEAD="a".repeat(40),POLICY="b".repeat(64),ROOT="repos/"+CONDITIONAL_OWNER_REPO,RUN=883311,NOW=Date.parse("2026-11-28T23:00:00.000Z");
const review=Buffer.from(JSON.stringify({schema:"fixture-review",scope:"prospective-existing-roles".repeat(6)}));
const sql=Buffer.from("BEGIN;\n-- existing exact conditional bundle shape\n".repeat(4)+"COMMIT;\n");
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
const iso=n=>new Date(n).toISOString(),temp=()=>mkdtempSync(join(tmpdir(),"p5b-post-commission-test-"));
// Independently recorded GitHub API shape, rather than helper-derived names:
// run 46193071338 / job 141128062406 / attempt 1 on b7ca27f8. Test bytes,
// IDs and clocks below remain synthetic; this is not production acceptance.
const RECORDED_COMMISSION_STEPS=[
 [1,"Set up job"],[2,"Run actions/checkout@v4"],[3,"Run actions/setup-node@v4"],[4,"Run npm ci --include=dev --no-audit --no-fund"],
 [5,"Verify existing PRE lane key custody"],[6,"Verify existing independent POST outcome key custody"],
 [7,"Verify V0***5 V0***6 and restricted storage readiness"],[8,"Upload conditional POST commissioning receipt"],
 [15,"Post Run actions/setup-node@v4"],[16,"Post Run actions/checkout@v4"],[17,"Complete job"]
];
const requiredStep=(j,number)=>j.jobs[0].steps.find(s=>s.number===number);
function existingCommissionJournal(dir,{created=NOW-86400000,intentMutation,ackMutation}={}){
 const scopeSha256=conditionalOwnerSha(JSON.stringify({head:HEAD,workflow:CONDITIONAL_OWNER_WORKFLOW,inputs:{confirm:CONDITIONAL_COMMISSION_CONFIRM,expected_main_sha:HEAD}}));
 const intent={schema:"v39.phase5b.conditional-owner-intent.v1",headSha:HEAD,scopeSha256,createdAtUtc:iso(created),dispatchAttempted:true,automaticRetry:false},
  ack={schema:"v39.phase5b.conditional-owner-ack.v1",headSha:HEAD,scopeSha256,runId:RUN};
 intentMutation?.(intent);ackMutation?.(ack);
 for(const [kind,value] of [["intent",intent],["ack",ack]])writeFileSync(join(dir,"conditional-post-commission-"+kind+".json"),JSON.stringify(value)+"\n",{mode:0o600});
}
const directorySnapshot=dir=>Object.fromEntries(readdirSync(dir).sort().map(p=>{const file=join(dir,p),s=statSync(file);return [p,{bytes:readFileSync(file).toString("base64"),mode:s.mode,mtimeMs:s.mtimeMs}];}));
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
 const jobs=()=>{const j={total_count:3,jobs:[{id:99001,run_id:RUN,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"success",name:"verify-conditional-post-commission",
  started_at:iso(created),completed_at:iso(created+2000),steps:RECORDED_COMMISSION_STEPS.map(([number,name])=>({name,number,status:"completed",conclusion:"success",started_at:iso(created),completed_at:iso(created+1000)}))},
  {id:99002,run_id:RUN,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"skipped",name:"publish-one-conditional-post",steps:[]},
  {id:99003,run_id:RUN,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"skipped",name:"conditional-post-offline-contract",steps:[]}]};jobMutation?.(j);return j;};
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
  if(p.includes("/jobs?")){const u=new URL("https://api.github.com/"+p);assert.equal(u.searchParams.get("filter"),"all");assert.equal(u.searchParams.get("per_page"),"100");return jobs();}
  if(p.includes("/artifacts?")){
   const x={total_count:1,artifacts:[{id:112233,name:"conditional-post-commission",expired:false,size_in_bytes:1024,created_at:iso(created+2000),expires_at:iso(created+3*86400000),workflow_run:{id:RUN,head_sha:HEAD,head_branch:"main"}}]};artifactMutation?.(x);return x;
  }
  if(p.endsWith("/zip")){state.afterArtifact=true;if(fault==="slowArtifact")state.now+=60001;if(fault==="staleArtifact")state.now+=900001;
   if(fault==="unpausedAfterArtifact")repo.P6_PRIVATE_POST_PARENT_ENABLED="true";
   return fixtureZip(receipt(),fault==="wrongFilename"?"../conditional-post-commission.json":"conditional-post-commission.json",true);}
  throw Error("unexpected fixture endpoint "+p);
 };
 const ports={gh,now:()=>{
  const key=fault==="slowFirstVariable"?CONDITIONAL_COMMITMENT_VARIABLE:fault==="slowSecondVariable"?CONDITIONAL_APPROVAL_VARIABLE:null;
  if(key&&!state.delayed&&existsSync(join(dir,"activate-"+key+"-intent.json"))){state.delayed=true;state.now+=40000;}return state.now;
 },sleep:async ms=>{assert.equal(ms,5000);state.sleeps.push(ms);state.now+=ms;}};
 return {state,repo,env,ports,run:()=>runConditionalPostCommissionOwner(HEAD,dir,ports,{reviewBytes:review,sqlBytes:sql}),
  reconcile:(expectedRunId=RUN)=>reconcileConditionalPostCommissionEvidence(HEAD,dir,expectedRunId,ports,{reviewBytes:review,sqlBytes:sql})};
}
test("bounded real ZIP methods and descriptor have one exact bounded JSON member",()=>{
 const value={schema:"fixture",detail:"a".repeat(150)};
 for(const d of [false,true])assert.deepEqual(readConditionalOwnerArtifactZip(fixtureZip(value,undefined,d),"conditional-post-commission.json"),value);
 assert.throws(()=>readConditionalOwnerArtifactZip(fixtureZip(value,"../conditional-post-commission.json"),"conditional-post-commission.json"),/ARTIFACT/);
 const corrupt=fixtureZip(value);corrupt[60]^=1;assert.throws(()=>readConditionalOwnerArtifactZip(corrupt,"conditional-post-commission.json"),/ARTIFACT/);
 assert.throws(()=>readConditionalOwnerArtifactZip(fixtureZip({detail:"x".repeat(9000)}),"conditional-post-commission.json"),/ARTIFACT/);
 const two=fixtureZip(value);two.writeUInt16LE(2,two.length-14);assert.throws(()=>readConditionalOwnerArtifactZip(two,"conditional-post-commission.json"),/ARTIFACT/);
});
test("T151 actual run 46193071338 artifact wire verifies its GitHub digest and original historical readiness",()=>{
 const actual=JSON.parse(readFileSync(new URL("./fixtures/phase5b_actual_conditional_commission_46193071338.json",import.meta.url))),bytes=Buffer.from(actual.zipBase64,"base64");
 assert.equal(actual.githubArtifactSha256,"5a7db0e47434f682ecf9ef0749597110c99931db5fec650ba748c223898a1a8a");
 assert.equal(bytes.length,713);assert.equal(conditionalOwnerSha(bytes),actual.githubArtifactSha256);
 const receipt=readConditionalOwnerArtifactZip(bytes,"conditional-post-commission.json"),
  reviewSha="3525fb755f79b098e18b300d7b9673197d639291adb6758e45807f81f6522e24",
  migrationSha="b7ceafb495b7c88f660f43b1dc3950672cbf0f2a523144aae6a8ba3e57844a78",
  proof={head:"b7ca27f81d85525a0f473b25859748b5b68ab854",runId:46193071338,
   // Actual protected job 141128062406, attempt 1. The audit clock is fixed
   // after the readiness freshness limit; no current activation is inferred.
   startedAt:Date.parse("2026-11-28T21:44:01Z"),completedAt:Date.parse("2026-11-28T21:44:29Z"),now:Date.parse("2026-11-29T00:00:00Z")};
 assert.equal(conditionalOwnerSha(readFileSync(new URL("../"+CONDITIONAL_REVIEW_PATH,import.meta.url))),reviewSha);
 assert.equal(conditionalOwnerSha(readFileSync(new URL("../"+CONDITIONAL_MIGRATION_PATH,import.meta.url))),migrationSha);
 assert.equal(validateConditionalCommissionReceipt(receipt,proof,reviewSha,migrationSha,{allowHistoricalReadiness:true}),receipt);
 assert.equal(receipt.observedAtUtc,"2026-11-28T21:44:25.367Z");
 assert.equal(receipt.policyCommitmentSha256,"9a2989939b0127da7ce725510d3405872fb56b590676e126cf604ce379e6dfaf");
 assert.equal(receipt.policyEffectiveUtc,"2026-11-29T02:45:00.000Z");assert.equal(receipt.policyExpiresUtc,"2026-12-27T04:00:00.001Z");
 assert.throws(()=>validateConditionalCommissionReceipt(receipt,proof,reviewSha,migrationSha),/COMMISSION_READINESS_STALE/);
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
 ["skipped key custody",{jobMutation:j=>{requiredStep(j,5).conclusion="skipped";}}],["missing restricted check",{jobMutation:j=>{j.jobs[0].steps=j.jobs[0].steps.filter(s=>s.number!==7);}}],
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
test("T151 recorded masked readiness and canonical source names bind to exact commissioning steps 5/6/7",async()=>{
 const workflow=readFileSync(new URL("../.github/workflows/"+CONDITIONAL_OWNER_WORKFLOW,import.meta.url),"utf8").split("  verify-conditional-post-commission:\n")[1].split("  publish-one-conditional-post:\n")[0];
 const declarations=[...workflow.matchAll(/^      - (?:name|uses|run): (.+)$/gm)].map(x=>x[1]);
 assert.deepEqual(declarations.slice(3,6),["Verify existing PRE lane key custody","Verify existing independent POST outcome key custody","Verify V0115 V0116 and restricted storage readiness"]);
 assert.deepEqual(CONDITIONAL_COMMISSION_STEPS,declarations.slice(3,6));
 for(const name of ["Verify V0***5 V0***6 and restricted storage readiness","Verify V0115 V0116 and restricted storage readiness"]){
  const d=temp();try{const f=fixture(d,{jobMutation:j=>{requiredStep(j,7).name=name;}});const r=await f.run();
   assert.equal(r.status,"CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO");assert.equal(f.state.writes.length,2);
  }finally{rmSync(d,{recursive:true,force:true});}
 }
});
for(const [name,mutate] of [
 ["shorter mask",j=>{requiredStep(j,7).name="Verify V0**5 V0***6 and restricted storage readiness";}],
 ["longer mask",j=>{requiredStep(j,7).name="Verify V0****5 V0***6 and restricted storage readiness";}],
 ["different migration suffix",j=>{requiredStep(j,7).name="Verify V0***5 V0***7 and restricted storage readiness";}],
 ["unobserved mixed mask",j=>{requiredStep(j,7).name="Verify V0115 V0***6 and restricted storage readiness";}],
 ["trailing text",j=>{requiredStep(j,7).name+=" bypass";}],
 ["wrong recorded step number",j=>{requiredStep(j,7).number=9;}],
 ["wrong canonical step number",j=>{requiredStep(j,7).name="Verify V0115 V0116 and restricted storage readiness";requiredStep(j,7).number=9;}],
 ["wrong PRE step number",j=>{requiredStep(j,5).number=9;}],
 ["skipped POST custody",j=>{requiredStep(j,6).conclusion="skipped";}],
 ["duplicate masked and canonical readiness",j=>{j.jobs[0].steps.push({...requiredStep(j,7),number:9,name:"Verify V0115 V0116 and restricted storage readiness"});}],
 ["late required step",j=>{requiredStep(j,7).completed_at=iso(Date.parse(j.jobs[0].completed_at)+1);}]
])test("T151 "+name+" cannot substitute for the recorded protected step",async()=>{
 const d=temp();try{const f=fixture(d,{jobMutation:mutate});await assert.rejects(f.run(),/ACTUAL_REQUIRED_STEP/);assert.equal(f.state.writes.length,0);
 }finally{rmSync(d,{recursive:true,force:true});}
});
test("T151 masked commissioning alias cannot satisfy another workflow or job",async()=>{
 for(const [workflow,job] of [[CONDITIONAL_OWNER_WORKFLOW,"publish-one-conditional-post"],["phase5-one-signed-future-post-v0083-main-manual.yml","verify-conditional-post-commission"]]){
  const d=temp();try{
   const f=fixture(d,{runMutation:r=>{r.path=".github/workflows/"+workflow;},jobMutation:j=>{j.jobs[0].name=job;j.jobs=[j.jobs[0]];j.total_count=1;}});
   const inputs={confirm:CONDITIONAL_COMMISSION_CONFIRM,expected_main_sha:HEAD};existingCommissionJournal(d);
   const scopeSha256=conditionalOwnerSha(JSON.stringify({head:HEAD,workflow,inputs}));
   for(const kind of ["intent","ack"]){const p=join(d,"conditional-post-commission-"+kind+".json"),x=JSON.parse(readFileSync(p));x.scopeSha256=scopeSha256;writeFileSync(p,JSON.stringify(x),{mode:0o600});}
   const c=createConditionalOwnerContext(HEAD,d,f.ports,{readOnly:true});
   await assert.rejects(runConditionalOwnerWorkflow(c,{key:"conditional-post-commission",inputs,workflow,job,steps:["Verify V0115 V0116 and restricted storage readiness"],
    artifactName:"conditional-post-commission",artifactFile:"conditional-post-commission.json",allowDispatch:false,waitForCompletion:false,expectedRunId:RUN,validateReceipt:()=>{assert.fail("no artifact admission");}}),/ACTUAL_REQUIRED_STEP/);
   assert.equal(f.state.posts.length,0);assert.equal(f.state.writes.length,0);
  }finally{rmSync(d,{recursive:true,force:true});}
 }
});
for(const [state,values] of [
 ["ABSENT",{}],["INACTIVE",{[CONDITIONAL_APPROVAL_VARIABLE]:"0"}],
 ["COMMITMENT_ONLY",{[CONDITIONAL_COMMITMENT_VARIABLE]:POLICY}],
 ["COMMITMENT_ONLY",{[CONDITIONAL_COMMITMENT_VARIABLE]:POLICY,[CONDITIONAL_APPROVAL_VARIABLE]:"0"}],
 ["ACTIVE_PUBLIC_PINS",{[CONDITIONAL_COMMITMENT_VARIABLE]:POLICY,[CONDITIONAL_APPROVAL_VARIABLE]:"1"}]
])test("T151 historical reconciliation reports "+state+" without any local or remote mutation",async()=>{
 const d=temp();try{existingCommissionJournal(d);const f=fixture(d);Object.assign(f.repo,values);const before=directorySnapshot(d),r=await f.reconcile();
  assert.equal(r.status,"CONDITIONAL_POST_COMMISSION_EVIDENCE_RECONCILED_NO_GO");assert.equal(r.mode,"READ_ONLY_HISTORICAL_RECONCILIATION");assert.equal(r.readOnly,true);
  assert.equal(r.reviewedMainSha,HEAD);assert.equal(r.runId,RUN);assert.equal(r.protectedJobId,99001);assert.equal(r.artifactId,112233);assert.equal(r.historicalEvidenceVerified,true);
  assert.equal(r.currentActivationState,state);assert.equal(r.currentPublicActivationVerified,state==="ACTIVE_PUBLIC_PINS");assert.equal(r.currentPausedRuntimeVerified,true);
  assert.equal(r.actualReadinessObservedAtUtc,iso(NOW-86400000+1000));assert.equal(r.readinessFreshAtObservation,false);assert.equal(r.readinessReverified,false);
  assert.equal(r.currentPolicyIntervalState,"NOT_YET_EFFECTIVE");assert.equal(r.reviewSha256,conditionalOwnerSha(review));assert.equal(r.migrationSha256,conditionalOwnerSha(sql));
  for(const key of ["workflowDispatches","variableWrites","localFileWrites","providerCalls","databaseWrites","secretReads","secretWrites","signaturesIssued"])assert.equal(r[key],0,key);
  for(const key of ["paidParentEnabled","phase6PaidGo","scientificFamilyClosureGranted","physicalGateOutCertified"])assert.equal(r[key],false,key);
  assert.deepEqual(directorySnapshot(d),before);assert.ok(f.state.calls.every(a=>a[2]==="GET"));assert.equal(f.state.posts.length,0);assert.equal(f.state.writes.length,0);assert.deepEqual(f.state.sleeps,[]);
  if(state!=="ACTIVE_PUBLIC_PINS"){await assert.rejects(f.run(),/COMMISSION_READINESS_STALE/);assert.equal(f.state.posts.length,0);assert.equal(f.state.writes.length,0);assert.deepEqual(directorySnapshot(d),before);}
 }finally{rmSync(d,{recursive:true,force:true});}
});
test("T151 an expired policy can be historical evidence but never current readiness or paid GO",async()=>{
 const d=temp();try{existingCommissionJournal(d);const f=fixture(d,{receiptMutation:r=>{r.policyEffectiveUtc=iso(NOW-2*86400000);r.policyExpiresUtc=iso(NOW-43200000);}}),r=await f.reconcile();
  assert.equal(r.currentPolicyIntervalState,"EXPIRED");assert.equal(r.historicalEvidenceVerified,true);assert.equal(r.readinessReverified,false);assert.equal(r.phase6PaidGo,false);assert.equal(r.variableWrites,0);
 }finally{rmSync(d,{recursive:true,force:true});}
});
test("T151 readonly context rejects a mutation before the GH port and never creates a missing directory",async()=>{
 const d=temp();try{const missing=join(d,"absent");let calls=0;const ports={gh:async()=>{calls++;throw Error("unexpected request");},now:()=>NOW};
  await assert.rejects(reconcileConditionalPostCommissionEvidence(HEAD,missing,RUN,ports,{reviewBytes:review,sqlBytes:sql}),/PRIVATE_DIRECTORY/);assert.equal(existsSync(missing),false);assert.equal(calls,0);
  const c=createConditionalOwnerContext(HEAD,d,ports,{readOnly:true});await assert.rejects(c.gh(["api","--method","POST",ROOT+"/actions/variables"],"{}"),/READ_ONLY_MUTATION/);assert.equal(calls,0);assert.deepEqual(readdirSync(d),[]);
 }finally{rmSync(d,{recursive:true,force:true});}
});
for(const missing of ["intent","ack"])test("T151 missing original "+missing+" holds without replacement or dispatch",async()=>{
 const d=temp();try{existingCommissionJournal(d);rmSync(join(d,"conditional-post-commission-"+missing+".json"));const f=fixture(d),before=directorySnapshot(d);
  await assert.rejects(f.reconcile(),/RECONCILIATION_ORIGINAL_INTENT_AND_ACK_REQUIRED/);assert.deepEqual(directorySnapshot(d),before);assert.deepEqual(f.state.calls,[]);
 }finally{rmSync(d,{recursive:true,force:true});}
});
for(const [name,options,error] of [
 ["intent head",{intentMutation:x=>{x.headSha="c".repeat(40);}},/INTENT_SCOPE/],
 ["intent digest",{intentMutation:x=>{x.scopeSha256="c".repeat(64);}},/INTENT_SCOPE/],
 ["retry intent",{intentMutation:x=>{x.automaticRetry=true;}},/INTENT_SCOPE/],
 ["ACK head",{ackMutation:x=>{x.headSha="c".repeat(40);}},/ACK_SCOPE/],
 ["ACK digest",{ackMutation:x=>{x.scopeSha256="c".repeat(64);}},/ACK_SCOPE/],
 ["different acknowledged run",{ackMutation:x=>{x.runId++;}},/EXPECTED_RUN_ACK_REQUIRED/]
])test("T151 changed "+name+" cannot reconcile another scope",async()=>{
 const d=temp();try{existingCommissionJournal(d,options);const f=fixture(d),before=directorySnapshot(d);await assert.rejects(f.reconcile(),error);
  assert.deepEqual(directorySnapshot(d),before);assert.ok(f.state.calls.every(a=>a[2]==="GET"));assert.equal(f.state.posts.length,0);assert.equal(f.state.writes.length,0);
 }finally{rmSync(d,{recursive:true,force:true});}
});
for(const [name,options,error] of [
 ["wrong owner",{fault:"owner"},/OWNER_OR_MAIN/],["changed current main",{fault:"main"},/OWNER_OR_MAIN/],["enabled paid parent",{fault:"paidParent"},/PAUSED_RUNTIME_PINS/],
 ["protected shadow",{fault:"shadow"},/PROTECTED_ENVIRONMENT_SHADOW/],["changed reviewed blob",{fault:"blob"},/EXACT_REVIEWED_FILE_BLOB/],
 ["wrong receipt review",{receiptMutation:x=>{x.reviewSha256="c".repeat(64);}},/COMMISSION_RECEIPT_SCOPE/],
 ["wrong receipt migration",{receiptMutation:x=>{x.migrationSha256="c".repeat(64);}},/COMMISSION_RECEIPT_SCOPE/],
 ["wrong receipt run",{receiptMutation:x=>{x.runId=String(RUN+1);}},/COMMISSION_RECEIPT_SCOPE/],
 ["wrong run head",{runMutation:x=>{x.head_sha="c".repeat(40);}},/EXACT_RUN_IDENTITY/],
 ["rerun",{runMutation:x=>{x.run_attempt=2;}},/EXACT_RUN_IDENTITY/],
 ["foreign triggering actor",{runMutation:x=>{x.triggering_actor.login="foreign";}},/EXACT_RUN_IDENTITY/],
 ["job from another attempt",{jobMutation:x=>{x.jobs[1].run_attempt=2;}},/ACTUAL_JOB_SET/],
 ["artifact from another head",{artifactMutation:x=>{x.artifacts[0].workflow_run.head_sha="c".repeat(40);}},/ACTUAL_ARTIFACT_IDENTITY/],
 ["expired artifact",{artifactMutation:x=>{x.artifacts[0].expired=true;}},/ACTUAL_ARTIFACT_IDENTITY/],
 ["receipt outside actual job",{receiptMutation:x=>{x.observedAtUtc=iso(NOW-86400000-1);}},/COMMISSION_READINESS_STALE/],
 ["slow artifact census",{fault:"slowArtifact"},/STALE_COMPLETED_PROOF/],
 ["paid parent enabled during artifact read",{fault:"unpausedAfterArtifact"},/PAUSED_RUNTIME_PINS/],
 ["pending workflow",{fault:"pending"},/RECONCILIATION_WORKFLOW_PENDING_NO_REPLAY/],
 ["failed workflow",{fault:"failed"},/RECONCILIATION_WORKFLOW_FAILED_NO_REPLAY/],
 ["unexpected public commitment",{fault:"unexpected"},/UNEXPECTED_PUBLIC_ACTIVATION/]
])test("T151 historical allowance preserves "+name+" rejection",async()=>{
 const d=temp();try{existingCommissionJournal(d);const f=fixture(d,options),before=directorySnapshot(d);await assert.rejects(f.reconcile(),error);
  assert.deepEqual(directorySnapshot(d),before);assert.ok(f.state.calls.every(a=>a[2]==="GET"));assert.equal(f.state.posts.length,0);assert.equal(f.state.writes.length,0);assert.deepEqual(f.state.sleeps,[]);
 }finally{rmSync(d,{recursive:true,force:true});}
});
test("T151 historical evidence cannot validate approval without its exact public commitment",async()=>{
 for(const values of [{[CONDITIONAL_APPROVAL_VARIABLE]:"1"},{[CONDITIONAL_APPROVAL_VARIABLE]:"true"},{[CONDITIONAL_APPROVAL_VARIABLE]:"0",[CONDITIONAL_COMMITMENT_VARIABLE]:"c".repeat(64)}]){
  const d=temp();try{existingCommissionJournal(d);const f=fixture(d);Object.assign(f.repo,values);const before=directorySnapshot(d);await assert.rejects(f.reconcile(),/UNEXPECTED_PUBLIC_ACTIVATION/);
   assert.deepEqual(directorySnapshot(d),before);assert.equal(f.state.posts.length,0);assert.equal(f.state.writes.length,0);
  }finally{rmSync(d,{recursive:true,force:true});}
 }
});
test("T151 reconciliation expected run is mandatory and exactly numeric",async()=>{
 const d=temp();try{existingCommissionJournal(d);const f=fixture(d);for(const runId of [String(RUN),null,0,-1,Number.MAX_SAFE_INTEGER+1])await assert.rejects(f.reconcile(runId),/RECONCILIATION_EXPECTED_RUN_ID/);
  await assert.rejects(reconcileConditionalPostCommissionEvidence(HEAD,d,undefined,f.ports,{reviewBytes:review,sqlBytes:sql}),/RECONCILIATION_EXPECTED_RUN_ID/);
  await assert.rejects(f.reconcile(RUN+1),/EXPECTED_RUN_ACK_REQUIRED/);assert.equal(f.state.posts.length,0);assert.equal(f.state.writes.length,0);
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
