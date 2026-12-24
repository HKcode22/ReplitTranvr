// I254/T251 closed-epoch retirement on the existing owner transaction.
// This module exposes no scheduler or CLI. The caller must supply the existing
// authenticated trust pins, owner writer pool, and separate read-only pool.
// The ordinary restricted reader remains metadata-only and cannot reach here.
import {closedEpochScope,queryClosedEpoch,readLockedClosedEpochAuthority} from "./closed-epoch-scope.mjs";
import {
 readLockedP6OutcomeRetirementInventory,readLockedP6SourceTerminalInventory,
 retireLockedClosedIndexEpoch,readClosedIndexRetirementReceipt
} from "./closed-epoch-retirement.mjs";

const P="phase6_private.frozen_native_packet_v39";
const I="phase6_private.signed_run_day_index_revision_v39";
const C="phase6_private.signed_run_day_epoch_claim_v39";
const CONSUMERS=["clean.phase5_fids_allowed_query_v39","clean.phase5_fids_original_binding_v39",
 "clean.phase5_fids_physical_attempt_v39","clean.phase5_cd_pre_task_v39",
 "clean.phase5_other_rest_reviewed_call_v39","clean.phase5_other_rest_physical_reservation_v39"];
const HOLD=x=>{throw Error("UV022_EPOCH_RETIREMENT_"+x)};
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const count=x=>Number.isSafeInteger(x)&&x>=0;
const instant=x=>{const d=x instanceof Date?x:new Date(x);if(!Number.isFinite(d.getTime()))HOLD("DB_CLOCK");return d.toISOString()};
const one=(x,why)=>{if(x?.rowCount!==1||!Array.isArray(x.rows)||x.rows.length!==1)HOLD(why);return x.rows[0]};
const META="run_day_index,revision,previous_index_sha256,content_sha256,reviewed_code_sha,manifest_sha256,calendar_sha256,release_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,committed_at_utc";
const RETIREMENT_ROWS=`SELECT ${META},encode(sha256(review_wire_bytes),'hex') AS review_wire_sha256,review_wire_bytes FROM ${I} WHERE run_day_index=$1 ORDER BY revision LIMIT 1025`;

function trustMatchesReviewPins(trust,pins,runDay){
 return !!trust&&trust.independentStudyTrustPinsApproved===true&&
  trust.manifestSha256===pins?.expectedManifestSha256&&trust.calendarSha256===pins?.expectedCalendarSha256&&
  trust.releaseSha256===pins?.expectedReleaseSha256&&trust.rightsSha256===pins?.expectedRightsSha256&&
  Number.isInteger(pins?.expectedRunDayIndex)&&pins.expectedRunDayIndex===runDay&&trust.cycleNamespace===pins.expectedCycleNamespace;
}
function bindRevisionsToTrust(revisions,trust){
 if(!Array.isArray(revisions)||revisions.length<1||revisions.length>1024)HOLD("REVISION_SCOPE");
 return revisions.map(x=>{
  if(!x||!exact(x,["pins","publicKeyPem","wire"])||x.publicKeyPem!==trust.dayReviewerPublicKeyPem||
     !x.pins||x.pins.dayReviewerFingerprintSha256!==trust.dayReviewerFingerprintSha256||
     x.pins.expectedReaderSessionLogin!==trust.expectedReaderSessionLogin||
     x.pins.reviewedCodeSha!==trust.reviewedCodeSha||x.pins.manifestSha256!==trust.manifestSha256||
     x.pins.calendarSha256!==trust.calendarSha256||x.pins.releaseSha256!==trust.releaseSha256||
     x.pins.rightsSha256!==trust.rightsSha256||!x.wire||!exact(x.wire,["review","signatureBase64"]))HOLD("REVISION_TRUST_DRIFT");
  return {...x,pins:trust,publicKeyPem:trust.dayReviewerPublicKeyPem};
 });
}

const packetCensusSql=`SELECT count(*)::int AS private_packets,
 count(*) FILTER (WHERE manifest_sha256<>$2)::int AS foreign_packets,
 count(*) FILTER (WHERE retention_not_after_utc<=$3::timestamptz)::int AS due_packets,
 count(*) FILTER (WHERE retention_not_after_utc>$3::timestamptz)::int AS retained_packets
 FROM ${P} WHERE run_day_index=$1`;
