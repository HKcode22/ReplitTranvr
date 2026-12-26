import {verifiedPrimaryIdle} from "./primary-idle-fixture.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {summarizeRuntimeResult,assembleProductionRuntime,runtimeLaneNames,configurationHoldBlocks} from "../server/collection/runtime.mjs";

test("UV022 reports cannot leak flight identity, HTTP bodies, or arbitrary errors",()=>{
 const raw={status:"SOURCE_RECEIPT_VERIFIED",providerCalls:1,databaseWrites:2,selected:3,
   flightId:"PRIVATE-FLIGHT",requestId:"SECRET",error:"authorization token",
   body:"private provider bytes",outcomes:{"SUCCESS":2,"unsafe\nsecret":9},
   non200HttpStatusCounts:{"429":1,"200":7,"bad":9},
   recoveredNon200HttpStatusCounts:{"503":2,"200":1}};
 const result=summarizeRuntimeResult("SOURCE",raw);
 assert.equal(result.status,"SOURCE_RECEIPT_VERIFIED");
 assert.equal(result.providerCalls,1);
 assert.equal(result.databaseWrites,2);
 assert.deepEqual(result.outcomes,{SUCCESS:2});
 assert.deepEqual(result.non200HttpStatusCounts,{"429":1});
 assert.deepEqual(result.recoveredNon200HttpStatusCounts,{"503":2});
 for(const sensitive of ["flightId","requestId","error","body"])assert.equal(Object.hasOwn(result,sensitive),false);
 assert.equal(JSON.stringify(result).includes("SECRET"),false);
 assert.equal(Object.isFrozen(result),true);
});

test("C009/S040: sanitized terminal report retains only boolean protected-admission hold evidence",()=>{
 const held=summarizeRuntimeResult("PRIMARY_RETENTION",{
  status:"LANE_STOPPED",executionAdmissionHold:true,secret:"private",
  executionAdmissionReason:"provider secret",privateFlightId:"leg:SECRET"
 });
 assert.equal(held.executionAdmissionHold,true);
 assert.equal(Object.hasOwn(held,"executionAdmissionReason"),false);
 assert.equal(JSON.stringify(held).includes("SECRET"),false);
 for(const value of ["true",1,{},null]){
  const malformed=summarizeRuntimeResult("PRIMARY_RETENTION",{status:"LANE_STOPPED",executionAdmissionHold:value});
  assert.equal(Object.hasOwn(malformed,"executionAdmissionHold"),false);
 }
});

test("UV022 unknown or malformed outcome is never reported as success",()=>{
 for(const raw of [null,undefined,{}, {status:"OK\nprivate"}, {status:""}, {status:42}]){
  assert.equal(summarizeRuntimeResult("PRE",raw).status,"UNVERIFIED_RESULT");
 }
 assert.throws(()=>summarizeRuntimeResult("UNREVIEWED_PAID_LANE",{status:"OK"}),/UV022_RUNTIME_REPORT_LANE/);
});

test("UV022 missing lane configuration never creates an implicit paid scheduler",()=>{
 const controller=new AbortController();
 const result=assembleProductionRuntime({signal:controller.signal});
 assert.deepEqual(Object.keys(result.lanes),[]);
 assert.equal(result.releaseReady,false);
 assert.equal(result.configuredCore,0);
 assert.equal(result.coreExpected,8);
 assert.deepEqual(Object.keys(result.readiness),[...runtimeLaneNames]);
 assert.ok(Object.values(result.readiness).every(s=>s==="NOT_CONNECTED"));
});

test("PRE_REVIEW is accepted by the existing supervisor and a failing review does not block retention",async()=>{
 const {runCollectorLanes}=await import("../server/collection/worker.mjs");
 const controller=new AbortController();
 let retained=0,reviewed=0;
 const result=await runCollectorLanes({
  signal:controller.signal,
  lanes:{
   PRE_REVIEW:{intervalMs:10,tick:async()=>{reviewed++;throw Error("fixture review failure")}},
   PRIMARY_RETENTION:{intervalMs:10,tick:async()=>{retained++;const proof=await verifiedPrimaryIdle();controller.abort();return proof}}
  },
  wait:async()=>{}
 });
 assert.equal(reviewed,1);
 assert.equal(retained,1);
 assert.equal(result.PRE_REVIEW.status,"LANE_FAILED_RECONCILIATION_REQUIRED");
 assert.equal(result.PRIMARY_RETENTION.status,"LANE_STOPPED");
});

