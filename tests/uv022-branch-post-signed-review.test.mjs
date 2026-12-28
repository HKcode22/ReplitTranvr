import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtempSync,rmSync,symlinkSync,chmodSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {
 postReviewRoleHost,reviewedPostRouteRecoveryRefs,signedPostReviewExit,
 makePrivateReviewHandoff,validatePrivateReviewHandoff,
 writePrivateReviewHandoff,readPrivateReviewHandoff,readPostReviewFilePath,publishIndependentPostReviews,postReviewCensusCoverageComplete,emptyPostReviewBatch
} from "../scripts/uv022-branch-post-signed-review-runtime.mjs";
const sha="a".repeat(40),h=x=>x.repeat(64),H=x=>createHash("sha256").update(x).digest("hex");
const trust={manifestSha256:h("1"),rightsSha256:h("2")};
const base=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_JOB:"protected-branch-signed-post-settlement",GITHUB_EVENT_NAME:"workflow_dispatch",
 GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50983296671",GITHUB_SHA:sha,
 V39_P5_POST_APPROVED_CODE_SHA:sha,UV022_BRANCH_POST_SETTLEMENT_CONFIRM:"UV022_SETTLE_SIGNED_DETACHED_POST_NO_PROVIDER",
 V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",
 P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",ADB_AUTO_COLLECT:"0"
});
const issue=()=>({...base(),P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"fixture-not-real-signing-key",V39_P5_SOURCE_DATABASE_URL:"restricted-source"});
const publish=()=>({...base(),P6_PRIVATE_PUBLISHER_DATABASE_URL:"restricted-publisher"});
const ref=()=>({runDayIndex:2,requestSha256:h("3"),githubRunId:"50981714265",
 trust:{pins:{expectedReviewedCodeSha:sha,expectedManifestSha256:trust.manifestSha256,
 expectedSourceRightsSha256:trust.rightsSha256,independentDetachedGeometryReviewApproved:true}}});
