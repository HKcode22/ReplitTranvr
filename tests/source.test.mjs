import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {collectOriginalOnce} from "../server/collection/source.mjs";
function fixture(overrides={}){
 const events=[],claim={opportunityId:"q1",attemptId:"a1",status:"RESERVED_COMMITTED"};
 const counts={originalId:"original1",originalSha256:createHash("sha256").update("synthetic exact original").digest("hex"),memberCount:12,eligibleCount:8,enqueuedCount:8};
 const port={
  reserveOriginalOnce:async()=>{events.push("reserve");return claim},
  requestOriginalOnce:async()=>{events.push("request");return {...claim,httpStatus:200,body:Buffer.from("synthetic exact original")}},
  recordOutcomeOnce:async(c,o)=>{events.push("outcome");return {...c,status:"COMMITTED",httpStatus:o.httpStatus,classification:o.classification}},
  bindOriginalAndEnqueueOnce:async()=>{events.push("atomic bind+enqueue");return {...claim,...counts,status:"COMMITTED"}},
  readIndependentOriginalAndEnrollment:async()=>{events.push("independent readback");return {...claim,...counts,status:"VERIFIED_COMMIT"}},
  ...overrides
 };return {port,events,claim,counts};
}
test("F026 W064/W066: one SOURCE request atomically registers every eligible PRE candidate, not scientific completion",async()=>{
 const {port,events}=fixture();const result=await collectOriginalOnce("q1",port);
 assert.deepEqual(events,["reserve","request","atomic bind+enqueue","independent readback"]);
 assert.deepEqual(result,{status:"ORIGINAL_BOUND_PRE_WORK_REGISTERED",originalVerified:true,memberCount:12,eligibleCount:8,enqueuedCount:8,scientificPreVerified:false,httpStatus:200,providerResponseObserved:true});
});
test("F003 F010 F015: overdue retention, budget, STOP and prior claims never reach a provider",async()=>{
 for(const status of ["HOLD_OVERDUE_RETENTION","HOLD_BUDGET","HOLD_SCOPE_OR_STOP","HOLD_NO_REPLAY","OUTSIDE_ORIGINAL_WINDOW","HOLD_POST_SCOPE","RESERVATION_PREFLIGHT_UNAVAILABLE"]){
  const {port,events}=fixture({reserveOriginalOnce:async()=>({opportunityId:"q1",status})});
  assert.equal((await collectOriginalOnce("q1",port)).status,status);assert.deepEqual(events,[]);
 }
});
test("F003 F017 S018: 204, 429, auth, 5xx are accounted without pretending to preserve data",async()=>{
 for(const [httpStatus,status] of [[204,"PROVIDER_NO_CONTENT"],[429,"PROVIDER_RATE_LIMIT"],[401,"PROVIDER_AUTH_REJECTION"],[403,"PROVIDER_AUTH_REJECTION"],[503,"PROVIDER_SERVER_ERROR"]]){
  const f=fixture();f.port.requestOriginalOnce=async()=>{f.events.push("request");return {...f.claim,httpStatus}};
  const result=await collectOriginalOnce("q1",f.port);assert.equal(result.status,status);assert.equal(result.httpStatus,httpStatus);assert.equal(result.providerResponseObserved,true);assert.equal(result.outcomeAcknowledged,true);assert.equal(result.originalVerified,false);assert.equal(result.scientificPreVerified,false);assert.deepEqual(f.events,["reserve","request","outcome"]);
 }
});
test("F026 F048: successful HTTP with zero or partial enrollment is not a verified original chain",async()=>{
 const f=fixture();f.port.bindOriginalAndEnqueueOnce=async()=>({...f.claim,...f.counts,status:"COMMITTED",enqueuedCount:0});
 assert.equal((await collectOriginalOnce("q1",f.port)).status,"ORIGINAL_OR_ENROLLMENT_UNVERIFIED_NO_REPLAY");
 assert.deepEqual(f.events,["reserve","request"]);
});
test("F048: unknown reservation, request, write and readback never retry or claim success",async()=>{
 const stages=[["reserveOriginalOnce","RESERVATION_UNKNOWN_NO_REPLAY"],["requestOriginalOnce","REQUEST_UNCERTAIN_NO_REPLAY"],["bindOriginalAndEnqueueOnce","PERSISTENCE_UNCERTAIN_NO_REPLAY"],["readIndependentOriginalAndEnrollment","ORIGINAL_READBACK_UNVERIFIED_NO_REPLAY"]];
 for(const [method,status] of stages){
  const f=fixture();let calls=0;
  f.port[method]=async()=>{calls++;throw Error("synthetic uncertain ACK")};
  // A lost writer acknowledgement without a committed original must not
  // be rescued by a fixture reader that blindly fabricates VERIFIED_COMMIT.
  if(method==="bindOriginalAndEnqueueOnce")
   f.port.readIndependentOriginalAndEnrollment=async()=>{throw Error("no durable original")};
  assert.equal((await collectOriginalOnce("q1",f.port)).status,status);
  assert.equal(calls,1);
 }
});
test("F026/F048: foreign response, malformed original and mismatched independent readback stay unresolved",async()=>{
 const a=fixture();a.port.requestOriginalOnce=async()=>({...a.claim,attemptId:"other",httpStatus:200,body:Buffer.from("test")});assert.equal((await collectOriginalOnce("q1",a.port)).status,"RESPONSE_SCOPE_UNRESOLVED_NO_REPLAY");
 const b=fixture();b.port.requestOriginalOnce=async()=>({...b.claim,httpStatus:200,body:Buffer.alloc(0)});assert.equal((await collectOriginalOnce("q1",b.port)).status,"MALFORMED_ORIGINAL_NO_REPLAY");
 const c=fixture();c.port.readIndependentOriginalAndEnrollment=async()=>({...c.claim,...c.counts,originalId:"other",status:"VERIFIED_COMMIT"});assert.equal((await collectOriginalOnce("q1",c.port)).status,"ORIGINAL_READBACK_UNVERIFIED_NO_REPLAY");
});
test("F003/F017/F048: contradictory dispatch hold and observed HTTP never reach SOURCE binding or outcome acknowledgement",async()=>{
 for(const httpStatus of [200,204,503]){
  const f=fixture();f.port.requestOriginalOnce=async()=>{
   f.events.push("request");
   return {...f.claim,status:"HOLD_SCOPE_OR_STOP",httpStatus,
    ...(httpStatus===200?{body:Buffer.from("synthetic exact original")}:{})};
  };
  const got=await collectOriginalOnce("q1",f.port);
  assert.equal(got.status,"RESPONSE_SCOPE_UNRESOLVED_NO_REPLAY");
  assert.equal(got.originalVerified,false);
  assert.deepEqual(f.events,["reserve","request"],"no second paid call, storage or false HTTP receipt");
 }
});
test("F003/F026: genuinely empty eligible set is distinct from enrollment failure",async()=>{
 const f=fixture();const counts={...f.counts,eligibleCount:0,enqueuedCount:0};f.port.bindOriginalAndEnqueueOnce=async()=>({...f.claim,...counts,status:"COMMITTED"});f.port.readIndependentOriginalAndEnrollment=async()=>({...f.claim,...counts,status:"VERIFIED_COMMIT"});
 const result=await collectOriginalOnce("q1",f.port);assert.equal(result.originalVerified,true);assert.equal(result.enqueuedCount,0);assert.equal(result.scientificPreVerified,false);
});
test("F048: failed provider outcome write is not silently marked complete",async()=>{
 const f=fixture();f.port.requestOriginalOnce=async()=>({...f.claim,httpStatus:204});let writes=0;f.port.recordOutcomeOnce=async()=>{writes++;throw Error("uncertain outcome ACK")};
 assert.deepEqual(await collectOriginalOnce("q1",f.port),{status:"OUTCOME_ACK_UNKNOWN_NO_REPLAY",originalVerified:false,classification:"PROVIDER_NO_CONTENT",httpStatus:204,providerResponseObserved:true,scientificPreVerified:false,outcomeAcknowledged:false});assert.equal(writes,1);
});

