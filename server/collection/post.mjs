// Detached conditional schedule-revision settlement, not physical gate-out.
// Actual authorization, raw parsing and rights/clock fences belong to the
// independent restricted database/transport adapters. No extra paid request.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function exactOutcome(x){
 return x!==null&&typeof x==="object"&&Object.keys(x).sort().join("|")==="packetId|state|targetKind|valueMinutes"&&uuid.test(x.packetId??"")&&x.targetKind==="conditional_schedule_revision"&&x.state==="observed"&&typeof x.valueMinutes==="number"&&Number.isFinite(x.valueMinutes);
}
export async function settleConditionalPostOnce(ref,port){
 if(typeof ref?.studyId!=="string"||!ref.studyId||typeof ref?.opportunityId!=="string"||!ref.opportunityId||!uuid.test(ref?.packetId??""))return {status:"HOLD_POST_SCOPE",verified:false};
 let expected;
 try{expected=await port.readReviewedPost(ref)}catch{return {status:"POST_REVIEW_UNAVAILABLE",verified:false}}
 if(expected==null)return {status:"NO_POST_REVIEW",verified:false};
 if(!exactOutcome(expected)||expected.packetId!==ref.packetId)return {status:"HOLD_POST_SCOPE",verified:false};
 let ack;
 try{ack=await port.commitReviewedPostOnce(ref)}catch{return {status:"POST_COMMIT_UNKNOWN_NO_REPLAY",verified:false}}
 if(["NO_POST_REVIEW","HOLD_POST_SCOPE","HOLD_NO_REPLAY"].includes(ack?.status))return {status:ack.status,verified:false};
 // A durable exact pending outcome may survive a lost commit acknowledgement.
 // The database returns this status without issuing a second write. A new
 // process can independently verify it while its reviewed custody is live.
 if(!["COMMITTED","COMMITTED_PENDING_READBACK"].includes(ack?.status))return {status:"POST_COMMIT_UNKNOWN_NO_REPLAY",verified:false};
 let read;
 try{read=await port.readIndependentPost(ref)}catch{return {status:"POST_READBACK_UNVERIFIED_NO_REPLAY",verified:false}}
 if(!exactOutcome(read)||Object.keys(expected).some(k=>expected[k]!==read[k]))return {status:"POST_READBACK_UNVERIFIED_NO_REPLAY",verified:false};
 return {status:"CONDITIONAL_OUTCOME_VERIFIED",verified:true,packetId:read.packetId,valueMinutes:read.valueMinutes,physicalGateOutVerified:false};
}
