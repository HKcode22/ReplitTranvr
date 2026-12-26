import {test} from "node:test";
import assert from "node:assert/strict";
import {DRAND_DEFAULT_CHAIN as C,roundTimeMs,firstRoundAtOrAfter,selectSeedRound,verifyBeaconAgreement,deriveCycleSeed,fetchAgreedBeacon} from "../server/collection/cycle-seed-beacon.mjs";
// Real values read from two independent public relays (round 1000, default chain).
const real={round:1000,randomness:"fe290beca10872ef2fb164d2aa4442de4566183ec51c56ff3cd603d930e54fdd",signature:"b44679b9a59af2ec876b1a6b1ad52ea9b1615fc3982b19576350f93447cb1125e342b73a8dd2bacbe47e4b6b63ed5e39"};
const two=()=>[{relay:C.relays[0],...real},{relay:C.relays[1],...real}];
const g="3".repeat(64),f="4".repeat(64);
test("round arithmetic is exact and a selected round did not exist at freeze time",()=>{
 assert.equal(roundTimeMs(1),C.genesisTimeSeconds*1000);
 const t=Date.parse("2027-02-14T06:00:00.000Z"),r=firstRoundAtOrAfter(t);
 assert.ok(roundTimeMs(r)>=t&&roundTimeMs(r-1)<t);
 const freeze="2026-12-26T14:00:00.000Z",s=selectSeedRound({freezeUtc:freeze,leadSeconds:600});
 assert.ok(roundTimeMs(s)>=Date.parse(freeze)+600000&&roundTimeMs(s-1)<Date.parse(freeze)+600000);
 assert.throws(()=>selectSeedRound({freezeUtc:"2026-12-26",leadSeconds:600}),/FREEZE_OR_LEAD/);
 assert.throws(()=>selectSeedRound({freezeUtc:freeze,leadSeconds:10}),/FREEZE_OR_LEAD/);
});
test("two agreeing real relay responses verify; every tampering is refused",()=>{
 assert.equal(verifyBeaconAgreement({round:1000,responses:two()}).randomness,real.randomness);
 assert.throws(()=>verifyBeaconAgreement({round:1000,responses:[two()[0]]}),/AGREEMENT_INPUT/);
 assert.throws(()=>verifyBeaconAgreement({round:1000,responses:[two()[0],two()[0]]}),/RELAYS_NOT_DISTINCT/);
 assert.throws(()=>verifyBeaconAgreement({round:1001,responses:two()}),/RESPONSE_SHAPE/);
 const bad=two();bad[1]={...bad[1],randomness:"a".repeat(64)};
 assert.throws(()=>verifyBeaconAgreement({round:1000,responses:bad}),/RANDOMNESS_NOT_SHA256_OF_SIGNATURE/);
 const sig=two();sig[1]={...sig[1],signature:"b".repeat(96),randomness:"7fdb7d3b2d5c10e8b0ae4f5a4b1b22b5a4b5e11a13d1fbd2f1b2a8cf4b6a5c11"};
 assert.throws(()=>verifyBeaconAgreement({round:1000,responses:sig}),/RANDOMNESS_NOT_SHA256_OF_SIGNATURE|RELAYS_DISAGREE/);
});
test("seed is deterministic, bound to geometry, frame and round, and changes with any of them",()=>{
 const a=verifyBeaconAgreement({round:1000,responses:two()}),s=deriveCycleSeed({geometrySha256:g,frameSha256:f,agreed:a});
 assert.match(s.crossoverSeed,/^[0-9a-f]{64}$/);
 assert.equal(deriveCycleSeed({geometrySha256:g,frameSha256:f,agreed:a}).crossoverSeed,s.crossoverSeed);
 assert.notEqual(deriveCycleSeed({geometrySha256:"5".repeat(64),frameSha256:f,agreed:a}).crossoverSeed,s.crossoverSeed);
 assert.notEqual(deriveCycleSeed({geometrySha256:g,frameSha256:"5".repeat(64),agreed:a}).crossoverSeed,s.crossoverSeed);
 assert.notEqual(deriveCycleSeed({geometrySha256:g,frameSha256:f,agreed:{...a,round:1001}}).crossoverSeed,s.crossoverSeed);
});
test("fetch uses every relay, refuses a future round and any single-relay disagreement",async()=>{
 const urls=[],fj=async u=>{urls.push(u);return real};
 const a=await fetchAgreedBeacon({round:1000,fetchJson:fj,nowMs:Date.now()});
 assert.equal(a.relays.length,2);assert.equal(urls.length,2);assert.ok(urls.every(u=>u.includes(C.chainHash+"/public/1000")));
 await assert.rejects(fetchAgreedBeacon({round:99999999,fetchJson:fj,nowMs:Date.now()}),/NOT_YET_PUBLISHED/);
 let n=0;await assert.rejects(fetchAgreedBeacon({round:1000,fetchJson:async()=>(++n===1?real:{...real,signature:"c".repeat(96)}),nowMs:Date.now()}),/RANDOMNESS_NOT_SHA256|RELAYS_DISAGREE/);
});