async function readLockedPrivatePacketDependencies(c,plan,at,scope){
 const x=one(await queryClosedEpoch(c,packetCensusSql,[plan.runDayIndex,plan.manifestSha256,at],scope,'packet'),"PACKET_CENSUS");
 if(![x.private_packets,x.foreign_packets,x.due_packets,x.retained_packets].every(count)||
    x.due_packets+x.retained_packets!==x.private_packets||x.foreign_packets>x.private_packets||x.foreign_packets!==0)HOLD("PACKET_CENSUS");
 return Object.freeze({packetCount:x.private_packets,duePacketCount:x.due_packets,
  retainedPacketCount:x.retained_packets,foreignPacketCount:x.foreign_packets});
}

// Exact established V0079/V0087/V0083 consumers. NOWAIT preserves active
// collection; each nonzero/unattributed item remains a hold unless a signed
// terminal proof covers that precise immutable ledger row.
async function readLockedConsumerDependencies(c,plan,onStage=()=>{}){
 onStage("CONSUMER_TABLE_LOCKS");
 await c.query("LOCK TABLE "+CONSUMERS.join(", ")+" IN SHARE MODE NOWAIT");
 onStage("CONSUMER_DEPENDENCY_QUERY");
 const sql="WITH task_scope AS MATERIALIZED (SELECT t.state,q.run_day_index FROM clean.phase5_cd_pre_task_v39 t "+
  "LEFT JOIN clean.phase5_fids_original_binding_v39 b ON b.population_query_id::text=t.source_population_query_id AND b.manifest_sha256=t.manifest_sha256 "+
  "LEFT JOIN clean.phase5_fids_allowed_query_v39 q ON q.query_digest=b.query_digest AND q.manifest_sha256=t.manifest_sha256 "+
  "WHERE t.manifest_sha256=$1 AND t.state IN ('READY','CLAIMED','WRITE_STARTED_UNKNOWN','QUARANTINED')), "+
  "source_scope AS MATERIALIZED (SELECT q.query_digest,q.last_reserved_attempt,a.reservation_sha256,a.manifest_sha256 AS attempt_manifest, "+
  "b.population_query_id,b.manifest_sha256 AS binding_manifest,b.query_digest AS binding_query FROM clean.phase5_fids_allowed_query_v39 q "+
  "LEFT JOIN clean.phase5_fids_physical_attempt_v39 a ON a.query_digest=q.query_digest "+
  "LEFT JOIN clean.phase5_fids_original_binding_v39 b ON b.reservation_sha256=a.reservation_sha256 "+
  "WHERE q.manifest_sha256=$1 AND q.run_day_index=$2) "+
  "SELECT (SELECT count(*)::int FROM clean.phase5_fids_allowed_query_v39 q WHERE q.manifest_sha256=$1 AND q.run_day_index=$2 "+
  "AND q.state<>'STOPPED' AND q.hard_latest_dispatch_utc>$3::timestamptz) AS source_windows_after_closure, "+
  "(SELECT count(*)::int FROM task_scope WHERE run_day_index=$2 AND state<>'QUARANTINED') AS target_nonterminal_pre, "+
  "(SELECT count(*)::int FROM task_scope WHERE run_day_index IS NULL AND state<>'QUARANTINED') AS unattributed_nonterminal_pre, "+
  "(SELECT count(*)::int FROM task_scope WHERE run_day_index=$2 AND state='QUARANTINED') AS target_quarantined_pre, "+
  "(SELECT count(*)::int FROM task_scope WHERE run_day_index IS NULL AND state='QUARANTINED') AS unattributed_quarantined_pre, "+
  "(SELECT count(*)::int FROM clean.phase5_other_rest_reviewed_call_v39 WHERE manifest_sha256=$1 "+
  "AND rest_category='OUTCOME_REST_UNIT_BUDGET' AND hard_latest_dispatch_utc>$3::timestamptz) AS study_outcome_windows_after_closure, "+
  "(SELECT count(*)::int FROM source_scope WHERE reservation_sha256 IS NOT NULL) AS target_source_reservations, "+
  "(SELECT count(*)::int FROM source_scope WHERE reservation_sha256 IS NOT NULL AND population_query_id IS NOT NULL) AS target_source_bound_reservations, "+
  "(SELECT count(*)::int FROM source_scope WHERE reservation_sha256 IS NOT NULL AND population_query_id IS NULL) AS target_source_unbound_reservations, "+
  "(SELECT count(*)::int FROM source_scope WHERE (last_reserved_attempt=1)<>(reservation_sha256 IS NOT NULL) "+
  "OR (reservation_sha256 IS NOT NULL AND attempt_manifest IS DISTINCT FROM $1) "+
  "OR (population_query_id IS NOT NULL AND (binding_manifest IS DISTINCT FROM $1 OR binding_query IS DISTINCT FROM query_digest))) AS target_source_ledger_drift, "+
  "(SELECT count(*)::int FROM clean.phase5_other_rest_physical_reservation_v39 WHERE manifest_sha256=$1 "+
  "AND rest_category='OUTCOME_REST_UNIT_BUDGET') AS study_outcome_reservations";
 const x=one(await c.query(sql,[plan.manifestSha256,plan.runDayIndex,plan.accessNotAfterUtc]),"CONSUMER_CENSUS");
 const fields=["source_windows_after_closure","target_nonterminal_pre","unattributed_nonterminal_pre","target_quarantined_pre",
  "unattributed_quarantined_pre","study_outcome_windows_after_closure","target_source_reservations",
  "target_source_bound_reservations","target_source_unbound_reservations","target_source_ledger_drift","study_outcome_reservations"];
 if(Object.keys(x).sort().join("|")!==fields.slice().sort().join("|")||fields.some(k=>!count(x[k]))||
    x.target_source_ledger_drift!==0||x.target_source_bound_reservations+x.target_source_unbound_reservations!==x.target_source_reservations)
  HOLD("CONSUMER_CENSUS");
 return Object.freeze({sourceWindowsAfterClosure:x.source_windows_after_closure,targetNonterminalPre:x.target_nonterminal_pre,
  unattributedNonterminalPre:x.unattributed_nonterminal_pre,targetQuarantinedPre:x.target_quarantined_pre,
  unattributedQuarantinedPre:x.unattributed_quarantined_pre,studyOutcomeWindowsAfterClosure:x.study_outcome_windows_after_closure,
  targetSourceReservations:x.target_source_reservations,targetSourceBoundReservations:x.target_source_bound_reservations,
  targetSourceUnboundReservations:x.target_source_unbound_reservations,studyOutcomeReservations:x.study_outcome_reservations,
  postDayAttributionVerifiedHere:false,externalJobDrainVerifiedHere:false});
}

