#!/usr/bin/env node
/** S009: retire the expired original, or explicitly abandon the still-unused
 * original before its first admission window. No merge, policy
 * change, raw reads, provider call, workflow dispatch, cancellation or replay.
 * The explicit owner disposition does NOT certify scientific acceptance. */
import {execFileSync} from "node:child_process";
import {createRequire} from "node:module";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";

export const ORIGINAL_MAIN="3984639013b4672e0fa4690c8e5b0eb78f91a453";
const RELAY="f66fc6294c16f86fb14aa2f202535992c3701373";
const ROOT="repos/HKcode22/ReplitTranvr", ENV=ROOT+"/environments/phase6-protected-runtime";
const AUTHORITY="0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087";
const CLAIM="c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86";
export const ORIGINAL_CLOSE=Date.parse("2026-12-03T08:20:00.000Z");
// Ten-minute margin before the frozen first T24 admission opens at 02:15Z.
// This does not change a scientific cutoff or permit retrospective admission.
export const EARLY_RETIREMENT_DEADLINE=Date.parse("2026-12-02T02:05:00.000Z");
const EARLY_MODE="RETIRE_ORIGINAL_DAY8_UNUSED_EARLY_NO_REPLAY";
const MANIFEST="a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e";
const unusedKeys=["source_attempts_day8_or_unbound","prearms_day8_or_unbound","originals_day8_or_unbound","other_rest_reservations_entire_manifest"];
const retirementClockOk=(now,early)=>Number.isSafeInteger(now)&&(early?now<EARLY_RETIREMENT_DEADLINE:now>=ORIGINAL_CLOSE);
const unusedOriginal=s=>s.custody.length===0&&s.settlements.length===0&&s.unresolvedStops===0&&
 s.unused&&unusedKeys.every(k=>s.unused[k]===0);
const ENABLE="P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED", SHARED="P6_PRIVATE_SOURCE_PARENT_RO_ENABLED";
const PARENT=".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml";
const SOURCE=".github/workflows/phase5-one-signed-day-source-child-dispatch.yml";
const PUBLISH=".github/workflows/phase5b-conditional-post-commission.yml";
const POST=".github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml";
const paths=new Set([PARENT,SOURCE,PUBLISH,POST]);
const slots=["HUB","MID_A","MID_B","REGIONAL"];
const ops=["SOURCE:T-24h","SOURCE:T-6h","SOURCE:T-90m",...slots.map(s=>"PUBLISH:"+s),...slots.map(s=>"POST:"+s)];
const paused=["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"];
const legacy=["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED","P5_T24_AUTO_DISPATCH_ENABLED"];
const fixed={
 P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:ORIGINAL_MAIN,
 P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:ORIGINAL_MAIN,
 P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:AUTHORITY,
 P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:ORIGINAL_MAIN+":"+ORIGINAL_MAIN
};
const hold=s=>{throw Error("HOLD_DAY8_RETIRE_"+s);};
const need=(x,s)=>{if(!x)hold(s);};
const id=x=>Number.isSafeInteger(x)&&x>0&&x<1e15;
const pathOf=x=>typeof x==="string"?x.split("@")[0]:"";
const active=["queued","in_progress","waiting","requested","pending"];
const terminal=["success","failure","cancelled","timed_out","action_required","neutral","skipped","startup_failure","stale"];

