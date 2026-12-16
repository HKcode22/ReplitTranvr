import {describe,it,expect} from "vitest";
import {createHash,generateKeyPairSync} from "node:crypto";
import {P6_PHASE5B_REVIEWED_POLICY_ANCHOR} from "../server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {requireP5CdGithubPreparePrivateDayScope,requireP5CdGithubPrepareAdmission} from "../server/lib/disruption/phase5CdGithubPrepareRegistrationGate_v39";
import {executeP6PrivateEnrollmentBatch,selectUv022LaterEnrollmentRuntime} from "../scripts/v39_phase6_private_later_restartable_enrollment_v39";
import {chooseP6BoundedProspectiveEnrollmentSelectors} from "../server/lib/disruption/phase6PrivateLaterQueueRosterReadOnce_v39.mjs";
const code="a".repeat(40),h="b".repeat(64);
const env=():NodeJS.ProcessEnv=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
 GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:code,
 P5_CD_GH_PRE_APPROVED_CODE_SHA:code,P5_CD_GH_CODE_LINEAGE_VERIFIED:code+":"+code,
 P5_CD_GH_PREPARE_CONFIRM:"REGISTER_ONE_ALREADY_BOUND_SOURCE_FLIGHT_NO_PROVIDER",
 P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED:"1",P5_CD_GH_PREPARE_ARMED:"1",P5_CD_GH_PRE_ARMED:"1",
 P5_CD_GH_PRE_STOP:"0",P5_CD_GH_PRE_MODE:"PHASE5_CANARY",P5_CD_GH_PHASE5_CANARY_APPROVED:"1",
 V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE5_FREEZE_SIGNED:"0",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 ADB_AUTO_COLLECT:"0",V39_P5_MANIFEST_SHA256:h,V39_P5_RIGHTS_SHA256:h,
 P5_V39_PREPARE_DATABASE_URL:"postgresql://phase5_p30_prepare_login_20261107:ci@ep-test.neon.tech/neondb?sslmode=require"
});
describe("current signed later PREPARE role scope",()=>{
 it("no legacy hash required or self-declared",()=>{
  expect(requireP5CdGithubPreparePrivateDayScope(env()).gate).not.toHaveProperty("rosterSha256");
  expect(()=>requireP5CdGithubPrepareAdmission(env())).toThrow();
 });
 it.each([{P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED:"0"},{P5_CD_GH_PRE_ROSTER_SHA256:h},
 {P5_CD_GH_PRE_ROSTER_PATH:"forbidden"},{P5_CD_GH_PRE_STOP:"1"},{GITHUB_EVENT_NAME:"schedule"},
 {RAPIDAPI_KEY:"forbidden"},{P5_V39_PRE_DATABASE_URL:"forbidden"}])("rejects mixed or unauthorized mode %j",delta=>{
  expect(()=>requireP5CdGithubPreparePrivateDayScope({...env(),...delta})).toThrow();
 });
});
describe("F026: current enrollment selects live native members instead of exhausted outer shards",()=>{
 const now=Date.parse("2035-01-01T00:00:00.000Z");
 const clock=new Date(now).toISOString();
 const candidate=(i:number,cutoffs:number[],end=now+3600000)=>({
  selector:{runDayIndex:16,shardIndex:i,indexRevision:1,indexSha256:h,laterRegistrySha256:h,
   hardLatestUtc:new Date(end).toISOString()},cutoffs
 });
 it("four exhausted outer-live shards cannot starve an eligible fifth shard",()=>{
  const stale=[1,2,3,4].map(i=>candidate(i,[now-1000,now+2000],now+60000*i));
  const live=candidate(5,[now+3000],now+3600000);
  expect(chooseP6BoundedProspectiveEnrollmentSelectors([...stale,live],clock)).toEqual([live.selector]);
 });
 it("keeps mixed shards, exact fence and existing four-lane bound without widening the native cutoff",()=>{
  const boundary=candidate(1,[now+2000]);
  const mixed=candidate(2,[now-2000,now+2001],now+600000);
  const future=[3,4,5,6].map(i=>candidate(i,[now+3000],now+600000*i));
  const picked=chooseP6BoundedProspectiveEnrollmentSelectors([boundary,mixed,...future],clock);
  expect(picked).toEqual([mixed.selector,...future.slice(0,3).map(x=>x.selector)]);
  expect(chooseP6BoundedProspectiveEnrollmentSelectors([boundary],clock)).toEqual([]);
 });
 it("W064/H064 F026 T250: urgent actual cutoffs outrank less urgent shards with earlier outer deadlines",()=>{
  const peers=[1,2,3,4].map(i=>candidate(i,[now-1000,now+120000+i*1000],now+180000+i*1000));
  const urgent=candidate(5,[now-2000,now+3001,now+1800000],now+3600000);
  const expected=[urgent.selector,...peers.slice(0,3).map(x=>x.selector)];
  expect(chooseP6BoundedProspectiveEnrollmentSelectors([...peers,urgent],clock)).toEqual(expected);
  expect(chooseP6BoundedProspectiveEnrollmentSelectors([urgent,...peers.slice().reverse()],clock)).toEqual(expected);
  // Exact cutoff elapsed at the original 2-second commit margin: do
  // not widen the window or keep routing the old urgent member.
  const fresh=new Date(now+1001).toISOString();
  expect(chooseP6BoundedProspectiveEnrollmentSelectors([...peers,urgent],fresh)).toEqual(peers.map(x=>x.selector));
  // Returned selector is the original object, not a rewritten window.
  expect(chooseP6BoundedProspectiveEnrollmentSelectors([...peers,urgent],clock)[0]).toBe(urgent.selector);
 });
 it("W064/H064: fair rotation applies only to identical earliest live cutoffs",()=>{
  const urgent=candidate(1,[now+4000],now+3600000);
  const tied=[2,3,4,5,6].map(i=>candidate(i,[now+900000],now+3600000));
  const picked=chooseP6BoundedProspectiveEnrollmentSelectors([urgent,...tied],clock);
  const later=chooseP6BoundedProspectiveEnrollmentSelectors([urgent,...tied],new Date(now+600000).toISOString());
  expect(picked[0]).toBe(urgent.selector);
  expect(picked).toHaveLength(4);
  expect(later).toHaveLength(4);
  expect(later).not.toContain(urgent.selector);
  expect(new Set([...picked,...later]).size).toBeGreaterThan(4);
 });
 it("does not hide duplicate exhausted candidates or malformed original cutoffs",()=>{
  const stale=candidate(1,[now]);
  expect(()=>chooseP6BoundedProspectiveEnrollmentSelectors([stale,stale],clock)).toThrow("INVALID_OR_DUPLICATE_ENROLLMENT_SELECTION");
  expect(()=>chooseP6BoundedProspectiveEnrollmentSelectors([candidate(2,[now+3600001])],clock)).toThrow("INVALID_OR_DUPLICATE_ENROLLMENT_SELECTION");
  expect(()=>chooseP6BoundedProspectiveEnrollmentSelectors([candidate(3,[NaN])],clock)).toThrow("INVALID_OR_DUPLICATE_ENROLLMENT_SELECTION");
 });
});
describe("bounded original registration exact restart",()=>{
 const now=Date.parse("2035-01-01T00:00:00.000Z");
 const pkt={entry:{packetSha256:h,permit:{manifestSha256:h,queryDigestSha256:h,
 flightInstanceId:"leg:ci:1",horizon:"T-6h",selectedTNativeUtc:"2035-01-01T07:00:00.000Z",
 expectedSourcePopulationQueryId:"c23e4567-e89b-42d3-a456-426614174013",expectedSourceResponseSha256:h,
 expectedReviewedSourceRightsSha256:h,maxPopulationStalenessSeconds:3600}},cutoff:now+3600000} as any;
 const result=(clock:number,registration:unknown)=>({rows:[{now:new Date(clock),registration}],rowCount:1});
 const ack=(id:string,newly_registered:boolean)=>[{task_id:id,newly_registered}];
 it("one clock-gated autocommit for a possibly live packet, without redundant SQL for a known elapsed margin",async()=>{
  const calls:Array<{sql:string;args?:unknown[]}>=[];
  const out=await executeP6PrivateEnrollmentBatch({query:async(sql,args)=>{
   calls.push({sql,args});return result(now,calls.length===1?ack("1",false):null);
  }},[pkt,{...pkt,cutoff:now+2000}]);
  expect(out).toEqual({newlyRegistered:0,alreadyRegistered:1,expiredBeforeEnrollment:1,timeBoundDeferred:0});
  expect(calls).toHaveLength(1);
  for(const c of calls){
   expect(c.sql).toContain("WITH enrollment_clock AS MATERIALIZED (SELECT clock_timestamp() AS now)");
   expect(c.sql).toContain("CASE WHEN ($11::timestamptz IS NULL OR now >= $11::timestamptz)");
   expect(c.sql).toContain("now < $12::timestamptz - interval '2 seconds'");
   expect(c.sql).toContain("SELECT * FROM clean.phase5_cd_ensure_exact_source_flight_v39(");
   expect(c.sql).toContain("r.task_id::text");
  }
  expect(calls[0].args?.slice(-2)).toEqual([null,new Date(pkt.cutoff).toISOString()]);
 });
 it("F026/W064: prior authenticated DB clock censors known elapsed peers without SQL and preserves a later eligible peer",async()=>{
  const calls:Array<{sql:string;args?:unknown[]}>=[],laterCutoff=now+3600000;
  const result2=await executeP6PrivateEnrollmentBatch({query:async(sql,args)=>{
   calls.push({sql,args});
   return result(now,calls.length===1?null:ack("2",true));
  }},[{...pkt,cutoff:now+2000},...Array.from({length:30},()=>({...pkt,cutoff:now+1999})),{...pkt,cutoff:laterCutoff}]);
  expect(result2).toEqual({newlyRegistered:1,alreadyRegistered:0,expiredBeforeEnrollment:31,timeBoundDeferred:0});
  expect(calls).toHaveLength(2);
  expect(calls[0].args?.slice(-2)).toEqual([null,new Date(now+2000).toISOString()]);
  expect(calls[1].args?.slice(-2)).toEqual([new Date(now).toISOString(),new Date(laterCutoff).toISOString()]);
 });
 it("one statement per exact packet across all four 96-member shards, preserving bigint identity",async()=>{
  let calls=0;
  const out=await executeP6PrivateEnrollmentBatch({query:async(sql)=>{
   expect(sql.startsWith("WITH enrollment_clock")).toBe(true);
   calls++;return result(now,ack(calls===384?"9223372036854775807":String(calls),calls>96));
  }},Array.from({length:384},()=>pkt));
  expect(calls).toBe(384);expect(out.newlyRegistered).toBe(288);expect(out.alreadyRegistered).toBe(96);
 });
 it.each(["elapsed","contradictory","regressed","transport","other-sqlstate","identity-conflict","invalid-clock"])("F026: exact server cutoff refusal is local only with fresh confirmation: %s",async mode=>{
  let reads=0,writes=0;
  const cutoff=now+4000;
  const later={...pkt,entry:{...pkt.entry,permit:{...pkt.entry.permit,flightInstanceId:"leg:ci:2"}},cutoff:now+3600000};
  const out=executeP6PrivateEnrollmentBatch({query:async(sql)=>{
   if(sql.startsWith("SELECT clock")){
    reads++;
    return {rows:[{now:mode==="invalid-clock"?null:mode==="regressed"?new Date(now-1):
      mode==="contradictory"?new Date(now+1000):new Date(now+3000)}]};
   }
   writes++;
   if(writes===1)return result(now,ack("1",false));
   if(writes===2)throw Object.assign(Error(mode==="identity-conflict"?
    "P6_V0100_EXISTING_TASK_IDENTITY_OR_PACKET_CONFLICT":"P5_CD_V0091_RETROSPECTIVE_CUTOFF"),{
     code:mode==="transport"?"ECONNRESET":mode==="other-sqlstate"?"40001":"P0001"});
   return result(now+3000,ack("2",true));
  }},[pkt,{...pkt,cutoff},later]);
  if(mode==="elapsed"){
   await expect(out).resolves.toEqual({newlyRegistered:1,alreadyRegistered:1,expiredBeforeEnrollment:1,timeBoundDeferred:0});
   expect([writes,reads]).toEqual([3,1]);
  }else{
   await expect(out).rejects.toThrow(mode==="regressed"?"DATABASE_CLOCK_REGRESSED":mode==="invalid-clock"?"MISSING_DATABASE_CLOCK":
    mode==="identity-conflict"?"EXISTING_TASK_IDENTITY_OR_PACKET_CONFLICT":"RETROSPECTIVE_CUTOFF");
   expect(writes).toBe(2);
   expect(reads).toBe(["transport","other-sqlstate","identity-conflict"].includes(mode)?0:1);
  }
 });
 it("F026: a regressing clock cannot admit a second task",async()=>{
  let calls=0;
  await expect(executeP6PrivateEnrollmentBatch({query:async(sql,args)=>{
   expect(sql).toContain("now >= $11::timestamptz");
   calls++;
   if(calls===2)expect(args?.at(-2)).toBe(new Date(now).toISOString());
   return result(calls===1?now:now-1,calls===1?ack("1",true):null);
  }},[pkt,pkt,pkt])).rejects.toThrow("DATABASE_CLOCK_REGRESSED");
  expect(calls).toBe(2);
 });
 it.each([null,[],ack("0",true),[{task_id:1,newly_registered:true}],ack("1",true).concat(ack("2",false)),[{task_id:"1",newly_registered:"true"}]].map(registration=>({registration})))("stops on malformed or unknown ACK, never continuing: $registration",async ({registration})=>{
  let calls=0;
  await expect(executeP6PrivateEnrollmentBatch({query:async()=>{
   calls++;return result(now,registration);
  }},[pkt,pkt])).rejects.toThrow("UNKNOWN_REGISTRATION_ACK");
  expect(calls).toBe(1);
 });
 it("refuses unexpected registration ACK at the elapsed boundary",async()=>{
  let calls=0;
  await expect(executeP6PrivateEnrollmentBatch({query:async()=>{
   calls++;return result(now,ack("1",true));
  }},[{...pkt,cutoff:now+2000},pkt])).rejects.toThrow("UNKNOWN_REGISTRATION_ACK");
  expect(calls).toBe(1);
 });
});