test("F026/F048: correct counts with substituted original bytes fail independent readback",async()=>{const f=fixture();f.port.readIndependentOriginalAndEnrollment=async()=>({...f.claim,...f.counts,originalSha256:"0".repeat(64),status:"VERIFIED_COMMIT"});assert.equal((await collectOriginalOnce("q1",f.port)).status,"ORIGINAL_READBACK_UNVERIFIED_NO_REPLAY")});

test("F003/F010: known final dispatch refusal is not an uncertain provider call",async()=>{const f=fixture();f.port.requestOriginalOnce=async()=>({...f.claim,status:"OUTSIDE_ORIGINAL_WINDOW"});assert.equal((await collectOriginalOnce("q1",f.port)).status,"OUTSIDE_ORIGINAL_WINDOW");assert.deepEqual(f.events,["reserve"])});

test("F017/F048 S018: acknowledgement of a different HTTP code is not the observed outcome",async()=>{
 const f=fixture();f.port.requestOriginalOnce=async()=>({...f.claim,httpStatus:401});let writes=0;
 f.port.recordOutcomeOnce=async(c,o)=>{writes++;assert.equal(o.httpStatus,401);return {...c,status:"COMMITTED",httpStatus:403,classification:o.classification}};
 const result=await collectOriginalOnce("q1",f.port);
 assert.equal(result.status,"OUTCOME_ACK_UNKNOWN_NO_REPLAY");assert.equal(result.httpStatus,401);assert.equal(result.classification,"PROVIDER_AUTH_REJECTION");assert.equal(result.outcomeAcknowledged,false);assert.equal(result.originalVerified,false);assert.equal(writes,1);
});