export function variableMap(pages){
 need(Array.isArray(pages)&&pages.length>0&&pages.length<=100,"VARIABLE_PAGES");
 const n=pages[0]?.total_count;
 need(Number.isSafeInteger(n)&&n>=0&&pages.every(p=>p.total_count===n&&Array.isArray(p.variables)),"VARIABLE_COUNT");
 const rows=pages.flatMap(p=>p.variables);
 need(rows.length===n&&rows.every(v=>typeof v.name==="string"&&typeof v.value==="string")&&new Set(rows.map(v=>v.name)).size===n,"VARIABLE_COMPLETE");
 return new Map(rows.map(v=>[v.name,v.value]));
}
function exactFlags(repo,env){
 for(const [k,v] of Object.entries(fixed))need(repo.get(k)===v&&!env.has(k),"ORIGINAL_HOSTED_BINDING");
 need(["0","1"].includes(repo.get(ENABLE))&&!env.has(ENABLE),"HOSTED_ENABLE");
 for(const map of [repo,env]){
  for(const k of paused)need(map===env&&!map.has(k)||map.get(k)==="false","ORDINARY_ROUTE_NOT_PAUSED");
  for(const k of legacy)need(!map.has(k)||map.get(k)==="false","LEGACY_ROUTE_NOT_PAUSED");
 }
 for(const [k,v] of Object.entries({P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:ORIGINAL_MAIN,P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:CLAIM,P6_PRIVATE_SOURCE_REVIEW_MODE:"stored",
  P6_FULL_RETENTION_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P7_EXPIRY_ENABLED:"true"})){
  need(repo.get(k)===v&&(!env.has(k)||env.get(k)===v),"RUNTIME_OR_RETENTION_DRIFT");
 }
 need(["true","false"].includes(repo.get(SHARED))&&(!env.has(SHARED)||["true","false"].includes(env.get(SHARED))),"SHARED_FLAG");
 if(repo.get(ENABLE)==="1")need(repo.get(SHARED)==="true"&&(!env.has(SHARED)||env.get(SHARED)==="true"),"ACTIVE_ORIGINAL_FLAG_DRIFT");
}
function checkRun(x,runId,path){
 need(x?.id===runId&&x.head_sha===ORIGINAL_MAIN&&x.head_branch==="main"&&pathOf(x.path)===path&&x.event==="workflow_dispatch"&&x.run_attempt===1&&x.status==="completed"&&terminal.includes(x.conclusion),"ORIGINAL_RUN_NOT_TERMINAL");
 return x.conclusion==="success";
}
function checkDbSnapshot(state,now,early=false){
 need(state?.identityOk===true&&state.exactPolicy===true&&Number.isFinite(Date.parse(state.dbNow))&&retirementClockOk(Date.parse(state.dbNow),early)&&Math.abs(now-Date.parse(state.dbNow))<=60000,"DB_SCOPE_OR_CLOCK");
 need(Array.isArray(state.custody)&&state.custody.length<=31&&Array.isArray(state.settlements)&&state.settlements.length<=4&&Number.isSafeInteger(state.unresolvedStops)&&state.unresolvedStops>=0,"CUSTODY_DENOMINATOR");
}
const custodyFingerprint=s=>JSON.stringify([s.custody,s.settlements,s.unresolvedStops]);
export async function inspectRetirement({get,readDb,now=Date.now,early=false}){
 need(retirementClockOk(now(),early),"ORIGINAL_WINDOW_OPEN");
 const main=()=>{need(get(ROOT+"/git/ref/heads/main").object.sha===ORIGINAL_MAIN&&get("repos/HKcode22/TravnrClockRelay/git/ref/heads/main").object.sha===RELAY,"MAIN_DRIFT");};
 main();
 const state=await readDb();
 checkDbSnapshot(state,now(),early);
 if(early)need(unusedOriginal(state),"EARLY_ORIGINAL_NOT_PROVEN_UNUSED");
 const originalFingerprint=custodyFingerprint(state);
 const children=new Map(),parents=new Set(),postIds=new Map();let allChildrenSuccessful=true,complete=true;
 for(const x of state.custody)need(ops.includes(x.operation)&&x.reviewed_main_sha===ORIGINAL_MAIN,"CUSTODY_SCOPE");
 for(const op of ops){
  const a=state.custody.filter(x=>x.operation===op).sort((x,y)=>x.ordinal-y.ordinal),cap=op.startsWith("SOURCE:")?4:1;
  need(a.length<=cap+1,"CUSTODY_CAP");if(a.length!==cap+1)complete=false;
  if(!a.length)continue;
  const root=a[0];need(id(root.parent)&&root.ordinal===0&&root.child===null,"CUSTODY_ROOT");parents.add(root.parent);
  for(let i=1;i<a.length;i++){
   const x=a[i];need(x.ordinal===i&&x.parent===root.parent&&id(x.child)&&x.child!==root.parent&&!children.has(x.child),"CUSTODY_SEQUENCE");
   const path=op.startsWith("SOURCE:")?SOURCE:op.startsWith("PUBLISH:")?PUBLISH:POST;
   children.set(x.child,path);if(path===POST)postIds.set(op.slice(5),x.child);
  }
 }
 need([...parents].every(p=>!children.has(p)),"PARENT_CHILD_COLLISION");
 for(const parent of parents)checkRun(get(ROOT+"/actions/runs/"+parent),parent,PARENT);
 for(const [child,path] of children)if(!checkRun(get(ROOT+"/actions/runs/"+child),child,path))allChildrenSuccessful=false;
 const settled=new Set();
 for(const x of state.settlements){
  need(slots.includes(x.slot)&&!settled.has(x.slot)&&x.reviewed_main_sha===ORIGINAL_MAIN&&id(x.postRun)&&postIds.get(x.slot)===x.postRun&&x.beforeExpiry===true,"SETTLEMENT_DRIFT");
  settled.add(x.slot);
 }
 // Complete authenticated active lists; no cancellation or inference from an API error.
 for(const status of active){
  const q=get(ROOT+"/actions/runs?branch=main&status="+status+"&per_page=100");
  need(Number.isSafeInteger(q.total_count)&&q.total_count>=0&&q.total_count<=100&&Array.isArray(q.workflow_runs)&&q.workflow_runs.length===q.total_count&&new Set(q.workflow_runs.map(x=>x.id)).size===q.total_count,"ACTIVE_CENSUS");
  for(const x of q.workflow_runs){
   need(id(x.id)&&x.head_branch==="main"&&pathOf(x.path)!==""&&[...active,"completed"].includes(x.status),"ACTIVE_METADATA");
   need(!paths.has(pathOf(x.path)),"ORIGINAL_ROUTE_STILL_ACTIVE");
  }
 }
 // A final ACK/settlement may commit between the initial snapshot and the
 // terminal run census. Reconcile once, after the census, rather than retire
 // from an incomplete or stale view. Never replay a changed snapshot.
 const finalState=await readDb();checkDbSnapshot(finalState,now(),early);
 if(early)need(unusedOriginal(finalState),"EARLY_ORIGINAL_NOT_PROVEN_UNUSED");
 need(custodyFingerprint(finalState)===originalFingerprint,"CUSTODY_CHANGED_DURING_RETIREMENT_INSPECT_AGAIN");
 main();need(retirementClockOk(now(),early)&&Math.abs(now()-Date.parse(finalState.dbNow))<=60000,"RETIREMENT_EVIDENCE_STALE");
 return {status:early?"ORIGINAL_EARLY_UNUSED_CUSTODY_INSPECTED_NO_REPLAY":"ORIGINAL_WINDOWS_EXPIRED_CUSTODY_INSPECTED_NO_REPLAY",...(early?{earlyUnusedVerified:true,unused:finalState.unused}:{}),observedAtUtc:finalState.dbNow,custodyRows:state.custody.length,settlementRows:settled.size,
  acknowledgedChildren:children.size,allChildrenSuccessful,allOriginalOperationsAndSettlements:complete&&allChildrenSuccessful&&settled.size===4,
  unresolvedStops:state.unresolvedStops,scientificAcceptance:false,providerCalls:0,databaseWrites:0};
}

