import test from 'node:test';
import assert from 'node:assert/strict';
import {auditMaterialPolicy} from '../server/ml/material-policy.mjs';
import {fitTrainOnlyScheduleRates} from '../server/ml/rate-baseline.mjs';
const tokens=(carrier='AA',origin='STL',dest='BOS')=>[
 'carrier:'+carrier,'origin:'+origin,'dest:'+dest,'route:'+origin+'-'+dest,
 'month:3','dow:1','hour:6','hourbin:1','distancebin:4'];
const fit=fitTrainOnlyScheduleRates(Array.from({length:100},(_,i)=>({tokens:tokens(),label:Number(i<20)})));
const opts={weights:Array(8192).fill(0),rateModel:fit,
 support:{carrier:{AA:100},origin:{STL:100},dest:{BOS:100},route:{'STL-BOS':100}},
 minimumSupport:{carrier:50,origin:25,dest:25,route:10},shrinkage:{prior:.2,alpha:.5}};
const row=(i,label,t=tokens())=>({identity:'f'+i,flightDate:'2024-03-04',label,tokens:t});
test('material-only coverage and explicit train-only fallback never imply six-family qualification',()=>{
 const r=auditMaterialPolicy([row(1,1),row(2,0),row(3,null,tokens('AA','STL','LAX')),row(4,1,tokens('ZZ','STL','BOS'))],opts);
 assert.deepEqual(r.coverage,{DIRECT_MATERIAL:2,CARRIER_ROUTE_REFERENCE:0,CARRIER_REFERENCE:1,ABSTAIN:1});
 assert.equal(r.coverageFraction,.75);assert.equal(r.knownMaterialEvents,2);
 const t=r.thresholds[0];assert.equal(t.directOnlyRaw.reviews,2);
 assert.equal(t.hybridReferenceFallback.reviews,3);
 assert.equal(t.hybridReferenceFallback.unknownReviewed,1);
 assert.equal(t.hybridReferenceFallback.knownMissed,1);
 assert.ok(t.hybridReferenceFallback.netBenefitPer100Bounds.lower<t.hybridReferenceFallback.netBenefitPer100Bounds.upper);
 assert.equal(t.reviewNone.reviews,0);assert.equal(t.reviewAll.reviews,4);
 assert.equal(r.customerReady,false);assert.equal(r.allSixSupportPolicyUnchanged,true);
});
test('unknown outcomes never become negatives; empty and invalid populations fail closed',()=>{
 const r=auditMaterialPolicy([row(1,null)],opts);
 assert.equal(r.thresholds[0].directOnlyRaw.knownFalsePositive,0);
 assert.equal(r.thresholds[0].directOnlyRaw.recallOfKnownEvents,null);
 assert.throws(()=>auditMaterialPolicy([row(1,0),row(1,1)],opts),/Unique/);
 assert.throws(()=>auditMaterialPolicy([row(1,2)],opts),/tri-state/);
 assert.throws(()=>auditMaterialPolicy([],opts),/Bounded/);
});
