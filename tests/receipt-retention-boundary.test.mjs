import {test} from "node:test";
import assert from "node:assert/strict";
import {snapshotWorkerReceipt} from "../server/collection/receipt.mjs";
import {runOneWakeLanes} from "../server/collection/one-wake.mjs";
import {retentionTick,runLaneLoop} from "../server/collection/worker.mjs";

const hidden=(base,k,v)=>{const x={...base};Object.defineProperty(x,k,{value:v,enumerable:false});return x};
test("F048/S019: hidden SOURCE, PRE, POST and primary-retention failures are a bounded hold",async()=>{
 const cases=[
 ["SOURCE",hidden({status:"COLLECTION_TICK_COMPLETE",processed:1},"unacknowledgedOutcomes",1)],
 ["PRE",hidden({status:"PRE_TICK_COMPLETE",verified:1},"rosterRejected",1)],
 ["POST_SETTLE",hidden({status:"POST_SETTLEMENT_TICK_COMPLETE",verified:1},"outcomes",{POST_COMMIT_UNKNOWN_NO_REPLAY:1})],
 ["PRIMARY_RETENTION",hidden({status:"NO_DUE_WORK",dueCount:0,hardOverdue:0,foreignHardOverdue:0,invalid:0,deletionStopUnresolved:false},"deadlineEvidenceHold",true)]
 ];
 for(const [lane,result] of cases){
  let attempts=0;
  const out=await runOneWakeLanes({signal:new AbortController().signal,
   lanes:{[lane]:{tick:async()=>{attempts++;return result}}}});
  assert.equal(attempts,1);
  assert.equal(out.lanes[lane].status,"LANE_RESULT_INVALID_NO_REPLAY");
  assert.equal(out.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 }
});
test("F048: hidden histogram members are never silently dropped",()=>{
 const outcomes=hidden({PROVIDER_NO_CONTENT:1},"OUTCOME_ACK_UNKNOWN_NO_REPLAY",1);
 assert.equal(snapshotWorkerReceipt({status:"COLLECTION_TICK_COMPLETE",outcomes}).status,"LANE_RESULT_INVALID_NO_REPLAY");
 assert.equal(snapshotWorkerReceipt(hidden({},"status","NO_DUE_WORK")).status,"LANE_RESULT_INVALID_NO_REPLAY");
 const x={status:"PRE_TICK_COMPLETE",verified:1};
 Object.defineProperty(x,"privateCandidates",{value:[],enumerable:false});
 assert.equal(snapshotWorkerReceipt(x).status,"PRE_TICK_COMPLETE");
});
test("F015/S040: cancelled retention reads back the first committed delete, not another batch",async()=>{
 const ctrl=new AbortController();let deletes=0,acks=0,statusReads=0;
 const port={
  retireDueOnce:async lane=>{deletes++;return {lane,status:"COMMITTED",removed:1,hardOverdueBefore:0,receiptId:"one"}},
  readIndependentReceipt:async lane=>{acks++;ctrl.abort();return {lane,status:"VERIFIED_COMMIT",removed:1,hardOverdueBefore:0,receiptId:"one"}},
  readFreshStatus:async lane=>{statusReads++;return {lane,dueCount:2,hardOverdue:0}}
 };
 const result=await retentionTick(port,"research",{limit:1,maxBatches:8,signal:ctrl.signal});
 assert.equal(result.status,"RETENTION_REMAINS");assert.equal(result.removed,1);assert.equal(result.dueCount,2);
 assert.deepEqual([deletes,acks,statusReads],[1,1,1]);
 assert.equal((await retentionTick(port,"research",{limit:1,maxBatches:8,signal:ctrl.signal})).status,"RETENTION_STOPPED");
 assert.deepEqual([deletes,acks,statusReads],[1,1,1]);
});
test("F048: continuous loop does not retry a hidden critical PRE failure",async()=>{
 let attempts=0,waits=0;
 const result=await runLaneLoop({signal:new AbortController().signal,intervalMs:10,
  tick:async()=>{attempts++;return hidden({status:"PRE_TICK_COMPLETE",verified:1},"memberHeld",1)},
  wait:async()=>{waits++}});
 assert.equal(attempts,1);assert.equal(waits,0);
 assert.equal(result.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.equal(result.lastResult.status,"LANE_RESULT_INVALID_NO_REPLAY");
});

test("F048: malformed critical worker evidence fails closed in bounded and continuous mode",async()=>{
 const corrupt=[["unacknowledgedOutcomes","1"],["verifiedWithoutQueueAck",-1],["pendingExactReadback",Number.MAX_SAFE_INTEGER+1],["rosterRejected","0"],["dueCount",-1],["hardOverdue","0"],["initialHardOverdue","1"],["initialHardOverdue",-1],["executionAdmissionHold","true"],["deadlineEvidenceHold",1],["predeadlineUnproven",null],["deletionStopUnresolved",0]];
 for(const [key,value] of corrupt){
  const receipt={status:"NO_DUE_WORK",[key]:value};
  assert.equal(snapshotWorkerReceipt(receipt).status,"LANE_RESULT_INVALID_NO_REPLAY",key);
  let boundedCalls=0;
  const result=await runOneWakeLanes({signal:new AbortController().signal,lanes:{PRE:{tick:async()=>{boundedCalls++;return receipt;}}}});
  assert.equal(boundedCalls,1,key);
  assert.equal(result.lanes.PRE.status,"LANE_RESULT_INVALID_NO_REPLAY",key);
  assert.equal(result.status,"ONE_WAKE_RECONCILIATION_REQUIRED",key);
  let continuousCalls=0,waits=0;
  const ongoing=await runLaneLoop({signal:new AbortController().signal,intervalMs:100,tick:async()=>{continuousCalls++;return receipt;},wait:async()=>{waits++}});
  assert.equal(ongoing.status,"LANE_HOLD_RECONCILIATION_REQUIRED",key);
  assert.equal(ongoing.lastResult.status,"LANE_RESULT_INVALID_NO_REPLAY",key);
  assert.equal(continuousCalls,1,key);assert.equal(waits,0,key);
 }
 assert.equal(snapshotWorkerReceipt({status:"NO_DUE_WORK",dueCount:0,unacknowledgedOutcomes:0,executionAdmissionHold:false,initialHardOverdue:null}).status,"NO_DUE_WORK");
});

test("I413/T410: malformed SOURCE/PRE/POST activity evidence cannot masquerade as verified collection",async()=>{
 const invalid=[
  ["selected","2"],["selected",-1],["processed",Number.POSITIVE_INFINITY],
  ["processed",-1],["verified","1"],["verified",-1],
  ["removed","1"],["issued",1.5],["published",Number.NaN],
  ["insertAttempts",-1],["batches",2.5],["providerCalls","0"],
  ["databaseWrites",-1],["prearmVerified",1],["originalVerified","true"],
  ["providerResponseObserved","yes"],["outcomeAcknowledged",0]
 ];
 for(const [name,value] of invalid){
  const receipt={status:"PRE_TICK_COMPLETE",[name]:value};
  assert.equal(snapshotWorkerReceipt(receipt).status,"LANE_RESULT_INVALID_NO_REPLAY",name);
  let bounded=0,continuous=0;
  const wake=await runOneWakeLanes({signal:new AbortController().signal,
   lanes:{PRE:{tick:async()=>{bounded++;return receipt}}}});
  assert.equal(wake.lanes.PRE.status,"LANE_RESULT_INVALID_NO_REPLAY",name);
  assert.equal(wake.status,"ONE_WAKE_RECONCILIATION_REQUIRED",name);
  assert.equal(bounded,1,name);
  const loop=await runLaneLoop({signal:new AbortController().signal,
   intervalMs:100,tick:async()=>{continuous++;return receipt;},wait:async()=>{throw Error("must not repeat uncertain receipt")}});
  assert.equal(loop.status,"LANE_HOLD_RECONCILIATION_REQUIRED",name);
  assert.equal(loop.lastResult.status,"LANE_RESULT_INVALID_NO_REPLAY",name);
  assert.equal(continuous,1,name);
 }
 for(const receipt of [
  {status:"COLLECTION_TICK_COMPLETE",selected:1,processed:2},
  {status:"PRE_TICK_COMPLETE",selected:2,processed:1,verified:2}
 ]){
  assert.equal(snapshotWorkerReceipt(receipt).status,"LANE_RESULT_INVALID_NO_REPLAY");
 }
 for(const valid of [
  {status:"PRE_FRAGMENT_VERIFIED",verified:true,originalVerified:false},
  {status:"PRE_TICK_COMPLETE",selected:2,processed:2,verified:1,issued:1,published:1},
  {status:"COLLECTION_TICK_COMPLETE",selected:2,processed:1,providerCalls:1,providerResponseObserved:false}
 ])assert.equal(snapshotWorkerReceipt(valid).status,valid.status);
});

test("I415/T412: boolean per-member verified cannot masquerade as selected/processed aggregate scientific rows",async()=>{
 for(const aggregate of [
  {status:"PRE_TICK_COMPLETE",selected:1,processed:1,verified:true},
  {status:"POST_TICK_COMPLETE",processed:1,verified:true},
  {status:"POST_SETTLEMENT_TICK_COMPLETE",selected:1,verified:false}
 ]){
  assert.equal(snapshotWorkerReceipt(aggregate).status,"LANE_RESULT_INVALID_NO_REPLAY");
  let calls=0;
  const wake=await runOneWakeLanes({signal:new AbortController().signal,
   lanes:{PRE:{tick:async()=>{calls++;return aggregate}}}});
  assert.equal(wake.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
  assert.equal(wake.lanes.PRE.status,"LANE_RESULT_INVALID_NO_REPLAY");
  assert.equal(calls,1);
 }
 const member={status:"PRE_FRAGMENT_VERIFIED",verified:true,originalVerified:false};
 assert.equal(snapshotWorkerReceipt(member).verified,true);
 assert.equal(snapshotWorkerReceipt({status:"PRE_TICK_COMPLETE",selected:2,processed:2,verified:1}).verified,1);
});
