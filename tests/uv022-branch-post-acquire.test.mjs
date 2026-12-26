import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {POST_ACQUIRE_CONFIRM,protectedPostAcquireHost,readPostAcquireReferences,postAcquireExitCode,postAcquireSettlementCandidate}
 from "../scripts/uv022-branch-post-acquire-runtime.mjs";
const SHA=b=>createHash("sha256").update(b).digest("hex");
const sha="a".repeat(40),h=s=>s.repeat(64);
const trust={manifestSha256:h("1"),rightsSha256:h("2")};
const good=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_JOB:"protected-branch-detached-post-acquire",GITHUB_EVENT_NAME:"workflow_dispatch",
 GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50980297845",GITHUB_SHA:sha,
 V39_P5_POST_APPROVED_CODE_SHA:sha,UV022_BRANCH_POST_ACQUIRE_CONFIRM:POST_ACQUIRE_CONFIRM,
 AERODATABOX_API_KEY:"fixture-not-real",
 V39_P5_SOURCE_OWNER_APPROVED:"1",V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 V39_P5_SEVEN_REST_BUDGET_SIGNED:"1",V39_P5_REST_UNIT_PRICE_APPROVED:"1",
 V39_P5_SOURCE_DB_ROLE_REVIEWED:"1",V39_PHASE6_PROCESS_ARMED:"1",
 P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",
 P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",ADB_AUTO_COLLECT:"0"
});
const entry=()=>({runDayIndex:2,githubRunId:"50980297845",requestSha256:h("3"),
 trust:{pins:{expectedReviewedCodeSha:sha,expectedManifestSha256:trust.manifestSha256,
 expectedSourceRightsSha256:trust.rightsSha256,independentDetachedGeometryReviewApproved:true}}});
function attach(e,entries=[entry()]){
 const raw=Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-acquisition-locators.v1",
 reviewedCodeSha:sha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,entries}));
 e.UV022_POST_ACQUIRE_REFERENCES_BASE64=raw.toString("base64");
 e.UV022_POST_ACQUIRE_REFERENCES_SHA256=SHA(raw);return e;
}
test("S077 protected POST cannot start from previous run, wrong code, missing rights, STOP or broad provider credentials",()=>{
 assert.equal(protectedPostAcquireHost(good(),sha),true);
 for(const [k,v] of [["GITHUB_REF","refs/heads/main"],["GITHUB_JOB","protected-branch-detached-post-recovery"],
 ["GITHUB_EVENT_NAME","schedule"],["GITHUB_RUN_ATTEMPT","2"],["GITHUB_SHA","b".repeat(40)],
 ["V39_P5_POST_APPROVED_CODE_SHA","b".repeat(40)],["V39_PHASE6_PROCESS_ARMED","0"],
 ["UV022_POST_READINESS_PREFLIGHT_ONLY","1"],
 ["V39_PHASE5_SOURCE_RIGHTS_APPROVED","0"],["V39_P5_SEVEN_REST_BUDGET_SIGNED","0"],
 ["P6_PRIVATE_POST_STORED_REVIEW_APPROVED","0"],["UV022_BRANCH_POST_ACQUIRE_CONFIRM","UV022_RECOVER_SIGNED_DETACHED_POST_NO_PROVIDER"],
 ["DATABASE_URL","broad"],["AERODATABOX_WEBHOOK_SECRET","secret"],["RAPIDAPI_KEY","other"],
 ["P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64","issuer"],["NODE_TLS_REJECT_UNAUTHORIZED","0"],
 ["AERODATABOX_API_KEY",""]]){
  assert.equal(protectedPostAcquireHost({...good(),[k]:v},sha),false,k);
 }
});
test("S077 POST acquisition locators require exact current run and independently signed review scope",()=>{
 const e=attach(good());
 assert.deepEqual(readPostAcquireReferences(e,sha,trust),[entry()]);
 assert.notEqual(readPostAcquireReferences(e,sha,trust)[0],entry());
 for(const bad of [[{...entry(),githubRunId:"50980153199"}],
  [{...entry(),trust:{pins:{...entry().trust.pins,independentDetachedGeometryReviewApproved:false}}}],
  [entry(),{...entry(),requestSha256:h("4")}],
  [{...entry(),trust:{pins:{...entry().trust.pins,expectedReviewedCodeSha:"b".repeat(40)}}}]]){
  assert.throws(()=>readPostAcquireReferences(attach(good(),bad),sha,trust));
 }
 assert.throws(()=>readPostAcquireReferences({...e,UV022_POST_ACQUIRE_REFERENCES_SHA256:h("f")},sha,trust),/PIN/);
 assert.throws(()=>readPostAcquireReferences(e,sha,{...trust,rightsSha256:h("4")}),/SCOPE/);
});
test("S077 terminal unknown claim, invalid readback and any partial POST cannot be accepted as clean",()=>{
 for(const status of ["NO_DUE_WORK","POST_ACQUISITION_AWAITING_DUE","POST_ACQUISITION_TICK_COMPLETE"])
  assert.equal(postAcquireExitCode({status,selected:0,processed:0}),0);
 for(const status of ["POST_ACQUISITION_UNCERTAIN_NO_REPLAY","POST_SELECTION_UNAVAILABLE","POST_ACQUISITION_PARTIAL_RECONCILIATION_REQUIRED","RESERVATION_UNKNOWN_NO_REPLAY"])
  assert.equal(postAcquireExitCode({status,selected:1,processed:1}),2);
 for(const p of [{rejected:1},{unverified:1},{conflicts:1},{unacknowledgedOutcomes:1},{processed:2},{selected:2}])
  assert.equal(postAcquireExitCode({status:"POST_ACQUISITION_TICK_COMPLETE",selected:1,processed:1,...p}),2);
});
test("S077 one manually selected protected POST job has no cron, signer, bearer inheritance or recovery-as-acquire",()=>{
 const y=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 const block=y.split("\n  protected-branch-detached-post-acquire:")[1]?.split(/\n  [a-z][a-z0-9-]*:\n/)[0];
 if(!block){if(!y.includes("UV022 clean-branch scoped operations"))return;assert.fail("POST paid job missing")}
 assert.match(block,/inputs.confirm == 'UV022_ACQUIRE_SIGNED_DETACHED_POST_ONE'/);
 assert.match(block,/environment: phase6-protected-runtime/);
 assert.match(block,/node scripts\/uv022-branch-post-acquire-runtime\.mjs --once/);
 assert.match(block,/node --test tests\/uv022-branch-post-acquire\.test\.mjs/);
 assert.match(block,/AERODATABOX_API_KEY: \$\{\{ secrets\.AERODATABOX_API_KEY \}\}/);
 const get=block.split("      - name: Exact independently signed route with one-use POST reservation, or HOLD")[1];
 assert(get);
 // S080: the immediately preceding signer-free publisher legitimately uses
 // the independent restricted publisher role. The PAID GET step must never
 // inherit that role, signer key or broad database credentials.
 for(const x of ["P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64","secrets.P6_PRIVATE_PUBLISHER_DATABASE_URL",
  "secrets.RAPIDAPI_KEY","secrets.DATABASE_URL","UV022_POST_RECOVERY_REFERENCES_BASE64"])
  assert(!get.includes(x),x);
 assert.doesNotMatch(y,/^\s*schedule:|^\s*cron:/m);
});

