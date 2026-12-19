import {test} from "node:test";
import assert from "node:assert/strict";
import {retentionTick} from "../server/collection/worker.mjs";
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