export async function retireOriginalDay8({mode,get,readDb,readVars,patch,now=Date.now}){
 need(["INSPECT_ORIGINAL_DAY8_RETIREMENT","RETIRE_ORIGINAL_DAY8_TERMINAL","RETIRE_ORIGINAL_DAY8_UNRESOLVED_NO_REPLAY",EARLY_MODE].includes(mode),"EXACT_MODE");
 const early=mode===EARLY_MODE;
 const evidence=await inspectRetirement({get,readDb,now,early});
 let repo=readVars(false),env=readVars(true);exactFlags(repo,env);
 if(mode==="INSPECT_ORIGINAL_DAY8_RETIREMENT")return {...evidence,hostedEnabled:repo.get(ENABLE)==="1",variableWrites:0};
 need(early||mode==="RETIRE_ORIGINAL_DAY8_UNRESOLVED_NO_REPLAY"||evidence.allOriginalOperationsAndSettlements,"UNRESOLVED_REQUIRES_EXPLICIT_NO_REPLAY_DISPOSITION");
 let writes=0;
 const set=(scope,key,value)=>{
  need(retirementClockOk(now(),early)&&get(ROOT+"/git/ref/heads/main").object.sha===ORIGINAL_MAIN&&get("repos/HKcode22/TravnrClockRelay/git/ref/heads/main").object.sha===RELAY,"MAIN_DRIFT");
  repo=readVars(false);env=readVars(true);exactFlags(repo,env);
  const target=scope?env:repo;
  if(!target.has(key)||target.get(key)===value)return;
  // Disable the hosted route first. Never re-enable on partial acknowledgement.
  if(key===SHARED)need(repo.get(ENABLE)==="0","HOSTED_STILL_ARMED");
  need(Math.abs(now()-Date.parse(evidence.observedAtUtc))<=60000,"RETIREMENT_EVIDENCE_STALE");
  need(retirementClockOk(now(),early),"ORIGINAL_WINDOW_OPEN");
  patch(scope,key,value);writes++;
  repo=readVars(false);env=readVars(true);exactFlags(repo,env);
  need((scope?env:repo).get(key)===value,"VARIABLE_ACK_UNKNOWN_INSPECT_ONLY");
 };
 set(false,ENABLE,"0");set(false,SHARED,"false");set(true,SHARED,"false");
 repo=readVars(false);env=readVars(true);exactFlags(repo,env);
 need(repo.get(ENABLE)==="0"&&repo.get(SHARED)==="false"&&(!env.has(SHARED)||env.get(SHARED)==="false"),"FINAL_READBACK");
 // Early abandonment is explicit and disable-only. Verify actual unused
 // state again after readback; if uncertain, leave disabled and report HOLD.
 // No automatic rearm or consumption inference from an interrupted command.
 const finalEvidence=early?await inspectRetirement({get,readDb,now,early}):evidence;
 if(early){repo=readVars(false);env=readVars(true);exactFlags(repo,env);
  need(repo.get(ENABLE)==="0"&&repo.get(SHARED)==="false"&&(!env.has(SHARED)||env.get(SHARED)==="false")&&
   retirementClockOk(now(),early)&&Math.abs(now()-Date.parse(finalEvidence.observedAtUtc))<=60000,"EARLY_FINAL_READBACK");}
 return {...finalEvidence,status:"ORIGINAL_DAY8_RETIRED_NO_REPLAY",disposition:mode,variableWrites:writes,hostedEnabled:false,
  originalPolicyAndCustodyPreserved:true,ordinaryPhase6Paused:true,phase6PaidGo:false};
}

