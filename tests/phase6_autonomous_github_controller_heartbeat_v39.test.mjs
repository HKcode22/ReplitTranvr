import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {classifyP6ParentOutcome} from "../server/lib/disruption/phase6RollingParentOutcome_v39.mjs";
import {spawnSync} from "node:child_process";
import {
 P6_AUTO_CONTROL_HEARTBEAT_V39,
 P6_EXISTING_CONTROLLER_LANES,
 P6_MANUAL_OR_MISSING_RELEASE_LANES,
 reviewP6OneScheduledController,
 summarizeP6ControllerHeartbeat,
 admitP6HeartbeatGithubEnv,
 readP6GithubAutoControllerHeartbeat,
 reviewP6ActiveStandaloneNotifications,observeP6DirectRecovery,observeP6IndependentDispatches,summarizeP6PaidRouteConfiguration
} from "../server/lib/disruption/phase6AutonomousGithubControllerHeartbeat_v39.mjs";
import {formatP6ControllerHeartbeatHuman,p6ActionableHeartbeatIncidents}
 from "../scripts/v39_phase6_github_controller_heartbeat_v39.mjs";

const T="2026-11-14T02:00:00.000Z";
const ID="b".repeat(40);
function run(i,{conclusion="skipped",status="completed",
 created="2026-11-14T01:50:00Z",branch="main",event="schedule"}={}){
 return {id:i,event,status,conclusion,head_branch:branch,
  head_sha:ID,created_at:created};
}
function env(){
 return {GITHUB_ACTIONS:"true",
  GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
  GITHUB_EVENT_NAME:"schedule",GITHUB_RUN_ATTEMPT:"1",
  GITHUB_SHA:ID,P6_CONTROLLER_HEARTBEAT_EXECUTE:"1",
  ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",
  V39_PHASE6_OWNER_APPROVED:"0",AERODATABOX_API_KEY:"",
  RAPIDAPI_KEY:"",DATABASE_URL:"",V39_P5_SOURCE_DATABASE_URL:"",
  P5_V39_PRE_DATABASE_URL:"",P5_V39_T24_WITNESS_DATABASE_URL:"",
  GITHUB_TOKEN:"this_is_synthetic_nonsecret_token_for_unit_tests"};
}
test("nine exact existing GH cron lanes, not a duplicate new SOURCE/PRE/POST",()=>{
 assert.equal(P6_EXISTING_CONTROLLER_LANES.length,9);
 assert.deepEqual(P6_EXISTING_CONTROLLER_LANES.map(x=>x.lane),[
  "EARLY_DRAW","SOURCE","PRE","PRE_RECOVERY","DAY_SHARD_SELECTOR","DAILY_PREPARE","PRE_ENROLLMENT","T24","RETENTION"
 ]);
 assert.equal(new Set(P6_EXISTING_CONTROLLER_LANES.map(x=>x.workflow)).size,9);
 assert(P6_MANUAL_OR_MISSING_RELEASE_LANES.some(x=>x.lane==="FULL_31_DAY_ROLLOVER"));
 assert(P6_MANUAL_OR_MISSING_RELEASE_LANES.some(x=>x.lane==="POST_CHILD"));
});
test("skipped schedule is safety-gated, never success or failed collection",()=>{
 const s=reviewP6OneScheduledController(P6_EXISTING_CONTROLLER_LANES[0],
  [run(1)],T);
 assert.equal(s.state,"SCHEDULE_GATED_SKIPPED_NOT_A_FAILURE_OR_A_FLIGHT");
 assert.equal(s.runStateCounts.completedSkipped,1);
 assert.equal(s.runStateCounts.completedSuccess,0);
 assert.equal(s.successfullyCollectedFlightOrPaidRunProven,false);
});
test("four-hour six-slot early draw is NOT incorrectly classified as stale",()=>{
 const early=P6_EXISTING_CONTROLLER_LANES[0];
 assert.equal(early.maxExpectedGapMinutes,330);
 const recent=reviewP6OneScheduledController(early,[
   run(9,{conclusion:"skipped",created:"2026-11-13T22:20:00Z"})
 ],T);
 assert.equal(recent.state,"SCHEDULE_GATED_SKIPPED_NOT_A_FAILURE_OR_A_FLIGHT");
 const tooOld=reviewP6OneScheduledController(early,[
   run(10,{conclusion:"skipped",created:"2026-11-13T19:00:00Z"})
 ],T);
 assert.equal(tooOld.state,"SCHEDULE_OBSERVATION_STALE");
});
test("success still is not evidence provider issued an original or wrote PRE",()=>{
 const s=reviewP6OneScheduledController(P6_EXISTING_CONTROLLER_LANES[1],
  [run(2,{conclusion:"success"})],T);
 assert.equal(s.state,"WORKFLOW_SUCCESS_NOT_PROOF_COLLECTION");
 assert.equal(s.actualDatabaseQueueOrSignedSourceObserved,false);
 assert.equal(s.successfullyCollectedFlightOrPaidRunProven,false);
});
test("recognize stale, missing, actual failed, pending and ambiguous response",()=>{
 const lane=P6_EXISTING_CONTROLLER_LANES[2];
 assert.equal(reviewP6OneScheduledController(lane,[],T).state,
  "NO_SCHEDULE_RUN_OBSERVED");
 assert.equal(reviewP6OneScheduledController(lane,[
  run(1,{created:"2026-11-13T19:01:00Z"})],T).state,
  "SCHEDULE_OBSERVATION_STALE");
 assert.equal(reviewP6OneScheduledController(lane,[
  run(1,{conclusion:"failure"})],T).state,
  "SCHEDULE_RUN_UNSUCCESSFUL_REVIEW");
 assert.equal(reviewP6OneScheduledController(lane,[
  run(1,{status:"in_progress",conclusion:null})],T).state,
  "SCHEDULE_WORKFLOW_PENDING_NO_FLIGHT_PROOF");
 for(const bad of [
  run(4,{branch:"private"}),
  run(4,{event:"workflow_dispatch"}),
  {...run(4),head_sha:"x"},
  {...run(4),id:0},
  {...run(4),created_at:"tomorrow"},
  {...run(4),status:"completed",conclusion:null},
  {...run(4),status:"queued",conclusion:"success"}
 ]){
  assert.throws(()=>reviewP6OneScheduledController(lane,[bad],T),
   /HOLD_P6_AUTO_HEARTBEAT/);
 }
 assert.throws(()=>reviewP6OneScheduledController(lane,[run(4),run(4)],T),
  /UNTRUSTED_SCHEDULE_RUN_OR_FOREIGN_BRANCH/);
});
test("role boundaries: scheduled GH only, no provider or DB credentials",()=>{
 const good=env();
 assert.equal(admitP6HeartbeatGithubEnv(good).sha,ID);
 for(const patch of [
  {GITHUB_REPOSITORY:"other/repo"},
  {GITHUB_REF:"refs/heads/pull"},
  {GITHUB_EVENT_NAME:"push"},
  {GITHUB_RUN_ATTEMPT:"2"},
  {GITHUB_SHA:"invalid"},
  {V39_PHASE6_PROCESS_ARMED:"1"},
  {ADB_AUTO_COLLECT:"1"},
  {AERODATABOX_API_KEY:"key"},
  {DATABASE_URL:"postgres://no"},
  {V39_P5_SOURCE_DATABASE_URL:"postgres://no"},
  {P5_V39_PRE_DATABASE_URL:"postgres://no"},
  {P5_V39_T24_WITNESS_DATABASE_URL:"postgres://no"},
  {GITHUB_TOKEN:""},
  {P6_CONTROLLER_HEARTBEAT_EXECUTE:"0"}
 ])assert.throws(()=>admitP6HeartbeatGithubEnv({...good,...patch}),
  /NOT_MAIN_READONLY_GITHUB_ACTION/);
 assert.throws(()=>admitP6HeartbeatGithubEnv({...good,
  GITHUB_EVENT_NAME:"workflow_dispatch",P6_CONTROLLER_HEARTBEAT_CONFIRM:"wrong"}),
  /NOT_MAIN_READONLY_GITHUB_ACTION/);
});
test("nine historical lanes plus one separate primary expiry history read; human summary redacted",async()=>{
 const calls=[];
 const fetcher=async(url,opts)=>{
  calls.push({url,opts});
  const u=new URL(url);
  assert.equal(u.hostname,"api.github.com");
  assert(u.pathname.startsWith("/repos/HKcode22/ReplitTranvr/actions/workflows/"));
  assert.equal(u.searchParams.get("branch"),"main");
  assert.equal(u.searchParams.get("event"),"schedule");
  assert.equal(u.searchParams.get("per_page"),"15");
  assert.equal(opts.method,"GET");
  assert.equal(opts.redirect,"error");
  return {ok:true,json:async()=>({
   total_count:1,workflow_runs:[run(calls.length)]
  })};
 };
 const x=await readP6GithubAutoControllerHeartbeat(env(),{
  fetcher,now:()=>new Date(T)
 });
 assert.equal(x.schema,P6_AUTO_CONTROL_HEARTBEAT_V39);
 assert.equal(x.controllerStates.length,9);
 assert.equal(calls.length,10);
 assert.equal(x.primaryFidsExpiry.state,"SCHEDULED_APPLY_DISABLED");
 assert.equal(x.primaryFidsExpiry.latestExecutedJobVerified,false);
 assert.equal(x.primaryFidsExpiryNeedsAttention,false);
 assert.equal(x.status,"AUTONOMOUS_GITHUB_SCHEDULE_PRESENT_NOT_COLLECTION_PROOF_NO_GO");
 assert.equal(x.paidPhase6Go,false);
 assert.equal(x.automaticFull31DayRolloverVerified,false);
 assert.equal(x.dispatchCount,0);
 assert.equal(x.databaseReads,0);
 assert.equal(x.providerCalls,0);
 const h=formatP6ControllerHeartbeatHuman(x);
 assert(h.includes("EARLY_DRAW"));
 assert(h.includes("FULL")===false || h.includes("31-day"));
 assert(h.includes("Phase6 paid GO: **NO**"));
 assert(!h.includes(env().GITHUB_TOKEN));
});
test("explicit paused routes do not turn historical native gaps into a current collection failure",async()=>{
 const stopped={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"false",
  P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"0",P6_ROLLING_CONTROLLER_ENABLED:"0",P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0",
  P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false"};
 const observe=e=>readP6GithubAutoControllerHeartbeat(e,{now:()=>new Date(T),fetcher:async()=>({ok:true,json:async()=>({total_count:1,workflow_runs:[run(9,{created:"2026-11-13T20:00:00Z"})]})})});
 const p=await observe(stopped);
 assert.equal(p.status,"AUTONOMOUS_GITHUB_COLLECTION_ROUTES_PAUSED_NO_GO");
 assert(p.controllerProblemCount>0);assert.equal(p.paidPhase6Go,false);
 for(const patch of [{P6_HEARTBEAT_COLLECTION_EXPECTED:""},{P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"1"},{P6_PRIVATE_POST_PARENT_ENABLED:""},{P6_ROLLING_CONTROLLER_ENABLED:"1"}])
  assert.notEqual((await observe({...stopped,...patch})).status,"AUTONOMOUS_GITHUB_COLLECTION_ROUTES_PAUSED_NO_GO");
 const expiry=await observe({...stopped,P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:"c".repeat(40)});
 assert.equal(expiry.status,"AUTONOMOUS_GITHUB_CONTROLLERS_NEED_ATTENTION_NO_GO");
});
test("API read errors/invalid payload fail closed, never infer safe GO",async()=>{
 for(const f of [
  async()=>({ok:false,status:403}),
  async()=>({ok:true,json:async()=>({total_count:1,workflow_runs:[]})}),
  async()=>{throw Error("Bearer private_token_would_leak_if_echoed")}
 ]){
  await assert.rejects(readP6GithubAutoControllerHeartbeat(env(),{
   fetcher:f,now:()=>new Date(T)
  }),/HOLD_P6_AUTO_HEARTBEAT/);
 }
});
test("mixed stale/skipped/failed summary remains science NO-GO",()=>{
 const a=P6_EXISTING_CONTROLLER_LANES.map((lane,i)=>
  reviewP6OneScheduledController(lane,[
   run(i+1,{conclusion:i===0?"failure":"skipped"})
  ],T));
 const x=summarizeP6ControllerHeartbeat(a,T);
 assert.equal(x.controllerProblemCount,1);
 assert.equal(x.status,"AUTONOMOUS_GITHUB_CONTROLLERS_NEED_ATTENTION_NO_GO");
 assert.equal(x.signedPhysicalFlightPreObserved,false);
 assert.equal(x.signed31DayB0062CalendarOrBudgetsObserved,false);
});

test("recent successful or skipped run does not hide multi-hour history gaps",()=>{
 const lane=P6_EXISTING_CONTROLLER_LANES[1];
 const recent=reviewP6OneScheduledController(lane,[
  run(9,{created:"2026-11-14T01:50:00Z"}),
  run(5,{created:"2026-11-13T20:00:00Z"}),
  run(7,{created:"2026-11-14T01:40:00Z"}),
 ],T);
 assert.equal(recent.state,"SCHEDULE_GATED_SKIPPED_NOT_A_FAILURE_OR_A_FLIGHT");
 assert.deepEqual(recent.historicalCadence,{
  observedIntervals:2,recentWindowOldestUtc:"2026-11-13T20:00:00Z",
  recentWindowNewestUtc:"2026-11-14T01:50:00Z",
  medianObservedGapMinutes:175,maxObservedGapMinutes:340,
  intervalsExceedingExpectedMax:1,newestObservedGapMinutes:10,
  latestAgeExceedsExpected:false,measuredActualWorkerLatency:false,
  exactMissingCronSlotsKnown:false
 });
 const all=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>i===1?recent:
  reviewP6OneScheduledController(l,[run(i+100)],T));
 const summary=summarizeP6ControllerHeartbeat(all,T);
 assert.equal(summary.controllerProblemCount,1);
 assert.equal(summary.controllerCurrentProblemCount,0);
 assert.equal(summary.controllerHistoricalGapCount,1);
 assert.equal(summary.status,"AUTONOMOUS_GITHUB_CONTROLLERS_NEED_ATTENTION_NO_GO");
 assert(formatP6ControllerHeartbeatHuman(summary).includes("340"));
 assert.equal(summary.paidPhase6Go,false);
});
test("single observation cannot establish cadence; strict exact gap and age boundaries",()=>{
 const lane=P6_EXISTING_CONTROLLER_LANES[2];
 const one=reviewP6OneScheduledController(lane,[run(1)],T);
 assert.equal(one.historicalCadence.observedIntervals,0);
 assert.equal(one.historicalCadence.maxObservedGapMinutes,null);
 const exactly=reviewP6OneScheduledController(lane,[
  run(1,{created:"2026-11-14T00:30:00Z"}),
  run(2,{created:"2026-11-13T23:00:00Z"})
 ],T);
 assert.equal(exactly.historicalCadence.intervalsExceedingExpectedMax,0);
 assert.equal(exactly.historicalCadence.latestAgeExceedsExpected,false);
 const over=reviewP6OneScheduledController(lane,[
  run(1,{created:"2026-11-14T00:29:59Z"}),
  run(2,{created:"2026-11-13T22:59:58Z"})
 ],T);
 assert.equal(over.historicalCadence.intervalsExceedingExpectedMax,1);
 assert.equal(over.state,"SCHEDULE_OBSERVATION_STALE");
 assert.equal(reviewP6OneScheduledController(lane,[],T).historicalCadence.latestAgeExceedsExpected,false);
});