function attachRefs(e,entries=[ref()]){
 const b=Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-recovery-locators.v1",
 reviewedCodeSha:sha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,entries}));
 return {...e,UV022_POST_RECOVERY_REFERENCES_BASE64:b.toString("base64"),
 UV022_POST_RECOVERY_REFERENCES_SHA256:H(b)};
}
function sealedReceipt(issued=1){
 const x={status:"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO",
 selected:issued,issued,alreadyVerified:0,notDue:0,unverified:0,
 providerCalls:0,databaseWrites:0,physicalGateOutVerified:false};
 const wires=Array.from({length:issued},()=>({reference:{runDayIndex:2,reference:{
 groupId:"12345678-1234-4234-9234-123456789abc",rowId:"22345678-1234-4234-9234-123456789abc",
 packetSha256:h("4"),horizon:"T-6h"}},wire:{
 payloadBase64:Buffer.from("fake fixture no authority").toString("base64"),
 signatureBase64:Buffer.alloc(64,6).toString("base64")}}));
 Object.defineProperty(x,"privateWires",{value:Object.freeze(wires),enumerable:false});
 return x;
}
test("S081 original POST issuer role and separate publisher cannot inherit paid key, broad DB, opposite signer, source or bundle writer",()=>{
 assert.equal(postReviewRoleHost(issue(),sha,"ISSUE"),true);
 assert.equal(postReviewRoleHost(publish(),sha,"PUBLISH"),true);
 const common=[["GITHUB_SHA","b".repeat(40)],["GITHUB_REF","refs/heads/main"],
  ["GITHUB_JOB","protected-branch-detached-post-acquire"],["GITHUB_RUN_ATTEMPT","2"],
  ["UV022_BRANCH_POST_SETTLEMENT_CONFIRM","wrong"],["V39_PHASE5_SOURCE_RIGHTS_APPROVED","0"],
  ["AERODATABOX_API_KEY","paid"],["RAPIDAPI_KEY","paid"],
  ["P5_V39_OTHER_REST_RESERVE_DATABASE_URL","reserve"],
  ["DATABASE_URL","admin"],["P7_BUNDLE_WRITER_DATABASE_URL","bundle"],
  ["NODE_TLS_REJECT_UNAUTHORIZED","0"]];
 for(const [k,v] of common)for(const [name,env] of [["ISSUE",issue()],["PUBLISH",publish()]])
  assert.equal(postReviewRoleHost({...env,[k]:v},sha,name),false,k+" "+name);
 assert.equal(postReviewRoleHost({...issue(),P6_PRIVATE_PUBLISHER_DATABASE_URL:"publisher"},sha,"ISSUE"),false);
 assert.equal(postReviewRoleHost({...publish(),P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"signer"},sha,"PUBLISH"),false);
 assert.equal(postReviewRoleHost({...publish(),V39_P5_SOURCE_DATABASE_URL:"source"},sha,"PUBLISH"),false);
 assert.equal(postReviewRoleHost({...publish(),P6_PHASE7_PRE_READBACK_DATABASE_URL:"fragment"},sha,"PUBLISH"),false);
});
test("S081 native previous-run signed POST references are read-only and strictly pinned to original physical digest, no ad hoc replay",()=>{
 const e=attachRefs(issue());
 assert.deepEqual(reviewedPostRouteRecoveryRefs(e,sha,trust),[ref()]);
 const original=reviewedPostRouteRecoveryRefs(e,sha,trust);original[0].requestSha256=h("0");
 assert.equal(reviewedPostRouteRecoveryRefs(e,sha,trust)[0].requestSha256,h("3"));
 for(const bad of [
  {...e,UV022_POST_RECOVERY_REFERENCES_SHA256:h("0")},
  attachRefs(issue(),[ref(),ref()]),
  attachRefs(issue(),[{...ref(),githubRunId:"unknown"}]),
  attachRefs(issue(),[{...ref(),trust:{pins:{...ref().trust.pins,
   independentDetachedGeometryReviewApproved:false}}}]),
  attachRefs(issue(),[{...ref(),trust:{pins:{...ref().trust.pins,expectedReviewedCodeSha:"b".repeat(40)}}}]),
 ])assert.throws(()=>reviewedPostRouteRecoveryRefs(bad,sha,trust));
});
test("S081 only real native nonenumerable signed-review wires, no unresolved sources and no provider calls permit one-run private handoff",()=>{
 const good=sealedReceipt();
 assert.equal(signedPostReviewExit(good),0);
 const e=base(),data=makePrivateReviewHandoff(e,sha,trust,good);
 assert.equal(validatePrivateReviewHandoff(data,e,sha,trust).length,1);
 assert.equal(validatePrivateReviewHandoff(makePrivateReviewHandoff(e,sha,trust,sealedReceipt(0)),e,sha,trust).length,0);
 for(const changed of [
  {...good,unverified:1},{...good,databaseWrites:1},{...good,providerCalls:1},
  {...good,physicalGateOutVerified:true},{...good,selected:2},
  {...good,issued:0},{...good,status:"DETACHED_POST_SWEEP_HOLD"},
  {...good,privateWires:[...good.privateWires]}
 ])assert.equal(signedPostReviewExit(changed),2);
 assert.throws(()=>validatePrivateReviewHandoff(data,{...e,GITHUB_RUN_ID:"50983296672"},sha,trust));
 assert.throws(()=>validatePrivateReviewHandoff(data,e,"b".repeat(40),trust));
 assert.throws(()=>validatePrivateReviewHandoff(data,e,sha,{...trust,rightsSha256:h("f")}));
});
test("S081 purpose-bound same-run handoff file is private, create-once, symlink-safe and not long-term",()=>{
 const root=mkdtempSync(join(tmpdir(),"uv022-post-handoff-")),e={...base(),RUNNER_TEMP:root};
 try{
  const p=readPostReviewFilePath(e),data=makePrivateReviewHandoff(e,sha,trust,sealedReceipt());
  writePrivateReviewHandoff(p,data);
  assert.deepEqual(readPrivateReviewHandoff(p,e,sha,trust),validatePrivateReviewHandoff(data,e,sha,trust));
  assert.throws(()=>writePrivateReviewHandoff(p,data));
  chmodSync(p,0o640);assert.throws(()=>readPrivateReviewHandoff(p,e,sha,trust));
  const alias=join(root,"alias");symlinkSync(p,alias);
  assert.throws(()=>readPrivateReviewHandoff(alias,e,sha,trust));
  assert.throws(()=>readPostReviewFilePath({...e,RUNNER_TEMP:"../escape"}));
 }finally{rmSync(root,{recursive:true,force:true})}
});
test("S081 full reviewed POST signer→publisher→independent Packet B receiver are three ordered step-secret scopes with no provider or alternate scheduler",()=>{
 const wf=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 if(!wf.includes("name: UV022 clean-branch scoped operations (STOP DEFAULT)"))return;
 const job=wf.split("\n  protected-branch-signed-post-settlement:")[1]?.split("\n  protected-branch-detached-post-recovery:")[0];
 assert(job);
 const i="      - name: Issue independently reviewed signed conditional POST from real retained originals only";
 const p="      - name: Publish signed review under independent no-signer protected PostgreSQL role";
 const s="      - name: Settle only independently signed and retained Packet B with distinct restricted roles";
 assert(job.indexOf(i)<job.indexOf(p)&&job.indexOf(p)<job.indexOf(s));
 const issuer=job.split(i)[1].split(p)[0],publisher=job.split(p)[1].split(s)[0];
 const receiver=job.split(s)[1].split("      - name: Erase purpose-bound")[0];
 assert.match(issuer,/scripts\/uv022-branch-post-signed-review-runtime\.mjs --issue/);
 assert.match(publisher,/scripts\/uv022-branch-post-signed-review-runtime\.mjs --publish/);
 assert.match(receiver,/scripts\/uv022-branch-post-settlement-runtime\.mjs --once/);
 assert.match(job,/if: always\(\)/);
 assert.match(job,/rm -f -- "\$RUNNER_TEMP\/uv022-post-review-\$GITHUB_RUN_ID.json"/);
 for(const x of ["secrets.AERODATABOX_API_KEY","secrets.RAPIDAPI_KEY",
 "secrets.P5_V39_OTHER_REST_RESERVE_DATABASE_URL","secrets.DATABASE_URL"])
  assert(!job.includes(x));
 assert.match(issuer,/secrets.P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64/);
 assert.match(issuer,/secrets.V39_P5_SOURCE_DATABASE_URL/);
 assert.doesNotMatch(issuer,/secrets.P6_PRIVATE_PUBLISHER_DATABASE_URL|secrets.P6_PHASE7_POST_BUNDLE_WRITER_DATABASE_URL/);
 assert.match(publisher,/secrets.P6_PRIVATE_PUBLISHER_DATABASE_URL/);
 assert.doesNotMatch(publisher,/secrets.P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64|secrets.V39_P5_SOURCE_DATABASE_URL|secrets.P6_PHASE7_POST_BUNDLE_WRITER_DATABASE_URL/);
 assert.match(receiver,/secrets.P6_PHASE7_POST_BUNDLE_WRITER_DATABASE_URL/);
 assert.match(receiver,/secrets.P6_PHASE7_POST_BUNDLE_READER_DATABASE_URL/);
 assert.doesNotMatch(issuer+publisher,/secrets.P6_PHASE7_POST_BUNDLE_READER_DATABASE_URL/);
 // The existing native receiver legitimately uses the restricted publisher\n // ONLY for its separate one-use settlement ATTEMPT marker, then commits with\n // independent BUNDLE_WRITER/READER. It must never receive a signer or SOURCE.\n assert.match(receiver,/secrets.P6_PRIVATE_PUBLISHER_DATABASE_URL/);\n assert.doesNotMatch(receiver,/secrets.P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64|secrets.V39_P5_SOURCE_DATABASE_URL/);
 assert.doesNotMatch(job,/\bcron:\b|\bschedule:\b/);
});

