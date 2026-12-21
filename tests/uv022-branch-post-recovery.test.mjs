import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {POST_RECOVER_CONFIRM,protectedPostRecoveryHost,readPostRecoveryRefs,postRecoveryExitCode}
 from "../scripts/uv022-branch-post-recovery-runtime.mjs";
const code="a".repeat(40),h=c=>c.repeat(64),SHA=b=>createHash("sha256").update(b).digest("hex");
const trust={manifestSha256:h("1"),rightsSha256:h("2")};
const e=()=>({GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_JOB:"protected-branch-detached-post-recovery",GITHUB_EVENT_NAME:"workflow_dispatch",
 GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50793855565",GITHUB_SHA:code,
 UV022_BRANCH_POST_RECOVERY_CONFIRM:POST_RECOVER_CONFIRM,V39_P5_POST_APPROVED_CODE_SHA:code,
 P6_PHASE7_POST_RECOVERY_APPROVED:"1",P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",
 P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",
 V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",ADB_AUTO_COLLECT:"0"});
const ref=()=>({runDayIndex:2,githubRunId:"50789435669",requestSha256:h("3"),
 trust:{pins:{expectedReviewedCodeSha:code,expectedManifestSha256:trust.manifestSha256,
 expectedSourceRightsSha256:trust.rightsSha256,independentDetachedGeometryReviewApproved:true}}});
const attach=(env,entries=[ref()])=>{
 const b=Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-recovery-locators.v1",
 reviewedCodeSha:code,manifestSha256:trust.manifestSha256,
 rightsSha256:trust.rightsSha256,entries}));
 env.UV022_POST_RECOVERY_REFERENCES_BASE64=b.toString("base64");
 env.UV022_POST_RECOVERY_REFERENCES_SHA256=SHA(b);return env;
};
test("I451 T447 protected exact owner, reviewed locator SHA and isolation",()=>{
 const env=attach(e());assert.equal(protectedPostRecoveryHost(env,code),true);
 assert.deepEqual(readPostRecoveryRefs(env,code,trust),[ref()]);
 const out=readPostRecoveryRefs(env,code,trust);out[0].requestSha256=h("0");
 assert.equal(readPostRecoveryRefs(env,code,trust)[0].requestSha256,h("3"));
});
test("I451 T447 wrong actor or forbidden paid/POST signer credential fails before DB",()=>{
 for(const [key,value] of [["GITHUB_REF","refs/heads/main"],["GITHUB_WORKFLOW_REF","wrong"],
 ["GITHUB_JOB","paid-post"],["GITHUB_RUN_ATTEMPT","2"],
 ["GITHUB_SHA","b".repeat(40)],["V39_P5_POST_APPROVED_CODE_SHA","b".repeat(40)],
 ["P6_PHASE7_POST_RECOVERY_APPROVED","0"],
 ["P6_PRIVATE_POST_STORED_REVIEW_APPROVED","0"],
 ["P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED","0"],
 ["DATABASE_URL","broad"],["AERODATABOX_API_KEY","paid"],
 ["P5_V39_OTHER_REST_RESERVE_DATABASE_URL","reserved"],
 ["P6_PRIVATE_PUBLISHER_DATABASE_URL","publisher"],
 ["NODE_TLS_REJECT_UNAUTHORIZED","0"]]){
  const env=attach({...e(),[key]:value});
  assert.equal(protectedPostRecoveryHost(env,code),false,key);
  assert.throws(()=>readPostRecoveryRefs(env,code,trust),/HOST/,key);
 }
});
test("I451 T447 missing, forged, mismatched or duplicate signed locators fail closed",()=>{
 const env=attach(e());
 assert.throws(()=>readPostRecoveryRefs({...env,UV022_POST_RECOVERY_REFERENCES_SHA256:h("0")},code,trust),/PIN/);
 assert.throws(()=>readPostRecoveryRefs(env,code,{...trust,manifestSha256:h("4")}),/SCOPE/);
 for(const list of [[ref(),ref()],[{...ref(),runDayIndex:32}],
 [{...ref(),requestSha256:"not-sha"}],
 [{...ref(),trust:{pins:{...ref().trust.pins,independentDetachedGeometryReviewApproved:false}}}],
 [{...ref(),extra:"unsigned"}],Array.from({length:13},(_,i)=>({...ref(),requestSha256:SHA(String(i))}))]){
  assert.throws(()=>readPostRecoveryRefs(attach(e(),list),code,trust));
 }
});
test("I451 T447 only verified no-due or clean readback returns success, not physical labels",()=>{
 const r={status:"POST_RECOVERY_TICK_COMPLETE",selected:1,processed:1,rejected:0,
 unverified:0,providerCalls:0,databaseWrites:0,paidGo:false};
 for(const status of ["POST_RECOVERY_TICK_COMPLETE","POST_RECOVERY_AWAITING_DUE","NO_DUE_WORK"])
  assert.equal(postRecoveryExitCode({...r,status}),0);
 for(const changes of [{status:"POST_RECOVERY_PARTIAL_READBACK"},{unverified:1},
  {rejected:1},{selected:0},{providerCalls:1},{databaseWrites:1},{paidGo:true}])
  assert.equal(postRecoveryExitCode({...r,...changes}),2);
});
test("I451 T447 same registered workflow, isolated read-only POST runner and no new schedule",()=>{
 const y=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 const p=y.split("\n  protected-branch-detached-post-recovery:")[1];
 if(!p){if(!y.includes("UV022 clean-branch scoped operations"))return;assert.fail("POST job absent")}
 const x=p.split("\n  protected-branch-current-later-pre:")[0];
 assert.match(x,/inputs.confirm == 'UV022_RECOVER_SIGNED_DETACHED_POST_NO_PROVIDER'/);
 assert.match(x,/node scripts\/uv022-branch-post-recovery-runtime\.mjs --once/);
 assert.match(x,/environment: phase6-protected-runtime/);
 for(const secret of ["secrets.AERODATABOX_API_KEY","secrets.P6_PRIVATE_PUBLISHER_DATABASE_URL",
  "secrets.P5_V39_OTHER_REST_RESERVE_DATABASE_URL","secrets.P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64"])
 assert(!x.includes(secret),secret);
 assert.doesNotMatch(y,/^\s*schedule:|^\s*cron:/m);
});
