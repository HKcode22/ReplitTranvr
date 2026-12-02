import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {directAdmissionFailures,runDirectTick,directDisposition,readDirectReceipt,downloadDirectArchive,retryableDirectRouteHistory,retryableDirectObservationError,DIRECT_WF,DIRECT_TITLE,DIRECT_CONFIRM} from "../scripts/v39_phase6_direct_recovery_tick_v39.mjs";
import {readP6DirectReadonlySnapshot} from "../scripts/v39_phase6_direct_recovery_readonly_probe_v39.mjs";
import {P6_ROLLING_ROUTES,assessP6RollingRoute,readP6RollingGithubSnapshot} from "../server/lib/disruption/phase6RollingGithubController_v39.mjs";
const sha="a".repeat(40),hash="b".repeat(64),start=Date.parse("2030-01-02T00:00:00.000Z"),MIN=60000,H=60*MIN;
const iso=t=>new Date(t).toISOString(),digest=b=>createHash("sha256").update(b).digest("hex");
const root="https://api.github.com/repos/HKcode22/ReplitTranvr",old="phase6-rolling-controller-bounded-session.yml";
const flags=["P6_ROLLING_CONTROLLER_ENABLED","P6_ROLLING_DIRECT_RECOVERY_ENABLED","P6_ROLLING_DIRECT_RECOVERY_APPROVED","V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED","V39_P5_SEVEN_REST_BUDGET_SIGNED","V39_PHASE6_PROCESS_ARMED","V39_PHASE6_OWNER_APPROVED"];
function fixture(fault=""){
 let clock=start,seq=20000,posts=0,prev=null,archive=null,previousReceipt=null,completeBusy=false;const plans=new Map(),runs=[],events=[],calls=[];
 const pins=Array.from({length:31},(_,i)=>{
  const service=start+(i===0?25*H:(25+24*i)*H),templates=[];
  for(const [horizon,off] of [["T-24h",24*H],["T-6h",6*H],["T-90m",90*MIN]])for(let slot=0;slot<4;slot++)
   templates.push({queryKey:"d"+i+"."+horizon+"."+slot,runDayIndex:i+1,horizon,serviceWindowStartUtc:iso(service),
    serviceWindowEndUtc:iso(service+4*H),earliestPlannedCutoffUtc:iso(service-off),scheduledRequestUtc:iso(service-off-15*MIN)});
  const bytes=Buffer.from(JSON.stringify({schema:"v39.phase6.reviewed-future-day-source-plan.v1",runDayIndex:i+1,expectedServiceStartUtc:iso(service),templates}));
  plans.set("data-collection/phase5/planning/phase6-source-day-"+String(i+1).padStart(2,"0")+".json",bytes);return {runDayIndex:i+1,sha256:digest(bytes)};
 });
 const policy=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,
  approvedCodeSha:sha,manifestSha256:hash,calendarSha256:hash,releaseSha256:hash,rightsSha256:hash,dayPlanSha256s:pins,
  validFromUtc:iso(start-24*H),validUntilUtc:iso(start+40*24*H)}));
 const env={...Object.fromEntries(flags.map(k=>[k,"1"])),GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"12345",GITHUB_SHA:sha,
  V39_P5_APPROVED_CODE_SHA:sha,P6_ROLLING_REQUESTED_MAIN_SHA:sha,P6_ROLLING_SESSION_CONFIRM:DIRECT_CONFIRM,
  P6_ROLLING_DIRECT_RECOVERY_SINCE_UTC:iso(start-5*H),P5_CD_GH_PRE_STOP:"0",ADB_AUTO_COLLECT:"0",GITHUB_TOKEN:"synthetic-test-token-no-access",
  V39_P5_MANIFEST_SHA256:hash,V39_P5_CALENDAR_HASH:hash,V39_P5_RELEASE_SHA256:hash,V39_P5_RIGHTS_SHA256:hash,
  P6_NONPAID_DAILY_POLICY_BASE64:policy.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:digest(policy)};
 let self={id:12345,path:".github/workflows/"+DIRECT_WF,head_sha:sha,head_branch:"main",event:"workflow_dispatch",run_attempt:1,
  display_title:DIRECT_TITLE,status:"in_progress",conclusion:null,created_at:iso(start)};
 const response=(data,status=200)=>({ok:status===200,status,json:async()=>data});
 const wrap=xs=>response({total_count:xs.length,workflow_runs:xs});
 const options={now:()=>clock,sleep:async m=>{clock+=m;if((fault==="busy"&&clock>=start+MIN)||completeBusy)for(const r of runs){r.status="completed";r.conclusion="success";}},
  readPlan:p=>plans.get(p),emit:e=>events.push(e),readArchive:async()=>fault==="badArchive"?Buffer.from("tampered"):archive,fetcher:async(url,opt)=>{
   calls.push({url,method:opt.method});const u=new URL(url),p=u.pathname,st=u.searchParams.get("status"),ev=u.searchParams.get("event");
   if(p.endsWith("/git/ref/heads/main"))return response({object:{sha:fault==="drift"?"c".repeat(40):sha}});
   if(p.endsWith("/actions/runs/"+self.id))return response(self);
   const route=P6_ROLLING_ROUTES.find(r=>p.includes("/workflows/"+r.workflow+"/"));
   if(opt.method==="POST"){
    assert(route);posts++;assert.deepEqual(JSON.parse(opt.body).inputs,{...route.inputs,...(route.lane==="RETENTION_MONITOR"?{approved_main_sha:sha}:{})});
    if(fault==="unknown")return response({},503);
    const id=++seq;
    runs.push({id,path:".github/workflows/"+route.workflow,head_branch:"main",head_sha:sha,event:"workflow_dispatch",
     run_attempt:1,status:["busy","carry","badArchive","lostAck","failedInherited"].includes(fault)&&!completeBusy?"in_progress":"completed",conclusion:["busy","carry","badArchive","lostAck","failedInherited"].includes(fault)&&!completeBusy?null:fault==="childFailure"?"failure":"success",created_at:iso(clock)});
    return response({workflow_run_id:id,run_url:root+"/actions/runs/"+id,html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+id});
   }
   if(prev&&p.endsWith("/actions/runs/"+prev.id+"/artifacts")){
    return response({total_count:1,artifacts:[{id:777,name:"p6-direct-terminal-"+prev.id,expired:false,size_in_bytes:archive.length,digest:"sha256:"+digest(archive),workflow_run:{id:prev.id}}]});
   }
   if(prev&&p.endsWith("/actions/runs/"+prev.id+"/jobs")){
    const mk=(name,conclusion="success")=>({name,status:"completed",conclusion});
    const j={id:900,run_id:prev.id,head_sha:sha,run_attempt:1,status:"completed",conclusion:"success",name:"direct-protected-recovery-tick",steps:[
     mk("Execute one direct recovery wave and reconcile exact parent ACKs"),mk("Preserve direct terminal operational receipt"),
     mk("Direct outcome TERMINAL_PARENT_ACKS_RECONCILED",previousReceipt.pending.length?"skipped":"success"),
     mk("Direct outcome PREFLIGHT_HOLD_NO_POST","skipped"),mk("Direct outcome KNOWN_ACTIVE_PARENT_ACKS_CARRIED",previousReceipt.pending.length?"success":"skipped")]};
    return response({total_count:3,jobs:[j,...["offline-direct-recovery","direct-readonly-verify"].map((name,i)=>({...j,id:901+i,name,conclusion:"skipped",steps:[]}))]});
   }
   const m=/\/actions\/runs\/(\d+)(\/jobs)?$/.exec(p);
   if(m){
    const r=runs.find(x=>x.id===Number(m[1]));assert(r);
    if(!m[2])return response(r);
    const jobs=P6_ROLLING_ROUTES.find(x=>r.path.endsWith("/"+x.workflow)).jobs.map((j,i)=>({id:r.id*10+i+1,run_id:r.id,head_sha:sha,run_attempt:1,
     name:j.name,status:"completed",conclusion:"success",steps:j.step?[{name:j.step,status:"completed",conclusion:"success"}]:
      j.parentOutcome?["SAFE_PREFLIGHT_HOLD","MISSING_EVIDENCE","NO_DUE_WORK","NO_NEW_ACK","ACKNOWLEDGED_NOT_PAID_RECEIPT"].map(x=>({name:"Parent outcome "+x,status:"completed",conclusion:x==="NO_DUE_WORK"?"success":"skipped"})):[]}));
    return response({total_count:jobs.length,jobs});
   }
   if(p.endsWith("/workflows/"+DIRECT_WF+"/runs")){
    if(st==="in_progress")return wrap([self]);
    if(st==="success"&&prev)return wrap([prev]);
    if(st==="failure"&&fault==="priorRootFailure")return wrap([{...self,id:11111,status:"completed",conclusion:"failure",created_at:iso(start-3.5*H)}]);
    if(st==="skipped"&&fault==="priorSkipped")return wrap([{...self,id:11111,status:"completed",conclusion:"skipped"}]);
    return wrap([]);
   }
   if(p.endsWith("/workflows/"+old+"/runs"))return wrap(fault==="oldActive"&&st==="in_progress"?[{...self,id:99999}]:[]);

   if(p.endsWith("/actions/runs")){
    if(u.searchParams.has("created")){
     if(st==="failure"&&fault==="overflowFailure")
      return response({total_count:101,workflow_runs:Array.from({length:100},(_,i)=>({id:i+50000}))});
     if(st==="failure"&&["priorRootFailure","oldSourceFailure"].includes(fault))
      return wrap([{...self,id:11111,path:fault==="oldSourceFailure"?".github/workflows/"+P6_ROLLING_ROUTES[0].workflow:self.path,
       status:"completed",conclusion:"failure",created_at:iso(start-3.5*H)}]);
     if(st==="failure"&&fault==="unrelatedFailure")
      return wrap([{...self,id:11111,path:".github/workflows/unrelated.yml",status:"completed",conclusion:"failure",created_at:iso(start-3.5*H)}]);
     return wrap([]);
    }
    return wrap([self,...runs,...(fault==="oldActive"?[{...self,id:99999,path:".github/workflows/"+old}]:[])].filter(r=>r.status===st));
   }
   assert(route,p);
   if(st==="failure"&&route.lane==="SOURCE_POST"&&["oldSourceFailure","overflowFailure"].includes(fault))
    return wrap([{id:11111,status:"completed",conclusion:"failure",created_at:iso(start-3.5*H)}]);
   if(st)return wrap([]);
   const bounds=u.searchParams.get("created")?.split("..").map(Date.parse);
   assert(bounds?.length===2&&bounds.every(Number.isFinite),"exact bounded route history query");
   return wrap(runs.filter(r=>r.path.endsWith("/"+route.workflow)&&r.event===ev&&Date.parse(r.created_at)>=bounds[0]&&Date.parse(r.created_at)<=bounds[1]&&!(fault==="lostAck"&&prev&&r.status==="in_progress")));
  }};
 function advance(receipt,{settle=false,fail=false}={}){
  prev={...self,status:"completed",conclusion:"success"};previousReceipt=receipt;
  const dir=mkdtempSync(join(tmpdir(),"direct-fixture-"));
  try{writeFileSync(join(dir,"p6-direct-terminal.json"),JSON.stringify(receipt));
   execFileSync("zip",["-q","receipt.zip","p6-direct-terminal.json"],{cwd:dir});
   archive=readFileSync(join(dir,"receipt.zip"));}
  finally{rmSync(dir,{recursive:true,force:true});}
  clock=start+10*MIN;self={...self,id:self.id+1,created_at:iso(clock)};env.GITHUB_RUN_ID=String(self.id);
  if(settle||fail){completeBusy=true;for(const row of runs){row.status="completed";row.conclusion=fail?"failure":"success";}}
 }
 return {env,options,events,calls,runs,posts:()=>posts,advance};
}
test("existing signed calendar and routes prove one direct SOURCE wave without V0102/DB/provider",async()=>{
 const f=fixture();const out=await runDirectTick(f.env,f.options);
 assert.equal(out.status,"DIRECT_WAVE_TERMINAL_NOT_COLLECTION_PROOF");assert.equal(out.acknowledged,out.verifiedTerminal);
 assert(out.terminalAcknowledgements.some(r=>r.lane==="SOURCE_POST"));assert(out.terminalAcknowledgements.some(r=>r.lane==="DAILY_PREPARE"));
 assert.equal(out.providerCalls,0);assert.equal(out.databaseWrites,0);assert.equal(out.phase6PaidGo,false);
 assert.equal(new Set(f.runs.map(r=>r.path)).size,f.posts());assert(out.githubRequests<=420);
});
test("all required separate gates, dynamic root exclusion, and policy binding refuse before GET or POST",async()=>{
 for(const patch of [{V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},{P5_CD_GH_PRE_STOP:"1"},{P6_ROLLING_SESSION_APPROVED:"1"},
  {P6_ROLLING_DYNAMIC_WINDOW_SCOPE_ENABLED:"1"},{P6_ROLLING_WINDOW_CUSTODY_ENABLED:"1"},{P6_ROLLING_SCHEDULED_ROOT_ENABLED:"1"},
  {P6_ROLLING_DIRECT_RECOVERY_APPROVED:"0"},{DATABASE_URL:"forbidden"},{P6_NONPAID_DAILY_POLICY_SHA256:"c".repeat(64)}]){
  const f=fixture();await assert.rejects(runDirectTick({...f.env,...patch},f.options),/HOLD_/);assert.equal(f.calls.length,0);
 }
});
test("prior unsuccessful root or SOURCE outside 3h preview still blocks without POST",async()=>{
 for(const fault of ["priorRootFailure","oldSourceFailure","priorSkipped","oldActive","drift"]){
  const f=fixture(fault);const r=await runDirectTick(f.env,f.options);assert.equal(r.status,"DIRECT_PREFLIGHT_HOLD_NO_POST");assert.equal(f.posts(),0);
 }
});
test("unknown target POST never retries, marks exact ambiguity and fails job",async()=>{
 const f=fixture("unknown");await assert.rejects(runDirectTick(f.env,f.options),/NO_REPLAY/);
 assert.equal(f.posts(),1);assert.equal(f.events.at(-1).status,"DISPATCH_ATTEMPT_BEFORE_ACK");
});
test("accepted failed parent cannot yield a terminal success",async()=>{
 const f=fixture("childFailure");await assert.rejects(runDirectTick(f.env,f.options),/NO_REPLAY/);assert(f.posts()>0);
});
test("known active parents settle within the short drain when possible",async()=>{
 const f=fixture("busy");const r=await runDirectTick(f.env,f.options);
 assert.equal(r.status,"DIRECT_WAVE_TERMINAL_NOT_COLLECTION_PROOF");assert.equal(r.pending.length,0);assert.equal(r.verifiedTerminal,f.posts());
});

