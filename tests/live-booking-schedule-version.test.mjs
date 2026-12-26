import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryStore,readJson} from '../server/live/store.mjs';
import {createFeed} from '../server/live/feed.mjs';
import {fakeAdb,fakeFetch,FAKE_NOW,FAKE_WATCHLIST} from '../server/live/fake-sources.mjs';

const amendSource=s=>{
 const changed = {...s,departure:{...s.departure,
   scheduledTime:{utc:'2026-12-22 18:20Z'}}};
 if(s.arrival)changed.arrival={...s.arrival,scheduledTime:{utc:'2026-12-22 20:45Z'}};
 return changed;
};
test('booked schedule and live source schedule disagreement cannot create advisor score or T−2 freeze',async()=>{
 const source=fakeAdb(),store=memoryStore();
 const adb={...source.adb,board:async(...args)=>{
   const b=await source.adb.board(...args);
   return {...b,departures:b.departures.map(f=>f.number==='WN 1234'?amendSource(f):f),
     arrivals:b.arrivals.map(f=>f.number==='WN 1234'?amendSource(f):f)};
 }};
 const r=await createFeed({adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,
   readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.equal(r.scored,0);assert.equal(r.frozen,0);
 assert.equal(r.scheduleMismatchSkipped,1);
 assert.deepEqual(await store.list('scores/'),[]);
 assert.deepEqual(await readJson(store,'alerts/current.json',{}),{});
});
test('exact enrolled booking schedule remains eligible in no-paid original synthetic pathway',async()=>{
 const source=fakeAdb(),store=memoryStore();
 const r=await createFeed({adb:source.adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,
   readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.equal(r.scheduleMismatchSkipped??0,0);
 assert.equal(r.scored,1);assert.equal(r.frozen,1);
});


test('removed last booking clears derived advisor card during idle cycle without paid source calls',async()=>{
 const store=memoryStore(),source=fakeAdb();
 const first=await createFeed({adb:source.adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.equal(first.frozen,1);
 assert.equal(Object.keys(await readJson(store,'alerts/current.json')).length,1);
 const frozen=await store.read('scores/2026-12-22.jsonl');
 const originalLog=await store.read('alerts/log/2026-12-22.jsonl');
 const calls=source.calls.length;
 const next=await createFeed({adb:source.adb,store,fetch:async()=>{throw Error('no network allowed')},now:()=>FAKE_NOW,readTrips:()=>[],env:{}}).runCycle();
 assert.equal(next.watched,0);assert.equal(next.staleBookingAlertsRemoved,1);
 assert.deepEqual(await readJson(store,'alerts/current.json'),{});
 assert.equal(source.calls.length,calls);
 assert.equal(await store.read('scores/2026-12-22.jsonl'),frozen);
 assert.equal(await store.read('alerts/log/2026-12-22.jsonl'),originalLog);
});
