#!/usr/bin/env node
// Read-only independent analysis of downloaded prior GitHub training artifacts.
import {readFileSync,lstatSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
import {auditWeatherResearchReport} from '../server/ml/research-result-audit.mjs';
if(process.argv.length!==3)throw Error('Usage: node scripts/audit-weather-result.mjs PATH_TO_PRIOR_REPORT_JSON');
const path=process.argv[2],st=lstatSync(path);
if(!st.isFile()||st.isSymbolicLink()||st.size>15*1024*1024)throw Error('Refusing unbounded or non-regular input');
const report=JSON.parse(readFileSync(path,'utf8'));
if(report.cohort?.codeSha!=='a41087c4deac0e6bce08145e384c39949634fefa')
 throw Error('Expected exact prior seasonal research HEAD, not new/unreviewed report');
for(const [name,item] of Object.entries(report.comparison||{})){
 if(name==='constant')continue;
 const file=join(dirname(path),name+'.cbm'),fs=lstatSync(file);
 if(!fs.isFile()||fs.isSymbolicLink()||fs.size>24*1024*1024)
  throw Error('Model artifact missing or unbounded: '+name);
 const sha=createHash('sha256').update(readFileSync(file)).digest('hex');
 if(sha!==item.modelSha256)throw Error('Model artifact SHA mismatch: '+name);
}
const out=auditWeatherResearchReport(report);
console.log(JSON.stringify(out,null,2));