test("terminal and safe preflight HOLD markers are distinct; absent or conflicting markers HOLD",()=>{
 const steps=["Direct outcome TERMINAL_PARENT_ACKS_RECONCILED","Direct outcome PREFLIGHT_HOLD_NO_POST","Direct outcome KNOWN_ACTIVE_PARENT_ACKS_CARRIED"].map((name,i)=>({name,status:"completed",conclusion:i?"skipped":"success"}));
 assert.equal(directDisposition(steps),"TERMINAL");
 assert.equal(directDisposition(steps.map((s,i)=>({...s,conclusion:i===1?"success":"skipped"}))),"PREFLIGHT_HOLD");
 assert.equal(directDisposition(steps.map((s,i)=>({...s,conclusion:i===2?"success":"skipped"}))),"CARRIED");
 assert.equal(directDisposition(steps.slice(0,1)),null);
 assert.equal(directDisposition(steps.map(s=>({...s,conclusion:"success"}))),null);
});

test("complete repository negative sweep avoids per-route calls but overflow falls back and blocks old SOURCE failure",async()=>{
 const f=fixture("unrelatedFailure"),o=await runDirectTick(f.env,f.options);
 assert.equal(o.status,"DIRECT_WAVE_TERMINAL_NOT_COLLECTION_PROOF");assert(f.posts()>0);
 assert(f.calls.filter(x=>x.url.includes("/workflows/")&&x.url.includes("status=failure")).length===0);
 const g=fixture("overflowFailure"),r=await runDirectTick(g.env,g.options);
 assert.equal(r.status,"DIRECT_PREFLIGHT_HOLD_NO_POST");assert.equal(g.posts(),0);
 assert(g.calls.some(x=>x.url.includes(P6_ROLLING_ROUTES[0].workflow+"/runs?")&&x.url.includes("status=failure")));
});

