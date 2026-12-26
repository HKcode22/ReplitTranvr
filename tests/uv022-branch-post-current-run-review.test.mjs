import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {issueApprovedDetachedPostInventory} from "../scripts/uv022-post-draft-issuer.mjs";
import {readCurrentRunSignedPostReview,inspectCurrentRunSignedPostLifecycle,readCurrentRunSignedPostRecoveryReference} from "../scripts/uv022-branch-post-current-run-review.mjs";
import {protectedPostRoutePublisherHost,postRoutePublisherExitCode}
 from "../scripts/uv022-branch-post-route-publish-runtime.mjs";
import {existingPostRequestSha,detachedPostReviewPreimage} from "../server/collection/production.mjs";
const digest=x=>createHash("sha256").update(x).digest("hex");
const h=x=>x.repeat(64),sha="c".repeat(40);
const clock="2026-12-22T15:31:00.000Z";
const trust={manifestSha256:h("1"),rightsSha256:h("2"),
 expectedReaderSessionLogin:"phase6_private_reader_login_reviewed11",
 dayReviewerFingerprintSha256:h("3"),queryReviewerFingerprintSha256:h("4")};
const host=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_JOB:"protected-branch-detached-post-acquire",GITHUB_EVENT_NAME:"workflow_dispatch",
 GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50983296671",GITHUB_SHA:sha,
 V39_P5_POST_APPROVED_CODE_SHA:sha,UV022_BRANCH_POST_ACQUIRE_CONFIRM:"UV022_ACQUIRE_SIGNED_DETACHED_POST_ONE",
 V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",
 P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",ADB_AUTO_COLLECT:"0"
});
function fixture({airportIcao="KSFO",hardLatest="2026-12-22T15:35:00.000Z",keyPair}={}){
 const {privateKey,publicKey}=keyPair??generateKeyPairSync("ed25519");
 const pem=publicKey.export({format:"pem",type:"spki"});
 const fingerprint=digest(publicKey.export({format:"der",type:"spki"}));
 const contract=h("5"),route={
  schema:"v39.phase6.conditional-physical-post-route-projection.v1",
  manifestSha256:trust.manifestSha256,reviewedProviderContractSha256:contract,
  airportIcao,plannedSourceFromUtc:"2026-12-22T15:00:00.000Z",
  plannedSourceToUtc:"2026-12-22T15:20:00.000Z",
  fromLocal:"2026-12-22T15:00",toLocal:"2026-12-22T15:20",
  airportIanaTimezone:"Etc/UTC",
  postDispatchEarliestUtc:"2026-12-22T15:30:00.000Z",
  postDispatchHardLatestUtc:hardLatest
 };
 route.requestSha256=existingPostRequestSha({
  manifestSha256:route.manifestSha256,providerContractSha256:contract,
  airportIcao:route.airportIcao,plannedSourceFromUtc:route.plannedSourceFromUtc,
  plannedSourceToUtc:route.plannedSourceToUtc,fromLocal:route.fromLocal,
  toLocal:route.toLocal,airportIanaTimezone:route.airportIanaTimezone,
  dispatchStartUtc:route.postDispatchEarliestUtc,dispatchEndUtc:route.postDispatchHardLatestUtc
 });
 const review={
  schema:"v39.phase6.detached-physical-post-review.v1",
  manifestSha256:trust.manifestSha256,reviewedCodeSha:sha,requestSha256:route.requestSha256,
  conditionalPolicySha256:h("6"),reviewedSourceRightsSha256:trust.rightsSha256,
  reviewedProviderPriceSha256:h("7"),reviewedCategoryBudgetSha256:h("8"),
  detachedGeometryRightsReviewSha256:h("9"),independentEligibilityReviewSha256:h("a"),
  reviewerFingerprintSha256:fingerprint,
  reviewedAtUtc:"2026-12-22T15:10:00.000Z",
  sourceAccessNotAfterUtc:"2026-12-22T15:50:00.000Z",
  validUntilUtc:"2026-12-22T15:45:00.000Z",
  routeRetentionNotAfterUtc:"2026-12-22T17:00:00.000Z"
 };
 const wire={review,signatureBase64:sign(null,detachedPostReviewPreimage(review),privateKey).toString("base64")};
 const fields={
  manifestSha256:"expectedManifestSha256",reviewedCodeSha:"expectedReviewedCodeSha",
  conditionalPolicySha256:"expectedConditionalPolicySha256",
  reviewedSourceRightsSha256:"expectedSourceRightsSha256",
  reviewedProviderPriceSha256:"expectedProviderPriceSha256",
  reviewedCategoryBudgetSha256:"expectedCategoryBudgetSha256",
  detachedGeometryRightsReviewSha256:"expectedDetachedGeometryRightsReviewSha256",
  independentEligibilityReviewSha256:"expectedIndependentEligibilityReviewSha256",
  reviewerFingerprintSha256:"expectedReviewerFingerprintSha256",
  sourceAccessNotAfterUtc:"expectedSourceAccessNotAfterUtc"
 };
 const pins={independentDetachedGeometryReviewApproved:true};
 for(const [from,to] of Object.entries(fields))pins[to]=review[from];
 Object.assign(pins,{
  policyValidFromUtc:"2026-12-22T14:00:00.000Z",
  policyValidUntilUtc:"2026-12-22T18:00:00.000Z",
  maximumRouteRetentionNotAfterUtc:"2026-12-22T19:00:00.000Z"
 });
 const routeTrust={providerContractSha256:contract,reviewerPublicKeyPem:pem,pins,
  limits:{timeoutMs:6000,maxBodyBytes:4194304,maxRows:100,maxRangeMinutes:60,
   rightsNotAfterUtc:"2026-12-24T15:00:00.000Z"}};
 const pkg={schema:"v39.uv022.detached-post-current-run-review.v1",
  reviewedCodeSha:sha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,
  runDayIndex:2,route,wire,routeTrust,
  expectedPublisherSessionLogin:"phase6_private_publisher_login_reviewed11"};
 return pkg;
}
const attach=(p,env=host())=>{
 const b=Buffer.from(JSON.stringify(p));
 return {...env,UV022_POST_REVIEWED_ROUTE_BASE64:b.toString("base64"),
 UV022_POST_REVIEWED_ROUTE_SHA256:digest(b)};
};
test("S080 genuine independently Ed25519-signed detached physical review binds BOTH protected steps to actual GitHub run without changing signed bytes",()=>{
 const e=attach(fixture());
 const a=readCurrentRunSignedPostReview(e,sha,trust,clock);
 assert.equal(a.reference.githubRunId,e.GITHUB_RUN_ID);
 assert.equal(a.reference.requestSha256,a.input.route.requestSha256);
 assert.equal(a.input.githubRunId,e.GITHUB_RUN_ID);
 assert.equal(a.publisherTrust.expectedReaderSessionLogin,trust.expectedReaderSessionLogin);
 assert.equal(a.publisherTrust.expectedPublisherSessionLogin,"phase6_private_publisher_login_reviewed11");
 assert.equal(a.input.wire.review.reviewedCodeSha,sha);
 assert.equal(a.providerCalls,0);assert.equal(a.paidGo,false);
 const later=readCurrentRunSignedPostReview({...e,GITHUB_RUN_ID:"50983296672"},sha,trust,clock);
 assert.notEqual(later.reference.githubRunId,a.reference.githubRunId);
 assert.equal(later.reference.requestSha256,a.reference.requestSha256);
 assert.equal(later.input.wire.signatureBase64,a.input.wire.signatureBase64);
 assert.equal(e.UV022_POST_REVIEWED_ROUTE_BASE64.includes("50983296671"),false);
 assert.notEqual(a.reference,a.input);
});
test("S080 unsigned, tampered, expired, wrong reviewer, stale run, historical recovery and forged policy cannot create a paid locator",()=>{
 const original=fixture(),valid=attach(original);
 const wrong=[{...valid,GITHUB_REF:"refs/heads/main"},
  {...valid,GITHUB_RUN_ATTEMPT:"2"},
  {...valid,GITHUB_EVENT_NAME:"schedule"},
  {...valid,GITHUB_SHA:"f".repeat(40)},
  {...valid,UV022_POST_REVIEWED_ROUTE_SHA256:h("0")},
  attach({...original,githubRunId:"50982300000"}),
  attach({...original,reviewedCodeSha:"a".repeat(40)}),
  attach({...original,route:{...original.route,airportIcao:"KSEA"}}),
  attach({...original,route:{...original.route,requestSha256:h("0")}}),
  attach({...original,wire:{...original.wire,signatureBase64:Buffer.alloc(64,1).toString("base64")}}),
  attach({...original,routeTrust:{...original.routeTrust,pins:{...original.routeTrust.pins,
    independentDetachedGeometryReviewApproved:false}}}),
  attach({...original,routeTrust:{...original.routeTrust,pins:{...original.routeTrust.pins,
    expectedReviewerFingerprintSha256:h("0")}}}),
  attach({...original,expectedPublisherSessionLogin:trust.expectedReaderSessionLogin})
 ];
 for(const e of wrong)assert.throws(()=>readCurrentRunSignedPostReview(e,sha,trust,clock));
 assert.throws(()=>readCurrentRunSignedPostReview(valid,sha,trust,"2026-12-22T19:00:00.000Z"));
 assert.throws(()=>readCurrentRunSignedPostReview(valid,sha,{...trust,rightsSha256:h("d")},clock));
});
test("S080 publisher has no paid/source/signer rights, and only exact independently readback archive is accepted",()=>{
 assert.equal(protectedPostRoutePublisherHost(host(),sha),true);
 for(const [k,v] of [["AERODATABOX_API_KEY","paid"],["DATABASE_URL","admin"],
 ["V39_P5_SOURCE_DATABASE_URL","source"],["P5_V39_OTHER_REST_RESERVE_DATABASE_URL","reserve"],
 ["UV022_POST_READINESS_PREFLIGHT_ONLY","1"],
 ["P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64","signer"],
 ["UV022_BRANCH_POST_ACQUIRE_CONFIRM","UV022_RECOVER_SIGNED_DETACHED_POST_NO_PROVIDER"],
 ["GITHUB_RUN_ATTEMPT","2"],["V39_P5_POST_APPROVED_CODE_SHA","a".repeat(40)],
 ["P6_PRIVATE_POST_STORED_REVIEW_APPROVED","0"],["NODE_TLS_REJECT_UNAUTHORIZED","0"]])
 assert.equal(protectedPostRoutePublisherHost({...host(),[k]:v},sha),false,k);
 for(const [status,insert,ack] of [
  ["POST_ROUTE_COMMITTED_VERIFIED",true,true],
  ["POST_ROUTE_ALREADY_VERIFIED",false,false],
  ["POST_ROUTE_RECONCILED_VERIFIED",true,false]])
 assert.equal(postRoutePublisherExitCode({status,verified:true,insertAttempted:insert,commitAcknowledged:ack,providerCalls:0}),0,status);
 for(const result of [
  {status:"POST_ROUTE_PUBLISH_HOLD",verified:false},
  {status:"POST_ROUTE_PUBLISH_READBACK_UNKNOWN_NO_REPLAY",verified:false},
  {status:"POST_ROUTE_COMMITTED_VERIFIED",verified:false},
  {status:"POST_ROUTE_COMMITTED_VERIFIED",verified:true,insertAttempted:true,commitAcknowledged:true,providerCalls:1},
  {status:"POST_ROUTE_ALREADY_VERIFIED",verified:true,insertAttempted:true,commitAcknowledged:false,providerCalls:0}
 ])assert.equal(postRoutePublisherExitCode(result),2);
});
test("S080 same GitHub job separately isolates the reviewed publisher and paid one-get child; no cron, private reviewer or replay",()=>{
 const wf=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 if(!wf.includes("name: UV022 clean-branch scoped operations (STOP DEFAULT)"))return;
 const job=wf.split("\n  protected-branch-detached-post-acquire:")[1]?.split("\n  protected-branch-signed-post-settlement:")[0];
 assert(job);
 const pubMarker="      - name: Publish independently reviewed signed route under current GitHub run ID, no GET";
 const getMarker="      - name: Exact independently signed route with one-use POST reservation, or HOLD";
 assert(job.includes(pubMarker)&&job.includes(getMarker));
 const pub=job.split(pubMarker)[1].split(getMarker)[0],get=job.split(getMarker)[1];
 assert.match(pub,/node scripts\/uv022-branch-post-route-publish-runtime\.mjs --once/);
 assert.match(get,/node scripts\/uv022-branch-post-acquire-runtime\.mjs --once/);
 assert.match(pub,/secrets\.P6_PRIVATE_PUBLISHER_DATABASE_URL/);
 assert.match(pub,/secrets\.UV022_POST_REVIEWED_ROUTE_SHA256/);
 assert.match(get,/secrets\.UV022_POST_REVIEWED_ROUTE_SHA256/);
 assert.doesNotMatch(pub,/secrets\.AERODATABOX_API_KEY|secrets\.V39_P5_SOURCE_DATABASE_URL|secrets\.P5_V39_OTHER_REST_RESERVE_DATABASE_URL|secrets\.P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64/);
 assert.doesNotMatch(get,/secrets\.P6_PRIVATE_PUBLISHER_DATABASE_URL|secrets\.P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64|secrets\.UV022_POST_ACQUIRE_REFERENCES_BASE64/);
 assert.match(get,/secrets\.AERODATABOX_API_KEY/);
 assert.doesNotMatch(job,/\bnpx prisma\b|\bCREATE ROLE\b|\bschedule:\b|\bcron:\b/);
});

