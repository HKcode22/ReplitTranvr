import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {protectedLaterEnrollmentHostApproved,loadUv022EnrollmentCalendar,uv022PrepareExitCode,runUv022CurrentLaterEnrollment,checkUv022EnrollmentAdmission,createUv022AdmittedEnrollmentPools} from "../scripts/uv022-prepare-runtime.mjs";
const hash=x=>createHash("sha256").update(x).digest("hex");
test("C009/F026: exact current enrollment host, no paid or PRE capabilities, no replay",async()=>{
 const e={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-private-later-enrollment.yml@refs/heads/main",GITHUB_JOB:"enroll-current-signed-day",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"49783650060",GITHUB_SHA:"a".repeat(40),P6_PRIVATE_LATER_ENROLL_ENTRYPOINT:"1",P6_PRIVATE_LATER_ENROLL_ENABLED:"1",P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED:"1",GITHUB_EVENT_NAME:"schedule",P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM:"REGISTER_CURRENT_SIGNED_LATER_DAY_NO_PROVIDER",ADB_AUTO_COLLECT:"0",P5_CD_GH_PRE_STOP:"0",P5_CD_GH_PREPARE_ARMED:"1",P5_CD_GH_PRE_ARMED:"1"};
 assert.equal(protectedLaterEnrollmentHostApproved(e),true);
 assert.equal(protectedLaterEnrollmentHostApproved({...e,GITHUB_EVENT_NAME:"workflow_dispatch",P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM:"ENROLL_DUE_CURRENT_SIGNED_LATER_NO_PROVIDER"}),true);
 for(const x of [{NODE_TLS_REJECT_UNAUTHORIZED:"0"},{GITHUB_JOB:"enroll-current-signed-t24-day"},{GITHUB_RUN_ATTEMPT:"2"},{P5_CD_GH_PRE_STOP:"1"},{P6_PRIVATE_LATER_RUN_DAYS:"1"},{P5_V39_PRE_DATABASE_URL:"forbidden"},{AERODATABOX_API_KEY:"forbidden"},{GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart"}])assert.equal(protectedLaterEnrollmentHostApproved({...e,...x}),false);
 await assert.rejects(runUv022CurrentLaterEnrollment(e,{}),/PROTECTED_OWNER/);
 const cli=spawnSync(process.execPath,["scripts/uv022-prepare-runtime.mjs"],{encoding:"utf8",env:{PATH:process.env.PATH}});
 assert.equal(cli.status,2);assert.match(cli.stderr,/UV022_PREPARE_PROTECTED_OWNER_REQUIRED/);
});
test("F026/F033: current calendar loads exactly 31 existing independently pinned day plans",()=>{
 const plans=Array.from({length:31},(_,i)=>Buffer.from(JSON.stringify({runDayIndex:i+1,padding:"fixture".repeat(20)})));
 const b=Buffer.from(JSON.stringify({dayPlanSha256s:plans.map((x,i)=>({runDayIndex:i+1,sha256:hash(x)}))})),env={P6_NONPAID_DAILY_POLICY_BASE64:b.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:hash(b)};
 const seen=[],read=path=>{seen.push(path);return plans[Number(path.slice(-7,-5))-1]};
 assert.deepEqual(loadUv022EnrollmentCalendar(env,read).dayPlans,plans);
 assert.deepEqual(loadUv022EnrollmentCalendar(env,plans).dayPlans,plans,
  "reviewed owner can supply original pinned bytes without checking out old main");
 const snapshot=loadUv022EnrollmentCalendar(env,plans);
 assert.notEqual(snapshot.dayPlans[0],plans[0],
  "runtime cannot retain mutable caller-owned bytes after SHA validation");
 const prior=Buffer.from(snapshot.dayPlans[0]);
 const initial=plans[0][0];plans[0][0]=initial^1;
 assert.deepEqual(snapshot.dayPlans[0],prior);
 plans[0][0]=initial;
 assert.throws(()=>loadUv022EnrollmentCalendar(env,plans.slice(0,30)),/CALENDAR_SOURCE/);
 assert.throws(()=>loadUv022EnrollmentCalendar(env,plans.map((x,i)=>i===20?
  Buffer.from("mutated original"):x)),/CALENDAR_DAY_PIN/);
 assert.throws(()=>loadUv022EnrollmentCalendar(env,Array(31).fill(null)),/CALENDAR_DAY_PIN/);
 assert.equal(seen.length,31);assert.match(seen[0],/phase6-source-day-01.json$/);
 assert.throws(()=>loadUv022EnrollmentCalendar(env,()=>Buffer.from("changed")),/CALENDAR_DAY_PIN/);
 assert.throws(()=>loadUv022EnrollmentCalendar({...env,P6_NONPAID_DAILY_POLICY_SHA256:"b".repeat(64)},read),/CALENDAR_BYTES/);
 assert.equal(uv022PrepareExitCode({status:"ENROLLMENT_TICK_COMPLETE",newlyRegistered:1}),0);
 assert.equal(uv022PrepareExitCode({status:"ENROLLMENT_TICK_COMPLETE",rosterHeldDomains:1}),2);
 assert.equal(uv022PrepareExitCode({status:"ENROLLMENT_ACK_UNKNOWN_EXACT_RECONCILIATION_REQUIRED"}),2);
});


test("F026/F048: enrollment rechecks STOP and owner scope after catalog commissioning",async()=>{
 const controller=new AbortController();let pinned=true,calls=0;
 const check=commission=>checkUv022EnrollmentAdmission({signal:controller.signal,scopeStillPinned:()=>pinned,commission});
 assert.equal(await check(async()=>true),true);
 assert.equal(await check(async()=>{calls++;pinned=false;return true}),false);
 assert.equal(await check(async()=>{calls++;return true}),false);
 assert.equal(calls,1);
 pinned=true;
 assert.equal(await check(async()=>{controller.abort();return true}),false);
});


test("S004/S010/S022: native enrollment reuses admitted role URLs without a new plan or secret",async()=>{
 const reader="phase6_private_reader_login_fixture",prepare="phase5_p30_prepare_login_20261107";
 const url=(login,host)=>"postgresql://"+login+":fixture@"+host+"/neondb?sslmode=require";
 const a="ep-fixture.us-east-2.aws.neon.tech",z="ep-fixture-pooler.us-east-2.aws.neon.tech";
 const ctx={readerUrl:url(reader,a),scoped:{databaseUrl:url(prepare,a)},trust:{expectedReaderSessionLogin:reader}};
 const pools=createUv022AdmittedEnrollmentPools(ctx);
 assert.notEqual(pools.readerPool,pools.preparePool);await pools.close();
 assert.throws(()=>createUv022AdmittedEnrollmentPools({...ctx,scoped:{databaseUrl:url(prepare,"ep-other.us-east-2.aws.neon.tech")}}),/OWNER_ENDPOINT/);
 assert.throws(()=>createUv022AdmittedEnrollmentPools({...ctx,scoped:{databaseUrl:url(prepare,z)}}),/OWNER_ENDPOINT/);
 assert.throws(()=>createUv022AdmittedEnrollmentPools({...ctx,scoped:{databaseUrl:url(reader,z)}}),/OWNER_ENDPOINT/);
 assert.throws(()=>createUv022AdmittedEnrollmentPools({...ctx,readerUrl:url(reader,z),scoped:{databaseUrl:url(prepare,z)}}),/OWNER_ENDPOINT/);
 assert.throws(()=>createUv022AdmittedEnrollmentPools({...ctx,readerUrl:ctx.readerUrl.replace("sslmode=require","sslmode=disable")}),/ROLE_CONNECTION_REFUSED/);
});

test("I439/T436: PREPARE reuses existing Replit-managed restricted PostgreSQL endpoint, not Neon-only infrastructure",async()=>{
 const reader="phase6_private_reader_login_fixture",prepare="phase5_p30_prepare_login_20261107";
 const url=(login,host,db="travnr",query="?sslmode=require")=>
  "postgresql://"+login+":fixture@"+host+"/"+db+query;
 const host="postgres.travnr-replit.example.com",other="postgres-other.travnr-replit.example.com";
 const ctx={readerUrl:url(reader,host),scoped:{databaseUrl:url(prepare,host)},
  trust:{expectedReaderSessionLogin:reader}};
 const pools=createUv022AdmittedEnrollmentPools(ctx);
 assert.notEqual(pools.readerPool,pools.preparePool);
 await pools.close();
 // Different server and different database are BOTH real credential drift.
 for(const bad of [
  {...ctx,scoped:{databaseUrl:url(prepare,other)}},
  {...ctx,scoped:{databaseUrl:url(prepare,host,"anotherdb")}},
  {...ctx,readerUrl:url(reader,host,"anotherdb")},
  {...ctx,scoped:{databaseUrl:url(prepare,"localhost")}},
  {...ctx,scoped:{databaseUrl:url(prepare,"127.0.0.1")}},
  {...ctx,scoped:{databaseUrl:url(prepare,"pg-pooler.travnr.example.com")}},
  {...ctx,scoped:{databaseUrl:url(prepare,host,"travnr")+ "#altered"}},
  {...ctx,scoped:{databaseUrl:url(prepare,host,"travnr","?sslmode=disable")}},
  {...ctx,scoped:{databaseUrl:url(prepare,host,"travnr","?sslmode=require&sslmode=disable")}}
 ])assert.throws(()=>createUv022AdmittedEnrollmentPools(bad),/UV022_(?:PREPARE_RUNTIME_OWNER_ENDPOINT|ROLE_CONNECTION_REFUSED)/);
 const alternative={...ctx,readerUrl:url(reader,host,"other_database"),
  scoped:{databaseUrl:url(prepare,host,"other_database")}};
 const valid=createUv022AdmittedEnrollmentPools(alternative);
 await valid.close();
});
