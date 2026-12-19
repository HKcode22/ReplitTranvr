#!/usr/bin/env node
// Fast research-only admission from archived GitHub artifacts: no new BTS
// downloads, model fit, model serving, filesystem deletion or paid calls.
import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {auditFrozenResearch,FROZEN_HEADS} from '../server/ml/frozen-admission.mjs';
const [bundle,transferPath]=process.argv.slice(2);
if(!bundle||!transferPath||process.argv.length!==4)
 throw Error('Usage: node scripts/audit-frozen-research.mjs TRAINED_ARTIFACT_ROOT TRANSFER_REPORT_JSON');
function readJson(path,maxBytes=1024*1024){
 const s=statSync(path);
 if(!s.isFile()||s.isSymbolicLink()||s.size>maxBytes)
  throw Error('Research report unavailable, unreadable or too large');
 return JSON.parse(readFileSync(path,'utf8'));
}
const models={};
for(const head of FROZEN_HEADS){
 const path=join(bundle,'catboost-cohort','models',head+'.cbm');
 const st=statSync(path);
 if(!st.isFile()||st.isSymbolicLink()||st.size<=0||st.size>24*1024*1024)
  throw Error('Unbounded/invalid archived model: '+head);
 models[head]=createHash('sha256').update(readFileSync(path)).digest('hex');
}
const result=auditFrozenResearch(
 readJson(join(bundle,'catboost-cohort','catboost-report.json')),
 readJson(join(bundle,'js-reference','family-report.json')),
 readJson(transferPath),{sha256ByHead:models});
console.log(JSON.stringify(result,null,2));
