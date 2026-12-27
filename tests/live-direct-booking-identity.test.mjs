import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryStore,readJson} from '../server/live/store.mjs';
import {createFeed} from '../server/live/feed.mjs';
import {fakeAdb,fakeFetch,FAKE_NOW,FAKE_WATCHLIST} from '../server/live/fake-sources.mjs';

// All provider payloads here are fictional; no provider calls or secrets.
async function runDirect(transform) {
  const source=fakeAdb(),store=memoryStore();
  const original=(await source.adb.board('STL')).departures.find(f=>f.number==='WN 1234');
  assert.ok(original);
  let directCalls=0;
  const adb={...source.adb,board:async(...args)=>{
    const b=await source.adb.board(...args);
    return {...b,departures:b.departures.filter(f=>f.number!=='WN 1234'),
      arrivals:b.arrivals.filter(f=>f.number!=='WN 1234')};
  },flight:async()=>{directCalls++;return transform(original);}};
  const result=await createFeed({adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,
    readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
  assert.equal(directCalls,1);
  return {result,store};
}
async function refused({result,store}){
  assert.equal(result.scored,0);assert.equal(result.frozen,0);
  assert.deepEqual(await store.list('scores/'),[]);
  assert.deepEqual(await readJson(store,'alerts/current.json',{}),{});
}
test('direct flight fallback rejects another flight number even with exact route and schedule',async()=>{
  await refused(await runDirect(f=>[{...f,number:'WN 9999'}]));
});
test('direct fallback finds the actual booked flight when an unrelated same-route row comes first',async()=>{
  const {result}=await runDirect(f=>[{...f,number:'WN 9999'},f]);
  assert.equal(result.scored,1);assert.equal(result.frozen,1);
});
test('contradictory direct copies are quarantined, not selected in response order',async()=>{
  for(const reverse of [false,true]){
    const out=await runDirect(f=>{
      const copies=[f,{...f,status:'Canceled'}];
      return reverse?copies.reverse():copies;
    });
    await refused(out);
    assert.equal(out.result.identityConflictsSkipped,1);
  }
});
test('two operating identities for the same marketing booking are ambiguous',async()=>{
  const out=await runDirect(f=>[f,{...f,callSign:'UAL1234'}]);
  await refused(out);
  assert.equal(out.result.identityConflictsSkipped,1);
});
test('identical same-receipt direct duplicates do not suppress the exact booked flight',async()=>{
  const {result}=await runDirect(f=>[f,f]);
  assert.equal(result.scored,1);assert.equal(result.frozen,1);
});