test("S079 actual processed POST cannot return green unless every attempt has verified original or acknowledged HTTP receipt",()=>{
 const base={status:"POST_ACQUISITION_TICK_COMPLETE",selected:1,processed:1,
  rejected:0,unverified:0,conflicts:0,unacknowledgedOutcomes:0};
 assert.equal(postAcquireExitCode({...base,captured:1,recoveredCaptures:0,http200Observed:1,non200HttpStatusCounts:{},recoveredNon200HttpStatusCounts:{}}),0);
 assert.equal(postAcquireExitCode({...base,captured:0,recoveredCaptures:0,http200Observed:0,non200HttpStatusCounts:{"204":1},recoveredNon200HttpStatusCounts:{}}),0);
 assert.equal(postAcquireExitCode({...base,captured:0,recoveredCaptures:1,http200Observed:0,non200HttpStatusCounts:{},recoveredNon200HttpStatusCounts:{}}),0);
 assert.equal(postAcquireExitCode({...base,captured:0,recoveredCaptures:0,http200Observed:0,non200HttpStatusCounts:{},recoveredNon200HttpStatusCounts:{"429":1}}),0);
 for(const changes of [
   {captured:0,recoveredCaptures:0,http200Observed:0},
   {captured:0,recoveredCaptures:0,http200Observed:1},
   {captured:1,recoveredCaptures:0,http200Observed:0},
   {captured:0,recoveredCaptures:0,http200Observed:0,non200HttpStatusCounts:{"204":0}},
   {captured:0,recoveredCaptures:0,http200Observed:0,non200HttpStatusCounts:{"200":1}},
   {captured:0,recoveredCaptures:0,http200Observed:0,non200HttpStatusCounts:{"204":2}},
   {captured:0,recoveredCaptures:0,http200Observed:0,non200HttpStatusCounts:{"invalid":1}},
   {captured:0,recoveredCaptures:0,http200Observed:0,non200HttpStatusCounts:{"401":1},unacknowledgedOutcomes:1}
 ])assert.equal(postAcquireExitCode({...base,...changes}),2,JSON.stringify(changes));
 assert.equal(postAcquireExitCode({status:"NO_DUE_WORK",selected:1,processed:0}),2);
 assert.equal(postAcquireExitCode({status:"POST_ACQUISITION_AWAITING_DUE",selected:1,processed:1}),2);
});

test("same-run settlement trigger refuses recovery, no-due, unknown and incomplete custody",()=>{
 const good={status:"POST_ACQUISITION_TICK_COMPLETE",selected:1,processed:1,captured:1,http200Observed:1,recoveredCaptures:0,rejected:0,unverified:0,conflicts:0,unacknowledgedOutcomes:0};
 assert.equal(postAcquireSettlementCandidate(good),true);
 for(const bad of [{...good,captured:0,http200Observed:0,recoveredCaptures:1},{...good,unverified:1},{...good,unacknowledgedOutcomes:1},{...good,processed:0},{status:"NO_DUE_WORK",selected:0,processed:0},{...good,status:"POST_ACQUISITION_UNCERTAIN_NO_REPLAY"}])assert.equal(postAcquireSettlementCandidate(bad),false);
});
