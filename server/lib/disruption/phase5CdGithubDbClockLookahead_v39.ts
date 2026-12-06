/**
 * Phase5 C+D: GitHub 5-minute cron is NOT a deadline guarantee.
 * Start up to 8 minutes before a reviewed native-T horizon cutoff,
 * read the REAL PostgreSQL clock using the ALREADY restricted Stage30 PRE
 * session, wait briefly, and only then invoke the EXISTING V0087 claim.
 *
 * No queue rows read/inserted/changed here; no provider/HTTP/Alert.
 * A source packet may be stale or not registered: V0087 claim + Stage14
 * independently own eligibility and correctness. No backfill or shifted T.
 *
 * This is a small-canary capacity improvement, NOT proof that GitHub cron
 * always fires in time. No DB session timer is promised after job cancels.
 */
import {P5_CD_V0087_OFFSETS_MS as OFFSETS,P5_CD_LEGACY_PRE_EARLY_MS as WINDOW_MS,
 P5_CD_PRE_LOOKAHEAD_MS as LOOKAHEAD_MS,classifyP5CdLegacyPreLeadMs,
 P5_CD_LEGACY_PRE_ROUTING_MS,previewP5CdProspectivePreTiming,
 type P5CdProspectivePreTimingPolicyV1,type P5CdTaskExecutor} from "./phase5CdDurableQueueClient_v39";
import type {P5CdVerifiedTaskPacket}
 from "./phase5CdGithubBoundedPreTick_v39";
import {createP5CdGithubPreReleasePoller,type P5CdGithubPreRelease}
 from "./phase5CdGithubPreReleaseGate_v39";

const ISO=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
function stop(m:string):never{throw Error("REFUSED_P5_CD_GH_EARLY_PRE_"+m);}
function exactMs(value:unknown):number{
 const ms=typeof value==="string"?Date.parse(value):NaN;
 if(typeof value!=="string"||!ISO.test(value)||
    !Number.isFinite(ms)||new Date(ms).toISOString()!==value)
  stop("FROZEN_NATIVE_T_OR_DB_CLOCK_NOT_CANONICAL");
 return ms;
}
export interface P5CdDueWindowOptions{
 /** Only dedicated PRE + separate Stage17/V0081 witness may schedule T24. */
 allowReviewedT24Witness?:true;
 /** Exact independently signed S024 profile. Absence preserves legacy timing. */
 prospectiveTimingPolicy?:P5CdProspectivePreTimingPolicyV1;
}
export interface P5CdDueWaitDecision{
 status:"DUE_WINDOW"|"WAIT_FOR_SIGNED_CUTOFF"|"NO_NEAR_SIGNED_CUTOFF";
 waitMs:number;
 eligibleSignedCutoffs:number;
}
/** Pure: a signed packet is a SCHEDULING HINT, not evidence of a queued task. */
export function decideP5CdUpcomingDueWindow(
 nowUtc:string,packets:Map<string,P5CdVerifiedTaskPacket>,
 options:P5CdDueWindowOptions={}
):P5CdDueWaitDecision{
 const now=exactMs(nowUtc);
 if(!(packets instanceof Map)||packets.size<1||packets.size>96)
  stop("BOUNDED_REVIEWED_PACKET_ROSTER_REQUIRED");
 let nearest=Infinity;
 let eligibleSignedCutoffs=0,hasDue=false;
 for(const x of packets.values()){
  const p=x?.permit;
  if(!p||!Object.hasOwn(OFFSETS,p.horizon)||
     (p.horizon==="T-24h"&&options.allowReviewedT24Witness!==true))
   stop("T24_OR_STANDALONE_WITNESS_REQUIRES_OTHER_WORKFLOW");
  const native=exactMs(p.selectedTNativeUtc);
  const cutoff=native-OFFSETS[p.horizon as keyof typeof OFFSETS];
  if(!Number.isFinite(cutoff))stop("INVALID_NATIVE_T_CUTOFF");
  const left=cutoff-now;
  let earlyMs:number,state:"MISSED"|"EARLY"|"DUE",routingMs:number;
  const policy=options.prospectiveTimingPolicy;
  if(policy&&p.manifestSha256!==policy.manifestSha256)
   stop("PROSPECTIVE_TIMING_PACKET_MANIFEST_MISMATCH");
  // The DB-clock waiter checks the installed witness successor before
  // applying the prospective profile to T24. Unreviewed manifests retain
  // their original window and all horizons retain their own cutoff.
  if(policy){
   const preview=previewP5CdProspectivePreTiming(policy,policy.manifestSha256,
    p.horizon,p.selectedTNativeUtc,new Date(now).toISOString());
   earlyMs=policy.earlyWindowSecondsByHorizon[p.horizon]*1000;
   state=preview.status;
   routingMs=earlyMs+LOOKAHEAD_MS;
  }else{
   earlyMs=WINDOW_MS;state=classifyP5CdLegacyPreLeadMs(left);
   routingMs=P5_CD_LEGACY_PRE_ROUTING_MS;
  }
  if(state==="MISSED")continue;
  if(state==="DUE")hasDue=true;
  if(left<=routingMs){
   nearest=Math.min(nearest,left-earlyMs);
   eligibleSignedCutoffs++;
  }
 }
 // Validate every packet and count the entire eligible signed roster,
 // not just the prefix before the first due flight.
 if(hasDue)return{status:"DUE_WINDOW",waitMs:0,eligibleSignedCutoffs};
 if(Number.isFinite(nearest))
  return{status:"WAIT_FOR_SIGNED_CUTOFF",
   waitMs:Math.max(0,Math.ceil(nearest)),eligibleSignedCutoffs};
 return{status:"NO_NEAR_SIGNED_CUTOFF",waitMs:0,eligibleSignedCutoffs:0};
}
export interface P5CdDueWaitReport{
 schema:"v39.phase5.gh-cd-dbclock-lookahead-no-provider.v1";
 status:"DUE_WINDOW"|"NO_NEAR_SIGNED_CUTOFF"|
  "MAX_REVIEWED_LOOKAHEAD_EXHAUSTED";
 dbClockPolls:number;
 waitedMs:number;
 paidProviderCalls:0;
 tasksClaimedByWaiter:0;
 tasksEnqueuedByWaiter:0;
 noDeadlineAccuracyGuaranteed:true;
}
/** This function must be called after frozen-roster and exact GH code-lineage
 * verification. Connection is an existing SET-only restricted PRE identity.
 * Revalidate release gate before every poll, using current process inputs.
 * External GitHub secret changes do not retroactively change an ACTIVE job:
 * owner must cancel the run separately if revoking during its life.
 */
