import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,writeFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {createHash} from 'node:crypto';
import {loadDemoModel} from '../server/demo/metadata.mjs';
import {MODEL_SCHEMA,DIMENSIONS} from '../server/ml/model.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
test('demo metrics are only attributed to the exact registered model and manifest bytes',()=>{
 const dir=mkdtempSync(join(tmpdir(),'travnr-demo-meta-'));
 try{
  const modelPath=join(dir,'model.json'),manifestPath=join(dir,'manifest.json'),registryPath=join(dir,'REGISTRY.json');
  const model=JSON.stringify({schema:MODEL_SCHEMA,dimensions:DIMENSIONS,weights:Array(DIMENSIONS).fill(0)});
  const manifest=JSON.stringify({schema:MODEL_SCHEMA,modelCodeSha:'a'.repeat(40),sealedTest:true,sources:[{}],audit:{parsed:620,sampledBeforeDedup:600},partitionCounts:{train:{rows:400},validation:{rows:100},test:{rows:100}},boundaries:{trainEnd:'2025-12-31',validationStart:'2026-01-01',validationEnd:'2026-06-30',testStart:'2026-07-01'},metrics:{validation:{rows:100,prevalence:.2,rocAuc:.5,averagePrecision:.2,brier:.16},naiveBaseline:{brier:.16}}});
  writeFileSync(modelPath,model);writeFileSync(manifestPath,manifest);
  writeFileSync(registryPath,JSON.stringify({releases:[{modelSha256:sha(model),manifestSha256:sha(manifest),modelCodeSha:'a'.repeat(40),githubRunId:123}]}));
  const {info}=loadDemoModel(modelPath,registryPath);assert.equal(info.verified,true);assert.equal(info.rawRows,620);assert.equal(info.customerReady,false);assert.equal(info.runId,123);
  writeFileSync(manifestPath,manifest+' ');
  const altered=loadDemoModel(modelPath,registryPath).info;
  assert.equal(altered.verified,false);assert.equal(altered.status,'MANIFEST_HASH_MISMATCH');assert.equal(altered.validation,undefined);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
