import test from "node:test";
import assert from "node:assert/strict";
import {laterRecordsOk,laterProofsOk} from "../server/collection/later-producer.mjs";

test("the record producer does not report success when part of its work was not done",()=>{
 const packets={failedShards:0,unreadable:0,truncated:0},receipts={held:0,unstored:0},proofs={held:0,unstored:0,unreadableProof:0,withoutReceipt:0};
 assert.equal(laterRecordsOk(packets,receipts),true);
 assert.equal(laterProofsOk(proofs),true);
 for(const key of Object.keys(packets))assert.equal(laterRecordsOk({...packets,[key]:1},receipts),false,key);
 for(const key of Object.keys(receipts))assert.equal(laterRecordsOk(packets,{...receipts,[key]:1}),false,key);
 for(const key of Object.keys(proofs))assert.equal(laterProofsOk({...proofs,[key]:1}),false,key);
});