test("auto POST preflight future/due/closed; only valid custody can recover after cutoff",()=>{
 const e=attach(fixture()),closed="2026-12-22T15:36:00.000Z";
 assert.equal(inspectCurrentRunSignedPostLifecycle(e,sha,trust,"2026-12-22T15:25:00.000Z").due,false);
 assert.equal(inspectCurrentRunSignedPostLifecycle(e,sha,trust,clock).due,true);
 assert.equal(inspectCurrentRunSignedPostLifecycle(e,sha,trust,closed).status,"REVIEWED_POST_WINDOW_CLOSED_NO_REPLAY");
 assert.throws(()=>readCurrentRunSignedPostReview(e,sha,trust,closed));
 assert.equal(readCurrentRunSignedPostRecoveryReference(e,sha,trust,closed).githubRunId,e.GITHUB_RUN_ID);
 assert.throws(()=>readCurrentRunSignedPostRecoveryReference(e,sha,trust,"2026-12-22T15:25:00.000Z"));
 assert.throws(()=>inspectCurrentRunSignedPostLifecycle({...e,UV022_POST_REVIEWED_ROUTE_SHA256:h("0")},sha,trust,clock));
 assert.throws(()=>readCurrentRunSignedPostRecoveryReference(e,sha,trust,"2026-12-22T15:46:00.000Z"));
});

