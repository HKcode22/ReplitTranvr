import {createHash,generateKeyPairSync} from "node:crypto";
import {readFileSync} from "node:fs";
import {P6_PHASE5B_REVIEWED_POLICY_ANCHOR} from "../server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs";
import {describe,it,expect,vi} from "vitest";
import {requireP5CdGithubCurrentPrivatePreScope,requireP5CdGithubPreRelease} from "../server/lib/disruption/phase5CdGithubPreReleaseGate_v39";
import {runP5CdGithubPreTick,type P5CdVerifiedTaskPacket} from "../server/lib/disruption/phase5CdGithubBoundedPreTick_v39";
import * as stage14 from "../server/lib/disruption/phase5V0079SingleBoundFlightPreWriter_v39";
import {assertP6CurrentPrivatePreMode,withP6AuthenticatedCurrentPrivateRoster,readP6UnchangedCurrentPreRoster,withP6CurrentPreDedicatedReader} from "../server/lib/disruption/phase6CurrentPrivatePreScope_v39.mjs";
import {loadP6LaterCalendarWindows,loadP6CurrentPreCalendarWindows,P6_CURRENT_PRE_DISPATCH_CONFIRM}
 from "../server/lib/disruption/phase6LaterCalendarDueDays_v39.mjs";
const mock=vi.hoisted(()=>({read:vi.fn(),planned:vi.fn()}));
vi.mock("../server/lib/disruption/phase6PrivateLaterQueueRosterReadOnce_v39.mjs",()=>({
 readP6PrivateLaterQueueRoster:mock.read,readP6CurrentLaterQueueRosters:mock.planned
}));
// Never contact PostgreSQL from this offline runner test. Other pg exports
// remain unchanged; the actual reader, role and clock guards have separate suites.
vi.mock("pg",async importOriginal=>{
 const actual=await importOriginal<typeof import("pg")>();
 class Client {
  async connect(){}
  async query(){return {rows:[]};}
  async end(){}
 }
 class Pool {
  async connect(){throw Error("UNEXPECTED_REAL_DB_CHECKOUT");}
  async end(){}
 }
 return {...actual,Client,Pool};
});
const hash="a".repeat(64),code="b".repeat(40),login="phase6_private_reader_login_ci_current";
const pub=generateKeyPairSync("ed25519").publicKey;
const pem=pub.export({type:"spki",format:"pem"}).toString(),fp=createHash("sha256").update(pub.export({type:"spki",format:"der"})).digest("hex");
const env=():NodeJS.ProcessEnv=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
 GITHUB_EVENT_NAME:"schedule",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:code,
 P5_CD_GH_PRE_APPROVED_CODE_SHA:code,P5_CD_GH_CODE_LINEAGE_VERIFIED:code+":"+code,
 P5_CD_GH_PRE_CONFIRM:"ONE_SIGNED_SOURCE_BOUND_CD_PRE_NO_PROVIDER",
 P5_CD_GH_PRE_ARMED:"1",P5_CD_GH_PRE_STOP:"0",P5_CD_GH_PRE_MODE:"PHASE6_APPROVED",
 V39_PHASE6_PROCESS_ARMED:"1",V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 ADB_AUTO_COLLECT:"0",V39_P5_MANIFEST_SHA256:hash,V39_P5_RIGHTS_SHA256:hash,V39_P5_RELEASE_SHA256:hash,
 P5_CD_GH_PRIVATE_LATER_MODE:"PRIVATE_CURRENT_SCHEDULE",P5_CD_GH_PRIVATE_CURRENT_APPROVED:"1",
 P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"1",
 P5_V39_PRE_DATABASE_URL:"postgresql://phase5_p30_pre_login_20261107:ci@ep-test.neon.tech/neondb?sslmode=require",
 P6_PRIVATE_READER_DATABASE_URL:"postgresql://"+login+":ci@ep-test.neon.tech/neondb?sslmode=require",
 P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",
 P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify({
  independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:login,reviewedCodeSha:code,
  manifestSha256:hash,calendarSha256:hash,releaseSha256:hash,rightsSha256:hash,
  dayReviewerFingerprintSha256:fp,dayReviewerPublicKeyPem:pem,
  queryReviewerFingerprintSha256:fp,queryReviewerPublicKeyPem:pem
 })).toString("base64")
});
const sel=(i:number)=>({runDayIndex:1,indexRevision:2,shardIndex:i,indexSha256:hash,laterRegistrySha256:hash});
const policy={independentLaterQueueTransportProjectionApproved:true,existingPaidDispatchApproved:false};
function fakeRead(s:ReturnType<typeof sel>){
 const bytes=Buffer.from("offline mock projection "+s.shardIndex);
 const digest=createHash("sha256").update(bytes).digest("hex");
 return {status:"VERIFIED_PRIVATE_LATER_QUEUE_ROSTER_PROJECTION_NO_GO",day:s.runDayIndex,
 revision:s.indexRevision,shard:s.shardIndex,signedIndexSha256:s.indexSha256,
 signedLaterRegistrySha256:s.laterRegistrySha256,privateRosterBytes:bytes,
 derivedCompatibilityRosterSha256:digest,observedDbClockUtc:"2030-01-01T00:00:00.000Z",providerCalls:0,databaseWrites:0,phase6PaidGo:false};
}
describe("scheduled current-day PRE scope — no real DB or provider",()=>{
 it("stable scope alone cannot authorize an original worker claim",()=>{
  const e=env();expect(requireP5CdGithubCurrentPrivatePreScope(e)).not.toHaveProperty("rosterSha256");
  expect(()=>requireP5CdGithubPreRelease(e)).toThrow("NO_LIVE_AUTHENTICATED_ROSTER_CONTEXT");
 });
 it.each([{P5_CD_GH_PRE_ROSTER_SHA256:hash},{P5_CD_GH_PRE_STOP:"1"},
  {GITHUB_EVENT_NAME:"workflow_dispatch"},{P5_CD_GH_PRIVATE_CURRENT_APPROVED:"0"},
  {V39_PHASE5_FREEZE_SIGNED:"0"},{P5_CD_GH_PRIVATE_DAY:"1"},{RAPIDAPI_KEY:"forbidden"}])("fails closed before read: %j",delta=>{
  expect(()=>requireP5CdGithubCurrentPrivatePreScope({...env(),...delta})).toThrow();
 });
 it("mock actual reader seam: parallel scopes are isolated; callback expiry cannot grant later claims",async()=>{
  mock.read.mockImplementation(async({selector})=>fakeRead(selector));
  const e=env();
  const answer=await Promise.all([1,2,3,4].map(i=>withP6AuthenticatedCurrentPrivateRoster({
   client:{},env:e,selector:sel(i),policy
  },async p=>{
   await Promise.resolve();
   expect(requireP5CdGithubPreRelease(e).rosterSha256).toBe(p.derivedCompatibilityRosterSha256);
   expect(()=>requireP5CdGithubPreRelease({...e,P5_CD_GH_PRE_STOP:"1"})).toThrow();
   expect(()=>requireP5CdGithubPreRelease({...e,P6_PRIVATE_READER_DATABASE_URL:"drifted"})).toThrow();
   return p.derivedCompatibilityRosterSha256;
  })));
  expect(new Set(answer).size).toBe(4);
  expect(()=>requireP5CdGithubPreRelease(e)).toThrow("NO_LIVE_AUTHENTICATED_ROSTER_CONTEXT");
 });
 it("rejects mismatched readback and never invokes worker",async()=>{
  mock.read.mockResolvedValue(fakeRead(sel(2)));const work=vi.fn();
  await expect(withP6AuthenticatedCurrentPrivateRoster({client:{},env:env(),selector:sel(1),policy},work)).rejects.toThrow("CURRENT_AUTHENTICATED_PROJECTION_REQUIRED");
  expect(work).not.toHaveBeenCalled();
 });
});

