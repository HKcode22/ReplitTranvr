import {test} from "node:test";
import assert from "node:assert/strict";
import {acquireReviewedNoaaOriginalOnce} from "../server/collection/noaa-original.mjs";

for(const product of ["METAR","TAF"])test(product+": retain observed HTTP status when original body cannot be accepted",async()=>{
 const plan={airportIcao:"WSSS",sourceKind:"NOAA_"+product,manifestSha256:"a".repeat(64),rightsSha256:"b".repeat(64),requestSha256:"c".repeat(64)};
 for(const kind of ["json","oversized","stream","transport"]){
  let gets=0,writes=0,reads=0,transportSignal=null;
  const out=await acquireReviewedNoaaOriginalOnce({
   plan,signal:new AbortController().signal,maxBytes:128,
   authenticateReviewedPlan:async()=>true,
   admitOriginalOnce:async()=>({status:"ADMITTED_ONE_GET",requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,rightsSha256:plan.rightsSha256}),
   requestImpl:async(_url,options)=>{
    gets++;transportSignal=options.signal;
    if(kind==="transport")throw Error("connection closed");
    if(kind==="stream")return {status:200,body:new ReadableStream({start(c){c.error(Error("interrupted"))}})};
    return new Response(kind==="json"?"not-json":"x".repeat(129),{status:200});
   },
   persistExactOriginal:async()=>{writes++},
   readBackExactOriginal:async()=>{reads++}
  },product);
  assert.equal(out.status,product+"_HTTP_UNKNOWN_NO_REPLAY");
  assert.equal(out.httpStatus,kind==="transport"?undefined:200);
  assert.equal(transportSignal.aborted,true,"refused HTTP body must stop its actual one-use transport");
  assert.equal(gets,1);assert.equal(writes,0);assert.equal(reads,0);
  assert.equal(out.originalReadbackVerified,false);
 }
});

for(const product of ["METAR","TAF"])test(product+": cancellation during GET or stream prevents a post-STOP custody write",async()=>{
 const plan={airportIcao:"WSSS",sourceKind:"NOAA_"+product,
  manifestSha256:"a".repeat(64),rightsSha256:"b".repeat(64),requestSha256:"c".repeat(64)};
 for(const stage of ["after-headers","after-body"]){
  const owner=new AbortController();let writes=0,gets=0;
  const result=await acquireReviewedNoaaOriginalOnce({
   plan,signal:owner.signal,maxBytes:128,
   authenticateReviewedPlan:async()=>true,
   admitOriginalOnce:async()=>({status:"ADMITTED_ONE_GET",
    requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,
    rightsSha256:plan.rightsSha256}),
   requestImpl:async()=>{
    gets++;
    if(stage==="after-headers"){
     owner.abort();
     return new Response("[]",{status:200});
    }
    const bytes=new TextEncoder().encode("[]");
    return {status:200,body:new ReadableStream({pull(c){
     c.enqueue(bytes);owner.abort();c.close();
    }})};
   },
   persistExactOriginal:async()=>{writes++;throw Error("forbidden")},
   readBackExactOriginal:async()=>{throw Error("forbidden")}
  },product);
  assert.equal(result.status,product+"_HTTP_UNKNOWN_NO_REPLAY");
  assert.equal(result.httpStatus,200);
  assert.equal(result.providerCalls,1);
  assert.equal(result.databaseWrites,0);
  assert.equal(gets,1);assert.equal(writes,0);
 }
});

for(const product of ["METAR","TAF"])test(product+": non-200 terminal response aborts the unused body without custody writes",async()=>{
 const plan={airportIcao:"WSSS",sourceKind:"NOAA_"+product,
  manifestSha256:"a".repeat(64),rightsSha256:"b".repeat(64),requestSha256:"c".repeat(64)};
 for(const code of [204,403,429,503]){
  let transportSignal,writes=0;
  const result=await acquireReviewedNoaaOriginalOnce({
   plan,signal:new AbortController().signal,
   authenticateReviewedPlan:async()=>true,
   admitOriginalOnce:async()=>({status:"ADMITTED_ONE_GET",
    requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,
    rightsSha256:plan.rightsSha256}),
   requestImpl:async(_url,opts)=>{transportSignal=opts.signal;return {status:code}},
   persistExactOriginal:async()=>{writes++},
   readBackExactOriginal:async()=>{throw Error("unexpected")}
  },product);
  assert.equal(result.status,product+(code===204?"_HTTP_MISSING_NO_REPLAY":"_HTTP_FAILURE_NO_REPLAY"));
  assert.equal(result.httpStatus,code);
  assert.equal(transportSignal.aborted,true);
  assert.equal(writes,0);
 }
});
