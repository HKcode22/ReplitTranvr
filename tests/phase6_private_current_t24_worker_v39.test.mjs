import assert from "node:assert/strict";
import test from "node:test";
import {createOriginalWaveCoordinator,spreadSignedOriginalPackets,withPgOriginalSourceFence} from "../server/collection/original-lanes.mjs";
import {createHash,generateKeyPairSync} from "node:crypto";
import {verifyP6T24PrecommitClock} from "../server/lib/disruption/phase6PrivateT24RegistryTransport_v39.mjs";
import {readFileSync} from "node:fs";
import {P6_PHASE5B_REVIEWED_POLICY_ANCHOR} from "../server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs";
import {createP6IndependentNonpaidT24SingletonEnv} from "../server/lib/disruption/phase6IndependentNonpaidPreEnrollment_v39.mjs";
import {loadP6CurrentT24CalendarWindows,loadP6LaterCalendarWindows,isP6CurrentPreTrigger,P6_CURRENT_T24_DISPATCH_CONFIRM} from "../server/lib/disruption/phase6LaterCalendarDueDays_v39.mjs";
import {currentT24FailureDiagnostic,runP6BoundedT24Packets,localP6T24SingletonEnv,admitP6CurrentT24Worker} from "../scripts/v39_phase6_private_current_t24_worker_v39.mjs";
import {requireP5CdGithubCurrentPrivateT24Scope,requireP5CdGithubPreRelease} from "../server/lib/disruption/phase5CdGithubPreReleaseGate_v39.ts";
const code="a".repeat(40),h="b".repeat(64);
const env=()=>({GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
 GITHUB_EVENT_NAME:"schedule",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:code,P5_CD_GH_PRE_APPROVED_CODE_SHA:code,
 P5_CD_GH_CODE_LINEAGE_VERIFIED:code+":"+code,P5_CD_GH_PRE_CONFIRM:"ONE_SIGNED_SOURCE_BOUND_CD_PRE_NO_PROVIDER",
 P5_CD_GH_T24_ONE_FLIGHT_CONFIRM:"ONE_REVIEWED_SOURCE_QUEUED_T24_PRE_AND_INDEPENDENT_WITNESS_NO_PROVIDER",
 P5_CD_GH_T24_SCHEDULE_ENABLED:"1",P6_PRIVATE_T24_EXECUTION_ENABLED:"1",P5_CD_GH_PRE_ARMED:"1",
 P5_CD_GH_PRE_STOP:"0",P5_CD_GH_PRE_MODE:"PHASE6_APPROVED",P5_CD_GH_T24_WITNESS_APPROVED:"1",
 V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE6_PROCESS_ARMED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 ADB_AUTO_COLLECT:"0",V39_P5_MANIFEST_SHA256:h,V39_P5_RIGHTS_SHA256:h,
 P5_V39_PRE_DATABASE_URL:"postgresql://phase5_p30_pre_login_20261107:ci@ep-test.neon.tech/neondb?sslmode=require",
 P5_V39_T24_WITNESS_DATABASE_URL:"postgresql://phase5_p30_witness_login_20261107:ci@ep-test.neon.tech/neondb?sslmode=require"});
