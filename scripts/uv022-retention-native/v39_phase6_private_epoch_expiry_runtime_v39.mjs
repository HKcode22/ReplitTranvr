/** Bounded private epoch expiry transaction core, staged review only.
 * The production entrypoint must independently verify exact V0103/V0105
 * function bodies, grants, distinct restricted logins, endpoint and TLS.
 * No CLI, environment reads, provider, owner login, or scheduler here.
 */
const F="clean.phase6_private_epoch_expiry_";
const SHA=/^[a-f0-9]{64}$/;
const RUN=/^P6-PRIVATE-SWEEP-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const n=x=>Number.isSafeInteger(x)&&x>=0;
const hold=x=>{throw Error("HOLD_P6_PRIVATE_EXPIRY_RUNTIME_"+x);};
const STATUS=["duePackets","dueIndexes","expiredHeads","foreignDuePackets","foreignDueIndexes","claims"];
const RECEIPT=["packets","indexRevisions","earlierIndexRevisionsRetired","claimsPreserved","remainingDuePackets","remainingExpiredHeads"];
const clock=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));
async function ro(pool,sql,args){
 const c=await pool.connect();let poison=false;
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'");
  const z=await c.query(sql,args);
  if(z.rows.length!==1)hold("NO_UNIQUE_READBACK");
  return z.rows[0].v;
 }finally{
  try{await c.query("ROLLBACK");}catch{poison=true;}
  c.release(poison?Error("PRIVATE_READONLY_ROLLBACK_UNKNOWN"):undefined);
  if(poison)hold("READONLY_ROLLBACK_UNKNOWN");
 }
}
export const P6_PRIVATE_METADATA_PROFILE="V0108_RECOVERY_METADATA_ONLY";
// V0133 answers in V0108's shapes; it only counts more readbacks as metadata.
export const P6_PRIVATE_DERIVED_PROFILE="V0133_DERIVED_PROOF_METADATA";
export function privateExpiryDeadlineEvidence(v,profile="V0105"){
 if(!["V0105",P6_PRIVATE_METADATA_PROFILE].includes(profile)||STATUS.some(k=>!n(v?.[k])))hold("INVALID_DEADLINE_COUNTS");
 const metadata=profile===P6_PRIVATE_METADATA_PROFILE?v.dueOperationalMetadataPackets:0;
 if(!n(metadata)||metadata>v.duePackets)hold("INVALID_METADATA_COUNTS");
 return {dueOperationalMetadataPackets:metadata,deadlineDueObservedAtInitialRead:v.duePackets-metadata+v.dueIndexes+v.foreignDuePackets+v.foreignDueIndexes>0};
}
async function status(reader,m,profile){
 const v=await ro(reader,"SELECT "+F+"status_v39($1) v",[m]);
 if(!v||v.schema!==(profile===P6_PRIVATE_METADATA_PROFILE?"v39.phase6.private-epoch-expiry-status.v2":"v39.phase6.private-epoch-expiry-status.v1")||STATUS.some(k=>!n(v[k]))||
    v.claims>31||v.expiredHeads>v.claims||v.expiredHeads>v.dueIndexes||!clock(v.observedAtUtc)||
    typeof v.deletionStopUnresolved!=="boolean"||v.providerCalls!==0||v.databaseWrites!==0||
    v.backupOrPitrVerified!==false||v.phase6PaidGo!==false)hold("INVALID_STATUS");
 const evidence=privateExpiryDeadlineEvidence(v,profile);
 return {observedAtUtc:v.observedAtUtc,...Object.fromEntries(STATUS.map(k=>[k,v[k]])),...(profile===P6_PRIVATE_METADATA_PROFILE?{dueOperationalMetadataPackets:evidence.dueOperationalMetadataPackets}:{}),deletionStopUnresolved:v.deletionStopUnresolved};
}
function sweepReceipt(v,limit,profile){
 if(!v||v.schema!=="v39.phase6.private-epoch-expiry-sweep.v1"||
    v.status!=="PRIVATE_DUE_ONLY_IN_TX_NOT_COMMIT_PROOF"||!RUN.test(v.runId??"")||
    !clock(v.observedAtUtc)||RECEIPT.some(k=>!n(v[k]))||v.packets>limit||
    v.indexRevisions>1024||v.earlierIndexRevisionsRetired>v.indexRevisions||
    v.claimsPreserved>31||v.remainingExpiredHeads>v.claimsPreserved||
    v.providerCalls!==0||v.backupOrPitrVerified!==false||v.phase6PaidGo!==false)
  hold("INVALID_SWEEP_RESULT");
 if(profile===P6_PRIVATE_METADATA_PROFILE&&!n(v.hardDueAtSweep))hold("INVALID_SWEEP_HARD_COUNT");
 return {runId:v.runId,observedAtUtc:v.observedAtUtc,...Object.fromEntries(RECEIPT.map(k=>[k,v[k]])),...(profile===P6_PRIVATE_METADATA_PROFILE?{hardDueAtSweep:v.hardDueAtSweep}:{})};
}
async function independentReceipt(reader,m,r,profile){
 const v=await ro(reader,"SELECT "+F+"receipt_v39($1,$2) v",[m,r.runId]);
 if(!v||v.schema!=="v39.phase6.private-epoch-expiry-receipt.v1"||
    v.runId!==r.runId||v.providerCalls!==0||v.databaseWrites!==0||v.phase6PaidGo!==false||
    v.committedAggregateReceiptFound!==(r.packets+r.indexRevisions>0))
  hold("RECEIPT_MISMATCH");
 if(v.committedAggregateReceiptFound&&(v.observedAtUtc!==r.observedAtUtc||
    RECEIPT.some(k=>v[k]!==r[k])||(profile===P6_PRIVATE_METADATA_PROFILE&&v.hardDueAtSweep!==r.hardDueAtSweep)||v.backupOrPitrVerified!==false))hold("RECEIPT_MISMATCH");
}
async function stop(writer,reader,m,r,profile){
 try{
  const c=await writer.connect();let acknowledged=false;
  try{
   const z=await c.query("SELECT "+F+"stop_v39($1) v",[r.runId]);
   if(z.rows.length!==1||z.rows[0].v!==true)hold("STOP_NOT_ACKNOWLEDGED");
   acknowledged=true;
  }finally{
   // An unknown autocommit STOP outcome must never return the checkout
   // to the writer pool or cause a second STOP/sweep attempt.
   c.release(acknowledged?undefined:Error("PRIVATE_STOP_CONNECTION_OUTCOME_UNKNOWN"));
  }
  const readback=await status(reader,m,profile);
  if(readback.deletionStopUnresolved!==true||
     Date.parse(readback.observedAtUtc)<Date.parse(r.observedAtUtc))hold("STOP_NOT_READ_BACK");
 }catch{hold("STOP_UNVERIFIED_NO_REPLAY");}
 hold("STOP_RECORDED_NO_REPLAY");
}
async function one(writer,reader,m,limit,profile,assertConnectionHealthy,priorStatus,seenRunIds){
 const c=await writer.connect();let r,attempted=false,ack=false,poison=false;
 try{
  await c.query("BEGIN");
  await c.query("SET LOCAL statement_timeout='20000ms'; SET LOCAL lock_timeout='3000ms'");
  assertConnectionHealthy();
  const result=await c.query("SELECT "+F+"sweep_v39($1,$2) v",[m,limit]);
  if(!Array.isArray(result?.rows)||result.rows.length!==1)hold("SWEEP_RESULT_NOT_UNIQUE");
  r=sweepReceipt(result.rows[0]?.v,limit,profile);
  // The immutable day claims may grow through legitimate new publication,
  // but cannot disappear. The same aggregate sweep ID cannot certify two
  // transactions in this invocation. Refuse inconsistent observations
  // before COMMIT, without imposing a freeze on another lawful day.
  if(Date.parse(r.observedAtUtc)<Date.parse(priorStatus.observedAtUtc))hold("SWEEP_CLOCK_REGRESSED");
  if(r.claimsPreserved<priorStatus.claims)hold("SWEEP_IMMUTABLE_CLAIMS_REGRESSED");
  if(seenRunIds.has(r.runId))hold("SWEEP_DUPLICATE_RUN_ID");
  assertConnectionHealthy();
  attempted=true;await c.query("COMMIT");ack=true;
 }catch(e){
  if(!attempted){try{await c.query("ROLLBACK");}catch{poison=true;}throw e;}
 }finally{c.release(poison||attempted&&!ack?Error("PRIVATE_SWEEP_CONNECTION_OUTCOME_UNKNOWN"):undefined);}
 if(!r)hold("NO_BATCH_RESULT");
 try{
  if(!ack&&r.packets+r.indexRevisions===0)hold("ZERO_WORK_COMMIT_UNKNOWN");
  await independentReceipt(reader,m,r,profile);
 }catch{await stop(writer,reader,m,r,profile);}
 return {...r,commitAck:ack,independentAggregateReceiptVerified:r.packets+r.indexRevisions>0};
}
/** Run only AFTER exact separate actor/ACL/body authentication by the
 * reviewed production wrapper. Default read-only. No replay on unknown.
 * At most 4 invocations, each at most 128 packets + one 1024-revision epoch.
 * Actual production throughput and deadlines are NOT certified here.
 */
