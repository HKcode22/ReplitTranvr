import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {scoreBundle} from '../scripts/score-family-research.mjs';
import {FAMILY_SCHEMA,FAMILY_NAMES} from '../server/ml/family-training.mjs';
const flight={FlightDate:'2024-03-12',Reporting_Airline:'AA',Flight_Number_Reporting_Airline:'1234',Origin:'STL',Dest:'BOS',CRSDepTime:'0615',Distance:'1031'};
const model=()=>{
 const weights=Array(8192).fill(0);
 const support={carrier:{AA:200},origin:{STL:200},dest:{BOS:200},route:{'STL-BOS':200}};
 return {schema:FAMILY_SCHEMA,status:'HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED',
  holdoutEvaluated:false,customerReady:false,asOfHorizonQualified:false,
  trainThrough:'2024-02-29',validationThrough:'2024-03-31',
  support,minimumSupport:{carrier:50,origin:25,dest:25,route:10},
  fitted:Object.fromEntries(FAMILY_NAMES.map(n=>[n,{weights}]))};
};
function bundle(m=model(),f=flight){
 const mb=Buffer.from(JSON.stringify(m)),sum=Buffer.from(JSON.stringify({
  modelSha256:createHash('sha256').update(mb).digest('hex'),
  status:'REAL_BTS_SAMPLED_MODEL_TRAINED_DEVELOPMENT_ONLY',
  customerReady:false,liveForecast:false,holdoutEvaluated:false}));
 return [mb,sum,Buffer.from(JSON.stringify(f))];
}
test('research scorer accepts only hashed artifact pair and seven anonymous fields',()=>{
 const r=scoreBundle(...bundle());
 assert.equal(r.status,'HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED');
 assert.equal(r.directMaterialProbability,.5);
 assert.equal(r.composedMaterialProbability,.75);
 assert.equal(r.liveForecast,false);
 assert.equal(r.customerReady,false);
 assert.equal(r.artifactSha256.length,64);
});
test('model tampering, PII fields and outcomes cause fail-closed refusal',()=>{
 const [m,s,f]=bundle();
 assert.throws(()=>scoreBundle(Buffer.from(m.toString().replace('2024-02-29','2024-02-28')),s,f),/Unmatched/);
 for(const key of ['PassengerName','PNR','Cancelled','DepDelay','actual_tail','email']){
  const next={...flight,[key]:'PRIVATE'};
  assert.throws(()=>scoreBundle(...bundle(model(),next)),/only the seven anonymous/);
 }
 assert.throws(()=>scoreBundle(...bundle({...model(),customerReady:true})),/not an approved/);
 const unsupported=scoreBundle(...bundle(model(),{...flight,Origin:'ZZZ',Dest:'YYY'}));
 assert.equal(unsupported.status,'ABSTAIN_TRAINING_SUPPORT');
 assert.equal(unsupported.customerReady,false);
 assert.deepEqual(unsupported.unsupported.sort(),['dest','origin','route']);
});

test('global schedule support cannot falsely qualify missing family-specific training support',()=>{
 const m=model();
 m.supportByFamily=Object.fromEntries(FAMILY_NAMES.map(n=>[n,structuredClone(m.support)]));
 m.supportByFamily.operated_60.route['STL-BOS']=2;
 const x=scoreBundle(...bundle(m));
 assert.equal(x.status,'ABSTAIN_TRAINING_SUPPORT');
 assert.deepEqual(x.unsupported,[]);
 assert.deepEqual(x.unsupportedByFamily.operated_60,['route']);
 assert.equal(x.familyEligibleTrainSupportMeasured,true);
 assert.equal(x.customerReady,false);
});
test('legacy research artifact without per-family support remains labeled unverified, never promoted',()=>{
 const old=scoreBundle(...bundle(model()));
 assert.equal(old.supportVerified,false);
 assert.equal(old.familyEligibleTrainSupportMeasured,false);
 assert.equal(old.customerReady,false);
 const modern=model();
 modern.supportByFamily=Object.fromEntries(FAMILY_NAMES.map(n=>[n,structuredClone(modern.support)]));
 const x=scoreBundle(...bundle(modern));
 assert.equal(x.status,'HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED');
 assert.equal(x.supportVerified,true);
 assert.equal(x.familyEligibleTrainSupportMeasured,true);
 assert.equal(x.customerReady,false);
});
