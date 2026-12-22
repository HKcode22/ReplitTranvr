import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeLegs,depStateAt,arrStateAt,outcomeOf} from '../server/live/normalize.mjs';
import {flightHistory,inboundState} from '../server/live/inputs.mjs';
const T=Date.parse('2026-12-22T16:00:00Z'),M=60000;
const l={key:'WN333|STL|2026-12-22',flight:'WN333',carrier:'WN',origin:'STL',
 dest:'DEN',originTz:'UTC',destTz:'UTC',schedDep:T-3*60*M,
 schedArr:T-60*M,actDep:T-2*60*M,actArr:T-30*M,
 status:'Arrived',cancelled:false,reg:'N3AB',seenAt:T-M};
test('same-key conflicting route cannot borrow a different route actual or tail',()=>{
 const other={...l,dest:'LAS',seenAt:T};
 const z=mergeLegs([l],[other])[0];
 assert.equal(z.identityConflict,true);
 assert.equal(z.dest,'LAS');
 assert.equal(z.actDep,null);assert.equal(z.actArr,null);
 assert.equal(z.reg,null);
 assert.equal(outcomeOf(z),null);
 assert.equal(depStateAt(z,T).unknown,true);
 assert.equal(arrStateAt(z,T).unknown,true);
 const reverse=mergeLegs([other],[l])[0];
 assert.equal(reverse.identityConflict,true);
});
test('same-key changed schedule far beyond 30 minutes cannot invent a verified prediction time',()=>{
 const z=mergeLegs([l],[{...l,schedDep:l.schedDep+60*M,seenAt:T}])[0];
 assert.equal(z.identityConflict,true);
 assert.equal(z.actArr,null);
 assert.equal(z.taxiOutMin,null);
});
test('compatible duplicate same route and schedule preserves known outcome without identity quarantine',()=>{
 const z=mergeLegs([l],[{...l,seenAt:T,actArr:null}])[0];
 assert.equal(z.identityConflict,undefined);
 assert.equal(z.actArr,l.actArr);
 assert.equal(depStateAt(z,T).due,true);
});
test('quarantined tail identity cannot leak into historical recent record or previous-leg chain',()=>{
 const z=mergeLegs([l],[{...l,dest:'LAS',seenAt:T}])[0];
 const target={...l,key:'WN777|STL|2026-12-23',flight:'WN777',
  schedDep:Date.parse('2026-12-23T16:00:00Z'),seenAt:T};
 const hist=flightHistory(target,[z],{},T);
 assert.equal(hist.recent.n,0);
 const today={...target,key:'WN777|STL|2026-12-22',schedDep:T+60*M};
 const inbound=inboundState(today,[z,today],T);
 assert.equal(inbound.prevLeg,undefined);
 assert.equal(inbound.inboundBucket,'none_known');
});
