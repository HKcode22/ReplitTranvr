import {test} from "node:test";
import assert from "node:assert/strict";
import {researchDigest} from "../server/collection/packet.mjs";
import {validateConditionalDevelopmentDesign,fitConditionalBaselineCore} from "../server/collection/research-baseline.mjs";
const now="2026-12-24T00:00:00.000Z",end="2027-01-01T00:00:00.000Z",h=x=>x.repeat(64);
const id=n=>"12345678-1234-4234-8234-"+String(n).padStart(12,"0");
function fixture(){
 const row=(n,day,target,value)=>({groupId:id(n),releaseRowId:id(n+100),cohortBucket:day,featureBuckets:{bucket_a:value},missingness:{bucket_a:value===null},qualityFlags:0,target});
 return {schema:"v39.uv022.p7-conditional-development-input.v1",contractSha256:h("a"),profileSha256:h("b"),conditionalPolicySha256:h("c"),targetName:"provider_schedule_revision_abs_ge_15_min",primaryHorizon:"T-6h",assessment:"FIRST_T_PLUS_2H",researchExpiryUtc:end,features:[{name:"bucket_a",bucketCount:2}],train:[row(1,0,0,0),row(2,2,0,0),row(3,3,1,1),row(4,19,1,1),row(5,18,0,null)],validation:[row(6,20,0,0),row(7,24,1,1)]};
}
const fit=x=>fitConditionalBaselineCore(x,researchDigest(x),now);
test("S168 synthetic fit deterministic, validation changes cannot affect weights",()=>{
 const x=fixture(),a=fit(x),b=fit({...x,train:[...x.train].reverse()});
 assert.deepEqual(a.privateModel,b.privateModel);assert.equal(a.trainingAuthorized,false);assert.equal(a.modelReleaseAuthorized,false);assert.equal(a.testEvaluated,false);
 assert(a.validation.logLoss<a.validationPrevalenceBaseline.logLoss);assert(a.validation.brier<a.validationPrevalenceBaseline.brier);
 const v=structuredClone(x);v.validation[0].target=1;assert.deepEqual(fit(v).privateModel,a.privateModel);
 assert.equal(Object.keys(a).includes("privateModel"),false);assert.equal(JSON.stringify(a).includes(x.train[0].groupId),false);
});
test("S168 rejects test, group/time leakage, missing or physical labels, unsafe dictionary and expiry",()=>{
 for(const mutate of [x=>x.validation[0].groupId=x.train[0].groupId,x=>x.validation[0].cohortBucket=19,x=>x.train[0].missingness.bucket_a=true,x=>x.train[0].target=null,x=>x.targetName="physical_gate_out",x=>x.test=[],x=>x.researchExpiryUtc=now,x=>x.features[0].name="flight_number"]){const x=fixture();mutate(x);assert.throws(()=>fit(x),/UV022_BASELINE_/)}
 const x=fixture();assert.throws(()=>validateConditionalDevelopmentDesign(x,h("d"),now),/INPUT_OR_TARGET/);
 x.train.forEach(x=>x.target=0);assert.throws(()=>fit(x),/INSUFFICIENT_TRAIN_OR_VALIDATION/);
});

test("G17 tied scores use average ranks and one-class validation has no AUC",()=>{
 const x=fixture(),a=fit(x);
 assert.equal(a.validation.rocAuc,1);assert.equal(a.validationPrevalenceBaseline.rocAuc,0.5);
 assert(a.validation.ece10>=0&&a.validation.ece10<=1);
 x.validation[0].target=1;assert.equal(fit(x).validation.rocAuc,null);
});
