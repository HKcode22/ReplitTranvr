#!/usr/bin/env node
// One explicitly identified retained receipt. Read-only, no network, provider or database.
import {auditSingleFlightOriginal} from '../server/live/single-flight-original-audit.mjs';
try{
 const [receiptId,...args]=process.argv.slice(2);
 if(!['fs',''].includes(process.env.LIVE_STORE||''))throw Error('Local filesystem required');
 const r=auditSingleFlightOriginal(process.env.LIVE_DATA_DIR||'pilot-private/live',receiptId,args);
 console.log(JSON.stringify(r,null,2));
 if(r.matchingRows!==1||r.status!=='RETAINED_FUTURE_SCHEDULE_CANDIDATE_ONLY')process.exitCode=2;
}catch{
 console.error('SINGLE_FLIGHT_ORIGINAL_READBACK_HOLD: inspect local receipt ID, integrity, exact original request and route; no request was made.');
 process.exitCode=2;
}
