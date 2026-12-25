import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createOriginalReceiptWriter} from '../server/live/source-receipt.mjs';
import {auditOriginalAircraftRotation} from '../scripts/audit-original-aircraft-rotation.mjs';
const t=Date.parse('2026-12-24T08:00:00Z'),h=3600000;
const args=['AA123','2026-12-24','STL','BOS'];
const airport=(iata,timeZone='America/Chicago')=>({iata,timeZone,countryCode:'US'});
const leg=(num,o,d,dep,arr,extra={})=>({number:num,airline:{iata:'AA',icao:'AAL'},aircraft:{reg:'N123AA'},status:'Scheduled',
 departure:{airport:airport(o),scheduledTime:{utc:dep}},
 arrival:{airport:airport(d),scheduledTime:{utc:arr}},...extra});
const target=leg('AA123','STL','BOS','2026-12-24 14:00Z','2026-12-24 16:00Z');
const inbound=leg('AA456','ORD','STL','2026-12-24 10:00Z','2026-12-24 11:00Z');
const suffix='?dateLocalRole=Departure&withAircraftImage=false&withLocation=false';
const fp='/flights/number/AA123/2026-12-24'+suffix;
const rp='/flights/reg/N123AA/2026-12-24'+suffix;
function local(fn){const root=mkdtempSync(join(tmpdir(),'pilot-rotation-original-'));try{fn(root)}finally{rmSync(root,{recursive:true,force:true})}}
function save(root,kind,path,body,clock,patch={}){
 return createOriginalReceiptWriter(root,()=>clock+2)({provider:'apimarket',kind,path,status:200,
  requestedAt:clock,receivedAt:clock+1,body:Buffer.from(JSON.stringify(body)),...patch}).receiptId;
}
const run=(root,f,r,y=null,opts={})=>auditOriginalAircraftRotation(root,f,r,y,args,{at:t+8*h,horizon:120,...opts});
test('retained flight and same-registration rotation originals corroborate only at fixed cutoff',()=>local(root=>{
 const f=save(root,'flight',fp,[target],t);
 const r=save(root,'reg',rp,[target,inbound],t+3.5*h);
 const a=run(root,f,r);
 assert.equal(a.status,'CORROBORATED_PROVIDER_ROTATION_RESEARCH_ONLY');
 assert.equal(a.predecessorCandidatePresent,true);assert.equal(a.todayRows,2);
 assert.equal(a.qualifiedDynamicModelFeatures,0);assert.equal(a.customerReady,false);
 assert.ok(!JSON.stringify(a).includes('N123AA'));assert.ok(!JSON.stringify(a).includes('AA123'));
 assert.equal(run(root,f,r,null,{horizon:360}).status,'FLIGHT_ORIGINAL_AFTER_CUTOFF');
}));
test('wrong registration, late original, stale request and contradictory schedules refuse',()=>local(root=>{
 const f=save(root,'flight',fp,[target],t);
 const cases=[
  [rp.replace('N123AA','N999AA'),[target],t+3*h,'HOLD_ROTATION_REQUEST_SCOPE'],
  [rp,[target],t+4*h,'ROTATION_ORIGINAL_AFTER_CUTOFF'],
  [rp,[target],t-1000,'ROTATION_REQUEST_PRECEDES_TARGET_ORIGINAL'],
  [rp,[target,{...inbound,aircraft:{reg:'N999AA'}}],t+3*h,'HOLD_ROTATION_ROW_IDENTITY_OR_CLOCK'],
  [rp,[target,{...inbound,arrival:{...inbound.arrival,scheduledTime:{utc:'2026-12-24 15:00Z'}}}],t+3*h,'HOLD_ROTATION_CONSISTENCY'],
  [rp,[inbound],t+3*h,'HOLD_ROTATION_CONSISTENCY']
 ];
 for(const [path,body,clock,expected] of cases)
  assert.equal(run(root,f,save(root,'reg',path,body,clock)).status,expected);
 const r=save(root,'reg',rp,[target],t+3*h);
 const bad=save(root,'reg',rp.replace('2026-12-24','2026-12-23'),[inbound],t+3*h);
 assert.equal(run(root,f,r,bad).status,'HOLD_ROTATION_CONSISTENCY');
 assert.throws(()=>run(root,f,f),/Distinct/);
}));

test('newer original rotation target state cannot revive a resolved or unknown target',()=>local(root=>{
 const f=save(root,'flight',fp,[target],t);
 for(const status of ['Canceled','CanceledUncertain','Departed','EnRoute','Approaching','Arrived','Diverted','Unknown','ProviderNewState']){
  const r=save(root,'reg',rp,[{...target,status}],t+3*h);
  const a=run(root,f,r);
  assert.equal(a.status,status==='Canceled'?'HOLD_ROTATION_TARGET_ALREADY_CANCELLED':'HOLD_ROTATION_TARGET_OPERATION_STATE');
  assert.equal(a.qualifiedDynamicModelFeatures,0);assert.equal(a.customerReady,false);
 }
 const moved={...target,departure:{...target.departure,runwayTime:{utc:'2026-12-24 10:55Z'}}};
 assert.equal(run(root,f,save(root,'reg',rp,[moved],t+3*h)).status,'HOLD_ROTATION_TARGET_OPERATION_STATE');
 const changedZone={...target,arrival:{...target.arrival,airport:airport('BOS','America/New_York')}};
 assert.equal(run(root,f,save(root,'reg',rp,[changedZone],t+3*h)).status,'HOLD_ROTATION_TARGET_CLOCK_SCOPE');
 for(const status of ['Scheduled','Delayed','Boarding','CheckIn','Expected'])
  assert.equal(run(root,f,save(root,'reg',rp,[{...target,status}],t+3*h)).status,'CORROBORATED_PROVIDER_ROTATION_RESEARCH_ONLY');
}));
