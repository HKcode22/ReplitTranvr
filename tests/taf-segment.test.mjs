import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeBoundedTafSegment} from '../server/ml/taf-segment.mjs';
const t=s=>Date.parse(s)/1000;
const start=t('2026-12-20T00:00:00Z'),split=start+6*3600,end=start+24*3600;
const at=n=>new Date(n*1000);
const forecast=()=>({validTimeFrom:start,validTimeTo:end,fcsts:[
 {timeFrom:start,timeTo:split,fcstChange:null,probability:null,wspd:8,visib:'6+'},
 {timeFrom:split,timeTo:end,fcstChange:'FM',probability:null,wspd:20,wgst:30,visib:2}
]});
test('selects explicit prevailing interval and preserves censored visibility',()=>{
 const a=decodeBoundedTafSegment(forecast(),at(split-1));
 assert.deepEqual(a.values,{windSpeedKts:8,windGustKts:null,visibility:{miles:6,relation:'GREATER_THAN'}});
 const b=decodeBoundedTafSegment(forecast(),at(split));
 assert.equal(b.values.windSpeedKts,20);assert.equal(b.values.visibility.relation,'EXACT');
 assert.equal(b.qualifiedModelFeatureCount,0);assert.equal(b.customerReady,false);
 assert.equal(decodeBoundedTafSegment(forecast(),at(end)).values,null);
});
test('temporary and probability overlays abstain inside their interval only',()=>{
 for(const change of ['TEMPO','PROB','PROB30']){
  const f=forecast();f.fcsts.push({timeFrom:split,timeTo:split+3600,fcstChange:change});
  assert.equal(decodeBoundedTafSegment(f,at(split)).status,'ACTIVE_TEMPORARY_OR_PROBABILITY_OVERLAY');
  assert.equal(decodeBoundedTafSegment(f,at(split+3600)).values.windSpeedKts,20);
 }
});
test('missing ends, overlap, gap, unsupported transitions and invalid values abstain',()=>{
 const mutations=[f=>delete f.fcsts[0].timeTo,f=>f.fcsts[0].timeTo++,
 f=>f.fcsts[0].timeTo--,f=>f.fcsts[1].fcstChange='BECMG',
 f=>f.fcsts[1].wspd=null,f=>f.fcsts[1].visib='unknown',f=>f.fcsts[1].wgst=2];
 for(const mutate of mutations){const f=forecast();mutate(f);
  const result=decodeBoundedTafSegment(f,at(split));
  assert.equal(result.values,null);assert.equal(result.qualifiedModelFeatureCount,0);}
});
