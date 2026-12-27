import test from 'node:test';
import assert from 'node:assert/strict';
import {STATIONS,scoreHubCoverage,probeSixHub} from '../scripts/pilot_awc_six_hub_source_coverage.mjs';
const H=3600_000,T=Date.parse('2026-12-22T16:00:00Z');
const metar=icao=>({icaoId:icao,obsTime:(T-H)/1000,visib:'6+'});
const taf=icao=>({icaoId:icao,issueTime:new Date(T-H).toISOString(),fcsts:[
 {timeFrom:(T-H)/1000,timeTo:(T+8*H)/1000,fcstChange:'FM',visib:'6+'}]});
test('six original public stations have explicit independent observation/issue coverage',()=>{
 const input=Object.fromEntries(STATIONS.map(x=>[x,{metars:[metar(x)],tafs:[taf(x)]}]));
 const c=scoreHubCoverage(input,T);
 assert.equal(c.metarObserved3h,6);
 assert.equal(c.tafValidTPlus2h,6);
 assert.equal(c.tafValidTPlus6h,6);
 assert.equal(c.perStation.KDEN.noHistoricalReceiptEvidence,true);
});
test('missing original station returns unknown, not a fabricated absence of weather hazard',()=>{
 const c=scoreHubCoverage({},T);
 assert.equal(c.metarObserved3h,0);
 assert.equal(c.tafValidTPlus2h,0);
 assert.equal(c.perStation.KLAX.metarState,'UNKNOWN');
});
test('stale observed weather and future-issued forecast fail as-of qualification',()=>{
 const rows={KORD:{metars:[{...metar('KORD'),obsTime:(T-4*H)/1000}],
  tafs:[{...taf('KORD'),issueTime:new Date(T+60000).toISOString()}]}};
 const c=scoreHubCoverage(rows,T,{stations:['KORD']});
 assert.equal(c.metarObserved3h,0);
 assert.equal(c.tafValidTPlus2h,0);
 assert.equal(c.tafValidTPlus6h,0);
});
test('expired original TAF cannot claim six-hour validity',()=>{
 const r=taf('KATL');r.fcsts[0].timeTo=(T+3*H)/1000;
 const c=scoreHubCoverage({KATL:{metars:[metar('KATL')],tafs:[r]}},T,{stations:['KATL']});
 assert.equal(c.tafValidTPlus2h,1);
 assert.equal(c.tafValidTPlus6h,0);
});
test('real fetch wrapper records source receipt, original rows and no future receiver claim',async()=>{
 const calls=[];
 const result=await probeSixHub({now:()=>T+1000,sleep:async()=>{},fetchImpl:async url=>{
  calls.push(url);
  return {status:200,ok:true,json:async()=>url.includes('/metar?')?
   STATIONS.map(metar):STATIONS.map(taf)};
 }});
 assert.equal(calls.length,2);
 assert.equal(result.coverage.metarObserved3h,6);
 assert.equal(result.coverage.tafValidTPlus2h,6);
 assert.equal(result.coverage.tafValidTPlus6h,6);
 assert.ok(result.originalPublicFetches.every(r=>r.receivedAt===T+1000));
 assert.equal(result.receiverCutoff,T+1000);
 assert.equal(result.sourceAccessAtThisCurrentProbe,true);
 assert.equal(result.historicalT2T6IssuedReceivedDurablyQualified,false);
});
test('malformed original provider response is partial, not zero hazard',async()=>{
 const p=await probeSixHub({now:()=>T,sleep:async()=>{},fetchImpl:async url=>({
  status:200,ok:true,json:async()=>url.includes('/metar?')?{}:STATIONS.map(taf)
 })});
 assert.equal(p.status,'PUBLIC_SOURCE_PARTIAL_OR_UNAVAILABLE');
 assert.equal(p.coverage.metarObserved3h,0);
 assert.equal(p.customerReady,false);
});
test('refuse out-of-scope airport or duplicate without external network',async()=>{
 for(const stations of [['KMIA','KATL'],['KATL','KATL'],[]]){
  await assert.rejects(()=>probeSixHub({stations}),/bounded known/);
 }
});

