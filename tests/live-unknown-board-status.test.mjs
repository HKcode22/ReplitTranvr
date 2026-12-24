import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeLegs,outcomeOf,depStateAt} from '../server/live/normalize.mjs';

const T=Date.parse('2026-12-22T16:00:00Z');
const base={key:'WN710|STL|2026-12-22',carrier:'WN',flight:'WN710',
 origin:'STL',dest:'DEN',originTz:'UTC',destTz:'UTC',
 schedDep:T+2*3600000,schedArr:T+4*3600000,
 actDep:null,actArr:null,seenAt:T,reg:null,
 status:'Scheduled',cancelled:false,diverted:false};
const unknown={...base,status:'Unknown'};

test('same-receipt Unknown does not quarantine a qualified ground status',()=>{
 for(const entries of [[base,unknown],[unknown,base]]){
  const r=mergeLegs(entries)[0];
  assert.equal(r.identityConflict,undefined);
  assert.equal(r.status,'Scheduled');
  assert.equal(r.cancelled,false);
  assert.equal(depStateAt(r,T).due,false);
 }
});
test('Unknown defaults cannot erase same-receipt cancellation, diversion or uncertain cancellation',()=>{
 for(const [status,kind] of [['Canceled','cancelled'],['Diverted','diverted'],['CanceledUncertain','cancelUncertain']]){
  const positive={...base,status,cancelled:status==='Canceled',
   diverted:status==='Diverted',cancelUncertain:status==='CanceledUncertain'};
  for(const pair of [[unknown,positive],[positive,unknown]]){
   const r=mergeLegs(pair)[0];
   assert.equal(r.identityConflict,undefined,status);
   assert.equal(r.status,status);
   assert.equal(r[kind],true,status);
   if(status==='Canceled')assert.equal(outcomeOf(r).cancel,1);
   if(status==='CanceledUncertain')assert.equal(outcomeOf(r),null);
  }
 }
});
test('unrecognized provider state is neutral to an independently known phase',()=>{
 const odd={...unknown,status:'ProviderUnexpectedState'};
 for(const pair of [[odd,base],[base,odd]]){
  const r=mergeLegs(pair)[0];
  assert.equal(r.identityConflict,undefined);
  assert.equal(r.status,'Scheduled');
 }
});
test('real contradictory known phases and explicitly contrary cancellation still quarantine',()=>{
 const departed={...base,status:'Departed',actDep:T-3600000};
 const canceled={...base,status:'Canceled',cancelled:true};
 for(const pair of [[base,departed],[departed,base],[base,canceled],[canceled,base]]){
  const r=mergeLegs(pair)[0];
  assert.equal(r.identityConflict,true);
  assert.equal(r.actDep,null);
  assert.equal(r.reg,null);
  assert.equal(outcomeOf(r),null);
 }
});
test('compatible known ground statuses remain non-conflicting',()=>{
 const delayed={...base,status:'Delayed'};
 for(const pair of [[base,delayed],[delayed,base]])
  assert.equal(mergeLegs(pair)[0].identityConflict,undefined);
});
