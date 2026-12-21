import {test} from "node:test";
import assert from "node:assert/strict";
import {summarizeRetentionReceipts,latestRetentionRunMetadata,summarizeRelayPrimaryRetention} from "../scripts/uv022-retention-receipt-audit.mjs";
const pin="7c17d960b1188ae5ef48dc0cb3021007d9402016";
const primary=(p={})=>({status:"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED",providerCalls:0,phase6PaidGo:false,
 backupOrPitrVerified:false,reviewedMainSha:pin,
 before:{liveOriginals:4,eligibleOriginals:2,hardDueOriginals:2},
 after:{liveOriginals:2,eligibleOriginals:0,hardDueOriginals:0,deletionStopUnresolved:false,observedAtUtc:"2026-12-21T00:17:37.412Z"},
 receipts:[{originalsCleared:2,populationCleared:698,tombstones:700,remainingEligibleAtCutoff:0,remainingHardDueAtCutoff:0,commitAck:true,independentReadback:true}],
 deadlineEvidenceHold:true,...p});
const priv=(p={})=>({status:"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED",providerCalls:0,phase6PaidGo:false,
 backupOrPitrVerified:false,reviewedMainSha:pin,
 before:{duePackets:230},after:{duePackets:0,dueIndexes:0,expiredHeads:0,deletionStopUnresolved:false,observedAtUtc:"2026-12-21T00:39:17.272Z"},
 receipts:[{packets:128,indexRevisions:0,remainingDuePackets:102,commitAck:true,independentAggregateReceiptVerified:true},
 {packets:102,indexRevisions:0,remainingDuePackets:0,commitAck:true,independentAggregateReceiptVerified:true}],...p});
const log=x=>"2026-12-21T00:39:17.900Z "+JSON.stringify(x);
const summarize=(a,b)=>summarizeRetentionReceipts({runId:50702197562,workflowConclusion:"failure",primaryLog:a,phase7Log:b??""});
test("red retention job verified zero original backlog and 230 physically cleared private packets without SLA",()=>{
 const v=summarize(log(primary({before:{liveOriginals:2,eligibleOriginals:0,hardDueOriginals:0},receipts:[],deadlineEvidenceHold:false}))+"\n"+log(priv()));
 assert.equal(v.status,"UV022_REAL_RETENTION_READBACK_OBSERVED_NOT_SLA_GO");
 assert.equal(v.primary.verifiedReadback,true);assert.equal(v.primary.originalsClearedInRun,0);
 assert.equal(v.private.verifiedReadback,true);assert.equal(v.private.packetsClearedInRun,230);
 assert.equal(v.private.duePacketsAtInitialReadback,230);assert.equal(v.private.duePacketsAtFinalReadback,0);
 assert.equal(v.private.expiredAtStart,true);
 assert.equal(v.historicalDeletionDeadlineComplianceProven,false);
 assert.equal(v.backupOrPitrVerified,false);assert.equal(v.productionCommissioned,false);
 assert.equal(v.workflowConclusion,"failure");assert.equal(v.sqlStatements,0);
});
test("prior primary COMMIT 2/698/700 with deadline hold retains historical miss",()=>{
 const v=summarize(log(primary()));
 assert.equal(v.primary.verifiedReadback,true);assert.equal(v.primary.originalsClearedInRun,2);
 assert.equal(v.primary.historicalDeadlineHold,true);assert.equal(v.private.verifiedReadback,false);
});
test("invalid independent readback, wrong SHA, positive due, provider calls are not SQL proof",()=>{
 for(const x of [
  primary({receipts:[{...primary().receipts[0],independentReadback:false}]}),
  primary({after:{...primary().after,eligibleOriginals:1}}),
  primary({reviewedMainSha:"a".repeat(40)}),
  primary({providerCalls:1}),
  primary({receipts:[{...primary().receipts[0],remainingHardDueAtCutoff:1}]}),
  primary({backupOrPitrVerified:true})
 ])assert.equal(summarize(log(x)).primary.verifiedReadback,false);
 for(const x of [
  priv({receipts:[{...priv().receipts[0],commitAck:false}]}),
  priv({after:{...priv().after,duePackets:1}}),
  priv({providerCalls:1})
 ])assert.equal(summarize(log(x)).private.verifiedReadback,false);
});
test("untrusted log never leaks bytes; incorrect main pin and oversized log are rejected",()=>{
 const v=summarize("API_TOKEN=supersecret\n{\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\"}");
 assert.equal(v.status,"UV022_RETENTION_READBACK_UNVERIFIED_NO_GO");
 assert(!JSON.stringify(v).includes("supersecret"));
 assert.throws(()=>summarizeRetentionReceipts({runId:1,workflowConclusion:"success",mainSha:"a".repeat(40),primaryLog:""}),/READONLY_UNAVAILABLE/);
 assert.throws(()=>summarizeRetentionReceipts({runId:1,workflowConclusion:"success",primaryLog:"a".repeat(2097153)}),/READONLY_UNAVAILABLE/);
});
test("P7 independent zero due readback does not establish primary or private collection",()=>{
 const v=summarize("",log({status:"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK",
  after:{dueLinks:0,dueBundles:0,dueFragments:0},writerActorVerified:true,providerCalls:0}));
 assert.equal(v.research.verifiedReadback,true);
 assert.equal(v.primary.verifiedReadback,false);assert.equal(v.private.verifiedReadback,false);
});
test("workflow metadata scoped to original main can be red despite successful physical SQL receipts",()=>{
 const runs={workflow_runs:[{id:22,head_sha:pin,status:"completed",conclusion:"failure"},
  {id:21,head_sha:pin,status:"completed",conclusion:"success"},
  {id:23,head_sha:"a".repeat(40),status:"completed",conclusion:"success"}]};
 const jobs={runId:22,jobs:[{id:44,name:"primary-fids-expiry",status:"completed"},
  {id:45,name:"phase7-expiry",status:"completed"}]};
 assert.deepEqual(latestRetentionRunMetadata(runs,jobs),{runId:22,conclusion:"failure",primaryJobId:44,phase7JobId:45});
 assert.throws(()=>latestRetentionRunMetadata(runs,{...jobs,runId:21}),/READONLY_UNAVAILABLE/);
});