test("F048: mixed split-role SOURCE adapters never silently fall back to legacy persistence",async()=>{
 for(const missing of ["bindOriginalOnce","readIndependentOriginal"]){
  const f=fixture();let writes=0,reads=0;
  f.port.bindOriginalOnce=async()=>{writes++;return {status:"COMMITTED"}};
  f.port.readIndependentOriginal=async()=>{reads++;return {status:"VERIFIED_COMMIT"}};
  delete f.port[missing];
  const result=await collectOriginalOnce("q1",f.port);
  assert.equal(result.status,"ORIGINAL_BINDING_UNAVAILABLE_NO_REPLAY");
  assert.equal(result.originalVerified,false);
  assert.deepEqual(f.events,[]); // invalid adapter spends zero provider credits
  assert.equal(writes,0);assert.equal(reads,0);
 }
});

test("F026/F048: split-role SOURCE verifies an uncertain commit by independent exact readback",async()=>{
 const f=fixture();
 f.port.bindOriginalOnce=async(c,body)=>{
  f.events.push("split bind");
  assert.equal(body.toString("utf8"),"synthetic exact original");
  return {...c,status:"COMMIT_UNCERTAIN",originalId:f.counts.originalId,originalSha256:f.counts.originalSha256,memberCount:12,enrollmentPending:true};
 };
 f.port.readIndependentOriginal=async c=>{
  f.events.push("split readback");
  return {...c,status:"VERIFIED_COMMIT",originalId:f.counts.originalId,originalSha256:f.counts.originalSha256,memberCount:12,enrollmentPending:true};
 };
 const result=await collectOriginalOnce("q1",f.port);
 assert.deepEqual(result,{status:"ORIGINAL_BOUND_ENROLLMENT_PENDING",originalVerified:true,memberCount:12,enrollmentPending:true,scientificPreVerified:false,httpStatus:200,providerResponseObserved:true});
 assert.deepEqual(f.events,["reserve","request","split bind","split readback"]);
});