// The production CLI and disposable PG16 fixture exercise these exact SQL
// statements. The caller supplies a connected owner session, never raw data.
export async function readRetirementDb(open,{checkUnused=false}={}){
 const c=await open();
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='15000ms'; SET LOCAL lock_timeout='2000ms'");
   const {rows:[x]}=await c.query("SELECT to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"') AS \"dbNow\",(current_database()='neondb' AND current_user='neondb_owner' AND current_user=session_user AND current_setting('server_version_num')::int BETWEEN 160000 AND 169999 AND NOT pg_is_in_recovery() AND NOT (SELECT rolsuper FROM pg_roles WHERE rolname=current_user)) AS \"identityOk\",((SELECT count(*) FROM phase6_private.day8_operation_policy_v39)=1 AND EXISTS(SELECT 1 FROM phase6_private.day8_operation_policy_v39 WHERE singleton AND reviewed_main_sha=$1 AND release_authority_kind='OWNER_APPROVED_BOUNDED_PAID' AND release_authority_sha256=$2 AND release_authority_sha256=encode(sha256(convert_to(release_authority_receipt,'UTF8')),'hex') AND independent_review_sha256=$2)) AS \"exactPolicy\",(SELECT count(*)::int FROM clean.adb_incident_stop WHERE NOT resolved) AS \"unresolvedStops\"",[ORIGINAL_MAIN,AUTHORITY]);
   const custody=(await c.query("SELECT operation,ordinal,reviewed_main_sha,parent_run_id::float8 AS parent,child_run_id::float8 AS child FROM phase6_private.day8_operation_custody_v39 ORDER BY operation,ordinal")).rows;
   const settlements=(await c.query("SELECT slot,reviewed_main_sha,post_run_id::float8 AS \"postRun\",(recorded_at_utc<evidence_expiry_utc) AS \"beforeExpiry\" FROM phase6_private.day8_post_settlement_v39 ORDER BY slot")).rows;
   let unused;
   // Exact owner census SQL already exercised against live Day8; use the
   // same repeatable-read snapshot as policy, custody and STOP. No raw rows.
   if(checkUnused)unused=(await c.query(`
    SELECT
    (SELECT count(*)::int FROM clean.phase5_fids_physical_attempt_v39 a
     LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest)
     WHERE a.manifest_sha256=$1 AND (q.run_day_index=8 OR q.query_digest IS NULL)) AS source_attempts_day8_or_unbound,
    (SELECT count(*)::int FROM clean.phase5_fids_github_prearm_v39 a
     LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest)
     WHERE a.manifest_sha256=$1 AND (q.run_day_index=8 OR q.query_digest IS NULL)) AS prearms_day8_or_unbound,
    (SELECT count(*)::int FROM clean.phase5_fids_original_binding_v39 a
     LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest)
     WHERE a.manifest_sha256=$1 AND (q.run_day_index=8 OR q.query_digest IS NULL)) AS originals_day8_or_unbound,
    (SELECT count(*)::int FROM clean.phase5_other_rest_physical_reservation_v39 WHERE manifest_sha256=$1) AS other_rest_reservations_entire_manifest
   `,[MANIFEST])).rows[0];
   await c.query("ROLLBACK");return {...x,custody,settlements,...(checkUnused?{unused}:{})};
 }finally{await c.end().catch(()=>{});}
}
async function cli(){
 const [mode,...rest]=process.argv.slice(2);
 need(rest.length===0&&process.env.GITHUB_ACTIONS!=="true"&&process.env.NODE_TLS_REJECT_UNAUTHORIZED!=="0","OWNER_CLI_ONLY");
 // Only the explicit early-unused mode may inspect or disable before closure.
 const early=mode===EARLY_MODE;
 need(retirementClockOk(Date.now(),early),"ORIGINAL_WINDOW_OPEN");
 const env={GH_HOST:"github.com",GH_PROMPT_DISABLED:"1"};
 for(const k of ["PATH","HOME","LANG","LC_ALL","TMPDIR","GH_TOKEN","GITHUB_TOKEN","GH_CONFIG_DIR","XDG_CONFIG_HOME"])if(typeof process.env[k]==="string")env[k]=process.env[k];
 const gh=(args,input)=>execFileSync("gh",args,{env,input,encoding:"utf8",timeout:30000,maxBuffer:8*1024*1024,stdio:["pipe","pipe","pipe"]});
 const get=path=>JSON.parse(gh(["api","--method","GET",path]));
 need(get("user").login==="HKcode22","OWNER");
 const endpoint=scope=>scope?ENV+"/variables":ROOT+"/actions/variables";
 const readVars=scope=>variableMap(JSON.parse(gh(["api","--method","GET","--paginate","--slurp",endpoint(scope)+"?per_page=100"])));
 const patch=(scope,key,value)=>{gh(["api","--method","PATCH",endpoint(scope)+"/"+key,"--input","-"],JSON.stringify({name:key,value}));};
 let u;try{u=new URL(process.env.DATABASE_URL??"");}catch{hold("OWNER_DATABASE_URL");}
 need(["postgresql:","postgres:"].includes(u.protocol)&&decodeURIComponent(u.username)==="neondb_owner"&&u.password&&u.hostname.endsWith(".neon.tech")&&u.pathname==="/neondb"&&!u.hash&&u.searchParams.getAll("sslmode").length===1&&["require","verify-full"].includes(u.searchParams.get("sslmode"))&&[...u.searchParams.keys()].every(k=>["sslmode","channel_binding","connect_timeout","application_name"].includes(k)),"OWNER_TLS");
 u.searchParams.set("sslmode","verify-full");
 const {Client}=createRequire(resolve("package.json"))("pg");
 const readDb=()=>readRetirementDb(async()=>{
  const c=new Client({connectionString:u.toString(),connectionTimeoutMillis:8000,query_timeout:30000,application_name:"phase5b_day8_retire_owner"});
  try{await c.connect();return c;}catch(e){await c.end().catch(()=>{});throw e;}
 },{checkUnused:early});
 console.log(JSON.stringify(await retireOriginalDay8({mode,get,readDb,readVars,patch})));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(e=>{console.error(/^HOLD_DAY8_RETIRE_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_DAY8_RETIRE_REDACTED_INSPECT_NO_REPLAY");process.exitCode=2;});
