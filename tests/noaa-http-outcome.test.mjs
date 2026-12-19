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
