import {test} from "node:test";
import assert from "node:assert/strict";
import {createProductionPreQueue,createProductionPreTick} from "../server/collection/pre-queue.mjs";
test("F026/F048 W065: stopped and unauthenticated PRE roster never checks out a writer",async()=>{
 let calls=0;const pool={connect:async()=>{calls++;throw Error("forbidden")}},c=new AbortController();
 const queue=createProductionPreQueue({pool,fragmentReader:pool,fragmentReaderLogin:"phase7_pre_reader_fixture",scope:{},authenticatePacket:async()=>false,assertCommissioned:async()=>true,liveAdmission:async()=>true,signal:c.signal});
 const cfg={owner:"ci-owner",allowedHorizons:["T-24h"],limit:2,leaseSeconds:120};
 const r=await queue.claim([{bytes:Buffer.from("untrusted"),packetSha256:"a".repeat(64)}],cfg);
 assert.equal(r.status,"NO_DUE_WORK");assert.equal(r.rejected,1);assert.equal(calls,0);
 await assert.rejects(queue.preserve({},async()=>null),/UNKNOWN_CLAIM/);
 await assert.rejects(queue.claim([],{...cfg,limit:3}),/CLAIM_SCOPE/);
 c.abort();const tick=createProductionPreTick({queue,readReviewedEntries:async()=>{throw Error("forbidden")},prepare:async()=>null,...cfg,signal:c.signal});
 assert.equal((await tick()).status,"PRE_STOPPED");assert.equal(calls,0);
});
test("F026/F048 S019: independent PRE wake reports uncertain member separately and continues verified peer",async()=>{
 let reads=0;const queue={claim:async()=>({claimed:2,selected:2,privateClaims:[1,2]}),preserve:async n=>{if(n===1)throw Error("uncertain");return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true}}};
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>{reads++;return []},prepare:async()=>null,owner:"ci-owner",allowedHorizons:["T-24h"],limit:2,leaseSeconds:120,signal:new AbortController().signal});
 const r=await tick();assert.equal(reads,1);assert.equal(r.processed,2);assert.equal(r.verified,1);assert.equal(r.outcomes.PRE_EXECUTION_UNKNOWN_NO_REPLAY,1);assert.equal(r.outcomes.PRE_FRAGMENT_VERIFIED,1);
});