const writerIdentitySql="SELECT current_database() AS db,current_user AS actor,session_user AS login, "+
 "current_setting('server_version_num')::int AS ver,current_setting('transaction_read_only') AS ro, "+
 "pg_is_in_recovery() AS replica,rol.rolsuper AS super,rol.rolcanlogin AS login_enabled,clock_timestamp() AS now "+
 "FROM pg_roles rol WHERE rol.rolname=current_user";
async function ownerIdentity(c){
 const a=one(await c.query(writerIdentitySql),"OWNER_IDENTITY");
 if(a.db!=="neondb"||a.actor!=="neondb_owner"||a.login!==a.actor||a.ver<160000||a.ver>=170000||
    a.ro!=="off"||a.replica!==false||a.super!==false||a.login_enabled!==true)HOLD("OWNER_IDENTITY");
 const schema=one(await c.query("SELECT count(*)::int AS n FROM pg_class WHERE oid=ANY(ARRAY[to_regclass($1),to_regclass($2),to_regclass($3)]) AND pg_get_userbyid(relowner)=current_user",[P,I,C]),"OWNER_SCHEMA");
 const guard=one(await c.query("SELECT count(*)::int AS n FROM pg_constraint WHERE conrelid=$1::regclass AND conname LIKE 'p6_v0101_%' AND convalidated",[P]),"OWNER_GUARD");
 if(schema.n!==3||guard.n!==4)HOLD("OWNER_SCHEMA");
 return instant(a.now);
}

