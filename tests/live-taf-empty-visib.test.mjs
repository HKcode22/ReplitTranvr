import test from 'node:test';
import assert from 'node:assert/strict';
import {tafAt} from '../server/live/weather.mjs';

// Dec 29: KATL's 13:54Z TAF had a TEMPO BKN025 group with visib "" (aviationweather.gov's
// value for "not given"). Training read that as no value; live refused the whole forecast.
const H=3_600_000,T=Date.parse('2026-12-29T14:13:00Z'),X=Date.parse('2026-12-29T16:04:00Z');
const from=Date.parse('2026-12-29T14:00:00Z')/1000,to=Date.parse('2026-12-29T18:00:00Z')/1000;
const base={fcstChange:null,timeFrom:from,timeTo:to,visib:'6+',clouds:[{cover:'SCT',base:25000}],wxString:null,wspd:8,wgst:null};
const tempo={fcstChange:'TEMPO',timeFrom:from,timeTo:to,visib:'',clouds:[{cover:'BKN',base:2500}],wxString:null,wspd:null,wgst:null};
const tafs=[{issueTime:'2026-12-29T13:54:00Z',fcsts:[base,tempo]}];

test('empty TEMPO visibility reads as no value with the option on',()=>{
 const r=tafAt(tafs,T,X,{trainingTail:true,emptyVisibAbsent:true});
 assert.equal(r.known,true);
 assert.equal(r.cat,'VFR');
 assert.equal(r.tifr,0);
});
test('empty visibility on a low TEMPO still flags IFR from its clouds',()=>{
 const low={...tempo,clouds:[{cover:'OVC',base:800}]};
 const r=tafAt([{...tafs[0],fcsts:[base,low]}],T,X,{emptyVisibAbsent:true});
 assert.equal(r.known,true);assert.equal(r.tifr,1);
});
test('option off keeps the original refusal',()=>{
 const r=tafAt(tafs,T,X,{trainingTail:true});
 assert.equal(r.known,false);assert.equal(r.malformedWeatherGroup,true);
});
test('a malformed visibility is still refused with the option on',()=>{
 const bad={...tempo,visib:'1/0'};
 const r=tafAt([{...tafs[0],fcsts:[base,bad]}],T,X,{emptyVisibAbsent:true});
 assert.equal(r.malformedWeatherGroup,true);
});