test('native Fetch Response prototype status/ok getters survive wrapper',async()=>{
 const p=await probeSixHub({now:()=>T+1000,sleep:async()=>{},
  fetchImpl:async url=>new Response(JSON.stringify(url.includes('/metar?')?
    STATIONS.map(metar):STATIONS.map(taf)),{
      status:200,headers:{'content-type':'application/json'}})});
 assert.equal(p.status,'CURRENT_PUBLIC_SOURCE_RECEIVED_FOR_SIX_HUBS');
 assert.equal(p.originalPublicFetches.length,2);
 assert.equal(p.coverage.metarObserved3h,6);
 assert.equal(p.coverage.tafValidTPlus6h,6);
});

test('six-hub probe uses injected receiver clock throughout acquisition, never real wall-clock time',async()=>{
 let clock=T;
 const p=await probeSixHub({now:()=>clock,sleep:async()=>{},fetchImpl:async url=>({
   status:200,ok:true,json:async()=>{clock+=1000;return url.includes('/metar?')?STATIONS.map(metar):STATIONS.map(taf);}
 })});
 assert.equal(p.receiverCutoff,T+2000);
 assert.equal(p.coverage.metarObserved3h,6);
 assert.equal(p.coverage.tafValidTPlus6h,6);
 assert.deepEqual(p.originalPublicFetches.map(r=>r.receivedAt),[T+1000,T+2000]);
});

test('serial rate gap does not consume the second family request deadline',async()=>{
 const calls=[];
 const p=await probeSixHub({now:()=>T,requestDeadlineMs:80,
   sleep:async()=>{await new Promise(r=>setTimeout(r,110));},
   fetchImpl:async url=>{
     calls.push(url);
     return {status:200,ok:true,json:async()=>url.includes('/metar?')?STATIONS.map(metar):STATIONS.map(taf)};
   }});
 assert.equal(calls.length,2);
 assert.equal(p.coverage.metarObserved3h,6);
 assert.equal(p.coverage.tafValidTPlus6h,6);
 assert.equal(p.originalPublicFetches[1].disposition,'JSON_ARRAY_RECEIVED');
});
test('TAF transport failure and HTTP no-data are retained as explicit failed attempts without retries',async()=>{
 for(const kind of ['transport','no-data']){
  let calls=0;
  const p=await probeSixHub({now:()=>T,sleep:async()=>{},
   fetchImpl:async url=>{
    calls++;
    if(url.includes('/metar?'))return {status:200,ok:true,json:async()=>STATIONS.map(metar)};
    if(kind==='transport')throw Error('offline');
    return {status:204,ok:true,json:async()=>{throw Error('no body');}};
   }});
  assert.equal(calls,2);
  assert.equal(p.coverage.metarObserved3h,6);
  assert.equal(p.coverage.tafValidTPlus6h,0);
  assert.equal(p.originalPublicFetches.length,2);
  assert.equal(p.originalPublicFetches[1].disposition,kind==='transport'?'TRANSPORT_FAILED':'NO_DATA');
  assert.equal(p.status,'PUBLIC_SOURCE_PARTIAL_OR_UNAVAILABLE');
 }
});
test('a hung second family gets its own deadline and explicit abort receipt',async()=>{
 const p=await probeSixHub({now:()=>T,sleep:async()=>{},requestDeadlineMs:30,
   fetchImpl:async url=>url.includes('/metar?')?
     {status:200,ok:true,json:async()=>STATIONS.map(metar)}:new Promise(()=>{})});
 assert.equal(p.coverage.metarObserved3h,6);
 assert.equal(p.coverage.tafValidTPlus2h,0);
 assert.equal(p.originalPublicFetches.length,2);
 assert.equal(p.originalPublicFetches[1].disposition,'ABORTED_BEFORE_COMPLETE');
});