test("F048: split-role SOURCE never certifies contradictory independent custody after uncertain commit",async()=>{
 for(const changed of ["originalSha256","originalId","memberCount","enrollmentPending","attemptId"]){
  const f=fixture();let readbacks=0;
  f.port.bindOriginalOnce=async c=>({...c,status:"COMMIT_UNCERTAIN",originalId:f.counts.originalId,originalSha256:f.counts.originalSha256,memberCount:12,enrollmentPending:true});
  f.port.readIndependentOriginal=async c=>{
   readbacks++;
   const row={...c,status:"VERIFIED_COMMIT",originalId:f.counts.originalId,originalSha256:f.counts.originalSha256,memberCount:12,enrollmentPending:true};
   return {...row,[changed]:changed==="memberCount"?11:changed==="enrollmentPending"?false:"mismatch"};
  };
  const result=await collectOriginalOnce("q1",f.port);
  assert.equal(result.status,"ORIGINAL_READBACK_UNVERIFIED_NO_REPLAY",changed);
  assert.equal(result.originalVerified,false);
  assert.equal(readbacks,1);
  assert.deepEqual(f.events,["reserve","request"]);
 }
});

test("F048: absent combined SOURCE writer or independent readback never reserves or contacts provider",async()=>{
 for(const missing of ["bindOriginalAndEnqueueOnce","readIndependentOriginalAndEnrollment"]){
  const f=fixture();
  delete f.port[missing];
  const result=await collectOriginalOnce("q1",f.port);
  assert.equal(result.status,"ORIGINAL_BINDING_UNAVAILABLE_NO_REPLAY",missing);
  assert.equal(result.originalVerified,false);
  assert.deepEqual(f.events,[]);
 }
});

test("F003/F048: incomplete SOURCE admission or outcome port cannot reserve or spend provider credits",async()=>{
 for(const missing of ["reserveOriginalOnce","requestOriginalOnce","recordOutcomeOnce"]){
  const f=fixture();delete f.port[missing];
  const result=await collectOriginalOnce("q1",f.port);
  assert.deepEqual(result,{status:"SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY",originalVerified:false},missing);
  assert.deepEqual(f.events,[],missing);
 }
});

test("F026/F048: contradictory commit acknowledgement digest never qualifies an original",async()=>{
 const f=fixture();let readbacks=0;
 f.port.bindOriginalAndEnqueueOnce=async()=>({...f.claim,...f.counts,originalSha256:"0".repeat(64),status:"COMMITTED"});
 f.port.readIndependentOriginalAndEnrollment=async()=>{readbacks++;return {...f.claim,...f.counts,status:"VERIFIED_COMMIT"}};
 const outcome=await collectOriginalOnce("q1",f.port);
 assert.equal(outcome.status,"ORIGINAL_OR_ENROLLMENT_UNVERIFIED_NO_REPLAY");
 assert.equal(outcome.originalVerified,false);
 assert.equal(readbacks,0);
 assert.deepEqual(f.events,["reserve","request"]);
});

test("F026/F048/S014: combined SOURCE freezes exact provider body against later transport buffer mutation",async()=>{
 const f=fixture(),shared=Buffer.from("synthetic exact original");
 f.port.requestOriginalOnce=async()=>{f.events.push("request");return {...f.claim,httpStatus:200,body:shared}};
 let exactWrites=0;
 f.port.bindOriginalAndEnqueueOnce=async(_claim,body)=>{
  exactWrites++;assert.notEqual(body,shared);
  shared.fill(88);
  assert.equal(body.toString("utf8"),"synthetic exact original");
  return {...f.claim,...f.counts,status:"COMMITTED"};
 };
 const result=await collectOriginalOnce("q1",f.port);
 assert.equal(result.status,"ORIGINAL_BOUND_PRE_WORK_REGISTERED");
 assert.equal(result.originalVerified,true);
 assert.equal(exactWrites,1);
 assert.equal(f.events.filter(x=>x==="request").length,1);
});
test("F026/F048: split SOURCE freezes exact body independently of transport buffer and cannot replay",async()=>{
 const f=fixture(),shared=Buffer.from("synthetic exact original");
 f.port.requestOriginalOnce=async()=>{f.events.push("request");return {...f.claim,httpStatus:200,body:shared}};
 let writes=0,reads=0;
 f.port.bindOriginalOnce=async(_claim,body)=>{
  writes++;assert.notEqual(body,shared);
  shared.fill(88);
  assert.equal(body.toString("utf8"),"synthetic exact original");
  return {...f.claim,...f.counts,status:"COMMIT_UNCERTAIN",enrollmentPending:true};
 };
 f.port.readIndependentOriginal=async()=>{reads++;return {...f.claim,...f.counts,status:"VERIFIED_COMMIT",enrollmentPending:true}};
 const r=await collectOriginalOnce("q1",f.port);
 assert.equal(r.status,"ORIGINAL_BOUND_ENROLLMENT_PENDING");
 assert.equal(r.originalVerified,true);
 assert.equal(r.scientificPreVerified,false);
 assert.deepEqual([writes,reads],[1,1]);
});

