import test from 'node:test';
import assert from 'node:assert/strict';
import {consistentRotationDays,normalizeRotationResponse,liveRotationTargetCompatible} from '../server/live/normalize.mjs';
import {inboundState,buildInput} from '../server/live/inputs.mjs';

const M=60_000,T=Date.parse('2026-12-22T07:00:00Z');
const target={key:'WN900|STL|2026-12-22',flight:'WN900',carrier:'WN',
 origin:'STL',dest:'DEN',originTz:'America/Chicago',destTz:'America/Denver',
 schedDep:Date.parse('2026-12-22T08:00:00Z'),schedArr:Date.parse('2026-12-22T10:00:00Z'),
 seenAt:T,reg:'N8765',status:'Scheduled',cancelled:false};
const prior={key:'WN899|MDW|2026-12-21',flight:'WN899',carrier:'WN',
 origin:'MDW',dest:'STL',originTz:'America/Chicago',destTz:'America/Chicago',
 schedDep:Date.parse('2026-12-22T04:00:00Z'),schedArr:Date.parse('2026-12-22T06:00:00Z'),
 actDep:Date.parse('2026-12-22T04:45:00Z'),actArr:Date.parse('2026-12-22T06:10:00Z'),
 seenAt:Date.parse('2026-12-22T06:30:00Z'),reg:'N8765',status:'Arrived',cancelled:false};
const qualify=(today=[target],yesterday=[prior])=>
 consistentRotationDays(today,yesterday,target,T,'2026-12-22','2026-12-21');
const input=(days,cutoff=T)=>buildInput({T:cutoff,target,network:[],log:[],covered:()=>false,
 planeLegs:days.today,planeLegsYesterday:days.yesterday}).input;

test('verified prior-origin-local-day landed inbound contributes truthful overnight rotation features',()=>{
 const q=qualify();assert.equal(q.crossDayConflict,false);
 const x=input(q);assert.equal(x.inboundBucket,'landed_1_15');
 assert.equal(x.inboundDelayMin,10);assert.equal(x.chainDelayMin,45);
 assert.equal(x.extra.z_legs_today,1);
});
test('same original verified day without yesterday preserves unknown predecessor instead of invented lateness',()=>{
 const q=qualify([target],null);const x=input(q);
 assert.equal(x.inboundBucket,'none_known');
 assert.equal(x.inboundDelayMin,0);assert.equal(x.extra.z_legs_today,1);
});
test('cross-day contradictory assignment quarantines both days and never leaks overnight delay',()=>{
 const conflict={...prior,schedArr:target.schedDep+M};
 const q=qualify([target],[conflict]);assert.equal(q.crossDayConflict,true);
 const x=input(q);assert.equal(x.inboundBucket,'none_known');
 assert.equal(x.extra.z_legs_today,null);
});
test('unqualified current-day registration never adopts prior-day plane rows',()=>{
 const x=buildInput({T,target,planeLegs:null,planeLegsYesterday:[prior],
   network:[],log:[],covered:()=>false}).input;
 assert.equal(x.inboundBucket,'none_known');
 assert.equal(x.extra.z_legs_today,null);
});
test('future-received previous-leg actual and uncertain cancellation do not invent known inbound status',()=>{
 const future={...prior,seenAt:T+M};
 const q=qualify([target],[future]);assert.equal(q.yesterday,null);
 assert.equal(input(q).inboundBucket,'none_known');
 const uncertain={...prior,status:'CanceledUncertain',cancelled:false,actDep:null,actArr:null};
 const x=input(qualify([target],[uncertain]));
 assert.equal(x.inboundBucket,'none_known');
 assert.equal(x.inboundDelayMin,0);
});
test('stale older than 24-hour predecessors are never promoted to current aircraft delay',()=>{
 const old={...prior,schedDep:prior.schedDep-25*60*M,
   schedArr:prior.schedArr-25*60*M,actDep:prior.actDep-25*60*M,
   actArr:prior.actArr-25*60*M,key:'older'};
 const x=inboundState(target,[old,target],T);
 assert.equal(x.inboundBucket,'none_known');
 assert.equal(x.inboundDelayMin,0);
});
test('nearest valid same-day inbound takes precedence over earlier overnight rotation',()=>{
 const earlier={...prior,key:'earlier',origin:'ORD',dest:'MDW',
   schedArr:Date.parse('2026-12-22T05:30:00Z'),
   actArr:Date.parse('2026-12-22T05:30:00Z')};
 const recent={...prior,key:'same-day',schedDep:Date.parse('2026-12-22T06:30:00Z'),
   schedArr:Date.parse('2026-12-22T07:30:00Z'),
   actDep:Date.parse('2026-12-22T06:30:00Z'),
   actArr:null,seenAt:Date.parse('2026-12-22T06:50:00Z')};
 const x=inboundState(target,[earlier,recent,target],T);
 assert.equal(x.prevLeg?.key,'same-day');
 assert.equal(x.inboundBucket,'left_0');
 assert.equal(x.inboundDelayMin,0);
 assert.equal(x.legsToday,2);
});

test('live rotation original-shaped payload refuses partial normalization and future actuals',()=>{
 const airport=(iata,timeZone)=>({iata,timeZone,countryCode:'US'});
 const raw={number:'WN900',airline:{iata:'WN',icao:'SWA'},aircraft:{reg:'N8765'},status:'Scheduled',
  departure:{airport:airport('STL','America/Chicago'),scheduledTime:{utc:'2026-12-22 08:00Z'}},
  arrival:{airport:airport('DEN','America/Denver'),scheduledTime:{utc:'2026-12-22 10:00Z'}}};
 const good=normalizeRotationResponse([raw],{seenAt:T});assert.equal(good.length,1);
 for(const rows of [[raw,null],[raw,{}],[raw,{...raw,arrival:{airport:raw.arrival.airport}}],
   [raw,{...raw,status:'Departed',departure:{...raw.departure,runwayTime:{utc:'2026-12-22 08:05Z'}}}]])
   assert.equal(normalizeRotationResponse(rows,{seenAt:T}),null);
 assert.equal(normalizeRotationResponse(Array(401).fill(raw),{seenAt:T}),null);
});

test('live rotation target must preserve exact schedule, timezone and still-open state at latest target receipt',()=>{
 assert.equal(liveRotationTargetCompatible([target],target,T),true);
 for(const changed of [
  {...target,seenAt:T-1},{...target,seenAt:T+1},{...target,schedArr:null},
  {...target,schedArr:target.schedArr+M},{...target,destTz:'UTC'},
  {...target,status:'Canceled',cancelled:true},{...target,status:'CanceledUncertain',cancelUncertain:true},
  {...target,status:'Unknown'},{...target,status:'Arrived'},
  {...target,actDep:T-1},{...target,actArr:T-1}
 ])assert.equal(liveRotationTargetCompatible([changed],target,T),false);
 assert.equal(liveRotationTargetCompatible([target,target],target,T),false);
});
