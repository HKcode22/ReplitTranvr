#!/usr/bin/env node
// Local-only read-only paired horizon evaluation. No external providers/DB.
import {readFileSync,lstatSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {auditTwoHourComparison} from '../server/ml/t2-comparison-audit.mjs';
function main(){
 const args=process.argv.slice(2);
 if(args.length!==1)throw Error('Usage: npm run shadow:compare:t2 -- PRIVATE_ANONYMOUS_SCORED_RESEARCH.json');
 const path=args[0],st=lstatSync(path);
 if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>1024*1024||
  (st.mode&0o077)!==0)throw Error('T2_AUDIT_REFUSED: private regular bounded file required');
 const result=auditTwoHourComparison(JSON.parse(readFileSync(path,'utf8')));
 // Never echo original per-flight hashed identity, scores or receipts.
 console.log(JSON.stringify(result,null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 try{main()}catch(e){console.error('T2_AUDIT_REFUSED:',e.message);process.exitCode=1}
