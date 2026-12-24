import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {bindOriginalResponse} from '../server/live/source-receipt-link.mjs';
import {parseSingleFlightCapture,singleFlightDailyCap,captureSingleFlight} from '../server/live/single-flight-capture.mjs';
const T=Date.parse('2026-12-24T08:00:00Z');
const spec=parseSingleFlightCapture(['XX123','2026-12-24','STL','BOS'],T);
const leg={originalDesignatorStatus:'SAME_CARRIER_DESIGNATOR_CANDIDATE_ONLY',flight:'XX123',origin:'STL',dest:'BOS',originTz:'America/Chicago',key:'XX123|STL|2026-12-24',originCountry:'US',destCountry:'US',schedDep:T+3600000,schedArr:T+7200000};
function linked(rows){const body=Buffer.from(JSON.stringify(rows));const path='/flights/number/XX123/2026-12-24';const ts=new Date(T).toISOString();return bindOriginalResponse(rows,{schema:'travnr-pilot-adb-original-v1',receiptId:'receipt-ABC123',provider:'apimarket',kind:'flight',requestPath:path,httpStatus:200,requestedAtUtc:ts,receivedAtUtc:ts,bodyDurableReadbackUtc:ts,originalBytes:body.length,originalSha256:createHash('sha256').update(body).digest('hex')},{provider:'apimarket',kind:'flight',path,status:200,requestedAt:T,receivedAt:T,body})}
const run=raw=>captureSingleFlight({adb:{flight:async(...args)=>{assert.deepEqual(args,[spec.flight,spec.date]);return raw}},spec,normalize:x=>x,now:()=>T});
test('bounded flight/date/route argument validation and cap never exceed two',()=>{
 assert.equal(singleFlightDailyCap({}),'2');assert.equal(singleFlightDailyCap({AERODATABOX_DAILY_UNIT_CAP:'10'}),'2');
 for(const cap of ['0','1','NaN','2.5'])assert.throws(()=>singleFlightDailyCap({AERODATABOX_DAILY_UNIT_CAP:cap}));
 for(const args of [['1234','2026-12-24','STL','BOS'],['XX123','2026-12-32','STL','BOS'],['XX123','2027-01-01','STL','BOS'],['XX123','2026-12-24','STL','STL']])assert.throws(()=>parseSingleFlightCapture(args,T));
});
test('one exact linked future candidate is not a qualified prediction or acceptance',async()=>{
 const x=await run(linked([leg]));assert.equal(x.status,'RETAINED_FUTURE_SCHEDULE_CANDIDATE_ONLY');assert.equal(x.qualifiedTMinusPredictions,0);assert.equal(x.customerReady,false);assert.equal(x.originalResponse.receiptId,'receipt-ABC123');
});
test('unlinked response refused, empty and missing payload stay unknown',async()=>{
 await assert.rejects(run([leg]),/linkage missing/);assert.equal((await run(null)).status,'NO_PROVIDER_FLIGHT_PAYLOAD');assert.equal((await run(linked([]))).status,'NO_MATCHING_FUTURE_FLIGHT');
});
test('duplicate and wrong route are not accepted; conflicting and past source stays HOLD',async()=>{
 assert.equal((await run(linked([leg,leg]))).status,'AMBIGUOUS_FLIGHT_RESPONSE');
 assert.equal((await run(linked([{...leg,dest:'LAX'}]))).status,'NO_MATCHING_FUTURE_FLIGHT');
 for(const patch of [{identityConflict:true},{schedDep:T},{originTz:null},{originCountry:null},{schedArr:T},{key:'XX123|STL|2026-12-25'}])assert.equal((await run(linked([{...leg,...patch}]))).status,'FLIGHT_IDENTITY_OR_CLOCK_HOLD');
});
