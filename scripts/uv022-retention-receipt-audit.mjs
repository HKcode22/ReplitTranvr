/** Observe REAL existing GitHub retention receipts without reproducing SQL or
 * treating a failed workflow as a failed COMMIT. GitHub read-only only.
 * This is historical receipt evidence, NOT current expiry SLA or paid GO. */
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const REPO="HKcode22/ReplitTranvr";
const WORKFLOW="phase5-primary-fids-expiry-no-provider.yml";
const MAIN="7c17d960b1188ae5ef48dc0cb3021007d9402016";
const safeInt=x=>Number.isSafeInteger(x)&&x>=0?x:null;
const safeUtc=x=>typeof x==="string"&&/^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d/.test(x)?x:null;
const own=x=>x&&typeof x==="object"&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const deny=()=>{throw Error("UV022_RETENTION_GITHUB_READONLY_UNAVAILABLE")};
function onlyReceipt(line){
 const i=line.indexOf("{");if(i<0||line.length-i>32768)return null;
 try{
  const x=JSON.parse(line.slice(i).trim());
  return own(x)&&["PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED","PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED","P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK"].includes(x.status)?x:null;
 }catch{return null}
}
export function summarizeRetentionReceipts({runId,workflowConclusion,mainSha=MAIN,primaryLog,phase7Log=""}){
 if(!Number.isSafeInteger(runId)||runId<1||!["success","failure","cancelled","skipped","timed_out",null].includes(workflowConclusion)||
    mainSha!==MAIN||typeof primaryLog!=="string"||primaryLog.length>2097152||
    typeof phase7Log!=="string"||phase7Log.length>2097152)deny();
 const extract=(s,status)=>s.split(/\r?\n/).map(onlyReceipt).filter(x=>x?.status===status).at(-1);
 const p=extract(primaryLog,"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED");
 const v=extract(primaryLog,"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED");
 const q=extract(phase7Log,"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK");
 const primaryValid=!!p&&(p.before?.eligibleOriginals===0||(Array.isArray(p.receipts)&&p.receipts.length>0))&&p.reviewedMainSha===mainSha&&p.providerCalls===0&&
  p.backupOrPitrVerified===false&&p.phase6PaidGo===false&&own(p.before)&&own(p.after)&&
  safeInt(p.before.liveOriginals)!==null&&safeInt(p.before.eligibleOriginals)!==null&&
  safeInt(p.after.liveOriginals)!==null&&safeInt(p.after.eligibleOriginals)===0&&
  safeInt(p.after.hardDueOriginals)===0&&p.after.deletionStopUnresolved===false&&
  Array.isArray(p.receipts)&&p.receipts.length<=128&&
  p.receipts.every(r=>own(r)&&r.commitAck===true&&r.independentReadback===true&&
   safeInt(r.originalsCleared)!==null&&safeInt(r.populationCleared)!==null&&
   safeInt(r.tombstones)!==null&&r.remainingEligibleAtCutoff===0&&r.remainingHardDueAtCutoff===0);
 // A zero-due independent readback cannot prove an unacknowledged
 // deletion when eligible originals existed at the initial reading.
 const primaryReceiptComplete=!!p&&own(p.before)&&safeInt(p.before.eligibleOriginals)!==null&&
  (p.before.eligibleOriginals===0||(Array.isArray(p.receipts)&&p.receipts.length>0));
 const primaryCleared=primaryValid&&primaryReceiptComplete?
  p.receipts.reduce((a,r)=>a+r.originalsCleared,0):null;
 // An independent aggregate readback of zero due is not itself evidence
 // that *every* earlier due packet was committed by this job. Reconcile
 // each acknowledged deletion batch against the preceding remaining count.
 // Refuse a truncated or contradictory chain instead of claiming verified
 // physical packet deletion. Zero initial dues needs no mutation receipt.
 const privateBatchChain=(()=>{
  if(!v||!own(v.before)||!Array.isArray(v.receipts)||v.receipts.length>128)return false;
  let remaining=safeInt(v.before.duePackets);
  if(remaining===null)return false;
  for(const r of v.receipts){
   if(!own(r)||r.commitAck!==true||r.independentAggregateReceiptVerified!==true)return false;
   const n=safeInt(r.packets),idx=safeInt(r.indexRevisions),rest=safeInt(r.remainingDuePackets);
   if(n===null||idx===null||rest===null||n>remaining||
      (n===0&&idx===0)||rest!==remaining-n)return false;
   remaining=rest;
  }
  return remaining===0;
 })();
 const privateValid=!!v&&privateBatchChain&&v.reviewedMainSha===mainSha&&v.providerCalls===0&&v.phase6PaidGo===false&&
  v.backupOrPitrVerified===false&&own(v.before)&&own(v.after)&&
  safeInt(v.before.duePackets)!==null&&safeInt(v.after.duePackets)===0&&
  safeInt(v.after.dueIndexes)===0&&safeInt(v.after.expiredHeads)===0&&
  v.after.deletionStopUnresolved===false&&Array.isArray(v.receipts)&&v.receipts.length<=128&&
  v.receipts.every(r=>own(r)&&r.commitAck===true&&r.independentAggregateReceiptVerified===true&&
   safeInt(r.packets)!==null&&safeInt(r.indexRevisions)!==null&&safeInt(r.remainingDuePackets)!==null);
 const privateCleared=privateValid?v.receipts.reduce((a,r)=>a+r.packets,0):null;
 const p7Valid=!!q&&own(q.after)&&safeInt(q.after.dueLinks)===0&&safeInt(q.after.dueBundles)===0&&
  safeInt(q.after.dueFragments)===0&&q.writerActorVerified===true&&q.providerCalls===0;
 return Object.freeze({
  status:primaryValid||privateValid||p7Valid?"UV022_REAL_RETENTION_READBACK_OBSERVED_NOT_SLA_GO":"UV022_RETENTION_READBACK_UNVERIFIED_NO_GO",
  runId,workflowConclusion,reviewedMainSha:mainSha,
  primary:Object.freeze({verifiedReadback:primaryValid,liveOriginals:primaryValid?p.after.liveOriginals:null,
   eligibleOriginalsAtReadback:primaryValid?0:null,hardDueOriginalsAtReadback:primaryValid?0:null,
   originalsClearedInRun:primaryCleared,
   historicalDeadlineHold:primaryValid?p.deadlineEvidenceHold===true:null,
   readbackAtUtc:primaryValid?safeUtc(p.after.observedAtUtc):null}),
  private:Object.freeze({verifiedReadback:privateValid,
   duePacketsAtInitialReadback:privateValid?v.before.duePackets:null,
   packetsClearedInRun:privateCleared,duePacketsAtFinalReadback:privateValid?0:null,
   expiredAtStart:privateValid&&v.before.duePackets>0,
   readbackAtUtc:privateValid?safeUtc(v.after.observedAtUtc):null}),
  research:Object.freeze({verifiedReadback:p7Valid,dueLinksAtReadback:p7Valid?0:null,
   dueBundlesAtReadback:p7Valid?0:null,dueFragmentsAtReadback:p7Valid?0:null}),
  historicalDeletionDeadlineComplianceProven:false,
  futureRetentionCadenceProven:false,backupOrPitrVerified:false,
  productionCommissioned:false,paidGo:false,providerCalls:0,workflowDispatches:0,sqlStatements:0
 });
}
const api=route=>{try{
 const s=execFileSync("gh",["api",route],{encoding:"utf8",timeout:20000,maxBuffer:2097152,stdio:["ignore","pipe","ignore"]});
 return JSON.parse(s);
}catch{deny()}};
const log=(run,job)=>{try{
 return execFileSync("gh",["run","view",String(run),"-R",REPO,"--job",String(job),"--log"],{
  encoding:"utf8",timeout:45000,maxBuffer:2097152,stdio:["ignore","pipe","ignore"]});
}catch{return ""}};
export function latestRetentionRunMetadata(runs,jobs){
 if(!own(runs)||!Array.isArray(runs.workflow_runs)||runs.workflow_runs.length>20||!own(jobs)||
   !Array.isArray(jobs.jobs)||jobs.jobs.length>50)deny();
 // A newer active child means the last completed readback is historical.
 // Do not silently select an older green/red run as today's current census.
 const run=[...runs.workflow_runs].filter(x=>Number.isSafeInteger(x?.id)&&x.head_sha===MAIN)
  .sort((a,b)=>b.id-a.id)[0];
 if(!run||run.status!=="completed"||
   !["success","failure","cancelled","skipped","timed_out"].includes(run.conclusion)||
   jobs.runId!==run.id)deny();
 const pick=name=>jobs.jobs.find(x=>x.name===name&&x.status==="completed"&&Number.isSafeInteger(x.id))?.id??null;
 return {runId:run.id,conclusion:run.conclusion,primaryJobId:pick("primary-fids-expiry"),phase7JobId:pick("phase7-expiry")};
}
function main(){
 if(process.argv.length!==3||process.argv[2]!=="--latest")deny();
 const ref=api("repos/"+REPO+"/git/ref/heads/main");
 if(ref?.object?.sha!==MAIN)deny();
 const runs=api("repos/"+REPO+"/actions/workflows/"+WORKFLOW+"/runs?branch=main&per_page=10");
 const latest=[...(runs.workflow_runs??[])].filter(x=>x.head_sha===MAIN&&Number.isSafeInteger(x?.id))
  .sort((a,b)=>b.id-a.id)[0];
 if(!latest||latest.status!=="completed")deny();
 const jobs=api("repos/"+REPO+"/actions/runs/"+latest.id+"/jobs?per_page=50");
 const m=latestRetentionRunMetadata(runs,{...jobs,runId:latest.id});
 console.log(JSON.stringify(summarizeRetentionReceipts({runId:m.runId,workflowConclusion:m.conclusion,
  primaryLog:m.primaryJobId?log(m.runId,m.primaryJobId):"",
  phase7Log:m.phase7JobId?log(m.runId,m.phase7JobId):""})));
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 try{main()}catch{console.error("UV022_RETENTION_GITHUB_READONLY_UNAVAILABLE_NO_MUTATION");process.exitCode=2}
}