import {selectP6LaterCalendarDueDays,loadP6LaterCalendarWindows,loadP6CurrentEnrollmentCalendarWindows,isP6CurrentEnrollmentDispatch,P6_CURRENT_LATER_ENROLL_CONFIRM,P6_CURRENT_T24_ENROLL_CONFIRM,isP6CurrentPreTrigger,isP6CurrentT24Trigger} from "../server/lib/disruption/phase6LaterCalendarDueDays_v39.mjs";
describe("bounded reviewed calendar scheduling",()=>{
 it("selects earliest closing relevant days using DB clock, not today's UTC day number",()=>{
  const now=Date.parse("2035-01-01T00:00:00.000Z"),ms=[{day:1,children:[{start:now-1,end:now+100}]},
   {day:2,children:[{start:now-1,end:now+200}]},{day:3,children:[{start:now-1,end:now+50}]},
   {day:4,children:[{start:now+1,end:now+1000}]},{day:5,children:[{start:now-100,end:now}]}];
  expect(selectP6LaterCalendarDueDays({windows:ms,validFrom:now-1000,validUntil:now+10000},new Date(now).toISOString())).toEqual({dayIndices:[3,1],deferredDays:1});
 });
 it("rejects expired protected calendar policy",()=>{
  const now=Date.parse("2035-01-01T00:00:00.000Z");
  expect(()=>selectP6LaterCalendarDueDays({windows:[],validFrom:now-100,validUntil:now},new Date(now).toISOString())).toThrow("CALENDAR_POLICY_NOT_LIVE");
 });
});

