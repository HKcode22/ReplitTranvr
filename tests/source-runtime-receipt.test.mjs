import {test} from "node:test";
import assert from "node:assert/strict";
import {isAcknowledgedSourceNoContent} from "../scripts/uv022-source-runtime.mjs";

const valid=()=>({status:"PROVIDER_NO_CONTENT",httpStatus:204,
 outcomeAcknowledged:true,originalVerified:false});

test("F003/F048: acknowledged original HTTP 204 is the only verified SOURCE no-content report",()=>{
 assert.equal(isAcknowledgedSourceNoContent(valid()),true);
 for(const invalid of [null,{},Object.create(null),{...valid(),httpStatus:200},
  {...valid(),outcomeAcknowledged:false},{...valid(),originalVerified:true},
  {...valid(),status:"OUTCOME_ACK_UNKNOWN_NO_REPLAY"}])
  assert.equal(isAcknowledgedSourceNoContent(invalid),false);
});

test("F048/S014: inherited, hidden or accessor-bearing SOURCE fields cannot suppress PRE",()=>{
 const inherited=Object.assign(Object.create({status:"PROVIDER_NO_CONTENT"}),{
  httpStatus:204,outcomeAcknowledged:true,originalVerified:false});
 let reads=0;
 const accessor={...valid()};
 Object.defineProperty(accessor,"outcomeAcknowledged",{enumerable:true,get(){reads++;return true}});
 const hidden={...valid()};
 Object.defineProperty(hidden,"httpStatus",{enumerable:false,value:204});
 const wrongPrototype=Object.assign(Object.create({unsafe:true}),valid());
 for(const sample of [inherited,accessor,hidden,wrongPrototype])
  assert.equal(isAcknowledgedSourceNoContent(sample),false);
 assert.equal(reads,0,"no user-supplied property getter may assert a no-content receipt");
});

test("F048: exact, additional ordinary diagnostic fields do not invalidate acknowledged 204",()=>{
 const sample={...valid(),classification:"PROVIDER_NO_CONTENT",providerCalls:1,
  providerResponseObserved:true,scientificPreVerified:false};
 assert.equal(isAcknowledgedSourceNoContent(sample),true);
});
