import test from 'node:test';
import assert from 'node:assert/strict';
import {buildInput} from '../server/live/inputs.mjs';

// Dec 29: build_features.py gives x_up_* = 0 when the plane has no same-date
// predecessor into the origin. Live matches that instead of calling it missing.
const M=60_000,T=Date.parse('2026-12-29T14:00:00Z');
const target={key:'UA800|IAH|2026-12-29',flight:'UA800',carrier:'UA',
 origin:'IAH',dest:'SFO',originTz:'America/Chicago',destTz:'America/Los_Angeles',
 schedDep:Date.parse('2026-12-29T16:00:00Z'),schedArr:Date.parse('2026-12-29T20:00:00Z'),
 seenAt:T-10*M,reg:'N12345',status:'Scheduled',cancelled:false};
const overnight={key:'UA799|SFO|2026-12-28',flight:'UA799',carrier:'UA',
 origin:'SFO',dest:'IAH',originTz:'America/Los_Angeles',destTz:'America/Chicago',
 schedDep:Date.parse('2026-12-29T06:00:00Z'),schedArr:Date.parse('2026-12-29T10:00:00Z'),
 actDep:Date.parse('2026-12-29T06:10:00Z'),actArr:Date.parse('2026-12-29T10:05:00Z'),
 seenAt:Date.parse('2026-12-29T11:00:00Z'),reg:'N12345',status:'Arrived',cancelled:false};
const sameDay={...overnight,key:'UA799|AUS|2026-12-29',origin:'AUS',originTz:'America/Chicago',
 schedDep:Date.parse('2026-12-29T12:00:00Z'),schedArr:Date.parse('2026-12-29T13:00:00Z'),
 actDep:Date.parse('2026-12-29T12:05:00Z'),actArr:Date.parse('2026-12-29T13:02:00Z'),seenAt:T-20*M};
const run=(legs,extra={})=>buildInput({T,target,network:[],log:[],covered:()=>false,
 planeLegs:legs,planeLegsYesterday:[],...extra});

test('first flight of the plane day: x_up_* are 0, not missing',()=>{
 const r=run([target]);
 assert.deepEqual(r.input.counts.x_up_today,{n:0,bad:0});
 assert.deepEqual(r.input.counts.x_up_hour,{n:0,bad:0});
 assert.ok(!r.missing.includes('inbound upstream source'));
});
test('overnight predecessor dated the day before: x_up_* are 0, as in training',()=>{
 const r=run([target],{planeLegsYesterday:[overnight]});
 assert.deepEqual(r.input.counts.x_up_today,{n:0,bad:0});
 assert.ok(!r.missing.includes('inbound origin board'));
});
test('same-date predecessor still needs its origin board',()=>{
 const r=run([sameDay,target]);
 assert.ok(r.missing.includes('inbound origin board'));
 assert.equal(r.input.counts.x_up_today.n,null);
});
test('unknown plane day still counts as missing',()=>{
 const r=run(null);
 assert.ok(r.missing.includes('inbound upstream source'));
});
test('LIVE_X_UP_TRAINING_ZERO=0 restores the original check',()=>{
 const r=run([target],{xUpTrainingZero:false});
 assert.ok(r.missing.includes('inbound upstream source'));
 assert.equal(r.input.counts.x_up_today.n,null);
});