const packets=n=>Array.from({length:n},(_,i)=>({entry:{packetSha256:(i+1).toString(16).padStart(64,"0"),permit:{horizon:"T-24h"}},cutoff:Date.parse("2030-01-01T00:00:00.000Z")+i}));
test("current T24 stable scope cannot authorize a legacy hash, competing mode or provider credential",()=>{
 const a=env();assert.equal(requireP5CdGithubCurrentPrivateT24Scope(a).rosterSha256,undefined);
 assert.throws(()=>requireP5CdGithubPreRelease(a,{allowReviewedT24Witness:true}));
 for(const b of [{P6_PRIVATE_T24_EXECUTION_ENABLED:"0"},{P5_CD_GH_PRE_ROSTER_SHA256:h},{P5_CD_GH_ROSTER_PATH:"unsafe"},
  {P5_T24_AUTO_DISPATCH_ENABLED:"true"},{P5_CD_GH_QUEUED_T24_EXECUTE:"1"},{RAPIDAPI_KEY:"forbidden"},
  {GITHUB_EVENT_NAME:"workflow_dispatch"},{P5_CD_GH_PRE_STOP:"1"}])
  assert.throws(()=>requireP5CdGithubCurrentPrivateT24Scope({...a,...b}));
 assert.throws(()=>admitP6CurrentT24Worker(a),/PROTECTED_CUSTODY_AND_ENROLLMENT/);
 assert.throws(()=>localP6T24SingletonEnv(a,{}),/NO_EXACT/);
});
test("one attempt per packet within four bounded parallel lanes, aggregate only",async()=>{
 const p=packets(24),seen=new Set();let active=0,peak=0;
 const r=await runP6BoundedT24Packets(p,4,async x=>{
  active++;peak=Math.max(peak,active);assert(!seen.has(x.entry.packetSha256));seen.add(x.entry.packetSha256);
  await Promise.resolve();active--;return "VERIFIED_WITH_CUSTODY";
 });
 assert.equal(peak,4);assert.equal(seen.size,24);assert.equal(r.verified,24);assert.equal(r.custodied,24);assert.equal(r.held,0);
 assert(!JSON.stringify(r).includes(p[0].entry.packetSha256));
});
test("packet-local unknown does not veto independent peers; confirmed custody gaps stay visible",async()=>{
 const p=packets(5),seen=new Set();
 const r=await runP6BoundedT24Packets(p,1,async x=>{
  assert(!seen.has(x.entry.packetSha256));seen.add(x.entry.packetSha256);
  return x===p[0]?"UNKNOWN":x===p[1]?"VERIFIED_CUSTODY_UNKNOWN":"VERIFIED_WITH_CUSTODY";
 });
 assert.equal(r.status,"HOLD_CURRENT_PRIVATE_T24_UNKNOWN_NO_REPLAY");assert.equal(r.attemptedCount,5);
 assert.equal(r.verified,4);assert.equal(r.custodied,3);assert.equal(r.held,2);assert.equal(r.deferredCount,0);
 const shared=await runP6BoundedT24Packets(p,1,async()=> "SHARED_UNKNOWN");
 assert.equal(shared.attemptedCount,1);assert.equal(shared.deferredCount,4);
});
test("unknown PRE stops next attempts and bounds or duplicate packets are refused",async()=>{
 const p=packets(3),r=await runP6BoundedT24Packets(p,1,async()=>{throw Error("synthetic uncertainty");});
 assert.equal(r.attemptedCount,1);assert.equal(r.held,1);assert.equal(r.verified,0);
 await assert.rejects(runP6BoundedT24Packets(p,5,async()=> "NO_DUE"),/UNBOUNDED/);
 await assert.rejects(runP6BoundedT24Packets([p[0],p[0]],1,async()=> "NO_DUE"),/NONUNIQUE/);
 let calls=0;
 const bound=await runP6BoundedT24Packets(p,1,async()=> "NO_DUE",()=>calls++===0?0:720001);
 assert.equal(bound.attemptedCount,0);assert.equal(bound.deferredCount,3);
});

