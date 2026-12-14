/** Fixed metadata only; no exception messages, queries, identifiers or DSNs. */
const STAGES=new Set(["PROOF_RESOLVER_OPEN","CODE_LINEAGE","RELEASE_ADMISSION","READ_DUE_ROSTERS","ROSTER_IDENTITY_CHECK","WORKER_POOL_SETUP","SIGNED_WORKER_EXECUTION","WORKER_POOL_CLOSE","PROOF_RESOLVER_CLOSE"]);
export function classifyP6CurrentPreFailure(stage,error){
 const code=error&&typeof error==="object"?error.code:undefined;
 const category=code==="57014"?"DB_QUERY_CANCELLED_OR_TIMEOUT":code==="55P03"?"DB_LOCK_UNAVAILABLE":code==="40001"?"DB_SERIALIZATION_CONFLICT":code==="40P01"?"DB_DEADLOCK":code==="42501"?"DB_PERMISSION_DENIED":typeof code==="string"&&/^08[A-Z0-9]{3}$/.test(code)?"DB_CONNECTION_FAILURE":["ETIMEDOUT","ECONNRESET","ECONNREFUSED","EPIPE"].includes(code)?"TRANSPORT_FAILURE":"UNCLASSIFIED_REDACTED";
 return {status:"HOLD_P6_CURRENT_PRIVATE_LATER_PRE_REDACTED_NO_REPLAY",stage:STAGES.has(stage)?stage:"UNKNOWN_STAGE",category,providerCalls:0,commitOutcomeInferred:false,replayAuthorized:false};
}

