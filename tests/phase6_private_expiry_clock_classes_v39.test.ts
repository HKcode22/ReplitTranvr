import {describe,it,expect} from "vitest";
import {runP6PrivateEpochExpiryCore,privateExpiryDeadlineEvidence,P6_PRIVATE_METADATA_PROFILE as profile} from "../scripts/v39_phase6_private_epoch_expiry_runtime_v39.mjs";
const counts={duePackets:0,dueIndexes:0,expiredHeads:0,foreignDuePackets:0,foreignDueIndexes:0,claims:0};
describe("private custody expiry clock classes",()=>{
 it("only two V0106 metadata kinds may expire logically without claiming physical hard deadline breach",()=>{
  expect(privateExpiryDeadlineEvidence({...counts,duePackets:3,dueOperationalMetadataPackets:3},profile)).toEqual({dueOperationalMetadataPackets:3,deadlineDueObservedAtInitialRead:false});
 });
 it("keeps every source candidate, index, and foreign manifest as hard due",()=>{
  for(const c of [{duePackets:3,dueOperationalMetadataPackets:2},{dueIndexes:1},{foreignDuePackets:1},{foreignDueIndexes:1}])
   expect(privateExpiryDeadlineEvidence({...counts,dueOperationalMetadataPackets:0,...c},profile).deadlineDueObservedAtInitialRead).toBe(true);
 });
 it("does not permit unknown classification, negative or excessive counts",()=>{
  for(const x of [undefined,-1,2,0.5])
   expect(()=>privateExpiryDeadlineEvidence({...counts,duePackets:1,dueOperationalMetadataPackets:x},profile)).toThrow();
  expect(()=>privateExpiryDeadlineEvidence(counts,"UNKNOWN")).toThrow();
 });
 it("legacy V0105 remains fail closed and cannot opt into metadata exception by extra field",()=>{
  expect(privateExpiryDeadlineEvidence({...counts,duePackets:1,dueOperationalMetadataPackets:1}).deadlineDueObservedAtInitialRead).toBe(true);
 });
});

it("F015: independently observed hard-due readback remains a deadline incident after subsequent clean sweep",async()=>{
 const at="2026-12-12T01:00:00.000Z";
 const baseline={...counts,schema:"v39.phase6.private-epoch-expiry-status.v2",observedAtUtc:at,deletionStopUnresolved:false,providerCalls:0,databaseWrites:0,backupOrPitrVerified:false,phase6PaidGo:false};
 for(const hard of [false,true]){
  const states=[{...baseline,duePackets:1,dueOperationalMetadataPackets:1},
   {...baseline,duePackets:1,dueOperationalMetadataPackets:hard?0:1},{...baseline,dueOperationalMetadataPackets:0}];
  const batches=[1,0].map((packets,i)=>({schema:"v39.phase6.private-epoch-expiry-sweep.v1",
   status:"PRIVATE_DUE_ONLY_IN_TX_NOT_COMMIT_PROOF",runId:"P6-PRIVATE-SWEEP-00000000-0000-0000-0000-00000000000"+i,
   observedAtUtc:at,packets,indexRevisions:0,earlierIndexRevisionsRetired:0,claimsPreserved:0,
   remainingDuePackets:0,remainingExpiredHeads:0,hardDueAtSweep:0,providerCalls:0,backupOrPitrVerified:false,phase6PaidGo:false}));
  const sweeps=[...batches];let reads=0,commits=0;
  const reader={connect:async()=>({release:()=>{},query:async(sql:string,args?:string[])=>{
   if(sql.includes("status_v39")){reads++;return {rows:[{v:states.shift()}]};}
   if(sql.includes("receipt_v39")){
    const r=batches.find(x=>x.runId===args?.[1]);
    if(!r)throw Error("unexpected receipt");
    return {rows:[{v:{...r,schema:"v39.phase6.private-epoch-expiry-receipt.v1",databaseWrites:0,committedAggregateReceiptFound:r.packets>0}}]};
   }
   return {rows:[]};
  }})};
  const writer={connect:async()=>({release:()=>{},query:async(sql:string)=>{
   if(sql.includes("sweep_v39"))return {rows:[{v:sweeps.shift()}]};
   if(sql==="COMMIT")commits++;
   return {rows:[]};
  }})};
  const out=await runP6PrivateEpochExpiryCore({reader,writer,manifest:"a".repeat(64),apply:true,privateDeadlineProfile:profile});
  expect(out.status).toBe("PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED");
  expect(out.deadlineDueObservedAtInitialRead).toBe(false);
  expect(out.deadlineDueObservedDuringSweep).toBe(false);
  expect(out.deadlineDueObservedAtReadback).toBe(hard);
  expect(reads).toBe(3);expect(commits).toBe(2);
 }
});

