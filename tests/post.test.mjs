import {test} from "node:test";
import assert from "node:assert/strict";
import {settleConditionalPostOnce} from "../server/collection/post.mjs";
const ref={studyId:"fixture",opportunityId:"post",packetId:"12345678-1234-4234-9234-123456789abc"};
const original={packetId:"12345678-1234-4234-9234-123456789abc",targetKind:"conditional_schedule_revision",state:"observed",valueMinutes:-2.5};
function port(extra={}){return {readReviewedPost:async()=>original,commitReviewedPostOnce:async()=>({status:"COMMITTED"}),readIndependentPost:async()=>({...original}),...extra}}
test("F029/F042 S039 W075: conditional revision is distinct from physical gate-out and retains negative fractional minutes",async()=>{
 assert.deepEqual(await settleConditionalPostOnce(ref,port()),{status:"CONDITIONAL_OUTCOME_VERIFIED",verified:true,packetId:original.packetId,valueMinutes:-2.5,physicalGateOutVerified:false});
});
test("F042 S039: missing/censored/not_due, physical proxy or foreign shape cannot be settled as observed",async()=>{
 for(const outcome of [null,{...original,state:"missing",valueMinutes:0},{...original,targetKind:"physical_gate_out"},{...original,valueMinutes:null},{...original,raw:"bad"}]){
  let writes=0;const r=await settleConditionalPostOnce(ref,port({readReviewedPost:async()=>outcome,commitReviewedPostOnce:async()=>{writes++;return {status:"COMMITTED"}}}));assert.equal(r.verified,false);assert.equal(writes,0);
 }
});
test("F048 W075: missing or wrong independent readback never qualifies or retries",async()=>{
 for(const outcome of [null,{...original,valueMinutes:0},{...original,packetId:"22345678-1234-4234-9234-123456789abc"}]){
  let writes=0;const r=await settleConditionalPostOnce(ref,port({commitReviewedPostOnce:async()=>{writes++;return {status:"COMMITTED"}},readIndependentPost:async()=>outcome}));assert.equal(r.status,"POST_READBACK_UNVERIFIED_NO_REPLAY");assert.equal(writes,1);
 }
});
test("F042/F048: genuine holds and unknown commit never replay",async()=>{
 for(const status of ["NO_POST_REVIEW","HOLD_POST_SCOPE","HOLD_NO_REPLAY","UNKNOWN"]){let reads=0;const r=await settleConditionalPostOnce(ref,port({commitReviewedPostOnce:async()=>({status}),readIndependentPost:async()=>{reads++;return original}}));assert.equal(r.status,status==="UNKNOWN"?"POST_COMMIT_UNKNOWN_NO_REPLAY":status);assert.equal(reads,0)}
 let calls=0;const x=await settleConditionalPostOnce(ref,port({commitReviewedPostOnce:async()=>{calls++;throw Error("uncertain")}}));assert.equal(x.status,"POST_COMMIT_UNKNOWN_NO_REPLAY");assert.equal(calls,1);
});

test("F042 F048 W068 W075 H068 H075 S039: exact previously committed pending outcome can recover after lost ACK, not a second write",async()=>{
 let readbacks=0;const x=await settleConditionalPostOnce(ref,port({commitReviewedPostOnce:async()=>({status:"COMMITTED_PENDING_READBACK"}),readIndependentPost:async()=>{readbacks++;return {...original}}}));
 assert.equal(x.status,"CONDITIONAL_OUTCOME_VERIFIED");assert.equal(x.valueMinutes,-2.5);assert.equal(readbacks,1);
 const wrong=await settleConditionalPostOnce(ref,port({commitReviewedPostOnce:async()=>({status:"COMMITTED_PENDING_READBACK"}),readIndependentPost:async()=>({...original,valueMinutes:2.5})}));
 assert.equal(wrong.status,"POST_READBACK_UNVERIFIED_NO_REPLAY");assert.equal(wrong.verified,false);
});

test("F042 S006 S013 S039: shared POST selects exact packet and rejects mismatched scope before mutation",async()=>{
 let writes=0,reads=0;const guarded=port({readReviewedPost:async()=>{reads++;return original},commitReviewedPostOnce:async()=>{writes++;return {status:"COMMITTED"}}});
 assert.equal((await settleConditionalPostOnce({...ref,packetId:null},guarded)).status,"HOLD_POST_SCOPE");assert.equal(reads,0);
 assert.equal((await settleConditionalPostOnce({...ref,packetId:"22345678-1234-4234-9234-123456789abc"},guarded)).status,"HOLD_POST_SCOPE");assert.equal(writes,0);
});
