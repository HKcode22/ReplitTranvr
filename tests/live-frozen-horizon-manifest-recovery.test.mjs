import test from 'node:test';
import assert from 'node:assert/strict';
import {createFeed} from '../server/live/feed.mjs';
import {fakeAdb,fakeFetch,FAKE_NOW,FAKE_WATCHLIST} from '../server/live/fake-sources.mjs';
import {memoryStore,readJson,writeJson,readJsonl} from '../server/live/store.mjs';
import {reconcileFrozenChainHead,restoreFrozenHorizonManifest,verifyChain,dueHorizon,frozenBookingBinding,freeze} from '../server/live/scoring.mjs';
const trip=FAKE_WATCHLIST.trips[0],flight=trip.flights[0];
const manifestPath=`frozen/${trip.id}-0-${flight.date}.json`;
const day='scores/2026-12-22.jsonl';
const binding=frozenBookingBinding(trip.id,0,flight);
const feed=(store,adb=fakeAdb().adb)=>createFeed({adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,readTrips:()=>FAKE_WATCHLIST.trips,env:{}});
test('after append-head-manifest crash, verified original score repairs pointer and horizon without duplicate',async()=>{
 const store=memoryStore();const first=await feed(store).runCycle();
 assert.equal(first.frozen,1);const original=await store.read(day);
 const rows=await readJsonl(store,day);assert.equal(rows.length,1);
 store.files.delete(manifestPath);
 await writeJson(store,'scores/head.json',{hash:'genesis',count:0});
 const restarted=await feed(store).runCycle();
 assert.equal(restarted.recoveredVerifiedFrozenScoreHead.verifiedRows,1);
 assert.equal(restarted.recoveredVerifiedFrozenHorizons,1);
 assert.equal(restarted.frozen,0);assert.equal(await store.read(day),original);
 assert.deepEqual((await readJson(store,manifestPath)).horizons,[2]);
 assert.deepEqual(await verifyChain(store),{ok:true,count:1});
 assert.equal(dueHorizon(2,(await readJson(store,manifestPath)).horizons),null);
});
test('already committed head with missing index restores once and leaves immutable source unchanged',async()=>{
 const store=memoryStore(); await feed(store).runCycle();
 const original=await store.read(day);store.files.delete(manifestPath);
 const r=await feed(store).runCycle();assert.equal(r.frozen,0);
 assert.equal(r.recoveredVerifiedFrozenHorizons,1);
 assert.equal(await store.read(day),original);
 const next=await feed(store).runCycle();
 assert.equal(next.frozen,0);assert.equal(next.recoveredVerifiedFrozenHorizons,undefined);
});
test('index never transports a horizon to different departure, flight or booking',async()=>{
 const store=memoryStore();await feed(store).runCycle();
 const x=await reconcileFrozenChainHead(store,{includeHorizonIndex:true});
 const row=(await readJsonl(store,day))[0];
 const cases=[{tripId:'bbbbbbbbbbbbbbbbbbbbbbbb',flightIndex:0,departure:row.departure,serviceDate:flight.date,bookingBinding:binding},
 {tripId:trip.id,flightIndex:1,departure:row.departure,serviceDate:flight.date,bookingBinding:binding},
 {tripId:trip.id,flightIndex:0,departure:row.departure+60000,serviceDate:flight.date,bookingBinding:binding}];
 for(const c of cases.slice(0,2)){
  const r=await restoreFrozenHorizonManifest(store,x.verifiedHorizonIndex,c);
  assert.deepEqual(r.manifest.horizons,[]);assert.equal(r.restored,0);
 }
 // The third booking uses the same mutable service-date file but a different
 // authentic flight schedule. It must REFUSE old horizon [2], not return it
 // as proof that the newer (unscored) departure has already been frozen.
 const archived=await store.read(manifestPath);
 await assert.rejects(()=>restoreFrozenHorizonManifest(store,x.verifiedHorizonIndex,cases[2]),
   /PILOT_FROZEN_MANIFEST_SCHEDULE_VERSION_CONFLICT/);
 assert.equal(await store.read(manifestPath),archived);
});
test('a missing mutable manifest cannot hide an old version during a same-day rebooking',async()=>{
 const store=memoryStore();await feed(store).runCycle();
 const original=await store.read(day);
 const x=await reconcileFrozenChainHead(store,{includeHorizonIndex:true});
 const row=(await readJsonl(store,day))[0];
 store.files.delete(manifestPath);
 await assert.rejects(()=>restoreFrozenHorizonManifest(store,x.verifiedHorizonIndex,{
  tripId:trip.id,flightIndex:0,departure:row.departure+5*60000,serviceDate:flight.date,bookingBinding:binding
 }),/PILOT_FROZEN_MANIFEST_SCHEDULE_VERSION_CONFLICT/);
 assert.equal(await store.read(manifestPath),null);
 assert.equal(await store.read(day),original);
});