describe("current signed-day append-safe reauthentication",()=>{
 it("continues exact old shard under authenticated newer revision, not guessed pins",async()=>{
  const original=sel(1),digest=fakeRead(original).derivedCompatibilityRosterSha256,latest="d".repeat(64);
  mock.read.mockResolvedValue(fakeRead({...original,indexRevision:3,indexSha256:latest}));
  const x=await readP6UnchangedCurrentPreRoster({client:{},env:env(),selector:original,policy,expectedUnchangedRosterDigest:digest});
  expect(mock.read).toHaveBeenLastCalledWith(expect.objectContaining({selector:original,refreshCurrentRevision:true}));
  expect(x.selector).toEqual({...original,indexRevision:3,indexSha256:latest});
  expect(x.projection.derivedCompatibilityRosterSha256).toBe(digest);
  const e=env();
  await withP6AuthenticatedCurrentPrivateRoster({client:{},env:e,selector:original,policy,expectedUnchangedRosterDigest:digest},async p=>{
   expect(p.revision).toBe(3);expect(requireP5CdGithubPreRelease(e).rosterSha256).toBe(digest);
  });
  expect(()=>requireP5CdGithubPreRelease(e)).toThrow("NO_LIVE_AUTHENTICATED_ROSTER_CONTEXT");
 });
 it("rejects rollback, equal-revision changed SHA and changed roster bytes",async()=>{
  const original=sel(1),digest=fakeRead(original).derivedCompatibilityRosterSha256;
  const x={client:{},env:env(),selector:original,policy,expectedUnchangedRosterDigest:digest};
  mock.read.mockResolvedValue(fakeRead({...original,indexRevision:1}));
  await expect(readP6UnchangedCurrentPreRoster(x)).rejects.toThrow("ROLLBACK");
  mock.read.mockResolvedValue(fakeRead({...original,indexSha256:"d".repeat(64)}));
  await expect(readP6UnchangedCurrentPreRoster(x)).rejects.toThrow("ROLLBACK");
  mock.read.mockResolvedValue({...fakeRead({...original,indexRevision:3,indexSha256:"d".repeat(64)}),privateRosterBytes:Buffer.from("changed")});
  await expect(readP6UnchangedCurrentPreRoster(x)).rejects.toThrow("CHANGED_OR_CURRENT_READ");
 });
});

