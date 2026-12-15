import {test} from "node:test";
import assert from "node:assert/strict";
import {collectionTick,runCollectionWorker} from "../server/collection/worker.mjs";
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
