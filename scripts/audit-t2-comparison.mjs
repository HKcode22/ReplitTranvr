#!/usr/bin/env node
// Local-only read-only paired horizon evaluation. No external providers/DB.
import {readBoundedAuditFile,parseAuditJson} from './read-bounded-audit-file.mjs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {auditTwoHourComparison} from '../server/ml/t2-comparison-audit.mjs';
function main(){
 const args=process.argv.slice(2);
 if(args.length!==1)throw Error('Usage: npm run shadow:compare:t2 -- PRIVATE_ANONYMOUS_SCORED_RESEARCH.json');
 const result=auditTwoHourComparison(parseAuditJson(readBoundedAuditFile(args[0],1024*1024,{privateOnly:true})));
 // Never echo original per-flight hashed identity, scores or receipts.
 console.log(JSON.stringify(result,null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 try{main()}catch{console.error('T2_AUDIT_REFUSED: inspect private bounded JSON and original paired chronology locally.');process.exitCode=1}
