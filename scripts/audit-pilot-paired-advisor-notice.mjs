#!/usr/bin/env node
// Private, bounded, aggregate-only research readback; never prints inputs.
import {readBoundedAuditFile,parseAuditJson} from './read-bounded-audit-file.mjs';
import {auditPairedAdvisorNotice} from '../server/ml/paired-advisor-notice.mjs';
try{
 if(process.argv.length!==3)throw Error('one private input required');
 const result=auditPairedAdvisorNotice(parseAuditJson(readBoundedAuditFile(process.argv[2],8*1024*1024,{privateOnly:true})));
 console.log(JSON.stringify(result,null,2));
}catch{console.error('PILOT_NOTICE_AUDIT_REFUSED: inspect private input locally.');process.exitCode=1;}
