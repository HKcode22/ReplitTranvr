#!/usr/bin/env node
// No network, credentials, data mutations or model invocation.
import { auditOriginalReceipts } from '../server/live/source-receipt-audit.mjs';
try{
 if(process.argv.length!==2||!['fs',''].includes(process.env.LIVE_STORE||''))throw Error('Unsupported audit arguments or storage');
 const a=auditOriginalReceipts(process.env.LIVE_DATA_DIR||'pilot-private/live');
 console.log(JSON.stringify(a,null,2));
 if(!a.inventoryComplete||a.invalid||a.incomplete)process.exitCode=2;
}catch{
 console.error('PROVIDER_ORIGINAL_AUDIT_REFUSED: inspect local storage permissions, path and supported filesystem mode.');
 process.exitCode=2;
}
