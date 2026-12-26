import {test} from "node:test";
import assert from "node:assert/strict";
import {createProtectedSignedReviewTick,completeProtectedSignedArchivePublication} from "../server/collection/review-wake.mjs";
import {assembleProductionRuntime} from "../server/collection/runtime.mjs";
import {runOneWakeLanes} from "../server/collection/one-wake.mjs";
const sig=()=>new AbortController().signal;
const opaque=(kind,rows)=>Object.defineProperty({status:kind==="PRE_ATTESTATION"?"DETACHED_PRE_ATTESTATION_BATCH_NO_GO":"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO",selected:rows.length,issued:rows.length,unverified:0,providerCalls:0,databaseWrites:0,...(kind==="PRE_ATTESTATION"?{coverageComplete:true,heldShards:0}:{})},"privateWires",{value:rows,enumerable:false});
const ref=n=>({runDayIndex:14,reference:{id:"ref-"+n}});
const wire=n=>({payloadBase64:"signed"+n,signatureBase64:"proof"+n});
test("F026: PRE association publishes verified signed proof without leaking member",async()=>{
 const members=[{...ref(1),member:{privateFlight:"secret"},wire:wire(1)}],seen=[];
 const tick=createProtectedSignedReviewTick({kind:"PRE_ATTESTATION",issue:async()=>opaque("PRE_ATTESTATION",members),publish:async x=>{seen.push(x);return {status:"DETACHED_PRE_ATTESTATION_COMMITTED_VERIFIED",verified:true,insertAttempted:true,commitAcknowledged:true}},limit:4,signal:sig()});
 const r=await tick();
 assert.equal(r.status,"PRE_ATTESTATION_PUBLISHED_VERIFIED");assert.equal(r.published,1);assert.equal(r.insertAttempts,1);
 assert.deepEqual(seen,members);assert.equal(JSON.stringify(r).includes("secret"),false);assert.equal(r.physicalGateOutVerified,false);
});
test("F042: conflicting signed POST proofs for one path cannot double-publish",async()=>{
 const x={...ref(1),wire:wire(1)},y={...ref(1),wire:wire(2)},z={...ref(3),wire:wire(3)},seen=[];
 const tick=createProtectedSignedReviewTick({kind:"POST_REVIEW",issue:async()=>opaque("POST_REVIEW",[x,y,z]),publish:async e=>{seen.push(e);return {status:"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",verified:true,insertAttempted:true,commitAcknowledged:true}},limit:5,signal:sig()});
 const r=await tick();assert.equal(r.status,"SIGNED_REVIEW_PARTIAL_NO_REPLAY");assert.equal(r.published,1);assert.equal(r.rejected,2);assert.deepEqual(seen,[z]);
});
test("F048: unknown POST write does not retry and healthy peer publishes",async()=>{
 let invoked=0;const rows=[{...ref(1),wire:wire(1)},{...ref(2),wire:wire(2)}];
 const tick=createProtectedSignedReviewTick({kind:"POST_REVIEW",issue:async()=>opaque("POST_REVIEW",rows),publish:async()=>{invoked++;if(invoked===1)throw Error("lost ACK");return {status:"DETACHED_SETTLEMENT_REVIEW_ALREADY_VERIFIED",verified:true,insertAttempted:false,commitAcknowledged:false}},limit:3,signal:sig()});
 const r=await tick();assert.equal(invoked,2);assert.equal(r.published,1);assert.equal(r.unverified,1);assert.equal(r.status,"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
});
test("F026: missing and partial issuer evidence cannot be misreported as empty",async()=>{
 let writes=0;const pub=async()=>{writes++;throw Error("must not publish")};
 const held=createProtectedSignedReviewTick({kind:"PRE_ATTESTATION",issue:async()=>({status:"DETACHED_PRE_ATTESTATION_HOLD",selected:0,issued:0,unverified:0,providerCalls:0,databaseWrites:0}),publish:pub,limit:4,signal:sig()});
 assert.equal((await held()).status,"SIGNED_REVIEW_ISSUER_UNVERIFIED");
 const partial=createProtectedSignedReviewTick({kind:"POST_REVIEW",issue:async()=>Object.defineProperty({status:"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO",selected:2,issued:0,unverified:2,providerCalls:0,databaseWrites:0},"privateWires",{value:[]}),publish:pub,limit:4,signal:sig()});
 assert.equal((await partial()).status,"SIGNED_REVIEW_ISSUER_PARTIAL");assert.equal(writes,0);
});
test("S019: optional association and post review lanes are isolated from broken paid peers",async()=>{
 const signal=sig(),plan=assembleProductionRuntime({signal,preAttestation:{intervalMs:100,createTick:()=>async()=>({status:"NO_DUE_WORK"})},postReview:{intervalMs:100,createTick:()=>async()=>({status:"NO_DUE_WORK"})},post:{},pre:{}});
 assert.equal(plan.readiness.PRE_ATTEST,"ASSEMBLED_NOT_COMMISSIONED");assert.equal(plan.readiness.POST_REVIEW,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(plan.readiness.PRE,"CONFIGURATION_HELD");assert.equal(plan.readiness.POST_ACQUIRE,"CONFIGURATION_HELD");
 const x=await runOneWakeLanes({lanes:{PRE_ATTEST:plan.lanes.PRE_ATTEST,POST_REVIEW:plan.lanes.POST_REVIEW},signal});
 assert.equal(x.status,"ONE_WAKE_NO_DUE_WORK_NO_GO");
});

test("F026/F042: empty page requires actual empty private wire projection, not merely zero counters",async()=>{
 const good=createProtectedSignedReviewTick({kind:"POST_REVIEW",issue:async()=>opaque("POST_REVIEW",[]),publish:async()=>{throw Error("no publish")},limit:4,signal:sig()});
 assert.equal((await good()).status,"NO_DUE_WORK");
 const invalid=createProtectedSignedReviewTick({kind:"POST_REVIEW",issue:async()=>({
  status:"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO",selected:0,issued:0,unverified:0,providerCalls:0,databaseWrites:0
 }),publish:async()=>{throw Error("no publish")},limit:4,signal:sig()});
 assert.equal((await invalid()).status,"SIGNED_REVIEW_PRIVATE_WIRES_UNVERIFIED_NO_REPLAY");
});

test("F042/S019: verified existing and not-due POST approvals are not missing evidence",async()=>{
 const run=async (rows,counts)=>createProtectedSignedReviewTick({kind:"POST_REVIEW",limit:8,signal:sig(),
  issue:async()=>Object.defineProperty({...opaque("POST_REVIEW",rows),...counts},"privateWires",{value:rows}),
  publish:async()=>({status:"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",verified:true,insertAttempted:true,commitAcknowledged:true})})();
 const idle=await run([],{selected:3,alreadyVerified:2,notDue:1});
 assert.equal(idle.status,"NO_DUE_WORK");assert.equal(idle.alreadyVerified,2);assert.equal(idle.notDue,1);
 const mixed=await run([{...ref(1),wire:wire(1)}],{selected:4,alreadyVerified:2,notDue:1});
 assert.equal(mixed.status,"POST_REVIEW_PUBLISHED_VERIFIED");assert.equal(mixed.verifiedInserts,1);assert.equal(mixed.databaseWrites,undefined);
 assert.equal((await run([],{selected:1,alreadyVerified:2})).status,"SIGNED_REVIEW_ISSUER_UNVERIFIED");
 assert.equal((await run([],{selected:1,unverified:1})).status,"SIGNED_REVIEW_ISSUER_PARTIAL");
});
test("F048: reordered signed reference keys cannot bypass duplicate publication fence",async()=>{
 const a={reference:ref(1).reference,runDayIndex:14},b={runDayIndex:14,reference:ref(1).reference};
 let writes=0;
 const tick=createProtectedSignedReviewTick({kind:"POST_REVIEW",issue:async()=>opaque("POST_REVIEW",[{reference:a,wire:wire(1)},{reference:b,wire:wire(2)}]),publish:async()=>{writes++;throw Error("no write")},limit:4,signal:sig()});
 const r=await tick();assert.equal(r.rejected,2);assert.equal(writes,0);
});

test("F048/S039: signed review only accepts coherent insert and COMMIT/readback outcomes",async()=>{
 const cases=[
  {status:"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",insertAttempted:true,commitAcknowledged:true,accepted:true},
  {status:"DETACHED_SETTLEMENT_REVIEW_ALREADY_VERIFIED",insertAttempted:false,commitAcknowledged:false,accepted:true},
  {status:"DETACHED_SETTLEMENT_REVIEW_RECONCILED_VERIFIED",insertAttempted:true,commitAcknowledged:false,accepted:true},
  {status:"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",insertAttempted:false,commitAcknowledged:true},
  {status:"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",insertAttempted:true,commitAcknowledged:false},
  {status:"DETACHED_SETTLEMENT_REVIEW_ALREADY_VERIFIED",insertAttempted:true,commitAcknowledged:false},
  {status:"DETACHED_SETTLEMENT_REVIEW_ALREADY_VERIFIED",insertAttempted:false,commitAcknowledged:true},
  {status:"DETACHED_SETTLEMENT_REVIEW_RECONCILED_VERIFIED",insertAttempted:false,commitAcknowledged:false},
  {status:"DETACHED_SETTLEMENT_REVIEW_RECONCILED_VERIFIED",insertAttempted:true,commitAcknowledged:true}
 ];
 for(const p of cases){
  let writes=0;
  const tick=createProtectedSignedReviewTick({kind:"POST_REVIEW",issue:async()=>opaque("POST_REVIEW",[{...ref(1),wire:wire(1)}]),
   publish:async()=>{writes++;return {...p,verified:true}},limit:2,signal:sig()});
  const out=await tick();
  assert.equal(writes,1,"publisher invoked once, no uncertain-write replay");
  assert.equal(out.published,p.accepted?1:0,p.status+":"+p.insertAttempted+":"+p.commitAcknowledged);
  assert.equal(out.unverified,p.accepted?0:1,p.status);
  assert.equal(out.status,p.accepted?"POST_REVIEW_PUBLISHED_VERIFIED":"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
  assert.equal(out.verifiedInserts,p.accepted&&p.insertAttempted?1:0);
 }
});

test("F048/S019: cancellation during signed publication retains confirmed peer and unprocessed work",async()=>{
 for(const kind of ["PRE_ATTESTATION","POST_REVIEW"]){
  const stop=new AbortController(),items=[{...ref(1),...kind==="PRE_ATTESTATION"?{member:{opaque:"one"}}:{},wire:wire(1)},
   {...ref(2),...kind==="PRE_ATTESTATION"?{member:{opaque:"two"}}:{},wire:wire(2)}];
  let calls=0;
  const r=await createProtectedSignedReviewTick({kind,limit:2,signal:stop.signal,
   issue:async()=>opaque(kind,items),
   publish:async()=>{calls++;stop.abort();return {
    status:kind==="PRE_ATTESTATION"?"DETACHED_PRE_ATTESTATION_COMMITTED_VERIFIED":"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",
    verified:true,insertAttempted:true,commitAcknowledged:true
   }}
  })();
  assert.equal(calls,1);
  assert.equal(r.published,1);
  assert.equal(r.insertAttempts,1);
  assert.equal(r.unstartedPublications,1);
  assert.equal(r.unresolvedSelections,0);
  assert.equal(r.status,"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
  assert.equal(r.physicalGateOutVerified,false);
 }
});
test("F048: cancellation with lost publisher ACK is reconciliation, but stopping before first write is clean",async()=>{
 const stop=new AbortController(),items=[{...ref(1),wire:wire(1)}];
 const unknown=await createProtectedSignedReviewTick({kind:"POST_REVIEW",limit:2,signal:stop.signal,
  issue:async()=>opaque("POST_REVIEW",items),
  publish:async()=>{stop.abort();throw Error("lost COMMIT ack")}
 })();
 assert.equal(unknown.unverified,1);
 assert.equal(unknown.published,0);
 assert.equal(unknown.unstartedPublications,0);
 assert.equal(unknown.status,"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
 const early=new AbortController(),paused=await createProtectedSignedReviewTick({kind:"POST_REVIEW",limit:2,signal:early.signal,
  issue:async()=>{early.abort();return opaque("POST_REVIEW",items)},
  publish:async()=>{throw Error("no write allowed")}
 })();
 assert.equal(paused.status,"SIGNED_REVIEW_STOPPED");
 assert.equal(paused.insertAttempts,0);
 assert.equal(paused.unstartedPublications,1);
});
test("F042/W068: POST_REVIEW preserves sanitized unverifiedStages from detached settlement sweep",async()=>{
 const r=await createProtectedSignedReviewTick({kind:"POST_REVIEW",limit:4,signal:sig(),
  issue:async()=>Object.defineProperty({
   ...opaque("POST_REVIEW",[]),selected:3,issued:0,unverified:3,
   unverifiedStages:{routeMatchUnavailable:2,associationEvidenceUnavailable:1,bad:-1,"invalid-key":4}
  },"privateWires",{value:[],enumerable:false}),
  publish:async()=>{throw Error("must not publish")}
 })();
 assert.equal(r.status,"SIGNED_REVIEW_ISSUER_PARTIAL");
 assert.deepEqual(r.unverifiedStages,{routeMatchUnavailable:2,associationEvidenceUnavailable:1});
});

test("F042/S019: exact repeated POST signed bytes publish once without false conflict",async()=>{
 const a={...ref(1),wire:wire(1)},b={...ref(2),wire:wire(2)},seen=[];
 const result=await createProtectedSignedReviewTick({kind:"POST_REVIEW",limit:4,signal:sig(),
  issue:async()=>opaque("POST_REVIEW",[a,structuredClone(a),b]),
  publish:async item=>{seen.push(item.reference.id);return {status:"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",verified:true,insertAttempted:true,commitAcknowledged:true}}
 })();
 assert.equal(result.status,"POST_REVIEW_PUBLISHED_VERIFIED");
 assert.equal(result.issued,3);assert.equal(result.published,2);
 assert.equal(result.duplicate,1);assert.equal(result.verifiedInserts,2);
 assert.deepEqual(seen,["ref-1","ref-2"]);
});
test("F042/F048: repeated signed path with changed wire remains conflict; unknown ACK is never replayed",async()=>{
 const a={...ref(1),wire:wire(1)},changed={...ref(1),wire:wire(7)},b={...ref(2),wire:wire(2)},seen=[];
 const conflicted=await createProtectedSignedReviewTick({kind:"POST_REVIEW",limit:5,signal:sig(),
  issue:async()=>opaque("POST_REVIEW",[a,structuredClone(a),changed,b]),
  publish:async item=>{seen.push(item.reference.id);return {status:"DETACHED_SETTLEMENT_REVIEW_ALREADY_VERIFIED",verified:true,insertAttempted:false,commitAcknowledged:false}}
 })();
 assert.equal(conflicted.status,"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
 assert.equal(conflicted.rejected,3);assert.equal(conflicted.duplicate,0);
 assert.deepEqual(seen,["ref-2"]);
 let writes=0;
 const unknown=await createProtectedSignedReviewTick({kind:"POST_REVIEW",limit:3,signal:sig(),
  issue:async()=>opaque("POST_REVIEW",[a,structuredClone(a)]),
  publish:async()=>{writes++;throw Error("unknown COMMIT acknowledgment")}
 })();
 assert.equal(writes,1);assert.equal(unknown.unverified,2);assert.equal(unknown.duplicate,0);
 assert.equal(unknown.status,"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
});
test("F026/S014: identical PRE attestation wire with changed member is a conflict",async()=>{
 const a={...ref(1),member:{flight:"one"},wire:wire(1)},
  b={...ref(1),member:{flight:"other"},wire:wire(1)};
 let writes=0;
 const result=await createProtectedSignedReviewTick({kind:"PRE_ATTESTATION",limit:2,signal:sig(),
  issue:async()=>opaque("PRE_ATTESTATION",[a,b]),
  publish:async()=>{writes++;throw Error("must not publish conflicting member")}
 })();
 assert.equal(writes,0);assert.equal(result.rejected,2);
 assert.equal(result.status,"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
});

test("F026/F042/F048: signed issuer accessor cannot execute or create a false empty review page",async()=>{
 for(const kind of ["PRE_ATTESTATION","POST_REVIEW"]){
  let getterCalls=0,publisherCalls=0;
  const issued=opaque(kind,[]);
  Object.defineProperty(issued,"status",{enumerable:true,configurable:true,
   get(){getterCalls++;throw Error("malicious issuer status getter")}});
  const result=await createProtectedSignedReviewTick({kind,limit:2,signal:sig(),
   issue:async()=>issued,publish:async()=>{publisherCalls++;throw Error("unexpected publication")}
  })();
  assert.equal(result.status,"SIGNED_REVIEW_ISSUER_UNVERIFIED");
  assert.equal(getterCalls,0);assert.equal(publisherCalls,0);
 }
});

test("F026/F042/F048: an unsafe publisher COMMIT acknowledgement is unknown without replaying or blocking good peer",async()=>{
 for(const kind of ["PRE_ATTESTATION","POST_REVIEW"]){
  const rows=[{...ref(1),wire:wire(1),...(kind==="PRE_ATTESTATION"?{member:{opaque:"a"}}:{})},
   {...ref(2),wire:wire(2),...(kind==="PRE_ATTESTATION"?{member:{opaque:"b"}}:{})}];
  let calls=0,getters=0;
  const result=await createProtectedSignedReviewTick({kind,limit:3,signal:sig(),
   issue:async()=>opaque(kind,rows),
   publish:async()=>{
    calls++;
    if(calls===1){
     const ack={verified:true,insertAttempted:true,commitAcknowledged:true};
     Object.defineProperty(ack,"status",{enumerable:true,get(){
      getters++;throw Error("post-write getter must never execute");
     }});
     return ack;
    }
    return {status:(kind==="PRE_ATTESTATION"?
     "DETACHED_PRE_ATTESTATION":"DETACHED_SETTLEMENT_REVIEW")+"_COMMITTED_VERIFIED",
     verified:true,insertAttempted:true,commitAcknowledged:true};
   }
  })();
  assert.equal(calls,2);assert.equal(getters,0);
  assert.equal(result.status,"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
  assert.equal(result.published,1);assert.equal(result.unverified,1);
  assert.equal(result.insertAttempts,1,"only known-good ack counted; unknown write is not replayed");
 }
});

test("F026/F042/F048: signed private evidence is frozen before the first asynchronous publisher can retarget a peer",async()=>{
 const original=[{...ref(1),wire:wire(1)},{...ref(2),wire:wire(2)}],published=[];
 const result=await createProtectedSignedReviewTick({kind:"POST_REVIEW",limit:3,signal:sig(),
  issue:async()=>opaque("POST_REVIEW",original),
  publish:async item=>{
   published.push(item.reference.id);
   if(published.length===1){
    original[1].reference.id="retargeted-after-issuer";
    original[1].wire.payloadBase64="other-proof";
   }
   assert.equal(Object.isFrozen(item.reference),true);
   assert.equal(Object.isFrozen(item.wire),true);
   return {status:"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",verified:true,
    insertAttempted:true,commitAcknowledged:true};
  }
 })();
 assert.deepEqual(published,["ref-1","ref-2"]);
 assert.equal(result.status,"POST_REVIEW_PUBLISHED_VERIFIED");
 assert.equal(result.published,2);
});

test("F026/F042/F048: malformed one signed private proof does not lose independent verified peer",async()=>{
 const bad={...ref(1),wire:wire(1)};
 let accessorCalls=0;
 Object.defineProperty(bad.wire,"signatureBase64",{enumerable:true,get(){
  accessorCalls++;throw Error("malicious wire getter");
 }});
 const good={...ref(2),wire:wire(2)},published=[];
 const result=await createProtectedSignedReviewTick({kind:"POST_REVIEW",limit:2,signal:sig(),
  issue:async()=>opaque("POST_REVIEW",[bad,good]),
  publish:async item=>{
   published.push(item.reference.id);
   return {status:"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",verified:true,
    insertAttempted:true,commitAcknowledged:true};
  }
 })();
 assert.equal(accessorCalls,0);assert.deepEqual(published,["ref-2"]);
 assert.equal(result.rejected,1);assert.equal(result.published,1);
 assert.equal(result.status,"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
});


test("I290/T287: held issuer counts survive protected publication refusal without opening a publisher",async()=>{
 const items=[{...ref(1),wire:wire(1)}];let writes=0;
 const tick=createProtectedSignedReviewTick({kind:"POST_REVIEW",limit:8,signal:sig(),
  issue:async()=>Object.defineProperty({...opaque("POST_REVIEW",items),status:"DETACHED_POST_SWEEP_HOLD",selected:4,unverified:1,alreadyVerified:1,notDue:0,unverifiedStages:{notEvaluated:1}},"privateWires",{value:items,enumerable:false}),
  publish:async()=>{writes++;throw Error("held issuer cannot publish")}});
 const r=await tick();assert.equal(r.status,"SIGNED_REVIEW_ISSUER_UNVERIFIED");assert.equal(r.selected,4);assert.equal(r.issued,1);
 assert.equal(r.unstartedPublications,1);assert.equal(r.unresolvedSelections,1);assert.equal(r.unverified,1);assert.equal(r.alreadyVerified,1);
 assert.deepEqual(r.unverifiedStages,{notEvaluated:1});assert.equal(writes,0);
});
test("I290/T287: duplicate and rejected wire accounting reconciles before and after cancellation",async()=>{
 const a={...ref(1),wire:wire(1)},b={...ref(2),wire:wire(2)},bad={...ref(3),wire:null};
 const stop=new AbortController(),items=[a,structuredClone(a),b,bad];
 const result=await createProtectedSignedReviewTick({kind:"POST_REVIEW",limit:5,signal:stop.signal,issue:async()=>opaque("POST_REVIEW",items),publish:async()=>{stop.abort();throw Error("attempted ACK unknown")}})();
 assert.equal(result.unverified,2);assert.equal(result.rejected,1);assert.equal(result.unstartedPublications,1);
 assert.equal(result.issued,result.published+result.duplicate+result.rejected+result.unverified+result.unstartedPublications);
});

test("F042/F048: protected legacy signed archive publication reconciles one unknown COMMIT, never writes twice",async()=>{
 const expected={payloadBase64:"a",signatureBase64:"b"},unknown=new Error("unknown commit"),drift="archive drift";
 for(const mode of ["acked","lost-ack-exact","lost-ack-absent","lost-ack-conflict","pre-write-failure","acked-conflict"]){
  let writes=0,reads=0;
  const run=()=>completeProtectedSignedArchivePublication({expected,unknownCommitMessage:unknown.message,readbackDriftMessage:drift,
   write:async()=>{writes++;if(mode.startsWith("lost-ack"))throw unknown;if(mode==="pre-write-failure")throw Error("pre-write failed")},
   readback:async()=>{reads++;if(mode==="lost-ack-absent")throw Error("absent");if(mode.endsWith("conflict"))return {...expected,signatureBase64:"changed"};return {signatureBase64:"b",payloadBase64:"a"}}
  });
  if(mode==="acked"||mode==="lost-ack-exact"){
   const r=await run();assert.equal(r.independentlyReadBack,true);assert.equal(r.commitAcknowledged,mode==="acked");
  }else await assert.rejects(run(),mode.startsWith("lost-ack")?/unknown commit/:mode==="pre-write-failure"?/pre-write failed/:/archive drift/);
  assert.equal(writes,1);assert.equal(reads,mode==="pre-write-failure"?0:1);
 }
 const selected=[expected,{...expected,signatureBase64:"c"}];let attempts=0;
 await assert.rejects(completeProtectedSignedArchivePublication({expected:selected,unknownCommitMessage:unknown.message,readbackDriftMessage:drift,
  write:async()=>{attempts++;throw unknown},readback:async()=>selected.slice(0,1)}),/unknown commit/);
 assert.equal(attempts,1);
});