test("S140 independently verified multiple PRE groups share one nonpaid same-run handoff; incomplete batch stays held",()=>{
 const good=sealedReceipt(2),e=base();
 good.privateWires[1].reference.reference.groupId="32345678-1234-4234-9234-123456789abc";
 assert.equal(signedPostReviewExit(good),0);
 assert.equal(validatePrivateReviewHandoff(makePrivateReviewHandoff(e,sha,trust,good),e,sha,trust).length,2);
 assert.equal(signedPostReviewExit(sealedReceipt(32)),0);
 assert.equal(signedPostReviewExit(sealedReceipt(33)),2);
 const partial=sealedReceipt(2);partial.unverified=1;
 assert.equal(signedPostReviewExit(partial),2);
});

test("S150 partial native scan preserves verified peers but never marks full coverage; STOP and malformed results cannot publish",()=>{
 const e=base(),partial=sealedReceipt(1);partial.selected=2;partial.unverified=1;partial.unverifiedStages={notEvaluated:0};
 assert.equal(signedPostReviewExit(partial),2);
 assert.equal(validatePrivateReviewHandoff(makePrivateReviewHandoff(e,sha,trust,partial),e,sha,trust).length,1);
 partial.status="DETACHED_POST_SWEEP_HOLD";
 assert.throws(()=>makePrivateReviewHandoff(e,sha,trust,partial),/ISSUER_UNVERIFIED/);
 partial.status="DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO";partial.unverifiedStages.notEvaluated=1;
 assert.throws(()=>makePrivateReviewHandoff(e,sha,trust,partial),/ISSUER_UNVERIFIED/);
 partial.unverifiedStages.notEvaluated=0;partial.selected=3;
 assert.throws(()=>makePrivateReviewHandoff(e,sha,trust,partial),/ISSUER_UNVERIFIED/);
 for(const path of [".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml",".github/workflows/phase6-private-transport-two-login-readonly-manual.yml"]){
  const y=readFileSync(path,"utf8");
  if(!y.includes("protected-branch-signed-post-settlement:"))continue;
  assert.match(y,/id: issue_post_review/);
  assert.match(y,/steps.issue_post_review.outputs.coverage_complete != 'true' \|\| steps.publish_post_review.outputs.coverage_complete != 'true'/);
  assert(y.indexOf("Settle only independently signed and retained Packet B")<y.indexOf("Report incomplete scientific review coverage"));
  assert(y.indexOf("Report incomplete scientific review coverage")<y.indexOf("Erase purpose-bound same-run private review handoff"));
 }
});