import {sameP6NeonDatabaseEndpoint} from "../server/lib/disruption/phase6SameNeonEndpoint_v39";
describe("same Neon physical endpoint, not same hostname spelling",()=>{
 const url=(host:string,db="neondb")=>new URL("postgresql://ci:ci@"+host+"/"+db+"?sslmode=require");
 it("canonicalizes only one pooler suffix and default PostgreSQL port",()=>{
  expect(sameP6NeonDatabaseEndpoint(url("ep-test.neon.tech"),url("ep-test-pooler.neon.tech:5432"))).toBe(true);
  expect(sameP6NeonDatabaseEndpoint(url("ep-test.aws.neon.tech"),url("ep-test-pooler.aws.neon.tech"))).toBe(true);
 });
 it.each(["ep-other-pooler.neon.tech","ep-test-pooler.neon.tech:6432","ep-test-pooler.neon.tech.evil.example","ep-test-pooler-pooler.neon.tech","ep-test-pooler.other.neon.tech"])("rejects different physical endpoints: %s",host=>{
  expect(sameP6NeonDatabaseEndpoint(url("ep-test.neon.tech"),url(host))).toBe(false);
 });
 it("rejects a different database on the same endpoint",()=>{
  expect(sameP6NeonDatabaseEndpoint(url("ep-test.neon.tech"),url("ep-test-pooler.neon.tech","other"))).toBe(false);
 });
});