test("known active ACKs persist in exact artifact and block only their same-lane dispatch on the next tick",async()=>{
 const f=fixture("carry"),a=await runDirectTick(f.env,f.options),n=f.posts();
 assert.equal(a.status,"DIRECT_WAVE_KNOWN_ACTIVE_ACKS_CARRIED_NOT_COLLECTION_PROOF");
 assert(a.pending.length>0);assert.equal(a.pendingAcknowledgements.length,a.pending.length);
 assert(f.options.now()<start+3*MIN);
 f.advance(a);
 const b=await runDirectTick(f.env,f.options);
 assert.equal(b.status,"DIRECT_WAVE_KNOWN_ACTIVE_ACKS_CARRIED_NOT_COLLECTION_PROOF");
 assert.equal(b.predecessorRunId,12345);assert.equal(f.posts(),n);
 assert.deepEqual(b.pendingAcknowledgements,a.pendingAcknowledgements);
});
test("successor independently reconciles settled inherited parents without losing exact IDs",async()=>{
 const f=fixture("carry"),a=await runDirectTick(f.env,f.options);f.advance(a,{settle:true});
 const b=await runDirectTick(f.env,f.options);
 assert.equal(b.status,"DIRECT_WAVE_TERMINAL_NOT_COLLECTION_PROOF");assert.equal(b.pending.length,0);
 assert(a.pendingAcknowledgements.every(p=>b.terminalAcknowledgements.some(q=>q.runId===p.runId&&q.lane===p.lane)));
});
test("tampered predecessor archive or failed inherited ACK quarantines rather than minting a green empty receipt",async()=>{
 for(const fault of ["badArchive","failedInherited"]){
  const f=fixture(fault),a=await runDirectTick(f.env,f.options),n=f.posts();f.advance(a,{fail:fault==="failedInherited"});
  await assert.rejects(runDirectTick(f.env,f.options),/NO_REPLAY/);assert.equal(f.posts(),n);
 }
});
test("strict direct receipt refuses wrong disposition, duplicate IDs and out-of-epoch pending ACKs",async()=>{
 const f=fixture("carry"),a=await runDirectTick(f.env,f.options);
 const context={run:{id:a.runId},sha,since:Date.parse(a.activationUtc),policySha256:a.policySha256,clock:f.options.now(),epoch:Date.parse(a.historyEpochUtc),disposition:"CARRIED"};
 assert.deepEqual(readDirectReceipt(Buffer.from(JSON.stringify(a)),context),a.pendingAcknowledgements);
 assert.throws(()=>readDirectReceipt(Buffer.from(JSON.stringify(a)),{...context,disposition:"TERMINAL"}),/HOLD_/);
 assert.throws(()=>readDirectReceipt(Buffer.from(JSON.stringify(a)),{...context,epoch:f.options.now()+1}),/HOLD_/);
 const bad={...a,pendingAcknowledgements:[...a.pendingAcknowledgements,a.pendingAcknowledgements[0]]};
 assert.throws(()=>readDirectReceipt(Buffer.from(JSON.stringify(bad)),context),/HOLD_/);
});
test("direct cooldown tolerates jitter only on ten-minute routes, never overlaps a known active SOURCE",()=>{
 const route=P6_ROLLING_ROUTES[0],clock=start,r={id:111,path:".github/workflows/"+route.workflow,head_sha:sha,head_branch:"main",event:"workflow_dispatch",run_attempt:1,status:"completed",conclusion:"success",created_at:iso(clock-9*MIN)};
 const jobs=route.jobs.map((j,i)=>({id:200+i,run_id:r.id,head_sha:sha,run_attempt:1,name:j.name,status:"completed",conclusion:"success",steps:j.parentOutcome?["SAFE_PREFLIGHT_HOLD","MISSING_EVIDENCE","NO_DUE_WORK","NO_NEW_ACK","ACKNOWLEDGED_NOT_PAID_RECEIPT"].map(x=>({name:"Parent outcome "+x,status:"completed",conclusion:x==="NO_DUE_WORK"?"success":"skipped"})):[]}));
 const snap={workflow:route.workflow,complete:true,runs:[r],active:[],jobRunId:r.id,jobs},ctx={sha,epoch:clock-H,clock};
 assert.equal(assessP6RollingRoute(route,snap,ctx).state,"RECENT_JOB_SUCCESS_NOT_COLLECTION_PROOF");
 assert.equal(assessP6RollingRoute(route,snap,{...ctx,directRecovery:true}).state,"DUE_REVIEWED_ROUTE");
 const busy={...r,status:"in_progress",conclusion:null};
 assert.equal(assessP6RollingRoute(route,{...snap,runs:[busy],active:[busy]},{...ctx,directRecovery:true}).state,"ACTIVE_NO_OVERLAP");
 assert.equal(assessP6RollingRoute(route,{...snap,jobs:jobs.map(j=>({...j,run_id:999}))},{...ctx,directRecovery:true}).state,"HOLD_GATED_OR_FAILED_REQUIRED_JOB");
});

