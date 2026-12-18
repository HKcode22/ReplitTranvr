// Only whitelisted aggregate evidence is served. No raw CSV or source rows.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname,join } from 'node:path';
import { MODEL_SCHEMA,DIMENSIONS } from '../ml/model.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
export function loadDemoModel(modelPath,registryPath){
 const bytes=readFileSync(modelPath);
 const model=JSON.parse(bytes);
 if(model.schema!==MODEL_SCHEMA||model.dimensions!==DIMENSIONS||
    !Array.isArray(model.weights)||model.weights.length!==DIMENSIONS||
    model.weights.some(v=>!Number.isFinite(v)))throw Error('Invalid model artifact');
 const sha=digest(bytes);
 const info={status:'UNREGISTERED_RESEARCH_WEIGHTS',algorithm:'Feature-hashed logistic regression (CPU)',
  dimensions:DIMENSIONS,weightsSha256:sha,target:'Cancellation OR reported gate departure at least 15 minutes late',
  scope:'Retrospective US domestic scheduled-flight features; no live status or forecast',
  verified:false,liveStatus:false,customerReady:false};
 const registry=JSON.parse(readFileSync(registryPath,'utf8'));
 const release=registry.releases.find(x=>x.modelSha256===sha);
 if(!release)return {model,info};
 try{
  const b=readFileSync(join(dirname(modelPath),'manifest.json'));
  if(digest(b)!==release.manifestSha256)return {model,info:{...info,status:'MANIFEST_HASH_MISMATCH'}};
  const m=JSON.parse(b);
  if(m.modelCodeSha!==release.modelCodeSha||m.schema!==MODEL_SCHEMA||m.sealedTest!==true)
    return {model,info:{...info,status:'MANIFEST_CONTRACT_MISMATCH'}};
  const v=m.metrics.validation;
  return {model,info:{...info,status:'VERIFIED_RESEARCH_ARTIFACT',verified:true,runId:release.githubRunId,
   codeSha:release.modelCodeSha,artifactExpiresAt:release.artifactExpiresAt||null,
   sourceMonths:m.sources.length,rawRows:m.audit.parsed,sampledRows:m.audit.sampledBeforeDedup,
   counts:{train:m.partitionCounts.train.rows,validation:m.partitionCounts.validation.rows,test:m.partitionCounts.test.rows},
   boundaries:{trainStart:m.boundaries.trainStart||null,trainEnd:m.boundaries.trainEnd,validationStart:m.boundaries.validationStart,validationEnd:m.boundaries.validationEnd,testStart:m.boundaries.testStart,testEnd:m.boundaries.testEnd||null},
   validation:{rows:v.rows,prevalence:v.prevalence,auc:v.rocAuc,ap:v.averagePrecision,brier:v.brier,baselineBrier:m.metrics.naiveBaseline.brier,ece:m.scientificAudit?.calibration?.expectedCalibrationError??null},
   thresholds:(m.scientificAudit?.thresholdTradeoffs||[]).map(({threshold,tp,fp,tn,fn,precision,recall,alertFraction})=>({threshold,tp,fp,tn,fn,precision,recall,alertFraction})),
   testSealed:true}};
 }catch{return {model,info:{...info,status:'VERIFIED_WEIGHTS_MANIFEST_UNAVAILABLE'}};}
}
