/** Bounded automatic C+D current-day PRE runner. No new data provider,
 * enqueue, DDL or key. Original Stage14 claims only exact signed shards.
 * Use actual database clock and protected 31-day policy. Four lanes max;
 * no unattended launch until separately reviewed Phase6 STOP gates open.
 */
import {Client,Pool} from "pg";
import {isIndependentPreflightOnlyHold,isIndependentSourceFenceBusyHold} from "../server/collection/pre-queue.mjs";
import {createOriginalWaveCoordinator} from "../server/collection/original-lanes.mjs";
import {requireP5CdGithubCurrentPrivatePreScope,requireP5CdGithubPreRelease} from "../server/lib/disruption/phase5CdGithubPreReleaseGate_v39";
import {assertP6CurrentPrivatePreMode,withP6AuthenticatedCurrentPrivateRoster,readP6UnchangedCurrentPreRoster,withP6CurrentPreDedicatedReader} from "../server/lib/disruption/phase6CurrentPrivatePreScope_v39.mjs";
import {sameP6NeonDatabaseEndpoint} from "../server/lib/disruption/phase6SameNeonEndpoint_v39";
import {verifyP5CdGithubFrozenCodeLineage} from "../server/lib/disruption/phase5CdGithubCodeLineage_v39";
import {loadP6CurrentPreCalendarWindows,selectP6LaterCalendarDueDays} from "../server/lib/disruption/phase6LaterCalendarDueDays_v39.mjs";
import {readP6DayEpochRestrictedReaderClock} from "../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs";
import {readP6CurrentLaterQueueRosters} from "../server/lib/disruption/phase6PrivateLaterQueueRosterReadOnce_v39.mjs";
import {verifyP5CdFrozenRoster,runP5CdGithubPreTick,type P5CdFrozenRoster,type P5CdPhase7PreResolver} from "../server/lib/disruption/phase5CdGithubBoundedPreTick_v39";
import {waitP5CdGithubSignedDueWindow} from "../server/lib/disruption/phase5CdGithubDbClockLookahead_v39";
import {runP5CdGithubStage14Microburst} from "../server/lib/disruption/phase5CdGithubBoundedStage14Microburst_v39";
import {makeP5Stage28DedicatedRolePool} from "../server/lib/disruption/phase5Stage28DedicatedRolePool_v39";