// The existing tick previously discarded the caught error after the write
// marker. Emit only fixed categories, never messages, task IDs, SQL or data.
// These diagnostic categories cannot grant retry or infer a commit outcome.
const TASK_STAGES=new Set(["PACKET_BINDING","CONDITIONAL_SCOPE","P7_POLICY","SUPPLEMENTAL_FEATURE_ADMISSION","STAGE14_PERMIT_PREFLIGHT","STAGE14","P7_READBACK","INDEPENDENT_SNAPSHOT_READBACK","QUEUE_ACK"]);
const STAGE14_POSTCOMMIT_BOUNDARIES=new Map([
 ["P5_STAGE14_COMMIT_ACK_UNCERTAIN","COMMIT_ACK_UNCERTAIN"],
 ["P5_STAGE14_SNAPSHOT_READBACK_UNVERIFIED","SNAPSHOT_READBACK_UNVERIFIED"],
 ["P5_STAGE14_PACKET_B_READBACK_UNVERIFIED","PACKET_B_READBACK_UNVERIFIED"],
 ["P5_STAGE14_RESULT_FINALIZATION_UNVERIFIED","RESULT_FINALIZATION_UNVERIFIED"]
]);
const STAGE14_HOLDS=new Map([
 ["REFUSED_P5_STAGE14_PRE_MISSED_OWN_FLIGHT_PRE_CUTOFF_NO_BACKFILL","CUTOFF_ELAPSED"],
 ["REFUSED_P5_STAGE14_PRE_PRE_COMMIT_MARGIN_NOT_PROTECTED","COMMIT_MARGIN_EXHAUSTED"],
 ["REFUSED_P5_STAGE14_PRE_FLIGHT_PRE_NOT_YET_DUE","NOT_YET_DUE"],
 ["REFUSED_P5_STAGE14_PRE_PRE_WRITE_CLOCK_REGRESSION","CLOCK_REGRESSION"],
 ["P5_CD_V0088_LEASE_SOURCE_OR_CUTOFF_FENCE_FAILED","LEASE_SOURCE_OR_CUTOFF_FENCE"],
 ["REFUSED_P5_STAGE14_PRE_V0088_REAL_QUEUE_SAME_TX_PROOF_NOT_VERIFIED","LEASE_SOURCE_OR_CUTOFF_FENCE"],
 ["REFUSED_P5_STAGE14_PRE_SOURCE_CLOCK_STALE_RIGHTS_OR_CUTOFF_INVALID","SOURCE_CLOCK_RIGHTS_OR_CUTOFF"],
 ["REFUSED_P5_STAGE14_PRE_NO_UNIQUE_PERSISTED_T24_WITNESS_AND_SNAPSHOT","T24_WITNESS_MISSING"],
 ["REFUSED_P5_STAGE14_PRE_POST_COMMIT_PROOF_MISSING_OR_AMBIGUOUS_QUARANTINE_NO_RETRY","POST_COMMIT_PROOF_UNRESOLVED"],
 ["REFUSED_P5_STAGE14_PRE_PRE_ROLLBACK_UNACKNOWLEDGED_QUARANTINE","ROLLBACK_UNACKNOWLEDGED"],
 ["REFUSED_P5_STAGE14_PRE_SERIALIZATION_ROLLBACK_UNACKNOWLEDGED_QUARANTINE","ROLLBACK_UNACKNOWLEDGED"],
 ["REFUSED_P5_STAGE14_PRE_COMMIT_40001_ROLLBACK_UNACKNOWLEDGED_QUARANTINE","ROLLBACK_UNACKNOWLEDGED"],
 ["REFUSED_P5_STAGE14_PRE_EXISTING_PRE_NEVER_OVERWRITE_OR_RETCON","EXISTING_PRE_CONFLICT"]
]);
// Existing bounded tick refusal codes; exact stage and message only.
const TICK_HOLDS=new Map([
 [
  "PACKET_BINDING:REFUSED_P5_CD_GH_TICK_CLAIMED_TASK_MISSING_IN_SIGNED_ROSTER",
  "CLAIMED_TASK_NOT_IN_SIGNED_ROSTER"
 ],
 [
  "PACKET_BINDING:REFUSED_P5_CD_GH_TICK_QUEUE_TASK_AND_FROZEN_PERMIT_IDENTITY_MISMATCH",
  "QUEUE_PERMIT_IDENTITY_MISMATCH"
 ],
 [
  "PACKET_BINDING:REFUSED_P5_CD_GH_TICK_QUEUE_CUTOFF_OR_NATIVE_T_CHANGED",
  "QUEUE_CUTOFF_OR_NATIVE_T_DRIFT"
 ],
 [
  "P7_POLICY:REFUSED_P5_CD_GH_TICK_PHASE5_CANARY_CANNOT_USE_PHASE6_PRESERVATION_RESOLVER",
  "PRESERVATION_RESOLVER_WRONG_MODE"
 ],
 [
  "P7_POLICY:REFUSED_P5_CD_GH_TICK_PHASE6_P7_PRESERVATION_RESOLVER_REQUIRED_BEFORE_QUEUE",
  "PRESERVATION_RESOLVER_MISSING"
 ],
 [
  "P7_POLICY:REFUSED_P5_CD_GH_TICK_P7_PRESERVATION_PROOF_WRONG_EXACT_PACKET",
  "PRESERVATION_PROOF_PACKET_MISMATCH"
 ],
 [
  "STAGE14_PERMIT_PREFLIGHT:REFUSED_P5_CD_GH_TICK_ORIGINAL_STAGE14_REVIEWED_NATIVE_T_CHANGED",
  "REVIEWED_NATIVE_T_DRIFT"
 ],
 [
  "INDEPENDENT_SNAPSHOT_READBACK:REFUSED_P5_CD_GH_TICK_ORIGINAL_STAGE14_DURABLE_PRE_RESULT_NOT_ACCEPTED",
  "STAGE14_RESULT_NOT_ACCEPTED"
 ],
 [
  "INDEPENDENT_SNAPSHOT_READBACK:REFUSED_P5_CD_GH_TICK_INDEPENDENT_SNAPSHOT_READBACK_NOT_UNIQUE",
  "SNAPSHOT_READBACK_NOT_UNIQUE"
 ],
 [
  "INDEPENDENT_SNAPSHOT_READBACK:REFUSED_P5_CD_GH_TICK_INDEPENDENT_SNAPSHOT_IDENTITY_SOURCE_OR_CUTOFF_DRIFT",
  "SNAPSHOT_IDENTITY_SOURCE_OR_CUTOFF_DRIFT"
 ],
 [
  "INDEPENDENT_SNAPSHOT_READBACK:REFUSED_P5_CD_GH_TICK_POSTCOMMIT_DB_TIMESTAMP_MISSING",
  "POSTCOMMIT_DB_TIMESTAMP_MISSING"
 ]
]);
export function classifyP6CurrentPreTaskFailure(stage,error){
 const safe=TASK_STAGES.has(stage)?stage:"UNKNOWN_TASK_STAGE";
 const code=error&&typeof error==="object"?error.code:undefined;
 const msg=error instanceof Error?error.message:undefined;
 const confirmed=code==="P5_STAGE14_PRECOMMIT_40001_ABORT_CONFIRMED"?"PRECOMMIT_SERIALIZATION_ABORT_REPORTED":
  code==="P5_STAGE14_COMMIT_40001_ABORT_CONFIRMED"?"COMMIT_SERIALIZATION_ABORT_REPORTED":
  code==="P5_STAGE14_IDENTITY_LOCK_55P03_ABORT_CONFIRMED"?"IDENTITY_LOCK_ABORT_REPORTED":undefined;
 const fallback=classifyP6CurrentPreFailure("SIGNED_WORKER_EXECUTION",error).category;
 const stage14=safe==="STAGE14"||safe==="STAGE14_PERMIT_PREFLIGHT";
 const exactTick=typeof msg==="string"?TICK_HOLDS.get(safe+":"+msg):undefined;
 const postCommit=safe==="STAGE14"&&msg==="REFUSED_P5_STAGE14_PRE_POST_COMMIT_PROOF_MISSING_OR_AMBIGUOUS_QUARANTINE_NO_RETRY"?STAGE14_POSTCOMMIT_BOUNDARIES.get(code):undefined;
 const category=exactTick??(stage14?((safe==="STAGE14"?confirmed:undefined)??postCommit??STAGE14_HOLDS.get(msg)??fallback):
  safe==="SUPPLEMENTAL_FEATURE_ADMISSION"&&msg==="REFUSED_P5_CD_GH_TICK_SUPPLEMENTAL_FEATURES_NOT_APPROVED_BEFORE_QUEUE_WRITE_START"?"REVIEWED_FEATURE_RELEASE_NOT_ENABLED":
  safe==="P7_READBACK"&&msg==="REFUSED_P5_CD_GH_TICK_P7_DURABLE_PRE_READBACK_NOT_VERIFIED_NO_ACK"?"P7_PROOF_NOT_VERIFIED":
  safe==="QUEUE_ACK"&&msg==="REFUSED_P5_CD_GH_TICK_POSTCOMMIT_QUEUE_ACK_UNCERTAIN"?"NOT_ACKNOWLEDGED":fallback);
 return safe+":"+category;
}