test("newer in-progress retention run forbids presenting stale completed readback as current",()=>{
 const recent={workflow_runs:[{id:25,head_sha:pin,status:"in_progress",conclusion:null},
  {id:24,head_sha:pin,status:"completed",conclusion:"success"}]};
 const jobs={runId:24,jobs:[{id:48,name:"primary-fids-expiry",status:"completed"}]};
 assert.throws(()=>latestRetentionRunMetadata(recent,jobs),/READONLY_UNAVAILABLE/);
});

test("private receipts require a continuous acknowledged deletion chain, not just a final zero",()=>{
 const cases=[
  priv({receipts:[priv().receipts[0]]}),
  priv({receipts:[{...priv().receipts[0],remainingDuePackets:0},priv().receipts[1]]}),
  priv({receipts:[{...priv().receipts[0],packets:129},priv().receipts[1]]}),
  priv({receipts:[priv().receipts[0],{...priv().receipts[1],packets:103}]}),
  priv({receipts:[]}),
  priv({receipts:[{...priv().receipts[0],packets:0,indexRevisions:0},priv().receipts[1]]}),
 ];
 for(const x of cases){
  const r=summarize(log(x));
  assert.equal(r.private.verifiedReadback,false);
  assert.equal(r.private.packetsClearedInRun,null);
  assert.equal(r.status,"UV022_RETENTION_READBACK_UNVERIFIED_NO_GO");
 }
 const correct=summarize(log(priv()));
 assert.equal(correct.private.verifiedReadback,true);
 assert.equal(correct.private.packetsClearedInRun,230);
});
test("zero initial private due may have no write; initial due without receipts may not",()=>{
 const zero=priv({before:{...priv().before,duePackets:0},receipts:[]});
 const r=summarize(log(zero));
 assert.equal(r.private.verifiedReadback,true);
 assert.equal(r.private.packetsClearedInRun,0);
 const disputed=summarize(log(primary({receipts:[]})));
 assert.equal(disputed.primary.verifiedReadback,false);
 assert.equal(disputed.primary.originalsClearedInRun,null);
});