test("primary expiry current-main pin, explicit apply, and actual scheduled job execution remain separate",async()=>{
 const enabled={...env(),P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",
  P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:ID,
  P5_PRIMARY_FIDS_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER"};
 const latest={...run(600,{conclusion:"success"}),run_attempt:1};
 const actual={id:601,run_id:600,head_sha:ID,run_attempt:1,name:"primary-fids-expiry",status:"completed",conclusion:"success",
  steps:[{name:"Verify exact main and execute only bounded primary FIDS expiry",status:"completed",conclusion:"success"}]};
 async function observe(patch={},row=latest,job=actual,body){
  const calls=[];
  const x=await readP6GithubAutoControllerHeartbeat({...enabled,...patch},{now:()=>new Date(T),fetcher:async(url,opts)=>{
   calls.push(url);assert.equal(opts.method,"GET");
   if(url.includes("/actions/runs/600/jobs?")){
    if(job===null)return {ok:false};
    return {ok:true,json:async()=>body??({total_count:1,jobs:[job]})};
   }
   const rows=url.includes("phase5-primary-fids-expiry-no-provider.yml")?(row?[row]:[]):[run(calls.length)];
   return {ok:true,json:async()=>({total_count:rows.length,workflow_runs:rows})};
  }});
  return {p:x.primaryFidsExpiry,attention:x.primaryFidsExpiryNeedsAttention,calls};
 }
 const good=await observe();
 assert.equal(good.p.state,"SCHEDULE_EXECUTED_EXPIRY_STEP_NOT_DELETION_PROOF");
 assert.equal(good.p.latestExecutedJobVerified,true);
 assert.equal(good.p.latestExecutedJobId,601);
 assert.equal(good.p.actualRetentionReceiptVerified,false);
 assert.equal(good.p.physicalDeletionVerified,false);
 assert.equal(good.p.retentionDeadlineGuaranteed,false);
 assert.equal(good.attention,false);assert.equal(good.calls.length,11);
 for(const [patch,row,job,state] of [
  [{P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:"c".repeat(40)},latest,actual,"SCHEDULE_APPROVED_MAIN_DRIFT"],
  [{P5_PRIMARY_FIDS_EXPIRY_APPROVAL:""},latest,actual,"SCHEDULE_APPLY_APPROVAL_MISSING"],
  [{},null,actual,"NO_SCHEDULE_RUN_OBSERVED"],
  [{},{...latest,head_sha:"c".repeat(40)},actual,"NO_SCHEDULE_RUN_ON_CURRENT_MAIN"],
  [{},{...latest,created_at:"2026-11-13T20:00:00Z"},actual,"SCHEDULE_OBSERVATION_STALE"],
  [{},{...latest,run_attempt:2},actual,"SCHEDULE_EXECUTION_NOT_SUCCESSFUL_FIRST_ATTEMPT"],
  [{},latest,{...actual,conclusion:"skipped"},"SCHEDULE_SUCCESS_WITHOUT_EXECUTED_EXPIRY_STEP"],
  [{},latest,{...actual,steps:[]},"SCHEDULE_SUCCESS_WITHOUT_EXECUTED_EXPIRY_STEP"],
  [{},latest,{...actual,run_id:999},"SCHEDULE_SUCCESS_WITHOUT_EXECUTED_EXPIRY_STEP"],
  [{},latest,{...actual,head_sha:"c".repeat(40)},"SCHEDULE_SUCCESS_WITHOUT_EXECUTED_EXPIRY_STEP"],
  [{},latest,{...actual,run_attempt:2},"SCHEDULE_SUCCESS_WITHOUT_EXECUTED_EXPIRY_STEP"],
  [{},latest,null,"SCHEDULE_JOB_EVIDENCE_UNAVAILABLE"]
 ]){
  const x=await observe(patch,row,job);
  assert.equal(x.p.state,state);assert.equal(x.p.latestExecutedJobVerified,false);assert.equal(x.attention,true);
 }
 for(const body of [{total_count:2,jobs:[actual]},{jobs:[actual]},
  {total_count:2,jobs:[actual,{...actual,id:602}]},
  {total_count:2,jobs:[actual,{...actual,name:"other"}]}]){
  const x=await observe({},latest,actual,body);assert.equal(x.p.latestExecutedJobVerified,false);assert.equal(x.attention,true);
 }
});

test("native primary schedule warning remains while exact current-main backup child is separately observed",async()=>{
 const e={...env(),P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",
  P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:ID,
  P5_PRIMARY_FIDS_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER"};
 const child={...run(700,{conclusion:"success",event:"workflow_dispatch",created:"2026-11-14T01:55:00Z"}),
  path:".github/workflows/phase5-primary-fids-expiry-no-provider.yml",display_title:"P5 PRIMARY BACKSTOP CHILD",run_attempt:1};
 const job={id:701,run_id:700,head_sha:ID,run_attempt:1,name:"primary-fids-expiry",
  status:"completed",conclusion:"success",completed_at:"2026-11-14T01:56:00Z",
  steps:[{name:"Verify exact main and execute only bounded primary FIDS expiry",status:"completed",conclusion:"success"}]};
 async function check(candidate=child,jobs=[job],total=jobs.length,nativeHead="c".repeat(40)){
  return readP6GithubAutoControllerHeartbeat(e,{now:()=>new Date(T),fetcher:async(url,opts)=>{
   assert.equal(opts.method,"GET");
   if(url.includes("/actions/runs/700/jobs?"))return {ok:true,json:async()=>({total_count:total,jobs})};
   if(url.includes("/actions/runs/600/jobs?"))return {ok:true,json:async()=>({total_count:1,jobs:[{...job,id:601,run_id:600}]})};
   if(url.includes("phase5-primary-fids-expiry-no-provider.yml")&&url.includes("event=workflow_dispatch"))
    return {ok:true,json:async()=>({total_count:1,workflow_runs:[candidate]})};
   if(url.includes("phase5-primary-fids-expiry-no-provider.yml"))
    return {ok:true,json:async()=>({total_count:1,workflow_runs:[{...run(600,{conclusion:"success"}),head_sha:nativeHead,run_attempt:1}]})};
   return {ok:true,json:async()=>({total_count:1,workflow_runs:[run(1)]})};
  }});
 }
 const x=await check();
 assert.equal(x.primaryFidsExpiry.state,"NO_SCHEDULE_RUN_ON_CURRENT_MAIN");
 assert.equal(x.primaryFidsExpiry.backup.state,"BACKSTOP_CHILD_STEP_RECENT_NOT_DELETION_PROOF");
 assert.equal(x.primaryFidsExpiry.backup.runId,700);
 assert.equal(x.primaryFidsExpiry.backup.jobId,701);
 assert.equal(x.primaryFidsExpiry.backup.actualRetentionReceiptVerified,false);
 assert.equal(x.primaryFidsExpiryNeedsAttention,true);
 assert.equal(x.activeNotifications.incidents.find(i=>i.lane==="PRIMARY_FIDS_EXPIRY")?.backupState,
  "BACKSTOP_CHILD_STEP_RECENT_NOT_DELETION_PROOF");
 const skipped=await check({...child,conclusion:"skipped"},[]);
 assert.equal(skipped.primaryFidsExpiry.backup.state,"BACKSTOP_CHILD_NOT_SUCCESSFUL");
 assert.equal(skipped.primaryFidsExpiry.backup.executedStepVerified,false);
 const fullChild={...child,display_title:"P5 FULL RETENTION BACKSTOP CHILD"};
 const other={...job,id:702,name:"phase7-expiry",steps:[{name:"Bounded derived research and temporary link due-only expiry",status:"completed",conclusion:"success"}]};
 const fullBackstop=await check(fullChild,[job,other]);
 assert.equal(fullBackstop.primaryFidsExpiry.backup.state,"BACKSTOP_CHILD_STEP_RECENT_NOT_DELETION_PROOF");
 assert.equal(fullBackstop.primaryFidsExpiry.backup.executedStepVerified,true);
 const invalidClock=await check(fullChild,[job,{...other,completed_at:"invalid"}]);
 assert.equal(invalidClock.primaryFidsExpiry.backup.state,"BACKSTOP_CHILD_TIME_UNVERIFIED");
 assert.equal(invalidClock.primaryFidsExpiry.backup.executedStepVerified,false);
 const nativeHealthy=await check(fullChild,[job,{...other,steps:[]}],2,ID);
 assert.equal(nativeHealthy.primaryFidsExpiry.state,"SCHEDULE_EXECUTED_EXPIRY_STEP_NOT_DELETION_PROOF");
 assert.ok(p6ActionableHeartbeatIncidents(nativeHealthy).some(i=>i.lane==="PRIMARY_FIDS_BACKSTOP"&&i.reason==="BACKSTOP_CHILD_STEP_UNVERIFIED"));
 for(const [jobs,total] of [[[job],2],[[job,{...other,id:job.id}],2],[[job,{...other,head_sha:"c".repeat(40)}],2],[[job,{...other,run_attempt:2}],2],[[job,{...other,name:job.name}],2],[[job,{...other,status:"in_progress",conclusion:null}],2],[[job,{...other,conclusion:"skipped"}],2],[[job,{...other,steps:[]}],2],[[job,{...other,steps:job.steps}],2],[[job,{...other,steps:[{...other.steps[0],conclusion:"skipped"}]}],2],[[job,{...other,steps:[...other.steps,...other.steps]}],2]]){
  const bad=await check(fullChild,jobs,total);assert.equal(bad.primaryFidsExpiry.backup.state,"BACKSTOP_CHILD_STEP_UNVERIFIED");
  assert.equal(bad.primaryFidsExpiry.backup.executedStepVerified,false);assert.equal(bad.primaryFidsExpiry.backup.actualRetentionReceiptVerified,false);
 }
});

test("fresh pending retention child gets one bounded exact terminal recheck; unknown or failed evidence still alerts",async()=>{
 const enabled={...env(),P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",
  P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:ID,P5_PRIMARY_FIDS_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER"};
 const child={...run(800,{event:"workflow_dispatch",created:"2026-11-14T01:59:59Z",status:"in_progress",conclusion:null}),
  path:".github/workflows/phase5-primary-fids-expiry-no-provider.yml",display_title:"P5 FULL RETENTION BACKSTOP CHILD",run_attempt:1};
 const complete={...child,status:"completed",conclusion:"success"};
 const job={id:801,run_id:800,head_sha:ID,run_attempt:1,name:"primary-fids-expiry",
  status:"completed",conclusion:"success",completed_at:"2026-11-14T02:00:35Z",
  steps:[{name:"Verify exact main and execute only bounded primary FIDS expiry",status:"completed",conclusion:"success"}]};
 const phase7={...job,id:802,name:"phase7-expiry",steps:[{name:"Bounded derived research and temporary link due-only expiry",status:"completed",conclusion:"success"}]};
 async function check({initial=child,refreshed=complete,jobs=[job,phase7],patch={},badClock=false}={}){
  let clock=Date.parse(T),historyReads=0,jobReads=0;const waits=[];
  const report=await readP6GithubAutoControllerHeartbeat({...enabled,...patch},{
   now:()=>new Date(clock),wait:async ms=>{waits.push(ms);clock+=badClock?180000:ms;},
   fetcher:async(url,opts)=>{
    assert.equal(opts.method,"GET");
    if(url.includes("/actions/runs/800/jobs?")){jobReads++;return {ok:true,json:async()=>({total_count:jobs.length,jobs})};}
    if(url.includes("phase5-primary-fids-expiry-no-provider.yml")&&url.includes("event=workflow_dispatch")){
     historyReads++;return {ok:true,json:async()=>({total_count:1,workflow_runs:[historyReads===1?initial:refreshed]})};
    }
    if(url.includes("phase5-primary-fids-expiry-no-provider.yml"))
     return {ok:true,json:async()=>({total_count:1,workflow_runs:[{...run(600,{conclusion:"success"}),head_sha:"c".repeat(40)}]})};
    return {ok:true,json:async()=>({total_count:1,workflow_runs:[run(1)]})};
   }});
  return {report,backup:report.primaryFidsExpiry.backup,actionable:p6ActionableHeartbeatIncidents(report),waits,historyReads,jobReads};
 }
 const recovered=await check();
 assert.deepEqual(recovered.waits,[60000]);assert.equal(recovered.historyReads,2);assert.equal(recovered.jobReads,1);
 assert.equal(recovered.backup.state,"BACKSTOP_CHILD_STEP_RECENT_NOT_DELETION_PROOF");
 assert.equal(recovered.backup.runId,800);assert.equal(recovered.backup.executedStepVerified,true);
 assert.equal(recovered.backup.actualRetentionReceiptVerified,false);assert.equal(recovered.backup.retentionDeadlineGuaranteed,false);
 assert.deepEqual(recovered.backup.pendingRecheck,{runId:800,initialObservedAtUtc:T,recheckedAtUtc:"2026-11-14T02:01:00.000Z"});
 assert.equal(recovered.report.primaryFidsExpiry.state,"NO_SCHEDULE_RUN_ON_CURRENT_MAIN");
 assert.equal(recovered.report.activeNotifications.incidentCount,1);assert.equal(recovered.actionable.length,0);
 assert.equal(recovered.report.paidPhase6Go,false);
 for(const [refreshed,state] of [
  [child,"BACKSTOP_CHILD_PENDING"],[{...complete,conclusion:"failure"},"BACKSTOP_CHILD_NOT_SUCCESSFUL"],
  [{...complete,id:803},"BACKSTOP_CHILD_RECHECK_IDENTITY_CHANGED"],
  [{...complete,created_at:"2026-11-14T02:00:00Z"},"BACKSTOP_CHILD_RECHECK_IDENTITY_CHANGED"],
  [{...complete,head_sha:"c".repeat(40)},"NO_BACKSTOP_CHILD_ON_CURRENT_MAIN"]
 ]){
  const x=await check({refreshed});assert.deepEqual(x.waits,[60000]);assert.equal(x.historyReads,2);
  assert.equal(x.jobReads,0);assert.equal(x.backup.state,state);assert.equal(x.backup.executedStepVerified,false);assert.equal(x.actionable.length,1);
 }
 const incomplete=await check({jobs:[{...job,steps:[]},phase7]});
 assert.equal(incomplete.backup.state,"BACKSTOP_CHILD_STEP_UNVERIFIED");assert.equal(incomplete.actionable.length,1);
 for(const args of [{initial:{...child,created_at:"2026-11-14T01:55:00Z"}},
  {initial:{...child,status:"unknown"}},{initial:{...child,conclusion:"failure"}},
  {initial:{...complete,conclusion:"failure"}},{patch:{P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:"c".repeat(40)}}]){
  const x=await check(args);assert.deepEqual(x.waits,[]);assert.equal(x.historyReads,1);assert.equal(x.jobReads,0);assert.equal(x.actionable.length,1);
 }
 const clock=await check({badClock:true});assert.deepEqual(clock.waits,[60000]);assert.equal(clock.historyReads,1);
 assert.equal(clock.backup.state,"BACKSTOP_CHILD_PENDING");assert.equal(clock.actionable.length,1);
});

test("native notification branch is dormant before activation and ignores old historical gaps",async()=>{
 const a=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,[run(i+100),run(i+200,{created:"2026-11-13T18:00:00Z"})],T));
 const report=summarizeP6ControllerHeartbeat(a,T);
 assert(report.controllerHistoricalGapCount>0);
 const result=await reviewP6ActiveStandaloneNotifications(report,env(),async()=>{throw Error("unexpected read")});
 assert.equal(result.collectionExpected,false);
 assert.equal(result.incidentCount,0);
});
test("armed current-main monitoring distinguishes executed step, skipped draw, missing parent evidence and safely pending",async()=>{
 const a=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,[run(i+100,{conclusion:"success"})],T));
 const report=summarizeP6ControllerHeartbeat(a,T);
 const jobsByLane={
  EARLY_DRAW:[["gated-exact-early-parent","Select max ONE genuinely due future parent under actual DB clock and existing serializable owner"]],
  SOURCE:[["separately-authorized-stored-source-children","Dispatch stored SOURCE exact children"],["separately-authorized-current-private-post-children","Dispatch current private POST exact children"],["separately-authorized-native-post-producer","Review and publish bounded current POST windows with independent readback"]],
  PRE:[["bounded-reviewed-real-pre","One signed bounded lease tick — original Stage14 and no paid provider"]],
  PRE_RECOVERY:[["reviewed-existing-queue-watchdog","Bounded existing V0087 reaper, UNKNOWN quarantines never replay"]],
  DAILY_PREPARE:[["protected-main-one-day-nonpaid","Prepare and publish at most one eligible independently reviewed future day"]],
  PRE_ENROLLMENT:[["enroll-current-signed-day",null],["enroll-current-signed-t24-day",null]],
  T24:[["current-private-native-t24","Current signed T24 packets through original Stage14 and independent V0081"]]
 };
 const arm={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"true"};
 const readers=patch=>async url=>{
  const id=Number(url.match(/runs\/(\d+)\/jobs/)[1]),lane=a.find(x=>x.mostRecentRun.id===id).lane;
  const jobs=jobsByLane[lane].map(([name,step],i)=>({id:1000+i,run_id:id,head_sha:ID,run_attempt:1,name,status:"completed",conclusion:"success",steps:step?[{name:step,status:"completed",conclusion:"success"}]:[]}));
  patch?.(lane,jobs);
  return {total_count:jobs.length,jobs};
 };
 const good=await reviewP6ActiveStandaloneNotifications(report,arm,readers());
 assert.equal(good.incidentCount,0);
 assert.equal(good.realDueDrawOrPreparationVerified,false);
 assert.equal(good.flightCollectionVerified,false);
 // A native schedule result must pass the same exact job census as an independent dispatch.
 for(const corrupt of [j=>{j[0].head_sha="c".repeat(40);},j=>{j[0].run_attempt=2;},j=>{j.push({...j[0],name:"another"});},j=>{j.push({...j[0],id:12345,status:"in_progress",conclusion:null});}]){
  const bad=await reviewP6ActiveStandaloneNotifications(report,arm,readers((lane,jobs)=>{if(lane==="PRE")corrupt(jobs);}));
  assert.deepEqual(bad.incidents.filter(i=>i.lane==="PRE").map(i=>i.reason),["JOB_EVIDENCE_INCOMPLETE"]);
  assert.equal(bad.incidentCount,1);assert.equal(bad.flightCollectionVerified,false);
 }
 const redactions={PRE:"One signed bounded lease tick — original Stage***4 and no paid provider",
  PRE_RECOVERY:"Bounded existing V***87 reaper, UNKNOWN quarantines never replay",
  T24:"Current signed T24 packets through original Stage***4 and independent V***8***"};
 const mask=(lane,jobs)=>{if(redactions[lane])jobs[0].steps[0].name=redactions[lane];};
 const masked=await reviewP6ActiveStandaloneNotifications(report,arm,readers(mask));
 assert.equal(masked.incidentCount,0);
 assert.equal(masked.flightCollectionVerified,false);
 const wrong=await reviewP6ActiveStandaloneNotifications(report,arm,readers((lane,jobs)=>{
  mask(lane,jobs);
  if(lane==="PRE")jobs[0].steps[0].name="***";
  if(lane==="PRE_RECOVERY")jobs[0].steps[0].conclusion="failure";
  if(lane==="T24")jobs[0].steps.push({...jobs[0].steps[0]});
 }));
 assert.equal(wrong.incidentCount,3);
 const independent=Object.fromEntries(Object.entries(jobsByLane).map(([lane,required])=>{
  const jobs=required.map(([name,step])=>({name,status:"completed",conclusion:"success",steps:step?[{name:step,status:"completed",conclusion:"success"}]:[]}));
  mask(lane,jobs);
  return [lane,{state:"INDEPENDENT_WORKER_JOBS_OBSERVED_NOT_COLLECTION_PROOF",runId:1000,jobs}];
 }));
 const checked=await reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:independent},arm,async()=>{throw Error("unexpected read")});
 assert.equal(checked.incidentCount,0);
 assert.equal(checked.flightCollectionVerified,false);

 const bad=await reviewP6ActiveStandaloneNotifications(report,arm,readers((lane,jobs)=>{
  if(lane==="EARLY_DRAW")jobs[0].steps[0].conclusion="skipped";
  if(lane==="SOURCE")jobs[0].steps.push({name:"Parent outcome MISSING_EVIDENCE",status:"completed",conclusion:"success"});
  if(lane==="DAILY_PREPARE")jobs[0].conclusion="skipped";
 }));
 assert.equal(bad.incidentCount,3);
 assert(bad.incidents.some(i=>i.lane==="EARLY_DRAW"));
 assert(bad.incidents.some(i=>i.reason==="PARENT_REPORTED_HOLD_OR_MISSING_EVIDENCE"));
 assert(bad.incidents.some(i=>i.lane==="DAILY_PREPARE"));
 const pending=structuredClone(report);
 pending.controllerStates.find(x=>x.lane==="PRE").mostRecentRun.status="in_progress";
 const missing=pending.controllerStates.find(x=>x.lane==="EARLY_DRAW");
 missing.historicalCadence.latestAgeExceedsExpected=true;
 const x=await reviewP6ActiveStandaloneNotifications(pending,arm,readers());
 assert.equal(x.incidentCount,1);
 assert.equal(x.incidents[0].reason,"SCHEDULE_MISSING_OR_STALE");
 const drift=structuredClone(report);
 drift.controllerStates.find(x=>x.lane==="T24").mostRecentRun.headSha="c".repeat(40);
 const y=await reviewP6ActiveStandaloneNotifications(drift,arm,readers());
 assert.equal(y.incidents[0].reason,"CURRENT_MAIN_EXECUTION_NOT_OBSERVED");
 assert.equal(y.providerCalls,0);
 assert.equal(y.dispatches,0);
});

