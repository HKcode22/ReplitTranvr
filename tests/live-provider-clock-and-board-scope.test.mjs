import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAdbTime} from '../server/live/util.mjs';
import {boardResponseScopeQualified,legsFromBoard,legFromAdb} from '../server/live/normalize.mjs';
import {createFeed} from '../server/live/feed.mjs';
import {memoryStore} from '../server/live/store.mjs';
import {fakeAdb,fakeFetch,FAKE_NOW,FAKE_WATCHLIST} from '../server/live/fake-sources.mjs';
const T=Date.parse('2026-12-22T18:00:00Z');
const known={STL:{iata:'STL',icao:'KSTL',country:'US',tz:'America/Chicago'}};
const ap=(iata,icao)=>({iata,icao,countryCode:'US',timeZone:'America/Chicago'});
const f={number:'WN1234',airline:{iata:'WN'},status:'Expected',
 departure:{airport:ap('STL','KSTL'),scheduledTime:{utc:'2026-12-22 18:00Z'}},
 arrival:{airport:ap('DEN','KDEN'),scheduledTime:{utc:'2026-12-22 20:00Z'}}};
test('explicit provider time is independent of host zone and cannot normalize invalid dates',()=>{
 for(const x of ['2026-12-22 18:00Z','2026-12-22T18:00:00Z','2026-12-22 12:00-06:00','2026-12-22T12:00-0600',
  {utc:'2026-12-22 18:00Z',local:'2026-12-22 12:00-06:00'},
  {utc:'2026-12-22 18:00Z',local:'2026-12-22 12:00'},
  {local:'2026-12-22 12:00-06:00'}])assert.equal(parseAdbTime(x),T);
 for(const x of ['2026-12-22 12:00','2026-02-30 12:00Z','2026-12-22 24:00Z',
  '2026-12-22 18:60Z','2026-12-22 18:00+99:00',123,{},null,
  {local:'2026-12-22 12:00'},{utc:'2026-12-22 18:00'},
  {utc:'2026-12-22 18:00Z',local:'2026-12-22 12:00-05:00'}])assert.equal(parseAdbTime(x),null);
 assert.equal(parseAdbTime('2024-02-29 00:00Z'),Date.parse('2024-02-29T00:00:00Z'));
 assert.equal(legFromAdb({...f,departure:{...f.departure,scheduledTime:{local:'2026-12-22 12:00'}}}),null);
 assert.equal(legFromAdb({...f,arrival:{...f.arrival,scheduledTime:{local:'2026-12-22 14:00'}}}).schedArr,null);
});
test('board scope rejects explicit wrong-side IATA, ICAO and country without rewriting movement',()=>{
 const good={departures:[f],arrivals:[]};
 assert.equal(boardResponseScopeQualified(good,'STL',known),true);
 const movementOnly={...f,departure:undefined,movement:f.departure};
 assert.equal(boardResponseScopeQualified({departures:[movementOnly],arrivals:[]},'STL',known),true);
 assert.equal(legsFromBoard({departures:[movementOnly]}, {airport:'STL',known,seenAt:T})[0].origin,'STL');
 const omitted={...f,departure:{scheduledTime:f.departure.scheduledTime}};
 assert.equal(boardResponseScopeQualified({departures:[omitted],arrivals:[]},'STL',known),true);
 assert.equal(legsFromBoard({departures:[omitted]}, {airport:'STL',known,seenAt:T})[0].origin,'STL');
 for(const airport of [ap('ORD','KORD'),{icao:'KORD'},{iata:'STL',countryCode:'CA'},'STL']){
  const wrong={...f,departure:undefined,movement:{...f.departure,airport}};
  const board={departures:[f,wrong],arrivals:[]};
  assert.equal(boardResponseScopeQualified(board,'STL',known),false);
  assert.equal(legsFromBoard(board,{airport:'STL',known,seenAt:T}).length,1);
 }
 assert.equal(boardResponseScopeQualified({departures:[],arrivals:[f]},'STL',known),false);
 assert.equal(boardResponseScopeQualified({departures:[],arrivals:[f]},'DEN',{}),true);
});
test('wrong airport board must not record a fresh complete receipt or score',async()=>{
 const store=memoryStore(),source=fakeAdb(),old=source.adb.board;
 source.adb.board=async(iata,...args)=>{
   const b=await old(iata,...args);
   if(iata==='STL')b.departures.push({...f,departure:{...f.departure,airport:ap('ORD','KORD')}});
   return b;
 };
 const r=await createFeed({adb:source.adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,
  readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.equal(r.scored,0);
 assert.equal(r.frozen,0);
 assert.ok(r.errors.some(x=>x.includes('wrong airport scope')));
 assert.equal((await store.list('boards/2026-12-22/')).filter(x=>x.includes('STL')).length,0);
});
test('conflicting airport metadata cannot authorize an unrelated board request',async()=>{
 const store=memoryStore(),source=fakeAdb(),old=source.adb.airport;
 source.adb.airport=async(iata)=>({...await old(iata),iata:'ORD'});
 const r=await createFeed({adb:source.adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,
  readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.equal(r.scored,0);assert.equal(r.watched,0);
 assert.ok(r.errors.some(x=>x.includes('Airport response identity conflicts')));
 assert.equal(source.calls.some(([kind])=>kind==='board'),false);
});
