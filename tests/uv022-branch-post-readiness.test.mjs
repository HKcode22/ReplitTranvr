import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {postRouteReadinessReceipt,protectedPostSelectionHost} from "../scripts/uv022-branch-post-lifecycle-preflight.mjs";

const base={status:"POST_ACQUIRE_CANDIDATE_NONE_NO_GO",due:0,inspected:0,bound:0,
 unknown:0,selected:0,inventoryUnverified:0,providerCalls:0,databaseWrites:0,paidGo:false};

test("G10 read-only POST readiness accepts only an authenticated no-due receipt with zero effects",()=>{
 const ready=postRouteReadinessReceipt(base);
 assert.deepEqual(ready,{status:"POST_READINESS_NO_DUE_NO_PROVIDER_NO_WRITE",due:0,selected:0,providerCalls:0,databaseWrites:0,paidGo:false});
 assert.equal(Object.isFrozen(ready),true);
 for(const changed of [
  {...base,due:1,selected:1},
  {...base,due:1,bound:1},
  {...base,unknown:1},
  {...base,inventoryUnverified:1},
  {...base,providerCalls:1},
  {...base,databaseWrites:1},
  {...base,paidGo:true},
  {...base,selected:1},
  {...base,status:"NO_DUE_WORK"},
  {...base,due:-1}
 ])assert.notEqual(postRouteReadinessReceipt(changed).status,"POST_READINESS_NO_DUE_NO_PROVIDER_NO_WRITE");
 assert.equal(postRouteReadinessReceipt({...base,unknown:1}).status,"POST_READINESS_UNVERIFIED_HOLD_NO_EFFECT");
 assert.equal(postRouteReadinessReceipt({...base,due:1,selected:1}).status,"POST_READINESS_DUE_OR_BOUND_PRESENT_NO_ACTION");
 assert.equal(postRouteReadinessReceipt({...base,databaseWrites:1}).status,"POST_READINESS_RECEIPT_INVALID_HOLD_NO_EFFECT");
});

test("readiness-only host allows the exact existing read-only selector scope and rejects malformed mode",()=>{
 const code="c".repeat(40),e={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
  GITHUB_JOB:"protected-branch-detached-post-acquire",GITHUB_EVENT_NAME:"workflow_dispatch",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50983296671",GITHUB_SHA:code,
  V39_P5_POST_APPROVED_CODE_SHA:code,UV022_BRANCH_POST_ACQUIRE_CONFIRM:"UV022_ACQUIRE_SIGNED_DETACHED_POST_ONE",
  UV022_POST_SAME_RUN_LIFECYCLE:"1",ADB_AUTO_COLLECT:"0",V39_PHASE5_FREEZE_SIGNED:"1",
  V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",
  P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",
  V39_P5_SOURCE_DATABASE_URL:"restricted-read-only-fixture",GITHUB_OUTPUT:"/tmp/uv022-readiness-output"};
 assert.equal(protectedPostSelectionHost({...e,UV022_POST_READINESS_PREFLIGHT_ONLY:"1"},code),true);
 assert.equal(protectedPostSelectionHost({...e,UV022_POST_READINESS_PREFLIGHT_ONLY:"0"},code),true);
 assert.equal(protectedPostSelectionHost({...e,UV022_POST_READINESS_PREFLIGHT_ONLY:"true"},code),false);
});

