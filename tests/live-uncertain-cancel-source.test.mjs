import test from 'node:test';
import assert from 'node:assert/strict';
import {legFromAdb,outcomeOf,depStateAt,arrStateAt} from '../server/live/normalize.mjs';
import {inboundState,buildInput,eveningBefore} from '../server/live/inputs.mjs';
const M=60_000,T=Date.parse('2026-12-22T16:10:00Z');
const base={number:'WN 100',status:'CanceledUncertain',isCargo:false,
 airline:{iata:'WN',icao:'SWA'},departure:{airport:{iata:'STL',countryCode:'US',timeZone:'UTC'},
 scheduledTime:{utc:'2026-12-22 14:00Z'}},arrival:{airport:{iata:'DEN',countryCode:'US',timeZone:'UTC'},
 scheduledTime:{utc:'2026-12-22 17:00Z'}}};
test('ambiguous provider cancellation is not confirmed risk label or observed operational state',()=>{
 const l=legFromAdb(base,{seenAt:T-M});
 assert.equal(l.cancelled,false);assert.equal(l.cancelUncertain,true);
 assert.equal(outcomeOf(l),null);
 assert.equal(depStateAt(l,T).unknown,true);assert.equal(arrStateAt(l,T).unknown,true);
 const c=legFromAdb({...base,status:'Canceled'},{seenAt:T-M});
 assert.equal(c.cancelled,true);assert.equal(c.cancelUncertain,false);
 assert.equal(outcomeOf(c).cancel,1);assert.equal(depStateAt(c,T).bad,1);
});
test('ambiguous previous leg never falsely asserts a tail cancellation',()=>{
 const target={key:'WN200|STL|2026-12-22',flight:'WN200',origin:'STL',dest:'DEN',
  schedDep:T+110*M,schedArr:T+250*M,seenAt:T,originTz:'UTC'};
 const prev={...legFromAdb(base,{seenAt:T-M}),key:'p',dest:'STL',
  schedDep:T-90*M,schedArr:T+15*M,actDep:null,actArr:null};
 const a=inboundState(target,[prev,target],T);
 assert.equal(a.inboundBucket,'none_known');assert.equal(a.sourceUncertain,true);
 assert.equal(a.chainCancelled,false);
 const b=inboundState(target,[{...prev,status:'Canceled',cancelled:true},target],T);
 assert.equal(b.inboundBucket,'prev_cancelled');
});
test('uncertain flight is counted in scheduled bank but not observed bad-rate denominator',()=>{
 const target={...legFromAdb({...base,status:'Scheduled'},{seenAt:T-M}),
  key:'WN300|STL|2026-12-22',flight:'WN300',schedDep:T+110*M,schedArr:T+230*M,
  origin:'STL',dest:'DEN',originTz:'UTC',destTz:'UTC'};
 const unsure={...legFromAdb(base,{seenAt:T-M}),schedDep:T-90*M};
 const known={...unsure,key:'p2',status:'Canceled',cancelUncertain:false,cancelled:true,schedDep:T-100*M};
 const a=buildInput({T,target,network:[unsure,known],covered:()=>true,log:[]});
 assert.equal(a.input.counts.o_today.n,1);assert.equal(a.input.counts.o_today.bad,1);
 assert.equal(a.input.extra.x_origin_daily_deps,Math.log1p(2));
 const b=buildInput({T,target,network:[unsure],covered:()=>true,log:[]});
 assert.equal(b.input.counts.o_today.n,0);assert.equal(b.input.counts.o_today.bad,0);
 assert.equal(b.input.extra.x_origin_daily_deps,Math.log1p(1));
});
test('uncertain overnight source cannot become confirmed yesterday aircraft state',()=>{
 const target={origin:'STL',originTz:'UTC',schedDep:T+90*M};
 const y={...legFromAdb(base,{seenAt:T-M}),schedDep:Date.parse('2026-12-21T03:00:00Z'),
 schedArr:Date.parse('2026-12-21T04:00:00Z')};
 assert.equal(eveningBefore(target,T,[y]).z_prev_legs,null);
 assert.equal(eveningBefore(target,T,[{...y,status:'Canceled',cancelled:true}]).z_prev_legs,1);
});