export async function waitP5CdGithubSignedDueWindow(
 env:NodeJS.ProcessEnv,
 db:Pick<P5CdTaskExecutor,"query">&{connect?:()=>Promise<Pick<P5CdTaskExecutor,"query">&{release:()=>void}>},
 packets:Map<string,P5CdVerifiedTaskPacket>,
 sleep:(ms:number)=>Promise<void>=
  ms=>new Promise(resolve=>setTimeout(resolve,ms)),
 options:P5CdDueWindowOptions={}
):Promise<P5CdDueWaitReport>{
 const readRelease=createP5CdGithubPreReleasePoller(env,options);
 const release=readRelease();
 if(!db||typeof db.query!=="function"||typeof sleep!=="function")
  stop("MISSING_RESTRICTED_PRE_DB_CLOCK_READER");
 const profile=options.prospectiveTimingPolicy;
 const matchesProfile=(live:P5CdGithubPreRelease)=>{
  const p=live.prospectiveTimingPolicy;
  if(!profile||!p)return !profile&&!p;
  return live.manifestSha256===profile.manifestSha256&&
   p.manifestSha256===profile.manifestSha256&&p.protocolSha256===profile.protocolSha256&&
   p.policySha256===profile.policySha256&&p.reviewSha256===profile.reviewSha256&&
   p.reviewerFingerprintSha256===profile.reviewerFingerprintSha256;
 };
 if(!matchesProfile(release))stop("PROSPECTIVE_TIMING_PROFILE_NOT_BOUND_TO_RELEASE_GATE");
 // Keep one already verified restricted session for the bounded clock
 // wait. Do not repeat connection/SET ROLE/catalog checks every five
 // seconds. The per-poll current_user and release checks remain below.
 // Release (destroy for the dedicated adapter) before any claim or write.
 const session=typeof db.connect==="function"?await db.connect():undefined;
 try{
 let first=NaN,last=NaN,polls=0,waitedMs=0;
 // 8-minute maximum; little 5-second sleeps avoid monopolizing runners.
 for(let i=0;i<=105;i++){
  const liveRelease=readRelease();
  if(!matchesProfile(liveRelease))stop("PROSPECTIVE_TIMING_PROFILE_CHANGED_DURING_WAIT");
  const row=(await (session??db).query(
   options.prospectiveTimingPolicy?
    "SELECT clock_timestamp() AS now_utc,current_user AS role,"+
    "clean.phase5_cd_pre_timing_profile_matches_v39($1,$2,$3,$4,$5) AS timing_profile_matched"+
    (options.allowReviewedT24Witness?",to_regprocedure('clean.phase5_cd_t24_witness_profile_v39(bigint,text)') IS NOT NULL AS t24_witness_timing_installed":""):
    "SELECT clock_timestamp() AS now_utc,current_user AS role",
   options.prospectiveTimingPolicy?[options.prospectiveTimingPolicy.manifestSha256,
    options.prospectiveTimingPolicy.protocolSha256,options.prospectiveTimingPolicy.policySha256,
    options.prospectiveTimingPolicy.reviewSha256,options.prospectiveTimingPolicy.reviewerFingerprintSha256]:[]
  )).rows[0];
  if(row?.role!=="phase5_fids_pre_writer_prod_20261107")
   stop("NOT_EXISTING_STAGE30_SET_ONLY_PRE_ROLE");
  if(options.prospectiveTimingPolicy&&row?.timing_profile_matched!==true)
   stop("PROSPECTIVE_TIMING_PROFILE_NOT_INSTALLED_OR_MISMATCHED");
  if(options.prospectiveTimingPolicy&&options.allowReviewedT24Witness&&row?.t24_witness_timing_installed!==true)
   stop("PROSPECTIVE_T24_WITNESS_TIMING_NOT_INSTALLED");
  const now=row?.now_utc instanceof Date?
    row.now_utc.toISOString():row?.now_utc;
  const ms=exactMs(now);
  polls++;
  if(Number.isFinite(last)&&ms<last)stop("DATABASE_CLOCK_MOVED_BACKWARD");
  last=ms;
  if(!Number.isFinite(first))first=ms;
  if(ms-first>LOOKAHEAD_MS)
   return{schema:"v39.phase5.gh-cd-dbclock-lookahead-no-provider.v1",
    status:"MAX_REVIEWED_LOOKAHEAD_EXHAUSTED",
    dbClockPolls:polls,waitedMs,
    paidProviderCalls:0,tasksClaimedByWaiter:0,tasksEnqueuedByWaiter:0,
    noDeadlineAccuracyGuaranteed:true};
  const decision=decideP5CdUpcomingDueWindow(now,packets,options);
  if(decision.status!=="WAIT_FOR_SIGNED_CUTOFF")
   return{schema:"v39.phase5.gh-cd-dbclock-lookahead-no-provider.v1",
    status:decision.status,
    dbClockPolls:polls,waitedMs,
    paidProviderCalls:0,tasksClaimedByWaiter:0,tasksEnqueuedByWaiter:0,
    noDeadlineAccuracyGuaranteed:true};
  const remaining=LOOKAHEAD_MS-(ms-first);
  const delay=Math.min(5_000,remaining,decision.waitMs);
  if(delay<=0)
   return{schema:"v39.phase5.gh-cd-dbclock-lookahead-no-provider.v1",
    status:"MAX_REVIEWED_LOOKAHEAD_EXHAUSTED",
    dbClockPolls:polls,waitedMs,
    paidProviderCalls:0,tasksClaimedByWaiter:0,tasksEnqueuedByWaiter:0,
    noDeadlineAccuracyGuaranteed:true};
  await sleep(delay);
  waitedMs+=delay;
 }
 return{schema:"v39.phase5.gh-cd-dbclock-lookahead-no-provider.v1",
  status:"MAX_REVIEWED_LOOKAHEAD_EXHAUSTED",
  dbClockPolls:polls,waitedMs,
  paidProviderCalls:0,tasksClaimedByWaiter:0,tasksEnqueuedByWaiter:0,
  noDeadlineAccuracyGuaranteed:true};
 }finally{session?.release();}
}
