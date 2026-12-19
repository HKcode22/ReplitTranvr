import {test} from "node:test";
import assert from "node:assert/strict";
import {retentionTick,runRetentionWorker} from "../server/collection/worker.mjs";
const signal=new AbortController().signal;
test("F015/W067: an independent deletion receipt may count exactly once per bounded retention wake",async()=>{
 const receipts=["receipt-a","receipt-b"],observed=[];
 let writes=0;
 const result=await retentionTick({
  retireDueOnce:async lane=>{const receiptId=receipts[writes++];return receiptId?
   {lane,status:"COMMITTED",removed:2,receiptId,hardOverdueBefore:0}:
   {lane,status:"NO_DUE_DELETE",removed:0,receiptId:null,hardOverdueBefore:0}},
  readIndependentReceipt:async(lane,receiptId)=>{observed.push(receiptId);
   return {lane,status:"VERIFIED_COMMIT",receiptId,removed:2,hardOverdueBefore:0}},
  readFreshStatus:async lane=>({lane,dueCount:0,hardOverdue:0})
 },"private",{limit:2,maxBatches:3,signal});
 assert.equal(result.status,"NO_DUE_WORK");
 assert.equal(result.removed,4);assert.equal(result.batches,2);
 assert.deepEqual(observed,receipts);
});
test("F015/W067/F048: a repeated independently verified deletion receipt cannot be counted twice or trigger a retry",async()=>{
 let mutations=0,reads=0,statusReads=0;
 const result=await retentionTick({
  retireDueOnce:async lane=>{mutations++;return {lane,status:"COMMITTED",
   receiptId:"single-replayed-receipt",removed:2,hardOverdueBefore:0}},
  readIndependentReceipt:async(lane,receiptId)=>{reads++;return {lane,status:"VERIFIED_COMMIT",
   receiptId,removed:2,hardOverdueBefore:0}},
  readFreshStatus:async lane=>{statusReads++;return {lane,dueCount:0,hardOverdue:0}}
 },"primary",{limit:2,maxBatches:4,signal});
 assert.equal(result.status,"UNVERIFIED_DELETE_NO_REPLAY");
 assert.equal(result.removed,2,"reused receipt must not fabricate a second physical deletion");
 assert.equal(result.batches,1);
 assert.equal(mutations,2,"unknown second mutation is held without replay");
 assert.equal(reads,1,"do not reread an old receipt as new evidence");
 assert.equal(statusReads,0);
});
test("retention binds independent readback to the original ACK before awaiting it",async()=>{
 const ack={lane:"primary",status:"COMMITTED",receiptId:"original",removed:2,hardOverdueBefore:1};
 const reads=[];let writes=0;
 const result=await retentionTick({
  retireDueOnce:async()=>{writes++;return ack},
  readIndependentReceipt:async(lane,id)=>{
   reads.push(id);Object.assign(ack,{receiptId:"substitute",removed:1,hardOverdueBefore:0});
   return {...ack,lane,status:"VERIFIED_COMMIT"};
  },
  readFreshStatus:async()=>{throw Error("unexpected status read")}
 },"primary",{limit:2,maxBatches:3,signal});
 assert.deepEqual(reads,["original"]);assert.equal(writes,1);
 assert.equal(result.status,"UNVERIFIED_DELETE_NO_REPLAY");
 assert.equal(result.removed,0);assert.equal(result.initialHardOverdue,1);
});
test("retention refuses accessor and hidden critical evidence without evaluating getters",async()=>{
 let getters=0,reads=0,writes=0;
 const ack={lane:"primary",status:"COMMITTED",removed:1,hardOverdueBefore:0,
  get receiptId(){getters++;return "id"}};
 const port={retireDueOnce:async()=>{writes++;return ack},
  readIndependentReceipt:async()=>{reads++;throw Error("unexpected read")}};
 assert.equal((await retentionTick(port,"primary",{limit:1,maxBatches:2,signal})).status,"UNKNOWN_DELETE_NO_REPLAY");
 assert.equal(getters,0);assert.equal(reads,0);assert.equal(writes,1);
 const hidden={lane:"primary",status:"VERIFIED_COMMIT",removed:1,hardOverdueBefore:0};
 Object.defineProperty(hidden,"receiptId",{value:"id",enumerable:false});
 const result=await retentionTick({retireDueOnce:async()=>({lane:"primary",status:"COMMITTED",receiptId:"id",removed:1,hardOverdueBefore:0}),
  readIndependentReceipt:async()=>hidden},"primary",{limit:1,maxBatches:2,signal});
 assert.equal(result.status,"UNVERIFIED_DELETE_NO_REPLAY");assert.equal(result.removed,0);
});
test("continuous retention holds a replayed receipt across productive and idle wakes",{timeout:3000},async()=>{
 const controller=new AbortController(),reports=[];let writes=0,reads=0;
 const result=await runRetentionWorker({lane:"primary",limit:1,maxBatches:1,intervalMs:1,signal:controller.signal,
  report:r=>reports.push(r.status),port:{
   retireDueOnce:async lane=>++writes===2?
    {lane,status:"NO_DUE_DELETE",receiptId:null,removed:0,hardOverdueBefore:0}:
    {lane,status:"COMMITTED",receiptId:"same",removed:1,hardOverdueBefore:0},
   readIndependentReceipt:async(lane,receiptId)=>{reads++;return {lane,receiptId,status:"VERIFIED_COMMIT",removed:1,hardOverdueBefore:0}},
   readFreshStatus:async lane=>({lane,dueCount:writes===1?1:0,hardOverdue:0})
  }});
 assert.deepEqual(reports,["RETENTION_REMAINS","NO_DUE_WORK","UNVERIFIED_DELETE_NO_REPLAY"]);
 assert.equal(result.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.equal(result.lastResult.removed,0);assert.equal(writes,3);assert.equal(reads,1);
});