test("S154 unknown independent publication cannot suppress eligible peers or falsely mark coverage",async()=>{
 const items=[1,2,3,4],seen=[],signal=new AbortController().signal;
 const ack={status:"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",verified:true,insertAttempted:true,commitAcknowledged:true,providerCalls:0};
 const result=await publishIndependentPostReviews({items,signal,admitted:async()=>true,publish:async item=>{
  seen.push(item);if(item===1)throw Error("unknown commit");if(item===3)return {...ack,commitAcknowledged:false};return ack;
 }});
 assert.deepEqual(seen,items);assert.equal(result.published,2);assert.equal(result.unverified,2);assert.equal(result.coverageComplete,false);
 const stop=new AbortController(),attempts=[];
 await assert.rejects(publishIndependentPostReviews({items,signal:stop.signal,admitted:async()=>true,publish:async item=>{attempts.push(item);stop.abort();return ack}}),/PUBLISH_STOP/);
 assert.deepEqual(attempts,[1]);
 assert.equal((await publishIndependentPostReviews({items:[],signal,admitted:async()=>true,publish:async()=>{throw Error("unexpected")}})).coverageComplete,true);
});

test("S157 later settlement remains independently selectable after idle or failed current acquisition; missing prior evidence is not success",()=>{
 assert.equal(postReviewCensusCoverageComplete(null),true);
 assert.equal(postReviewCensusCoverageComplete({unverified:0,expired:0,missingClosed:0}),true);
 for(const k of ["unverified","expired","missingClosed"])assert.equal(postReviewCensusCoverageComplete({unverified:0,expired:0,missingClosed:0,[k]:1}),false);
 assert.equal(postReviewCensusCoverageComplete({}),false);
 assert.equal(signedPostReviewExit(emptyPostReviewBatch()),0);
 assert.equal(validatePrivateReviewHandoff(makePrivateReviewHandoff(base(),sha,trust,emptyPostReviewBatch()),base(),sha,trust).length,0);
 for(const path of [".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml",".github/workflows/phase6-private-transport-two-login-readonly-manual.yml"]){
 const y=readFileSync(path,"utf8");if(!y.includes("protected-branch-signed-post-settlement:"))continue;
 const j=y.split("\n  protected-branch-signed-post-settlement:")[1].split("\n  protected-branch-detached-post-recovery:")[0];
 assert.match(j,/!cancelled\(\)/);assert.match(j,/inputs.confirm == 'UV022_RUN_SIGNED_POST_LIFECYCLE_AUTO'/);
 assert.doesNotMatch(j,/^\s*needs:|needs\.protected-branch-detached-post-acquire\.result|outputs\.settlement_candidate/m);
 assert(j.includes("UV022_POST_REVIEWED_ROUTE_BASE64: ${{ secrets.UV022_POST_REVIEWED_ROUTE_BASE64 }}"));
 }
});