test("F003/F048: SOURCE rejects capability getters and reservation Proxy substitution before one paid GET",async()=>{
 let capabilityReads=0,attemptReads=0;
 const f=fixture();
 const dangerous={...f.port};
 Object.defineProperty(dangerous,"requestOriginalOnce",{enumerable:true,
  get(){capabilityReads++;return f.port.requestOriginalOnce}});
 const badPort=await collectOriginalOnce("q1",dangerous);
 assert.equal(badPort.status,"SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY");
 assert.equal(capabilityReads,0);
 assert.deepEqual(f.events,[]);
 const proxy=new Proxy({opportunityId:"q1",attemptId:"",status:"RESERVED_COMMITTED"},{
  get(target,k,receiver){
   if(k==="attemptId"){attemptReads++;return "a1"}
   return Reflect.get(target,k,receiver);
  }
 });
 f.port.reserveOriginalOnce=async()=>proxy;
 const out=await collectOriginalOnce("q1",f.port);
 assert.equal(out.status,"RESERVATION_UNKNOWN_NO_REPLAY");
 assert.equal(attemptReads,0);
 assert.deepEqual(f.events,[]);
});
test("F003/F017/F048: SOURCE never executes response Proxy HTTP/body getters or substitutes status after request",async()=>{
 const f=fixture();let httpReads=0,bodyReads=0,writes=0;
 const response=new Proxy({...f.claim,httpStatus:204,body:Buffer.from("source")},{
  get(target,k,receiver){
   if(k==="httpStatus"){httpReads++;return 200}
   if(k==="body"){bodyReads++;return Buffer.from("injected source")}
   return Reflect.get(target,k,receiver);
  }
 });
 f.port.requestOriginalOnce=async()=>{f.events.push("request");return response};
 f.port.recordOutcomeOnce=async(c,p)=>{
  writes++;assert.equal(p.httpStatus,204);
  return {...c,status:"COMMITTED",httpStatus:204,classification:"PROVIDER_NO_CONTENT"};
 };
 const result=await collectOriginalOnce("q1",f.port);
 assert.equal(result.status,"PROVIDER_NO_CONTENT");
 assert.equal(result.originalVerified,false);
 assert.equal(result.outcomeAcknowledged,true);
 assert.equal(writes,1);
 assert.equal(httpReads,0);assert.equal(bodyReads,0);
 assert.deepEqual(f.events,["reserve","request"]);
});
test("F026/F048: SOURCE original write ACK and independent readback use own descriptors, never spoofed getters",async()=>{
 for(const stage of ["ack","read"]){
  const f=fixture();
  const forged=new Proxy({...f.claim,...f.counts,
   status:stage==="ack"?"COMMITTED":"VERIFIED_COMMIT",
   originalSha256:"0".repeat(64)},{
   get(target,key,receiver){
    if(key==="originalSha256")return f.counts.originalSha256;
    return Reflect.get(target,key,receiver);
   }
  });
  let readbacks=0;
  if(stage==="ack"){
   f.port.bindOriginalAndEnqueueOnce=async()=>forged;
   f.port.readIndependentOriginalAndEnrollment=async()=>{readbacks++;return {...f.claim,...f.counts,status:"VERIFIED_COMMIT"}};
  }else{
   f.port.bindOriginalAndEnqueueOnce=async()=>({...f.claim,...f.counts,status:"COMMITTED"});
   f.port.readIndependentOriginalAndEnrollment=async()=>{readbacks++;return forged};
  }
  const result=await collectOriginalOnce("q1",f.port);
  assert.equal(result.originalVerified,false);
  assert.equal(result.status,stage==="ack"?"ORIGINAL_OR_ENROLLMENT_UNVERIFIED_NO_REPLAY":
   "ORIGINAL_READBACK_UNVERIFIED_NO_REPLAY");
  assert.equal(readbacks,stage==="ack"?0:1);
  assert.equal(f.events.filter(x=>x==="request").length,1);
 }
});
test("F026/F048/S014: hidden or accessor-based post-write SOURCE readback cannot approve custody",async()=>{
 const f=fixture(),bad={...f.claim,...f.counts,status:"VERIFIED_COMMIT"},hidden={...bad};
 Object.defineProperty(hidden,"memberCount",{value:12,enumerable:false});
 let calls=0;const accessor={...bad};
 Object.defineProperty(accessor,"originalSha256",{enumerable:true,get(){calls++;return f.counts.originalSha256}});
 for(const evidence of [hidden,accessor]){
  f.port.readIndependentOriginalAndEnrollment=async()=>evidence;
  const result=await collectOriginalOnce("q1",f.port);
  assert.equal(result.status,"ORIGINAL_READBACK_UNVERIFIED_NO_REPLAY");
  assert.equal(result.originalVerified,false);
 }
 assert.equal(calls,0);
});