it("F015: backward sweep clock rolls back before commit; backward readback stops after one committed batch",async()=>{
 const at="2026-12-12T01:00:01.000Z",early="2026-12-12T01:00:00.999Z",late="2026-12-12T01:00:02.000Z";
 const baseline={...counts,schema:"v39.phase6.private-epoch-expiry-status.v2",observedAtUtc:at,deletionStopUnresolved:false,providerCalls:0,databaseWrites:0,backupOrPitrVerified:false,phase6PaidGo:false,dueOperationalMetadataPackets:0};
 for(const mode of ["before_commit","after_commit","ordered"]){
  const batch={schema:"v39.phase6.private-epoch-expiry-sweep.v1",status:"PRIVATE_DUE_ONLY_IN_TX_NOT_COMMIT_PROOF",
   runId:"P6-PRIVATE-SWEEP-00000000-0000-0000-0000-000000000001",observedAtUtc:mode==="before_commit"?early:late,
   packets:1,indexRevisions:0,earlierIndexRevisionsRetired:0,claimsPreserved:0,remainingDuePackets:0,remainingExpiredHeads:0,
   hardDueAtSweep:1,providerCalls:0,backupOrPitrVerified:false,phase6PaidGo:false};
  const statuses=[{...baseline,duePackets:1},{...baseline,observedAtUtc:mode==="after_commit"?at:late}];
  let commits=0,rollbacks=0,sweeps=0,receipts=0,reads=0;
  const writer={connect:async()=>({release:()=>{},query:async(sql:string)=>{
   if(sql.includes("sweep_v39")){sweeps++;return {rows:[{v:batch}]};}
   if(sql==="COMMIT")commits++;
   if(sql==="ROLLBACK")rollbacks++;
   return {rows:[]};
  }})};
  const reader={connect:async()=>({release:()=>{},query:async(sql:string)=>{
   if(sql.includes("status_v39")){reads++;return {rows:[{v:statuses.shift()}]};}
   if(sql.includes("receipt_v39")){receipts++;return {rows:[{v:{...batch,schema:"v39.phase6.private-epoch-expiry-receipt.v1",databaseWrites:0,committedAggregateReceiptFound:true}}]};}
   return {rows:[]};
  }})};
  const result=runP6PrivateEpochExpiryCore({writer,reader,manifest:"a".repeat(64),apply:true,privateDeadlineProfile:profile});
  if(mode==="before_commit")await expect(result).rejects.toThrow("SWEEP_CLOCK_REGRESSED");
  else if(mode==="after_commit")await expect(result).rejects.toThrow("POST_SWEEP_READBACK_CLOCK_REGRESSED_NO_REPLAY");
  else expect(await result).toMatchObject({status:"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED",deadlineDueObservedAtInitialRead:true,deadlineDueObservedDuringSweep:true});
  expect(sweeps).toBe(1);
  expect(commits).toBe(mode==="before_commit"?0:1);
  expect(rollbacks).toBe(mode==="before_commit"?1:0);
  expect(receipts).toBe(commits);
  expect(reads).toBe(mode==="before_commit"?1:2);
 }
});