test("S141 bounded reviewed route inventory authenticates each entry, counts terminal and expired peers, never spends",async()=>{
 const {inspectReviewedPostRouteInventory}=await import("../scripts/uv022-branch-post-current-run-review.mjs");
 const first=fixture(),second=fixture();
 // Two distinct physical routes must have independently signed geometry.
 // This fixture intentionally keeps equal geometry to exercise duplicate refusal.
 const catalog=entries=>attach({schema:"v39.uv022.detached-post-route-inventory.v1",entries});
 const duplicates=inspectReviewedPostRouteInventory(catalog([first,second]),sha,trust,clock);
 assert.equal(duplicates.unverified,2);assert.equal(duplicates.due,0);assert.equal(duplicates.paidGo,false);
 const e=catalog([first]);
 const r=inspectReviewedPostRouteInventory(e,sha,trust,clock);
 const peer=fixture({airportIcao:"KSEA",hardLatest:"2026-12-22T15:34:00.000Z"});
 const both=catalog([first,peer]),two=inspectReviewedPostRouteInventory(both,sha,trust,clock);
 assert.equal(two.due,2);assert.equal(two.privateDue[0].index,1);
 const remaining=inspectReviewedPostRouteInventory(both,sha,trust,clock,[peer.route.requestSha256]);
 assert.equal(remaining.terminal,1);assert.equal(remaining.privateDue[0].index,0);
 assert.equal(r.due,1);assert.equal(r.privateDue.length,1);assert.equal(r.paidGo,false);assert.equal(r.providerCalls,0);
 assert.equal(Object.keys(r).includes("privateDue"),false);
 assert.equal(inspectReviewedPostRouteInventory(e,sha,trust,clock,[first.route.requestSha256]).terminal,1);
 assert.equal(inspectReviewedPostRouteInventory(e,sha,trust,"2026-12-22T15:25:00.000Z").future,1);
 assert.equal(inspectReviewedPostRouteInventory(e,sha,trust,"2026-12-22T15:36:00.000Z").recoverable,1);
 assert.equal(inspectReviewedPostRouteInventory(e,sha,trust,"2026-12-22T15:46:00.000Z").expired,1);
 const bad=structuredClone(first);bad.wire.signatureBase64=Buffer.alloc(64,1).toString("base64");
 assert.equal(inspectReviewedPostRouteInventory(catalog([bad]),sha,trust,clock).unverified,1);
 assert.equal(inspectReviewedPostRouteInventory(catalog([bad]),sha,trust,"2026-12-22T15:46:00.000Z").unverified,1);
 assert.throws(()=>inspectReviewedPostRouteInventory({...e,UV022_POST_REVIEWED_ROUTE_SHA256:h("0")},sha,trust,clock),/INVENTORY_DIGEST/);
});