test("F003/F026/F048 I272/T269: thrown split SOURCE COMMIT ACK recovers only by independently proven readback",async()=>{
 const f=fixture(),events=[],bytes=Buffer.from("synthetic exact original");
 let binds=0,reads=0,gets=0;
 f.port.requestOriginalOnce=async claim=>{gets++;return {...claim,httpStatus:200,body:bytes}};
 f.port.bindOriginalOnce=async(claim,body)=>{
  binds++;events.push("one original write attempted");
  assert.notStrictEqual(body,bytes);
  assert.equal(createHash("sha256").update(body).digest("hex"),f.counts.originalSha256);
  throw Error("lost commit acknowledgement");
 };
 f.port.readIndependentOriginal=async claim=>{
  reads++;events.push("independent verified read");
  return {...claim,...f.counts,status:"VERIFIED_COMMIT",enrollmentPending:true};
 };
 const result=await collectOriginalOnce("q1",f.port);
 assert.deepEqual(result,{status:"ORIGINAL_BOUND_ENROLLMENT_PENDING",
  originalVerified:true,memberCount:12,enrollmentPending:true,scientificPreVerified:false,httpStatus:200,providerResponseObserved:true});
 assert.deepEqual(events,["one original write attempted","independent verified read"]);
 assert.deepEqual([gets,binds,reads],[1,1,1]);
});

test("F003/F026/F048 I272/T269: unverified split SOURCE commit remains held after one read, never replayed",async()=>{
 for(const broken of ["missing","foreign-sha","foreign-claim","unavailable"]){
  const f=fixture();let attempts=0,reads=0,gets=0;
  f.port.requestOriginalOnce=async claim=>{gets++;return {...claim,httpStatus:200,body:Buffer.from("synthetic exact original")}};
  f.port.bindOriginalOnce=async()=>{attempts++;throw Error("commit ambiguous")};
  f.port.readIndependentOriginal=async claim=>{
   reads++;
   if(broken==="unavailable")throw Error("readback temporarily unavailable");
   if(broken==="missing")return {status:"NO_ORIGINAL"};
   return {...claim,...f.counts,status:"VERIFIED_COMMIT",enrollmentPending:true,
    ...(broken==="foreign-sha"?{originalSha256:"f".repeat(64)}:{attemptId:"foreign"})};
  };
  const result=await collectOriginalOnce("q1",f.port);
  assert.equal(result.status,"PERSISTENCE_UNCERTAIN_NO_REPLAY",broken);
  assert.equal(result.originalVerified,false,broken);
  assert.deepEqual([gets,attempts,reads],[1,1,1],broken);
 }
});

