import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {isP6IndependentNonpaidPreEnrollmentApproved as admitted,isP6IndependentNonpaidPreExecutionApproved as executeApproved,createP6IndependentNonpaidT24SingletonEnv as singleton} from "../server/lib/disruption/phase6IndependentNonpaidPreEnrollment_v39.mjs";
import {P6_PHASE5B_REVIEWED_POLICY_ANCHOR as reviewed} from "../server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs";
import {loadP6LaterCalendarWindows,loadP6CurrentEnrollmentCalendarWindows,loadP6CurrentPreCalendarWindows,loadP6CurrentT24CalendarWindows,selectP6LaterCalendarDueDays} from "../server/lib/disruption/phase6LaterCalendarDueDays_v39.mjs";

const hash=b=>createHash("sha256").update(b).digest("hex");
const head="a".repeat(40),manifest="b".repeat(64),calendar="c".repeat(64),release="d".repeat(64),rights="e".repeat(64);
function key(lane){
 const {publicKey}=generateKeyPairSync("ed25519");
 return {[lane+"ReviewerPublicKeyPem"]:publicKey.export({type:"spki",format:"pem"}),[lane+"ReviewerFingerprintSha256"]:hash(publicKey.export({type:"spki",format:"der"}))};
}
const trust={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:"phase6_private_reader_login_testcase",
 reviewedCodeSha:reviewed,manifestSha256:manifest,calendarSha256:calendar,releaseSha256:release,rightsSha256:rights,...key("day"),...key("query")};
const plans=new Map();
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
 delegatedDailyPacketProductionApproved:true,approvedCodeSha:reviewed,manifestSha256:manifest,calendarSha256:calendar,releaseSha256:release,rightsSha256:rights,
 dayPlanSha256s,validFromUtc:"2035-01-01T00:00:00.000Z",validUntilUtc:"2035-03-01T00:00:00.000Z"}));
const digest=hash(policy),approval="v39.nonpaid-pre-enroll.v1:"+head+":"+digest;
function fixture(lane,event="schedule"){
 const t24=lane==="T24";
 return {PATH:process.env.PATH??"/usr/bin:/bin",GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/main",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-private-later-enrollment.yml@refs/heads/main",
  GITHUB_EVENT_NAME:event,GITHUB_ACTOR:"HKcode22",GITHUB_TRIGGERING_ACTOR:"HKcode22",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:head,
  P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head,P5_CD_GH_PRE_APPROVED_CODE_SHA:reviewed,
  V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",
  P5_CD_GH_PRE_MODE:"PHASE6_APPROVED",P5_CD_GH_PHASE5_CANARY_APPROVED:"0",V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
  ADB_AUTO_COLLECT:"0",P5_CD_GH_PRE_STOP:"0",P5_CD_GH_PRE_ARMED:"1",P5_CD_GH_PREPARE_ARMED:"1",P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED:"1",
  P5_CD_GH_PREPARE_CONFIRM:"REGISTER_ONE_ALREADY_BOUND_SOURCE_FLIGHT_NO_PROVIDER",
  P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM:event==="schedule"?"REGISTER_CURRENT_SIGNED_"+lane+"_DAY_NO_PROVIDER":"ENROLL_DUE_CURRENT_SIGNED_"+lane+"_NO_PROVIDER",
  V39_P5_MANIFEST_SHA256:manifest,V39_P5_RELEASE_SHA256:release,V39_P5_RIGHTS_SHA256:rights,P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",
  P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(trust)).toString("base64"),
  P6_NONPAID_DAILY_POLICY_BASE64:policy.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:digest,
  P6_INDEPENDENT_NONPAID_PRE_APPROVAL:approval,
  ...(t24?{P5_CD_GH_REGISTER_HORIZON:"T-24h",P6_PRIVATE_T24_ENROLL_ENABLED:"1",P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED:"1",
   P5_CD_GH_T24_PREPARE_APPROVED:"1",P5_CD_GH_T24_WITNESS_APPROVED:"1"}:
   {P6_PRIVATE_LATER_ENROLL_ENTRYPOINT:"1",P6_PRIVATE_LATER_ENROLL_ENABLED:"1",P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED:"1"})};
}
const yaml=readFileSync(".github/workflows/phase6-private-later-enrollment.yml","utf8");
const gates=yaml.split("      - name: STOP before opening any DB session\n        run: |\n").slice(1)
 .map(part=>part.split("\n      - uses:")[0].split("\n").map(l=>l.replace(/^ {10}/,"")).join("\n"));
