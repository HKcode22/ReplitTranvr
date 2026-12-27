import {planP6Day1LateStoredSourceDraftShards} from "../server/lib/disruption/phase6StoredSourceDraftShardPlanner_v39";
import {admitP5ScopedFidsSource} from "../server/lib/disruption/phase5ScopedFidsSourceBridge_v39";
import { describe, expect, it } from "vitest";
import {
  commitEarlyPhase5Draw,commitP6Day1LateFixedRegistration,
  earlyDrawReleasePinsFingerprint,
  validateEarlyDrawWindow,
  type EarlyDrawOwnerPins,
} from "../server/lib/disruption/phase5EarlyAdaptiveDrawOwner_v39";

import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {readFileSync} from "node:fs";
import {verifyP6Day1LateRegistrationScope,readVerifiedP6Day1Projection} from "../server/lib/disruption/phase6Day1LateRegistrationScope_v39.mjs";
import {commitP6Day1LateStage9,readBackP6Day1LateStage9,commitStage9P5V0082AtomicSegmentedDay,type P6Day1LateAtomicReview} from "../server/lib/disruption/phase5Stage9V0082AtomicSegmentedDayPrepare_v39";
import {readCommittedP6Day1LateCandidateGrid} from "../server/lib/disruption/phase5CommittedDayGridReadonly_v39";
import {planP6Stage8FromLateCommittedDayReadback,planP5Stage8FromCommittedDayReadback} from "../server/lib/disruption/phase5V0079DailyPreparedQueryProposals_v39";
import {materializeP6Day1LateDynamicGrid,materializeP5DynamicDaySourceGrid,P5_DYNAMIC_DAY_SEGMENTED_MULTI_GRID_SCHEMA} from "../server/lib/disruption/phase5DynamicDaySourceGrid_v39";
const start="2026-11-10T14:00:00.000Z";
const now="2026-11-09T10:00:00.000Z";
const H=(s:string)=>s.repeat(64);
const pins:EarlyDrawOwnerPins={
  runDayIndex:1,expectedManifestSha256:H("a"),
  expectedCalendarHash:H("b"),expectedConfigHash:H("c"),
  expectedFrameHash:H("d"),
  phase5FreezeApproved:true,githubOnlyApproved:true,
};
const frame=[
  {icao:"WSSS",tier:"HUB",region:"ASIA"},
  {icao:"OMAA",tier:"MID",region:"MIDDLE_EAST"},
  {icao:"SKBO",tier:"MID",region:"SOUTH_AMERICA"},
  {icao:"KGPT",tier:"REGIONAL",region:"NORTH_AMERICA"},
].map(z=>({ ...z,
  traffic_prior:10,in_frame:true,
  pre_eligible:true,post_eligible:true,exclusion_reason:null,
  ema_yield:null,m_i:1,zero_yield_state:"normal",
  consecutive_zero_yield:0,first_zero_yield_date:null,
  last_successful_phase6_observation_at:null,
  last_direct_observation_at:null,last_selected_at:null,
  provider_failure:false,coverage_failed:false,state_version:0,
}));
type Row=Record<string,any>;
function mockDb(opts:{
  disabled?:boolean; mismatchedFrame?:boolean;
  wrongCalendar?:boolean; beforeNow?:string;
  partial?:boolean; failAfterInsert?:boolean;
  lostBegin?:boolean;lostRollback?:boolean;lostCommit?:boolean;
  expireAtCommit?:boolean; mutableReadback?:boolean;
  frameRows?:typeof frame; midARegion?:string; futurePairRows?:Row[];
  lateDay1?:boolean;lateCommitClock?:string;lateReadClock?:string;lateRoleWrong?:boolean;lateHistory?:Row;lateFutureDraws?:Row[];

}={}){
 const queries:string[]=[];
 const initial:Row[]=opts.partial ? [{
   slot_id:"HUB",selected_icao:"WSSS",target_region:"ASIA",
   draw_type:"NEW_TEMPLATE",frozen_draw_seed:"seed",
 }] : [];
 const db={draws:initial,updates:[] as Row[]};
 let inTx=false;
 let txDraws:Row[]=[];
 let txUpdates:Row[]=[];
 let clockReads=0;
 let releases=0;
 const releaseFlags:boolean[]=[];
 const client={
  async query(sql:string,params:any[]=[]):Promise<any>{
   queries.push(sql);
   if(sql.startsWith("BEGIN")){inTx=true;txDraws=db.draws.map(x=>({...x}));txUpdates=[];
     if(opts.lostBegin)throw Error("SIMULATED_BEGIN_ACK_LOST");return {rowCount:0,rows:[]};}
   if(sql==="COMMIT"){db.draws=txDraws;db.updates.push(...txUpdates);inTx=false;
     if(opts.lostCommit)throw Error("SIMULATED_COMMIT_ACK_LOST");return {rowCount:0,rows:[]};}
   if(sql==="ROLLBACK"){inTx=false;
     if(opts.lostRollback)throw Error("SIMULATED_ROLLBACK_ACK_LOST");return {rowCount:0,rows:[]};}
   if(sql.startsWith("SET LOCAL")||sql.includes("pg_advisory_xact_lock"))
     return {rowCount:1,rows:[{}]};
   if(sql.includes("current_user AS reader_role"))return {rowCount:1,rows:[{reader_role:"phase5_fids_prepare_test20261123",read_only:"on",at:new Date(opts.lateReadClock??"2026-11-24T04:51:00.000Z")}]};
   if(sql.includes("current_user actor,session_user login")){
     const role=opts.lateRoleWrong?"wrong_role":"phase5_early_draw_test20261123";
     return {rowCount:1,rows:[{actor:role,login:role,restricted:true}]};
   }
   if(sql.includes("phase5_fids_physical_attempt_v39")){
     return {rowCount:1,rows:[opts.lateHistory??{source:0,rest:0,stops:0}]};
   }
   if(sql.includes("FROM clean.adb_phase6_authorization"))
     return {rowCount:1,rows:[{
       enabled:!opts.disabled,revoked_at_utc:null,
       manifest_sha256:pins.expectedManifestSha256,
       calendar_hash:pins.expectedCalendarHash,
       config_hash:pins.expectedConfigHash,
     }]};
   if(sql.includes("AND pair_airport_set IS NOT NULL")){
     const rows=(opts.futurePairRows??[]).filter(r=>new Date(r.scheduled_start_utc)<params[4]);
     return {rowCount:rows.length,rows};
   }
   if(sql.includes("FROM clean.adb_phase6_calendar_day"))
     return {rowCount:1,rows:[{
       run_day_index:1,scheduled_start_utc:new Date(opts.lateDay1?"2026-11-25T00:00:00.000Z":start),
       date_utc:new Date(opts.lateDay1?"2026-11-25T00:00:00.000Z":"2026-11-10T00:00:00Z"),
       frozen_draw_seed:"early-owner-test-seed",
       draw_type:"NEW_TEMPLATE",anchor_icao:opts.lateDay1?"OMAA":"WSSS",
       slot_regions:opts.lateDay1?{HUB:"MIDDLE_EAST",MID_A:"MIDDLE_EAST",MID_B:"SOUTH_AMERICA",REGIONAL:"NORTH_AMERICA"}:{HUB:"ASIA",MID_A:opts.midARegion??"MIDDLE_EAST",
         MID_B:"SOUTH_AMERICA",REGIONAL:"NORTH_AMERICA"},
       pair_airport_set:opts.lateDay1?{HUB:{icao:"OMAA",region:"MIDDLE_EAST"},MID_A:{icao:"OMSJ",region:"MIDDLE_EAST"},MID_B:{icao:"SPJC",region:"SOUTH_AMERICA"},REGIONAL:{icao:"KDEC",region:"NORTH_AMERICA"}}:null,window_shape:"4h",active_duration_minutes:240,
       calendar_hash:opts.wrongCalendar?H("e"):pins.expectedCalendarHash,
       config_hash:pins.expectedConfigHash,frame_hash:pins.expectedFrameHash,
     }]};
   if(sql.includes("clock_timestamp() AS at")){
     clockReads++;
     return {rowCount:1,rows:[{at:new Date(opts.expireAtCommit && clockReads===2
       ? "2026-11-09T14:00:00.000Z":opts.lateDay1?(clockReads===2?opts.lateCommitClock??"2026-11-24T04:50:01.000Z":"2026-11-24T04:50:00.000Z"):opts.beforeNow??now)}]};
   }
   if(sql.includes("FROM clean.adb_sampling_draw")&&sql.includes("run_day_index>1"))return {rowCount:(opts.lateFutureDraws??[]).length,rows:opts.lateFutureDraws??[]};
   if(sql.includes("FROM clean.adb_sampling_draw")){
     const rows=txDraws.map(x=>({...x}));
     if(opts.mutableReadback && rows.length===4 && sql.includes("WHERE run_day_index"))
       rows[0].selected_icao="YSSY";
     return {rowCount:rows.length,rows};
   }
   if(sql.includes("FROM clean.adb_sampling_frame_registry"))
     return {rowCount:1,rows:[{active_frame_version:"frozen-frame",
       frame_hash:opts.mismatchedFrame?H("f"):pins.expectedFrameHash}]};
   if(sql.includes("FROM clean.adb_airport_sampling_state") && sql.includes("FOR UPDATE"))
     return {rowCount:0,rows:[]};
   if(sql.includes("FROM clean.adb_sampling_frame f"))
     return {rowCount:(opts.frameRows??frame).length,rows:opts.frameRows??frame};
   if(sql.includes("INSERT INTO clean.adb_sampling_draw")){
     if(opts.failAfterInsert && txDraws.length===1)throw Error("SIMULATED_DB_WRITE_FAILURE");
     txDraws.push({
       slot_id:params[1],target_region:params[2],
       draw_type:params[3],selected_icao:params[4],
       frozen_draw_seed:params[5],adaptive_state_hash:params[6],
       probability_vector:params[7]?JSON.parse(params[7]):null,
       airport_layer_design_probability:params[8],selected_at_utc:params[9],
     });
     return {rowCount:1,rows:[]};
   }
   if(sql.includes("INSERT INTO clean.adb_airport_sampling_state")){
     txUpdates.push({icao:params[0],run_day:params[2]});
     return {rowCount:1,rows:[]};
   }
   throw Error("UNEXPECTED_SQL_IN_OFFLINE_TEST");
  },
  release(destroy=false){releases++;releaseFlags.push(destroy);}
 };
 return {pool:{async connect(){return client;}} as any,db,queries,releaseFlags,
   getReleaseCount:()=>releases,getClockReads:()=>clockReads,
   getInTx:()=>inTx};
}