describe("F015: fresh due work after acknowledged empty private sweep",()=>{
 it.each(["fresh","same_clock","remaining_work","foreign_due","limit","unknown_ack"])("only continues the genuinely fresh safe local due set: %s",async mode=>{
  const first="2026-12-12T01:00:00.000Z",swept="2026-12-12T01:00:01.000Z",later="2026-12-12T01:00:02.000Z",finished="2026-12-12T01:00:03.000Z";
  const status={...counts,schema:"v39.phase6.private-epoch-expiry-status.v2",observedAtUtc:first,deletionStopUnresolved:false,providerCalls:0,databaseWrites:0,backupOrPitrVerified:false,phase6PaidGo:false,dueOperationalMetadataPackets:0};
  const states=[{...status,duePackets:1,dueOperationalMetadataPackets:1},
   {...status,observedAtUtc:mode==="same_clock"?swept:later,duePackets:1,foreignDuePackets:mode==="foreign_due"?1:0},
   {...status,observedAtUtc:finished}];
  const base={schema:"v39.phase6.private-epoch-expiry-sweep.v1",status:"PRIVATE_DUE_ONLY_IN_TX_NOT_COMMIT_PROOF",runId:"P6-PRIVATE-SWEEP-00000000-0000-0000-0000-000000000001",observedAtUtc:swept,
   packets:0,indexRevisions:0,earlierIndexRevisionsRetired:0,claimsPreserved:0,remainingDuePackets:mode==="remaining_work"?1:0,remainingExpiredHeads:0,hardDueAtSweep:0,providerCalls:0,backupOrPitrVerified:false,phase6PaidGo:false};
  const positive={...base,runId:"P6-PRIVATE-SWEEP-00000000-0000-0000-0000-000000000002",observedAtUtc:later,packets:1,remainingDuePackets:0,hardDueAtSweep:1};
  const batches=[base,positive];let reads=0,sweeps=0,commits=0,receiptReads=0,stopWrites=0;
  const reader={connect:async()=>({release:()=>{},query:async(sql:string,args?:string[])=>{
   if(sql.includes("status_v39")){
    reads++;
    if(mode==="unknown_ack"&&stopWrites)return {rows:[{v:{...status,observedAtUtc:later,deletionStopUnresolved:true}}]};
    return {rows:[{v:states.shift()}]};
   }
   if(sql.includes("receipt_v39")){
    receiptReads++;const r=[base,positive].find(x=>x.runId===args?.[1]);if(!r)throw Error("unknown receipt");
    return {rows:[{v:{...r,schema:"v39.phase6.private-epoch-expiry-receipt.v1",databaseWrites:0,committedAggregateReceiptFound:r.packets>0}}]};
   }
   return {rows:[]};
  }})};
  const writer={connect:async()=>({release:()=>{},query:async(sql:string)=>{
   if(sql.includes("sweep_v39")){sweeps++;return {rows:[{v:batches.shift()}]};}
   if(sql==="COMMIT"){commits++;if(mode==="unknown_ack")throw Error("synthetic lost ACK");}
   if(sql.includes("stop_v39")){stopWrites++;return {rows:[{v:true}]};}
   return {rows:[]};
  }})};
  const result=runP6PrivateEpochExpiryCore({writer,reader,manifest:"a".repeat(64),apply:true,privateDeadlineProfile:profile,maxBatches:mode==="limit"?1:4});
  if(mode==="unknown_ack"){
   await expect(result).rejects.toThrow("STOP_RECORDED_NO_REPLAY");
   expect(stopWrites).toBe(1);expect(sweeps).toBe(1);expect(commits).toBe(1);expect(receiptReads).toBe(0);
  }else{
   const report=await result,continued=mode==="fresh";
   expect(report.status).toBe(continued?"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED":"PRIVATE_EXPIRY_BACKLOG_REMAINS");
   expect(report.deadlineDueObservedAtReadback).toBe(true);
   expect(report.deadlineDueObservedDuringSweep).toBe(continued);
   expect(sweeps).toBe(continued?2:1);expect(commits).toBe(sweeps);expect(receiptReads).toBe(sweeps);
   expect(reads).toBe(continued?3:2);expect(stopWrites).toBe(0);
  }
 });
});

