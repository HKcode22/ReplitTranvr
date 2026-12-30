#!/usr/bin/env node
// Explicit private JSON export only; no network, store discovery, writes or row output.
// Usage: node scripts/audit-pilot-shadow-6h.mjs /path/to/private-export.json
import {readBoundedAuditFile,parseAuditJson} from './read-bounded-audit-file.mjs';
import {auditShadow6} from '../server/live/shadow-6h-audit.mjs';
if(process.argv.length!==3)throw Error('Provide one private JSON export with scores, grades, asOf (epoch ms)');
const input=parseAuditJson(readBoundedAuditFile(process.argv[2],8*1024*1024,{privateOnly:true}));
console.log(JSON.stringify(auditShadow6(input),null,2));
