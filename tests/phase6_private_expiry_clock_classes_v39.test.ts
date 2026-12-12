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