describe("exact current enrollment handoff retains the original signed calendar",()=>{
 const trust={reviewedCodeSha:code,manifestSha256:h,calendarSha256:h,releaseSha256:h,rightsSha256:h};
 const plans=new Map<string,Buffer>(),hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
 const dayPlanSha256s=Array.from({length:31},(_,i)=>{
  const runDayIndex=i+1;
  const bytes=Buffer.from(JSON.stringify({schema:"v39.phase6.reviewed-future-day-source-plan.v1",runDayIndex,
   templates:Array.from({length:12},(_,j)=>({runDayIndex,horizon:j<4?"T-24h":j<8?"T-6h":"T-90m",
    scheduledRequestUtc:"2035-01-01T00:00:00.000Z",earliestPlannedCutoffUtc:"2035-01-01T00:15:00.000Z",
    serviceWindowEndUtc:"2035-01-02T04:00:00.000Z"}))}));
  plans.set("data-collection/phase5/planning/phase6-source-day-"+String(runDayIndex).padStart(2,"0")+".json",bytes);
  return {runDayIndex,sha256:hash(bytes)};
 });
 const policy=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-daily-source-review-policy.v1",
  delegatedDailyPacketProductionApproved:true,approvedCodeSha:code,manifestSha256:h,calendarSha256:h,releaseSha256:h,rightsSha256:h,
  dayPlanSha256s,validFromUtc:"2035-01-01T00:00:00.000Z",validUntilUtc:"2035-03-01T00:00:00.000Z"}));
 const scheduled:NodeJS.ProcessEnv={...env(),GITHUB_EVENT_NAME:"schedule",P5_CD_GH_PRE_MODE:"PHASE6_APPROVED",P5_CD_GH_PHASE5_CANARY_APPROVED:"0",
  V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE6_PROCESS_ARMED:"1",
  P6_PRIVATE_LATER_ENROLL_ENABLED:"1",P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED:"1",
  P6_PRIVATE_T24_ENROLL_ENABLED:"1",P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED:"1",
  P6_NONPAID_DAILY_POLICY_BASE64:policy.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:hash(policy)};
 const read=(path:string)=>plans.get(path)!;
 it.each([["LATER",P6_CURRENT_LATER_ENROLL_CONFIRM],["T24",P6_CURRENT_T24_ENROLL_CONFIRM]] as const)("uses exact original %s calendar and DB-clock selection", (horizon,confirm)=>{
  const manual={...scheduled,GITHUB_EVENT_NAME:"workflow_dispatch",P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM:confirm};
  expect(isP6CurrentEnrollmentDispatch(manual,horizon)).toBe(true);
  expect(isP6CurrentEnrollmentDispatch(manual,horizon==="LATER"?"T24":"LATER")).toBe(false);
  expect(isP6CurrentPreTrigger(manual)).toBe(false);
  expect(isP6CurrentT24Trigger(manual)).toBe(false);
  expect(loadP6CurrentEnrollmentCalendarWindows(manual,trust,read,horizon)).toEqual(loadP6LaterCalendarWindows(scheduled,trust,read,horizon));
  expect(()=>loadP6LaterCalendarWindows(manual,trust,read,horizon)).toThrow("EXPLICIT_SCHEDULE_SCOPE_REQUIRED");
  for(const delta of [{P6_PRIVATE_LATER_RUN_DAYS:"1"},{P6_PRIVATE_T24_RUN_DAYS:"1"},{P5_CD_GH_PRE_MODE:"PHASE5_CANARY"},
   {P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM:"REGISTER_CURRENT_SIGNED_T24_DAY_NO_PROVIDER"},
   {P6_PRIVATE_CURRENT_PRE_DISPATCH_CONFIRM:"RUN_CURRENT_SIGNED_PRE_TICK_NO_PROVIDER"},
   {P6_PRIVATE_CURRENT_T24_DISPATCH_CONFIRM:"RUN_CURRENT_SIGNED_T24_WITH_WITNESS_NO_PROVIDER"},
   {[horizon==="LATER"?"P6_PRIVATE_LATER_ENROLL_ENABLED":"P6_PRIVATE_T24_ENROLL_ENABLED"]:"0"},
   {[horizon==="LATER"?"P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED":"P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED"]:"0"}]){
   expect(isP6CurrentEnrollmentDispatch({...manual,...delta},horizon)).toBe(false);
   expect(()=>loadP6CurrentEnrollmentCalendarWindows({...manual,...delta},trust,read,horizon)).toThrow("CURRENT_ENROLLMENT_DISPATCH_REQUIRED");
  }
  expect(()=>loadP6CurrentEnrollmentCalendarWindows({...manual,V39_PHASE5_FREEZE_SIGNED:"0"},trust,read,horizon)).toThrow("EXPLICIT_SCHEDULE_SCOPE_REQUIRED");
  expect(()=>loadP6CurrentEnrollmentCalendarWindows({...manual,P6_NONPAID_DAILY_POLICY_SHA256:"d".repeat(64)},trust,read,horizon)).toThrow("POLICY_HASH_DRIFT");
  expect(()=>requireP5CdGithubPreparePrivateDayScope({...manual,P5_CD_GH_PRE_STOP:"1"})).toThrow();
 });
});