test("direct recovery observation preserves distinct exact terminal, carried, HOLD and native gap evidence",async()=>{
 const e={...env(),P6_ROLLING_DIRECT_RECOVERY_ENABLED:"1",P6_ROLLING_DIRECT_RECOVERY_SINCE_UTC:"2026-11-14T01:00:00.000Z"};
 const child={...run(850,{conclusion:"success",event:"workflow_dispatch",created:"2026-11-14T01:55:00Z"}),
  run_attempt:1,path:".github/workflows/phase6-direct-recovery-tick.yml",display_title:"P6 DIRECT RECOVERY TICK"};
 const mk=(name,conclusion="success")=>({name,status:"completed",conclusion});
 const job={id:851,run_id:850,head_sha:ID,run_attempt:1,name:"direct-protected-recovery-tick",status:"completed",conclusion:"success"};
 const reader=(mode="TERMINAL",patch={},extra=[])=>async url=>{
  if(url.includes("/jobs?")){
   const p={...job,steps:[mk("Execute one direct recovery wave and reconcile exact parent ACKs"),mk("Preserve direct terminal operational receipt"),
    mk("Direct outcome TERMINAL_PARENT_ACKS_RECONCILED",mode==="TERMINAL"?"success":"skipped"),mk("Direct outcome PREFLIGHT_HOLD_NO_POST",mode==="PREFLIGHT_HOLD"?"success":"skipped"),
    mk("Direct outcome KNOWN_ACTIVE_PARENT_ACKS_CARRIED",mode==="CARRIED"?"success":"skipped")]};
   const jobs=[p,...["offline-direct-recovery","direct-readonly-verify"].map((name,i)=>({...job,id:852+i,name,conclusion:"skipped",steps:[]}))];
   return {total_count:3,jobs};
  }
  const rows=[{...child,...patch},...extra];
  return {total_count:rows.length,workflow_runs:rows};
 };
 for(const [mode,state,recent] of [["TERMINAL","DIRECT_RECOVERY_TERMINAL_STEP_OBSERVED_NOT_COLLECTION_PROOF",true],["CARRIED","DIRECT_RECOVERY_KNOWN_ACTIVE_MARKER_OBSERVED_NOT_TERMINAL_PROOF",true],
 ["PREFLIGHT_HOLD","DIRECT_RECOVERY_PREFLIGHT_HOLD_REVIEW",false],["BROKEN","DIRECT_RECOVERY_RESULT_MARKER_REVIEW",false]]){
  const o=await observeP6DirectRecovery(e,reader(mode),T);assert.equal(o.state,state);assert.equal(o.recentOperationalTick,recent);
  assert.equal(o.terminalParentAcknowledgementsProven,false);assert.equal(o.collectionProven,false);assert.equal(o.actualExternalCronAttributionProven,false);
 }
 assert.equal((await observeP6DirectRecovery(e,reader("TERMINAL",{head_sha:"c".repeat(40)}),T)).state,"DIRECT_RECOVERY_PIN_DRIFT");
 assert.equal((await observeP6DirectRecovery(e,reader("TERMINAL",{},[{...child,id:800,created_at:"2026-11-14T01:40:00Z",conclusion:"failure"}]),T)).state,"DIRECT_RECOVERY_PRIOR_ATTEMPT_REVIEW");
 assert.equal((await observeP6DirectRecovery(e,reader("TERMINAL",{created_at:"2026-11-14T01:30:00Z"}),T)).state,"DIRECT_RECOVERY_STALE");
 assert.equal((await observeP6DirectRecovery(env(),async()=>{throw Error("must stay disabled")},T)).state,"DIRECT_RECOVERY_DISABLED");
});

test("new independent wake: a red mixed SOURCE/POST parent reports only the actual failed job; cron gaps remain visible",async()=>{
 const old=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,[run(i+100,{conclusion:"success",created:"2026-11-13T18:00:00Z"})],T));
 const report=summarizeP6ControllerHeartbeat(old,T);
 const arm={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"true",P6_ROLLING_CONTROLLER_ENABLED:"1",P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0"};
 const source=old.find(x=>x.lane==="SOURCE");
 const row={...run(900,{event:"workflow_dispatch",conclusion:"failure",created:"2026-11-14T01:59:00Z"}),path:".github/workflows/"+source.workflow,run_attempt:1};
 const jobs=[["separately-authorized-stored-source-children","Dispatch stored SOURCE exact children","success"],
 ["separately-authorized-current-private-post-children","Dispatch current private POST exact children","success"],
 ["separately-authorized-native-post-producer","Review and publish bounded current POST windows with independent readback","failure"]].map(([name,step,conclusion],i)=>({id:901+i,run_id:900,head_sha:ID,run_attempt:1,name,status:"completed",conclusion,steps:[{name:step,status:"completed",conclusion}]}));
 const obs=await observeP6IndependentDispatches(report,arm,async url=>{
  if(url.includes("runs/900/jobs"))return {total_count:jobs.length,jobs};
  if(url.includes(source.workflow))return {total_count:999,workflow_runs:[row]};
  if(url.includes("phase5-cd-github-bounded-pre-tick"))throw Error("unavailable lane");
  return {workflow_runs:[]};
 });
 assert.equal(obs.SOURCE.runId,900);
 assert.equal(obs.PRE.state,"INDEPENDENT_WORKER_READ_UNAVAILABLE");
 const x=await reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:obs},arm,async()=>{throw Error("unexpected read")});
 assert.deepEqual(x.incidents.filter(i=>i.lane==="SOURCE").map(i=>i.job),["separately-authorized-native-post-producer"]);
 assert.equal(x.incidents.find(i=>i.job==="separately-authorized-native-post-producer").affectedRoute,"POST");
 // One valid sibling ACK must not hide the missing signed-day warning.
 const partial=structuredClone(obs);
 const post=partial.SOURCE.jobs.find(j=>j.name==="separately-authorized-current-private-post-children");
 post.steps.push({name:"Parent outcome ACKNOWLEDGED_NOT_PAID_RECEIPT",status:"completed",conclusion:"success"},
  {name:"Parent partial MISSING_EVIDENCE",status:"completed",conclusion:"success"});
 const mixed=await reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:partial},arm,async()=>{throw Error("unexpected read")});
 assert(mixed.incidents.some(i=>i.job===post.name&&i.affectedRoute==="POST"&&i.reason==="PARENT_REPORTED_HOLD_OR_MISSING_EVIDENCE"));
 assert(x.incidents.some(i=>i.lane==="PRE"));
 assert.equal(report.controllerStates.find(x=>x.lane==="SOURCE").state,"SCHEDULE_OBSERVATION_STALE");
 assert.equal(x.flightCollectionVerified,false);
});

