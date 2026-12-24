import test from 'node:test';
import assert from 'node:assert/strict';
import {legFromAdb,mergeLegs,depStateAt,outcomeOf} from '../server/live/normalize.mjs';

const T=Date.parse('2026-12-22T16:10:00Z'), M=60000;
const flight={number:'WN1234',airline:{iata:'WN',icao:'SWA'},status:'Scheduled',
 departure:{airport:{iata:'STL',timeZone:'UTC',countryCode:'US'},
 scheduledTime:{utc:'2026-12-22 15:00Z'}},
 arrival:{airport:{iata:'DEN',timeZone:'UTC',countryCode:'US'},
 scheduledTime:{utc:'2026-12-22 17:00Z'}}};
const leg=x=>legFromAdb(x,{seenAt:T});

test('malformed number with a leading valid flight substring cannot alias a genuine flight',()=>{
 const actual=leg(flight);
 assert.equal(actual.flight,'WN1234');
 for(const number of ['WN12345','WN1234/2','WNx1234','AB!1234',
   'WN12 34','A WN1234','garbage1234','WN1234B/invalid']){
  assert.equal(leg({...flight,number}),null,number);
 }
});
test('bare provider numeric flight number still needs a qualified IATA carrier',()=>{
 for(const number of ['1234','001234','1234A']){
  const r=leg({...flight,number});
  assert.equal(r.flight,'WN1234',number);
 }
 for(const bad of [null,{}, {iata:'WNZZ'},{iata:'?'},{iata:1}]){
  assert.equal(leg({...flight,number:'1234',airline:bad}),null);
 }
});
test('genuine prefixed flight number and documented suffix retain original support',()=>{
 for(const number of ['WN 1234','WN001234','WN1234A']){
  assert.equal(leg({...flight,number}).flight,'WN1234',number);
 }
});
test('Unknown versus ground status at identical receipt remains quarantined',()=>{
 const standard=leg(flight);
 const unknown={...standard,status:'Unknown'};
 for(const pair of [[standard,unknown],[unknown,standard]]){
  const r=mergeLegs(pair)[0];
  assert.equal(r.identityConflict,true);
  assert.equal(depStateAt(r,T).unknown,true);
  assert.equal(outcomeOf(r),null);
 }
});
test('known phase disagreements still quarantine, while later chronological status progression is valid',()=>{
 const standard=leg(flight), flying={...standard,status:'Departed'};
 for(const pair of [[standard,flying],[flying,standard]])
  assert.equal(mergeLegs(pair)[0].identityConflict,true);
 const later={...flying,seenAt:T+M};
 const safe=mergeLegs([standard,later])[0];
 assert.equal(safe.identityConflict,undefined);
 assert.equal(safe.status,'Departed');
});

test('numeric-only carrier-looking prefix cannot split a bare flight into false airline identity',()=>{
 const base={number:'1234',status:'Scheduled',airline:{iata:'WN',icao:'SWA'},
   departure:{airport:{iata:'STL',timeZone:'UTC',countryCode:'US'},
     scheduledTime:{utc:'2026-12-22 15:00Z'}},
   arrival:{airport:{iata:'DEN',timeZone:'UTC',countryCode:'US'},
     scheduledTime:{utc:'2026-12-22 17:00Z'}}};
 for(const number of ['1234','001234','1234A']){
   const row=legFromAdb({...base,number},{seenAt:Date.parse('2026-12-22T16:00:00Z')});
   assert.equal(row.flight,'WN1234',number);
 }
 for(const number of ['991234','9912345','0012345']){
   assert.equal(legFromAdb({...base,number},{seenAt:Date.parse('2026-12-22T16:00:00Z')}),null,number);
 }
});
