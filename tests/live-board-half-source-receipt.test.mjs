import test from 'node:test';
import assert from 'node:assert/strict';
import {halfCovered,boardCoverageReceipt} from '../server/live/feed.mjs';
import {buildInput} from '../server/live/inputs.mjs';
import {zonedToUtc} from '../server/live/util.mjs';
const M=60_000;
const date='2026-12-22',tz='UTC';
const T=Date.parse('2026-12-22T15:30:00Z');

test('future board receipt is not historical coverage at T in either half',()=>{
  for(const half of [0,1]){
    const later={pulledAt:T+M};
    assert.equal(halfCovered(later,date,half,tz,T),false);
  }
  assert.equal(halfCovered({pulledAt:T},date,1,tz,T),true);
  assert.equal(halfCovered({pulledAt:T-M},date,1,tz,T),true);
});

test('prefetched schedule before beginning of local half is not proof of observed events',()=>{
  const halfStart=Date.parse('2026-12-22T12:00:00Z');
  const soon=halfStart+10*M;
  assert.equal(halfCovered({pulledAt:halfStart-5*M},date,1,tz,soon),false);
  assert.equal(halfCovered({pulledAt:halfStart},date,1,tz,soon),true);
  assert.equal(halfCovered({pulledAt:soon},date,1,tz,soon),true);
});

test('normal fresh and stale original board receipt bounds remain intact',()=>{
  assert.equal(halfCovered({pulledAt:T-30*M},date,1,tz,T),true);
  assert.equal(halfCovered({pulledAt:T-61*M},date,1,tz,T),false);
  assert.equal(halfCovered({pulledAt:T+M},date,1,tz,T),false);
  assert.equal(halfCovered({pulledAt:T-30*M},date,0,tz,T),true);
});

test('clock invalidity cannot qualify a due source half',()=>{
  for(const bad of [NaN,Infinity,-Infinity,undefined,null]){
    assert.equal(halfCovered({pulledAt:bad},date,1,tz,T),false);
  }
  assert.equal(halfCovered({pulledAt:T},date,1,tz,NaN),false);
});

test('DST source receipt must be inside the actual local interval not a fixed UTC half',()=>{
  const la='America/Los_Angeles';
  for(const [day,startExpected,noonExpected] of [
    ['2026-03-08','2026-03-08T08:00:00Z','2026-03-08T19:00:00Z'],
    ['2026-11-01','2026-11-01T07:00:00Z','2026-11-01T20:00:00Z']
  ]){
    const start=zonedToUtc(day,0,la), noon=zonedToUtc(day,720,la);
    assert.equal(start,Date.parse(startExpected));
    assert.equal(noon,Date.parse(noonExpected));
    assert.equal(halfCovered({pulledAt:start-5*M},day,0,la,start+15*M),false);
    assert.equal(halfCovered({pulledAt:start+5*M},day,0,la,start+15*M),true);
    assert.equal(halfCovered({pulledAt:noon+5*M},day,0,la,noon),false);
  }
});

test('future local board half needs no observation while current must be actually received',()=>{
  const cutoff=Date.parse('2026-12-22T03:00:00Z');
  assert.equal(halfCovered(null,date,1,tz,cutoff),true);
  assert.equal(halfCovered(null,date,0,tz,cutoff),false);
});

test('cutoff-ineligible board cannot turn missing airport coverage into zero pressure',()=>{
  const target={key:'WN999|STL|2026-12-22',flight:'WN999',carrier:'WN',
    origin:'STL',dest:'DEN',originTz:'UTC',destTz:'UTC',
    schedDep:T+120*M,schedArr:T+225*M,seenAt:T,status:'Scheduled'};
  const prior={...target,key:'WN998|STL|2026-12-22',flight:'WN998',
    schedDep:T-60*M,schedArr:T+30*M,seenAt:T-10*M};
  const covered=()=>halfCovered({pulledAt:T+M},date,1,tz,T);
  const input=buildInput({T,target,network:[prior],log:[],covered}).input;
  assert.equal(input.counts.o_today.n,null);
  assert.equal(input.extra.x_origin_daily_deps,null);
});


test('legacy and misfiled board envelopes cannot establish aggregate coverage',()=>{
 const path='boards/2026-12-22/STL-1.json';
 const good={airport:'STL',date,half:1,pulledAt:T,legs:[],responseShapeQualified:true,responseAirportScopeQualified:true};
 assert.deepEqual(boardCoverageReceipt(path,good),{pulledAt:T});
 for(const row of [{...good,responseAirportScopeQualified:undefined},
  {...good,responseShapeQualified:false},{...good,airport:'DEN'},
  {...good,date:'2026-12-21'},{...good,half:0},
  {...good,pulledAt:NaN},{...good,legs:null},null]){
  assert.equal(boardCoverageReceipt(path,row),null);
  assert.equal(halfCovered(boardCoverageReceipt(path,row),date,1,tz,T),false);
 }
 assert.equal(boardCoverageReceipt('boards/2026-12-22/DEN-1.json',good),null);
});
