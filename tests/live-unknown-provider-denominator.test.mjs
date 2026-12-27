import test from 'node:test';
import assert from 'node:assert/strict';
import { depStateAt, arrStateAt } from '../server/live/normalize.mjs';
import { buildInput, eveningBefore } from '../server/live/inputs.mjs';

const M=60000, T=Date.parse('2026-12-22T16:10:00Z');
const base={key:'WN345|STL|2026-12-22',flight:'WN345',carrier:'WN',
  origin:'STL',dest:'DEN',originTz:'UTC',destTz:'UTC',
  schedDep:T-60*M,schedArr:T-60*M,seenAt:T-M,status:'Unknown',
  cancelled:false,diverted:false,actDep:null,actArr:null};
const target={...base,key:'WN777|STL|2026-12-22',flight:'WN777',
  schedDep:T+110*M,schedArr:T+230*M,seenAt:T,status:'Scheduled'};

test('Unknown status after threshold is not an observed 15-minute late departure or arrival',()=>{
 for(const status of ['Unknown','NewProviderStatus','Arrived']){
  assert.equal(depStateAt({...base,status},T).unknown,true,status);
 }
 for(const status of ['Unknown','NewProviderStatus','Arrived']){
  assert.equal(arrStateAt({...base,status},T).unknown,true,status);
 }
 const observed={...base,status:'Scheduled'};
 assert.equal(depStateAt(observed,T).bad,1);
 assert.equal(arrStateAt(observed,T).bad,1);
 const enroute={...base,status:'EnRoute'};
 assert.equal(depStateAt(enroute,T).unknown,true);
 assert.equal(arrStateAt(enroute,T).bad,1);
});

test('an unknown provider status does not dilute positive observed airport cancellation pressure',()=>{
 const known={...base,key:'confirmed',flight:'WN346',
  status:'Canceled',cancelled:true,actDep:null,actArr:null};
 const input=network=>buildInput({T,target,network,log:[],covered:()=>true}).input;
 const knownOnly=input([known]),withUnknown=input([known,base]);
 assert.equal(knownOnly.extra.x_o_canc_today,withUnknown.extra.x_o_canc_today);
 assert.equal(knownOnly.extra.x_oc_canc_today,withUnknown.extra.x_oc_canc_today);
 assert.equal(knownOnly.counts.o_today.n,withUnknown.counts.o_today.n);
 assert.equal(withUnknown.extra.x_origin_daily_deps,Math.log1p(2));
});

test('predeparture last-seen noncancellation cannot suppress a witnessed cancellation',()=>{
 const known={...base,key:'positive',status:'Canceled',cancelled:true,
  seenAt:base.schedDep-20*M};
 const early={...base,status:'Scheduled',seenAt:base.schedDep-20*M};
 const qualified={...base,status:'Scheduled',seenAt:base.schedDep+20*M};
 const input=network=>buildInput({T,target,network,log:[],covered:()=>true}).input;
 assert.equal(input([known,early]).extra.x_o_canc_today,
   input([known]).extra.x_o_canc_today);
 assert.ok(input([known,qualified]).extra.x_o_canc_today <
   input([known]).extra.x_o_canc_today);
});

test('yesterday unknown cancellation makes all-clear binary unknown, not false negative',()=>{
 const oldDate=Date.parse('2026-12-21T03:00:00Z');
 const yesterday={...base,schedDep:oldDate,schedArr:oldDate+2*60*M,
   seenAt:T-M,status:'Unknown',cancelled:false};
 const arrived={...yesterday,key:'arrived',schedDep:oldDate+3*60*M,
   schedArr:oldDate+5*60*M,status:'Arrived',actArr:oldDate+5*60*M};
 const get=rows=>eveningBefore(target,T,rows);
 assert.equal(get([yesterday,arrived]).z_prev_any_canc,null);
 assert.equal(get([{...yesterday,status:'Scheduled'},arrived]).z_prev_any_canc,0);
 assert.equal(get([{...yesterday,status:'CanceledUncertain'},arrived]).z_prev_any_canc,null);
 assert.equal(get([{...yesterday,cancelled:true,status:'Canceled'},arrived]).z_prev_any_canc,1);
});
