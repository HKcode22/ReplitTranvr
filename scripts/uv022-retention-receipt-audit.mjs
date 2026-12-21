/** Observe REAL existing GitHub retention receipts without reproducing SQL or
 * treating a failed workflow as a failed COMMIT. GitHub read-only only.
 * This is historical receipt evidence, NOT current expiry SLA or paid GO. */
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const REPO="HKcode22/ReplitTranvr";
const RELAY="HKcode22/TravnrClockRelay";
const RELAY_SHA="540fddfdee5615ea0348da5a4aa893482bfbd08e";
const RETENTION_PATH=".github/workflows/phase5-primary-fids-expiry-no-provider.yml";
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
const log=(run,job,repo=REPO)=>{try{
 return execFileSync("gh",["run","view",String(run),"-R",repo,"--job",String(job),"--log"],{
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

// A relay ACK is not a DELETE receipt. Reuse the EXISTING primary SQL
// receipt parser to correlate the current merged rolling-root to its exact
// dispatched existing-main child. No additional scheduler or owner review.
const relayReceipt=logText=>{
 if(typeof logText!=="string"||logText.length>2097152)deny();
 return logText.split(/\r?\n/).map(line=>{
  const i=line.indexOf("{");if(i<0||line.length-i>32768)return null;
  try{const x=JSON.parse(line.slice(i).trim());
   return own(x)&&x.status==="INDEPENDENT_WAKE_COMPLETE_NOT_COLLECTION_PROOF"?x:null;
  }catch{return null}
 }).filter(Boolean).at(-1)??null;
};
export function summarizeRelayPrimaryRetention({relayRun,relayLog,childRun,primaryLog}){
 const r=relayReceipt(relayLog),lane=r?.lanes?.filter(x=>x?.lane==="PRIMARY_RETENTION");
 const deferred=own(relayRun)&&relayRun.head_sha===RELAY_SHA&&
  relayRun.path===".github/workflows/external-clock.yml"&&
  relayRun.status==="completed"&&relayRun.conclusion==="success"&&
  Number.isSafeInteger(relayRun.id)&&relayRun.id>0&&
  r?.relayRunId===relayRun.id&&r.targetSha===MAIN&&
  r.providerCalls===0&&r.databaseWrites===0&&
  r.paidAuthorityGranted===false&&Array.isArray(lane)&&lane.length===1&&
  lane[0].status==="RETENTION_RECENT_EXISTING_RUN_DEFERRED";
 if(deferred)return Object.freeze({status:"UV022_RELAY_RETENTION_RECENT_CHILD_DEFERRED_NOT_SQL_PROOF",
  relayRunId:relayRun.id,childRunId:null,childReadbackVerified:false,
  liveOriginals:null,eligibleOriginalsAtReadback:null,originalsClearedInRun:null,
  automaticRetentionCadenceProven:false,deadlineComplianceProven:false,
  backupOrPitrVerified:false,paidGo:false,providerCalls:0,databaseWrites:0});
 const linked=own(relayRun)&&relayRun.head_sha===RELAY_SHA&&
  relayRun.path===".github/workflows/external-clock.yml"&&
  relayRun.status==="completed"&&relayRun.conclusion==="success"&&
  Number.isSafeInteger(relayRun.id)&&relayRun.id>0&&
  own(childRun)&&childRun.path===RETENTION_PATH&&
  childRun.head_sha===MAIN&&childRun.status==="completed"&&
  ["success","failure"].includes(childRun.conclusion)&&
  Number.isSafeInteger(childRun.id)&&childRun.id>0&&
  Number.isFinite(Date.parse(relayRun.created_at))&&
  Number.isFinite(Date.parse(childRun.created_at))&&
  Date.parse(childRun.created_at)>=Date.parse(relayRun.created_at)&&
  r?.relayRunId===relayRun.id&&r.targetSha===MAIN&&
  r.providerCalls===0&&r.databaseWrites===0&&
  r.paidAuthorityGranted===false&&Array.isArray(lane)&&lane.length===1&&
  lane[0].status==="ACK_NOT_COLLECTION_PROOF"&&lane[0].runId===childRun.id;
 if(!linked)return Object.freeze({status:"UV022_RELAY_RETENTION_CHAIN_UNVERIFIED_NO_GO",
  relayRunId:null,childRunId:null,childReadbackVerified:false,
  liveOriginals:null,eligibleOriginalsAtReadback:null,originalsClearedInRun:null,
  automaticRetentionCadenceProven:false,deadlineComplianceProven:false,
  backupOrPitrVerified:false,paidGo:false,providerCalls:0,databaseWrites:0});
 const receipt=summarizeRetentionReceipts({runId:childRun.id,
  workflowConclusion:childRun.conclusion,primaryLog});
 return Object.freeze({status:receipt.primary.verifiedReadback?
  "UV022_RELAY_TO_PRIMARY_SQL_READBACK_VERIFIED_NOT_CADENCE_GO":
  "UV022_RELAY_DISPATCH_LINKED_SQL_READBACK_UNVERIFIED_NO_GO",
  relayRunId:relayRun.id,childRunId:childRun.id,
  childReadbackVerified:receipt.primary.verifiedReadback,
  liveOriginals:receipt.primary.liveOriginals,
  eligibleOriginalsAtReadback:receipt.primary.eligibleOriginalsAtReadback,
  originalsClearedInRun:receipt.primary.originalsClearedInRun,
  automaticRetentionCadenceProven:false,deadlineComplianceProven:false,
  backupOrPitrVerified:false,paidGo:false,providerCalls:0,databaseWrites:0});
}
function latestRelayPrimaryReadback(){
 const relay=api("repos/"+RELAY+"/git/ref/heads/main");
 if(relay?.object?.sha!==RELAY_SHA)deny();
 const target=api("repos/"+REPO+"/git/ref/heads/main");
 if(target?.object?.sha!==MAIN)deny();
 const runs=api("repos/"+RELAY+"/actions/workflows/external-clock.yml/runs?branch=main&per_page=20");
 if(!Array.isArray(runs?.workflow_runs))deny();
 const root=[...runs.workflow_runs].filter(x=>x?.name==="TRAVNR EXTERNAL CLOCK ROLLING_ROOT")
  .sort((a,b)=>b.id-a.id)[0];
 if(!root||root.status!=="completed"||root.conclusion!=="success"||root.head_sha!==RELAY_SHA)deny();
 const jobs=api("repos/"+RELAY+"/actions/runs/"+root.id+"/jobs?per_page=50");
 const job=jobs?.jobs?.find(x=>x.name==="independent-wake"&&x.status==="completed"&&x.conclusion==="success");
 if(!Number.isSafeInteger(job?.id))deny();
 const rootLog=log(root.id,job.id,RELAY);
 const parsed=relayReceipt(rootLog);
 const lane=parsed?.lanes?.filter(x=>x?.lane==="PRIMARY_RETENTION");
 if(parsed?.relayRunId!==root.id||!Array.isArray(lane)||lane.length!==1)deny();
 if(lane[0].status==="RETENTION_RECENT_EXISTING_RUN_DEFERRED")
  return summarizeRelayPrimaryRetention({relayRun:root,relayLog:rootLog,childRun:null,primaryLog:""});
 if(!Number.isSafeInteger(lane[0].runId)||lane[0].status!=="ACK_NOT_COLLECTION_PROOF")deny();
 const child=api("repos/"+REPO+"/actions/runs/"+lane[0].runId);
 const childJobs=api("repos/"+REPO+"/actions/runs/"+child.id+"/jobs?per_page=50");
 const primary=childJobs?.jobs?.find(x=>x.name==="primary-fids-expiry"&&x.status==="completed");
 const primaryLog=Number.isSafeInteger(primary?.id)?log(child.id,primary.id):"";
 return summarizeRelayPrimaryRetention({relayRun:root,relayLog:rootLog,childRun:child,primaryLog});
}

function main(){
 if(process.argv.length!==3||!["--latest","--relay-latest"].includes(process.argv[2]))deny();
 if(process.argv[2]==="--relay-latest"){console.log(JSON.stringify(latestRelayPrimaryReadback()));return;}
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