test("explicit actor-only preflight is disarmed even during paid production and does not reach paid step",()=>{
 const workflow=readFileSync(new URL("../.github/workflows/phase5-one-signed-day-source-child-dispatch.yml",import.meta.url),"utf8");
 const start=workflow.indexOf("      - name: Admission for real actor preflight ONLY (no paid capability)");
 const end=workflow.indexOf("      - uses: actions/setup-node@v4",start);
 assert(start>=0&&end>start);
 const section=workflow.slice(start,end);
 assert(section.includes("inputs.confirm == 'ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER'"));
 assert(section.includes("V39_PHASE6_PROCESS_ARMED: '0'"));
 assert(section.includes("AERODATABOX_API_KEY: ''"));
 assert(section.includes("RAPIDAPI_KEY: ''"));
 const paid=workflow.slice(workflow.indexOf("      - name: Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child"));
 assert(paid.startsWith("      - name: Authenticate real private PG16"));
 assert(paid.split("\n").slice(0,3).join("\n").includes("inputs.confirm == 'ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET'"));
});

test("fresh independent pending is identified but never treated as execution or collection",async()=>{
 const old=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,[run(i+100,{conclusion:"success",created:"2026-11-13T18:00:00Z"})],T));
 const report=summarizeP6ControllerHeartbeat(old,T),source=old.find(x=>x.lane==="SOURCE");
 const arm={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"true",P6_ROLLING_CONTROLLER_ENABLED:"1",P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0"};
 const row={...run(909,{event:"workflow_dispatch",created:"2026-11-14T01:59:00Z"}),status:"in_progress",conclusion:null,path:".github/workflows/"+source.workflow,run_attempt:1};
 const obs=await observeP6IndependentDispatches(report,arm,async url=>({workflow_runs:url.includes(source.workflow)?[row]:[]}));
 assert.equal(obs.SOURCE.state,"INDEPENDENT_WORKER_RECENT_PENDING_NOT_EXECUTION_PROOF");
 const x=await reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:obs},arm,async()=>{throw Error("unexpected read")});
 assert.equal(x.incidents.find(i=>i.lane==="SOURCE").reason,"INDEPENDENT_WORKER_PENDING_RECHECK_REQUIRED");assert.equal(x.flightCollectionVerified,false);
});

test("explicitly paused paid SOURCE/POST skips are reported separately, not as worker errors; failures still alert",async()=>{
 const old=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,[run(i+100,{conclusion:"success",created:"2026-11-13T18:00:00Z"})],T));
 const report=summarizeP6ControllerHeartbeat(old,T);
 const sourceJobs=[
  {name:"separately-authorized-stored-source-children",status:"completed",conclusion:"skipped",steps:[]},
  {name:"separately-authorized-current-private-post-children",status:"completed",conclusion:"skipped",steps:[]},
  {name:"separately-authorized-native-post-producer",status:"completed",conclusion:"success",steps:[{name:"Review and publish bounded current POST windows with independent readback",status:"completed",conclusion:"success"}]}
 ];
 const r={...report,independentDispatchObservations:{SOURCE:{state:"INDEPENDENT_WORKER_JOBS_OBSERVED_NOT_COLLECTION_PROOF",runId:900,jobs:sourceJobs}}};
 const arm={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"true",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false"};
 const read=async()=>{throw Error("unavailable")};
 const paused=await reviewP6ActiveStandaloneNotifications(r,arm,read);
 assert.equal(paused.incidents.filter(i=>i.lane==="SOURCE").length,0);
 assert.equal(paused.intentionalPauses.length,2);
 assert.equal(paused.flightCollectionVerified,false);
 assert(paused.incidents.some(i=>i.lane==="EARLY_DRAW"));
 const enabled=await reviewP6ActiveStandaloneNotifications(r,{...arm,P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"},read);
 assert.equal(enabled.incidents.filter(i=>i.lane==="SOURCE").length,1);
 assert.equal(enabled.intentionalPauses.length,1);
 sourceJobs[0].conclusion="failure";
 const failed=await reviewP6ActiveStandaloneNotifications(r,arm,read);
 assert.equal(failed.incidents.filter(i=>i.lane==="SOURCE").length,1);
 assert.equal(failed.intentionalPauses.length,1);
});

test("F041/T044: exact prior-main EARLY_DRAW execution permits bounded handover notice, never current execution proof",async()=>{
 const at="2026-11-26T12:12:52.000Z",previous="a".repeat(40);
 const assessments=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,[
  {...run(i+100,{conclusion:"success",created:"2026-11-26T00:22:42Z"}),head_sha:previous}],at));
 const report=summarizeP6ControllerHeartbeat(assessments,at),early=assessments.find(x=>x.lane==="EARLY_DRAW");
 const arm={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"true",P6_ROLLING_CONTROLLER_ENABLED:"1",P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0"};
 const row={...run(900,{event:"workflow_dispatch",conclusion:"success",created:"2026-11-26T08:38:48Z"}),head_sha:previous,
  path:".github/workflows/"+early.workflow,run_attempt:1};
 const job={id:901,run_id:900,head_sha:previous,run_attempt:1,name:"gated-exact-early-parent",status:"completed",conclusion:"success",completed_at:"2026-11-26T08:39:14Z",
  steps:[{name:"Select max ONE genuinely due future parent under actual DB clock and existing serializable owner",status:"completed",conclusion:"success"}]};
 const commit={sha:ID,committer:{date:"2026-11-26T11:40:12Z"},parents:[{sha:previous}]};
 const reader=(rows=[row],head=commit,j=job)=>async url=>{
  if(url.includes("/git/commits/"))return head;
  if(url.includes("/runs/900/jobs"))return {total_count:1,jobs:[j]};
  if(url.includes(early.workflow))return {workflow_runs:rows};
  return {workflow_runs:[]};
 };
 const obs=await observeP6IndependentDispatches(report,arm,reader());
 assert.equal(obs.EARLY_DRAW.state,"PREVIOUS_MAIN_EARLY_DRAW_EXECUTED_AWAIT_CURRENT_SLOT");
 assert.equal(obs.EARLY_DRAW.recheckByUtc,"2026-11-26T12:42:00.000Z");
 assert.equal(obs.EARLY_DRAW.currentExecutableVerified,false);
 const x=await reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:obs},arm,async()=>{throw Error("unavailable")});
 assert.equal(x.incidents.filter(i=>i.lane==="EARLY_DRAW").length,0);
 assert.equal(x.handoverPending.length,1);assert.equal(x.realDueDrawOrPreparationVerified,false);assert.equal(x.flightCollectionVerified,false);
 for(const read of [reader([row],{...commit,parents:[{sha:"c".repeat(40)}]}),reader([row],commit,{...job,conclusion:"failure"}),
  reader([row],commit,{...job,steps:[]}),reader([row,{...row,id:902,head_sha:ID,status:"completed",conclusion:"failure",created_at:"2026-11-26T12:10:00Z"}])]){
  const o=await observeP6IndependentDispatches(report,arm,read);
  assert.notEqual(o.EARLY_DRAW?.state,"PREVIOUS_MAIN_EARLY_DRAW_EXECUTED_AWAIT_CURRENT_SLOT");
 }
 const late={...report,observedAtGithubRunnerUtc:"2026-11-26T12:42:00.000Z"};
 const expired=await observeP6IndependentDispatches(late,arm,reader());
 assert.notEqual(expired.EARLY_DRAW?.state,"PREVIOUS_MAIN_EARLY_DRAW_EXECUTED_AWAIT_CURRENT_SLOT");
 const oldNotice=await reviewP6ActiveStandaloneNotifications({...late,independentDispatchObservations:obs},arm,async()=>{throw Error("unavailable")});
 assert(oldNotice.incidents.some(i=>i.lane==="EARLY_DRAW"));assert.equal(oldNotice.handoverPending.length,0);
});

test("T052 paid route configuration remains explicit when arm is off or unknown, without inventing execution evidence",async()=>{
 const base={...env(),P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false"};
 for(const expected of ["true","false",undefined]){
  const config=summarizeP6PaidRouteConfiguration({...base,P6_HEARTBEAT_COLLECTION_EXPECTED:expected});
  assert.equal(config.status,"BOTH_PAID_PARENTS_EXPLICITLY_PAUSED");
  assert.equal(config.collectionVerified,false);
  assert.equal(config.routes.every(x=>x.configuration==="EXPLICITLY_PAUSED"&&!x.collectionVerified),true);
 }
 const absent=summarizeP6PaidRouteConfiguration({...base,P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:undefined});
 assert.equal(absent.status,"PAID_PARENT_CONFIGURATION_INCOMPLETE");
 const one=summarizeP6PaidRouteConfiguration({...base,P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"});
 assert.equal(one.status,"ONE_PAID_PARENT_EXPLICITLY_PAUSED");
 const both={...base,P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true",P6_PRIVATE_POST_PARENT_ENABLED:"true"};
 assert.equal(summarizeP6PaidRouteConfiguration(both).status,"PAID_PARENTS_ENABLED_ARM_NOT_CONFIRMED");
 assert.equal(summarizeP6PaidRouteConfiguration({...both,P6_HEARTBEAT_COLLECTION_EXPECTED:"true"}).status,"PAID_PARENTS_ENABLED_COLLECTION_NOT_PROVED");
 const report=await reviewP6ActiveStandaloneNotifications({}, {...base,P6_HEARTBEAT_COLLECTION_EXPECTED:"false"},async()=>{throw Error("MUST_NOT_READ");});
 assert.equal(report.paidRouteConfiguration.status,"BOTH_PAID_PARENTS_EXPLICITLY_PAUSED");
 assert.equal(report.flightCollectionVerified,false);
});

test("F041/T052: exact current-main daily preparation skip under explicit pause, never missing or executed work",async()=>{
 const a=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,[run(i+100,{conclusion:"success",created:"2026-11-13T18:00:00Z"})],T));
 const report=summarizeP6ControllerHeartbeat(a,T),daily=a.find(x=>x.lane==="DAILY_PREPARE");
 const arm={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"true",P6_ROLLING_CONTROLLER_ENABLED:"1",P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false"};
 const row={...run(950,{event:"workflow_dispatch",conclusion:"skipped",created:"2026-11-14T01:59:00Z"}),path:".github/workflows/"+daily.workflow,run_attempt:1};
 const job={id:951,run_id:950,head_sha:ID,run_attempt:1,name:"protected-main-one-day-nonpaid",status:"completed",conclusion:"skipped",steps:[]};
 const read=(rows=[row],jobs=[job],total=jobs.length)=>async url=>{
  if(url.includes("/runs/950/jobs"))return {total_count:total,jobs};
  if(url.includes(daily.workflow))return {workflow_runs:rows};
  return {workflow_runs:[]};
 };
 const obs=await observeP6IndependentDispatches(report,arm,read());
 assert.equal(obs.DAILY_PREPARE.runId,950);
 const verify=async(e,o)=>reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:o},e,async()=>{throw Error("no schedule evidence")});
 const paused=await verify(arm,obs);
 assert.equal(paused.incidents.filter(i=>i.lane==="DAILY_PREPARE").length,0);
 assert.deepEqual(paused.intentionalPauses.filter(i=>i.lane==="DAILY_PREPARE"),[{lane:"DAILY_PREPARE",job:job.name,runId:950,reason:"EXPLICIT_DAILY_PREPARATION_PAUSE_NOT_EXECUTION"}]);
 assert.equal(paused.realDueDrawOrPreparationVerified,false);
 assert.equal(paused.flightCollectionVerified,false);
 assert.equal(paused.providerCalls,0);
 for(const e of [{...arm,P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true"},{...arm,P6_NONPAID_SOURCE_SCHEDULE_ENABLED:undefined}]){
  const o=await observeP6IndependentDispatches(report,e,read());
  assert((await verify(e,o)).incidents.some(i=>i.lane==="DAILY_PREPARE"));
 }
 for(const reader of [read([],[]),read([row],[{...job,head_sha:"c".repeat(40)}]),read([row],[{...job,conclusion:"failure"}]),read([row],[job],2),read([row],[{...job,steps:[{name:"unexpected"}]}]),read([{...row,id:952,created_at:"2026-11-14T02:00:00Z",status:"in_progress",conclusion:null},row])]){
  const o=await observeP6IndependentDispatches(report,arm,reader);
  assert((await verify(arm,o)).incidents.some(i=>i.lane==="DAILY_PREPARE"));
 }
 const scheduled=structuredClone(report),d=scheduled.controllerStates.find(x=>x.lane==="DAILY_PREPARE");
 d.historicalCadence.latestAgeExceedsExpected=false;
 d.mostRecentRun={...d.mostRecentRun,id:950,headSha:ID,status:"completed",conclusion:"skipped"};
 const sr=await reviewP6ActiveStandaloneNotifications(scheduled,arm,read());
 assert.equal(sr.incidents.filter(i=>i.lane==="DAILY_PREPARE").length,0);
 assert.equal(sr.intentionalPauses.find(i=>i.lane==="DAILY_PREPARE").reason,"EXPLICIT_DAILY_PREPARATION_PAUSE_NOT_EXECUTION");
});

// F034/F041: no partially returned independent job inventory can supersede
// the native schedule warning or conceal a newer uncertain worker result.
test("independent dispatch requires a complete unique exact-main job set before accepting worker evidence",async()=>{
 const assessments=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,[run(i+100,{conclusion:"success",created:"2026-11-13T18:00:00Z"})],T));
 const report=summarizeP6ControllerHeartbeat(assessments,T),source=assessments.find(x=>x.lane==="SOURCE");
 const arm={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"true",P6_ROLLING_CONTROLLER_ENABLED:"1",P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0"};
 const newer={...run(990,{event:"workflow_dispatch",conclusion:"success",created:"2026-11-14T01:59:00Z"}),path:".github/workflows/"+source.workflow,run_attempt:1};
 const older={...newer,id:980,created_at:"2026-11-14T01:50:00Z"};
 const jobs=id=>[
 ["separately-authorized-stored-source-children","Dispatch stored SOURCE exact children"],
 ["separately-authorized-current-private-post-children","Dispatch current private POST exact children"],
 ["separately-authorized-native-post-producer","Review and publish bounded current POST windows with independent readback"]
 ].map(([name,step],i)=>({id:id*10+i,run_id:id,head_sha:ID,run_attempt:1,name,status:"completed",conclusion:"success",steps:[{name:step,status:"completed",conclusion:"success"}]}));
 const complete=jobs(990),olderReads=[];
 const reader=body=>async url=>{
  if(url.includes("/runs/990/jobs"))return body;
  if(url.includes("/runs/980/jobs")){olderReads.push(url);return {total_count:3,jobs:jobs(980)};}
  if(url.includes(source.workflow))return {total_count:2,workflow_runs:[newer,older]};
  return {total_count:0,workflow_runs:[]};
 };
 const good=await observeP6IndependentDispatches(report,arm,reader({total_count:3,jobs:complete}));assert.equal(good.SOURCE.runId,990);
 const bad=[{jobs:complete},{total_count:4,jobs:complete},{total_count:3,jobs:[complete[0],complete[1],{...complete[2],id:complete[0].id}]},{total_count:3,jobs:[complete[0],complete[1],{...complete[2],head_sha:"c".repeat(40)}]},{total_count:3,jobs:[complete[0],complete[1],{...complete[2],run_attempt:2}]},{total_count:2,jobs:complete.slice(0,2)},{total_count:3,jobs:[complete[0],complete[1],{...complete[2],status:"in_progress",conclusion:null}]}];
 for(const x of bad){
  const observed=await observeP6IndependentDispatches(report,arm,reader(x));assert.equal(observed.SOURCE.state,"INDEPENDENT_WORKER_READ_UNAVAILABLE");
  const notices=await reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:observed},arm,async()=>{throw Error("unavailable");});
  assert(notices.incidents.some(i=>i.lane==="SOURCE"));assert.equal(notices.flightCollectionVerified,false);
 }
 assert.equal(olderReads.length,0);
 const unrelated={...complete[0],name:"offline-verification-only"};
 const fallback=await observeP6IndependentDispatches(report,arm,reader({total_count:1,jobs:[unrelated]}));assert.equal(fallback.SOURCE.runId,980);assert.equal(olderReads.length,1);
});

