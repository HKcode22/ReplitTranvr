#!/usr/bin/env node
// Offline only: aggregate metrics from a locally protected, labeled validation JSONL.
// Never emit flight rows, names, itineraries or private source data.
import {readFileSync} from 'node:fs';
import {auditAdvisorThresholds} from '../server/ml/advisor-threshold-audit.mjs';
const path=process.argv[2];
const cohort=process.argv[3]??'validation';
if(!path||process.argv.length>4)throw Error('Usage: node scripts/audit-pilot-advisor-thresholds.mjs <PRIVATE-labeled-validation.jsonl> [validation|historical-test|prospective]');
const raw=readFileSync(path,'utf8');
if(raw.length>100_000_000)throw Error('Input too large for offline audit');
const rows=raw.split(/\r?\n/).filter(Boolean).map((line,i)=>{
 try{return JSON.parse(line);}catch{throw Error('Invalid JSONL at line '+(i+1));}
});
process.stdout.write(JSON.stringify(auditAdvisorThresholds(rows,{cohort}),null,2)+'\n');
