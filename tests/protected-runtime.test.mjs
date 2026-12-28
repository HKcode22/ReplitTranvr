import {verifiedPrimaryIdle} from "./primary-idle-fixture.mjs";
import {test} from "node:test";
import {runRoleBoundOneWake} from "../server/collection/one-wake.mjs";
import {assembleProductionRuntime} from "../server/collection/runtime.mjs";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {spawnSync} from "node:child_process";
import {retentionWakeExitCode,protectedRetentionApplyHostApproved} from "../scripts/uv022-retention-runtime.mjs";
import {isAcknowledgedSourceNoContent,protectedSourceExecutableCodeApproved,protectedStoredSourceHostApproved,pinProtectedStoredSourceScope} from "../scripts/uv022-source-runtime.mjs";
import {loadProtectedRolePlan,createProtectedRuntimePorts,snapshotProtectedCollectorInputs,matchesProtectedDetachedPostReviewSettlement,bindProtectedCollectorInputs,bindProtectedConditionalBundleRole,bindProtectedPreReviewRole,createProtectedPreReviewPublicationTick,runProtectedStoredSourceChild,runRoleBoundProductionCollector,privateRetentionAfterVerifiedPrimary,summarizeAdmittedRetentionWake} from "../server/collection/protected-runtime.mjs";
const sha=x=>createHash("sha256").update(x).digest("hex"),H=x=>x.repeat(64),code="a".repeat(40);
const contract={actor:"SOURCE",databaseUrlEnv:"UV022_TEST_SOURCE_URL",endpointSha256:H("1"),functions:[],tables:[{relation:"clean.flight_population",select:true,insert:true,update:false,delete:false,truncate:false}]};
const raw=roles=>Buffer.from(JSON.stringify({schema:"v39.uv022.protected-role-plan.v1",reviewedCodeSha:code,roles}));
const load=roles=>{const b=raw(roles);return loadProtectedRolePlan(b,sha(b))};

test("W064/S019/F048: signed proof reaches existing publisher with no private report",async()=>{
 const signal=new AbortController().signal,entries=[],wire={payloadBase64:"signed-fixture",signatureBase64:"fixture-signature"};
 const issued=Object.defineProperty({status:"PRE_REVIEW_SWEEP_COMPLETE",selected:1,issued:1,unverified:0},"privateProofs",{value:[{kind:"PRE_PROOF",permit:{reviewed:"fixture"},wire}],enumerable:false});
 const tick=createProtectedPreReviewPublicationTick({issue:async()=>issued,publish:async x=>{entries.push(x);return {status:"PRE_REVIEW_PUBLICATION_BATCH_COMPLETE",verified:1,insertAttempts:1}},signal,limit:4});
 const out=await tick();
 assert.equal(out.status,"PRE_REVIEW_PROOFS_PUBLISHED_VERIFIED");assert.equal(out.issued,1);assert.equal(out.published,1);
 assert.equal(out.insertAttempts,1);assert.equal(out.providerCalls,0);assert.equal(out.scientificPreVerified,false);
 assert.deepEqual(entries[0],[{mode:"PUBLISH",kind:"PRE_PROOF",permit:{reviewed:"fixture"},wire}]);
 assert.ok(!JSON.stringify(out).includes("signed-fixture"));
});
test("S019: a verified individual publication cannot conceal an unrelated rejected or unverified peer",async()=>{
 const signal=new AbortController().signal;
 const issue={status:"PRE_REVIEW_SWEEP_PARTIAL",selected:2,issued:1,unverified:1,rejected:0};
 Object.defineProperty(issue,"privateProofs",{value:[{kind:"PRE_PROOF",permit:{},wire:{payloadBase64:"fixture",signatureBase64:"fixture"}}]});
 const out=await createProtectedPreReviewPublicationTick({issue:async()=>issue,publish:async()=>({status:"PRE_REVIEW_PUBLICATION_BATCH_COMPLETE",verified:1,insertAttempts:1,unverified:0,rejected:0}),signal,limit:4})();
 assert.equal(out.status,"PRE_REVIEW_PUBLICATION_PARTIAL");
 assert.equal(out.published,1);assert.equal(out.unverified,1);
 // An issuer reporting a COMPLETE sweep may still undercount unsiged
 // members. The reviewer cannot turn one published proof into two.
 const inconsistent=Object.defineProperty({status:"PRE_REVIEW_SWEEP_COMPLETE",selected:2,
  issued:1,unverified:0,rejected:0},"privateProofs",{value:issue.privateProofs});
 let issuedCalls=0;
 const partial=await createProtectedPreReviewPublicationTick({
  issue:async()=>inconsistent,publish:async()=>{issuedCalls++;return {
   status:"PRE_REVIEW_PUBLICATION_BATCH_COMPLETE",verified:1,insertAttempts:1};},
  signal,limit:4
 })();
 assert.equal(partial.status,"PRE_REVIEW_PUBLICATION_PARTIAL");
 assert.equal(partial.selected,2);assert.equal(partial.issued,1);
 assert.equal(partial.unverified,1);assert.equal(partial.published,1);
 assert.equal(issuedCalls,1,"publish each reviewed proof once");
 const noPublish=async()=>{throw Error("NO_PUBLICATION_FOR_HELD_PEERS")};
 const zeroIssued=await createProtectedPreReviewPublicationTick({
  issue:async()=>({status:"PRE_REVIEW_SWEEP_PARTIAL",selected:2,issued:0,unverified:2,rejected:0}),
  publish:noPublish,signal,limit:4
 })();
 assert.equal(zeroIssued.status,"PRE_REVIEW_ISSUER_HOLD");
 assert.equal(zeroIssued.selected,2);assert.equal(zeroIssued.unverified,2);assert.equal(zeroIssued.published,0);
 const zeroRejected=await createProtectedPreReviewPublicationTick({
  issue:async()=>({status:"PRE_REVIEW_SWEEP_PARTIAL",selected:1,issued:0,unverified:0,rejected:1}),
  publish:noPublish,signal,limit:4
 })();
 assert.equal(zeroRejected.status,"PRE_REVIEW_ISSUER_HOLD");
 assert.equal(zeroRejected.rejected,1);
 const genuinelyEmpty=await createProtectedPreReviewPublicationTick({
  issue:async()=>({status:"NO_DUE_WORK",selected:0,issued:0,unverified:0,rejected:0}),
  publish:noPublish,signal,limit:4
 })();
 assert.equal(genuinelyEmpty.status,"NO_DUE_WORK");
 // Preserve the opaque, non-enumerable wire exactly as the real issuer
 // does. Spreading the private result deliberately strips the wire.
 const complete=Object.defineProperty({status:"PRE_REVIEW_SWEEP_COMPLETE",selected:1,issued:1,unverified:0,rejected:0},"privateProofs",{value:issue.privateProofs});
 let publisherCalls=0;
 const misleading=await createProtectedPreReviewPublicationTick({issue:async()=>complete,publish:async()=>{publisherCalls++;return {status:"PRE_REVIEW_PUBLICATION_BATCH_HOLD",verified:1,insertAttempts:0}},signal,limit:4})();
 assert.equal(misleading.status,"PRE_REVIEW_PUBLICATION_PARTIAL");
 assert.equal(publisherCalls,1);
 const stripped=await createProtectedPreReviewPublicationTick({issue:async()=>({...complete}),publish:async()=>{publisherCalls++;throw Error("missing wire must not reach publisher")},signal,limit:4})();
 assert.equal(stripped.status,"PRE_REVIEW_PRIVATE_PROOF_MISMATCH_NO_REPLAY");
 assert.equal(publisherCalls,1);
});
test("F048/S019: uncertain publisher and malformed issuer never make another attempt",async()=>{
 const signal=new AbortController().signal;let attempts=0;
 const make=issue=>createProtectedPreReviewPublicationTick({issue,publish:async()=>{attempts++;throw Error("lost ACK")},signal,limit:4});
 const issued=Object.defineProperty({selected:1,issued:1,status:"PRE_REVIEW_SWEEP_COMPLETE"},"privateProofs",{value:[{kind:"PRE_PROOF",permit:{},wire:{payloadBase64:"fixture",signatureBase64:"fixture"}}]});
 assert.equal((await make(async()=>issued)()).status,"PRE_REVIEW_PUBLICATION_UNVERIFIED_NO_REPLAY");assert.equal(attempts,1);
 assert.equal((await make(async()=>({selected:1,issued:0,status:"PRE_REVIEW_SWEEP_PARTIAL"}))()).status,"PRE_REVIEW_ISSUER_HOLD");assert.equal(attempts,1);
 assert.equal((await make(async()=>({selected:1,issued:1,status:"PRE_REVIEW_SWEEP_COMPLETE"}))()).status,"PRE_REVIEW_PRIVATE_PROOF_MISMATCH_NO_REPLAY");assert.equal(attempts,1);
 const c=new AbortController();c.abort();
 assert.equal((await createProtectedPreReviewPublicationTick({issue:async()=>{throw Error("must not issue")},publish:async()=>{throw Error("must not publish")},signal:c.signal,limit:4})()).status,"PRE_REVIEW_WAKE_STOPPED");
});
test("S019: foreign review policy holds only optional review, before opening roles",()=>{
 const ports={get(){throw Error("DO_NOT_OPEN_ROLES")},commission:async()=>false,expectedLogin:()=>undefined};
 const x={intervalMs:100,proof:{limit:4,trust:{reviewedCodeSha:"a",manifestSha256:"b",rightsSha256:"c",expectedReaderSessionLogin:"d"},archive:{policySha256:"p",authorityFingerprintSha256:"f",proofReviewerFingerprintSha256:"e"}},publication:{limit:4,trust:{reviewedCodeSha:"a",manifestSha256:"b",rightsSha256:"c",expectedReaderSessionLogin:"other"},archive:{policySha256:"p",authorityFingerprintSha256:"f",proofReviewerFingerprintSha256:"e"}}};
 const result=bindProtectedCollectorInputs(ports,{preReview:x});
 assert.deepEqual(result.held,["preReview"]);assert.equal(result.configuration.preReview,undefined);
});