import {classifyP6CurrentPreFailure,canContinueIndependentLaterPreLanes} from "../server/lib/disruption/phase6CurrentPreFailureDiagnostic_v39.mjs";
import {openPhase7ProtectedPreResolver} from "../server/lib/disruption/phase7ProtectedPreResolver_v39";
const hold=(s:string):never=>{throw Error("REFUSED_P5_CD_GH_CURRENT_PRE_"+s);};
export function admitP6CurrentPrivateLaterPre(env:NodeJS.ProcessEnv){
 const base=requireP5CdGithubCurrentPrivatePreScope(env);
 const trust=assertP6CurrentPrivatePreMode(env);
 if(!/^[0-9]{5,25}$/.test(env.GITHUB_RUN_ID??"")||
    !/^[1-4]$/.test(env.P5_CD_GH_BURST_TICKS||"1")||
    (Number(env.P5_CD_GH_BURST_TICKS||"1")>1&&env.P5_CD_GH_BURST_APPROVED!=="1"))
  hold("UNREVIEWED_BOUNDED_WORKER_CAPACITY");
 let reader:URL,pre:URL;
 try{reader=new URL(env.P6_PRIVATE_READER_DATABASE_URL!);pre=new URL(env.P5_V39_PRE_DATABASE_URL!);}
 catch{return hold("MISSING_RESTRICTED_DATABASE_URL");}
 if(!sameP6NeonDatabaseEndpoint(reader,pre)||
    decodeURIComponent(reader.username)!==trust.expectedReaderSessionLogin||
    reader.username===pre.username||!reader.password||
    reader.searchParams.getAll("sslmode").length!==1||reader.searchParams.get("sslmode")!=="require"||
    [...reader.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k))||
    (reader.searchParams.has("channel_binding")&&(reader.searchParams.getAll("channel_binding").length!==1||reader.searchParams.get("channel_binding")!=="require")))
  hold("SEPARATE_RESTRICTED_TLS_READER_REQUIRED");
 const calendar=loadP6CurrentPreCalendarWindows(env,trust);
 return {trust,calendar,readerUrl:env.P6_PRIVATE_READER_DATABASE_URL!,
  policy:{independentLaterQueueTransportProjectionApproved:true,existingPaidDispatchApproved:false,
   independentlyApprovedStandaloneProtocolSha256:base.independentlyApprovedStandaloneProtocolSha256,
   ...(base.conditionalPreScope?{conditionalPreScope:base.conditionalPreScope}:{}),
   ...(base.prospectiveTimingPolicy?{prospectiveTimingPolicy:base.prospectiveTimingPolicy}:{})}};
}
type Projection=Awaited<ReturnType<typeof readP6CurrentLaterQueueRosters>>["privateRosters"][number];
type Selector={runDayIndex:number;indexRevision:number;shardIndex:number;indexSha256:string;laterRegistrySha256:string};
const selector=(p:Projection):Selector=>({runDayIndex:p.day,indexRevision:p.revision,shardIndex:p.shard,indexSha256:p.signedIndexSha256,laterRegistrySha256:p.signedLaterRegistrySha256});
function verifiedPackets(p:Projection,env:NodeJS.ProcessEnv){
 const raw=p.privateRosterBytes as Buffer;
 return verifyP5CdFrozenRoster(raw,JSON.parse(raw.toString("utf8")) as P5CdFrozenRoster,p.privateEntries,requireP5CdGithubPreRelease(env));
}
export async function runP6CurrentPrivateLaterPre(env:NodeJS.ProcessEnv,phase7PreResolver?:P5CdPhase7PreResolver,observeStage:(stage:string)=>void=()=>{}){
 observeStage("CODE_LINEAGE");
 verifyP5CdGithubFrozenCodeLineage(env);
 observeStage("RELEASE_ADMISSION");
 const ctx=admitP6CurrentPrivateLaterPre(env);
 if(typeof phase7PreResolver!=="function")hold("P7_INDEPENDENT_PER_PACKET_PRESERVATION_NOT_COMMISSIONED");
 async function read<T>(work:(c:Client,release:()=>Promise<void>)=>Promise<T>):Promise<T>{
  const c=new Client({connectionString:ctx.readerUrl,connectionTimeoutMillis:8000,query_timeout:25000,
   application_name:"phase6_current_later_pre_reader"});
  return withP6CurrentPreDedicatedReader(c,work);
 }
 observeStage("READ_DUE_ROSTERS");
 const planned=await read(async c=>{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  let now:string;
  try{now=await readP6DayEpochRestrictedReaderClock(c,ctx.trust.expectedReaderSessionLogin);}
  finally{await c.query("ROLLBACK");}
  const due=selectP6LaterCalendarDueDays(ctx.calendar,now);
  if(!due.dayIndices.length)return {rosters:[] as Projection[],deferredDays:due.deferredDays,deferredShards:0};
  const z=await readP6CurrentLaterQueueRosters({client:c,trust:ctx.trust,policy:ctx.policy,runDayIndices:due.dayIndices,selectionPurpose:"PRE_EXECUTION"});
  if(z.selectionPurpose!=="PRE_EXECUTION"||z.providerCalls!==0||z.databaseWrites!==0||z.phase6PaidGo!==false||
    z.privateRosters.length>4||z.privateRosters.length!==z.hydratedShardCount)
   hold("UNBOUNDED_OR_UNVERIFIED_ROSTER_SELECTION");
  return {rosters:[...z.privateRosters] as Projection[],deferredDays:due.deferredDays,deferredShards:z.deferredDueShardCount};
 });
 // V0092 exact packet SHA + horizon constraints remain authoritative.
 // Extra cross-day check prevents duplicate signed flight-horizon claims
 // from being processed concurrently in this process.
 observeStage("ROSTER_IDENTITY_CHECK");
 const seen=new Set<string>();
 for(const p of planned.rosters){
  for(const row of p.privateEntries){
   const permit=JSON.parse(row.bytes.toString("utf8")).prePermit;
   const key=permit?.flightInstanceId+"|"+permit?.horizon;
   if(!permit||seen.has(key))hold("DUPLICATE_FLIGHT_HORIZON_ACROSS_SELECTED_SHARDS");
   seen.add(key);
  }
 }
 if(!planned.rosters.length)return {status:"NO_DUE_CURRENT_PRIVATE_LATER_SHARDS",claimed:0,verified:0,
  providerCalls:0,phase6PaidGo:false,deferredDays:planned.deferredDays,deferredShards:planned.deferredShards};
 observeStage("WORKER_POOL_SETUP");
 const base=new Pool({connectionString:env.P5_V39_PRE_DATABASE_URL,max:8,connectionTimeoutMillis:8000,
  idleTimeoutMillis:2000,statement_timeout:15000,application_name:"phase6_bounded_current_later_pre"});
 let stopped=false,isolatedAbortLanes=0,lookaheadDeferredLanes=0,preflightOnlyHeldLanes=0,preflightHeldPacketObservations=0,sourceFenceBusyLanes=0,unresolvedTaskHold=false;
 const proofRoutingPacketObservations={rosterPackets:0,routedPackets:0,elapsedPackets:0,deferredPackets:0};
 const confirmed=planned.rosters.map(()=>({claimed:0,verified:0,ticks:0}));
 const originalWaves=createOriginalWaveCoordinator();
 const failureCounts:Record<string,number>=Object.create(null);
 const pre=makeP5Stage28DedicatedRolePool(base,{group:"pre",reviewedDedicatedLogin:"phase5_p30_pre_login_20261107",
  forbiddenApplicationLogin:"phase5_runtime_application_login"});
 try{
  observeStage("SIGNED_WORKER_EXECUTION");
  const result=await Promise.allSettled(planned.rosters.map(async(p,i)=>{
   let s=selector(p);
   const originalDigest=p.derivedCompatibilityRosterSha256;
   const authenticated=<T>(work:(projection:Projection)=>Promise<T>)=>read((c,release)=>
    withP6AuthenticatedCurrentPrivateRoster({client:c,env,selector:s,policy:ctx.policy,
     expectedUnchangedRosterDigest:originalDigest},async(x:Projection)=>{
      // The restricted read has finished. Do not hold its connection across
      // the DB-clock wait or Stage14 execution. The existing fresh read
      // before every tick still authenticates the exact original bytes.
      await release();
      s=selector(x);return work(x);
    }));
   try{
    // The original DB-clock waiter uses the same real PRE role, not UTC
    // wall clock. Scope expires after lookahead and is freshly re-read.
    const early=await authenticated(x=>waitP5CdGithubSignedDueWindow(env,pre,verifiedPackets(x,env),undefined,
     ctx.policy.prospectiveTimingPolicy?{prospectiveTimingPolicy:ctx.policy.prospectiveTimingPolicy}:{}));
    if(early.status==="MAX_REVIEWED_LOOKAHEAD_EXHAUSTED"){
     // This exact bounded waiter has not claimed, enqueued or started a
     // write. Exhaustion is local scheduling deferral, not unknown commit
     // or shared authority failure. Other disjoint, admitted lanes keep
     // their original independent clock and fresh roster checks.
     if(early.schema!=="v39.phase5.gh-cd-dbclock-lookahead-no-provider.v1"||
        early.paidProviderCalls!==0||early.tasksClaimedByWaiter!==0||early.tasksEnqueuedByWaiter!==0||
        early.noDeadlineAccuracyGuaranteed!==true)hold("LOOKAHEAD_EXHAUSTED");
     lookaheadDeferredLanes++;
     return {claimed:0,verified:0,hold:false,skipped:true};
    }
    if(early.status!=="DUE_WINDOW"||stopped)return {claimed:0,verified:0,hold:false,skipped:true};
    return await authenticated(async x=>{
     if(x.derivedCompatibilityRosterSha256!==p.derivedCompatibilityRosterSha256)hold("ROSTER_CHANGED_BEFORE_CLAIM");
     const packets=verifiedPackets(x,env);
     const exactRoutingClock=(value:unknown)=>{
      if(typeof value!=="string"||!Number.isFinite(Date.parse(value))||new Date(Date.parse(value)).toISOString()!==value)
       return hold("CURRENT_ROSTER_ROUTING_CLOCK_INVALID");
      return value;
     };
     let routingClock=exactRoutingClock(x.observedDbClockUtc);
     const report=await runP5CdGithubStage14Microburst(env,async()=>{
      // Other already-started lanes can finish. Only a writer-confirmed
      // rollback in a disjoint roster may avoid the shared stop; the
      // failing lane itself still stops in the existing microburst.
      if(stopped)hold("PEER_LANE_STOPPED");
      // The enclosing authenticated read is already the fresh post-wait
      // read for the first tick; its reader is closed before this callback.
      // Subsequent ticks must refresh the same original shard, including
      // any append-only index revision, before another claim.
      if(confirmed[i].ticks>0){
       const fresh=await read(c=>readP6UnchangedCurrentPreRoster({client:c,env,selector:s,policy:ctx.policy,
        expectedUnchangedRosterDigest:originalDigest}));
       s=fresh.selector;
       const nextClock=exactRoutingClock(fresh.projection.observedDbClockUtc);
       if(Date.parse(nextClock)<Date.parse(routingClock))
        hold("CURRENT_ROSTER_ROUTING_CLOCK_REGRESSION");
       routingClock=nextClock;
       if(stopped)hold("PEER_LANE_STOPPED");
      }
       const z=await originalWaves.withSourceOriginals([...packets.values()].map(x=>x.permit),async()=>{
        if(stopped)hold("PEER_LANE_STOPPED");
        return runP5CdGithubPreTick(env,{db:pre,pool:pre,packets,phase7PreResolver,
       currentRosterObservedDbClockUtc:routingClock},{
        owner:"cd-gh-"+env.GITHUB_RUN_ID+"-lane"+(i+1),limit:2,leaseSeconds:120});
       });
      // Preserve confirmed prior tick counts if a later DB read or peer
      // STOP causes this lane's microburst to reject.
      confirmed[i].claimed+=z.claimed;confirmed[i].verified+=z.verified;confirmed[i].ticks++;
      // These are repeated per-tick packet observations, not distinct
      // flights or actual claims. Deferred packets stay in the signed roster.
      if(z.currentRoutingProjection)for(const k of ["rosterPackets","routedPackets","elapsedPackets","deferredPackets"] as const)
       proofRoutingPacketObservations[k]+=z.currentRoutingProjection[k];
      // Preserve bounded category counts even when a later tick rejects.
      // Categories originate from the local fixed classifier; no raw IDs.
      for(const task of z.results)if(task.result!=="VERIFIED_ON_TIME"){
       const key=task.failureCategory??"UNKNOWN_TASK_STAGE:UNCLASSIFIED_REDACTED";
       failureCounts[key]=(failureCounts[key]??0)+1;
      }
      preflightHeldPacketObservations+=z.preflightHeld??0;
      if(z.status==="HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY"){
       if(isIndependentPreflightOnlyHold(z))preflightOnlyHeldLanes++;
       else if(isIndependentSourceFenceBusyHold(z))sourceFenceBusyLanes++;
       else if(canContinueIndependentLaterPreLanes(z)){unresolvedTaskHold=true;isolatedAbortLanes++;}
       else {unresolvedTaskHold=true;stopped=true;}
      }
      return z;
     });
     return {claimed:report.claimed,verified:report.verified,hold:report.status==="HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY",skipped:false};
    });
   }catch(e){
    stopped=true;
    const diagnostic=classifyP6CurrentPreFailure("SIGNED_WORKER_EXECUTION",e);
    unresolvedTaskHold=true;const key="LANE_EXECUTION:"+diagnostic.category;
    failureCounts[key]=(failureCounts[key]??0)+1;
    throw e;
   }
  }));
  let claimed=0,verified=0,held=0,skipped=0,incompleteLanes=0;
  for(const [i,r] of result.entries()){
   if(r.status==="rejected"){held++;incompleteLanes++;claimed+=confirmed[i].claimed;verified+=confirmed[i].verified;continue;}
   claimed+=r.value.claimed;verified+=r.value.verified;held+=Number(r.value.hold);skipped+=Number(r.value.skipped);
  }
  return {status:held?"HOLD_CURRENT_PRIVATE_LATER_PRE_NO_REPLAY":"BOUNDED_CURRENT_PRIVATE_LATER_PRE_COMPLETE",
   lanes:planned.rosters.length,claimed,verified,held,skipped,incompleteLanes,
   failureCategoryCounts:failureCounts,isolatedAbortLanes,lookaheadDeferredLanes,proofRoutingPacketObservations,
   preflightOnlyHeldLanes,preflightHeldPacketObservations,sourceFenceBusyLanes,
   // A resolved HOLD report may contain WRITE_STARTED_UNKNOWN or a reaped
   // quarantine, not just a rejected lane. Count only verified evidence and
   // keep this uncertainty explicit, as in the current T24 worker.
   aggregateCountsMayExcludeUnknownCommits:held>0&&unresolvedTaskHold,phase6PaidGoGrantedByWorker:false,deferredDays:planned.deferredDays,
   deferredShards:planned.deferredShards,providerCalls:0,phase6PaidGo:false};
 }finally{
  // Keep the original failure stage if a worker throws; cleanup must not
  // replace the evidence of a previous possible side effect.
  await base.end();
 }
}
if(process.env.P6_PRIVATE_CURRENT_PRE_EXECUTE==="1"){
 let stage="PROOF_RESOLVER_OPEN",workCompleted=false;
 try{
  const commissioned=openPhase7ProtectedPreResolver(process.env);
  try{const r=await runP6CurrentPrivateLaterPre(process.env,commissioned.resolver,s=>{stage=s;});console.log(JSON.stringify(r));workCompleted=true;
   if(r.status==="HOLD_CURRENT_PRIVATE_LATER_PRE_NO_REPLAY")process.exitCode=2;}
  finally{if(workCompleted)stage="PROOF_RESOLVER_CLOSE";await commissioned.close();}
 }
 catch(e){console.error(JSON.stringify(classifyP6CurrentPreFailure(stage,e)));process.exitCode=2;}
}
