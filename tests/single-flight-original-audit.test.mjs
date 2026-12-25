import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createOriginalReceiptWriter} from '../server/live/source-receipt.mjs';
import {auditSingleFlightOriginal} from '../server/live/single-flight-original-audit.mjs';
const T=Date.parse('2026-12-24T08:00:00Z');
const args=['AA123','2026-12-24','STL','BOS'];
const path='/flights/number/AA123/2026-12-24?dateLocalRole=Departure&withAircraftImage=false&withLocation=false';
const row={number:'AA123',airline:{iata:'AA',icao:'AAL'},
 departure:{airport:{iata:'STL',countryCode:'US',timeZone:'America/Chicago'},scheduledTime:{utc:'2026-12-24 14:00Z'}},
 arrival:{airport:{iata:'BOS',countryCode:'US',timeZone:'America/New_York'},scheduledTime:{utc:'2026-12-24 16:00Z'}}};
function local(fn){const root=mkdtempSync(join(tmpdir(),'pilot-flight-readback-'));try{fn(root)}finally{rmSync(root,{recursive:true,force:true})}}
function save(root,body=[row],patch={}){
 return createOriginalReceiptWriter(root,()=>T+2)({provider:'apimarket',kind:'flight',path,status:200,
  requestedAt:T,receivedAt:T+1,body:Buffer.from(JSON.stringify(body)),...patch});
}
const run=(root,r,a=args)=>auditSingleFlightOriginal(root,r.receiptId,a,{at:T+24*3600000});
test('read exact original with real normalizer at historic durable clock; no live qualification',()=>local(root=>{
 const r=save(root),a=run(root,r);
 assert.equal(a.status,'RETAINED_FUTURE_SCHEDULE_CANDIDATE_ONLY');
 assert.equal(a.matchingRows,1);assert.equal(a.originalResponse.originalSha256,r.originalSha256);
 assert.equal(a.assessedAtOriginalDurableClock,r.bodyDurableReadbackUtc);
 assert.equal(a.originalRequestedAtUtc,r.requestedAtUtc);
 assert.equal(a.scheduleDepartureUtc,'2026-12-24T14:00:00.000Z');
 assert.equal(a.providerCallMade,false);assert.equal(a.customerReady,false);
 assert.equal(a.qualifiedTMinusPredictions,0);assert.ok(!JSON.stringify(a).includes('AA123'));
}));
test('wrong requested number or date, HTTP failure and non-flight path refuse',()=>local(root=>{
 const r=save(root);
 assert.throws(()=>run(root,r,['AA124',...args.slice(1)]),/scope/);
 assert.throws(()=>run(root,r,[args[0],'2026-12-25',...args.slice(2)]),/scope/);
 assert.throws(()=>run(root,save(root,[row],{status:404})),/scope/);
 assert.throws(()=>run(root,save(root,[row],{kind:'board',path:'/flights/airports/iata/STL/test'})),/scope/);
}));
test('changed original bytes, forged receipt locator and future receipt are rejected',()=>local(root=>{
 const r=save(root);
 assert.throws(()=>auditSingleFlightOriginal(root,'../private',args,{at:T+3}),/reference/);
 assert.throws(()=>auditSingleFlightOriginal(root,r.receiptId,args,{at:T+1}),/integrity/);
 writeFileSync(join(root,'provider-originals',r.receiptId,'body.bin'),'[]');
 assert.throws(()=>run(root,r),/integrity/);
}));
test('duplicate, wrong route and past schedule do not produce eligible candidate',()=>local(root=>{
 assert.equal(run(root,save(root,[row,row])).status,'AMBIGUOUS_FLIGHT_RESPONSE');
 assert.equal(run(root,save(root),['AA123','2026-12-24','STL','LAX']).status,'NO_MATCHING_FUTURE_FLIGHT');
 const past={...row,departure:{...row.departure,scheduledTime:{utc:'2026-12-24 07:00Z'}}};
 assert.equal(run(root,save(root,[past])).status,'FLIGHT_IDENTITY_OR_CLOCK_HOLD');
}));

test('retained originals with suffix, codeshare inference, unknown operator or conflicting carrier fail closed',()=>local(root=>{
 for(const variant of [
  {...row,number:'AA123A'},
  {...row,callSign:'ENY999'},
  {...row,callSign:'DAL123'},
  {...row,airline:{iata:'AA'}},
  {...row,airline:{iata:'DL',icao:'AAL'}},
  {...row,departure:{...row.departure,airport:{...row.departure.airport,timeZone:'Invalid/Zone'}}}
 ]){
  const a=run(root,save(root,[variant]));
  assert.equal(a.status,'FLIGHT_IDENTITY_OR_CLOCK_HOLD');
  assert.equal(a.qualifiedTMinusPredictions,0);
  assert.equal(a.scheduleDepartureUtc,null);
 }
}));
test('zero-padded original provider number with corroborated carrier remains candidate only',()=>local(root=>{
 const a=run(root,save(root,[{...row,number:'0123'}]));
 assert.equal(a.status,'RETAINED_FUTURE_SCHEDULE_CANDIDATE_ONLY');
 assert.equal(a.customerReady,false);assert.equal(a.qualifiedTMinusPredictions,0);
}));

test('retained future schedule cannot turn an already cancelled or departed flight into a prediction candidate',()=>local(root=>{
 for(const status of ['Canceled','CanceledUncertain','Departed','EnRoute','Approaching','Arrived','Diverted']){
  const a=run(root,save(root,[{...row,status}]));
  assert.equal(a.status,status==='Canceled'?'FLIGHT_ALREADY_CANCELLED_IN_ORIGINAL':'FLIGHT_OPERATION_STATE_HOLD');
  assert.equal(a.scheduleDepartureUtc,null);assert.equal(a.qualifiedTMinusPredictions,0);assert.equal(a.customerReady,false);
 }
 const movement={...row,departure:{...row.departure,runwayTime:{utc:'2026-12-24 07:55Z'}}};
 assert.equal(run(root,save(root,[movement])).status,'FLIGHT_OPERATION_STATE_HOLD');
 assert.equal(run(root,save(root,[row,{...row,status:'Canceled'}])).status,'AMBIGUOUS_FLIGHT_RESPONSE');
}));
