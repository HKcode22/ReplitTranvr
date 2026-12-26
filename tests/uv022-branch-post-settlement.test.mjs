import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {POST_SETTLE_CONFIRM,protectedPostSettleHost,readPostSettlementScope,postSettlementExitCode,runBoundedPostSettlementWake}
 from "../scripts/uv022-branch-post-settlement-runtime.mjs";
const SHA=b=>createHash("sha256").update(b).digest("hex");
const code="a".repeat(40),h=c=>c.repeat(64);
const trust={manifestSha256:h("1"),rightsSha256:h("2"),expectedReaderSessionLogin:"phase6_private_reader_login_example11",
 dayReviewerFingerprintSha256:h("3"),queryReviewerFingerprintSha256:h("4")};
const env=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_JOB:"protected-branch-signed-post-settlement",GITHUB_EVENT_NAME:"workflow_dispatch",
 GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50982258219",GITHUB_SHA:code,
 UV022_BRANCH_POST_SETTLEMENT_CONFIRM:POST_SETTLE_CONFIRM,V39_P5_POST_APPROVED_CODE_SHA:code,
 P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",
 P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",V39_PHASE5_FREEZE_SIGNED:"1",
 V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",ADB_AUTO_COLLECT:"0"
});
function scoped(e,assocOverride={}){
 const policyReview=h("5"),assoc={schema:"v39.phase6.detached-conditional-association-policy.v1",
 reviewedCodeSha:code,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,packetBReviewSha256:policyReview,...assocOverride};
 const bytes=Buffer.from(JSON.stringify(assoc));const scope={
 schema:"v39.uv022.detached-post-settlement-owner.v1",reviewedCodeSha:code,
 manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,
 expectedPublisherSessionLogin:"phase6_private_publisher_login_example11",
 packetPolicyInput:{contract:{},profile:{},dispositions:[],review:{}},
 associationPolicyBase64:bytes.toString("base64"),
 preReviewerPublicKeyPem:"-----BEGIN PUBLIC KEY-----pre...",
 postReviewerPublicKeyPem:"-----BEGIN PUBLIC KEY-----post...",
 forbiddenSignerFingerprints:[trust.dayReviewerFingerprintSha256,trust.queryReviewerFingerprintSha256]};
 const raw=Buffer.from(JSON.stringify(scope));
 return {...e,UV022_POST_SETTLEMENT_SCOPE_BASE64:raw.toString("base64"),
 UV022_POST_SETTLEMENT_SCOPE_SHA256:SHA(raw),
 UV022_POST_ASSOCIATION_POLICY_SHA256:SHA(bytes),
 UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256:policyReview};
}
test("S078 exact protected settlement is no-provider independent owner, cannot inherit signer, paid or broad DB URL",()=>{
 assert.equal(protectedPostSettleHost(env(),code),true);
 for(const [key,value] of [["GITHUB_REF","refs/heads/main"],["GITHUB_EVENT_NAME","schedule"],
  ["GITHUB_JOB","protected-branch-detached-post-acquire"],["GITHUB_SHA","b".repeat(40)],
  ["GITHUB_RUN_ATTEMPT","2"],["V39_P5_POST_APPROVED_CODE_SHA","b".repeat(40)],
  ["P6_PRIVATE_POST_STORED_REVIEW_APPROVED","0"],["V39_PHASE5_SOURCE_RIGHTS_APPROVED","0"],
  ["UV022_BRANCH_POST_SETTLEMENT_CONFIRM","UV022_RECOVER_SIGNED_DETACHED_POST_NO_PROVIDER"],
  ["AERODATABOX_API_KEY","paid"],["DATABASE_URL","broad"],
  ["V39_P5_SOURCE_DATABASE_URL","paid-source"],["P5_V39_OTHER_REST_RESERVE_DATABASE_URL","paid-post"],
  ["P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64","signer"],["NODE_TLS_REJECT_UNAUTHORIZED","0"],
  ["ADB_AUTO_COLLECT","1"]]){
  assert.equal(protectedPostSettleHost({...env(),[key]:value},code),false,key);
 }
});
test("S078 separately pinned owner, packet policy and association policy prevent invented approvals",()=>{
 const original=scoped(env());
 assert.equal(readPostSettlementScope(original,code,trust).reviewedCodeSha,code);
 assert.notEqual(readPostSettlementScope(original,code,trust),readPostSettlementScope(original,code,trust));
 for(const bad of [
  {...original,UV022_POST_SETTLEMENT_SCOPE_SHA256:h("0")},
  {...original,UV022_POST_ASSOCIATION_POLICY_SHA256:h("0")},
  {...original,UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256:h("0")},
  {...original,GITHUB_RUN_ATTEMPT:"2"},
  scoped(env(),{reviewedCodeSha:"b".repeat(40)}),
  scoped(env(),{rightsSha256:h("a")})
 ])assert.throws(()=>readPostSettlementScope(bad,code,trust));
 assert.throws(()=>readPostSettlementScope(original,code,{...trust,rightsSha256:h("a")}));
});
test("S078 only no-due and exact independently read back settlement are clean; uncertain writes never replay",()=>{
 for(const status of ["NO_DUE_WORK","POST_TICK_COMPLETE"])
  assert.equal(postSettlementExitCode({status,selected:0,processed:0,verified:0}),0);
 for(const status of ["POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED",
  "POST_SETTLEMENT_PENDING_RECONCILIATION","POST_SETTLEMENT_COMMISSIONING_HELD","POST_STOPPED"])
  assert.equal(postSettlementExitCode({status,selected:1,processed:0,verified:0}),2);
 for(const field of ["rejected","unverified","conflicts","pending","locallyHeld"]){
  assert.equal(postSettlementExitCode({status:"POST_TICK_COMPLETE",selected:1,processed:1,verified:1,[field]:1}),2,field);
 }
 assert.equal(postSettlementExitCode({status:"POST_TICK_COMPLETE",selected:1,processed:1,verified:2}),2);
});
test("S078 protected one-wake scientific settlement has no provider or signer, no schedule or owner overlap",()=>{
 const y=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 const a=y.split("\n  protected-branch-signed-post-settlement:")[1];
 if(!a){if(!y.includes("UV022 clean-branch scoped operations"))return;assert.fail("settlement job missing")}
 const s=a.split(/\n  [a-z][a-z0-9-]*:\n/)[0];
 assert.match(s,/inputs.confirm == 'UV022_SETTLE_SIGNED_DETACHED_POST_NO_PROVIDER'/);
 assert.match(s,/environment: phase6-protected-runtime/);
 assert.match(s,/node scripts\/uv022-branch-post-settlement-runtime\.mjs --once/);
 assert.match(s,/node --test tests\/uv022-branch-post-settlement\.test\.mjs/);
 // S081: issuer legitimately has its own SOURCE-reader credential and
 // independently reviewed POST signer. Neither may reach the final retained
 // Packet B receiver step, which stays a distinct nonpaid, no-signer role.
 const final=s.split("      - name: Settle only independently signed and retained Packet B with distinct restricted roles")[1]?.split("      - name: Erase purpose-bound")[0];
 assert(final);
 for(const x of ["secrets.AERODATABOX_API_KEY","secrets.V39_P5_SOURCE_DATABASE_URL",
  "secrets.P5_V39_OTHER_REST_RESERVE_DATABASE_URL","secrets.P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64",
  "secrets.P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64","secrets.RAPIDAPI_KEY",
  "secrets.DATABASE_URL"])
  assert(!final.includes(x),x);
 assert.doesNotMatch(y,/^\s*schedule:|^\s*cron:/m);
});