test("lost inherited ACK in ordinary listing cannot be silently replaced by new dispatch",async()=>{
 const f=fixture("lostAck"),a=await runDirectTick(f.env,f.options),n=f.posts();
 f.advance(a);
 await assert.rejects(runDirectTick(f.env,f.options),/NO_REPLAY/);
 assert.equal(f.posts(),n);
});

function oldEarlyDraw(f,age,{status="completed",conclusion="success"}={}){
 const route=P6_ROLLING_ROUTES.find(r=>r.lane==="EARLY_DRAW");
 f.runs.push({id:19876,path:".github/workflows/"+route.workflow,head_branch:"main",head_sha:sha,
  event:"workflow_dispatch",run_attempt:1,status,conclusion,created_at:iso(start-age)});
 return route;
}
test("direct tick retains EARLY_DRAW history at 3h59m without widening the ordinary 3h lookback",async()=>{
 const f=fixture(),r=oldEarlyDraw(f,239*MIN);
 const out=await runDirectTick(f.env,f.options);
 assert.equal(out.status,"DIRECT_WAVE_TERMINAL_NOT_COLLECTION_PROOF");
 assert(!out.terminalAcknowledgements.some(x=>x.lane==="EARLY_DRAW"));
 assert(out.terminalAcknowledgements.some(x=>x.lane==="SOURCE_POST"));
 assert.equal(out.historyEpochUtc,iso(start-3*H));
 assert.equal(out.earlyDrawHistoryEpochUtc,iso(start-4*H));
 const queries=f.calls.filter(x=>x.method==="GET"&&new URL(x.url).searchParams.has("event"));
 assert(queries.length>0);
 for(const q of queries){
  const u=new URL(q.url),expected=u.pathname.includes("/"+r.workflow+"/")?start-4*H:start-3*H;
  assert.equal(u.searchParams.get("created").split("..")[0],iso(expected));
 }
 assert(out.githubRequests<=420);
});
test("EARLY_DRAW exact four-hour boundary is eligible, while a 3h59m already active parent cannot overlap",async()=>{
 const a=fixture();oldEarlyDraw(a,240*MIN);
 const x=await runDirectTick(a.env,a.options);
 assert(x.terminalAcknowledgements.some(q=>q.lane==="EARLY_DRAW"));
 const b=fixture();oldEarlyDraw(b,239*MIN,{status:"in_progress",conclusion:null});
 const y=await runDirectTick(b.env,b.options);
 assert(!y.terminalAcknowledgements.some(q=>q.lane==="EARLY_DRAW"));
});
test("EARLY_DRAW cooldown cannot extend before the reviewed activation epoch",async()=>{
 const f=fixture();oldEarlyDraw(f,239*MIN);
 f.env.P6_ROLLING_DIRECT_RECOVERY_SINCE_UTC=iso(start-30*MIN);
 const x=await runDirectTick(f.env,f.options);
 assert.equal(x.earlyDrawHistoryEpochUtc,iso(start-30*MIN));
 assert.equal(x.historyEpochUtc,iso(start-30*MIN));
 assert(x.terminalAcknowledgements.some(q=>q.lane==="EARLY_DRAW"));
});
test("unreviewed extended history is refused on non-direct assessment",()=>{
 const r=P6_ROLLING_ROUTES.find(x=>x.lane==="EARLY_DRAW");
 const snap={workflow:r.workflow,complete:true,runs:[],active:[]};
 assert.throws(()=>assessP6RollingRoute(r,snap,{sha,epoch:start-3*H,clock:start,earlyDrawHistoryEpoch:start-4*H}),/BAD_EARLY_DRAW_HISTORY_SCOPE/);
});

