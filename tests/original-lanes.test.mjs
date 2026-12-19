import test from "node:test";
import assert from "node:assert/strict";
import {createOriginalWaveCoordinator,spreadSignedOriginalPackets} from "../server/collection/original-lanes.mjs";
const man="a".repeat(64),hash="b".repeat(64);
const id=n=>"c23e4567-e89b-42d3-a456-"+String(n).padStart(12,"0");
const p=(n,overrides={})=>({manifestSha256:man,expectedSourcePopulationQueryId:id(n),expectedSourceResponseSha256:hash,...overrides});
test("C+D/S008 native four-shard source collision does not block disjoint original",async()=>{
 const waves=createOriginalWaveCoordinator();let start=[],release;
 let signalStart;const started=new Promise(resolve=>{signalStart=resolve});
 const held=new Promise(resolve=>{release=resolve});
 const first=waves.withSourceOriginals([p(1)],async()=>{start.push("same-A");signalStart();await held;return 1});
 await started;
 const peer=waves.withSourceOriginals([p(1)],async()=>{start.push("same-B");return 2});
 const distinct=waves.withSourceOriginals([p(2)],async()=>{start.push("different-C");return 3});
 assert.equal(await distinct,3);
 assert.deepEqual(start,["same-A","different-C"]);
 release();
 assert.deepEqual(await Promise.all([first,peer]),[1,2]);
 assert.deepEqual(start,["same-A","different-C","same-B"]);
});
test("S019 multi-source overlap is deadlock-free and never retries an unknown commit",async()=>{
 const waves=createOriginalWaveCoordinator();let firstStarted,release;
 const started=new Promise(resolve=>{firstStarted=resolve});
 const gate=new Promise(resolve=>{release=resolve});
 const calls=[];
 const one=waves.withSourceOriginals([p(1),p(2)],async()=>{calls.push("first");firstStarted();await gate;throw Error("UNKNOWN_COMMIT_READ_ONLY")});
 await started;
 const two=waves.withSourceOriginals([p(2),p(3)],async()=>{calls.push("second");return "verified"});
 const independent=waves.withSourceOriginals([p(4)],async()=>{calls.push("independent");return "committed"});
 assert.equal(await independent,"committed");
 assert.deepEqual(calls,["first","independent"]);
 release();
 await assert.rejects(one,/UNKNOWN_COMMIT_READ_ONLY/);
 assert.equal(await two,"verified");
 assert.deepEqual(calls,["first","independent","second"]);
 const later=await waves.withSourceOriginals([p(1)],async()=>{calls.push("later");return 1});
 assert.equal(later,1);
 assert.equal(calls.filter(x=>x==="first").length,1);
});
test("S014/S019 refuses forged or divergent signed original before executing work",async()=>{
 const waves=createOriginalWaveCoordinator();let writes=0;
 for(const bad of [[],[p(1,{manifestSha256:"bad"})],[p(1),p(1,{expectedSourceResponseSha256:"d".repeat(64)})],
   Array.from({length:97},()=>p(1)),[p(1,{expectedSourcePopulationQueryId:"garbled"})]]){
  await assert.rejects(waves.withSourceOriginals(bad,async()=>{writes++}),/UNAUTHENTICATED_SOURCE/);
 }
 assert.equal(writes,0);
});

test("C+D/S019: a waiting multi-source shard does not reserve an independent free source",async()=>{
 const wave=createOriginalWaveCoordinator(),events=[];
 let openBusy,signalBusy;const busy=new Promise(r=>{openBusy=r}),started=new Promise(r=>{signalBusy=r});
 const first=wave.withSourceOriginals([p(1)],async()=>{events.push("busy");signalBusy();await busy;return 1});
 await started;
 const waiting=wave.withSourceOriginals([p(1),p(2)],async()=>{events.push("waiting");return 2});
 const free=wave.withSourceOriginals([p(2)],async()=>{events.push("free");return 3});
 let result;
 try{result=await Promise.race([free,new Promise(resolve=>setTimeout(()=>resolve("TIMEOUT"),1500))]);}
 finally{openBusy()}
 assert.equal(result,3,"an independent source cannot be reserved by a blocked multi-source peer");
 assert.deepEqual(await Promise.all([first,waiting]),[1,2]);
 assert.deepEqual(events,["busy","free","waiting"]);
});

