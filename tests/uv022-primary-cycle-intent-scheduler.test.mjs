import {test} from "node:test";
import assert from "node:assert/strict";
import {deriveCycleOneWakeSlots,decideWake,sendApprovedIntentOnce} from "../scripts/uv022-primary-cycle-intent-scheduler.mjs";
function fixture(){
 const plans=new Map(),days=[];
 for(let d=1;d<=31;d++){
  const at=Date.UTC(2027,0,d,12,0);
  const key="phase6-source-day-"+String(d).padStart(2,"0")+".json";
  plans.set(key,JSON.stringify({runDayIndex:d,templates:[
   {scheduledRequestUtc:new Date(at).toISOString()},
   {scheduledRequestUtc:new Date(at).toISOString()}]}));
  days.push({templateCount:2});
 }
 return {plans,audit:{status:"CYCLE1_FROZEN_SCHEDULE_BYTES_MATCH_REFERENCE_ONLY",
  parentDays:31,days}};
}
test("exact planned slots de-duplicate repeated original queries",()=>{
 const {plans,audit}=fixture();const slots=deriveCycleOneWakeSlots(audit,n=>plans.get(n));
 assert.equal(slots.length,62); // early + due for each of the 31 dates
 assert.equal(slots[0].type,"EARLY");assert.equal(slots[1].type,"DUE");
});
test("no retrospective replay or second dispatch within same slot",()=>{
 const {plans,audit}=fixture();const slots=deriveCycleOneWakeSlots(audit,n=>plans.get(n));
 const due=slots[1],taken=new Set([slots[0].id,due.id]);
 assert.equal(decideWake(slots,due.atMs+1000,taken),null);
 assert.equal(decideWake(slots,due.atMs+121000,new Set()),null);
});
test("no branch SHA readback means zero dispatch",async()=>{
 const calls=[];
 await assert.rejects(()=>sendApprovedIntentOnce({code:"a".repeat(40),token:"test_".repeat(7),
  fetcher:async(url,init)=>{calls.push({url,method:init.method});return {ok:true,json:async()=>({object:{sha:"b".repeat(40)}})};}}),/BRANCH_SHA_DRIFT/);
 assert.deepEqual(calls.map(x=>x.method),["GET"]);
});
test("accepted GH response cannot masquerade as paid or custody",async()=>{
 const calls=[];
 const out=await sendApprovedIntentOnce({code:"a".repeat(40),token:"test_".repeat(7),
  fetcher:async(url,init)=>{calls.push({url,method:init.method});
   return init.method==="GET"?{ok:true,json:async()=>({object:{sha:"a".repeat(40)}})}:
    {ok:true,json:async()=>({workflow_run_id:1234567})};}});
 assert.equal(calls.length,2);assert.equal(out.paidGo,false);
 assert.equal(out.providerCalls,0);assert.equal(out.status,"ROOT_INTENT_ACK_NOT_CHILD_EXECUTION_NOT_PAID");
});
