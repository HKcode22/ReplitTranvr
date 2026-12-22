import test from 'node:test';
import assert from 'node:assert/strict';
import {buildInput} from '../server/live/inputs.mjs';
const M=60_000,T=Date.parse('2026-12-22T21:00:00Z');
const target={key:'WN999|STL|2026-12-22',flight:'WN999',carrier:'WN',
  origin:'STL',dest:'DEN',originTz:'UTC',destTz:'UTC',
  schedDep:Date.parse('2026-12-22T23:00:00Z'),
  schedArr:Date.parse('2026-12-23T02:00:00Z'),seenAt:T};
const prevDayArrival={key:'WN555|LAS|2026-12-22',flight:'WN555',
  carrier:'WN',origin:'LAS',dest:'DEN',originTz:'UTC',destTz:'UTC',
  schedDep:Date.parse('2026-12-22T18:30:00Z'),
  schedArr:Date.parse('2026-12-22T20:00:00Z'),
  actDep:Date.parse('2026-12-22T18:40:00Z'),
  actArr:Date.parse('2026-12-22T20:10:00Z'),
  status:'Arrived',seenAt:T-15*M,cancelled:false};
test('overnight forecast cannot use prior-service-day destination arrivals',()=>{
 const z=buildInput({T,target,network:[prevDayArrival],log:[],covered:()=>true});
 assert.equal(z.input.counts.d_arr_today.n,0);
 assert.equal(z.input.counts.d_arr_hour.n,0);
 assert.equal(z.input.counts.d_today.n,0);
});
test('next-day destination arrival board coverage is independently required',()=>{
 const covered=(apt,date)=>apt==='STL'||(apt==='DEN'&&date==='2026-12-22');
 const z=buildInput({T,target,network:[prevDayArrival],log:[],covered});
 assert.ok(z.missing.includes('destination board'));
 const good=buildInput({T,target,network:[prevDayArrival],log:[],
   covered:(apt,date)=>covered(apt,date)||apt==='DEN'&&date==='2026-12-23'});
 assert.ok(!good.missing.includes('destination board'));
 assert.equal(good.input.counts.d_arr_today.n,0);
});