describe("F015/W067/H067: uncertain private STOP checkout and readback",()=>{
 it.each(["acknowledged","lost_ack","negative_ack","stale_readback"])("does not reuse an uncertain STOP checkout or replay a sweep: %s",async mode=>{
  const initial="2026-12-13T01:00:00.000Z",swept="2026-12-13T01:00:01.000Z",later="2026-12-13T01:00:02.000Z";
  const status={...counts,schema:"v39.phase6.private-epoch-expiry-status.v2",observedAtUtc:initial,deletionStopUnresolved:false,providerCalls:0,databaseWrites:0,backupOrPitrVerified:false,phase6PaidGo:false,dueOperationalMetadataPackets:0};
  const batch={schema:"v39.phase6.private-epoch-expiry-sweep.v1",status:"PRIVATE_DUE_ONLY_IN_TX_NOT_COMMIT_PROOF",
   runId:"P6-PRIVATE-SWEEP-00000000-0000-0000-0000-000000000001",observedAtUtc:swept,
   packets:0,indexRevisions:0,earlierIndexRevisionsRetired:0,claimsPreserved:0,remainingDuePackets:0,remainingExpiredHeads:0,
   hardDueAtSweep:0,providerCalls:0,backupOrPitrVerified:false,phase6PaidGo:false};
  let sweeps=0,commits=0,stops=0,reads=0,settings=0;
  const stopReleases:(Error|undefined)[]=[];
  const writer={connect:async()=>{
   let stopCheckout=false;
   return {release:(error?:Error)=>{if(stopCheckout)stopReleases.push(error);},query:async(sql:string)=>{
    if(sql.startsWith("SET LOCAL")){settings++;expect(sql).toContain("statement_timeout");expect(sql).toContain("lock_timeout");}
    if(sql.includes("sweep_v39")){sweeps++;return {rows:[{v:batch}]};}
    if(sql==="COMMIT"){commits++;throw Error("synthetic lost sweep ACK");}
    if(sql.includes("stop_v39")){
     stops++;stopCheckout=true;
     if(mode==="lost_ack")throw Error("synthetic lost STOP ACK");
     return {rows:[{v:mode!=="negative_ack"}]};
    }
    return {rows:[]};
   }};
  }};
  const reader={connect:async()=>({release:()=>{},query:async(sql:string)=>{
   if(sql.includes("status_v39")){
    reads++;return {rows:[{v:reads===1?{...status,duePackets:1}:
     {...status,deletionStopUnresolved:true,observedAtUtc:mode==="stale_readback"?initial:later}}]};
   }
   if(sql.includes("receipt_v39"))throw Error("unexpected receipt after unknown zero-work commit");
   return {rows:[]};
  }})};
  const result=runP6PrivateEpochExpiryCore({reader,writer,manifest:"a".repeat(64),apply:true,privateDeadlineProfile:profile});
  await expect(result).rejects.toThrow(mode==="acknowledged"?"STOP_RECORDED_NO_REPLAY":"STOP_UNVERIFIED_NO_REPLAY");
  expect([sweeps,commits,stops,settings]).toEqual([1,1,1,1]);
  expect(stopReleases).toHaveLength(1);
  if(mode==="lost_ack"||mode==="negative_ack"){expect(stopReleases[0]).toBeInstanceOf(Error);expect(reads).toBe(1);}
  else {expect(stopReleases[0]).toBeUndefined();expect(reads).toBe(2);}
 });
});