describe("Phase5 early adaptive DB owner (mock transaction, no provider)",()=>{
 it("commits one atomic four-slot draw and returns NON-PRE, NON-PROVIDER evidence",async()=>{
  const m=mockDb();
  const r=await commitEarlyPhase5Draw(m.pool,pins);
  expect(r.status).toBe("EARLY_DRAW_COMMITTED");
  expect(r.selectedAirportCount).toBe(4);
  expect(r.flightLevelPreVerified).toBe(false);
  expect(r.flightAlertSubscriptionsCreated).toBe(0);
  expect(r.providerCalls).toBe(0);
  expect(r.drawSha256).toMatch(/^[0-9a-f]{64}$/);
  expect(m.db.draws.map(x=>x.selected_icao)).toEqual(["WSSS","OMAA","SKBO","KGPT"]);
  expect(new Set(m.db.draws.map(x=>new Date(x.selected_at_utc).toISOString())).size).toBe(1);
  expect(m.db.updates).toHaveLength(4);
  expect(m.getReleaseCount()).toBe(1);
  expect(m.queries[0]).toBe("BEGIN ISOLATION LEVEL SERIALIZABLE");
  expect(m.queries.some(s=>s.includes("pg_advisory_xact_lock"))).toBe(true);
  expect(m.getClockReads()).toBe(2);
 });
 it("S037/C009 cleans up a delivered BEGIN even when its ACK is lost",async()=>{
  for(const lostRollback of [false,true]){
   const m=mockDb({lostBegin:true,lostRollback});
   await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects.toThrow("SIMULATED_BEGIN_ACK_LOST");
   expect(m.queries).toEqual(["BEGIN ISOLATION LEVEL SERIALIZABLE","ROLLBACK"]);
   expect(m.releaseFlags).toEqual([lostRollback]);expect(m.db.draws).toHaveLength(0);
  }
 });
 it("S037/C009 destroys an unverified precommit cleanup without a second rollback",async()=>{
  const m=mockDb({failAfterInsert:true,lostRollback:true});
  await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects.toThrow("SIMULATED_DB_WRITE_FAILURE");
  expect(m.queries.filter(q=>q==="ROLLBACK")).toHaveLength(1);
  expect(m.queries).not.toContain("COMMIT");expect(m.releaseFlags).toEqual([true]);
  expect(m.db.draws).toHaveLength(0);
 });
 it("S037/C009 lost COMMIT ACK preserves actual four rows and refuses any rollback or replay",async()=>{
  const m=mockDb({lostCommit:true});
  await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects.toThrow("COMMIT_OUTCOME_UNKNOWN_READBACK_ONLY_NEVER_REPLAY");
  expect(m.db.draws).toHaveLength(4);expect(m.db.updates).toHaveLength(4);
  expect(m.queries.filter(q=>q==="COMMIT")).toHaveLength(1);
  expect(m.queries.at(-1)).toBe("COMMIT");expect(m.queries).not.toContain("ROLLBACK");
  expect(m.releaseFlags).toEqual([true]);
 });
 it("excludes only documented KTEB scope before an ordinary North America MID choice",async()=>{
  const template=frame[1];
  const kteb={...template,icao:"KTEB",region:"NORTH_AMERICA"};
  const kbuf={...template,icao:"KBUF",region:"NORTH_AMERICA",
    last_direct_observation_at:"2026-11-01T00:00:00.000Z"} as unknown as typeof template;
  const m=mockDb({frameRows:[frame[0],kteb,kbuf,frame[2],frame[3]],
    midARegion:"NORTH_AMERICA"});
  const r=await commitEarlyPhase5Draw(m.pool,pins);
  expect(r.status).toBe("EARLY_DRAW_COMMITTED");
  expect(m.db.draws.map(x=>x.selected_icao)).toEqual(["WSSS","KBUF","SKBO","KGPT"]);
  expect(m.db.updates.some(x=>x.icao==="KTEB")).toBe(false);
 });
 it("protects a known fixed pair immediately after an ordinary day without changing the reference pool",async()=>{
  const upcoming={run_day_index:2,scheduled_start_utc:"2026-11-10T18:00:00.000Z",
   pair_airport_set:{HUB:{icao:"YSSY"},MID_A:{icao:"OMAA"},MID_B:{icao:"KBUF"},REGIONAL:{icao:"KGPT"}}};
  const alternateMid={...frame[1],icao:"OMDB"},alternateRegional={...frame[3],icao:"KDEC"};
  const m=mockDb({frameRows:[...frame,alternateMid,alternateRegional],futurePairRows:[upcoming]});
  const result=await commitEarlyPhase5Draw(m.pool,pins);
  expect(result.status).toBe("EARLY_DRAW_COMMITTED");
  expect(m.db.draws.map(x=>x.selected_icao)).toEqual(["WSSS","OMDB","SKBO","KDEC"]);
  expect(m.db.draws.find(x=>x.slot_id==="REGIONAL")?.probability_vector.map((x:any)=>x.icao)).toEqual(["KDEC"]);
 });
 it("retains candidates at the exact 24-hour future washout boundary",async()=>{
  const m=mockDb({futurePairRows:[{run_day_index:2,scheduled_start_utc:"2026-11-11T18:00:00.000Z",pair_airport_set:{HUB:{icao:"YSSY"},MID_A:{icao:"OMAA"},MID_B:{icao:"KBUF"},REGIONAL:{icao:"KGPT"}}}]});
  await commitEarlyPhase5Draw(m.pool,pins);
  expect(m.db.draws.map(x=>x.selected_icao)).toEqual(["WSSS","OMAA","SKBO","KGPT"]);
 });
 it("never substitutes an out-of-cell airport if protecting a fixed pair exhausts a cell",async()=>{
  const m=mockDb({futurePairRows:[{run_day_index:2,scheduled_start_utc:"2026-11-10T18:00:00.000Z",pair_airport_set:{HUB:{icao:"YSSY"},MID_A:{icao:"OMAA"},MID_B:{icao:"KBUF"},REGIONAL:{icao:"KGPT"}}}]});
  await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects.toThrow("REFUSED_CELL_EMPTY");
  expect(m.db.draws).toHaveLength(0);
  expect(m.queries).toContain("ROLLBACK");
 });
 it("does not relax region or silently draw excluded KTEB if no eligible MID remains",async()=>{
  const kteb={...frame[1],icao:"KTEB",region:"NORTH_AMERICA"};
  const m=mockDb({frameRows:[frame[0],kteb,frame[2],frame[3]],
    midARegion:"NORTH_AMERICA"});
  await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects.toThrow("REFUSED_CELL_EMPTY");
  expect(m.db.draws).toHaveLength(0);
  expect(m.db.updates).toHaveLength(0);
  expect(m.queries).toContain("ROLLBACK");
 });
 it("idempotently readbacks earlier draw instead of updating selection or adaptive state",async()=>{
  const m=mockDb();
  const a=await commitEarlyPhase5Draw(m.pool,pins);
  const b=await commitEarlyPhase5Draw(m.pool,pins);
  expect(b.status).toBe("EARLY_DRAW_IDEMPOTENT_READBACK");
  expect(b.drawSha256).toBe(a.drawSha256);
  expect(m.db.draws).toHaveLength(4);
  expect(m.db.updates).toHaveLength(4);
 });
 it("refuses missing signed approval before even connecting to database",async()=>{
  const m=mockDb();
  await expect(commitEarlyPhase5Draw(m.pool,{
    ...pins,phase5FreezeApproved:false as true,
  })).rejects.toThrow("NOT_APPROVED_FOR_EARLY_DB_WRITE");
  expect(m.queries).toHaveLength(0);
 });
 it("refuses missing actual enabled authorization; rollback and no sampling",async()=>{
  const m=mockDb({disabled:true});
  await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects
    .toThrow("NO_FROZEN_ENABLED_AUTHORIZATION");
  expect(m.db.draws).toHaveLength(0);
  expect(m.queries).toContain("ROLLBACK");
 });
 it("refuses wrong calendar or frame before any draw insert",async()=>{
  const a=mockDb({wrongCalendar:true}),b=mockDb({mismatchedFrame:true});
  await expect(commitEarlyPhase5Draw(a.pool,pins)).rejects.toThrow("CALENDAR_OR_FRAME_UNPINNED");
  await expect(commitEarlyPhase5Draw(b.pool,pins)).rejects.toThrow("ACTIVE_FRAME_HASH_MISMATCH");
  expect(a.db.draws).toHaveLength(0);
  expect(b.db.draws).toHaveLength(0);
 });
 it("refuses a new draw too late for the T24 acquisition",async()=>{
  const m=mockDb({beforeNow:"2026-11-09T14:00:00.000Z"});
  await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects.toThrow("LATE_FOR_T24_SOURCE");
  expect(m.db.draws).toHaveLength(0);
 });
 it("refuses new draw implausibly early to prevent unbounded adaptive lag",async()=>{
  const m=mockDb({beforeNow:"2026-11-01T14:00:00.000Z"});
  await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects.toThrow("PRESELECTION_TOO_EARLY");
  expect(m.db.draws).toHaveLength(0);
 });
 it("refuses partial historical draw rather than silently completing with a new random one",async()=>{
  const m=mockDb({partial:true});
  await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects
    .toThrow("PARTIAL_OR_UNKNOWN_EXISTING_DRAW");
  expect(m.db.draws).toHaveLength(1);
 });
 it("rolls back all source and sampling-state updates after one failed insert",async()=>{
  const m=mockDb({failAfterInsert:true});
  await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects.toThrow("SIMULATED_DB_WRITE_FAILURE");
  expect(m.db.draws).toHaveLength(0);
  expect(m.db.updates).toHaveLength(0);
  expect(m.queries).toContain("ROLLBACK");
 });
 it("rechecks true database clock immediately before COMMIT",async()=>{
  const m=mockDb({expireAtCommit:true});
  await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects.toThrow("LATE_FOR_T24_SOURCE");
  expect(m.db.draws).toHaveLength(0);
 });
 it("detects DB readback mutation and rolls transaction back",async()=>{
  const m=mockDb({mutableReadback:true});
  await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects
    .toThrow("FROZEN_ANCHOR_MISMATCH");
  expect(m.db.draws).toHaveLength(0);
 });
 it("rejects malformed release pins and invalid run-day",()=>{
  expect(()=>earlyDrawReleasePinsFingerprint({...pins,runDayIndex:32}))
    .toThrow("INVALID_RUN_DAY");
  expect(()=>earlyDrawReleasePinsFingerprint({...pins,expectedManifestSha256:""}))
    .toThrow("INCOMPLETE_RELEASE_PINS");
  expect(earlyDrawReleasePinsFingerprint(pins)).toMatch(/^[0-9a-f]{64}$/);
 });
 it("uses strict 24h45m and 72h boundaries, never promises per-flight PRE",()=>{
  expect(()=>validateEarlyDrawWindow(
    new Date("2026-11-09T13:15:00.000Z"),new Date(start),
  )).toThrow("LATE_FOR_T24_SOURCE");
  expect(()=>validateEarlyDrawWindow(
    new Date("2026-11-06T13:59:59.000Z"),new Date(start),
  )).toThrow("PRESELECTION_TOO_EARLY");
  expect(()=>validateEarlyDrawWindow(new Date(now),new Date(start))).not.toThrow();
 });
});