test("explicit current T24 execution has same scoped release; no legacy roster or later PRE bypass",()=>{
 const e={...env(),GITHUB_EVENT_NAME:"workflow_dispatch",P6_PRIVATE_CURRENT_T24_DISPATCH_CONFIRM:P6_CURRENT_T24_DISPATCH_CONFIRM};
 assert.equal(requireP5CdGithubCurrentPrivateT24Scope(e).rosterSha256,undefined);
 assert.throws(()=>requireP5CdGithubPreRelease(e,{allowReviewedT24Witness:true}));
 assert.throws(()=>admitP6CurrentT24Worker(e),/PROTECTED_CUSTODY_AND_ENROLLMENT/);
 assert.equal(isP6CurrentPreTrigger(e),false);
 for(const d of [{P6_PRIVATE_CURRENT_T24_DISPATCH_CONFIRM:"wrong"},{P6_PRIVATE_CURRENT_T24_DISPATCH_CONFIRM:""},
  {GITHUB_EVENT_NAME:"schedule"},{P6_PRIVATE_T24_EXECUTION_ENABLED:"0"},{P5_T24_AUTO_DISPATCH_ENABLED:"true"},
  {P5_CD_GH_PRE_STOP:"1"},{V39_PHASE5_FREEZE_SIGNED:"0"},{P5_CD_GH_ROSTER_PATH:"legacy"},
  {P6_PRIVATE_CURRENT_PRE_DISPATCH_CONFIRM:"RUN_CURRENT_SIGNED_PRE_TICK_NO_PROVIDER"}])
  assert.throws(()=>requireP5CdGithubCurrentPrivateT24Scope({...e,...d}));
});
test("current T24 exact calendar parity; explicit dispatch cannot authorize enrollment",()=>{
 const trust={reviewedCodeSha:code,manifestSha256:h,calendarSha256:h,releaseSha256:h,rightsSha256:h};
 const plans=new Map(),hash=b=>createHash("sha256").update(b).digest("hex");
 const dayPlanSha256s=Array.from({length:31},(_,i)=>{
  const runDayIndex=i+1,bytes=Buffer.from(JSON.stringify({schema:"v39.phase6.reviewed-future-day-source-plan.v1",runDayIndex,
   templates:Array.from({length:12},()=>({runDayIndex,horizon:"T-24h",
    scheduledRequestUtc:"2030-01-01T00:00:00.000Z",earliestPlannedCutoffUtc:"2030-01-01T00:15:00.000Z",
    serviceWindowEndUtc:"2030-01-02T04:00:00.000Z"}))}));
  plans.set("data-collection/phase5/planning/phase6-source-day-"+String(runDayIndex).padStart(2,"0")+".json",bytes);
  return {runDayIndex,sha256:hash(bytes)};
 });
 const policy=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-daily-source-review-policy.v1",
  delegatedDailyPacketProductionApproved:true,approvedCodeSha:code,manifestSha256:h,calendarSha256:h,releaseSha256:h,rightsSha256:h,
  dayPlanSha256s,validFromUtc:"2030-01-01T00:00:00.000Z",validUntilUtc:"2030-03-01T00:00:00.000Z"}));
 const scheduled={...env(),P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED:"1",P6_NONPAID_DAILY_POLICY_BASE64:policy.toString("base64"),
  P6_NONPAID_DAILY_POLICY_SHA256:hash(policy)};
 const manual={...scheduled,GITHUB_EVENT_NAME:"workflow_dispatch",P6_PRIVATE_CURRENT_T24_DISPATCH_CONFIRM:P6_CURRENT_T24_DISPATCH_CONFIRM};
 const read=path=>plans.get(path);
 assert.deepEqual(loadP6CurrentT24CalendarWindows(manual,trust,read),loadP6CurrentT24CalendarWindows(scheduled,trust,read));
 assert.throws(()=>loadP6LaterCalendarWindows(manual,trust,read,"T24"),/EXPLICIT_SCHEDULE_SCOPE_REQUIRED/);
 assert.throws(()=>loadP6CurrentT24CalendarWindows({...manual,P6_PRIVATE_T24_RUN_DAYS:"1"},trust,read),/EXPLICIT_SCHEDULE_SCOPE_REQUIRED/);
});

test("T24 runtime diagnostic preserves bounded known reason and hides unknown exception contents",()=>{
 for(const m of ["HOLD_P6_T24_ENROLL_WRONG_RESTRICTED_TLS_URL","HOLD_P6_CURRENT_T24_STUDY_TRUST_DRIFT","REFUSED_P5_CD_GH_CODE_LINEAGE_BASELINE_NOT_ANCESTOR_OR_EXECUTABLE_DRIFT","HOLD_P7_PROTECTED_PRE_RESOLVER_DISTINCT_TLS_READER"])assert.equal(currentT24FailureDiagnostic(Error(m)),m);
 for(const m of ["postgresql://user:private@host/neondb","HOLD_P6_CURRENT_T24_FOO private-password","HOLD_P6_CURRENT_T24_"+"X".repeat(200),"unexpected SQL exception"])assert.equal(currentT24FailureDiagnostic(Error(m)),"HOLD_P6_CURRENT_T24_REDACTED_NO_REPLAY");
});