test("S079 no-due or POST_TICK_COMPLETE cannot mask processed but not independently verified settlement",()=>{
 assert.equal(postSettlementExitCode({status:"POST_TICK_COMPLETE",selected:1,processed:1,verified:1,pending:0,unverified:0}),0);
 assert.equal(postSettlementExitCode({status:"POST_TICK_COMPLETE",selected:1,processed:1,verified:0,pending:0,unverified:0}),2);
 assert.equal(postSettlementExitCode({status:"POST_TICK_COMPLETE",selected:1,processed:0,verified:0,pending:0,unverified:0}),2);
 assert.equal(postSettlementExitCode({status:"NO_DUE_WORK",selected:1,processed:0,verified:0}),2);
 assert.equal(postSettlementExitCode({status:"NO_DUE_WORK",selected:0,processed:1,verified:1}),2);
});

test("S140 bounded nonpaid multi-group settlement requires independently verified results",()=>{
 assert.equal(postSettlementExitCode({status:"POST_TICK_COMPLETE",selected:8,processed:8,verified:8}),0);
 assert.equal(postSettlementExitCode({status:"POST_TICK_COMPLETE",selected:8,processed:8,verified:7}),2);
 assert.equal(postSettlementExitCode({status:"POST_TICK_COMPLETE",selected:8,processed:7,verified:7}),2);
 assert.equal(postSettlementExitCode({status:"POST_TICK_COMPLETE",selected:8,processed:0,verified:0}),2);
 assert.equal(postSettlementExitCode({status:"POST_TICK_COMPLETE",selected:9,processed:9,verified:9}),2);
});