// F021/I019/T014: exercise both actual workflow pre-install shell gates,
// not a second mock gate. No secret values, database or provider access.
describe("private enrollment existing arm refusal is actionable before dependencies",()=>{
 const yaml=readFileSync(".github/workflows/phase6-private-later-enrollment.yml","utf8");
 const marker="      - name: STOP before opening any DB session\n        run: |\n";
 const gates=yaml.split(marker).slice(1).map(part=>part.split("\n      - uses:")[0].split("\n").map(l=>l.replace(/^ {10}/,"")).join("\n"));
 const gateEnv={PATH:process.env.PATH??"/usr/bin:/bin",P5_CD_GH_PRE_STOP:"0",P5_CD_GH_PRE_ARMED:"1",P5_CD_GH_PREPARE_ARMED:"1",P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",GITHUB_RUN_ATTEMPT:"1",P5_CD_GH_T24_PREPARE_APPROVED:"1",P5_CD_GH_T24_WITNESS_APPROVED:"1",P5_CD_GH_PRE_MODE:"PHASE6_APPROVED"};
 const run=(gate:string,delta:Record<string,string>)=>spawnSync("bash",["-c",gate],{env:{...gateEnv,...delta},encoding:"utf8"});
 it("distinguishes a disarmed uncommissioned lane from an invalid global arm in both gates",()=>{
  expect(gates).toHaveLength(2);
  for(const gate of gates)for(const arm of ["0","","invalid"]){
   const result=run(gate,{V39_PHASE6_PROCESS_ARMED:arm});
   expect(result.status).toBe(2);
   expect(result.stderr.trim()).toBe(arm==="0"?"HOLD_P6_PRE_ADMISSION_SCOPED_APPROVAL_MISSING":"HOLD_P6_LITERAL_GATE_V39_PHASE6_PROCESS_ARMED");
  }
 });
 it("preserves armed Phase6 and historical canary shell behavior and STOP precedence",()=>{
  for(const gate of gates){
   expect(run(gate,{V39_PHASE6_PROCESS_ARMED:"1"}).status).toBe(0);
   expect(run(gate,{P5_CD_GH_PRE_MODE:"PHASE5_CANARY",V39_PHASE6_PROCESS_ARMED:"0"}).status).toBe(0);
   const stopped=run(gate,{V39_PHASE6_PROCESS_ARMED:"1",P5_CD_GH_PRE_STOP:"1"});
   expect(stopped.status).toBe(2);
   expect(stopped.stderr.trim()).toBe("HOLD_P6_LITERAL_GATE_P5_CD_GH_PRE_STOP");
  }
 });
});

// Exact protected current enrollment replaces only the global paid arm.
describe("independent nonpaid PREPARE admission through actual role gate",()=>{
 it("allows reviewed current enrollment but not the historical arbitrary roster route",()=>{
  const reviewed=P6_PHASE5B_REVIEWED_POLICY_ANCHOR;
  const hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
  const key=(lane:string)=>{
   const {publicKey}=generateKeyPairSync("ed25519");
   return {[lane+"ReviewerPublicKeyPem"]:publicKey.export({type:"spki",format:"pem"}),
    [lane+"ReviewerFingerprintSha256"]:hash(publicKey.export({type:"spki",format:"der"}))};
  };
  const study={reviewedCodeSha:reviewed,manifestSha256:h,calendarSha256:h,releaseSha256:h,rightsSha256:h};
  const trust={...study,independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:"phase6_private_reader_login_testcase",...key("day"),...key("query")};
  const policy=Buffer.from(JSON.stringify({...study,schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:reviewed}));
  const digest=hash(policy);
  const current={...env(),GITHUB_EVENT_NAME:"schedule",
   GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-private-later-enrollment.yml@refs/heads/main",
   P5_CD_GH_PRE_MODE:"PHASE6_APPROVED",P5_CD_GH_PHASE5_CANARY_APPROVED:"0",
   V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE6_PROCESS_ARMED:"0",
   P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",
   P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:code,P5_CD_GH_PRE_APPROVED_CODE_SHA:reviewed,
   P5_CD_GH_CODE_LINEAGE_VERIFIED:code+":"+reviewed,V39_P5_RELEASE_SHA256:h,
   P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(trust)).toString("base64"),
   P6_NONPAID_DAILY_POLICY_BASE64:policy.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:digest,
   P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"v39.nonpaid-pre-enroll.v1:"+code+":"+digest,
   P6_PRIVATE_LATER_ENROLL_ENTRYPOINT:"1",P6_PRIVATE_LATER_ENROLL_ENABLED:"1",P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED:"1",
   P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM:"REGISTER_CURRENT_SIGNED_LATER_DAY_NO_PROVIDER"};
  expect(requireP5CdGithubPreparePrivateDayScope(current).gate).toMatchObject({releaseMode:"PHASE6_APPROVED",providerCalls:0});
  for(const delta of [{P6_INDEPENDENT_NONPAID_PRE_APPROVAL:""},{P5_CD_GH_PRE_STOP:"1"},
   {P5_CD_GH_CODE_LINEAGE_VERIFIED:"wrong"},{P5_V39_PREPARE_DATABASE_URL:"postgresql://neondb_owner:ci@ep-test.neon.tech/neondb"}])
   expect(()=>requireP5CdGithubPreparePrivateDayScope({...current,...delta})).toThrow();
  expect(()=>requireP5CdGithubPrepareAdmission({...current,GITHUB_EVENT_NAME:"workflow_dispatch",P5_CD_GH_PRE_ROSTER_SHA256:h})).toThrow();
 });
});