test("SOURCE uncertainty stops new groups but a known no-replay refusal preserves independent opportunities",async()=>{
 const {collectionTick}=await import("../server/collection/worker.mjs");
 for(const status of ["PERSISTENCE_UNCERTAIN_NO_REPLAY","OUTCOME_ACK_UNKNOWN_NO_REPLAY","HOLD_NO_REPLAY"]){
  const calls=[];
  const result=await collectionTick({
   readDueOriginals:async()=>[{opportunityId:"a"},{opportunityId:"b"}],
   runOriginalOnce:async row=>{calls.push(row.opportunityId);return {status:row.opportunityId==="a"?status:"VERIFIED"}}
  },{limit:2,parallelism:1,signal:new AbortController().signal});
  assert.deepEqual(calls,status==="HOLD_NO_REPLAY"?["a","b"]:["a"]);
  assert.equal(result.status,status==="HOLD_NO_REPLAY"?"COLLECTION_TICK_COMPLETE":"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY");
 }
});

test("F026/F048: PREPARE report preserves bounded enrollment missingness, not private identities",()=>{
 const result=summarizeRuntimeResult("PREPARE",{
  status:"ENROLLMENT_TICK_PARTIAL_REVIEW_HOLD",selected:4,processed:2,
  newlyRegistered:1,alreadyRegistered:1,rejected:1,memberHeld:1,
  conflictingMembers:1,duplicate:1,acknowledgedInCurrentScan:1,
  deferred:0,uncertain:1,flightInstanceId:"leg:SECRET",packetSha256:"f".repeat(64),
  originalBody:Buffer.from("sensitive"),responseHash:"a".repeat(64)
 });
 assert.equal(result.status,"ENROLLMENT_TICK_PARTIAL_REVIEW_HOLD");
 for(const [name,value] of Object.entries({selected:4,processed:2,newlyRegistered:1,alreadyRegistered:1,rejected:1,memberHeld:1,conflictingMembers:1,duplicate:1,acknowledgedInCurrentScan:1,deferred:0}))assert.equal(result[name],value);
 for(const name of ["flightInstanceId","packetSha256","originalBody","responseHash"])assert.equal(Object.hasOwn(result,name),false);
 assert.equal(JSON.stringify(result).includes("SECRET"),false);
 const malformed=summarizeRuntimeResult("PREPARE",{
  status:"ENROLLMENT_TICK_PARTIAL_REVIEW_HOLD",
  memberHeld:-1,conflictingMembers:1.5,duplicate:Infinity,acknowledgedInCurrentScan:"4"
 });
 for(const name of ["memberHeld","conflictingMembers","duplicate","acknowledgedInCurrentScan"])assert.equal(Object.hasOwn(malformed,name),false);
});

test("F026/F048/S019: signed roster failures are visible independently of successful PRE queue counts",async()=>{
 const {workerReceiptConcern}=await import("../server/collection/worker.mjs");
 const r=summarizeRuntimeResult("PRE",{status:"PRE_TICK_COMPLETE",verified:1,rosterRejected:2,rosterHeldShards:1,rosterConflictingMembers:1,rosterHeldDomains:1,rosterElapsedOrExpired:5,rosterDeferredShards:3,rosterDeferredMembers:9,selection:{packetSha256:"SECRET"}});
 assert.equal(r.verified,1);assert.equal(r.rosterRejected,2);assert.equal(r.rosterHeldShards,1);assert.equal(r.rosterConflictingMembers,1);assert.equal(r.rosterHeldDomains,1);
 assert.equal(r.rosterElapsedOrExpired,5);assert.equal(r.rosterDeferredShards,3);assert.equal(r.rosterDeferredMembers,9);
 assert.equal(workerReceiptConcern(r),true);assert.equal(Object.hasOwn(r,"selection"),false);
 assert.equal(workerReceiptConcern({status:"PRE_TICK_COMPLETE",rosterDeferredMembers:9,rosterElapsedOrExpired:5}),false);
});