describe("F015/I254/T251: independent retention readback preserves immutable claims and unique transaction evidence",()=>{
 it.each(["ambiguous_rows","claim_loss_before","claim_loss_after","duplicate_run","legitimate_growth"])("checks actual sweep and post-commit boundaries: %s",async mode=>{
  const initial="2026-12-13T01:00:00.000Z",swept="2026-12-13T01:00:01.000Z",later="2026-12-13T01:00:02.000Z",final="2026-12-13T01:00:03.000Z";
  const status={...counts,schema:"v39.phase6.private-epoch-expiry-status.v2",observedAtUtc:initial,deletionStopUnresolved:false,providerCalls:0,databaseWrites:0,backupOrPitrVerified:false,phase6PaidGo:false,dueOperationalMetadataPackets:0,claims:1};
  const batch={schema:"v39.phase6.private-epoch-expiry-sweep.v1",status:"PRIVATE_DUE_ONLY_IN_TX_NOT_COMMIT_PROOF",
   runId:"P6-PRIVATE-SWEEP-00000000-0000-0000-0000-000000000001",observedAtUtc:swept,packets:1,indexRevisions:0,earlierIndexRevisionsRetired:0,
   claimsPreserved:mode==="claim_loss_before"?0:2,remainingDuePackets:1,remainingExpiredHeads:0,
   hardDueAtSweep:2,providerCalls:0,backupOrPitrVerified:false,phase6PaidGo:false};
  const second={...batch,runId:mode==="duplicate_run"?batch.runId:"P6-PRIVATE-SWEEP-00000000-0000-0000-0000-000000000002",
   observedAtUtc:later,claimsPreserved:3,remainingDuePackets:0,hardDueAtSweep:1};
  const states=[{...status,duePackets:2},
   {...status,observedAtUtc:later,duePackets:1,claims:mode==="claim_loss_after"?1:3},
   {...status,observedAtUtc:final,claims:4}];
  let sweeps=0,commits=0,rollbacks=0,reads=0,receiptReads=0;
  const reader={connect:async()=>({release:()=>{},query:async(sql:string,args?:string[])=>{
   if(sql.includes("status_v39")){reads++;return {rows:[{v:states.shift()}]};}
   if(sql.includes("receipt_v39")){
    receiptReads++;const r=[batch,second].find(x=>x.runId===args?.[1]);if(!r)throw Error("unknown receipt");
    return {rows:[{v:{...r,schema:"v39.phase6.private-epoch-expiry-receipt.v1",databaseWrites:0,committedAggregateReceiptFound:true}}]};
   }
   return {rows:[]};
  }})};
  const writer={connect:async()=>({release:()=>{},query:async(sql:string)=>{
   if(sql.includes("sweep_v39")){const r=sweeps++===0?batch:second;return {rows:mode==="ambiguous_rows"?[{v:r},{v:r}]:[{v:r}]};}
   if(sql==="COMMIT")commits++;
   if(sql==="ROLLBACK")rollbacks++;
   return {rows:[]};
  }})};
  const result=runP6PrivateEpochExpiryCore({writer,reader,manifest:"a".repeat(64),apply:true,privateDeadlineProfile:profile});
  if(mode==="legitimate_growth"){
   const report=await result;expect(report.status).toBe("PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED");expect(report.after?.claims).toBe(4);
   expect([sweeps,commits,rollbacks,reads,receiptReads]).toEqual([2,2,0,3,2]);
  }else{
   const error={ambiguous_rows:"SWEEP_RESULT_NOT_UNIQUE",claim_loss_before:"SWEEP_IMMUTABLE_CLAIMS_REGRESSED",
    claim_loss_after:"POST_SWEEP_IMMUTABLE_CLAIMS_REGRESSED_NO_REPLAY",duplicate_run:"SWEEP_DUPLICATE_RUN_ID"}[mode]!;
   await expect(result).rejects.toThrow(error);
   expect([sweeps,commits,rollbacks,reads,receiptReads]).toEqual(mode==="duplicate_run"?[2,1,1,2,1]:mode==="claim_loss_after"?[1,1,0,2,1]:[1,0,1,1,0]);
  }
 });
});
