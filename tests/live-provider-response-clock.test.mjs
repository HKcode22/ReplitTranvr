import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryStore,readJsonl} from '../server/live/store.mjs';
import {createFeed} from '../server/live/feed.mjs';
import {fakeAdb,fakeFetch,FAKE_NOW,FAKE_WATCHLIST} from '../server/live/fake-sources.mjs';
const M=60_000;
test('slow HTTP response does not backdate first-seen provider sources or saved score',async()=>{
 let clock=FAKE_NOW,calls=0;const src=fakeAdb(),store=memoryStore();
 const adb={...src.adb,board:async(...args)=>{
   const x=await src.adb.board(...args);clock+=10_000;calls++;return x;
 },flightsByReg:async(...args)=>{
   const x=await src.adb.flightsByReg(...args);clock+=10_000;return x;
 }};
 const r=await createFeed({adb,store,fetch:fakeFetch(),now:()=>clock,
   readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.deepEqual(r.errors,[]);assert.ok(calls>0);assert.equal(r.frozen,1);
 const boards=(await store.list('boards/')).map(k=>JSON.parse(store.files.get(k)));
 for(const b of boards){
   assert.ok(b.pulledAt>FAKE_NOW);
   assert.equal(b.responseShapeQualified,true);
   assert.equal(b.responseAirportScopeQualified,true);
   for(const l of b.legs)assert.ok(l.seenAt>=FAKE_NOW+10_000&&l.seenAt<=b.pulledAt);
 }
 const frozen=await readJsonl(store,'scores/2026-12-22.jsonl');
 assert.equal(frozen.length,1);
 assert.ok(frozen[0].sourceSnapshotAt>frozen[0].cycleStartedAt);
 assert.ok(frozen[0].scoredAt>=frozen[0].sourceSnapshotAt);
});
test('source request crossing departure skips predeparture model inference',async()=>{
 let clock=FAKE_NOW;const src=fakeAdb(),store=memoryStore();
 const adb={...src.adb,board:async(...args)=>{
   const x=await src.adb.board(...args);clock+=180*M;return x;
 }};
 const r=await createFeed({adb,store,fetch:fakeFetch(),now:()=>clock,
   readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.equal(r.scored,0);assert.equal(r.frozen,0);
 assert.ok(r.skippedAfterDeparture>=1);
 assert.deepEqual(await store.list('scores/'),[]);
});

test('slow-but-predeparture responses that leave the 15min horizon window record a missed freeze rather than a backdated one',async()=>{
 let clock=FAKE_NOW;
 const source=fakeAdb(),store=memoryStore();
 const adb={...source.adb,board:async(...args)=>{
   const x=await source.adb.board(...args);clock+=M;return x;
 },flightsByReg:async(...args)=>{
   const x=await source.adb.flightsByReg(...args);clock+=M;return x;
 }};
 const r=await createFeed({adb,store,fetch:fakeFetch(),now:()=>clock,
   readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.deepEqual(r.errors,[]);
 assert.equal(r.frozen,0);
 assert.ok(r.skippedFreeze>=1);
 assert.deepEqual(await store.list('scores/'),[]);
});

test('unavailable board never creates a fresh receipt or frozen score',async()=>{
 const store=memoryStore(), source=fakeAdb();
 const adb={...source.adb,board:async()=>null};
 const r=await createFeed({adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,
   readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.equal(r.frozen,0);
 assert.equal(r.scored,0);
 assert.ok(r.errors.some(s=>s.includes('no fresh receipt recorded')));
 assert.deepEqual(await store.list('boards/'),[]);
});
test('future cached board cannot be reused or trigger an extra paid replacement',async()=>{
 const store=memoryStore(), source=fakeAdb();
 const p='boards/2026-12-22/STL-0.json';
 const bytes=JSON.stringify({airport:'STL',date:'2026-12-22',half:0,pulledAt:FAKE_NOW+M,legs:[]});
 await store.write(p,bytes);
 const r=await createFeed({adb:source.adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,
   readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.equal(r.scored,0);
 assert.equal(r.frozen,0);
 assert.equal(await store.read(p),bytes);
 assert.ok(r.errors.some(s=>s.includes('Future board cache receipt')));
 assert.ok(!source.calls.some(x=>x[0]==='board'));
});


test('wrong aircraft facts are unknown and legacy identity-free cache stays untouched',async()=>{
 const source=fakeAdb(),store=memoryStore();
 const bad=async reg=>({reg:'NWRONG',numSeats:999});
 const adb={...source.adb,aircraft:bad};
 const oldPath='cache/aircraft/N8601F.json',old=JSON.stringify({at:FAKE_NOW,data:{numSeats:999}});
 await store.write(oldPath,old);
 const r=await createFeed({adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,
  readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.deepEqual(r.errors,[]);assert.equal(r.frozen,1);
 const frozen=(await readJsonl(store,'scores/2026-12-22.jsonl'))[0];
 assert.equal(frozen.input.extra.z_seats,null);
 assert.equal(frozen.input.extra.z_ftyp_seats,null);
 assert.equal(await store.read(oldPath),old);
 const current=JSON.parse(await store.read('cache/aircraft/N8600F.json'));
 assert.equal(current.responseRegistrationVerified,false);assert.equal(current.data,null);
});
test('backwards history response clock cannot persist history or freeze a score',async()=>{
 const source=fakeAdb(),store=memoryStore();let clock=FAKE_NOW;
 const adb={...source.adb,flightHistory:async(...args)=>{
   const rows=await source.adb.flightHistory(...args);clock-=1;return rows;
 }};
 const r=await createFeed({adb,store,fetch:fakeFetch(),now:()=>clock,
  readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.equal(r.frozen,0);assert.equal(r.scored,0);
 assert.ok(r.errors.some(x=>x.includes('History source clock reversed or invalid')));
 assert.deepEqual(await store.list('history/'),[]);
});
