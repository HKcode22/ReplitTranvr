import test from 'node:test';
import assert from 'node:assert/strict';
import {tafAt,metarAt,parseVisibility} from '../server/live/weather.mjs';
const H=3600_000,T=Date.parse('2026-12-22T16:00:00Z'),X=T+2*H;
const issued=new Date(T-H).toISOString();
const base={timeFrom:(T-H)/1000,timeTo:(T+3*H)/1000,
 fcstChange:'FM',visib:'10+',clouds:[],wxString:null};
const taf=(fcsts,issueTime=issued)=>[{issueTime,fcsts}];
test('expired base TAF segment is not silently extended into target arrival',()=>{
 const old={...base,timeTo:(X-H)/1000};
 const result=tafAt(taf([old]),T,X);
 assert.equal(result.known,false);assert.equal(result.cat,'UNKNOWN');
});
test('missing actual forecast segment end is not invented or treated as a clear sky',()=>{
 const x={...base,timeTo:undefined};
 const result=tafAt(taf([x]),T,X);
 assert.equal(result.known,false);assert.equal(result.unknownSegmentBounds,true);
});
test('conflicting same-minute TAF issuances are unknown, not arbitrarily first or last',()=>{
 const one=taf([base])[0],two=taf([{...base,wxString:'TSRA'}])[0];
 for(const order of [[one,two],[two,one]]){
  const r=tafAt(order,T,X);
  assert.equal(r.known,false);assert.equal(r.sourceConflict,true);
 }
 assert.equal(tafAt([one,{...one}],T,X).known,true);
});
test('multiple overlapping explicit valid temporary periods preserve both hazards',()=>{
 const thunder={...base,fcstChange:'TEMPO',wxString:'TSRA',timeFrom:(T+H)/1000,
  timeTo:(T+3*H)/1000};
 const low={...thunder,wxString:null,visib:'.5'};
 const a=tafAt(taf([base,thunder,low]),T,X);
 assert.equal(a.known,true);assert.equal(a.cat,'VFR');assert.equal(a.tts,1);
 assert.equal(a.tifr,1);
 assert.equal(tafAt(taf([base,thunder,low]),T,X+2*H).known,false);
});
test('future-issued TAF is invisible; still use valid earlier issue at decision time',()=>{
 const future=taf([{...base,visib:'.5'}],new Date(T+H).toISOString())[0];
 const r=tafAt([future,...taf([base])],T,X);
 assert.equal(r.known,true);assert.equal(r.cat,'VFR');
});
test('two contradictory prevailing blocks with identical start cannot be treated as a single forecast',()=>{
 const x={...base,visib:'.5'};
 assert.equal(tafAt(taf([base,x]),T,X).sourceConflict,true);
});

test('malformed newest forecast inventory cannot silently fall back to an older or clear base',()=>{
 const older=taf([base],new Date(T-2*H).toISOString())[0];
 for(const fcsts of [{},[base,null],[base,{...base,timeFrom:null}],Array(401).fill(base)]){
  const r=tafAt([older,...taf(fcsts)],T,X);
  assert.equal(r.known,false);
  assert.equal(r.malformedForecastInventory,true);
 }
 for(const overlay of [
  {...base,fcstChange:'TEMPO',visib:'1/0'},
  {...base,fcstChange:'TEMPO',clouds:{}},
  {...base,fcstChange:'TEMPO',wspd:'bad'}
 ]){
  const r=tafAt(taf([base,overlay]),T,X);
  assert.equal(r.known,false);
  assert.equal(r.malformedWeatherGroup,true);
 }
});

test('nonfinite visibility and malformed latest METAR cannot produce known clear weather',()=>{
 for(const v of [' ','1/0','1 1/0','-1',Infinity,NaN,{},'0x10','+'])
  assert.equal(parseVisibility(v),null);
 assert.equal(parseVisibility('1 1/2SM'),1.5);
 assert.equal(parseVisibility('6+'),6);
 const earlier={obsTime:(T-H)/1000,visib:6};
 for(const malformed of [{visib:'1/0'},{clouds:[null]},{wspd:'bad'},{wxString:{}}]){
  const latest={obsTime:T/1000,visib:6,...malformed};
  const r=metarAt([earlier,latest],T);
  assert.equal(r.known,false);assert.equal(r.malformedWeatherGroup,true);
 }
 assert.equal(metarAt([{obsTime:null,visib:6}],0).known,false);
});
