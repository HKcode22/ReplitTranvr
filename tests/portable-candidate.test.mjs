import test from 'node:test';
import assert from 'node:assert/strict';
import {candidateProbability} from '../server/ml/portable-candidate.mjs';
const model=()=>({schema:'travnr-sparse-logistic-candidate-v1',status:'RESEARCH_ONLY_NOT_PROMOTED',intercept:0,
 coefficients:{'carrier=AA':1,'carrier_route=AA:STL-BOS':.5},
 support:{carrier:{AA:100},origin:{STL:100},dest:{BOS:100},route:{'STL-BOS':100}},
 minimumSupport:{carrier:50,origin:25,dest:25,route:10}});
const tokens=()=>['carrier:AA','origin:STL','dest:BOS','route:STL-BOS','month:4','dow:3','hour:6','hourbin:1','distancebin:4'];
test('portable candidate scores known support and abstains on unknown route',()=>{
 const t=tokens();
 assert.ok(Math.abs(candidateProbability(model(),t).probability-1/(1+Math.exp(-1.5)))<1e-12);
 const unknown=t.map(x=>x==='origin:STL'?'origin:ZZZ':x==='dest:BOS'?'dest:YYY':x==='route:STL-BOS'?'route:ZZZ-YYY':x);
 const a=candidateProbability(model(),unknown);
 assert.equal(a.probability,null);
 assert.deepEqual(a.unsupported,['origin','dest','route']);
 assert.equal(a.status,'INSUFFICIENT_TRAINING_SUPPORT');
 const forced=candidateProbability(model(),unknown,{allowUnsupported:true});
 assert.ok(Number.isFinite(forced.probability));
 assert.equal(forced.status,'RESEARCH_ONLY_UNSUPPORTED_OVERRIDE');
 assert.throws(()=>candidateProbability(model(),[...t,'tail:N123']),/feature contract/);
});
test('research candidate refuses contradictory or malformed schedule tokens instead of trusting caller-supplied route',()=>{
 const t=tokens();
 for(const bad of [
  t.map(x=>x==='route:STL-BOS'?'route:STL-JFK':x),
  t.map(x=>x==='hourbin:1'?'hourbin:4':x),
  t.map(x=>x==='month:4'?'month:13':x),
  t.map(x=>x==='dow:3'?'dow:7':x),
  t.map(x=>x==='origin:STL'?'origin:BOS':x),
  t.map(x=>x==='distancebin:4'?'distancebin:NaN':x),
  t.map(x=>x==='carrier:AA'?'carrier:AA\nPNR:SECRET':x),
  t.map(x=>x==='carrier:AA'?null:x),
  [t[0],t[0],...t.slice(2)]
 ]) assert.throws(()=>candidateProbability(model(),bad),/feature contract/);
});