describe("explicit dispatch uses the same current PRE route, not a legacy or enrollment bypass",()=>{
 const dispatch=()=>({...env(),GITHUB_EVENT_NAME:"workflow_dispatch",
  P6_PRIVATE_CURRENT_PRE_DISPATCH_CONFIRM:P6_CURRENT_PRE_DISPATCH_CONFIRM});
 it("requires original release and gate flags and authenticates current shard in same scope",async()=>{
  const e=dispatch();
  expect(requireP5CdGithubCurrentPrivatePreScope(e)).not.toHaveProperty("rosterSha256");
  expect(()=>requireP5CdGithubPreRelease(e)).toThrow("NO_LIVE_AUTHENTICATED_ROSTER_CONTEXT");
  mock.read.mockImplementation(async({selector})=>fakeRead(selector));
  await withP6AuthenticatedCurrentPrivateRoster({client:{},env:e,selector:sel(1),policy},async p=>{
   expect(requireP5CdGithubPreRelease(e).rosterSha256).toBe(p.derivedCompatibilityRosterSha256);
   expect(()=>requireP5CdGithubPreRelease({...e,P5_CD_GH_PRE_STOP:"1"})).toThrow();
  });
  for(const delta of [{P6_PRIVATE_CURRENT_PRE_DISPATCH_CONFIRM:"wrong"},
   {P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"0"},{P5_CD_GH_PRIVATE_CURRENT_APPROVED:"0"},
   {V39_PHASE5_FREEZE_SIGNED:"0"},{P5_CD_GH_PRIVATE_DAY:"1"},
   {GITHUB_EVENT_NAME:"schedule"},{P5_CD_GH_PRE_MODE:"PHASE5_CANARY"}])
   expect(()=>requireP5CdGithubCurrentPrivatePreScope({...e,...delta})).toThrow();
 });
 it("reads identical pinned day plans for current PRE; original enrollment and T24 calendar entry reject dispatch",()=>{
  const e=env(),trust=assertP6CurrentPrivatePreMode(e);
  const raw=new Map<string,Buffer>();
  const dayPlanSha256s=Array.from({length:31},(_,i)=>{
   const runDayIndex=i+1;
   const b=Buffer.from(JSON.stringify({schema:"v39.phase6.reviewed-future-day-source-plan.v1",runDayIndex,
    templates:Array.from({length:12},(_,j)=>({runDayIndex,horizon:j<6?"T-6h":"T-90m",
     scheduledRequestUtc:"2030-01-01T00:00:00.000Z",earliestPlannedCutoffUtc:"2030-01-01T00:15:00.000Z",
     serviceWindowEndUtc:"2030-01-01T08:00:00.000Z"}))}));
   raw.set("data-collection/phase5/planning/phase6-source-day-"+String(runDayIndex).padStart(2,"0")+".json",b);
   return {runDayIndex,sha256:createHash("sha256").update(b).digest("hex")};
  });
  const bytes=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-daily-source-review-policy.v1",
   delegatedDailyPacketProductionApproved:true,approvedCodeSha:trust.reviewedCodeSha,
   manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,releaseSha256:trust.releaseSha256,
   rightsSha256:trust.rightsSha256,dayPlanSha256s,validFromUtc:"2030-01-01T00:00:00.000Z",
   validUntilUtc:"2030-03-01T00:00:00.000Z"}));
  const calendarEnv={...e,P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED:"1",P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED:"1",
   P6_NONPAID_DAILY_POLICY_BASE64:bytes.toString("base64"),
   P6_NONPAID_DAILY_POLICY_SHA256:createHash("sha256").update(bytes).digest("hex")};
  const read=(path:string)=>raw.get(path)!;
  const manual={...calendarEnv,GITHUB_EVENT_NAME:"workflow_dispatch",
   P6_PRIVATE_CURRENT_PRE_DISPATCH_CONFIRM:P6_CURRENT_PRE_DISPATCH_CONFIRM};
  expect(loadP6CurrentPreCalendarWindows(manual,trust,read)).toEqual(loadP6CurrentPreCalendarWindows(calendarEnv,trust,read));
  expect(()=>loadP6LaterCalendarWindows(manual,trust,read)).toThrow("EXPLICIT_SCHEDULE_SCOPE_REQUIRED");
  expect(()=>loadP6LaterCalendarWindows(manual,trust,read,"T24")).toThrow("EXPLICIT_SCHEDULE_SCOPE_REQUIRED");
  expect(()=>loadP6CurrentPreCalendarWindows({...manual,P6_PRIVATE_CURRENT_PRE_DISPATCH_CONFIRM:""},trust,read)).toThrow("EXPLICIT_SCHEDULE_SCOPE_REQUIRED");
 });
});

import {classifyP6CurrentPreFailure} from "../server/lib/disruption/phase6CurrentPreFailureDiagnostic_v39.mjs";
describe("current PRE fixed diagnostic metadata",()=>{
 it("keeps stage and allowlisted error category, never prints secrets or raw error",()=>{
  const x=classifyP6CurrentPreFailure("READ_DUE_ROSTERS",{code:"42501",message:"postgresql://secret",detail:"private query"});
  expect(x).toMatchObject({stage:"READ_DUE_ROSTERS",category:"DB_PERMISSION_DENIED",providerCalls:0,commitOutcomeInferred:false,replayAuthorized:false});
  expect(JSON.stringify(x)).not.toMatch(/secret|private query|42501/);
 });
 it("does not echo unknown codes or stages",()=>{
  const x=classifyP6CurrentPreFailure("private identity",{code:"secret",message:"secret"});
  expect(x.stage).toBe("UNKNOWN_STAGE");expect(x.category).toBe("UNCLASSIFIED_REDACTED");
  expect(JSON.stringify(x)).not.toContain("secret");
 });
 it.each([["57014","DB_QUERY_CANCELLED_OR_TIMEOUT"],["55P03","DB_LOCK_UNAVAILABLE"],["40001","DB_SERIALIZATION_CONFLICT"],["08006","DB_CONNECTION_FAILURE"],["ECONNRESET","TRANSPORT_FAILURE"]])("maps %s to fixed %s",(code,category)=>{
  expect(classifyP6CurrentPreFailure("SIGNED_WORKER_EXECUTION",{code}).category).toBe(category);
 });
});

