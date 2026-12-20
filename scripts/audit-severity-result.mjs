#!/usr/bin/env node
import {readFileSync,lstatSync,createReadStream} from 'node:fs';
import {dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
import {auditSeverityResearch} from '../server/ml/severity-research-audit.mjs';
if(process.argv.length!==3)throw Error('Usage: audit-severity-result.mjs REPORT_JSON');
const path=process.argv[2],st=lstatSync(path);
if(!st.isFile()||st.isSymbolicLink()||st.size>12*1024*1024)throw Error('Invalid report');
const summary=auditSeverityResearch(JSON.parse(readFileSync(path,'utf8')));
let count=0;
for(const [model,roles] of Object.entries(summary.fittedModelSha256)){
 for(const [role,expected] of Object.entries(roles)){
  const file=join(dirname(path),model+'-'+role+'.cbm'),s=lstatSync(file);
  if(!s.isFile()||s.isSymbolicLink()||s.size>30*1024*1024)throw Error('Invalid model file '+file);
  const digest=createHash('sha256');
  for await(const data of createReadStream(file))digest.update(data);
  if(digest.digest('hex')!==expected)throw Error('Saved CatBoost fingerprint mismatch '+file);
  count++;
 }
}
if(count!==8)throw Error('Expected 8 actual trained models');
console.log(JSON.stringify({...summary,independentlyVerifiedModelFiles:count},null,2));
