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
 assert.equal(z.input.counts.d_arr_today.n,null);
 assert.equal(z.input.extra.x_dest_arr_bank,null);
 const good=buildInput({T,target,network:[prevDayArrival],log:[],
   covered:(apt,date)=>covered(apt,date)||apt==='DEN'&&date==='2026-12-23'});
 assert.ok(!good.missing.includes('destination board'));
 assert.equal(good.input.counts.d_arr_today.n,0);
});

test('unpulled origin source does not become an observed zero traffic bank',()=>{
 const z=buildInput({T,target,network:[],log:[],covered:apt=>apt==='DEN'});
 assert.ok(z.missing.includes('origin board'));
 for(const k of ['o_today','o_hour','oc_today','o_arr_today','o_arr_hour'])
  assert.deepEqual(z.input.counts[k],{n:null,bad:null});
 for(const k of ['x_origin_bank','x_origin_daily_deps','x_o_canc_today',
  'x_oc_canc_today','h_origin_hour_deps','h_carrier_origin_hour_deps','h_route_day_deps'])
  assert.equal(z.input.extra[k],null,k);
 assert.equal(z.input.counts.d_today.n,0);
});
test('overnight destination departure and arrival source coverage are independent',()=>{
 const z=buildInput({T,target,network:[],log:[],
  covered:(apt,date)=>apt==='STL'||(apt==='DEN'&&date==='2026-12-23')});
 assert.ok(z.missing.includes('destination departure board'));
 assert.ok(!z.missing.includes('destination board'));
 assert.deepEqual(z.input.counts.d_today,{n:null,bad:null});
 assert.deepEqual(z.input.counts.d_hour,{n:null,bad:null});
 assert.equal(z.input.extra.x_d_canc_today,null);
 assert.equal(z.input.counts.d_arr_today.n,0);
 assert.equal(z.input.extra.x_dest_arr_bank,0);
});
test('unknown upstream aircraft cannot look like zero prior departures',()=>{
 const z=buildInput({T,target,network:[],log:[],covered:()=>true});
 assert.ok(z.missing.includes('inbound upstream source'));
 assert.deepEqual(z.input.counts.x_up_today,{n:null,bad:null});
 assert.deepEqual(z.input.counts.x_up_hour,{n:null,bad:null});
});