// I202/T199: real ephemeral current-scope gate, mocked restricted reader
// and protected preservation integration. This tests routing, not proof
// authentication, which retains its dedicated signed-policy suites.
it("authenticated current later tick claims only its roster without invoking a global reaper",async()=>{
 const e=env(),packetSha256="e".repeat(64);
 mock.read.mockImplementation(async({selector})=>fakeRead(selector));
 const packet={packetSha256,permit:{identityEvidenceTier:"PROVIDER_NATIVE_OPERATING_LEG"}} as P5CdVerifiedTaskPacket;
 const integration={} as ReturnType<typeof stage14.requirePhase7GhPreIntegration>;
 const protectedProof=vi.spyOn(stage14,"requirePhase7GhPreIntegration").mockReturnValue(integration);
 const query=vi.fn(async(sql:string,_args?:unknown[])=>{
  if(!sql.includes("phase5_cd_claim_signed_roster_v39"))throw Error("UNEXPECTED_GLOBAL_REAPER_OR_WRITE");
  return {rows:[]};
 });
 const connect=vi.fn(async()=>{throw Error("NO_DUE_TASK_NO_WRITER");});
 const deps={db:{query},pool:{connect} as any,packets:new Map([[packetSha256,packet]]),
  phase7PreResolver:async(p:Readonly<P5CdVerifiedTaskPacket>)=>({packetSha256:p.packetSha256,integration})};
 try{
  await expect(runP5CdGithubPreTick(e,deps,{owner:"ci-current-later-1"})).rejects.toThrow("NO_LIVE_AUTHENTICATED_ROSTER_CONTEXT");
  expect(query).not.toHaveBeenCalled();
  const out=await withP6AuthenticatedCurrentPrivateRoster({client:{},env:e,selector:sel(1),policy},
   async()=>runP5CdGithubPreTick(e,deps,{owner:"ci-current-later-1"}));
  expect(out).toMatchObject({status:"COMPLETED_WITH_PROSPECTIVE_EVIDENCE_OR_RECORDED_MISSINGNESS",claimed:0,verified:0,reaped:[],providerCalls:0});
  expect(query).toHaveBeenCalledTimes(1);
  expect(query.mock.calls[0][1]).toEqual([[packetSha256],["T-6h","T-90m"],"ci-current-later-1",2,120]);
  expect(protectedProof).toHaveBeenCalledTimes(1);
  expect(connect).not.toHaveBeenCalled();
  await expect(runP5CdGithubPreTick({...e,P5_CD_GH_PRE_STOP:"1"},deps,{owner:"ci-current-later-1"})).rejects.toThrow();
  expect(query).toHaveBeenCalledTimes(1);
 }finally{protectedProof.mockRestore();}
});


