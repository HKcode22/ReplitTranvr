#!/usr/bin/env node
// Read-only local auditor, no network, provider, model, DB or journal mutation.
import {readFileSync} from 'node:fs';
import {auditProspectiveObservations} from '../server/ml/prospective-audit.mjs';
const path='pilot-private/prospective-observations.jsonl';
if(process.argv.length!==2)throw Error('Usage: npm run shadow:audit (default private research journal only)');
let raw;
try{raw=readFileSync(path)}catch(e){
 if(e.code!=='ENOENT')throw e;
 console.log(JSON.stringify(auditProspectiveObservations([]),null,2));
 process.exit(0);
}
if(raw.length>2*1024*1024)throw Error('Private shadow journal exceeds 2 MiB audit bound');
if(!raw.length){console.log(JSON.stringify(auditProspectiveObservations([]),null,2));process.exit(0)}
const lines=raw.toString('utf8').split('\n');if(lines.at(-1)==='')lines.pop();
const records=[];
for(const [i,line] of lines.entries()){
 try{records.push(JSON.parse(line))}catch{records.push({invalidLine:i+1})}
}
const result=auditProspectiveObservations(records);
console.log(JSON.stringify(result,null,2));
if(result.rejected)process.exitCode=1;