test("complete synthetic protected T24 startup with the actual 31 checked-in calendar files",()=>{
 const digest=b=>createHash("sha256").update(b).digest("hex");
 const key=()=>{const {publicKey,privateKey}=generateKeyPairSync("ed25519");return {pem:publicKey.export({format:"pem",type:"spki"}),fp:digest(publicKey.export({format:"der",type:"spki"})),privateWire:Buffer.from(privateKey.export({format:"pem",type:"pkcs8"})).toString("base64")};};
 const day=key(),query=key(),later=key(),custody=key();
 const reader="phase6_private_reader_login_fixture_20261123";
 const trust={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:reader,reviewedCodeSha:code,manifestSha256:h,calendarSha256:h,releaseSha256:h,rightsSha256:h,dayReviewerFingerprintSha256:day.fp,dayReviewerPublicKeyPem:day.pem,queryReviewerFingerprintSha256:query.fp,queryReviewerPublicKeyPem:query.pem};
 const pins=Array.from({length:31},(_,i)=>({runDayIndex:i+1,sha256:digest(readFileSync("data-collection/phase5/planning/phase6-source-day-"+String(i+1).padStart(2,"0")+".json"))}));
 const policy=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:code,manifestSha256:h,calendarSha256:h,releaseSha256:h,rightsSha256:h,frameSha256:h,configSha256:h,dayPlanSha256s:pins,validFromUtc:"2026-11-23T23:45:00.000Z",validUntilUtc:"2026-12-29T04:00:00.000Z",nativeLaterReview:{approved:true,nativeT24ReviewApproved:true,independentT24WitnessProtocolReviewed:true,reviewedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",frameSha256:h,configSha256:h,laterReviewerFingerprintSha256:later.fp,laterReviewerPublicKeyPem:later.pem,maximumPrivateRetentionHours:96,validFromUtc:"2026-11-23T23:45:00.000Z",validUntilUtc:"2026-12-29T04:00:00.000Z",maximumT24ExecutionLanes:4,selectedTConfig:{verifiedProviderNativeSchedule:true,milestone:"departure.scheduledTime.utc",version:"synthetic-test",artifactHash:h,semanticsEvidenceSha256:h}}}));
 const complete={...env(),P6_T24_CUSTODY_ENABLED:"1",P6_T24_CUSTODY_APPROVED:"1",P5_CD_GH_E_ROUTE_FEATURES_APPROVED:"1",P5_CD_GH_E_SUPPLEMENTAL_FEATURES_APPROVED:"1",P6_PRIVATE_T24_CUSTODY_REVIEWER_KEY_BASE64:custody.privateWire,P6_PRIVATE_PUBLISHER_DATABASE_URL:"postgresql://phase6_private_publisher_login_fixture:ci@ep-test.neon.tech/neondb?sslmode=require",P6_PRIVATE_READER_DATABASE_URL:"postgresql://"+reader+":ci@ep-test.neon.tech/neondb?sslmode=require",P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED:"1",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(trust)).toString("base64"),V39_P5_RELEASE_SHA256:h,P6_NONPAID_DAILY_POLICY_BASE64:policy.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:digest(policy)};
 const admitted=admitP6CurrentT24Worker(complete);
 assert.equal(admitted.lanes,4);assert.equal(admitted.calendar.windows.length,31);
 // A candidate independently reviewed nonpaid scope must still run the real
 // T24 startup, exact day plans, restricted roles, and witness prerequisites.
 const reviewed=P6_PHASE5B_REVIEWED_POLICY_ANCHOR;
 const nonpaidPolicy=Buffer.from(JSON.stringify({...JSON.parse(policy.toString("utf8")),approvedCodeSha:reviewed}));
 const nonpaidDigest=digest(nonpaidPolicy);
 const nonpaid={...complete,GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-cd-github-one-queued-t24-witness-main-manual.yml@refs/heads/main",
  V39_PHASE6_PROCESS_ARMED:"0",
  P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",
  P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:code,P5_CD_GH_PRE_APPROVED_CODE_SHA:reviewed,P5_CD_GH_CODE_LINEAGE_VERIFIED:code+":"+reviewed,
  P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify({...trust,reviewedCodeSha:reviewed})).toString("base64"),
  P6_NONPAID_DAILY_POLICY_BASE64:nonpaidPolicy.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:nonpaidDigest,
  P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"v39.nonpaid-pre-preservation.v1:"+code+":"+nonpaidDigest};
 assert.equal(admitP6CurrentT24Worker(nonpaid).calendar.windows.length,31);
 assert.throws(()=>requireP5CdGithubPreRelease({...nonpaid,P5_CD_GH_PRE_ROSTER_SHA256:h},{allowReviewedT24Witness:true}));
 const local=createP6IndependentNonpaidT24SingletonEnv(nonpaid,h);
 assert.equal(requireP5CdGithubPreRelease(local,{allowReviewedT24Witness:true}).rosterSha256,h);
 assert.throws(()=>requireP5CdGithubPreRelease({...local},{allowReviewedT24Witness:true}));
 for(const delta of [{P6_INDEPENDENT_NONPAID_PRE_APPROVAL:""},{P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"v39.nonpaid-pre-enroll.v1:"+code+":"+nonpaidDigest},
  {P6_T24_CUSTODY_APPROVED:"0"},{P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"0"},{P5_CD_GH_PRE_STOP:"1"},{P5_CD_GH_T24_WITNESS_APPROVED:"0"},
  {P5_V39_T24_WITNESS_DATABASE_URL:complete.P5_V39_PRE_DATABASE_URL}])
  assert.throws(()=>admitP6CurrentT24Worker({...nonpaid,...delta}));

 const scope={protocolSha256:digest("prospective conditional protocol"),externalContentUseReviewSha256:digest("reviewed content use")};
 const conditionalPolicy=JSON.parse(policy.toString("utf8"));
 conditionalPolicy.conditionalPreFeatureReview={schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:h,...scope};
 conditionalPolicy.nativeLaterReview.conditionalT24Scope=scope;
 const conditionalBytes=Buffer.from(JSON.stringify(conditionalPolicy));
 const conditional={...complete,P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:scope.protocolSha256,
  P6_NONPAID_DAILY_POLICY_BASE64:conditionalBytes.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:digest(conditionalBytes)};
 assert.equal(admitP6CurrentT24Worker(conditional).trust.conditionalT24Scope.protocolSha256,scope.protocolSha256);
 assert.throws(()=>admitP6CurrentT24Worker({...conditional,P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:""}));
 assert.throws(()=>admitP6CurrentT24Worker({...conditional,P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:digest("wrong protocol")}));
 assert.equal(admitP6CurrentT24Worker({...complete,GITHUB_EVENT_NAME:"workflow_dispatch",P6_PRIVATE_CURRENT_T24_DISPATCH_CONFIRM:P6_CURRENT_T24_DISPATCH_CONFIRM}).lanes,4);
 for(const k of ["P6_T24_CUSTODY_APPROVED","P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED","P6_NONPAID_DAILY_POLICY_SHA256","P6_PRIVATE_READER_DATABASE_URL","P5_CD_GH_PRE_ARMED"])assert.throws(()=>admitP6CurrentT24Worker({...complete,[k]:""}),undefined,k);
});
test("I208/T205 current T24 jobs keep native protocol input and tokenless refusal-only legacy markers in both execution scopes",()=>{
 const workflow=readFileSync(".github/workflows/phase5-cd-github-one-queued-t24-witness-main-manual.yml","utf8");
 const lines=workflow.split("\n");
 const protocol=lines.filter(l=>l.trimStart().startsWith("P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:"));
 assert.equal(protocol.length,2);
 for(const line of protocol){
  assert(line.includes("vars.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256 || ''"));
  assert(!line.includes("vars.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256"));
 }
 const refusal=lines.filter(l=>l.trimStart().startsWith("P6_PHASE5B_DERIVATION_LEGACY_SELECTOR:"));
 assert.equal(refusal.length,2);
 for(const line of refusal)assert(line.includes("vars.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256"));
 const recipe=lines.filter(l=>l.trimStart().startsWith("P6_PHASE5B_DERIVATION_APPROVAL_BASE64:"));
 assert.equal(recipe.length,2);
 for(const line of recipe)assert(line.includes("vars.P6_PHASE5B_CONDITIONAL_DERIVATION_APPROVAL_BASE64"));
 assert.match(workflow,/node scripts\/v39_phase5b_conditional_derived_exec_v39\.mjs npx --no-install tsx scripts\/v39_phase5_cd_github_one_queued_t24_witness_v39\.ts/);
 assert.match(workflow,/node scripts\/v39_phase5b_conditional_derived_exec_v39\.mjs npx --no-install tsx scripts\/v39_phase6_private_current_t24_worker_v39\.mjs/);
});