// F034/F041: the old pre-observer's five-to-ten additional GETs were not
// used by the incident classifier. The exact workflow now only offsets
// its read-only observation. Exercise the actual Bash, without sleeping,
// making network calls, or changing any worker or scientific clocks.
test("one bounded heartbeat-only offset replaces redundant pre-observation and preserves failure exit",()=>{
 const workflow=readFileSync(new URL("../.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml",import.meta.url),"utf8");
 const begin=workflow.indexOf('          if [ "$P6_CONTROLLER_HEARTBEAT_CONFIRM" = PREVIEW_ROLLING_CONTROLLER_READONLY_NO_PROVIDER_NO_DISPATCH ]; then');
 const end=workflow.indexOf("      - name: Preserve independent exact window readback",begin);
 assert(begin>=0&&end>begin);
 const body=workflow.slice(begin,end).split("\n").map(x=>x.replace(/^ {10}/,"")).join("\n");
 const active={GITHUB_EVENT_NAME:"workflow_dispatch",P6_CONTROLLER_HEARTBEAT_CONFIRM:"READONLY_GITHUB_CONTROLLER_HEALTH_NO_PROVIDER_NO_GO",
  P6_HEARTBEAT_COLLECTION_EXPECTED:"true",P6_ROLLING_CONTROLLER_ENABLED:"1",P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0",MOCK_NODE_STATUS:"0"};
 const runCase=(patch={})=>spawnSync("bash",["-c",
  'set -Eeuo pipefail\nsleep(){ printf "WAIT:%s\\n" "$*"; }\nnode(){ printf "NODE:%s\\n" "$*"; return "$MOCK_NODE_STATUS"; }\n'+body],{
   encoding:"utf8",env:{PATH:process.env.PATH,...active,...patch},timeout:2000});
 const good=runCase();
 assert.equal(good.status,0);assert.match(good.stdout,/^WAIT:35\nNODE:scripts\/v39_phase6_github_controller_heartbeat_v39\.mjs\n/);
 assert.equal((good.stdout.match(/WAIT:/g)??[]).length,1);
 assert.equal((good.stdout.match(/NODE:/g)??[]).length,1);
 // During explicit paid disarm SOURCE, PRE_RECOVERY and DAILY_PREPARE
 // remain independently observed. Their sibling starts need the same offset.
 const paused=runCase({P6_HEARTBEAT_COLLECTION_EXPECTED:"false"});
 assert.equal(paused.status,0);assert.match(paused.stdout,/^WAIT:35\nNODE:/);
 assert.equal((paused.stdout.match(/WAIT:/g)??[]).length,1);
 const pausedFailure=runCase({P6_HEARTBEAT_COLLECTION_EXPECTED:"false",MOCK_NODE_STATUS:"2"});
 assert.equal(pausedFailure.status,2);assert.match(pausedFailure.stdout,/WAIT:35/);
 assert.doesNotMatch(pausedFailure.stdout,/PHASE6_GITHUB_AUTO_HEARTBEAT_OBSERVED_NO_PROVIDER_NO_DB_NO_GO/);
 for(const off of [{GITHUB_EVENT_NAME:"schedule",P6_CONTROLLER_HEARTBEAT_CONFIRM:""},
   {P6_HEARTBEAT_COLLECTION_EXPECTED:""},{P6_HEARTBEAT_COLLECTION_EXPECTED:"unknown"},
   {P6_ROLLING_CONTROLLER_ENABLED:"0"},{P6_ROLLING_DIRECT_RECOVERY_ENABLED:"1"}]){
  const result=runCase(off);assert.equal(result.status,0);assert.doesNotMatch(result.stdout,/WAIT:/);
  assert.match(result.stdout,/NODE:scripts\/v39_phase6_github_controller_heartbeat_v39\.mjs/);
 }
 for(const [confirm,script] of [
  ["PREVIEW_ROLLING_CONTROLLER_READONLY_NO_PROVIDER_NO_DISPATCH","v39_phase6_rolling_github_preview_v39.mjs"],
  ["READONLY_FAILED_ROLLING_CUSTODY_NO_REPLAY_NO_PROVIDER","v39_phase6_rolling_failure_readback_v39.mjs"],
  ["READONLY_TERMINAL_ROLLING_WINDOW_CUSTODY_NO_PROVIDER_NO_GO","v39_phase6_rolling_window_terminal_readback_v39.mjs"]]){
  const result=runCase({P6_CONTROLLER_HEARTBEAT_CONFIRM:confirm});assert.equal(result.status,0);
  assert.doesNotMatch(result.stdout,/WAIT:/);assert(result.stdout.includes("NODE:scripts/"+script));
 }
 const failed=runCase({MOCK_NODE_STATUS:"2"});
 assert.equal(failed.status,2);assert.match(failed.stdout,/WAIT:35/);
 assert.doesNotMatch(failed.stdout,/PHASE6_GITHUB_AUTO_HEARTBEAT_OBSERVED_NO_PROVIDER_NO_DB_NO_GO/);
 assert(!workflow.includes("continue-on-error: true"));
 assert(!workflow.includes("phase6_heartbeat_recent_worker_observation.mjs"));
});

// F034/F041: the actual rolling relay remains enabled during paid disarm.
 // Current-main target job execution is independent of the paid arm.
test("disarmed rolling heartbeat observes nonpaid workers and exact pauses without suppressing real failures",async()=>{
 const assessments=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,[run(i+100,{conclusion:"success",created:"2026-11-13T18:00:00Z"})],T));
 const report=summarizeP6ControllerHeartbeat(assessments,T);
 const paused={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"false",P6_ROLLING_CONTROLLER_ENABLED:"1",
  P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",
  P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false"};
 const laneDefs={
  SOURCE:{id:970,conclusion:"success",jobs:[
   ["separately-authorized-stored-source-children",null,"skipped"],
   ["separately-authorized-current-private-post-children",null,"skipped"],
   ["separately-authorized-native-post-producer","Review and publish bounded current POST windows with independent readback","success"]]},
  PRE_RECOVERY:{id:971,conclusion:"success",jobs:[["reviewed-existing-queue-watchdog","Bounded existing V0087 reaper, UNKNOWN quarantines never replay","success"]]},
  DAILY_PREPARE:{id:972,conclusion:"skipped",jobs:[["protected-main-one-day-nonpaid",null,"skipped"]]}
 };
 const calls=[];
 const reader=(failure=false,incomplete=false)=>async url=>{
  calls.push(url);
  for(const [lane,def] of Object.entries(laneDefs)){
   const c=assessments.find(x=>x.lane===lane);
   if(url.includes("/runs/"+def.id+"/jobs")){
    const jobs=def.jobs.map(([name,step,conclusion],i)=>{
     const value=failure&&lane==="PRE_RECOVERY"?"failure":conclusion;
     return {id:def.id*10+i,run_id:def.id,head_sha:ID,run_attempt:1,name,status:"completed",conclusion:value,
      steps:step?[{name:step,status:"completed",conclusion:value}]:[]};
    });
    return {total_count:jobs.length+(incomplete&&lane==="PRE_RECOVERY"?1:0),jobs};
   }
   if(url.includes(c.workflow)){
    const row={...run(def.id,{event:"workflow_dispatch",conclusion:failure&&lane==="PRE_RECOVERY"?"failure":def.conclusion,created:"2026-11-14T01:59:00Z"}),
     path:".github/workflows/"+c.workflow,run_attempt:1};
    return {total_count:1,workflow_runs:[row]};
   }
  }
  throw Error("unexpected lane read");
 };
 const verify=(e,o)=>reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:o},e,async()=>{throw Error("no native fallback evidence")});
 const good=await observeP6IndependentDispatches(report,paused,reader());
 assert.deepEqual(Object.keys(good).sort(),["DAILY_PREPARE","PRE_RECOVERY","SOURCE"]);
 assert.equal(calls.length,6);
 const quiet=await verify(paused,good);
 assert.equal(quiet.incidentCount,0);assert.equal(quiet.intentionalPauses.length,3);
 assert.equal(quiet.collectionExpected,false);assert.equal(quiet.flightCollectionVerified,false);
 assert.equal(quiet.databaseReads,0);assert.equal(quiet.databaseWrites,0);assert.equal(quiet.providerCalls,0);assert.equal(quiet.dispatches,0);
 assert.equal(report.controllerStates.find(x=>x.lane==="SOURCE").state,"SCHEDULE_OBSERVATION_STALE");
 const failed=await verify(paused,await observeP6IndependentDispatches(report,paused,reader(true)));
 assert(failed.incidents.some(i=>i.lane==="PRE_RECOVERY"&&i.reason==="INDEPENDENT_WORKER_FAILED_SKIPPED_OR_UNVERIFIED"));
 const partial=await observeP6IndependentDispatches(report,paused,reader(false,true));
 assert.equal(partial.PRE_RECOVERY.state,"INDEPENDENT_WORKER_READ_UNAVAILABLE");
 assert((await verify(paused,partial)).incidents.some(i=>i.lane==="PRE_RECOVERY"));
 assert((await verify({...paused,P6_PRIVATE_POST_PARENT_ENABLED:""},good)).incidents.some(i=>i.job==="separately-authorized-current-private-post-children"));
 // Exercise the real heartbeat entrypoint, including history and primary
 // expiry, rather than just the two pure notification helpers.
 const full=async(workerReader)=>readP6GithubAutoControllerHeartbeat(paused,{now:()=>new Date(T),wait:async()=>{},
  fetcher:async url=>({ok:true,json:async()=>new URL(url).searchParams.get("event")==="schedule"?
   {total_count:1,workflow_runs:[run(100,{conclusion:"success",created:"2026-11-13T18:00:00Z"})]}:await workerReader(url)})});
 const observed=await full(reader());
 assert.equal(observed.activeNotifications.incidentCount,0);
 assert.equal(observed.activeNotifications.intentionalPauses.length,3);
 assert.equal(observed.independentDispatchObservations.PRE_RECOVERY.runId,971);
 assert(observed.controllerProblemCount>0);assert.equal(observed.paidPhase6Go,false);
 const broken=await full(reader(true));
 assert.equal(broken.status,"AUTONOMOUS_GITHUB_CONTROLLERS_NEED_ATTENTION_NO_GO");
 assert(broken.activeNotifications.incidents.some(x=>x.lane==="PRE_RECOVERY"));
 // A fresh unverified dispatch must not inherit the previous worker's
 // success. Completed unrelated verification is still handled separately.
 const pendingReads=[],baseReader=reader(),source=assessments.find(x=>x.lane==="SOURCE");
 const pending=await full(async url=>{
  if(url.includes("/runs/970/jobs"))pendingReads.push(url);
  const rows=await baseReader(url);
  if(!url.includes(source.workflow))return rows;
  return {total_count:2,workflow_runs:[{...rows.workflow_runs[0],id:973,created_at:"2026-11-14T02:00:00Z",status:"in_progress",conclusion:null},...rows.workflow_runs]};
 });
 assert.equal(pendingReads.length,0);
 assert.equal(pending.independentDispatchObservations.SOURCE.state,"INDEPENDENT_WORKER_RECENT_PENDING_NOT_EXECUTION_PROOF");
 assert(pending.activeNotifications.incidents.some(x=>x.lane==="SOURCE"&&x.reason==="INDEPENDENT_WORKER_PENDING_RECHECK_REQUIRED"));
 assert.equal(pending.paidPhase6Go,false);
 // A queued or running dispatch remains unverified throughout the existing
 // lane freshness window, including after the previous two-minute grace.
 // No extra job API call, no fallback to the older completed SOURCE worker,
 // and no loss of independently successful PRE_RECOVERY evidence.
 for(const status of ["queued","in_progress","waiting","requested","pending"]){
  const olderReads=[],base=reader();
  const aged=await full(async url=>{
   if(url.includes("/runs/970/jobs"))olderReads.push(url);
   const data=await base(url);
   if(!url.includes(source.workflow))return data;
   const prior={...data.workflow_runs[0],created_at:"2026-11-14T01:45:00Z"};
   return {total_count:2,workflow_runs:[{...prior,id:974,created_at:"2026-11-14T01:50:00Z",status,conclusion:null},prior]};
  });
  assert.equal(olderReads.length,0);
  assert.equal(aged.independentDispatchObservations.SOURCE.state,"INDEPENDENT_WORKER_RECENT_PENDING_NOT_EXECUTION_PROOF");
  assert.equal(aged.independentDispatchObservations.SOURCE.runId,974);
  assert(aged.activeNotifications.incidents.some(x=>x.lane==="SOURCE"&&x.reason==="INDEPENDENT_WORKER_PENDING_RECHECK_REQUIRED"));
  assert.equal(aged.independentDispatchObservations.PRE_RECOVERY.runId,971);
  assert.equal(aged.paidPhase6Go,false);
 }
 for(const patch of [{P6_ROLLING_CONTROLLER_ENABLED:"0"},{P6_ROLLING_DIRECT_RECOVERY_ENABLED:"1"},{P6_HEARTBEAT_COLLECTION_EXPECTED:""}]){
  const stopped={...paused,...patch};
  assert.deepEqual(await observeP6IndependentDispatches(report,stopped,async()=>{throw Error("disabled")}),{});
 }
});