test("S170 existing independently published Packet B settlement is not suppressed by this wake's issuer/publisher failure",()=>{
 for(const path of [".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml",".github/workflows/phase6-private-transport-two-login-readonly-manual.yml"]){
  const y=readFileSync(path,"utf8");if(!y.includes("protected-branch-signed-post-settlement:"))continue;
  const j=y.split("\n  protected-branch-signed-post-settlement:")[1].split("\n  protected-branch-detached-post-recovery:")[0];
  const bootstrap=j.split("Nonpaid native signed POST settlement regressions without credentials")[1].split("Issue independently reviewed")[0];
  assert.match(bootstrap,/id: verify_post_settlement_runtime/);
  const receiver=j.split("Settle only independently signed and retained Packet B with distinct restricted roles")[1].split("Report incomplete scientific review coverage")[0];
  const composed=j.includes("id: outcome_inputs");
  assert(receiver.includes("if: $"+"{{ "+(composed?"steps.outcome_inputs.outputs.ready == 'true' && (!cancelled() && steps.verify_post_settlement_runtime.outcome == 'success')":"!cancelled() && steps.verify_post_settlement_runtime.outcome == 'success'")+" }}"));
  assert.doesNotMatch(receiver,/steps\.(?:issue_post_review|publish_post_review)\.(?:outcome|conclusion|outputs)|continue-on-error:/);
  assert.match(receiver,composed?/node scripts\/uv022-outcome-inputs\.mjs run scripts\/uv022-branch-post-settlement-runtime\.mjs --once/:/node scripts\/uv022-branch-post-settlement-runtime\.mjs --once/);
  assert.doesNotMatch(receiver,/secrets\.(?:V39_P5_SOURCE_DATABASE_URL|P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64|AERODATABOX_API_KEY)/);
  assert(j.includes("steps.receive_post_settlement.outcome != 'success'"));
  assert.doesNotMatch(j,/continue-on-error:/);
 }
});