// F033/S024 W076/H076 T253: exact native and conditional T24 registry
// publication must never commit against a regressing actual database clock.
test("T24 final registry clock retains exact tier lead and rejects clock regression",()=>{
 const at="2030-01-01T00:00:00.000Z",entries=[{cutoffUtc:"2030-01-01T00:15:01.000Z"}];
 for(const conditional of [false,true]){
  assert.doesNotThrow(()=>verifyP6T24PrecommitClock(entries,at,at,conditional));
  assert.doesNotThrow(()=>verifyP6T24PrecommitClock(entries,at,"2030-01-01T00:00:00.999Z",conditional));
  for(const end of ["2029-12-31T23:59:59.999Z","2030-01-01T00:00:01.000Z","2030-01-01T00:15:01.000Z"])
   assert.throws(()=>verifyP6T24PrecommitClock(entries,at,end,conditional),/T24_WINDOW_MISSED_BEFORE_COMMIT/);
  assert.throws(()=>verifyP6T24PrecommitClock([],at,at,conditional),/T24_WINDOW_MISSED_BEFORE_COMMIT/);
  assert.throws(()=>verifyP6T24PrecommitClock([...entries,{cutoffUtc:"2030-01-01T00:15:00.000Z"}],at,at,conditional),/T24_WINDOW_MISSED_BEFORE_COMMIT/);
 }
});

