import test from 'node:test';
import assert from 'node:assert/strict';
import {handleRulesRequest,isBookingMediaType} from '../server/booking/rules-routes.mjs';
const tripId='a'.repeat(24),origin='http://127.0.0.1:8801';
const check={affectedFlight:0,disruption:{kind:'cancellation',status:'predicted',cause:'unknown'},
 ticket:{validatingCarrier:'AA',issueDate:'2026-12-01',cabin:'economy',ticketType:'published'},options:[]};
const trip={id:tripId,flights:[{carrier:'AA',flightNumber:'123',date:'2026-12-26',origin:'STL',dest:'BOS',departureLocal:'12:00',arrivalLocal:'15:00'}]};
async function request(bytes,readTrips=()=>[trip],overrides={}){
 let response;
 const req={method:'POST',url:'/api/private-rules-check',headers:{origin,'x-travnr-local':'1','content-type':'application/json',...overrides},
  async *[Symbol.asyncIterator](){yield bytes;}};
 const handled=await handleRulesRequest(req,{},{
  port:8801,readTrips,reply(_res,status,type,body){response={status,type,body:JSON.parse(body)};}
 });
 assert.equal(handled,true);return response;
}
const encode=x=>Buffer.from(JSON.stringify(x));
test('private booking media type matches exactly, including optional parameters',()=>{
 for(const v of ['application/json','Application/JSON ; charset=utf-8'])assert.equal(isBookingMediaType(v,'application/json'),true);
 for(const v of [undefined,[], 'application/jsonp','application/json-evil'])assert.equal(isBookingMediaType(v,'application/json'),false);
 assert.equal(isBookingMediaType('message/rfc822x','message/rfc822'),false);
});
test('private booking rules reject malformed bytes, duplicate IDs and raw private error reflection',async()=>{
 const good=encode({tripId,check});
 assert.equal((await request(good,()=>[trip,trip])).status,409);
 assert.equal((await request(good,()=>[])).status,404);
 assert.equal((await request(good,()=>[trip],{'content-type':'application/jsonp'})).status,415);
 for(const bytes of [Buffer.from('{"private-marker":'),Buffer.from([0xc3,0x28]),encode({tripId,check,privateMarker:'private-marker'})]){
  const res=await request(bytes);assert.equal(res.status,422);assert.doesNotMatch(JSON.stringify(res.body),/private-marker|privateMarker/);
 }
 const bad=await request(encode({tripId,check:{...check,'private-marker':'private-value'}}));
 assert.equal(bad.status,422);assert.doesNotMatch(JSON.stringify(bad.body),/private-marker|private-value/);
 const failed=await request(good,()=>{throw Error('private-marker');});
 assert.equal(failed.status,422);assert.doesNotMatch(JSON.stringify(failed.body),/private-marker/);
});
