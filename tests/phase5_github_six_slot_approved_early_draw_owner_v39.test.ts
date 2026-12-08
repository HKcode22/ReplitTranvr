import {describe,it,expect,vi} from "vitest";
import * as writer from "../server/lib/disruption/phase5EarlyAdaptiveDrawOwner_v39";
import type {Pool} from "pg";
import {inspectP5EarlyDrawAdmission,planP5EarlyDrawWorkflow,P5_EARLY_DRAW_GATE_READONLY_CONFIRM,P5_EARLY_DRAW_CYCLE_CONFIRM} from "../server/lib/disruption/phase5GithubEarlyDrawAdmission_v39.mjs";
import {
 selectP5GitHubNextEarlyDraw,type P5SchedulerDayRow
} from "../server/lib/disruption/phase5GithubClockEarlyDrawSelector_v39";
import {
 parseP5GitHubApprovedEarlyDrawContext,parseP5EarlyDrawReadonlyContext,P5_EARLY_DRAW_READONLY_CONFIRM,P5_EARLY_DRAW_PAUSED_CONFIRM,
 runP5GitHubAutonomousEarlyDraw,readP5EarlyDrawSelection
} from "../scripts/v39_phase5_github_six_slot_early_draw_owner_v39";

const h=(c:string)=>c.repeat(64);
const FIRST=Date.parse("2027-01-20T08:00:00.000Z");
const NOW=new Date(FIRST-48*3600000).toISOString();
const dates=(first=FIRST):P5SchedulerDayRow[]=>
 Array.from({length:31},(_,i)=>{
  const s=new Date(first+i*48*3600000).toISOString();
  return {
   run_day_index:i+1,scheduled_start_utc:s,
   calendar_hash:h("a"),config_hash:h("b"),frame_hash:h("c"),
   date_utc:s.slice(0,10),draw_count:0
  };
 });
const args=(dbClockUtc=NOW,rows=dates())=>({
 dbClockUtc,expectedCalendarSha256:h("a"),
 expectedConfigSha256:h("b"),expectedFrameSha256:h("c"),rows
});
const env=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/main",GITHUB_SHA:"e".repeat(40),
 GITHUB_RUN_ATTEMPT:"1",GITHUB_EVENT_NAME:"schedule",V39_P5_APPROVED_CODE_SHA:"e".repeat(40),
 ADB_AUTO_COLLECT:"0",AERODATABOX_API_KEY:"",
 V39_P5_EARLY_DRAW_OWNER_APPROVED:"1",
 V39_PHASE5_FREEZE_SIGNED:"1",
 V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 V39_PHASE6_PROCESS_ARMED:"1",
 V39_P5_MANIFEST_SHA256:h("d"),V39_P5_CALENDAR_HASH:h("a"),
 V39_P5_CONFIG_HASH:h("b"),V39_P5_FRAME_HASH:h("c"),
 V39_P5_EARLY_DRAW_EFFECTIVE_ROLE:"phase5_fids_early_draw_ci",
 V39_P5_EARLY_DRAW_DATABASE_URL:
  "postgresql://phase5_fids_early_draw_ci:dummy@ep-ci.neon.tech:5432/neondb?sslmode=require"
});
const paused=()=>({...env(),GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",
 GITHUB_TRIGGERING_ACTOR:"HKcode22",P5_EARLY_DRAW_MANUAL_CONFIRM:P5_EARLY_DRAW_PAUSED_CONFIRM,
 V39_P5_APPROVED_CODE_SHA:"9c9cddb1aaeb04934d94af2937ee158e6d991f6c",
 P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"e".repeat(40),P5_EARLY_DRAW_REVIEWED_MAIN:"e".repeat(40),
 P5_EARLY_DRAW_REQUESTED_DAY:"1",V39_PHASE6_PROCESS_ARMED:"0",
 P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",
 P6_PRIVATE_POST_PARENT_ENABLED:"false",P5_AUTO_SOURCE_DISPATCH_ENABLED:"false",P5_POST_AUTO_DISPATCH_ENABLED:"false"});
