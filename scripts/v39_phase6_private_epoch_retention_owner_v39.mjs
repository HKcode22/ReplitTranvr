/** Owner-only private transport expiry. No provider, migration, or claim reset.
 * Review a redacted exact scope, then separately authorize the same scope.
 * Expired head closes its entire index chain so cleanup cannot resurrect an
 * older live revision. This explicitly includes earlier still-unexpired index
 * bytes (NOT still-live packet bytes). No physical backup/PITR certification.
 */
import pg from "pg";
import {createHash} from "node:crypto";
import {openSync,closeSync,fstatSync,readFileSync,constants} from "node:fs";
import {execFileSync} from "node:child_process";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {verifyP6AdvanceEpochRetirementMetadata} from "../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs";
import {retireLockedClosedIndexEpoch,readClosedIndexRetirementReceipt,readLockedP6OutcomeRetirementInventory,readLockedP6SourceTerminalInventory} from "./v39_phase6_closed_epoch_retirement_v39.mjs";
const P="phase6_private.frozen_native_packet_v39",I="phase6_private.signed_run_day_index_revision_v39",C="phase6_private.signed_run_day_epoch_claim_v39";
export const APPROVAL="DELETE_EXACT_REVIEWED_EXPIRED_PRIVATE_PACKETS_AND_CLOSE_EXPIRED_HEAD_INDEX_CHAINS_NO_PROVIDER";
const hold=s=>{throw Error("HOLD_P6_PRIVATE_EXPIRY_"+s);};
const date=x=>{const d=new Date(x);if(!Number.isFinite(d.getTime()))hold("INVALID_CLOCK");return d.toISOString();};
const maxPackets=25000,maxRevisions=31*1024;
async function identity(c){
 const r=(await c.query("SELECT current_database() db,current_user actor,session_user login,current_setting('server_version_num')::int ver,pg_is_in_recovery() replica,rolsuper,clock_timestamp() now FROM pg_roles WHERE rolname=current_user")).rows[0];
 if(!r||r.db!=="neondb"||r.actor!=="neondb_owner"||r.login!==r.actor||r.ver<160000||r.ver>=170000||r.replica!==false||r.rolsuper!==false)hold("EXACT_PG16_OWNER");
 const schema=(await c.query("SELECT count(*)::int n FROM pg_class WHERE oid=ANY(ARRAY[to_regclass($1),to_regclass($2),to_regclass($3)]) AND pg_get_userbyid(relowner)=current_user",[P,I,C])).rows[0];
 if(schema?.n!==3)hold("PRIVATE_SCHEMA_OR_OWNER_DRIFT");
 const guard=(await c.query("SELECT count(*)::int n FROM pg_constraint WHERE conrelid=$1::regclass AND conname LIKE 'p6_v0101_%' AND convalidated",[P])).rows[0];
 if(guard?.n!==4)hold("EXISTING_V0101_REQUIRED");
 return date(r.now);
}
// I254/T251 structural staging: recheck a separately signed closed epoch
// against ACTUAL immutable V0097/V0098 metadata under the existing expiry
// fence, not metadata supplied by the plan caller. No DELETE/COMMIT, new
// privilege, provider or CLI entrypoint. Actual live dependency closure
// and the restricted mutation/readback integration remain separate.
const uncertainExpiryClients=new WeakSet();
// A PostgreSQL connection has one transaction state. Concurrent reviews on
// the same client must not queue a second BEGIN or roll back a peer's locks.
const activeExpiryClients=new WeakSet();
const exactlyOne=(out,reason)=>{
 if(out?.rowCount!==1||!Array.isArray(out.rows)||out.rows.length!==1)hold(reason);
 return out.rows[0];
};
// These are actual locked database observations, not attestations that
// external workers have drained or that a retained packet is safe to delete.
// The existing independent retirement review remains binding.
function checkedDependencyCounts(row,names){
 if(!row||Object.keys(row).sort().join("|")!==names.slice().sort().join("|")||
    names.some(k=>!Number.isSafeInteger(row[k])||row[k]<0))
  hold("ADVANCE_DEPENDENCY_CENSUS_INVALID");
 return row;
}
async function readLockedPrivatePacketDependencies(c,review,observedAt){
 const row=checkedDependencyCounts(exactlyOne(await c.query(
  "SELECT count(*)::int AS private_packets, "+
  "count(*) FILTER (WHERE manifest_sha256<>$2)::int AS foreign_packets, "+
  "count(*) FILTER (WHERE retention_not_after_utc<=$3::timestamptz)::int AS due_packets, "+
  "count(*) FILTER (WHERE retention_not_after_utc>$3::timestamptz)::int AS retained_packets "+
  "FROM "+P+" WHERE run_day_index=$1",[review.runDayIndex,review.manifestSha256,observedAt]),
  "ADVANCE_DEPENDENCY_CENSUS_INVALID"),
  ["private_packets","foreign_packets","due_packets","retained_packets"]);
 if(row.due_packets+row.retained_packets!==row.private_packets||
    row.foreign_packets>row.private_packets)hold("ADVANCE_DEPENDENCY_CENSUS_INVALID");
 if(row.foreign_packets!==0)hold("ADVANCE_DEPENDENCY_FOREIGN_PACKET");
 return Object.freeze({packetCount:row.private_packets,duePacketCount:row.due_packets,
  retainedPacketCount:row.retained_packets,foreignPacketCount:row.foreign_packets});
}
// Optional next structural stage of the existing owner-only review. Fixed
// metadata columns and actual V0079/V0087/V0083 relations only. NOWAIT
// holds rather than waiting on an active writer. No raw bodies or flight IDs
// are returned. The V0083 outcome table has no study-day FK, so keep its
// manifest-wide denominator explicitly unattributed; never infer day
// closure from a zero or silently ignore a missing relation or source join.
// Count irreversible SOURCE reservations independently of dispatch windows;
// elapsed time or absent original binding cannot prove terminal HTTP outcome.
// Study OUTCOME reservation counts remain unattributed, not unsettled counts.
// This path is not scheduled, does not authorize deletion, and must not be
// invoked merely for a routine live-collection report; the closed-day
// review is a bounded owner operation for an actual retention deadline.
async function readLockedConsumerDependencies(c,review){
 await c.query("LOCK TABLE clean.phase5_fids_allowed_query_v39, clean.phase5_fids_original_binding_v39, "+
  "clean.phase5_fids_physical_attempt_v39, clean.phase5_cd_pre_task_v39, "+
  "clean.phase5_other_rest_reviewed_call_v39, clean.phase5_other_rest_physical_reservation_v39 IN SHARE MODE NOWAIT");
 const row=checkedDependencyCounts(exactlyOne(await c.query(
  "WITH task_scope AS MATERIALIZED (SELECT t.state,q.run_day_index FROM clean.phase5_cd_pre_task_v39 t "+
  "LEFT JOIN clean.phase5_fids_original_binding_v39 b ON b.population_query_id::text=t.source_population_query_id AND b.manifest_sha256=t.manifest_sha256 "+
  "LEFT JOIN clean.phase5_fids_allowed_query_v39 q ON q.query_digest=b.query_digest AND q.manifest_sha256=t.manifest_sha256 "+
  "WHERE t.manifest_sha256=$1 AND t.state IN ('READY','CLAIMED','WRITE_STARTED_UNKNOWN','QUARANTINED')), "+
  "source_scope AS MATERIALIZED (SELECT q.query_digest,q.last_reserved_attempt,a.reservation_sha256,a.manifest_sha256 AS attempt_manifest, "+
  "b.population_query_id,b.manifest_sha256 AS binding_manifest,b.query_digest AS binding_query "+
  "FROM clean.phase5_fids_allowed_query_v39 q "+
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
  "AND rest_category='OUTCOME_REST_UNIT_BUDGET') AS study_outcome_reservations",
  [review.manifestSha256,review.runDayIndex,review.accessNotAfterUtc]),"ADVANCE_CONSUMER_CENSUS_INVALID"),
  ["source_windows_after_closure","target_nonterminal_pre","unattributed_nonterminal_pre","target_quarantined_pre",
   "unattributed_quarantined_pre","study_outcome_windows_after_closure","target_source_reservations",
   "target_source_bound_reservations","target_source_unbound_reservations","target_source_ledger_drift","study_outcome_reservations"]);
 if(row.target_source_ledger_drift!==0||row.target_source_bound_reservations+row.target_source_unbound_reservations!==row.target_source_reservations)
  hold("ADVANCE_SOURCE_RESERVATION_LEDGER_DRIFT");
 return Object.freeze({sourceWindowsAfterClosure:row.source_windows_after_closure,targetNonterminalPre:row.target_nonterminal_pre,
  unattributedNonterminalPre:row.unattributed_nonterminal_pre,targetQuarantinedPre:row.target_quarantined_pre,
  unattributedQuarantinedPre:row.unattributed_quarantined_pre,studyOutcomeWindowsAfterClosure:row.study_outcome_windows_after_closure,
  targetSourceReservations:row.target_source_reservations,targetSourceBoundReservations:row.target_source_bound_reservations,
  targetSourceUnboundReservations:row.target_source_unbound_reservations,studyOutcomeReservations:row.study_outcome_reservations,
  postDayAttributionVerifiedHere:false,externalJobDrainVerifiedHere:false});
}
async function closedEpochUnderExpiryFence(c,args,apply=false){
 if(!c||typeof c.query!=="function"||uncertainExpiryClients.has(c))hold("ADVANCE_REVIEW_SESSION_UNAVAILABLE");
 if(activeExpiryClients.has(c))hold("ADVANCE_REVIEW_SESSION_BUSY");
 const review=args?.retirementWire?.review,pins=args?.retirementPins,revisions=args?.revisions;
 if((args?.includeConsumerCensus!==undefined&&typeof args.includeConsumerCensus!=="boolean")||
    (args?.includeOutcomeAttributionInventory!==undefined&&typeof args.includeOutcomeAttributionInventory!=="boolean")||
    (args?.includeOutcomeAttributionInventory===true&&(apply||args?.includeConsumerCensus!==true))||
    pins?.independentProspectiveRetirementReviewApproved!==true||
    !Number.isInteger(review?.runDayIndex)||review.runDayIndex<1||review.runDayIndex>31||
    review.runDayIndex!==pins.expectedRunDayIndex||
    !/^[a-f0-9]{64}$/.test(review.manifestSha256??"")||review.manifestSha256!==pins.expectedManifestSha256||
    !Number.isInteger(review.headRevision)||review.headRevision<1||review.headRevision>1024||
    !Array.isArray(revisions)||revisions.length!==review.headRevision||
    revisions.some(x=>!x||Object.keys(x).sort().join("|")!=="pins|publicKeyPem|wire"))
  hold("ADVANCE_REVIEW_EXACT_SCOPE");
 let begun=false,rolledBack=false,result,pending;
 activeExpiryClients.add(c);
 try{
  // Even a lost BEGIN acknowledgement requires one rollback attempt.
  begun=true;await c.query("BEGIN ISOLATION LEVEL READ COMMITTED READ WRITE");
  await c.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='3000ms'");
  const initial=await identity(c);
  const shared=exactlyOne(await c.query("SELECT pg_try_advisory_xact_lock_shared(390015,104) ok"),"ADVANCE_STOP_FENCE");
  if(shared.ok!==true)hold("ADVANCE_STOP_FENCE");
  const exclusive=exactlyOne(await c.query("SELECT pg_try_advisory_xact_lock(390015,106) ok"),"ADVANCE_EXPIRY_FENCE");
  if(exclusive.ok!==true)hold("ADVANCE_EXPIRY_FENCE");
  exactlyOne(await c.query("SELECT manifest_sha256 FROM clean.adb_phase6_authorization WHERE singleton_key AND manifest_sha256=$1 FOR SHARE NOWAIT",[review.manifestSha256]),"ADVANCE_MANIFEST");
  const stop=exactlyOne(await c.query("SELECT EXISTS(SELECT 1 FROM clean.adb_incident_stop WHERE cause='deletion' AND NOT resolved) stopped"),"ADVANCE_STOP_READ");
  if(stop.stopped!==false)hold("ADVANCE_DELETION_STOP");
  await c.query("LOCK TABLE "+P+", "+I+", "+C+" IN SHARE ROW EXCLUSIVE MODE NOWAIT");
  const claim=exactlyOne(await c.query("SELECT run_day_index FROM "+C+" WHERE run_day_index=$1",[review.runDayIndex]),"ADVANCE_IMMUTABLE_CLAIM");
  if(claim.run_day_index!==review.runDayIndex)hold("ADVANCE_IMMUTABLE_CLAIM");
  // No WHERE manifest filter: a foreign revision in this exact claimed
  // day must be seen and refused, never hidden from the full chain check.
  // SHA of the detached review is computed in SQL; no payload_bytes or
  // review_wire_bytes are returned to the caller.
  const out=await c.query("SELECT run_day_index,revision,previous_index_sha256,content_sha256,reviewed_code_sha,manifest_sha256,calendar_sha256,release_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,committed_at_utc,encode(sha256(review_wire_bytes),'hex') review_wire_sha256 FROM "+I+" WHERE run_day_index=$1 ORDER BY revision LIMIT 1025",[review.runDayIndex]);
  if(out?.rowCount!==review.headRevision||!Array.isArray(out.rows)||out.rows.length!==review.headRevision)hold("ADVANCE_INVENTORY_DRIFT");
  const last=exactlyOne(await c.query("SELECT clock_timestamp() now"),"ADVANCE_CLOCK");
  const observedDbClockUtc=date(last.now);
  if(observedDbClockUtc<initial)hold("ADVANCE_CLOCK_REGRESSED");
  result=verifyP6AdvanceEpochRetirementMetadata({revisions:revisions.map((x,i)=>({...x,row:out.rows[i]})),
   retirementWire:args.retirementWire,retirementPublicKeyPem:args.retirementPublicKeyPem,
   retirementPins:pins,observedDbClockUtc});
  const privatePacketCensus=await readLockedPrivatePacketDependencies(c,review,observedDbClockUtc);
  const databaseConsumerCensus=args.includeConsumerCensus===true?await readLockedConsumerDependencies(c,review):null;
  const outcomeAttributionInventory=args.includeOutcomeAttributionInventory===true?
   await readLockedP6OutcomeRetirementInventory(c,review,databaseConsumerCensus):undefined;
  const sourceTerminalInventory=args.includeOutcomeAttributionInventory===true&&databaseConsumerCensus.targetSourceUnboundReservations>0?
   await readLockedP6SourceTerminalInventory(c,review,databaseConsumerCensus):undefined;
  // A late verification cannot become an on-time retirement authorization.
  const end=date(exactlyOne(await c.query("SELECT clock_timestamp() now"),"ADVANCE_CLOCK").now);
  if(end<observedDbClockUtc||end>=result.physicalNotAfterUtc)hold("ADVANCE_FINAL_CLOCK");
  // Keep timing evidence at the final actual read, rather than claiming
  // that an earlier snapshot still has the same remaining cleanup margin.
  const remainingMs=Date.parse(result.physicalNotAfterUtc)-Date.parse(end);
  const marginMissed=remainingMs<result.minimumCleanupMarginSeconds*1000;
  result={...result,status:marginMissed?"CLOSED_EPOCH_URGENT_METADATA_RECHECK_NO_DELETE":"CLOSED_EPOCH_METADATA_RECHECK_NO_DELETE",
   observedDbClockUtc:end,remainingPhysicalMarginSeconds:Math.floor(remainingMs/1000),cleanupMarginMissedAtObservation:marginMissed,
   lockedExactMetadataReadVerified:true,privatePacketCensus,
   privatePacketCensusAtUtc:observedDbClockUtc,databaseConsumerCensus,
   ...(outcomeAttributionInventory===undefined?{}:{outcomeAttributionInventory,independentOutcomeDayAttributionStillRequired:true}),
   ...(sourceTerminalInventory===undefined?{}:{sourceTerminalInventory,independentSourceTerminalEvidenceStillRequired:true}),
   actualLockedDependencyClosureVerifiedHere:false,
   physicalDeletionAuthorizedHere:false,claimPreserved:true,databaseWrites:0,providerCalls:0};
  if(apply){
   // Reuse this exact locked transaction; a prior rolled-back review
   // cannot authorize mutation. Only the exact signed closed-apply owner
   // mode can request this mutation; it is not a scheduled provider path.
   pending=await retireLockedClosedIndexEpoch(c,args,result);
   begun=false;
   try{await c.query("COMMIT");pending={...pending,commitAcknowledged:true};}
   catch{uncertainExpiryClients.add(c);pending={...pending,commitAcknowledged:false};}
  }
 }finally{
  try{
   if(begun){
    try{await c.query("ROLLBACK");rolledBack=true;}
    catch{uncertainExpiryClients.add(c);hold("ADVANCE_ROLLBACK_UNACKNOWLEDGED");}
   }
  }finally{activeExpiryClients.delete(c);}
 }
 if(apply){if(!pending)hold("ADVANCE_COMMIT_UNVERIFIED_NO_RETRY");return pending;}
 if(!rolledBack||!result)hold("ADVANCE_REVIEW_UNVERIFIED");
 // Locks were released: this observation cannot authorize a later write.
 return Object.freeze({...result,locksReleased:true,transactionRolledBack:true});
}
export async function reviewP6ClosedEpochMetadataUnderExpiryFence(c,args){
 return closedEpochUnderExpiryFence(c,args);
}
/** Staged exact coupled retirement. Caller supplies independently reviewed
 * prospective plan and final signed closure; writer and idle read-only
 * owner sessions are distinct. Never retry an uncertain commit or readback.
 * Existing owner closed-apply mode may call this method with independently
 * reviewed exact input; no scheduled or restricted live actor is added.
 */
