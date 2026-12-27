import test from 'node:test';
import assert from 'node:assert/strict';
import {legFromAdb,mergeLegs,outcomeOf,depStateAt,arrStateAt} from '../server/live/normalize.mjs';
const T=Date.parse('2026-12-22T15:00:00Z');
const base={number:'WN 100',airline:{iata:'WN',icao:'SWA'},status:'Scheduled',
 aircraft:{reg:'N123AB',model:'B737'},
 departure:{airport:{iata:'STL',countryCode:'US',timeZone:'UTC'},scheduledTime:{utc:'2026-12-22 12:00Z'}},
 arrival:{airport:{iata:'DEN',countryCode:'US',timeZone:'UTC'},scheduledTime:{utc:'2026-12-22 14:00Z'}}};
const parse=x=>legFromAdb(x,{seenAt:T});
test('confirmed cancel cannot simultaneously claim physical runway departure',()=>{
 const x=parse({...base,status:'Canceled',departure:{...base.departure,runwayTime:{utc:'2026-12-22 12:20Z'}}});
 assert.equal(x.cancelled,true); assert.equal(x.identityConflict,true); assert.equal(x.sourceStateConflict,true);
 assert.equal(x.actDep,null); assert.equal(x.reg,null); assert.equal(x.model,null);
 assert.equal(outcomeOf(x),null); assert.equal(depStateAt(x,T).unknown,true);
 assert.equal(arrStateAt(x,T).unknown,true); assert.equal(mergeLegs([x])[0].identityConflict,true);
});
test('uncertain cancel with arrival runway report is quarantined',()=>{
 const x=parse({...base,status:'CanceledUncertain',arrival:{...base.arrival,runwayTime:{utc:'2026-12-22 14:20Z'}}});
 assert.equal(x.cancelUncertain,true); assert.equal(x.identityConflict,true);
 assert.equal(x.actArr,null); assert.equal(outcomeOf(x),null);
});
test('single source cannot land before takeoff',()=>{
 const x=parse({...base,status:'Arrived',
  departure:{...base.departure,runwayTime:{utc:'2026-12-22 12:30Z'}},
  arrival:{...base.arrival,runwayTime:{utc:'2026-12-22 12:00Z'}}});
 assert.equal(x.identityConflict,true); assert.equal(x.actDep,null);
 assert.equal(x.actArr,null); assert.equal(x.reg,null); assert.equal(outcomeOf(x),null);
});
test('valid canceled, estimate-only and physically ordered operated observations preserved',()=>{
 const c=parse({...base,status:'Canceled'});
 assert.equal(c.identityConflict,undefined); assert.equal(c.cancelled,true);
 assert.equal(outcomeOf(c).cancel,1);
 const e=parse({...base,status:'Canceled',departure:{...base.departure,revisedTime:{utc:'2026-12-22 12:10Z'}}});
 assert.equal(e.identityConflict,undefined);
 const z=parse({...base,status:'Arrived',
   departure:{...base.departure,runwayTime:{utc:'2026-12-22 12:10Z'}},
   arrival:{...base.arrival,runwayTime:{utc:'2026-12-22 14:10Z'}}});
 assert.equal(z.identityConflict,undefined); assert.equal(z.reg,'N123AB');
 assert.equal(z.actDep,Date.parse('2026-12-22T12:10:00Z'));
 assert.equal(z.actArr,Date.parse('2026-12-22T14:10:00Z'));
});
