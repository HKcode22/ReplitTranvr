import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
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

test("F026/F048 S019: conflicting authenticated PRE packets never select either version",async()=>{
 const H=x=>x.repeat(64),hash=b=>createHash("sha256").update(b).digest("hex"),scope={manifestSha256:H("a"),rightsSha256:H("b"),approvedCodeSha:"c".repeat(40)};
 function packet(variant){const bytes=Buffer.from(JSON.stringify({schema:"v39.phase5.github-native-t24-pre-witness-reviewed.v1",reviewedCodeSha:scope.approvedCodeSha,witnessReview:{variant},prePermit:{manifestSha256:scope.manifestSha256,queryDigestSha256:H("d"),flightInstanceId:"leg:test:12345",horizon:"T-24h",selectedTNativeUtc:"2026-12-17T00:00:00.000Z",expectedSourcePopulationQueryId:"12345678-1234-4234-9234-123456789012",expectedSourceResponseSha256:H("e"),expectedReviewedSourceRightsSha256:scope.rightsSha256,maxPopulationStalenessSeconds:3600,runDayIndex:18,independentlyReviewedNativeTEvidenceSha256:H("f"),identityEvidenceTier:"PROVIDER_NATIVE_OPERATING_LEG"}}));return {bytes,packetSha256:hash(bytes)}}
 let opened=0;const pool={connect:async()=>{opened++;throw Error("forbidden")}};
 const queue=createProductionPreQueue({pool,fragmentReader:pool,fragmentReaderLogin:"phase7_pre_reader_fixture",scope,authenticatePacket:async()=>true,assertCommissioned:async()=>true,liveAdmission:async()=>true,signal:new AbortController().signal});
 const r=await queue.claim([packet(1),packet(2),packet(1)],{owner:"ci-owner",allowedHorizons:["T-24h"],limit:2,leaseSeconds:120});
 assert.equal(r.status,"NO_DUE_WORK");assert.equal(r.conflictingMembers,1);assert.equal(r.rejected,3);assert.equal(opened,0);
});
