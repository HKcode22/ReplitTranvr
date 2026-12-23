import test from 'node:test';
import assert from 'node:assert/strict';
import { depStateAt, arrStateAt } from '../server/live/normalize.mjs';
import { buildInput } from '../server/live/inputs.mjs';

const M=60_000,T=Date.parse('2026-12-22T16:10:00Z');
const scheduled=T-60*M;
const leg={key:'WN24|STL|2026-12-22',flight:'WN24',carrier:'WN',origin:'STL',dest:'DEN',
  originTz:'UTC',destTz:'UTC',schedDep:scheduled,schedArr:scheduled,
  status:'Scheduled',cancelled:false,diverted:false,actDep:null,actArr:null,
  seenAt:scheduled-5*M};

test('a stale predeparture board is never a witnessed 15m late departure or arrival',()=>{
  assert.equal(depStateAt(leg,T).unknown,true);
  assert.equal(arrStateAt(leg,T).unknown,true);
  const early={...leg,seenAt:scheduled+14*M};
  assert.equal(depStateAt(early,T).unknown,true);
  assert.equal(arrStateAt(early,T).unknown,true);
  const threshold={...leg,seenAt:scheduled+15*M};
  assert.equal(depStateAt(threshold,T).bad,1);
  assert.equal(arrStateAt(threshold,T).bad,1);
});

test('an actual observed by its own receiver receipt remains classified accurately',()=>{
  const punctual={...leg,actDep:scheduled+5*M,actArr:scheduled+6*M,
    seenAt:scheduled+20*M,status:'Arrived'};
  assert.equal(depStateAt(punctual,T).bad,0);
  assert.equal(arrStateAt(punctual,T).bad,0);
  const late={...punctual,actDep:scheduled+20*M,actArr:scheduled+25*M,
    seenAt:scheduled+30*M};
  assert.equal(depStateAt(late,T).bad,1);
  assert.equal(arrStateAt(late,T).bad,1);
});

test('unreceived actual clocks and arrived/departed without event time stay unknown',()=>{
  const premature={...leg,actDep:scheduled+30*M,actArr:scheduled+25*M,
    seenAt:scheduled+20*M,status:'Arrived'};
  assert.equal(depStateAt(premature,T).unknown,true);
  assert.equal(arrStateAt(premature,T).unknown,true);
  const departed={...leg,status:'Departed',seenAt:scheduled+45*M};
  assert.equal(depStateAt(departed,T).unknown,true);
  const arrived={...leg,status:'Arrived',seenAt:scheduled+45*M};
  assert.equal(arrStateAt(arrived,T).unknown,true);
  const cancelled={...leg,status:'Canceled',cancelled:true,seenAt:scheduled+20*M};
  assert.equal(depStateAt(cancelled,T).bad,1);
  assert.equal(arrStateAt(cancelled,T).bad,1);
});

test('stale input is not counted as observed bad-rate denominator, but retains scheduled bank',()=>{
 const target={...leg,key:'WN100|STL|2026-12-22',flight:'WN100',
  schedDep:T+90*M,schedArr:T+200*M,seenAt:T};
 const make=(network)=>buildInput({T,target,network,log:[],covered:()=>true}).input;
 const stale=make([leg]);
 const witnessed=make([{...leg,seenAt:scheduled+20*M}]);
 assert.equal(stale.counts.o_today.n,0);
 assert.equal(stale.counts.o_today.bad,0);
 assert.equal(witnessed.counts.o_today.n,1);
 assert.equal(witnessed.counts.o_today.bad,1);
 assert.equal(stale.extra.x_origin_daily_deps,witnessed.extra.x_origin_daily_deps);
});

test('unknown scheduled arrival and invalid actual event do not become negative status evidence',()=>{
 const missing={...leg,schedArr:null,seenAt:T};
 assert.equal(arrStateAt(missing,T).unknown,true);
 const invalid={...leg,actDep:NaN,actArr:NaN,seenAt:T};
 assert.equal(depStateAt(invalid,T).unknown,true);
 assert.equal(arrStateAt(invalid,T).unknown,true);
});