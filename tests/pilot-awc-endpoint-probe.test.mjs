import test from 'node:test';
import assert from 'node:assert/strict';
import {assessResponse,probeAviationWeather} from '../scripts/pilot_awc_endpoint_probe.mjs';
const t=Date.parse('2026-12-22T16:00:00Z');
const metar={icaoId:'KSTL',obsTime:(t-600000)/1000};
const taf={icaoId:'KSTL',issueTime:new Date(t-60000).toISOString(),fcsts:[
 {timeFrom:(t-60000)/1000,timeTo:(t+3600000)/1000}]};
const response=(status,body)=>({status,text:async()=>JSON.stringify(body)});
test('current /api/site verifies actual station METAR and TAF when legacy 404',async()=>{
 const p=await probeAviationWeather({now:()=>t,sleep:async()=>{},fetchImpl:async url=>
  url.includes('/api/site/')?response(200,url.includes('/metar?')?[metar]:[taf]):response(404,{})});
 assert.equal(p.status,'SITE_API_VERIFIED_AT_PROBE_TIME');
 assert.equal(p.requests[1].boundedForecastRows,1);
 assert.equal(p.retrospectiveOriginalT2T6ReceiptsVerified,false);
 assert.equal(p.customerReady,false);
});
test('legacy path only is reported honestly',async()=>{
 const p=await probeAviationWeather({now:()=>t,sleep:async()=>{},fetchImpl:async url=>
  url.includes('/api/data/')?response(200,url.includes('/metar?')?[metar]:[taf]):response(404,{})});
 assert.equal(p.status,'LEGACY_API_VERIFIED_AT_PROBE_TIME');
});
test('HTTP 200 non-array, station substitution and malformed object fail verification',()=>{
 for(const body of [null,{rows:[metar]},[{...metar,icaoId:'KLAX'}]])
  assert.notEqual(assessResponse({status:200,body,kind:'metar',receivedAt:t}).status,'RESPONSE_ARRAY_SEEN');
});
test('future observation cannot prove earlier HTTP knowledge',()=>{
 const z=assessResponse({status:200,body:[{...metar,obsTime:(t+60000)/1000}],
  kind:'metar',receivedAt:t});
 assert.equal(z.clockEligible,0);assert.equal(z.futureDated,1);
});
test('TAF without issuer clock is not an original qualified forecast',()=>{
 const z=assessResponse({status:200,body:[{icaoId:'KSTL',fcsts:taf.fcsts}],kind:'taf',receivedAt:t});
 assert.equal(z.clockEligible,0);assert.equal(z.missingIssuerClock,1);
});
test('204, 403, 429 never invent source observations',()=>{
 for(const status of [204,403,429])assert.equal(
  assessResponse({status,body:null,kind:'metar',receivedAt:t}).clockEligible,0);
});
test('network failure emits bounded missingness and no customer promotion',async()=>{
 const p=await probeAviationWeather({now:()=>t,sleep:async()=>{},fetchImpl:async()=>{throw Error('no WAN')}});
 assert.equal(p.status,'NO_COMPLETE_LIVE_SOURCE_API_VERIFIED');
 assert.ok(p.requests.every(x=>x.status==='FETCH_FAILED'));
 assert.equal(p.customerReady,false);
});
test('station scope restricted to one anonymous public airport',async()=>{
 await assert.rejects(()=>probeAviationWeather({station:'KSTL,KLAX'}),/one anonymous/);
});
