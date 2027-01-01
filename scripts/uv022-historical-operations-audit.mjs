/** Retrospective real-main operational workflow census, GitHub READ-ONLY.
 * Never labels green workflow a source original, scientific success or UV020.
 * Reuses current collector's proven SOURCE diagnostic and retention classifiers.
 * No production SQL, provider, workflow dispatch, deployment or secret output.
 */
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {execFileSync} from "node:child_process";
import {writeFileSync,renameSync,mkdirSync,lstatSync} from "node:fs";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {classifyRedactedSourceChildLog} from "./uv022-source-outcome-audit.mjs";
import {summarizeRetentionReceipts} from "./uv022-retention-receipt-audit.mjs";

const REPO="HKcode22/ReplitTranvr", MAIN="7c17d960b1188ae5ef48dc0cb3021007d9402016";
const MAIN_BRANCH="main", OWN_BRANCH=RELEASE_BRANCH;
const HEAD_RE=/^[a-f0-9]{40}$/, ID_RE=/^[1-9][0-9]{0,14}$/;
// GitHub repository-run pagination can cap search responses at 1,000.
// Search independent UTC calendar windows, subdividing when >=1,000.
// Never call page 11 of an unfiltered search "complete history".
const MAX_PAGES=640, MAX_SEGMENTS=256, PAGE_SIZE=100, MAX_JOB_PROBES=120, MAX_LOG_PROBES=28;
const UV020_DEPLOYED_AT_UTC="2026-12-14T03:55:20Z";
const cats=Object.freeze({
 SOURCE:"F003/F005/F010/F016/F017; W063/H063; C006",
 PRE:"F026/F027/F033; W075/H075; C001/C002",
 POST:"F042/F048; C003",
 RETENTION:"F015/F041/F048; W067/H067; C010; S040",
 EARLY_DRAW:"F003/F016; source calendar/draw scope; C009",
 ADS_B:"F029/F048; independent source/rights; C008",
 CONTROLLER:"F034/F041; W074/H074; C009/C010",
 PREPARE:"F026/F033/F048; C001/C002",
 OBSERVER:"F034/F041/F048; C009",
 OTHER:"F048; determine exact incident scope before tier attribution"
});
const workflows=Object.freeze({
 "phase5-one-signed-day-source-child-dispatch.yml":"SOURCE",
 "phase5-one-signed-future-post-v0083-main-manual.yml":"POST",
 "phase6-stored-post-recovery-no-provider.yml":"POST",
 "phase5-primary-fids-expiry-no-provider.yml":"RETENTION",
 "phase5-private-blob-retention-readonly-sentinel-no-provider.yml":"RETENTION",
 "phase5-six-slot-approved-early-four-airport-draw.yml":"EARLY_DRAW",
 "phase6-adsb-study-flight-collection.yml":"ADS_B",
 "phase5-cd-github-bounded-pre-tick.yml":"PRE",
 "phase6-private-later-enrollment.yml":"PRE",
 "phase5-cd-github-one-queued-t24-witness-main-manual.yml":"PRE",
 "phase6-nonpaid-source-day-prepare-publish.yml":"PREPARE",
 "phase5-cd-github-existing-queue-lease-watchdog.yml":"CONTROLLER",
 "phase6-rolling-controller-bounded-session.yml":"CONTROLLER",
 "phase6-autonomous-gh-controller-heartbeat-no-provider.yml":"CONTROLLER",
 "phase6-private-transport-two-login-readonly-manual.yml":"CONTROLLER",
 "phase5-source-upcoming-queue-main-scheduled-readonly.yml":"OBSERVER",
 "phase5-phase6-append-only-day-shard-dbclock-readonly.yml":"OBSERVER",
 "phase5-autonomous-clock-canary-no-provider.yml":"OBSERVER"
});
const statuses=new Set(["queued","in_progress","requested","pending","waiting","completed"]);
const conclusions=new Set(["success","failure","cancelled","skipped","timed_out","action_required","neutral","stale",null]);
const fail=()=>{throw Error("UV022_HISTORICAL_READONLY_AUDIT_REFUSED")};
const utc=s=>typeof s==="string"&&Number.isFinite(Date.parse(s))?Date.parse(s):null;
const boundedInt=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const safeStep=x=>typeof x==="string"&&/^[A-Za-z0-9 _.,():/-]{1,110}$/.test(x)?x:"FAILED_STEP_NAME_REDACTED";
const workflowPath=x=>{const s=typeof x==="string"?x.split("/").at(-1):"";return /^[a-zA-Z0-9_.-]{1,120}\.yml$/.test(s)?s:"UNCLASSIFIED_WORKFLOW"};
const kindOf=x=>workflows[x]||"OTHER";
const url=id=>"https://github.com/"+REPO+"/actions/runs/"+id;
const safeEnv=()=>{
 const o={PATH:process.env.PATH||"/usr/bin:/bin",HOME:process.env.HOME||"/tmp"};
 for(const k of ["GH_TOKEN","GITHUB_TOKEN","GH_HOST","XDG_CONFIG_HOME","XDG_DATA_HOME","XDG_STATE_HOME"])
  if(typeof process.env[k]==="string")o[k]=process.env[k];
 return o;
};
const gh=(args,{maxBuffer=6*1024*1024,timeout=18000}={})=>{
 try{return execFileSync("gh",args,{encoding:"utf8",timeout,maxBuffer,env:safeEnv(),stdio:["ignore","pipe","ignore"]})}
 catch{fail()}
};
const api=route=>{
 const s=gh(["api",route],{maxBuffer:8*1024*1024});
 try{return JSON.parse(s)}catch{fail()}
};
export function normalizeRun(r){
 if(!r||!boundedInt(r.id,1,Number.MAX_SAFE_INTEGER)||!HEAD_RE.test(r.head_sha??"")||
   r.head_branch!==MAIN_BRANCH||!statuses.has(r.status)||!conclusions.has(r.conclusion??null)||
   (r.status==="completed"&&!r.conclusion)||utc(r.created_at)===null)return null;
 const wf=workflowPath(r.path);
 const started=utc(r.run_started_at),ended=utc(r.updated_at),created=utc(r.created_at);
 return Object.freeze({id:r.id,sha:r.head_sha,workflow:wf,kind:kindOf(wf),
  status:r.status,conclusion:r.conclusion??null,event:typeof r.event==="string"?r.event.slice(0,30):null,
  createdAtUtc:r.created_at,
  queueDelaySec:started!==null&&started>=created?Math.round((started-created)/1000):null,
  observedRunElapsedSec:ended!==null&&started!==null&&ended>=started&&r.status==="completed"?
   Math.round((ended-started)/1000):null,url:url(r.id)});
}

