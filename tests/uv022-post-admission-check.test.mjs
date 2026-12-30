import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {checkPostAdmission,postGatesNotMet} from "../scripts/uv022-post-admission-check.mjs";
import {POST_ACQUIRE_CONFIRM} from "../scripts/uv022-branch-post-acquire-runtime.mjs";
const code="a".repeat(40);
const host=()=>({GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_JOB:"protected-branch-detached-post-acquire",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50980297845",
 GITHUB_SHA:code,V39_P5_POST_APPROVED_CODE_SHA:code,UV022_BRANCH_POST_ACQUIRE_CONFIRM:POST_ACQUIRE_CONFIRM,ADB_AUTO_COLLECT:"0",
 UV022_POST_READINESS_PREFLIGHT_ONLY:"1",UV022_PROVIDER_KEY_STORED:"true",
 V39_P5_SOURCE_OWNER_APPROVED:"1",V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",V39_P5_SEVEN_REST_BUDGET_SIGNED:"1",
 V39_P5_REST_UNIT_PRICE_APPROVED:"1",V39_P5_SOURCE_DB_ROLE_REVIEWED:"1",V39_PHASE6_PROCESS_ARMED:"1",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",
 P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",
 P6_PRIVATE_READER_DATABASE_URL:"r",V39_P5_SOURCE_DATABASE_URL:"s",P5_V39_OTHER_REST_REVIEW_DATABASE_URL:"v",P5_V39_OTHER_REST_RESERVE_DATABASE_URL:"w"});
const never={makePorts:()=>assert.fail("no login before the gate"),readTrust:()=>assert.fail("no trust read before the gate")};

test("the paid step's own gate decides, before any login",async()=>{
 assert.deepEqual(postGatesNotMet(host()),[]);
 for(const [name,value] of [["V39_P5_REST_UNIT_PRICE_APPROVED","0"],["V39_P5_POST_APPROVED_CODE_SHA","b".repeat(40)],["UV022_PROVIDER_KEY_STORED","false"]]){
  const e={...host(),[name]:value};
  assert.equal(postGatesNotMet(e).length,1,name);
  await assert.rejects(checkPostAdmission(e,code,never),/ADMISSION_HOST/,name);
 }
 // Past the gate, the next thing read is the signed trust.
 await assert.rejects(checkPostAdmission(host(),code,{readTrust:()=>{throw Error("REACHED_TRUST")}}),/REACHED_TRUST/);
});
test("it refuses to run where the provider key or a paid mode is present",async()=>{
 await assert.rejects(checkPostAdmission({...host(),AERODATABOX_API_KEY:"x"},code,never),/PREFLIGHT_ONLY/);
 await assert.rejects(checkPostAdmission({...host(),UV022_POST_READINESS_PREFLIGHT_ONLY:"0"},code,never),/PREFLIGHT_ONLY/);
});
test("the workflow gives the check a yes or no, never the provider key",{skip:import.meta.url.includes("/.uv022-main/")},()=>{
 const yml=readFileSync(new URL("../.github/workflows/phase6-private-transport-two-login-readonly-manual.yml",import.meta.url),"utf8");
 const step=yml.split("- name: Check the outcome job would be admitted, no provider and no write")[1].split("\n      - name:")[0];
 assert.match(step,/if: inputs\.confirm == 'UV022_VERIFY_SIGNED_POST_READINESS_NO_PROVIDER'\n/);
 assert.match(step,/UV022_PROVIDER_KEY_STORED: \$\{\{ secrets\.AERODATABOX_API_KEY != '' \}\}/);
 assert.ok(!step.includes("AERODATABOX_API_KEY: ")&&!step.includes("upload-artifact"));
});
