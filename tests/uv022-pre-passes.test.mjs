import {test} from "node:test";
import assert from "node:assert/strict";
import {runPrePasses} from "../scripts/uv022-branch-pre-runtime.mjs";

const live=()=>new AbortController().signal;
const script=(...results)=>{let i=0;const tick=async()=>results[Math.min(i++,results.length-1)];tick.calls=()=>i;return tick};
const done=(claimed,over={})=>({status:claimed?"PRE_TICK_COMPLETE":"NO_DUE_WORK",claimed,providerCalls:0,outcomes:{},...over});
const run=(tick,signal=live(),options)=>{const seen=[];return runPrePasses(tick,signal,(r,pass)=>seen.push(pass),options).then(r=>({r,seen}))};

test("PRE keeps claiming while there is due work, and stops when there is none",async()=>{
 const tick=script(done(6),done(6),done(2),done(0));
 const {seen}=await run(tick);assert.equal(tick.calls(),4);assert.deepEqual(seen,[1,2,3,4]);
 const busy=script(done(6));await run(busy);assert.equal(busy.calls(),8);
});

test("every waiting group is read even when the first ones have nothing to claim",async()=>{
 const tick=script(done(0,{rosterDeferredShards:6}),done(0),done(0));
 await run(tick);assert.equal(tick.calls(),3);
});

test("an unconfirmed claim or write ends the passes and is what gets reported",async()=>{
 for(const bad of [done(2,{status:"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED",outcomes:{PRE_EXECUTION_UNKNOWN_NO_REPLAY:1}}),
  {status:"PRE_CLAIM_UNKNOWN_NO_REPLAY",providerCalls:0},{status:"PRE_STOPPED",providerCalls:0}]){
  const tick=script(bad,done(6));const {r}=await run(tick);
  assert.equal(tick.calls(),1,bad.status);assert.equal(r.status,bad.status);
 }
 const held=script(done(0,{status:"PRE_PROOF_SELECTION_HELD",rosterDeferredShards:3}),done(2),done(0));
 assert.equal((await run(held)).r.status,"PRE_PROOF_SELECTION_HELD");assert.ok(held.calls()>1);
});

test("passes stop at the time budget",async()=>{
 let t=0;const tick=script(done(6));
 await run(tick,live(),{now:()=>(t+=60000)});
 assert.equal(tick.calls(),2);
});