test("actual active nonpaid publication is bounded pending notice, never success; incomplete, aged and failed evidence still alerts",async()=>{
 const states=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,[run(i+100,{conclusion:"success",created:"2026-11-13T18:00:00Z"})],T));
 const report=summarizeP6ControllerHeartbeat(states,T);
 const lane=states.find(x=>x.lane==="DAILY_PREPARE");
 const paused={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"false",P6_ROLLING_CONTROLLER_ENABLED:"1",
  P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",
  P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true"};
 const pending={...run(990,{event:"workflow_dispatch",created:"2026-11-14T01:59:00Z",status:"in_progress",conclusion:null}),
  path:".github/workflows/"+lane.workflow,run_attempt:1};
 const identity={run_id:990,head_sha:ID,run_attempt:1};
 const active={...identity,id:9901,name:"protected-main-one-day-nonpaid",status:"in_progress",conclusion:null,started_at:"2026-11-14T01:59:05Z",
  steps:[{name:"Set up job",status:"completed",conclusion:"success"},
   {name:"Prepare and publish at most one eligible independently reviewed future day",status:"in_progress",conclusion:null,started_at:"2026-11-14T01:59:25Z"}]};
 const other={...identity,id:9902,name:"offline-exact-admission-and-day-selection",status:"completed",conclusion:"skipped",steps:[]};
 async function probe({e=paused,row=pending,jobs=[active,other],total=jobs.length,history=[]}={}){
  let jobReads=0;
  const observed=await observeP6IndependentDispatches(report,e,async url=>{
   if(url.includes("/runs/990/jobs")){jobReads++;return {total_count:total,jobs};}
   return {workflow_runs:url.includes(lane.workflow)?[row,...history]:[]};
  });
  const notices=await reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:observed},e,async()=>{throw Error("native missing")});
  const actionable=p6ActionableHeartbeatIncidents({activeNotifications:notices});
  return {observed,notices,actionable,jobReads};
 }
 const good=await probe();
 assert.equal(good.jobReads,1);
 assert.equal(good.observed.DAILY_PREPARE.state,"INDEPENDENT_WORKER_RECENT_PENDING_NOT_EXECUTION_PROOF");
 assert.deepEqual(good.observed.DAILY_PREPARE.boundedActiveNonpaidPreparation,{jobId:9901,recheckByUtc:"2026-11-14T02:09:00.000Z"});
 assert(good.notices.incidents.some(i=>i.lane==="DAILY_PREPARE"&&i.reason==="INDEPENDENT_NONPAID_PREPARATION_ACTIVE_RECHECK_REQUIRED"));
 assert(!good.actionable.some(i=>i.lane==="DAILY_PREPARE"));
 assert(good.actionable.some(i=>i.lane==="SOURCE"));
 assert.equal(good.notices.realDueDrawOrPreparationVerified,false);
 assert.equal(good.notices.flightCollectionVerified,false);
 for(const options of [
  {row:{...pending,status:"queued"}},
  {row:{...pending,created_at:"2026-11-14T01:50:00Z"}},
  {e:{...paused,P6_PRIVATE_POST_PARENT_ENABLED:""}},
  {e:{...paused,P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false"}},
  {e:{...paused,P6_HEARTBEAT_COLLECTION_EXPECTED:"true"}},
  {jobs:[{...active,head_sha:"c".repeat(40)},other]},
  {jobs:[active,other],total:3},
  {jobs:[active,{...other,id:9901}]},
  {jobs:[{...active,steps:[{name:"Set up job",status:"in_progress",conclusion:null}]},other]},
  {jobs:[{...active,status:"completed",conclusion:"failure"},other]},
  {history:[{...pending,id:989,created_at:"2026-11-14T01:55:00Z",status:"completed",conclusion:"failure"}]}
 ]){
  const bad=await probe(options);
  assert(!bad.observed.DAILY_PREPARE.boundedActiveNonpaidPreparation);
  assert(bad.actionable.some(i=>i.lane==="DAILY_PREPARE"&&i.reason==="INDEPENDENT_WORKER_PENDING_RECHECK_REQUIRED"));
 }
 const failure=await probe({row:{...pending,status:"completed",conclusion:"failure"},
  jobs:[{...active,status:"completed",conclusion:"failure"},other]});
 assert(failure.actionable.some(i=>i.lane==="DAILY_PREPARE"&&i.reason==="INDEPENDENT_WORKER_FAILED_SKIPPED_OR_UNVERIFIED"));
});