test("I436/T433: real rolling-root ACK must link the exact existing-main primary SQL readback, not grant GO",()=>{
 const r={id:50760323553,path:".github/workflows/external-clock.yml",status:"completed",
  conclusion:"success",head_sha:"540fddfdee5615ea0348da5a4aa893482bfbd08e",
  created_at:"2026-12-21T08:28:19Z"};
 const child={id:50760357044,path:".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
  status:"completed",conclusion:"success",head_sha:pin,created_at:"2026-12-21T08:28:32Z"};
 const line={status:"INDEPENDENT_WAKE_COMPLETE_NOT_COLLECTION_PROOF",
  relayRunId:r.id,targetSha:pin,providerCalls:0,databaseWrites:0,paidAuthorityGranted:false,
  lanes:[{lane:"PRIMARY_RETENTION",status:"ACK_NOT_COLLECTION_PROOF",runId:child.id}]};
 const first=primary({before:{liveOriginals:0,eligibleOriginals:0,hardDueOriginals:0},
  after:{liveOriginals:0,eligibleOriginals:0,hardDueOriginals:0,
   deletionStopUnresolved:false,observedAtUtc:"2026-12-21T08:29:20.131Z"},
  receipts:[],deadlineEvidenceHold:false});
 const args={relayRun:r,childRun:child,relayLog:log(line),primaryLog:log(first)};
 const got=summarizeRelayPrimaryRetention(args);
 assert.equal(got.status,"UV022_RELAY_TO_PRIMARY_SQL_READBACK_VERIFIED_NOT_CADENCE_GO");
 assert.equal(got.relayRunId,r.id);assert.equal(got.childRunId,child.id);
 assert.equal(got.liveOriginals,0);assert.equal(got.originalsClearedInRun,0);
 assert.equal(got.childReadbackVerified,true);assert.equal(got.automaticRetentionCadenceProven,false);
 assert.equal(got.deadlineComplianceProven,false);assert.equal(got.paidGo,false);
 for(const change of [
  {relayRun:{...r,head_sha:"a".repeat(40)}},
  {childRun:{...child,head_sha:"a".repeat(40)}},
  {childRun:{...child,created_at:"2026-12-20T08:28:32Z"}},
  {relayLog:log({...line,lanes:[{...line.lanes[0],runId:123}]})},
  {relayLog:log({...line,providerCalls:1})},
  {relayLog:log({...line,lanes:[]})},
  {relayRun:{...r,conclusion:"failure"}}
 ])assert.equal(summarizeRelayPrimaryRetention({...args,...change}).childReadbackVerified,false);
 const ackOnly=summarizeRelayPrimaryRetention({...args,primaryLog:""});
 assert.equal(ackOnly.status,"UV022_RELAY_DISPATCH_LINKED_SQL_READBACK_UNVERIFIED_NO_GO");
 assert.equal(ackOnly.childReadbackVerified,false);
 assert.equal(ackOnly.automaticRetentionCadenceProven,false);
 assert(!JSON.stringify(ackOnly).includes("postgresql"));
});

test("T433 follow-up: latest merged relay may intentionally defer a recent primary child without SQL or GO claims",()=>{
 const relayRun={id:50761907002,path:".github/workflows/external-clock.yml",
  status:"completed",conclusion:"success",
  head_sha:"540fddfdee5615ea0348da5a4aa893482bfbd08e",
  created_at:"2026-12-21T08:38:18Z"};
 const receipt={status:"INDEPENDENT_WAKE_COMPLETE_NOT_COLLECTION_PROOF",
  relayRunId:relayRun.id,targetSha:pin,paidAuthorityGranted:false,providerCalls:0,databaseWrites:0,
  lanes:[{lane:"PRIMARY_RETENTION",status:"RETENTION_RECENT_EXISTING_RUN_DEFERRED"}]};
 const good=summarizeRelayPrimaryRetention({relayRun,relayLog:log(receipt),
  childRun:null,primaryLog:""});
 assert.equal(good.status,"UV022_RELAY_RETENTION_RECENT_CHILD_DEFERRED_NOT_SQL_PROOF");
 assert.equal(good.relayRunId,relayRun.id);assert.equal(good.childRunId,null);
 assert.equal(good.childReadbackVerified,false);assert.equal(good.automaticRetentionCadenceProven,false);
 for(const change of [{relayRun:{...relayRun,head_sha:"0".repeat(40)}},
   {relayLog:log({...receipt,targetSha:"0".repeat(40)})},
   {relayLog:log({...receipt,providerCalls:1})}]){
  const result=summarizeRelayPrimaryRetention({...{relayRun,relayLog:log(receipt),childRun:null,primaryLog:""},...change});
  assert.equal(result.status,"UV022_RELAY_RETENTION_CHAIN_UNVERIFIED_NO_GO");
 }
});