test("read-only probe discards a transient inconsistent active-count snapshot and retries once",async()=>{
 const err=new Error("HOLD_P6_ROLLING_CONTROLLER_GITHUB_HISTORY_UNAVAILABLE_OR_INCOMPLETE_ACTIVE_SWEEP_COUNT");
 let attempts=0,clock=start;
 const complete={plan:{status:"REVIEWED_ROLLING_WAVE_PLAN_NO_GO"}};
 const result=await readP6DirectReadonlySnapshot(async()=>{if(++attempts===1)throw err;return complete},
  {started:start,now:()=>clock,sleep:async ms=>{clock+=ms}});
 assert.equal(attempts,2);assert.equal(clock,start+1500);
 assert.deepEqual(result,{snapshot:complete,snapshotAttempts:2});
});
test("read-only snapshot retry is bounded and preserves persistent or unrelated HOLD",async()=>{
 const transient=new Error("HOLD_P6_ROLLING_CONTROLLER_GITHUB_HISTORY_UNAVAILABLE_OR_INCOMPLETE_ACTIVE_SWEEP_COUNT");
 for(const [err,elapsed,wanted] of [[transient,0,2],[transient,60000,1],[new Error("HOLD_P6_ROLLING_CONTROLLER_GITHUB_ACTIVE_SWEEP_CHANGED"),0,1]]){
  let attempts=0,clock=start+elapsed;
  await assert.rejects(readP6DirectReadonlySnapshot(async()=>{attempts++;throw err},
   {started:start,now:()=>clock,sleep:async ms=>{clock+=ms}}),e=>e===err);
  assert.equal(attempts,wanted);
 }
});

 test("admission diagnostic identifies exact stale literal controls and never echoes supplied values",()=>{
 const env={...Object.fromEntries(flags.map(k=>[k,"1"])),GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"12345",GITHUB_SHA:sha,V39_P5_APPROVED_CODE_SHA:sha,P6_ROLLING_REQUESTED_MAIN_SHA:sha,P6_ROLLING_SESSION_CONFIRM:DIRECT_CONFIRM,P6_ROLLING_DIRECT_RECOVERY_SINCE_UTC:iso(start),P5_CD_GH_PRE_STOP:"0",ADB_AUTO_COLLECT:"0",GITHUB_TOKEN:"synthetic-test-token-no-access"};
 assert.deepEqual(directAdmissionFailures(env,start),[]);
 for(const k of flags)assert.deepEqual(directAdmissionFailures({...env,[k]:"0"},start),[k]);
 assert.deepEqual(directAdmissionFailures({...env,P5_CD_GH_PRE_STOP:"1",V39_PHASE6_PROCESS_ARMED:"0",DATABASE_URL:"NEVER_PRINT_THIS_VALUE"},start),["V39_PHASE6_PROCESS_ARMED","P5_CD_GH_PRE_STOP","FORBIDDEN_DATABASE_URL"]);
 assert.deepEqual(directAdmissionFailures({...env,P6_ROLLING_DIRECT_RECOVERY_SINCE_UTC:"invalid"},start),["P6_ROLLING_DIRECT_RECOVERY_SINCE_UTC"]);
 });