// F041/F026 I057/T052: actual Dec7 paid-disarmed, separately enabled PRE
// recurrence. No new worker/authorization, use exact existing job evidence.
test("paid-disarmed heartbeat observes enabled PRE lanes and does not hide their failures",async()=>{
 const assessments=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,[run(i+150,{conclusion:"success",created:"2026-11-13T18:00:00Z"})],T));
 const report=summarizeP6ControllerHeartbeat(assessments,T);
 const paused={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"false",P6_ROLLING_CONTROLLER_ENABLED:"1",
  P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",
  P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true",
  P5_CD_GH_PRE_SCHEDULE_ENABLED:"1",P6_PRIVATE_LATER_ENROLL_ENABLED:"1",
  P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED:"1",P6_PRIVATE_T24_ENROLL_ENABLED:"1",
  P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED:"1",P6_PRIVATE_T24_EXECUTION_ENABLED:"1",
  P5_CD_GH_T24_SCHEDULE_ENABLED:"1",P5_T24_AUTO_DISPATCH_ENABLED:"false"};
 const lanes={
  SOURCE:{id:1100,rows:[["separately-authorized-stored-source-children",null,"skipped"],
   ["separately-authorized-current-private-post-children",null,"skipped"],
   ["separately-authorized-native-post-producer","Review and publish bounded current POST windows with independent readback","success"]]},
  PRE_RECOVERY:{id:1101,rows:[["reviewed-existing-queue-watchdog","Bounded existing V0087 reaper, UNKNOWN quarantines never replay","success"]]},
  DAILY_PREPARE:{id:1102,rows:[["protected-main-one-day-nonpaid","Prepare and publish at most one eligible independently reviewed future day","success"]]},
  PRE:{id:1103,rows:[["bounded-reviewed-real-pre","One signed bounded lease tick — original Stage14 and no paid provider","failure"]]},
  PRE_ENROLLMENT:{id:1104,rows:[["enroll-current-signed-day",null,"failure"],["enroll-current-signed-t24-day",null,"failure"]]},
  T24:{id:1105,rows:[["current-private-native-t24","Current signed T24 packets through original Stage14 and independent V0081","failure"]]}
 };
 const calls=[];
 const reader=(good=false,oneEnrollment=false,pending=false)=>async url=>{
  calls.push(url);
  for(const [lane,d] of Object.entries(lanes)){
   const c=assessments.find(x=>x.lane===lane);
   const rows=d.rows.map(([name,step,original])=>[name,step,
    oneEnrollment&&name==="enroll-current-signed-t24-day"?"skipped":good&&original==="failure"?"success":original]);
   if(url.includes("/runs/"+d.id+"/jobs")){
    const jobs=rows.map(([name,step,conclusion],i)=>({id:d.id*10+i,run_id:d.id,head_sha:ID,run_attempt:1,name,
     status:"completed",conclusion,steps:step?[{name:step,status:"completed",conclusion}]:[]}));
    return {total_count:jobs.length,jobs};
   }
   if(url.includes(c.workflow)){
    const conclusion=rows.some(x=>x[2]==="failure")?"failure":"success";
    const row={...run(d.id,{event:"workflow_dispatch",conclusion,created:"2026-11-14T01:59:00Z"}),
     path:".github/workflows/"+c.workflow,run_attempt:1};
    return {total_count:1,workflow_runs:[pending&&lane==="PRE"?{...row,status:"in_progress",conclusion:null}:row]};
   }
  }
  throw Error("unexpected read");
 };
 const inspect=async(e,read)=>{
  const obs=await observeP6IndependentDispatches(report,e,read);
  const checked=await reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:obs},e,async()=>{throw Error("no native fallback evidence")});
  return {obs,checked,actionable:p6ActionableHeartbeatIncidents({activeNotifications:checked})};
 };
 const bad=await inspect(paused,reader());
 assert.deepEqual(Object.keys(bad.obs).sort(),["DAILY_PREPARE","PRE","PRE_ENROLLMENT","PRE_RECOVERY","SOURCE","T24"]);
 assert.equal(calls.length,12);
 assert.equal(bad.checked.collectionExpected,false);
 assert.equal(bad.checked.flightCollectionVerified,false);
 assert.equal(bad.checked.databaseWrites,0);assert.equal(bad.checked.providerCalls,0);assert.equal(bad.checked.dispatches,0);
 assert.equal(bad.checked.intentionalPauses.length,2);
 assert.deepEqual(bad.actionable.map(x=>[x.lane,x.job]).sort(),[
  ["PRE","bounded-reviewed-real-pre"],["PRE_ENROLLMENT","enroll-current-signed-day"],
  ["PRE_ENROLLMENT","enroll-current-signed-t24-day"],["T24","current-private-native-t24"]].sort());
 assert(bad.actionable.every(x=>x.reason==="INDEPENDENT_WORKER_FAILED_SKIPPED_OR_UNVERIFIED"));
 const recovered=await inspect(paused,reader(true));
 assert.equal(recovered.actionable.length,0);assert.equal(recovered.checked.flightCollectionVerified,false);
 const one=await inspect({...paused,P6_PRIVATE_T24_ENROLL_ENABLED:"0",P5_CD_GH_PRE_SCHEDULE_ENABLED:"0",P5_CD_GH_T24_SCHEDULE_ENABLED:"0"},reader(true,true));
 assert.deepEqual(Object.keys(one.obs).sort(),["DAILY_PREPARE","PRE_ENROLLMENT","PRE_RECOVERY","SOURCE"]);
 assert.equal(one.actionable.length,0);
 assert.deepEqual(one.obs.PRE_ENROLLMENT.jobs.map(x=>x.name),["enroll-current-signed-day"]);
 const pending=await inspect(paused,reader(true,false,true));
 assert(pending.actionable.some(x=>x.lane==="PRE"&&x.reason==="INDEPENDENT_WORKER_PENDING_RECHECK_REQUIRED"));
 const off=await inspect({...paused,P5_CD_GH_PRE_SCHEDULE_ENABLED:"0",
  P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED:"0",P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED:"0",
  P5_T24_AUTO_DISPATCH_ENABLED:"true"},reader());
 assert.deepEqual(Object.keys(off.obs).sort(),["DAILY_PREPARE","PRE_RECOVERY","SOURCE"]);
 assert.equal(off.actionable.length,0);
 const workflow=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 for(const key of ["P5_CD_GH_PRE_SCHEDULE_ENABLED","P6_PRIVATE_LATER_ENROLL_ENABLED","P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED","P6_PRIVATE_T24_ENROLL_ENABLED","P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED","P6_PRIVATE_T24_EXECUTION_ENABLED","P5_CD_GH_T24_SCHEDULE_ENABLED","P5_T24_AUTO_DISPATCH_ENABLED"])assert(workflow.includes(key+": $"+ "{{ vars."+key+" }}"),key);
});

 
// F034/F041: Dec8 successful exact worker parents were reported unverified;
// recover only real same-run required step evidence on a bounded re-read.
test("paid-paused observer rechecks missing terminal step evidence once without suppressing real failures",async()=>{
 const states=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,
  [run(i+100,{conclusion:"success",created:"2026-11-13T18:00:00Z"})],T));
 const report=summarizeP6ControllerHeartbeat(states,T),lane=states.find(x=>x.lane==="PRE_RECOVERY");
 const paused={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"false",P6_ROLLING_CONTROLLER_ENABLED:"1",
  P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",
  P6_PRIVATE_POST_PARENT_ENABLED:"false"};
 const row={...run(990,{event:"workflow_dispatch",conclusion:"success",created:"2026-11-14T01:59:00Z"}),
  path:".github/workflows/"+lane.workflow,run_attempt:1};
 const worker={id:9901,run_id:990,head_sha:ID,run_attempt:1,name:"reviewed-existing-queue-watchdog",
  status:"completed",conclusion:"success",steps:[{name:"Set up job",status:"completed",conclusion:"success"}]};
 const full={...worker,steps:[...worker.steps,{name:"Bounded existing V0087 reaper, UNKNOWN quarantines never replay",status:"completed",conclusion:"success"}]};
 async function probe({initial=worker,after=full,parent=row,e=paused}={}){
  let reads=0;
  const obs=await observeP6IndependentDispatches(report,e,async url=>{
   if(url.includes("/runs/990/jobs")){
    reads++;if(reads>2)throw Error("unbounded read");
    const j=reads===1?initial:after;
    if(!j)throw Error("unavailable");
    return {total_count:1,jobs:[j]};
   }
   return {workflow_runs:url.includes(lane.workflow)?[parent]:[]};
  });
  const notes=await reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:obs},e,
   async()=>{throw Error("no native fallback evidence");});
  return {reads,obs:obs.PRE_RECOVERY,notes};
 }
 const good=await probe();assert.equal(good.reads,2);
 assert.equal(good.obs.stepEvidenceRecheck,"SAME_RUN_STEP_EVIDENCE_RECOVERED");
 assert(!good.notes.incidents.some(i=>i.lane==="PRE_RECOVERY"));
 assert.equal(good.notes.flightCollectionVerified,false);
 assert.equal(good.notes.providerCalls,0);assert.equal(good.notes.databaseWrites,0);
 const unchanged=await probe({initial:full});assert.equal(unchanged.reads,1);
 for(const after of [null,worker,{...full,id:9902},{...full,head_sha:"c".repeat(40)},
  {...full,run_attempt:2},{...full,conclusion:"failure"},{...full,steps:[...full.steps,full.steps[1]]}]){
  const bad=await probe({after});assert.equal(bad.reads,2);
  assert.equal(bad.obs.stepEvidenceRecheck,"SAME_RUN_STEP_EVIDENCE_UNRESOLVED");
  assert(bad.notes.incidents.some(i=>i.lane==="PRE_RECOVERY"));
 }
 for(const options of [
  {initial:{...worker,conclusion:"failure"}},
  {initial:{...worker,steps:[{...full.steps[1],conclusion:"failure"}]}},
  {parent:{...row,conclusion:"failure"}},
  {e:{...paused,P6_PRIVATE_POST_PARENT_ENABLED:"true"}}
 ]){
  const bad=await probe(options);assert.equal(bad.reads,1);
  assert(bad.notes.incidents.some(i=>i.lane==="PRE_RECOVERY"));
 }
});

 
// F034/F041: actual Dec8 SOURCE parent 48152230340 was still running at the
// heartbeat observation, then completed successfully. Recheck that exact
// first attempt once, only during explicit paid pause; never use old success.
test("fresh running paid-paused SOURCE gets bounded exact terminal recheck, not a success assumption",async()=>{
 const states=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,
  [run(i+100,{conclusion:"success",created:"2026-11-13T18:00:00Z"})],T));
 const report=summarizeP6ControllerHeartbeat(states,T),lane=states.find(x=>x.lane==="SOURCE");
 const paused={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"false",P6_ROLLING_CONTROLLER_ENABLED:"1",
  P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",
  P6_PRIVATE_POST_PARENT_ENABLED:"false"};
 const pending={...run(990,{event:"workflow_dispatch",created:"2026-11-14T01:59:30Z",status:"in_progress",conclusion:null}),
  path:".github/workflows/"+lane.workflow,run_attempt:1};
 const complete={...pending,status:"completed",conclusion:"success"};
 const jobs=[
  ["separately-authorized-stored-source-children",null,"skipped"],
  ["separately-authorized-current-private-post-children",null,"skipped"],
  ["separately-authorized-native-post-producer","Review and publish bounded current POST windows with independent readback","success"]
 ].map(([name,step,conclusion],i)=>({id:9901+i,run_id:990,head_sha:ID,run_attempt:1,name,status:"completed",conclusion,
  steps:step?[{name:step,status:"completed",conclusion:"success"}]:[]}));
 async function probe({initial=pending,parent=complete,terminal=jobs,e=paused,badClock=false,total=terminal.length}={}){
  let time=Date.parse(T),parentReads=0,jobReads=0;const waits=[];
  const obs=await observeP6IndependentDispatches(report,e,async url=>{
   if(url.endsWith("/actions/runs/990")){parentReads++;return parent;}
   if(url.includes("/runs/990/jobs")){jobReads++;return {total_count:total,jobs:terminal};}
   if(url.includes("/runs/989/jobs"))throw Error("older run forbidden");
   return {workflow_runs:url.includes(lane.workflow)?[initial,{...complete,id:989,created_at:"2026-11-14T01:50:00Z"}]:[]};
  },{clock:()=>new Date(time),wait:async ms=>{waits.push(ms);time+=badClock?180000:ms;}});
  const notes=await reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:obs},e,
   async()=>{throw Error("no native fallback");});
  return {source:obs.SOURCE,notes,parentReads,jobReads,waits};
 }
 const good=await probe();
 assert.deepEqual(good.waits,[60000]);assert.equal(good.parentReads,1);assert.equal(good.jobReads,1);
 assert.equal(good.source.pendingRecheck,"SAME_RUN_TERMINAL_EVIDENCE_RECOVERED");
 assert.equal(good.source.runId,990);assert(!good.notes.incidents.some(i=>i.lane==="SOURCE"));
 assert.equal(good.notes.intentionalPauses.length,2);
 assert.equal(good.notes.flightCollectionVerified,false);assert.equal(good.notes.providerCalls,0);assert.equal(good.notes.databaseWrites,0);
 const actualFailure=await probe({parent:{...complete,conclusion:"failure"}});
 assert.equal(actualFailure.source.pendingRecheck,"SAME_RUN_TERMINAL_NON_SUCCESS");
 assert(actualFailure.notes.incidents.some(i=>i.lane==="SOURCE"&&i.reason==="INDEPENDENT_WORKER_TERMINAL_NON_SUCCESS"));
 for(const x of [{parent:pending},{parent:{...complete,id:991}},{parent:{...complete,head_sha:"c".repeat(40)}},
  {parent:{...complete,run_attempt:2}},{parent:{...complete,created_at:"2026-11-14T01:59:31Z"}},
  {terminal:jobs.slice(1)},{total:4},{terminal:[jobs[0],jobs[1],{...jobs[2],id:jobs[0].id}]},
  {terminal:[jobs[0],jobs[1],{...jobs[2],conclusion:"failure"}]},
  {terminal:[jobs[0],jobs[1],{...jobs[2],steps:[]}]},
  {terminal:[{...jobs[0],conclusion:"success"},jobs[1],jobs[2]]},{badClock:true}]){
  const bad=await probe(x);assert.deepEqual(bad.waits,[60000]);assert.equal(bad.source.runId,990);
  assert(bad.notes.incidents.some(i=>i.lane==="SOURCE"));
 }
 const hold=await probe({terminal:[jobs[0],jobs[1],{...jobs[2],steps:[...jobs[2].steps,{name:"Parent outcome MISSING_EVIDENCE",status:"completed",conclusion:"success"}]}]});
 assert(hold.notes.incidents.some(i=>i.lane==="SOURCE"&&i.reason==="PARENT_REPORTED_HOLD_OR_MISSING_EVIDENCE"));
 for(const x of [{initial:{...pending,status:"queued"}},{initial:{...pending,created_at:"2026-11-14T01:55:00Z"}},
  {e:{...paused,P6_PRIVATE_POST_PARENT_ENABLED:"true"}},{e:{...paused,P6_HEARTBEAT_COLLECTION_EXPECTED:"true"}}]){
  const bad=await probe(x);assert.deepEqual(bad.waits,[]);assert.equal(bad.parentReads,0);assert.equal(bad.jobReads,0);
  assert(bad.notes.incidents.some(i=>i.lane==="SOURCE"));
 }
});


test("F034/F041: two exact first-parent cutovers preserve the original early-draw handover deadline",async()=>{
 const at="2026-12-08T21:49:23Z",previous="a".repeat(40),bridge="c".repeat(40);
 const assessments=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,[
  {...run(i+100,{conclusion:"success",created:"2026-12-08T10:56:56Z"}),head_sha:previous}],at));
 const report=summarizeP6ControllerHeartbeat(assessments,at),early=assessments.find(x=>x.lane==="EARLY_DRAW");
 const arm={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"true",P6_ROLLING_CONTROLLER_ENABLED:"1",P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0"};
 const row={...run(900,{event:"workflow_dispatch",conclusion:"success",created:"2026-12-08T20:38:33Z"}),head_sha:previous,
  path:".github/workflows/"+early.workflow,run_attempt:1};
 const job={id:901,run_id:900,head_sha:previous,run_attempt:1,name:"gated-exact-early-parent",status:"completed",conclusion:"success",completed_at:"2026-12-08T20:39:01Z",
  steps:[{name:"Select max ONE genuinely due future parent under actual DB clock and existing serializable owner",status:"completed",conclusion:"success"}]};
 const head={sha:ID,committer:{date:"2026-12-08T21:43:37Z"},parents:[{sha:bridge}]};
 const middle={sha:bridge,committer:{date:"2026-12-08T20:59:27Z"},parents:[{sha:previous}]};
 const reader=({rows=[row],current=head,intermediate=middle,worker=job,links={}}={})=>async url=>{
  if(url.endsWith("/git/commits/"+ID))return current;
  if(url.endsWith("/git/commits/"+bridge))return intermediate;
  if(url.includes("/git/commits/"))return links[url.split("/").at(-1)];
  if(url.includes("/runs/900/jobs"))return {total_count:1,jobs:[worker]};
  if(url.includes(early.workflow))return {workflow_runs:rows};
  return {workflow_runs:[]};
 };
 const observe=(options={},r=report)=>observeP6IndependentDispatches(r,arm,reader(options));
 const o=await observe();
 assert.equal(o.EARLY_DRAW.state,"PREVIOUS_MAIN_EARLY_DRAW_EXECUTED_AWAIT_CURRENT_SLOT");
 assert.equal(o.EARLY_DRAW.cutoverUtc,"2026-12-08T20:59:27.000Z");
 assert.equal(o.EARLY_DRAW.recheckByUtc,"2026-12-09T00:42:00.000Z");
 assert.equal(o.EARLY_DRAW.currentExecutableVerified,false);
 const n=await reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:o},arm,async()=>{throw Error("unexpected");});
 assert.equal(n.handoverPending.length,1);
 assert.equal(n.realDueDrawOrPreparationVerified,false);
 assert.equal(n.flightCollectionVerified,false);
 for(const options of [
  {intermediate:{...middle,parents:[{sha:"d".repeat(40)}]}},
  {intermediate:{...middle,committer:{date:"2026-12-08T21:44:00Z"}}},
  {rows:[{...row,id:902,head_sha:bridge,conclusion:"failure",created_at:"2026-12-08T21:05:00Z"},row]},
  {rows:[{...row,id:902,head_sha:bridge,conclusion:"skipped",created_at:"2026-12-08T21:05:00Z"},row]},
  {rows:[{...row,id:902,head_sha:previous,conclusion:"failure",created_at:"2026-12-08T20:40:00Z"},row]},
  {rows:[{...row,id:902,head_sha:ID,conclusion:"failure",created_at:"2026-12-08T21:45:00Z"},row]},
  {worker:{...job,completed_at:"2026-12-08T21:01:00Z"}},
  {worker:{...job,conclusion:"failure"}},
  {intermediate:{...middle,committer:{date:"2026-12-08T20:39:30Z"}}}
 ]){
  const x=await observe(options);
  assert.notEqual(x.EARLY_DRAW?.state,"PREVIOUS_MAIN_EARLY_DRAW_EXECUTED_AWAIT_CURRENT_SLOT");
 }
 // Adopting the monitoring repair itself must not recreate the alert.
 const third="d".repeat(40),fourth="e".repeat(40),fifth="f".repeat(40);
 const extended={sha:third,committer:{date:"2026-12-08T21:46:00Z"},parents:[{sha:bridge}]};
 const three={...head,committer:{date:"2026-12-08T21:48:00Z"},parents:[{sha:third}]};
 const threeObs=await observe({current:three,links:{[third]:extended}});
 assert.equal(threeObs.EARLY_DRAW.recheckByUtc,o.EARLY_DRAW.recheckByUtc);
 assert.equal(threeObs.EARLY_DRAW.cutoverUtc,o.EARLY_DRAW.cutoverUtc);
 const four={...three,parents:[{sha:fourth}]};
 const fourthLink={sha:fourth,committer:{date:"2026-12-08T21:47:00Z"},parents:[{sha:third}]};
 const fourObs=await observe({current:four,links:{[third]:extended,[fourth]:fourthLink}});
 assert.equal(fourObs.EARLY_DRAW.recheckByUtc,o.EARLY_DRAW.recheckByUtc);
 const five={...three,parents:[{sha:fifth}]};
 const fifthLink={sha:fifth,committer:{date:"2026-12-08T21:47:30Z"},parents:[{sha:fourth}]};
 const overCap=await observe({current:five,links:{[third]:extended,[fourth]:fourthLink,[fifth]:fifthLink}});
 assert.notEqual(overCap.EARLY_DRAW?.state,"PREVIOUS_MAIN_EARLY_DRAW_EXECUTED_AWAIT_CURRENT_SLOT");
 const newerNative=structuredClone(report);
 const newerEarly=newerNative.controllerStates.find(x=>x.lane==="EARLY_DRAW");
 newerEarly.mostRecentRun={...newerEarly.mostRecentRun,createdAtUtc:"2026-12-08T21:05:00Z",headSha:bridge,conclusion:"failure"};
 assert.notEqual((await observe({},newerNative)).EARLY_DRAW?.state,"PREVIOUS_MAIN_EARLY_DRAW_EXECUTED_AWAIT_CURRENT_SLOT");
 const newerBridge=await observe({current:three,links:{[third]:extended},rows:[{...row,id:903,head_sha:third,conclusion:"failure",created_at:"2026-12-08T21:47:00Z"},row]});
 assert.notEqual(newerBridge.EARLY_DRAW?.state,"PREVIOUS_MAIN_EARLY_DRAW_EXECUTED_AWAIT_CURRENT_SLOT");
 const late=await observe({}, {...report,observedAtGithubRunnerUtc:"2026-12-09T00:42:00Z"});
 assert.notEqual(late.EARLY_DRAW?.state,"PREVIOUS_MAIN_EARLY_DRAW_EXECUTED_AWAIT_CURRENT_SLOT");
});


