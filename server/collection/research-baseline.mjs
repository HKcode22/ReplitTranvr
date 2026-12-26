// P7-0 callable offline baseline ENGINEERING, not a dataset/release grant.
// Only the independent P7-1 release owner may authorize actual data use.
// This module has no database, raw-data access, output file or test path.
import {researchDigest} from "./packet.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_BASELINE_"+c)};
const exact=(x,k)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join("|")===k.slice().sort().join("|");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const keys=["schema","contractSha256","profileSha256","conditionalPolicySha256","targetName","primaryHorizon","assessment","researchExpiryUtc","features","train","validation"];
const fields=["groupId","releaseRowId","cohortBucket","featureBuckets","missingness","qualityFlags","target"];
const forbidden=/(flight|carrier|callsign|tail|registration|airport|icao|iata|route|provider|adb|raw|payload|response|query|hash|timestamp|time|date|schedule|identity|origin|destination|latitude|longitude|coordinate|serial|record|instance)/i;
export function validateConditionalDevelopmentDesign(input,expectedSha256,observedAtUtc){
 need(exact(input,keys)&&sha(expectedSha256)&&researchDigest(input)===expectedSha256&&input.schema==="v39.uv022.p7-conditional-development-input.v1"&&[input.contractSha256,input.profileSha256,input.conditionalPolicySha256].every(sha)&&input.targetName==="provider_schedule_revision_abs_ge_15_min"&&input.primaryHorizon==="T-6h"&&input.assessment==="FIRST_T_PLUS_2H","INPUT_OR_TARGET");
 const at=Date.parse(observedAtUtc),end=Date.parse(input.researchExpiryUtc);
 need(Number.isFinite(at)&&Number.isFinite(end)&&new Date(at).toISOString()===observedAtUtc&&new Date(end).toISOString()===input.researchExpiryUtc&&at<end,"RESEARCH_EXPIRY");
 need(Array.isArray(input.features)&&input.features.length>=1&&input.features.length<=128&&Array.isArray(input.train)&&Array.isArray(input.validation)&&input.train.length+input.validation.length<=10000,"BOUNDS");
 const features=input.features;
 need(features.every(f=>exact(f,["name","bucketCount"])&&typeof f.name==="string"&&/^[a-z][a-z0-9_]{2,80}$/.test(f.name)&&!forbidden.test(f.name)&&Number.isInteger(f.bucketCount)&&f.bucketCount>=2&&f.bucketCount<=4096)&&new Set(features.map(f=>f.name)).size===features.length,"DICTIONARY");
 const names=features.map(f=>f.name),groups=new Set(),rows=new Set(),counts={train:{rows:0,positive:0,missingSlots:0},validation:{rows:0,positive:0,missingSlots:0}};
 for(const split of ["train","validation"])for(const x of input[split]){
  need(exact(x,fields)&&id(x.groupId)&&id(x.releaseRowId)&&!groups.has(x.groupId)&&!rows.has(x.releaseRowId)&&Number.isInteger(x.cohortBucket)&&(split==="train"?x.cohortBucket>=0&&x.cohortBucket<20:x.cohortBucket>=20&&x.cohortBucket<25)&&Number.isInteger(x.qualityFlags)&&x.qualityFlags>=0&&x.qualityFlags<0x10000000&&(x.target===0||x.target===1)&&exact(x.featureBuckets,names)&&exact(x.missingness,names),"ROW_OR_SPLIT");
  groups.add(x.groupId);rows.add(x.releaseRowId);counts[split].rows++;counts[split].positive+=x.target;
  for(const f of features){const v=x.featureBuckets[f.name];need((v===null||Number.isInteger(v)&&v>=0&&v<f.bucketCount)&&x.missingness[f.name]===(v===null),"BUCKET_OR_MISSINGNESS");if(v===null)counts[split].missingSlots++}
 }
 return Object.freeze({status:"P7_DEVELOPMENT_DESIGN_MATCH_NOT_TRAINING_AUTHORITY",train:Object.freeze(counts.train),validation:Object.freeze(counts.validation),fitMathematicallyPossible:counts.train.positive>0&&counts.train.positive<counts.train.rows&&counts.validation.rows>0,adequacyVerified:false,testPayloadAccepted:false,trainingAuthorized:false,datasetReleaseAuthorized:false});
}
export function fitConditionalBaselineCore(input,expectedSha256,observedAtUtc){
 const design=validateConditionalDevelopmentDesign(input,expectedSha256,observedAtUtc);
 need(design.fitMathematicallyPossible,"INSUFFICIENT_TRAIN_OR_VALIDATION");
 const data=structuredClone(input),offsets=[];let width=0;
 for(const f of data.features){offsets.push(width);width+=f.bucketCount+1}
 need(width<=32768,"FIT_BOUNDED_WIDTH");
 // Fixed dictionary, distinct missing bucket; no IDs, cohort or flags as
 // features. Training uses train only. Validation never changes weights.
 const encode=x=>data.features.map((f,i)=>offsets[i]+(x.featureBuckets[f.name]===null?f.bucketCount:x.featureBuckets[f.name]));
 const sorted=rows=>rows.slice().sort((a,b)=>a.groupId.localeCompare(b.groupId)).map(x=>({indices:encode(x),target:x.target}));
 const train=sorted(data.train),validation=sorted(data.validation);
 const prior=(design.train.positive+0.5)/(design.train.rows+1);
 let bias=Math.log(prior/(1-prior));const w=new Float64Array(width),lr=0.15,l2=0.01,iterations=80;
 const score=x=>1/(1+Math.exp(-Math.max(-35,Math.min(35,x.indices.reduce((v,i)=>v+w[i],bias)))));
 for(let k=0;k<iterations;k++){
  const g=new Float64Array(width);let b=0;
  for(const x of train){const e=score(x)-x.target;b+=e;for(const i of x.indices)g[i]+=e}
  bias-=lr*b/train.length;
  for(let i=0;i<width;i++)w[i]-=lr*(g[i]/train.length+l2*w[i]);
 }
 const metric=(rows,predict)=>{
  let logLoss=0,brier=0,positive=0;
  const bins=Array.from({length:10},()=>({count:0,sum:0,positive:0}));
  const scores=rows.map(x=>{
   const p=Math.max(1e-12,Math.min(1-1e-12,predict(x)));
   logLoss-=x.target*Math.log(p)+(1-x.target)*Math.log(1-p);brier+=(p-x.target)**2;positive+=x.target;
   const bin=bins[Math.min(9,Math.floor(p*10))];bin.count++;bin.sum+=p;bin.positive+=x.target;
   return {p,target:x.target};
  }).sort((a,b)=>a.p-b.p);
  // Mann-Whitney statistic with average ranks for ties. A one-class split
  // has no ROC AUC; do not report 0.5 or a successful discrimination test.
  let rankSum=0;
  for(let i=0;i<scores.length;){
   let j=i+1;while(j<scores.length&&scores[j].p===scores[i].p)j++;
   const meanRank=(i+1+j)/2;for(let k=i;k<j;k++)rankSum+=scores[k].target*meanRank;i=j;
  }
  const negative=rows.length-positive;
  const rocAuc=positive&&negative?(rankSum-positive*(positive+1)/2)/(positive*negative):null;
  const ece=bins.reduce((n,b)=>n+Math.abs(b.positive-b.sum),0)/rows.length;
  return Object.freeze({rows:rows.length,positive,negative,logLoss:logLoss/rows.length,brier:brier/rows.length,rocAuc,ece10:ece});
 };
 const report={status:"P7_CONDITIONAL_BASELINE_CORE_EXECUTED_NOT_RELEASE",targetName:data.targetName,primaryHorizon:data.primaryHorizon,design,iterations,train:metric(train,score),validation:metric(validation,score),validationPrevalenceBaseline:metric(validation,()=>prior),testEvaluated:false,adequacyVerified:false,trainingAuthorized:false,modelReleaseAuthorized:false,providerCalls:0,databaseWrites:0};
 Object.defineProperty(report,"privateModel",{value:Object.freeze({bias,weights:Object.freeze(Array.from(w)),features:Object.freeze(data.features.map(f=>Object.freeze({...f})))}),enumerable:false});
 return Object.freeze(report);
}
