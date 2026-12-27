#!/usr/bin/env node
// Owner-authorized, schedule-only acquisition; never enable flags from this script.
import { openStore, storeLedger } from '../server/live/store.mjs';
import { acquirePilotFeedLease } from '../server/live/lease.mjs';
import { createAeroDataBox } from '../server/live/aerodatabox.mjs';
import { createOriginalReceiptWriter } from '../server/live/source-receipt.mjs';
import { legFromAdb } from '../server/live/normalize.mjs';
import { parseSingleFlightCapture,singleFlightDailyCap,captureSingleFlight } from '../server/live/single-flight-capture.mjs';
let release;
try{
 const spec=parseSingleFlightCapture(process.argv.slice(2));
 if(process.env.PILOT_LIVE_PAID_AUTHORIZED!=='YES'||process.env.PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED!=='YES'){
  console.error('PAID_OR_RETENTION_NOT_AUTHORIZED: no provider request performed');
  process.exitCode=2;
 }else{
  if(!process.env.AERODATABOX_API_KEY||!['fs',''].includes(process.env.LIVE_STORE||''))throw Error('Local filesystem and configured key required');
  const cap=singleFlightDailyCap(process.env);
  const store=await openStore();
  if(store.kind!=='fs')throw Error('Local filesystem required');
  release=acquirePilotFeedLease(store.root);
  const adb=createAeroDataBox({env:{...process.env,AERODATABOX_DAILY_UNIT_CAP:cap},ledger:storeLedger(store),originalReceipt:createOriginalReceiptWriter(store.root)});
  const result=await captureSingleFlight({adb,spec,normalize:legFromAdb});
  console.log(JSON.stringify(result,null,2));
 }
}catch{
 console.error('SINGLE_FLIGHT_CAPTURE_REFUSED_OR_FAILED: inspect local cap, lease, permissions, arguments and original receipt audit; do not automatically retry.');
 process.exitCode=2;
}finally{if(release)release()}
