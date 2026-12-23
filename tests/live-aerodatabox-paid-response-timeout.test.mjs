// Paid-client HTTP timeout tests use injected synthetic transport only.
// No keys, network, external requests, customer data, or production database.
import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createAeroDataBox,memoryLedger,BudgetExceeded} from '../server/live/aerodatabox.mjs';

const now=()=>Date.parse('2026-12-23T08:00:00Z');
const day='2026-12-23';
const make=(fetch,ledger=memoryLedger(),extra={})=>({
  ledger,
  client:createAeroDataBox({
    env:{AERODATABOX_API_KEY:'offline-fake-never-used',
      AERODATABOX_DAILY_UNIT_CAP:'4',AERODATABOX_HTTP_TIMEOUT_MS:'55'},
    fetch,ledger,now,sleep:async()=>{},...extra
  })
});

test('paid HTTP headers that never arrive expire without replay, with one reserved flight cost',async()=>{
  const signals=[],ledger=memoryLedger();
  const f=(_url,{signal})=>{signals.push(signal);return new Promise(()=>{});};
  const {client}=make(f,ledger);
  const begin=performance.now();
  await assert.rejects(client.flight('XX123',day),/HTTP timed out; reserved paid attempt has UNKNOWN outcome and must not be replayed/);
  assert.ok(performance.now()-begin<1500,'Paid transport was left hung');
  assert.equal(signals.length,1,'Never replay a paid request with unknown outcome');
  assert.equal(signals[0].aborted,true);
  assert.equal(await ledger.spent(day),2,'Reserve the dispatched attempt even on timeout');
});

test('HTTP200 body that stalls never causes second charge or reattempt',async()=>{
  const ledger=memoryLedger(),signals=[];
  const f=async(_url,{signal})=>{
    signals.push(signal);
    return {status:200,ok:true,text:()=>new Promise(()=>{})};
  };
  const {client}=make(f,ledger);
  await assert.rejects(client.board('STL','a','b'),/HTTP timed out.*must not be replayed/);
  assert.equal(signals.length,1);
  assert.equal(signals[0].aborted,true);
  assert.equal(await ledger.spent(day),2);
});

test('explicit HTTP503 remains charge-per-attempt and cap-limited',async()=>{
  const ledger=memoryLedger();let count=0;
  const {client}=make(async()=>{count++;return {status:503};},ledger);
  await assert.rejects(client.flight('XX123',day),BudgetExceeded);
  assert.equal(count,2);assert.equal(await ledger.spent(day),4);
});

test('normal HTTP200, HTTP204 and HTTP404 keep unchanged successful or absent semantics',async()=>{
  const ledger=memoryLedger();let n=0;
  const {client}=make(async()=>{
    n++;
    if(n===1)return {status:200,ok:true,text:async()=>'{"departures":[]}'};
    if(n===2)return {status:204};
    return {status:404};
  },ledger);
  assert.deepEqual(await client.board('STL','a','b'),{departures:[]});
  assert.equal(await client.airport('STL'),null);
  assert.equal(await client.airport('XXX'),null);
  assert.equal(n,3);assert.equal(await ledger.spent(day),4);
});

test('timeout bound rejects malformed settings before any paid dispatch',()=>{
  let calls=0;
  const fake=async()=>{calls++;return {status:204};};
  for(const bad of ['0','24','30001','NaN','Infinity','0.1','-1']){
    assert.throws(()=>make(fake,undefined,{
      env:{AERODATABOX_API_KEY:'fake',AERODATABOX_HTTP_TIMEOUT_MS:bad}
    }),/HTTP_TIMEOUT_MS must be an integer/);
  }
  assert.equal(calls,0);
});