test("UV022 C+D/E native T24 four-shard overlap preserves unrelated original peers",async()=>{
 const sourceA="c23e4567-e89b-42d3-a456-426614174013",sourceB="c23e4567-e89b-42d3-a456-426614174014";
 const signed=packets(6).map((x,i)=>({...x,cutoff:Date.parse("2030-01-01T00:00:00.000Z"),entry:{...x.entry,permit:{
  horizon:"T-24h",manifestSha256:h,expectedSourcePopulationQueryId:i<4?sourceA:sourceB,
  expectedSourceResponseSha256:(i<4?"c":"d").repeat(64)}}}));
 const waves=createOriginalWaveCoordinator(),active=new Map(),started=[],finished=[];let concurrent=0,peak=0;
 const spread=spreadSignedOriginalPackets(signed,x=>x.entry.permit,x=>x.cutoff);
 assert.equal(spread[0].entry.permit.expectedSourcePopulationQueryId,sourceA);
 assert.equal(spread[1].entry.permit.expectedSourcePopulationQueryId,sourceB);
 const result=await runP6BoundedT24Packets(spread,4,async x=>
  waves.withSourceOriginals([x.entry.permit],async()=>{
   const key=x.entry.permit.expectedSourcePopulationQueryId;
   active.set(key,(active.get(key)??0)+1);
   assert.equal(active.get(key),1,"same original must not overlap T24/V0081");
   concurrent++;peak=Math.max(peak,concurrent);started.push(x.entry.packetSha256);
   await new Promise(resolve=>setTimeout(resolve,5));
   concurrent--;active.set(key,active.get(key)-1);finished.push(x.entry.packetSha256);
   return "VERIFIED_WITH_CUSTODY";
  }));
 assert.equal(result.verified,6);assert.equal(result.custodied,6);assert.equal(result.held,0);
 assert.equal(finished.length,6);assert.ok(peak>=2,"independent source originals remain parallel");
 // The staged native T24 runner imports the same coordinator, after
 // read-only due waiting and after the fresh authenticated packet read.
 const source=readFileSync(new URL("../scripts/v39_phase6_private_current_t24_worker_v39.mjs",import.meta.url),"utf8");
 assert.ok(source.includes("originalWaves.withSourceOriginals([exact.permit]"));
 assert.ok(source.includes("spreadSignedOriginalPackets(selected.privatePackets"));
 assert.ok(source.includes("withPgOriginalSourceFence({connect:()=>pre.connect(),permits:[exact.permit],stop:stopped}"));
});
test("UV022 C+D/E T24 conflicting source hash never enters another native Stage14 attempt",async()=>{
 const sourceId="c23e4567-e89b-42d3-a456-426614174013";
 const signed=packets(3).map((x,i)=>({...x,entry:{...x.entry,permit:{
  horizon:"T-24h",manifestSha256:h,expectedSourcePopulationQueryId:sourceId,
  expectedSourceResponseSha256:(i===1?"d":"c").repeat(64)}}}));
 let writes=0;
 assert.throws(()=>spreadSignedOriginalPackets(signed,x=>x.entry.permit,x=>x.cutoff),
  /UNAUTHENTICATED_SOURCE/);
 assert.equal(writes,0);
 const source=readFileSync(new URL("../scripts/v39_phase6_private_current_t24_worker_v39.mjs",import.meta.url),"utf8");
 assert.ok(source.includes("spreadSignedOriginalPackets(selected.privatePackets"));
 assert.ok(source.includes("withPgOriginalSourceFence({connect:()=>pre.connect(),permits:[exact.permit],stop:stopped}"));
});