test("C009/S009/F003: protected stored SOURCE honors EXACT existing main executable policy, not an extra override",()=>{
 const normal="b".repeat(40),legacy="9c9cddb1aaeb04934d94af2937ee158e6d991f6c";
 assert.equal(protectedSourceExecutableCodeApproved({GITHUB_SHA:normal,V39_P5_APPROVED_CODE_SHA:normal,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:""}),true);
 assert.equal(protectedSourceExecutableCodeApproved({GITHUB_SHA:normal,V39_P5_APPROVED_CODE_SHA:normal}),true);
 assert.equal(protectedSourceExecutableCodeApproved({GITHUB_SHA:normal,V39_P5_APPROVED_CODE_SHA:legacy,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:normal}),true);
 for(const bad of [
  {GITHUB_SHA:normal,V39_P5_APPROVED_CODE_SHA:normal,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:normal},
  {GITHUB_SHA:normal,V39_P5_APPROVED_CODE_SHA:legacy,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:""},
  {GITHUB_SHA:normal,V39_P5_APPROVED_CODE_SHA:legacy,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"c".repeat(40)},
  {GITHUB_SHA:normal,V39_P5_APPROVED_CODE_SHA:"c".repeat(40),P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:normal},
  {GITHUB_SHA:"not-a-commit",V39_P5_APPROVED_CODE_SHA:"not-a-commit"},
  {GITHUB_SHA:normal,V39_P5_APPROVED_CODE_SHA:normal,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"not-a-commit"}
 ])assert.equal(protectedSourceExecutableCodeApproved(bad),false);
});

