import test from "node:test";
import assert from "node:assert/strict";
import {createDisposableSupplementalExpiryTick} from "../server/collection/supplemental-expiry-fixture.mjs";
const clock=new Date("2026-12-17T02:00:00.000Z");
const sig=()=>new AbortController().signal;
const cfg=(readerPool,retentionPool,signal=sig())=>({
 readerPool,retentionPool,studyId:"offline-only",limit:4,signal
});
const reader=(counts,stopped=false)=>({query:async(sql,params)=>{
 assert.equal(sql,"SELECT * FROM uv022_test.read_unclaimed_supplemental_expiry_status($1)");
 assert.deepEqual(params,["offline-only"]);
 return {rowCount:1,rows:[{due_count:counts.shift(),deletion_stop:stopped,observed_at:clock}]};
}});
test("S040/F015: one existing retention callback removes bounded unclaimed source plans and independently verifies aggregate readback",async()=>{
 let writes=0;
 const read=reader([2,0]),write={query:async(sql,params)=>{
  writes++;assert.equal(sql,"SELECT uv022_test.retire_unclaimed_supplemental_plans($1,$2) AS removed");
  assert.deepEqual(params,["offline-only",4]);
  return {rowCount:1,rows:[{removed:2}]};
 }};
 const tick=createDisposableSupplementalExpiryTick(cfg(read,write));
 const out=await tick();
 assert.equal(out.status,"SUPPLEMENTAL_EXPIRY_VERIFIED");
 assert.equal(out.removed,2);
 assert.equal(out.initialHardOverdue,2);
 assert.equal(out.deadlineEvidenceHold,true);
 assert.equal(out.releaseReady,false);
 assert.equal(out.providerCalls,0);
 assert.equal(writes,1);
});
test("S040: clean no-due or independent deletion STOP never opens writer",async()=>{
 let writes=0;
 const w={query:async()=>{writes++;throw Error("must not write")}};
 for(const [counts,stopped,expected] of [[[0],false,"NO_DUE_WORK"],
  [[2],true,"SUPPLEMENTAL_EXPIRY_STOP_HELD"]]){
  const result=await createDisposableSupplementalExpiryTick(cfg(reader(counts,stopped),w))();
  assert.equal(result.status,expected);
 }
 assert.equal(writes,0);
});
test("F048: ambiguous write ACK or readback freezes the exact worker, no repeated mutation",async()=>{
 let writes=0;
 const w={query:async()=>{writes++;throw Error("lost ACK")}};
 const tick=createDisposableSupplementalExpiryTick(cfg(reader([1]),w));
 assert.equal((await tick()).status,"SUPPLEMENTAL_EXPIRY_UNKNOWN_NO_REPLAY");
 assert.equal((await tick()).status,"SUPPLEMENTAL_EXPIRY_UNKNOWN_NO_REPLAY");
 assert.equal(writes,1);
 const bad=createDisposableSupplementalExpiryTick(cfg(reader([3,3]),{
  query:async()=>({rowCount:1,rows:[{removed:1}]})}));
 assert.equal((await bad()).status,"SUPPLEMENTAL_EXPIRY_READBACK_UNVERIFIED_NO_REPLAY");
 assert.equal((await bad()).status,"SUPPLEMENTAL_EXPIRY_UNKNOWN_NO_REPLAY");
});
test("C+D: no shared role, missing clock, excessive limit or cancelled signal starts no deletion",async()=>{
 const r=reader([1]),w={query:async()=>{throw Error("unreachable")}};
 assert.throws(()=>createDisposableSupplementalExpiryTick(cfg(r,r)),/CONFIG/);
 assert.throws(()=>createDisposableSupplementalExpiryTick({...cfg(r,w),limit:65}),/CONFIG/);
 const c=new AbortController();c.abort();
 const stopped=await createDisposableSupplementalExpiryTick(cfg(r,w,c.signal))();
 assert.equal(stopped.status,"SUPPLEMENTAL_EXPIRY_STOPPED");
});
