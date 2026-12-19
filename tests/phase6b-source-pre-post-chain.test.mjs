// End-to-end Phase 6B collector port contract, using only synthetic local
// receipts. This does not authorize a provider call, an original study date,
// a physical gate-out label, or a long-term Packet B research release.
import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {collectOriginalOnce} from "../server/collection/source.mjs";
import {FEATURE_NAMES,loadFeaturePolicy,buildPrePacket,preserveReviewedPreOnce} from "../server/collection/pre.mjs";
import {settleConditionalPostOnce} from "../server/collection/post.mjs";
const sha=x=>createHash("sha256").update(x).digest("hex");
const packetId="12345678-1234-4234-9234-123456789abc";
const body=Buffer.from("synthetic bound source fixture");
const claim={opportunityId:"approved-source-q",attemptId:"approved-source-a",status:"RESERVED_COMMITTED"};
const bound={originalId:"source-original",originalSha256:sha(body),memberCount:1,eligibleCount:1,enqueuedCount:1};
const scope={manifestSha256:sha("manifest"),horizon:"T-6h",split:"train",cohortBucket:1,asOfMs:1000,qualityMask:0};
const fieldRules=Object.fromEntries(FEATURE_NAMES.map(n=>[n,{mode:"not_released"}]));
fieldRules.origin_metar_wind_kt={mode:"integer",min:0,max:100};
const dict=Buffer.from(JSON.stringify({manifestSha256:scope.manifestSha256,
 dictionarySha256:sha("dictionary"),termsSha256:sha("terms"),
 derivedReviewSha256:sha("external rights review fixture"),fieldRules}));
const packet=buildPrePacket(scope,{origin_metar_wind_kt:{state:"observed",value:12,availableMs:999}},loadFeaturePolicy(dict,sha(dict))).packet;
const preRef={studyId:"synthetic",opportunityId:claim.opportunityId,memberKey:"leg:synthetic-t6",packetId};
const postRef={studyId:"synthetic",opportunityId:"authorized-conditional-post",packetId};
const conditional={packetId,targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:1};
function ports(httpStatus=200){
 const calls={get:0,sourceWrite:0,sourceRead:0,preWrite:0,preRead:0,postWrite:0,postRead:0};
 const source={
  reserveOriginalOnce:async()=>claim,
  requestOriginalOnce:async()=>{calls.get++;return {...claim,httpStatus,
   ...(httpStatus===200?{body}:{} )}},
  recordOutcomeOnce:async(c,x)=>({...c,status:"COMMITTED",...x}),
  bindOriginalAndEnqueueOnce:async()=>{calls.sourceWrite++;return {...claim,...bound,status:"COMMITTED"}},
  readIndependentOriginalAndEnrollment:async()=>{calls.sourceRead++;return {...claim,...bound,status:"VERIFIED_COMMIT"}}
 };
 const pre={readReviewedPre:async()=>packet,
  commitReviewedPreOnce:async()=>{calls.preWrite++;return {status:"COMMITTED",packetId}},
  readIndependentPre:async()=>{calls.preRead++;return {status:"VERIFIED_COMMIT",packetId,packet}}};
 const post={readReviewedPost:async()=>conditional,
  commitReviewedPostOnce:async()=>{calls.postWrite++;return {status:"COMMITTED"}},
  readIndependentPost:async()=>{calls.postRead++;return conditional}};
 return {calls,source,pre,post};
}
async function runSyntheticChain(p){
 const source=await collectOriginalOnce(claim.opportunityId,p.source);
 if(source.originalVerified!==true)return {source,pre:null,post:null};
 const pre=await preserveReviewedPreOnce(preRef,p.pre);
 if(pre.verified!==true)return {source,pre,post:null};
 const post=await settleConditionalPostOnce(postRef,p.post);
 return {source,pre,post};
}
test("F026/F042: independent bound SOURCE to T6 PRE Packet B and conditional POST is one-use and never a physical label",async()=>{
 const p=ports();const {source,pre,post}=await runSyntheticChain(p);
 assert.equal(source.status,"ORIGINAL_BOUND_PRE_WORK_REGISTERED");
 assert.equal(pre.status,"PRE_FRAGMENT_VERIFIED");
 assert.equal(pre.labelQualified,false);
 assert.equal(post.status,"CONDITIONAL_OUTCOME_VERIFIED");
 assert.equal(post.physicalGateOutVerified,false);
 assert.equal(packet.horizon,"T-6h");
 assert.equal(Object.keys(packet.fieldDispositions).length,16);
 assert.equal(packet.featureValues.origin_metar_wind_kt,12);
 assert.deepEqual(p.calls,{get:1,sourceWrite:1,sourceRead:1,preWrite:1,preRead:1,postWrite:1,postRead:1});
});
test("F017/F026/F042: a genuine HTTP 204 never fabricates a PRE fragment, derived label or POST settlement",async()=>{
 const p=ports(204),{source,pre,post}=await runSyntheticChain(p);
 assert.equal(source.status,"PROVIDER_NO_CONTENT");
 assert.equal(source.originalVerified,false);
 assert.equal(pre,null);assert.equal(post,null);
 assert.deepEqual(p.calls,{get:1,sourceWrite:0,sourceRead:0,preWrite:0,preRead:0,postWrite:0,postRead:0});
});
test("F026/F048: an uncertain PRE write halts synthetic conditional chain with no POST mutation",async()=>{
 const p=ports();p.pre.commitReviewedPreOnce=async()=>{p.calls.preWrite++;throw Error("uncertain write")};
 // A lost ACK alone is not evidence of a missing PRE: explicitly simulate
 // unavailable independent custody. A verified exact readback legitimately
 // recovers the original write without replay and may continue.
 p.pre.readIndependentPre=async()=>{p.calls.preRead++;throw Error("independent custody unavailable")};
 const {source,pre,post}=await runSyntheticChain(p);
 assert.equal(source.originalVerified,true);
 assert.equal(pre.verified,false);
 assert.equal(pre.status,"PRE_COMMIT_UNKNOWN_NO_REPLAY");
 assert.equal(post,null);
 assert.equal(p.calls.preWrite,1);assert.equal(p.calls.postWrite,0);
});

test("F026/F048/W065: a committed PRE with lost ACK but independently verified exact packet continues without duplicate PRE write",async()=>{
 const p=ports();
 p.pre.commitReviewedPreOnce=async()=>{p.calls.preWrite++;throw Error("lost COMMIT acknowledgement")};
 const {source,pre,post}=await runSyntheticChain(p);
 assert.equal(source.originalVerified,true);
 assert.equal(pre.status,"PRE_FRAGMENT_VERIFIED");
 assert.equal(pre.commitAcknowledged,false);
 assert.equal(pre.recoveredAfterUnknownCommit,true);
 assert.equal(post.status,"CONDITIONAL_OUTCOME_VERIFIED");
 assert.equal(post.physicalGateOutVerified,false);
 assert.equal(p.calls.preWrite,1);assert.equal(p.calls.preRead,1);
 assert.equal(p.calls.postWrite,1);
});
