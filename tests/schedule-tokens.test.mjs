import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFrozenScheduleTokens,FROZEN_SCHEDULE_KEYS} from '../server/ml/schedule-tokens.mjs';
import {normalizeFlight} from '../server/ml/model.mjs';
import {expandScheduleTokens} from '../server/ml/feature-engineering.mjs';
import {fitTrainOnlyScheduleRates,scheduleRatePrediction} from '../server/ml/rate-baseline.mjs';
import {candidateProbability} from '../server/ml/portable-candidate.mjs';
const schedule=()=>normalizeFlight({FlightDate:'2024-04-15',Reporting_Airline:'AA',
 Flight_Number_Reporting_Airline:'1234',Origin:'STL',Dest:'BOS',
 CRSDepTime:'0615',Distance:'1031',Cancelled:'0',DepDelay:'0',DepDel15:'0'}).tokens;
const changed=(key,value)=>schedule().map(t=>t.startsWith(key+':')?key+':'+value:t);
test('one normalized nine-feature contract accepts BTS source schedule and canonical order independently',()=>{
 const t=schedule(),f=parseFrozenScheduleTokens(t);
 assert.deepEqual(FROZEN_SCHEDULE_KEYS,Object.keys(f));
 assert.equal(f.hour,'6');assert.equal(f.hourbin,'1');assert.equal(f.route,'STL-BOS');
 assert.deepEqual(parseFrozenScheduleTokens([...t].reverse()),f);
 assert.equal(expandScheduleTokens(t,'SCHEDULE_INTERACTIONS_V1').length,14);
});
test('direct tokens reject impossible month, hour bin, route, airports and nonstatic injection',()=>{
 for(const [key,value] of [
  ['month','13'],['month','00'],['dow','7'],['hour','24'],['hourbin','5'],
  ['distancebin','NaN'],['distancebin','-1'],['carrier','AA\\nPNR:SECRET'],
  ['origin','BOS'],['route','STL-ORD']
 ])assert.throws(()=>parseFrozenScheduleTokens(changed(key,value)));
 assert.throws(()=>parseFrozenScheduleTokens([...schedule(),'ActualDepTime:1200']));
});
test('all three existing research scorers refuse a contradictory hour bin',()=>{
 const t=schedule(),wrong=changed('hourbin','5');
 const training=Array.from({length:30},(_,i)=>({tokens:t,label:i%5===0?1:0}));
 const rate=fitTrainOnlyScheduleRates(training);
 assert.throws(()=>scheduleRatePrediction(rate,wrong),/mismatched/);
 assert.throws(()=>expandScheduleTokens(wrong,'SCHEDULE_INTERACTIONS_V1'),/Malformed/);
 const sparse={schema:'travnr-sparse-logistic-candidate-v1',status:'RESEARCH_ONLY_NOT_PROMOTED',intercept:0,coefficients:{},
  support:{carrier:{AA:100},origin:{STL:100},dest:{BOS:100},route:{'STL-BOS':100}},
  minimumSupport:{carrier:50,origin:25,dest:25,route:10}};
 assert.throws(()=>candidateProbability(sparse,wrong),/feature contract/);
});