/** Exact created-at interval census. The API caps broad result windows
 * at 1000, even when the repository has thousands of additional runs.
 * Every leaf has total_count <1000 and is fully paged, otherwise refuse.
 * Split by whole UTC seconds; never overlap or invent missing runs.
 * If the terminal has interrupted the call, onProgress retains evidence
 * of work already inspected but never marks unscanned intervals complete. */
export function scanHistoricalCreatedIntervals(fetchRuns,{cutoffMs,nowMs,onProgress=()=>{},maxPages=MAX_PAGES}={}){
 if(typeof fetchRuns!=="function"||typeof onProgress!=="function"||
  !Number.isSafeInteger(cutoffMs)||!Number.isSafeInteger(nowMs)||
  cutoffMs>=nowMs||!boundedInt(maxPages,1,MAX_PAGES))fail();
 const step=86400000;let pages=0,segments=0;const raw=[];
 const start=Math.floor(cutoffMs/step)*step;
 const end=Math.floor(nowMs/1000)*1000;
 const stamp=x=>new Date(x).toISOString().replace(".000Z","Z");
 const query=(from,to,page)=>{
  if(++pages>maxPages)fail();
  const created=encodeURIComponent(stamp(from)+".."+stamp(to));
  const route="repos/"+REPO+"/actions/runs?branch=main&created="+created+
   "&per_page="+PAGE_SIZE+"&page="+page;
  const data=fetchRuns(route);
  if(!data||!Number.isSafeInteger(data.total_count)||data.total_count<0||
   !Array.isArray(data.workflow_runs)||data.workflow_runs.length>PAGE_SIZE)fail();
  onProgress({pagesFetched:pages,rowsSeen:raw.length,jobProbesCompleted:0});
  return data;
 };
 const interval=(from,to)=>{
  if(++segments>MAX_SEGMENTS||to<from)fail();
  const first=query(from,to,1),total=first.total_count;
  if(total>=1000){
   if(to-from<1000)fail();
   const midpoint=from+Math.floor((to-from)/2000)*1000;
   if(midpoint<from||midpoint>=to)fail();
   interval(from,midpoint);
   interval(midpoint+1000,to);
   return;
  }
  const count=Math.max(1,Math.ceil(total/PAGE_SIZE));
  const records=[...first.workflow_runs];
  if(records.length!==Math.min(PAGE_SIZE,total))fail();
  for(let p=2;p<=count;p++){
   const page=query(from,to,p);
   if(page.total_count!==total||page.workflow_runs.length!==
     Math.min(PAGE_SIZE,total-(p-1)*PAGE_SIZE))fail();
   records.push(...page.workflow_runs);
  }
  if(records.length!==total||records.some(x=>{
   const t=utc(x?.created_at);
   return t===null||t<from||t>to+999||x.head_branch!==MAIN_BRANCH;
  }))fail();
  raw.push(...records);
  onProgress({pagesFetched:pages,rowsSeen:raw.length,jobProbesCompleted:0});
 };
 for(let from=start;from<=end;from+=step)
  interval(from,Math.min(from+step-1000,end));
 return Object.freeze({raw,pages,segments,createdWindowFullyScanned:true});
}