test("readiness-only workflow runs the protected census and cannot fall through to route publication or paid GET",t=>{
 if(!existsSync(".github/uv022-run-batch.trigger")){
  t.skip("clean-branch-only workflow source is intentionally absent from the complete-main additive overlay");
  return;
 }
 for(const path of [".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml",".github/workflows/phase6-private-transport-two-login-readonly-manual.yml"]){
 const workflow=readFileSync(path,"utf8");
 // The compatibility overlay keeps original main at the legacy filename; only
 // assert a UV022 workflow contract on the actual UV022 workflow identity.
 if(!workflow.includes("name: UV022 clean-branch scoped operations (STOP DEFAULT)")&&!workflow.includes("name: UV022 branch-only manual execution (STOP DEFAULT)"))continue;
 const job=workflow.split("\n  protected-branch-detached-post-acquire:")[1]?.split("\n  protected-branch-signed-post-settlement:")[0];
 assert(job);
 assert.match(job,/inputs\.confirm == 'UV022_VERIFY_SIGNED_POST_READINESS_NO_PROVIDER'/);
 assert.match(job,/UV022_POST_READINESS_PREFLIGHT_ONLY: \$\{\{ inputs\.confirm == 'UV022_VERIFY_SIGNED_POST_READINESS_NO_PROVIDER' && '1' \|\| '0' \}\}/);
 const selection=job.split("      - name: Select independently signed POST intent with restricted read-only census, no provider")[1].split("      - name: Publish independently reviewed signed route under current GitHub run ID, no GET")[0];
 const publish=job.split("      - name: Publish independently reviewed signed route under current GitHub run ID, no GET")[1].split("      - name: Exact independently signed route with one-use POST reservation, or HOLD")[0];
 const acquire=job.split("      - name: Exact independently signed route with one-use POST reservation, or HOLD")[1].split("      - name: Erase private current-run POST selection")[0];
 assert.match(selection,/inputs\.confirm == 'UV022_RUN_SIGNED_POST_LIFECYCLE_AUTO' \|\| inputs\.confirm == 'UV022_VERIFY_SIGNED_POST_READINESS_NO_PROVIDER'/);
 assert.match(selection,workflow.includes("uv022-outcome-inputs.mjs")?/node scripts\/uv022-outcome-inputs\.mjs run scripts\/uv022-branch-post-lifecycle-preflight\.mjs --once/:/node scripts\/uv022-branch-post-lifecycle-preflight\.mjs --once/);
 assert.match(publish,/inputs\.confirm == 'UV022_RUN_SIGNED_POST_LIFECYCLE_AUTO' && steps\.post_lifecycle_preflight\.outputs\.due == 'true'/);
 assert.match(acquire,/inputs\.confirm == 'UV022_RUN_SIGNED_POST_LIFECYCLE_AUTO' && steps\.post_lifecycle_preflight\.outputs\.due == 'true'/);
 assert.doesNotMatch(publish,/UV022_VERIFY_SIGNED_POST_READINESS_NO_PROVIDER/);
 assert.doesNotMatch(acquire,/UV022_VERIFY_SIGNED_POST_READINESS_NO_PROVIDER/);
 assert.match(selection,/V39_P5_SOURCE_DATABASE_URL: \$\{\{ secrets\.V39_P5_SOURCE_DATABASE_URL \}\}/);
 assert.doesNotMatch(selection,/P6_PRIVATE_PUBLISHER_DATABASE_URL|AERODATABOX_API_KEY/);
 assert.match(job,/AERODATABOX_API_KEY: ''/);
 }
});

test("registered manual workflow, not disabled legacy route, accepts readiness-only selector",()=>{
 const path=".github/workflows/phase6-private-transport-two-login-readonly-manual.yml";
 const workflow=readFileSync(path,"utf8");
 if(!workflow.includes("name: UV022 branch-only manual execution (STOP DEFAULT)"))return;
 const job=workflow.split("\n  protected-branch-detached-post-acquire:")[1]?.split("\n  protected-branch-retention-due-only:")[0];
 assert(job);assert.match(job,/UV022_POST_READINESS_PREFLIGHT_ONLY/);
 assert.doesNotMatch(workflow.split("\n  protected-branch-signed-post-settlement:")[1]?.split("\n  protected-branch-post-recovery:")[0]??"",/inputs\.confirm == 'UV022_VERIFY_SIGNED_POST_READINESS_NO_PROVIDER'/);
});
