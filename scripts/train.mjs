#!/usr/bin/env node
// Offline historical US domestic flight-delay model; no API, DB or paid provider.
import { writeFileSync,mkdirSync } from 'node:fs';
import { resolve,join } from 'node:path';
import { MODEL_SCHEMA,DIMENSIONS,loadPublicCsv,datePartitions,fit,evaluate } from '../server/ml/model.mjs';
import { validationAudit } from '../server/ml/audit.mjs';

function usage(){throw new Error('Usage: node scripts/train.mjs --out DIR [--sample 0.2] [--max-rows 150000] [--train-through YYYY-MM-DD --validation-through YYYY-MM-DD] [--unseal-test] FILE.csv [FILE2.csv ...]');}
const args=process.argv.slice(2);let out=null,sample=.2,maxRows=150000,unseal=false;let trainThrough=null,validationThrough=null;const csv=[];
for(let i=0;i<args.length;i++){
 const a=args[i];
 if(a==='--out')out=args[++i];
 else if(a==='--sample')sample=Number(args[++i]);
 else if(a==='--max-rows')maxRows=Number(args[++i]);
 else if(a==='--unseal-test')unseal=true;
 else if(a==='--train-through')trainThrough=args[++i];
 else if(a==='--validation-through')validationThrough=args[++i];
 else if(a.startsWith('-'))usage();else csv.push(a);
}
if(!out||csv.length===0||!Number.isSafeInteger(maxRows)||maxRows<100)usage();
const {rows,audit,sources}=await loadPublicCsv(csv,{sampleFraction:sample,maxRows});
const {assignment,boundaries}=datePartitions(rows,{trainThrough,validationThrough});
const partitions={train:[],validation:[],test:[]};
for(const row of rows)partitions[assignment.get(row.flightDate)].push(row);
if(partitions.validation.length<2||partitions.train.length<20)throw new Error('Insufficient sampled rows: use more input months or higher --sample');
// Training-only support counts for OOD abstention; never read validation/test
// to decide feature-domain acceptance or silently classify unseen routes as low risk.
const support={carrier:{},origin:{},dest:{},route:{}};
for(const row of partitions.train){
 for(const token of row.tokens){
  const cut=token.indexOf(':');if(cut<0)continue;
  const k=token.slice(0,cut),v=token.slice(cut+1);
  if(Object.prototype.hasOwnProperty.call(support,k)){
   support[k][v]=(support[k][v]||0)+1;
  }
 }
}
const minimumSupport={carrier:50,origin:25,dest:25,route:10};
const weights=fit(partitions.train);
const train=evaluate(partitions.train,weights);
const validation=evaluate(partitions.validation,weights);
const scientific=validationAudit(partitions.validation,weights,partitions.train);
const pTrain=train.prevalence, pValidation=validation.prevalence;
const naive={
 method:'constant training-partition positive prevalence', probability:pTrain,
 brier:pValidation*(1-pTrain)**2+(1-pValidation)*pTrain**2,
 logLoss:-pValidation*Math.log(pTrain)-(1-pValidation)*Math.log(1-pTrain),
 rocAuc:0.5,averagePrecision:pValidation
};
const comparison={
 // Positive means the model is better. Negative means worse: do not suppress.
 brierImprovement:naive.brier-validation.brier,
 logLossImprovement:naive.logLoss-validation.logLoss,
 averagePrecisionLift:validation.averagePrecision-naive.averagePrecision
};
const manifest={
 schema:MODEL_SCHEMA,createdAtUtc:new Date().toISOString(),
 task:'US domestic flight cancellation OR gate-departure delay >=15 min (historical proxy)',
 timing:'BTS historical static schedule features only, NOT T-6h as-of snapshots',
 forecastNotVerified:true, customerDeploymentApproved:false, rights:'BTS public-source training; review commercial downstream reuse and customer-data terms separately',
 features:['carrier','origin','destination','route','month','day of week','scheduled local departure hour','published distance bin'],
 excludedLeakyFeatures:['DepDelay','DepDel15','Cancelled','ActualDepTime','WheelsOff','DepTime','ArrDelay','postdeparture conditions'],
 asOfLimitation:'BTS published historical scheduled fields are not archived prediction-time snapshots',
 split:boundaries.method==='FIXED_PROSPECTIVE_CUTOFFS'?'Predeclared fixed UTC flight-date cutoffs (training/validation/sealed test)':'Legacy fractional 20:5:6 chronological dates; same-day groups never split',
 boundaries,
 // Protected test labels MUST NOT be disclosed merely by manifest generation.
 partitionCounts:{
  train:{rows:partitions.train.length,positives:partitions.train.reduce((s,x)=>s+x.label,0)},
  validation:{rows:partitions.validation.length,positives:partitions.validation.reduce((s,x)=>s+x.label,0)},
  test:unseal?{rows:partitions.test.length,positives:partitions.test.reduce((s,x)=>s+x.label,0)}:{rows:partitions.test.length,positives:'SEALED'}
 },
 audit,sources,trainingSupportPolicy:minimumSupport,trainingSupportCounts:Object.fromEntries(Object.entries(support).map(([k,v])=>[k,Object.keys(v).length])),modelCodeSha:process.env.GITHUB_SHA||null, scientificAudit:scientific,metrics:{train,validation,naiveBaseline:naive,comparison},
 sealedTest:!unseal,
 ...(unseal?{test:evaluate(partitions.test,weights)}:{test:'NOT EVALUATED; reserved for declared final assessment'})
};
mkdirSync(out,{recursive:true});
writeFileSync(join(out,'model.json'),JSON.stringify({schema:MODEL_SCHEMA,dimensions:DIMENSIONS,weights,support,minimumSupport},null,0));
writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({out:resolve(out),audit,counts:manifest.partitionCounts,validation,naiveBaseline:naive,comparison,calibration:scientific.calibration,dayBlockBrier:scientific.dayBlockBrier, sealedTest:!unseal},null,2));
