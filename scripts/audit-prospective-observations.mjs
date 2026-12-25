#!/usr/bin/env node
// Read-only local auditor, no network, provider, model, DB or journal mutation.
import {readPrivateProspectiveJournal} from './read-private-prospective-journal.mjs';
import {decodeAuditUtf8} from './read-bounded-audit-file.mjs';
import {auditProspectiveObservations} from '../server/ml/prospective-audit.mjs';
const path='pilot-private/prospective-observations.jsonl';
if(process.argv.length!==2)throw Error('Usage: npm run shadow:audit (default private research journal only)');
const asOf=Date.now();
const raw=readPrivateProspectiveJournal(path);
if(!raw.length){console.log(JSON.stringify(auditProspectiveObservations([],{asOf}),null,2));process.exit(0)}
let decoded;
try{decoded=decodeAuditUtf8(raw)}catch{console.error('PRIVATE_JOURNAL_REFUSED: invalid UTF-8');process.exit(1)}
const lines=decoded.split('\n');if(lines.at(-1)==='')lines.pop();
const records=[];
for(const [i,line] of lines.entries()){
 try{records.push(JSON.parse(line))}catch{records.push({invalidLine:i+1})}
}
const result=auditProspectiveObservations(records,{asOf});
console.log(JSON.stringify(result,null,2));
if(result.rejected)process.exitCode=1;
