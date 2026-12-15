import {test} from "node:test";
import assert from "node:assert/strict";
import {collectionTick,runCollectionWorker,preservationTick,newPreScan} from "../server/collection/worker.mjs";
const signal=()=>new AbortController().signal;
function port(ids,states={}){
 const requested=[],reserved=[];
 return {requested,reserved,port:{
  readDueOriginals:async limit=>ids.slice(0,limit).map(opportunityId=>({opportunityId})),
  forOpportunity:async({opportunityId:id})=>({
   reserveOriginalOnce:async()=>{reserved.push(id);if(states[id]==="unknown")throw Error("uncertain");return {opportunityId:id,attemptId:id,status:states[id]??"RESERVED_COMMITTED"}},
   requestOriginalOnce:async c=>{requested.push(id);return {...c,httpStatus:204}},
   recordOutcomeOnce:async(c,o)=>({...c,status:"COMMITTED",classification:o.classification})
  })
 }};
}
test("F003/F010/F034 S019: bounded due originals process valid peers even if another is refused",async()=>{
 const f=port(["expired","good","other"],{expired:"OUTSIDE_ORIGINAL_WINDOW"});
 const x=await collectionTick(f.port,{limit:3,parallelism:1,signal:signal()});
 assert.deepEqual(f.reserved,["expired","good","other"]);assert.deepEqual(f.requested,["good","other"]);
 assert.deepEqual(x,{status:"COLLECTION_TICK_COMPLETE",selected:3,processed:3,outcomes:{OUTSIDE_ORIGINAL_WINDOW:1,PROVIDER_NO_CONTENT:2}});
});
test("F048 S019: unknown reservation halts only subsequent paid groups, no replay",async()=>{
 const f=port(["unknown","peer","later"],{unknown:"unknown"});
 const x=await collectionTick(f.port,{limit:3,parallelism:2,signal:signal()});
 assert.equal(x.status,"PAID_LANE_RESERVATION_UNKNOWN_NO_REPLAY");assert.deepEqual(f.reserved,["unknown","peer"]);assert.deepEqual(f.requested,["peer"]);
});
test("F003 S024: duplicate/oversized due selection refused before reservation, known empty and read-only failure distinct",async()=>{
 const f=port(["same","same"]);const x=await collectionTick(f.port,{limit:2,parallelism:1,signal:signal()});
 assert.equal(x.status,"DUE_SELECTION_INVALID_NO_REPLAY");assert.deepEqual(f.reserved,[]);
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
 assert.equal((await preservationTick(p,cfg,scan)).status,"NO_DUE_WORK");
 assert.equal((await preservationTick(p,cfg,scan)).outcomes.PRE_COMMIT_UNKNOWN_NO_REPLAY,1);
 assert.deepEqual(writes,["q0","q1","q2"]);
 rows[0].packetId=pid;
 assert.equal((await preservationTick(p,cfg,scan)).status,"NO_DUE_WORK");
 assert.equal((await preservationTick(p,cfg,scan)).verified,1);
 assert.deepEqual(writes,["q0","q1","q2"]);
});
