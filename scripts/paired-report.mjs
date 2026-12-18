import {readFileSync} from 'node:fs';
import {pairedComparison} from '../server/ml/paired-comparison.mjs';
const file=process.argv[2];if(!file)throw Error('Usage: node scripts/paired-report.mjs ANONYMOUS_CASES.json');
const d=JSON.parse(readFileSync(file,'utf8'));
if(d?.schema!=='travnr-anonymous-paired-case-v1'||!Array.isArray(d.cases))throw Error('Unexpected paired-case schema');
console.log(JSON.stringify(pairedComparison(d.cases),null,2));