describe("UV022 protected later PREPARE rollout selection (no provider, no DB)",()=>{
 it("keeps legacy scheduled runner until BOTH reviewed role-plan settings exist",()=>{
  expect(selectUv022LaterEnrollmentRuntime({})).toBe("LEGACY");
  expect(selectUv022LaterEnrollmentRuntime({UV022_PROTECTED_ROLE_PLAN_BASE64:"",UV022_PROTECTED_ROLE_PLAN_SHA256:""})).toBe("LEGACY");
  expect(selectUv022LaterEnrollmentRuntime({UV022_PROTECTED_ROLE_PLAN_BASE64:"signed-fixture",UV022_PROTECTED_ROLE_PLAN_SHA256:"a".repeat(64)})).toBe("UV022");
 });
 it("rejects partial rollout rather than reusing legacy after a configured UV022 failure",()=>{
  expect(()=>selectUv022LaterEnrollmentRuntime({UV022_PROTECTED_ROLE_PLAN_BASE64:"signed-fixture"})).toThrow("HOLD_UV022_PREPARE_ROLE_PLAN_PARTIAL_NO_FALLBACK");
  expect(()=>selectUv022LaterEnrollmentRuntime({UV022_PROTECTED_ROLE_PLAN_SHA256:"b".repeat(64)})).toThrow("HOLD_UV022_PREPARE_ROLE_PLAN_PARTIAL_NO_FALLBACK");
  expect(()=>selectUv022LaterEnrollmentRuntime({UV022_PROTECTED_ROLE_PLAN_BASE64:"",UV022_PROTECTED_ROLE_PLAN_SHA256:"b".repeat(64)})).toThrow();
  expect(()=>selectUv022LaterEnrollmentRuntime({UV022_PROTECTED_ROLE_PLAN_BASE64:"signed-fixture",UV022_PROTECTED_ROLE_PLAN_SHA256:""})).toThrow();
 });
});