test('an extra mutable horizon without an immutable score cannot be trusted',async()=>{
 const store=memoryStore();await feed(store).runCycle();
 const verified=await reconcileFrozenChainHead(store,{includeHorizonIndex:true});
 const row=(await readJsonl(store,day))[0];
 const stored=await store.read(day);
 await writeJson(store,manifestPath,{horizons:[24,2]});
 await assert.rejects(()=>restoreFrozenHorizonManifest(store,verified.verifiedHorizonIndex,{
  tripId:trip.id,flightIndex:0,departure:row.departure,serviceDate:flight.date,bookingBinding:binding
 }),/PILOT_FROZEN_MANIFEST_UNVERIFIED_HORIZON_REFUSED/);
 // Not silently cleaned or represented as valid; original score immutable.
 assert.deepEqual((await readJson(store,manifestPath)).horizons,[24,2]);
 assert.equal(await store.read(day),stored);
});
test('a missing immutable score cannot bless a forged mutable horizon at all',async()=>{
 const store=memoryStore();
 await writeJson(store,manifestPath,{horizons:[2]});
 await assert.rejects(()=>restoreFrozenHorizonManifest(store,new Map(),{
   tripId:trip.id,flightIndex:0,departure:Date.parse('2026-12-22T16:00:00Z'),
   serviceDate:flight.date,bookingBinding:binding
 }),/PILOT_FROZEN_MANIFEST_UNVERIFIED_HORIZON_REFUSED/);
});
test('tampered original score log cannot be reconciled or used to restore mutable index',async()=>{
 const store=memoryStore();await feed(store).runCycle();store.files.delete(manifestPath);
 store.files.set(day,(await store.read(day)).replace('"dot":0.2','"dot":0.9'));
 // Ensure mutation is guaranteed to change original source bytes.
 const text=await store.read(day);
 store.files.set(day,text+'\nmalformed-json\n');
 await assert.rejects(()=>feed(store).runCycle(),/PILOT_FROZEN_CHAIN_INVALID_JSON/);
 assert.equal(await store.read(manifestPath),null);
});
test('an uncertain head write aborts cycle; restart reconciles without duplicate paid score',async()=>{
 const store=memoryStore();const orig=store.write.bind(store);let failed=false;
 store.write=async(path,text)=>{if(path==='scores/head.json'&&!failed){failed=true;throw Error('simulated disk head failure');}return orig(path,text)};
 await assert.rejects(()=>feed(store).runCycle(),/PILOT_FROZEN_WRITE_UNCERTAIN_ABORT_CYCLE/);
 assert.equal(failed,true);assert.equal((await readJsonl(store,day)).length,1);
 store.write=orig;
 const later=await feed(store).runCycle();
 assert.equal(later.frozen,0);assert.equal(later.recoveredVerifiedFrozenHorizons,1);
 assert.equal((await readJsonl(store,day)).length,1);
 assert.deepEqual(await verifyChain(store),{ok:true,count:1});
});


test('same departure rebooking cannot inherit a frozen horizon or leave stale advisor card',async()=>{
 const store=memoryStore();await feed(store).runCycle();
 const original=await store.read(day),archived=await store.read(manifestPath);
 const changed={...trip,flights:[{...flight,flightNumber:'9999'}]};
 const revisedBinding=frozenBookingBinding(changed.id,0,changed.flights[0]);
 assert.notEqual(revisedBinding,binding);
 const verified=await reconcileFrozenChainHead(store,{includeHorizonIndex:true});
 const row=(await readJsonl(store,day))[0];
 assert.equal(row.bookingBinding,binding);
 await assert.rejects(()=>restoreFrozenHorizonManifest(store,verified.verifiedHorizonIndex,{
  tripId:trip.id,flightIndex:0,departure:row.departure,serviceDate:flight.date,bookingBinding:revisedBinding
 }),/PILOT_FROZEN_MANIFEST_BOOKING_BINDING_CONFLICT/);
 const r=await createFeed({adb:fakeAdb().adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,
  readTrips:()=>[changed],env:{}}).runCycle();
 assert.equal(r.frozen,0);assert.equal(r.scored,0);assert.equal(r.frozenManifestHoldCount,1);
 assert.equal(r.staleBookingAlertsRemoved,1);
 assert.equal(Object.hasOwn(await readJson(store,'alerts/current.json'),trip.id+':0'),false);
 assert.equal(await store.read(day),original);assert.equal(await store.read(manifestPath),archived);
 assert.deepEqual(await verifyChain(store),{ok:true,count:1});
});
test('legacy verified frozen row has no booking-version authority; preserve history and hold',async()=>{
 const store=memoryStore();
 await freeze(store,{tripId:trip.id,flightIndex:0,flightKey:'legacy',horizon:2,
  departure:FAKE_NOW+6600000,scoredAt:FAKE_NOW,score:{cancel:.1}});
 const old=await store.read(day);
 const verified=await reconcileFrozenChainHead(store,{includeHorizonIndex:true});
 await assert.rejects(()=>restoreFrozenHorizonManifest(store,verified.verifiedHorizonIndex,{
  tripId:trip.id,flightIndex:0,departure:FAKE_NOW+6600000,serviceDate:flight.date,bookingBinding:binding
 }),/PILOT_FROZEN_MANIFEST_BOOKING_BINDING_CONFLICT/);
 assert.equal(await store.read(manifestPath),null);assert.equal(await store.read(day),old);
 assert.deepEqual(await verifyChain(store),{ok:true,count:1});
});
test('selected booked schedule binding changes on number route date or arrival revision',()=>{
 for(const patch of [{flightNumber:'9999'},{carrier:'UA'},{origin:'ORD'},{dest:'ATL'},
  {date:'2026-12-23'},{departureLocal:'12:01'},{arrivalLocal:'13:26'}])
  assert.notEqual(frozenBookingBinding(trip.id,0,{...flight,...patch}),binding);
 assert.equal(frozenBookingBinding(trip.id,0,flight),binding);
 assert.equal(frozenBookingBinding(trip.id,0,{...flight,flightNumber:null}),null);
});
