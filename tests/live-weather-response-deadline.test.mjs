// Original NOAA transport resilience: synthetic HTTP only, no paid source.
import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {fetchWeather,metarAt,tafAt} from '../server/live/weather.mjs';

const T=Date.parse('2026-12-23T08:00:00Z');
const forecast={icaoId:'KSTL',issueTime:new Date(T-30*60000).toISOString(),
  fcsts:[{timeFrom:(T-3600000)/1000,timeTo:(T+6*3600000)/1000,
    fcstChange:'FM',visib:'6+',clouds:[]}]};
const observed={icaoId:'KSTL',obsTime:(T-5*60000)/1000,
  visib:'8',clouds:[]};

test('hung METAR HTTP does not hold a healthy independent TAF indefinitely',async()=>{
  const signals=[];
  const fake=(url,{signal})=>{
    if(url.includes('/metar?')) {
      signals.push(signal);
      return new Promise(()=>{}); // ignores abort; race must still settle
    }
    return Promise.resolve({status:200,ok:true,json:async()=>[forecast]});
  };
  const started=performance.now();
  const result=await fetchWeather(['KSTL'],{fetch:fake,receivedAt:()=>T,requestDeadlineMs:60});
  assert.ok(performance.now()-started<1500,'Unresponsive source was not bounded');
  assert.deepEqual(result.KSTL.metars,[]);
  assert.deepEqual(result.KSTL.tafs,[{...forecast,receiverObservedAtMs:T}]);
  assert.equal(tafAt(result.KSTL.tafs,T-1,T+3600000).known,false);
  assert.equal(tafAt(result.KSTL.tafs,T,T+3600000).known,true);
  assert.equal(signals.length,1);
  assert.equal(signals[0].aborted,true);
});

test('hung successful HTTP200 JSON body cannot block a healthy METAR',async()=>{
  const fake=async url=>url.includes('/taf?')
    ? {status:200,ok:true,json:()=>new Promise(()=>{})}
    : {status:200,ok:true,json:async()=>[observed]};
  const started=performance.now();
  const result=await fetchWeather(['KSTL'],{fetch:fake,receivedAt:()=>T,requestDeadlineMs:60});
  assert.ok(performance.now()-started<1500);
  assert.deepEqual(result.KSTL.metars,[{...observed,receiverObservedAtMs:T}]);
  assert.deepEqual(result.KSTL.tafs,[]);
  assert.equal(metarAt(result.KSTL.metars,T-1).known,false);
  assert.equal(metarAt(result.KSTL.metars,T).known,true);
});

test('valid HTTP 200 and no-data 204 semantics survive the bounded source change',async()=>{
  const fake=async url=>url.includes('/metar?')
    ? {status:204,ok:false,json:async()=>{throw Error('204 has no JSON');}}
    : {status:200,ok:true,json:async()=>[forecast,{...forecast,icaoId:'KOUT'}]};
  const result=await fetchWeather(['KSTL'],{fetch:fake,receivedAt:()=>T,requestDeadlineMs:75});
  assert.deepEqual(result.KSTL.metars,[]);
  assert.deepEqual(result.KSTL.tafs,[{...forecast,receiverObservedAtMs:T}]);
});

test('invalid unbounded or malformed weather deadlines are refused',async()=>{
  for(const bad of [0,24,30001,Infinity,-1,NaN,'5000',null])
    await assert.rejects(fetchWeather(['KSTL'],{fetch:async()=>{throw Error('unexpected request')},
      requestDeadlineMs:bad}),/Invalid bounded weather source deadline/);
});