async function withOwnerSnapshot({writer,trust,verifyMetadata,verifyTrust,args,includeInventory,apply}){
 const runDay=args?.retirementWire?.review?.runDayIndex;
 let stage="PLAN_SCOPE",begun=false,rollbackAttempted=false,rollbackAck=false,result,pending,outcomeInventory,sourceInventory;
 try{
  if(!writer||typeof writer.query!=="function"||!trustMatchesReviewPins(trust,args?.retirementPins,runDay)||
     !sha(args.retirementPins.expectedManifestSha256)||args.retirementPins.expectedRightsSha256!==trust.rightsSha256||
     !exact(args.retirementWire,["review","signatureBase64"])||!Array.isArray(args.revisions))HOLD("PLAN_SCOPE");
  stage="TRUST_BINDING";
  const t=verifyTrust(trust),revisions=bindRevisionsToTrust(args.revisions,t);
  if(t.cycleNamespace!==trust.cycleNamespace)HOLD('CYCLE_SCOPE');
  const scope=closedEpochScope(t.cycleNamespace,t.manifestSha256);
  if(apply&&!args.finalClosureWire)HOLD("FINAL_CLOSURE_REQUIRED");
  stage="BEGIN";
  begun=true;await writer.query("BEGIN ISOLATION LEVEL READ COMMITTED READ WRITE");
  stage="TRANSACTION_TIMEOUTS";
  await writer.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='3000ms'");
  stage="OWNER_IDENTITY";
  const initial=await ownerIdentity(writer);
  stage="STOP_FENCE";
  if(one(await writer.query("SELECT pg_try_advisory_xact_lock_shared(390015,104) AS locked"),"STOP_FENCE").locked!==true)HOLD("STOP_FENCE");
  stage="EXPIRY_FENCE";
  if(one(await writer.query("SELECT pg_try_advisory_xact_lock(390015,106) AS locked"),"EXPIRY_FENCE").locked!==true)HOLD("EXPIRY_FENCE");
  stage="AUTHORIZATION_LOCK";
  if(scope)await readLockedClosedEpochAuthority(writer,scope,args.retirementPins.expectedCalendarSha256);
  else one(await writer.query("SELECT manifest_sha256 FROM clean.adb_phase6_authorization WHERE singleton_key AND manifest_sha256=$1 FOR SHARE NOWAIT",[args.retirementPins.expectedManifestSha256]),"MANIFEST_AUTHORITY");
  stage="DELETION_STOP_READ";
  if(one(await writer.query("SELECT EXISTS(SELECT 1 FROM clean.adb_incident_stop WHERE cause='deletion' AND NOT resolved) AS stopped"),"DELETION_STOP").stopped!==false)HOLD("DELETION_STOP");
  stage="PRIVATE_TABLE_LOCKS";
  await writer.query("LOCK TABLE "+P+", "+I+", "+C+" IN SHARE ROW EXCLUSIVE MODE NOWAIT");
  stage="IMMUTABLE_CLAIM_READ";
  const claim=one(await queryClosedEpoch(writer,"SELECT run_day_index FROM "+C+" WHERE run_day_index=$1",[runDay],scope,"claim"),"IMMUTABLE_CLAIM");
  if(claim.run_day_index!==runDay)HOLD("IMMUTABLE_CLAIM");
  stage="SIGNED_INDEX_READ";
  const got=await queryClosedEpoch(writer,RETIREMENT_ROWS,[runDay],scope,'index');
  if(got?.rowCount!==got?.rows?.length||got.rows.length!==revisions.length||got.rows.length<1||got.rows.length>1024)HOLD("INVENTORY_DRIFT");
  const dbRevisions=got.rows.map((row,i)=>{
   let wire;try{wire=JSON.parse(row.review_wire_bytes.toString("utf8"))}catch{HOLD("WIRE_SHAPE")}
   if(!Buffer.from(JSON.stringify(wire),"utf8").equals(row.review_wire_bytes))HOLD("WIRE_CANONICAL");
   const {review_wire_bytes,...metadata}=row;
   return {...revisions[i],wire,row:{...metadata,review_wire_sha256:row.review_wire_sha256}};
  });
  stage="DB_CLOCK";
  const observed=instant(one(await writer.query("SELECT clock_timestamp() AS now"),"DB_CLOCK").now);
  if(Date.parse(observed)<Date.parse(initial))HOLD("CLOCK_REGRESSED");
  stage="SIGNED_INDEX_VERIFY";
  result=verifyMetadata({revisions:dbRevisions,retirementWire:args.retirementWire,
   retirementPublicKeyPem:args.retirementPublicKeyPem,retirementPins:args.retirementPins,observedDbClockUtc:observed});
  stage="PACKET_CENSUS";
  const packetCensus=await readLockedPrivatePacketDependencies(writer,args.retirementWire.review,observed,scope);
  stage="CONSUMER_CENSUS";
  const consumerCensus=await readLockedConsumerDependencies(writer,args.retirementWire.review,value=>{stage=value});
  if(includeInventory){
   stage="OUTCOME_LEDGER_CENSUS";
   outcomeInventory=await readLockedP6OutcomeRetirementInventory(writer,args.retirementWire.review,consumerCensus);
   stage="SOURCE_LEDGER_CENSUS";
   if(consumerCensus.targetSourceUnboundReservations>0)
    sourceInventory=await readLockedP6SourceTerminalInventory(writer,args.retirementWire.review,consumerCensus);
  }
  stage="FINAL_CLOCK";
  const end=instant(one(await writer.query("SELECT clock_timestamp() AS now"),"FINAL_CLOCK").now);
  if(Date.parse(end)<Date.parse(observed)||Date.parse(end)>=Date.parse(result.physicalNotAfterUtc))HOLD("FINAL_CLOCK");
  const remaining=Math.floor((Date.parse(result.physicalNotAfterUtc)-Date.parse(end))/1000);
  result={...result,...(scope?{cycleNamespace:scope.cycleNamespace}:{}),status:remaining<result.minimumCleanupMarginSeconds?"CLOSED_EPOCH_URGENT_LOCKED_RECHECK_NO_DELETE":"CLOSED_EPOCH_LOCKED_RECHECK_NO_DELETE",
   observedDbClockUtc:end,remainingPhysicalMarginSeconds:remaining,cleanupMarginMissedAtObservation:remaining<result.minimumCleanupMarginSeconds,
   lockedExactMetadataReadVerified:true,privatePacketCensus:packetCensus,databaseConsumerCensus:consumerCensus,
   privatePacketCensusAtUtc:observed,privateExpiryFenceHeldHere:true,publicationTablesLockedHere:true,
   databaseConsumerTablesLockedHere:true,lockedDatabaseDependencyCensusVerifiedHere:true,
   actualLockedDependencyClosureVerifiedHere:false,physicalDeletionAuthorizedHere:false,claimPreserved:true,
   databaseWrites:0,providerCalls:0,phase6PaidGo:false};
  if(apply){
   stage="RETIREMENT_WRITE";
   pending=await retireLockedClosedIndexEpoch(writer,{...args,revisions:dbRevisions},result,value=>{stage=value});
   begun=false;
   stage="COMMIT";
   try{await writer.query("COMMIT");pending={...pending,commitAcknowledged:true}}
   catch{pending={...pending,commitAcknowledged:false}}
  }
 }catch(e){
  const message=String(e?.message??"");
  if(message.startsWith("HOLD_P6_PRIVATE_ADVANCE_")||message.startsWith("UV022_EPOCH_RETIREMENT_"))throw e;
  // Preserve the redacted public error while identifying only the fixed
  // internal boundary and broad SQLSTATE class. Never expose SQL text,
  // provider data, exact SQLSTATE or exception text.
  const sqlState=typeof e?.code==="string"&&/^[0-9A-Z]{5}$/.test(e.code)?e.code:null;
  const failureClass=sqlState===null?"UNKNOWN":sqlState==="42501"?"DATABASE_PRIVILEGE":
   sqlState.startsWith("42")?"DATABASE_SCHEMA":sqlState.startsWith("40")?"DATABASE_TRANSACTION":
   sqlState==="55P03"||sqlState==="57014"?"DATABASE_LOCK_OR_TIMEOUT":"DATABASE_OTHER";
  throw Error("UV022_EPOCH_RETIREMENT_STAGE_"+stage+"_"+failureClass);
 }finally{
  if(begun&&!rollbackAttempted){rollbackAttempted=true;
   try{await writer.query("ROLLBACK");rollbackAck=true;begun=false}
   catch{HOLD("ROLLBACK_UNACKNOWLEDGED_NO_REPLAY")}
  }
 }
 if(apply)return pending;
 if(!rollbackAck||!result)HOLD("REVIEW_UNVERIFIED");
 const view={...result,locksReleased:true,transactionRolledBack:true};
 if(outcomeInventory!==undefined)Object.defineProperty(view,"privateOutcomeAttribution",{value:outcomeInventory,enumerable:false});
 if(sourceInventory!==undefined)Object.defineProperty(view,"privateSourceTerminalInventory",{value:sourceInventory,enumerable:false});
 return Object.freeze(view);
}

