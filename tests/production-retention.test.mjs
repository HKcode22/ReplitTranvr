import {test} from "node:test";
import assert from "node:assert/strict";
import {createProductionRetentionTick} from "../server/collection/production.mjs";
const stamp="2026-12-15T02:00:00.000Z",later="2026-12-15T02:00:01.000Z";
function fixture(lane,{due=55,hard=55,lostAck=false,badReceipt=false,zero=false}={}){
 let remaining=due,stopped=false,commits=0,attempts=0,reads=0;const receipts=new Map(),calls=[];
 const common={observedAtUtc:stamp,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
 const one=v=>({rowCount:1,rows:[{v}]});
 const status=()=>lane==="primary"?{...common,schema:"v39.phase5.primary-fids-expiry-status.v1",observedAtUtc:commits?later:stamp,eligibleOriginals:remaining,hardDueOriginals:Math.min(remaining,hard),markedExpiredPayloadPresent:0,unlinkedUnexpiredPopulation:0,unexpiredPopulationWithoutLiveOriginal:0,deletionStopUnresolved:stopped}:
 {...common,schema:"v39.phase6.private-epoch-expiry-status.v2",observedAtUtc:commits?later:stamp,duePackets:remaining,dueOperationalMetadataPackets:remaining,dueIndexes:0,expiredHeads:0,foreignDuePackets:0,foreignDueIndexes:0,claims:3,deletionStopUnresolved:stopped};
 const pool=actor=>({connect:async()=>{let batch=null,stop=false;return {release:x=>assert.equal(x,true),query:async(sql,args=[])=>{
  calls.push({actor,sql,args});if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL")||sql==="ROLLBACK")return one(null);
  if(sql.startsWith("SELECT current_database"))return {rowCount:1,rows:[{db:"neondb",role:actor==="writer"?"phase5_primary_fids_expiry_prod20261116":"phase5_retention_reader_prod20261114",login:actor==="writer"?"phase5_primary_fids_expiry_prod20261116":"phase5_retention_reader_prod20261114",ver:160016,ro:actor==="reader"?"on":"off",rolsuper:false,rolcreaterole:false,rolbypassrls:false,rolcreatedb:false}]};
  if(sql.includes("status_v39")){assert.equal(actor,"reader");return one(status());}
  if(sql.includes("sweep_v39")){assert.equal(actor,"writer");attempts++;const n=zero?0:Math.min(remaining,args.at(-1));const runId=(lane==="primary"?"P5-PRIMARY-FIDS-SWEEP-":"P6-PRIVATE-SWEEP-")+"12345678-1234-4234-9234-"+String(attempts).padStart(12,"0");
   batch=lane==="primary"?{...common,schema:"v39.phase5.primary-fids-expiry-sweep.v1",status:"PRIMARY_FIDS_SWEEP_IN_TRANSACTION_NOT_COMMIT_PROOF",runId,originalsCleared:n,populationCleared:n*2,tombstones:n*3,remainingEligibleAtCutoff:remaining-n,remainingHardDueAtCutoff:Math.max(0,Math.min(hard,remaining)-n),earliestClearedHardDeadlineUtc:n?"2026-12-15T03:00:00.000Z":null}:
   {...common,schema:"v39.phase6.private-epoch-expiry-sweep.v1",status:"PRIVATE_DUE_ONLY_IN_TX_NOT_COMMIT_PROOF",runId,packets:n,indexRevisions:0,earlierIndexRevisionsRetired:0,claimsPreserved:3,remainingDuePackets:remaining-n,remainingExpiredHeads:0,hardDueAtSweep:0};batch.observedAtUtc=commits?later:stamp;return one(batch);}
  if(sql==="COMMIT"){if(stop)stopped=true;if(batch){remaining-=batch.originalsCleared??batch.packets;commits++;receipts.set(batch.runId,batch);if(lostAck&&commits===1)throw Error("lost acknowledgement")}return one(null);}
  if(sql.includes("receipt_v39")){assert.equal(actor,"reader");reads++;const b=receipts.get(args.at(-1));if(!b||badReceipt)return one(null);return one(lane==="primary"?{...b,schema:"v39.phase5.primary-fids-expiry-receipt.v1",nonemptyPrimaryReceiptVerified:b.tombstones>0}:{...b,schema:"v39.phase6.private-epoch-expiry-receipt.v1",committedAggregateReceiptFound:b.packets+b.indexRevisions>0});}
  if(sql.includes("stop_v39")){assert.equal(actor,"writer");stop=true;return one(true);}
  throw Error("unexpected SQL");
 }}}});
 return {writer:pool("writer"),reader:pool("reader"),calls,counts:()=>({remaining,stopped,commits,attempts,reads})};
}
function tick(lane,f,maxBatches=2){return createProductionRetentionTick({lane,manifestSha256:"a".repeat(64),writer:f.writer,reader:f.reader,assertCommissioned:async()=>true,limit:32,maxBatches})}
test("UV020 F015 W067 H067 S040: production V0107 status, real function arguments, 55 due originals, exact independent receipts and lost commit ACK",async()=>{
 const f=fixture("primary",{lostAck:true}),run=tick("primary",f),r=await run();
 assert.equal(r.status,"NO_DUE_WORK");assert.equal(r.removed,55);assert.equal(r.initialHardOverdue,55);assert.equal(r.deadlineEvidenceHold,true);assert.equal(r.hardOverdue,0);
 assert.deepEqual(f.counts(),{remaining:0,stopped:false,commits:2,attempts:2,reads:2});assert.equal((await run()).removed,0);
});
test("F015 S040: unknown deletion receipt sets exact existing STOP and never reissues",async()=>{
 const f=fixture("primary",{badReceipt:true}),run=tick("primary",f);
 assert.equal((await run()).status,"DELETION_STOP_RECORDED_NO_REPLAY");
 assert.equal((await run()).status,"EXPIRY_RECONCILIATION_REQUIRED_NO_REPLAY");
 assert.equal(f.counts().attempts,1);assert.equal(f.counts().stopped,true);
});
test("F015 S040: private V0108 due operational metadata is not hard overdue; separate lane and exact manifest",async()=>{
 const f=fixture("private",{due:64,hard:0}),run=tick("private",f),r=await run();
 assert.equal(r.status,"NO_DUE_WORK");assert.equal(r.removed,64);assert.equal(r.initialHardOverdue,0);assert.equal(r.deadlineEvidenceHold,false);
 assert.ok(f.calls.filter(x=>x.sql.includes("phase6_private_epoch_expiry_")).every(x=>x.args[0]==="a".repeat(64)));
});
test("F015 S040: no work does not spin and uncommissioned writer is never used",async()=>{
 const f=fixture("primary",{zero:true}),r=await tick("primary",f)();
 assert.equal(r.status,"RETENTION_HOLD");assert.equal(f.counts().attempts,1);
 const unready=fixture("primary"),run=createProductionRetentionTick({lane:"primary",writer:unready.writer,reader:unready.reader,assertCommissioned:async()=>false,limit:32,maxBatches:2});
 assert.equal((await run()).status,"EXPIRY_COMMISSIONING_REQUIRED_NO_REPLAY");assert.equal(unready.calls.length,0);
});
