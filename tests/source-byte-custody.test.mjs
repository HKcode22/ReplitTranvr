import {test} from "node:test";
import assert from "node:assert/strict";
import {copyBoundedSourceBytes,snapshotReviewedSupplementalReceipt} from "../server/collection/receipt.mjs";

test("source byte snapshots use intrinsic bounds and ignore caller copy methods",()=>{
 const input=Buffer.from("original");let called=0;
 input.valueOf=()=>{called++;return Buffer.from("other")};
 Object.defineProperty(input,"length",{value:1});
 const copy=copyBoundedSourceBytes(input,8);
 assert.equal(copy.toString(),"original");
 assert.equal(copyBoundedSourceBytes(input,7),null);
 assert.equal(copyBoundedSourceBytes(Buffer.alloc(0),8),null);
 assert.equal(copyBoundedSourceBytes(new Proxy(input,{}),8),null);
 const receipt=snapshotReviewedSupplementalReceipt({historyBytes:input});
 assert.equal(receipt.historyBytes.toString(),"original");
 input.fill(0);assert.equal(copy.toString(),"original");assert.equal(called,0);
});
