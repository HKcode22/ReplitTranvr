import {test} from "node:test";
import assert from "node:assert/strict";
import {normalizeRun,censusRuns,pickProbes,summarizeJobMetadata,inspectKnownLog,renderMarkdown,persistUv022AuditProgress,scanHistoricalCreatedIntervals,normalizeGithubLog} from "../scripts/uv022-historical-operations-audit.mjs";
import {mkdtempSync,readFileSync,statSync,symlinkSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const sha="7c17d960b1188ae5ef48dc0cb3021007d9402016";
const run=(id,path,conclusion="success",o={})=>({id,path,head_sha:sha,head_branch:"main",status:"completed",conclusion,created_at:"2026-12-20T12:00:00Z",run_started_at:"2026-12-20T12:01:00Z",updated_at:"2026-12-20T12:02:00Z",event:"schedule",...o});
const seen=(items,opts={})=>censusRuns(items,{cutoffMs:Date.parse("2026-12-19T00:00:00Z"),
 nowMs:Date.parse("2026-12-21T00:00:00Z"),...opts});
test("main-only chronological workflow census preserves runner success != scientific evidence",()=>{
 const c=seen([run(1,".github/workflows/phase5-one-signed-day-source-child-dispatch.yml"),
  run(2,".github/workflows/phase5-primary-fids-expiry-no-provider.yml","failure"),
  run(3,".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","success"),
  run(4,".github/workflows/phase5-cd-github-bounded-pre-tick.yml","cancelled"),
  run(5,".github/workflows/phase5-cd-github-bounded-pre-tick.yml","success",{head_branch:"pilot"}),
  run(6,".github/workflows/phase5-cd-github-bounded-pre-tick.yml","success",{created_at:"2026-12-01T01:00:00Z"})]);
 assert.equal(c.runCount,4);assert.equal(c.versionsObserved.length,1);
 assert.equal(c.categories.find(x=>x.kind==="RETENTION").failure,1);
 assert.equal(c.categories.find(x=>x.kind==="SOURCE").p95GithubQueueDelaySeconds,60);
 assert.equal(c.categories.find(x=>x.kind==="PRE").cancelled,1);
 assert.equal(c.versionAttribution,"MAIN_WORKFLOW_SHA_ONLY_UV020_NOT_ASSUMED");
 assert(!renderMarkdown({census:c,complete:true,pagesRequested:1,olderBoundaryReached:true,
  probes:[],probePlan:{failedTotal:1,unsampledFailures:0},jobErrors:0,logErrors:0,status:"PASS"}).includes("proves physical"));
});
test("partial pagination, duplicates and misreported job metadata remain incomplete",()=>{
 assert.equal(seen([run(1,".github/workflows/a.yml"),run(1,".github/workflows/a.yml")]).invalidRecords,1);
 assert.equal(seen([run(1,".github/workflows/a.yml")],{maxPagesReached:true}).status,"PARTIAL_GITHUB_METADATA_CENSUS");
 assert.deepEqual(summarizeJobMetadata({total_count:2,jobs:[{id:1,run_id:1}]},1),{status:"JOBS_INCOMPLETE"});
 assert.equal(normalizeRun(run(1,"evil/../RUN")).workflow,"UNCLASSIFIED_WORKFLOW");
});
test("failed steps sampled separately; no conflation of passed workflow and genuine SOURCE",()=>{
 const c=seen([run(4,".github/workflows/phase5-primary-fids-expiry-no-provider.yml","failure"),
 run(5,".github/workflows/phase5-one-signed-day-source-child-dispatch.yml","success"),
 run(6,".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","failure")]);
 const p=pickProbes(c.runs,{maxJobs:3,maxLogs:2});
 assert.equal(p.failedTotal,2);
 assert(p.selected.some(x=>x.run.kind==="SOURCE"&&x.needLogs));
 const j=summarizeJobMetadata({total_count:1,jobs:[{id:21,run_id:4,status:"completed",conclusion:"failure",name:"primary-fids-expiry",steps:[{name:"Primary retention read",conclusion:"failure"}]}]},4);
 assert.equal(j.jobs[0].failedStep[0],"Primary retention read");
 const signal=inspectKnownLog({id:6,sha,kind:"CONTROLLER",conclusion:"failure"},[
  {id:17,name:"heartbeat",status:"completed"}],()=>'2026-12-20T12:00:00Z {"status":"AUTONOMOUS_GITHUB_CONTROLLERS_NEED_ATTENTION_NO_GO"}');
 assert.equal(signal[0].evidenceClass,"HEARTBEAT_NEEDS_ATTENTION");
});
test("retention anchored receipt chain rejects private partial/unknown and recognizes actual complete red deletion",()=>{
 const p={status:"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED",reviewedMainSha:sha,
  providerCalls:0,phase6PaidGo:false,backupOrPitrVerified:false,
  before:{liveOriginals:2,eligibleOriginals:0,hardDueOriginals:0},
  after:{liveOriginals:2,eligibleOriginals:0,hardDueOriginals:0,deletionStopUnresolved:false},
  receipts:[]};
 const v={status:"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED",reviewedMainSha:sha,
  providerCalls:0,phase6PaidGo:false,backupOrPitrVerified:false,
  before:{duePackets:230},
  after:{duePackets:0,dueIndexes:0,expiredHeads:0,deletionStopUnresolved:false},
  receipts:[{packets:128,indexRevisions:0,remainingDuePackets:102,commitAck:true,independentAggregateReceiptVerified:true},
   {packets:102,indexRevisions:0,remainingDuePackets:0,commitAck:true,independentAggregateReceiptVerified:true}]};
 const log=(x)=>'2026-12-21T00:39:17Z '+JSON.stringify(x)+"\n";
 const signal=inspectKnownLog({id:50702197562,sha,kind:"RETENTION",conclusion:"failure"},
  [{id:44,name:"primary-fids-expiry",status:"completed"},{id:45,name:"phase7-expiry",status:"completed"}],
  id=>id===44?log(p)+log(v):"");
 assert.equal(signal[0].privateIndependentReadback,true);
 assert.equal(signal[0].privateDeletedPackets,230);
 assert.equal(signal[0].deadlineComplianceVerified,false);
 const shortened=inspectKnownLog({id:50702197562,sha,kind:"RETENTION",conclusion:"failure"},
  [{id:44,name:"primary-fids-expiry",status:"completed"}],()=>log(p)+log({...v,receipts:[v.receipts[0]]}));
 assert.equal(shortened[0].privateIndependentReadback,false);
});
test("unrecognized branch/credential/provider never required for metadata or F/W/H inference",()=>{
 assert.equal(normalizeRun(run(11,".github/workflows/a.yml","success",{head_branch:"pilot"})),null);
 assert.equal(normalizeRun(run(12,".github/workflows/a.yml","success",{head_sha:"notasha"})),null);
 const c=seen([run(13,".github/workflows/unknown.yml","failure")]);
 assert.equal(c.categories.find(x=>x.kind==="OTHER").failure,1);
 const p=pickProbes(c.runs,{maxJobs:0,maxLogs:0});
 assert.equal(p.unsampledFailures,1);
});

test("actual recorded UV020 main deployment exact-SHA period is not older-version workflow history",()=>{
 const items=[
  run(41,".github/workflows/phase5-cd-github-bounded-pre-tick.yml","success",
   {created_at:"2026-12-14T04:00:00Z"}),
  run(42,".github/workflows/phase5-primary-fids-expiry-no-provider.yml","failure",
   {created_at:"2026-12-14T02:59:00Z"}),
  run(43,".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","success",
   {created_at:"2026-12-20T10:00:00Z",head_sha:"a".repeat(40)})
 ];
 const c=censusRuns(items,{cutoffMs:Date.parse("2026-12-13T00:00:00Z"),
  nowMs:Date.parse("2026-12-21T00:00:00Z")});
 assert.equal(c.runCount,3);
 assert.equal(c.exactUv020WorkflowPeriod.pinnedWorkflowRuns,1);
 assert.equal(c.exactUv020WorkflowPeriod.green,1);
 assert.equal(c.exactUv020WorkflowPeriod.red,0);
 assert.equal(c.exactUv020WorkflowPeriod.recordedDeploymentAtUtc,"2026-12-14T03:55:20Z");
 assert.equal(c.versionsObserved.length,2);
 assert.equal(c.exactUv020WorkflowPeriod.evidenceLimit.includes("NOT_VERIFIED_DATABASE_EXECUTION"),true);
});

test("Dec18 real SOURCE reservation hard-due guard is actionable F015 evidence, not successful HTTP or replay license",()=>{
 const run={id:50269890762,kind:"SOURCE",sha,conclusion:"failure"};
 const steps=[{id:155049274163,status:"completed",name:"exact-private-source-existing-one-get-child",conclusion:"failure"}];
 const log="2026-12-18T11:15:00.9082844Z P6_SOURCE_DIAG SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID\n"+
  "2026-12-18T11:15:00.9086175Z P6_SOURCE_DIAG INNER_FAILED\n"+
  "2026-12-18T11:15:00.9528895Z HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_NO_RETRY_NO_GO_REDACTED";
 const observed=inspectKnownLog(run,steps,()=>log);
 assert.equal(observed.length,1);
 assert.equal(observed[0].primaryHardDueOrInvalidReservationHoldObserved,true);
 assert.equal(observed[0].diagnosticCause,"SOURCE_RESERVATION_REFUSED_PRIMARY_FIDS_HARD_DUE_OR_INVALID");
 assert.equal(observed[0].remediationLead,"F015/W067/H067_RETENTION_PREFLIGHT_NOT_SOURCE_REPLAY");
 assert.equal(observed[0].evidenceClass,"SOURCE_LOG_DIAGNOSTIC_UNVERIFIED_NO_REPLAY");
});

test("Replit Shell refresh leaves private progress and refuses unsafe path",()=>{
 const dir=mkdtempSync(join(tmpdir(),"uv022-ops-progress-"));
 try{
  const state={phase:"FETCHING_METADATA",pagesFetched:6,rowsSeen:600,jobProbesCompleted:0};
  persistUv022AuditProgress(dir,state);
  let v=JSON.parse(readFileSync(join(dir,"PROGRESS.json"),"utf8"));
  assert.equal(v.completedReports,false);
  assert.equal(v.rowsSeen,600);
  assert.equal(statSync(join(dir,"PROGRESS.json")).mode&0o077,0);
  persistUv022AuditProgress(dir,{...state,phase:"DONE",jobProbesCompleted:3});
  v=JSON.parse(readFileSync(join(dir,"PROGRESS.json"),"utf8"));
  assert.equal(v.completedReports,true);
  assert.equal(v.providerCalls,0);
  symlinkSync(dir,join(dir,"link"));
  assert.throws(()=>persistUv022AuditProgress(join(dir,"link"),{...state,phase:"DONE"}),/REFUSED/);
  assert.throws(()=>persistUv022AuditProgress(dir,{...state,pagesFetched:641}),/REFUSED/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test("GitHub 1000-result search cap is resolved by disjoint UTC windows, never false complete",()=>{
 const mainRun=(id,created_at)=>run(id,".github/workflows/phase5-cd-github-bounded-pre-tick.yml","success",{created_at});
 const all=Array.from({length:1100},(_,i)=>mainRun(i+100,i<550?"2026-12-14T09:00:00Z":"2026-12-14T15:00:00Z"));
 const routes=[];
 const fetcher=route=>{
  routes.push(route);
  const q=new URL("https://api.github.com/"+route);
  const [a,b]=q.searchParams.get("created").split("..").map(Date.parse);
  const page=Number(q.searchParams.get("page"));
  const selected=all.filter(x=>Date.parse(x.created_at)>=a&&Date.parse(x.created_at)<=b+999);
  // Simulate real GitHub 1,000 result search cap.
  return {total_count:Math.min(1000,selected.length),workflow_runs:selected.slice((page-1)*100,page*100)};
 };
 const observed=scanHistoricalCreatedIntervals(fetcher,{cutoffMs:Date.parse("2026-12-14T00:01:00Z"),
  nowMs:Date.parse("2026-12-14T23:59:59Z"),maxPages:50});
 assert.equal(observed.raw.length,1100);
 assert.equal(new Set(observed.raw.map(x=>x.id)).size,1100);
 assert.equal(observed.segments,3);
 assert.equal(observed.pages,13);
 assert(routes.every(x=>x.includes("created=")));
 assert.equal(observed.createdWindowFullyScanned,true);
 assert.equal(censusRuns(observed.raw,{cutoffMs:Date.parse("2026-12-14T00:01:00Z"),
  nowMs:Date.parse("2026-12-14T23:59:59Z")}).runCount,1100);
 const allOneSecond=()=>({total_count:1000,workflow_runs:Array.from({length:100},(_,i)=>mainRun(i+1,"2026-12-14T00:00:00Z"))});
 assert.throws(()=>scanHistoricalCreatedIntervals(allOneSecond,{cutoffMs:Date.parse("2026-12-14T00:00:00Z"),
  nowMs:Date.parse("2026-12-14T23:59:59Z"),maxPages:50}),/REFUSED/);
});

test("actual GitHub CLI two-column job-step UTC prefix restores SOURCE 200/204 diagnostic distinction",()=>{
 const prefix=(name,value)=>"exact-private-source-child\tAuthenticate SOURCE\t"+
   "2026-12-20T03:00:39.123456Z "+name+" "+value;
 const base=["INNER_ADMITTED","SOURCE_LOCAL_GEOMETRY_VERIFIED","DUE_QUEUE_BOUND",
  "PREARM_COMMITTED","SIGNED_SLOT_REACHED","RESERVATION_STARTED",
  "RESERVATION_CONFIRMED","HTTP_STARTED"];
 const terminal="P6_SIGNED_PRIVATE_SOURCE_ORIGINAL_P5_CHILD_RETURNED_NOT_PROVIDER_RECEIPT_NO_PRE_POST_CLAIM";
 const code=["HTTP_NO_CONTENT","FIDS_BODY_UNAVAILABLE","OUTCOME_UNOBSERVED"];
 const twoColumn=[...base,...code].map(x=>prefix("P6_SOURCE_DIAG",x));
 twoColumn.push("exact-private-source-child\tAuthenticate SOURCE\t2026-12-20T03:00:40.123Z "+terminal);
 assert.match(normalizeGithubLog(twoColumn[0]),/^2026-12-20T03:00:39\.123456Z P6_SOURCE_DIAG INNER_ADMITTED$/);
 const inspect=raw=>inspectKnownLog({id:50569488631,sha,kind:"SOURCE",conclusion:"success"},
  [{id:156037843818,status:"completed",conclusion:"success",name:"exact-private-source-existing-one-get-child"}],
  ()=>raw.join("\n"));
 let out=inspect(twoColumn);
 assert.equal(out[0].evidenceClass,"SOURCE_HTTP_NO_CONTENT_LOG_OBSERVED_NOT_CUSTODY");
 const success=[...base,"HTTP_OK","FIDS_BODY_VALID","ORIGINAL_PERSIST_STARTED",
  "ORIGINAL_PERSIST_CONFIRMED","OUTCOME_TIMELY"].map(x=>prefix("P6_SOURCE_DIAG",x));
 success.push("exact-private-source-child\tAuthenticate SOURCE\t2026-12-20T03:00:40.123Z "+terminal);
 out=inspect(success);
 assert.equal(out[0].evidenceClass,"SOURCE_ORIGINAL_PERSISTENCE_LOG_OBSERVED_NOT_READBACK");
 // A tabbed command echo is never accepted as the sole diagnostic receipt.
 assert.equal(normalizeGithubLog("job\tstep\techo P6_SOURCE_DIAG HTTP_OK"),
  "job\tstep\techo P6_SOURCE_DIAG HTTP_OK");
 assert.equal(inspect(["job\tstep\techo P6_SOURCE_DIAG HTTP_OK"])[0].evidenceClass,
  "SOURCE_LOG_DIAGNOSTIC_UNVERIFIED_NO_REPLAY");
});
test("release-SHA stratified probes inspect failed SOURCE and successful 204 separately",()=>{
 const mk=(id,kind,result)=>{
  const name={SOURCE:"phase5-one-signed-day-source-child-dispatch.yml",
   RETENTION:"phase5-primary-fids-expiry-no-provider.yml",
   CONTROLLER:"phase6-autonomous-gh-controller-heartbeat-no-provider.yml"}[kind];
  return run(id,".github/workflows/"+name,result,{created_at:"2026-12-18T11:15:00Z"});
 };
 const c=seen([mk(1,"SOURCE","failure"),mk(2,"SOURCE","success"),
  mk(3,"RETENTION","failure"),mk(4,"RETENTION","success"),
  mk(5,"CONTROLLER","failure"),mk(6,"CONTROLLER","success")],
  {cutoffMs:Date.parse("2026-12-13T00:00:00Z")});
 const sample=pickProbes(c.runs,{maxJobs:20,maxLogs:28});
 for(const kind of ["SOURCE","RETENTION","CONTROLLER"])
  for(const conclusion of ["failure","success"])
   assert.equal(sample.sampledByClass[kind+":"+conclusion],1);
 assert.equal(sample.selected.filter(x=>x.needLogs).length,6);
 const release=c.exactUv020WorkflowPeriod;
 assert.equal(release.pinnedWorkflowRuns,6);
 assert.equal(release.byFamily.find(x=>x.kind==="SOURCE").red,1);
 assert.equal(release.byFamily.find(x=>x.kind==="RETENTION").green,1);
});
test("real heartbeat redacted JSON yields bounded stale-schedule lane names, not claims of lost flights",()=>{
 const json='2026-12-21T02:20:52Z {"status":"AUTONOMOUS_GITHUB_CONTROLLERS_NEED_ATTENTION_NO_GO","controllers":'+
  '[{"lane":"DAILY_PREPARE","state":"SCHEDULE_OBSERVATION_STALE"},'+
  '{"lane":"T24","state":"SCHEDULE_OBSERVATION_STALE"},'+
  '{"lane":"SOURCE","state":"WORKFLOW_SUCCESS_NOT_PROOF_COLLECTION"},'+
  '{"lane":"POST_CHILD","state":"CURRENT_POST_PARENT_AND_CHILD_IMPLEMENTED_ACTUAL_RELEASE_UNVERIFIED"}]}';
 const r=inspectKnownLog({id:50713371357,sha,kind:"CONTROLLER",conclusion:"failure"},
  [{id:156488739463,status:"completed",conclusion:"failure",name:"actual-main-nonpaid-controller-heartbeat"}],
  ()=>"job\tstep\t"+json);
 assert.equal(r[0].evidenceClass,"HEARTBEAT_NEEDS_ATTENTION");
 assert.deepEqual(r[0].staleScheduleLanes,["DAILY_PREPARE","T24"]);
 assert.deepEqual(r[0].unverifiedWorkerProofLanes,["SOURCE","POST_CHILD"]);
 assert.equal(r[0].heartbeatObservationDoesNotProvePhysicalWorkerFailure,true);
 const empty=inspectKnownLog({id:1,sha,kind:"CONTROLLER",conclusion:"failure"},
  [{id:2,status:"completed",name:"heartbeat"}],()=>"echo SCHEDULE_OBSERVATION_STALE");
 assert.equal(empty[0].evidenceClass,"CONTROLLER_LOG_UNCLASSIFIED");
 assert.deepEqual(empty[0].staleScheduleLanes,[]);
});
test("invalid metadata is surfaced as bounded run ID/reason, never silently treated as completed history",()=>{
 const invalid=run(99,".github/workflows/phase5-primary-fids-expiry-no-provider.yml","success",
  {status:"completed",head_sha:"bad"});
 const c=seen([invalid,run(5,".github/workflows/phase5-primary-fids-expiry-no-provider.yml")]);
 assert.equal(c.invalidRecords,1);
 assert.deepEqual(c.invalidRunEvidence,[{runId:99,reason:"UNRECOGNIZED_MAIN_RUN_FIELDS"}]);
 assert.equal(c.runCount,1);
 assert.equal(c.status,"PARTIAL_GITHUB_METADATA_CENSUS");
});

test("actual main PRE and T24 redacted hold logs are classified as NO_REPLAY, not fabricated cause",()=>{
 const markers=[
  ["PRE","HOLD_P6_CURRENT_PRIVATE_LATER_PRE_REDACTED_NO_REPLAY","PRE_SIGNED_ROSTER_HELD_NO_REPLAY"],
  ["PRE","HOLD_CURRENT_PRIVATE_LATER_PRE_NO_REPLAY","PRE_BOUNDED_LANE_HELD_NO_REPLAY"],
  ["PRE","HOLD_P6_CURRENT_T24_REDACTED_NO_REPLAY","T24_SIGNED_EXECUTION_HELD_NO_REPLAY"],
  ["PRE","HOLD_P6_T24_ENROLL_REDACTED_STOP_EXACT_RESTART_ONLY","T24_ENROLLMENT_STOP_EXACT_RESTART"],
  ["OBSERVER","HOLD_P6_STORED_SOURCE_DISPATCH_UNKNOWN_OR_RELEASE_NO_REPLAY","STORED_SOURCE_DISPATCH_UNCERTAIN_NO_REPLAY"]
 ];
 for(const [kind,marker,expected] of markers){
  const run={id:1,sha,kind,conclusion:"failure"};
  const jobs=[{id:2,name:"bounded-reviewed-real-pre",status:"completed",conclusion:"failure"}];
  const log="job\tstep\t2026-12-17T21:09:06.820Z "+marker;
  const result=inspectKnownLog(run,jobs,()=>log);
  assert.equal(result[0].evidenceClass,expected,marker);
  assert.equal(result[0].historicalHoldMustNotAuthorizeReplay,true);
  assert.equal(result[0].independentSourceOrPreCustodyUnverified,true);
  const echo=inspectKnownLog(run,jobs,()=> "job\tstep\t2026-12-17T21:09:06.820Z echo '"+marker+"'");
  assert.equal(echo[0].evidenceClass,"RED_LANE_LOG_UNCLASSIFIED",marker);
 }
 const json=inspectKnownLog({id:1,sha,kind:"PRE",conclusion:"failure"},
  [{id:2,status:"completed",conclusion:"failure"}],
  ()=> 'job\tstep\t2026-12-17T21:09:06.820Z {"status":"HOLD_P6_CURRENT_PRIVATE_LATER_PRE_REDACTED_NO_REPLAY","stage":"READ_DUE_ROSTERS"}');
 assert.equal(json[0].evidenceClass,"PRE_SIGNED_ROSTER_HELD_NO_REPLAY");
});
test("cause-balanced sampling includes observed PREPARE and SOURCE parent red failures",()=>{
 const kinds={SOURCE:"phase5-one-signed-day-source-child-dispatch.yml",
  PREPARE:"phase6-nonpaid-source-day-prepare-publish.yml",
  OBSERVER:"phase5-source-upcoming-queue-main-scheduled-readonly.yml"};
 const runs=Object.entries(kinds).map(([kind,path],i)=>run(i+100,".github/workflows/"+path,
  "failure",{created_at:"2026-12-19T12:00:00Z"}));
 const c=seen(runs);
 const sample=pickProbes(c.runs);
 assert.equal(sample.sampledByClass["SOURCE:failure"],1);
 assert.equal(sample.sampledByClass["PREPARE:failure"],1);
 assert.equal(sample.sampledByClass["OBSERVER:failure"],1);
 assert.equal(sample.selected.filter(x=>x.needLogs).length,3);
});