test("S014/C+D: conflicting original hashes in different signed shard invocations fail before Stage14",async()=>{
 const waves=createOriginalWaveCoordinator();let attempted=0;
 assert.equal(await waves.withSourceOriginals([p(1)],async()=>{attempted++;return "verified"}),"verified");
 await assert.rejects(
  waves.withSourceOriginals([p(1,{expectedSourceResponseSha256:"d".repeat(64)})],async()=>{attempted++;return "INVALID"}),
  /UV022_ORIGINAL_WAVE_UNAUTHENTICATED_SOURCE/
 );
 assert.equal(attempted,1);
 assert.equal(await waves.withSourceOriginals([p(1)],async()=>{attempted++;return "next"}),"next");
 assert.equal(attempted,2);
});

test("C+D/E T24 source-aware interleaving keeps distinct originals in first four lanes",()=>{
 const make=(name,n)=>({name,permit:p(n),cutoff:Date.parse("2030-01-01T00:00:00.000Z")});
 const selected=[make("a1",1),make("a2",1),make("a3",1),make("a4",1),make("b1",2),make("c1",3),make("b2",2)];
 const out=spreadSignedOriginalPackets(selected,x=>x.permit,x=>x.cutoff);
 assert.deepEqual(out.map(x=>x.name),["a1","b1","c1","a2","b2","a3","a4"]);
 assert.equal(new Set(out).size,7);
 assert.deepEqual(selected.map(x=>x.name),["a1","a2","a3","a4","b1","c1","b2"]);
});
test("C+D/E T24 source spread rejects cross-shard hash drift before any work",()=>{
 const selected=[{permit:p(1),cutoff:1000},{permit:p(1,{expectedSourceResponseSha256:"f".repeat(64)}),cutoff:1000}];
 assert.throws(()=>spreadSignedOriginalPackets(selected,x=>x.permit,x=>x.cutoff),/UNAUTHENTICATED_SOURCE/);
 assert.throws(()=>spreadSignedOriginalPackets(Array.from({length:385},()=>({permit:p(1),cutoff:1000})),x=>x.permit,x=>x.cutoff),/UNAUTHENTICATED_SOURCE/);
});

test("Amendment E/S024 T24 original-aware fairness does not reorder earlier signed cutoffs",()=>{
 const mk=(name,n,cutoff)=>({name,permit:p(n),cutoff});
 const selected=[mk("A1",1,1000),mk("A2",1,1000),mk("B1",2,1000),mk("A3",1,1001),mk("C1",3,1001)];
 const out=spreadSignedOriginalPackets(selected,x=>x.permit,x=>x.cutoff);
 assert.deepEqual(out.map(x=>x.name),["A1","B1","A2","A3","C1"]);
 assert.deepEqual(out.map(x=>x.cutoff),[1000,1000,1000,1001,1001]);
 assert.throws(()=>spreadSignedOriginalPackets([...selected].reverse(),x=>x.permit,x=>x.cutoff),/UNAUTHENTICATED_SOURCE/);
 assert.throws(()=>spreadSignedOriginalPackets(selected,x=>x.permit,()=>NaN),/UNAUTHENTICATED_SOURCE/);
});

test("F005/S019: authenticated original cannot change during source-wave wait before Stage14",async()=>{
 const wave=createOriginalWaveCoordinator(),signed=p(1);let release,entered;
 const started=new Promise(resolve=>{entered=resolve});
 const gate=new Promise(resolve=>{release=resolve});
 const running=wave.withSourceOriginals([p(1)],async()=>{entered();await gate;return "observed"});
 await started;
 let writes=0;
 const pending=wave.withSourceOriginals([signed],async()=>{writes++;return "unsafe"});
 signed.expectedSourceResponseSha256="d".repeat(64);
 release();
 assert.equal(await running,"observed");
 await assert.rejects(pending,/UNAUTHENTICATED_SOURCE/);
 assert.equal(writes,0,"mutated source may not enter Stage14 after waiting");
 const other=await wave.withSourceOriginals([p(2)],async()=>{writes++;return "independent"});
 assert.equal(other,"independent");assert.equal(writes,1);
});