export async function applyP6ClosedEpochRetirementUnderExpiryFence(writer,reader,args){
 if(!reader||typeof reader.query!=="function"||writer===reader||
    uncertainExpiryClients.has(reader)||activeExpiryClients.has(reader)||!args?.finalClosureWire)
  hold("ADVANCE_INDEPENDENT_READBACK_REQUIRED");
 activeExpiryClients.add(reader);
 try{
  const pending=await closedEpochUnderExpiryFence(writer,{...args,includeConsumerCensus:true},true);
  try{
   const actual=await readClosedIndexRetirementReceipt(reader,pending);
   return {...actual,commitAcknowledged:pending.commitAcknowledged};
  }catch{uncertainExpiryClients.add(reader);hold("ADVANCE_COMMIT_OR_READBACK_UNVERIFIED_NO_RETRY");}
 }finally{activeExpiryClients.delete(reader);}
}
async function scope(c,cutoff){
 const packets=(await c.query("SELECT logical_path,run_day_index,content_sha256,retention_not_after_utc FROM "+P+" WHERE retention_not_after_utc <= $1::timestamptz ORDER BY logical_path LIMIT "+(maxPackets+1),[cutoff])).rows;
 const indexes=(await c.query("SELECT run_day_index,revision,content_sha256,retention_not_after_utc FROM "+I+" ORDER BY run_day_index,revision LIMIT "+(maxRevisions+1))).rows;
 const claims=(await c.query("SELECT run_day_index FROM "+C+" ORDER BY run_day_index")).rows.map(x=>x.run_day_index);
 if(packets.length>maxPackets||indexes.length>maxRevisions||claims.length>31)hold("SCOPE_TOO_LARGE");
 const byDay=new Map();
 for(const row of indexes){
  if(!claims.includes(row.run_day_index))hold("MISSING_IMMUTABLE_CLAIM");
  const rows=byDay.get(row.run_day_index)??[];
  if(row.revision!==rows.length+1)hold("NONCONTIGUOUS_REVISIONS");
  rows.push(row);byDay.set(row.run_day_index,rows);
 }
 const closing=[],remove=[];
 for(const [day,rows] of byDay){
  const expired=x=>date(x.retention_not_after_utc)<=cutoff;
  if(expired(rows.at(-1))){closing.push(day);remove.push(...rows);}
  else if(rows.some(expired))hold("LIVE_HEAD_WITH_EXPIRED_ANCESTOR");
 }
 const early=remove.filter(x=>date(x.retention_not_after_utc)>cutoff).length;
 const fingerprint=createHash("sha256").update(JSON.stringify({cutoff,packets,indexes:remove,claims})).digest("hex");
 return {cutoff,scopeSha256:fingerprint,expiredPackets:packets.length,closedDays:closing.length,indexRevisions:remove.length,earlierLiveIndexRevisionsRetired:early,claimsPreserved:claims.length};
}
export async function reviewPrivateExpiry(c,{cutoff,expectedScopeSha256,apply=false,approval}={}){
 if(!c||typeof c.query!=="function"||uncertainExpiryClients.has(c))hold("EXPIRY_SESSION_UNAVAILABLE");
 if(activeExpiryClients.has(c))hold("EXPIRY_SESSION_BUSY");
 if(apply&&(approval!==APPROVAL||!cutoff||!/^[a-f0-9]{64}$/.test(expectedScopeSha256??"")))hold("EXPLICIT_SCOPE_APPROVAL");
 activeExpiryClients.add(c);
 let tx=false;
 const rollback=async()=>{
  // One rollback attempt per transaction, including an uncertain BEGIN.
  // Never allow another review to reuse a client after a lost rollback ACK.
  tx=false;
  try{await c.query("ROLLBACK");}
  catch{uncertainExpiryClients.add(c);hold("EXPIRY_ROLLBACK_UNACKNOWLEDGED");}
 };
 try{
  tx=true;await c.query(apply?"BEGIN":"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='20000ms'");
  await c.query("SET LOCAL lock_timeout='3000ms'");
  if(apply)await c.query("LOCK TABLE "+P+", "+I+", "+C+" IN SHARE ROW EXCLUSIVE MODE");
  const now=await identity(c);
  const at=cutoff===undefined?now:date(cutoff);
  if(at>now)hold("FUTURE_CUTOFF");
  const plan=await scope(c,at);
  if(apply){
   if(plan.scopeSha256!==expectedScopeSha256)hold("REVIEWED_SCOPE_DRIFT");
   // Every expired-head day closes atomically, including older index bytes.
   // No deletion of an unexpired private packet or any epoch claim.
   const i=await c.query("DELETE FROM "+I+" WHERE run_day_index IN (SELECT DISTINCT ON (run_day_index) run_day_index FROM "+I+" x WHERE NOT EXISTS(SELECT 1 FROM "+I+" y WHERE y.run_day_index=x.run_day_index AND y.revision>x.revision) AND retention_not_after_utc <= $1::timestamptz)",[at]);
   const p=await c.query("DELETE FROM "+P+" WHERE retention_not_after_utc <= $1::timestamptz",[at]);
   if(i.rowCount!==plan.indexRevisions||p.rowCount!==plan.expiredPackets)hold("DELETE_COUNT_DRIFT");
   const after=await scope(c,at);
   if(after.indexRevisions!==0||after.expiredPackets!==0||after.claimsPreserved!==plan.claimsPreserved)hold("TRANSACTION_READBACK_DRIFT");
   try{await c.query("COMMIT");tx=false;}
   catch{uncertainExpiryClients.add(c);hold("COMMIT_UNKNOWN_NO_RETRY");}
  }else await rollback();
  return {status:apply?"PRIVATE_EXPIRY_COMMITTED_PRIMARY_ONLY_NO_GO":"PRIVATE_EXPIRY_REVIEW_ONLY_NO_GO",...plan,applied:apply,providerCalls:0,claimDeletes:0,backupOrPitrCertified:false,phase6PaidGo:false};
 }finally{
  try{if(tx)await rollback();}
  finally{activeExpiryClients.delete(c);}
 }
}
// Metadata-only private input, not a new review issuer or an authority to
// derive pins from a signature. The expected SHA must come from the actual
// independently reviewed bundle before invoking the command.
const closedModes=new Set(["closed-review","closed-apply"]);
const bundleLimit=16*1024*1024;
export function parseP6ClosedEpochOwnerBundle(bytes,expectedSha,mode){
 const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===k.slice().sort().join("|");
 if(!closedModes.has(mode)||!Buffer.isBuffer(bytes)||bytes.length<2||bytes.length>bundleLimit||
    !/^[a-f0-9]{64}$/.test(expectedSha??"")||createHash("sha256").update(bytes).digest("hex")!==expectedSha)
  hold("ADVANCE_OWNER_BUNDLE_DIGEST");
 let x;try{x=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}catch{hold("ADVANCE_OWNER_BUNDLE_SHAPE");}
 const base=["revisions","retirementWire","retirementPublicKeyPem","retirementPins"];
 const fields=mode==="closed-apply"?[...base,"finalClosureWire"]:base;
 const pem=v=>typeof v==="string"&&v.length<=4096&&/^-----BEGIN PUBLIC KEY-----\r?\n[\s\S]+-----END PUBLIC KEY-----\r?\n?$/.test(v);
 if(!exact(x,fields)||!exact(x.retirementWire,["review","signatureBase64"])||
    !pem(x.retirementPublicKeyPem)||!x.retirementPins||x.retirementPins.independentProspectiveRetirementReviewApproved!==true||
    !Array.isArray(x.revisions)||x.revisions.length<1||x.revisions.length>1024||
    x.revisions.length!==x.retirementWire.review?.headRevision||
    x.revisions.some(v=>!exact(v,["pins","publicKeyPem","wire"])||!pem(v.publicKeyPem)||!exact(v.wire,["review","signatureBase64"]))||
    (mode==="closed-apply"&&(!exact(x.finalClosureWire,["review","signatureBase64"])||!/^[a-f0-9]{64}$/.test(x.retirementPins.expectedPacketRightsReviewSha256??""))))
  hold("ADVANCE_OWNER_BUNDLE_SHAPE");
 return x;
}
function loadP6ClosedEpochOwnerBundle(e,mode){
 let fd;
 try{
  if(!e.P6_PRIVATE_ADVANCE_REVIEW_BUNDLE_FILE||typeof process.getuid!=="function")hold("ADVANCE_OWNER_PRIVATE_FILE");
  fd=openSync(e.P6_PRIVATE_ADVANCE_REVIEW_BUNDLE_FILE,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  const st=fstatSync(fd);
  if(!st.isFile()||st.uid!==process.getuid()||(st.mode&0o077)!==0||st.size<2||st.size>bundleLimit)hold("ADVANCE_OWNER_PRIVATE_FILE");
  const bytes=readFileSync(fd);
  return parseP6ClosedEpochOwnerBundle(bytes,e.P6_PRIVATE_ADVANCE_REVIEW_BUNDLE_SHA256,mode);
 }finally{if(fd!==undefined)closeSync(fd);}
}
// The ordinary broad expiry modes retain the existing local STOP-only
// admission. The separately signed exact closed-day modes already use
// nonblocking database fences, target-day dependency closure, exact main
// and endpoint pins, and independent commit readback. Their local process
// flags are not evidence that the target day's consumers are terminal;
// requiring unrelated SOURCE/POST to be stopped adds no such evidence.
// No change to actual production authorization, deletion STOP, clocks,
// owner identity or the signed closure required before any deletion.
export function admitP6PrivateExpiryOwnerMode(e,mode,argCount){
 const closed=closedModes.has(mode);
 if(!Number.isInteger(argCount)||argCount<2||argCount>3||
    (!["inventory","apply"].includes(mode)&&!closed)||e.GITHUB_ACTIONS==="true"||!e.DATABASE_URL||
    (!closed&&(e.ADB_AUTO_COLLECT!=="0"||e.V39_PHASE6_PROCESS_ARMED!=="0"||e.V39_PHASE6_OWNER_APPROVED!=="0"))||
    e.AERODATABOX_API_KEY||e.RAPIDAPI_KEY||e.AERODATABOX_WEBHOOK_SECRET||e.NODE_TLS_REJECT_UNAUTHORIZED==="0")hold("STOP_OWNER_ONLY");
 return {closed};
}
async function main(){
 const e=process.env,mode=process.argv[2]??"inventory";
 const {closed}=admitP6PrivateExpiryOwnerMode(e,mode,process.argv.length);
 const u=new URL(e.DATABASE_URL);
 if(!["postgres:","postgresql:"].includes(u.protocol)||decodeURIComponent(u.username)!=="neondb_owner"||u.pathname!=="/neondb"||
    !u.password||!u.hostname.endsWith(".neon.tech")||!["require","verify-full"].includes(u.searchParams.get("sslmode")??""))hold("EXISTING_NEON_OWNER_URL_REQUIRED");
 const ghEnv={...e};for(const k of ["DATABASE_URL","DATABASE_RUNTIME_URL","V39_DATABASE_RUNTIME_URL","P6_ADSB_LOL_API_KEY"])delete ghEnv[k];
 const cmd=(s,a)=>execFileSync(s,a,{env:ghEnv,encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:30000}).trim();
 const head=cmd("git",["rev-parse","HEAD"]);
 const assertMain=()=>{
  if(!/^[a-f0-9]{40}$/.test(head)||head!==e.P6_PRIVATE_EXPIRY_REVIEWED_MAIN||head!==cmd("git",["rev-parse","HEAD"])||
     head!==cmd("gh",["api","repos/HKcode22/ReplitTranvr/git/ref/heads/main","--jq",".object.sha"]))hold("EXACT_MAIN_PIN");
 };
 assertMain();
 let args,connectionString=e.DATABASE_URL;
 if(closed){
  // Same existing production endpoint and reviewed executable, not an
  // owner-supplied arbitrary host or staged executable. No credentials in gh.
  if(e.DATABASE_RUNTIME_URL||e.V39_DATABASE_RUNTIME_URL||e.P6_ADSB_LOL_API_KEY||u.hash||
     [...u.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k))||
     cmd("git",["status","--porcelain","--untracked-files=no"])||
     cmd("gh",["api","user","--jq",".login"])!=="HKcode22"||
     cmd("gh",["variable","get","P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA","-R","HKcode22/ReplitTranvr"])!==head||
     createHash("sha256").update(u.host.toLowerCase()+u.pathname).digest("hex")!==cmd("gh",["variable","get","P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256","-R","HKcode22/ReplitTranvr"]))
   hold("ADVANCE_OWNER_EXACT_ENDPOINT_OR_EXECUTABLE");
  args=loadP6ClosedEpochOwnerBundle(e,mode);
  u.searchParams.set("sslmode","verify-full");connectionString=u.toString();
 }
 const c=new pg.Client({connectionString,connectionTimeoutMillis:8000,query_timeout:40000,application_name:"p6_private_expiry_owner"});
 let reader;
 try{
  await c.connect();
  if(closed){
   if(mode==="closed-review"){
    assertMain();
    console.log(JSON.stringify(await reviewP6ClosedEpochMetadataUnderExpiryFence(c,{...args,includeConsumerCensus:true,includeOutcomeAttributionInventory:true})));
    return;
   }
   // Open the separate owner reader before mutation. Existing transaction
   // rechecks STOP, signed plan, exact locked inventory, final independent
   // closure, actual clocks and exact unchanged singleton authorization before DELETE.
   reader=new pg.Client({connectionString,connectionTimeoutMillis:8000,query_timeout:40000,application_name:"p6_private_expiry_owner_readback"});
   await reader.connect();assertMain();
   const result=await applyP6ClosedEpochRetirementUnderExpiryFence(c,reader,args);
   console.log(JSON.stringify(result));
   if(result.committedBeforePhysicalDeadlineVerified!==true)process.exitCode=2;
   return;
  }
  console.log(JSON.stringify(await reviewPrivateExpiry(c,mode==="apply"?{apply:true,cutoff:e.P6_PRIVATE_EXPIRY_CUTOFF,expectedScopeSha256:e.P6_PRIVATE_EXPIRY_SCOPE_SHA256,approval:e.P6_PRIVATE_EXPIRY_OWNER_APPROVAL}:{})));
 }finally{
  if(reader)await reader.end().catch(()=>{});
  await c.end().catch(()=>{});
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 main().catch(e=>{console.error(JSON.stringify({status:/^HOLD_P6_PRIVATE_EXPIRY_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P6_PRIVATE_EXPIRY_REDACTED_NO_RETRY"}));process.exitCode=2;});
