// C+D/F015/S040: disposal-only PG16 restricted-role worker adapter.
// The existing owner schedules this callback. NO new cron, production
// schema/actor, provider request, deletion permission or replay fallback.
// This file is ONLY for tests against migrations/disposable/uv022_supplemental.sql.
const need=(ok,s)=>{if(!ok)throw Error("UV022_SUPPLEMENTAL_EXPIRY_FIXTURE_"+s)};
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const report=(status,rest={})=>Object.freeze({
 status,providerCalls:0,databaseWrites:0,releaseReady:false,...rest
});
const select="SELECT * FROM uv022_test.read_unclaimed_supplemental_expiry_status($1)";
const mutate="SELECT uv022_test.retire_unclaimed_supplemental_plans($1,$2) AS removed";
export function createDisposableSupplementalExpiryTick({
 readerPool,retentionPool,studyId,limit=32,signal
}){
 need(readerPool&&typeof readerPool.query==="function"&&
  retentionPool&&typeof retentionPool.query==="function"&&
  readerPool!==retentionPool&&typeof studyId==="string"&&
  /^[a-z0-9-]{3,80}$/.test(studyId)&&
  Number.isSafeInteger(limit)&&limit>=1&&limit<=64&&
  typeof signal?.aborted==="boolean","CONFIG");
 let running=false,unknownMutation=false;
 const snapshot=async()=>{
  const r=await readerPool.query(select,[studyId]);
  need(r?.rowCount===1&&r.rows?.length===1,"READ_RESULT");
  const v=r.rows[0];
  need(valid(v.due_count)&&typeof v.deletion_stop==="boolean"&&
   v.observed_at instanceof Date&&Number.isFinite(v.observed_at.getTime()),"READ_SHAPE");
  return Object.freeze({dueCount:v.due_count,deletionStop:v.deletion_stop,
   observedAtMs:v.observed_at.getTime()});
 };
 return async()=>{
  if(running)return report("SUPPLEMENTAL_EXPIRY_OVERLAP_HELD");
  if(unknownMutation)return report("SUPPLEMENTAL_EXPIRY_UNKNOWN_NO_REPLAY");
  if(signal.aborted)return report("SUPPLEMENTAL_EXPIRY_STOPPED");
  running=true;
  try{
   let before;
   try{before=await snapshot()}catch{return report("SUPPLEMENTAL_EXPIRY_STATUS_UNAVAILABLE")}
   if(before.deletionStop)return report("SUPPLEMENTAL_EXPIRY_STOP_HELD",{
    dueCount:before.dueCount,deletionStopUnresolved:true});
   if(signal.aborted)return report("SUPPLEMENTAL_EXPIRY_STOPPED",{
    dueCount:before.dueCount});
   if(before.dueCount===0)return report("NO_DUE_WORK",{
    dueCount:0,hardOverdue:0,removed:0,invalid:0});
   let ack;
   try{
    // One due-only mutation per tick; a missing ACK cannot be safely retried
    // even if no rows seem to remain after an independent read.
    const r=await retentionPool.query(mutate,[studyId,limit]);
    need(r?.rowCount===1&&r.rows?.length===1,"WRITE_RESULT");
    ack=r.rows[0].removed;
    need(valid(ack)&&ack<=limit,"WRITE_SHAPE");
   }catch{
    unknownMutation=true;
    return report("SUPPLEMENTAL_EXPIRY_UNKNOWN_NO_REPLAY",{
     initialHardOverdue:before.dueCount,deadlineEvidenceHold:true});
   }
   let after;
   try{after=await snapshot()}catch{
    unknownMutation=true;
    return report("SUPPLEMENTAL_EXPIRY_READBACK_UNVERIFIED_NO_REPLAY",{
     initialHardOverdue:before.dueCount,deadlineEvidenceHold:true});
   }
   if(after.observedAtMs<before.observedAtMs||after.deletionStop||
      after.dueCount>before.dueCount||before.dueCount-after.dueCount!==ack){
    unknownMutation=true;
    return report("SUPPLEMENTAL_EXPIRY_READBACK_UNVERIFIED_NO_REPLAY",{
     initialHardOverdue:before.dueCount,deadlineEvidenceHold:true});
   }
   return report(after.dueCount>0?"SUPPLEMENTAL_EXPIRY_REMAINS":
      "SUPPLEMENTAL_EXPIRY_VERIFIED",{
    removed:ack,databaseWrites:1,dueCount:after.dueCount,
    initialHardOverdue:before.dueCount,hardOverdue:after.dueCount,
    deadlineEvidenceHold:before.dueCount>0});
  }finally{running=false}
 };
}