test("I410/T407: detached POST hold reporting respects independent core and POST-only failures",()=>{
 const pre={PRE:{status:"PRE_TICK_COMPLETE"}},source={SOURCE:{status:"SOURCE_RECEIPT_VERIFIED"}},post={POST_RECOVER:{status:"POST_RECOVERY_TICK_COMPLETE"}},retention={PRIMARY_RETENTION:{status:"NO_DUE_WORK"}};
 for(const name of ["post","postRecovery","postReview","postSettlement","POST_ACQUIRE","POST_RECOVER","POST_REVIEW","POST_SETTLE"]){
  assert.equal(configurationHoldBlocks(name,pre),false,name);
  assert.equal(configurationHoldBlocks(name,source),false,name);
  assert.equal(configurationHoldBlocks(name,retention),false,name);
  assert.equal(configurationHoldBlocks(name,post),true,name);
  assert.equal(configurationHoldBlocks(name,{}),true,name);
 }
 for(const name of ["SOURCE","PRE","source","pre","primary_retention"])
  assert.equal(configurationHoldBlocks(name,pre),true,name);
 assert.equal(configurationHoldBlocks("weather",pre),false);
 assert.equal(configurationHoldBlocks("adsb",post),false);
 assert.equal(configurationHoldBlocks("weather",{}),true);
});

// I411/T408 — read-only aggregate status: optional PRE review/attestation
// has its own independent role/custody and cannot veto an admitted base lane.
test("I411/T408: PRE reviewer and attester are optional peers, not admission prerequisites",()=>{
 const base=[{PRE:{status:"PRE_TICK_COMPLETE"}},{SOURCE:{status:"COLLECTION_TICK_COMPLETE"}},{PRIMARY_RETENTION:{status:"NO_DUE_WORK"}}];
 for(const lanes of base){
  for(const name of ["preReview","preAttestation","PRE_REVIEW","PRE_ATTEST"])
   assert.equal(configurationHoldBlocks(name,lanes),false,name);
  for(const name of ["pre","SOURCE","primary_retention"])
   assert.equal(configurationHoldBlocks(name,lanes),true,name);
 }
 for(const lanes of [{},{PRE_REVIEW:{}},{PRE_ATTEST:{}},{POST_SETTLE:{}}]){
  for(const name of ["preReview","preAttestation","PRE_REVIEW","PRE_ATTEST"])
   assert.equal(configurationHoldBlocks(name,lanes),true,name);
 }
});


test("protected PRE/PREPARE roster reason labels survive numeric masking without leaking raw values",async()=>{
 const {mergeRosterReconciliationCodes,validatedRosterReconciliationCodes}=await import("../server/collection/receipt.mjs");
 let codes="";
 for(const status of ["SIGNED_DAY_NOT_PUBLISHED","CLAIMED_SIGNED_DAY_INDEX_UNAVAILABLE_NO_REPLAY","SIGNED_DAY_INDEX_EXPIRED_NO_REPLAY","SIGNED_DAY_REVIEW_EXPIRED_NO_REPLAY","LATER_DAY_READ_UNAVAILABLE"]){
  codes=mergeRosterReconciliationCodes(codes,{status});
 }
 codes=mergeRosterReconciliationCodes(codes,{heldShards:1,conflictingMembers:2,rejected:1,unavailableDays:1,heldDomains:["private"]});
 assert.equal(codes,"CLAIMED_DAY_INDEX_UNAVAILABLE_NO_REPLAY|CONFLICTING_MEMBERS|DAY_INDEX_EXPIRED_NO_REPLAY|DAY_INDEX_NOT_PUBLISHED|DAY_REVIEW_EXPIRED_NO_REPLAY|HELD_DOMAIN|HELD_SHARDS|REJECTED_MEMBERS|ROSTER_READ_UNAVAILABLE|UNAVAILABLE_DAY");
 assert.equal(validatedRosterReconciliationCodes(codes),codes);
 for(const lane of ["PRE","PREPARE"]){
  assert.equal(summarizeRuntimeResult(lane,{status:"PRE_ROSTER_PARTIAL_RECONCILIATION_REQUIRED",rosterReconciliationCodes:codes}).rosterReconciliationCodes,codes);
  for(const raw of ["SECRET","HELD_DOMAIN|HELD_DOMAIN","HELD_SHARDS|HELD_DOMAIN","HELD_DOMAIN\nSECRET",{},null]){
   assert.equal(Object.hasOwn(summarizeRuntimeResult(lane,{rosterReconciliationCodes:raw}),"rosterReconciliationCodes"),false);
  }
 }
 assert.equal(Object.hasOwn(summarizeRuntimeResult("SOURCE",{rosterReconciliationCodes:codes}),"rosterReconciliationCodes"),false);
 assert.equal(mergeRosterReconciliationCodes("",{status:"toString",rejected:-1,heldShards:"1",rosterReconciliationCodes:"SECRET"}),"");
});