export function createP6EpochRetirementRuntime({verifyMetadata,verifyTrust}){
 if(typeof verifyMetadata!=="function"||typeof verifyTrust!=="function")throw new TypeError("EPOCH_RETIREMENT_VERIFIER_REQUIRED");
 const run=async({writerPool,readerPool,trust,...args},apply)=>{
  if(!writerPool||typeof writerPool.connect!=="function"||apply&&(!readerPool||typeof readerPool.connect!=="function"||readerPool===writerPool))
   return Object.freeze({status:"EPOCH_RETIREMENT_POOL_SCOPE_HOLD_NO_DELETE",providerCalls:0,phase6PaidGo:false});
  let writer,reader,writerDiscard=apply,readerDiscard=false;
  try{
   writer=await writerPool.connect();
   const result=await withOwnerSnapshot({writer,trust,verifyMetadata,verifyTrust,args,
    includeInventory:!apply||args.includeOutcomeAttributionInventory===true,apply});
   if(!apply)return result;
   try{
    // A failed checkout occurs AFTER the retirement COMMIT attempt. It
    // cannot be reported as a pre-write hold or evidence of no deletion.
    reader=await readerPool.connect();
    const actual=await readClosedIndexRetirementReceipt(reader,result);
    const status=!actual.committedBeforePhysicalDeadlineVerified?
     "CLOSED_INDEX_RETIREMENT_COMMITTED_LATE_OR_UNVERIFIED":
     actual.independentRestrictedActorVerified===true?
      "CLOSED_INDEX_RETIREMENT_COMMITTED_PREDEADLINE_VERIFIED":
      "CLOSED_INDEX_RETIREMENT_COMMITTED_PREDEADLINE_RESTRICTED_ACTOR_UNVERIFIED";
    return Object.freeze({...actual,status,
     commitAcknowledged:result.commitAcknowledged,providerCalls:0,databaseWritesPossible:true,phase6PaidGo:false});
   }catch{
    readerDiscard=true;
    return Object.freeze({status:"EPOCH_RETIREMENT_COMMIT_OR_READBACK_UNKNOWN_NO_REPLAY",providerCalls:0,databaseWritesPossible:true,phase6PaidGo:false});
   }
  }catch(e){
   const message=String(e?.message??"");
   const failure=message.match(/^UV022_EPOCH_RETIREMENT_STAGE_([A-Z_]+)_(UNKNOWN|DATABASE_PRIVILEGE|DATABASE_SCHEMA|DATABASE_TRANSACTION|DATABASE_LOCK_OR_TIMEOUT|DATABASE_OTHER)$/);
   const status=message.startsWith("HOLD_P6_PRIVATE_ADVANCE_")||message.startsWith("UV022_EPOCH_RETIREMENT_")?
    "EPOCH_RETIREMENT_HOLD_NO_DELETE":"EPOCH_RETIREMENT_REDACTED_HOLD_NO_DELETE";
   return Object.freeze({status,...(failure?{failureStage:failure[1],failureClass:failure[2]}:{}),providerCalls:0,databaseWritesPossible:false,phase6PaidGo:false});
  }finally{
   if(reader)reader.release(readerDiscard);
   if(writer)writer.release(writerDiscard);
  }
 };
 return Object.freeze({review:x=>run(x,false),apply:x=>run(x,true)});
}
