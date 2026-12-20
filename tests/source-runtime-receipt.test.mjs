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

test("I408/T405: an optional UV022 source binding selects a single executor before any paid attempt",async()=>{
 const {selectUv022StoredSourceRoute}=await import("../scripts/uv022-source-runtime.mjs");
 const body=Buffer.from('{"reviewed":true}').toString('base64');
 const full={UV022_PROTECTED_ROLE_PLAN_BASE64:body,UV022_PROTECTED_ROLE_PLAN_SHA256:'a'.repeat(64)};
 assert.equal(selectUv022StoredSourceRoute({}, {stored:true}),"EXISTING_SIGNED_SOURCE");
 assert.equal(selectUv022StoredSourceRoute({UV022_PROTECTED_ROLE_PLAN_BASE64:'',UV022_PROTECTED_ROLE_PLAN_SHA256:''},{stored:true}),"EXISTING_SIGNED_SOURCE");
 assert.equal(selectUv022StoredSourceRoute(full,{stored:true}),"UV022_PROTECTED_SOURCE");
 for(const [config,gate] of [
  [{UV022_PROTECTED_ROLE_PLAN_BASE64:body},{stored:true}],
  [{UV022_PROTECTED_ROLE_PLAN_SHA256:full.UV022_PROTECTED_ROLE_PLAN_SHA256},{stored:true}],
  [full,{stored:false}],[full,{}],
  [{...full,UV022_PROTECTED_ROLE_PLAN_SHA256:'wrong'},{stored:true}],
  [{...full,UV022_PROTECTED_ROLE_PLAN_BASE64:'!invalid!'},{stored:true}]
 ])assert.throws(()=>selectUv022StoredSourceRoute(config,gate),/PROTECTED_SOURCE_PLAN_INCOMPLETE_NO_FALLBACK/);
});
