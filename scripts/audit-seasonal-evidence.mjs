#!/usr/bin/env node
import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {auditSeasonalEvidence,SIX_HEADS} from '../server/ml/seasonal-evidence.mjs';
const [originalDir,seasonalDir,transferJson]=process.argv.slice(2);
if(!originalDir||!seasonalDir||!transferJson||process.argv.length!==5)
 throw Error('Usage: node scripts/audit-seasonal-evidence.mjs ORIGINAL_ARCHIVE SEASONAL_ARCHIVE TRANSFER_JSON');
const read=p=>{
 const st=statSync(p);
 if(!st.isFile()||st.isSymbolicLink()||st.size>1024*1024)
  throw Error('Invalid original research metric report');
 return JSON.parse(readFileSync(p,'utf8'));
};
const fingerprints={original:{},seasonal:{}};
for(const name of SIX_HEADS)for(const variant of ['original','seasonal']){
 const file=variant==='original'?join(originalDir,'catboost-cohort','models',name+'.cbm'):
  join(seasonalDir,'seasonal','models',name+'.cbm');
 const st=statSync(file);
 if(!st.isFile()||st.isSymbolicLink()||st.size<=0||st.size>40*1024*1024)
  throw Error('Invalid or unbounded CBM: '+variant+' '+name);
 fingerprints[variant][name]=createHash('sha256').update(readFileSync(file)).digest('hex');
}
const answer=auditSeasonalEvidence(
 read(join(originalDir,'catboost-cohort','catboost-report.json')),
 read(join(seasonalDir,'seasonal','seasonal-catboost-comparison.json')),
 read(transferJson),fingerprints);
console.log(JSON.stringify(answer,null,2));