export function censusRuns(raw,{cutoffMs,nowMs,maxPagesReached=false}){
 if(!Array.isArray(raw)||!Number.isFinite(cutoffMs)||!Number.isFinite(nowMs)||cutoffMs>=nowMs)fail();
 const seen=new Set(),runs=[],invalid=[];
 const invalidEvidence=(r,reason)=>Object.freeze({
  runId:boundedInt(r?.id,1,Number.MAX_SAFE_INTEGER)?r.id:null,
  reason
 });
 for(const r of raw){
  if(utc(r?.created_at)===null||r.created_at&&utc(r.created_at)>=nowMs+300000){
   invalid.push(invalidEvidence(r,"MALFORMED_OR_FUTURE_RUN_CLOCK"));continue
  }
  if(utc(r.created_at)<cutoffMs||r.head_branch!==MAIN_BRANCH)continue;
  const n=normalizeRun(r);if(!n){invalid.push(invalidEvidence(r,"UNRECOGNIZED_MAIN_RUN_FIELDS"));continue}
  if(seen.has(n.id)){invalid.push(invalidEvidence(r,"DUPLICATE_RUN_ID"));continue}
  seen.add(n.id);runs.push(n);
 }
 runs.sort((a,b)=>b.id-a.id);
 const categories=Object.keys(cats).map(kind=>{
  const v=runs.filter(r=>r.kind===kind),count=k=>v.filter(x=>x.conclusion===k).length;
  const active=v.filter(x=>x.status!=="completed").length;
  const last=v[0]??null;
  const delays=v.map(x=>x.queueDelaySec).filter(x=>x!==null).sort((a,b)=>a-b);
  return Object.freeze({kind,tierCrosswalk:cats[kind],total:v.length,
   success:count("success"),failure:count("failure"),skipped:count("skipped"),
   cancelled:count("cancelled"),timedOut:count("timed_out"),active,
   otherTerminal:v.filter(x=>x.status==="completed"&&!["success","failure","skipped","cancelled","timed_out"].includes(x.conclusion)).length,
   p95GithubQueueDelaySeconds:delays.length?delays[Math.ceil(.95*delays.length)-1]:null,
   newestRunId:last?.id??null,newestConclusion:last?.conclusion??null});
 });
 const olderSha=[...new Set(runs.map(r=>r.sha))].sort();
 const deploymentMs=Date.parse(UV020_DEPLOYED_AT_UTC);
 const uv020PinnedRuns=runs.filter(x=>x.sha===MAIN&&utc(x.createdAtUtc)>=deploymentMs);
 const exactUv020WorkflowPeriod=Object.freeze({
  mainReleaseSha:MAIN,recordedDeploymentAtUtc:UV020_DEPLOYED_AT_UTC,
  pinnedWorkflowRuns:uv020PinnedRuns.length,
  green:uv020PinnedRuns.filter(x=>x.conclusion==="success").length,
  red:uv020PinnedRuns.filter(x=>x.conclusion==="failure").length,
  cancelled:uv020PinnedRuns.filter(x=>x.conclusion==="cancelled").length,
  queuedOrActive:uv020PinnedRuns.filter(x=>x.status!=="completed").length,
  evidenceLimit:"WORKFLOW_GIT_SHA_AND_HISTORICAL_DEPLOYMENT_CHECKPOINT_ONLY_NOT_VERIFIED_DATABASE_EXECUTION",
  byFamily:Object.freeze(Object.keys(cats).map(kind=>{
   const a=uv020PinnedRuns.filter(x=>x.kind===kind);
   return Object.freeze({kind,total:a.length,green:a.filter(x=>x.conclusion==="success").length,
    red:a.filter(x=>x.conclusion==="failure").length,skipped:a.filter(x=>x.conclusion==="skipped").length,
    cancelled:a.filter(x=>x.conclusion==="cancelled").length,
    active:a.filter(x=>x.status!=="completed").length});
  }))
 });
 return Object.freeze({status:invalid.length||maxPagesReached?"PARTIAL_GITHUB_METADATA_CENSUS":"GITHUB_METADATA_CENSUS",
  mainShaAtAudit:MAIN,windowStartUtc:new Date(cutoffMs).toISOString(),observedAtUtc:new Date(nowMs).toISOString(),
  runCount:runs.length,invalidRecords:invalid.length,invalidRunEvidence:invalid.slice(0,16),
  maxPagesReached,versionsObserved:olderSha,
  versionAttribution:"MAIN_WORKFLOW_SHA_ONLY_UV020_NOT_ASSUMED",exactUv020WorkflowPeriod,categories,runs});
}
export function pickProbes(runs,{maxJobs=MAX_JOB_PROBES,maxLogs=MAX_LOG_PROBES}={}){
 const failed=runs.filter(x=>["failure","timed_out","action_required"].includes(x.conclusion));
 const byKind=new Map(),picks=[];
 // Breadth first across causal families, then newest remaining incidents.
 for(const r of failed){if(!byKind.has(r.kind))byKind.set(r.kind,[]);byKind.get(r.kind).push(r)}
 while(picks.length<maxJobs&&[...byKind.values()].some(x=>x.length))
  for(const v of byKind.values()){if(picks.length>=maxJobs)break;if(v.length)picks.push(v.shift())}
 const selected=new Map(picks.map(x=>[x.id,{run:x,needLogs:false}]));
 // Real causal sampling must include failures AND successes for SOURCE,
 // retention and heartbeat; a newest-green-only selection hid recurring
 // hard-due SOURCE refusals. Prefer exact UV020 deployed SHA and date, then
 // older evidence if a class has no recent candidate. All failures remain
 // counted in the census even when only some job logs can be sampled.
 const deployedAt=Date.parse(UV020_DEPLOYED_AT_UTC);
 const budget=[
  {kind:"SOURCE",conclusion:"failure",limit:6},
  {kind:"SOURCE",conclusion:"success",limit:5},
  {kind:"RETENTION",conclusion:"failure",limit:5},
  {kind:"RETENTION",conclusion:"success",limit:2},
  {kind:"CONTROLLER",conclusion:"failure",limit:3},
  {kind:"CONTROLLER",conclusion:"success",limit:1},
  {kind:"PRE",conclusion:"failure",limit:1},
  {kind:"PRE",conclusion:"success",limit:1},
  {kind:"PREPARE",conclusion:"failure",limit:1},
  {kind:"OBSERVER",conclusion:"failure",limit:2},
  {kind:"POST",conclusion:"failure",limit:1}
 ];
 let slots=0;
 const sampledByClass={};
 for(const {kind,conclusion,limit} of budget){
  const matching=runs.filter(x=>x.kind===kind&&x.conclusion===conclusion&&x.status==="completed")
   .sort((a,b)=>{
    const ap=a.sha===MAIN&&utc(a.createdAtUtc)>=deployedAt?1:0;
    const bp=b.sha===MAIN&&utc(b.createdAtUtc)>=deployedAt?1:0;
    return bp-ap||b.id-a.id;
   });
  let observed=0;
  for(const r of matching){
   if(observed>=limit||slots>=maxLogs)break;
   if(!selected.has(r.id))selected.set(r.id,{run:r,needLogs:true});
   else selected.get(r.id).needLogs=true;
   observed++;slots++;
  }
  sampledByClass[kind+":"+conclusion]=observed;
 }
 const array=[...selected.values()];
 return {selected:array.slice(0,maxJobs+maxLogs),failedTotal:failed.length,
  failedJobProbesBudget:maxJobs,logsSampleCap:maxLogs,sampledByClass,
  unsampledFailures:Math.max(0,failed.length-picks.length)};
}
export function summarizeJobMetadata(x,runId){
 if(!x||!Array.isArray(x.jobs)||!Number.isSafeInteger(x.total_count)||
    x.total_count>x.jobs.length||x.jobs.length>100)return {status:"JOBS_INCOMPLETE"};
 const jobs=x.jobs.filter(j=>j&&j.run_id===runId).map(j=>({
  id:j.id,name:safeStep(j.name),
  status:statuses.has(j.status)?j.status:"unknown",
  conclusion:conclusions.has(j.conclusion??null)?j.conclusion??null:"unknown",
  failedStep:(j.steps??[]).filter(s=>s.conclusion==="failure").map(s=>safeStep(s.name)).slice(0,3)
 }));
 if(!jobs.length)return {status:"JOBS_UNVERIFIED"};
 return {status:"JOB_METADATA_OBSERVED",jobs};
}
// gh run view --job --log prefixes *both* the job and step columns.
// Removing one tab leaves the step name before the timestamp and destroys
// genuine, otherwise-valid SOURCE/retention receipts. Consume only 1..4
// bounded tab-separated headers when followed by an exact runner UTC clock.
// Never interpret arbitrary echoed shell source as a protected receipt.
export const normalizeGithubLog=x=>x.split(/\r?\n/).map(l=>{
 const match=/^(?:[^\t\r\n]{1,240}\t){1,4}(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z .*)$/.exec(l);
 return match?match[1]:l;
}).join("\n");
export function inspectKnownLog(run,jobs,loadLog){
 const results=[];
 for(const j of jobs.filter(j=>Number.isSafeInteger(j.id)&&j.id>0&&j.status==="completed"&&j.conclusion!=="skipped").slice(0,2)){
  let log;try{log=normalizeGithubLog(loadLog(j.id))}catch{continue}
  if(run.kind==="SOURCE"){
   const r=classifyRedactedSourceChildLog(log);
   // Actual historical Dec18 failures explicitly reached reservation,
   // then refused on the existing primary FIDS hard-due/invalid guard.
   // This is a redacted *observed status*, not license to bypass expiry.
   const dueHold=log.split(/\r?\n/).some(x=>
    /(?:^|\s)P6_SOURCE_DIAG SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID(?:\s|$)/.test(x));
   results.push({jobId:j.id,evidenceClass:r.status,
    primaryHardDueOrInvalidReservationHoldObserved:dueHold,
    ...(dueHold?{diagnosticCause:"SOURCE_RESERVATION_REFUSED_PRIMARY_FIDS_HARD_DUE_OR_INVALID",
      remediationLead:"F015/W067/H067_RETENTION_PREFLIGHT_NOT_SOURCE_REPLAY"}:{})});
  }else if(run.kind==="RETENTION"&&run.sha===MAIN){
   // The actual classifier refuses stale or inconsistent SQL chain claims.
   const other=jobs.find(x=>x.name==="phase7-expiry");
   if(j.name!=="primary-fids-expiry"&&j.name!=="phase7-expiry")continue;
   try{
    const otherLog=other&&other.id!==j.id?normalizeGithubLog(loadLog(other.id)):"";
    const x=summarizeRetentionReceipts({runId:run.id,workflowConclusion:run.conclusion,
      mainSha:run.sha,primaryLog:j.name==="primary-fids-expiry"?log:otherLog,
      phase7Log:j.name==="phase7-expiry"?log:otherLog});
    results.push({jobId:j.id,evidenceClass:x.status,
     primaryIndependentReadback:x.primary.verifiedReadback,
     privateIndependentReadback:x.private.verifiedReadback,
     privateInitialDuePackets:x.private.duePacketsAtInitialReadback,
     privateDeletedPackets:x.private.packetsClearedInRun,
     researchIndependentReadback:x.research.verifiedReadback,
     deadlineComplianceVerified:false,backupOrPitrVerified:false});
   }catch{results.push({jobId:j.id,evidenceClass:"RETENTION_LOG_UNVERIFIED"})}
  }else if(["PRE","PREPARE","OBSERVER","POST"].includes(run.kind)){
   // Earlier actual main PRE and stored source parent red logs carry only
   // limited redacted disposition names. Recognize those names ONLY as
   // proof of a reported HOLD, not as a verified root cause or lost flight.
   // Some PRE writes may be irreversible: retain NO_REPLAY uncertainty.
   const accepted=new Map([
    ["HOLD_P6_CURRENT_PRIVATE_LATER_PRE_REDACTED_NO_REPLAY","PRE_SIGNED_ROSTER_HELD_NO_REPLAY"],
    ["HOLD_CURRENT_PRIVATE_LATER_PRE_NO_REPLAY","PRE_BOUNDED_LANE_HELD_NO_REPLAY"],
    ["HOLD_P6_CURRENT_T24_REDACTED_NO_REPLAY","T24_SIGNED_EXECUTION_HELD_NO_REPLAY"],
    ["HOLD_P6_T24_ENROLL_REDACTED_STOP_EXACT_RESTART_ONLY","T24_ENROLLMENT_STOP_EXACT_RESTART"],
    ["HOLD_P6_STORED_SOURCE_DISPATCH_UNKNOWN_OR_RELEASE_NO_REPLAY","STORED_SOURCE_DISPATCH_UNCERTAIN_NO_REPLAY"]
   ]);
   const clock=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z /;
   const markers=[];
   for(const l of log.split(/\r?\n/)){
    if(!clock.test(l))continue;
    const data=l.replace(clock,"");
    // Either a bare exact marker or a quoted top-level status value. A
    // marker inside a shell command or unrelated log is not accepted.
    const status=accepted.has(data)?data:
     /^\{"status":"[A-Z0-9_]+"/.test(data)?/^\{"status":"([A-Z0-9_]+)"/.exec(data)?.[1]:null;
    if(accepted.has(status))markers.push(accepted.get(status));
   }
   results.push({jobId:j.id,evidenceClass:markers.length===1?markers[0]:
    markers.length>1?"MULTIPLE_REDACTED_LANE_HOLDS_NOT_CAUSAL_ATTRIBUTION":
    "RED_LANE_LOG_UNCLASSIFIED",
    independentSourceOrPreCustodyUnverified:true,
    historicalHoldMustNotAuthorizeReplay:true});
  }else if(run.kind==="CONTROLLER"){
   // Real heartbeat logging contains redacted JSON: it may be unparsable
   // because GitHub masks digits in timestamp fields. Extract ONLY known
   // lane/state tokens from the actual result line, never raw identities or
   // the nested controller JSON, and never call a stale read "paid failed".
   const line=log.split(/\r?\n/).find(x=>/^\d{4}-\d{2}-\d{2}T[^\s]+Z \{"status":"AUTONOMOUS_GITHUB_CONTROLLERS_/.test(x));
   const attention=line?.includes('"status":"AUTONOMOUS_GITHUB_CONTROLLERS_NEED_ATTENTION_NO_GO"')===true;
   const healthy=line?.includes('"status":"AUTONOMOUS_GITHUB_CONTROLLERS_HEALTHY_NO_GO"')===true;
   const signal=attention?"HEARTBEAT_NEEDS_ATTENTION":healthy?
    "HEARTBEAT_HEALTHY_NOT_COLLECTION_PROOF":"CONTROLLER_LOG_UNCLASSIFIED";
   const laneSet=new Set(["EARLY_DRAW","SOURCE","PRE","PRE_RECOVERY","DAY_SHARD_SELECTOR",
    "DAILY_PREPARE","PRE_ENROLLMENT","T24","RETENTION","POST_CHILD","PRIVATE_SOURCE_PUBLISHER"]);
   const allowed=/^[A-Z][A-Z0-9_]{0,90}$/;
   const states=[...(line??"").matchAll(/"lane":"([A-Z][A-Z0-9_]{0,45})","state":"([A-Z][A-Z0-9_]{0,90})"/g)]
    .map(m=>({lane:m[1],state:m[2]}))
    .filter(x=>laneSet.has(x.lane)&&allowed.test(x.state));
   const distinct=new Set(states.map(x=>x.lane));
   results.push({jobId:j.id,evidenceClass:signal,controllerStatesPartiallyObserved:
    states.length>0&&distinct.size===states.length,
    staleScheduleLanes:[...new Set(states.filter(x=>x.state==="SCHEDULE_OBSERVATION_STALE").map(x=>x.lane))],
    unverifiedWorkerProofLanes:[...new Set(states.filter(x=>
     x.state==="WORKFLOW_SUCCESS_NOT_PROOF_COLLECTION"||x.state.includes("ACTUAL_RELEASE_UNVERIFIED")).map(x=>x.lane))],
    heartbeatObservationDoesNotProvePhysicalWorkerFailure:true});
  }
 }
 return results;
}
const loadJobs=id=>api("repos/"+REPO+"/actions/runs/"+id+"/jobs?per_page=100");
const loadJobLog=(run,job)=>gh(["run","view",String(run),"-R",REPO,"--job",String(job),"--log"],{
 maxBuffer:2*1024*1024,timeout:20000});
export function renderMarkdown(result){
 const c=result.census;const lines=[
 "# Historic operations → UV022 regression audit (read-only)",
 "",
 "**Coverage:** "+c.windowStartUtc+" to "+c.observedAtUtc+" UTC; "+
 c.runCount+" workflow run records; SHA count "+c.versionsObserved.length+".",
 "**Completeness:** "+(result.metadataComplete?"Created-at metadata fully covered":"PARTIAL metadata — inspect invalid records")+
 "; causal job/log samples always partial until independently reviewed, and no physical/source acceptance is inferred.",
 "**Recorded UV020 deployment:** December 14, 2026 at 03:55:20Z on main SHA "+MAIN+
 ". Main run records at that SHA since this timestamp: "+
 c.exactUv020WorkflowPeriod.pinnedWorkflowRuns+
 " (green "+c.exactUv020WorkflowPeriod.green+", red "+c.exactUv020WorkflowPeriod.red+
 "); this is workflow evidence, NOT actual DB/flight outcome proof.",
 "**Version attribution:** these are main-branch workflow records, NOT independently proved to all be UV020. "+
 "The active code SHA and true production receipts matter. Do not sum successes as flight originals.",
 "**Collector:** authenticated GitHub GET only, no production SQL, provider, API spending, workflow dispatch or mutation.",
 "",
 "## UV020 exact deployed-SHA operational breakdown (NOT source yield)",
 "| Family | GitHub runs | Green | Red | Skipped | Cancelled | Active |",
 "|---|---:|---:|---:|---:|---:|---:|",
 ...c.exactUv020WorkflowPeriod.byFamily.map(r=>"| "+r.kind+" | "+r.total+" | "+r.green+
  " | "+r.red+" | "+r.skipped+" | "+r.cancelled+" | "+r.active+" |"),
 "",
 "## All versions in the 21-day window (NOT UV020-only)",
 "The following all-version table includes older/review branches and must not be used as the UV020 release failure rate.",
 "",
 "## Workflow-level census (not scientific yield)",
 "| Family | Runs | Green | Red | Skipped | Cancelled | Timed out | Active | GH queue p95 (s) | Tier leads |",
 "|---|---:|---:|---:|---:|---:|---:|---:|---:|---|"
 ];
 for(const r of c.categories)
  lines.push("| "+r.kind+" | "+r.total+" | "+r.success+" | "+r.failure+" | "+r.skipped+" | "+r.cancelled+
   " | "+r.timedOut+" | "+r.active+" | "+(r.p95GithubQueueDelaySeconds??"n/a")+
   " | "+r.tierCrosswalk+" |");
 lines.push("","## Direct failure receipts (sampled job steps, not root-cause proof)","");
 for(const p of result.probes.filter(x=>x.run.conclusion==="failure").slice(0,80)){
  const failed=(p.jobEvidence?.jobs??[]).filter(x=>x.conclusion==="failure").flatMap(x=>x.failedStep??[]);
  lines.push("- ["+p.run.id+"]("+p.run.url+"): "+p.run.kind+" / "+p.run.workflow+
   " — "+(failed.length?failed.join("; "):"failed step unobserved")+
   "; tier leads "+cats[p.run.kind]+".");
 }
 lines.push("","## Structured real-log observations (bounded sample; never raw logs)","");
 for(const p of result.probes.filter(x=>x.signals?.length)){
  const labels=p.signals.map(x=>x.evidenceClass+
   (x.primaryHardDueOrInvalidReservationHoldObserved?" / PRIMARY_HARD_DUE_RESERVATION_HOLD":"")+
   (x.staleScheduleLanes?.length?" / STALE_SCHEDULE:"+x.staleScheduleLanes.join(","):"")).join(", ");
  lines.push("- ["+p.run.id+"]("+p.run.url+"): "+p.run.kind+" — "+labels+
   (p.signals.some(x=>x.privateInitialDuePackets!==null&&x.privateInitialDuePackets!==undefined)?
     "; private initial due "+p.signals.find(x=>x.privateInitialDuePackets!==null)?.privateInitialDuePackets:"")+".");
 }
 lines.push("","## UV022 actions tied to observed F/W/H evidence","",
  "1. **F015 / W067/H067 — retention:** a red job can have acknowledged deletions and still represent a hard deadline incident. Actual Dec18 SOURCE child logs also show reservation refusal PRIMARY_FIDS_HARD_DUE_OR_INVALID. Require independent due-only expiry cadence, durable readback, exact deadline clocks and separate backup/PITR evidence; do not bypass the SOURCE guard, replay or restore expired originals.",
  "2. **F026/F027/F033 — PRE:** verify genuinely timely T−6, independent of optional T−24/T−90/weather/ADS-B; measure signed roster denominator, candidate/claim/commit/readback at cutoff, unknown COMMIT holds and missed queue pages.",
  "3. **F003/F010/F016 — SOURCE:** distinguish HTTP 204 (no source original) from HTTP 200 with original-persistence log; only actual independent custody receipt proves preservation. One physical GET per signed opportunity; no replay unknown outcomes.",
  "4. **F042/F048 — POST:** separate actual acquisition, independent review/settlement and physical gate-out from schedule-revision proxies, censored rows and NO_DUE statuses.",
  "5. **F034/F041 — automation:** a green relay/controller or workflow does not prove worker activity. Compare liveness, queue backlog, owner SHA, current protected roles, actual readbacks and original cutoffs.",
  "",
  "## Evidence limits and deployment boundary","",
  "- Job status PASS/FAIL measures GitHub workflow execution only. No F/W/H is closed merely because a workflow is green.",
  "- GitHub queue delay is runner metadata, NOT observed SOURCE/PRE cutoff margin; no claim of physical event or Stage14 concurrency performance.",
  "- Sampled real logs are not the whole collection population. Do not calculate scientific yield or rights/STOP/budget from this report.",
  "- Original paid child, actual SOURCE/PRE/POST rows, role commissioning, restricted DB inventory and backups require separately authorized protected readback.",
  "- UV022 deployment remains held until branch-owned execution, current signed rights/budget/STOP, scoped actor roles, no-replay, source/private/research+backup retention are verified.",
  "",
  "## Coverage warnings","",
  "- Sampled jobs "+result.probes.length+" / observed failures "+result.probePlan.failedTotal+
   "; unsampled failures "+result.probePlan.unsampledFailures+
   " (intentional bounded log sampling; not missing workflow metadata).",
  "- Cause-balanced log sample "+JSON.stringify(result.probePlan.sampledByClass)+
   "; all non-sampled outcomes remain visible in immutable GitHub run IDs.",
  "- Authenticated created-time partition GET pages "+result.pagesRequested+" (max "+MAX_PAGES+
   "); complete UTC interval coverage "+result.createdWindowFullyScanned+
   ". GitHub's broad query caps at 1,000; the collector subdivides until every interval is below that cap.",
  "- Job metadata failures "+result.jobErrors+
   "; log metadata failures "+result.logErrors+
   "; invalid run records "+c.invalidRecords+
   " (safe run IDs/reasons "+JSON.stringify(c.invalidRunEvidence)+").",
  "- Status: "+result.status+"."
 );
 return lines.join("\n")+"\n";
}
const tsv=(rows,fields)=>[fields.join("\t"),...rows.map(row=>fields.map(f=>{
 const v=row[f];return v===null||v===undefined?"":String(v).replace(/[\t\r\n]/g," ");
}).join("\t"))].join("\n")+"\n";
/** Persist redacted progress *during* pagination and job sampling so an
 * interrupted Replit Shell has a durable partial result, never a fake PASS.
 * The actual complete reports are atomically published only at the end. */
export function persistUv022AuditProgress(output,state){
 if(!state||!["FETCHING_METADATA","PROBING_JOBS","DONE"].includes(state.phase)||
  !boundedInt(state.pagesFetched,0,MAX_PAGES)||!boundedInt(state.rowsSeen,0,MAX_PAGES*PAGE_SIZE)||
  !boundedInt(state.jobProbesCompleted,0,MAX_JOB_PROBES+MAX_LOG_PROBES))fail();
 const dest=resolve(output);if(dest==="/")fail();
 try{
  const stat=lstatSync(dest);
  if(!stat.isDirectory()||stat.isSymbolicLink())fail();
 }catch(e){if(e?.code!=="ENOENT")fail();mkdirSync(dest,{recursive:true,mode:0o700})}
 const file=join(dest,"PROGRESS.json");
 const tmp=file+".tmp-"+process.pid;
 const payload=JSON.stringify({
  status:"UV022_REPLIT_READONLY_AUDIT_PROGRESS_NOT_SCIENTIFIC_GO",
  phase:state.phase,pagesFetched:state.pagesFetched,rowsSeen:state.rowsSeen,
  jobProbesCompleted:state.jobProbesCompleted,
  completedReports:state.phase==="DONE",providerCalls:0,databaseWrites:0,
  paidGo:false
 },null,2)+"\n";
 writeFileSync(tmp,payload,{mode:0o600,flag:"wx"});renameSync(tmp,file);
}
function save(output,result){
 const dest=resolve(output);if(dest==="/")fail();
 try{const st=lstatSync(dest);if(!st.isDirectory()||st.isSymbolicLink())fail()}
 catch(e){if(e?.code!=="ENOENT")fail();mkdirSync(dest,{recursive:true,mode:0o700})}
 const files={
  "SUMMARY.md":renderMarkdown(result),
  "SUMMARY.json":JSON.stringify(result,null,2)+"\n",
  "RUNS.tsv":tsv(result.census.runs,["id","sha","workflow","kind","status","conclusion","event","createdAtUtc","queueDelaySec","observedRunElapsedSec","url"]),
  "FAILURES.tsv":tsv(result.census.runs.filter(x=>["failure","timed_out","action_required"].includes(x.conclusion)),
   ["id","sha","workflow","kind","status","conclusion","createdAtUtc","url"])
 };
 for(const [name,value] of Object.entries(files)){
  const tmp=join(dest,"."+name+".tmp-"+process.pid);
  writeFileSync(tmp,value,{mode:0o600,flag:"wx"});renameSync(tmp,join(dest,name));
 }
 return dest;
}
async function main(){
 if(process.argv.length!==5||process.argv[2]!=="--live"||
  !/^([1-9]|[1-7][0-9]|80)$/.test(process.argv[3]))fail();
 const days=Number(process.argv[3]),output=process.argv[4];
 const nowMs=Date.now(),cutoffMs=nowMs-days*86400000;
 persistUv022AuditProgress(output,{phase:"FETCHING_METADATA",pagesFetched:0,rowsSeen:0,jobProbesCompleted:0});
 const scan=scanHistoricalCreatedIntervals(api,{cutoffMs,nowMs,onProgress:progress=>
  persistUv022AuditProgress(output,{phase:"FETCHING_METADATA",...progress})});
 const {raw,pages,createdWindowFullyScanned}=scan;
 const olderBoundaryReached=createdWindowFullyScanned,maxPagesReached=false;
 const census=censusRuns(raw,{cutoffMs,nowMs,maxPagesReached});
 const plan=pickProbes(census.runs),probes=[],jobErrors=0,logErrors=0;
 let logs=0;
 for(const item of plan.selected){
  let details=null,signals=[];
  try{details=summarizeJobMetadata(loadJobs(item.run.id),item.run.id)}
  catch{jobErrors++;details={status:"JOB_METADATA_FETCH_FAILED"}}
  if(item.needLogs&&details?.status==="JOB_METADATA_OBSERVED"&&
    logs<MAX_LOG_PROBES){
   logs++;
   try{signals=inspectKnownLog(item.run,details.jobs,id=>loadJobLog(item.run.id,id))}
   catch{logErrors++}
  }
  probes.push({run:{id:item.run.id,sha:item.run.sha,kind:item.run.kind,workflow:item.run.workflow,
    status:item.run.status,conclusion:item.run.conclusion,url:item.run.url},
   jobEvidence:details,signals});
  persistUv022AuditProgress(output,{phase:"PROBING_JOBS",pagesFetched:pages,
   rowsSeen:raw.length,jobProbesCompleted:probes.length});
 }
 const metadataComplete=olderBoundaryReached&&!maxPagesReached&&census.invalidRecords===0;
 const complete=metadataComplete&&plan.unsampledFailures===0&&jobErrors===0&&logErrors===0;
 const result={schema:"uv022.real-main-retrospective-readonly.v1",
  status:metadataComplete?"GITHUB_CREATED_AT_METADATA_COMPLETE_CAUSAL_SAMPLE_PARTIAL_NOT_SCIENCE":
   "PARTIAL_RETROSPECTIVE_METADATA_OR_CAUSAL_EVIDENCE_NO_GO",
  fullLiveRunObservations:false,sourceRightsVerified:false,protectedDatabaseQueried:false,
  uv020OnlyAttributionVerified:false,paidGo:false,productionMutated:false,providerCalls:0,
  ghGetOnly:true,complete,metadataComplete,census,pagesRequested:pages,olderBoundaryReached,createdWindowFullyScanned,createdIntervalsInspected:scan.segments,probePlan:plan&&{
   failedTotal:plan.failedTotal,unsampledFailures:plan.unsampledFailures,
   failedJobProbesBudget:plan.failedJobProbesBudget,logsSampleCap:plan.logsSampleCap,
   sampledByClass:plan.sampledByClass},
  jobErrors,logErrors,probes};
 const dest=save(output,result);
 persistUv022AuditProgress(dest,{phase:"DONE",pagesFetched:pages,
  rowsSeen:raw.length,jobProbesCompleted:probes.length});
 console.log(JSON.stringify({status:result.status,outputDirectory:dest,mainSha:MAIN,
  observedRuns:census.runCount,failedWorkflowRuns:census.runs.filter(x=>x.conclusion==="failure").length,
  probes:probes.length,queueAndLogSamplesNotScientificAcceptance:true,
  complete,metadataComplete,unsampledFailures:plan.unsampledFailures,
  reports:["SUMMARY.md","SUMMARY.json","RUNS.tsv","FAILURES.tsv"],
  providerCalls:0,databaseWrites:0,workflowDispatches:0,paidGo:false}));
 if(!metadataComplete||jobErrors||logErrors||plan.unsampledFailures)process.exitCode=2;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])
 main().catch(()=>{console.error("UV022_HISTORICAL_READONLY_AUDIT_REFUSED_NO_MUTATION");process.exitCode=2});