export async function runP6PrivateEpochExpiryCore({writer,reader,manifest,apply=false,limit=128,maxBatches=4,privateDeadlineProfile:requested="V0105",assertConnectionHealthy=()=>{}}){
 const privateDeadlineProfile=requested===P6_PRIVATE_DERIVED_PROFILE?P6_PRIVATE_METADATA_PROFILE:requested;
 if(!writer||!reader||writer===reader||!SHA.test(manifest??"")||
    typeof apply!=="boolean"||!n(limit)||limit<1||limit>128||
    !n(maxBatches)||maxBatches<1||maxBatches>4)hold("INVALID_SCOPE");
 if(!["V0105",P6_PRIVATE_METADATA_PROFILE].includes(privateDeadlineProfile))hold("INVALID_PRIVATE_DEADLINE_PROFILE");
 const before=await status(reader,manifest,privateDeadlineProfile);
 assertConnectionHealthy();
 // Due at the signed retention_not_after boundary is evidence requiring
 // deadline review even if a later recovery sweep clears everything.
 // Do not report deletion recovery as on-time physical retention.
 const base={before,...privateExpiryDeadlineEvidence(before,privateDeadlineProfile),
  providerCalls:0,backupOrPitrVerified:false,completeRetentionDeploymentVerified:false,phase6PaidGo:false};
 if(!apply)return {...base,status:"PRIVATE_EXPIRY_VERIFY_ONLY_NO_WRITES",databaseWrites:0};
 if(before.deletionStopUnresolved)hold("DELETION_STOP");
 const receipts=[],seenRunIds=new Set();let current=before,deadlineDueObservedAtReadback=false;
 for(let i=0;i<maxBatches&&(current.duePackets||current.dueIndexes);i++){
  assertConnectionHealthy();
  const r=await one(writer,reader,manifest,limit,privateDeadlineProfile,assertConnectionHealthy,current,seenRunIds);
  receipts.push(r);seenRunIds.add(r.runId);
  const next=await status(reader,manifest,privateDeadlineProfile);
  // A successful receipt plus an older readback is not a fresh zero-due
  // census. The committed batch is not replayed. Stop this invocation.
  if(Date.parse(next.observedAtUtc)<Date.parse(r.observedAtUtc))hold("POST_SWEEP_READBACK_CLOCK_REGRESSED_NO_REPLAY");
  // An independently acknowledged deletion receipt is not proof that the
  // immutable epoch fence still exists at a later read. Never turn a lower
  // claim count into a green zero-due report or replay a committed batch.
  if(next.claims<r.claimsPreserved)hold("POST_SWEEP_IMMUTABLE_CLAIMS_REGRESSED_NO_REPLAY");
  current=next;
  // Another authorized cleanup can remove a hard-due row between our
  // readback and the next sweep. Preserve the actual earlier observation
  // even when the final census is zero and no sweep reports that row.
  deadlineDueObservedAtReadback||=privateExpiryDeadlineEvidence(current,privateDeadlineProfile).deadlineDueObservedAtInitialRead;
  if(current.deletionStopUnresolved)hold("DELETION_STOP_AFTER_SWEEP");
  if(r.packets+r.indexRevisions===0){
   // A different admitted sweep can clear the original due set before
   // this locked transaction observes it. The subsequent fresh status
   // may then observe new due rows. Do not strand these until another
   // scheduler wake if the acknowledged zero-work transaction actually
   // saw an empty local due set, and the DB clock strictly advanced.
   // This is a fresh due-only batch within the original four-batch bound,
   // never a retry of unknown COMMIT or a foreign/blocked deletion.
   const freshLocalDue=current.duePackets+current.dueIndexes>0;
   const cleanZero=r.commitAck===true&&r.independentAggregateReceiptVerified===false&&
    r.remainingDuePackets===0&&r.remainingExpiredHeads===0&&
    (privateDeadlineProfile!==P6_PRIVATE_METADATA_PROFILE||r.hardDueAtSweep===0);
   if(!freshLocalDue||!cleanZero||Date.parse(current.observedAtUtc)<=Date.parse(r.observedAtUtc)||
      current.foreignDuePackets+current.foreignDueIndexes>0)break;
  }
 }
 const due=current.duePackets+current.dueIndexes+current.foreignDuePackets+current.foreignDueIndexes;
 return {...base,status:due?"PRIVATE_EXPIRY_BACKLOG_REMAINS":"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED",
  after:current,receipts,deadlineDueObservedAtReadback,...(privateDeadlineProfile===P6_PRIVATE_METADATA_PROFILE?{deadlineDueObservedDuringSweep:receipts.some(r=>r.hardDueAtSweep>0)}:{}),databaseWritesPossible:receipts.some(r=>r.packets+r.indexRevisions>0)};
}
