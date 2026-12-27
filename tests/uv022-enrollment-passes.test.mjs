import {test} from "node:test";
import assert from "node:assert/strict";
import {runEnrollmentPasses} from "../scripts/uv022-prepare-runtime.mjs";

const live=()=>new AbortController().signal;
const script=(...results)=>{let i=0;const tick=async()=>results[Math.min(i++,results.length-1)];tick.calls=()=>i;return tick};
const ok=(over={})=>({status:"ENROLLMENT_TICK_COMPLETE",processed:4,newlyRegistered:4,uncertain:0,...over});

test("enrollment keeps going until every live group of records has been read",async()=>{
 const tick=script(ok({rosterDeferredShards:8,rosterSelectedShards:4}),ok(),ok());
 const r=await runEnrollmentPasses(tick,live());
 assert.equal(tick.calls(),3);assert.equal(r.newlyRegistered,12);assert.equal(r.status,"ENROLLMENT_TICK_COMPLETE");
 const many=script(ok({rosterDeferredShards:500,rosterSelectedShards:4}));
 await runEnrollmentPasses(many,live());assert.equal(many.calls(),8);
});

test("a held record is still reported but does not starve the other groups",async()=>{
 const tick=script(ok({status:"ENROLLMENT_TICK_PARTIAL_REVIEW_HOLD",rosterDeferredShards:4,rosterSelectedShards:4}),ok());
 const r=await runEnrollmentPasses(tick,live());
 assert.equal(tick.calls(),2);assert.equal(r.status,"ENROLLMENT_TICK_PARTIAL_REVIEW_HOLD");assert.equal(r.processed,8);
});

test("an unconfirmed write or a failed check ends the run",async()=>{
 for(const over of [{uncertain:1,status:"ENROLLMENT_UNCERTAIN"},{status:"ENROLLMENT_COMMISSIONING_REQUIRED"},{uncertain:1}]){
  const tick=script(ok({rosterDeferredShards:8,rosterSelectedShards:4,...over}));
  await runEnrollmentPasses(tick,live());assert.equal(tick.calls(),1,JSON.stringify(over));
 }
 const stopped=new AbortController();stopped.abort();
 const tick=script(ok());
 assert.equal((await runEnrollmentPasses(tick,stopped.signal)).status,"ENROLLMENT_STOPPED");assert.equal(tick.calls(),0);
});
