import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {deflateRawSync} from "node:zlib";
import {existsSync,mkdtempSync,mkdirSync,readFileSync,readdirSync,realpathSync,rmSync,statSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {CONDITIONAL_OWNER_REPO,CONDITIONAL_OWNER_WORKFLOW,CONDITIONAL_COMMISSION_CONFIRM,CONDITIONAL_COMMISSION_STEPS,
 CONDITIONAL_REVIEW_PATH,CONDITIONAL_MIGRATION_PATH,CONDITIONAL_COMMITMENT_VARIABLE,CONDITIONAL_APPROVAL_VARIABLE,
 conditionalOwnerSha,conditionalOwnerGh,conditionalOwnerGithubEnv,readConditionalOwnerArtifactZip,runConditionalPostCommissionOwner,
 verifyActiveConditionalPostPolicy,createConditionalOwnerContext,runConditionalOwnerWorkflow,reconcileConditionalPostCommissionEvidence,validateConditionalCommissionReceipt,conditionalOwnerDurableWrite,conditionalOwnerReadJson,
 CONDITIONAL_FRESH_COMMISSION_PREDECESSOR,runFreshConditionalPostCommissionOwner}
 from "../scripts/v39_phase5b_conditional_post_commission_owner.mjs";
const HEAD="a".repeat(40),POLICY="b".repeat(64),ROOT="repos/"+CONDITIONAL_OWNER_REPO,RUN=883311,NOW=Date.parse("2026-11-28T23:00:00.000Z");
const review=Buffer.from(JSON.stringify({schema:"fixture-review",scope:"prospective-existing-roles".repeat(6)}));
const sql=Buffer.from("BEGIN;\n-- existing exact conditional bundle shape\n".repeat(4)+"COMMIT;\n");
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
const iso=n=>new Date(n).toISOString(),temp=()=>realpathSync(mkdtempSync(join(tmpdir(),"p5b-post-commission-test-")));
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
function existingCommissionJournal(dir,{created=NOW-86400000,intentMutation,ackMutation,head=HEAD,runId=RUN}={}){
 const HEAD=head,RUN=runId;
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
function fixture(dir,{fault="",receiptMutation,runMutation,jobMutation,artifactMutation,historyCount=137,fixtureHead=HEAD,fixtureRun=RUN,fixtureJobId=99001,fixtureArtifactId=112233}={}){
 const HEAD=fixtureHead,RUN=fixtureRun;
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
 const jobs=()=>{const j={total_count:3,jobs:[{id:fixtureJobId,run_id:RUN,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"success",name:"verify-conditional-post-commission",
  started_at:iso(created),completed_at:iso(created+2000),steps:RECORDED_COMMISSION_STEPS.map(([number,name])=>({name,number,status:"completed",conclusion:"success",started_at:iso(created),completed_at:iso(created+1000)}))},
  {id:fixtureJobId+1,run_id:RUN,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"skipped",name:"publish-one-conditional-post",steps:[]},
  {id:fixtureJobId+2,run_id:RUN,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"skipped",name:"conditional-post-offline-contract",steps:[]}]};jobMutation?.(j);return j;};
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
   const x={total_count:1,artifacts:[{id:fixtureArtifactId,name:"conditional-post-commission",expired:false,size_in_bytes:1024,created_at:iso(created+2000),expires_at:iso(created+3*86400000),workflow_run:{id:RUN,head_sha:HEAD,head_branch:"main"}}]};artifactMutation?.(x);return x;
  }
  if(p.endsWith("/zip")){state.afterArtifact=true;if(fault==="slowArtifact")state.now+=60001;if(fault==="staleArtifact")state.now+=900001;
   if(fault==="unpausedAfterArtifact")repo.P6_PRIVATE_POST_PARENT_ENABLED="true";
   return fixtureZip(receipt(),fault==="wrongFilename"?"../conditional-post-commission.json":"conditional-post-commission.json",true);}
  throw Error("unexpected fixture endpoint "+p);
 };
 const ports={gh,now:()=>{
  const key=["slowFirstVariable","readinessExpiryAtIntent"].includes(fault)?CONDITIONAL_COMMITMENT_VARIABLE:fault==="slowSecondVariable"?CONDITIONAL_APPROVAL_VARIABLE:null;
  if(key&&!state.delayed&&existsSync(join(dir,"activate-"+key+"-intent.json"))){state.delayed=true;state.now+=fault==="readinessExpiryAtIntent"?2:40000;}return state.now;
 },sleep:async ms=>{assert.equal(ms,5000);state.sleeps.push(ms);state.now+=ms;}};
 return {state,repo,env,ports,run:()=>runConditionalPostCommissionOwner(HEAD,dir,ports,{reviewBytes:review,sqlBytes:sql}),
  reconcile:(expectedRunId=RUN)=>reconcileConditionalPostCommissionEvidence(HEAD,dir,expectedRunId,ports,{reviewBytes:review,sqlBytes:sql})};
}
async function freshFixture(options={}){
 const root=temp(),predecessorDirectory=join(root,"commission"),anchor=CONDITIONAL_FRESH_COMMISSION_PREDECESSOR;
 mkdirSync(predecessorDirectory,{mode:0o700});existingCommissionJournal(predecessorDirectory,{head:anchor.head,runId:anchor.runId,created:NOW-7200000});
 const successorDirectory=join(root,"commission-fresh-46193071338"),successorRun=46193071999,control={},calls=[];
 const predecessor=fixture(predecessorDirectory,{fixtureHead:anchor.head,fixtureRun:anchor.runId,fixtureJobId:anchor.protectedJobId,fixtureArtifactId:anchor.artifactId,
  runMutation:x=>control.run?.(x),jobMutation:x=>control.job?.(x),receiptMutation:x=>control.receipt?.(x),artifactMutation:x=>control.artifact?.(x)});
 const successor=fixture(successorDirectory,{...options,fixtureHead:anchor.head,fixtureRun:successorRun});
 const gh=async(args,input)=>{
  calls.push(args);const path=args[3];
  if(path.includes("/actions/runs/"+anchor.runId)||path===ROOT+"/actions/artifacts/"+anchor.artifactId+"/zip")return predecessor.ports.gh(args,input);
  if(path.includes("/workflows/"+CONDITIONAL_OWNER_WORKFLOW+"/runs?"))return {total_count:1,workflow_runs:[{id:anchor.runId,head_sha:anchor.head,head_branch:"main",path:".github/workflows/"+CONDITIONAL_OWNER_WORKFLOW,status:"completed"}]};
  return successor.ports.gh(args,input);
 };
 const ports={...successor.ports,gh},files={reviewBytes:review,sqlBytes:sql};
 const historicalCommission=await reconcileConditionalPostCommissionEvidence(anchor.head,predecessorDirectory,anchor.runId,ports,files),at=iso(successor.state.now);
 const pausedKeys=["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"],legacy=["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED"];
 const pausedAuditReceipt={schema:"v39.phase5b.paused-production-audit-owner.v1",status:"PAUSED_PRODUCTION_AUDIT_COMPLETE_NO_GO",mode:"AUDIT_PAUSED_986_NO_PAID_NO_ACTIVATION",
  actualMainSha:anchor.head,relayMainSha:anchor.relayMainSha,startedAtUtc:iso(NOW),observedAtUtc:at,paidPauseVerified:true,protectedRetentionAndRuntimePinsVerified:true,
  historicalCommission,currentScientificReadinessCertified:false,priorReceiptDirectoryReadOnly:true,phase6PaidGo:false,automaticRetry:false,automaticResume:false,
  physicalGateOutCertified:false,scientificFamiliesClosed:[],alreadyCompletedReleaseOperationsRepeated:0,migrationsAttempted:0,githubDispatches:0,cancelledRuns:0,
  providerCalls:0,databaseReads:0,databaseWrites:0,conditionalActivationWrites:0,priorReceiptsDeleted:0,paidWindowWaits:0,
  actualRouteFlags:{protectedEnvironment:"phase6-protected-runtime",repository:Object.fromEntries([...pausedKeys.map(k=>[k,"false"]),...legacy.map(k=>[k,null])]),
   protectedOverrides:Object.fromEntries([...pausedKeys,...legacy].map(k=>[k,null]))},
  activeSnapshot:{drainState:"QUIESCENT",active:[],observedAtUtc:at,snapshotOnly:true}};
 const scope={head:anchor.head,predecessorDirectory,pausedAuditReceipt};calls.length=0;
 return {root,scope,ports,files,control,calls,predecessor,successor,successorDirectory,successorRun,
  run:()=>runFreshConditionalPostCommissionOwner(scope,ports,files),close:()=>rmSync(root,{recursive:true,force:true})};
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
test("T153 one fresh successor verifies new readiness and activates exact original pins while preserving the stale predecessor",async()=>{
 const f=await freshFixture();try{const before=directorySnapshot(f.scope.predecessorDirectory),old=f.scope.pausedAuditReceipt.historicalCommission,r=await f.run();
  assert.equal(old.readinessFreshAtObservation,false);assert.equal(old.currentActivationState,"ABSENT");
  assert.equal(r.status,"CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO");assert.equal(r.commissioningMode,"FRESH_SUCCESSOR_FROM_VERIFIED_PAUSED_PREDECESSOR");
  assert.equal(r.runId,f.successorRun);assert.equal(r.predecessorRunId,46193071338);assert.equal(r.predecessorEvidenceVerified,true);assert.equal(r.maximumReadinessDispatches,1);
  assert.equal(r.workflowDispatches,1);assert.equal(r.variableWrites,2);assert.equal(r.readinessReverified,true);assert.equal(r.originalPolicyIntervalPreserved,true);
  assert.ok(Date.parse(r.actualReadinessObservedAtUtc)>Date.parse(old.actualReadinessObservedAtUtc));
  assert.equal(r.policyCommitmentSha256,old.policyCommitmentSha256);assert.equal(r.policyEffectiveUtc,old.policyEffectiveUtc);assert.equal(r.policyExpiresUtc,old.policyExpiresUtc);
  assert.equal(r.predecessorJournalWrites,0);assert.equal(r.phase6PaidGo,false);assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0);assert.equal(r.scientificFamilyClosureGranted,false);
  assert.deepEqual(directorySnapshot(f.scope.predecessorDirectory),before);
  const journal=JSON.parse(readFileSync(join(f.successorDirectory,"fresh-commission-successor-scope.json")));
  assert.equal(journal.predecessorRunId,46193071338);assert.equal(journal.predecessorProtectedJobId,141128062406);assert.equal(journal.predecessorArtifactId,15281989680);
  assert.equal(journal.pausedAuditReceiptSha256,conditionalOwnerSha(JSON.stringify(f.scope.pausedAuditReceipt)));assert.equal(journal.maximumWorkflowDispatches,1);assert.equal(journal.maximumPublicVariableWrites,2);
  assert.equal(journal.predecessorIntentSha256,conditionalOwnerSha(readFileSync(join(f.scope.predecessorDirectory,"conditional-post-commission-intent.json"))));
  assert.equal(journal.predecessorAckSha256,conditionalOwnerSha(readFileSync(join(f.scope.predecessorDirectory,"conditional-post-commission-ack.json"))));
  assert.deepEqual(f.successor.state.writes.map(x=>x.name),[CONDITIONAL_COMMITMENT_VARIABLE,CONDITIONAL_APPROVAL_VARIABLE]);
  for(const key of ["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"])assert.equal(f.successor.repo[key],"false");
  assert.ok(f.calls.filter(a=>a[2]!=="GET").every(a=>a[3]===ROOT+"/actions/workflows/"+CONDITIONAL_OWNER_WORKFLOW+"/dispatches"||a[3]===ROOT+"/actions/variables"));
 }finally{f.close();}
});
test("T153 a completed successor restarts next day read-only without refreshing, replaying or claiming dated readiness is fresh",async()=>{
 const f=await freshFixture();try{const first=await f.run(),old=directorySnapshot(f.scope.predecessorDirectory),fresh=directorySnapshot(f.successorDirectory);f.successor.state.now+=86400000;
  const again=await f.run();assert.equal(again.status,first.status);assert.equal(again.runId,first.runId);assert.equal(again.workflowDispatches,0);assert.equal(again.variableWrites,0);
  assert.equal(again.alreadyActivatedReadOnly,true);assert.equal(again.readinessReverified,false);assert.equal(again.actualReadinessObservedAtUtc,first.actualReadinessObservedAtUtc);
  assert.deepEqual(directorySnapshot(f.scope.predecessorDirectory),old);assert.deepEqual(directorySnapshot(f.successorDirectory),fresh);
  assert.equal(f.successor.state.posts.length,1);assert.equal(f.successor.state.writes.length,2);
 }finally{f.close();}
});
for(const fault of ["lostDispatch","emptyDispatch","failed"])test("T153 successor "+fault+" preserves its only dispatch identity and never repeats it",async()=>{
 const f=await freshFixture({fault});try{const first=await f.run(),before=directorySnapshot(f.successorDirectory),again=await f.run();
  assert.equal(first.status,fault==="failed"?"WORKFLOW_FAILED_NO_REPLAY":"WORKFLOW_ACK_UNKNOWN_NO_REPLAY");assert.equal(again.status,first.status);
  assert.equal(first.originalPolicyIntervalPreserved,false);assert.equal(again.workflowDispatches,0);assert.equal(f.successor.state.posts.length,1);assert.equal(f.successor.state.writes.length,0);
  assert.deepEqual(directorySnapshot(f.successorDirectory),before);
 }finally{f.close();}
});
test("T153 unknown public-variable ACK is never retried, while independent accepted-value readback permits only the next ordered write",async()=>{
 const f=await freshFixture({fault:"lostVariable"});try{
  assert.equal((await f.run()).status,"VARIABLE_ACK_UNKNOWN_NO_REPLAY");assert.equal(f.successor.state.writes.length,1);
  assert.equal((await f.run()).status,"VARIABLE_ACK_UNKNOWN_NO_REPLAY");assert.equal(f.successor.state.writes.length,2);
  assert.equal((await f.run()).status,"CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO");
  assert.equal(f.successor.state.posts.length,1);assert.equal(f.successor.state.writes.length,2);
 }finally{f.close();}
 const g=await freshFixture({fault:"lostVariableAbsent"});try{
  assert.equal((await g.run()).status,"VARIABLE_ACK_UNKNOWN_NO_REPLAY");await assert.rejects(g.run(),/VARIABLE_ACK_UNKNOWN_NO_REPLAY/);
  assert.equal(g.successor.state.posts.length,1);assert.equal(g.successor.state.writes.length,1);
 }finally{g.close();}
});
test("T153 a stale partial successor cannot activate approval or create a replacement readiness run",async()=>{
 const f=await freshFixture({fault:"lostVariable"});try{await f.run();f.successor.state.now+=900001;
  await assert.rejects(f.run(),/COMMISSION_READINESS_STALE/);assert.equal(f.successor.state.posts.length,1);assert.equal(f.successor.state.writes.length,1);
  assert.equal(f.successor.repo[CONDITIONAL_APPROVAL_VARIABLE],undefined);
 }finally{f.close();}
});
for(const [name,mutation] of [
 ["policy commitment",r=>{r.policyCommitmentSha256="c".repeat(64);}],
 ["original effective time",r=>{r.policyEffectiveUtc=iso(NOW+86400001);}],
 ["original expiry",r=>{r.policyExpiresUtc=iso(NOW+32*86400000);}]
])test("T153 fresh readiness cannot change the predecessor's "+name,async()=>{
 const f=await freshFixture({receiptMutation:mutation});try{await assert.rejects(f.run(),/FRESH_SUCCESSOR_RECEIPT_SCOPE/);assert.equal(f.successor.state.posts.length,1);assert.equal(f.successor.state.writes.length,0);
  await assert.rejects(f.run(),/FRESH_SUCCESSOR_RECEIPT_SCOPE/);assert.equal(f.successor.state.posts.length,1);
 }finally{f.close();}
});
test("T153 the fresh observation itself must remain within the unchanged readiness age limit",async()=>{
 const f=await freshFixture({fault:"staleArtifact"});try{await assert.rejects(f.run(),/COMMISSION_READINESS_STALE/);assert.equal(f.successor.state.posts.length,1);assert.equal(f.successor.state.writes.length,0);
 }finally{f.close();}
});
test("T153 readiness expiring during durable variable-intent creation holds before the public write",async()=>{
 let ready=false;const f=await freshFixture({fault:"readinessExpiryAtIntent",jobMutation:j=>{if(!ready)requiredStep(j,7).conclusion="skipped";}});
 try{await assert.rejects(f.run(),/ACTUAL_REQUIRED_STEP/);ready=true;
  const intent=JSON.parse(readFileSync(join(f.successorDirectory,"conditional-post-commission-intent.json")));
  f.successor.state.now=Date.parse(intent.createdAtUtc)+1000+899999;
  await assert.rejects(f.run(),/COMMISSION_READINESS_STALE_INTENT_PRESERVED/);
  assert.equal(f.successor.state.posts.length,1);assert.equal(f.successor.state.writes.length,0);
  assert.equal(existsSync(join(f.successorDirectory,"activate-"+CONDITIONAL_COMMITMENT_VARIABLE+"-intent.json")),true);
 }finally{f.close();}
});
for(const [name,change,error] of [
 ["missing original ACK",f=>rmSync(join(f.scope.predecessorDirectory,"conditional-post-commission-ack.json")),/RECONCILIATION_ORIGINAL_INTENT_AND_ACK_REQUIRED/],
 ["wrong original ACK",f=>{const p=join(f.scope.predecessorDirectory,"conditional-post-commission-ack.json"),a=JSON.parse(readFileSync(p));a.runId++;writeFileSync(p,JSON.stringify(a));},/EXPECTED_RUN_ACK_REQUIRED/],
 ["failed original run",f=>{f.control.run=x=>{x.conclusion="failure";};},/RECONCILIATION_WORKFLOW_FAILED_NO_REPLAY/],
 ["different predecessor job",f=>{f.scope.pausedAuditReceipt.historicalCommission.protectedJobId++;},/FRESH_PREDECESSOR_EVIDENCE_CHANGED/],
 ["changed original policy artifact",f=>{f.control.receipt=x=>{x.policyCommitmentSha256="c".repeat(64);};},/FRESH_PREDECESSOR_EVIDENCE_CHANGED/],
 ["old activation intent",f=>writeFileSync(join(f.scope.predecessorDirectory,"activate-"+CONDITIONAL_COMMITMENT_VARIABLE+"-intent.json"),"{}",{mode:0o600}),/FRESH_PREDECESSOR_ACTIVATION_INTENT_NO_REPLAY/]
])test("T153 "+name+" cannot authorize a fresh dispatch",async()=>{
 const f=await freshFixture();try{change(f);const before=directorySnapshot(f.scope.predecessorDirectory);await assert.rejects(f.run(),error);
  assert.equal(f.successor.state.posts.length,0);assert.equal(f.successor.state.writes.length,0);assert.equal(existsSync(f.successorDirectory),false);assert.deepEqual(directorySnapshot(f.scope.predecessorDirectory),before);
 }finally{f.close();}
});
for(const [name,change,error] of [
 ["wrong main",a=>{a.actualMainSha="c".repeat(40);},/FRESH_PAUSED_AUDIT_SCOPE/],
 ["wrong relay",a=>{a.relayMainSha="c".repeat(40);},/FRESH_PAUSED_AUDIT_SCOPE/],
 ["enabled repository SOURCE",a=>{a.actualRouteFlags.repository.P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED="true";},/FRESH_PAUSED_AUDIT_SCOPE/],
 ["enabled protected preparation",a=>{a.actualRouteFlags.protectedOverrides.P6_NONPAID_SOURCE_SCHEDULE_ENABLED="true";},/FRESH_PAUSED_AUDIT_SCOPE/],
 ["active prior children",a=>{a.activeSnapshot.active=[{id:123}];},/FRESH_PAUSED_AUDIT_SCOPE/],
 ["unverified historical commissioning",a=>{a.historicalCommission.historicalEvidenceVerified=false;},/FRESH_PAUSED_AUDIT_SCOPE/],
 ["previously active pins",a=>{a.historicalCommission.currentActivationState="ACTIVE_PUBLIC_PINS";a.historicalCommission.currentPublicActivationVerified=true;},/FRESH_PAUSED_AUDIT_SCOPE/],
 ["future audit clock",a=>{a.observedAtUtc=iso(NOW+86400000);},/FRESH_PAUSED_AUDIT_CLOCK/]
])test("T153 paused audit with "+name+" cannot be fresh-commission provenance",async()=>{
 const f=await freshFixture();try{change(f.scope.pausedAuditReceipt);await assert.rejects(f.run(),error);assert.equal(f.successor.state.posts.length,0);assert.equal(existsSync(f.successorDirectory),false);
 }finally{f.close();}
});
test("T153 the prior pause receipt cannot replace the live pause guard before dispatch or activation",async()=>{
 const f=await freshFixture();try{f.successor.repo.P6_PRIVATE_POST_PARENT_ENABLED="true";await assert.rejects(f.run(),/PAUSED_RUNTIME_PINS/);assert.equal(f.successor.state.posts.length,0);assert.equal(existsSync(f.successorDirectory),false);
 }finally{f.close();}
 const g=await freshFixture({fault:"unpausedAfterArtifact"});try{await assert.rejects(g.run(),/PAUSED_RUNTIME_PINS/);assert.equal(g.successor.state.posts.length,1);assert.equal(g.successor.state.writes.length,0);
 }finally{g.close();}
});
test("T153 a different successor directory cannot bypass an existing unknown dispatch ACK",async()=>{
 const f=await freshFixture({fault:"lostDispatch"});try{await f.run();f.scope.successorDirectory=join(f.root,"try-again");await assert.rejects(f.run(),/FRESH_SUCCESSOR_DIRECTORY/);
  assert.equal(existsSync(f.scope.successorDirectory),false);assert.equal(f.successor.state.posts.length,1);assert.equal(f.successor.state.writes.length,0);
 }finally{f.close();}
});
test("T153 existing unbound successor files cannot be adopted to manufacture a new scope",async()=>{
 const f=await freshFixture();try{mkdirSync(f.successorDirectory,{mode:0o700});writeFileSync(join(f.successorDirectory,"conditional-post-commission-intent.json"),"{}",{mode:0o600});
  const before=directorySnapshot(f.successorDirectory);await assert.rejects(f.run(),/FRESH_SUCCESSOR_UNBOUND_NO_REPLAY/);assert.deepEqual(directorySnapshot(f.successorDirectory),before);assert.equal(f.successor.state.posts.length,0);
 }finally{f.close();}
});
test("T153 the successor scope cannot change its original paused-audit binding after an unknown ACK",async()=>{
 const f=await freshFixture({fault:"lostDispatch"});try{await f.run();const before=directorySnapshot(f.successorDirectory);f.scope.pausedAuditReceipt.changedAfterDispatch=true;
  await assert.rejects(f.run(),/FRESH_SUCCESSOR_SCOPE_CHANGED/);assert.deepEqual(directorySnapshot(f.successorDirectory),before);assert.equal(f.successor.state.posts.length,1);
 }finally{f.close();}
});
test("T153 current public pins need this successor's own activation custody, including on a completed restart",async()=>{
 const f=await freshFixture();try{await f.run();rmSync(join(f.successorDirectory,"activate-"+CONDITIONAL_APPROVAL_VARIABLE+"-intent.json"));f.successor.state.now+=86400000;
  await assert.rejects(f.run(),/FRESH_ACTIVATION_CUSTODY/);assert.equal(f.successor.state.posts.length,1);assert.equal(f.successor.state.writes.length,2);
 }finally{f.close();}
 const g=await freshFixture();try{g.successor.repo[CONDITIONAL_COMMITMENT_VARIABLE]=POLICY;g.successor.repo[CONDITIONAL_APPROVAL_VARIABLE]="1";
  await assert.rejects(g.run(),/FRESH_PREDECESSOR_NOT_UNACTIVATED/);assert.equal(g.successor.state.posts.length,0);assert.equal(existsSync(g.successorDirectory),false);
 }finally{g.close();}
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

for(const fault of ["", "shadow", "paidParent", "wrongFilename", "failed"])
 test("active policy observation without owner journals "+(fault||"verifies existing evidence"),async()=>{
 const dir=temp();try{
  const f=fixture(dir,{fault});f.repo[CONDITIONAL_APPROVAL_VARIABLE]="1";f.repo[CONDITIONAL_COMMITMENT_VARIABLE]=POLICY;f.state.now=NOW+2*86400000;
  const before=directorySnapshot(dir);
  const run=()=>verifyActiveConditionalPostPolicy(HEAD,dir,RUN,f.ports,{reviewBytes:review,sqlBytes:sql});
  if(fault)await assert.rejects(run(),/HOLD_/);
  else {const result=await run();assert.equal(result.status,"ACTIVE_CONDITIONAL_POLICY_VERIFIED_READONLY_NO_PAID_GO");assert.equal(result.readinessReverified,false);assert.equal(result.workflowDispatches,0);assert.equal(result.phase6PaidGo,false);}
  assert.deepEqual(directorySnapshot(dir),before);assert(f.state.calls.every(args=>args[2]==="GET"));
 }finally{rmSync(dir,{recursive:true,force:true});}
 });

for(const fault of ["","wrong parent","changed policy bytes","wrong run","public commitment drift"])
 test("T168 fenced historical active policy "+(fault||"retains original receipt under new exact paused main"),async()=>{
 const dir=temp();try{
  const old="b7ca27f81d85525a0f473b25859748b5b68ab854",current="c".repeat(40),candidate="d".repeat(40),tree="e".repeat(40),runId=46200740736;
  const f=fixture(dir,{fixtureHead:old,fixtureRun:runId});
  f.repo.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA=current;f.repo[CONDITIONAL_APPROVAL_VARIABLE]="1";f.repo[CONDITIONAL_COMMITMENT_VARIABLE]=fault==="public commitment drift"?"f".repeat(64):POLICY;f.state.now=NOW+2*86400000;
  const gh=async(args,input)=>{
   const p=args[3];assert.equal(args[2],"GET");assert.equal(input,undefined);
   if(p.endsWith("/git/ref/heads/main"))return {object:{sha:current}};
   if(p===ROOT+"/pulls/987")return {number:987,merged:true,state:"closed",head:{sha:candidate,repo:{full_name:CONDITIONAL_OWNER_REPO}},base:{ref:"main",repo:{full_name:CONDITIONAL_OWNER_REPO}},merge_commit_sha:current};
   if(p===ROOT+"/git/commits/"+current)return {sha:current,tree:{sha:tree},parents:[{sha:fault==="wrong parent"?"f".repeat(40):old},{sha:candidate}]};
   if(p===ROOT+"/git/commits/"+candidate)return {sha:candidate,tree:{sha:tree}};
   if(fault==="changed policy bytes"&&p.includes("/contents/")&&p.endsWith("ref="+old))return {sha:"f".repeat(40)};
   return f.ports.gh(args,input);
  };
  const before=directorySnapshot(dir),run=()=>verifyActiveConditionalPostPolicy(current,dir,fault==="wrong run"?runId+1:runId,{...f.ports,gh},{reviewBytes:review,sqlBytes:sql},candidate);
  if(fault)await assert.rejects(run(),/HOLD_/);else{const out=await run();assert.equal(out.reviewedMainSha,current);assert.equal(out.historicalMainSha,old);assert.equal(out.reviewedReleaseHeadSha,candidate);assert.equal(out.runId,runId);assert.equal(out.phase6PaidGo,false);assert.equal(out.workflowDispatches,0);}
  assert.deepEqual(directorySnapshot(dir),before);assert.equal(f.state.posts.length,0);assert.equal(f.state.writes.length,0);
 }finally{rmSync(dir,{recursive:true,force:true});}
 });

for(const fault of ["","wrong worker merge","unrelated worker change","wrong merge base","wrong successor merge parent","wrong successor tree","changed offline workflow","unrelated workflow","missing offline workflow","package drift"])
 test("T172 fenced active policy accepts current owner main with exact earlier worker pin "+(fault||"and no worker-source drift"),async()=>{
 const dir=temp();try{
  const historical="b7ca27f81d85525a0f473b25859748b5b68ab854",worker="c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027",
   release="f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86",current="c".repeat(40),tree="e".repeat(40),runId=46200740736;
  const f=fixture(dir,{fixtureHead:historical,fixtureRun:runId});
  f.repo.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA=current;f.repo[CONDITIONAL_APPROVAL_VARIABLE]="1";f.repo[CONDITIONAL_COMMITMENT_VARIABLE]=POLICY;f.state.now=NOW+2*86400000;
  const gh=async(args,input)=>{
   const p=args[3];assert.equal(args[2],"GET");assert.equal(input,undefined);
   if(p.endsWith("/git/ref/heads/main"))return {object:{sha:current}};
   if(p===ROOT+"/pulls/987")return {number:987,merged:true,state:"closed",head:{sha:release,repo:{full_name:CONDITIONAL_OWNER_REPO}},base:{ref:"main",repo:{full_name:CONDITIONAL_OWNER_REPO}},merge_commit_sha:fault==="wrong worker merge"?current:worker};
   if(p===ROOT+"/git/commits/"+worker)return {sha:worker,tree:{sha:tree},parents:[{sha:historical},{sha:release}]};
   if(p===ROOT+"/git/commits/"+release)return {sha:release,tree:{sha:tree}};
   const successorHead="a".repeat(40),successorBase="3fa7ace6ceed8711edf2becb3f4506d1dad684e4",successorTree="b".repeat(40);
   if(p===ROOT+"/pulls/989")return {number:989,merged:true,state:"closed",head:{sha:successorHead,repo:{full_name:CONDITIONAL_OWNER_REPO}},base:{ref:"main",repo:{full_name:CONDITIONAL_OWNER_REPO}},merge_commit_sha:current};
   if(p===ROOT+"/git/commits/"+current)return {sha:current,tree:{sha:successorTree},parents:[{sha:fault==="wrong successor merge parent"?historical:successorBase},{sha:successorHead}]};
   if(p===ROOT+"/git/commits/"+successorHead)return {sha:successorHead,tree:{sha:fault==="wrong successor tree"?tree:successorTree}};
   if(p===ROOT+"/compare/"+worker+"..."+current){
    const files=[{filename:fault==="unrelated worker change"?"server/lib/unreviewed.ts":fault==="package drift"?"package.json":"scripts/v39_phase5b_production_completion_986_owner.mjs",status:"modified"},...Object.entries({".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml":"73452bd1e7ccb76e63e8ace8e8ec288eadc5fe91",".github/workflows/phase5-v0089-guard-owner-disposable-pg16.yml":"b22dda79fa877d1cdb2dd5b2f6239f5cfcfafcae"}).map(([filename,sha])=>({filename,sha,status:"modified"}))];
    if(fault==="changed offline workflow")files[1].sha="a".repeat(40);
    if(fault==="unrelated workflow")files.push({filename:".github/workflows/phase6-paid.yml",status:"modified"});
    if(fault==="missing offline workflow")files.pop();
    return {status:"ahead",merge_base_commit:{sha:fault==="wrong merge base"?historical:worker},files};
   }
   return f.ports.gh(args,input);
  };
  const before=directorySnapshot(dir),run=()=>verifyActiveConditionalPostPolicy(current,dir,runId,{...f.ports,gh},{reviewBytes:review,sqlBytes:sql},release,worker);
  if(fault)await assert.rejects(run(),/HOLD_/);else{const out=await run();assert.equal(out.reviewedMainSha,current);assert.equal(out.historicalMainSha,historical);assert.equal(out.historicalRuntimeMainSha,worker);assert.equal(out.reviewedReleaseHeadSha,release);assert.equal(out.runId,runId);assert.equal(out.phase6PaidGo,false);assert.equal(out.workflowDispatches,0);}
  assert.deepEqual(directorySnapshot(dir),before);assert.equal(f.state.posts.length,0);assert.equal(f.state.writes.length,0);
 }finally{rmSync(dir,{recursive:true,force:true});}
 });


test("S009 conditional publication/POST custody writer returns exact independently read-back private bytes and never overwrites a prior receipt",()=>{
 const d=temp();try{
  const path=join(d,"original-intent.json"),receipt={schema:"test-only",dispatchAttempted:true,automaticRetry:false};
  assert.deepEqual(conditionalOwnerDurableWrite(path,receipt),receipt);
  assert.equal(statSync(path).mode&0o777,0o600);
  assert.throws(()=>conditionalOwnerDurableWrite(path,{...receipt,dispatchAttempted:false}),/DURABILITY_UNVERIFIED_INTENT_PRESERVED_NO_REPLAY/);
  assert.deepEqual(JSON.parse(readFileSync(path,"utf8")),receipt);
 }finally{rmSync(d,{recursive:true,force:true});}
});


test("existing null conditional intent is not absent",()=>{
 const d=temp();try{
  const path=join(d,"original-intent.json");writeFileSync(path,"null",{mode:0o600,flag:"wx"});
  assert.throws(()=>conditionalOwnerReadJson(path),/PRIVATE_RECEIPT_JSON/);
 }finally{rmSync(d,{recursive:true,force:true});}
});