import test from 'node:test';
import assert from 'node:assert/strict';
import {candidateProbability} from '../server/ml/portable-candidate.mjs';
test('portable candidate scores known support and abstains on unknown route',()=>{
 const model={schema:'travnr-sparse-logistic-candidate-v1',status:'RESEARCH_ONLY_NOT_PROMOTED',intercept:0,coefficients:{'carrier=AA':1,'carrier_route=AA:STL-BOS':.5},support:{carrier:{AA:100},origin:{STL:100},dest:{BOS:100},route:{'STL-BOS':100}},minimumSupport:{carrier:50,origin:25,dest:25,route:10}};
 const t=['carrier:AA','origin:STL','dest:BOS','route:STL-BOS','month:4','dow:3','hour:6','hourbin:1','distancebin:4'];
 assert.ok(Math.abs(candidateProbability(model,t).probability-1/(1+Math.exp(-1.5)))<1e-12);
 assert.equal(candidateProbability(model,t.map(x=>x==='route:STL-BOS'?'route:ZZZ-YYY':x)).probability,null);
 assert.throws(()=>candidateProbability(model,[...t,'tail:N123']),/feature contract/);
});
