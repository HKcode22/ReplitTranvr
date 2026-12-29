import test from 'node:test';
import assert from 'node:assert/strict';
import {consistentRotationRows,consistentRotationDays} from '../server/live/normalize.mjs';

// Dec 29, N976JT: AeroDataBox listed B6724 LAX-JFK 16:05-21:30Z and a copy of yesterday's
// B6487 BOS 20:50Z on the same plane. The copied leg overlaps and has not flown.
const Z=s=>Date.parse(s),T=Z('2026-12-29T14:15:00Z');
const row=(o)=>({reg:'N976JT',carrier:'B6',seenAt:T-60_000,status:'Expected',cancelled:false,actDep:null,actArr:null,...o});
const target=row({key:'B6724|LAX|2026-12-29',flight:'B6724',origin:'LAX',dest:'JFK',originTz:'America/Los_Angeles',
 schedDep:Z('2026-12-29T16:05:00Z'),schedArr:Z('2026-12-29T21:30:00Z')});
const copied=row({key:'B6487|BOS|2026-12-29',flight:'B6487',origin:'BOS',dest:'LAX',originTz:'America/New_York',
 schedDep:Z('2026-12-29T20:50:00Z'),schedArr:Z('2026-12-30T03:28:00Z')});
const yday=[row({key:'B6487|BOS|2026-12-28',flight:'B6487',origin:'BOS',dest:'LAX',originTz:'America/New_York',
 schedDep:Z('2026-12-28T20:50:00Z'),schedArr:Z('2026-12-29T03:28:00Z'),status:'Arrived',
 actDep:Z('2026-12-29T02:10:00Z'),actArr:Z('2026-12-29T07:42:00Z')})];

test('option off: the copied later leg refuses the day (original rule)',()=>{
 assert.equal(consistentRotationRows([target,copied],target,T),null);
});
test('option on: the copied later leg is dropped and the day qualifies',()=>{
 const r=consistentRotationRows([target,copied],target,T,{dropStaleFuture:true});
 assert.deepEqual(r.map(x=>x.key),[target.key]);
 assert.deepEqual(r.droppedStaleFuture,[copied.key]);
 const d=consistentRotationDays([target,copied],yday,target,T,'2026-12-29','2026-12-28',{dropStaleFuture:true});
 assert.equal(d.crossDayConflict,false);
 assert.equal(d.today.length,1);assert.equal(d.yesterday.length,1);
});
test('a flown or earlier overlapping leg still refuses the day',()=>{
 const flown={...copied,status:'Departed',actDep:copied.schedDep};
 assert.equal(consistentRotationRows([target,flown],target,T,{dropStaleFuture:true}),null);
 const before=row({key:'B6100|SFO|2026-12-29',flight:'B6100',origin:'SFO',dest:'LAX',originTz:'America/Los_Angeles',
  schedDep:Z('2026-12-29T15:30:00Z'),schedArr:Z('2026-12-29T16:40:00Z')});
 assert.equal(consistentRotationRows([before,target],target,T,{dropStaleFuture:true}),null);
});
test('no overlap: rows come back unchanged',()=>{
 const later={...copied,schedDep:Z('2026-12-29T22:30:00Z'),schedArr:Z('2026-12-30T01:00:00Z'),origin:'JFK'};
 const rows=[target,later];
 assert.equal(consistentRotationRows(rows,target,T,{dropStaleFuture:true}),rows);
});