test("S151 recovery inventory reads original-run custody in deadline order and never exposes private locators",async()=>{
 const {discoverReviewedPostRecoveryReferences}=await import("../scripts/uv022-branch-post-current-run-review.mjs");
 const first=fixture(),peer=fixture({airportIcao:"KSEA",hardLatest:"2026-12-22T15:34:00.000Z"});
 const env=attach({schema:"v39.uv022.detached-post-route-inventory.v1",entries:[first,peer]});
 const calls=[],signal=new AbortController().signal;
 const census=async({input})=>{
  calls.push(input.route.requestSha256);
  const z={status:input.route.requestSha256===peer.route.requestSha256?"POST_CENSUS_RESERVED_NO_REPLAY":"POST_CENSUS_NO_REVIEWED_LEDGER_ROW",providerCalls:0,databaseWrites:0,paidGo:false};
  Object.defineProperty(z,"privateOriginalRunId",{value:"50983200001",enumerable:false});return z;
 };
 const args={env,code:sha,trust,observedAtUtc:clock,readCensus:census,assertCommissioned:async()=>true,signal};
 const result=await discoverReviewedPostRecoveryReferences(args);
 assert.equal(result.reserved,1);assert.equal(result.notReserved,1);assert.equal(result.unverified,0);
 assert.deepEqual(calls,[peer.route.requestSha256,first.route.requestSha256]);
 assert.equal(result.privateReferences[0].githubRunId,"50983200001");
 assert.equal(result.privateReferences[0].requestSha256,peer.route.requestSha256);
 assert.equal(Object.keys(result).includes("privateReferences"),false);
 assert.equal(JSON.stringify(result).includes("50983200001"),false);
 const closed=await discoverReviewedPostRecoveryReferences({...args,observedAtUtc:"2026-12-22T15:36:00.000Z"});
 assert.equal(closed.missingClosed,1);
 const broken=await discoverReviewedPostRecoveryReferences({...args,readCensus:async()=>{throw Error("restricted SQL outage")}});
 assert.equal(broken.unverified,2);assert.equal(broken.privateReferences.length,0);
 await assert.rejects(()=>discoverReviewedPostRecoveryReferences({...args,assertCommissioned:async()=>false}),/RECOVERY_CENSUS_HELD/);
 const forged=await discoverReviewedPostRecoveryReferences({...args,readCensus:async()=>({status:"POST_CENSUS_RESERVED_NO_REPLAY",privateOriginalRunId:"50983200001",providerCalls:0,databaseWrites:0,paidGo:false})});
 assert.equal(forged.unverified,2);
});

