import {selectP5StandaloneProtocolForPermit} from "../server/lib/disruption/phase5StandaloneLaterPreWithoutT24Decision_v39";
/**
 * Current signed day -> private exact native packets -> original V0091
 * via narrow V0100 idempotent wrapper. Separate PREPARE and reader roles.
 * No provider keys, PRE writer credentials, queue claims or public flight
 * data. The compatibility digest is NOT independent approval; the actual
 * independent stored day signature and stable scope are the authority.
 */
import {Client,Pool} from "pg";
import {sameP6NeonDatabaseEndpoint} from "../server/lib/disruption/phase6SameNeonEndpoint_v39";
import {loadP6LaterCalendarWindows,selectP6LaterCalendarDueDays,isP6CurrentEnrollmentDispatch,loadP6CurrentEnrollmentCalendarWindows} from "../server/lib/disruption/phase6LaterCalendarDueDays_v39.mjs";
import {readP6DayEpochRestrictedReaderClock} from "../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs";
import {readP6StableSourceTrust} from "../server/lib/disruption/phase6StoredSourceRuntimeTrust_v39.mjs";
import {readP6CurrentLaterQueueRosters} from "../server/lib/disruption/phase6PrivateLaterQueueRosterReadOnce_v39.mjs";
import {verifyP5CdGithubFrozenCodeLineage} from "../server/lib/disruption/phase5CdGithubCodeLineage_v39";
import {requireP5CdGithubPreparePrivateDayScope} from "../server/lib/disruption/phase5CdGithubPrepareRegistrationGate_v39";
import {verifyP5CdFrozenRoster,type P5CdFrozenRoster,type P5CdVerifiedTaskPacket} from "../server/lib/disruption/phase5CdGithubBoundedPreTick_v39";
import {makeP5CdReviewedSourceRegistrationCall,requireP5CdLaterEvidenceForEnrollment} from "./v39_phase5_cd_github_one_source_bound_enqueue_v39";
import {preflightP5Stage14ReviewedPermitV39} from "../server/lib/disruption/phase5V0079SingleBoundFlightPreWriter_v39";
import {makeP5Stage28DedicatedRolePool} from "../server/lib/disruption/phase5Stage28DedicatedRolePool_v39";
const hold=(s:string):never=>{throw Error("HOLD_P6_PRIVATE_RESTARTABLE_ENROLL_"+s);};
const SHA=/^[a-f0-9]{64}$/;
export function admitP6PrivateLaterEnrollment(env:NodeJS.ProcessEnv){
 const scoped=requireP5CdGithubPreparePrivateDayScope(env);
 const currentDispatch=isP6CurrentEnrollmentDispatch(env,"LATER");
 const trust=readP6StableSourceTrust(env);
 if(trust.reviewedCodeSha!==scoped.gate.approvedCodeSha||
    env.P5_CD_GH_PREPARE_EXECUTE==="1"||
    env.P5_CD_GH_REGISTER_HORIZON==="T-24h"||
    env.P6_PRIVATE_PUBLISHER_DATABASE_URL||
    (!currentDispatch&&env.P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM!=="REGISTER_CURRENT_SIGNED_LATER_DAY_NO_PROVIDER")||
    env.P6_PRIVATE_T24_RUN_DAYS)
  hold("WRONG_STABLE_PRIVATE_RELEASE_OR_LEGACY_MODE");
 const raw=env.P6_PRIVATE_LATER_RUN_DAYS??"";
 const scheduled=env.GITHUB_EVENT_NAME==="schedule",current=scheduled||currentDispatch;
 if(current?Boolean(raw):!/^(?:[1-9]|[12][0-9]|3[01])(?:,(?:[1-9]|[12][0-9]|3[01]))?$/.test(raw))
  hold("ONE_OR_TWO_EXPLICIT_REVIEWED_RUN_DAYS_OR_SCHEDULE_ONLY");
 const runDayIndices=current?[]:raw.split(",").map(Number);
 const calendar=scheduled?loadP6LaterCalendarWindows(env,trust):currentDispatch?loadP6CurrentEnrollmentCalendarWindows(env,trust):null;
 if(new Set(runDayIndices).size!==runDayIndices.length)hold("DUPLICATE_DAY");
 let u:URL,p:URL;
 try{u=new URL(env.P6_PRIVATE_READER_DATABASE_URL??"");p=new URL(scoped.databaseUrl);}
 catch{return hold("MISSING_DISTINCT_DATABASE_LOGIN");}
 if(!["postgresql:","postgres:"].includes(u.protocol)||
    decodeURIComponent(u.username)!==trust.expectedReaderSessionLogin||
    decodeURIComponent(u.username)===decodeURIComponent(p.username)||
    !u.password||u.pathname!=="/neondb"||u.hash||!sameP6NeonDatabaseEndpoint(u,p)||
    !u.hostname.endsWith(".neon.tech")||(u.port!==""&&u.port!=="5432")||
    u.searchParams.getAll("sslmode").length!==1||u.searchParams.get("sslmode")!=="require"||
    [...u.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k))||
    (u.searchParams.has("channel_binding")&&(u.searchParams.getAll("channel_binding").length!==1||u.searchParams.get("channel_binding")!=="require")))
  hold("WRONG_SEPARATE_TLS_READER");
 return {scoped,trust,runDayIndices,calendar,readerUrl:env.P6_PRIVATE_READER_DATABASE_URL!,
  policy:{independentLaterQueueTransportProjectionApproved:true,existingPaidDispatchApproved:false,
   independentlyApprovedStandaloneProtocolSha256:scoped.gate.independentlyApprovedStandaloneProtocolSha256,
   ...(scoped.gate.conditionalPreScope?{conditionalPreScope:scoped.gate.conditionalPreScope}:{})}};
}
export function selectP6PrivateEnrollmentPackets(
 report:Awaited<ReturnType<typeof readP6CurrentLaterQueueRosters>>,
 ctx:ReturnType<typeof admitP6PrivateLaterEnrollment>
){
 if(report.status!=="CURRENT_SIGNED_LATER_QUEUE_ROSTERS_READONLY_NO_GO"||
    report.requestedDayCount!==ctx.runDayIndices.length||
    report.providerCalls!==0||report.databaseWrites!==0||report.queueClaims!==0||
    report.tasksEnqueued!==0||report.phase6PaidGo!==false||
    !Array.isArray(report.privateRosters)||report.privateRosters.length!==report.hydratedShardCount||
    report.privateRosters.length>4)
  hold("UNAUTHENTICATED_CURRENT_DAY_REPORT");
 const all=new Map<string,{entry:P5CdVerifiedTaskPacket,cutoff:number}>();
 const ids=new Set<string>(),shards=new Set<string>();
 let alreadyExpired=0;
 for(const r of report.privateRosters){
  if(r.status!=="VERIFIED_PRIVATE_LATER_QUEUE_ROSTER_PROJECTION_NO_GO"||
     !ctx.runDayIndices.includes(r.day)||r.providerCalls!==0||r.databaseWrites!==0||
     r.phase6PaidGo!==false||!SHA.test(r.signedIndexSha256)||
     !SHA.test(r.signedLaterRegistrySha256)||!SHA.test(r.derivedCompatibilityRosterSha256)||
     shards.has(r.day+":"+r.shard)||!Buffer.isBuffer(r.privateRosterBytes))
   hold("BAD_PRIVATE_ROSTER_PROJECTION");
  shards.add(r.day+":"+r.shard);
  const roster=JSON.parse(r.privateRosterBytes.toString("utf8")) as P5CdFrozenRoster;
  const verified=verifyP5CdFrozenRoster(r.privateRosterBytes,roster,r.privateEntries,
   {...ctx.scoped.gate,rosterSha256:r.derivedCompatibilityRosterSha256});
  const clock=Date.parse(r.observedDbClockUtc);
  if(!Number.isFinite(clock)||verified.size!==r.packetCount)hold("BAD_DB_CLOCK_OR_PACKET_COUNT");
  for(const [sha,entry] of verified){
   const p=entry.permit,key=p.flightInstanceId+"|"+p.horizon;
   if(all.has(sha)||ids.has(key)||!["T-6h","T-90m"].includes(p.horizon))
    hold("DUPLICATE_OR_WRONG_HORIZON_IN_SIGNED_DAYS");
   ids.add(key);
   const protocol=selectP5StandaloneProtocolForPermit(p,ctx.policy);
   // The standalone helper delegates to exactly this Stage14 preflight.
   // The horizon was already checked above. Do not validate it twice.
   // Witnessed packets still require the separate frozen witness check.
   if(!p.reviewedStandaloneLaterNoT24)requireP5CdLaterEvidenceForEnrollment(p,protocol);
   if(preflightP5Stage14ReviewedPermitV39(p,protocol)!==p.selectedTNativeUtc)
    hold("NATIVE_T_CHANGED");
   const cutoff=Date.parse(p.selectedTNativeUtc)-(p.horizon==="T-6h"?21600000:5400000);
   if(cutoff<=clock+2000){alreadyExpired++;continue;}
   all.set(sha,{entry,cutoff});
  }
 }
 const ordered=[...all.values()].sort((a,b)=>a.cutoff-b.cutoff||a.entry.packetSha256.localeCompare(b.entry.packetSha256));
 if(ordered.length>384)hold("FOUR_SHARD_PACKET_BOUND");
 // Four existing 96-member shards; do not truncate to the same earliest
 // 96 on every restart and starve the other due shards.
 return {packets:ordered,deferred:0,alreadyExpired};
}
type Queryer={query:(sql:string,args?:unknown[])=>Promise<{rows:any[];rowCount?:number|null}>};
export async function executeP6PrivateEnrollmentBatch(db:Queryer,packets:ReturnType<typeof selectP6PrivateEnrollmentPackets>["packets"]){
 if(packets.length>384)hold("UNBOUNDED_BATCH");
 const start=performance.now();let added=0,existing=0,expired=0,processed=0,lastClock=-Infinity;
 function observeClock(raw:unknown){
  const now=raw instanceof Date?raw.getTime():typeof raw==="string"?Date.parse(raw):NaN;
  if(!Number.isFinite(now))hold("MISSING_DATABASE_CLOCK");
  if(now<lastClock)hold("DATABASE_CLOCK_REGRESSED");
  lastClock=now;return now;
 }
 async function readClock(){
  const r=await db.query("SELECT clock_timestamp() AS now");
  if(r.rows.length!==1)hold("MISSING_DATABASE_CLOCK");
  return observeClock(r.rows[0]?.now);
 }
 for(const {entry,cutoff} of packets){
  // A clean time bound is an ordinary deferred suffix, not an ambiguous
  // commit. Unknown SQL results still throw and halt immediately.
  if(performance.now()-start>=120000)break;
  processed++;
  if(!Number.isSafeInteger(cutoff)||!Number.isFinite(new Date(cutoff).getTime()))hold("MISSING_EXACT_CUTOFF");
  // The clock gate and existing V0100/V0114 ENSURE execute in one
  // autocommit statement. PostgreSQL CASE must not evaluate the volatile
  // registration subquery for a regressed clock or elapsed margin. No
  // direct queue access, SQL function change or new privilege. Preserve
  // the exact original registration and its own in-transaction cutoff.
  // Keep bigint task IDs textual inside JSON to avoid JS rounding.
  const registration=makeP5CdReviewedSourceRegistrationCall(entry.permit,entry.packetSha256,"ENSURE");
  // An earlier authenticated DB observation can already establish that
  // this immutable cutoff is outside the original enrollment margin.
  // Still validate the exact registration identity above. No SQL or
  // local wall clock is needed for an already ineligible packet; the next
  // potentially eligible packet retains the monotonic DB-clock CASE gate.
  if(Number.isFinite(lastClock)&&cutoff<=lastClock+2000){expired++;continue;}
  const previous="$"+(registration.args.length+1)+"::timestamptz";
  const deadline="$"+(registration.args.length+2)+"::timestamptz";
  const sql="WITH enrollment_clock AS MATERIALIZED (SELECT clock_timestamp() AS now) "+
   "SELECT now,CASE WHEN ("+previous+" IS NULL OR now >= "+previous+") "+
   "AND now < "+deadline+" - interval '2 seconds' THEN "+
   "(SELECT jsonb_agg(jsonb_build_object('task_id',r.task_id::text,'newly_registered',r.newly_registered)) FROM ("+
   registration.sql+") r) ELSE NULL END AS registration FROM enrollment_clock";
  let q:Awaited<ReturnType<Queryer["query"]>>;
  try{q=await db.query(sql,[...registration.args,Number.isFinite(lastClock)?new Date(lastClock).toISOString():null,new Date(cutoff).toISOString()]);}
  catch(e){
   // V0091 and the witnessed V0114 registration overload raise this
   // exact server exception before inserting a new task. This statement
   // is an autocommit call; a server-rejected statement is not an unknown
   // COMMIT. Confirm the elapsed original cutoff on the same restricted
   // connection. Never resend the rejected registration, and never
   // classify a transport error or an arbitrary SQL failure as expiry.
   if(!(e instanceof Error)||!("code" in e)||e.code!=="P0001"||
      e.message!=="P5_CD_V0091_RETROSPECTIVE_CUTOFF")throw e;
   const after=await readClock();
   if(after+2000<cutoff)throw e;
   expired++;continue;
  }
  if(q.rowCount!==1||q.rows.length!==1||!q.rows[0])hold("UNKNOWN_REGISTRATION_ACK_STOP_EXACT_RESTART_ONLY");
  const row=q.rows[0],now=observeClock(row.now);
  if(now+2000>=cutoff){
   if(row.registration!==null)hold("UNKNOWN_REGISTRATION_ACK_STOP_EXACT_RESTART_ONLY");
   expired++;continue;
  }
  const x=row.registration?.[0];
  if(!Array.isArray(row.registration)||row.registration.length!==1||!x||
     typeof x.task_id!=="string"||!/^\d{1,19}$/.test(x.task_id)||x.task_id==="0"||
     typeof x.newly_registered!=="boolean")
   hold("UNKNOWN_REGISTRATION_ACK_STOP_EXACT_RESTART_ONLY");
  if(x.newly_registered)added++;else existing++;
 }
 return {newlyRegistered:added,alreadyRegistered:existing,expiredBeforeEnrollment:expired,timeBoundDeferred:packets.length-processed};
}
export async function runP6PrivateLaterEnrollment(env:NodeJS.ProcessEnv){
 verifyP5CdGithubFrozenCodeLineage(env);
 const ctx=admitP6PrivateLaterEnrollment(env);
 const c=new Client({connectionString:ctx.readerUrl,connectionTimeoutMillis:8000,query_timeout:25000});
 await c.connect();
 let selected:ReturnType<typeof selectP6PrivateEnrollmentPackets>;
 try{
  await c.query("SET ROLE phase6_private_frozen_reader_v39");
  if(ctx.calendar){
   await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
   let at:string;
   try{at=await readP6DayEpochRestrictedReaderClock(c,ctx.trust.expectedReaderSessionLogin);}
   finally{await c.query("ROLLBACK");}
   const due=selectP6LaterCalendarDueDays(ctx.calendar,at);
   ctx.runDayIndices=due.dayIndices;
   if(!ctx.runDayIndices.length)return {status:"NO_DUE_REVIEWED_CALENDAR_DAYS",providerCalls:0,preWrites:0,phase6PaidGo:false};
   console.log(JSON.stringify({selectedStudyDays:due.dayIndices.length,deferredStudyDays:due.deferredDays}));
  }
  const report=await readP6CurrentLaterQueueRosters({client:c,trust:ctx.trust,policy:ctx.policy,runDayIndices:ctx.runDayIndices});
  selected=selectP6PrivateEnrollmentPackets(report,ctx);
 }finally{await c.end();}
 if(!selected.packets.length)return {status:"NO_PROSPECTIVE_CURRENT_SIGNED_LATER_PACKETS",newlyRegistered:0,
  alreadyRegistered:0,expiredBeforeEnrollment:selected.alreadyExpired,providerCalls:0,preWrites:0,phase6PaidGo:false};
 const pool=new Pool({connectionString:ctx.scoped.databaseUrl,max:1,connectionTimeoutMillis:8000,statement_timeout:10000,query_timeout:15000});
 try{
  const pre=makeP5Stage28DedicatedRolePool(pool,{group:"prepare",reviewedDedicatedLogin:"phase5_p30_prepare_login_20261107",forbiddenApplicationLogin:"phase5_runtime_application_login"});
  const conn=await pre.connect();
  try{
   const result=await executeP6PrivateEnrollmentBatch(conn,selected.packets);
   return {status:"CURRENT_SIGNED_LATER_V0091_REGISTRATION_COMPLETE_NO_PRE",
    ...result,expiredAtProjection:selected.alreadyExpired,deferredPackets:selected.deferred,
    providerCalls:0,preWrites:0,phase6PaidGo:false};
  }finally{conn.release();}
 }finally{await pool.end();}
}
// A newly merged collector must not commandeer an already lawful scheduled
// PREPARE owner before the exact protected role-plan pair is provisioned.
// Both absent => preserve original main runner. Partial or bad configuration
// may NOT fall back once UV022 has been selected. The protected adapter
// independently verifies signature/byte pin and actual restricted roles.
export function selectUv022LaterEnrollmentRuntime(env:NodeJS.ProcessEnv):"LEGACY"|"UV022"{
 const plan=env.UV022_PROTECTED_ROLE_PLAN_BASE64??"",pin=env.UV022_PROTECTED_ROLE_PLAN_SHA256??"";
 if(Boolean(plan)!==Boolean(pin))throw Error("HOLD_UV022_PREPARE_ROLE_PLAN_PARTIAL_NO_FALLBACK");
 return plan?"UV022":"LEGACY";
}
if(process.env.P6_PRIVATE_LATER_ENROLL_ENTRYPOINT==="1"){
 const execute=async()=>{
  const env=process.env;
  if((env.GITHUB_EVENT_NAME==="schedule"||isP6CurrentEnrollmentDispatch(env,"LATER"))&&selectUv022LaterEnrollmentRuntime(env)==="UV022"){
   verifyP5CdGithubFrozenCodeLineage(env);
   const ctx=admitP6PrivateLaterEnrollment(env);
   const {runUv022CurrentLaterEnrollment,uv022PrepareExitCode}=await import("./uv022-prepare-runtime.mjs");
   const r=await runUv022CurrentLaterEnrollment(env,ctx);
   if(uv022PrepareExitCode(r)!==0)process.exitCode=2;
   return r;
  }
  return runP6PrivateLaterEnrollment(env);
 };
 execute().then(x=>console.log(JSON.stringify(x))).catch(()=>{
  console.error("HOLD_P6_PRIVATE_LATER_ENROLL_REDACTED_STOP_EXACT_RESTART_ONLY");process.exitCode=2;
 });
}
