import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {collectionTick,runCollectionWorker,preservationTick,newPreScan,settlementTick,runPostWorker,runCollectorLanes,runLaneLoop,observeTickUntilStopped} from "../server/collection/worker.mjs";
import {verifiedPrimaryIdle} from "./primary-idle-fixture.mjs";
const signal=()=>new AbortController().signal;
function port(ids,states={}){
 const requested=[],reserved=[];
 return {requested,reserved,port:{
  readDueOriginals:async limit=>ids.slice(0,limit).map(opportunityId=>({opportunityId})),
  forOpportunity:async({opportunityId:id})=>({
   reserveOriginalOnce:async()=>{reserved.push(id);if(states[id]==="unknown")throw Error("uncertain");return {opportunityId:id,attemptId:id,status:states[id]??"RESERVED_COMMITTED"}},
   bindOriginalAndEnqueueOnce:async()=>{throw Error("unexpected original custody for non-200 response")},
   readIndependentOriginalAndEnrollment:async()=>{throw Error("unexpected readback for non-200 response")},
   requestOriginalOnce:async c=>{requested.push(id);return {...c,httpStatus:204}},
   recordOutcomeOnce:async(c,o)=>({...c,status:"COMMITTED",httpStatus:o.httpStatus,classification:o.classification})
  })
 }};
}
test("F003/F010/F034 S019: bounded due originals process valid peers even if another is refused",async()=>{
 const f=port(["expired","good","other"],{expired:"OUTSIDE_ORIGINAL_WINDOW"});
 const x=await collectionTick(f.port,{limit:3,parallelism:1,signal:signal()});
 assert.deepEqual(f.reserved,["expired","good","other"]);assert.deepEqual(f.requested,["good","other"]);
 assert.deepEqual(x,{status:"COLLECTION_TICK_COMPLETE",selected:3,processed:3,outcomes:{OUTSIDE_ORIGINAL_WINDOW:1,PROVIDER_NO_CONTENT:2},non200HttpStatusCounts:{204:2},http200Observed:0,unacknowledgedOutcomes:0});
});
test("F048 S019: unknown reservation halts only subsequent paid groups, no replay",async()=>{
 const f=port(["unknown","peer","later"],{unknown:"unknown"});
 const x=await collectionTick(f.port,{limit:3,parallelism:2,signal:signal()});
 assert.equal(x.status,"PAID_LANE_RESERVATION_UNKNOWN_NO_REPLAY");assert.deepEqual(f.reserved,["unknown","peer"]);assert.deepEqual(f.requested,["peer"]);
});
test("F003 S024: duplicate/oversized due selection refused before reservation, known empty and read-only failure distinct",async()=>{
 const f=port(["same","same"]);const x=await collectionTick(f.port,{limit:2,parallelism:1,signal:signal()});
 assert.equal(x.status,"DUE_SELECTION_INVALID_NO_REPLAY");assert.deepEqual(f.reserved,[]);
 // The same source contract rejects opportunity IDs longer than 256
 // BEFORE reservation. Previously the worker accepted this read-only
 // selector then mislabeled a pre-reservation exception as unknown custody.
 let attempted=0;
 const oversized={readDueOriginals:async()=>[{opportunityId:"x".repeat(257)}],reserveOriginalOnce:async()=>{attempted++;throw Error("must not reserve")}};
 const invalid=await collectionTick(oversized,{limit:1,parallelism:1,signal:signal()});
 assert.equal(invalid.status,"DUE_SELECTION_INVALID_NO_REPLAY");assert.equal(invalid.processed,0);assert.equal(attempted,0);
 assert.equal((await collectionTick({readDueOriginals:async()=>{throw Error("read")}}, {limit:1,parallelism:1,signal:signal()})).status,"DUE_SELECTION_UNAVAILABLE");
 assert.equal((await collectionTick(port([]).port,{limit:1,parallelism:1,signal:signal()})).status,"NO_DUE_WORK");
 await assert.rejects(collectionTick(f.port,{limit:1,parallelism:2,signal:signal()}),/INVALID_COLLECTION_CONFIG/);
});
test("F003/F015 S024/S040: one reusable automatic wake loop, optional report cannot veto future fresh selection",async()=>{
 const c=new AbortController();let reads=0,reports=0;
 const p={readDueOriginals:async()=>{reads++;return []}};
 const x=await runCollectionWorker({port:p,intervalMs:1,limit:2,parallelism:1,signal:c.signal,report:()=>{reports++;if(reports===2)c.abort();throw Error("optional")}});
 assert.equal(x.status,"LANE_STOPPED");assert.equal(reads,2);
});

const packet={labelState:"not_due",featureValues:{}};
const pid="12345678-1234-4234-9234-123456789abc";
const reviewRef=i=>({studyId:"test",opportunityId:"q"+i,memberKey:"m1",packetId:null});
test("UV020 F026 W064 W066 H064 H066 S006 S019: eight equal-deadline originals drain in two four-slot wakes",async()=>{
 const rows=Array.from({length:8},(_,i)=>reviewRef(i)),seen=new Set(),writes=[];
 const p={readDueReviewedPre:async limit=>rows.filter(x=>!seen.has(x.opportunityId)).slice(0,limit),
 readReviewedPre:async()=>packet,commitReviewedPreOnce:async ref=>{writes.push(ref.opportunityId);return {status:"COMMITTED",packetId:pid}},
 readIndependentPre:async(ref,id)=>{seen.add(ref.opportunityId);return {status:"VERIFIED_COMMIT",packetId:id,packet}}};
 const cfg={limit:4,parallelism:4,signal:signal()},scan=newPreScan();
 assert.equal((await preservationTick(p,cfg,scan)).verified,4);
 assert.equal((await preservationTick(p,cfg,scan)).verified,4);
 assert.equal((await preservationTick(p,cfg,scan)).status,"NO_DUE_WORK");
 assert.deepEqual(writes,rows.map(x=>x.opportunityId));
});
test("F026 F048 W065 H065 S019: uncertain write does not poison peers or replay, pending exact row reconciles",async()=>{
 const rows=[reviewRef(0),reviewRef(1),reviewRef(2)],seen=new Set(),writes=[];
 const p={readDueReviewedPre:async(limit,skip)=>rows.filter(x=>!seen.has(x.opportunityId)&&!skip.some(y=>y.opportunityId===x.opportunityId&&y.memberKey===x.memberKey)).slice(0,limit),
 readReviewedPre:async()=>packet,commitReviewedPreOnce:async ref=>{writes.push(ref.opportunityId);if(ref.opportunityId==="q0")throw Error("unknown ACK");return {status:"COMMITTED",packetId:pid}},
 readIndependentPre:async(ref,id)=>{seen.add(ref.opportunityId);return {status:"VERIFIED_COMMIT",packetId:id,packet}}};
 const cfg={limit:1,parallelism:1,signal:signal()},scan=newPreScan();
 assert.equal((await preservationTick(p,cfg,scan)).outcomes.PRE_COMMIT_UNKNOWN_NO_REPLAY,1);
 assert.equal((await preservationTick(p,cfg,scan)).verified,1);
 assert.equal((await preservationTick(p,cfg,scan)).verified,1);
 assert.equal((await preservationTick(p,cfg,scan)).status,"PRE_DEFERRED_RECONCILIATION");
 assert.equal((await preservationTick(p,cfg,scan)).outcomes.PRE_COMMIT_UNKNOWN_NO_REPLAY,1);
 assert.deepEqual(writes,["q0","q1","q2"]);
 rows[0].packetId=pid;
 assert.equal((await preservationTick(p,cfg,scan)).status,"PRE_DEFERRED_RECONCILIATION");
 assert.equal((await preservationTick(p,cfg,scan)).verified,1);
 assert.deepEqual(writes,["q0","q1","q2"]);
});


test("F042 F048 W075 S019 S039: shared POST scan verifies lost ACK by independent readback and never inserts twice",async()=>{
 const rows=[1,2,3].map(i=>({studyId:"test",opportunityId:"post",packetId:"12345678-1234-4234-9234-"+String(i).padStart(12,"0")}));
 const outcome=x=>({packetId:x.packetId,targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:1});
 const verified=new Set(),committed=new Set(),inserted=[];let fail=true,mutationCalls=0;
 const p={readDueReviewedPost:async(limit,skip)=>rows.filter(x=>!verified.has(x.packetId)&&!skip.some(y=>y.packetId===x.packetId)).slice(0,limit),
 readReviewedPost:async x=>outcome(x),
 commitReviewedPostOnce:async x=>{mutationCalls++;if(committed.has(x.packetId))return {status:"COMMITTED_PENDING_READBACK"};committed.add(x.packetId);inserted.push(x.packetId);if(x.packetId===rows[0].packetId&&fail){fail=false;throw Error("lost ACK")};return {status:"COMMITTED"}},
 readIndependentPost:async x=>{verified.add(x.packetId);return outcome(x)}};
 const cfg={limit:1,parallelism:1,signal:signal()},scan=newPreScan();
 const first=await settlementTick(p,cfg,scan);
 assert.equal(first.status,"POST_TICK_COMPLETE");
 assert.equal(first.verified,1);
 assert.equal(first.outcomes.CONDITIONAL_OUTCOME_VERIFIED,1);
 const second=await settlementTick(p,cfg,scan),third=await settlementTick(p,cfg,scan);
 assert.equal(second.verified,1);assert.equal(third.verified,1);
 assert.equal((await settlementTick(p,cfg,scan)).status,"NO_DUE_WORK");
 assert.equal(verified.size,3);assert.equal(mutationCalls,3);
 assert.deepEqual(inserted,rows.map(x=>x.packetId));
});
test("F042 S024 S039: automatic POST worker uses shared loop and excludes verified results",async()=>{
 const c=new AbortController(),reports=[];const ref={studyId:"test",opportunityId:"post",packetId:pid};let done=false;
 const outcome={packetId:pid,targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:0};
 const p={readDueReviewedPost:async()=>done?[]:[ref],readReviewedPost:async()=>outcome,commitReviewedPostOnce:async()=>({status:"COMMITTED"}),readIndependentPost:async()=>{done=true;return outcome}};
 const result=await runPostWorker({port:p,intervalMs:60000,limit:1,parallelism:1,signal:c.signal,report:r=>{reports.push(r.status);if(r.status==="NO_DUE_WORK")c.abort()}});
 assert.deepEqual(reports,["POST_TICK_COMPLETE","NO_DUE_WORK"]);assert.equal(result.status,"LANE_STOPPED");
});