describe("S037/C009 current private PRE releases read-only connections before wait or Stage14",()=>{
 const fixture=()=>({connect:vi.fn(async()=>{}),query:vi.fn(async()=>({rows:[]})),end:vi.fn(async()=>{})});
 it("authenticates the original before closing and retains the ephemeral scope without retaining the reader",async()=>{
  const e=env(),c=fixture(),original=sel(1),digest=fakeRead(original).derivedCompatibilityRosterSha256;
  mock.read.mockImplementation(async({client,selector})=>{
   expect(client).toBe(c);expect(c.end).not.toHaveBeenCalled();return fakeRead(selector);
  });
  const out=await withP6CurrentPreDedicatedReader(c,(client:typeof c,release:()=>Promise<void>)=>
   withP6AuthenticatedCurrentPrivateRoster({client,env:e,selector:original,policy,expectedUnchangedRosterDigest:digest},async()=>{
    await release();
    expect(c.end).toHaveBeenCalledTimes(1);
    expect(requireP5CdGithubPreRelease(e).rosterSha256).toBe(digest);
    await release();
    return "closed-before-work";
   }));
  expect(out).toBe("closed-before-work");
  expect(c.connect).toHaveBeenCalledTimes(1);
  expect(c.query).toHaveBeenCalledExactlyOnceWith("SET ROLE phase6_private_frozen_reader_v39");
  expect(c.end).toHaveBeenCalledTimes(1);
  expect(()=>requireP5CdGithubPreRelease(e)).toThrow("NO_LIVE_AUTHENTICATED_ROSTER_CONTEXT");
 });
 it("failed reader close stops before execution; no second close or leaked scope",async()=>{
  const e=env(),c=fixture(),work=vi.fn();
  c.end.mockRejectedValueOnce(Error("READER_CLOSE_UNCERTAIN"));
  mock.read.mockImplementation(async({selector})=>fakeRead(selector));
  await expect(withP6CurrentPreDedicatedReader(c,(client:typeof c,release:()=>Promise<void>)=>
   withP6AuthenticatedCurrentPrivateRoster({client,env:e,selector:sel(1),policy},async()=>{
    await release();return work();
   }))).rejects.toThrow("READER_CLOSE_UNCERTAIN");
  expect(c.end).toHaveBeenCalledTimes(1);
  expect(work).not.toHaveBeenCalled();
  expect(()=>requireP5CdGithubPreRelease(e)).toThrow("NO_LIVE_AUTHENTICATED_ROSTER_CONTEXT");
 });
 it("role failure and roster refusal clean up once; ordinary fresh reads also close",async()=>{
  const c=fixture(),work=vi.fn();
  c.query.mockRejectedValueOnce(Error("ROLE_REFUSED"));
  await expect(withP6CurrentPreDedicatedReader(c,work)).rejects.toThrow("ROLE_REFUSED");
  expect(work).not.toHaveBeenCalled();expect(c.end).toHaveBeenCalledTimes(1);
  const d=fixture();
  mock.read.mockResolvedValue(fakeRead(sel(2)));
  await expect(withP6CurrentPreDedicatedReader(d,(client:typeof d)=>withP6AuthenticatedCurrentPrivateRoster({client,env:env(),selector:sel(1),policy},work))).rejects.toThrow("CURRENT_AUTHENTICATED_PROJECTION_REQUIRED");
  expect(work).not.toHaveBeenCalled();expect(d.end).toHaveBeenCalledTimes(1);
  const f=fixture();
  expect(await withP6CurrentPreDedicatedReader(f,async()=>3)).toBe(3);
  expect(f.end).toHaveBeenCalledTimes(1);
 });
 it("actual current runner closes authenticated reader before work and keeps fresh read before each tick",()=>{
  const source=readFileSync("scripts/v39_phase6_private_current_later_pre_schedule_v39.ts","utf8");
  expect(source).toContain("return withP6CurrentPreDedicatedReader(c,work)");
  expect(source).toMatch(/withP6AuthenticatedCurrentPrivateRoster\([\s\S]*?await release\(\);\s*s=selector\(x\);return work\(x\)/);
  expect(source).toMatch(/if\(confirmed\[i\]\.ticks>0\)\{[\s\S]*?readP6UnchangedCurrentPreRoster[\s\S]*?runP5CdGithubPreTick/);
 });
});


// Exercise the actual current runner and actual microburst, not a parallel
// implementation of the claim loop. Only external boundaries are mocked.
describe("S008/S037/C009 reuse the post-wait authenticated read for the first PRE tick",()=>{
 it.each([
  {ticks:1,driftAt:0,unknownAt:0,expected:["read1","wait","read2","tick1"],claimed:2,verified:2,held:0,incompleteLanes:0},
  {ticks:2,driftAt:0,unknownAt:0,expected:["read1","wait","read2","tick1","read3","tick2"],claimed:4,verified:4,held:0,incompleteLanes:0},
  {ticks:2,driftAt:2,unknownAt:0,expected:["read1","wait","read2"],claimed:0,verified:0,held:1,incompleteLanes:1},
  {ticks:2,driftAt:3,unknownAt:0,expected:["read1","wait","read2","tick1","read3"],claimed:2,verified:2,held:1,incompleteLanes:1},
  {ticks:2,driftAt:0,unknownAt:1,expected:["read1","wait","read2","tick1"],claimed:2,verified:1,held:1,incompleteLanes:0},
  {ticks:2,driftAt:0,unknownAt:2,expected:["read1","wait","read2","tick1","read3","tick2"],claimed:4,verified:3,held:1,incompleteLanes:0},
  {ticks:2,driftAt:0,unknownAt:0,badClockAt:2,expected:["read1","wait","read2"],claimed:0,verified:0,held:1,incompleteLanes:1},
  {ticks:2,driftAt:0,unknownAt:0,badClockAt:3,expected:["read1","wait","read2","tick1","read3"],claimed:2,verified:2,held:1,incompleteLanes:1},
  {ticks:2,driftAt:0,unknownAt:0,regressedAt:3,expected:["read1","wait","read2","tick1","read3"],claimed:2,verified:2,held:1,incompleteLanes:1}
 ])("actual runner: $ticks ticks, drift at read $driftAt, unknown at tick $unknownAt, bad clock $badClockAt, regressed $regressedAt",async({ticks,driftAt,unknownAt,badClockAt,regressedAt,expected,claimed,verified,held,incompleteLanes})=>{
  const lineage=await import("../server/lib/disruption/phase5CdGithubCodeLineage_v39");
  const calendar=await import("../server/lib/disruption/phase6LaterCalendarDueDays_v39.mjs");
  const readerClock=await import("../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs");
  const tickModule=await import("../server/lib/disruption/phase5CdGithubBoundedPreTick_v39");
  const waiter=await import("../server/lib/disruption/phase5CdGithubDbClockLookahead_v39");
  const {runP6CurrentPrivateLaterPre}=await import("../scripts/v39_phase6_private_current_later_pre_schedule_v39");
  const e={...env(),GITHUB_RUN_ID:"12345",P5_CD_GH_BURST_TICKS:String(ticks),P5_CD_GH_BURST_APPROVED:"1"};
  const s=sel(1),bytes=Buffer.from("{}"),digest=createHash("sha256").update(bytes).digest("hex");
  const p={...fakeRead(s),privateRosterBytes:bytes,derivedCompatibilityRosterSha256:digest,
   privateEntries:[{bytes:Buffer.from(JSON.stringify({prePermit:{flightInstanceId:"ci-original",horizon:"T-6h"}}))}]};
  const events:string[]=[];let reads=0,claims=0;
  mock.planned.mockResolvedValue({selectionPurpose:"PRE_EXECUTION",providerCalls:0,databaseWrites:0,
   phase6PaidGo:false,privateRosters:[p],hydratedShardCount:1,deferredDueShardCount:0});
  mock.read.mockImplementation(async()=>{
   events.push("read"+(++reads));
   if(reads===driftAt)return {...p,privateRosterBytes:Buffer.from("changed")};
   return {...p,observedDbClockUtc:reads===badClockAt?undefined:reads===regressedAt?"2029-12-31T23:59:59.000Z":new Date(Date.parse(p.observedDbClockUtc)+reads*1000).toISOString()};
  });
  try{
   vi.spyOn(lineage,"verifyP5CdGithubFrozenCodeLineage").mockReturnValue({head:code,reviewedCodeCommit:code,frozenDataMayChange:true});
   vi.spyOn(calendar,"loadP6CurrentPreCalendarWindows").mockReturnValue([] as any);
   vi.spyOn(calendar,"selectP6LaterCalendarDueDays").mockReturnValue({dayIndices:[1],deferredDays:0} as any);
   vi.spyOn(readerClock,"readP6DayEpochRestrictedReaderClock").mockResolvedValue("2030-01-01T00:00:00.000Z");
   vi.spyOn(tickModule,"verifyP5CdFrozenRoster").mockReturnValue(new Map([["fixture",{permit:{manifestSha256:"a".repeat(64),expectedSourcePopulationQueryId:"c23e4567-e89b-42d3-a456-426614174013",expectedSourceResponseSha256:"d".repeat(64)}} as any]]));
   vi.spyOn(waiter,"waitP5CdGithubSignedDueWindow").mockImplementation(async()=>{
    events.push("wait");return {status:"DUE_WINDOW"} as any;
   });
   vi.spyOn(tickModule,"runP5CdGithubPreTick").mockImplementation(async(_env,ports)=>{
    events.push("tick"+(++claims));
    expect(ports.currentRosterObservedDbClockUtc).toBe(new Date(Date.parse(p.observedDbClockUtc)+(claims+1)*1000).toISOString());
    const unknown=claims===unknownAt;
    return {schema:"v39.phase5.cd-gh-bounded-pre-tick.v1",status:unknown?"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY":"COMPLETED_WITH_PROSPECTIVE_EVIDENCE_OR_RECORDED_MISSINGNESS",
     claimed:2,verified:unknown?1:2,reaped:[],results:[{taskId:String(2*claims-1),result:"VERIFIED_ON_TIME"},{taskId:String(2*claims),result:unknown?"WRITE_STARTED_UNKNOWN_NO_AUTORETRY":"VERIFIED_ON_TIME"}],
     providerCalls:0,paidProviderCalls:0,tasksEnqueued:0,independentScientificFreezeGranted:false,phase6PaidGoGrantedByTick:false};
   });
   const result=await runP6CurrentPrivateLaterPre(e,async()=>{throw Error("UNEXPECTED_PROVIDER_OR_WRITER");});
   expect(events).toEqual(expected);
   expect(result).toMatchObject({claimed,verified,held,incompleteLanes,
    aggregateCountsMayExcludeUnknownCommits:held>0,providerCalls:0,phase6PaidGo:false});
   expect(result.status).toBe(held?"HOLD_CURRENT_PRIVATE_LATER_PRE_NO_REPLAY":"BOUNDED_CURRENT_PRIVATE_LATER_PRE_COMPLETE");
  }finally{vi.restoreAllMocks();}
 });
});

describe("F026/F033: bounded pre-claim wait exhaustion is local, not an unknown write",()=>{
 it.each([false,true])("actual two-roster runner, malformed exhaustion=%s",async malformed=>{
  const lineage=await import("../server/lib/disruption/phase5CdGithubCodeLineage_v39");
  const calendar=await import("../server/lib/disruption/phase6LaterCalendarDueDays_v39.mjs");
  const readerClock=await import("../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs");
  const tickModule=await import("../server/lib/disruption/phase5CdGithubBoundedPreTick_v39");
  const waiter=await import("../server/lib/disruption/phase5CdGithubDbClockLookahead_v39");
  const {runP6CurrentPrivateLaterPre}=await import("../scripts/v39_phase6_private_current_later_pre_schedule_v39");
  const e={...env(),GITHUB_RUN_ID:"12345",P5_CD_GH_BURST_TICKS:"1",P5_CD_GH_BURST_APPROVED:"1"};
  const rosters=[1,2].map(i=>{
   const bytes=Buffer.from(JSON.stringify({syntheticRoster:i}));
   return {...fakeRead(sel(i)),privateRosterBytes:bytes,derivedCompatibilityRosterSha256:createHash("sha256").update(bytes).digest("hex"),
    privateEntries:[{bytes:Buffer.from(JSON.stringify({prePermit:{flightInstanceId:"ci-original-"+i,horizon:"T-6h"}}))}]};
  });
  const ticks:string[]=[];
  mock.planned.mockResolvedValue({selectionPurpose:"PRE_EXECUTION",providerCalls:0,databaseWrites:0,
   phase6PaidGo:false,privateRosters:rosters,hydratedShardCount:2,deferredDueShardCount:0});
  mock.read.mockImplementation(async({selector})=>rosters[selector.shardIndex-1]);
  try{
   vi.spyOn(lineage,"verifyP5CdGithubFrozenCodeLineage").mockReturnValue({head:code,reviewedCodeCommit:code,frozenDataMayChange:true});
   vi.spyOn(calendar,"loadP6CurrentPreCalendarWindows").mockReturnValue([] as any);
   vi.spyOn(calendar,"selectP6LaterCalendarDueDays").mockReturnValue({dayIndices:[1],deferredDays:0} as any);
   vi.spyOn(readerClock,"readP6DayEpochRestrictedReaderClock").mockResolvedValue("2030-01-01T00:00:00.000Z");
   vi.spyOn(tickModule,"verifyP5CdFrozenRoster").mockImplementation(raw=>new Map([[raw.toString(),{permit:{manifestSha256:"a".repeat(64),expectedSourcePopulationQueryId:"c23e4567-e89b-42d3-a456-426614174013",expectedSourceResponseSha256:"d".repeat(64)}} as any]]));
   vi.spyOn(waiter,"waitP5CdGithubSignedDueWindow").mockImplementation(async(_e,_db,packets)=>{
    if(packets.has(rosters[0].privateRosterBytes.toString()))
     return {schema:"v39.phase5.gh-cd-dbclock-lookahead-no-provider.v1",status:"MAX_REVIEWED_LOOKAHEAD_EXHAUSTED",
      dbClockPolls:97,waitedMs:480000,paidProviderCalls:0,tasksClaimedByWaiter:malformed?1:0,
      tasksEnqueuedByWaiter:0,noDeadlineAccuracyGuaranteed:true} as any;
    // Make the disjoint second lane arrive after the first lane's
    // exhausted return has been processed by the real runner.
    await new Promise(resolve=>setTimeout(resolve,0));
    return {status:"DUE_WINDOW"} as any;
   });
   vi.spyOn(tickModule,"runP5CdGithubPreTick").mockImplementation(async(_e,ports)=>{
    ticks.push([...ports.packets.keys()][0]);
    return {schema:"v39.phase5.cd-gh-bounded-pre-tick.v1",status:"COMPLETED_WITH_PROSPECTIVE_EVIDENCE_OR_RECORDED_MISSINGNESS",
     claimed:1,verified:1,reaped:[],results:[{taskId:"2",result:"VERIFIED_ON_TIME"}],providerCalls:0,paidProviderCalls:0,
     tasksEnqueued:0,independentScientificFreezeGranted:false,phase6PaidGoGrantedByTick:false};
   });
   const r=await runP6CurrentPrivateLaterPre(e,async()=>{throw Error("UNEXPECTED_PROVIDER_OR_WRITER");});
   if(malformed){
    expect(ticks).toEqual([]);
    expect(r).toMatchObject({status:"HOLD_CURRENT_PRIVATE_LATER_PRE_NO_REPLAY",claimed:0,verified:0,held:1,lookaheadDeferredLanes:0,aggregateCountsMayExcludeUnknownCommits:true});
   }else{
    expect(ticks).toEqual([rosters[1].privateRosterBytes.toString()]);
    expect(r).toMatchObject({status:"BOUNDED_CURRENT_PRIVATE_LATER_PRE_COMPLETE",claimed:1,verified:1,held:0,skipped:1,lookaheadDeferredLanes:1,aggregateCountsMayExcludeUnknownCommits:false});
   }
  }finally{vi.restoreAllMocks();}
 });
});

describe("independent nonpaid current later PRE — original authenticated context retained",()=>{
 it("admits only the exact protected preservation scope and never synthesizes roster authority",async()=>{
  const reviewed=P6_PHASE5B_REVIEWED_POLICY_ANCHOR,base=env();
  const stable=JSON.parse(Buffer.from(base.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64!,"base64").toString("utf8"));
  stable.reviewedCodeSha=reviewed;
  const bytes=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-daily-source-review-policy.v1",
   delegatedDailyPacketProductionApproved:true,approvedCodeSha:reviewed,manifestSha256:hash,calendarSha256:hash,releaseSha256:hash,rightsSha256:hash}));
  const digest=createHash("sha256").update(bytes).digest("hex");
  const e={...base,GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-cd-github-bounded-pre-tick.yml@refs/heads/main",
   V39_PHASE6_PROCESS_ARMED:"0",
   P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",
   P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:code,P5_CD_GH_PRE_APPROVED_CODE_SHA:reviewed,P5_CD_GH_CODE_LINEAGE_VERIFIED:code+":"+reviewed,
   P5_CD_GH_PRE_SCHEDULE_ENABLED:"1",P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED:"1",
   P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(stable)).toString("base64"),
   P6_NONPAID_DAILY_POLICY_BASE64:bytes.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:digest,
   P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"v39.nonpaid-pre-preservation.v1:"+code+":"+digest};
  expect(requireP5CdGithubCurrentPrivatePreScope(e)).not.toHaveProperty("rosterSha256");
  expect(()=>requireP5CdGithubPreRelease(e)).toThrow("NO_LIVE_AUTHENTICATED_ROSTER_CONTEXT");
  const selector=sel(1),p=fakeRead(selector);
  mock.read.mockResolvedValueOnce(p);
  await withP6AuthenticatedCurrentPrivateRoster({client:{},env:e,selector,policy},async()=>{
   expect(requireP5CdGithubPreRelease(e).rosterSha256).toBe(p.derivedCompatibilityRosterSha256);
   expect(()=>requireP5CdGithubPreRelease({...e,P5_CD_GH_PRE_STOP:"1"})).toThrow();
   expect(()=>requireP5CdGithubPreRelease({...e,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:""})).toThrow();
  });
  expect(()=>requireP5CdGithubPreRelease(e)).toThrow("NO_LIVE_AUTHENTICATED_ROSTER_CONTEXT");
  for(const delta of [{P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"v39.nonpaid-pre-enroll.v1:"+code+":"+digest},
    {P6_PRIVATE_POST_PARENT_ENABLED:"true"},{P5_CD_GH_PRIVATE_CURRENT_APPROVED:"0"},{P5_CD_GH_PRE_ROSTER_SHA256:hash},
    {P5_CD_GH_CODE_LINEAGE_VERIFIED:"wrong"}])
   expect(()=>requireP5CdGithubCurrentPrivatePreScope({...e,...delta})).toThrow();
 });
});