test("predecessor archive transport retries only GET then returns exact unchanged bytes",async()=>{
 const payload=Buffer.from("exact archive"),delays=[],calls=[];
 const result=await downloadDirectArchive({artifactId:777,token:"synthetic",sleep:async ms=>{delays.push(ms);},
  exec:(bin,args,opt)=>{calls.push({bin,args,timeout:opt.timeout});if(calls.length<3)throw Error("transient GET failure");return payload;}});
 assert.equal(result,payload);
 assert.deepEqual(delays,[1000,2000]);
 assert.equal(calls.length,3);
 assert.ok(calls.every(c=>c.bin==="gh"&&c.args.includes("GET")&&c.args.at(-1).endsWith("/777/zip")&&c.timeout===15000));
});
test("exhausted archive GET still fails closed, empty body never becomes a receipt",async()=>{
 let attempts=0;
 await assert.rejects(downloadDirectArchive({artifactId:777,token:"synthetic",sleep:async()=>{},exec:()=>{attempts++;throw Error("unavailable");}}),/HOLD_P6_DIRECT_RECOVERY_PREDECESSOR_ARCHIVE_DOWNLOAD/);
 assert.equal(attempts,3);
 attempts=0;
 await assert.rejects(downloadDirectArchive({artifactId:777,token:"synthetic",sleep:async()=>{},exec:()=>{attempts++;return Buffer.alloc(0);}}),/HOLD_P6_DIRECT_RECOVERY_PREDECESSOR_ARCHIVE_EMPTY/);
 assert.equal(attempts,1);
});


test("only the exact route observation race is eligible for fresh GET reconciliation",()=>{
 const plan=(...states)=>({status:"HOLD_ROLLING_WAVE_NO_DISPATCH",assessments:states.map(state=>({state}))});
 assert.equal(retryableDirectRouteHistory(plan("HOLD_HISTORY_CHANGED","ACTIVE_NO_OVERLAP")),true);
 assert.equal(retryableDirectRouteHistory(plan("HOLD_HISTORY_CHANGED","HOLD_HISTORY_CHANGED")),true);
 for(const state of ["HOLD_UNSUCCESSFUL_OR_DRIFTED_ATTEMPT","HOLD_GATED_OR_FAILED_REQUIRED_JOB","HOLD_INERT_REQUIRED_STEP","HOLD_MISSING_JOB_EVIDENCE","HOLD_MISSING_PARENT_OUTCOME"]){
  assert.equal(retryableDirectRouteHistory(plan(state)),false);
  assert.equal(retryableDirectRouteHistory(plan("HOLD_HISTORY_CHANGED",state)),false);
 }
 assert.equal(retryableDirectRouteHistory(plan("DUE_REVIEWED_ROUTE")),false);
});

test("post-ACK repository active sweep mismatch falls back only for the affected status without POST replay",async()=>{
 const f=fixture(),original=f.options.fetcher;
 let mismatches=0;const scoped=new Set();
 f.options.fetcher=async(url,opt)=>{
  const u=new URL(url);
  if(f.posts()>0&&opt.method==="GET"&&u.searchParams.has("status")&&!u.searchParams.has("created")){
   if(u.pathname.endsWith("/actions/runs")&&mismatches<3){
    mismatches++;return {ok:true,status:200,json:async()=>({total_count:1,workflow_runs:[]})};
   }
   if(u.pathname.includes("/actions/workflows/"))scoped.add(u.pathname+":"+u.searchParams.get("status"));
  }
  return original(url,opt);
 };
 const out=await runDirectTick(f.env,f.options);
 assert.equal(mismatches,3);
 assert.equal(scoped.size,P6_ROLLING_ROUTES.length);
 assert([...scoped].every(x=>x.endsWith(":queued")));
 assert.equal(out.status,"DIRECT_WAVE_TERMINAL_NOT_COLLECTION_PROOF");
 assert.equal(out.verifiedTerminal,f.posts());
 assert.equal(new Set(f.runs.map(r=>r.path)).size,f.posts());
});
test("transient post-ACK count mismatch across both scopes re-observes complete history",async()=>{
 const f=fixture(),original=f.options.fetcher;let repoMismatch=0,routeMismatch=0;
 const path=P6_ROLLING_ROUTES[0].workflow;
 f.options.fetcher=async(url,opt)=>{
  const u=new URL(url);
  if(f.posts()>0&&opt.method==="GET"&&u.searchParams.has("status")&&!u.searchParams.has("created")){
   if(u.pathname.endsWith("/actions/runs")&&repoMismatch<3){repoMismatch++;return {ok:true,status:200,json:async()=>({total_count:1,workflow_runs:[]})};}
   if(u.pathname.endsWith("/"+path+"/runs")&&routeMismatch<3){routeMismatch++;return {ok:true,status:200,json:async()=>({total_count:1,workflow_runs:[]})};}
  }
  return original(url,opt);
 };
 const out=await runDirectTick(f.env,f.options);
 assert.equal(repoMismatch,3);assert.equal(routeMismatch,3);
 assert(f.events.some(x=>x.status==="DIRECT_GET_OBSERVATION_RETRY"&&x.reason.endsWith("ACTIVE_SWEEP_COUNT")));
 assert.equal(out.verifiedTerminal,f.posts());assert.equal(new Set(f.runs.map(r=>r.path)).size,f.posts());
});
test("persistent post-ACK count mismatch across both scopes still quarantines without replay",async()=>{
 const f=fixture(),original=f.options.fetcher;let repoMismatch=0,routeMismatch=0;
 const path=P6_ROLLING_ROUTES[0].workflow;
 f.options.fetcher=async(url,opt)=>{
  const u=new URL(url);
  if(f.posts()>0&&opt.method==="GET"&&u.searchParams.has("status")&&!u.searchParams.has("created")){
   if(u.pathname.endsWith("/actions/runs")){repoMismatch++;return {ok:true,status:200,json:async()=>({total_count:1,workflow_runs:[]})};}
   if(u.pathname.endsWith("/"+path+"/runs")){routeMismatch++;return {ok:true,status:200,json:async()=>({total_count:1,workflow_runs:[]})};}
  }
  return original(url,opt);
 };
 await assert.rejects(runDirectTick(f.env,f.options),/ACTIVE_SWEEP_COUNT_NO_REPLAY/);
 assert.equal(repoMismatch,9);assert.equal(routeMismatch,9);
 assert.equal(new Set(f.runs.map(r=>r.path)).size,f.posts());assert(f.posts()>0);
});
test("observation retry never accepts limit, shape, missing ACK or unknown POST failures",()=>{
 assert(retryableDirectObservationError(new Error("HOLD_P6_ROLLING_CONTROLLER_GITHUB_HISTORY_UNAVAILABLE_OR_INCOMPLETE_ACTIVE_SWEEP_COUNT")));
 for(const s of ["HOLD_P6_ROLLING_CONTROLLER_GITHUB_HISTORY_UNAVAILABLE_OR_INCOMPLETE_ACTIVE_SWEEP_LIMIT",
  "HOLD_P6_ROLLING_CONTROLLER_GITHUB_HISTORY_UNAVAILABLE_OR_INCOMPLETE_ACTIVE_SWEEP_SHAPE",
  "HOLD_P6_ROLLING_SESSION_ACK_LOST","HOLD_P6_DIRECT_RECOVERY_API_BOUND","HOLD_P6_DIRECT_RECOVERY_UNKNOWN_POST"]){
  assert.equal(retryableDirectObservationError(new Error(s)),false);
 }
});