test("S005/S019/S040: one supervisor starts independent lanes; uncertain SOURCE and rejected diagnostics do not stop retention",async()=>{
 const c=new AbortController(),seen=[],reports=[];let sourceCalls=0,retentionCalls=0;
 const result=await runCollectorLanes({signal:c.signal,wait:async()=>{},lanes:{
  SOURCE:{intervalMs:1000,tick:async()=>{sourceCalls++;seen.push("source");return {status:"PAID_LANE_RESERVATION_UNKNOWN_NO_REPLAY"}}},
  PRIMARY_RETENTION:{intervalMs:1000,tick:async()=>{retentionCalls++;seen.push("retention");return retentionCalls===1?{status:"RETENTION_REMAINS",removed:32,dueCount:2,hardOverdue:0,foreignHardOverdue:0,invalid:0,deletionStopUnresolved:false}:verifiedPrimaryIdle()}},
  WEATHER:{intervalMs:1000,tick:async()=>{throw Error("optional source unavailable")}}
 },report:async(name,result)=>{reports.push([name,result.status]);if(name==="PRIMARY_RETENTION"&&retentionCalls===2)c.abort();throw Error("optional diagnostic rejection")}});
 assert.equal(sourceCalls,1);assert.equal(retentionCalls,2);
 assert.equal(result.SOURCE.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.equal(result.PRIMARY_RETENTION.status,"LANE_STOPPED");
 assert.equal(result.WEATHER.status,"LANE_FAILED_RECONCILIATION_REQUIRED");
 assert.ok(seen.includes("retention")&&reports.some(x=>x[0]==="SOURCE"));
});


test("F026 F048 W065 S019: acknowledged PRE with lost readback never calls writer again even with stale due row",async()=>{
 const row=reviewRef(0),cfg={limit:1,parallelism:1,signal:signal()},scan=newPreScan();let writes=0,reads=0;
 const p={readDueReviewedPre:async(_limit,skip)=>skip.length?[]:[row],readReviewedPre:async()=>packet,
  commitReviewedPreOnce:async()=>{writes++;return {status:"COMMITTED",packetId:pid}},
  readIndependentPre:async(_,id)=>{assert.equal(id,pid);if(++reads===1)throw Error("lost readback");return {status:"VERIFIED_COMMIT",packetId:id,packet}}};
 assert.equal((await preservationTick(p,cfg,scan)).outcomes.PRE_READBACK_UNVERIFIED_NO_REPLAY,1);
 assert.equal((await preservationTick(p,cfg,scan)).status,"PRE_DEFERRED_RECONCILIATION");
 assert.equal((await preservationTick(p,cfg,scan)).verified,1);
 assert.equal(writes,1);assert.equal(reads,2);
});
test("F042 F048 W075 S019: unknown POST without durable row never reenters mutation, valid peer settles",async()=>{
 const rows=[1,2].map(i=>({studyId:"test",opportunityId:"post",packetId:"12345678-1234-4234-9234-"+String(i).padStart(12,"0")}));
 const outcome=x=>({packetId:x.packetId,targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:1});
 const writes=[],verified=new Set(),cfg={limit:1,parallelism:1,signal:signal()},scan=newPreScan();
 const p={readDueReviewedPost:async(_limit,skip)=>rows.filter(x=>!verified.has(x.packetId)&&!skip.some(y=>y.packetId===x.packetId)).slice(0,1),readReviewedPost:async x=>outcome(x),
  commitReviewedPostOnce:async x=>{writes.push(x.packetId);if(x.packetId===rows[0].packetId)throw Error("lost before commit");return {status:"COMMITTED"}},
  readIndependentPost:async x=>{if(x.packetId===rows[0].packetId)return null;verified.add(x.packetId);return outcome(x)}};
 assert.equal((await settlementTick(p,cfg,scan)).outcomes.POST_COMMIT_UNKNOWN_NO_REPLAY,1);
 assert.equal((await settlementTick(p,cfg,scan)).verified,1);
 assert.equal((await settlementTick(p,cfg,scan)).status,"POST_DEFERRED_RECONCILIATION");
 assert.equal((await settlementTick(p,cfg,scan)).outcomes.POST_READBACK_UNVERIFIED_NO_REPLAY,1);
 assert.equal((await settlementTick(p,cfg,scan)).status,"POST_DEFERRED_RECONCILIATION");
 assert.equal((await settlementTick(p,cfg,scan)).verified,0);
 assert.deepEqual(writes,rows.map(x=>x.packetId));
});

test("F003/F017/F048 S018: actual HTTP status counts survive sink uncertainty in the already-started group",async()=>{
 const responses=[401,403,429,503,204],seen=[];
 const port={readDueOriginals:async()=>responses.map(n=>({opportunityId:"q"+n})),forOpportunity:async row=>{
  const claim={opportunityId:row.opportunityId,attemptId:row.opportunityId+"a",status:"RESERVED_COMMITTED"},httpStatus=Number(row.opportunityId.slice(1));
  return {bindOriginalAndEnqueueOnce:async()=>{throw Error("unexpected original custody for non-200 response")},readIndependentOriginalAndEnrollment:async()=>{throw Error("unexpected readback for non-200 response")},reserveOriginalOnce:async()=>claim,requestOriginalOnce:async()=>{seen.push(httpStatus);return {...claim,httpStatus}},recordOutcomeOnce:async(c,o)=>{if(httpStatus===401)throw Error("unknown receipt");return {...c,status:"COMMITTED",httpStatus:o.httpStatus,classification:o.classification}}};
 }};
 const r=await collectionTick(port,{limit:5,parallelism:5,signal:signal()});
 assert.equal(r.status,"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY");assert.equal(r.processed,5);assert.equal(r.unacknowledgedOutcomes,1);assert.equal(r.outcomes.OUTCOME_ACK_UNKNOWN_NO_REPLAY,1);
 assert.deepEqual(r.non200HttpStatusCounts,{204:1,401:1,403:1,429:1,503:1});assert.deepEqual(seen,responses);
});

test("F003/F048 W063 S019: actual composed SOURCE child uses shared bounded loop; unknown prearm stops later groups only",async()=>{
 const calls=[],r=await collectionTick({readDueOriginals:async()=>["unknown","peer","later"].map(opportunityId=>({opportunityId})),runOriginalOnce:async x=>{calls.push(x.opportunityId);return {status:x.opportunityId==="unknown"?"PREARM_UNVERIFIED_NO_REPLAY":"HOLD_SCOPE_OR_STOP"}}},{limit:3,parallelism:2,signal:signal()});
 assert.deepEqual(calls,["unknown","peer"]);assert.equal(r.status,"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY");assert.equal(r.processed,2);
});


test("F003/F010 S024: the existing loop honors an earlier pacing wake hint without exceeding configured cadence",async()=>{
 const c=new AbortController(),delays=[];let calls=0;
 const result=await runLaneLoop({intervalMs:60000,signal:c.signal,tick:async()=>{
  calls++;
  if(calls===3)c.abort();
  return {status:"SOURCE_WAITING_FOR_PACING",nextWakeMs:calls===1?27:90000};
 },wait:async ms=>{delays.push(ms)}});
 assert.equal(result.status,"LANE_STOPPED");assert.deepEqual(delays,[27,60000]);
});


test("F015/W067/S040: later clean retention wake cannot erase earlier deadline incident",async()=>{
 const c=new AbortController(),reports=[];let calls=0;
 const r=await runLaneLoop({signal:c.signal,intervalMs:100,wait:async()=>{},report:x=>{reports.push(x);if(calls===3)c.abort()},tick:async()=>{
  calls++;
  if(calls===1)return {status:"RETENTION_REMAINS",removed:32,initialHardOverdue:63,deadlineEvidenceHold:true};
  if(calls===2)return {status:"NO_DUE_WORK",removed:31,initialHardOverdue:31,hardOverdue:0,predeadlineUnproven:true};
  return {status:"NO_DUE_WORK",removed:0,initialHardOverdue:0,hardOverdue:0,deadlineEvidenceHold:false,predeadlineUnproven:false};
 }});
 assert.equal(calls,3);assert.equal(reports.at(-1).hardOverdue,0);
 assert.deepEqual(r,{status:"LANE_STOPPED",deadlineEvidenceHold:true,predeadlineUnproven:true,initialHardOverdue:63});
});
test("F015/S040: uncertainty stops only its lane and preserves earlier deadline evidence",async()=>{
 let calls=0;const r=await runLaneLoop({signal:signal(),intervalMs:100,wait:async()=>{},tick:async()=>{
  if(++calls===1)return {status:"RETENTION_REMAINS",removed:32,initialHardOverdue:63,deadlineEvidenceHold:true};
  return {status:"UNKNOWN_DELETE_NO_REPLAY"};
 }});
 assert.equal(calls,2);assert.equal(r.status,"LANE_HOLD_RECONCILIATION_REQUIRED");assert.equal(r.deadlineEvidenceHold,true);assert.equal(r.initialHardOverdue,63);
});

// F048/S019: skipped peer is not an empty scan, and an unknown write is
// reconciled read-only when the temporary fairness exclusion expires.
test("F048/S019: PRE and POST deferred peers remain pending without writer replay",async()=>{
 for(const kind of ["PRE","POST"]){
  const scan=newPreScan(),cfg={limit:1,parallelism:1,signal:signal()};
  const ref=kind==="PRE"?reviewRef(99):{studyId:"test",opportunityId:"p",packetId:pid};
  let writes=0,reads=0;
  const p=kind==="PRE"?{
   readDueReviewedPre:async(_,skip)=>skip.length?[]:[ref],
   readReviewedPre:async()=>packet,
   commitReviewedPreOnce:async()=>{writes++;throw Error("unknown commit")},
   readIndependentPre:async()=>{reads++;return null}
  }:{
   readDueReviewedPost:async(_,skip)=>skip.length?[]:[ref],
   readReviewedPost:async()=>({packetId:pid,targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:1}),
   commitReviewedPostOnce:async()=>{writes++;throw Error("unknown commit")},
   readIndependentPost:async()=>{reads++;return null}
  };
  const run=()=>kind==="PRE"?preservationTick(p,cfg,scan):settlementTick(p,cfg,scan);
  assert.equal((await run()).status,kind+"_TICK_PARTIAL_RECONCILIATION_REQUIRED");
  const deferred=await run();
  assert.equal(deferred.status,kind+"_DEFERRED_RECONCILIATION");
  assert.equal(deferred.deferred,1);
  assert.equal(deferred.pendingExactReadback,1);
  assert.equal((await run()).verified,0);
  assert.equal(writes,1);
  const pending=await run();
  assert.equal(pending.status,kind+"_DEFERRED_RECONCILIATION");
  assert.equal(pending.pendingExactReadback,1);
 }
});

// F003/F048/S019: once a paid HTTP transport has an unknown outcome, the
// existing bounded worker cannot start a later paid group. Known provider
// HTTP failures and a separately verified peer are not global blockers.
test("F003/F048: uncertain paid SOURCE transport stops later paid groups without replay",async()=>{
 for(const status of ["REQUEST_UNCERTAIN_NO_REPLAY","RESPONSE_SCOPE_UNRESOLVED_NO_REPLAY","MALFORMED_ORIGINAL_NO_REPLAY"]){
  const called=[];
  const r=await collectionTick({
   readDueOriginals:async()=>["uncertain","peer","later"].map(opportunityId=>({opportunityId})),
   runOriginalOnce:async x=>{
    called.push(x.opportunityId);
    return x.opportunityId==="uncertain"?{status}:{status:"PROVIDER_NO_CONTENT",providerResponseObserved:true,httpStatus:204,outcomeAcknowledged:true};
   }
  },{limit:3,parallelism:2,signal:signal()});
  assert.equal(r.status,"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY");
  assert.deepEqual(called,["uncertain","peer"]);
  assert.equal(r.processed,2);
 }
 const called=[];
 const known=await collectionTick({
  readDueOriginals:async()=>["no-content","rate-limit","server","later"].map(opportunityId=>({opportunityId})),
  runOriginalOnce:async x=>{
   called.push(x.opportunityId);
   const httpStatus=x.opportunityId==="no-content"?204:x.opportunityId==="rate-limit"?429:503;
   return {status:httpStatus===204?"PROVIDER_NO_CONTENT":httpStatus===429?"PROVIDER_RATE_LIMIT":"PROVIDER_SERVER_ERROR",httpStatus,providerResponseObserved:true,outcomeAcknowledged:true};
  }
 },{limit:4,parallelism:1,signal:signal()});
 assert.equal(known.status,"COLLECTION_TICK_COMPLETE");
 assert.deepEqual(called,["no-content","rate-limit","server","later"]);
});

// W065/W075/S019: partially successful scientific wakes must not be
// reported as wholly complete; successful peers remain independently valid.
test("W065/W075 S019: partial PRE and POST wakes retain verified peer without declaring full success",async()=>{
 for(const kind of ["PRE","POST"]){
  const refs=kind==="PRE"?[reviewRef(80),reviewRef(81)]:[80,81].map(i=>({studyId:"test",opportunityId:"post",packetId:"12345678-1234-4234-9234-"+String(i).padStart(12,"0")}));
  const c={limit:2,parallelism:2,signal:signal()},scan=newPreScan();
  const done=[];
  const p=kind==="PRE"?{
   readDueReviewedPre:async()=>refs,readReviewedPre:async()=>packet,
   commitReviewedPreOnce:async ref=>ref.opportunityId===refs[0].opportunityId&&ref.memberKey===refs[0].memberKey?{status:"HOLD_NO_REPLAY"}:{status:"COMMITTED",packetId:pid},
   readIndependentPre:async ref=>{done.push(ref.opportunityId);return {status:"VERIFIED_COMMIT",packetId:pid,packet}}
  }:{
   readDueReviewedPost:async()=>refs,
   readReviewedPost:async x=>({packetId:x.packetId,targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:1}),
   commitReviewedPostOnce:async ref=>ref.packetId===refs[0].packetId?{status:"HOLD_NO_REPLAY"}:{status:"COMMITTED"},
   readIndependentPost:async ref=>{done.push(ref.packetId);return {packetId:ref.packetId,targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:1}}
  };
  const r=kind==="PRE"?await preservationTick(p,c,scan):await settlementTick(p,c,scan);
  assert.equal(r.status,kind+"_TICK_PARTIAL_RECONCILIATION_REQUIRED");
  assert.equal(r.selected,2);assert.equal(r.processed,2);assert.equal(r.verified,1);
  assert.equal(done.length,1);
 }
});

test("F048 S019: malformed attempted SOURCE result holds later groups and retains acknowledged peer",async()=>{
 for(const bad of [null,undefined,false,{}, {status:""}, {status:"unsafe\ntext"}, {status:"__proto__"}]){
  const calls=[];
  const result=await collectionTick({
   readDueOriginals:async()=>["bad","peer","later"].map(opportunityId=>({opportunityId})),
   runOriginalOnce:async row=>{calls.push(row.opportunityId);return row.opportunityId==="bad"?bad:{status:"PROVIDER_NO_CONTENT",providerResponseObserved:true,httpStatus:204,outcomeAcknowledged:true}}
  },{limit:3,parallelism:2,signal:signal()});
  assert.deepEqual(calls,["bad","peer"]);
  assert.equal(result.status,"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY");
  assert.equal(result.processed,2);
  assert.deepEqual(result.outcomes,{SOURCE_EXECUTION_UNKNOWN_NO_REPLAY:1,PROVIDER_NO_CONTENT:1});
  assert.deepEqual(result.non200HttpStatusCounts,{204:1});
 }
});
test("F048 S019: cancellation before a peer starts is not an unknown attempted mutation",async()=>{
 const c=new AbortController(),calls=[];
 const result=await collectionTick({
  readDueOriginals:async()=>["first","unstarted"].map(opportunityId=>({opportunityId})),
  runOriginalOnce:async row=>{calls.push(row.opportunityId);c.abort();return {status:"HOLD_NO_REPLAY"}}
 },{limit:2,parallelism:2,signal:c.signal});
 assert.deepEqual(calls,["first"]);assert.equal(result.status,"COLLECTION_TICK_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(result.processed,1);assert.deepEqual(result.outcomes,{HOLD_NO_REPLAY:1});
});

test("F048 S019: malformed supervisor result cannot start a second tick",async()=>{
 for(const status of ["","invalid result","__proto__", "A".repeat(97)]){
  let calls=0,waits=0;
  const c=new AbortController();
  const r=await runLaneLoop({signal:c.signal,intervalMs:100,
   tick:async()=>{calls++;if(calls===2)c.abort();return {status}},
   wait:async()=>{waits++}});
  assert.equal(r.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
  assert.equal(calls,1);assert.equal(waits,0);
 }
});
test("F048 S019: sparse SOURCE, PRE and POST selections are invalid, not empty or successful",async()=>{
 const cfg={limit:2,parallelism:1,signal:signal()},rows=Array(1);
 let writes=0;
 const source=await collectionTick({readDueOriginals:async()=>rows,runOriginalOnce:async()=>{writes++}},cfg);
 assert.equal(source.status,"DUE_SELECTION_INVALID_NO_REPLAY");
 const pre=await preservationTick({readDueReviewedPre:async()=>rows,commitReviewedPreOnce:async()=>{writes++}},cfg);
 assert.equal(pre.status,"PRE_SELECTION_INVALID");
 const post=await settlementTick({readDueReviewedPost:async()=>rows,commitReviewedPostOnce:async()=>{writes++}},cfg);
 assert.equal(post.status,"POST_SELECTION_INVALID");
 assert.equal(writes,0);
});


test("W075 S019: positive independent POST settlement progress drains the next page without a full idle delay",async()=>{
 const c=new AbortController(),delays=[];let calls=0;
 const result=await runLaneLoop({intervalMs:60000,signal:c.signal,wait:async ms=>{delays.push(ms)},tick:async()=>{
  calls++;
  if(calls===1)return {status:"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED",verified:1,pending:1};
  if(calls===2)return {status:"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED",verified:0,pending:1};
  c.abort();return {status:"POST_STOPPED"};
 }});
 assert.equal(result.status,"LANE_STOPPED");assert.deepEqual(delays,[0,60000]);
});


test("F003/F048 S019/S040: cancellation at read-only selection starts no new work",async()=>{
 for(const kind of ["SOURCE","PRE","POST"]){
  for(const mode of ["before","during","rejected"]){
   const c=new AbortController();let reads=0,writes=0;
   if(mode==="before")c.abort();
   const select=async()=>{reads++;c.abort();if(mode==="rejected")throw Error("cancelled read");return Array(1)};
   const write=async()=>{writes++;throw Error("must not mutate")};
   const p={readDueOriginals:select,readDueReviewedPre:select,readDueReviewedPost:select,runOriginalOnce:write,commitReviewedPreOnce:write,commitReviewedPostOnce:write};
   const cfg={limit:2,parallelism:1,signal:c.signal};
   const r=await (kind==="SOURCE"?collectionTick(p,cfg):kind==="PRE"?preservationTick(p,cfg):settlementTick(p,cfg));
   assert.equal(r.status,kind==="SOURCE"?"COLLECTION_STOPPED":kind+"_STOPPED");
   assert.equal(r.processed,0);assert.equal(writes,0);assert.equal(reads,mode==="before"?0:1);
  }
 }
});
test("S024/S040: oversized Node timer interval cannot silently become a one-millisecond hot loop",async()=>{
 let ticks=0;const c=new AbortController();
 // Even if the interval guard regresses this test terminates after one tick.
 await assert.rejects(runLaneLoop({intervalMs:2147483648,signal:c.signal,tick:async()=>{ticks++;c.abort();return {status:"NO_DUE_WORK"}},wait:async()=>{}}),/INVALID_WORKER_CONFIG/);
 assert.equal(ticks,0);
});

test("F003/F048: failed SOURCE adapter construction is not recorded as unknown reservation",async()=>{
 for(const mode of ["missing","throws"]){
  let reservations=0,requests=0;
  const port={readDueOriginals:async()=>[{opportunityId:"a"},{opportunityId:"b"}],
   ...(mode==="throws"?{forOpportunity:async()=>{throw Error("read-only adapter unavailable")}}:{}),
   reserveOriginalOnce:async()=>{reservations++},requestOriginalOnce:async()=>{requests++}};
  const result=await collectionTick(port,{limit:2,parallelism:1,signal:signal()});
  assert.equal(result.status,"COLLECTION_TICK_PARTIAL_ADMISSION_HOLD");
  assert.deepEqual(result.outcomes,{SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY:2});
  assert.equal(result.processed,2);
  assert.equal(result.executionAdmissionHold,true);
  assert.equal(reservations,0);assert.equal(requests,0);
 }
});

test("F003/S019: failed read-only adapter does not suppress an already-selected healthy SOURCE peer",async()=>{
 const called=[];
 const result=await collectionTick({
  readDueOriginals:async()=>["unavailable","peer","later"].map(opportunityId=>({opportunityId})),
  forOpportunity:async row=>{
   if(row.opportunityId==="unavailable")throw Error("factory unavailable");
   return {
    reserveOriginalOnce:async()=>{called.push("reserved:"+row.opportunityId);return {opportunityId:row.opportunityId,attemptId:row.opportunityId,status:"RESERVED_COMMITTED"}},
    requestOriginalOnce:async claim=>({...claim,httpStatus:204}),
    recordOutcomeOnce:async(c,o)=>({...c,status:"COMMITTED",httpStatus:o.httpStatus,classification:o.classification}),
    bindOriginalAndEnqueueOnce:async()=>{throw Error("not called for 204")},
    readIndependentOriginalAndEnrollment:async()=>{throw Error("not called for 204")}
   };
  }
 },{limit:3,parallelism:2,signal:signal()});
 assert.equal(result.status,"COLLECTION_TICK_PARTIAL_ADMISSION_HOLD");
 assert.deepEqual(called,["reserved:peer","reserved:later"]);
 assert.equal(result.processed,3);
 assert.equal(result.executionAdmissionHold,true);
 assert.deepEqual(result.outcomes,{SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY:1,PROVIDER_NO_CONTENT:2});
 assert.deepEqual(result.non200HttpStatusCounts,{204:2});
});

test("S019/F048: read-only SOURCE adapter failure cannot waste later independent paid groups",async()=>{
 const f=port(["unavailable","good","other"]);
 const original=f.port.forOpportunity;
 f.port.forOpportunity=async row=>row.opportunityId==="unavailable"?Promise.reject(Error("offline adapter failed")):original(row);
 const r=await collectionTick(f.port,{limit:3,parallelism:1,signal:signal()});
 assert.equal(r.status,"COLLECTION_TICK_PARTIAL_ADMISSION_HOLD");
 assert.equal(r.executionAdmissionHold,true);
 assert.deepEqual(r.outcomes,{SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY:1,PROVIDER_NO_CONTENT:2});
 assert.deepEqual(f.reserved,["good","other"]);
 assert.deepEqual(f.requested,["good","other"]);
 assert.deepEqual(r.non200HttpStatusCounts,{204:2});
 assert.equal(r.processed,3);
});

test("S019/F048: missing original-custody adapter before reservation allows safe peer progress",async()=>{
 const f=port(["not-wired","peer"]);
 const original=f.port.forOpportunity;
 f.port.forOpportunity=async row=>{
  const p=await original(row);
  if(row.opportunityId==="not-wired"){
   delete p.bindOriginalAndEnqueueOnce;
   delete p.readIndependentOriginalAndEnrollment;
  }
  return p;
 };
 const r=await collectionTick(f.port,{limit:2,parallelism:1,signal:signal()});
 assert.equal(r.status,"COLLECTION_TICK_PARTIAL_ADMISSION_HOLD");
 assert.deepEqual(r.outcomes,{ORIGINAL_BINDING_UNAVAILABLE_NO_REPLAY:1,PROVIDER_NO_CONTENT:1});
 assert.equal(r.executionAdmissionHold,true);
 assert.deepEqual(f.reserved,["peer"]);
 assert.deepEqual(f.requested,["peer"]);
});

test("C009/S019: a later healthy wake cannot erase an earlier read-only admission incident",async()=>{
 const c=new AbortController();let n=0;
 const result=await runLaneLoop({intervalMs:10,signal:c.signal,wait:async()=>{},
  tick:async()=>{
   n++;
   if(n===2)c.abort();
   return n===1?{status:"COLLECTION_TICK_PARTIAL_ADMISSION_HOLD",executionAdmissionHold:true}:{status:"NO_DUE_WORK"};
  }
 });
 assert.equal(n,2);
 assert.deepEqual(result,{status:"LANE_STOPPED",executionAdmissionHold:true});
});

test("F048: opaque paid SOURCE callback cannot spoof safe pre-reservation failure status",async()=>{
 const calls=[];
 const result=await collectionTick({
  readDueOriginals:async()=>["opaque","later"].map(opportunityId=>({opportunityId})),
  runOriginalOnce:async row=>{calls.push(row.opportunityId);return {status:"SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY"};}
 },{limit:2,parallelism:1,signal:signal()});
 assert.deepEqual(calls,["opaque"]);
 assert.equal(result.status,"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY");
 assert.deepEqual(result.outcomes,{SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY:1});
 assert.equal(result.processed,1);
 assert.equal(Object.hasOwn(result,"executionAdmissionHold"),false);
});

test("W065/F048: malformed PRE readback after acknowledged write reconciles exact packet without a second commit",async()=>{
 const ref=reviewRef(55),scan=newPreScan(),cfg={limit:1,parallelism:1,signal:signal()};
 let writes=0,reads=0;const cyclic={};cyclic.self=cyclic;
 const p={readDueReviewedPre:async(_limit,skip)=>skip.length?[]:[ref],
  readReviewedPre:async()=>packet,
  commitReviewedPreOnce:async()=>{writes++;return {status:"COMMITTED",packetId:pid}},
  readIndependentPre:async(_ref,id)=>{reads++;assert.equal(id,pid);return {status:"VERIFIED_COMMIT",packetId:id,packet:reads===1?cyclic:packet}}
 };
 const first=await preservationTick(p,cfg,scan);
 assert.equal(first.status,"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(first.outcomes.PRE_READBACK_UNVERIFIED_NO_REPLAY,1);
 assert.equal(scan.pendingPre.get(JSON.stringify([ref.studyId,ref.opportunityId,ref.memberKey])),pid);
 assert.equal((await preservationTick(p,cfg,scan)).status,"PRE_DEFERRED_RECONCILIATION");
 assert.equal((await preservationTick(p,cfg,scan)).verified,1);
 assert.equal(writes,1);assert.equal(reads,2);
});

test("W065/F048: PRE restart reconciles a durable packet ID without repeating the original write",async()=>{
 const ref=reviewRef(901),cfg={limit:1,parallelism:1,signal:signal()};
 let writes=0,reads=0;
 const p={readDueReviewedPre:async()=>[ref],
  readReviewedPre:async()=>packet,
  commitReviewedPreOnce:async()=>{writes++;return {status:"COMMITTED",packetId:pid}},
  readIndependentPre:async(_ref,id)=>{reads++;assert.equal(id,pid);if(reads===1)throw Error("readback transport lost");return {status:"VERIFIED_COMMIT",packetId:id,packet}}
 };
 const before=await preservationTick(p,cfg,newPreScan());
 assert.equal(before.outcomes.PRE_READBACK_UNVERIFIED_NO_REPLAY,1);
 assert.equal(writes,1);
 // Existing authoritative selector reports the committed packet on restart.
 // New process memory is empty; durable identity must suppress a new INSERT.
 ref.packetId=pid;
 const recovered=await preservationTick(p,cfg,newPreScan());
 assert.equal(recovered.verified,1);
 assert.equal(recovered.outcomes.PRE_FRAGMENT_VERIFIED,1);
 assert.equal(writes,1);assert.equal(reads,2);
});

test("F003/F048: a SOURCE callback cannot claim committed original custody by status text alone",async()=>{
 for(const alleged of ["ORIGINAL_BOUND_PRE_WORK_REGISTERED","ORIGINAL_BOUND_ENROLLMENT_PENDING"]){
  const seen=[];
  const result=await collectionTick({
   readDueOriginals:async()=>["unsupported","verified-peer","later"].map(opportunityId=>({opportunityId})),
   runOriginalOnce:async row=>{
    seen.push(row.opportunityId);
    return row.opportunityId==="unsupported"?{status:alleged,originalVerified:false}:
     {status:"ORIGINAL_BOUND_ENROLLMENT_PENDING",originalVerified:true,memberCount:1};
   }
  },{limit:3,parallelism:2,signal:signal()});
  assert.deepEqual(seen,["unsupported","verified-peer"]);
  assert.equal(result.status,"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY");
  assert.equal(result.outcomes.SOURCE_ORIGINAL_UNVERIFIED_NO_REPLAY,1);
  assert.equal(result.outcomes.ORIGINAL_BOUND_ENROLLMENT_PENDING,1);
  assert.equal(result.processed,2);
 }
});

test("S019: ordinary owner cancellation during a tick is a clean stop, not fabricated reconciliation",async()=>{
 const stop=new AbortController(),reports=[];
 const out=await runLaneLoop({intervalMs:100,signal:stop.signal,wait:async()=>{throw Error("no additional wait")},tick:async()=>{
  stop.abort();return {status:"POST_STOPPED",providerCalls:0};
 },report:x=>reports.push(x.status)});
 assert.equal(out.status,"LANE_STOPPED");
 assert.deepEqual(reports,["POST_STOPPED"]);
});

test("S040: continuous private expiry never runs without an independently verified primary census",async()=>{
 const full={status:"NO_DUE_WORK",dueCount:0,hardOverdue:0,foreignHardOverdue:0,invalid:0,deletionStopUnresolved:false};
 const unsafe=[
  {status:"RETENTION_REMAINS",dueCount:2,hardOverdue:0,foreignHardOverdue:0,invalid:0,deletionStopUnresolved:false},
  {...full,invalid:1},{...full,foreignHardOverdue:1},
  {...full,deletionStopUnresolved:true},{...full,dueCount:1},
  {status:"NO_DUE_WORK",dueCount:0}
 ];
 for(const primaryReceipt of [null,...unsafe]){
  const stop=new AbortController(),observed=[];let privateCalls=0,primaryCalls=0;
  const lanes={
   ...(primaryReceipt?{PRIMARY_RETENTION:{intervalMs:10,tick:async()=>{primaryCalls++;return primaryReceipt}}}:{}),
   PRIVATE_RETENTION:{intervalMs:10,tick:async()=>{privateCalls++;return full}}
  };
  const out=await runCollectorLanes({lanes,signal:stop.signal,
   wait:async()=>{await new Promise(resolve=>setImmediate(resolve))},
   report:(name,v)=>{observed.push([name,v.status]);if(name==="PRIVATE_RETENTION")stop.abort()}});
  assert.equal(privateCalls,0,primaryReceipt?.status??"no primary lane");
  assert.equal(out.PRIVATE_RETENTION.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
  assert.ok(observed.some(([n,s])=>n==="PRIVATE_RETENTION"&&s==="PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD"));
  assert.ok(primaryCalls<=1);
 }
});
test("S040: clean primary readback enables private expiry only after the primary tick finishes",async()=>{
 const stop=new AbortController(),seen=[];let primaryRelease,markPrivateStarted,privateCalls=0,primaryTicks=0;
 const primaryGate=new Promise(resolve=>{primaryRelease=resolve});
 // PRIVATE now awaits the very same in-flight PRIMARY receipt instead of
 // polling a false hold. Release the controlled PRIMARY actor independently:
 // a private "skipped" callback would be a deadlock after that repair.
 setImmediate(()=>primaryRelease());
 const privateStarted=new Promise(resolve=>{markPrivateStarted=resolve});
 const full={status:"NO_DUE_WORK",dueCount:0,hardOverdue:0,foreignHardOverdue:0,invalid:0,deletionStopUnresolved:false};
 const out=await runCollectorLanes({signal:stop.signal,
  wait:ms=>ms===100?privateStarted:Promise.resolve(),
  lanes:{
   PRIMARY_RETENTION:{intervalMs:100,tick:async()=>{primaryTicks++;
    if(primaryTicks===1){await primaryGate;seen.push("primary");}
    return verifiedPrimaryIdle()
   }},
   PRIVATE_RETENTION:{intervalMs:1,tick:async()=>{privateCalls++;seen.push("private");markPrivateStarted();return full}},
   PRE_REVIEW:{intervalMs:100,tick:async()=>({status:"NO_DUE_WORK"})}
  },
  report:(name,v)=>{
   // Primary's actual completed source-backed readback, not async report
   // delivery, determines whether PRIVATE may enter its bounded mutation.
   if(name==="PRIVATE_RETENTION"&&v.status==="NO_DUE_WORK")stop.abort();
  }});
 assert.equal(privateCalls,1);
 assert.deepEqual(seen,["primary","private"]);
 assert.equal(out.PRIVATE_RETENTION.status,"LANE_STOPPED");
});

test("S040/C009: equal-cadence private expiry waits for one independently verified PRIMARY, even when configured first",async()=>{
 const stop=new AbortController(),events=[],clean={
  status:"NO_DUE_WORK",dueCount:0,hardOverdue:0,foreignHardOverdue:0,
  invalid:0,deletionStopUnresolved:false
 };
 let primary=0,privateWrites=0,primaryFinished=false,overlap=false;
 const result=await runCollectorLanes({
  signal:stop.signal,
  // The previous independent polling loops could continually miss this
  // proof window and never perform PRIVATE deletion.
  lanes:{
   PRIVATE_RETENTION:{intervalMs:10,tick:async()=>{
    privateWrites++;if(!primaryFinished)overlap=true;
    stop.abort();return clean;
   }},
   PRIMARY_RETENTION:{intervalMs:10,tick:async()=>{
    primary++;await new Promise(resolve=>setImmediate(resolve));
    primaryFinished=true;return verifiedPrimaryIdle();
   }}
  },
  wait:async()=>{await new Promise(resolve=>setImmediate(resolve))},
  report:(name,r)=>events.push([name,r.status])
 });
 assert.equal(primary,1,"the same verified bounded PRIMARY census is reused, never re-queried");
 assert.equal(privateWrites,1,"private makes bounded progress without racing repeated cadence misses");
 assert.equal(overlap,false,"private cannot run before independent primary readback");
 assert.ok(events.some(([name,status])=>name==="PRIMARY_RETENTION"&&status==="NO_DUE_WORK"));
 assert.ok(events.some(([name,status])=>name==="PRIVATE_RETENTION"&&status==="NO_DUE_WORK"));
 assert.equal(result.PRIVATE_RETENTION.status,"LANE_STOPPED");
});

test("S040/C009: a failed primary census releases a waiting private actor without unauthorized deletion",async()=>{
 const stop=new AbortController(),events=[];let privateWrites=0;
 const result=await runCollectorLanes({
  signal:stop.signal,
  lanes:{
   PRIVATE_RETENTION:{intervalMs:5,tick:async()=>{privateWrites++;return {status:"NO_DUE_WORK"}}},
   PRIMARY_RETENTION:{intervalMs:5,tick:async()=>{
    await new Promise(resolve=>setImmediate(resolve));
    return {status:"NO_DUE_WORK",dueCount:0}; // Missing required bounded proof
   }}
  },
  wait:async()=>{await new Promise(resolve=>setImmediate(resolve))},
  report:(name,r)=>{events.push([name,r.status]);
   if(name==="PRIVATE_RETENTION")stop.abort();
  }
 });
 assert.equal(privateWrites,0);
 assert.ok(events.some(([n,s])=>n==="PRIVATE_RETENTION"&&s==="PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD"));
 assert.ok(events.some(([n,s])=>n==="PRIMARY_RETENTION"&&s==="PRIMARY_RETENTION_CENSUS_UNVERIFIED_NO_REPLAY"));
 assert.equal(result.PRIVATE_RETENTION.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
});

test("S040: continuous primary and private expiry cannot overlap or reuse a prior clean primary readback",async()=>{
 const stop=new AbortController(),events=[];let primaryWrites=0,privateWrites=0,privateBusy=false,overlap=false,releasePrivate,markPrivateStarted;
 const privateGate=new Promise(resolve=>{releasePrivate=resolve});
 const privateStarted=new Promise(resolve=>{markPrivateStarted=resolve});
 const clean={status:"NO_DUE_WORK",dueCount:0,hardOverdue:0,foreignHardOverdue:0,invalid:0,deletionStopUnresolved:false};
 // The primary waits for the private actor to enter its first mutation;
 // exercise the real supervisor ordering without timing-dependent sleeps.
 const out=await runCollectorLanes({signal:stop.signal,wait:ms=>ms===10?privateStarted:Promise.resolve(),
  lanes:{
   PRIMARY_RETENTION:{intervalMs:10,tick:async()=>{primaryWrites++;if(privateBusy)overlap=true;return verifiedPrimaryIdle()}},
   PRIVATE_RETENTION:{intervalMs:1,tick:async()=>{privateWrites++;privateBusy=true;markPrivateStarted();await privateGate;privateBusy=false;return clean}}
  },report:(name,r)=>{
   events.push(name+":"+r.status);
   if(name==="PRIMARY_RETENTION"&&r.status==="RETENTION_HOLD")releasePrivate();
   if(name==="PRIVATE_RETENTION"&&r.status==="NO_DUE_WORK")stop.abort();
  }});
 assert.equal(overlap,false,"no primary deletion while private cleanup is in flight");
 assert.equal(privateWrites,1,"old primary receipt cannot authorize another private transaction");
 assert.equal(primaryWrites,1,"the in-flight private cleanup blocks the next primary mutation");
 assert.ok(events.includes("PRIMARY_RETENTION:RETENTION_HOLD"));
 assert.equal(out.PRIVATE_RETENTION.status,"LANE_STOPPED");
});

test("S019/S040: owner cancellation during a tick retains unresolved custody but not intentional STOPPED",async()=>{
 for(const pending of [
  {status:"RETENTION_REMAINS",removed:7,dueCount:4},
  {status:"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED",verified:1,processed:2},
  {status:"SOURCE_SIGNED_SELECTION_HELD",dueCandidates:3,unverified:3}
 ]){
  const stop=new AbortController(),seen=[];
  const r=await runLaneLoop({
   intervalMs:100,signal:stop.signal,
   wait:async()=>{throw Error("cancelled work must not poll again")},
   tick:async()=>{stop.abort();return pending},
   report:v=>seen.push(v.status)
  });
  assert.deepEqual(seen,[pending.status]);
  assert.equal(r.status,"LANE_HOLD_RECONCILIATION_REQUIRED",pending.status);
 }
 const stop=new AbortController();
 const clean=await runLaneLoop({intervalMs:100,signal:stop.signal,
  wait:async()=>{throw Error("no poll after cancellation")},
  tick:async()=>{stop.abort();return {status:"PRE_STOPPED"}},
  report:()=>{}});
 assert.equal(clean.status,"LANE_STOPPED");
});

test("W064/W065 S019: signed PRE enrollment rejection persists across empty polls but does not block independent PRE",async()=>{
 const stop=new AbortController(),reports=[];
 let enrollmentTicks=0,preTicks=0;
 const out=await runCollectorLanes({
  signal:stop.signal,
  wait:async()=>new Promise(resolve=>setImmediate(resolve)),
  lanes:{
   PREPARE:{intervalMs:100,tick:async()=>++enrollmentTicks===1?
    {status:"ENROLLMENT_SIGNED_ROSTER_REJECTED",rejected:2,newlyRegistered:0}:
    {status:"NO_DUE_WORK",dueCount:0}},
   PRE:{intervalMs:100,tick:async()=>{preTicks++;return {status:"NO_DUE_WORK",dueCount:0}}}
  },
  report:(name,result)=>{
   reports.push([name,result.status]);
   if(enrollmentTicks>=2&&preTicks>=2)stop.abort();
  }
 });
 assert.ok(reports.some(([name,status])=>name==="PREPARE"&&status==="ENROLLMENT_SIGNED_ROSTER_REJECTED"));
 assert.ok(reports.some(([name,status])=>name==="PREPARE"&&status==="NO_DUE_WORK"));
 assert.equal(out.PREPARE.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.equal(out.PRE.status,"LANE_STOPPED");
 assert.ok(preTicks>=2,"independent PRE must continue after rejected enrollment");
});

test("S019: signed PRE rejection zero without failed candidates is not a permanent session hold",async()=>{
 const stop=new AbortController();let calls=0;
 const out=await runLaneLoop({intervalMs:100,signal:stop.signal,wait:async()=>{},
  tick:async()=>{calls++;if(calls===2)stop.abort();return calls===1?
   {status:"ENROLLMENT_SIGNED_ROSTER_REJECTED",rejected:0}:
   {status:"NO_DUE_WORK",dueCount:0}},
  report:()=>{}});
 assert.equal(out.status,"LANE_STOPPED");
});

test("W065/W075/S019: cancelling a partially processed PRE batch preserves verified peer and marks remaining work",async()=>{
 const controller=new AbortController(),rows=[reviewRef(0),reviewRef(1)],writes=[];
 const p={
  readDueReviewedPre:async()=>rows,
  readReviewedPre:async()=>packet,
  commitReviewedPreOnce:async ref=>{writes.push(ref.opportunityId);return {status:"COMMITTED",packetId:pid}},
  readIndependentPre:async()=>{controller.abort();return {status:"VERIFIED_COMMIT",packetId:pid,packet}}
 };
 const r=await preservationTick(p,{limit:2,parallelism:1,signal:controller.signal},newPreScan());
 assert.equal(r.selected,2);
 assert.equal(r.processed,1);
 assert.equal(r.verified,1);
 assert.equal(r.status,"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED");
 assert.deepEqual(writes,["q0"],"second selected PRE must not mutate after cancellation");
});
test("W075/F042/S019: cancelling a partially processed POST batch preserves first verified outcome",async()=>{
 const controller=new AbortController(),ids=[1,2].map(i=>({studyId:"test",opportunityId:"qpost",packetId:"12345678-1234-4234-9234-"+String(i).padStart(12,"0")})),writes=[];
 const outcome=ref=>({packetId:ref.packetId,targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:1});
 const p={
  readDueReviewedPost:async()=>ids,
  readReviewedPost:async x=>outcome(x),
  commitReviewedPostOnce:async ref=>{writes.push(ref.packetId);return {status:"COMMITTED"}},
  readIndependentPost:async ref=>{controller.abort();return outcome(ref)}
 };
 const r=await settlementTick(p,{limit:2,parallelism:1,signal:controller.signal},newPreScan());
 assert.equal(r.selected,2);
 assert.equal(r.processed,1);
 assert.equal(r.verified,1);
 assert.equal(r.status,"POST_TICK_PARTIAL_RECONCILIATION_REQUIRED");
 assert.deepEqual(writes,[ids[0].packetId]);
});
test("W065/W075/S019: cancellation before PRE mutation is a clean scoped stop",async()=>{
 const stop=new AbortController(),rows=[reviewRef(0)];let mutations=0;
 const r=await preservationTick({
  readDueReviewedPre:async()=>{stop.abort();return rows},
  commitReviewedPreOnce:async()=>{mutations++;throw Error("must not commit")},
  readReviewedPre:async()=>packet
 },{limit:1,parallelism:1,signal:stop.signal},newPreScan());
 assert.equal(r.status,"PRE_STOPPED");
 assert.equal(mutations,0);
});

test("F048/W075/S019: SOURCE cancellation preserves a verified original and does not dispatch an unstarted peer",async()=>{
 const stop=new AbortController(),calls=[];
 const r=await collectionTick({
  readDueOriginals:async()=>["first","later"].map(opportunityId=>({opportunityId})),
  runOriginalOnce:async x=>{calls.push(x.opportunityId);stop.abort();return {status:"ORIGINAL_BOUND_ENROLLMENT_PENDING",originalVerified:true}}
 },{limit:2,parallelism:1,signal:stop.signal});
 assert.deepEqual(calls,["first"]);
 assert.equal(r.status,"COLLECTION_TICK_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(r.selected,2);assert.equal(r.processed,1);
 assert.deepEqual(r.outcomes,{ORIGINAL_BOUND_ENROLLMENT_PENDING:1});
});
test("W064/W075/S019: continuous worker retains final held peers even under nominal completion or cancellation",async()=>{
 for(const receipt of [
  {status:"COLLECTION_TICK_COMPLETE",outcomes:{HOLD_SCOPE_OR_STOP:1,PROVIDER_NO_CONTENT:1}},
  {status:"PRE_TICK_COMPLETE",heldShards:1},
  {status:"POST_SETTLEMENT_TICK_COMPLETE",conflictingMembers:1},
  {status:"SOURCE_SCAN_PAGE_EXHAUSTED",conflicts:1},
  {status:"PRE_STOPPED",pendingExactReadback:1},
  {status:"COLLECTION_STOPPED",outcomes:{HOLD_NO_REPLAY:1}}
 ]){
  const stop=new AbortController();let calls=0;
  const result=await runLaneLoop({intervalMs:100,signal:stop.signal,
   tick:async()=>{calls++;stop.abort();return receipt},
   wait:async()=>{throw Error("cancelled worker must not poll")},report:()=>{}});
  assert.equal(calls,1);
  assert.equal(result.status,"LANE_HOLD_RECONCILIATION_REQUIRED",JSON.stringify(receipt));
 }
 const stop=new AbortController();
 const clean=await runLaneLoop({intervalMs:100,signal:stop.signal,
  tick:async()=>{stop.abort();return {status:"COLLECTION_STOPPED",outcomes:{PROVIDER_NO_CONTENT:1}}},
  wait:async()=>{throw Error("cancelled worker must not poll")}});
 assert.equal(clean.status,"LANE_STOPPED");
});

test("F015/S040: continuous primary-only runner refuses incomplete empty census and preserves independent PRE",async()=>{
 const stop=new AbortController(),seen=[];let primaryCalls=0,preCalls=0;
 const out=await runCollectorLanes({signal:stop.signal,
  wait:async()=>new Promise(resolve=>setImmediate(resolve)),
  lanes:{
   PRIMARY_RETENTION:{intervalMs:100,tick:async()=>{primaryCalls++;return {status:"NO_DUE_WORK",dueCount:0,hardOverdue:0}}},
   PRE:{intervalMs:100,tick:async()=>{preCalls++;return {status:"PRE_TICK_COMPLETE",verified:1}}}
  },report:(name,v)=>{
   seen.push([name,v.status]);
   if(name==="PRIMARY_RETENTION")stop.abort();
  }});
 assert.equal(primaryCalls,1,"no retry of a potentially already completed deletion");
 assert.equal(preCalls,1,"independent PRE is not gated on malformed primary result");
 assert.deepEqual(seen.find(([n])=>n==="PRIMARY_RETENTION"),["PRIMARY_RETENTION","PRIMARY_RETENTION_CENSUS_UNVERIFIED_NO_REPLAY"]);
 assert.equal(out.PRIMARY_RETENTION.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
});
test("S019/S039: verified signed review inserts drain without sleeping full intervalMs",async()=>{
 const stop=new AbortController(),waits=[];let step=0;
 const tick=async()=>{
  step++;
  if(step===1)return {status:"POST_REVIEW_PUBLISHED_VERIFIED",verifiedInserts:2};
  if(step===2)return {status:"NO_DUE_WORK",verifiedInserts:0};
  stop.abort();
  return {status:"SIGNED_REVIEW_STOPPED",verifiedInserts:0};
 };
 await runLaneLoop({tick,intervalMs:5000,signal:stop.signal,wait:async ms=>{waits.push(ms)}});
 assert.deepEqual(waits,[0,5000]);
});

test("F048/C009: SOURCE read-only selection rejects hostile getters, nonenumerable fields, inherited rows and sparse indexes before any paid callback",async()=>{
 let getterCalls=0,mutations=0;
 const safe={opportunityId:"q1"};
 const hidden={...safe};Object.defineProperty(hidden,"secret",{value:"paid-token",enumerable:false});
 const accessor={...safe};Object.defineProperty(accessor,"opportunityId",{enumerable:true,get(){getterCalls++;throw Error("never run getter")}});
 const symbol={...safe};symbol[Symbol("paid")]=true;
 const inherited=Object.assign(Object.create({ownerAuthority:true}),safe);
 const malformedList=[hidden,accessor,symbol,inherited];
 const badArrays=malformedList.map(x=>[x]);
 const extra=[{...safe}];extra.auditOnly={secret:true};badArrays.push(extra);
 const indexed=[safe];Object.defineProperty(indexed,"0",{get(){getterCalls++;throw Error("array index getter")},enumerable:true});
 badArrays.push(indexed,Array(1));
 for(const invalid of badArrays){
  const r=await collectionTick({readDueOriginals:async()=>invalid,
   runOriginalOnce:async()=>{mutations++;throw Error("no paid callback")}},
   {limit:1,parallelism:1,signal:signal()});
  assert.equal(r.status,"DUE_SELECTION_INVALID_NO_REPLAY");
  assert.equal(r.processed,0);
 }
 assert.equal(getterCalls,0);assert.equal(mutations,0);
});
test("F048/S019: due request identity is immutable across asynchronous paid SOURCE peer progress",async()=>{
 const sourceRows=[{opportunityId:"q-first"},{opportunityId:"q-second"}];
 const observed=[];
 const r=await collectionTick({
  readDueOriginals:async()=>sourceRows,
  runOriginalOnce:async selected=>{
   observed.push(selected.opportunityId);
   assert.equal(Object.isFrozen(selected),true);
   if(selected.opportunityId==="q-first")sourceRows[1].opportunityId="retargeted";
   return {status:"PROVIDER_NO_CONTENT",providerResponseObserved:true,httpStatus:204,outcomeAcknowledged:true};
  }
 },{limit:2,parallelism:1,signal:signal()});
 assert.equal(r.status,"COLLECTION_TICK_COMPLETE");
 assert.equal(r.processed,2);
 assert.deepEqual(observed,["q-first","q-second"]);
 assert.equal(r.non200HttpStatusCounts[204],2);
});

test("F048/C009: hostile proxy selection cannot turn pre-reservation validation into a paid execution",async()=>{
 let writes=0;
 const bad=new Proxy({opportunityId:"q1"},{
  getPrototypeOf(){throw Error("revoked db row")},
  ownKeys(){throw Error("never enumerate")}
 });
 const r=await collectionTick({
  readDueOriginals:async()=>[bad],
  runOriginalOnce:async()=>{writes++;return {status:"PROVIDER_NO_CONTENT"}}
 },{limit:1,parallelism:1,signal:signal()});
 assert.equal(r.status,"DUE_SELECTION_INVALID_NO_REPLAY");
 assert.equal(r.processed,0);
 assert.equal(writes,0);
});
test("F026/F048: source selection snapshot preserves authenticated branded binding references, not copied objects",async()=>{
 const brand={opaqueAuthenticatedBinding:true},rows=[
  {opportunityId:"q1",binding:brand,maxResponseAndPersistSeconds:30,reviewNotAfterMs:1800000000}
 ];
 let observed;
 const r=await collectionTick({
  readDueOriginals:async()=>rows,
  runOriginalOnce:async row=>{observed=row;return {status:"PROVIDER_NO_CONTENT",httpStatus:204,providerResponseObserved:true,outcomeAcknowledged:true}}
 },{limit:1,parallelism:1,signal:signal()});
 assert.equal(r.status,"COLLECTION_TICK_COMPLETE");
 assert.notStrictEqual(observed,rows[0]);
 assert.strictEqual(observed.binding,brand);
 assert.equal(Object.isFrozen(observed),true);
});

test("F026/F042/F048: scientific PRE/POST selection rejects hostile metadata before any review or write",async()=>{
 const signalNow=signal(),cfg={limit:1,parallelism:1,signal:signalNow};
 const pre={studyId:"study",opportunityId:"q",memberKey:"m1",packetId:null};
 const post={studyId:"study",opportunityId:"post",packetId:"12345678-1234-4234-9234-123456789abc"};
 for(const kind of ["PRE","POST"]){
  let reads=0,commits=0,getters=0;
  const good=kind==="PRE"?pre:post;
  const hidden={...good};Object.defineProperty(hidden,"sourceSecret",{value:"private",enumerable:false});
  const accessor={...good};Object.defineProperty(accessor,"packetId",{get(){getters++;throw Error("foreign getter")},enumerable:true});
  const inherited=Object.assign(Object.create({admin:true}),good);
  const symbol={...good};symbol[Symbol("foreign")]=true;
  const proxy=new Proxy(good,{getPrototypeOf(){throw Error("bad prototype")}});
  for(const bad of [hidden,accessor,inherited,symbol,proxy]){
   const port=kind==="PRE"?
    {readDueReviewedPre:async()=>{reads++;return [bad]},readReviewedPre:async()=>{commits++},commitReviewedPreOnce:async()=>{commits++}}:
    {readDueReviewedPost:async()=>{reads++;return [bad]},readReviewedPost:async()=>{commits++},commitReviewedPostOnce:async()=>{commits++}};
   const got=kind==="PRE"?await preservationTick(port,cfg):await settlementTick(port,cfg);
   assert.equal(got.status,kind+"_SELECTION_INVALID");
   assert.equal(got.processed,0);
  }
  assert.equal(getters,0);assert.equal(commits,0);assert.equal(reads,5);
 }
});

test("F026/F042/S019: PRE and POST preserve future peer identity against mutation during earlier asynchronous review",async()=>{
 const preRows=[{studyId:"study",opportunityId:"q",memberKey:"first",packetId:null},
  {studyId:"study",opportunityId:"q",memberKey:"second",packetId:null}];
 const beforePre=[];
 const pre=await preservationTick({
  readDueReviewedPre:async()=>preRows,
  readReviewedPre:async ref=>{
   beforePre.push(ref.memberKey);
   if(ref.memberKey==="first")preRows[1].memberKey="retargeted";
   return packet;
  },
  commitReviewedPreOnce:async()=>({status:"COMMITTED",packetId:pid}),
  readIndependentPre:async()=>({status:"VERIFIED_COMMIT",packetId:pid,packet})
 },{limit:2,parallelism:1,signal:signal()});
 assert.equal(pre.status,"PRE_TICK_COMPLETE");
 assert.equal(pre.verified,2);
 assert.deepEqual(beforePre,["first","second"]);
 const ids=[1,2].map(i=>"12345678-1234-4234-9234-"+String(i).padStart(12,"0"));
 const postRows=ids.map(packetId=>({studyId:"study",opportunityId:"post",packetId}));
 const beforePost=[];
 const post=await settlementTick({
  readDueReviewedPost:async()=>postRows,
  readReviewedPost:async ref=>{
   beforePost.push(ref.packetId);
   if(ref.packetId===ids[0])postRows[1].packetId="12345678-1234-4234-9234-999999999999";
   return {packetId:ref.packetId,state:"observed",
    targetKind:"provider_schedule_revision_abs_ge_15_min",value:0};
  },
  commitReviewedPostOnce:async()=>({status:"COMMITTED"}),
  readIndependentPost:async ref=>({packetId:ref.packetId,state:"observed",
   targetKind:"provider_schedule_revision_abs_ge_15_min",value:0})
 },{limit:2,parallelism:1,signal:signal()});
 assert.equal(post.status,"POST_TICK_COMPLETE");
 assert.equal(post.verified,2);
 assert.deepEqual(beforePost,ids);
});

test("F048/S019: continuous worker holds malformed post-mutation receipt and never executes status accessor or retries",async()=>{
 let gets=0,calls=0;
 const bad={};Object.defineProperty(bad,"status",{enumerable:true,get(){gets++;throw Error("getter")}});
 const r=await runLaneLoop({tick:async()=>{calls++;return bad},intervalMs:1000,
  signal:signal(),wait:async()=>{throw Error("should not wait")}});
 assert.equal(r.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.equal(r.lastResult.status,"LANE_RESULT_INVALID_NO_REPLAY");
 assert.equal(calls,1);assert.equal(gets,0);
});
test("F015/S040: continuous primary forged status cannot authorize private cleanup; PRE remains independent",async()=>{
 const c=new AbortController();let deletes=0,pre=0;
 const primary={status:"NO_DUE_WORK"};
 Object.defineProperty(primary,"dueCount",{enumerable:true,get(){throw Error("forged census")}});
 const results=await runCollectorLanes({signal:c.signal,
  wait:async()=>{c.abort()},lanes:{
   PRIMARY_RETENTION:{intervalMs:1000,tick:async()=>primary},
   PRIVATE_RETENTION:{intervalMs:1000,tick:async()=>{deletes++;return {status:"NO_DUE_WORK"}}},
   PRE:{intervalMs:1000,tick:async()=>{pre++;return {status:"PRE_TICK_COMPLETE",verified:1}}}
  }});
 assert.equal(pre>=1,true);assert.equal(deletes,0);
 assert.notEqual(results.PRE.status,"LANE_FAILED_RECONCILIATION_REQUIRED");
});


test("F048/S019: malformed SOURCE receipt cannot discard a completed 204 peer or trigger another paid group",async()=>{
 let gets=0;const calls=[],bad={};
 Object.defineProperty(bad,"status",{enumerable:true,get(){gets++;throw Error("unsafe receipt")}});
 const out=await collectionTick({
  readDueOriginals:async()=>["bad","peer","later"].map(opportunityId=>({opportunityId})),
  runOriginalOnce:async row=>{calls.push(row.opportunityId);return row.opportunityId==="bad"?bad:
   {status:"PROVIDER_NO_CONTENT",providerResponseObserved:true,httpStatus:204,outcomeAcknowledged:true}}
 },{limit:3,parallelism:2,signal:signal()});
 assert.deepEqual(calls,["bad","peer"]);assert.equal(gets,0);
 assert.equal(out.status,"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY");
 assert.deepEqual(out.outcomes,{SOURCE_EXECUTION_UNKNOWN_NO_REPLAY:1,PROVIDER_NO_CONTENT:1});
 assert.deepEqual(out.non200HttpStatusCounts,{204:1});assert.equal(out.processed,2);
});
test("F015/F048/S040: continuous supervisor cannot use a mutated prior primary receipt as deletion authority",async()=>{
 const c=new AbortController();let releasePrimaryReport,finishPrivate,privateReports=0,privateCalls=0;
 const primaryReported=new Promise(r=>{releasePrimaryReport=r}),privateDone=new Promise(r=>{finishPrivate=r});
 const clean={status:"NO_DUE_WORK",dueCount:0,hardOverdue:0,foreignHardOverdue:0,invalid:0,deletionStopUnresolved:false};
 const raw={...clean,status:"RETENTION_REMAINS",dueCount:2};
 const result=await runCollectorLanes({signal:c.signal,wait:ms=>ms===1?primaryReported:privateDone,
  lanes:{PRIMARY_RETENTION:{intervalMs:100,tick:async()=>raw},
   PRIVATE_RETENTION:{intervalMs:1,tick:async()=>{privateCalls++;return clean}}},
  report:(name,value)=>{
   if(name==="PRIMARY_RETENTION"){Object.assign(raw,clean);releasePrimaryReport()}
   if(name==="PRIVATE_RETENTION"&&(++privateReports>=2||value.status==="NO_DUE_WORK")){c.abort();finishPrivate()}
  }});
 assert.equal(privateCalls,0);assert.equal(result.PRIVATE_RETENTION.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
});

test("F048/S019: continuous supervisor refuses accessor and hidden lane configuration before starting any actor",async()=>{
 const signal=new AbortController().signal;
 let getters=0,executed=0;
 const accessor={intervalMs:100};
 Object.defineProperty(accessor,"tick",{enumerable:true,get(){getters++;throw Error("untrusted actor getter")}});
 await assert.rejects(runCollectorLanes({signal,lanes:{
  SOURCE:accessor,PRIMARY_RETENTION:{intervalMs:100,tick:async()=>{executed++}}
 }}),/INVALID_COLLECTOR_LANES/);
 const hidden={PRE:{intervalMs:100,tick:async()=>{executed++}}};
 Object.defineProperty(hidden,"PRIVATE_RETENTION",{enumerable:false,
  value:{intervalMs:100,tick:async()=>{executed++}}});
 await assert.rejects(runCollectorLanes({signal,lanes:hidden}),/INVALID_COLLECTOR_LANES/);
 const symbol={PRE:{intervalMs:100,tick:async()=>{executed++}}};
 symbol[Symbol("surprise")]=accessor;
 await assert.rejects(runCollectorLanes({signal,lanes:symbol}),/INVALID_COLLECTOR_LANES/);
 const inherited=Object.create({SOURCE:{intervalMs:100,tick:async()=>{executed++}}});
 inherited.PRE={intervalMs:100,tick:async()=>{executed++}};
 await assert.rejects(runCollectorLanes({signal,lanes:inherited}),/INVALID_COLLECTOR_LANES/);
 assert.equal(getters,0,"admission must never invoke caller-owned tick accessors");
 assert.equal(executed,0,"a rejected lane cannot start other irreversible actors");
});

test("F003/F048/S019: continuous supervisor refuses aliased SOURCE and POST execution before a paid actor starts",async()=>{
 let calls=0;
 const sameIrreversibleTick=async()=>{calls++;throw Error("duplicate irreversible execution")};
 const stop=new AbortController();
 await assert.rejects(runCollectorLanes({signal:stop.signal,lanes:{
  SOURCE:{intervalMs:100,tick:sameIrreversibleTick},
  POST_ACQUIRE:{intervalMs:100,tick:sameIrreversibleTick}
 }}),/INVALID_COLLECTOR_LANES/);
 assert.equal(calls,0,"same callback must never execute for two independently admitted lanes");
});

test("F048/S019: continuous supervisor uses a frozen actor snapshot despite an asynchronous retarget",async()=>{
 const stop=new AbortController();
 let original=0,replacement=0;
 const pre={intervalMs:100,tick:async()=>{
  original++;stop.abort();return {status:"PRE_TICK_COMPLETE",verified:1};
 }};
 const lanes={PRE:pre};
 // This is queued *before* the supervisor schedules its worker microtask.
 // The old implementation read lanes.PRE.tick inside that later microtask.
 queueMicrotask(()=>{pre.tick=async()=>{
  replacement++;stop.abort();return {status:"PRE_TICK_COMPLETE",verified:1};
 }});
 const result=await runCollectorLanes({lanes,signal:stop.signal,wait:async()=>{}});
 assert.equal(original,1,"the admitted function, not a substituted PRE writer, executed");
 assert.equal(replacement,0,"post-admission callback retargeting is not permitted");
 assert.notEqual(result.PRE.status,"LANE_FAILED_RECONCILIATION_REQUIRED");
});

test("F048 I265/T262: unacknowledged HTTP 204 stops later paid group but preserves peer",async()=>{
 const calls=[],r=await collectionTick({
  readDueOriginals:async()=>["unacknowledged","peer","later"].map(opportunityId=>({opportunityId})),
  runOriginalOnce:async ({opportunityId})=>{
   calls.push(opportunityId);
   return {status:"PROVIDER_NO_CONTENT",providerResponseObserved:true,httpStatus:204,
    outcomeAcknowledged:opportunityId!=="unacknowledged"};
  }
 },{limit:3,parallelism:2,signal:signal()});
 assert.deepEqual(calls,["unacknowledged","peer"]);
 assert.equal(r.status,"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY");
 assert.equal(r.selected,3);assert.equal(r.processed,2);
 assert.equal(r.unacknowledgedOutcomes,1);
 assert.deepEqual(r.non200HttpStatusCounts,{204:2});
 assert.deepEqual(r.outcomes,{PROVIDER_NO_CONTENT:2});
});

test("F042/F048 I278/T275: continuous POST settlement waits only for the current independently signed review tick",async()=>{
 const c=new AbortController(),events=[];
 let started,release;
 const reviewStarted=new Promise(resolve=>{started=resolve});
 const reviewerBarrier=new Promise(resolve=>{release=resolve});
 let settlementReads=0,preReads=0,recoveryReads=0;
 const run=runCollectorLanes({signal:c.signal,
  wait:()=>new Promise(resolve=>{if(c.signal.aborted)resolve();else c.signal.addEventListener("abort",resolve,{once:true})}),
  report:(name)=>{if(name==="POST_SETTLE")c.abort()},
  lanes:{
   POST_SETTLE:{intervalMs:300000,tick:async()=>{settlementReads++;events.push("settle");return {status:"POST_TICK_COMPLETE",verified:1}}},
   POST_RECOVER:{intervalMs:300000,tick:async()=>{recoveryReads++;events.push("recover");return {status:"POST_RECOVERY_TICK_COMPLETE",recoveredCaptures:1}}},
   PRE:{intervalMs:300000,tick:async()=>{preReads++;events.push("pre");return {status:"PRE_TICK_COMPLETE",verified:1}}},
   POST_REVIEW:{intervalMs:300000,tick:async()=>{events.push("review-start");started();await reviewerBarrier;events.push("review-readback");return {status:"POST_REVIEW_PUBLISHED_VERIFIED",verifiedInserts:1}}}
  }});
 await reviewStarted;
 assert.equal(settlementReads,0);
 assert.equal(preReads,1,"independent PRE does not wait for publication");
 assert.equal(recoveryReads,1,"read-only POST recovery does not wait for publication");
 release();
 const done=await run;
 assert.equal(settlementReads,1);
 assert.ok(events.indexOf("review-readback")<events.indexOf("settle"));
 assert.equal(done.POST_SETTLE.status,"LANE_STOPPED");
});
test("F042/F048 I278/T275: continuous POST review failure does not veto older signed approvals; standalone settles",async()=>{
 const c=new AbortController(),events=[];
 const run=runCollectorLanes({signal:c.signal,
  report:name=>{if(name==="POST_SETTLE")c.abort()},
  wait:async()=>{},
  lanes:{
   POST_SETTLE:{intervalMs:1000,tick:async()=>{events.push("settle-old");return {status:"POST_TICK_COMPLETE",verified:1}}},
   POST_REVIEW:{intervalMs:1000,tick:async()=>{events.push("review-unavailable");throw Error("no current signed reviewer")}}
  }});
 const out=await run;
 assert.deepEqual(events,["review-unavailable","settle-old"]);
 assert.equal(out.POST_REVIEW.status,"LANE_FAILED_RECONCILIATION_REQUIRED");
 assert.equal(out.POST_SETTLE.status,"LANE_STOPPED");
 const soloAbort=new AbortController();
 let soloCalls=0;
 const solo=await runCollectorLanes({signal:soloAbort.signal,lanes:{
  POST_SETTLE:{intervalMs:1000,tick:async()=>{soloCalls++;soloAbort.abort();return {status:"POST_TICK_COMPLETE",verified:1}}}
 },wait:async()=>{}});
 assert.equal(soloCalls,1);
 assert.equal(solo.POST_SETTLE.status,"LANE_STOPPED");
});
test("F042/F048 I278/T275: cancellation before reviewed POST publisher finishes never starts a settlement",async()=>{
 const c=new AbortController();
 let started,release,settled=0;
 const barrier=new Promise(resolve=>{release=resolve}),ready=new Promise(resolve=>{started=resolve});
 const pending=runCollectorLanes({signal:c.signal,wait:async()=>{},lanes:{
  POST_SETTLE:{intervalMs:1000,tick:async()=>{settled++;return {status:"POST_TICK_COMPLETE"}}},
  POST_REVIEW:{intervalMs:1000,tick:async()=>{started();await barrier;return {status:"POST_REVIEW_PUBLISHED_VERIFIED",verifiedInserts:0}}}
 }});
 await ready;c.abort();release();
 const result=await pending;
 assert.equal(settled,0);
 assert.equal(result.POST_SETTLE.status,"LANE_STOPPED");
});

// Phase 6B: a partial verified PRE/POST peer does not authorize a new
// continuous mutation after a different member lost an irreversible ACK.
test("I332/T329: nested PRE or POST mutation-unknown halts only that lane, preserving verified peer and retention",async()=>{
 for(const [lane,unknown] of [
  ["PRE","PRE_COMMIT_UNKNOWN_NO_REPLAY"],
  ["POST_SETTLE","POST_SETTLEMENT_COMMIT_UNKNOWN_NO_REPLAY"],
  ["POST_ACQUIRE","POST_CAPTURE_UNKNOWN_NO_REPLAY"],
  ["SOURCE","SOURCE_EXECUTION_UNKNOWN_NO_REPLAY"]
 ]){
  const stop=new AbortController(),seen={source:0,retention:0},reported=[];
  const lanes={
   [lane]:{intervalMs:100,tick:async()=>{
    seen.source++;
    if(seen.source>1)throw Error("irreversible lane repeated after unknown");
    return {status:lane+"_TICK_PARTIAL_RECONCILIATION_REQUIRED",
     verified:1,processed:2,outcomes:{[unknown]:1,PRE_FRAGMENT_VERIFIED:1}};
   }},
   PRIMARY_RETENTION:{intervalMs:100,tick:async()=>{
    seen.retention++;
    stop.abort();
    return {status:"RETENTION_REMAINS",dueCount:1,hardOverdue:0,removed:1};
   }}
  };
  const result=await runCollectorLanes({lanes,signal:stop.signal,
   wait:async()=>new Promise(resolve=>setImmediate(resolve)),
   report:(name,r)=>reported.push([name,r.status])});
  assert.equal(seen.source,1,unknown);
  assert.equal(result[lane].status,"LANE_HOLD_RECONCILIATION_REQUIRED",unknown);
  assert.equal(result[lane].lastResult.outcomes[unknown],1);
  assert.equal(result[lane].lastResult.verified,1,"good peer preserved");
  assert.equal(seen.retention,1,"primary retention operates independently");
  assert.ok(reported.some(([name])=>name===lane));
 }
});

test("I332/T329: read-only POST recovery gaps and known SOURCE pre-admission holds do not falsely trip mutation fence",async()=>{
 const c=new AbortController();let calls=0;const receipts=[
  {status:"POST_RECOVERY_TICK_PARTIAL_RECONCILIATION_REQUIRED",
   outcomes:{DETACHED_RESTART_RESERVATION_UNVERIFIED_NO_REPLAY:1}},
  {status:"COLLECTION_TICK_PARTIAL_ADMISSION_HOLD",executionAdmissionHold:true,
   outcomes:{SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY:1}},
  {status:"NO_DUE_WORK",dueCount:0}
 ];
 const res=await runLaneLoop({tick:async()=>{const x=receipts[calls++];if(calls===3)c.abort();return x},
  intervalMs:100,signal:c.signal,wait:async()=>{},report:()=>{}});
 assert.equal(calls,3);
 assert.equal(res.status,"LANE_STOPPED");
});

test("I333/T330: source prearm-only wake is pacing-deferred, never a successful original",async()=>{
 let called=0;
 const r=await collectionTick({readDueOriginals:async()=>[
  {opportunityId:"signed-first"},{opportunityId:"signed-second"}],
  runOriginalOnce:async()=>{called++;return {
   status:"SOURCE_PREARMED_WAITING_FOR_PACING",prearmVerified:true,providerCalls:0
  }}
 },{limit:2,parallelism:2,signal:signal()});
 assert.equal(called,2);
 assert.equal(r.status,"SOURCE_WAITING_FOR_PACING");
 assert.equal(r.processed,2);
 assert.equal(r.pacingDeferred,2);
 assert.equal(r.outcomes.SOURCE_PREARMED_WAITING_FOR_PACING,2);
 assert.equal(r.unacknowledgedOutcomes,0);
 const mixed=await collectionTick({readDueOriginals:async()=>[
  {opportunityId:"signed-first"},{opportunityId:"signed-second"}],
  runOriginalOnce:async({opportunityId})=>opportunityId==="signed-first"?
   {status:"SOURCE_PREARMED_WAITING_FOR_PACING",prearmVerified:true,providerCalls:0}:
   {status:"PROVIDER_NO_CONTENT",providerResponseObserved:true,httpStatus:204,outcomeAcknowledged:true}
 },{limit:2,parallelism:2,signal:signal()});
 assert.equal(mixed.status,"COLLECTION_TICK_COMPLETE");
 assert.equal(mixed.pacingDeferred,1);
 assert.equal(mixed.outcomes.PROVIDER_NO_CONTENT,1);
});

// Phase 6B: the first page may yield only after an ACTUAL independently
// verified one-use V0080 prearm, not because a child reported a status word.
// The verified sibling survives, while a forged prearm is held NO_REPLAY.
test("I335/T332: missing or contradictory SOURCE prearm readback cannot pass as pacing progress",async()=>{
 const invalid=[
  {status:"SOURCE_PREARMED_WAITING_FOR_PACING",providerCalls:0},
  {status:"SOURCE_PREARMED_WAITING_FOR_PACING",prearmVerified:false,providerCalls:0},
  {status:"SOURCE_PREARMED_WAITING_FOR_PACING",prearmVerified:true},
  {status:"SOURCE_PREARMED_WAITING_FOR_PACING",prearmVerified:true,providerCalls:1},
  {status:"SOURCE_PREARMED_WAITING_FOR_PACING",prearmVerified:true,providerCalls:0,originalVerified:true},
  {status:"SOURCE_PREARMED_WAITING_FOR_PACING",prearmVerified:true,providerCalls:0,providerResponseObserved:true},
  {status:"SOURCE_PREARMED_WAITING_FOR_PACING",prearmVerified:true,providerCalls:0,outcomeAcknowledged:true},
  {status:"SOURCE_PREARMED_WAITING_FOR_PACING",prearmVerified:true,providerCalls:0,httpStatus:204}
 ];
 for(const raw of invalid){
  let calls=0;
  const result=await collectionTick({readDueOriginals:async()=>[
   {opportunityId:"a"},{opportunityId:"b"},{opportunityId:"c"}],
   runOriginalOnce:async()=>{calls++;return calls===1?raw:
    {status:"SOURCE_PREARMED_WAITING_FOR_PACING",prearmVerified:true,providerCalls:0};}
  },{limit:3,parallelism:1,signal:signal()});
  assert.equal(result.status,"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY",JSON.stringify(raw));
  assert.equal(result.outcomes.SOURCE_PREARM_UNVERIFIED_NO_REPLAY,1);
  assert.equal(result.outcomes.SOURCE_PREARMED_WAITING_FOR_PACING??0,0,
   "uncertain outcome never gets a successful prearm count");
  assert.equal(result.unacknowledgedOutcomes,0);
  assert.equal(calls,1,"an unverified prearm cannot permit another source group");
 }
 const verified=await collectionTick({readDueOriginals:async()=>[
  {opportunityId:"a"},{opportunityId:"b"}],
  runOriginalOnce:async()=>({status:"SOURCE_PREARMED_WAITING_FOR_PACING",
   originalVerified:false,scientificPreVerified:false,prearmVerified:true,providerCalls:0})
 },{limit:2,parallelism:2,signal:signal()});
 assert.equal(verified.status,"SOURCE_WAITING_FOR_PACING");
 assert.equal(verified.pacingDeferred,2);
});

test("SOURCE pacing cannot hide contradictory evidence in non-enumerable receipt fields",async()=>{
 for(const [key,value] of [["originalVerified",true],["providerResponseObserved",true],
  ["outcomeAcknowledged",true],["httpStatus",204],["prearmVerified",true]]){
  const receipt={status:"SOURCE_PREARMED_WAITING_FOR_PACING",prearmVerified:true,providerCalls:0};
  Object.defineProperty(receipt,key,{value,enumerable:false,configurable:true});
  let calls=0;
  const result=await collectionTick({readDueOriginals:async()=>[
   {opportunityId:"first"},{opportunityId:"second"}],
   runOriginalOnce:async()=>{calls++;return receipt;}
  },{limit:2,parallelism:1,signal:signal()});
  assert.equal(result.status,"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY",key);
  assert.equal(calls,1,`hidden ${key} must not allow another paid group`);
  assert.equal(result.outcomes.SOURCE_EXECUTION_UNKNOWN_NO_REPLAY,1);
 }
});


// F003/F048/S019: no alternate SOURCE port may see a different string
// identity than the one-use reservation validator accepts.
test("F003/F048: signed due selection rejects whitespace/control aliases before any SOURCE adapter is called",async()=>{
 for(const opportunityId of [" leading","trailing ","with"+String.fromCharCode(9)+"space","with"+String.fromCharCode(10)+"line","with"+String.fromCharCode(0)+"nul","with"+String.fromCharCode(127)+"del"]){
  let calls=0;
  const result=await collectionTick({
   readDueOriginals:async()=>[{opportunityId}],
   runOriginalOnce:async()=>{calls++;return {status:"PROVIDER_NO_CONTENT"};}
  },{limit:1,parallelism:1,signal:signal()});
  assert.equal(result.status,"DUE_SELECTION_INVALID_NO_REPLAY",JSON.stringify(opportunityId));
  assert.equal(result.processed,0);
  assert.equal(calls,0,"no original reservation or HTTP adapter may run");
 }
});

// W065/W075/F048: a nominal complete status cannot erase a nested uncertain
// original, readback or same-flight association. Only the affected lane halts.
test("F048: continuous worker stops after nested uncertain SOURCE/PRE/POST evidence without replay",async()=>{
 for(const status of [
  "REQUEST_UNCERTAIN_NO_REPLAY","PERSISTENCE_UNCERTAIN_NO_REPLAY",
  "SOURCE_ORIGINAL_UNVERIFIED_NO_REPLAY","POST_READBACK_UNVERIFIED_NO_REPLAY",
  "RESPONSE_SCOPE_UNRESOLVED_NO_REPLAY"
 ]){
  let calls=0,waits=0;
  const result=await runLaneLoop({
   tick:async()=>{calls++;return {status:"COLLECTION_TICK_COMPLETE",verified:1,processed:2,
    outcomes:{PROVIDER_NO_CONTENT:1,[status]:1}};},
   intervalMs:100,signal:signal(),wait:async()=>{waits++;},report:()=>{}
  });
  assert.equal(result.status,"LANE_HOLD_RECONCILIATION_REQUIRED",status);
  assert.equal(result.lastResult.outcomes[status],1,status);
  assert.equal(result.lastResult.verified,1,"verified peer preserved");
  assert.equal(calls,1,"irreversible operation not repeated");
  assert.equal(waits,0);
 }
});

test("F048/T329: reporting cannot erase an uncertain SOURCE/PRE/POST receipt before the next tick",async()=>{
 for(const lane of ["SOURCE","PRE","POST_SETTLE"]){
  const stop=new AbortController();let calls=0,waits=0;
  const unknown=lane+"_COMMIT_UNKNOWN_NO_REPLAY";
  const res=await runLaneLoop({intervalMs:100,signal:stop.signal,
   tick:async()=>{if(++calls>1){stop.abort();return {status:"NO_DUE_WORK"}}
    return {status:"COLLECTION_TICK_COMPLETE",verified:1,outcomes:{[unknown]:1}};},
   wait:async()=>{waits++},
   report:r=>{try{r.outcomes[unknown]=0}catch{};try{r.status="NO_DUE_WORK"}catch{}}
  });
  assert.equal(res.status,"LANE_HOLD_RECONCILIATION_REQUIRED",lane);
  assert.equal(res.lastResult.outcomes[unknown],1);
  assert.equal(calls,1);assert.equal(waits,0);
 }
});
 

test("C+D/S008/S019 same-original PRE runs sequentially while independent originals overlap",async()=>{
 const refs=["a1","a2","b1","b2","c1"].map((name)=>({studyId:"test",opportunityId:"source-"+name[0],memberKey:name,packetId:null}));
 const active=new Map(),started=[],completed=[];
 const port={readDueReviewedPre:async()=>refs,readReviewedPre:async()=>packet,
  commitReviewedPreOnce:async ref=>{
   const n=(active.get(ref.opportunityId)??0)+1;
   active.set(ref.opportunityId,n);
   assert.equal(n,1,"two same-original writes overlap");
   started.push(ref.memberKey);
   await new Promise(resolve=>setTimeout(resolve,3));
   active.set(ref.opportunityId,n-1);completed.push(ref.memberKey);
   return {status:"COMMITTED",packetId:pid};
  },readIndependentPre:async(_ref,id)=>({status:"VERIFIED_COMMIT",packetId:id,packet})};
 const result=await preservationTick(port,{limit:5,parallelism:3,signal:signal()},newPreScan());
 assert.equal(result.status,"PRE_TICK_COMPLETE");
 assert.equal(result.selected,5);assert.equal(result.verified,5);
 assert.deepEqual(started.slice(0,3),["a1","b1","a2"]);
 assert.equal(started[0],"a1","first signed due member must be started first");
 assert.equal(completed.length,5);
});

test("C+D/F048/S019 same-original PRE unknown remains local without any replay",async()=>{
 const refs=["a1","a2","b1"].map(name=>({studyId:"test",opportunityId:"source-"+name[0],memberKey:name,packetId:null}));
 const writes=[],observed=[];
 const port={readDueReviewedPre:async()=>refs,readReviewedPre:async()=>packet,
  commitReviewedPreOnce:async ref=>{
   writes.push(ref.memberKey);
   if(ref.memberKey==="a1")throw Error("lost commit acknowledgement");
   return {status:"COMMITTED",packetId:pid};
  },readIndependentPre:async(ref,id)=>{observed.push(ref.memberKey);return {status:"VERIFIED_COMMIT",packetId:id,packet}}};
 const scan=newPreScan(),cfg={limit:3,parallelism:3,signal:signal()};
 const result=await preservationTick(port,cfg,scan);
 assert.equal(result.status,"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(result.verified,2);assert.equal(result.outcomes.PRE_COMMIT_UNKNOWN_NO_REPLAY,1);
 assert.deepEqual(writes,["a1","b1","a2"]);
 assert.deepEqual(observed.sort(),["a2","b1"]);
 await preservationTick(port,cfg,scan);
 assert.equal(writes.filter(x=>x==="a1").length,1);
});

test("Amendment E/S024: standalone PRE never leaps past earlier due members to fill another source lane",async()=>{
 const rows=["a1","a2","a3","b1","c1"].map(name=>({
  studyId:"test",opportunityId:"origin-"+name[0],memberKey:name,packetId:null
 }));
 const started=[],active=new Map();
 const port={
  readDueReviewedPre:async()=>rows,readReviewedPre:async()=>packet,
  commitReviewedPreOnce:async ref=>{
   const source=ref.opportunityId;
   active.set(source,(active.get(source)??0)+1);
   assert.equal(active.get(source),1);
   started.push(ref.memberKey);
   await new Promise(resolve=>setTimeout(resolve,2));
   active.set(source,0);
   return {status:"COMMITTED",packetId:pid};
  },
  readIndependentPre:async(ref,id)=>({status:"VERIFIED_COMMIT",packetId:id,packet})
 };
 const result=await preservationTick(port,{limit:5,parallelism:3,signal:signal()},newPreScan());
 assert.equal(result.status,"PRE_TICK_COMPLETE");assert.equal(result.verified,5);
 assert.deepEqual(started.slice(0,3),["a1","a2","a3"]);
 assert.deepEqual(started.slice(3),["b1","c1"]);
});

test("F003/F048: named SOURCE provider outcome must match observed HTTP evidence",async()=>{
 const valid={status:"PROVIDER_NO_CONTENT",providerResponseObserved:true,httpStatus:204,outcomeAcknowledged:true};
 const malformed=[
  {status:"PROVIDER_NO_CONTENT"},
  {...valid,httpStatus:503},
  {...valid,httpStatus:"204"},
  {...valid,providerResponseObserved:false},
  {status:"SOURCE_CALLBACK_COMPLETE",providerResponseObserved:true},
  {...valid,status:"PROVIDER_AUTH_REJECTION"}
 ];
 for(const bad of malformed){
  const calls=[];
  const r=await collectionTick({
   readDueOriginals:async()=>["bad","peer","later"].map(opportunityId=>({opportunityId})),
   runOriginalOnce:async row=>{calls.push(row.opportunityId);return row.opportunityId==="bad"?bad:valid;}
  },{limit:3,parallelism:2,signal:signal()});
  assert.deepEqual(calls,["bad","peer"]);
  assert.equal(r.status,"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY");
  assert.equal(r.outcomes.SOURCE_HTTP_EVIDENCE_UNVERIFIED_NO_REPLAY,1);
  assert.equal(r.outcomes.PROVIDER_NO_CONTENT,1);
  assert.deepEqual(r.non200HttpStatusCounts,{204:1});
 }
});

test("I398/T395: SOURCE HTTP200/204 response counts do not certify custody or permit replay",async()=>{
 const {summarizeRuntimeResult}=await import("../server/collection/runtime.mjs");
 const body=Buffer.from("synthetic transport original"),ids=["ok","missing","malformed","later"];
 const sha=b=>createHash("sha256").update(b).digest("hex");let gets=0,writes=0;
 const port={readDueOriginals:async()=>ids.map(opportunityId=>({opportunityId})),
  forOpportunity:async({opportunityId})=>{
   const claim={opportunityId,attemptId:"attempt-"+opportunityId,status:"RESERVED_COMMITTED"};
   const counts={originalId:"original-"+opportunityId,originalSha256:sha(body),memberCount:1,eligibleCount:1,enqueuedCount:1};
   return {reserveOriginalOnce:async()=>claim,
    requestOriginalOnce:async()=>{gets++;return {...claim,httpStatus:opportunityId==="missing"?204:200,
     ...(opportunityId==="missing"?{}:{body:opportunityId==="malformed"?Buffer.alloc(0):body})}},
    recordOutcomeOnce:async(c,v)=>({...c,...v,status:"COMMITTED"}),
    bindOriginalAndEnqueueOnce:async()=>{writes++;return {...claim,...counts,status:"COMMITTED"}},
    readIndependentOriginalAndEnrollment:async()=>({...claim,...counts,status:"VERIFIED_COMMIT"})
   };
  }};
 const result=await collectionTick(port,{limit:4,parallelism:1,signal:signal()});
 assert.equal(result.status,"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY");
 assert.equal(result.selected,4);assert.equal(result.processed,3);
 assert.equal(result.http200Observed,2);assert.equal(gets,3);assert.equal(writes,1);
 assert.deepEqual(result.non200HttpStatusCounts,{"204":1});
 assert.deepEqual(result.outcomes,{ORIGINAL_BOUND_PRE_WORK_REGISTERED:1,PROVIDER_NO_CONTENT:1,MALFORMED_ORIGINAL_NO_REPLAY:1});
 assert.equal(summarizeRuntimeResult("SOURCE",result).http200Observed,2);
 assert.equal(summarizeRuntimeResult("SOURCE",{status:"NO_DUE_WORK",http200Observed:-1}).http200Observed,undefined);
});

test("I405/T402: cancelled continuous worker cannot hang indefinitely on an unresponsive in-flight tick",async()=>{
 const abort=new AbortController();let signalStarted;
 const started=new Promise(resolve=>{signalStarted=resolve});let ticks=0;
 const work=runLaneLoop({tick:async()=>{ticks++;signalStarted();return new Promise(()=>{})},
  intervalMs:1000,signal:abort.signal,wait:async()=>{}});
 await started;abort.abort();
 const status=await Promise.race([work,new Promise((_,reject)=>setTimeout(
  ()=>reject(Error("C+D cancelled lane hung despite owner STOP")),3500))]);
 assert.equal(status.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.equal(status.lastResult.status,"LANE_EXECUTION_UNKNOWN_NO_REPLAY");
 assert.equal(ticks,1,"unknown custody must not retry the tick");
});
test("I405/T402: cancellation preserves a prompt actual tick readback rather than inventing unknown custody",async()=>{
 const abort=new AbortController();let began,complete;
 const started=new Promise(resolve=>{began=resolve});
 const existing=new Promise(resolve=>{complete=resolve});
 const reported=[];
 const work=runLaneLoop({tick:async()=>{began();return existing},
  intervalMs:100,signal:abort.signal,wait:async()=>{},report:r=>reported.push(r)});
 await started;abort.abort();complete({status:"RETENTION_REMAINS",removed:1,dueCount:1});
 const r=await work;
 assert.equal(r.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.equal(reported.length,1);
 assert.equal(reported[0].status,"RETENTION_REMAINS");
 assert.equal(reported[0].removed,1);
});

test("I405/T402 c02: abort observer starts an admitted tick in the same lane turn",async()=>{
 const observed=[],controller=new AbortController();
 const result=observeTickUntilStopped(()=>{observed.push("entered");return {status:"PRE_TICK_COMPLETE",verified:1}},controller.signal);
 assert.deepEqual(observed,["entered"],"no new microtask before primary/private retention admission");
 assert.deepEqual(await result,{status:"PRE_TICK_COMPLETE",verified:1});
});

test("an unverified PRE readback reports a fixed reason code beside its outcome",async()=>{
 // The reason is one of four fixed words; it is never error text. Counting it must not change the outcome counts.
 const text=(await import("node:fs")).readFileSync(new URL("../server/collection/pre.mjs",import.meta.url),"utf8");
 for(const r of ["READ_FAILED","READ_NOT_VERIFIED_COMMIT","PACKET_DIFFERS","PACKET_UNREADABLE"])assert.ok(text.includes('reason:"'+r+'"'),r);
 const w=(await import("node:fs")).readFileSync(new URL("../server/collection/worker.mjs",import.meta.url),"utf8");
 assert.ok(w.includes('"PRE_REASON_"+x.reason'));
});
