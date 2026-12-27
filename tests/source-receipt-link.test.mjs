import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { bindOriginalResponse, sourceReceiptFor } from '../server/live/source-receipt-link.mjs';
const T = Date.parse('2026-12-24T08:00:00Z');
const body = Buffer.from('{"departures":[],"arrivals":[]}');
const context = { provider:'apimarket',kind:'board',path:'/flights/airports/iata/STL/a/b',status:200,requestedAt:T,receivedAt:T+1,body };
const receipt = { schema:'travnr-pilot-adb-original-v1',receiptId:'receipt-ABC123',provider:context.provider,kind:context.kind,requestPath:context.path,httpStatus:200,requestedAtUtc:new Date(T).toISOString(),receivedAtUtc:new Date(T+1).toISOString(),bodyDurableReadbackUtc:new Date(T+2).toISOString(),originalBytes:body.length,originalSha256:createHash('sha256').update(body).digest('hex') };
test('retain exact original reference without altering provider object or exposing request path',()=>{
 const value=JSON.parse(body);assert.equal(bindOriginalResponse(value,receipt,context),value);
 const link=sourceReceiptFor(value,'board',T+2);assert.equal(link.receiptId,receipt.receiptId);assert.equal(link.originalSha256,receipt.originalSha256);
 assert.equal(JSON.stringify(value),body.toString());assert.equal(Object.isFrozen(link),true);assert.equal('requestPath' in link,false);
 assert.equal(sourceReceiptFor(JSON.parse(body),'board',T+2),null);
});
test('no receipt from legacy observer remains unlinked, not fabricated',()=>{
 for(const missing of [undefined,null,1,{}]){const v={};bindOriginalResponse(v,missing,context);assert.equal(sourceReceiptFor(v,'board',T+2),null)}
});
test('refuse mismatched bytes, request, status, receipt identity and invalid clocks',()=>{
 for(const bad of [{originalSha256:'0'.repeat(64)},{originalBytes:0},{kind:'flight'},{requestPath:'/other'},{httpStatus:503},{provider:'rapidapi'},{receiptId:'../../unsafe'},{receivedAtUtc:new Date(T).toISOString()},{bodyDurableReadbackUtc:'bad'},{bodyDurableReadbackUtc:new Date(T).toISOString()}])
  assert.throws(()=>bindOriginalResponse({}, {...receipt,...bad},context),/link mismatch/);
});
test('cutoff and endpoint scope cannot be silently changed',()=>{
 const v=JSON.parse(body);bindOriginalResponse(v,receipt,context);
 assert.throws(()=>sourceReceiptFor(v,'flight',T+2),/scope or clock/);
 assert.throws(()=>sourceReceiptFor(v,'board',T+1),/scope or clock/);
 assert.throws(()=>sourceReceiptFor(v,'board',NaN),/scope or clock/);
 assert.equal(sourceReceiptFor(v,'board',T+2).receiptId,receipt.receiptId);
});

test('original hash cannot bind a different object, primitive or invalid UTF-8 payload',()=>{
 for(const value of [{}, {departures:[{flight:'ZZ999'}],arrivals:[]}, null, 1])
  assert.throws(()=>bindOriginalResponse(value,receipt,context),/payload mismatch/);
 for(const bytes of [Buffer.from('{bad'),Buffer.from([0xff])]){
  const r={...receipt,originalBytes:bytes.length,originalSha256:createHash('sha256').update(bytes).digest('hex')};
  assert.throws(()=>bindOriginalResponse({},r,{...context,body:bytes}),/payload invalid/);
 }
});
test('nested mutation, duplicate binding and fractional lookup clock cannot preserve original provenance',()=>{
 const v=JSON.parse(body);bindOriginalResponse(v,receipt,context);
 assert.throws(()=>bindOriginalResponse(v,{...receipt,receiptId:'receipt-DEF456'},context),/already bound/);
 assert.throws(()=>sourceReceiptFor(v,'board',T+2.5),/scope or clock/);
 v.departures.push({flight:'ZZ999'});
 assert.throws(()=>sourceReceiptFor(v,'board',T+2),/payload changed/);
 v.departures.pop();
 assert.equal(sourceReceiptFor(v,'board',T+2).receiptId,receipt.receiptId);
});