test("direct root retries exact count mismatch before POST and never accepts partial history",async()=>{
 for(const persistent of [false,true]){
  const f=fixture(),original=f.options.fetcher;let n=0;
  f.options.fetcher=async(url,opt)=>{
   const u=new URL(url);
   if(opt.method==="GET"&&u.pathname.endsWith("/actions/runs")&&!u.searchParams.has("created")&&u.searchParams.get("status")==="in_progress"&&f.posts()===0&&(persistent||n===0)){
    n++;return {ok:true,status:200,json:async()=>({total_count:1,workflow_runs:[]})};
   }
   return original(url,opt);
  };
  const out=await runDirectTick(f.env,f.options);
  if(persistent){assert.equal(n,3);assert.equal(f.posts(),0);assert.equal(out.status,"DIRECT_PREFLIGHT_HOLD_NO_POST");}
  else{assert.equal(n,1);assert(f.posts()>0);assert.equal(out.verifiedTerminal,f.posts());}
  assert(f.events.some(e=>e.status==="DIRECT_ROOT_HISTORY_COUNT_GET_RETRY"));
 }
});
test("malformed direct root history is not a count retry and cannot dispatch",async()=>{
 const f=fixture(),original=f.options.fetcher;let n=0;
 f.options.fetcher=async(url,opt)=>{
  const u=new URL(url);
  if(opt.method==="GET"&&u.pathname.endsWith("/actions/runs")&&!u.searchParams.has("created")&&u.searchParams.get("status")==="in_progress"){
   n++;return {ok:true,status:200,json:async()=>({total_count:"1",workflow_runs:[]})};
  }
  return original(url,opt);
 };
 const out=await runDirectTick(f.env,f.options);
 assert.equal(n,1);assert.equal(f.posts(),0);assert.equal(out.status,"DIRECT_PREFLIGHT_HOLD_NO_POST");
});