test("UV022 T24 BUSY source fence is counted separately from no-due and unknown write",async()=>{
 const p=packets(3);
 const x=await runP6BoundedT24Packets(p,1,async()=> "SOURCE_ORIGINAL_BUSY");
 assert.equal(x.sourceOriginalBusyBeforeClaim,3);
 assert.equal(x.skipped,3);
 assert.equal(x.attemptedCount,3);
 assert.equal(x.verified,0);
 assert.equal(x.held,0);
 assert.equal(x.aggregateCountsMayExcludeUnknownCommits,false);
 const src=readFileSync(new URL("../scripts/v39_phase6_private_current_t24_worker_v39.mjs",import.meta.url),"utf8");
 assert.ok(src.includes('sourceOriginalBusyBeforeClaim:sourceBusy'));
 assert.ok(src.includes('guarded.status==="BUSY_BEFORE_CLAIM_NO_WRITE"?"SOURCE_ORIGINAL_BUSY"'));
});

test("C+D E: T24 selected busy source is a scoped hold, never successful complete",async()=>{
 const p=packets(3);
 const partial=await runP6BoundedT24Packets(p,2,async(x)=>
  x===p[0]?"SOURCE_ORIGINAL_BUSY":"VERIFIED_WITH_CUSTODY");
 assert.equal(partial.status,"HOLD_CURRENT_PRIVATE_T24_SOURCE_BUSY_NO_WRITE");
 assert.equal(partial.verified,2);
 assert.equal(partial.custodied,2);
 assert.equal(partial.sourceOriginalBusyBeforeClaim,1);
 assert.equal(partial.skipped,1);
 assert.equal(partial.held,0);
 assert.equal(partial.aggregateCountsMayExcludeUnknownCommits,false);
 const unknown=await runP6BoundedT24Packets(packets(1),1,async()=> "UNKNOWN");
 assert.equal(unknown.status,"HOLD_CURRENT_PRIVATE_T24_UNKNOWN_NO_REPLAY");
 assert.equal(unknown.held,1);
 const file=readFileSync(new URL("../scripts/v39_phase6_private_current_t24_worker_v39.mjs",import.meta.url),"utf8");
 assert.ok(file.includes("if(r.held||r.sourceOriginalBusyBeforeClaim>0)process.exitCode=2;"));
});