test("S159 invalid/duplicate members hold exactly their identities without suppressing authentic peers",async()=>{
 const {inspectReviewedPostRouteInventory,discoverReviewedPostRecoveryReferences}=await import("../scripts/uv022-branch-post-current-run-review.mjs");
 const one=fixture(),peer=fixture({airportIcao:"KSEA"}),bad={route:{requestSha256:one.route.requestSha256}};
 const env=attach({schema:"v39.uv022.detached-post-route-inventory.v1",entries:[one,null,bad,peer]});
 const v=inspectReviewedPostRouteInventory(env,sha,trust,clock);
 assert.equal(v.selected,4);assert.equal(v.unverified,3);assert.equal(v.due,1);assert.equal(v.privateDue[0].reference.requestSha256,peer.route.requestSha256);
 const seen=[],signal=new AbortController().signal;
 const census=await discoverReviewedPostRecoveryReferences({env,code:sha,trust,observedAtUtc:clock,signal,assertCommissioned:async()=>true,readCensus:async({input})=>{
  seen.push(input.route.requestSha256);const x={status:"POST_CENSUS_RESERVED_NO_REPLAY",providerCalls:0,databaseWrites:0,paidGo:false};
  Object.defineProperty(x,"privateOriginalRunId",{value:"50983200001",enumerable:false});return x;
 }});
 assert.deepEqual(seen,[peer.route.requestSha256]);assert.equal(census.unverified,3);assert.equal(census.reserved,1);assert.equal(census.privateReferences.length,1);
 assert.throws(()=>inspectReviewedPostRouteInventory({...env,UV022_POST_REVIEWED_ROUTE_SHA256:h("0")},sha,trust,clock),/INVENTORY_DIGEST/);
});

test("S160 due candidate selection skips authentic bound and uncertain ledger identities; no paid GO",async()=>{
 const {selectUnboundReviewedPostCandidate}=await import("../scripts/uv022-branch-post-current-run-review.mjs");
 const a=fixture({airportIcao:"KSEA",hardLatest:"2026-12-22T15:33:00.000Z"}),b=fixture({airportIcao:"KDEN",hardLatest:"2026-12-22T15:34:00.000Z"}),c=fixture();
 const env=attach({schema:"v39.uv022.detached-post-route-inventory.v1",entries:[c,b,a]});
 const seen=[],signal=new AbortController().signal;
 const bound={status:"POST_CENSUS_REVIEW_BOUND_UNRESERVED_NO_REPLAY",providerCalls:0,databaseWrites:0,paidGo:false};
 Object.defineProperty(bound,"privateOriginalRunId",{value:"50983200001",enumerable:false});
 const args={env,code:sha,trust,observedAtUtc:clock,signal,assertCommissioned:async()=>true,readCensus:async({input})=>{
  const q=input.route.requestSha256;seen.push(q);if(q===a.route.requestSha256)return bound;if(q===b.route.requestSha256)throw Error("unknown");return {status:"POST_CENSUS_NO_REVIEWED_LEDGER_ROW",providerCalls:0,databaseWrites:0,paidGo:false};
 }};
 const z=await selectUnboundReviewedPostCandidate(args);assert.deepEqual(seen,[a.route.requestSha256,b.route.requestSha256,c.route.requestSha256]);assert.equal(z.bound,1);assert.equal(z.unknown,1);assert.equal(z.selected,1);assert.equal(z.privateCandidate.reference.requestSha256,c.route.requestSha256);assert.equal(z.paidGo,false);assert.equal(JSON.stringify(z).includes(c.route.requestSha256),false);
 const none=await selectUnboundReviewedPostCandidate({...args,readCensus:async()=>bound});assert.equal(none.selected,0);assert.equal(none.bound,3);
 await assert.rejects(selectUnboundReviewedPostCandidate({...args,assertCommissioned:async()=>false}),/ACQUIRE_CENSUS_HELD/);
});

