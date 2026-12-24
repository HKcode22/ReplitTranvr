import test from 'node:test';
import assert from 'node:assert/strict';
import { createAeroDataBox,memoryLedger } from '../server/live/aerodatabox.mjs';
const day='2026-12-24',T=Date.parse(day+'T07:00:00Z');
const make=(fetch,originalReceipt,ledger=memoryLedger(),extra={})=>({ledger,adb:createAeroDataBox({env:{AERODATABOX_API_KEY:'offline-only',AERODATABOX_DAILY_UNIT_CAP:'4',AERODATABOX_HTTP_TIMEOUT_MS:'1000'},fetch,originalReceipt,ledger,now:()=>T,sleep:async()=>{},...extra})});
test('real Response original bytes retained before returning parsed data, without key in receipt',async()=>{
 const receipts=[];const raw='{ "departures": [] }\n';
 const {adb,ledger}=make(async(_url,options)=>{assert.equal(options.redirect,'error');return new Response(raw)},r=>receipts.push(r));
 assert.deepEqual(await adb.board('STL','a','b'),{departures:[]});
 assert.equal(receipts.length,1);assert.deepEqual(receipts[0].body,Buffer.from(raw));
 assert.equal(receipts[0].receivedAt,T);assert.equal(receipts[0].requestedAt,T);
 assert.equal(receipts[0].path.includes('offline-only'),false);assert.equal(await ledger.spent(day),2);
});
test('custody failure cannot return a usable payload or replay a paid request',async()=>{
 let calls=0;
 const {adb,ledger}=make(async()=>{calls++;return new Response('{}')},()=>{throw Error('disk failure')});
 await assert.rejects(adb.flight('XX123',day),/disk failure/);
 assert.equal(calls,1);assert.equal(await ledger.spent(day),2);
});
test('explicit failed response attempts have separate retained originals and charges',async()=>{
 const receipts=[];let calls=0;
 const {adb,ledger}=make(async()=>++calls===1?new Response('service unavailable',{status:503}):new Response('{}'),r=>receipts.push(r));
 assert.deepEqual(await adb.flight('XX123',day),{});assert.equal(await ledger.spent(day),4);
 assert.deepEqual(receipts.map(r=>[r.status,r.body.toString()]),[[503,'service unavailable'],[200,'{}']]);
});
test('malformed JSON retains exact received original and does not replay',async()=>{
 const receipts=[];let calls=0;
 const {adb,ledger}=make(async()=>{calls++;return new Response('not JSON')},r=>receipts.push(r));
 await assert.rejects(adb.flight('XX123',day),SyntaxError);
 assert.equal(calls,1);assert.equal(receipts[0].body.toString(),'not JSON');assert.equal(await ledger.spent(day),2);
});
