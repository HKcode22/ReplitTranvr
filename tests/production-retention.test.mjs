import {test} from "node:test";
import assert from "node:assert/strict";
import {createProductionRetentionTick,createProductionRetentionLanes} from "../server/collection/production.mjs";
import {runCollectorLanes,privateRetentionAfterVerifiedPrimary} from "../server/collection/worker.mjs";
const stamp="2026-12-15T02:00:00.000Z",later="2026-12-15T02:00:01.000Z";
function fixture(lane,{due=55,hard=55,lostAck=false,badReceipt=false,zero=false,freshDueAfterZero=false,sameClockAfterZero=false,foreignDueAfterZero=false,remainingWorkAfterZero=false,hardDueAtZero=false,claimsRegress=false,repeatRun=false,statusFailures=0,statusFailureAt=null,statusMalformedAt=null,statusEmptyAt=null,statusDeniedAt=null,statusUnknownAt=null,unbound=false,inventoryDrift=false}={}){
 let remaining=due,stopped=false,commits=0,attempts=0,reads=0,statusReads=0;const receipts=new Map(),calls=[];
 const common={observedAtUtc:stamp,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
 const one=v=>({rowCount:1,rows:[{v}]});
 const status=()=>lane==="primary"?{...common,schema:"v39.phase5.primary-fids-expiry-status.v1",observedAtUtc:commits?later:stamp,eligibleOriginals:remaining,liveOriginals:remaining+1+(inventoryDrift&&commits?1:0),unboundLiveOriginals:unbound?1:0,completeRetentionDeploymentVerified:false,backupOrPitrVerified:false,hardDueOriginals:Math.min(remaining,hard),markedExpiredPayloadPresent:0,unlinkedUnexpiredPopulation:0,unexpiredPopulationWithoutLiveOriginal:0,deletionStopUnresolved:stopped}:
 {...common,schema:"v39.phase6.private-epoch-expiry-status.v2",observedAtUtc:commits?(sameClockAfterZero?stamp:later):stamp,duePackets:remaining,dueOperationalMetadataPackets:remaining,dueIndexes:0,expiredHeads:0,foreignDuePackets:foreignDueAfterZero&&commits?1:0,foreignDueIndexes:0,claims:claimsRegress&&commits?2:3,deletionStopUnresolved:stopped};
 const pool=actor=>({connect:async()=>{let batch=null,stop=false;return {release:x=>assert.equal(x,true),query:async(sql,args=[])=>{
  calls.push({actor,sql,args});if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL")||sql==="ROLLBACK")return one(null);
  if(sql.startsWith("SELECT current_database"))return {rowCount:1,rows:[{db:"neondb",role:actor==="writer"?"phase5_primary_fids_expiry_prod20261116":"phase5_retention_reader_prod20261114",login:actor==="writer"?"phase5_primary_fids_expiry_prod20261116":"phase5_retention_reader_prod20261114",ver:160016,ro:actor==="reader"?"on":"off",rolsuper:false,rolcreaterole:false,rolbypassrls:false,rolcreatedb:false}]};
  if(sql.includes("status_v39")){assert.equal(actor,"reader");statusReads++;if(statusReads===statusFailureAt||statusFailures>0){if(statusFailures>0)statusFailures--;throw Object.assign(Error("temporary read failure"),{code:"08006"})}if(statusReads===statusEmptyAt)return {rowCount:0,rows:[]};if(statusReads===statusDeniedAt)throw Object.assign(Error("role denied"),{code:"42501"});if(statusReads===statusUnknownAt)throw Error("unknown read error");const v=status();return one(statusReads===statusMalformedAt?{...v,schema:"uv022.fixture.invalid-status"}:v);}
  if(sql.includes("sweep_v39")){assert.equal(actor,"writer");attempts++;const freshZero=freshDueAfterZero&&attempts===1,n=zero||freshZero?0:Math.min(remaining,args.at(-1));const runId=(lane==="primary"?"P5-PRIMARY-FIDS-SWEEP-":"P6-PRIVATE-SWEEP-")+"12345678-1234-4234-9234-"+String(repeatRun?1:attempts).padStart(12,"0");
   batch=lane==="primary"?{...common,schema:"v39.phase5.primary-fids-expiry-sweep.v1",status:"PRIMARY_FIDS_SWEEP_IN_TRANSACTION_NOT_COMMIT_PROOF",objectDeletions:0,completeRetentionDeploymentVerified:false,backupOrPitrVerified:false,runId,originalsCleared:n,populationCleared:n*2,tombstones:n*3,remainingEligibleAtCutoff:freshZero?0:remaining-n,remainingHardDueAtCutoff:freshZero?0:Math.max(0,Math.min(hard,remaining)-n),earliestClearedHardDeadlineUtc:n?"2026-12-15T03:00:00.000Z":null}:
   {...common,schema:"v39.phase6.private-epoch-expiry-sweep.v1",status:"PRIVATE_DUE_ONLY_IN_TX_NOT_COMMIT_PROOF",runId,packets:n,indexRevisions:0,earlierIndexRevisionsRetired:0,claimsPreserved:3,remainingDuePackets:freshZero?(remainingWorkAfterZero?1:0):remaining-n,remainingExpiredHeads:0,hardDueAtSweep:freshZero&&hardDueAtZero?1:0};batch.observedAtUtc=commits?later:stamp;return one(batch);}
  if(sql==="COMMIT"){if(stop)stopped=true;if(batch){remaining-=batch.originalsCleared??batch.packets;commits++;if(freshDueAfterZero&&commits===1)remaining=1;receipts.set(batch.runId,batch);if(lostAck&&commits===1)throw Error("lost acknowledgement")}return one(null);}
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
 assert.deepEqual(f.counts(),{remaining:0,stopped:false,commits:2,attempts:2,reads:2});
 assert.equal(f.calls.filter(x=>x.actor==="writer"&&x.sql==="ROLLBACK").length,0,"unknown sweep COMMIT must only reconcile through the independent reader");
 assert.equal((await run()).removed,0);
});
test("F015 S040: unknown deletion receipt sets exact existing STOP and never reissues",async()=>{
 const f=fixture("primary",{badReceipt:true}),run=tick("primary",f);
 const stopped=await run();assert.equal(stopped.status,"DELETION_STOP_RECORDED_NO_REPLAY");assert.equal(stopped.deletionStopUnresolved,true);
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
 assert.equal((await run()).status,"EXPIRY_COMMISSIONING_REQUIRED");assert.equal(unready.calls.length,0);
});

test("F015/F048 W067 S040: transient pre-mutation expiry status and commission failures recover on later fresh wakes",async()=>{
 const f=fixture("primary",{due:3,hard:0,statusFailures:1});let checks=0;
 const run=createProductionRetentionTick({lane:"primary",writer:f.writer,reader:f.reader,limit:32,maxBatches:2,assertCommissioned:async()=>{checks++;if(checks===1)throw Error("temporary commission read");return checks>=3}});
 assert.equal((await run()).status,"EXPIRY_COMMISSIONING_UNAVAILABLE");
 assert.equal((await run()).status,"EXPIRY_COMMISSIONING_REQUIRED");
 assert.equal((await run()).status,"RETENTION_STATUS_UNAVAILABLE");
 assert.equal(f.counts().attempts,0);
 const done=await run();assert.equal(done.status,"NO_DUE_WORK");assert.equal(done.removed,3);assert.equal(f.counts().reads,1);assert.equal(checks,5);
});
test("F015/F048 W067 S040: uncertain primary custody holds private deletion without suppressing independent peers",async()=>{
 const primary=fixture("primary",{due:3,badReceipt:true}),priv=fixture("private",{due:4,hard:0}),controller=new AbortController();
 const config=f=>({writer:f.writer,reader:f.reader,limit:32,maxBatches:2,assertCommissioned:async()=>true,intervalMs:100});
 const options={primary:config(primary),private:config(priv),manifestSha256:"a".repeat(64),signal:controller.signal};
 assert.throws(()=>createProductionRetentionLanes({...options,private:{...options.private,writer:options.primary.writer}}),/EXPIRY_LANE_SCOPE/);
 const lanes=createProductionRetentionLanes(options),reports=[];
 const results=await runCollectorLanes({lanes,signal:controller.signal,wait:async()=>new Promise(resolve=>setImmediate(resolve)),report:(lane,r)=>{reports.push([lane,r]);if(new Set(reports.map(x=>x[0])).size===2)controller.abort();}});
 assert.equal(results.PRIMARY_RETENTION.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.equal(results.PRIVATE_RETENTION.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.equal(reports.find(x=>x[0]==="PRIVATE_RETENTION")[1].status,"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD");
 assert.equal(reports.find(x=>x[0]==="PRIVATE_RETENTION")[1].removed,0);
 assert.equal(priv.counts().remaining,4);assert.equal(priv.counts().reads,0);assert.equal(priv.counts().attempts,0);
 assert.equal(primary.counts().attempts,1);assert.equal(primary.counts().stopped,true);
 const stopped=await lanes.PRIVATE_RETENTION.tick();assert.equal(stopped.status,"RETENTION_STOPPED");assert.equal(priv.counts().attempts,0);
});

test("F015/W067 S040: retention rechecks live admission after a verified batch and on every later wake",async()=>{
 const f=fixture("primary",{due:55,hard:0});let allowSecond=false,enabled=true;
 const run=createProductionRetentionTick({lane:"primary",writer:f.writer,reader:f.reader,limit:32,maxBatches:2,assertCommissioned:async()=>enabled&&(allowSecond||f.counts().attempts===0)});
 const first=await run();
 assert.equal(first.status,"EXPIRY_COMMISSIONING_REQUIRED");assert.equal(first.removed,32);assert.equal(first.dueCount,23);
 assert.equal(f.counts().commits,1);assert.equal(f.counts().reads,1);assert.equal(f.counts().attempts,1);
 assert.equal((await run()).status,"EXPIRY_COMMISSIONING_REQUIRED");assert.equal(f.counts().attempts,1);
 allowSecond=true;const second=await run();assert.equal(second.status,"NO_DUE_WORK");assert.equal(second.removed,23);assert.equal(f.counts().attempts,2);
 enabled=false;assert.equal((await run()).status,"EXPIRY_COMMISSIONING_REQUIRED");assert.equal(f.counts().attempts,2);
});

test("F015/W067/S040: acknowledged empty sweep plus fresh due inventory drains within the same bounded wake",async()=>{
 for(const lane of ["primary","private"]){
  const f=fixture(lane,{due:3,hard:0,freshDueAfterZero:true}),r=await tick(lane,f)();
  assert.equal(r.status,"NO_DUE_WORK");assert.equal(r.removed,1);assert.equal(r.batches,2);
  assert.deepEqual(f.counts(),{remaining:0,stopped:false,commits:2,attempts:2,reads:2});
 }
 const uncertain=fixture("primary",{due:3,hard:0,freshDueAfterZero:true,lostAck:true});
 const r=await tick("primary",uncertain)();
 assert.match(r.status,/NO_REPLAY/);assert.equal(uncertain.counts().attempts,1);
});
test("F015/W067 I258/T255: empty-sweep continuation requires zero residual and foreign work plus a strictly newer clock",async()=>{
 const sameClock=fixture("private",{due:3,hard:0,freshDueAfterZero:true,sameClockAfterZero:true});
 const same=await tick("private",sameClock)();
 assert.equal(same.status,"RETENTION_HOLD");assert.equal(same.removed,0);assert.equal(sameClock.counts().attempts,1);
 const residual=fixture("private",{due:3,hard:0,freshDueAfterZero:true,remainingWorkAfterZero:true});
 const unfinished=await tick("private",residual)();
 assert.equal(unfinished.status,"RETENTION_HOLD");assert.equal(unfinished.removed,0);assert.equal(residual.counts().attempts,1);
 const hard=fixture("private",{due:3,hard:0,freshDueAfterZero:true,hardDueAtZero:true});
 const overdue=await tick("private",hard)();
 assert.equal(overdue.status,"RETENTION_HOLD");assert.equal(overdue.deadlineEvidenceHold,true);assert.equal(hard.counts().attempts,1);
 const foreign=fixture("private",{due:3,hard:0,freshDueAfterZero:true,foreignDueAfterZero:true});
 const crossScope=await tick("private",foreign)();
 assert.equal(crossScope.status,"RETENTION_HOLD");assert.equal(crossScope.foreignHardOverdue,1);assert.equal(foreign.counts().attempts,1);
 const capped=fixture("private",{due:70,hard:0}),bounded=await tick("private",capped,2)();
 assert.equal(bounded.status,"RETENTION_REMAINS");assert.equal(bounded.batches,2);assert.equal(bounded.removed,64);
 assert.equal(bounded.dueCount,6);assert.equal(capped.counts().attempts,2);
});
test("F015/F048/S040: retained private claims cannot disappear after acknowledged deletion and a sweep ID cannot be counted twice",async()=>{
 const regressed=fixture("private",{due:55,hard:0,claimsRegress:true}),run=tick("private",regressed);
 assert.equal((await run()).status,"UNVERIFIED_RETENTION_STATUS_NO_REPLAY");
 assert.equal(regressed.counts().attempts,1);assert.equal((await run()).status,"EXPIRY_RECONCILIATION_REQUIRED_NO_REPLAY");
 const duplicate=fixture("primary",{repeatRun:true}),drain=tick("primary",duplicate);
 const r=await drain();assert.equal(r.status,"UNKNOWN_DELETE_NO_REPLAY");assert.equal(r.removed,32);assert.equal(duplicate.counts().commits,1);
 assert.equal((await drain()).status,"EXPIRY_RECONCILIATION_REQUIRED_NO_REPLAY");assert.equal(duplicate.counts().attempts,2);
});
test("production retention rejects a prior wake's sweep identity before a second COMMIT",async()=>{
 for(const lane of ["primary","private"]){
  const f=fixture(lane,{due:55,hard:0,repeatRun:true}),run=tick(lane,f,1);
  const first=await run();assert.equal(first.status,"RETENTION_REMAINS");assert.equal(first.removed,32);
  const second=await run();assert.equal(second.status,"UNKNOWN_DELETE_NO_REPLAY");assert.equal(second.removed,0);
  assert.equal(f.counts().commits,1);assert.equal(f.counts().attempts,2);assert.equal(f.counts().reads,1);
  assert.ok(f.calls.some(x=>x.actor==="writer"&&x.sql==="ROLLBACK"));
  assert.equal((await run()).status,"EXPIRY_RECONCILIATION_REQUIRED_NO_REPLAY");
  assert.equal(f.counts().attempts,2);
 }
});

test("F015/F048 S040: verified retention sweep receipt survives transient post-sweep census outage without replay",async()=>{
 for(const lane of ["primary","private"]){
  const f=fixture(lane,{due:55,hard:0,statusFailureAt:2}),run=tick(lane,f);
  const first=await run();
  assert.equal(first.status,"RETENTION_STATUS_UNAVAILABLE");
  assert.equal(first.removed,32);assert.equal(first.batches,1);
  assert.equal(Object.hasOwn(first,"dueCount"),false);
  assert.equal(Object.hasOwn(first,"hardOverdue"),false);
  assert.equal(f.counts().attempts,1);assert.equal(f.counts().reads,1);
  const second=await run();
  assert.equal(second.status,"NO_DUE_WORK");assert.equal(second.removed,23);
  assert.deepEqual(f.counts(),{remaining:0,stopped:false,commits:2,attempts:2,reads:2});
 }
});

test("F015/F048 S040: malformed post-sweep status still fences a receipt-verified lane",async()=>{
 for(const lane of ["primary","private"]){
  const f=fixture(lane,{due:55,hard:0,statusMalformedAt:2}),run=tick(lane,f);
  const first=await run();
  assert.equal(first.status,"UNVERIFIED_RETENTION_STATUS_NO_REPLAY");
  assert.equal(first.removed,32);assert.equal(f.counts().reads,1);
  assert.equal((await run()).status,"EXPIRY_RECONCILIATION_REQUIRED_NO_REPLAY");
  assert.equal(f.counts().attempts,1);
 }
});

test("F015/S040: missing post-sweep contract row is not a retryable transport outage",async()=>{
 const f=fixture("primary",{due:55,hard:0,statusEmptyAt:2}),run=tick("primary",f);
 assert.equal((await run()).status,"UNVERIFIED_RETENTION_STATUS_NO_REPLAY");
 assert.equal((await run()).status,"EXPIRY_RECONCILIATION_REQUIRED_NO_REPLAY");
 assert.equal(f.counts().attempts,1);assert.equal(f.counts().reads,1);
});

test("F015/F048 S040: role denial or unknown post-sweep status failure cannot repeatedly delete",async()=>{
 for(const lane of ["primary","private"]){
  for(const mode of ["statusDeniedAt","statusUnknownAt"]){
   const f=fixture(lane,{due:55,hard:0,[mode]:2}),run=tick(lane,f);
   const first=await run();
   assert.equal(first.status,"UNVERIFIED_RETENTION_STATUS_NO_REPLAY");
   assert.equal(first.removed,32);assert.equal(f.counts().reads,1);
   assert.equal((await run()).status,"EXPIRY_RECONCILIATION_REQUIRED_NO_REPLAY");
   assert.equal(f.counts().attempts,1);
  }
 }
});

test("F015/W067/S040: exact full primary backlog proof permits independent private expiry without certifying clean retention",async()=>{
 const f=fixture("primary",{due:257,hard:0}),r=await tick("primary",f,8)();
 assert.equal(r.status,"RETENTION_REMAINS");assert.equal(r.removed,256);assert.equal(r.dueCount,1);
 assert.equal(f.counts().reads,8);assert.equal(privateRetentionAfterVerifiedPrimary(r),true);
 assert.equal(privateRetentionAfterVerifiedPrimary({...r}),false,"copied aggregate is not custody proof");
 assert.equal(privateRetentionAfterVerifiedPrimary(JSON.parse(JSON.stringify(r))),false);
 assert.equal(Object.isFrozen(r),true);
 const priv=fixture("private",{due:1,hard:0}),controller=new AbortController(),receipts=[];
 const done=await runCollectorLanes({signal:controller.signal,wait:async()=>new Promise(resolve=>setImmediate(resolve)),lanes:{
  PRIMARY_RETENTION:{intervalMs:100,tick:async()=>r},
  PRIVATE_RETENTION:{intervalMs:100,tick:tick("private",priv)}
 },report:(lane,receipt)=>{receipts.push([lane,receipt.status]);if(lane==="PRIVATE_RETENTION"&&receipt.status==="NO_DUE_WORK")controller.abort()}});
 assert.equal(priv.counts().attempts,1);assert.equal(done.PRIMARY_RETENTION.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.ok(receipts.some(x=>x[0]==="PRIVATE_RETENTION"&&x[1]==="NO_DUE_WORK"));
});
test("F015/F048/S040: incomplete primary backlog accounting cannot admit private deletion",async()=>{
 for(const [config,max] of [[{due:257,hard:0,unbound:true},8],[{due:257,hard:0,inventoryDrift:true},8],[{due:257,hard:0,lostAck:true},8],[{due:257,hard:0},7]]){
  const f=fixture("primary",config),r=await tick("primary",f,max)();
  assert.equal(r.status,"RETENTION_REMAINS");assert.equal(privateRetentionAfterVerifiedPrimary(r),false,JSON.stringify(config));
 }
});

test("S040: a copied or fabricated clean primary census cannot authorize private expiry",async()=>{
 const f=fixture("primary",{due:0,hard:0}),r=await tick("primary",f,8)();
 assert.equal(r.status,"NO_DUE_WORK");assert.equal(privateRetentionAfterVerifiedPrimary(r),true);
 assert.equal(privateRetentionAfterVerifiedPrimary({...r}),false);
 const stop=new AbortController(),events=[];let privateCalls=0;
 await runCollectorLanes({signal:stop.signal,wait:async()=>new Promise(resolve=>setImmediate(resolve)),
  lanes:{PRIMARY_RETENTION:{intervalMs:10,tick:async()=>({...r})},
   PRIVATE_RETENTION:{intervalMs:10,tick:async()=>{privateCalls++;return {status:"NO_DUE_WORK"}}}},
  report:(name,v)=>{events.push([name,v.status]);if(name==="PRIVATE_RETENTION")stop.abort()}
 });
 assert.equal(privateCalls,0);
 assert.ok(events.some(([n,s])=>n==="PRIMARY_RETENTION"&&s==="PRIMARY_RETENTION_CENSUS_UNVERIFIED_NO_REPLAY"));
});
