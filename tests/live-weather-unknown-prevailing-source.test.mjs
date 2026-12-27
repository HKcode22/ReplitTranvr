import test from 'node:test';
import assert from 'node:assert/strict';
import {metarAt,tafAt} from '../server/live/weather.mjs';
import {buildInput} from '../server/live/inputs.mjs';

const H=3600000,M=60000,T=Date.parse('2026-12-22T16:00:00Z');
const observation=(options={})=>({icaoId:'KSTL',obsTime:(T-5*M)/1000,...options});
const group=(options={})=>({timeFrom:(T-H)/1000,timeTo:(T+8*H)/1000,
  fcstChange:'FM',visib:'6+',clouds:[],wxString:null,...options});
const taf=(groups=[group()])=>({icaoId:'KSTL',issueTime:new Date(T-30*M).toISOString(),fcsts:groups});

test('newest station METAR with no visibility or measured ceiling cannot become clear or known',()=>{
 const r=metarAt([observation({visib:'10+',clouds:[],obsTime:(T-35*M)/1000}),
  observation({visib:null,clouds:[],wxString:null,wspd:null,wgst:null})],T);
 assert.equal(r.known,false);
 assert.equal(r.unknownFlightCategory,true);
 assert.equal(r.cat,'UNKNOWN');
 assert.equal(r.obsTime,T-5*M);
 assert.equal(r.ts,0); // a low-level fallback; feature builder must export null.
});

test('valid METAR visibility, severe weather and measured ceiling remain decoded',()=>{
 const vis=metarAt([observation({visib:'6+',clouds:[],wxString:null})],T);
 assert.equal(vis.known,true);assert.equal(vis.cat,'VFR');
 const ceil=metarAt([observation({visib:null,clouds:[{cover:'OVC',base:400}],
   wxString:'TSRA'})],T);
 assert.equal(ceil.known,true);assert.equal(ceil.cat,'LIFR');
 assert.equal(ceil.ts,1);
});

test('unknown latest METAR must not borrow prior older clear VFR even if within freshness',()=>{
 const clear=observation({obsTime:(T-40*M)/1000,visib:'9'});
 const unknown=observation({obsTime:(T-5*M)/1000});
 for(const x of [[clear,unknown],[unknown,clear]]){
  const z=metarAt(x,T);
  assert.equal(z.known,false);
  assert.equal(z.obsTime,T-5*M);
 }
});

test('TAF with bounded but entirely empty prevailing forecast cannot be known-clear',()=>{
 const z=tafAt([taf([group({visib:null,clouds:[],wspd:null,wxString:null})])],T,T+2*H);
 assert.equal(z.known,false);assert.equal(z.cat,'UNKNOWN');
 assert.equal(z.unknownPrevailingCategory,true);
 assert.equal(z.issueTime,T-30*M);
});

test('active BECMG or unknown TAF group stops an older BASE from misrepresenting prevailing conditions',()=>{
 for(const change of ['BECMG','INTER','BECMG 2','UNKNOWN']){
  const overlay=group({fcstChange:change,timeFrom:(T+H)/1000,
    timeTo:(T+4*H)/1000,visib:'.5',wxString:'TSRA'});
  const result=tafAt([taf([group(),overlay])],T,T+2*H);
  assert.equal(result.known,false,change);
  assert.equal(result.unsupportedTransition,true,change);
  assert.equal(result.cat,'UNKNOWN',change);
 }
});

test('unsupported forecast changes outside the target validity must not block a valid base',()=>{
 const bc=group({fcstChange:'BECMG',timeFrom:(T+3*H)/1000,
  timeTo:(T+6*H)/1000,visib:'.5'});
 const result=tafAt([taf([group(),bc])],T,T+H);
 assert.equal(result.known,true);
 assert.equal(result.cat,'VFR');
});

test('supported temporary and probability overlays continue to signal actual bounded hazards',()=>{
 for(const code of ['TEMPO','PROB','PROB30','PROB40']){
  const overlay=group({fcstChange:code,timeFrom:(T+H)/1000,
    timeTo:(T+4*H)/1000,wxString:'TSRA',visib:'.5'});
  const result=tafAt([taf([group(),overlay])],T,T+2*H);
  assert.equal(result.known,true,code);
  assert.equal(result.cat,'VFR',code);
  assert.equal(result.tts,1,code);
  assert.equal(result.tifr,1,code);
 }
});

test('source-invalid METAR and TAF propagate null source flags to combined team model input',()=>{
 const target={key:'WN101|STL|2026-12-22',flight:'WN101',carrier:'WN',
  origin:'STL',dest:'DEN',originIcao:'KSTL',destIcao:'KDEN',
  originTz:'UTC',destTz:'UTC',schedDep:T+2*H,schedArr:T+4*H,
  status:'Scheduled',cancelled:false,seenAt:T};
 const invalid=observation({visib:null,clouds:[],wxString:null,wspd:null});
 const wx={KSTL:{metars:[invalid],
   tafs:[taf([group(),group({fcstChange:'BECMG',timeFrom:(T+H)/1000,
     timeTo:(T+4*H)/1000,visib:'.5'})])]}};
 const {input,missing}=buildInput({T,target,network:[],log:[],weather:wx,
   covered:()=>false});
 assert.ok(missing.includes('wxo'));
 assert.ok(missing.includes('wxfo'));
 assert.equal(input.weather.wxo.cat,'UNKNOWN');
 assert.equal(input.weather.wxo.ts,null);
 assert.equal(input.weather.wxfo.tts,null);
 assert.equal(input.weather.wxfo.tifr,null);
});
