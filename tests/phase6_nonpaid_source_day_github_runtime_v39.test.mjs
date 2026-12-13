import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {requireHostedDay8PausedScope,requireHostedDay8StagedClaimScope} from "../scripts/v39_phase6_day08_plan_preflight.mjs";
import {admitP6NonpaidSourceDayGithub,loadP6ReviewedDayPlans,selectP6NonpaidSourceDay,projectP6ConditionalPolicyCustody,readP6NonpaidCalendarSnapshot,readP6NonpaidIndexSnapshot,readP6ConditionalCommitmentReview,admitP6HostedDay8Preparation,hostedDay8PreparationWindow,admitP6HostedBudgetCatalog,projectP6HostedBudgetCatalog,readP6HostedBudgetCatalog,HOSTED_BUDGET_COLUMNS,HOSTED_BUDGET_ROLES,HOSTED_BUDGET_CATALOG_SQL,HOSTED_BUDGET_CATALOG_CONFIRM,HOSTED_BUDGET_LEDGER_CONFIRM,HOSTED_T24_PRESERVATION_CONFIRM,HOSTED_CURRENT_LEDGER_CONFIRM}
 from "../scripts/v39_phase6_nonpaid_source_day_github_runtime_v39.mjs";
const h=b=>createHash("sha256").update(b).digest("hex"),sha=c=>c.repeat(64),code="f".repeat(40);
const fp=k=>h(k.export({format:"der",type:"spki"}));
const pem=k=>k.export({format:"pem",type:"spki"}).toString();
const priv=k=>Buffer.from(k.export({format:"pem",type:"pkcs8"})).toString("base64");
const now=Date.parse("2030-01-01T00:00:00.000Z"),iso=t=>new Date(t).toISOString();
function fixture(manifest=sha("a"),codeOverride=code){
 const code=codeOverride;
 const q=generateKeyPairSync("ed25519"),r=generateKeyPairSync("ed25519"),d=generateKeyPairSync("ed25519");
 const files=Array.from({length:31},(_,i)=>{
  const day=i+1,first=iso(now+(i+1)*3600000);
  return Buffer.from(JSON.stringify({schema:"v39.phase6.reviewed-future-day-source-plan.v1",runDayIndex:day,
   expectedServiceStartUtc:iso(now+(i+25)*3600000),
   templates:Array.from({length:12},()=>({runDayIndex:day,scheduledRequestUtc:first,serviceWindowEndUtc:iso(now+(i+26)*3600000)}))}));
 });
 const stable={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:"phase6_private_reader_login_ci_runtime",
  reviewedCodeSha:code,manifestSha256:manifest,calendarSha256:sha("b"),releaseSha256:sha("c"),rightsSha256:sha("d"),
  dayReviewerFingerprintSha256:fp(r.publicKey),dayReviewerPublicKeyPem:pem(r.publicKey),
  queryReviewerFingerprintSha256:fp(q.publicKey),queryReviewerPublicKeyPem:pem(q.publicKey)};
 const pins={approvedCodeSha:code,manifestSha256:stable.manifestSha256,calendarSha256:stable.calendarSha256,
  releaseSha256:stable.releaseSha256,rightsSha256:stable.rightsSha256,configSha256:sha("1"),frameSha256:sha("2"),
  providerContractSha256:sha("3"),reviewedCategoryBudgetSha256:sha("4"),expectedPrepareRole:"phase5_fids_prepare_prod_20261107",
  budgetReleaseMode:"COST_UPPER_BOUND",reviewed31DaySourceRequestGridSha256:null,reviewedCostEnvelopeSha256:sha("5"),
  validFromUtc:iso(now-3600000),validUntilUtc:iso(now+48*3600000)};
 const daily={...pins,schema:"v39.phase6.delegated-daily-source-review-policy.v1",
  delegatedDailyPacketProductionApproved:true,dayPlanSha256s:files.map((b,i)=>({runDayIndex:i+1,sha256:h(b)}))};
 const signing={...pins,schema:"v39.phase6.delegated-source-review-policy.v1",delegatedAutomatedSourceSigningApproved:true,
  queryReviewerFingerprintSha256:fp(q.publicKey),registryReviewerFingerprintSha256:fp(r.publicKey)};
 const bytes=x=>Buffer.from(JSON.stringify(x)),dailyBytes=bytes(daily),signingBytes=bytes(signing);
 const reviewed={schema:"v39.phase6.approved-nonpaid-source-transport-trust.v1",independentTransportAndSigningScopeApproved:true,
  reviewedMainSha:code,dailyPolicySha256:h(dailyBytes),signingPolicySha256:h(signingBytes),
  expectedReaderSessionLogin:stable.expectedReaderSessionLogin,expectedPublisherSessionLogin:"phase6_private_publisher_login_ci_runtime",
  maximumDailyReviewRetentionHours:48,minimumPreparationLeadMinutes:30,maximumPreparationLookaheadMinutes:180,
  dailyReviewerFingerprintSha256:fp(d.publicKey),dailyReviewerPublicKeyPem:pem(d.publicKey)};
 const fakeUrl=login=>"postgresql://"+login+":test-only@ep-test.us-west-2.aws.neon.tech/neondb?sslmode=require";
 const env={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
  GITHUB_EVENT_NAME:"schedule",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:code,P6_NONPAID_SOURCE_APPROVED_MAIN_SHA:code,
  P6_NONPAID_SOURCE_RUNTIME_APPROVED:"1",V39_P5_PREPARE_OWNER_APPROVED:"1",V39_PHASE5_FREEZE_SIGNED:"1",
  V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0",
  P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",
  P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:bytes(stable).toString("base64"),
  V39_P5_MANIFEST_SHA256:stable.manifestSha256,V39_P5_CALENDAR_HASH:stable.calendarSha256,
  V39_P5_CONFIG_HASH:pins.configSha256,V39_P5_FRAME_HASH:pins.frameSha256,V39_P5_PROVIDER_CONTRACT_SHA256:pins.providerContractSha256,
  V39_P5_RELEASE_SHA256:stable.releaseSha256,V39_P5_RIGHTS_SHA256:stable.rightsSha256,
  P6_NONPAID_DAILY_POLICY_BASE64:dailyBytes.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:h(dailyBytes),
  P6_NONPAID_SIGNING_POLICY_BASE64:signingBytes.toString("base64"),P6_NONPAID_SIGNING_POLICY_SHA256:h(signingBytes),
  P6_NONPAID_TRANSPORT_TRUST_BASE64:bytes(reviewed).toString("base64"),P6_NONPAID_TRANSPORT_TRUST_SHA256:h(bytes(reviewed)),
  P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64:priv(d.privateKey),P6_NONPAID_QUERY_REVIEWER_PRIVATE_KEY_BASE64:priv(q.privateKey),
  P6_NONPAID_REGISTRY_REVIEWER_PRIVATE_KEY_BASE64:priv(r.privateKey),
  P5_V39_PREPARE_DATABASE_URL:fakeUrl("phase5_p30_prepare_login_20261107"),
  P6_PRIVATE_READER_DATABASE_URL:fakeUrl(stable.expectedReaderSessionLogin),
  P6_PRIVATE_PUBLISHER_DATABASE_URL:fakeUrl(reviewed.expectedPublisherSessionLogin)};
 const read=path=>files[Number(path.match(/day-(\d+)\.json$/)[1])-1];
 const calendar=files.map((_,i)=>({run_day_index:i+1,scheduled_start_utc:iso(now+(i+25)*3600000),
  calendar_hash:pins.calendarSha256,config_hash:pins.configSha256,frame_hash:pins.frameSha256,draw_n:4}));
 const indexes=files.map((_,i)=>({run_day_index:i+1,claim_n:0,index_n:0}));
 return{env,files,read,calendar,indexes};
}
test("real-main exact protected policy admission and no secret serialization",()=>{
 const f=fixture(),a=admitP6NonpaidSourceDayGithub(f.env);
 assert.equal(a.mode,"schedule");assert.equal(a.phase6PaidGo,false);
 assert(!JSON.stringify(a).includes("test-only"));assert(!JSON.stringify(a).includes("policyBytes"));
 assert.equal(loadP6ReviewedDayPlans(a,f.read).length,31);
 for(const change of [{P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false"},{GITHUB_REF:"refs/heads/feature"},
  {GITHUB_RUN_ATTEMPT:"2"},{V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},{AERODATABOX_API_KEY:"not-allowed"},
  {V39_P5_SOURCE_DATABASE_URL:"not-allowed"},{P6_NONPAID_DAILY_POLICY_SHA256:sha("9")},
  {P6_NONPAID_QUERY_REVIEWER_PRIVATE_KEY_BASE64:f.env.P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64},
  {P6_PRIVATE_PUBLISHER_DATABASE_URL:f.env.P6_PRIVATE_PUBLISHER_DATABASE_URL.replace("ep-test.","ep-other.")}])
  assert.throws(()=>admitP6NonpaidSourceDayGithub({...f.env,...change}),/HOLD_P6_NONPAID_SOURCE_DAY_GITHUB_/);
 assert.throws(()=>loadP6ReviewedDayPlans(a,()=>Buffer.from("tampered")),/UNPINNED_APPROVAL_BYTES/);
});
test("select earliest actual eligible day, skip missing draw/indexed metadata, refuse incomplete genesis",()=>{
 const f=fixture(),ctx=admitP6NonpaidSourceDayGithub(f.env),plans=loadP6ReviewedDayPlans(ctx,f.read);
 const run=()=>selectP6NonpaidSourceDay(ctx,plans,f.calendar,f.indexes,iso(now));
 assert.equal(run().selected.runDayIndex,1);
 assert.equal(run().eligibleDayCount,3);
 f.calendar[0].draw_n=3;assert.equal(run().selected.runDayIndex,2);assert.equal(run().missingDraw,1);
 f.indexes[1].claim_n=1;f.indexes[1].index_n=1;assert.equal(run().selected.runDayIndex,3);
 assert.equal(run().alreadyIndexed,1);
 f.indexes[2].claim_n=1;assert.throws(run,/INCOMPLETE_FUTURE_INDEX_GENESIS_NO_REPLAY/);
});
test("manual day exactly bounded; does not implicitly enable recurring schedule",()=>{
 const f=fixture(),ctx=admitP6NonpaidSourceDayGithub({...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",
  P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P6_NONPAID_SOURCE_REQUESTED_DAY:"2",
  P6_NONPAID_SOURCE_CONFIRM:"ONE_APPROVED_PROSPECTIVE_SOURCE_DAY_NONPAID_PREPARE_PUBLISH"});
 const plans=loadP6ReviewedDayPlans(ctx,f.read);
 assert.equal(selectP6NonpaidSourceDay(ctx,plans,f.calendar,f.indexes,iso(now)).selected.runDayIndex,2);
 assert.throws(()=>admitP6NonpaidSourceDayGithub({...f.env,P6_NONPAID_SOURCE_REQUESTED_DAY:"2"}),/NO_EXACT_MANUAL_OR_SCHEDULE_APPROVAL/);
});

test("current SOURCE handoff uses exact prospective calendar, not a caller-selected day",()=>{
 const f=fixture(),e={...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",
  P6_NONPAID_SOURCE_CONFIRM:"PREPARE_PUBLISH_NEXT_DUE_SIGNED_SOURCE_DAY_NO_PROVIDER"};
 const a=admitP6NonpaidSourceDayGithub(e),b=admitP6NonpaidSourceDayGithub(f.env);
 assert.equal(a.mode,"current_dispatch");assert.equal(a.requestedDay,null);
 assert.equal(a.phase6PaidGo,false);
 assert.deepEqual(selectP6NonpaidSourceDay(a,loadP6ReviewedDayPlans(a,f.read),f.calendar,f.indexes,iso(now)),
  selectP6NonpaidSourceDay(b,loadP6ReviewedDayPlans(b,f.read),f.calendar,f.indexes,iso(now)));
 for(const delta of [{P6_NONPAID_SOURCE_REQUESTED_DAY:"2"},{P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false"},
  {P6_NONPAID_SOURCE_CONFIRM:"invalid"},{GITHUB_EVENT_NAME:"schedule"},{V39_PHASE5_FREEZE_SIGNED:"0"},
  {V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},{V39_PHASE6_PROCESS_ARMED:"1"},{AERODATABOX_API_KEY:"forbidden"}])
  assert.throws(()=>admitP6NonpaidSourceDayGithub({...e,...delta}),/HOLD_P6_NONPAID_SOURCE_DAY_GITHUB_/);
});

test("deadline metadata distinguishes already published, missed and partial past genesis from future missing draw",()=>{
 const f=fixture(),ctx=admitP6NonpaidSourceDayGithub(f.env),plans=loadP6ReviewedDayPlans(ctx,f.read);
 const at=iso(now+2*3600000+45*60000);
 // Day 1 successfully indexed; day 2 missed with no genesis; day 3
 // passed its preparation lead with partial genesis; day 4 at risk.
 f.indexes[0].claim_n=1;f.indexes[0].index_n=1;
 f.indexes[2].claim_n=1;f.calendar[3].draw_n=0;
 const r=selectP6NonpaidSourceDay(ctx,plans,f.calendar,f.indexes,at);
 assert.deepEqual(r.missedUnpublishedDays.map(x=>x.runDayIndex),[2]);
 assert.deepEqual(r.pastIncompleteGenesisDays.map(x=>x.runDayIndex),[3]);
 assert.deepEqual(r.atRiskMissingDrawDays.map(x=>x.runDayIndex),[4]);
 assert.equal(r.selected.runDayIndex,5);
 assert.equal(r.tooLate,1);
 assert.equal(r.missedUnpublishedDays[0].preparationDeadlineUtc,iso(now+90*60000));
});
test("exact minimum remains eligible; a completed past index is not a missed day",()=>{
 const f=fixture(),ctx=admitP6NonpaidSourceDayGithub(f.env),plans=loadP6ReviewedDayPlans(ctx,f.read);
 const a=selectP6NonpaidSourceDay(ctx,plans,f.calendar,f.indexes,iso(now+30*60000));
 assert.equal(a.selected.runDayIndex,1);
 assert.equal(a.missedUnpublishedDays.length,0);
 f.indexes[0].claim_n=1;f.indexes[0].index_n=1;
 const b=selectP6NonpaidSourceDay(ctx,plans,f.calendar,f.indexes,iso(now+60*60000+1));
 assert.equal(b.missedUnpublishedDays.length,0);
 assert.equal(b.tooLate,0);
});

test("Day1 recovery is explicit manual Day1 only, with the existing isolated draw role and exact live manifest",()=>{
 const f=fixture("a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e");
 const e={...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",P6_NONPAID_SOURCE_REQUESTED_DAY:"1",
  P6_NONPAID_SOURCE_CONFIRM:"RECOVER_EXACT_DAY1_T6_T90_NO_PROVIDER",V39_P5_EARLY_DRAW_EFFECTIVE_ROLE:"phase5_early_draw_prod20261115",
  V39_P5_EARLY_DRAW_DATABASE_URL:"postgresql://phase5_early_draw_prod20261115:test-only@ep-test.us-west-2.aws.neon.tech/neondb?sslmode=require"};
 const x=admitP6NonpaidSourceDayGithub(e);
 assert.equal(x.mode,"day1_recovery");assert.equal(x.requestedDay,1);assert.equal(x.phase6PaidGo,false);
 assert(!JSON.stringify(x).includes("test-only"));
 for(const delta of [{GITHUB_EVENT_NAME:"schedule"},{P6_NONPAID_SOURCE_REQUESTED_DAY:"2"},
  {V39_P5_EARLY_DRAW_EFFECTIVE_ROLE:"phase5_early_draw_other20261115"},{V39_P5_EARLY_DRAW_DATABASE_URL:""},
  {AERODATABOX_API_KEY:"no"},{V39_PHASE6_PROCESS_ARMED:"1"}])
  assert.throws(()=>admitP6NonpaidSourceDayGithub({...e,...delta}),/HOLD_P6_NONPAID_SOURCE_DAY_GITHUB_/);
 const other=fixture();
 assert.throws(()=>admitP6NonpaidSourceDayGithub({...other.env,GITHUB_EVENT_NAME:"workflow_dispatch",
  P6_NONPAID_SOURCE_REQUESTED_DAY:"1",P6_NONPAID_SOURCE_CONFIRM:e.P6_NONPAID_SOURCE_CONFIRM,
  V39_P5_EARLY_DRAW_EFFECTIVE_ROLE:e.V39_P5_EARLY_DRAW_EFFECTIVE_ROLE,V39_P5_EARLY_DRAW_DATABASE_URL:e.V39_P5_EARLY_DRAW_DATABASE_URL}),/EXACT_EXISTING_DAY1_RECOVERY_ROLE_AND_MANIFEST/);
});

test("approved executable successor preserves all 31 old linked policy digests and signer identities",()=>{
 const old="9c9cddb1aaeb04934d94af2937ee158e6d991f6c",head="7".repeat(40),f=fixture(sha("a"),old);
 const prior=admitP6NonpaidSourceDayGithub(f.env);
 const next=admitP6NonpaidSourceDayGithub({...f.env,GITHUB_SHA:head,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head});
 assert.equal(next.mainSha,head);assert.equal(next.trust.reviewedCodeSha,old);
 assert.deepEqual(next.policyBytes,prior.policyBytes);assert.deepEqual(next.signingPolicyBytes,prior.signingPolicyBytes);
 assert.deepEqual(loadP6ReviewedDayPlans(next,f.read),loadP6ReviewedDayPlans(prior,f.read));
 assert.throws(()=>admitP6NonpaidSourceDayGithub({...f.env,GITHUB_SHA:head}),/HOLD_P6_NONPAID_SOURCE_DAY_GITHUB_/);
});

test("T055 reports nearest future preparation opening/deadline and exact draw/genesis state without changing eligibility",()=>{
 const f=fixture(),ctx=admitP6NonpaidSourceDayGithub(f.env),plans=loadP6ReviewedDayPlans(ctx,f.read);
 const at=iso(now);
 f.indexes[0].claim_n=1;f.indexes[0].index_n=1;
 const p=plans.filter(x=>Date.parse(x.firstRequestUtc)>now+ctx.reviewed.maximumPreparationLookaheadMinutes*60000)[0];
 assert(p);
 f.indexes[p.runDayIndex-1].claim_n=1;
 const a=selectP6NonpaidSourceDay(ctx,plans,f.calendar,f.indexes,at);
 assert.equal(a.nextFuturePreparation.runDayIndex,p.runDayIndex);
 assert.equal(a.nextFuturePreparation.genesisState,"PARTIAL_REQUIRES_REVIEW");
 assert.equal(a.nextFuturePreparation.drawCount,f.calendar[p.runDayIndex-1].draw_n);
 assert.equal(a.nextFuturePreparation.preparationOpensUtc,iso(Date.parse(p.firstRequestUtc)-ctx.reviewed.maximumPreparationLookaheadMinutes*60000));
 assert.equal(a.nextFuturePreparation.preparationDeadlineUtc,iso(Date.parse(p.firstRequestUtc)-ctx.reviewed.minimumPreparationLeadMinutes*60000));
 assert(a.futureOutsideLookaheadCount>0);
 assert.equal(a.missedUnpublishedDays.length,0);
 assert.equal(a.selected.runDayIndex,2);
});


// The actual custody workflow supplies no signer or publisher credential.
// Other modes keep the exact original key/endpoint admission.
const custodyEnv=e=>({...e,P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64:"",
 P6_NONPAID_QUERY_REVIEWER_PRIVATE_KEY_BASE64:"",P6_NONPAID_REGISTRY_REVIEWER_PRIVATE_KEY_BASE64:"",
 P6_PRIVATE_PUBLISHER_DATABASE_URL:""});
test("T102 protected future conditional custody is explicit owner-only, no publication or secret serialization",()=>{
 const f=fixture(),e=custodyEnv({...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",
  P6_NONPAID_SOURCE_CONFIRM:"VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER",P6_NONPAID_SOURCE_REQUESTED_DAY:"5"});
 const ctx=admitP6NonpaidSourceDayGithub(e),plans=loadP6ReviewedDayPlans(ctx,f.read);
 assert.equal(ctx.mode,"conditional_custody");assert.equal(ctx.requestedDay,5);
 const r=projectP6ConditionalPolicyCustody(ctx,plans,f.calendar,f.indexes,iso(now),0,e);
 assert.equal(r.status,"P6_ACTUAL_PROTECTED_CONDITIONAL_POLICY_CUSTODY_READONLY");
 assert.equal(r.prospective.runDayIndex,5);assert.equal(r.prospective.preparedQueryCount,0);
 assert.equal(r.exactThreePolicyDigestsValidated,true);assert.equal(r.exact31PlanPinsValidated,true);
 assert.equal(r.conditionalPolicyFieldState,"ABSENT");assert.equal(r.nativePolicyPresent,false);
 assert.equal(r.publicActorsVerified,false);assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0);assert.equal(r.signaturesIssued,0);
 assert(!JSON.stringify(r).includes("test-only"));assert(!JSON.stringify(r).includes(f.env.P6_NONPAID_DAILY_POLICY_SHA256));
 for(const delta of [{GITHUB_ACTOR:"other"},{P6_NONPAID_SOURCE_REQUESTED_DAY:"4"},{GITHUB_EVENT_NAME:"schedule"},
  {GITHUB_RUN_ATTEMPT:"2"},{AERODATABOX_API_KEY:"forbidden"}])
  assert.throws(()=>admitP6NonpaidSourceDayGithub({...e,...delta}),/HOLD_P6_NONPAID_SOURCE_DAY_GITHUB_/);
 assert.throws(()=>projectP6ConditionalPolicyCustody(ctx,plans,f.calendar,f.indexes,iso(now),1,e),/CONDITIONAL_CUSTODY_NOT_UNSIGNED/);
 assert.throws(()=>projectP6ConditionalPolicyCustody(ctx,plans,f.calendar,f.indexes,iso(now+2*3600000),0,e),/CONDITIONAL_CUSTODY_NOT_UNSIGNED/);
 f.indexes[4].claim_n=1;
 assert.throws(()=>projectP6ConditionalPolicyCustody(ctx,plans,f.calendar,f.indexes,iso(now),0,e),/CONDITIONAL_CUSTODY_NOT_UNSIGNED/);
});

test("S008/S037 T103 calendar and conditional custody share one prepare-role snapshot and refuse uncertain cleanup",async()=>{
 const ctx={mode:"conditional_custody",trust:{manifestSha256:sha("a")},requestedDay:5};
 const calendar=[{run_day_index:5}],count={prepared:0,observed:iso(now+1000),ro:"on"};
 function fake(failAt=[],patch={}){
  const statements=[],releases=[];let connects=0;
  const client={async query(sql,args){
   const step=sql.startsWith("BEGIN")?"begin":sql.startsWith("SET LOCAL")?"timeout":
    sql.includes("AS now")?"clock":sql.includes("FROM clean.adb_phase6_calendar_day")?"calendar":
    sql.includes("FROM clean.phase5_fids_allowed_query_v39")?"prepared":sql==="ROLLBACK"?"rollback":"unexpected";
   statements.push(step);
   if(failAt.includes(step))throw Error("injected "+step);
   if(step==="clock")return {rowCount:1,rows:[{now:iso(now),ro:"on",...patch.clock}]};
   if(step==="calendar"){
    assert.match(sql,/GROUP BY run_day_index/);
    assert.match(sql,/coalesce\(d\.draw_n,0\)::int/);
    assert.match(sql,/ORDER BY c\.run_day_index LIMIT 32/);
    assert.doesNotMatch(sql,/\(SELECT count\(\*\)::int FROM/);
    return {rowCount:1,rows:calendar};
   }
   if(step==="prepared"){
    assert.deepEqual(args,[ctx.trust.manifestSha256,ctx.requestedDay]);
    return {rowCount:1,rows:[{...count,...patch.prepared}]};
   }
  },release(destroy){releases.push(destroy===true?"discard":"reuse");}};
  return {pool:{async connect(){connects++;return client;}},statements,releases,connects:()=>connects};
 }
 let x=fake();
 assert.deepEqual(await readP6NonpaidCalendarSnapshot(x.pool,ctx),{calendar,clock:iso(now),prepared:{count:0,clock:iso(now+1000)}});
 assert.deepEqual(x.statements,["begin","timeout","clock","calendar","prepared","rollback"]);
 assert.equal(x.connects(),1);assert.deepEqual(x.releases,["reuse"]);
 x=fake();
 assert.deepEqual(await readP6NonpaidCalendarSnapshot(x.pool,{mode:"manual"}),{calendar,clock:iso(now),prepared:null});
 assert.deepEqual(x.statements,["begin","timeout","clock","calendar","rollback"]);
 assert.equal(x.connects(),1);assert.deepEqual(x.releases,["reuse"]);
 x=fake(["rollback"]);
 await assert.rejects(readP6NonpaidCalendarSnapshot(x.pool,ctx),/CONDITIONAL_CUSTODY_ROLLBACK_UNVERIFIED/);
 assert.deepEqual(x.statements,["begin","timeout","clock","calendar","prepared","rollback"]);assert.deepEqual(x.releases,["discard"]);
 x=fake(["begin"]);
 await assert.rejects(readP6NonpaidCalendarSnapshot(x.pool,ctx),/injected begin/);
 assert.deepEqual(x.statements,["begin"]);assert.deepEqual(x.releases,["discard"]);
 for(const step of ["timeout","clock","calendar","prepared"]){
  x=fake([step]);
  await assert.rejects(readP6NonpaidCalendarSnapshot(x.pool,ctx),new RegExp("injected "+step));
  assert.equal(x.statements.at(-1),"rollback");assert.deepEqual(x.releases,["reuse"]);
  x=fake([step,"rollback"]);
  await assert.rejects(readP6NonpaidCalendarSnapshot(x.pool,ctx),/CONDITIONAL_CUSTODY_ROLLBACK_UNVERIFIED/);
  assert.equal(x.statements.filter(s=>s==="rollback").length,1);assert.deepEqual(x.releases,["discard"]);
 }
 for(const [patch,error] of [
  [{clock:{ro:"off"}},/NO_ACTUAL_CALENDAR_READONLY/],
  [{prepared:{ro:"off"}},/CONDITIONAL_CUSTODY_PREPARED_READ/],
  [{prepared:{prepared:null}},/CONDITIONAL_CUSTODY_PREPARED_READ/],
  [{prepared:{observed:iso(now-1)}},/CONDITIONAL_CUSTODY_CLOCK_DRIFT/],
  [{prepared:{observed:iso(now+120001)}},/CONDITIONAL_CUSTODY_CLOCK_DRIFT/]
 ]){
  x=fake([],patch);
  await assert.rejects(readP6NonpaidCalendarSnapshot(x.pool,ctx),error);
  assert.equal(x.statements.at(-1),"rollback");assert.deepEqual(x.releases,["reuse"]);
 }
 x=fake(["rollback"]);
 await assert.rejects(readP6NonpaidCalendarSnapshot(x.pool,{mode:"manual"}),/CALENDAR_ROLLBACK_UNVERIFIED/);
 assert.deepEqual(x.releases,["discard"]);
});

test("S037 T103 independent index read has one cleanup attempt and no receipt on uncertain rollback",async()=>{
 const ctx={trust:{expectedReaderSessionLogin:"fixture"}},rows=[{run_day_index:1,claim_n:0,index_n:0}];
 function fake(failAt=[]){
  const statements=[];
  const fail=step=>{statements.push(step);if(failAt.includes(step))throw Error("injected "+step);};
  const reader={async query(sql){
   const step=sql.startsWith("BEGIN")?"begin":sql.startsWith("SET LOCAL")?"timeout":
    sql.includes("FROM generate_series(1,31)")?"index":sql==="ROLLBACK"?"rollback":"unexpected";
   fail(step);if(step==="index"){
    assert.equal((sql.match(/GROUP BY run_day_index/g)||[]).length,2);
    assert.match(sql,/coalesce\(c\.claim_n,0\)::int/);
    assert.match(sql,/coalesce\(i\.index_n,0\)::int/);
    assert.doesNotMatch(sql,/\(SELECT count\(\*\)::int FROM/);
    return {rows};
   }
  }};
  return {reader,statements,readClock:async(client,login)=>{
   assert.equal(client,reader);assert.equal(login,"fixture");fail("clock");return iso(now);
  }};
 }
 let x=fake();
 assert.deepEqual(await readP6NonpaidIndexSnapshot(x.reader,ctx,x.readClock),{rows,now:iso(now)});
 assert.deepEqual(x.statements,["begin","timeout","clock","index","rollback"]);
 x=fake(["begin"]);
 await assert.rejects(readP6NonpaidIndexSnapshot(x.reader,ctx,x.readClock),/injected begin/);
 assert.deepEqual(x.statements,["begin"]);
 for(const step of ["timeout","clock","index"]){
  x=fake([step]);await assert.rejects(readP6NonpaidIndexSnapshot(x.reader,ctx,x.readClock),new RegExp("injected "+step));
  assert.equal(x.statements.filter(v=>v==="rollback").length,1);
  x=fake([step,"rollback"]);await assert.rejects(readP6NonpaidIndexSnapshot(x.reader,ctx,x.readClock),/INDEX_ROLLBACK_UNVERIFIED/);
  assert.equal(x.statements.filter(v=>v==="rollback").length,1);
 }
 x=fake(["rollback"]);
 await assert.rejects(readP6NonpaidIndexSnapshot(x.reader,ctx,x.readClock),/INDEX_ROLLBACK_UNVERIFIED/);
 assert.equal(x.statements.filter(v=>v==="rollback").length,1);
});

test("T104 custody cannot skip an earlier unsigned prospective conditional day",()=>{
 const f=fixture(),e=custodyEnv({...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",
  P6_NONPAID_SOURCE_CONFIRM:"VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER",P6_NONPAID_SOURCE_REQUESTED_DAY:"6"});
 const ctx=admitP6NonpaidSourceDayGithub(e),plans=loadP6ReviewedDayPlans(ctx,f.read);
 const run=()=>projectP6ConditionalPolicyCustody(ctx,plans,f.calendar,f.indexes,iso(now),0,e);
 assert.throws(run,/CONDITIONAL_CUSTODY_EARLIER_UNSIGNED_PROSPECTIVE_DAY/);
 f.indexes[4].claim_n=1;
 assert.throws(run,/CONDITIONAL_CUSTODY_EARLIER_UNSIGNED_PROSPECTIVE_DAY/);
 f.indexes[4].index_n=1;
 assert.equal(run().prospective.runDayIndex,6);
 // Published earlier day is allowed; actual earlier calendar drift is not.
 f.calendar[4].config_hash=sha("9");
 assert.throws(run,/ACTUAL_DAY_PLAN_OR_INDEX_STATE_DRIFT/);
 f.calendar[4].config_hash=ctx.p.configSha256;
 assert.equal(run().prospective.runDayIndex,6);
});
test("S008 T104 future custody reuses the calendar/index census and refuses every earlier scope drift",()=>{
 const f=fixture(),e=custodyEnv({...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",
  P6_NONPAID_SOURCE_CONFIRM:"VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER",P6_NONPAID_SOURCE_REQUESTED_DAY:"31"});
 const ctx=admitP6NonpaidSourceDayGithub(e),plans=loadP6ReviewedDayPlans(ctx,f.read);
 for(let day=5;day<31;day++){
  f.indexes[day-1].claim_n=1;f.indexes[day-1].index_n=1;
 }
 // The earlier-day validations must not recreate either full metadata map.
 let calendarScans=0,indexScans=0;
 const calendar=new Proxy(f.calendar,{get(o,k,r){
  if(k==="map")calendarScans++;return Reflect.get(o,k,r);
 }});
 const indexes=new Proxy(f.indexes,{get(o,k,r){
  if(k==="map")indexScans++;return Reflect.get(o,k,r);
 }});
 const run=()=>projectP6ConditionalPolicyCustody(ctx,plans,calendar,indexes,iso(now),0,e);
 assert.equal(run().prospective.runDayIndex,31);
 assert.equal(calendarScans,1);assert.equal(indexScans,1);
 for(const day of [5,17,30]){
  const row=f.indexes[day-1];row.index_n=0;
  assert.throws(run,/CONDITIONAL_CUSTODY_EARLIER_UNSIGNED_PROSPECTIVE_DAY/);
  row.index_n=1;
  const c=f.calendar[day-1];c.config_hash=sha("9");
  assert.throws(run,/ACTUAL_DAY_PLAN_OR_INDEX_STATE_DRIFT/);
  c.config_hash=ctx.p.configSha256;
 }
 f.indexes[0].run_day_index=2;
 assert.throws(run,/INCOMPLETE_ACTUAL_CALENDAR_OR_INDEX_METADATA/);
});
test("T105 custody accounts for the nested day-append conditional scope",()=>{
 const f=fixture(),e=custodyEnv({...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",
  P6_NONPAID_SOURCE_CONFIRM:"VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER",P6_NONPAID_SOURCE_REQUESTED_DAY:"5"});
 const ctx=admitP6NonpaidSourceDayGithub(e),plans=loadP6ReviewedDayPlans(ctx,f.read);
 const marker={};
 const p={...ctx.p,nativeLaterReview:{dayAppendPolicy:{conditionalLaterPreScope:marker}}};
 const custom={mode:ctx.mode,requestedDay:ctx.requestedDay,p,q:ctx.q,reviewed:ctx.reviewed,trust:ctx.trust,policyBytes:ctx.policyBytes};
 const run=()=>projectP6ConditionalPolicyCustody(custom,plans,f.calendar,f.indexes,iso(now),0,e);
 assert.equal(run().conditionalPolicyFieldState,"PARTIAL_HOLD");
 delete p.nativeLaterReview.dayAppendPolicy.conditionalLaterPreScope;
 assert.equal(run().conditionalPolicyFieldState,"ABSENT");
 Object.assign(p,{conditionalPreFeatureReview:marker,conditionalT24PermitReview:marker,conditionalLaterPermitReview:marker});
 Object.assign(custom.q={...ctx.q},{conditionalServicePolicy:marker});
 Object.assign(p.nativeLaterReview,{conditionalT24Scope:marker,conditionalLaterDayAppendPolicy:marker,nativeT24PolicyTransition:marker});
 assert.equal(run().conditionalPolicyFieldState,"PARTIAL_HOLD");
 p.nativeLaterReview.conditionalLaterDayAppendPolicy={conditionalLaterPreScope:marker};
 const all=run();assert.equal(all.conditionalPolicyFieldState,"ALL_FIELDS_PRESENT_NOT_COMMISSIONED_PROOF");
 assert.equal(all.actualConditionalPolicyInstalledVerified,false);
 assert.equal(all.conditionalProtocolVarMatchesPolicy,false);
 p.nativeLaterReview.dayAppendPolicy.conditionalLaterPreScope=marker;
 assert.equal(run().conditionalPolicyFieldState,"PARTIAL_HOLD");
});
test("custody workflow projects the prospective protocol marker only into read-only custody",()=>{
 const workflow=readFileSync(".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml","utf8");
 const protocolLine=workflow.split("\n").find(l=>l.includes("P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:"));
 assert.ok(protocolLine.includes("inputs.confirm == 'VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER'")&&protocolLine.includes("vars.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256")&&protocolLine.includes("vars.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256"));
});

test("T109 custody native readiness requires rights-bound actual feature review, not approved flag alone",()=>{
 const f=fixture(),e=custodyEnv({...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",
  P6_NONPAID_SOURCE_CONFIRM:"VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER",P6_NONPAID_SOURCE_REQUESTED_DAY:"5"});
 const ctx=admitP6NonpaidSourceDayGithub(e),plans=loadP6ReviewedDayPlans(ctx,f.read);
 const v={approved:true,nativeT24ReviewApproved:true,independentT24WitnessProtocolReviewed:true,
  validFromUtc:ctx.p.validFromUtc,validUntilUtc:ctx.p.validUntilUtc,
  dayAppendPolicy:{delegatedAutomatedLaterDayAppendApproved:true,validFromUtc:ctx.p.validFromUtc,validUntilUtc:ctx.p.validUntilUtc}};
 const run=feature=>projectP6ConditionalPolicyCustody({mode:ctx.mode,requestedDay:5,p:{...ctx.p,nativeLaterReview:v,nativePreFeatureReview:feature},
  q:ctx.q,reviewed:ctx.reviewed,trust:ctx.trust,policyBytes:ctx.policyBytes},plans,f.calendar,f.indexes,iso(now),0,e);
 for(const feature of [undefined,{approved:true},{approved:true,rightsSha256:sha("0"),externalContentUseReviewSha256:sha("e")},
  {approved:true,rightsSha256:ctx.trust.rightsSha256,externalContentUseReviewSha256:"bad"}]){
  assert.equal(run(feature).nativePolicyPresent,false);assert.equal(run(feature).baseIntervalCoversRemainingStudy,false);
 }
 const good=run({approved:true,rightsSha256:ctx.trust.rightsSha256,externalContentUseReviewSha256:sha("e")});
 assert.equal(good.nativePolicyPresent,true);
 assert.equal(good.actualConditionalPolicyInstalledVerified,false);
});

test("T115 custody uses no signer/publisher authority and emits only a binding commitment",()=>{
 const f=fixture(),e=custodyEnv({...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",
  P6_NONPAID_SOURCE_CONFIRM:"VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER",P6_NONPAID_SOURCE_REQUESTED_DAY:"5"});
 const ctx=admitP6NonpaidSourceDayGithub(e),plans=loadP6ReviewedDayPlans(ctx,f.read);
 assert.equal(ctx.dailyKey,undefined);assert.equal(ctx.queryKey,undefined);assert.equal(ctx.registryKey,undefined);assert.equal(ctx.publisherUrl,undefined);
 const a=projectP6ConditionalPolicyCustody(ctx,plans,f.calendar,f.indexes,iso(now),0,e);
 assert.match(a.basePolicyCommitmentSha256,/^[a-f0-9]{64}$/);
 assert.equal(a.basePolicyCommitmentSha256,h(JSON.stringify({schema:"v39.phase5b.custody-base-commitment.v1",daily:e.P6_NONPAID_DAILY_POLICY_SHA256,signing:e.P6_NONPAID_SIGNING_POLICY_SHA256,transport:e.P6_NONPAID_TRANSPORT_TRUST_SHA256})));
 assert.equal(a.signingPrivateKeysVerified,false);assert.equal(a.publisherEndpointVerified,false);
 assert.equal(a.signingOrPublishingCapabilityPresent,false);
 for(const name of ["P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64","P6_NONPAID_QUERY_REVIEWER_PRIVATE_KEY_BASE64","P6_NONPAID_REGISTRY_REVIEWER_PRIVATE_KEY_BASE64","P6_PRIVATE_PUBLISHER_DATABASE_URL"])
  assert.throws(()=>admitP6NonpaidSourceDayGithub({...e,[name]:f.env[name]}),/CONDITIONAL_CUSTODY_WRITE_CAPABILITY_FORBIDDEN/);
 for(const key of ["P6_NONPAID_DAILY_POLICY_SHA256","P6_NONPAID_SIGNING_POLICY_SHA256","P6_NONPAID_TRANSPORT_TRUST_SHA256"])
  assert(!JSON.stringify(a).includes(e[key]));
 // Ordinary runtime still rejects missing write-capability inputs.
 assert.throws(()=>admitP6NonpaidSourceDayGithub(custodyEnv(f.env)),/WRONG_REVIEWER_PRIVATE_KEY/);
});

test("T117 optional commitment review is admitted only for owner protected custody",()=>{
 const f=fixture(),e=custodyEnv({...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",P6_NONPAID_SOURCE_CONFIRM:"VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER",P6_NONPAID_SOURCE_REQUESTED_DAY:"5"});
 assert.equal(admitP6NonpaidSourceDayGithub({...e,P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256:sha("a")}).mode,"conditional_custody");
 assert.throws(()=>admitP6NonpaidSourceDayGithub({...e,P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256:"wrong"}),/CONDITIONAL_COMMITMENT_REVIEW_SCOPE/);
 assert.throws(()=>admitP6NonpaidSourceDayGithub({...f.env,P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256:sha("a")}),/CONDITIONAL_COMMITMENT_REVIEW_SCOPE/);
});

test("T121 exact owner commitment review metadata transport needs no local predecessor or new main commit",()=>{
 const f=fixture(),e=custodyEnv({...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",P6_NONPAID_SOURCE_CONFIRM:"VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER",P6_NONPAID_SOURCE_REQUESTED_DAY:"5"});
 const review=Buffer.from(JSON.stringify({schema:"v39.phase5b.prospective-conditional-commissioning-commitment-review.v1",firstEligibleRunDayIndex:5,basePolicyCommitmentSha256:sha("a")}));
 const input={...e,P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256:h(review),P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64:review.toString("base64")};
 assert.equal(admitP6NonpaidSourceDayGithub(input).mode,"conditional_custody");
 assert.deepEqual(readP6ConditionalCommitmentReview(input,5,()=>{throw Error("must not read file");}),review);
 assert.deepEqual(readP6ConditionalCommitmentReview({...input,P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64:""},5,p=>{
  assert.equal(p,"data-collection/phase5b/reviews/prospective-conditional-commissioning-day-05.json");return review;
 }),review);
 assert.equal(readP6ConditionalCommitmentReview(e,5),null);
 for(const delta of [{GITHUB_ACTOR:"other"},{GITHUB_EVENT_NAME:"schedule"},{P6_NONPAID_SOURCE_CONFIRM:"ONE_APPROVED_PROSPECTIVE_SOURCE_DAY_NONPAID_PREPARE_PUBLISH"},{P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256:""},{P6_NONPAID_SOURCE_REQUESTED_DAY:"6"}])
  assert.throws(()=>readP6ConditionalCommitmentReview({...input,...delta},5),/CONDITIONAL_COMMITMENT_REVIEW_SCOPE/);
 assert.throws(()=>admitP6NonpaidSourceDayGithub({...e,P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64:review.toString("base64")}),/CONDITIONAL_COMMITMENT_REVIEW_SCOPE/);
 assert.throws(()=>readP6ConditionalCommitmentReview({...input,P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256:sha("b")},5),/UNPINNED_APPROVAL_BYTES/);
 assert.throws(()=>readP6ConditionalCommitmentReview({...input,P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64:review.toString("base64")+"="},5),/INVALID_CONDITIONAL_COMMITMENT_REVIEW/);
 const wrong=Buffer.from(review.toString().replace('"firstEligibleRunDayIndex":5','"firstEligibleRunDayIndex":6'));
 assert.throws(()=>readP6ConditionalCommitmentReview({...input,P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256:h(wrong),P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64:wrong.toString("base64")},5),/CONDITIONAL_COMMITMENT_REVIEW_DAY/);
 assert.throws(()=>readP6ConditionalCommitmentReview({...input,P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64:""},5,()=>{throw Error("absent");}),/CONDITIONAL_COMMITMENT_REVIEW_MISSING/);
});

import {decodeP6PublicPolicyCommitment,encodeP6PublicPolicyCommitment,buildP6ConditionalCommitmentReviewArtifact} from "../scripts/v39_phase5b_conditional_review_metadata_v39.mjs";
test("T132 public commitment survives numeric log masking without revealing constituent pins",()=>{
 const f=fixture(),e=custodyEnv({...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",P6_NONPAID_SOURCE_CONFIRM:"VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER",P6_NONPAID_SOURCE_REQUESTED_DAY:"5"});
 const ctx=admitP6NonpaidSourceDayGithub(e),plans=loadP6ReviewedDayPlans(ctx,f.read);
 const receipt=projectP6ConditionalPolicyCustody(ctx,plans,f.calendar,f.indexes,iso(now),0,e);
 assert.match(receipt.basePolicyPublicCommitmentLetters,/^[a-p]{64}$/);
 assert.equal(decodeP6PublicPolicyCommitment(receipt.basePolicyPublicCommitmentLetters),receipt.basePolicyCommitmentSha256);
 assert.equal(encodeP6PublicPolicyCommitment("0123456789abcdef".repeat(4)),"abcdefghijklmnop".repeat(4));
 assert.throws(()=>decodeP6PublicPolicyCommitment("a".repeat(63)));
 assert.throws(()=>encodeP6PublicPolicyCommitment("secret-fixture"));
 for(const field of ["P6_NONPAID_DAILY_POLICY_SHA256","P6_NONPAID_SIGNING_POLICY_SHA256","P6_NONPAID_TRANSPORT_TRUST_SHA256"]){
  assert(!JSON.stringify(receipt).includes(e[field]));
  assert(!JSON.stringify(receipt).includes(encodeP6PublicPolicyCommitment(e[field])));
 }
 const reviewedPlanBytes=Array.from({length:31},(_,i)=>readFileSync("data-collection/phase5/planning/phase6-source-day-"+String(i+1).padStart(2,"0")+".json"));
 const args={ownerDelegatedTechnicalScopeReviewed:true,protocolSha256:sha("a"),externalContentUseReviewSha256:sha("b"),manifestSha256:sha("c"),rightsSha256:sha("d"),basePolicyCommitmentSha256:sha("e"),firstEligibleRunDayIndex:5,effectiveUtc:"2026-11-29T03:00:00.000Z",validUntilUtc:"2026-12-27T04:01:00.000Z",maximumPreparationLookaheadMinutes:720,reviewedPlanBytes};
 const x=buildP6ConditionalCommitmentReviewArtifact(args);
 assert.equal(x.preparationOpensUtc,"2026-11-29T03:45:00.000Z");assert.equal(x.independentApprovalGrantedHere,false);
 assert.equal(x.review.standaloneNoT24ProtocolSha256,null);
 assert.equal(h(Buffer.from(x.reviewBase64,"base64")),x.reviewSha256);
 assert.throws(()=>buildP6ConditionalCommitmentReviewArtifact({...args,ownerDelegatedTechnicalScopeReviewed:undefined}),/SCOPE/);
 assert.throws(()=>buildP6ConditionalCommitmentReviewArtifact({...args,effectiveUtc:x.preparationOpensUtc}),/WINDOW/);
 assert.throws(()=>buildP6ConditionalCommitmentReviewArtifact({...args,validUntilUtc:x.remainingServiceEndUtc}),/WINDOW/);
});


import {readdirSync} from "node:fs";
test("T134/I208/T205 policy consumer census separates retired operational selection from remaining legacy scope",()=>{
 const paths=readdirSync(".github/workflows").filter(x=>x.endsWith(".yml")||x.endsWith(".yaml"));
 const retired=new Set([
  "phase5-cd-github-bounded-pre-tick.yml",
  "phase5-cd-github-one-queued-t24-witness-main-manual.yml",
  "phase5-one-signed-day-source-child-dispatch.yml",
  "phase5-one-signed-future-post-v0083-main-manual.yml",
  "phase5b-conditional-post-commission.yml",
  "phase5-source-upcoming-queue-main-scheduled-readonly.yml",
  "phase6-direct-recovery-tick.yml",
  "phase6-private-later-enrollment.yml",
  "phase6-rolling-controller-bounded-session.yml",
  "phase6-stored-post-recovery-no-provider.yml"
 ]);
 const direct=[],legacy=[];
 for(const name of paths){
  const s=readFileSync(".github/workflows/"+name,"utf8");
  let found=false;
  for(const line of s.split("\n")){
   const m=line.match(/secrets\.P6_NONPAID_(DAILY_POLICY|SIGNING_POLICY|TRANSPORT_TRUST)_(BASE64|SHA256)\b/);
   if(!m)continue;
   // Explicit readback-only predecessor digests are not effective policy selectors.
   if(/P6_PHASE5B_BASE_(DAILY|SIGNING|TRANSPORT)_SHA256:/.test(line)){
    assert.equal(name,"phase6-nonpaid-source-day-prepare-publish.yml");
    assert.match(line,/VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER/);continue;
   }
   found=true;
   if(retired.has(name)){
    // Native predecessor bytes feed the authenticated tokenless wrapper.
    // The retired selector must not choose policy bytes, even if accidentally populated.
    assert(!line.includes("vars.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256"),name+":"+m[0]);
    assert(!line.includes("secrets.P6_PHASE5B_CONDITIONAL_"),name+":"+m[0]);
   }else{
    // The remaining historical SOURCE custody consumer retains the exact
    // selector only in explicit read-only custody; ordinary execution uses
    // the native predecessor with the existing refusal-only legacy marker.
    assert.equal(name,"phase6-nonpaid-source-day-prepare-publish.yml");
    assert.ok(line.includes("inputs.confirm == 'VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER' && ("),name+":"+m[0]);
    assert.ok(line.includes("|| inputs.confirm != 'VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER' && "+m[0]+" || '')"),name+":"+m[0]);
    assert.ok(line.includes("vars.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256 != ''"),name+":"+m[0]);
    assert.ok(line.includes("vars.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256 == '' && "+m[0]),name+":"+m[0]);
    assert.ok(line.includes("secrets.P6_PHASE5B_CONDITIONAL_"+m[1]+"_"+m[2]),name+":"+m[0]);
   }
  }
  if(found)(retired.has(name)?direct:legacy).push(name);
  assert(!s.includes("secrets.P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN"),name);
 }
 assert.deepEqual(direct.sort(),[...retired].sort());
 assert.deepEqual(legacy.sort(),[
  "phase6-nonpaid-source-day-prepare-publish.yml"
 ].sort());
 const wf=readFileSync(".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml","utf8");
 assert(!wf.includes("STAGE_EXACT_REVIEWED_CONDITIONAL_SUCCESSOR"));
 assert(wf.includes("conditional_derivation_approval_base64"));
 assert.match(wf,/github.actor == 'HKcode22'/);
 assert.match(wf,/environment: phase6-protected-runtime/);
});

test("T134 a nonempty selector cannot sign a conditional day under the native predecessor",()=>{
 const f=fixture();
 assert.throws(()=>admitP6NonpaidSourceDayGithub({...f.env,P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256:sha("a")}),/ACTIVE_CONDITIONAL_SELECTOR_POLICY_DRIFT/);
 assert.throws(()=>admitP6NonpaidSourceDayGithub({...f.env,P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256:"typo"}),/ACTIVE_CONDITIONAL_SELECTOR_POLICY_DRIFT/);
});


test("S009 hosted Day8 preparation is exact, paused and original-clock scoped",()=>{
 const f=fixture(),env={...f.env,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:code,P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:code,
  P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:code+":"+code,
  P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86",
  P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",
  V39_P5_MANIFEST_SHA256:"a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e",
  V39_P5_CALENDAR_HASH:"55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b"};
 assert.equal(admitP6HostedDay8Preparation(env),8);
 const wake={...env,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",GITHUB_TRIGGERING_ACTOR:"HKcode22",
  P6_NONPAID_SOURCE_CONFIRM:"PREPARE_PUBLISH_NEXT_DUE_SIGNED_SOURCE_DAY_NO_PROVIDER"};
 assert.equal(admitP6HostedDay8Preparation(wake),8);
 assert.throws(()=>requireHostedDay8PausedScope(wake),/HOSTED_DAY8_PAUSED_SCOPE/);
 for(const delta of [{GITHUB_ACTOR:"other"},{GITHUB_TRIGGERING_ACTOR:"other"},{GITHUB_TRIGGERING_ACTOR:""},
  {GITHUB_RUN_ATTEMPT:"2"},{P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:""},
  {P6_NONPAID_SOURCE_REQUESTED_DAY:"8"},{P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true"},
  {P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"},{P6_PRIVATE_POST_PARENT_ENABLED:"true"},
  {P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64:"unexpected"},{P6_PHASE5B_DERIVATION_STAGED_APPROVAL_BASE64:"unexpected"},
  {P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN:"unexpected"},{P6_NONPAID_SOURCE_CONFIRM:""}])
  assert.throws(()=>admitP6HostedDay8Preparation({...wake,...delta}),/HOSTED_DAY8_PREPARATION_SCOPE/);
 for(const [k,v] of Object.entries({GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"2",GITHUB_REF:"refs/heads/draft",
  P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:"a".repeat(40),P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"",P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:"",
  P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"wrong",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true",
  P6_PRIVATE_POST_PARENT_ENABLED:"true",V39_P5_MANIFEST_SHA256:sha("9"),V39_P5_CALENDAR_HASH:sha("9"),
  P6_NONPAID_SOURCE_REQUESTED_DAY:"9",P6_NONPAID_SOURCE_CONFIRM:"ONE_APPROVED_PROSPECTIVE_SOURCE_DAY_NONPAID_PREPARE_PUBLISH",P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:"PREVIEW"}))
  assert.throws(()=>admitP6HostedDay8Preparation({...env,[k]:v}),/HOSTED_DAY8_PREPARATION_SCOPE/);
 const plan={runDayIndex:8,sha256:"5827f74d34db031728ad29b2ea1a98dd548affc82aeb234a4b2993ace5a16dfb",firstRequestUtc:"2026-12-02T03:45:00.000Z",serviceStartUtc:"2026-12-03T04:00:00.000Z"};
 const opens="2026-12-01T16:00:00.000Z",closes="2026-12-02T03:25:00.000Z";
 assert.equal(hostedDay8PreparationWindow([plan],opens,opens),true);assert.equal(hostedDay8PreparationWindow([plan],closes,closes),true);
 assert.equal(hostedDay8PreparationWindow([plan],"2026-12-01T15:59:59.999Z",opens),false);
 assert.equal(hostedDay8PreparationWindow([plan],closes,"2026-12-02T03:25:00.001Z"),false);
 assert.throws(()=>hostedDay8PreparationWindow([{...plan,sha256:sha("9")}],opens,opens),/HOSTED_DAY8_PLAN/);
 const workflow=readFileSync(".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml","utf8");
 assert(workflow.includes("vars.P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA == github.sha"));
 assert(workflow.includes("github.actor == 'HKcode22' && github.triggering_actor == 'HKcode22'"));
 assert(workflow.includes("vars.P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM == format('{0}:{0}', github.sha)"));
});

test("S009 protected hosted catalog is manual main only, never uses owner, signer or provider credentials",()=>{
 const manifest="a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e";
 const calendar="55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b",anchor="9c9cddb1aaeb04934d94af2937ee158e6d991f6c";
 const f=fixture(manifest,anchor),stable=JSON.parse(Buffer.from(f.env.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64,"base64"));
 stable.calendarSha256=calendar;
 const env={...f.env,GITHUB_SHA:code,GITHUB_ACTOR:"HKcode22",GITHUB_EVENT_NAME:"workflow_dispatch",
  P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:code,P6_NONPAID_SOURCE_CONFIRM:HOSTED_BUDGET_CATALOG_CONFIRM,
  P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(stable)).toString("base64"),
  V39_P5_CALENDAR_HASH:calendar,P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",
  P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",
  P5_V39_PREPARE_DATABASE_URL:"",P6_PRIVATE_PUBLISHER_DATABASE_URL:"",
  P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64:"",P6_NONPAID_QUERY_REVIEWER_PRIVATE_KEY_BASE64:"",
  P6_NONPAID_REGISTRY_REVIEWER_PRIVATE_KEY_BASE64:""};
 const live={...env,GITHUB_TRIGGERING_ACTOR:"HKcode22",P6_NONPAID_SOURCE_CONFIRM:HOSTED_CURRENT_LEDGER_CONFIRM,
  P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true",P6_PRIVATE_POST_PARENT_ENABLED:"true"};
 for(const wake of ["workflow_dispatch","schedule"]){
  const admitted=admitP6HostedBudgetCatalog({...live,GITHUB_EVENT_NAME:wake});
  assert.equal(admitted.ledgerRequested,true);assert.equal(admitted.currentBudgetObservation,true);
  assert.equal(JSON.stringify(admitted),JSON.stringify({mainSha:code}));
 }
 for(const change of [{GITHUB_TRIGGERING_ACTOR:"other"},{GITHUB_EVENT_NAME:"pull_request"},{GITHUB_RUN_ATTEMPT:"2"},
  {P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false"},{P6_PRIVATE_POST_PARENT_ENABLED:""},{DATABASE_URL:"owner"},
  {AERODATABOX_API_KEY:"paid"},{P6_PRIVATE_PUBLISHER_DATABASE_URL:"writer"},{P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64:"signer"}])
  assert.throws(()=>admitP6HostedBudgetCatalog({...live,...change}),/HOSTED_BUDGET_CATALOG_SCOPE/);
 // W074/H074, S009/C009: ordinary read-only ACL and aggregate budget
 // inspection must not require stopping any collection route.
 for(const confirm of [HOSTED_BUDGET_CATALOG_CONFIRM,HOSTED_BUDGET_LEDGER_CONFIRM])
  for(const source of ["true","false",undefined])for(const post of ["true","false",undefined])for(const preparation of ["true","false",undefined]){
   const active={...env,P6_NONPAID_SOURCE_CONFIRM:confirm,P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:source,
    P6_PRIVATE_POST_PARENT_ENABLED:post,P6_NONPAID_SOURCE_SCHEDULE_ENABLED:preparation};
   const read=admitP6HostedBudgetCatalog(active);
   assert.equal(read.ledgerRequested,confirm===HOSTED_BUDGET_LEDGER_CONFIRM);
   assert.equal(read.preservationRequested,false);
   assert.equal(JSON.stringify(read),JSON.stringify({mainSha:code}));
   const historical={...active,GITHUB_TRIGGERING_ACTOR:"HKcode22",P6_NONPAID_SOURCE_CONFIRM:HOSTED_T24_PRESERVATION_CONFIRM};
   if(source==="false"&&post==="false"&&preparation==="false")
    assert.equal(admitP6HostedBudgetCatalog(historical).preservationRequested,true);
   else assert.throws(()=>admitP6HostedBudgetCatalog(historical),/HOSTED_BUDGET_CATALOG_SCOPE/);
  }
 const ctx=admitP6HostedBudgetCatalog(env);
 assert.equal(ctx.mainSha,code);assert.equal(JSON.stringify(ctx),JSON.stringify({mainSha:code}));
 assert.equal(ctx.ledgerRequested,false);
 assert.equal(admitP6HostedBudgetCatalog({...env,P6_NONPAID_SOURCE_CONFIRM:HOSTED_BUDGET_LEDGER_CONFIRM}).ledgerRequested,true);
 assert.equal(admitP6HostedBudgetCatalog({...env,GITHUB_TRIGGERING_ACTOR:"HKcode22",P6_NONPAID_SOURCE_CONFIRM:HOSTED_T24_PRESERVATION_CONFIRM}).preservationRequested,true);
 assert.throws(()=>admitP6HostedBudgetCatalog({...env,GITHUB_TRIGGERING_ACTOR:"other",P6_NONPAID_SOURCE_CONFIRM:HOSTED_T24_PRESERVATION_CONFIRM}),/HOSTED_BUDGET_CATALOG_SCOPE/);
 for(const change of [{GITHUB_ACTOR:"other"},{GITHUB_REF:"refs/heads/draft"},{GITHUB_RUN_ATTEMPT:"2"},
  {GITHUB_EVENT_NAME:"schedule"},{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:anchor},{V39_P5_CALENDAR_HASH:sha("9")},
  {DATABASE_URL:"owner-secret"},{P6_PRIVATE_PUBLISHER_DATABASE_URL:"writer-secret"},{P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64:"signer"},
  {AERODATABOX_API_KEY:"provider"},{P6_NONPAID_SOURCE_REQUESTED_DAY:"8"},
  {P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:"STAGE_EXACT_REVIEWED_CONDITIONAL_SUCCESSOR"},{P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN:"installer"}])
  assert.throws(()=>admitP6HostedBudgetCatalog({...env,...change}),/HOSTED_BUDGET_CATALOG_SCOPE/);
 const wf=readFileSync(".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml","utf8");
 const auto=wf.split("      - name: Observe current REST reservations and UTC budget without provider")[1].split("  protected-main-day8-staged-readiness:")[0];
 assert.ok(auto.includes("steps.source-preparation-deps.outcome"));
 assert.ok(auto.includes("secrets.P6_PRIVATE_READER_DATABASE_URL"));
 assert.ok(!/secrets\.(?:DATABASE_URL|AERODATABOX_API_KEY|P6_PRIVATE_PUBLISHER_DATABASE_URL)|PRIVATE_KEY_BASE64/.test(auto));
 const job=wf.split("  protected-main-budget-catalog-readonly:")[1];
 assert.ok(job.includes("environment: phase6-protected-runtime"));
 assert.ok(job.includes("github.actor == 'HKcode22'"));
 const expression=job.split("    if: >-\n")[1].split("\n    permissions:")[0];
 const historical=expression.slice(expression.indexOf("(inputs.confirm == 'VERIFY_ORIGINAL_DAY8_T24_PRESERVATION_NO_PROVIDER'"),expression.indexOf("&& inputs.run_day_index"));
 for(const key of ["P6_NONPAID_SOURCE_SCHEDULE_ENABLED","P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED"]){
  assert.ok(historical.includes("vars."+key+" == 'false'"));
  assert.equal(expression.split("vars."+key).length,2);
 }
 assert.ok(job.includes('if [[ "$P6_NONPAID_SOURCE_CONFIRM" == VERIFY_ORIGINAL_DAY8_T24_PRESERVATION_NO_PROVIDER ]]; then'));
 assert.ok(job.includes("secrets.P6_PRIVATE_READER_DATABASE_URL"));
 assert.ok(!job.includes("secrets.P6_PRIVATE_PUBLISHER_DATABASE_URL"));
 assert.ok(!job.includes("secrets.DATABASE_URL"));
 assert.ok(!job.includes("PRIVATE_KEY_BASE64"));
 assert.ok(!job.includes("actions: write"));
});
function budgetCatalogFixture(){
 return HOSTED_BUDGET_ROLES.flatMap(role=>HOSTED_BUDGET_COLUMNS.map(c=>({...c,role_name:role,role_present:true,restricted_group:true,column_present:true,
  schema_usage:true,column_select:role===HOSTED_BUDGET_ROLES[0],table_write:role===HOSTED_BUDGET_ROLES[1],row_security:false,
  reader_can_set:role===HOSTED_BUDGET_ROLES[0]})));
}
test("S009 catalog covers exact ledger columns, distinguishes column-level access from write scope and never certifies balances",()=>{
 const rows=budgetCatalogFixture(),out=projectP6HostedBudgetCatalog(rows);
 assert.equal(out.requiredBudgetTables,9);assert.equal(out.requiredColumns,34);assert.equal(out.roles.length,6);
 assert.equal(out.roles[0].metadataOnlyReadCandidate,true);
 assert.equal(out.roles[1].writableBudgetTableCount,9);
 assert.equal(out.actualLedgerReadVerified,false);assert.equal(out.phase6PaidGo,false);
 for(const bad of [rows.slice(1),[...rows.slice(0,-1),rows[0]],rows.map((r,i)=>i===0?{...r,column_select:"true"}:r)])
  assert.throws(()=>projectP6HostedBudgetCatalog(bad),/HOSTED_BUDGET_CATALOG/);
 for(const patch of [{column_select:false},{column_present:false,column_select:false},{schema_usage:false},{table_write:true},{row_security:true}]){
  const out=projectP6HostedBudgetCatalog(rows.map((r,i)=>i===0?{...r,...patch}:r));
  assert.equal(out.roles[0].metadataOnlyReadCandidate,false);
 }
 assert.match(HOSTED_BUDGET_CATALOG_SQL,/pg_catalog.pg_attribute/);
 assert.match(HOSTED_BUDGET_CATALOG_SQL,/has_column_privilege/);
 assert.ok(!/FROM clean\./i.test(HOSTED_BUDGET_CATALOG_SQL));
});
test("S009 hosted catalog uses one acknowledged rollback, no receipt after stale clock or lost transaction ACK",async()=>{
 for(const [beginLost,rollbackLost,delta] of [[false,false,0],[true,false,0],[false,true,0],[true,true,0],[false,false,60001],[false,false,-1]]){
  const rows=budgetCatalogFixture(),calls=[];let clockReads=0;
  const client={query:async(sql,args)=>{
   calls.push(sql);
   if(beginLost&&sql.startsWith("BEGIN"))throw Error("CI_BEGIN_ACK_LOST");
   if(rollbackLost&&sql==="ROLLBACK")throw Error("CI_ROLLBACK_ACK_LOST");
   if(sql===HOSTED_BUDGET_CATALOG_SQL){assert.deepEqual(args[0],HOSTED_BUDGET_ROLES);return {rows,rowCount:rows.length};}
   return {rows:[],rowCount:0};
  }};
  const result=readP6HostedBudgetCatalog(client,{mainSha:code,readerLogin:"fixture"},async()=>iso(now+(clockReads++?delta:0)));
  if(rollbackLost)await assert.rejects(result,/HOSTED_BUDGET_ROLLBACK_UNKNOWN/);
  else if(beginLost)await assert.rejects(result,/CI_BEGIN_ACK_LOST/);
  else if(delta!==0)await assert.rejects(result,/HOSTED_BUDGET_CATALOG_CLOCK/);
  else assert.equal((await result).status,"HOSTED_BUDGET_CATALOG_READBACK_ONLY_NO_GO");
  assert.equal(calls.filter(x=>x==="ROLLBACK").length,1);
  assert.ok(!calls.some(x=>/^COMMIT|^INSERT|^UPDATE|^DELETE/.test(x)));
 }
});

test("S009 absent aggregate projection cannot trigger direct ledger reads or grants",async()=>{
 const rows=budgetCatalogFixture().map(r=>r.role_name===HOSTED_BUDGET_ROLES[0]?{...r,column_select:false}:r);
 const calls=[];
 const c={query:async(sql,args)=>{calls.push(sql);
  if(sql===HOSTED_BUDGET_CATALOG_SQL)return {rows,rowCount:rows.length};
  if(sql.includes("WHERE p.oid=to_regprocedure("))return {rows:[],rowCount:0};
  if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL")||sql==="ROLLBACK")return {rows:[],rowCount:0};
  throw Error("UNAUTHORIZED_LEDGER_READ");
 }};
 const out=await readP6HostedBudgetCatalog(c,{mainSha:code,readerLogin:"fixture",ledgerRequested:true},async()=>iso(now));
 assert.equal(out.status,"HOLD_HOSTED_BUDGET_AGGREGATE_PROJECTION_UNAVAILABLE");
 assert.equal(out.actualLedgerReadVerified,false);assert.equal(out.ledgerReconciled,false);
 assert.equal(out.phase6PaidGo,false);assert.equal(calls.filter(x=>x==="ROLLBACK").length,1);
 assert.ok(!calls.some(x=>/FROM clean\./.test(x)));
});

test("S009 hosted budget refuses an unexpectedly broadened frozen reader instead of querying the base ledger",async()=>{
 const rows=budgetCatalogFixture(),calls=[];
 const c={query:async(sql)=>{calls.push(sql);
  if(sql===HOSTED_BUDGET_CATALOG_SQL)return {rows,rowCount:rows.length};
  if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL")||sql==="ROLLBACK")return {rows:[],rowCount:0};
  throw Error("UNEXPECTED_READ");
 }};
 const out=await readP6HostedBudgetCatalog(c,{mainSha:code,readerLogin:"fixture",ledgerRequested:true},async()=>iso(now));
 assert.equal(out.status,"HOLD_HOSTED_BUDGET_AGGREGATE_PROJECTION_UNAVAILABLE");
 assert.equal(out.actualLedgerReadVerified,false);
 assert.equal(calls.filter(x=>x==="ROLLBACK").length,1);
});


test("S009/S012 hosted witness projection reuses exact owner counts without private identity or paid GO",async()=>{
 const {exactDay8T24ProjectionBody,DAY8_T24_PROJECTION_CATALOG_SQL,DAY8_T24_PROJECTION_READ_SQL,readHostedDay8T24Preservation}=await import("../scripts/v39_phase5b_hosted_t24_preservation_readonly.mjs");
 const {PILOT_MANIFEST,PILOT_CALENDAR,readProspectivePilotScope,projectHostedDay8T24Preservation}=await import("../scripts/v39_phase5b_prospective_source_pilot_owner.mjs");
 const scope=readProspectivePilotScope("T-24h",undefined,8),at="2026-12-02T06:05:00.000Z";
 const rows=scope.queryKeys.map((query_key,i)=>({query_key,attempt_run_id:String(70001+i),reserved:true,reserved_units:2,bound:true,timely_bound:true,bound_member_observations:1,
  pre_rows:1,cutoff_safe_pre_rows:1,verified_pre_rows:1,durable_packet_b_rows:1,conditional_packet_b_rows:1,witnessed_conditional_packet_b_rows:1,witnessed_packet_b_rows:1,
  uncertain_rows:0,evidence_expires_at_utc:"2026-12-03T02:00:00+00:00"}));
 const v={schema:"v39.phase5b.day8-t24-preservation-aggregate.v1",manifestSha256:PILOT_MANIFEST,calendarSha256:PILOT_CALENDAR,
  originalQueryIdentityDistinct:true,unresolvedDatabaseStops:0,rows};
 const p=projectHostedDay8T24Preservation(v,at);
 assert.equal(p.witnessed_packet_b_rows,4);assert.equal(p.originalReservedRunIds.length,4);assert.equal(p.independentRestrictedReadback,false);assert.equal(p.independentOwnerReadback,false);
 assert.equal(p.status,"HOSTED_T24_WITNESSED_PACKET_B_AGGREGATE_OBSERVED_NO_GO");
 assert.equal(projectHostedDay8T24Preservation({...v,unresolvedDatabaseStops:1},at).status,"HOLD_HOSTED_T24_UNRESOLVED_STOP");
 assert.equal(projectHostedDay8T24Preservation(v,"2026-12-02T05:59:59.999Z").completeOriginalCutoffsObserved,false);
 for(const x of [{...v,calendarSha256:sha("foreign")},{...v,originalQueryIdentityDistinct:false},{...v,rows:rows.slice(1)},
  {...v,rows:rows.map(r=>({...r,query_digest:sha("must-not-export")}))}])
  assert.throws(()=>projectHostedDay8T24Preservation(x,at),/HOSTED_AGGREGATE/);
 const catalog={owner:"neondb_owner",body:exactDay8T24ProjectionBody(),definer:true,volatility:"s",returns_set:false,nargs:0,returns_jsonb:true,
  language:"plpgsql",config:["search_path=pg_catalog, pg_temp","timezone=UTC"],can_execute:true,reader_grants:1,exact_grants:true,base_relations:13,base_isolated:true};
 for(const fault of ["none","absent","drift","rollback","expired"]){
  const calls=[];let clocks=0;
  const client={query:async sql=>{calls.push(sql);
   if(sql===DAY8_T24_PROJECTION_CATALOG_SQL)return fault==="absent"?{rowCount:0,rows:[]}:{rowCount:1,rows:[fault==="drift"?{...catalog,base_isolated:false}:catalog]};
   if(sql===DAY8_T24_PROJECTION_READ_SQL)return {rowCount:1,rows:[{v}]};
   if(sql==="ROLLBACK"&&fault==="rollback")throw Error("fixture unknown");
   return {rowCount:0,rows:[]};
  }};
  const run=readHostedDay8T24Preservation(client,{mainSha:code,readerLogin:"fixture"},{readClock:async()=>fault==="expired"&&clocks++?"2026-12-03T02:00:00.000Z":at});
  if(fault==="drift"||fault==="rollback"||fault==="expired")await assert.rejects(run,/HOLD_P6_HOSTED_T24_PRESERVATION_/);
  else{const o=await run;assert.equal(o.independentRestrictedReadback,fault==="none");assert.equal(o.phase6PaidGo,false);}
  assert.equal(calls.filter(x=>x==="ROLLBACK").length,1);
  if(fault==="absent"||fault==="drift")assert(!calls.includes(DAY8_T24_PROJECTION_READ_SQL));
 }
});


test("retired exact Day8 archive does not select hosted mode for an independently enabled ordinary successor",()=>{
 const old="3984639013b4672e0fa4690c8e5b0eb78f91a453",anchor="9c9cddb1aaeb04934d94af2937ee158e6d991f6c",head="7".repeat(40),f=fixture(sha("a"),anchor);
 const source=readFileSync(".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml","utf8");
 const job=source.slice(source.indexOf("  protected-main-one-day-nonpaid:"),source.indexOf("  protected-main-day8-staged-readiness:"));
 const expr=job.match(/P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA: >-\n\s*(\$\{\{[\s\S]*?\}\})/)?.[1];
 assert(expr);
 const retired={P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true",P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"0",
  P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:old,P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:old,
  P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:old+":"+old,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head};
 // Evaluate the actual workflow projection; all fields are strings.
 const project=(patch={},main=head)=>{
  const vars=new Proxy({...retired,...patch},{get:(o,k)=>o[k]??""});
  return runInNewContext(expr.slice(3,-2).trim(),{vars,github:{sha:main},
   format:(f,x)=>{assert.equal(f,"{0}:{0}");return x+":"+x;}},{timeout:1000});
 };
 assert.equal(project(),"");
 assert.equal(project({P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:""}),"");
 for(const delta of [{P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false"},{P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"1"},
  {P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:""},{P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:"a".repeat(40)},
  {P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:""},{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:old}])
  assert.equal(project(delta),old);
 const foreign="a".repeat(40);
 assert.equal(project({P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:foreign,P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:foreign,
  P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:foreign+":"+foreign}),foreign);
 assert.equal(project({P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:old},old),old);
 const ordinary={...f.env,...retired,GITHUB_SHA:head,P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:project()};
 const schedule=admitP6NonpaidSourceDayGithub(ordinary);
 assert.equal(schedule.mode,"schedule");assert.equal(schedule.phase6PaidGo,false);
 const wake=admitP6NonpaidSourceDayGithub({...ordinary,GITHUB_EVENT_NAME:"workflow_dispatch",
  P6_NONPAID_SOURCE_CONFIRM:"PREPARE_PUBLISH_NEXT_DUE_SIGNED_SOURCE_DAY_NO_PROVIDER"});
 assert.equal(wake.mode,"current_dispatch");assert.equal(wake.phase6PaidGo,false);
 assert.deepEqual(selectP6NonpaidSourceDay(schedule,loadP6ReviewedDayPlans(schedule,f.read),f.calendar,f.indexes,iso(now)),
  selectP6NonpaidSourceDay(wake,loadP6ReviewedDayPlans(wake,f.read),f.calendar,f.indexes,iso(now)));
 // Old behavior would choose hosted mode despite the separately approved successor.
 assert.throws(()=>admitP6NonpaidSourceDayGithub({...ordinary,P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:old}),/HOSTED_DAY8_PREPARATION_SCOPE/);
 for(const delta of [{V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},{V39_PHASE6_PROCESS_ARMED:"1"},
  {P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:old},{AERODATABOX_API_KEY:"forbidden"}])
  assert.throws(()=>admitP6NonpaidSourceDayGithub({...ordinary,...delta}),/HOLD_P6_NONPAID_SOURCE_DAY_GITHUB_/);
});


test("prospective staged readiness preserves original claim, keeps both paid and new claim disabled, and checks actual workflow admission",()=>{
 const old="3984639013b4672e0fa4690c8e5b0eb78f91a453",oldReview="0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087",head="a".repeat(40),at=Date.parse("2026-12-02T01:00:00.000Z");
 const base={P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head,P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:head,
  P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:"b".repeat(64),P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",
  P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",
  P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"false",P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86"};
 const prospective={...base,P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"0",P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:old,
  P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:old+":"+old};
 const w=readFileSync(".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml","utf8");
 const job=w.slice(w.indexOf("  protected-main-day8-staged-readiness:"),w.indexOf("  protected-main-budget-catalog-readonly:"));
 const expr=job.match(/if: >-\n\s*(\$\{\{[\s\S]*?\}\})/)?.[1];assert(expr);
 const gate=(v,g={})=>runInNewContext(expr.slice(3,-2).trim(),{vars:new Proxy(v,{get:(o,k)=>o[k]??""}),
  github:{sha:head,ref:"refs/heads/main",event_name:"workflow_dispatch",actor:"HKcode22",triggering_actor:"HKcode22",...g},
  inputs:new Proxy({confirm:"VERIFY_STAGED_HOSTED_DAY8_CUSTODY_NO_PROVIDER"},{get:(o,k)=>o[k]??""})},{timeout:1000});
 const runtime=(v,clock=at)=>requireHostedDay8StagedClaimScope({...v,GITHUB_SHA:head},clock);
 assert.equal(gate(base),true);assert.equal(runtime(base),"original");
 assert.equal(gate(prospective),true);assert.equal(runtime(prospective),"prospective");
 for(const delta of [
  {P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"1"},{P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:""},
  {P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:head},{P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:""},
  {P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"foreign"},{P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:oldReview},
  {P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"true"},{P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM:head+":"+head},
  {P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:old},{P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:old}
 ]){const v={...prospective,...delta};assert.equal(gate(v),false);assert.throws(()=>runtime(v),/HOSTED_DAY8_STAGED_CLAIM_SCOPE/);}
 for(const clock of [Date.parse("2026-12-01T15:59:59.999Z"),Date.parse("2026-12-02T02:05:00.000Z"),NaN])
  assert.throws(()=>runtime(prospective,clock),/HOSTED_DAY8_STAGED_CLAIM_SCOPE/);
 assert.equal(gate(prospective,{triggering_actor:"other"}),false);
 assert.equal(gate(prospective,{ref:"refs/heads/other"}),false);
 assert.equal(gate({...prospective,P6_PRIVATE_POST_PARENT_ENABLED:"true"}),false);
 // This is readiness only, never a current paid/prepare scope.
 assert.throws(()=>requireHostedDay8PausedScope({...prospective,GITHUB_SHA:head}),/HOSTED_DAY8_PAUSED_SCOPE/);
});


test("claimed same-calendar successor admits only an explicit nonpaid signing wake while disabled",()=>{
 const old="3984639013b4672e0fa4690c8e5b0eb78f91a453",oldReview="0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087",head="a".repeat(40);
 const vars={P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head,P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:head,
  P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:"b".repeat(64),P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"0",
  P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:old,P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:old+":"+old,
  P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM:head+":"+head,P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86",
  P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",
  P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"false"};
 const confirm="PREPARE_PUBLISH_NEXT_DUE_SIGNED_SOURCE_DAY_NO_PROVIDER";
 const e={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
  GITHUB_SHA:head,GITHUB_RUN_ATTEMPT:"1",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",
  GITHUB_TRIGGERING_ACTOR:"HKcode22",P6_NONPAID_SOURCE_CONFIRM:confirm,
  V39_P5_MANIFEST_SHA256:"a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e",
  V39_P5_CALENDAR_HASH:"55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b"};
 const w=readFileSync(".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml","utf8");
 const job=w.slice(w.indexOf("  protected-main-one-day-nonpaid:"),w.indexOf("  protected-main-day8-staged-readiness:"));
 const expr=job.match(/if: >-\n\s*(\$\{\{[\s\S]*?\}\})/)?.[1];assert(expr);
 const gate=(v,g={},i={})=>runInNewContext(expr.slice(3,-2).trim(),{
  vars:new Proxy(v,{get:(o,k)=>o[k]??""}),github:{sha:head,ref:"refs/heads/main",event_name:"workflow_dispatch",actor:"HKcode22",triggering_actor:"HKcode22",...g},
  inputs:new Proxy({confirm,...i},{get:(o,k)=>o[k]??""}),format:(f,x)=>{assert.equal(f,"{0}:{0}");return x+":"+x;}},{timeout:1000});
 assert.equal(gate(vars),true);assert.equal(admitP6HostedDay8Preparation({...e,...vars}),8);
 assert.equal(gate(vars,{event_name:"schedule"}),false);
 assert.throws(()=>admitP6HostedDay8Preparation({...e,...vars,GITHUB_EVENT_NAME:"schedule",P6_NONPAID_SOURCE_CONFIRM:""}),/HOSTED_DAY8_PREPARATION_SCOPE/);
 assert.throws(()=>requireHostedDay8PausedScope({...e,...vars,P6_NONPAID_SOURCE_CONFIRM:"",P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"true",
  P6_PRIVATE_SOURCE_REVIEW_MODE:"stored",P6_PRIVATE_SOURCE_PARENT_RO_CONFIRM:"RUN_CURRENT_SIGNED_SOURCE_POST_CYCLE"},{allowSourceReviewWake:true}),/HOSTED_DAY8_PAUSED_SCOPE/);
 for(const delta of [{P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM:""},{P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM:old+":"+old},
  {P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"1"},{P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:old},
  {P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:oldReview},{P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:""},
  {P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:head},{P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:head+":"+head},
  {P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"wrong"},{P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"true"},
  {P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:old},{P6_PRIVATE_POST_PARENT_ENABLED:"true"}]){
  const v={...vars,...delta};assert.equal(gate(v),false);assert.throws(()=>admitP6HostedDay8Preparation({...e,...v}),/HOSTED_DAY8_PREPARATION_SCOPE/);
 }
 assert.equal(gate(vars,{triggering_actor:"other"}),false);
 assert.equal(gate(vars,{}, {run_day_index:"8"}),false);
 assert.throws(()=>admitP6HostedDay8Preparation({...e,...vars,GITHUB_RUN_ATTEMPT:"2"}),/HOSTED_DAY8_PREPARATION_SCOPE/);
 assert.throws(()=>admitP6HostedDay8Preparation({...e,...vars,P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:"invalid"}),/HOSTED_DAY8_PREPARATION_SCOPE/);
});


test("S004/S009 ordinary nonpaid workflow shares exact reviewed-runtime predicate before dependency installation",()=>{
 const source=readFileSync(".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml","utf8");
 const gate=source.slice(source.indexOf("      - name: Exact reviewed main and independent freeze/rights/runtime gates"),source.indexOf("      - name: Prepare and publish at most one eligible independently reviewed future day"));
 assert.match(gate,/p6ReviewedPolicyMatchesRuntime\(process\.env,process\.env\.P6_NONPAID_SOURCE_APPROVED_MAIN_SHA\)/);
 assert.ok(gate.indexOf("node --input-type=module")<gate.indexOf("npm ci"));
 assert.doesNotMatch(gate,/9c9cddb1aaeb04934d94af2937ee158e6d991f6c/);
 for(const k of ["V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED","V39_PHASE6_PROCESS_ARMED","V39_PHASE6_OWNER_APPROVED","P6_NONPAID_SOURCE_RUNTIME_APPROVED","V39_P5_PREPARE_OWNER_APPROVED"])assert.ok(gate.includes('test "$'+k+'"'));
});