test("C009/F003: paid SOURCE host approval is isolated from GitHub branch spoofing, rerun and insecure transport",()=>{
 const sha="b".repeat(40);
 const valid={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
  GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"49800000001",GITHUB_SHA:sha,
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-day-source-child-dispatch.yml@refs/heads/main",
  V39_P5_APPROVED_CODE_SHA:sha,V39_P5_SOURCE_OWNER_APPROVED:"1",ADB_AUTO_COLLECT:"0"};
 assert.equal(protectedStoredSourceHostApproved(valid),true);
 for(const injected of [
  {NODE_TLS_REJECT_UNAUTHORIZED:"0"},{GITHUB_RUN_ATTEMPT:"2"},
  {GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart"},{GITHUB_EVENT_NAME:"pull_request"},
  {GITHUB_SHA:"c".repeat(40)},{V39_P5_SOURCE_OWNER_APPROVED:"0"},
  {ADB_AUTO_COLLECT:"1"},{DATABASE_URL:"postgresql://forbidden"},
  {V39_DATABASE_RUNTIME_URL:"postgresql://forbidden"},
  {GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/unapproved.yml@refs/heads/main"}
 ])assert.equal(protectedStoredSourceHostApproved({...valid,...injected}),false,JSON.stringify(injected));
});

test("S018/F017/F048: only independently acknowledged SOURCE 204 can suppress dependent PRE",()=>{
 const base={status:"PROVIDER_NO_CONTENT",httpStatus:204,outcomeAcknowledged:true,originalVerified:false};
 assert.equal(isAcknowledgedSourceNoContent(base),true);
 for(const x of [
  {...base,outcomeAcknowledged:false},
  {...base,originalVerified:true},
  {...base,originalVerified:undefined},
  {...base,httpStatus:503},
  {...base,status:"HOLD_NO_REPLAY"},
  {...base,status:"SOURCE_ORIGINAL_VERIFIED"},
  {...base,httpStatus:200},
  null
 ])assert.equal(isAcknowledgedSourceNoContent(x),false);
});
test("F015/S040: private deletion follows verified clean primary, not parallel/unknown primary",async()=>{
 const clean={status:"NO_DUE_WORK",dueCount:0,invalid:0,deletionStopUnresolved:false,hardOverdue:0,foreignHardOverdue:0};
 assert.equal(privateRetentionAfterVerifiedPrimary(clean),false);
 const verified=await verifiedPrimaryIdle();assert.equal(privateRetentionAfterVerifiedPrimary(verified),true);
 assert.equal(privateRetentionAfterVerifiedPrimary({...verified}),false);
 // Historical late cleanup remains an incident, not a permanent new
 // blocker to a separately scoped lawful private due-only deletion.
 assert.equal(privateRetentionAfterVerifiedPrimary({...clean,initialHardOverdue:4,deadlineEvidenceHold:true}),false);
 for(const bad of [
  null,{...clean,status:"RETENTION_STATUS_UNAVAILABLE"},
  {...clean,status:"RETENTION_REMAINS",dueCount:1,removed:8,batches:8},
  {...clean,status:"UNKNOWN_DELETE_NO_REPLAY"},
  {...clean,dueCount:1},{...clean,dueCount:undefined},
  {...clean,invalid:1},{...clean,invalid:undefined},
  {...clean,hardOverdue:1},{...clean,foreignHardOverdue:1},
  {...clean,deletionStopUnresolved:true},{...clean,deletionStopUnresolved:undefined},
  {...clean,status:"RETENTION_VERIFY_ONLY"}
 ])assert.equal(privateRetentionAfterVerifiedPrimary(bad),false);
});
test("F015/S040: independent retention wake reports held lanes and historical deadline evidence",()=>{
 const clean={lane:"PRIVATE_RETENTION",status:"NO_DUE_WORK",dueCount:0,removed:7,invalid:0,deletionStopUnresolved:false,hardOverdue:0,foreignHardOverdue:0};
 assert.equal(summarizeAdmittedRetentionWake({PRIVATE_RETENTION:clean}).status,"RETENTION_WAKE_COMPLETE");
 const overdue={...clean,lane:"PRIMARY_RETENTION",removed:3,deadlineEvidenceHold:true,initialHardOverdue:3};
 assert.equal(summarizeAdmittedRetentionWake({PRIMARY_RETENTION:overdue,PRIVATE_RETENTION:clean}).status,"RETENTION_WAKE_DEADLINE_EVIDENCE");
 // A lost per-tick incident flag must not erase actual initial hard overdue.
 const lostFlag={...clean,lane:"PRIMARY_RETENTION",initialHardOverdue:2,removed:2};
 assert.equal(summarizeAdmittedRetentionWake({PRIMARY_RETENTION:lostFlag}).status,"RETENTION_WAKE_DEADLINE_EVIDENCE");
 // A contradictory no-due status with a positive due count cannot authorize
 // a clean outcome; keep the original readback for operator reconciliation.
 const inconsistent={lane:"PRIMARY_RETENTION",status:"NO_DUE_WORK",dueCount:1,removed:2};
 assert.equal(summarizeAdmittedRetentionWake({PRIMARY_RETENTION:inconsistent}).status,"RETENTION_WAKE_RECONCILIATION_REQUIRED");
 const verifyDue={...clean,status:"RETENTION_VERIFY_ONLY",dueCount:7,removed:undefined};
 assert.equal(summarizeAdmittedRetentionWake({PRIVATE_RETENTION:verifyDue}).status,"RETENTION_WAKE_RECONCILIATION_REQUIRED");
 const verifyEmpty={...verifyDue,dueCount:0};
 assert.equal(summarizeAdmittedRetentionWake({PRIVATE_RETENTION:verifyEmpty}).status,"RETENTION_WAKE_VERIFY_ONLY_NO_DELETION");
 assert.equal(summarizeAdmittedRetentionWake({PRIMARY_RETENTION:clean,PRIVATE_RETENTION:verifyEmpty}).status,"RETENTION_WAKE_VERIFY_ONLY_NO_DELETION");

 // A sanitized success label cannot conceal missing STOP, invalid-row or
 // hard-deadline fields; the original restricted reader must supply them.
 for(const field of ["invalid","deletionStopUnresolved","hardOverdue","foreignHardOverdue"]){
  const incomplete={...clean};delete incomplete[field];
  assert.equal(summarizeAdmittedRetentionWake({PRIVATE_RETENTION:incomplete}).status,"RETENTION_WAKE_RECONCILIATION_REQUIRED");
 }
 for(const mutation of [
  {invalid:1},{deletionStopUnresolved:true},{hardOverdue:1},{foreignHardOverdue:-1}
 ])assert.equal(summarizeAdmittedRetentionWake({PRIMARY_RETENTION:{...clean,...mutation}}).status,"RETENTION_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(summarizeAdmittedRetentionWake({PRIVATE_RETENTION:{...clean,status:"RETENTION_VERIFY_ONLY",removed:1}}).status,"RETENTION_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(summarizeAdmittedRetentionWake({PRIMARY_RETENTION:{...clean,providerCalls:1}}).status,"RETENTION_WAKE_RECONCILIATION_REQUIRED");
 const foreignIncident={...clean,foreignHardOverdue:2};
 assert.equal(summarizeAdmittedRetentionWake({PRIVATE_RETENTION:foreignIncident}).status,"RETENTION_WAKE_DEADLINE_EVIDENCE");

 assert.equal(summarizeAdmittedRetentionWake({PRIMARY_RETENTION:{status:"NO_DUE_WORK",removed:1}}).status,"RETENTION_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(summarizeAdmittedRetentionWake({PRIMARY_RETENTION:{...clean,deletionStopUnresolved:true}}).status,"RETENTION_WAKE_RECONCILIATION_REQUIRED");
 const failed={lane:"PRIMARY_RETENTION",status:"RETENTION_LANE_FAILED_RECONCILIATION_REQUIRED"};
 const r=summarizeAdmittedRetentionWake({PRIMARY_RETENTION:failed,PRIVATE_RETENTION:clean});
 assert.equal(r.status,"RETENTION_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(r.lanes.PRIVATE_RETENTION.removed,7);
 assert.throws(()=>summarizeAdmittedRetentionWake({SOURCE:clean}),/RETENTION_RESULT_SCOPE/);
});
test("C009: protected role plan exact byte pin, code, endpoint and actor scope; no admin credentials",async()=>{
 const bytes=raw({SOURCE_WRITE:contract}),p=loadProtectedRolePlan(bytes,sha(bytes));
 assert.throws(()=>loadProtectedRolePlan(bytes,H("2")),/ROLE_PLAN_PIN/);
 assert.throws(()=>{p.roles.SOURCE_WRITE.endpointSha256=H("2")},TypeError);
 assert.throws(()=>{p.roles.SOURCE_WRITE.tables[0].insert=false},TypeError);
 assert.equal(p.roles.SOURCE_WRITE.tables[0].insert,true);
 assert.throws(()=>load({SOURCE_WRITE:{...contract,actor:"PRE"}}),/ROLE_ALIAS/);
 assert.throws(()=>load({SOURCE_WRITE:{...contract,databaseUrlEnv:"DATABASE_URL"}}),/ROLE_ALIAS/);
 assert.throws(()=>load({SOURCE_WRITE:contract,SOURCE_READ:{...contract,endpointSha256:H("2")}}),/ROLE_ENDPOINT_DRIFT/);
 assert.throws(()=>createProtectedRuntimePorts({plan:p,env:{},actualCodeSha:"b".repeat(40)}),/ROLE_PLAN_CODE/);
 const ports=createProtectedRuntimePorts({plan:p,env:{},actualCodeSha:code});
 const lines=[],real=console.error;console.error=(...a)=>lines.push(a.join(" "));
 try{assert.equal(await ports.commission(["SOURCE_WRITE"]),false)}finally{console.error=real}
 // A check that throws is run once more, and each failure is named.
 assert.deepEqual(lines,["UV022_ROLE_CHECK_FAILED SOURCE_WRITE UV022_ROLE_CONNECTION_REFUSED attempt 1",
  "UV022_ROLE_CHECK_FAILED SOURCE_WRITE UV022_ROLE_CONNECTION_REFUSED attempt 2"]);
 await ports.close();
});
test("C009/S040: role-bound collector config with unavailable paid role leaves independently configured retention",async()=>{
 const pool=()=>({connect:async()=>{throw Error("fixture cannot connect")}}),pools={PRIMARY_WRITER:pool(),PRIMARY_READER:pool()};
 const ports={get:n=>{if(!pools[n])throw Error("missing role");return pools[n]},commission:async()=>true,has:n=>Boolean(pools[n]),expectedLogin:()=>undefined};
 const b=bindProtectedCollectorInputs(ports,{source:{},retention:{primary:{assertCommissioned:async()=>true,intervalMs:100,limit:32,maxBatches:2},private:{}}});
 assert.deepEqual(b.held,["source","private_retention"]);
 assert.equal(b.configuration.retention.primary.writer,pools.PRIMARY_WRITER);
 assert.equal(await b.configuration.retention.primary.assertCommissioned(),true);
 assert.equal(b.releaseReady,false);
});
test("C009: staged retention executable refuses clean branch without opening DB or importing live runner",()=>{
 const r=spawnSync(process.execPath,["scripts/uv022-retention-runtime.mjs","--once"],{encoding:"utf8",env:{GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",GITHUB_SHA:code}});
 assert.equal(r.status,2);assert.match(r.stderr,/UV022_PROTECTED_RETENTION_REFUSED_NO_REPLAY/);
 assert.equal(r.stdout,"");
});

test("S019/W064: protected enrollment and preservation require explicit independent input and credentials",async()=>{
 const pool=()=>({connect:async()=>{throw Error("fixture must not connect")}});
 const makePorts=pools=>({get:n=>{if(!pools[n])throw Error("missing role");return pools[n]},commission:async()=>true,has:n=>Boolean(pools[n]),expectedLogin:()=> "phase7_pre_reader_fixture"});
 const inputs={prepare:{assertEnrollmentCommissioned:async()=>true},pre:{assertPreCommissioned:async()=>true}};
 const enrollment=bindProtectedCollectorInputs(makePorts({DAY_READER:pool(),PREPARE:pool()}),{prepare:inputs.prepare});
 assert.deepEqual(enrollment.held,[]);assert.ok(enrollment.configuration.prepare);assert.equal(enrollment.configuration.pre,undefined);
 assert.equal(await enrollment.configuration.prepare.assertEnrollmentCommissioned(),true);
 const preservation=bindProtectedCollectorInputs(makePorts({DAY_READER:pool(),PRE_WRITER:pool(),SOURCE_READ:pool(),FRAGMENT_READER:pool()}),{pre:inputs.pre});
 assert.deepEqual(preservation.held,[]);assert.ok(preservation.configuration.pre);assert.equal(preservation.configuration.prepare,undefined);
 assert.equal(await preservation.configuration.pre.assertPreCommissioned(),true);
 // A PRE-only request cannot implicitly use or even require the separate
 // enrollment actor, including when that actor happens to be available.
 const noAccidentalEnrollment=bindProtectedCollectorInputs(makePorts({DAY_READER:pool(),PREPARE:pool()}),{pre:inputs.pre});
 assert.deepEqual(noAccidentalEnrollment.held,["pre"]);
 assert.equal(noAccidentalEnrollment.configuration.prepare,undefined);
 const both=bindProtectedCollectorInputs(makePorts({DAY_READER:pool(),PREPARE:pool(),PRE_WRITER:pool(),SOURCE_READ:pool(),FRAGMENT_READER:pool()}),inputs);
 assert.deepEqual(both.held,[]);
 assert.ok(both.configuration.prepare);assert.ok(both.configuration.pre);
});

test("W068/W075 I282/T279: original protected POST route reader reaches existing recovery lane with no paid actors",async()=>{
 const {publicKey}=generateKeyPairSync("ed25519");
 const keyPem=publicKey.export({type:"spki",format:"pem"});
 const login="phase6_private_reader_login_fixture01";
 const trust={independentStudyTrustPinsApproved:true,reviewedCodeSha:code,
  expectedReaderSessionLogin:login,manifestSha256:H("1"),calendarSha256:H("2"),
  releaseSha256:H("3"),rightsSha256:H("4"),
  dayReviewerFingerprintSha256:sha(publicKey.export({type:"spki",format:"der"})),
  dayReviewerPublicKeyPem:keyPem,queryReviewerFingerprintSha256:H("5")};
 const reference={runDayIndex:14,requestSha256:sha("uv022 signed POST request fixture"),githubRunId:"123456",
  trust:{pins:{expectedManifestSha256:trust.manifestSha256,
   expectedReviewedCodeSha:trust.reviewedCodeSha,
   expectedSourceRightsSha256:trust.rightsSha256,
   expectedReviewerFingerprintSha256:sha("uv022 independent POST reviewer fingerprint fixture"),
   independentDetachedGeometryReviewApproved:true}}};
 const archive={trust,references:[reference]},signal=new AbortController().signal;
 let archiveConnects=0,sourceConnects=0;
 const day={connect:async()=>{archiveConnects++;throw Error("restricted signed-route fixture checkout")}};
 const source={connect:async()=>{sourceConnects++;throw Error("source clock must be independently commissioned")}};
 const pools={DAY_READER:day,SOURCE_READ:source},calls=[],gets=[];
 const ports={get:n=>{gets.push(n);if(!pools[n])throw Error("unauthorized role "+n);return pools[n]},
  commission:async n=>{calls.push(n);return true},
  has:n=>Boolean(pools[n]),expectedLogin:n=>n==="DAY_READER"?login:undefined};
 const config={routeArchive:archive,intervalMs:100,limit:8,
  assertCommissioned:async()=>true,credential:"must not cross boundary",
  consumeVerifiedCapture:()=>{throw Error("not a recovery capability")}};
 const bound=bindProtectedCollectorInputs(ports,{post:{},postRecovery:config});
 assert.deepEqual(bound.held,["post"]);assert.equal(bound.configuration.post,undefined);
 const recovery=bound.configuration.postRecovery;
 assert.equal(recovery.sourcePool,source);assert.equal(recovery.routeArchive,undefined);
 assert.equal(typeof recovery.readReviewedRoutes,"function");
 assert.equal(recovery.credential,undefined);assert.equal(recovery.consumeVerifiedCapture,undefined);
 assert.deepEqual(gets,["DAY_READER","SOURCE_READ"]);
 assert.equal(await recovery.assertCommissioned(),true);
 assert.deepEqual(calls,[["DAY_READER","SOURCE_READ"]]);
 const runtime=assembleProductionRuntime({...bound.configuration,signal});
 assert.equal(runtime.readiness.POST_RECOVER,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(runtime.readiness.POST_ACQUIRE,"NOT_CONNECTED");
 assert.equal(runtime.readiness.POST_SETTLE,"NOT_CONNECTED");
 assert.equal(archiveConnects,0);assert.equal(sourceConnects,0);
 // A real scan must use the original restricted DAY_READER, not an
 // arbitrary caller callback, paid reserve role or second review archive.
 await assert.rejects(recovery.readReviewedRoutes({
  limit:1,observedAtUtc:"2026-12-17T09:00:00.000Z",signal
 }),/restricted signed-route fixture checkout/);
 assert.equal(archiveConnects,1);assert.equal(sourceConnects,0);
 const malicious={references:[reference]};
 let getterInvocations=0;
 Object.defineProperty(malicious,"trust",{enumerable:true,get(){getterInvocations++;return trust}});
 const forbiddenCallback=async()=>{throw Error("unreviewed custom source");};
 for(const bad of [
  {...config,readReviewedRoutes:forbiddenCallback},
  {...config,routeArchive:{trust}},
  {...config,routeArchive:{trust,references:[{...reference,requestSha256:H("6")}]}},
  {...config,routeArchive:{trust:{...trust,expectedReaderSessionLogin:"foreign_login"},references:[reference]}},
  {...config,routeArchive:malicious},
  {...config,routeArchive:undefined}
 ]){
  const stopped=bindProtectedCollectorInputs(ports,{postRecovery:bad});
  assert.deepEqual(stopped.held,["postRecovery"]);
  assert.equal(stopped.configuration.postRecovery,undefined);
 }
 assert.equal(getterInvocations,0);
 assert.equal(archiveConnects,1);assert.equal(sourceConnects,0);
 assert.ok(gets.every(n=>n==="DAY_READER"||n==="SOURCE_READ"));
});

test("W075/S039/C009: conditional settlement and reconcile-only use separate role scopes and no default authorization",async()=>{
 const signal=new AbortController().signal,selected=[],pool={connect:async()=>{throw Error("must not connect")}};
 const ports={get:n=>{selected.push(n);return pool},commission:async()=>true};
 const policy={};
 assert.throws(()=>bindProtectedConditionalBundleRole(ports,"SETTLE",{policy,assertCommissioned:async()=>true},signal),/BUNDLE_ROLE_CONFIG/);
 assert.deepEqual(selected,[]);
 const read=bindProtectedConditionalBundleRole(ports,"RECONCILE_ONLY",{policy,assertCommissioned:async()=>false},signal);
 assert.deepEqual(selected,["BUNDLE_READER"]);
 await assert.rejects(read({bundle:{},approvalSha256:H("1")}),/BUNDLE_ROLE_ADMISSION/);
 await assert.rejects(read({bundle:{},approvalSha256:H("1"),writer:pool}),/BUNDLE_ROLE_ADMISSION/);
 const write=bindProtectedConditionalBundleRole(ports,"SETTLE",{policy,assertCommissioned:async()=>false,liveAdmission:async()=>false},signal);
 assert.deepEqual(selected,["BUNDLE_READER","BUNDLE_READER","BUNDLE_WRITER"]);
 await assert.rejects(write({bundle:{},approvalSha256:H("1")}),/BUNDLE_ROLE_ADMISSION/);
});

test("W068/S039/C009: detached route publisher rejects extra admission and actor-login drift before pool access",()=>{
 const signal=new AbortController().signal,selected=[],pool={connect:async()=>{throw Error("fixture must not connect")}};
 const ports={get:name=>{selected.push(name);return pool},commission:async()=>true,
  expectedLogin:name=>name==="DAY_READER"?"day_reader_fixture":name==="REVIEW_PUBLISHER"?"publisher_fixture":undefined};
 const trust={expectedReaderSessionLogin:"day_reader_fixture",expectedPublisherSessionLogin:"publisher_fixture"};
 const config={trust,references:[{runDayIndex:1,requestSha256:H("1"),githubRunId:"49763710511",trust:{pins:{}}}],assertCommissioned:async()=>true};
 assert.throws(()=>bindProtectedConditionalBundleRole(ports,"PUBLISH_DETACHED_POST_ROUTE",
  {...config,liveAdmission:async()=>true},signal),/DETACHED_POST_ROUTE_PUBLISHER_CONFIG/);
 assert.throws(()=>bindProtectedConditionalBundleRole(ports,"PUBLISH_DETACHED_POST_ROUTE",
  {...config,trust:{...trust,expectedPublisherSessionLogin:"unreviewed_login"}},signal),/DETACHED_POST_ROUTE_PUBLISHER_CONFIG/);
 assert.deepEqual(selected,[]);
});

test("W075/S039: retained-fragment receiver uses only the existing read role and rejects injected writer or source fields",async()=>{
 const signal=new AbortController().signal,selected=[],pool={connect:async()=>{throw Error("must not connect")}};
 const ports={get:n=>{selected.push(n);return pool},commission:async()=>false,expectedLogin:()=> "phase7_fixture_pre_reader"};
 const read=bindProtectedConditionalBundleRole(ports,"READ_FRAGMENTS",{policy:{},assertCommissioned:async()=>false},signal);
 assert.deepEqual(selected,["FRAGMENT_READER"]);
 await assert.rejects(read({references:[],writer:pool}),/BUNDLE_ROLE_ADMISSION/);
 await assert.rejects(read({references:[]}),/RETAINED_FRAGMENT_SCOPE/); // uncompiled policy is not authority
 assert.throws(()=>bindProtectedConditionalBundleRole(ports,"READ_FRAGMENTS",{policy:{},assertCommissioned:async()=>true,liveAdmission:async()=>true},signal),/BUNDLE_ROLE_CONFIG/);
});


test("W075/S039: protected POST comparison reader uses pinned route trust and only SOURCE_READ",async()=>{
 const signal=new AbortController().signal,selected=[],pool={connect:async()=>{throw Error("must not connect")}};
 const ports={get:n=>{selected.push(n);return pool},commission:async()=>false};
 const read=bindProtectedConditionalBundleRole(ports,"READ_POST_DRAFTS",{routeTrust:{pins:{}},assertCommissioned:async()=>true},signal);
 assert.deepEqual(selected,["SOURCE_READ"]);
 await assert.rejects(read({input:{},members:[{}],trust:{}}),/BUNDLE_ROLE_ADMISSION/);
 await assert.rejects(read({input:{},members:[]}),/DETACHED_POST_DRAFT_SCOPE/);
 assert.equal((await read({input:{},members:[{}]})).status,"DETACHED_POST_DRAFT_HOLD");
 assert.throws(()=>bindProtectedConditionalBundleRole(ports,"READ_POST_DRAFTS",{routeTrust:{},assertCommissioned:async()=>true,liveAdmission:async()=>true},signal),/BUNDLE_ROLE_CONFIG/);
});


test("W075/S039: protected settlement supervisor binds only existing bundle actors, no acquisition dependency",async()=>{
 const pools={BUNDLE_READER:{connect:async()=>{throw Error("fixture must not connect")}},BUNDLE_WRITER:{connect:async()=>{throw Error("fixture must not connect")}}},selected=[],checked=[];
 const ports={get:n=>{selected.push(n);if(!pools[n])throw Error("missing role");return pools[n]},commission:async names=>{checked.push(names);return false}};
 const base={policy:{},readReviewedBundles:async()=>[],assertCommissioned:async()=>true,intervalMs:100,limit:8};
 const read=bindProtectedCollectorInputs(ports,{postSettlement:{...base,mode:"RECONCILE_ONLY"}});
 assert.deepEqual(read.held,[]);assert.deepEqual(selected,["BUNDLE_READER"]);assert.equal(read.configuration.postSettlement.writer,undefined);
 assert.equal(await read.configuration.postSettlement.assertCommissioned(),false);assert.deepEqual(checked,[["BUNDLE_READER"]]);
 const write=bindProtectedCollectorInputs(ports,{postSettlement:{...base,mode:"SETTLE",liveAdmission:async()=>false}});
 assert.deepEqual(write.held,[]);assert.deepEqual(selected,["BUNDLE_READER","BUNDLE_READER","BUNDLE_WRITER"]);
 assert.equal(write.configuration.postSettlement.writer,pools.BUNDLE_WRITER);assert.equal(await write.configuration.postSettlement.liveAdmission({}),false);
 assert.deepEqual(bindProtectedCollectorInputs(ports,{postSettlement:{...base,mode:"RECONCILE_ONLY",writer:pools.BUNDLE_WRITER}}).held,["postSettlement"]);
});

test("W064/W076: protected candidate reviewer has only SOURCE_READ, no writer or caller trust override",async()=>{
 const selected=[],pool={connect:async()=>{throw Error("must not connect")}},signal=new AbortController().signal;
 const ports={get:n=>{selected.push(n);return pool},commission:async()=>false,expectedLogin:()=>undefined};
 const config={sourceReadTrust:{manifestSha256:H("1"),rightsSha256:H("2"),providerContractSha256:H("3"),releaseSha256:H("4"),limits:{timeoutMs:100,maxBodyBytes:1000,maxRows:10,sourceAccessSeconds:60,rightsNotAfterUtc:"2027-01-01T00:00:00.000Z"}},assertCommissioned:async()=>true};
 const read=bindProtectedPreReviewRole(ports,"candidate",config,signal);
 assert.deepEqual(selected,["SOURCE_READ"]);
 const reference={queryDigestSha256:H("5"),githubRunId:"123456",runDayIndex:1,earlyDrawSha256:H("6")};
 await assert.rejects(read({reference,limit:1,sourceReadTrust:{}}),/PRE_CANDIDATE_ROLE_ADMISSION/);
 assert.equal((await read({reference,limit:1})).status,"PRE_CANDIDATE_HOLD");
 assert.throws(()=>bindProtectedPreReviewRole(ports,"candidate",{...config,proofSigningKey:{}},signal),/PRE_CANDIDATE_ROLE_CONFIG/);
});

test("W064: automatic candidate reader has only SOURCE_READ and denied admission never reads",async()=>{
 const selected=[],pool={connect:async()=>{throw Error("must not connect")}},signal=new AbortController().signal;
 const ports={get:n=>{selected.push(n);return pool},commission:async()=>false,expectedLogin:()=>undefined};
 const config={sourceReadTrust:{manifestSha256:H("1"),rightsSha256:H("2"),providerContractSha256:H("3"),releaseSha256:H("4"),limits:{timeoutMs:100,maxBodyBytes:1000,maxRows:10,sourceAccessSeconds:60,rightsNotAfterUtc:"2027-01-01T00:00:00.000Z"}},assertCommissioned:async()=>true,limit:8};
 const sweep=bindProtectedPreReviewRole(ports,"candidateSweep",config,signal);
 assert.deepEqual(selected,["SOURCE_READ"]);assert.equal((await sweep()).status,"PRE_CANDIDATE_HOLD");
});
test("W075: association evidence process has exactly retained reader and POST source reader",async()=>{
 const selected=[],pool=()=>({connect:async()=>{throw Error("must not connect")}}),pools={FRAGMENT_READER:pool(),SOURCE_READ:pool()};
 const ports={get:n=>{selected.push(n);return pools[n]},commission:async()=>false,expectedLogin:()=>undefined};
 const signal=new AbortController().signal;
 const read=bindProtectedConditionalBundleRole(ports,"READ_ASSOCIATION_EVIDENCE",{policy:{},routeTrust:{},assertCommissioned:async()=>true},signal);
 assert.deepEqual(selected,["FRAGMENT_READER","SOURCE_READ"]);
 await assert.rejects(read({input:{},entries:[],trust:{}}),/BUNDLE_ROLE_ADMISSION/);
 assert.throws(()=>bindProtectedConditionalBundleRole(ports,"READ_ASSOCIATION_EVIDENCE",{policy:{},routeTrust:{},assertCommissioned:async()=>true,liveAdmission:async()=>true},signal),/BUNDLE_ROLE_CONFIG/);
});


test("C009/S009: exact SOURCE limits share role-plan pin; no commissioned child opens on hold",async()=>{
 const sourceLimits={manifestSha256:H("a"),rightsSha256:H("b"),timeoutMs:15000,maxBodyBytes:4194304,maxRows:10000,sourceAccessSeconds:82800,rightsNotAfterUtc:"2026-12-31T00:00:00.000Z",pacingHeadroomSeconds:5};
 const bytes=Buffer.from(JSON.stringify({...JSON.parse(raw({SOURCE_WRITE:contract})),sourceLimits}));
 assert.deepEqual(loadProtectedRolePlan(bytes,sha(bytes)).sourceLimits,sourceLimits);
 const bad=Buffer.from(JSON.stringify({...JSON.parse(bytes),sourceLimits:{...sourceLimits,sourceAccessSeconds:82801}}));
 assert.throws(()=>loadProtectedRolePlan(bad,sha(bad)),/SOURCE_LIMITS/);
 let opened=0;
 const result=await runProtectedStoredSourceChild({ports:{get(){opened++;throw Error("forbidden")},commission:async()=>false},reader:{trust:{},scope:{}},credential:"fixture-only",pacingHeadroomSeconds:5,signal:new AbortController().signal});
 assert.equal(result.status,"HOLD_SCOPE_OR_STOP");assert.equal(opened,0);
});

test("F015/S040: retention executable returns nonzero for held or historical deadline evidence",()=>{
 const clean={status:"NO_DUE_WORK",dueCount:0,hardOverdue:0,foreignHardOverdue:0,invalid:0,deletionStopUnresolved:false};
 const exit=x=>retentionWakeExitCode(summarizeAdmittedRetentionWake({PRIMARY_RETENTION:x}));
 assert.equal(exit({...clean,removed:1}),0);
 assert.equal(exit({...clean,status:"RETENTION_VERIFY_ONLY"}),0);
 for(const x of [{...clean,status:"RETENTION_VERIFY_ONLY",dueCount:7},{...clean,dueCount:1},{status:"NO_DUE_WORK"},{...clean,initialHardOverdue:2},{...clean,invalid:1},{...clean,deletionStopUnresolved:true},{...clean,hardOverdue:1}])assert.equal(exit(x),2);
 assert.equal(retentionWakeExitCode({status:"UNKNOWN"}),2);
 const attempted=spawnSync(process.execPath,[new URL("../scripts/uv022-retention-runtime.mjs",import.meta.url).pathname,"--once"],{env:{PATH:process.env.PATH},encoding:"utf8"});
 assert.equal(attempted.status,2);assert.match(attempted.stderr,/UV022_PROTECTED_RETENTION_REFUSED_NO_REPLAY/);
});

test("F048/S019: sparse private proof handoff cannot reach the restricted publisher",async()=>{
 const signal=new AbortController().signal;
 let calls=0;
 const issue=Object.defineProperty({status:"PRE_REVIEW_SWEEP_COMPLETE",selected:2,issued:2,unverified:0,rejected:0},"privateProofs",{value:[{kind:"PRE_PROOF",permit:{},wire:{payloadBase64:"fixture",signatureBase64:"fixture"}},,]});
 assert.equal(issue.privateProofs.length,2);
 const result=await createProtectedPreReviewPublicationTick({issue:async()=>issue,publish:async()=>{calls++;return {status:"PRE_REVIEW_PUBLICATION_BATCH_COMPLETE",verified:2,insertAttempts:2}},signal,limit:4})();
 assert.equal(result.status,"PRE_REVIEW_PRIVATE_PROOF_MISMATCH_NO_REPLAY");
 assert.equal(calls,0);assert.equal(result.published,0);
});

test("C009/S019: protected role-binding rejection is not a successful empty runtime",async()=>{
 const plan=load({SOURCE_WRITE:contract});
 const result=await runRoleBoundProductionCollector({
  plan,env:{},actualCodeSha:code,inputs:{source:{}},
  signal:new AbortController().signal,sessionDeadlineMs:100
 });
 assert.equal(result.status,"RUNTIME_CONFIGURATION_HELD_NO_ACTIVE_LANES");
 assert.deepEqual(result.configurationHeld,["source"]);
 assert.equal(result.releaseReady,false);
 // The requested, unbound SOURCE lane must now be visible as held; it
 // must never disappear into a successful empty session.
 assert.deepEqual(Object.keys(result.readiness).filter(k=>result.readiness[k]!=="NOT_CONNECTED"),["SOURCE"]);
 assert.equal(result.readiness.SOURCE,"CONFIGURATION_HELD");
});

// No research-retention credential or function is commissioned by this plan.
// A bad requested lane is held while an independent eligible peer survives.
test("S040: protected collector reports research retention hold without stealing primary authority",async()=>{
 const pool=()=>({connect:async()=>{throw Error("no live DB in offline regression")}});
 const pools={PRIMARY_WRITER:pool(),PRIMARY_READER:pool()};
 const ports={get:n=>{if(!pools[n])throw Error("role not available");return pools[n]},commission:async()=>true};
 const input={retention:{primary:{assertCommissioned:async()=>true,intervalMs:100,limit:32,maxBatches:2},research:{intervalMs:100}}};
 const bound=bindProtectedCollectorInputs(ports,input);
 assert.deepEqual(bound.held,["research_retention"]);
 assert.equal(bound.configuration.retention.primary.writer,pools.PRIMARY_WRITER);
 assert.equal(bound.configuration.retention.primary.reader,pools.PRIMARY_READER);
 const plan=load({SOURCE_WRITE:contract});
 const result=await runRoleBoundProductionCollector({plan,env:{},actualCodeSha:code,inputs:{retention:{research:{intervalMs:100}}},signal:new AbortController().signal,sessionDeadlineMs:100});
 assert.equal(result.status,"RUNTIME_CONFIGURATION_HELD_NO_ACTIVE_LANES");
 assert.deepEqual(result.configurationHeld,["research_retention"]);
 assert.equal(result.readiness.RESEARCH_RETENTION,"CONFIGURATION_HELD");
 assert.equal(result.releaseReady,false);
});

test("C009/S019: detached review binding isolates missing policy and refuses publisher signing credentials",()=>{
 const login={DAY_READER:"phase6_private_reader_fixture",REVIEW_PUBLISHER:"phase6_private_publisher_fixture"};
 const ports={get:()=>{throw Error("no actor acquisition during binding")},commission:async()=>false,expectedLogin:n=>login[n]};
 const trust={reviewedCodeSha:"a".repeat(40),manifestSha256:"1".repeat(64),rightsSha256:"2".repeat(64),
  expectedReaderSessionLogin:login.DAY_READER,expectedPublisherSessionLogin:login.REVIEW_PUBLISHER};
 const policy={reviewSha256:"3".repeat(64)},associationTrust={policySha256:"4".repeat(64)};
 const issue={trust,policy,associationTrust,limit:4,assertCommissioned:async()=>false};
 const publication={trust:{...trust},policy:{...policy},associationTrust:{...associationTrust},assertCommissioned:async()=>false};
 const allowed=bindProtectedCollectorInputs(ports,{postReview:{issue,publication,intervalMs:60000},retention:{research:{}}});
 assert.deepEqual(allowed.held,["research_retention"]);assert.ok(allowed.configuration.postReview);
 assert.equal(allowed.configuration.postReview.intervalMs,60000);
 assert.equal(allowed.configuration.source,undefined);
 const secretLeak=bindProtectedCollectorInputs(ports,{postReview:{issue,publication:{...publication,postSigningKey:"SHOULD_NOT_RECEIVE"},intervalMs:60000}});
 assert.deepEqual(secretLeak.held,["postReview"]);
 const policyMismatch=bindProtectedCollectorInputs(ports,{preAttestation:{issue,publication:{...publication,policy:{reviewSha256:"5".repeat(64)}},intervalMs:60000}});
 assert.deepEqual(policyMismatch.held,["preAttestation"]);
 const absentPublisher=bindProtectedCollectorInputs({...ports,expectedLogin:n=>n==="REVIEW_PUBLISHER"?undefined:login[n]},{postReview:{issue,publication,intervalMs:60000}});
 assert.deepEqual(absentPublisher.held,["postReview"]);
});

test("C008/C009/S005/S019: protected optional enrichment binding opens no DB role and rejects extra capability",()=>{
 let roleCalls=0;const ports={get:()=>{roleCalls++;throw Error("optional enrichment must not open DB role")},commission:async()=>true};
 const tick=()=>async()=>({status:"NO_DUE_WORK",providerCalls:0,databaseWrites:0});
 const selected=snapshotProtectedCollectorInputs({weather:{intervalMs:100,createTick:tick},adsb:{intervalMs:200,createTick:tick}});
 assert.deepEqual(Object.keys(selected),["weather","adsb"]);
 const bound=bindProtectedCollectorInputs(ports,selected);
 assert.deepEqual(bound.held,[]);
 assert.equal(bound.configuration.weather.intervalMs,100);
 assert.equal(bound.configuration.adsb.intervalMs,200);
 assert.equal(roleCalls,0);
 const bad=bindProtectedCollectorInputs(ports,{weather:{intervalMs:100,createTick:tick,token:"forbidden"},adsb:{intervalMs:0,createTick:tick}});
 assert.deepEqual(bad.held,["weather","adsb"]);
 assert.equal(bad.configuration.weather,undefined);assert.equal(bad.configuration.adsb,undefined);
 assert.equal(roleCalls,0);
});
test("C009/F048: protected lane selection is immutable across asynchronous admission and shared by the direct binder",async()=>{
 const pool=()=>({connect:async()=>{throw Error("must not connect in selection test")}}),primary=pool(),reader=pool(),opened=[];
 const ports={get:n=>{opened.push(n);if(n==="PRIMARY_WRITER")return primary;if(n==="PRIMARY_READER")return reader;throw Error("unexpected actor")},commission:async()=>true};
 const config={assertCommissioned:async()=>true,intervalMs:100,limit:8,maxBatches:1};
 const caller={retention:{primary:config}};
 const selected=snapshotProtectedCollectorInputs(caller);
 assert.ok(Object.isFrozen(selected));assert.ok(Object.isFrozen(selected.retention));
 await Promise.resolve().then(()=>{caller.source={};caller.retention.private={};delete caller.retention.primary});
 const bound=bindProtectedCollectorInputs(ports,selected);
 assert.deepEqual(bound.held,[]);assert.deepEqual(opened,["PRIMARY_WRITER","PRIMARY_READER"]);
 assert.equal(bound.configuration.retention.primary.writer,primary);
 assert.equal(bound.configuration.source,undefined);assert.equal(bound.configuration.retention.private,undefined);
});
test("C009/F048: direct protected binder denies hidden, accessor and inherited lane capabilities before opening roles",()=>{
 let calls=0;const ports={get:()=>{calls++;throw Error("unexpected role")},commission:async()=>true};
 const hidden={};Object.defineProperty(hidden,"source",{value:{},enumerable:false});
 const accessor={};Object.defineProperty(accessor,"source",{get(){calls++;throw Error("getter executed")},enumerable:true});
 const hiddenRetention={};Object.defineProperty(hiddenRetention,"private",{value:{},enumerable:false});
 const symbolLane={};symbolLane[Symbol("source")]={};
 for(const input of [hidden,accessor,Object.create({source:{}}),{retention:hiddenRetention},{retention:Object.create({private:{}})},symbolLane,{unknownLane:{}}]){
  assert.equal(snapshotProtectedCollectorInputs(input),null);
  assert.throws(()=>bindProtectedCollectorInputs(ports,input),/UV022_PROTECTED_BIND_INPUT/);
 }
 assert.equal(calls,0);
 const empty=snapshotProtectedCollectorInputs(Object.create(null));
 assert.ok(empty);assert.deepEqual(Object.keys(empty),[]);
});

test("F015/C009/S040: existing retention owner selects only exact main APPLY, never commissioning or a replay",()=>{
 const env={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-primary-fids-expiry-no-provider.yml@refs/heads/main",
  GITHUB_EVENT_NAME:"schedule",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:code,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:code,
  P5_PRIMARY_FIDS_EXPIRY_MODE:"APPLY_DUE_ONLY",P6_PRIVATE_EPOCH_EXPIRY_MODE:"APPLY_DUE_ONLY"};
 assert.equal(protectedRetentionApplyHostApproved(env),true);
 assert.equal(protectedRetentionApplyHostApproved({...env,GITHUB_EVENT_NAME:"workflow_dispatch"},code),true);
 for(const changes of [{NODE_TLS_REJECT_UNAUTHORIZED:"0"},{P5_PRIMARY_FIDS_EXPIRY_MODE:"VERIFY_ONLY"},{P6_PRIVATE_EPOCH_EXPIRY_MODE:"COMMISSION_VERIFY_ONLY"},
  {GITHUB_RUN_ATTEMPT:"2"},{GITHUB_EVENT_NAME:"pull_request"},{GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart"},
  {GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/other.yml@refs/heads/main"},
  {P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:"b".repeat(40)}]){
  assert.equal(protectedRetentionApplyHostApproved({...env,...changes}),false,JSON.stringify(changes));
 }
});

test("S040: separate research expiry role projections require exact reviewed mode and no primary credentials",async()=>{
 const pool=()=>({connect:async()=>{throw Error("offline regression must not connect")}});
 const reader=pool(),writer=pool(),got=[],commissioned=[];
 const ports={get:n=>{got.push(n);if(n==="RESEARCH_EXPIRY_READER")return reader;if(n==="RESEARCH_EXPIRY_WRITER")return writer;throw Error("unexpected actor")},
  commission:async names=>{commissioned.push(names);return true}};
 const common={intervalMs:100,limit:10,maxBatches:2,maxDurationMs:2000,assertCommissioned:async()=>true};
 const verify=bindProtectedCollectorInputs(ports,{retention:{research:{...common,mode:"VERIFY_ONLY"}}});
 assert.deepEqual(verify.held,[]);
 assert.equal(verify.configuration.retention.research.reader,reader);
 assert.equal(verify.configuration.retention.research.writer,undefined);
 assert.deepEqual(got,["RESEARCH_EXPIRY_READER"]);
 assert.equal(await verify.configuration.retention.research.assertCommissioned(),true);
 assert.deepEqual(commissioned[0],["RESEARCH_EXPIRY_READER"]);
 const apply=bindProtectedCollectorInputs(ports,{retention:{research:{...common,mode:"APPLY_DUE_ONLY"}}});
 assert.deepEqual(apply.held,[]);
 assert.equal(apply.configuration.retention.research.writer,writer);
 assert.equal(await apply.configuration.retention.research.assertCommissioned(),true);
 assert.deepEqual(commissioned[1],["RESEARCH_EXPIRY_READER","RESEARCH_EXPIRY_WRITER"]);
 for(const bad of [{...common},{...common,mode:"APPLY_DUE_ONLY",writer},{...common,mode:"VERIFY_ONLY",reader}]){
  assert.deepEqual(bindProtectedCollectorInputs(ports,{retention:{research:bad}}).held,["research_retention"]);
 }
 const missing={...ports,get:n=>n==="RESEARCH_EXPIRY_READER"?reader:(()=>{throw Error("writer missing")})()};
 const held=bindProtectedCollectorInputs(missing,{retention:{research:{...common,mode:"APPLY_DUE_ONLY"}}});
 assert.deepEqual(held.held,["research_retention"]);
 const roleContract={...contract,actor:"RESEARCH_EXPIRY_READER",databaseUrlEnv:"UV022_TEST_P7_READER_URL"};
 assert.ok(load({RESEARCH_EXPIRY_READER:roleContract}));
 assert.throws(()=>load({RESEARCH_EXPIRY_READER:{...roleContract,actor:"RETENTION_READER"}}),/ROLE_ALIAS/);
});

test("P7-0/C008: protected research audit pins policy and selects only requested read actors",async()=>{
 const signal=new AbortController().signal,config={policy:{},assertCommissioned:async()=>false,conditionalPolicySha256:H("1")};
 for(const [inventoryScope,names,references,entries] of [
  ["FRAGMENTS_ONLY",["FRAGMENT_READER"],[{}],[]],
  ["BUNDLES_ONLY",["BUNDLE_READER"],[],[{}]],
  ["JOINT",["FRAGMENT_READER","BUNDLE_READER"],[{}],[{}]]
 ]){
  const selected=[],pools=Object.fromEntries(names.map(n=>[n,{connect:async()=>{throw Error("must not connect")}}]));
  const ports={get:n=>{selected.push(n);if(!pools[n])throw Error("unexpected role");return pools[n]},commission:async()=>false,expectedLogin:()=> "phase7_fixture_pre_reader"};
  const read=bindProtectedConditionalBundleRole(ports,"AUDIT_RETAINED_RESEARCH",{...config,inventoryScope},signal);
  assert.deepEqual(selected,names);
  await assert.rejects(read({references,entries,conditionalPolicySha256:H("2")}),/BUNDLE_ROLE_ADMISSION/);
  await assert.rejects(read({references,entries,writer:{}}),/BUNDLE_ROLE_ADMISSION/);
  await assert.rejects(read({references:[],entries:[]}),/BUNDLE_ROLE_ADMISSION/);
  await assert.rejects(read({references,entries}),/RESEARCH_INVENTORY_SCOPE/);
  assert.throws(()=>bindProtectedConditionalBundleRole(ports,"AUDIT_RETAINED_RESEARCH",{...config,inventoryScope,liveAdmission:async()=>true},signal),/RESEARCH_INVENTORY_CONFIG/);
 }
 const ports={get:()=>{throw Error("must not open")},commission:async()=>false};
 assert.throws(()=>bindProtectedConditionalBundleRole(ports,"AUDIT_RETAINED_RESEARCH",{...config,inventoryScope:"JOINT",conditionalPolicySha256:"not-a-pin"},signal),/RESEARCH_INVENTORY_CONFIG/);
 assert.throws(()=>bindProtectedConditionalBundleRole(ports,"AUDIT_RETAINED_RESEARCH",{...config,inventoryScope:"ALL"},signal),/RESEARCH_INVENTORY_CONFIG/);
});

test("P7-1/C008: candidate preparation pins target and uses only the existing bundle reader",async()=>{
 const abort=new AbortController(),selected=[],config={policy:{},assertCommissioned:async()=>false,conditionalPolicySha256:H("1")};
 const pool={connect:async()=>{throw Error("must not connect")}};
 const ports={get:n=>{selected.push(n);if(n!=="BUNDLE_READER")throw Error("unexpected role");return pool},commission:async()=>false};
 const prepare=bindProtectedConditionalBundleRole(ports,"PREPARE_RETAINED_CONDITIONAL_CANDIDATE",config,abort.signal);
 assert.deepEqual(selected,["BUNDLE_READER"]);
 for(const input of [{entries:[{}],conditionalPolicySha256:H("2")},{entries:[{}],writer:{}},{entries:[]},{entries:[{}],references:[{}]}]){
  await assert.rejects(prepare(input),/BUNDLE_ROLE_ADMISSION/);
 }
 await assert.rejects(prepare({entries:[{}]}),/RESEARCH_READBACK_SCOPE/);
 abort.abort();await assert.rejects(prepare({entries:[{}]}),/BUNDLE_ROLE_ADMISSION/);
 for(const bad of [{...config,conditionalPolicySha256:"not-a-pin"},{...config,liveAdmission:async()=>true},{...config,inventoryScope:"JOINT"}]){
  assert.throws(()=>bindProtectedConditionalBundleRole(ports,"PREPARE_RETAINED_CONDITIONAL_CANDIDATE",bad,abort.signal),/RESEARCH_CANDIDATE_CONFIG/);
 }
 assert.deepEqual(selected,["BUNDLE_READER"]);
});

test("S019/C009: malformed optional enrichment readiness is reported without blocking a valid peer",async()=>{
 let calls=0;
 const result=await runRoleBoundOneWake({plan:load({SOURCE_WRITE:contract}),env:{},actualCodeSha:code,inputs:{
  weather:{intervalMs:0,createTick:()=>{throw Error("must not start")}},
  adsb:{intervalMs:100,createTick:()=>async()=>{calls++;return {status:"NO_DUE_WORK",providerCalls:0}}}
 },signal:new AbortController().signal,sessionDeadlineMs:1000});
 assert.equal(result.status,"ONE_WAKE_CONFIGURATION_HELD");
 assert.equal(result.readiness.WEATHER,"CONFIGURATION_HELD");
 assert.equal(result.readiness.ADS_B,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(result.lanes.ADS_B.status,"NO_DUE_WORK");assert.equal(calls,1);
});

test("F042/F048 I275/T272: joint detached POST review/settlement uses one exact signed authority and archive",()=>{
 const baseTrust={reviewedCodeSha:"a".repeat(40),manifestSha256:H("1"),
  rightsSha256:H("2"),expectedReaderSessionLogin:"phase6_private_reader_login_fixture"};
 const associationTrust={policyBytes:Buffer.from("fixture reviewed detached association"),
  associationRightsReviewSha256:H("3"),forbiddenSignerFingerprints:[H("4"),H("5")]};
 const policy={contract:{schema:"test",researchExpiryUtc:"2027-01-01T00:00:00.000Z"},
  review:{manifestSha256:H("1"),rightsSha256:H("2")}};
 const review={issue:{policy,trust:baseTrust,associationTrust}};
 const settlement={mode:"SETTLE",policy,
  settlementArchive:{trust:{...baseTrust},associationTrust:{...associationTrust}}};
 assert.equal(matchesProtectedDetachedPostReviewSettlement(review,settlement),true);
 assert.equal(matchesProtectedDetachedPostReviewSettlement(review,{...settlement,mode:"RECONCILE_ONLY"}),true);
 for(const bad of [
  {...settlement,settlementArchive:undefined,readReviewedBundles:async()=>[]},
  {...settlement,policy:{...policy,review:{...policy.review,rightsSha256:H("6")}}},
  {...settlement,settlementArchive:{...settlement.settlementArchive,
   trust:{...baseTrust,manifestSha256:H("6")}}},
  {...settlement,settlementArchive:{...settlement.settlementArchive,
   trust:{...baseTrust,expectedReaderSessionLogin:"unreviewed-other-login"}}},
  {...settlement,settlementArchive:{...settlement.settlementArchive,
   associationTrust:{...associationTrust,associationRightsReviewSha256:H("6")}}},
  {...settlement,mode:"INVALID"}
 ])assert.equal(matchesProtectedDetachedPostReviewSettlement(review,bad),false);
 // This is an admission/connection test, not a mock POST scientific proof:
 // no archive signer, paid SOURCE, writer or application role is opened.
 let opened=0;
 const ports={get(){opened++;throw Error("NO_PROTECTED_ROLE_MAY_OPEN")},
  commission:async()=>{throw Error("NO_COMMISSION")},expectedLogin:()=>baseTrust.expectedReaderSessionLogin};
 const legacy={mode:"SETTLE",policy,readReviewedBundles:async()=>[],
  assertCommissioned:async()=>true,liveAdmission:async()=>true,intervalMs:100,limit:8};
 const bound=bindProtectedCollectorInputs(ports,{postReview:review,postSettlement:legacy});
 assert.ok(bound.held.includes("postSettlement"));
 assert.equal(opened,0);
 // Independent witnessed owner input without a co-selected detached
 // reviewer still retains the pre-existing legal bundle selector contract.
 assert.equal(matchesProtectedDetachedPostReviewSettlement(null,legacy),false);
});

test("F048/W064: signed PRE private handoff ignores hostile iterator and rejects accessor substitution before publish",async()=>{
 const signal=new AbortController().signal;
 let iterated=0,accessed=0,published=0;
 const proof={kind:"PRE_PROOF",permit:{reviewed:"test"},wire:{payloadBase64:"fixture",signatureBase64:"fixture"}};
 const good=[proof];Object.defineProperty(good,Symbol.iterator,{value(){iterated++;throw Error("invalid iterator");}});
 const issued=Object.defineProperty({status:"PRE_REVIEW_SWEEP_COMPLETE",selected:1,issued:1,unverified:0,rejected:0},
  "privateProofs",{value:good,enumerable:false});
 const tick=issue=>createProtectedPreReviewPublicationTick({issue:async()=>issue,
  publish:async messages=>{published++;assert.equal(messages.length,1);assert.equal(messages[0].wire,proof.wire);
   return {status:"PRE_REVIEW_PUBLICATION_BATCH_COMPLETE",verified:1,insertAttempts:1};},
  signal,limit:2});
 assert.equal((await tick(issued)()).status,"PRE_REVIEW_PROOFS_PUBLISHED_VERIFIED");
 assert.equal(iterated,0);
 const broken={kind:"PRE_PROOF",permit:{reviewed:"test"}};
 Object.defineProperty(broken,"wire",{enumerable:true,get(){accessed++;throw Error("private getter");}});
 const invalid=Object.defineProperty({status:"PRE_REVIEW_SWEEP_COMPLETE",selected:1,issued:1,unverified:0,rejected:0},
  "privateProofs",{value:[broken],enumerable:false});
 assert.equal((await tick(invalid)()).status,"PRE_REVIEW_PRIVATE_PROOF_MISMATCH_NO_REPLAY");
 assert.equal(accessed,0);assert.equal(published,1);
});

test("F048/T329: PRE publisher batch preserves unknown commit evidence and independently verified peers",async()=>{
 const signal=new AbortController().signal;
 const issue=Object.defineProperty({status:"PRE_REVIEW_SWEEP_COMPLETE",selected:2,issued:2,unverified:0},"privateProofs",{value:[
  {kind:"PRE_PROOF",permit:{id:1},wire:{payloadBase64:"first",signatureBase64:"first"}},
  {kind:"PRE_PROOF",permit:{id:2},wire:{payloadBase64:"second",signatureBase64:"second"}}
 ]});
 const unknown="PRE_REVIEW_PUBLISH_READBACK_UNKNOWN_NO_REPLAY";
 const batch={status:"PRE_REVIEW_PUBLICATION_BATCH_PARTIAL",verified:1,insertAttempts:2,unverified:1,rejected:0,
  outcomes:{PRE_REVIEW_COMMITTED_VERIFIED:1,[unknown]:1}};
 const tick=createProtectedPreReviewPublicationTick({issue:async()=>issue,publish:async()=>batch,signal,limit:4});
 const out=await tick();
 assert.equal(out.status,"PRE_REVIEW_PUBLICATION_UNVERIFIED_NO_REPLAY");
 assert.equal(out.published,1);assert.equal(out.unverified,1);
 assert.equal(out.outcomes[unknown],1);
 assert.equal(out.providerCalls,0);assert.equal(out.scientificPreVerified,false);
});

test("F048/T329: PRE exact readback remains verified; cancellation cannot erase a lost publication",async()=>{
 const proof={kind:"PRE_PROOF",permit:{id:1},wire:{payloadBase64:"proof",signatureBase64:"fixture"}};
 const issue=Object.defineProperty({status:"PRE_REVIEW_SWEEP_COMPLETE",selected:1,issued:1},"privateProofs",{value:[proof]});
 const ok=await createProtectedPreReviewPublicationTick({issue:async()=>issue,
  publish:async()=>({status:"PRE_REVIEW_PUBLICATION_BATCH_COMPLETE",verified:1,insertAttempts:0,
   outcomes:{PRE_REVIEW_EXACT_READBACK_NO_REPLAY:1}}),signal:new AbortController().signal,limit:2})();
 assert.equal(ok.status,"PRE_REVIEW_PROOFS_PUBLISHED_VERIFIED");
 const stop=new AbortController();
 const failed=await createProtectedPreReviewPublicationTick({issue:async()=>issue,publish:async()=>{
  stop.abort();return {status:"PRE_REVIEW_PUBLICATION_BATCH_HOLD",verified:0,insertAttempts:1,unverified:1,
   outcomes:{PRE_REVIEW_EXACT_READBACK_REQUIRED_NO_REPLAY:1}};
 },signal:stop.signal,limit:2})();
 assert.equal(failed.status,"PRE_REVIEW_PUBLICATION_UNVERIFIED_NO_REPLAY");
 assert.equal(failed.insertAttempts,1);
});


test("C009/S019: independent role connectors cannot acquire injected credentials or reopen after close",async()=>{
 const endpoint="fixture.example.net/neondb";
 const url="postgresql://phase5_p5_source_login_20261108:fixture@"+endpoint+"?sslmode=verify-full";
 const plan=load({SOURCE_WRITE:{...contract,endpointSha256:sha(endpoint)}});
 const env={};
 const absent=createProtectedRuntimePorts({plan,env,actualCodeSha:code});
 env.UV022_TEST_SOURCE_URL=url;
 assert.throws(()=>absent.get("SOURCE_WRITE"),/UV022_ROLE_CONNECTION_REFUSED/);
 await absent.close();
 const ports=createProtectedRuntimePorts({plan,env,actualCodeSha:code});
 env.UV022_TEST_SOURCE_URL="invalid";
 // Pool creation is local; no checkout or network request occurs.
 assert.equal(ports.get("SOURCE_WRITE"),ports.get("SOURCE_WRITE"));
 const a=ports.close(),z=ports.close();
 assert.equal(a,z);await a;
 assert.equal(ports.has("SOURCE_WRITE"),false);
 assert.equal(await ports.commission(["SOURCE_WRITE"]),false);
 assert.throws(()=>ports.get("SOURCE_WRITE"),/ROLE_PORTS_CLOSED/);
});
test("C009/S019: concurrent rejected catalog admissions share an in-flight attempt and close safely",async()=>{
 const plan=load({SOURCE_WRITE:contract});
 const ports=createProtectedRuntimePorts({plan,env:{},actualCodeSha:code});
 const first=ports.commission(["SOURCE_WRITE"]),second=ports.commission(["SOURCE_WRITE"]);
 const close=ports.close();
 assert.deepEqual(await Promise.all([first,second]),[false,false]);
 await close;
 assert.equal(await ports.commission(["SOURCE_WRITE"]),false);
});


test("F003/F048 C009: stored SOURCE scope drift cannot cross asynchronous commissioning",async()=>{
 const base={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
  GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-day-source-child-dispatch.yml@refs/heads/main",
  GITHUB_SHA:code,V39_P5_APPROVED_CODE_SHA:code,GITHUB_RUN_ID:"123456",V39_P5_SOURCE_OWNER_APPROVED:"1",ADB_AUTO_COLLECT:"0"};
 for(const [key,value] of [["GITHUB_RUN_ID","123457"],["AERODATABOX_API_KEY","different"],["V39_P5_SOURCE_OWNER_APPROVED","0"],["UV022_PROTECTED_ROLE_PLAN_SHA256",H("c")]]){
  const env={...base},scopeStillPinned=pinProtectedStoredSourceScope(env);
  assert.equal(scopeStillPinned(),true);
  let commissioned=0,opened=0;
  const result=await runProtectedStoredSourceChild({ports:{get(){opened++;throw Error("forbidden")},commission:async()=>{commissioned++;env[key]=value;return true}},
   reader:{trust:{},scope:{}},credential:"fixture-only",pacingHeadroomSeconds:5,signal:new AbortController().signal,scopeStillPinned});
  assert.equal(commissioned,1);assert.equal(opened,0);
  assert.equal(result.status,"HOLD_SCOPE_OR_STOP");
 }
});

test("Protected role plan parses only the independently pinned private bytes",()=>{
 const b=raw({SOURCE_WRITE:contract}),pin=sha(b);
 b.toString=()=>{throw Error("CALLER_DECODE")};b.valueOf=()=>{throw Error("CALLER_COPY")};
 assert.deepEqual(loadProtectedRolePlan(b,pin),load({SOURCE_WRITE:contract}));
});