test("F003/F017/F048: contradictory transport status or HTTP body does not reach persistence or outcome sink",async()=>{
 for(const status of ["DISPATCH_COMMITTED","HTTP_SUCCESS","UNKNOWN_NO_REPLAY"]){
  for(const code of [200,204]){
   const f=fixture();let outcomes=0,writes=0;
   f.port.requestOriginalOnce=async claim=>({...claim,status,httpStatus:code,
    ...(code===200?{body:Buffer.from("test original")}:{})});
   f.port.recordOutcomeOnce=async()=>{outcomes++;throw Error("outcome must not write")};
   f.port.bindOriginalAndEnqueueOnce=async()=>{writes++;throw Error("source must not write")};
   const x=await collectOriginalOnce("q1",f.port);
   assert.equal(x.status,"RESPONSE_SCOPE_UNRESOLVED_NO_REPLAY");
   assert.equal(x.originalVerified,false);
   assert.equal(outcomes,0);assert.equal(writes,0);
  }
 }
 for(const [data,expected] of [
  [{httpStatus:204,body:Buffer.from("ignored no-content body")},"PROVIDER_NO_CONTENT"],
  [{httpStatus:429,body:Buffer.alloc(0)},"PROVIDER_RATE_LIMIT"],
  [{httpStatus:503,bodyFailure:"UNTRUSTED_TRANSPORT_METADATA"},"PROVIDER_SERVER_ERROR"]
 ]){
  const f=fixture();let recorded=0,bindings=0;
  f.port.requestOriginalOnce=async claim=>({...claim,...data});
  f.port.recordOutcomeOnce=async(c,o)=>{recorded++;return {...c,status:"COMMITTED",
   httpStatus:o.httpStatus,classification:o.classification}};
  f.port.bindOriginalAndEnqueueOnce=async()=>{bindings++;throw Error("no source body on non-200")};
  const out=await collectOriginalOnce("q1",f.port);
  assert.equal(out.status,expected);
  assert.equal(out.originalVerified,false);
  assert.equal(out.outcomeAcknowledged,true);
  assert.equal(recorded,1);assert.equal(bindings,0);
 }
 const f=fixture();let persisted=0;
 f.port.requestOriginalOnce=async claim=>({...claim,httpStatus:200,
  body:Buffer.from("payload"),bodyFailure:"SOURCE_TRUNCATED"});
 f.port.bindOriginalAndEnqueueOnce=async()=>{persisted++;throw Error("cannot bind")};
 assert.equal((await collectOriginalOnce("q1",f.port)).status,"MALFORMED_ORIGINAL_NO_REPLAY");
 assert.equal(persisted,0);
});


test("F003/F048: SOURCE rejects control-byte and aliased opportunity identities before a one-use reservation",async()=>{
 for(const id of [""," "," q1","q1 ","q1\n","q1\u0000","q1\u007f","x".repeat(257)]){
  const f=fixture();await assert.rejects(collectOriginalOnce(id,f.port),/INVALID_OPPORTUNITY/);
  assert.deepEqual(f.events,[],"invalid input must not reserve an attempt");
 }
 const f=fixture({reserveOriginalOnce:async()=>({...fixture().claim,attemptId:"a1\u0000"})});
 const r=await collectOriginalOnce("q1",f.port);
 assert.equal(r.status,"RESERVATION_UNKNOWN_NO_REPLAY");
 assert.deepEqual(f.events,[],"unknown attempt identity must not dispatch provider HTTP");
});