import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {writePostSelection,readSelectedPostReview} from "../scripts/uv022-post-selection-handoff.mjs";
test("S164 auto handoff binds original inventory, actual run and exact due member; cannot reselect",async()=>{
 const {inspectReviewedPostRouteInventory,selectUnboundReviewedPostCandidate}=await import("../scripts/uv022-branch-post-current-run-review.mjs");
 const a=fixture({airportIcao:"KSEA",hardLatest:"2026-12-22T15:33:00.000Z"}),b=fixture();
 const dir=mkdtempSync(join(tmpdir(),"uv022-post-selection-"));
 try{
  const e={...attach({schema:"v39.uv022.detached-post-route-inventory.v1",entries:[a,b]}),RUNNER_TEMP:dir,UV022_POST_SAME_RUN_LIFECYCLE:"1"};
  const out=await selectUnboundReviewedPostCandidate({env:e,code:sha,trust,observedAtUtc:clock,signal:new AbortController().signal,assertCommissioned:async()=>true,acceptCandidate:x=>x.index===1,readCensus:async()=>({status:"POST_CENSUS_NO_REVIEWED_LEDGER_ROW",providerCalls:0,databaseWrites:0,paidGo:false})});
  assert.equal(out.selected,1);assert.equal(out.unknown,1);
  writePostSelection(e,sha,out.privateCandidate);
  assert.equal(readSelectedPostReview(e,sha,trust,clock).reference.requestSha256,b.route.requestSha256);
  assert.throws(()=>writePostSelection(e,sha,out.privateCandidate));
  assert.throws(()=>readSelectedPostReview({...e,UV022_POST_REVIEWED_ROUTE_SHA256:h("0")},sha,trust,clock),/HANDOFF/);
  assert.throws(()=>readSelectedPostReview(e,sha,trust,"2026-12-22T15:36:00.000Z"),/NO_LONGER_DUE/);
  assert.throws(()=>readSelectedPostReview({...e,GITHUB_RUN_ID:"50983200001"},sha,trust,clock));
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test("G10 approved draft issuer reuses pinned independent key and existing consumer wire",()=>{
 const keyPair=generateKeyPairSync("ed25519"),item=fixture({keyPair});
 delete item.wire.signatureBase64;
 const raw=Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-route-draft-inventory.v1",entries:[item]}));
 const postReviewerTrust={independentPostReviewerPinsApproved:true,postReviewerFingerprintSha256:item.routeTrust.pins.expectedReviewerFingerprintSha256,postReviewerPublicKeyPem:item.routeTrust.reviewerPublicKeyPem};
 const args={draftBytes:raw,expectedDraftSha256:digest(raw),sourceTrust:{...trust,independentStudyTrustPinsApproved:true,reviewedCodeSha:sha},postReviewerTrust,postReviewerKey:keyPair.privateKey,reviewedCodeSha:sha,githubRunId:host().GITHUB_RUN_ID,observedAtUtc:"2026-12-22T15:25:00.000Z"};
 const out=issueApprovedDetachedPostInventory(args);
 assert.equal(out.issued,1);assert.equal(out.paidGo,false);assert.equal(out.commissioned,false);
 assert.equal(Object.getOwnPropertyDescriptor(out,"privateInventoryBytes").enumerable,false);
 assert.equal(digest(out.privateInventoryBytes),out.inventorySha256);
 const signed=JSON.parse(out.privateInventoryBytes.toString()).entries[0];
 assert.deepEqual(signed.route,item.route);assert.deepEqual(signed.wire.review,item.wire.review);
 assert.equal(readCurrentRunSignedPostReview(attach(signed),sha,trust,clock).reference.requestSha256,item.route.requestSha256);
 assert.ok(!out.privateInventoryBytes.toString().includes(host().GITHUB_RUN_ID));
 for(const bad of [{expectedDraftSha256:h("f")},{postReviewerKey:generateKeyPairSync("ed25519").privateKey},{observedAtUtc:clock},{reviewedCodeSha:"b".repeat(40)},{postReviewerTrust:{...postReviewerTrust,independentPostReviewerPinsApproved:false}},{sourceTrust:{...args.sourceTrust,dayReviewerFingerprintSha256:postReviewerTrust.postReviewerFingerprintSha256}}])
  assert.throws(()=>issueApprovedDetachedPostInventory({...args,...bad}));
 const duplicate=Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-route-draft-inventory.v1",entries:[item,item]}));
 assert.throws(()=>issueApprovedDetachedPostInventory({...args,draftBytes:duplicate,expectedDraftSha256:digest(duplicate)}),/DUPLICATE/);
});

test("G10 prospective supply custody is run-independent and preserves exact approved bytes",async()=>{
 const {compileDetachedPostSupply}=await import("../server/collection/signed-day.mjs");
 const {protectedPostSupplyHost}=await import("../scripts/uv022-post-supply-protected-runtime.mjs");
 const day=generateKeyPairSync("ed25519").publicKey,query=generateKeyPairSync("ed25519").publicKey;
 const t={...trust,independentStudyTrustPinsApproved:true,reviewedCodeSha:sha,calendarSha256:h("5"),releaseSha256:h("6"),dayReviewerPublicKeyPem:day.export({format:"pem",type:"spki"}),dayReviewerFingerprintSha256:digest(day.export({format:"der",type:"spki"})),queryReviewerFingerprintSha256:digest(query.export({format:"der",type:"spki"})),expectedPublisherSessionLogin:"phase6_private_publisher_login_reviewed11"};
 const keyPair=generateKeyPairSync("ed25519"),item=fixture({keyPair});
 delete item.wire.signatureBase64;
 const draftBytes=Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-route-draft-inventory.v1",entries:[item]}));
 const postReviewerTrust={independentPostReviewerPinsApproved:true,postReviewerFingerprintSha256:item.routeTrust.pins.expectedReviewerFingerprintSha256,postReviewerPublicKeyPem:item.routeTrust.reviewerPublicKeyPem};
 const cfg={draftBytes,expectedDraftSha256:digest(draftBytes),trust:t,postReviewerTrust,githubRunId:host().GITHUB_RUN_ID};
 const issued=issueApprovedDetachedPostInventory({...cfg,sourceTrust:t,postReviewerKey:keyPair.privateKey,reviewedCodeSha:sha,observedAtUtc:"2026-12-22T15:25:00.000Z"});
 const signed=JSON.parse(issued.privateInventoryBytes.toString()).entries[0];
 const first=compileDetachedPostSupply(cfg),later=compileDetachedPostSupply({...cfg,githubRunId:"50983296672"});
 const ref=first.entries[0],kind="DETACHED_POST_PROSPECTIVE_SUPPLY";
 assert.equal(first.logicalPath(t,kind,ref),later.logicalPath(t,kind,ref));
 assert.equal(later.authenticate(kind,ref,signed,Date.parse(clock)).checked.withinSignedDispatchWindow,true);
 assert.throws(()=>compileDetachedPostSupply({...cfg,prospectiveOnly:true}).authenticate(kind,ref,signed,Date.parse(clock)),/CLOCK/);
 assert.throws(()=>later.authenticate(kind,ref,{...signed,routeTrust:{...signed.routeTrust,limits:{...signed.routeTrust.limits,maxRows:101}}},Date.parse(clock)),/APPROVED_BYTES/);
 assert.throws(()=>compileDetachedPostSupply({...cfg,expectedDraftSha256:h("f")}),/DRAFT/);
 assert.throws(()=>later.authenticate(kind,ref,signed,Date.parse("2026-12-22T16:00:00.000Z")));
 const e={...host(),GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-private-transport-two-login-readonly-manual.yml@refs/heads/phase6b/uv022-clean-restart",GITHUB_JOB:"protected-branch-post-supply",UV022_POST_SUPPLY_CONFIRM:"UV022_VERIFY_POST_REVIEWER_NO_PROVIDER",V39_PHASE6_PROCESS_ARMED:"0",P6_PRIVATE_POST_REVIEWER_KEY_BASE64:"test-only"};
 assert.equal(protectedPostSupplyHost(e,sha,"--audit"),true);
 assert.equal(protectedPostSupplyHost({...e,AERODATABOX_API_KEY:"forbidden"},sha,"--audit"),false);
 assert.equal(protectedPostSupplyHost({...e,P6_PRIVATE_PUBLISHER_DATABASE_URL:"forbidden"},sha,"--audit"),false);
 assert.equal(protectedPostSupplyHost(e,sha,"--issue"),false);
});

test("G10 durable supply consumption authenticates each returned member and preserves held slots",async()=>{
 const {resolveReviewedPostInventory}=await import("../scripts/uv022-post-supply-consumer.mjs");
 const {inspectReviewedPostRouteInventory}=await import("../scripts/uv022-branch-post-current-run-review.mjs");
 const day=generateKeyPairSync("ed25519").publicKey,query=generateKeyPairSync("ed25519").publicKey,keyPair=generateKeyPairSync("ed25519");
 const t={...trust,independentStudyTrustPinsApproved:true,reviewedCodeSha:sha,calendarSha256:h("5"),releaseSha256:h("6"),dayReviewerPublicKeyPem:day.export({format:"pem",type:"spki"}),dayReviewerFingerprintSha256:digest(day.export({format:"der",type:"spki"})),queryReviewerFingerprintSha256:digest(query.export({format:"der",type:"spki"}))};
 const a=fixture({keyPair,airportIcao:"KSEA"}),b=fixture({keyPair});
 delete a.wire.signatureBase64;delete b.wire.signatureBase64;
 const draft={schema:"v39.uv022.detached-post-route-draft-inventory.v1",entries:[a,b]},raw=Buffer.from(JSON.stringify(draft)),z={independentPostReviewerPinsApproved:true,postReviewerFingerprintSha256:a.routeTrust.pins.expectedReviewerFingerprintSha256,postReviewerPublicKeyPem:a.routeTrust.reviewerPublicKeyPem};
 const issued=issueApprovedDetachedPostInventory({draftBytes:raw,expectedDraftSha256:digest(raw),sourceTrust:t,postReviewerTrust:z,postReviewerKey:keyPair.privateKey,reviewedCodeSha:sha,githubRunId:host().GITHUB_RUN_ID,observedAtUtc:"2026-12-22T15:25:00.000Z"});
 const [sa,sb]=JSON.parse(issued.privateInventoryBytes.toString()).entries;
 const e={...attach(draft),P6_PRIVATE_POST_REVIEWER_TRUST_BASE64:Buffer.from(JSON.stringify(z)).toString("base64")};
 const readSupply=members=>()=>async()=>{
  const receipt={status:members.length===2?"POST_SUPPLY_READBACK_VERIFIED_NO_GO":"POST_SUPPLY_READBACK_PARTIAL_HOLD",selected:2,verified:members.length,unverified:2-members.length,providerCalls:0,databaseWrites:0,paidGo:false};
  return Object.freeze(Object.defineProperty(receipt,"privateInventoryBytes",{value:Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-route-inventory.v1",entries:members})),enumerable:false}));
 };
 const args={env:e,code:sha,trust:t,signal:new AbortController().signal,assertCommissioned:async()=>true,observedAtUtc:clock};
 const resolved=await resolveReviewedPostInventory({...args,readSupply:readSupply([sb])});
 const summary=inspectReviewedPostRouteInventory(resolved,sha,t,clock);
 assert.equal(summary.selected,2);assert.equal(summary.unverified,1);assert.equal(summary.due,1);assert.equal(summary.privateDue[0].index,1);
 const full=await resolveReviewedPostInventory({...args,readSupply:readSupply([sb,sa])});
 assert.equal(inspectReviewedPostRouteInventory(full,sha,t,clock).due,2);
 const held=await resolveReviewedPostInventory({...args,readSupply:readSupply([])});
 assert.equal(inspectReviewedPostRouteInventory(held,sha,t,clock).unverified,2);
 await assert.rejects(resolveReviewedPostInventory({...args,readSupply:readSupply([sa,sa])}),/IDENTITY/);
 await assert.rejects(resolveReviewedPostInventory({...args,readSupply:readSupply([{...sb,routeTrust:{...sb.routeTrust,limits:{...sb.routeTrust.limits,maxRows:101}}}])}),/APPROVED_BYTES/);
 await assert.rejects(resolveReviewedPostInventory({...args,assertCommissioned:async()=>false,readSupply:readSupply([sa,sb])}),/ROLE_HOLD/);
 await assert.rejects(resolveReviewedPostInventory({...args,env:{...e,UV022_POST_REVIEWED_ROUTE_SHA256:h("0")},readSupply:readSupply([sa,sb])}),/PIN/);
 const legacy=attach({schema:"v39.uv022.detached-post-route-inventory.v1",entries:[sa,sb]});
 assert.equal(await resolveReviewedPostInventory({...args,env:legacy}),legacy);
});

test("G10 recurring issuer never signs elapsed drafts",()=>{
 const keyPair=generateKeyPairSync("ed25519"),a=fixture({keyPair,airportIcao:"KSEA"}),b=fixture({keyPair});
 delete a.wire.signatureBase64;delete b.wire.signatureBase64;
 const raw=Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-route-draft-inventory.v1",entries:[a,b]}));
 const z={independentPostReviewerPinsApproved:true,postReviewerFingerprintSha256:a.routeTrust.pins.expectedReviewerFingerprintSha256,postReviewerPublicKeyPem:a.routeTrust.reviewerPublicKeyPem};
 const args={draftBytes:raw,expectedDraftSha256:digest(raw),sourceTrust:{...trust,independentStudyTrustPinsApproved:true,reviewedCodeSha:sha},postReviewerTrust:z,postReviewerKey:keyPair.privateKey,reviewedCodeSha:sha,githubRunId:host().GITHUB_RUN_ID};
 const all=issueApprovedDetachedPostInventory({...args,observedAtUtc:"2026-12-22T15:25:00.000Z",skipElapsed:true});
 assert.equal(all.issued,2);assert.equal(all.elapsed,0);
 const elapsed=issueApprovedDetachedPostInventory({...args,observedAtUtc:clock,skipElapsed:true});
 assert.equal(elapsed.issued,0);assert.equal(elapsed.elapsed,2);assert.equal(elapsed.status,"NO_NEW_PROSPECTIVE_DRAFTS_NO_GO");assert.equal(elapsed.paidGo,false);
 assert.throws(()=>issueApprovedDetachedPostInventory({...args,observedAtUtc:clock}),/PROSPECTIVE_ONLY/);
});
test("G10 registered automatic POST wake includes independent protected producer, not a new clock",()=>{
 const y=readFileSync(".github/workflows/phase6-private-transport-two-login-readonly-manual.yml","utf8");
 if(!y.includes("name: UV022 branch-only manual execution (STOP DEFAULT)"))return;
 const job=y.split("\n  protected-branch-post-supply:")[1].split("\n  protected-signed-index-inventory-readonly:")[0];
 assert.match(job,/inputs\.confirm == 'UV022_RUN_SIGNED_POST_LIFECYCLE_AUTO'/);
 assert.match(job,/cancel-in-progress: false/);
 const issue=job.split("Issue approved prospective drafts")[1].split("Publish independently signed supply")[0];
 const publish=job.split("Publish independently signed supply")[1];
 assert.doesNotMatch(issue,/P6_PRIVATE_PUBLISHER_DATABASE_URL|AERODATABOX_API_KEY/);
 assert.doesNotMatch(publish,/P6_PRIVATE_POST_REVIEWER_KEY_BASE64|AERODATABOX_API_KEY/);
 assert.doesNotMatch(job,/^\s*needs:/m);
});