/** The caller has already verified disjoint original flight/horizon rosters.
 * Only a confirmed writer rollback can isolate a HOLD to its own lane.
 * That lane still stops, its task remains unknown for queue custody, and
 * no task is re-claimed here. Unrecognized or malformed reports stop peers. */
export function canContinueIndependentLaterPreLanes(report){
 if(!report||report.schema!=="v39.phase5.cd-gh-bounded-pre-tick.v1"||
    report.status!=="HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY"||
    !Number.isSafeInteger(report.claimed)||report.claimed<1||report.claimed>2||
    !Array.isArray(report.results)||report.results.length!==report.claimed||
    !Array.isArray(report.reaped)||report.reaped.length!==0||
    report.providerCalls!==0||report.paidProviderCalls!==0||report.tasksEnqueued!==0||
    report.independentScientificFreezeGranted!==false||report.phase6PaidGoGrantedByTick!==false)return false;
 const seen=new Set();let verified=0,isolated=0;
 for(const row of report.results){
  if(!row||typeof row.taskId!=="string"||!/^\d{1,24}$/.test(row.taskId)||seen.has(row.taskId))return false;
  seen.add(row.taskId);
  if(row.result==="VERIFIED_ON_TIME"&&row.confirmedStage14SerializationAbort===undefined&&row.confirmedStage14IdentityLockAbort===undefined){verified++;continue;}
  if(row.result==="WRITE_STARTED_UNKNOWN_NO_AUTORETRY"&&row.confirmedStage14SerializationAbort===true&&row.confirmedStage14IdentityLockAbort===undefined&&
     ["STAGE14:PRECOMMIT_SERIALIZATION_ABORT_REPORTED","STAGE14:COMMIT_SERIALIZATION_ABORT_REPORTED"].includes(row.failureCategory)){isolated++;continue;}
  if(row.result==="WRITE_STARTED_UNKNOWN_NO_AUTORETRY"&&row.confirmedStage14IdentityLockAbort===true&&row.confirmedStage14SerializationAbort===undefined&&
     row.failureCategory==="STAGE14:IDENTITY_LOCK_ABORT_REPORTED"){isolated++;continue;}
  return false;
 }
 return isolated>0&&verified===report.verified;
}