test("F026/F048: lost atomic SOURCE/PRE enrollment ACK recovers only through exact independent readback",async()=>{
 const f=fixture();let writes=0,reads=0;
 f.port.bindOriginalAndEnqueueOnce=async()=>{writes++;throw Error("lost committed ACK")};
 f.port.readIndependentOriginalAndEnrollment=async()=>{reads++;return {...f.claim,...f.counts,status:"VERIFIED_COMMIT"}};
 const result=await collectOriginalOnce("q1",f.port);
 assert.equal(result.status,"ORIGINAL_BOUND_PRE_WORK_REGISTERED");
 assert.equal(result.originalVerified,true);
 assert.equal(result.scientificPreVerified,false);
 assert.equal(result.commitAcknowledged,false);
 assert.equal(result.recoveredAfterUnknownCommit,true);
 assert.deepEqual(f.events,["reserve","request"]);
 assert.equal(writes,1);assert.equal(reads,1);
});
test("F026/F048: lost atomic SOURCE ACK never qualifies absent, conflicting or malformed independent custody",async()=>{
 for(const mismatched of [null,
  {attemptId:"foreign-attempt",originalId:"original1",originalSha256:createHash("sha256").update("synthetic exact original").digest("hex"),memberCount:12,eligibleCount:8,enqueuedCount:8},
  {originalId:"original1",originalSha256:"0".repeat(64),memberCount:12,eligibleCount:8,enqueuedCount:8},
  {originalId:"original1",originalSha256:createHash("sha256").update("synthetic exact original").digest("hex"),memberCount:12,eligibleCount:8,enqueuedCount:7}
 ]){
  const f=fixture();let writes=0,reads=0;
  f.port.bindOriginalAndEnqueueOnce=async()=>{writes++;throw Error("unknown COMMIT")};
  f.port.readIndependentOriginalAndEnrollment=async()=>{
   reads++;
   return mismatched===null?null:{...f.claim,...mismatched,status:"VERIFIED_COMMIT"};
  };
  const r=await collectOriginalOnce("q1",f.port);
  assert.equal(r.status,"PERSISTENCE_UNCERTAIN_NO_REPLAY");
  assert.equal(r.originalVerified,false);
  assert.equal(writes,1);assert.equal(reads,1);
 }
});

test("SOURCE binds the actual received bytes without invoking Buffer.valueOf",async()=>{
 const f=fixture(),body=Buffer.from("synthetic exact original");let calls=0;
 body.valueOf=()=>{calls++;return Buffer.from("substituted")};
 f.port.requestOriginalOnce=async()=>({...f.claim,httpStatus:200,body});
 f.port.bindOriginalAndEnqueueOnce=async(_claim,bytes)=>{
  assert.equal(bytes.toString(),"synthetic exact original");
  return {...f.claim,...f.counts,status:"COMMITTED"};
 };
 assert.equal((await collectOriginalOnce("q1",f.port)).status,"ORIGINAL_BOUND_PRE_WORK_REGISTERED");
 assert.equal(calls,0);
});

test("I398/T395 HTTP200 observation stays distinct from custody after malformed or unknown original",async()=>{
 const malformed=fixture({requestOriginalOnce:async claim=>({...claim,httpStatus:200,body:Buffer.alloc(0)})});
 const a=await collectOriginalOnce("q1",malformed.port);
 assert.equal(a.status,"MALFORMED_ORIGINAL_NO_REPLAY");
 assert.equal(a.httpStatus,200);assert.equal(a.providerResponseObserved,true);assert.equal(a.originalVerified,false);
 const pending=fixture({readIndependentOriginalAndEnrollment:async()=>{throw Error("unavailable readback")}});
 const b=await collectOriginalOnce("q1",pending.port);
 assert.equal(b.status,"ORIGINAL_READBACK_UNVERIFIED_NO_REPLAY");
 assert.equal(b.httpStatus,200);assert.equal(b.providerResponseObserved,true);assert.equal(b.originalVerified,false);
});
