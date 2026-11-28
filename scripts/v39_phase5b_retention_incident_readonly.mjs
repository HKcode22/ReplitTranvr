#!/usr/bin/env node
// Reconcile only the known, independently cleared late-private-expiry shape.
// This GET-only review preserves the failed deadline incident. It does not
// dispatch, retry, delete, write a database or authorize paid collection.
import {execFileSync} from "node:child_process";
import {selectLatePrivateExpiryPrimaryJob,verifyLatePrivateExpiryRecovery} from "./phase5b_retention_recovery_v39.mjs";
const repo="HKcode22/ReplitTranvr";
const hold=()=>{throw Error("HOLD_P5B_RETENTION_INCIDENT_REQUIRES_REVIEW");};
try{
 const [head,runId,notBeforeSeconds,...extra]=process.argv.slice(2);
 if(extra.length||!/^[a-f0-9]{40}$/.test(head??"")||!/^[1-9][0-9]{0,14}$/.test(runId??"")||
  (notBeforeSeconds!==undefined&&!/^[1-9][0-9]{9}$/.test(notBeforeSeconds)))hold();
 const get=path=>execFileSync("gh",["api","--allow-escape-sequences","repos/"+repo+path],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:30000,maxBuffer:2*1024*1024});
 const run=JSON.parse(get("/actions/runs/"+runId));
 if(run.id!==Number(runId))hold();
 if(notBeforeSeconds!==undefined&&!(Date.parse(run.created_at)>=Number(notBeforeSeconds)*1000))hold();
 const jobs=JSON.parse(get("/actions/runs/"+runId+"/jobs?filter=latest&per_page=100"));
 const primary=selectLatePrivateExpiryPrimaryJob(run,jobs,head,Date.now());
 const receipt=verifyLatePrivateExpiryRecovery(run,jobs,get("/actions/jobs/"+primary.id+"/logs"),head,Date.now());
 console.log(JSON.stringify({status:"LATE_PRIVATE_EXPIRY_CLEANUP_RECONCILED_INCIDENT_PRESERVED",...receipt,
  reviewedMainSha:head,providerCalls:0,databaseWrites:0,workflowDispatches:0,phase6PaidGo:false}));
}catch(error){
 const message=error?.message??"";
 console.error(/^HOLD_(?:P5B_RETENTION_INCIDENT|FULL_RETENTION_RECOVERY)_[A-Z0-9_]+$/.test(message)?message:"HOLD_P5B_RETENTION_INCIDENT_READBACK_UNAVAILABLE");
 process.exitCode=2;
}