// W064/H064 W065/H065 W072/H072 W076/H076: exercise the actual
// scheduled-scope tick, exact claim adapter, mark/Stage14 orchestration,
// independent snapshot readback and ACK together. Only the authenticated
// roster transport, restricted SQL response and writer/proof I/O are
// synthetic. No production source, real database commit or science claim.
describe("UV020 incident regression: mixed live, expired and distant PRE peers",()=>{
 it.each(["verified","missing-derived","wrong-original","unknown-ack","late-commit","invalid-commit-clock","regressed-readback","created-after-commit","excluded-claim","no-live"] as const)("actual current PRE path: %s",async mode=>{
  const e=env(),at="2030-01-01T00:00:00.000Z",qid="c23e4567-e89b-42d3-a456-426614174013",owner="ci-current-later-1";
  const cut="2030-01-01T00:02:00.000Z",native="2030-01-01T06:02:00.000Z";
  const mk=(key:string,horizon:string,selected:string):P5CdVerifiedTaskPacket=>({
   packetSha256:key.repeat(64),permit:{manifestSha256:hash,identityEvidenceTier:"PROVIDER_NATIVE_OPERATING_LEG",
    flightInstanceId:"leg:ci:uv020:"+key,horizon,selectedTNativeUtc:selected,expectedSourcePopulationQueryId:qid,
    expectedSourceResponseSha256:"d".repeat(64),expectedReviewedSourceRightsSha256:hash} as any});
  const expired=mk("1","T-90m","2030-01-01T01:30:02.000Z"),live=mk("2","T-6h",native),future=mk("3","T-90m","2030-01-01T01:45:00.000Z");
  const roster=new Map([expired,...(mode==="no-live"?[]:[live]),future].map(p=>[p.packetSha256,p]));
  const integration={} as ReturnType<typeof stage14.requirePhase7GhPreIntegration>;
  const proofRequests:string[]=[],events:string[]=[];
  mock.read.mockImplementation(async({selector})=>fakeRead(selector));
  const proof=vi.spyOn(stage14,"requirePhase7GhPreIntegration").mockReturnValue(integration);
  const preflight=vi.spyOn(stage14,"preflightP5Stage14ReviewedPermitV39").mockReturnValue(native);
  const writer=vi.spyOn(stage14,"persistP5V0079SingleBoundFlightPre").mockImplementation(async()=>{
   events.push("writer");
   return {status:"ONE_SOURCE_BOUND_PROSPECTIVE_PRE_SAVED_NOT_SCIENTIFIC_FREEZE",preSnapshotsInserted:1,providerCalls:0,alertCreates:0,
    postCommitDatabaseReadbackVerified:true,phase7DerivedPreFragmentIndependentlyVerified:mode==="missing-derived"?undefined:true,
    cutoffUtc:cut,boundPopulationQueryId:qid,committedSnapshotId:"42",
    postCommitDbClockAtUtc:mode==="late-commit"?cut:mode==="invalid-commit-clock"?"invalid":"2030-01-01T00:01:00.000Z"} as any;
  });
  const row={task_id:"12",manifest_sha256:hash,flight_instance_id:live.permit.flightInstanceId,horizon:"T-6h",
   selected_native_t_utc:native,prediction_cutoff_utc:cut,packet_sha256:mode==="excluded-claim"?expired.packetSha256:live.packetSha256,
   source_population_query_id:qid,source_response_sha256:live.permit.expectedSourceResponseSha256,reviewed_source_rights_sha256:hash,
   source_expires_at_utc:"2030-01-01T20:00:00.000Z",state:"CLAIMED",lease_owner:owner,lease_generation:"1",lease_until_utc:cut};
  const query=vi.fn(async(sql:string,args?:unknown[])=>{
   if(sql.includes("phase5_cd_claim_signed_roster_v39")){
    events.push("claim");expect(args).toEqual([[live.packetSha256],["T-6h","T-90m"],owner,2,120]);return {rows:[row]};
   }
   if(sql.includes("phase5_cd_mark_write_started_v39")){events.push("start");return {rows:[{ok:true}]};}
   if(sql.includes("FROM clean.flight_snapshots")){
    events.push("readback");expect(args).toEqual(["42"]);
    return {rows:[{id:"42",flight_instance_id:live.permit.flightInstanceId,horizon:"T-6h",prediction_state:"PRE_DEPARTURE",
     selected_t_milestone_utc:native,prediction_cutoff_utc:cut,population_query_id:mode==="wrong-original"?"wrong":qid,
     fids_response_hash:live.permit.expectedSourceResponseSha256,
     created_at:mode==="created-after-commit"?"2030-01-01T00:01:01.000Z":"2030-01-01T00:00:59.000Z",
     independent_readback_utc:mode==="regressed-readback"?"2030-01-01T00:00:58.000Z":"2030-01-01T00:03:00.000Z"}]};
   }
   if(sql.includes("phase5_cd_ack_verified_v39")){
    events.push("ack");expect(args?.slice(0,4)).toEqual(["12",owner,"1","42"]);
    expect(args?.[4]).toMatch(/^[a-f0-9]{64}$/);
    return {rows:mode==="unknown-ack"?[]:[{ok:true}]};
   }
   throw Error("UNEXPECTED_GLOBAL_REAPER_OR_WRITE");
  });
  try{
   const run=()=>withP6AuthenticatedCurrentPrivateRoster({client:{},env:e,selector:sel(1),policy},async()=>runP5CdGithubPreTick(e,{
    db:{query},pool:{connect:async()=>({release:()=>{},query:async(sql:string)=>{
   if(sql.includes("pg_try_advisory_lock"))return {rowCount:1,rows:[{acquired:true}]};
   if(sql.includes("pg_advisory_unlock"))return {rowCount:1,rows:[{pg_advisory_unlock:true}]};
   throw Error("UNEXPECTED_FENCE_SQL");
  }})} as any,packets:roster,currentRosterObservedDbClockUtc:at,
    phase7PreResolver:async p=>{proofRequests.push(p.packetSha256);return {packetSha256:p.packetSha256,integration};}
   },{owner}));
   if(mode==="excluded-claim"){
    await expect(run()).rejects.toThrow("SIGNED_DB_CLAIM_CONTAINS_UNREVIEWED_FLIGHT_OR_HORIZON");
    expect(events).toEqual(["claim"]);expect(writer).not.toHaveBeenCalled();
   }else{
    const result=await run();
    expect(result.currentRoutingProjection).toEqual({rosterPackets:roster.size,routedPackets:mode==="no-live"?0:1,elapsedPackets:1,deferredPackets:1});
    expect(result.providerCalls).toBe(0);
    expect(result.verified).toBe(mode==="verified"?1:0);
    if(mode==="no-live"){expect(events).toEqual([]);expect(writer).not.toHaveBeenCalled();}
    else if(mode==="verified"||mode==="unknown-ack")expect(events).toEqual(["claim","start","writer","readback","ack"]);
    else if(["wrong-original","regressed-readback","created-after-commit"].includes(mode))expect(events).toEqual(["claim","start","writer","readback"]);
    else expect(events).toEqual(["claim","start","writer"]);
    if(mode!=="verified"&&mode!=="no-live")expect(result.results[0].result).toBe("WRITE_STARTED_UNKNOWN_NO_AUTORETRY");
   }
   expect(proofRequests).toEqual(mode==="no-live"?[]:[live.packetSha256]);
   expect(roster.size).toBe(mode==="no-live"?2:3); // unchanged signed roster
  }finally{writer.mockRestore();preflight.mockRestore();proof.mockRestore();}
 });
});