test("T210 unrelated repository active overflow uses complete exact scopes, never repeats POST",async()=>{
 const f=fixture(),original=f.options.fetcher,scoped=new Set();
 let overflow=0;
 f.options.fetcher=async(url,opt)=>{
  const u=new URL(url),status=u.searchParams.get("status");
  if(opt.method==="GET"&&status&&!u.searchParams.has("created")){
   if(u.pathname.includes("/actions/workflows/"))scoped.add(u.pathname+":"+status);
   if(u.pathname.endsWith("/actions/runs")&&status==="in_progress"){
    const base=await original(url,opt),v=await base.json(),rows=v.workflow_runs;
    overflow++;
    return {ok:true,status:200,json:async()=>({total_count:101,
     workflow_runs:[...rows,...Array.from({length:100-rows.length},(_,i)=>({
      id:80000+i,path:".github/workflows/unrelated.yml",head_branch:"main",status,conclusion:null
     }))]})};
   }
  }
  return original(url,opt);
 };
 const out=await runDirectTick(f.env,f.options);
 assert(overflow>=2);assert(f.posts()>0);
 assert(f.events.some(x=>x.status==="DIRECT_ROOT_ACTIVE_SCOPE_FALLBACK"));
 assert(scoped.has("/repos/HKcode22/ReplitTranvr/actions/workflows/"+DIRECT_WF+"/runs:in_progress"));
 assert(scoped.has("/repos/HKcode22/ReplitTranvr/actions/workflows/"+old+"/runs:in_progress"));
 assert(P6_ROLLING_ROUTES.every(r=>scoped.has("/repos/HKcode22/ReplitTranvr/actions/workflows/"+r.workflow+"/runs:in_progress")));
 assert.equal(scoped.size,P6_ROLLING_ROUTES.length+2);
 assert([...scoped].every(x=>x.endsWith(":in_progress")));
 assert.equal(out.status,"DIRECT_WAVE_TERMINAL_NOT_COLLECTION_PROOF");
 assert.equal(out.verifiedTerminal,f.posts());
 assert.equal(new Set(f.runs.map(r=>r.path)).size,f.posts());
});
test("T210 malformed overflow, scoped overflow or hidden older controller cannot admit a wave",async()=>{
 for(const fault of ["malformed","scopeLimit","oldController","changed"]){
  const f=fixture(),original=f.options.fetcher;
  f.options.fetcher=async(url,opt)=>{
   const u=new URL(url),status=u.searchParams.get("status");
   if(opt.method==="GET"&&status==="in_progress"&&!u.searchParams.has("created")){
    if(u.pathname.endsWith("/actions/runs")){
     const r=await original(url,opt),{workflow_runs:rows}=await r.json();
     const other=Array.from({length:100-rows.length},(_,i)=>({id:81000+i,path:".github/workflows/unrelated.yml",head_branch:"main",status,conclusion:null}));
     const page=[...rows,...other];
     if(fault==="malformed")page[99]=page[0];
     return {ok:true,status:200,json:async()=>({total_count:101,workflow_runs:page})};
    }
    if(u.pathname.endsWith("/"+DIRECT_WF+"/runs")&&fault==="changed")
     return {ok:true,status:200,json:async()=>({total_count:0,workflow_runs:[]})};
    if(u.pathname.endsWith("/"+old+"/runs")){
     const row={id:90000,path:".github/workflows/"+old,head_branch:"main",status,conclusion:null,created_at:iso(start-24*H)};
     if(fault==="scopeLimit")return {ok:true,status:200,json:async()=>({total_count:101,workflow_runs:Array.from({length:100},(_,i)=>({...row,id:row.id+i}))})};
     if(fault==="oldController")return {ok:true,status:200,json:async()=>({total_count:1,workflow_runs:[row]})};
    }
   }
   return original(url,opt);
  };
  const out=await runDirectTick(f.env,f.options);
  assert.equal(out.status,"DIRECT_PREFLIGHT_HOLD_NO_POST",fault);
  assert.equal(f.posts(),0,fault);
 }
});
test("T210 post-ACK overflow at exact route still quarantines without replay",async()=>{
 const f=fixture(),original=f.options.fetcher;
 f.options.fetcher=async(url,opt)=>{
  const u=new URL(url),status=u.searchParams.get("status");
  if(f.posts()>0&&opt.method==="GET"&&status==="in_progress"&&!u.searchParams.has("created")){
   const route=P6_ROLLING_ROUTES[0];
   if(u.pathname.endsWith("/actions/runs"))
    return {ok:true,status:200,json:async()=>({total_count:101,workflow_runs:Array.from({length:100},(_,i)=>({id:84000+i,path:".github/workflows/unrelated.yml",head_branch:"main",status,conclusion:null}))})};
   if(u.pathname.endsWith("/"+route.workflow+"/runs"))
    return {ok:true,status:200,json:async()=>({total_count:101,workflow_runs:[]})};
  }
  return original(url,opt);
 };
 await assert.rejects(runDirectTick(f.env,f.options),/ACTIVE_SWEEP_LIMIT_NO_REPLAY/);
 assert(f.posts()>0);assert.equal(new Set(f.runs.map(r=>r.path)).size,f.posts());
});

test("T210 rolling active fallback preserves completed statuses and rejects changed visible old identities",async()=>{
 const first=P6_ROLLING_ROUTES[0],second=P6_ROLLING_ROUTES[1];
 const active=(route,id,status)=>({id,path:".github/workflows/"+route.workflow,head_branch:"main",head_sha:sha,
  event:"workflow_dispatch",run_attempt:1,status,conclusion:null,created_at:iso(start-24*H)});
 const queued=active(first,19001,"queued"),running=active(second,19002,"in_progress");
 for(const fault of ["normal","overflow","count","disappeared","changed","duplicate","limit","malformed","nonDirect"]){
  const scoped=[],fetcher=async(url,opt)=>{
   assert.equal(opt.method,"GET");
   const u=new URL(url),status=u.searchParams.get("status");
   let rows=[],total;
   if(status&&u.pathname.endsWith("/actions/runs")){
    if(status==="queued")rows=[queued];
    if(status==="in_progress"){
     rows=[running];
     if(fault==="count"){rows=[];total=1;}
     else if(fault!=="normal"){
      rows=[running,...Array.from({length:99},(_,i)=>({id:80000+i,path:".github/workflows/unrelated.yml",head_branch:"main",status,conclusion:null}))];
      if(fault==="malformed")rows[99]=rows[0];
      total=101;
     }
    }
   }else if(status&&u.pathname.includes("/actions/workflows/")){
    scoped.push(status);
    if(status==="in_progress"&&u.pathname.endsWith("/"+second.workflow+"/runs")){
     rows=fault==="disappeared"?[]:fault==="changed"?[{...running,head_sha:"c".repeat(40)}]:[running];
     if(fault==="limit")total=101;
    }
    if(status==="in_progress"&&u.pathname.endsWith("/"+first.workflow+"/runs")&&fault==="duplicate")rows=[{...queued,status}];
   }
   return {ok:true,status:200,json:async()=>({total_count:total??rows.length,workflow_runs:rows})};
  };
  const read=()=>readP6RollingGithubSnapshot({sha,epoch:start-3*H,token:"synthetic-token-no-access",
   now:()=>start,fetcher,sleep:async()=>{},directRecovery:fault!=="nonDirect"});
  if(["normal","overflow","count"].includes(fault)){
   const out=await read();
   assert.equal(out.plan.assessments[0].state,"ACTIVE_NO_OVERLAP",fault);
   assert.equal(out.plan.assessments[1].state,"ACTIVE_NO_OVERLAP",fault);
   assert.equal(scoped.length,fault==="normal"?0:P6_ROLLING_ROUTES.length,fault);
   assert(scoped.every(x=>x==="in_progress"),fault);
  }else{
   const reason=["disappeared","changed","duplicate"].includes(fault)?/GITHUB_ACTIVE_SWEEP_CHANGED/:/ACTIVE_(?:SWEEP_LIMIT|LIMIT)/;
   await assert.rejects(read(),reason,fault);
   if(["malformed","nonDirect"].includes(fault))assert.equal(scoped.length,0,fault);
  }
 }
});
