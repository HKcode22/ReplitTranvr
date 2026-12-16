import test from "node:test";
import assert from "node:assert/strict";
import {summarizeRuntimeResult,assembleProductionRuntime,runtimeLaneNames} from "../server/collection/runtime.mjs";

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
