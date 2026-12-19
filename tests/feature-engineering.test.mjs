import test from 'node:test';
import assert from 'node:assert/strict';
import {expandScheduleTokens,FEATURE_VARIANTS} from '../server/ml/feature-engineering.mjs';
import {normalizeFlight,DIMENSIONS,hashFootprint,probability} from '../server/ml/model.mjs';
import {trainFamilyResearch,scoreFamilyResearch,FAMILY_NAMES} from '../server/ml/family-training.mjs';
const f=()=>normalizeFlight({FlightDate:'2024-01-10',Reporting_Airline:'AA',
 Flight_Number_Reporting_Airline:'123',Origin:'STL',Dest:'BOS',
 CRSDepTime:'0615',Distance:'1031',Cancelled:'0',DepDel15:'0',DepDelay:'0'});
test('baseline feature variant preserves existing hash parity including empty tokens',()=>{
 const tokens=f().tokens;
 assert.deepEqual(expandScheduleTokens(tokens),tokens);
 assert.deepEqual(FEATURE_VARIANTS,['BASELINE_9','SCHEDULE_INTERACTIONS_V1']);
 assert.equal(expandScheduleTokens([]).length,0);
 const weights=Array(DIMENSIONS).fill(0);
 assert.equal(probability(weights,tokens),probability(weights,tokens,{featureVariant:'BASELINE_9'}));
});
test('predeclared interactions derive only from frozen schedule tokens, not outcomes or aircraft',()=>{
 const one=f(),a=expandScheduleTokens(one.tokens,'SCHEDULE_INTERACTIONS_V1');
 assert.equal(a.length,14);
 assert.ok(a.includes('x-carrier-route:AA~STL-BOS'));
 assert.ok(a.includes('x-origin-hour:STL~6'));
 assert.ok(a.includes('x-route-weekday:STL-BOS~3'));
 const changed=normalizeFlight({FlightDate:'2024-01-10',Reporting_Airline:'AA',
 Flight_Number_Reporting_Airline:'123',Origin:'STL',Dest:'BOS',
 CRSDepTime:'0615',Distance:'1031',Cancelled:'1',DepDelay:'999999',
 Tail_Number:'N9XX',ArrDelay:'80',WeatherDelay:'20'});
 assert.deepEqual(expandScheduleTokens(changed.tokens,'SCHEDULE_INTERACTIONS_V1'),a);
 assert.throws(()=>expandScheduleTokens([...one.tokens,'Tail_Number:N9'],'SCHEDULE_INTERACTIONS_V1'),/Frozen nine/);
 assert.throws(()=>expandScheduleTokens(one.tokens,'UNAPPROVED'),/Unapproved/);
 assert.throws(()=>expandScheduleTokens(one.tokens.map(v=>v.startsWith('route:')?
  'route:BOG-LAX':v),'SCHEDULE_INTERACTIONS_V1'),/Malformed/);
});
test('hashed feature footprint records collisions instead of claiming unique features',()=>{
 const rs=[{tokens:f().tokens},{tokens:f().tokens}];
 const b=hashFootprint(rs,{featureVariant:'BASELINE_9'});
 const i=hashFootprint(rs,{featureVariant:'SCHEDULE_INTERACTIONS_V1'});
 assert.equal(b.variant,'BASELINE_9');assert.equal(i.variant,'SCHEDULE_INTERACTIONS_V1');
 assert.equal(b.uniqueInputTokens,9);assert.equal(i.uniqueInputTokens,14);
 assert.ok(i.collidingTokenCount>=0);
 assert.equal(i.uniqueInputTokens,i.uniqueHashBuckets+i.collidingTokenCount);
 assert.equal(i.fittedSourceRows,2);
});
test('interaction family fit/score is isolated from baseline and cannot promote customer use',()=>{
 const rs=[];for(let d=0;d<100;d++)for(let i=0;i<9;i++){
  const date=new Date(Date.UTC(2024,0,1+d)).toISOString().slice(0,10);
  const flight=normalizeFlight({FlightDate:date,Reporting_Airline:i%2?'AA':'DL',
   Flight_Number_Reporting_Airline:String(100+i),Origin:i%2?'STL':'ATL',
   Dest:i%2?'BOS':'LGA',CRSDepTime:i%2?'0615':'1400',
   Cancelled:String((d*9+i)%17===0?1:0),
   DepDelay:String((d+i)%13===0?145:(d+i)%7===0?90:(d+i)%5===0?35:0),
   DepDel15:String(Number((d+i)%13===0||(d+i)%7===0||(d+i)%5===0))});
  if(flight)rs.push(flight);
 }
 const opts={trainThrough:'2024-02-29',validationThrough:'2024-03-17',
  sourceSelectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',featureVariant:'SCHEDULE_INTERACTIONS_V1',epochs:1};
 const {model,report}=trainFamilyResearch(rs,opts);
 assert.equal(model.featureVariant,'SCHEDULE_INTERACTIONS_V1');
 assert.equal(report.featureVariant,model.featureVariant);
 assert.equal(report.featureFootprint.variant,'SCHEDULE_INTERACTIONS_V1');
 assert.equal(report.cohort.holdout.outcomes,'SEALED');
 assert.equal(Object.keys(model.fitted).length,6);
 assert.ok(FAMILY_NAMES.every(name=>report.targets[name].model.rows>0));
 const score=scoreFamilyResearch(model,rs[1].tokens);
 assert.equal(score.customerReady,false);
 assert.ok(['ABSTAIN_TRAINING_SUPPORT','HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED'].includes(score.status));
});