// UV022 does not carry main's one-off late registration (see the gate file).
describe.skip("Phase6 exact incident-only late fixed pair transaction candidate",()=>{
 const digest=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
 const plan=readFileSync(new URL("../data-collection/phase5/planning/phase6-source-day-01.json",import.meta.url));
 const {publicKey,privateKey}=generateKeyPairSync("ed25519");
 const reviewerFingerprintSha256=digest(publicKey.export({type:"spki",format:"der"}) as Buffer);
 const role="phase5_early_draw_test20261123";
 const policy={schema:"v39.phase6.day1-late-registration-policy.v1",runDayIndex:1,incidentRunId:45293307564,
  originalDayPlanSha256:digest(plan),manifestSha256:pins.expectedManifestSha256,calendarSha256:pins.expectedCalendarHash,
  configSha256:pins.expectedConfigHash,frameSha256:pins.expectedFrameHash,reviewedCodeSha:"e".repeat(40),reviewerFingerprintSha256,
  allowLateFixedPairRegistration:true,allowPaidDispatch:false,allowBackdating:false,missingnessClass:"HONESTLY_UNOBSERVED_NOT_BACKFILLED",
  validFromUtc:"2026-11-24T00:00:00.000Z",validUntilUtc:"2026-11-25T02:00:00.000Z",minimumPreparationLeadMinutes:20};
 const policyBytes=Buffer.from(JSON.stringify(policy));
 const signed={policyBytes,signatureBase64:sign(null,policyBytes,privateKey).toString("base64"),
  reviewerPublicKeyPem:publicKey.export({type:"spki",format:"pem"}),pins:{...policy,policySha256:digest(policyBytes)},dayPlanBytes:plan};
 const lateFrame=[{...frame[0],icao:"OMAA",region:"MIDDLE_EAST"},{...frame[1],icao:"OMSJ"},
  {...frame[2],icao:"SPJC"},{...frame[3],icao:"KDEC"}];
 const base={lateDay1:true,frameRows:lateFrame,lateFutureDraws:[{run_day_index:2,selected_icao:"WSSS"}]};
 it("registers the exact four sites at actual DB time only, not a backdated on-time draw",async()=>{
  const m=mockDb(base);
  const result=await commitP6Day1LateFixedRegistration(m.pool,pins,signed,role);
  expect(result).toMatchObject({status:"DAY1_LATE_FIXED_DRAW_COMMITTED_NOT_SOURCE",runDayIndex:1,selectedAtUtc:"2026-11-24T04:50:00.000Z",providerCalls:0,flightLevelPreVerified:false});
  expect(m.db.draws.map(x=>x.selected_icao)).toEqual(["OMAA","OMSJ","SPJC","KDEC"]);
  expect(m.db.draws.every(x=>new Date(x.selected_at_utc).toISOString()===result.selectedAtUtc)).toBe(true);
  expect(m.db.updates).toHaveLength(4);expect(m.queries).toContain("COMMIT");
  await expect(commitP6Day1LateFixedRegistration(m.pool,pins,signed,role)).rejects.toThrow("LATE_DAY1_EXISTING_DRAW_NO_REPLAY");
  await expect(commitEarlyPhase5Draw(m.pool,pins)).rejects.toThrow("DRAW_TOO_LATE_FOR_T24_SOURCE");
 });
 it("materializes only the 128 still-prospective original templates from real late clock mock readback",async()=>{
  const m=mockDb(base);
  const result=await commitP6Day1LateFixedRegistration(m.pool,pins,signed,role);
  const slotRegions={HUB:"MIDDLE_EAST",MID_A:"MIDDLE_EAST",MID_B:"SOUTH_AMERICA",REGIONAL:"NORTH_AMERICA"};
  const pairAirportSet={HUB:{icao:"OMAA",region:"MIDDLE_EAST"},MID_A:{icao:"OMSJ",region:"MIDDLE_EAST"},MID_B:{icao:"SPJC",region:"SOUTH_AMERICA"},REGIONAL:{icao:"KDEC",region:"NORTH_AMERICA"}};
  const day={runDayIndex:1,scheduledStartUtc:new Date("2026-11-25T00:00:00.000Z"),frozenDrawSeed:"early-owner-test-seed",
   drawType:"NEW_TEMPLATE" as const,anchorIcao:"OMAA",slotRegions,pairAirportSet,calendarHash:pins.expectedCalendarHash,
   configHash:pins.expectedConfigHash,frameHash:pins.expectedFrameHash};
  const scope=verifyP6Day1LateRegistrationScope({...signed,observedDbUtc:result.selectedAtUtc,
   calendarDay:{...day,scheduledStartUtc:day.scheduledStartUtc.toISOString()},futureCommittedDraws:[{runDayIndex:2,icao:"WSSS"}],
   existingDrawRows:[],sourceAttempts:0,otherRestReservations:0,unresolvedStops:0});
  const projection=readVerifiedP6Day1Projection(scope);
  const input={schema:P5_DYNAMIC_DAY_SEGMENTED_MULTI_GRID_SCHEMA,
   reviewedRefreshTiming:projection.reviewedRefreshTiming,reviewedSegmentedSource:projection.reviewedSegmentedSource,
   reviewedCalendarSha256:day.calendarHash,reviewedConfigSha256:day.configHash,reviewedFrameSha256:day.frameHash,
   providerContractSha256:H("f"),day,committedEarlyDrawRows:m.db.draws as any,
   expectedCommittedEarlyDrawSha256:result.drawSha256,templates:projection.templates};
  const grid=materializeP6Day1LateDynamicGrid(input,scope);
  expect(grid).toMatchObject({status:"DAY1_REMAINING_SOURCE_CANDIDATES_NOT_RELEASED",
   plannedQueryDenominator:192,excludedQueryCount:64,acquisitionCount:128,candidateFidsApiUnits:256,
   authorizesPaidGet:false,actualFlightLevelPreCertified:false});
  expect(grid.acquisitions.every(q=>q.horizon!=="T-24h"&&q.plannedAirportSelectionUtc===result.selectedAtUtc)).toBe(true);
  expect(grid.remainingPreparationProjectionSha256).toBe(result.remainingPreparationProjectionSha256);
  const saved=await readCommittedP6Day1LateCandidateGrid(m.pool,{
   expectedManifestSha256:pins.expectedManifestSha256,expectedCalendarSha256:day.calendarHash,
   expectedConfigSha256:day.configHash,expectedFrameSha256:day.frameHash,
   expectedProviderContractSha256:H("f"),expectedEarlyDrawSha256:result.drawSha256,
   expectedRestrictedReaderRole:"phase5_fids_prepare_test20261123",runDayIndex:1,
   templates:projection.templates,reviewedRefreshTiming:projection.reviewedRefreshTiming,
   reviewedSegmentedSource:projection.reviewedSegmentedSource},scope);
  expect(saved).toMatchObject({status:"SAVED_DAY1_REMAINING_CANDIDATES_NOT_RELEASED",
   restrictedReaderRoleVerified:true,databaseReadOnlySnapshot:true,providerCalls:0,databaseWrites:0});
  expect(saved.selectedDayCandidateGrid.sourceCandidateDigestSha256).toBe(grid.sourceCandidateDigestSha256);
  const zones=["Asia/Dubai","Asia/Dubai","America/Lima","America/Chicago"];
  const review={manifestSha256:pins.expectedManifestSha256,calendarSha256:day.calendarHash,
   configSha256:day.configHash,frameSha256:day.frameHash,providerContractSha256:H("f"),
   reviewedReleaseSha256:H("a"),rightsReviewSha256:H("b"),
   localFrames:(["HUB","MID_A","MID_B","REGIONAL"] as const).map((slot,i)=>({
    slot,icao:pairAirportSet[slot].icao,ianaTimezone:zones[i],providerApiVersion:"v1",fidsProtocolVersion:"fids-v39"})),
   chargeDayBudgets:grid.actualChargeDayUtcCounts.map(x=>({chargeDayUtc:x.day,dailyApiCeiling:1900,
    otherCategoriesReserved:0,existingSourceReserved:0})),cycleUnitsAvailable:36740};
  const proposal=planP6Stage8FromLateCommittedDayReadback(saved,review,scope);
  expect(proposal).toMatchObject({status:"EXACT_REMAINING_DAY1_PROPOSALS_NOT_PREPARED_OR_SIGNED",
   plannedQueryDenominator:192,excludedQueryCount:64,sourceQueryCount:128,maximumCandidateGetUnits:256,
   databaseWrites:0,providerCalls:0,phase6Go:false});
  expect(proposal.sourcePartitionPins).toHaveLength(128);
  const drafts=planP6Day1LateStoredSourceDraftShards(saved,proposal,{
   expectedDayProposalSha256:proposal.dayProposalSha256,expectedCandidateGridSha256:grid.sourceCandidateDigestSha256,
   expectedManifestSha256:review.manifestSha256},scope);
  expect(drafts.queryCount).toBe(128);
  const packets=drafts.privateDraftShards.flatMap(s=>s.entries.map(e=>e.unsignedDraft.unsignedQueryEnvelope));
  expect(packets.every(p=>p.plan.day1LaterRecovery?.selectedAtUtc===result.selectedAtUtc&&p.plan.githubOnlyOwnerApproved===false)).toBe(true);
  for(const p of packets){
   const signedPlan={...p.plan,day:{...p.plan.day,scheduledStartUtc:new Date(p.plan.day.scheduledStartUtc)},
    independentlyApprovedSourceAndRetention:true as const,githubOnlyOwnerApproved:true as const};
   expect(admitP5ScopedFidsSource(signedPlan,new Date(signedPlan.acquisition.scheduledRequestUtc)).selectedIcao).toBe(signedPlan.acquisition.icao);
   expect(()=>admitP5ScopedFidsSource({...signedPlan,day1LaterRecovery:undefined},new Date(signedPlan.acquisition.scheduledRequestUtc))).toThrow("DRAW_TOO_LATE_FOR_T24_SOURCE");
   expect(()=>admitP5ScopedFidsSource({...signedPlan,acquisition:{...signedPlan.acquisition,horizon:"T-24h"}},new Date(signedPlan.acquisition.scheduledRequestUtc))).toThrow("DAY1_LATER_SOURCE_ORIGINAL_TEMPLATE_MISMATCH");
  }

  const h=(x:unknown)=>digest(Buffer.from(JSON.stringify(x)));
  const atomic:P6Day1LateAtomicReview={proposal,expectedProposalSha256:proposal.dayProposalSha256,
   expectedSourceCandidateDigestSha256:grid.sourceCandidateDigestSha256,
   expectedManifestSha256:review.manifestSha256,expectedCalendarSha256:review.calendarSha256,
   expectedConfigSha256:review.configSha256,expectedFrameSha256:review.frameSha256,
   expectedProviderContractSha256:review.providerContractSha256,expectedRightsReviewSha256:review.rightsReviewSha256,
   expectedReleaseSha256:review.reviewedReleaseSha256,expectedRestrictedWriterRole:"phase5_fids_prepare_test20261123",
   expectedChargeDayBudgetHashSha256:h(proposal.actualUtcChargeBudgets),
   reviewedCategoryBudgetSha256:H("2"),budgetReleaseMode:"COST_UPPER_BOUND",reviewed31DaySourceRequestGridSha256:null,
   reviewedCostEnvelopeSha256:H("3"),independentFreezeApproved:true,independentRightsReviewApproved:true,githubOnlyProspectiveOwnerApproved:true};
  let connects=0;
  const dbBoundary={connect:async()=>{connects++;throw Error("TEST_SQL_BOUNDARY");}} as any;
  // Positive exact packet reaches restricted SQL, ordinary and tampered paths do not.
  await expect(commitP6Day1LateStage9(dbBoundary,atomic,scope)).rejects.toThrow("TEST_SQL_BOUNDARY");
  await expect(readBackP6Day1LateStage9(dbBoundary,atomic,scope)).rejects.toThrow("TEST_SQL_BOUNDARY");
  expect(connects).toBe(2);
  await expect(commitP6Day1LateStage9(dbBoundary,atomic,{...scope})).rejects.toThrow("LATE_SCOPE_NOT_VERIFIED");
  await expect(commitStage9P5V0082AtomicSegmentedDay(dbBoundary,atomic as any)).rejects.toThrow("WRONG_DAY_PREPARATION_SCOPE");
  await expect(commitP6Day1LateStage9(dbBoundary,{...atomic,budgetReleaseMode:"EXACT_SOURCE_GRID",reviewed31DaySourceRequestGridSha256:H("4"),reviewedCostEnvelopeSha256:null},scope)).rejects.toThrow("WRONG_DAY_PREPARATION_SCOPE");
  // Rehashing the entire packet cannot authorize a changed acquisition time.
  const changed=structuredClone(proposal);
  const q=changed.queries[0];
  q.planned_dispatch_utc=new Date(Date.parse(q.planned_dispatch_utc)+1000).toISOString();
  const {query_digest:oldDigest,...without}=q;
  q.query_digest=h({schema:"v39.phase5.v0079.query-prepared-proposal.v1",...without});
  changed.sourcePartitionPins!.find(p=>p.queryDigest===oldDigest)!.queryDigest=q.query_digest;
  changed.dayProposalSha256=h({manifest:atomic.expectedManifestSha256,source:atomic.expectedSourceCandidateDigestSha256,
   proposals:changed.queries,checked:changed.actualUtcChargeBudgets,reviewedSegmentedSource:changed.reviewedSegmentedSource,sourcePartitionPins:changed.sourcePartitionPins});
  await expect(commitP6Day1LateStage9(dbBoundary,{...atomic,proposal:changed,expectedProposalSha256:changed.dayProposalSha256},scope)).rejects.toThrow("QUERY_NOT_EXACT_REMAINING_TEMPLATE");
  expect(connects).toBe(2);

  expect(proposal.queries.every(q=>q.state==="PREPARED"&&q.horizon!=="T-24h"&&q.github_run_id==="00000")).toBe(true);
  expect(()=>planP5Stage8FromCommittedDayReadback(saved as any,review)).toThrow("DRAW_TOO_LATE_FOR_T24_SOURCE");
  expect(()=>planP6Stage8FromLateCommittedDayReadback(saved,review,{...scope})).toThrow("LATE_SCOPE_NOT_VERIFIED");
  expect(()=>materializeP5DynamicDaySourceGrid(input)).toThrow("DRAW_TOO_LATE_FOR_T24_SOURCE");
  expect(()=>materializeP6Day1LateDynamicGrid(input,{...scope})).toThrow("LATE_SCOPE_NOT_VERIFIED");
  expect(()=>materializeP6Day1LateDynamicGrid({...input,templates:input.templates.slice(1)},scope)).toThrow("LATE_PROJECTION_DRIFT");
 });
 it("rolls back on wrong actor, prior paid history, future site collision and expiry before commit",async()=>{
  for(const opts of [{lateRoleWrong:true},{lateHistory:{source:1,rest:0,stops:0}},
   {lateFutureDraws:[{run_day_index:2,selected_icao:"OMAA"}]},{lateCommitClock:"2026-11-25T01:45:00.000Z"},{failAfterInsert:true}]){
   const m=mockDb({...base,...opts});
   await expect(commitP6Day1LateFixedRegistration(m.pool,pins,signed,role)).rejects.toThrow();
   expect(m.db.draws).toHaveLength(0);expect(m.db.updates).toHaveLength(0);expect(m.queries).toContain("ROLLBACK");
  }
 });
});
