#!/usr/bin/env node
import {readFileSync,lstatSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {auditCancellationResearch} from '../server/ml/cancellation-research-audit.mjs';
if(process.argv.length!==3)throw Error('Usage: node scripts/audit-cancellation-result.mjs REPORT_JSON');
const path=process.argv[2],s=lstatSync(path);
if(!s.isFile()||s.isSymbolicLink()||s.size>20*1024*1024)throw Error('Invalid report file');
const report=JSON.parse(readFileSync(path,'utf8'));
if(report.cohort?.codeSha!=='edd0dae0afb9891b518ed15f4824372cd066c1e9')
 throw Error('Not the reviewed, exact-head seven-model source');
const names=Object.entries(report.comparison||{}).filter(([k])=>k!=='constant')
 .map(([name,data])=>[name+'.cbm',data.modelSha256]);
for(const [name,data] of Object.entries(report.cancellationStudy?.variants||{}))
 names.push(['cancellation-'+name+'.cbm',data.modelSha256]);
if(names.length!==7)throw Error('Require all seven actual source CBM files');
for(const [name,expected] of names){
 const f=join(dirname(path),name),st=lstatSync(f);
 if(!st.isFile()||st.isSymbolicLink()||st.size>24*1024*1024)throw Error('Unbounded model file '+name);
 const actual=createHash('sha256').update(readFileSync(f)).digest('hex');
 if(actual!==expected)throw Error('Fitted model SHA mismatch '+name);
}
console.log(JSON.stringify(auditCancellationResearch(report),null,2));