test("F034/F041 active delayed sibling workers share one exact bounded recheck",async()=>{
 const states=P6_EXISTING_CONTROLLER_LANES.map((l,i)=>reviewP6OneScheduledController(l,
  [run(i+100,{conclusion:"success",created:"2026-11-13T18:00:00Z"})],T));
 const report=summarizeP6ControllerHeartbeat(states,T);
 const arm={...env(),P6_HEARTBEAT_COLLECTION_EXPECTED:"true",P6_ROLLING_CONTROLLER_ENABLED:"1",
  P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true",
  P6_PRIVATE_POST_PARENT_ENABLED:"true"};
 const spec=[
  ["SOURCE",991,[["separately-authorized-stored-source-children","Dispatch stored SOURCE exact children"],
   ["separately-authorized-current-private-post-children","Dispatch current private POST exact children"],
   ["separately-authorized-native-post-producer","Review and publish bounded current POST windows with independent readback"]]],
  ["DAILY_PREPARE",992,[["protected-main-one-day-nonpaid","Prepare and publish at most one eligible independently reviewed future day"]]],
  ["PRE_ENROLLMENT",993,[["enroll-current-signed-day",null],["enroll-current-signed-t24-day",null]]],
  ["T24",994,[["current-private-native-t24","Current signed T24 packets through original Stage14 and independent V0081"]]]
 ];
 const rows=new Map(),jobsets=new Map();
 for(const [lane,id,jobs] of spec){
  rows.set(id,{...run(id,{event:"workflow_dispatch",created:"2026-11-14T01:58:00Z",status:lane==="T24"?"queued":"in_progress",conclusion:null}),
   path:".github/workflows/"+states.find(x=>x.lane===lane).workflow,run_attempt:1});
  jobsets.set(id,jobs.map(([name,step],i)=>({id:id*10+i,run_id:id,head_sha:ID,run_attempt:1,name,status:"completed",conclusion:"success",
   steps:step===null?[]:[{name:step,status:"completed",conclusion:"success"}]})));
 }
 async function probe({changeRow,changeParent,changeJobs,changeEnv,badClock=false}={}){
  let time=Date.parse(T);const waits=[],reads=[],jobReads=[],e={...arm,...changeEnv};
  const observed=await observeP6IndependentDispatches(report,e,async url=>{
   const exact=/\/actions\/runs\/(\d+)(?:\/jobs\?|$)/.exec(url);
   if(exact){
    const id=Number(exact[1]),initial=rows.get(id);
    if(!initial)throw Error("unexpected history fallback");
    if(url.includes("/jobs?")){jobReads.push(id);const jobs=jobsets.get(id);return changeJobs?.(id,jobs)??{total_count:jobs.length,jobs};}
    reads.push(id);const row={...(changeRow?.(id,initial)??initial),status:"completed",conclusion:"success"};
    return changeParent?.(id,row)??row;
   }
   const row=[...rows.values()].find(r=>url.includes(r.path.split("/").at(-1)));
   return {workflow_runs:row?[changeRow?.(row.id,row)??row]:[]};
  },{clock:()=>new Date(time),wait:async ms=>{waits.push(ms);time+=badClock?180000:ms;}});
  const notes=await reviewP6ActiveStandaloneNotifications({...report,independentDispatchObservations:observed},e,async()=>{throw Error("no native fallback");});
  return {observed,notes,waits,reads,jobReads};
 }
 const good=await probe();
 assert.deepEqual(good.waits,[60000]);assert.equal(good.reads.length,4);assert.equal(good.jobReads.length,4);
 for(const [lane,id] of spec){
  assert.equal(good.observed[lane].runId,id);
  assert.equal(good.observed[lane].pendingRecheck,"SAME_RUN_TERMINAL_EVIDENCE_RECOVERED");
  assert(!good.notes.incidents.some(x=>x.lane===lane));
 }
 assert.equal(good.notes.flightCollectionVerified,false);assert.equal(good.notes.databaseWrites,0);
 assert.equal(good.notes.providerCalls,0);assert.equal(good.notes.dispatches,0);
 const failed=await probe({changeParent:(id,row)=>id===991?{...row,conclusion:"failure"}:row});
 assert(failed.notes.incidents.some(x=>x.lane==="SOURCE"&&x.reason==="INDEPENDENT_WORKER_TERMINAL_NON_SUCCESS"));
 assert.equal(failed.observed.DAILY_PREPARE.pendingRecheck,"SAME_RUN_TERMINAL_EVIDENCE_RECOVERED");
 for(const options of [
  {changeParent:(id,r)=>id===991?{...r,status:"in_progress",conclusion:null}:r},
  {changeParent:(id,r)=>id===991?{...r,head_sha:"d".repeat(40)}:r},
  {changeParent:(id,r)=>id===991?{...r,run_attempt:2}:r},
  {changeParent:(id,r)=>id===991?{...r,id:999}:r},
  {changeParent:(id,r)=>id===991?{...r,created_at:"2026-11-14T01:58:01Z"}:r},
  {changeJobs:(id,j)=>id===991?{total_count:j.length+1,jobs:j}:undefined},
  {changeJobs:(id,j)=>id===991?{total_count:2,jobs:j.slice(1)}:undefined},
  {changeJobs:(id,j)=>id===991?{total_count:3,jobs:[{...j[0],conclusion:"skipped"},...j.slice(1)]}:undefined},
  {changeJobs:(id,j)=>id===991?{total_count:3,jobs:[{...j[0],steps:[]},...j.slice(1)]}:undefined},
  {changeJobs:(id,j)=>id===991?{total_count:3,jobs:[{...j[0],id:j[1].id},...j.slice(1)]}:undefined},
  {badClock:true}
 ]){
  const bad=await probe(options);assert.deepEqual(bad.waits,[60000]);assert(bad.notes.incidents.some(i=>i.lane==="SOURCE"));
 }
 const held=await probe({changeJobs:(id,j)=>id===991?{total_count:3,jobs:[{...j[0],steps:[...j[0].steps,{name:"Parent outcome MISSING_EVIDENCE",status:"completed",conclusion:"success"}]},...j.slice(1)]}:undefined});
 assert(held.notes.incidents.some(x=>x.lane==="SOURCE"&&x.reason==="PARENT_REPORTED_HOLD_OR_MISSING_EVIDENCE"));
 const aged=await probe({changeRow:(id,row)=>id===991?{...row,created_at:"2026-11-14T01:49:00Z"}:row});
 assert(!aged.reads.includes(991));assert(aged.notes.incidents.some(i=>i.lane==="SOURCE"));
 const wrong=await probe({changeEnv:{P6_PRIVATE_POST_PARENT_ENABLED:"false"}});
 assert.deepEqual(wrong.waits,[]);assert(wrong.notes.incidents.some(i=>i.lane==="SOURCE"));
 // Actual Dec8 maintenance: arm still expected true, both paid parents
 // disabled, nonpaid siblings remain independently observable.
 const maintenance={P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false"};
 const paused=await probe({changeEnv:maintenance});
 assert.deepEqual(paused.waits,[60000]);assert.deepEqual(paused.reads,[993,994]);
 for(const lane of ["PRE_ENROLLMENT","T24"]){
  assert.equal(paused.observed[lane].pendingRecheck,"SAME_RUN_TERMINAL_EVIDENCE_RECOVERED");
  assert(!paused.notes.incidents.some(i=>i.lane===lane));
 }
 assert(paused.notes.incidents.some(i=>i.lane==="SOURCE"));
 assert(paused.notes.incidents.some(i=>i.lane==="DAILY_PREPARE"));
 assert.equal(paused.notes.flightCollectionVerified,false);
 const pausedFailed=await probe({changeEnv:maintenance,changeParent:(id,row)=>id===993?{...row,conclusion:"failure"}:row});
 assert(pausedFailed.notes.incidents.some(i=>i.lane==="PRE_ENROLLMENT"&&i.reason==="INDEPENDENT_WORKER_TERMINAL_NON_SUCCESS"));
 assert(!pausedFailed.notes.incidents.some(i=>i.lane==="T24"));
 const stillPending=await probe({changeEnv:maintenance,changeParent:(id,row)=>id===994?{...row,status:"queued",conclusion:null}:row});
 assert(stillPending.notes.incidents.some(i=>i.lane==="T24"&&i.reason==="INDEPENDENT_WORKER_PENDING_RECHECK_REQUIRED"));
 const pausedEnabledPrep=await probe({changeEnv:{...maintenance,P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true"}});
 assert.deepEqual(pausedEnabledPrep.reads,[992,993,994]);
});

// Regression: fresh fallback evidence can explain schedule absence, not waive
// authority, real failed executions, or an independent science incident.
test("retention fallback never masks actual native execution or authority failures",()=>{
 const covered=["NO_SCHEDULE_RUN_OBSERVED","NO_SCHEDULE_RUN_ON_CURRENT_MAIN","SCHEDULE_OBSERVATION_STALE"];
 const actionable=["SCHEDULE_APPROVED_MAIN_DRIFT","SCHEDULE_APPLY_APPROVAL_MISSING","SCHEDULE_EXECUTION_NOT_SUCCESSFUL_FIRST_ATTEMPT","SCHEDULE_JOB_EVIDENCE_UNAVAILABLE","SCHEDULE_SUCCESS_WITHOUT_EXECUTED_EXPIRY_STEP"];
 const incidents=[...covered,...actionable].map(reason=>({lane:"PRIMARY_FIDS_EXPIRY",reason}));
 incidents.push({lane:"SOURCE",reason:"PARENT_REPORTED_HOLD_OR_MISSING_EVIDENCE"});
 const report={primaryFidsExpiry:{backup:{executedStepVerified:true,state:"BACKSTOP_CHILD_STEP_RECENT_NOT_DELETION_PROOF"}},activeNotifications:{incidents}};
 assert.deepEqual(p6ActionableHeartbeatIncidents(report).map(i=>i.reason),[...actionable,"PARENT_REPORTED_HOLD_OR_MISSING_EVIDENCE"]);
 report.primaryFidsExpiry.backup.executedStepVerified=false;
 assert.equal(p6ActionableHeartbeatIncidents(report).length,incidents.length);
});


test("F010/F034/F041/C009 W074/H074 T052: expected collection suppression vs unknown pause, no resume",()=>{
 for(const source of ["false","true",undefined])for(const post of ["false","true",undefined])for(const expected of ["false","true",undefined]){
  const x=summarizeP6PaidRouteConfiguration({...env(),P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:source,P6_PRIVATE_POST_PARENT_ENABLED:post,P6_HEARTBEAT_COLLECTION_EXPECTED:expected});
  const paused=Number(source==="false")+Number(post==="false");
  const status=paused?(expected==="true"?"EXPECTED_COLLECTION_SUPPRESSED_BY_CONFIGURATION":"PAUSE_CONFIGURATION_OBSERVED_EXPECTATION_NOT_TRUE"):source===undefined||post===undefined?"CONFIGURATION_UNKNOWN":"NO_EXPLICIT_CONFIG_PAUSE_OBSERVED";
  assert.deepEqual(x.collectionInterruption,{status,pausedParentCount:paused,configurationObservationOnly:true,changeActorOrReasonKnown:false,continuousHistoricalPauseProven:false,automaticResumeAuthorized:false});
  for(const [i,key] of ["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED"].entries()){
   const value=[source,post][i];assert.equal(x.routes[i].configurationVariable,key);
   assert.equal(x.routes[i].dispatchSuppressedByConfiguration,value==="false"?true:value==="true"?false:null);
  }
  assert.equal(x.collectionVerified,false);
 }
 const x=summarizeP6PaidRouteConfiguration({...env(),P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"secret-unrecognized-value",P6_PRIVATE_POST_PARENT_ENABLED:"true",P6_HEARTBEAT_COLLECTION_EXPECTED:"true"});
 assert.equal(x.collectionInterruption.status,"CONFIGURATION_UNKNOWN");assert(!JSON.stringify(x).includes("secret-unrecognized-value"));
});

test("UV020 Dec14 run 49284519879: four SOURCE dispatch ACKs do not clear independent missing POST or stale retention",()=>{
 // Sanitized observed outcome shape, not a new live run or four paid
 // receipts. Synthetic child IDs retain the actual observed denominator.
 const base={providerCallsByParent:0,databaseWritesByParent:0,paidGetsCertifiedByParent:0,independentPaidChildAdmissionStillRequired:true};
 assert.equal(classifyP6ParentOutcome("SOURCE",{...base,status:"BOUNDED_STORED_SOURCE_CHILD_DISPATCH_ACKS_NOT_PAID_RECEIPTS",acknowledgedGithubChildCount:4,acknowledgedGithubRunIds:[101,102,103,104]}),"ACKNOWLEDGED_NOT_PAID_RECEIPT");
 assert.equal(classifyP6ParentOutcome("POST",{...base,status:"NO_SIGNED_DUE_POST",acknowledgedGithubChildCount:0,unavailableDays:1}),"MISSING_EVIDENCE");
 const post={lane:"SOURCE",affectedRoute:"POST",reason:"PARENT_REPORTED_HOLD_OR_MISSING_EVIDENCE"};
 const stale={lane:"PRIMARY_FIDS_EXPIRY",reason:"SCHEDULE_OBSERVATION_STALE"};
 const report={primaryFidsExpiry:{backup:{executedStepVerified:false,state:"BACKSTOP_CHILD_NOT_SUCCESSFUL"}},activeNotifications:{incidents:[post,stale]}};
 assert.deepEqual(p6ActionableHeartbeatIncidents(report),[post,stale]);
 report.primaryFidsExpiry.backup={executedStepVerified:true,state:"BACKSTOP_CHILD_STEP_RECENT_NOT_DELETION_PROOF"};
 assert.deepEqual(p6ActionableHeartbeatIncidents(report),[post],"fresh retention evidence must not mask POST missingness");
});