const run=(gate,env)=>spawnSync("bash",["-c",gate],{env,encoding:"utf8"});
const read=path=>plans.get(path);
for(const [i,lane] of ["LATER","T24"].entries()){
 test(lane+" reviewed current enrollment and original calendar; actual shell gate",()=>{
  const e=fixture(lane),manual=fixture(lane,"workflow_dispatch");
  assert.equal(admitted(e,lane),true);
  assert.equal(admitted(manual,lane),true);
  assert.equal(admitted(e,lane==="T24"?"LATER":"T24"),false);
  const reviewedCalendar=loadP6LaterCalendarWindows(e,trust,read,lane);
  assert.deepEqual(reviewedCalendar,loadP6CurrentEnrollmentCalendarWindows(manual,trust,read,lane));
  assert.deepEqual(reviewedCalendar,loadP6LaterCalendarWindows({...e,V39_PHASE6_PROCESS_ARMED:"1"},trust,read,lane));
  assert.deepEqual(selectP6LaterCalendarDueDays(reviewedCalendar,"2035-01-01T00:01:00.000Z"),{dayIndices:[1,2],deferredDays:29});
  assert.equal(gates.length,2);
  const result=run(gates[i],e);
  assert.equal(result.status,0,result.stderr);
  assert.equal(run(gates[i],manual).status,0);
  assert.equal(run(gates[i],{...e,V39_PHASE6_PROCESS_ARMED:"1",P6_INDEPENDENT_NONPAID_PRE_APPROVAL:""}).status,0);
  const refusal=run(gates[i],{...e,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:""});
  assert.equal(refusal.status,2);
  assert.equal(refusal.stderr.trim(),"HOLD_P6_LITERAL_GATE_V39_PHASE6_PROCESS_ARMED");
  assert.equal(run(gates[i],{...e,P5_CD_GH_PRE_STOP:"1"}).status,2);
 });
 test(lane+" refuses mixed paid scope, stale review, policy drift, arbitrary day, replay, or credentials",()=>{
  const e=fixture(lane);
  const refused=[
   {P6_INDEPENDENT_NONPAID_PRE_APPROVAL:""},{P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"1"},
   {GITHUB_SHA:"f".repeat(40)},{P6_NONPAID_DAILY_POLICY_SHA256:"f".repeat(64)},
   {P6_NONPAID_DAILY_POLICY_BASE64:Buffer.from("tampered").toString("base64")},
   {P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:"invalid"},{V39_P5_RIGHTS_SHA256:"f".repeat(64)},
   {GITHUB_RUN_ATTEMPT:"2"},{GITHUB_REF:"refs/heads/other"},{GITHUB_WORKFLOW_REF:"other"},
   {GITHUB_EVENT_NAME:"pull_request"},{GITHUB_EVENT_NAME:"workflow_dispatch"},
   {V39_PHASE6_PROCESS_ARMED:""},{V39_PHASE6_OWNER_APPROVED:"1"},
   {P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"},{P6_PRIVATE_POST_PARENT_ENABLED:"true"},
   {P6_PRIVATE_POST_PARENT_ENABLED:""},{P5_AUTO_SOURCE_DISPATCH_ENABLED:"true"},
   {P5_POST_AUTO_DISPATCH_ENABLED:"true"},{P5_CD_GH_PRE_STOP:"1"},
   {P5_CD_GH_PRE_ARMED:"0"},{P5_CD_GH_PREPARE_ARMED:"0"},
   {P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED:"0"},{V39_PHASE5_FREEZE_SIGNED:"0"},
   {V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},{AERODATABOX_API_KEY:"test"},
   {RAPIDAPI_KEY:"test"},{DATABASE_URL:"test"},{P5_V39_PRE_DATABASE_URL:"test"},
   {P6_PRIVATE_PUBLISHER_DATABASE_URL:"test"},{NODE_TLS_REJECT_UNAUTHORIZED:"0"},
   {P6_PRIVATE_LATER_RUN_DAYS:"1"},{P6_PRIVATE_T24_RUN_DAYS:"1"},
   {P6_PRIVATE_CURRENT_PRE_DISPATCH_CONFIRM:"RUN_CURRENT_SIGNED_PRE_TICK_NO_PROVIDER"},
   {P6_PRIVATE_CURRENT_T24_DISPATCH_CONFIRM:"RUN_CURRENT_SIGNED_T24_WITH_WITNESS_NO_PROVIDER"},
   {[lane==="T24"?"P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED":"P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED"]:"0"}
  ];
  for(const delta of refused)assert.equal(admitted({...e,...delta},lane),false,JSON.stringify(delta));
  assert.equal(admitted({...fixture(lane,"workflow_dispatch"),GITHUB_TRIGGERING_ACTOR:"other"},lane),false);
  assert.throws(()=>loadP6LaterCalendarWindows({...e,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:""},trust,read,lane),/EXPLICIT_SCHEDULE_SCOPE_REQUIRED/);
  assert.throws(()=>loadP6LaterCalendarWindows(e,trust,()=>Buffer.from("drift"),lane),/DAY_PLAN_HASH_DRIFT/);
 });
}
test("enrollment approval cannot authorize PRE execution calendar entry points",()=>{
 const e={...fixture("LATER"),P5_CD_GH_PRIVATE_LATER_MODE:"PRIVATE_CURRENT_SCHEDULE",
  P5_CD_GH_PRIVATE_CURRENT_APPROVED:"1",P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"1"};
 assert.throws(()=>loadP6CurrentPreCalendarWindows(e,trust,()=>{throw Error("must not read");}),/EXPLICIT_SCHEDULE_SCOPE_REQUIRED/);
 const t={...fixture("T24"),P6_PRIVATE_T24_EXECUTION_ENABLED:"1",P5_CD_GH_T24_SCHEDULE_ENABLED:"1"};
 assert.throws(()=>loadP6CurrentT24CalendarWindows(t,trust,()=>{throw Error("must not read");}),/EXPLICIT_SCHEDULE_SCOPE_REQUIRED/);
});

const preservation="v39.nonpaid-pre-preservation.v1:"+head+":"+digest;
function executionFixture(lane,event="schedule"){
 const e=fixture(lane,event);
 delete e.P6_PRIVATE_LATER_ENROLL_ENTRYPOINT;
 delete e.P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM;
 delete e.P5_CD_GH_PREPARE_CONFIRM;
 delete e.P5_CD_GH_REGISTER_HORIZON;
 delete e.P5_CD_GH_PREPARE_ARMED;
 delete e.P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED;
 const t24=lane==="T24";
 return {...e,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:preservation,
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/"+(t24?"phase5-cd-github-one-queued-t24-witness-main-manual.yml":"phase5-cd-github-bounded-pre-tick.yml")+"@refs/heads/main",
  P5_CD_GH_PRE_CONFIRM:"ONE_SIGNED_SOURCE_BOUND_CD_PRE_NO_PROVIDER",
  AERODATABOX_API_KEY:"",AERODATABOX_WEBHOOK_SECRET:"",DATABASE_URL:"",V39_DATABASE_RUNTIME_URL:"",V39_P5_SOURCE_DATABASE_URL:"",
  P5_CD_GH_PRE_ROSTER_PATH:"",P5_CD_GH_PRE_ROSTER_SHA256:"",
  P5_V39_PRE_DATABASE_URL:"postgresql://phase5_p30_pre_login_20261107:ci@ep-test.neon.tech/neondb?sslmode=require",
  P6_PRIVATE_READER_DATABASE_URL:"postgresql://phase6_private_reader_login_testcase:ci@ep-test.neon.tech/neondb?sslmode=require",
  P6_PRIVATE_CURRENT_PRE_DISPATCH_CONFIRM:!t24&&event==="workflow_dispatch"?"RUN_CURRENT_SIGNED_PRE_TICK_NO_PROVIDER":"",
  P6_PRIVATE_CURRENT_T24_DISPATCH_CONFIRM:t24&&event==="workflow_dispatch"?"RUN_CURRENT_SIGNED_T24_WITH_WITNESS_NO_PROVIDER":"",
  ...(t24?{P6_PRIVATE_T24_EXECUTION_ENABLED:"1",P5_CD_GH_T24_SCHEDULE_ENABLED:"1",P5_CD_GH_T24_WITNESS_APPROVED:"1",
    P5_CD_GH_T24_ONE_FLIGHT_CONFIRM:"ONE_REVIEWED_SOURCE_QUEUED_T24_PRE_AND_INDEPENDENT_WITNESS_NO_PROVIDER"}:
   {P5_CD_GH_PRE_SCHEDULE_ENABLED:"1",P5_CD_GH_PRIVATE_LATER_MODE:"PRIVATE_CURRENT_SCHEDULE",
    P5_CD_GH_PRIVATE_CURRENT_APPROVED:"1",P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"1",P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED:"1"})};
}
const executionWorkflow={
 LATER:[".github/workflows/phase5-cd-github-bounded-pre-tick.yml","STOP gate before dependencies and before any database connection"],
 T24:[".github/workflows/phase5-cd-github-one-queued-t24-witness-main-manual.yml","Separate STOP-default T24 current registry scheduler"]
};
function actualExecutionShell(lane){
 const [path,name]=executionWorkflow[lane],src=readFileSync(path,"utf8"),start=src.indexOf("      - name: "+name);
 const runStart=src.indexOf("        run: |\n",start)+"        run: |\n".length,stop=src.indexOf("\n      - uses:",runStart);
 assert(start>=0&&runStart>start&&stop>runStart);
 return src.slice(runStart,stop).split("\n").map(l=>l.replace(/^ {10}/,"")).join("\n");
}
for(const lane of ["LATER","T24"]){
 test(lane+" current preservation uses exact independent approval, not enrollment approval",()=>{
  const e=executionFixture(lane),manual=executionFixture(lane,"workflow_dispatch");
  const load=lane==="T24"?loadP6CurrentT24CalendarWindows:loadP6CurrentPreCalendarWindows;
  assert.equal(executeApproved(e,lane),true);assert.equal(executeApproved(manual,lane),true);
  assert.equal(admitted({...e,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:preservation},lane),false);
  assert.deepEqual(load(e,trust,read),load({...e,V39_PHASE6_PROCESS_ARMED:"1"},trust,read));
  assert.deepEqual(load(e,trust,read),load(manual,trust,read));
  assert.throws(()=>loadP6LaterCalendarWindows(e,trust,read,lane),/EXPLICIT_SCHEDULE_SCOPE_REQUIRED/);
  const gate=actualExecutionShell(lane);
  for(const x of [e,manual]){const a=run(gate,x);assert.equal(a.status,0,a.stderr);}
  for(const delta of [{P6_INDEPENDENT_NONPAID_PRE_APPROVAL:approval},{P6_INDEPENDENT_NONPAID_PRE_APPROVAL:""},
    {GITHUB_RUN_ATTEMPT:"2"},{P5_CD_GH_PRE_STOP:"1"},{P6_PRIVATE_POST_PARENT_ENABLED:"true"},
    {P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"},{P5_CD_GH_PRE_ROSTER_SHA256:rights},
    {P5_CD_GH_QUEUED_T24_EXECUTE:"1"},{P5_V39_PREPARE_DATABASE_URL:"test"},
    {P5_CD_GH_PRIVATE_DAY:"1"},{RAPIDAPI_KEY:"test"},{V39_PHASE6_OWNER_APPROVED:"1"},
    {P6_NONPAID_DAILY_POLICY_SHA256:rights}])assert.equal(executeApproved({...e,...delta},lane),false,JSON.stringify(delta));
  const refused=run(gate,{...e,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:approval});
  assert.equal(refused.status,2);assert.match(refused.stderr,/HOLD_P6_LITERAL_GATE_V39_PHASE6_PROCESS_ARMED/);
 });
}
test("T24 private singleton cannot be supplied as an environment or replayed by copying",()=>{
 const parent=executionFixture("T24"),local=singleton(parent,rights);
 assert.equal(executeApproved(local,"T24"),true);
 assert.equal(executeApproved({...local},"T24"),false);
 assert.equal(executeApproved({...parent,P5_CD_GH_PRE_ROSTER_SHA256:rights},"T24"),false);
 assert.throws(()=>singleton(local,rights),/INDEPENDENT_NONPAID_SCOPE/);
 assert.throws(()=>singleton(executionFixture("LATER"),rights),/INDEPENDENT_NONPAID_SCOPE/);
 local.P5_CD_GH_PRE_ROSTER_SHA256=manifest;assert.equal(executeApproved(local,"T24"),false);
});
