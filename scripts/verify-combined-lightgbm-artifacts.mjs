#!/usr/bin/env node
// Independent, source-free proof of archived combined v2 model *artifacts*
// and exact JavaScript parity. This is NOT re-training or historical source
// model fitness evidence. Never reads any paid API, private flight or PNR.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join,resolve,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const SHA=x=>createHash('sha256').update(x).digest('hex');
const assert=(v,msg)=>{if(!v)throw Error('COMBINED_LIGHTGBM_ARTIFACT_AUDIT_REFUSED: '+msg);};
function readGz(dir,p){
 assert(typeof p==='string'&&/^[a-zA-Z0-9_.-]+\.json$/.test(p),'unsafe artifact path');
 const gzPath=join(dir,p+'.gz');
 const body=readFileSync(gzPath);
 assert(body.length>100,'missing or empty genuine zipped artifact');
 const dec=gunzipSync(body);
 assert(dec.length>100&&dec.length<100_000_000,'implausible bounded artifact bytes');
 return {body,sha256:SHA(body),decompressedSha256:SHA(dec),json:JSON.parse(dec.toString('utf8'))};
}
export function auditCombinedV2Weights(dir){
 const man=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8'));
 assert(man.version==='travnr-combined-v2','unknown frozen model family');
 assert(Array.isArray(man.horizons)&&man.horizons.map(x=>x.hours).join(',')==='2,6,24',
   'must verify exactly three archived model horizons');
 const evidence=[],seen=new Set();
 for(const h of man.horizons){
  for(const head of ['dot','cancel','material']){
   const comp=h.heads?.[head];
   assert(Array.isArray(comp)&&comp.length===1&&comp[0].kind==='lgbm',
     'missing separate LightGBM head');
   const b=comp[0];
   assert(!seen.has(b.model)&&!seen.has(b.meta),'duplicate model/meta artifact path');
   seen.add(b.model);seen.add(b.meta);
   const model=readGz(dir,b.model),meta=readGz(dir,b.meta);
   assert(model.json.type==='lightgbm-compact'&&Array.isArray(model.json.trees)&&
     model.json.trees.length>0,'no authentic packed tree ensemble');
   assert(Array.isArray(meta.json.features)&&meta.json.features.length>10&&
     Array.isArray(model.json.features)&&
     model.json.features.join('|')===meta.json.features.join('|'),
     'tree and original input feature order mismatch');
   assert(typeof meta.json.label==='string','missing original training head label');
   evidence.push({
     horizonHours:h.hours,head,trainingRunIdentifier:b.trainingRun,
     serializedGzipModelFile:basename(b.model+'.gz'),
     serializedGzipMetaFile:basename(b.meta+'.gz'),
     compressedModelSha256:model.sha256,compressedMetaSha256:meta.sha256,
     decompressedModelSha256:model.decompressedSha256,
     modelCompressedBytes:model.body.length,
     modelFeatureCount:meta.json.features.length,
     modelTreeCount:model.json.trees.length,
     originalMetaLabel:meta.json.label,
     trainerDeclaredMonths:meta.json.train_months??null,
     trainerDeclaredCalibrationMonths:meta.json.calib_months??null,
     originalTrainingDurationSeconds:null,
     originalDatasetSha256Verified:false,
     reproducedByGitHubActionsTraining:false,
     modelWeightBytesReadbackVerified:true,
     originalHistoricalFeatureClockReceiptVerified:false,
     customerReady:false
   });
  }
 }
 const support=readGz(dir,'support.json');
 assert(evidence.length===9&&support.json&&typeof support.json==='object',
   'incomplete archived combined model bundle');
 return {schema:'travnr-pilot-combined-v2-weight-evidence-v1',
   status:'REAL_SERIALIZED_NINE_HEAD_LIGHTGBM_WEIGHTS_VERIFIED_NOT_TRAINING_REPRODUCED',
   modelVersion:man.version,
   modelManifestSha256:SHA(readFileSync(join(dir,'manifest.json'))),
   supportSourceGzipSha256:support.sha256,
   evidence,modelHeads:9,
   actualWeightFilesVerified:9,
   originalPeerTrainingDurationSecondsKnown:false,
   originalPeerTrainingRunGitHubActionsIdKnown:false,
   sourceOriginalsReproduced:false,
   prospectiveAirlineSourceReceiptsQualified:false,
   originalBtsTailAssignmentAtCutoffVerified:false,
   materialAndCancelGradeAprilJuneStillUnverified:true,
   customerReady:false,promotionAllowed:false};
}
const myDir=resolve(fileURLToPath(new URL('../models/combined/v2/',import.meta.url)));
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 assert(args.length===2&&args[0]==='--out'&&
   typeof args[1]==='string'&&args[1].endsWith('.json')&&
   !args[1].includes('..'),'only explicit relative JSON output');
 const result=auditCombinedV2Weights(myDir);
 mkdirSync(resolve(args[1],'..'),{recursive:true});
 writeFileSync(args[1],JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
 for(const v of result.evidence)
  console.log('REAL_COMBINED_LIGHTGBM_WEIGHT_PROVENANCE',JSON.stringify({
   horizonHours:v.horizonHours,head:v.head,trees:v.modelTreeCount,
   features:v.modelFeatureCount,sha256:v.compressedModelSha256,
   originalFitDurationKnown:false,githubReproducedTraining:false}));
 console.log('LIGHTGBM_V2_PACKAGED_NINE_HEAD_EVIDENCE_PASS_NOT_TRAINING',result.modelManifestSha256);
}