const page=(n=8,over={})=>({status:"POST_TICK_COMPLETE",selected:n,processed:n,verified:n,reconciled:0,rejected:0,unverified:0,conflicts:0,locallyHeld:0,databaseWrites:n,excludedFromPage:0,pending:0,providerCalls:0,...over});
test("G15/G16 bounded wake walks four pages without whole archive coverage claim",async()=>{
 let n=0;const r=await runBoundedPostSettlementWake({lane:{tick:async()=>{n++;return page()}},signal:new AbortController().signal,startedAtMs:0,now:()=>100});
 assert.equal(n,4);assert.equal(r.selected,32);assert.equal(r.verified,32);assert.equal(r.pagesScanned,4);assert.equal(r.scanCoverageComplete,false);assert.equal(postSettlementExitCode(r),0);
 assert.equal(postSettlementExitCode({...r,selected:33,processed:33,verified:33}),2);
 assert.equal(postSettlementExitCode({...r,scanCoverageComplete:true}),2);
});
test("G15 valid peers survive partial page; global hold stops new work",async()=>{
 let n=0;const pages=[page(8,{status:"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED",verified:7,unverified:1,databaseWrites:7,pending:1}),page(8,{pending:1}),page(0,{status:"POST_SETTLEMENT_COMMISSIONING_HELD",pending:1})];
 const r=await runBoundedPostSettlementWake({lane:{tick:async()=>pages[n++]},signal:new AbortController().signal,startedAtMs:0,now:()=>100});
 assert.equal(n,3);assert.equal(r.verified,15);assert.equal(r.unverified,1);assert.equal(r.pending,1);assert.equal(r.status,"POST_SETTLEMENT_BOUNDED_WAKE_PARTIAL");assert.equal(postSettlementExitCode(r),2);
});
test("G15 deadline, STOP and invalid accounting cannot launch more work",async()=>{
 let n=0,ms=0;const c=new AbortController();
 const r=await runBoundedPostSettlementWake({lane:{tick:async()=>{n++;ms=150000;return page()}},signal:c.signal,startedAtMs:0,now:()=>ms});
 assert.equal(n,1);assert.equal(r.verified,8);assert.equal(r.softBudgetExceeded,true);assert.equal(postSettlementExitCode(r),2);
 c.abort();const stopped=await runBoundedPostSettlementWake({lane:{tick:async()=>{throw Error("must not start")}},signal:c.signal,startedAtMs:0,now:()=>0});
 assert.equal(stopped.pagesScanned,0);assert.equal(postSettlementExitCode(stopped),2);
 await assert.rejects(runBoundedPostSettlementWake({lane:{tick:async()=>page(9)},signal:new AbortController().signal,startedAtMs:0,now:()=>0}),/WAKE_PAGE_ACCOUNTING/);
});
test("G15 empty page stops bounded scan without claiming archive empty",async()=>{
 let n=0;const r=await runBoundedPostSettlementWake({lane:{tick:async()=>{n++;return page(0,{status:"NO_DUE_WORK"})}},signal:new AbortController().signal,startedAtMs:0,now:()=>0});
 assert.equal(n,1);assert.equal(r.scanCoverageComplete,false);assert.equal(postSettlementExitCode(r),0);
});

test("G15 bounded wake continues after excluded-only page without reprocessing verified members",async()=>{
 let n=0;const pages=[page(8),page(0,{status:"POST_SETTLEMENT_EXCLUDED_PAGE_ADVANCED",excludedFromPage:8}),page(8),page(0,{status:"NO_DUE_WORK"})];
 const r=await runBoundedPostSettlementWake({lane:{tick:async()=>pages[n++]},signal:new AbortController().signal,startedAtMs:0,now:()=>100});
 assert.equal(n,4);assert.equal(r.verified,16);assert.equal(r.excludedFromPage,8);assert.equal(r.scanCoverageComplete,false);assert.equal(postSettlementExitCode(r),0);
});

test("G16 actual monotonic timing includes setup, per-page work and verified-page count without claiming capacity",async()=>{
 let ms=1000,n=0;const durations=[2500,8000,12500,1000],pages=[page(8),page(0,{status:"POST_SETTLEMENT_EXCLUDED_PAGE_ADVANCED",excludedFromPage:8}),page(8),page(0,{status:"NO_DUE_WORK"})];
 const r=await runBoundedPostSettlementWake({lane:{tick:async()=>{ms+=durations[n];return pages[n++]}},signal:new AbortController().signal,startedAtMs:0,now:()=>ms});
 assert.equal(r.elapsedMs,25000);assert.equal(r.pageElapsedMsTotal,24000);assert.equal(r.maxPageElapsedMs,12500);assert.equal(r.pagesWithVerified,2);assert.equal(r.verified,16);assert.equal(r.scanCoverageComplete,false);
 let i=0;await assert.rejects(runBoundedPostSettlementWake({lane:{tick:async()=>page(8)},signal:new AbortController().signal,startedAtMs:0,now:()=>[5,4][i++]}),/WAKE_CLOCK/);
});
