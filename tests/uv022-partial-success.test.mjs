import {readFileSync} from "node:fs";
// A job that did only part of its work must not report plain success.
import test from "node:test";
import assert from "node:assert/strict";
import {postAcquireExitCode} from "../scripts/uv022-branch-post-acquire-runtime.mjs";
import {postRecoveryExitCode} from "../scripts/uv022-branch-post-recovery-runtime.mjs";
import {postSettlementExitCode} from "../scripts/uv022-branch-post-settlement-runtime.mjs";
import {retentionWakeExitCode} from "../scripts/uv022-retention-runtime.mjs";
import {sourceBatchExitCode} from "../scripts/uv022-branch-source-batch.mjs";
import {uv022OneWakeExitCode} from "../scripts/uv022-one-wake-runtime.mjs";
import {branchWakeExitCode} from "../scripts/uv022-branch-relay-wake.mjs";
import {nativePreExitCode} from "../scripts/uv022-branch-pre-runtime.mjs";
import {postRoutePublisherExitCode} from "../scripts/uv022-branch-post-route-publish-runtime.mjs";
import {protectedBranchSourceExitCode} from "../scripts/uv022-branch-source-runtime.mjs";
import {uv022PrepareExitCode} from "../scripts/uv022-prepare-runtime.mjs";
import {signedPostReviewExit} from "../scripts/uv022-branch-post-signed-review-runtime.mjs";
import {laterProofsOk,laterRecordsOk} from "../server/collection/later-producer.mjs";

const quiet={paidGo:false,providerCalls:0,databaseWrites:0};
const partial={
 "outcome request answered but not stored":()=>postAcquireExitCode({status:"POST_ACQUISITION_TICK_COMPLETE",selected:1,processed:1,captured:0,recoveredCaptures:0,http200Observed:1}),
 "outcome recovery with one unverified":()=>postRecoveryExitCode({...quiet,status:"POST_RECOVERY_TICK_COMPLETE",selected:2,processed:1,rejected:0,unverified:1}),
 "settlement with one not verified":()=>postSettlementExitCode({status:"POST_TICK_COMPLETE",selected:2,processed:2,verified:1}),
 "settlement with one still pending":()=>postSettlementExitCode({status:"POST_TICK_COMPLETE",selected:2,processed:1,verified:1,pending:1}),
 "retention with one held":()=>retentionWakeExitCode({status:"RETENTION_WAKE_RECONCILIATION_REQUIRED"}),
 "one of two source children unknown":()=>sourceBatchExitCode({...quiet,status:"SOURCE_BATCH_CHILD_DISPATCH_ACK_ONLY_NOT_COLLECTION",selected:2,acknowledged:1,unknown:1,childRunIds:[5]}),
 "one of two wake children unknown":()=>branchWakeExitCode({...quiet,status:"BRANCH_WAKE_CHILD_DISPATCH_ACK_ONLY_NOT_COLLECTION",selected:2,acknowledged:1,unknown:1,children:[{},{}]}),
 "records with one unverified":()=>nativePreExitCode({status:"PRE_TICK_COMPLETE",providerCalls:0,unverified:1}),
 "enrollment with a held member":()=>uv022PrepareExitCode({status:"ENROLLMENT_TICK_COMPLETE",memberHeld:1}),
 "route published but not read back":()=>postRoutePublisherExitCode({status:"POST_ROUTE_COMMITTED_VERIFIED",verified:false,providerCalls:0,insertAttempted:true,commitAcknowledged:true}),
 "source response not verified":()=>protectedBranchSourceExitCode({status:"SOURCE_AUTO_SENT",originalVerified:false,providerCalls:1}),
 "one wake that was refused":()=>uv022OneWakeExitCode({status:"ONE_WAKE_PARTIAL_NO_GO"}),
 "match review with one unverified":()=>signedPostReviewExit({status:"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO",selected:2,issued:1,alreadyVerified:0,notDue:0,unverified:1,privateWires:[{}],providerCalls:0,databaseWrites:0,physicalGateOutVerified:false}),
};
for(const [name,exit] of Object.entries(partial))test("partial work is not success: "+name,()=>assert.notEqual(exit(),0));

test("partial work is not success: proofs and records that stopped short",()=>{
 assert.equal(laterProofsOk({status:"LATER_PROOFS_COMPLETE",unreadableProof:1,withoutReceipt:0}),false);
 assert.equal(laterRecordsOk({status:"LATER_RECORDS_COMPLETE",truncated:true}),false);
});

// The complete-main overlay build keeps main's copy of this workflow, which has
// none of these jobs.
const workflow=readFileSync(".github/workflows/phase6-private-transport-two-login-readonly-manual.yml","utf8");
test("balance and yield are checked after an outcome request too",{skip:!workflow.includes("protected-branch-provider-quota")&&"branch workflow only"},()=>{
 for(const name of ["protected-branch-provider-quota","protected-branch-collection-yield"]){
  const job=workflow.slice(workflow.indexOf("\n  "+name+":\n"),workflow.indexOf("    steps:",workflow.indexOf("\n  "+name+":\n")));
  assert.ok(job.includes("needs: [protected-branch-signed-source-one-get, protected-branch-detached-post-acquire]"),name);
  assert.ok(job.includes("needs.protected-branch-detached-post-acquire.outputs.settlement_candidate == 'true'"),name);
 }
});