const autoPaused=()=>({...paused(),GITHUB_EVENT_NAME:"schedule",P5_EARLY_DRAW_MANUAL_CONFIRM:"",
 P5_EARLY_DRAW_REVIEWED_MAIN:"",P5_EARLY_DRAW_REQUESTED_DAY:"",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true"});
describe("one real-time GitHub clock owner reuses existing early selector",()=>{
 it("S025/S026 ordinary signed nonpaid draw uses the existing schedule switch without paid arm",()=>{
  const a=autoPaused(),wake={...a,GITHUB_EVENT_NAME:"workflow_dispatch",P5_EARLY_DRAW_MANUAL_CONFIRM:P5_EARLY_DRAW_CYCLE_CONFIRM};
  for(const e of [a,wake]){
   expect(planP5EarlyDrawWorkflow(e)).toMatchObject({active:true,exitCode:0,reasons:[]});
   expect(parseP5GitHubApprovedEarlyDrawContext(e)).toMatchObject({requestedPausedDay:null,drawAuthority:"APPROVED_NONPAID_SCHEDULE_DRAW_ONLY"});
   for(const bad of [
    {P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false"},{P6_NONPAID_SOURCE_SCHEDULE_ENABLED:""},
    {V39_PHASE6_PROCESS_ARMED:""},
    {P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"},{P6_PRIVATE_POST_PARENT_ENABLED:"true"},
    {P5_AUTO_SOURCE_DISPATCH_ENABLED:"true"},{P5_POST_AUTO_DISPATCH_ENABLED:"true"},
    {P5_EARLY_DRAW_REQUESTED_DAY:"2"},{P5_EARLY_DRAW_REVIEWED_MAIN:"e".repeat(40)},
    {P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"f".repeat(40)},{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:""},
    {V39_PHASE5_FREEZE_SIGNED:"0"},{V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},
    {V39_P5_EARLY_DRAW_OWNER_APPROVED:"0"},{V39_P5_EARLY_DRAW_DATABASE_URL:""},
    {GITHUB_RUN_ATTEMPT:"2"},{GITHUB_REF:"refs/heads/other"},
    {AERODATABOX_API_KEY:"forbidden"},{RAPIDAPI_KEY:"forbidden"},{DATABASE_URL:"forbidden"}
   ]){
    expect(planP5EarlyDrawWorkflow({...e,...bad}).active).toBe(false);
    expect(()=>parseP5GitHubApprovedEarlyDrawContext({...e,...bad})).toThrow();
   }
  }
  for(const bad of [{GITHUB_ACTOR:"other"},{GITHUB_TRIGGERING_ACTOR:"other"},
   {P5_EARLY_DRAW_MANUAL_CONFIRM:"ONE_FUTURE_EARLY_DRAW_AFTER_SEPARATE_PHASE6_GO"}]){
   expect(planP5EarlyDrawWorkflow({...wake,...bad}).active).toBe(false);
  }
  const armedWake={...wake,V39_PHASE6_PROCESS_ARMED:"1"};
  expect(parseP5GitHubApprovedEarlyDrawContext(armedWake)).toMatchObject({drawAuthority:"EXISTING_ARMED_DRAW"});
  for(const bad of [{P5_EARLY_DRAW_REQUESTED_DAY:"2"},{P5_EARLY_DRAW_REVIEWED_MAIN:"e".repeat(40)},
   {P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:""},{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"f".repeat(40)}]){
   expect(planP5EarlyDrawWorkflow({...armedWake,...bad}).active).toBe(false);
  }
 });
 it("S026 automatic paused draw selects the same original next day once; committed or revoked state never writes",async()=>{
  for(const scenario of ["due","committed","revoked"]){
   const rows=dates(),calls:string[]=[];
   if(scenario==="committed")rows[0].draw_count=4;
   const fake={
    connect:async()=>({query:async(sql:string)=>{
     calls.push(sql);
     if(sql.includes("current_database()"))return {rows:[{db:"neondb",role:"phase5_fids_early_draw_ci",login:"phase5_fids_early_draw_ci",
       version:160016,restricted_login:true,auth_update:false,source_insert:false,pre_insert:false,draw_immutable:true,
       ro:"on",replica:false,now:new Date(NOW)}]};
     if(sql.includes("FROM clean.adb_phase6_authorization"))return {rowCount:1,rows:[{manifest_sha256:h("d"),calendar_hash:h("a"),config_hash:h("b"),enabled:true,revoked_at_utc:scenario==="revoked"?NOW:null}]};
     if(sql.includes("FROM clean.adb_phase6_calendar_day"))return {rowCount:31,rows};
     return {rowCount:0,rows:[]};
    },release:()=>{}}),end:async()=>{}
   } as unknown as Pool;
   const write=vi.spyOn(writer,"commitEarlyPhase5Draw").mockResolvedValue({status:"EARLY_DRAW_COMMITTED",
    runDayIndex:1,selectedAtUtc:NOW,selectedAirportCount:4,drawSha256:h("f"),frozenCalendarHash:h("a"),
    flightLevelPreVerified:false,flightAlertSubscriptionsCreated:0,providerCalls:0});
   try{
    if(scenario==="revoked")await expect(runP5GitHubAutonomousEarlyDraw(autoPaused(),()=>fake)).rejects.toThrow("SEPARATE_PHASE6_DB_AUTHORIZATION_DISABLED_OR_DRIFTED");
    else{
     const result=await runP5GitHubAutonomousEarlyDraw(autoPaused(),()=>fake);
     if(scenario==="due")expect(result).toMatchObject({drawAuthority:"APPROVED_NONPAID_SCHEDULE_DRAW_ONLY",runDayIndex:1,selectedAirportCount:4,phase6PaidGoGrantedByThisJob:false});
     else expect(result).toMatchObject({status:"NO_DUE_FUTURE_DRAW_AT_DB_CLOCK",phase6PaidGoGrantedByThisJob:false});
    }
    if(scenario==="due")expect(write).toHaveBeenCalledExactlyOnceWith(fake,{runDayIndex:1,expectedManifestSha256:h("d"),expectedCalendarHash:h("a"),expectedConfigHash:h("b"),expectedFrameHash:h("c"),phase5FreezeApproved:true,githubOnlyApproved:true});
    else expect(write).not.toHaveBeenCalled();
    expect(calls.at(-1)).toBe("ROLLBACK");
   }finally{write.mockRestore();}
  }
 });
 it("S026 shared workflow/runner gate exposes fixed refusal categories and never activates read-only inspection",()=>{
  const p=paused(),verify={...p,P5_EARLY_DRAW_MANUAL_CONFIRM:P5_EARLY_DRAW_GATE_READONLY_CONFIRM};
  expect(planP5EarlyDrawWorkflow(p)).toMatchObject({active:true,exitCode:0,reasons:[]});
  expect(planP5EarlyDrawWorkflow(verify)).toEqual({active:false,exitCode:0,status:"PAUSED_DRAW_ADMISSION_READY_NO_WRITES",reasons:[]});
  const cases=[
   [{V39_P5_EARLY_DRAW_OWNER_APPROVED:"0"},"DEDICATED_DRAW_APPROVAL_REQUIRED"],
   [{V39_PHASE5_FREEZE_SIGNED:"0"},"SIGNED_FREEZE_REQUIRED"],
   [{V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},"SOURCE_RIGHTS_APPROVAL_REQUIRED"],
   [{V39_PHASE6_PROCESS_ARMED:""},"PAID_ARM_NOT_CONFIRMED_OFF"],
   [{V39_P5_APPROVED_CODE_SHA:"f".repeat(40)},"REVIEWED_EXECUTABLE_MISMATCH"],
   [{P6_PRIVATE_POST_PARENT_ENABLED:"true"},"BROAD_ROUTES_NOT_PAUSED"],
   [{V39_P5_MANIFEST_SHA256:"private-invalid-pin"},"FROZEN_STUDY_PINS_REQUIRED"],
   [{V39_P5_EARLY_DRAW_DATABASE_URL:""},"RESTRICTED_DRAW_LOGIN_REQUIRED"]
  ] as const;
  for(const [bad,reason] of cases){
   const r=planP5EarlyDrawWorkflow({...p,...bad});
   expect(r).toMatchObject({active:false,exitCode:2,status:"HOLD_EXACT_OWNER_PAUSED_DRAW_SCOPE_NO_WRITES"});
   expect(r.reasons).toContain(reason);
   const v=planP5EarlyDrawWorkflow({...verify,...bad});
   expect(v).toMatchObject({active:false,exitCode:0,status:"PAUSED_DRAW_ADMISSION_BLOCKED_NO_WRITES"});
   expect(v.reasons).toContain(reason);
   expect(inspectP5EarlyDrawAdmission({...p,...bad}).admitted).toBe(false);
   expect(()=>parseP5GitHubApprovedEarlyDrawContext({...p,...bad})).toThrow();
   expect(JSON.stringify(v)).not.toContain("private-invalid-pin");
  }
  expect(()=>parseP5GitHubApprovedEarlyDrawContext(verify)).toThrow();
  expect(planP5EarlyDrawWorkflow({...verify,GITHUB_ACTOR:"other"})).toMatchObject({active:false,exitCode:2,reasons:["EXACT_OWNER_MANUAL_SCOPE_REQUIRED"]});
  expect(planP5EarlyDrawWorkflow({...p,GITHUB_EVENT_NAME:"schedule"}).active).toBe(false);
  expect(planP5EarlyDrawWorkflow({...env(),V39_PHASE6_PROCESS_ARMED:"0"})).toMatchObject({active:false,exitCode:0,reasons:[]});
  expect(planP5EarlyDrawWorkflow(env()).active).toBe(true);
 });
 it("S026/C009 admits exact owner manual nonpaid draw only with original signed scope and all paid routes paused",()=>{
  const p=paused();
  expect(parseP5GitHubApprovedEarlyDrawContext(p)).toMatchObject({requestedPausedDay:1,manifest:h("d")});
  for(const e of [p,autoPaused(),{...autoPaused(),GITHUB_EVENT_NAME:"workflow_dispatch",P5_EARLY_DRAW_MANUAL_CONFIRM:P5_EARLY_DRAW_CYCLE_CONFIRM}]){
   expect(Object.hasOwn(e,"V39_PHASE6_OWNER_APPROVED")).toBe(false);
   for(const v of ["0","1","","retired"]){
    const legacy={...e,V39_PHASE6_OWNER_APPROVED:v};
    expect(planP5EarlyDrawWorkflow(legacy).active).toBe(true);
    expect(planP5EarlyDrawWorkflow({...legacy,P6_PRIVATE_POST_PARENT_ENABLED:"true"}).active).toBe(false);
    expect(planP5EarlyDrawWorkflow({...legacy,RAPIDAPI_KEY:"forbidden"}).active).toBe(false);
    expect(planP5EarlyDrawWorkflow({...legacy,V39_P5_EARLY_DRAW_OWNER_APPROVED:"0"}).active).toBe(false);
   }
  }
  for(const bad of [
   {GITHUB_EVENT_NAME:"schedule"},{GITHUB_ACTOR:"other"},{GITHUB_TRIGGERING_ACTOR:"other"},
   {P5_EARLY_DRAW_REVIEWED_MAIN:"f".repeat(40)},{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"f".repeat(40)},
   {P5_EARLY_DRAW_REQUESTED_DAY:"0"},{P5_EARLY_DRAW_REQUESTED_DAY:"01"},{P5_EARLY_DRAW_REQUESTED_DAY:"32"},
   {V39_PHASE6_PROCESS_ARMED:"1"},
   {P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true"},{P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"},
   {P6_PRIVATE_POST_PARENT_ENABLED:"true"},{P5_AUTO_SOURCE_DISPATCH_ENABLED:"true"},{P5_POST_AUTO_DISPATCH_ENABLED:"true"},
   {V39_PHASE5_FREEZE_SIGNED:"0"},{V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},{V39_P5_EARLY_DRAW_OWNER_APPROVED:"0"},
   {GITHUB_RUN_ATTEMPT:"2"},{AERODATABOX_API_KEY:"forbidden"},{AERODATABOX_WEBHOOK_SECRET:"forbidden"},
   {DATABASE_URL:"forbidden"},{V39_DATABASE_RUNTIME_URL:"forbidden"},{P5_EARLY_DRAW_MANUAL_CONFIRM:"wrong"}
  ])expect(()=>parseP5GitHubApprovedEarlyDrawContext({...p,...bad})).toThrow();
  expect(()=>parseP5EarlyDrawReadonlyContext(p)).toThrow();
 });
 it("S026/C009 exact eligible paused draw invokes the unchanged writer once, with original signed pins",async()=>{
  const calls:string[]=[];const rows=dates();let ended=0;
  const fake={
   connect:async()=>({query:async(sql:string)=>{
    calls.push(sql);
    if(sql.includes("current_database()"))return {rows:[{db:"neondb",role:"phase5_fids_early_draw_ci",login:"phase5_fids_early_draw_ci",
      version:160016,restricted_login:true,auth_update:false,source_insert:false,pre_insert:false,draw_immutable:true,
      ro:"on",replica:false,now:new Date(NOW)}]};
    if(sql.includes("FROM clean.adb_phase6_authorization"))return {rowCount:1,rows:[{manifest_sha256:h("d"),calendar_hash:h("a"),config_hash:h("b"),enabled:true,revoked_at_utc:null}]};
    if(sql.includes("FROM clean.adb_phase6_calendar_day"))return {rowCount:31,rows};
    return {rowCount:0,rows:[]};
   },release:()=>{}}),
   end:async()=>{ended++;}
  } as unknown as Pool;
  const write=vi.spyOn(writer,"commitEarlyPhase5Draw").mockResolvedValue({status:"EARLY_DRAW_COMMITTED",
   runDayIndex:1,selectedAtUtc:NOW,selectedAirportCount:4,drawSha256:h("f"),frozenCalendarHash:h("a"),
   flightLevelPreVerified:false,flightAlertSubscriptionsCreated:0,providerCalls:0});
  try{
   const r=await runP5GitHubAutonomousEarlyDraw(paused(),()=>fake);
   expect(write).toHaveBeenCalledExactlyOnceWith(fake,{runDayIndex:1,expectedManifestSha256:h("d"),
     expectedCalendarHash:h("a"),expectedConfigHash:h("b"),expectedFrameHash:h("c"),
     phase5FreezeApproved:true,githubOnlyApproved:true});
   expect(r).toMatchObject({drawAuthority:"OWNER_EXACT_PAUSED_DRAW_ONLY",drawWriteOutcome:"EARLY_DRAW_COMMITTED",
    runDayIndex:1,selectedAirportCount:4,providerFidsGets:0,providerAlertCreates:0,flightPreRowsCreated:0,
    phase6PaidGoGrantedByThisJob:false});
   expect(calls.at(-1)).toBe("ROLLBACK");expect(ended).toBe(1);
  }finally{write.mockRestore();}
 });
 it("S037/C009 snapshot ACK loss cannot reach the existing draw writer",async()=>{
  for(const fault of ["BEGIN","ROLLBACK"]){
   const calls:string[]=[];const releases:boolean[]=[];let ended=0;
   const fake={
    connect:async()=>({query:async(sql:string)=>{
     calls.push(sql);
     if(sql.startsWith(fault))throw Error("SIMULATED_SNAPSHOT_ACK_LOST");
     if(sql.includes("current_database()"))return {rows:[{db:"neondb",role:"phase5_fids_early_draw_ci",login:"phase5_fids_early_draw_ci",
       version:160016,restricted_login:true,auth_update:false,source_insert:false,pre_insert:false,draw_immutable:true,
       ro:"on",replica:false,now:new Date(NOW)}]};
     if(sql.includes("FROM clean.adb_phase6_authorization"))return {rowCount:1,rows:[{manifest_sha256:h("d"),calendar_hash:h("a"),config_hash:h("b"),enabled:true,revoked_at_utc:null}]};
     if(sql.includes("FROM clean.adb_phase6_calendar_day"))return {rowCount:31,rows:dates()};
     return {rowCount:0,rows:[]};
    },release:(destroy=false)=>{releases.push(destroy);}}),
    end:async()=>{ended++;}
   } as unknown as Pool;
   const write=vi.spyOn(writer,"commitEarlyPhase5Draw");
   try{
    await expect(runP5GitHubAutonomousEarlyDraw(paused(),()=>fake)).rejects.toThrow("SIMULATED_SNAPSHOT_ACK_LOST");
    expect(write).not.toHaveBeenCalled();expect(calls.filter(q=>q==="ROLLBACK")).toHaveLength(1);
    expect(releases).toEqual([fault==="ROLLBACK"]);expect(ended).toBe(1);
   }finally{write.mockRestore();}
  }
 });
 it("S026/C009 refuses a different or unavailable day before opening the existing write transaction",async()=>{
  for(const scenario of ["different","not_due","revoked","already_drawn"]){
   const calls:string[]=[];let connections=0,ended=0;
   const rows=dates();if(scenario==="already_drawn")rows[0].draw_count=4;
   const fake={
    connect:async()=>{connections++;return {query:async(sql:string)=>{
     calls.push(sql);
     if(sql.includes("current_database()"))return {rows:[{db:"neondb",role:"phase5_fids_early_draw_ci",login:"phase5_fids_early_draw_ci",
      version:160016,restricted_login:true,auth_update:false,source_insert:false,pre_insert:false,draw_immutable:true,
      ro:"on",replica:false,now:new Date(scenario==="not_due"?FIRST-80*3600000:FIRST-48*3600000)}]};
     if(sql.includes("FROM clean.adb_phase6_authorization"))return {rowCount:1,rows:[{manifest_sha256:h("d"),calendar_hash:h("a"),config_hash:h("b"),enabled:true,revoked_at_utc:scenario==="revoked"?NOW:null}]};
     if(sql.includes("FROM clean.adb_phase6_calendar_day"))return {rowCount:31,rows};
     return {rowCount:0,rows:[]};
    },release:()=>{}};},
    end:async()=>{ended++;}
   } as unknown as Pool;
   await expect(runP5GitHubAutonomousEarlyDraw({...paused(),P5_EARLY_DRAW_REQUESTED_DAY:scenario==="different"?"2":"1"},()=>fake))
    .rejects.toThrow(scenario==="revoked"?"SEPARATE_PHASE6_DB_AUTHORIZATION_DISABLED_OR_DRIFTED":"REQUESTED_PAUSED_DRAW_NOT_EXACT_NEXT_DUE_DAY");
   expect(connections).toBe(1);expect(ended).toBe(1);
   expect(calls).toContain("ROLLBACK");
   expect(calls.some(s=>/^\s*(?:INSERT|UPDATE|DELETE|COMMIT|BEGIN ISOLATION LEVEL SERIALIZABLE)\b/i.test(s))).toBe(false);
  }
 });
 it("admits only exact explicit read-only credential inspection and never the drawing branch",()=>{
  const v={...env(),GITHUB_EVENT_NAME:"workflow_dispatch",P5_EARLY_DRAW_MANUAL_CONFIRM:P5_EARLY_DRAW_READONLY_CONFIRM,
   P5_EARLY_DRAW_READONLY_MAIN:"e".repeat(40),V39_PHASE6_OWNER_APPROVED:"0",V39_PHASE6_PROCESS_ARMED:"0"};
  expect(parseP5EarlyDrawReadonlyContext(v)).toMatchObject({expectedRole:"phase5_fids_early_draw_ci",manifest:h("d"),calendar:h("a"),config:h("b"),frame:h("c")});
  expect(()=>parseP5GitHubApprovedEarlyDrawContext(v)).toThrow();
  for(const bad of [{V39_PHASE6_PROCESS_ARMED:"1"},{P5_EARLY_DRAW_READONLY_MAIN:"f".repeat(40)},
   {GITHUB_EVENT_NAME:"schedule"},{DATABASE_URL:"forbidden"},{GITHUB_RUN_ATTEMPT:"2"},{V39_P5_CALENDAR_HASH:""},{V39_P5_MANIFEST_SHA256:"wrong"},
   {P5_EARLY_DRAW_MANUAL_CONFIRM:"ONE_FUTURE_EARLY_DRAW_AFTER_SEPARATE_PHASE6_GO"}])
   expect(()=>parseP5EarlyDrawReadonlyContext({...v,...bad})).toThrow();
 });
 it("selects day1 48h early without fabricating airport identities or provider calls",()=>{
  const out=selectP5GitHubNextEarlyDraw(args());
  expect(out).toMatchObject({
   status:"ONE_DUE_REVIEWED_DAY",runDayIndex:1,
   priorCommittedDays:0,providerCalls:0,databaseWrites:0
  });
  expect("selectedAirports" in out).toBe(false);
 });
 it("finds next after a safely committed earlier four-slot day",()=>{
  const rows=dates();rows[0].draw_count=4;
  const out=selectP5GitHubNextEarlyDraw(args(
   new Date(FIRST-48*3600000).toISOString(),rows
  ));
  // Day2 is still more than 72h away at this instant.
  expect(out.status).toBe("NOT_DUE_OR_ALREADY_SELECTED");
  if(out.status==="NOT_DUE_OR_ALREADY_SELECTED"){
   expect(out.selectedDays).toBe(1);
   expect(out.nextDueRunDayIndex).toBe(2);
  }
  const due=selectP5GitHubNextEarlyDraw(args(
   new Date(FIRST).toISOString(),rows
  ));
  expect(due).toMatchObject({status:"ONE_DUE_REVIEWED_DAY",runDayIndex:2});
 });
 it("refuses missing earlier draw rather than skip to a later day",()=>{
  const rows=dates();
  expect(()=>selectP5GitHubNextEarlyDraw(args(
   new Date(FIRST+25*3600000).toISOString(),rows
  ))).toThrow("EARLIER_UNSELECTED_DAY_MISSED_NON_BACKFILLABLE_CUTOFF");
 });
 it("discloses missed days locally only under reviewed candidate policy, never backfills or skips partial rows",()=>{
  const rows=dates(),clock=new Date(FIRST+25*3600000).toISOString();
  // Day2 in this fixture starts 48h after day1; at +25h it too is
  // too late for the strict >24h45m window. Day3 is still future.
  const result=selectP5GitHubNextEarlyDraw({...args(clock,rows),allowLocalMissedDay:true});
  expect(result).toMatchObject({status:"ONE_DUE_REVIEWED_DAY",runDayIndex:3,priorCommittedDays:0,missedRunDayIndices:[1,2]});
  const all=selectP5GitHubNextEarlyDraw({...args(new Date(FIRST+100*86400000).toISOString(),rows),allowLocalMissedDay:true});
  expect(all).toMatchObject({status:"NOT_DUE_OR_ALREADY_SELECTED",selectedDays:0,missedRunDayIndices:Array.from({length:31},(_,i)=>i+1)});
  rows[0].draw_count=2;
  expect(()=>selectP5GitHubNextEarlyDraw({...args(clock,rows),allowLocalMissedDay:true})).toThrow("CALENDAR_OR_FOUR_SLOT_DRAW_DRIFT");
 });
 it("enforces strict 24h45 and inclusive 72h selection clock",()=>{
  expect(selectP5GitHubNextEarlyDraw(args(
   new Date(FIRST-72*3600000).toISOString()
  ))).toMatchObject({status:"ONE_DUE_REVIEWED_DAY",runDayIndex:1});
  expect(()=>selectP5GitHubNextEarlyDraw(args(
   new Date(FIRST-(24*3600000+45*60000)).toISOString()
  ))).toThrow("EARLIER_UNSELECTED_DAY_MISSED_NON_BACKFILLABLE_CUTOFF");
  expect(selectP5GitHubNextEarlyDraw(args(
   new Date(FIRST-72*3600000-1).toISOString()
  )).status).toBe("NOT_DUE_OR_ALREADY_SELECTED");
 });
 it("refuses partial/duplicate four-slot draws, calendar SHA drift and 30 rows",()=>{
  const partial=dates();partial[0].draw_count=2;
  expect(()=>selectP5GitHubNextEarlyDraw(args(NOW,partial)))
   .toThrow("CALENDAR_OR_FOUR_SLOT_DRAW_DRIFT");
  const dupe=dates();dupe[1].run_day_index=1;
  expect(()=>selectP5GitHubNextEarlyDraw(args(NOW,dupe)))
   .toThrow("CALENDAR_OR_FOUR_SLOT_DRAW_DRIFT");
  const wrong=dates();wrong[16].frame_hash=h("e");
  expect(()=>selectP5GitHubNextEarlyDraw(args(NOW,wrong)))
   .toThrow("CALENDAR_OR_FOUR_SLOT_DRAW_DRIFT");
  expect(()=>selectP5GitHubNextEarlyDraw(args(NOW,dates().slice(1))))
   .toThrow("MISSING_FROZEN_31_PARENT_DAY_CALENDAR");
 });
 it("refuses the wrong GitHub event, second attempt, provider key or unsigned GO",()=>{
  const v=env();
  expect(parseP5GitHubApprovedEarlyDrawContext(v).calendar).toBe(h("a"));
  for(const bad of [
   {GITHUB_EVENT_NAME:"pull_request"},
   {GITHUB_RUN_ATTEMPT:"2"},
   {V39_P5_APPROVED_CODE_SHA:"f".repeat(40)},
   {DATABASE_URL:"forbidden"},
   {RAPIDAPI_KEY:"forbidden"},
   {GITHUB_REF:"refs/heads/other"},
   {AERODATABOX_API_KEY:"secret"},
   {V39_PHASE5_FREEZE_SIGNED:"0"},
   {V39_PHASE6_PROCESS_ARMED:"0"},
   {V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"}
  ])expect(()=>parseP5GitHubApprovedEarlyDrawContext({...v,...bad}))
   .toThrow("NO_MAIN_ONLY_SIGNED_PHASE6_AUTH");
  expect(()=>parseP5GitHubApprovedEarlyDrawContext({
   ...v,GITHUB_EVENT_NAME:"workflow_dispatch"
  })).toThrow("NO_MAIN_ONLY_SIGNED_PHASE6_AUTH");
  for(const url of ["postgresql://owner:ci@ep-ci.neon.tech/neondb?sslmode=require","postgresql://phase5_fids_early_draw_ci:ci@localhost/neondb?sslmode=require","postgresql://phase5_fids_early_draw_ci:ci@ep-ci.neon.tech/neondb?sslmode=disable"])
   expect(()=>parseP5GitHubApprovedEarlyDrawContext({...v,V39_P5_EARLY_DRAW_DATABASE_URL:url})).toThrow("UNREVIEWED_EARLY_DRAW_DATABASE_ROLE_OR_URL");
  expect(parseP5GitHubApprovedEarlyDrawContext({
   ...v,GITHUB_EVENT_NAME:"workflow_dispatch",
   P5_EARLY_DRAW_MANUAL_CONFIRM:"ONE_FUTURE_EARLY_DRAW_AFTER_SEPARATE_PHASE6_GO"
  }).manifest).toBe(h("d"));
 });
 it("S025/S026 read-only prelaunch uses the same real calendar selector without arming or drawing",async()=>{
  const rows=dates(),calls:string[]=[];
  const pins={manifest:h("d"),calendar:h("a"),config:h("b"),frame:h("c")};
  let auth={manifest_sha256:h("d"),calendar_hash:h("a"),config_hash:h("b"),enabled:true,revoked_at_utc:null as string|null};
  const client={query:async(sql:string)=>{
   calls.push(sql);
   if(sql.includes("FROM clean.adb_phase6_authorization"))return {rowCount:1,rows:[auth]};
   if(sql.includes("FROM clean.adb_phase6_calendar_day"))return {rowCount:rows.length,rows};
   throw Error("unexpected read-only query");
  }} as unknown as Pick<import("pg").PoolClient,"query">;
  const run=()=>readP5EarlyDrawSelection(client,pins,NOW,true);
  const out=await run();
  expect(out).toMatchObject({observedDbClockUtc:NOW,
   selection:{status:"ONE_DUE_REVIEWED_DAY",runDayIndex:1,providerCalls:0,databaseWrites:0},
   actualDrawCommittedByReadback:false,phase6PaidGo:false});
  expect(out.drawDays).toHaveLength(31);
  expect(out.drawDays[0]).toEqual({runDayIndex:1,scheduledStartUtc:new Date(FIRST).toISOString(),drawCount:0});
  expect(calls).toHaveLength(2);
  rows[0].draw_count=4;
  expect((await run()).selection).toMatchObject({status:"NOT_DUE_OR_ALREADY_SELECTED",selectedDays:1,nextDueRunDayIndex:2});
  rows[0].draw_count=2;
  await expect(run()).rejects.toThrow("CALENDAR_OR_FOUR_SLOT_DRAW_DRIFT");
  rows[0].draw_count=0;
  auth={...auth,enabled:false};
  expect(await run()).toMatchObject({authorizationActive:false,selection:null,
   calendarCandidate:{status:"ONE_DUE_REVIEWED_DAY",runDayIndex:1},phase6PaidGo:false});
  await expect(readP5EarlyDrawSelection(client,pins,NOW)).rejects.toThrow("SEPARATE_PHASE6_DB_AUTHORIZATION_DISABLED_OR_DRIFTED");
  auth={...auth,enabled:true,revoked_at_utc:NOW};
  expect(await run()).toMatchObject({authorizationActive:false,selection:null,phase6PaidGo:false});
  await expect(readP5EarlyDrawSelection(client,pins,NOW)).rejects.toThrow("SEPARATE_PHASE6_DB_AUTHORIZATION_DISABLED_OR_DRIFTED");
  auth={...auth,enabled:true,revoked_at_utc:null,calendar_hash:h("e")};
  await expect(run()).rejects.toThrow("SEPARATE_PHASE6_DB_AUTHORIZATION_DISABLED_OR_DRIFTED");
  expect(calls.every(sql=>/^SELECT\b/.test(sql))).toBe(true);
  expect(JSON.stringify(out)).not.toContain("selected_icao");
 });
 it("uses only READ ONLY database snapshots for not-yet-due checks",async()=>{
  const calls:string[]=[];
  let released=0,ended=0;
  const fake={
   connect:async()=>({
    query:async(sql:string)=>{
     calls.push(sql);
     if(sql.includes("current_database()"))return {rows:[{
      db:"neondb",role:"phase5_fids_early_draw_ci",
      login:"phase5_fids_early_draw_ci",version:160016,restricted_login:true,auth_update:false,source_insert:false,pre_insert:false,draw_immutable:true,
      ro:"on",replica:false,now:new Date(FIRST-80*3600000)
     }]};
     if(sql.includes("FROM clean.adb_phase6_authorization"))return{
      rowCount:1,rows:[{
       manifest_sha256:h("d"),calendar_hash:h("a"),
       config_hash:h("b"),enabled:true,revoked_at_utc:null
      }]};
     if(sql.includes("FROM clean.adb_phase6_calendar_day"))return{
      rowCount:31,rows:dates()
     };
     return {rowCount:0,rows:[]};
    },
    release:()=>{released++;}
   }),
   end:async()=>{ended++;}
  } as unknown as Pool;
  const res=await runP5GitHubAutonomousEarlyDraw(
   env(),()=>fake
  );
  expect(res.status).toBe("NO_DUE_FUTURE_DRAW_AT_DB_CLOCK");
  expect(res.providerCalls).toBe(0);
  expect(calls[0]).toBe("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  expect(calls.includes("ROLLBACK")).toBe(true);
  expect(calls.some(x=>/^\s*(?:INSERT\s+INTO|UPDATE\s+|DELETE\s+FROM|COMMIT\b)/i.test(x))).toBe(false);
  expect(released).toBe(1);
  expect(ended).toBe(1);
 });
});
