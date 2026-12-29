// Existing V0092/V0087 queue and actual V0088 + Packet B writer.
// No direct task DML, new queue, signing, provider, grant or timing activation.
// The protected caller supplies independently authenticated packets and,
// optionally, the existing V0124 prospective profile pins. Exact installed
// SQL matching is required. No new approval or historic window change.
import {createHash} from "node:crypto";
import {validWorkerStatus} from "./worker.mjs";
import {productionActors,restrictedSessionDatabaseMatches} from "./roles.mjs";
import {snapshotWorkerReceipt,captureReviewedPreSupplementalRows,copyBoundedSourceBytes} from "./receipt.mjs";
import {readProductionEnrollmentPacket,prepareProductionPreMaterial,discardedTransaction} from "./production.mjs";
import {createPreFieldProofVerifier,PRE_SOURCE_SLOT_COUNTS,readPreProofBatchWithinWindow,readPreWitnessAdmissionWithinWindow,readOptionalPreSupplementalWithinWindow} from "./pre.mjs";
import {suppliedHere} from "./derived-features.mjs";
import {noteRecord} from "./extended-features.mjs";
import {bindProspectiveExecutionProfile,preExecutionWindowMs,prospectiveExecutionProfileArgs} from "./policy.mjs";
import {loadPacketBPolicy,buildCanonicalPreFragment,validateSelectedPreVector,writeClaimedCanonicalPreInTransaction,readClaimedCanonicalSnapshot,readCanonicalCommittedPre,researchDigest} from "./packet.mjs";
const PRE=productionActors.PRE.group,LOGIN=productionActors.PRE.login,P7=productionActors.FRAGMENT_READER.login,QOWNER="phase5_cd_queue_function_owner_v39";
const WITNESS=productionActors.WITNESS.group,WLOGIN=productionActors.WITNESS.login,WTABLE="clean.phase5_t24_postcommit_witness_v39";
const CLAIM="clean.phase5_cd_claim_signed_roster_v39(text[],text[],text,integer,integer)",START="clean.phase5_cd_mark_write_started_v39(bigint,text,bigint)",ACK="clean.phase5_cd_ack_verified_v39(bigint,text,bigint,bigint,text)",GENERIC="clean.phase5_cd_claim_due_v39(text,integer,integer)";
const PROSPECTIVE="clean.phase5_cd_claim_signed_roster_prospective_v39(text[],text[],text,text,text,text,text,text,integer,integer)",MATCH="clean.phase5_cd_pre_timing_profile_matches_v39(text,text,text,text,text)";
const horizons=["T-24h","T-6h","T-90m"],sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[1-9][0-9]{0,18}$/.test(x);
export {readOptionalPreSupplementalWithinWindow} from "./pre.mjs";
// Only exact readback-source counts from a verified 16-slot vector qualify.
// Invalid, inherited, hidden or accessor-backed telemetry is unreported,
// never invented as observed coverage or a reason to replay PRE.
function snapshotSourceFamilyCoverage(raw,observed,missing){
 try{
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(raw)))return null;
  const src=Object.getOwnPropertyDescriptors(raw),keys=Reflect.ownKeys(src),names=Object.keys(PRE_SOURCE_SLOT_COUNTS);
  if(keys.length!==names.length||keys.some(k=>typeof k!=="string"||!names.includes(k)))return null;
  let found=0,absent=0;const copy={};
  for(const name of names){
   const d=src[name],row=d?.value;
   if(!d?.enumerable||!Object.hasOwn(d,"value")||!row||typeof row!=="object"||Array.isArray(row)||
    ![Object.prototype,null].includes(Object.getPrototypeOf(row)))return null;
   const fields=Object.getOwnPropertyDescriptors(row);
   if(Reflect.ownKeys(fields).length!==2||!["observedSlots","missingSlots"].every(k=>
    fields[k]?.enumerable===true&&Object.hasOwn(fields[k],"value")&&
    Number.isSafeInteger(fields[k].value)&&fields[k].value>=0&&
    fields[k].value<=PRE_SOURCE_SLOT_COUNTS[name]))return null;
   const a=fields.observedSlots.value,b=fields.missingSlots.value;
   if(a+b!==PRE_SOURCE_SLOT_COUNTS[name])return null;
   found+=a;absent+=b;copy[name]={observedSlots:a,missingSlots:b};
  }
  return found===observed&&absent===missing?copy:null;
 }catch{return null}
}
const emptySourceFamilyCoverage=()=>Object.fromEntries(Object.keys(PRE_SOURCE_SLOT_COUNTS).map(k=>[k,{observedSlots:0,missingSlots:0}]));
// T6 physical-primary coverage must not inherit an observed T24/T90 peer.
// Legacy test leases with no trusted horizon remain explicitly unattributed.
const emptyFullSourceByHorizon=()=>Object.fromEntries([...horizons,"UNATTRIBUTED"].map(h=>[h,0]));
// Only independently observed postcommit database clocks contribute.
// Missing telemetry remains unreported, never a zero-margin observation.
const emptyReadbackMargins=()=>Object.fromEntries(horizons.map(h=>[h,{
 samples:0,minimumCutoffMarginMs:null,minimumExpiryMarginMs:null
}]));
const addReadbackMargins=(target,row)=>{
 if(!int(row?.samples,1,288)||!int(row.minimumCutoffMarginMs,1,Number.MAX_SAFE_INTEGER)||
  !int(row.minimumExpiryMarginMs,1,Number.MAX_SAFE_INTEGER))return;
 target.samples+=row.samples;
 for(const k of ["minimumCutoffMarginMs","minimumExpiryMarginMs"])
  target[k]=target[k]===null?row[k]:Math.min(target[k],row[k]);
};
const hash=x=>createHash("sha256").update(x).digest("hex");
const need=(x,c)=>{if(!x)throw Error("UV022_PRE_QUEUE_"+c)};
const one=r=>{need(r?.rowCount===1&&r.rows?.length===1,"ROW");return r.rows[0]};
const ms=x=>{need(x instanceof Date&&Number.isFinite(x.getTime()),"CLOCK");return x.getTime()};
const iso=x=>new Date(ms(x)).toISOString();
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const utc=x=>{need(typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x,"UTC");return Date.parse(x)};
const hold=status=>Object.freeze({status,scientificPreVerified:false,providerCalls:0});
// Only these four statuses are issued after independently verified PRE/Packet B
// readback. A reported success flag on an unrelated HOLD is not evidence.
const verifiedPreStatuses=new Set([
 "PRE_FRAGMENT_VERIFIED",
 "PRE_FRAGMENT_VERIFIED_QUEUE_ACK_UNKNOWN_NO_REPLAY",
 "PRE_FRAGMENT_VERIFIED_QUEUE_ACK_UNVERIFIED_NO_REPLAY",
 "PRE_FRAGMENT_VERIFIED_T24_WITNESS_UNKNOWN_NO_REPLAY"
]);
async function checkedTransaction(pool,actor,login,ro,work,leaseRecovery=false){
 return discardedTransaction(pool,ro?"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY":leaseRecovery?"BEGIN ISOLATION LEVEL READ COMMITTED READ WRITE":"BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE",ro,async c=>{
  await c.query("SET LOCAL statement_timeout='12000ms'");await c.query("SET LOCAL lock_timeout='1500ms'");
  const a=one(await c.query("SELECT current_database() db,current_user actor,session_user login,current_setting('server_version_num')::int ver,current_setting('transaction_read_only') ro,pg_is_in_recovery() replica,clock_timestamp() now,r.rolsuper,r.rolcreaterole,r.rolcreatedb,r.rolbypassrls,r.rolinherit,r.rolreplication,r.rolcanlogin FROM pg_roles r WHERE r.rolname=session_user"));
  need(restrictedSessionDatabaseMatches(c,a.db)&&a.actor===actor&&a.login===login&&int(a.ver,160000,169999)&&a.ro===(ro?"on":"off")&&a.replica===false&&a.rolcanlogin===true&&[a.rolsuper,a.rolcreaterole,a.rolcreatedb,a.rolbypassrls,a.rolinherit,a.rolreplication].every(x=>x===false),"RESTRICTED_ACTOR");
  return work(c,ms(a.now));
 });
}
async function verifyQueue(c,profile){
 const signatures=[CLAIM,START,ACK,GENERIC,...(profile?[PROSPECTIVE,MATCH]:[])];
 const rows=await c.query("SELECT x.sig,pg_get_userbyid(p.proowner) owner,p.prosecdef,p.proconfig,has_function_privilege(current_user,p.oid,'EXECUTE') allowed,EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') public_allowed FROM unnest($1::text[]) AS x(sig) JOIN pg_proc p ON p.oid=to_regprocedure(x.sig)",[signatures]);
 need(rows.rowCount===signatures.length&&signatures.every(sig=>{const r=rows.rows.find(x=>x.sig===sig);return r&&r.owner===QOWNER&&r.prosecdef===true&&r.allowed===(sig!==GENERIC)&&r.public_allowed===false&&Array.isArray(r.proconfig)&&r.proconfig.length===1&&r.proconfig[0].replace(/ /g,"")==="search_path=pg_catalog,pg_temp"}),"FUNCTION_SCOPE");
 const x=one(await c.query("SELECT has_any_column_privilege(current_user,'clean.phase5_cd_pre_task_v39','INSERT') task_insert,has_any_column_privilege(current_user,'clean.phase5_cd_pre_task_v39','UPDATE') task_update,has_table_privilege(current_user,'clean.phase5_cd_pre_task_v39','DELETE,TRUNCATE') task_delete,has_table_privilege(current_user,'clean.phase5_fids_physical_attempt_v39','INSERT') paid_insert"));
 need(Object.values(x).every(v=>v===false),"EXCESSIVE_QUEUE_PRIVILEGES");
}
// No-paid role catalog corroboration: reuse the production queue's SAME
// six code-known callable-function/owner/no-public contracts plus the
// four forbidden direct-mutation grants. PostgreSQL CHECKED TRANSACTION
// is strictly READ ONLY. No claim about reviewed function BODY hashes,
// signer approval, roster, cutoff or scientific PRE receipt.
export async function inspectProductionPreQueueReadOnly({pool}){
 const hold=()=>Object.freeze({status:"EXISTING_PRE_CODE_VISIBLE_QUEUE_HOLD",
  codeVisibleOnly:true,independentlyReviewedRolePlan:false,
  bodyHashesIndependentlyReviewed:false,providerCalls:0,databaseWrites:0,paidGo:false});
 if(typeof pool?.connect!=="function")return hold();
 try{
  await checkedTransaction(pool,PRE,LOGIN,true,async c=>{await verifyQueue(c,true)});
  return Object.freeze({status:"EXISTING_PRE_CODE_VISIBLE_QUEUE_MATCH_NOT_APPROVAL",
   codeVisibleOnly:true,independentlyReviewedRolePlan:false,
   bodyHashesIndependentlyReviewed:false,providerCalls:0,databaseWrites:0,paidGo:false});
 }catch{return hold()}
}
// F021/I218/T215/S026: existing independent V0087 lease-only watchdog.
// Preserve V0090 function ownership and the V0092 broad-claim revocation.
// No signer, source reader, provider, PRE enrollment or snapshot writer.
// The existing protected owner supplies its original release check before
// and immediately after read-only preflight. Keep one restricted session.
export async function reapProductionPreLeasesOnce({pool,assertAdmitted,signal,limit=64}){
 need(typeof pool?.connect==="function"&&typeof assertAdmitted==="function"&&typeof signal?.aborted==="boolean"&&int(limit,1,256),"REAPER_SCOPE");
 const base={schema:"v39.phase5.gh-lease-watchdog-no-autoretry.v1",providerCalls:0,paidProviderCalls:0,directSnapshotWrites:0,taskEnrollments:0,claims:0,unknownWriteAutomaticallyRetried:false,phase5ScientificFreezePassed:false,phase6PaidGo:false};
 const admitted=async()=>!signal.aborted&&await assertAdmitted()===true&&!signal.aborted;
 need(await admitted(),"REAPER_ADMISSION");
 let attempted=false,rows;
 try{
  rows=await checkedTransaction(pool,PRE,LOGIN,false,async c=>{
   const reaper="clean.phase5_cd_reap_once_v39(integer)";
   const signatures=[CLAIM,GENERIC,reaper];
   const r=await c.query("SELECT x.sig,pg_get_userbyid(p.proowner) owner,p.prosecdef,p.proconfig,has_function_privilege(current_user,p.oid,'EXECUTE') allowed,EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') public_allowed FROM unnest($1::text[]) AS x(sig) JOIN pg_proc p ON p.oid=to_regprocedure(x.sig)",[signatures]);
   need(r.rowCount===3&&signatures.every(sig=>{const v=r.rows.find(x=>x.sig===sig);return v&&v.owner===QOWNER&&v.prosecdef===true&&v.allowed===(sig!==GENERIC)&&v.public_allowed===false&&Array.isArray(v.proconfig)&&v.proconfig.length===1&&v.proconfig[0].replace(/ /g,"")==="search_path=pg_catalog,pg_temp"}),"REAPER_CONTRACT");
   const grants=one(await c.query("SELECT has_any_column_privilege(current_user,'clean.phase5_cd_pre_task_v39','INSERT') task_insert,has_any_column_privilege(current_user,'clean.phase5_cd_pre_task_v39','UPDATE') task_update,has_table_privilege(current_user,'clean.phase5_cd_pre_task_v39','DELETE,TRUNCATE') task_delete"));
   need(Object.values(grants).every(x=>x===false),"REAPER_DIRECT_MUTATION");
   need(await admitted(),"REAPER_ADMISSION");
   attempted=true;
   const z=await c.query("SELECT task_id::text,new_state FROM clean.phase5_cd_reap_once_v39($1)",[limit]);
   need(Array.isArray(z.rows)&&z.rowCount===z.rows.length&&z.rows.length<=limit&&z.rows.every(v=>id(v.task_id)&&["READY","MISSED","QUARANTINED"].includes(v.new_state))&&new Set(z.rows.map(v=>v.task_id)).size===z.rows.length,"REAPER_RESULT");
   return z.rows.map(v=>Object.freeze({taskId:v.task_id,state:v.new_state}));
  },true);
 }catch(e){
  if(attempted)throw Error("UV022_PRE_QUEUE_REAPER_UNKNOWN_NO_REPLAY");
  throw e;
 }
 const readyAfterUnstartedLease=rows.filter(x=>x.state==="READY").length,missedDeadlineOrExpiredSource=rows.filter(x=>x.state==="MISSED").length,quarantinedUnknownWrite=rows.filter(x=>x.state==="QUARANTINED").length;
 const out={...base,status:quarantinedUnknownWrite?"UNKNOWN_WRITE_QUARANTINED_NO_AUTORETRY":"EMPTY_OR_SAFE_RECOVERY",inspectedAndMoved:rows.length,readyAfterUnstartedLease,missedDeadlineOrExpiredSource,quarantinedUnknownWrite};
 // Task IDs are internal operational evidence, not necessary in owner logs.
 Object.defineProperty(out,"taskResults",{value:Object.freeze(rows),enumerable:false});return Object.freeze(out);
}
function claimFromRow(r,expected,owner,now,leaseSeconds,profile){
 const a=expected.args,cutoff=iso(r.prediction_cutoff_utc),expiry=iso(r.source_expires_at_utc),until=iso(r.lease_until_utc);
 need(r.state==="CLAIMED"&&id(String(r.task_id))&&id(String(r.lease_generation))&&r.lease_owner===owner&&r.packet_sha256===expected.packetSha256&&r.manifest_sha256===a[0]&&r.flight_instance_id===a[2]&&r.horizon===a[3]&&iso(r.selected_native_t_utc)===a[4]&&utc(cutoff)===expected.cutoff&&r.source_population_query_id===a[6]&&r.source_response_sha256===a[7]&&r.reviewed_source_rights_sha256===a[8]&&now<utc(expiry)&&now+2000<utc(cutoff)&&utc(cutoff)-preExecutionWindowMs(a[3],profile)<=now&&utc(until)>now&&utc(until)<=now+leaseSeconds*1000+12000,"CLAIM_BINDING");
 return Object.freeze({taskId:String(r.task_id),owner,generation:String(r.lease_generation),packetSha256:r.packet_sha256,manifestSha256:a[0],queryDigestSha256:a[1],flightInstanceId:a[2],horizon:a[3],selectedNativeTUtc:a[4],cutoffUtc:cutoff,populationQueryId:a[6],sourceResponseSha256:a[7],rightsSha256:a[8],sourceExpiresAtUtc:expiry,leaseUntilUtc:until});
}
function matchMaterial(claim,scope){
 need(scope&&["manifestSha256","queryDigestSha256","flightInstanceId","horizon","selectedNativeTUtc","cutoffUtc","populationQueryId","sourceResponseSha256","rightsSha256","sourceExpiresAtUtc"].every(k=>scope[k]===claim[k]),"MATERIAL_CLAIM_BINDING");
}
// Bind the independently reviewed witness to the same immutable PRE permit.
// This checks cross-review scope only; the registry signature and field proof
// are independently authenticated by their existing readers.
export function verifyT24WitnessReview(p,w){
 need(p?.horizon==="T-24h"&&w&&p.expectedRestrictedPreWriterRole===PRE&&w.expectedWitnessOnlyRole===WITNESS&&w.flightInstanceId===p.flightInstanceId&&w.sourcePopulationQueryId===p.expectedSourcePopulationQueryId&&w.expectedSourceResponseSha256===p.expectedSourceResponseSha256&&w.expectedSourceQueryDigestSha256===p.queryDigestSha256&&w.expectedFrameSha256===p.reviewedFrameSha256&&w.expectedConfigSha256===p.reviewedConfigSha256&&[w.expectedSourceResponseSha256,w.expectedSourceQueryDigestSha256,w.expectedFrameSha256,w.expectedConfigSha256].every(sha)&&w.selectedTNativeUtc===p.selectedTNativeUtc&&utc(w.selectedTNativeUtc)-utc(w.expectedT24CutoffUtc)===86400000&&p.selectedTConfig?.verifiedProviderNativeSchedule===true&&w.expectedSelectedTVersion===p.selectedTConfig.milestone+":"+p.selectedTConfig.version+":"+p.selectedTConfig.artifactHash,"T24_WITNESS_SCOPE");
 const conditional=p.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE";
 need(conditional?sha(p.reviewedProtocolAmendmentSha256)&&w.reviewedConditionalProtocolSha256===p.reviewedProtocolAmendmentSha256&&/^leg:g5a:[a-f0-9]{64}$/.test(p.flightInstanceId):w.reviewedConditionalProtocolSha256===undefined&&(p.identityEvidenceTier===undefined||p.identityEvidenceTier==="PROVIDER_NATIVE_OPERATING_LEG"),"T24_WITNESS_PROTOCOL");
 return true;
}
async function verifyWitnessActor(c){
 const a=one(await c.query("SELECT has_table_privilege(current_user,'clean.flight_snapshots','SELECT') snapshot_read,has_table_privilege(current_user,'"+WTABLE+"','SELECT') witness_read,has_table_privilege(current_user,'"+WTABLE+"','INSERT') witness_insert,has_any_column_privilege(current_user,'"+WTABLE+"','UPDATE') witness_update,has_table_privilege(current_user,'"+WTABLE+"','DELETE,TRUNCATE') witness_delete,NOT EXISTS(SELECT 1 FROM unnest(ARRAY['clean.flight_snapshots','clean.phase5_fids_allowed_query_v39','clean.phase5_fids_physical_attempt_v39','clean.phase5_fids_original_binding_v39','clean.fids_query_response','clean.flight_population','clean.phase5_cd_pre_task_v39']) t(name) WHERE has_any_column_privilege(current_user,t.name,'INSERT,UPDATE') OR has_table_privilege(current_user,t.name,'DELETE,TRUNCATE')) no_source_or_pre_mutation"));
 need(a.snapshot_read===true&&a.witness_read===true&&a.witness_insert===true&&a.witness_update===false&&a.witness_delete===false&&a.no_source_or_pre_mutation===true,"T24_WITNESS_ROLE_PRIVILEGES");
}
async function writeT24Witness({pool,claim,receipt,snapshot,w,reviewUntil,signal,admit,profile}){
 const deadline=Math.min(utc(claim.cutoffUtc),utc(claim.sourceExpiresAtUtc),utc(claim.leaseUntilUtc),reviewUntil),cutoff=utc(claim.cutoffUtc),preAt=utc(snapshot.observedAtUtc);
 need(receipt.horizon==="T-24h"&&receipt.flightInstanceId===claim.flightInstanceId&&receipt.populationQueryId===claim.populationQueryId&&receipt.sourceResponseSha256===claim.sourceResponseSha256&&receipt.frameSha256===w.expectedFrameSha256&&receipt.configSha256===w.expectedConfigSha256&&receipt.selectedTVersion===w.expectedSelectedTVersion&&receipt.selectedNativeTUtc===w.selectedTNativeUtc,"T24_WITNESS_RECEIPT");
 const tx=(ro,work)=>checkedTransaction(pool,WITNESS,WLOGIN,ro,work);
 const check=at=>need(!signal.aborted&&at>=preAt&&at>=cutoff-preExecutionWindowMs("T-24h",profile)&&at+2000<deadline,"T24_WITNESS_WINDOW");
 const committed=await tx(false,async(c,now)=>{
  await verifyWitnessActor(c);check(now);
  need(await admit()===true,"T24_WITNESS_ADMISSION");
  await c.query("SELECT pg_advisory_xact_lock(hashtext('phase5-t24-witness'),hashtext($1))",[claim.flightInstanceId]);
  const exact=await c.query("SELECT id::text AS id FROM clean.flight_snapshots WHERE id=$1::bigint AND flight_instance_id=$2 AND horizon='T-24h' AND prediction_state='PRE_DEPARTURE' AND population_query_id=$3 AND fids_response_hash=$4 AND frame_hash=$5 AND config_hash=$6 AND selected_t_milestone_utc=$7::timestamptz AND selected_t_version=$8 AND prediction_cutoff_utc=$9::timestamptz",[receipt.snapshotId,claim.flightInstanceId,claim.populationQueryId,claim.sourceResponseSha256,w.expectedFrameSha256,w.expectedConfigSha256,w.selectedTNativeUtc,w.expectedSelectedTVersion,claim.cutoffUtc]);
  need(exact.rowCount===1,"T24_WITNESS_PRE_NOT_VISIBLE");
  if(profile){const live=one(await c.query("SELECT clean.phase5_cd_t24_witness_profile_v39($1::bigint,$2) AS pin",[receipt.snapshotId,claim.manifestSha256]));need(live.pin===[profile.policySha256,profile.reviewSha256,profile.reviewerFingerprintSha256].join(":"),"T24_WITNESS_PROSPECTIVE_PROFILE");}
  if(w.reviewedConditionalProtocolSha256!==undefined){
   const p=one(await c.query("SELECT r.raw_payload#>>'{fidsRequestContract,phase5ConditionalService,protocolSha256}' AS protocol FROM clean.fids_query_response r JOIN clean.phase5_fids_original_binding_v39 b ON b.population_query_id=r.population_query_id AND b.response_hash=r.response_hash WHERE r.population_query_id=$1::uuid AND r.response_hash=$2 AND b.query_digest=$3 AND r.raw_expired_at_utc IS NULL AND b.source_expires_at_utc>clock_timestamp() LIMIT 2",[claim.populationQueryId,claim.sourceResponseSha256,claim.queryDigestSha256]));
   need(p.protocol===w.reviewedConditionalProtocolSha256,"T24_WITNESS_SOURCE_PROTOCOL");
  }
  const duplicate=await c.query("SELECT snapshot_id FROM "+WTABLE+" WHERE flight_instance_id=$1 OR snapshot_id=$2::bigint LIMIT 2",[claim.flightInstanceId,receipt.snapshotId]);need(duplicate.rowCount===0,"T24_WITNESS_EXISTS_NO_REPLAY");
  check(ms(one(await c.query("SELECT clock_timestamp() AS now")).now));
  const inserted=one(await c.query("INSERT INTO "+WTABLE+"(snapshot_id) VALUES($1::bigint) RETURNING snapshot_id::text AS id,post_pre_commit_db_observed_at_utc AS at",[receipt.snapshotId]));
  const stamped=ms(inserted.at),before=ms(one(await c.query("SELECT clock_timestamp() AS now")).now);
  need(inserted.id===receipt.snapshotId&&stamped>preAt&&stamped>=now&&before>=stamped,"T24_WITNESS_CLOCK_REGRESSION");check(before);
  return {stamped,before};
 });
 // Fresh restricted readback after COMMIT. A lost COMMIT or failed proof is
 // never a second INSERT; the caller retains the verified PRE separately.
 return tx(true,async(c,now)=>{
  const a=one(await c.query("SELECT w.snapshot_id::text AS id,w.flight_instance_id,w.population_query_id,w.fids_response_hash,w.source_query_digest,w.rights_review_sha256,w.frame_hash,w.config_hash,w.selected_t_native_utc,w.selected_t_version,w.t24_cutoff_utc,w.post_pre_commit_db_observed_at_utc,s.id::text AS joined,clock_timestamp() AS at FROM "+WTABLE+" w JOIN clean.flight_snapshots s ON s.id=w.snapshot_id WHERE w.snapshot_id=$1::bigint LIMIT 2",[receipt.snapshotId]));
  const at=ms(a.at),stamp=ms(a.post_pre_commit_db_observed_at_utc);
  need(a.id===receipt.snapshotId&&a.joined===receipt.snapshotId&&a.flight_instance_id===claim.flightInstanceId&&a.population_query_id===claim.populationQueryId&&a.fids_response_hash===claim.sourceResponseSha256&&a.source_query_digest===claim.queryDigestSha256&&a.rights_review_sha256===claim.rightsSha256&&a.frame_hash===w.expectedFrameSha256&&a.config_hash===w.expectedConfigSha256&&iso(a.selected_t_native_utc)===w.selectedTNativeUtc&&a.selected_t_version===w.expectedSelectedTVersion&&iso(a.t24_cutoff_utc)===claim.cutoffUtc&&stamp===committed.stamped&&now>=committed.before&&at>=now&&at<deadline,"T24_WITNESS_READBACK");
  return Object.freeze({snapshotId:receipt.snapshotId,observedAtUtc:new Date(at).toISOString(),postPreCommitDbObservedAtUtc:new Date(stamp).toISOString()});
 });
}
// Backward compatible test and existing caller export; all PRE actors share receipt projection.
export {captureReviewedPreSupplementalRows} from "./receipt.mjs";
// The existing Phase7 reader is a direct restricted login (session_user =
// current_user = P7), not necessarily a separate SET ROLE member. Accept
// that exact identity on its separate port; checkedTransaction still
// verifies the actual actor/login, read-only transaction and role flags.
export function createProductionPreQueue({pool,fragmentReader,fragmentReaderLogin,scope,authenticatePacket,assertCommissioned,liveAdmission,signal,fieldProofTrust,sourcePool,sourceReadTrust,witnessPool,assertWitnessCommissioned,readFieldProofBatch,readReviewedSupplemental,prospectiveTiming}){
 need(typeof pool?.connect==="function"&&typeof fragmentReader?.connect==="function"&&typeof fragmentReaderLogin==="string"&&/^phase7_[a-z0-9_]{6,60}$/.test(fragmentReaderLogin)&&(fragmentReaderLogin!==P7||fragmentReader!==pool)&&typeof authenticatePacket==="function"&&typeof assertCommissioned==="function"&&typeof liveAdmission==="function"&&typeof signal?.aborted==="boolean","CONFIG");
 need(readFieldProofBatch===undefined||typeof readFieldProofBatch==="function","FIELD_PROOF_READER");
 need(readReviewedSupplemental===undefined||typeof readReviewedSupplemental==="function","SUPPLEMENTAL_READER");
 const trust=structuredClone(scope),issued=new WeakMap(),readTrust=structuredClone(sourceReadTrust),profile=bindProspectiveExecutionProfile(prospectiveTiming,trust);
 const authenticateProof=fieldProofTrust===undefined?null:createPreFieldProofVerifier(structuredClone(fieldProofTrust));
 const policy=authenticateProof?loadPacketBPolicy(fieldProofTrust.policy,fieldProofTrust.policySha256):null;
 const current=async()=>!signal.aborted&&await assertCommissioned()===true&&!signal.aborted;
 const witnessReady=typeof witnessPool?.connect==="function"&&![pool,fragmentReader,sourcePool].includes(witnessPool)&&typeof assertWitnessCommissioned==="function";
 const tx=(ro,work)=>checkedTransaction(pool,PRE,LOGIN,ro,work);
 return Object.freeze({
  // Only exact independently reviewed packets and explicit horizons are
  // eligible. The historical signed roster function enforces READY-only.
  async claim(entries,{owner,allowedHorizons,limit,leaseSeconds}){
   need(Array.isArray(entries)&&entries.length<=96&&typeof owner==="string"&&/^[A-Za-z0-9_.:-]{5,96}$/.test(owner)&&Array.isArray(allowedHorizons)&&int(allowedHorizons.length,1,3)&&new Set(allowedHorizons).size===allowedHorizons.length&&allowedHorizons.every(h=>horizons.includes(h))&&int(limit,1,2)&&int(leaseSeconds,30,120),"CLAIM_SCOPE");
   const valid=new Map(),keys=new Map(),conflicts=new Set();let rejected=0;
   for(const e of entries){let x,packet;try{const bytes=copyBoundedSourceBytes(e.bytes,1048576);need(bytes,"ENROLLMENT_BYTES");x=await readProductionEnrollmentPacket({...e,bytes},trust,authenticatePacket);packet=JSON.parse(bytes.toString("utf8"));}catch{rejected++;continue}
    if(!allowedHorizons.includes(x.args[3])||conflicts.has(x.key)||valid.has(x.packetSha256)){rejected++;continue}
    // Two DIFFERENT authenticated packet digests for one immutable
    // flight/horizon are a member-local conflict, not a first-wins rule.
    if(keys.has(x.key)){valid.delete(keys.get(x.key));keys.delete(x.key);conflicts.add(x.key);rejected+=2;continue;}
    valid.set(x.packetSha256,{...x,packet});keys.set(x.key,x.packetSha256);
   }
   const result=(status,claims=[])=>{const o={status,selected:entries.length,rejected,conflictingMembers:conflicts.size,claimed:claims.length,providerCalls:0,scientificPreVerified:false};Object.defineProperty(o,"privateClaims",{value:Object.freeze(claims),enumerable:false});return Object.freeze(o)};
   // A populated signed roster with no authenticated eligible member is
   // not the same as an empty roster. Preserve truthful missingness/holds.
   if(!valid.size)return result(entries.length?"PRE_SIGNED_ROSTER_REJECTED":"NO_DUE_WORK");
   if(!authenticateProof||!policy)return result("PRE_REVIEW_UNAVAILABLE");
   if(typeof sourcePool?.connect!=="function"||sourcePool===pool||sourcePool===fragmentReader||!readTrust||readTrust.manifestSha256!==trust.manifestSha256||readTrust.rightsSha256!==trust.rightsSha256)return result("PRE_SOURCE_READER_UNAVAILABLE");
   // Validate only eligible member-local reviews; do not consume a lease
   // for an unsigned or mismatched field proof. Compile static policy once.
   // One bounded private archive snapshot per wake, not one connection
   // and repeated role/catalog preflight per member near the cutoff.
   let archived=new Map();
   const missing=[...valid.values()].filter(x=>!Object.hasOwn(x.packet,"phase7FieldProof")).map(x=>structuredClone(x.packet.prePermit));
   if(missing.length&&typeof readFieldProofBatch==="function"&&!signal.aborted){
    // Prefer the earliest still-eligible inline proof deadline when bounding
    // this optional archive read. An invalid inline proof cannot hold peers.
    const inlineDeadlines=[];
    for(const x of valid.values())if(Object.hasOwn(x.packet,"phase7FieldProof")){
     try{
      const proof=authenticateProof({permit:x.packet.prePermit,wire:x.packet.phase7FieldProof,policy});
      const end=Math.min(x.cutoff,x.reviewNotAfterMs??Infinity,proof.validUntilMs);
      if(Number.isSafeInteger(end)&&end>Date.now()+2000)inlineDeadlines.push(end);
     }catch{/* Invalid inline evidence is rejected below. */}
    }
    const ends=[...valid.values()].map(x=>Math.min(x.cutoff,x.reviewNotAfterMs??Infinity)).filter(Number.isSafeInteger);
    // Preserve the existing native write reserve for an inline peer.
    const deadline=inlineDeadlines.length?Math.min(...inlineDeadlines)-12000:Math.max(...ends);
    archived=await readPreProofBatchWithinWindow(readFieldProofBatch,missing,signal,deadline)??new Map();
   }
   for(const [pin,x] of valid){try{
    x.permit=x.packet.prePermit;
    // The signed registry authenticates immutable permit bytes. The
    // separately issued proof may arrive later at its exact V0106 path.
    // Do not rewrite the packet, its digest, or the existing task.
    // An explicitly present but invalid inline proof cannot be replaced.
    const wire=Object.hasOwn(x.packet,"phase7FieldProof")?x.packet.phase7FieldProof:archived.get(researchDigest(x.permit));
    need(!signal.aborted&&wire!==null&&wire!==undefined,"FIELD_PROOF_UNAVAILABLE");
    x.proof=authenticateProof({permit:x.permit,wire,policy});
    if(x.permit.horizon==="T-24h"){
     need(witnessReady,"T24_WITNESS_UNCOMMISSIONED");verifyT24WitnessReview(x.permit,x.packet.witnessReview);x.witnessReview=x.packet.witnessReview;
    }
    delete x.packet;
   }catch{valid.delete(pin);rejected++;}}
   // Check the separate witness only after validating the roster. Bound its
   // read against eligible independent horizons so an unavailable T24 actor
   // cannot consume their native write window. A failed check removes only
   // T24; the actual witness write still rechecks its own admission.
   const t24=[...valid.values()].filter(x=>x.permit.horizon==="T-24h");
   if(t24.length){
    const now=Date.now(),end=x=>Math.min(x.cutoff,x.reviewNotAfterMs??Infinity,x.proof.validUntilMs);
    const peers=[...valid.values()].filter(x=>x.permit.horizon!=="T-24h"&&
     now>=x.proof.validFromMs&&now>=x.cutoff-preExecutionWindowMs(x.permit.horizon,profile)&&
     now+2000<end(x));
    const deadline=Math.min(Math.max(...t24.map(end)),...peers.map(end));
    const ready=await readPreWitnessAdmissionWithinWindow(
     ()=>assertWitnessCommissioned(),signal,deadline,peers.length?12000:0);
    if(!ready)for(const [pin,x] of valid)if(x.permit.horizon==="T-24h"){valid.delete(pin);rejected++;}
   }
   // All signed members may be waiting on independently issued field proof
   // or an optional T24 witness. Never report an empty scientific population.
   // Retry only read-only proof discovery on the next ordinary PRE wake.
   if(!valid.size)return result("PRE_PROOF_SELECTION_HELD");
   // Before any claim mutation, an unavailable commissioning or live
   // admission read is a known hold, not an uncertain lease or dead lane.
   try{if(!await current()||await liveAdmission(null)!==true||signal.aborted)return result("HOLD_REVIEW_SCOPE")}
   catch{return result("PRE_CLAIM_PREFLIGHT_UNAVAILABLE")}
   let claims,claimAttempted=false;
   try{claims=await tx(false,async(c)=>{
    await verifyQueue(c,profile);
    // An absent/mismatched profile is a known pre-mutation hold. Never
    // silently fall back to the historical window for configured scope.
    if(profile&&one(await c.query("SELECT clean.phase5_cd_pre_timing_profile_matches_v39($1,$2,$3,$4,$5) AS ok",prospectiveExecutionProfileArgs(profile))).ok!==true)return null;
    const now=ms(one(await c.query("SELECT clock_timestamp() AS now")).now);
    const eligible=[...valid.values()].filter(x=>now>=x.proof.validFromMs&&now+2000<Math.min(x.proof.validUntilMs,x.cutoff,x.reviewNotAfterMs??Infinity)&&x.cutoff-preExecutionWindowMs(x.args[3],profile)<=now).map(x=>x.packetSha256);
    if(!eligible.length||signal.aborted)return [];
    claimAttempted=true;
    const r=profile?await c.query("SELECT * FROM clean.phase5_cd_claim_signed_roster_prospective_v39($1::text[],$2::text[],$3,$4,$5,$6,$7,$8,$9,$10)",[eligible,allowedHorizons,owner,...prospectiveExecutionProfileArgs(profile),limit,leaseSeconds]):await c.query("SELECT * FROM clean.phase5_cd_claim_signed_roster_v39($1::text[],$2::text[],$3,$4,$5)",[eligible,allowedHorizons,owner,limit,leaseSeconds]);
    need(Array.isArray(r.rows)&&r.rowCount===r.rows.length&&r.rows.length<=limit,"CLAIM_COUNT");
    const mapped=r.rows.map(row=>{const expected=valid.get(row.packet_sha256);need(expected&&eligible.includes(row.packet_sha256),"FOREIGN_CLAIM");return claimFromRow(row,expected,owner,now,leaseSeconds,profile)});
    need(new Set(mapped.map(x=>x.taskId)).size===mapped.length,"DUPLICATE_CLAIM");return mapped;
   })}catch{return result(claimAttempted?"PRE_CLAIM_UNKNOWN_NO_REPLAY":"PRE_CLAIM_PREFLIGHT_UNAVAILABLE")}
   if(claims===null)return result("PRE_TIMING_PROFILE_HELD");
   for(const c of claims)issued.set(c,{started:false,finished:false,proof:valid.get(c.packetSha256).proof,permit:valid.get(c.packetSha256).permit,witnessReview:valid.get(c.packetSha256).witnessReview,reviewNotAfterMs:valid.get(c.packetSha256).reviewNotAfterMs});
   return result(claims.length?"PRE_CLAIMS_COMMITTED":"NO_DUE_WORK",claims);
  },
  // The queue cannot accept caller-generated scientific material. Read
  // the original through its existing distinct restricted SOURCE role.
  async preserve(claim){
   const state=issued.get(claim);need(state,"UNKNOWN_CLAIM");
   if(state.started||state.finished)return hold("HOLD_NO_REPLAY");
   if(state.running)return hold("PRE_CLAIM_ALREADY_PROCESSING");
   state.running=true;
   try{
   try{if(!await current()||await liveAdmission(claim)!==true||signal.aborted)return hold("HOLD_REVIEW_SCOPE")}
   catch{return hold("PRE_WRITE_PREFLIGHT_UNAVAILABLE")}
   const proof=state.proof,reviewUntil=Math.min(proof.validUntilMs,state.reviewNotAfterMs??Infinity);
   if(proof.validUntilMs>utc(claim.sourceExpiresAtUtc))return hold("HOLD_REVIEW_SCOPE");
   // The existing owner-reviewed receipt reader is read-only and runs
   // before irreversible WRITE_STARTED. The independent field proof pins
   // every non-FIDS value permitted into the retained Packet B fragment.
   let supplemental=[];
   // With no outside reader, inputs worked out here are not waited for.
   const external=proof.reviewedSupplementalFields.filter(f=>readReviewedSupplemental||!suppliedHere(f));
   state.optionalSupplementalReaderUnavailable=external.length&&!readReviewedSupplemental?1:0;
   state.optionalSupplementalSourceFailures=state.optionalSupplementalReaderUnavailable;
   if(readReviewedSupplemental&&external.length){
    try{
     const deadline=Math.min(reviewUntil,utc(claim.cutoffUtc),utc(claim.sourceExpiresAtUtc),utc(claim.leaseUntilUtc));
     const got=await readOptionalPreSupplementalWithinWindow(readReviewedSupplemental,
      {claim,permit:structuredClone(state.permit),fieldNames:[...external],signal},deadline);
     const projected=captureReviewedPreSupplementalRows(got,external);
     supplemental=projected.receipts;
     state.optionalSupplementalReaderUnavailable=projected.unavailable;
     state.optionalSupplementalSourceFailures=projected.unavailableSources;
    }catch{
     state.optionalSupplementalReaderUnavailable=1;
     state.optionalSupplementalSourceFailures=1;
    }
   }
   // Optional I/O can outlive owner admission; never open original custody after revocation.
   try{if(!await current()||await liveAdmission(claim)!==true||signal.aborted)return hold("HOLD_REVIEW_SCOPE")}
   catch{return hold("PRE_WRITE_PREFLIGHT_UNAVAILABLE")}
   let prepared;
   try{
    prepared=await prepareProductionPreMaterial({pool:sourcePool,claim,permit:state.permit,sourceReadTrust:readTrust,supplemental});
    if(!prepared)return hold("PRE_ORIGINAL_UNAVAILABLE");
   }catch{return hold("PRE_SOURCE_UNVERIFIED")}
   // Verify the exact source-derived selection BEFORE durable write-start.
   // An independently signed but nonmatching field is a known review hold,
   // not an unknown scientific write. Rebind again at the actual issue clock.
   try{
    need(utc(prepared.observedAtUtc)+2000<reviewUntil,"REVIEW_EXPIRED");
    const {material}=selectProofBoundPreMaterial({prepared,proof,claim,issuedAtUtc:prepared.observedAtUtc,optionalReceived:supplemental.length>0,policy});
    // Refuse malformed vectors before irreversible WRITE_STARTED; the
    // same verifier runs again at the actual issue clock in the writer.
    validateSelectedPreVector(material.scope,material.features);
   }catch{return hold("PRE_FIELD_PROOF_MISMATCH")}
   try{if(!await current()||await liveAdmission(claim)!==true||signal.aborted)return hold("HOLD_REVIEW_SCOPE")}
   catch{return hold("PRE_WRITE_PREFLIGHT_UNAVAILABLE")}
   // Once the start call may have run, never call it or the writer again
   // for this claim. The real queue watchdog owns durable recovery.
   state.started=true;
   let started;
   try{started=await tx(false,async(c,now)=>{
    if(now<proof.validFromMs||now+2000>=Math.min(utc(claim.cutoffUtc),utc(claim.sourceExpiresAtUtc),utc(claim.leaseUntilUtc),reviewUntil))return false;
    return one(await c.query("SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) AS ok",[claim.taskId,claim.owner,claim.generation])).ok;
   })}catch{return hold("PRE_START_UNKNOWN_NO_REPLAY")}
   if(started!==true)return hold("CLAIMED_NOT_STARTED");
   try{if(!await current()||await liveAdmission(claim)!==true)return hold("PRE_WRITE_STARTED_SCOPE_REVOKED_NO_REPLAY");}catch{return hold("PRE_WRITE_STARTED_SCOPE_UNVERIFIED_NO_REPLAY")}
   let receipt;
   try{receipt=await tx(false,async(c,now)=>{
    if(signal.aborted||now<proof.validFromMs||now+2000>=Math.min(utc(claim.cutoffUtc),utc(claim.sourceExpiresAtUtc),utc(claim.leaseUntilUtc),reviewUntil))throw Error("PRE_WINDOW_CLOSED");
    const issuedAtUtc=iso(one(await c.query("SELECT clock_timestamp() AS now")).now);
    const {material,verifiedFields}=selectProofBoundPreMaterial({prepared,proof,claim,issuedAtUtc,optionalReceived:supplemental.length>0,policy});
    const receipt=await writeClaimedCanonicalPreInTransaction(c,{scope:material.scope,features:material.features,...verifiedFields,policy,claim});
    need(utc(receipt.beforeCommitAtUtc)+2000<reviewUntil,"PROOF_COMMIT_WINDOW");return receipt;
   })}catch{return hold("PRE_COMMIT_UNKNOWN_NO_REPLAY")}
   // Real fragment readback first, then a separately checked-out snapshot
   // readback. Both must be observed before actual cutoff/custody expiry.
   let fragment,snapshot;
   try{
    fragment=await checkedTransaction(fragmentReader,P7,fragmentReaderLogin,true,c=>readCanonicalCommittedPre(c,receipt));
    snapshot=await tx(true,c=>readClaimedCanonicalSnapshot(c,receipt));
    need(fragment.fragmentVerified===true&&fragment.onTimeReadback===true&&snapshot.snapshotVerified===true&&snapshot.onTimeReadback===true&&
     snapshot.exactSelectedSourceValueReadback===true&&
     snapshot.observedReadbackSelectedSlots===snapshot.observedFeatureSlots&&
     utc(snapshot.observedAtUtc)>=utc(fragment.observedAtUtc),"POSTCOMMIT_READBACK");
   }catch{return hold("PRE_READBACK_UNVERIFIED_NO_REPLAY")}
   noteRecord({key:claim.flightInstanceId+"|"+claim.horizon,releaseRowId:receipt.rowId,horizon:claim.horizon,researchExpiryUtc:receipt.researchExpiryUtc});
   const observedAt=utc(snapshot.observedAtUtc);
   const snapshotCoverage={readbackCutoffMarginMs:utc(claim.cutoffUtc)-observedAt,
    readbackExpiryMarginMs:utc(claim.sourceExpiresAtUtc)-observedAt,
    canonicalFeatureSlots:snapshot.canonicalFeatureSlots,observedFeatureSlots:snapshot.observedFeatureSlots,missingFeatureSlots:snapshot.missingFeatureSlots,
    sourceFamilyCoverage:snapshot.sourceFamilyCoverage,
    exactSelectedSourceValueReadback:snapshot.exactSelectedSourceValueReadback,
    observedReadbackSelectedSlots:snapshot.observedReadbackSelectedSlots};
   // Preserve the historical procedural receipt preimage: first real
   // postcommit DB observation, then independent snapshot observation.
   let witness=null;
   // V0081 is a distinct transaction and required only for this T24
   // comparator. No later-horizon PRE is gated by witness availability.
   if(claim.horizon==="T-24h"){
    try{
     witness=await writeT24Witness({pool:witnessPool,claim,receipt,snapshot,w:state.witnessReview,reviewUntil,signal,profile,admit:async()=>await current()&&await assertWitnessCommissioned()===true&&await liveAdmission(claim)===true});
    }catch{
     const partial={status:"PRE_FRAGMENT_VERIFIED_T24_WITNESS_UNKNOWN_NO_REPLAY",scientificPreVerified:true,t24WitnessVerified:false,queueAcknowledged:false,labelQualified:false,providerCalls:0,...snapshotCoverage,optionalSupplementalReaderUnavailable:state.optionalSupplementalReaderUnavailable??0,optionalSupplementalSourceFailures:state.optionalSupplementalSourceFailures??0};
     Object.defineProperty(partial,"privateReceipt",{value:receipt,enumerable:false});return Object.freeze(partial);
    }
   }
   const digest=hash(JSON.stringify(witness?["v39.phase5.queued-t24-independent-stage17-v0081.v1",claim.taskId,claim.packetSha256,receipt.snapshotId,claim.owner,claim.generation,witness.postPreCommitDbObservedAtUtc,witness.observedAtUtc]:["phase5-cd-v0087-v0088-postcommit-procedural-v1",claim.taskId,claim.owner,claim.generation,receipt.snapshotId,claim.packetSha256,fragment.observedAtUtc,snapshot.observedAtUtc]));
   // Scientific PRE and Packet B already have independent on-time readback.
   // A later queue ACK refusal or lost COMMIT cannot erase that evidence
   // or authorize a second preservation write. Report both states.
   const finish=(status,queueAcknowledged)=>{
    state.finished=true;
    const result={status,scientificPreVerified:true,t24WitnessVerified:witness!==null,queueAcknowledged,labelQualified:false,providerCalls:0,...snapshotCoverage,
     optionalSupplementalReaderUnavailable:state.optionalSupplementalReaderUnavailable??0,
     optionalSupplementalSourceFailures:state.optionalSupplementalSourceFailures??0};
    Object.defineProperty(result,"privateReceipt",{value:receipt,enumerable:false});
    if(witness)Object.defineProperty(result,"privateWitness",{value:witness,enumerable:false});
    return Object.freeze(result);
   };
   let ack;
   try{ack=await tx(false,async c=>one(await c.query("SELECT clean.phase5_cd_ack_verified_v39($1::bigint,$2,$3::bigint,$4::bigint,$5) AS ok",[claim.taskId,claim.owner,claim.generation,receipt.snapshotId,digest])).ok)}catch{return finish("PRE_FRAGMENT_VERIFIED_QUEUE_ACK_UNKNOWN_NO_REPLAY",false)}
   if(ack!==true)return finish("PRE_FRAGMENT_VERIFIED_QUEUE_ACK_UNVERIFIED_NO_REPLAY",false);
   return finish("PRE_FRAGMENT_VERIFIED",true);
   }finally{state.running=false;}
  }
 });
}
// F026/F027/S012: only exact known packet-specific proof refusals can
// be isolated before any queue claim. Shared trust, signer-key/signature,
// transport and unexpected errors still fail closed for this invocation.
const memberLocalProofRefusals=new Set([
 "HOLD_P7_SIGNED_PRE_PROOF_EXACT_PERMIT",
 "HOLD_P7_SIGNED_PRE_PROOF_PREPARED_FRAGMENT_SCOPE",
 "HOLD_P7_SIGNED_PRE_PROOF_PROSPECTIVE_WINDOW",
 "HOLD_P7_SIGNED_PRE_PROOF_FIELD_SCOPE",
 "REFUSED_P5_CD_GH_TICK_P7_PRESERVATION_PROOF_WRONG_EXACT_PACKET"
]);
export function isMemberLocalPreProofRefusal(error){
 return error instanceof Error&&error.code===undefined&&memberLocalProofRefusals.has(error.message);
}
// This is only the old scheduled tick's no-mutation preflight HOLD.
// It never grants another attempt for an unknown claim or write.
export function isIndependentPreflightOnlyHold(report){
 return !!report&&report.schema==="v39.phase5.cd-gh-bounded-pre-tick.v1"&&
 report.status==="HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY"&&
 int(report.preflightHeld,1,96)&&int(report.claimed,0,2)&&report.verified===report.claimed&&
 Array.isArray(report.results)&&report.results.length===report.claimed&&
 Array.from(report.results).every(x=>x?.result==="VERIFIED_ON_TIME"&&typeof x.taskId==="string"&&/^[0-9]{1,24}$/.test(x.taskId)&&x.confirmedStage14SerializationAbort===undefined&&x.confirmedStage14IdentityLockAbort===undefined)&&
 new Set(report.results.map(x=>x.taskId)).size===report.claimed&&
 Array.isArray(report.reaped)&&report.reaped.length===0&&report.providerCalls===0&&report.paidProviderCalls===0&&report.tasksEnqueued===0&&report.independentScientificFreezeGranted===false&&report.phase6PaidGoGrantedByTick===false;
}

/** A current-later-T6/T90 V0092 lease exists, but a separately acquired
 * existing-PG source advisory lock was BUSY before WRITE_STARTED. The single
 * claimed task safely remains unstarted for the independent lease watchdog.
 * This is neither a completed PRE nor a confirmed rollback/retry authority.
 * Only independently verified signed siblings may continue other shards.
 */
export function isIndependentSourceFenceBusyHold(report){
 if(!report||report.schema!=="v39.phase5.cd-gh-bounded-pre-tick.v1"||
  report.status!=="HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY"||
  !int(report.claimed,1,2)||!int(report.verified,0,2)||
  report.preflightHeld!==undefined&&report.preflightHeld!==0||
  !Array.isArray(report.results)||report.results.length!==report.claimed||
  !Array.isArray(report.reaped)||report.reaped.length!==0||
  report.providerCalls!==0||report.paidProviderCalls!==0||
  report.tasksEnqueued!==0||report.independentScientificFreezeGranted!==false||
  report.phase6PaidGoGrantedByTick!==false)return false;
 let busy=0,verified=0;
 const seen=new Set();
 for(const row of report.results){
  if(!row||typeof row.taskId!=="string"||!/^[0-9]{1,24}$/.test(row.taskId)||
     seen.has(row.taskId)||row.confirmedStage14SerializationAbort!==undefined||
     row.confirmedStage14IdentityLockAbort!==undefined)return false;
  seen.add(row.taskId);
  if(row.result==="VERIFIED_ON_TIME"&&row.failureCategory===undefined){verified++;continue;}
  if(row.result==="CLAIMED_NOT_STARTED"&&
     row.failureCategory==="SOURCE_FENCE:BUSY_AFTER_CLAIM_BEFORE_WRITE"){busy++;continue;}
  return false;
 }
 return busy>0&&verified===report.verified;
}

// Connect to the existing independent lane supervisor: one fresh bounded
// roster per wake, per-member isolation, no new scheduler or database queue.

// Preserve an eligible base PRE when an optional, independently reviewed
// supplement is stale/conflicting at the actual issue clock. No extra source
// read, durable claim, provider call, or second writer. The signed proof still
// authenticates every observed value; FIDS/base proof drift remains a hold.
export function selectProofBoundPreMaterial({prepared,proof,claim,issuedAtUtc,optionalReceived=false,policy}){
 need(typeof prepared?.buildAt==="function"&&typeof proof?.bindFeatures==="function"&&
  typeof issuedAtUtc==="string"&&claim&&typeof claim==="object","PROOF_MATERIAL_SCOPE");
 const check=omitOptional=>{
  const material=prepared.buildAt(issuedAtUtc,claim,omitOptional);
  matchMaterial(claim,material.scope);
  need(material.scope.issuedAtUtc===issuedAtUtc,"PROOF_MATERIAL_CLOCK");
  const selected=typeof proof.selectFeatures==="function"&&!omitOptional
   ?proof.selectFeatures(material.features,issuedAtUtc,claim.sourceExpiresAtUtc)
   :{features:material.features,verifiedFields:proof.bindFeatures(material.features,issuedAtUtc,claim.sourceExpiresAtUtc),optionalOmitted:omitOptional};
  // A signed exact standalone packet cannot silently change. Verify its
  // precomputed bytes before WRITE_STARTED and again at the issue clock.
  const pin=selected.verifiedFields.preparedFragment;
  if(pin&&policy){
   const draft=buildCanonicalPreFragment(policy,{...material.scope,transformedAtUtc:issuedAtUtc},selected.features,{packetId:pin.packetId,rowId:pin.rowId,separatelyVerifiedFields:selected.verifiedFields.separatelyVerifiedFields});
   need(draft.fullParityCandidate&&draft.packetSha256===pin.packetSha256,"PREPARED_FRAGMENT_DRIFT");
  }
  return {material:{...material,features:selected.features},verifiedFields:selected.verifiedFields,optionalOmitted:selected.optionalOmitted};
 };
 try{return check(false)}catch(error){
  if(!optionalReceived||!["UV022_PRE_FIELD_PROOF_SELECTED_VALUE_DRIFT","UV022_PRE_FIELD_PROOF_UNREVIEWED_SUPPLEMENTAL"].includes(error?.message))throw error;
  return check(true);
 }
}
// The native T24/T6/T90 reader can return independently verified siblings
// even when one selected archive entry has malformed transport metadata.
// Snapshot all usable review bytes and SHA pins before ANY durable V0092
// claim. Never call the selected array's iterator/filter or a row getter.
// A rejected row is not a signed/eligible packet; it cannot issue a lease,
// suppress a good separate horizon, or imply a completed due scan.
export function snapshotReviewedPreRosterPage(raw,max=96){
 try{
  if(!Array.isArray(raw)||Object.getPrototypeOf(raw)!==Array.prototype||
   !int(max,1,96))return null;
  const n=Object.getOwnPropertyDescriptor(raw,"length")?.value;
  if(!int(n,0,max))return null;
  const entries=[];let rejected=0;
  for(let i=0;i<n;i++){
   try{
    const slot=Object.getOwnPropertyDescriptor(raw,String(i));
    if(!slot?.enumerable||!Object.hasOwn(slot,"value"))throw Error("INDEX");
    const e=slot.value;
    if(!e||typeof e!=="object"||Array.isArray(e)||
     ![Object.prototype,null].includes(Object.getPrototypeOf(e)))throw Error("ENTRY");
    const d=Object.getOwnPropertyDescriptors(e),keys=Reflect.ownKeys(d);
    if(keys.length<2||keys.length>12||keys.some(k=>typeof k!=="string"||
      !d[k].enumerable||!Object.hasOwn(d[k],"value")||
      ["__proto__","constructor","prototype"].includes(k)))throw Error("PROPERTIES");
    const bytes=copyBoundedSourceBytes(d.bytes?.value,1048576),digest=d.packetSha256?.value;
    // Hash the private copy that will actually reach the reviewer. Hashing
    // the caller's Buffer first permits an overridden valueOf to substitute
    // different bytes during Buffer.from().
    if(!bytes||!sha(digest)||hash(bytes)!==digest)throw Error("DIGEST");
    entries.push(Object.freeze({bytes,packetSha256:digest}));
   }catch{rejected++}
  }
  return Object.freeze({entries:Object.freeze(entries),selected:n,rejected});
 }catch{return null}
}
// The durable V0092 lease actor has already mutated its own database when
// privateClaims arrives. Never execute an array iterator, getter, inherited
// method or Proxy trap that could lose the result and accidentally authorize
// a second queue claim. A malformed *claim collection* is one whole-page
// NO_REPLAY hold; unlike a pre-claim signed roster, it is NOT safe to drop an
// unidentified leased member and attempt unrelated writes.
export function snapshotClaimedPreLeases(raw,expected){
 try{
  if(!int(expected,0,2)||!Array.isArray(raw)||
    Object.getPrototypeOf(raw)!==Array.prototype)return null;
  const n=Object.getOwnPropertyDescriptor(raw,"length")?.value;
  if(n!==expected)return null;
  const claims=[],seen=new Set();
  for(let i=0;i<n;i++){
   const d=Object.getOwnPropertyDescriptor(raw,String(i));
   if(!d?.enumerable||!Object.hasOwn(d,"value")||!d.value||
    seen.has(d.value))return null;
   seen.add(d.value);claims.push(d.value);
  }
  return claims;
 }catch{return null}
}
export function createProductionPreTick({queue,readReviewedEntries,owner,allowedHorizons,limit,leaseSeconds,signal,pagesPerWake=1}){
 need(typeof queue?.claim==="function"&&typeof queue?.preserve==="function"&&typeof readReviewedEntries==="function"&&typeof signal?.aborted==="boolean"&&int(pagesPerWake,1,3),"TICK_SCOPE");
 let active=false;
 // One already-commissioned queue/reader owns all three horizons. Each page
 // has its own signed archive selection and DB claim; no new scheduler,
 // paid call, actor, queue, or cross-horizon approval is constructed here.
 const onePage=async(seen)=>{
  if(signal.aborted)return hold("PRE_STOPPED");
  try{
   let entries;try{entries=await readReviewedEntries({limit:96,signal})}catch{return hold(signal.aborted?"PRE_STOPPED":"PRE_SELECTION_UNAVAILABLE")}
   if(signal.aborted)return hold("PRE_STOPPED");
   const page=snapshotReviewedPreRosterPage(entries);
   if(!page)return hold("PRE_SELECTION_INVALID");
   entries=page.entries;
   if(!entries.length&&page.rejected)
    return {status:"PRE_SELECTION_PARTIAL_RECONCILIATION_REQUIRED",
     selected:page.selected,claimed:0,processed:0,verified:0,
     rejected:page.rejected,conflictingMembers:0,outcomes:{},providerCalls:0};
   // One 96-member reviewed page can admit only two leased PRE writes.
   // Remember only actually claimed packet digests, not every eligible row
   // on the scanned page. Otherwise the first pair starves the other 94
   // independently eligible T6/T90/T24 members in the next bounded page.
   // A separately held zero-claim page is skipped only for THIS wake.
   if(seen){
    entries=entries.filter(e=>!seen.has(e.packetSha256));
    // An identical already-selected page has no new signed task. Avoid a
    // redundant queue checkout while still letting the next reviewed
    // horizon/shard be examined once in this wake.
    if(!entries.length)return {status:page.rejected?
      "PRE_SELECTION_PARTIAL_RECONCILIATION_REQUIRED":"NO_DUE_WORK",
     selected:page.rejected,claimed:0,processed:0,verified:0,
     rejected:page.rejected,conflictingMembers:0,outcomes:{},providerCalls:0};
   }
   // A claim adapter can lose its acknowledgement after committing a lease.
   // Never treat that exception, or a malformed claim result, as an
   // authoritative empty scan or permission to start a PRE write.
   let selected,privateClaims;
   try{
    const raw=await queue.claim(entries,{owner,allowedHorizons,limit,leaseSeconds});
    // A claim already attempted a durable lease. Inspect all public evidence
    // exactly once without executing a returned accessor. Its protected
    // non-enumerable claim list remains private and is never placed in
    // telemetry, nor converted to a different identity for preservation.
    selected=snapshotWorkerReceipt(raw);
    const claimDescriptor=Object.getOwnPropertyDescriptor(raw,"privateClaims");
    privateClaims=claimDescriptor&&Object.hasOwn(claimDescriptor,"value")?
     claimDescriptor.value:undefined;
   }catch{return hold("PRE_CLAIM_UNKNOWN_NO_REPLAY")}
   if(!validWorkerStatus(selected?.status)||selected.status==="LANE_RESULT_INVALID_NO_REPLAY"||!Number.isSafeInteger(selected?.claimed)||selected.claimed<0||selected.claimed>limit||
    // A signed queue lease can have committed before this ACK. Forged or
    // contradictory selected counts must HOLD without starting a writer.
    // The field is optional only for older synthetic test queue adapters;
    // the protected production queue reports it in the physical receipt.
    (selected.selected!==undefined&&(!Number.isSafeInteger(selected.selected)||
      selected.selected<selected.claimed||selected.selected>96))||
    (selected.claimed>0&&selected.status!=="PRE_CLAIMS_COMMITTED")||
    (selected.claimed===0&&selected.status==="PRE_CLAIMS_COMMITTED"))return hold("PRE_CLAIM_UNKNOWN_NO_REPLAY");
   const rejected=(selected.rejected??0)+page.rejected,
    conflictingMembers=selected.conflictingMembers??0;
   if(![rejected,conflictingMembers].every(x=>Number.isSafeInteger(x)&&x>=0))return hold("PRE_CLAIM_UNKNOWN_NO_REPLAY");
   // The original roster may have both verified claims and rejected peers.
   // Do not lose those counts or turn a scoped HOLD into an empty stop.
   if(!selected.claimed){
    // A known zero-claim page is a read/authority hold, not an attempted
    // lease; suppress repeated scans of those same signed bytes only until
    // the next owner wake, when new proof/review evidence may be available.
    if(seen)for(const e of entries)seen.add(e.packetSha256);
    const status=selected.status==="NO_DUE_WORK"?
     rejected||conflictingMembers?"PRE_PROOF_SELECTION_HELD":signal.aborted?"PRE_STOPPED":"NO_DUE_WORK":selected.status;
    return {status,selected:selected.selected,claimed:0,rejected,conflictingMembers,processed:0,verified:0,outcomes:{},providerCalls:0};
   }
   privateClaims=snapshotClaimedPreLeases(privateClaims,selected.claimed);
   if(privateClaims===null)return hold("PRE_CLAIM_UNKNOWN_NO_REPLAY");
   // Two separate JS objects can represent the same durable task. A
   // reference-only Set would issue two preservation calls for that lease.
   const taskIds=[],claimHorizons=new Map(),claimDigests=new Set();
   let unpinnedSyntheticClaim=false;
   const incomingDigests=new Set(entries.map(e=>e.packetSha256));
   for(const claim of privateClaims){
    // Real durable claims are frozen objects with a positive task ID.
    // Never ignore a malformed object or evaluate a supplied getter: an
    // unidentified claim must not reach an irreversible PRE writer.
    if(claim&&typeof claim==="object"){
     const d=Object.getOwnPropertyDescriptor(claim,"taskId");
     if(!d||!Object.hasOwn(d,"value")||!id(d.value))return hold("PRE_CLAIM_UNKNOWN_NO_REPLAY");
     // The durable queue creates a plain frozen claim. A hostile or
     // accidental accessor must never run when building reporting counters
     // after that irreversible lease. A missing horizon is legacy
     // test-bridge telemetry only and cannot fabricate a horizon count.
     const hd=Object.getOwnPropertyDescriptor(claim,"horizon");
     if(hd&&(!Object.hasOwn(hd,"value")||!horizons.includes(hd.value)))
      return hold("PRE_CLAIM_UNKNOWN_NO_REPLAY");
     claimHorizons.set(claim,hd?.value??null);
     const pd=Object.getOwnPropertyDescriptor(claim,"packetSha256");
     if(pd===undefined)unpinnedSyntheticClaim=true;
     else{
      if(!Object.hasOwn(pd,"value")||!sha(pd.value)||
       !incomingDigests.has(pd.value)||claimDigests.has(pd.value))
       return hold("PRE_CLAIM_UNKNOWN_NO_REPLAY");
      claimDigests.add(pd.value);
     }
     taskIds.push(d.value);
    }
   }
   if(new Set(taskIds).size!==taskIds.length)return hold("PRE_CLAIM_UNKNOWN_NO_REPLAY");
   if(seen){
    // Legacy synthetic queue adapters without a packet pin cannot
    // narrow a durable claim to one immutable roster identity. Fail safe
    // by suppressing the whole page this wake; real V0092 always pins it.
    for(const digest of unpinnedSyntheticClaim?incomingDigests:claimDigests)
     seen.add(digest);
   }
   let verified=0,processed=0,t24WitnessVerified=0,queueAcknowledged=0,verifiedWithoutQueueAck=0,
    optionalSupplementalReaderUnavailable=0,optionalSupplementalSourceFailures=0,
    snapshotVectorVerifiedRows=0,snapshotObservedFeatureSlots=0,snapshotMissingFeatureSlots=0,
    selectedSourceVersionReadbackRows=0,selectedSourceVersionObservedSlots=0,
    allSixteenSourceSlotsObservedAndReadbackRows=0,
    sourceFamilyCoverageReportedRows=0,t6SourceFamilyCoverageReportedRows=0;
   const sourceFamilyCoverage=emptySourceFamilyCoverage(),
    t6SourceFamilyCoverage=emptySourceFamilyCoverage(),
    allSixteenSourceSlotsObservedAndReadbackRowsByHorizon=emptyFullSourceByHorizon(),outcomes={};
   const horizonCounts=Object.fromEntries(horizons.map(h=>[h,{claimed:0,processed:0,verified:0,unstartedClaims:0,t24WitnessVerified:0}]));
   const processedHorizonClaims=Object.fromEntries(horizons.map(h=>[h,0]));
   const readbackMarginsByHorizon=emptyReadbackMargins();
   // Derived solely from the existing independent snapshot readback. This
   // is bounded horizon-level telemetry, not a new grant or per-flight log.
   const featureCoverageByHorizon=Object.fromEntries(horizons.map(h=>[h,{
    reportedRows:0,unreportedRows:0,observedSlots:0,missingSlots:0
   }]));
   for(const claim of privateClaims){
    const horizon=claimHorizons.get(claim);
    if(horizon!==undefined&&horizon!==null)horizonCounts[horizon].claimed++;
   }
   // Distinct horizons have independent cutoff and witness obligations.
   // The existing claim limit is at most two. Start those two already leased
   // members independently so a slow T24 witness or optional read cannot
   // consume the T6/T90 member's cutoff. Same-horizon and legacy unidentified
   // claims retain their serial execution. No claim or write is retried.
   const distinctHorizons=privateClaims.length===2&&
    horizons.includes(claimHorizons.get(privateClaims[0]))&&
    horizons.includes(claimHorizons.get(privateClaims[1]))&&
    claimHorizons.get(privateClaims[0])!==claimHorizons.get(privateClaims[1]);
   const preserveOne=async claim=>{
    if(signal.aborted)return {started:false};
    try{return {started:true,receipt:snapshotWorkerReceipt(await queue.preserve(claim))}}
    catch{return {started:true,receipt:hold("PRE_EXECUTION_UNKNOWN_NO_REPLAY")}}
   };
   const independentResults=distinctHorizons?await Promise.all(privateClaims.map(preserveOne)):null;
   for(let i=0;i<privateClaims.length;i++){
    const claim=privateClaims[i];
    const r0=independentResults?independentResults[i]:await preserveOne(claim);
    if(!r0.started)break;
    let r=r0.receipt;
    if(!validWorkerStatus(r?.status)||r.status==="LANE_RESULT_INVALID_NO_REPLAY"||
     (r?.scientificPreVerified===true)!==verifiedPreStatuses.has(r?.status)||
     (r?.queueAcknowledged===true&&r?.status!=="PRE_FRAGMENT_VERIFIED")||
     ((r?.queueAcknowledged===true||r?.t24WitnessVerified===true)&&r?.scientificPreVerified!==true))
     r=hold("PRE_EXECUTION_UNKNOWN_NO_REPLAY");
    processed++;
    const horizon=claimHorizons.get(claim);
    if(Object.hasOwn(horizonCounts,horizon)){
     horizonCounts[horizon].processed++;
     processedHorizonClaims[horizon]++;
     if(r.scientificPreVerified===true)horizonCounts[horizon].verified++;
     if(r.t24WitnessVerified===true)horizonCounts[horizon].t24WitnessVerified++;
    }
    if(r.scientificPreVerified===true){verified++;if(r.queueAcknowledged!==true)verifiedWithoutQueueAck++}
    if(r.queueAcknowledged===true)queueAcknowledged++;
    if(r.scientificPreVerified===true){
     if(Object.hasOwn(readbackMarginsByHorizon,horizon))
      addReadbackMargins(readbackMarginsByHorizon[horizon],{samples:1,
       minimumCutoffMarginMs:r.readbackCutoffMarginMs,minimumExpiryMarginMs:r.readbackExpiryMarginMs});
     // Readback slot counts are aggregate operational coverage, not proof
     // of long-term rights, full source-backed parity or eligible labels.
     const validVector=r.canonicalFeatureSlots===16&&int(r.observedFeatureSlots,0,16)&&
      int(r.missingFeatureSlots,0,16)&&r.observedFeatureSlots+r.missingFeatureSlots===16;
     if(validVector){
      snapshotVectorVerifiedRows++;snapshotObservedFeatureSlots+=r.observedFeatureSlots;snapshotMissingFeatureSlots+=r.missingFeatureSlots;
      const exactSelected=r.exactSelectedSourceValueReadback===true&&
       r.observedReadbackSelectedSlots===r.observedFeatureSlots;
      if(exactSelected){
       selectedSourceVersionReadbackRows++;
       selectedSourceVersionObservedSlots+=r.observedReadbackSelectedSlots;
      }
      const source=snapshotSourceFamilyCoverage(r.sourceFamilyCoverage,r.observedFeatureSlots,r.missingFeatureSlots);
      // A scientific sixteen-observed case requires ALL five families'
      // observed slots AND exact independent source-version selection
      // readback. It is not source-use rights or physical-label approval.
      if(exactSelected&&source&&r.observedFeatureSlots===16&&
       Object.entries(source).every(([family,v])=>
        v.observedSlots===PRE_SOURCE_SLOT_COUNTS[family]&&v.missingSlots===0)){
       allSixteenSourceSlotsObservedAndReadbackRows++;
       // Attribution comes only from the immutable database lease, never
       // a provider-supplied horizon or mutable flight metadata.
       allSixteenSourceSlotsObservedAndReadbackRowsByHorizon[
        Object.hasOwn(horizonCounts,horizon)?horizon:"UNATTRIBUTED"]++;
      }
      if(source){
       sourceFamilyCoverageReportedRows++;
       // Independently attribute primary-horizon missingness: a T90
       // NOAA/ADS-B observation cannot fill the T6 feature vector.
       const primary=horizon==="T-6h";
       if(primary)t6SourceFamilyCoverageReportedRows++;
       for(const name of Object.keys(sourceFamilyCoverage)){
        sourceFamilyCoverage[name].observedSlots+=source[name].observedSlots;
        sourceFamilyCoverage[name].missingSlots+=source[name].missingSlots;
        if(primary){
         t6SourceFamilyCoverage[name].observedSlots+=source[name].observedSlots;
         t6SourceFamilyCoverage[name].missingSlots+=source[name].missingSlots;
        }
       }
      }
     }
     if(Object.hasOwn(featureCoverageByHorizon,horizon)){
      const bucket=featureCoverageByHorizon[horizon];
      if(validVector){
       bucket.reportedRows++;bucket.observedSlots+=r.observedFeatureSlots;bucket.missingSlots+=r.missingFeatureSlots;
      }else bucket.unreportedRows++;
     }
     if(r.optionalSupplementalReaderUnavailable===1)optionalSupplementalReaderUnavailable++;
     // A source count is diagnostic, not a new authorization or a reason
     // to mark an already verified base PRE as partial. Reject forged
     // or out-of-bound counts instead of copying untrusted numerics.
     if(int(r.optionalSupplementalSourceFailures,0,4))
      optionalSupplementalSourceFailures+=r.optionalSupplementalSourceFailures;
    }
    if(r.t24WitnessVerified===true)t24WitnessVerified++;
    outcomes[r.status]=(outcomes[r.status]??0)+1;
   }
   // A successfully committed lease is already durable work, even if
   // shutdown occurs before its first preservation call. Leave unstarted
   // claims to the existing lease expiry/recovery; never reissue a claim.
   const unstartedClaims=selected.claimed-processed;
   for(const h of horizons)horizonCounts[h].unstartedClaims=horizonCounts[h].claimed-processedHorizonClaims[h];
   const partial=unstartedClaims||processed!==verified||verifiedWithoutQueueAck||rejected||conflictingMembers;
   return {status:partial?"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED":"PRE_TICK_COMPLETE",selected:selected.selected,claimed:selected.claimed,processed,verified,t24WitnessVerified,queueAcknowledged,verifiedWithoutQueueAck,optionalSupplementalReaderUnavailable,optionalSupplementalSourceFailures,snapshotVectorVerifiedRows,snapshotObservedFeatureSlots,snapshotMissingFeatureSlots,snapshotVectorUnreportedRows:verified-snapshotVectorVerifiedRows,selectedSourceVersionReadbackRows,selectedSourceVersionObservedSlots,allSixteenSourceSlotsObservedAndReadbackRows,allSixteenSourceSlotsObservedAndReadbackRowsByHorizon,sourceFamilyCoverageReportedRows,sourceFamilyCoverageUnreportedRows:snapshotVectorVerifiedRows-sourceFamilyCoverageReportedRows,sourceFamilyCoverage,t6SourceFamilyCoverageReportedRows,t6SourceFamilyCoverage,rejected,conflictingMembers,unstartedClaims,outcomes,providerCalls:0,
    horizonCounts,featureCoverageByHorizon,readbackMarginsByHorizon};
  }finally{/* Every queue operation owns its own DB transaction. */}
 };
 return async()=>{
  if(signal.aborted)return hold("PRE_STOPPED");
  need(!active,"TICK_OVERLAP");active=true;
  try{
   if(pagesPerWake===1)return await onePage(null);
   const seen=new Set(),totals={selected:0,claimed:0,processed:0,verified:0,
    t24WitnessVerified:0,queueAcknowledged:0,verifiedWithoutQueueAck:0,
    optionalSupplementalReaderUnavailable:0,optionalSupplementalSourceFailures:0,
    snapshotVectorVerifiedRows:0,snapshotObservedFeatureSlots:0,snapshotMissingFeatureSlots:0,snapshotVectorUnreportedRows:0,
    selectedSourceVersionReadbackRows:0,selectedSourceVersionObservedSlots:0,
    allSixteenSourceSlotsObservedAndReadbackRows:0,
    sourceFamilyCoverageReportedRows:0,sourceFamilyCoverageUnreportedRows:0,
    t6SourceFamilyCoverageReportedRows:0,
    rejected:0,conflictingMembers:0,
    unstartedClaims:0},outcomes={},pageStatuses={};
   const horizonCounts=Object.fromEntries(horizons.map(h=>[h,{claimed:0,processed:0,verified:0,unstartedClaims:0,t24WitnessVerified:0}]));
   const featureCoverageByHorizon=Object.fromEntries(horizons.map(h=>[h,{
    reportedRows:0,unreportedRows:0,observedSlots:0,missingSlots:0
   }]));
   const sourceFamilyCoverage=emptySourceFamilyCoverage(),
    t6SourceFamilyCoverage=emptySourceFamilyCoverage(),
    allSixteenSourceSlotsObservedAndReadbackRowsByHorizon=emptyFullSourceByHorizon(),
    readbackMarginsByHorizon=emptyReadbackMargins();
   let pagesScanned=0,firstHold=null,mutationUncertain=false;
   for(let i=0;i<pagesPerWake&&!signal.aborted;i++){
    const r=await onePage(seen);pagesScanned++;
    if(!validWorkerStatus(r?.status))return hold("PRE_EXECUTION_UNKNOWN_NO_REPLAY");
    pageStatuses[r.status]=(pageStatuses[r.status]??0)+1;
    for(const k of Object.keys(totals))if(Number.isSafeInteger(r[k])&&r[k]>=0)totals[k]+=r[k];
    for(const [k,v] of Object.entries(r.outcomes??{}))
     if(validWorkerStatus(k)&&Number.isSafeInteger(v)&&v>=0)outcomes[k]=(outcomes[k]??0)+v;
    for(const name of Object.keys(sourceFamilyCoverage)){
     for(const k of ["observedSlots","missingSlots"])
      if(Number.isSafeInteger(r.sourceFamilyCoverage?.[name]?.[k])&&r.sourceFamilyCoverage[name][k]>=0)
       sourceFamilyCoverage[name][k]+=r.sourceFamilyCoverage[name][k];
    }
    for(const name of Object.keys(t6SourceFamilyCoverage))
     for(const key of ["observedSlots","missingSlots"])
      if(Number.isSafeInteger(r.t6SourceFamilyCoverage?.[name]?.[key])&&
       r.t6SourceFamilyCoverage[name][key]>=0)
       t6SourceFamilyCoverage[name][key]+=r.t6SourceFamilyCoverage[name][key];
    for(const name of Object.keys(allSixteenSourceSlotsObservedAndReadbackRowsByHorizon))
     if(Number.isSafeInteger(r.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon?.[name])&&
      r.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon[name]>=0)
      allSixteenSourceSlotsObservedAndReadbackRowsByHorizon[name]+=
       r.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon[name];
    for(const h of horizons){
     addReadbackMargins(readbackMarginsByHorizon[h],r.readbackMarginsByHorizon?.[h]);
     for(const k of Object.keys(horizonCounts[h]))
      if(Number.isSafeInteger(r.horizonCounts?.[h]?.[k])&&r.horizonCounts[h][k]>=0)
       horizonCounts[h][k]+=r.horizonCounts[h][k];
     for(const k of Object.keys(featureCoverageByHorizon[h]))
      if(Number.isSafeInteger(r.featureCoverageByHorizon?.[h]?.[k])&&r.featureCoverageByHorizon[h][k]>=0)
       featureCoverageByHorizon[h][k]+=r.featureCoverageByHorizon[h][k];
    }
    if(r.status!=="NO_DUE_WORK"&&r.status!=="PRE_TICK_COMPLETE"&&!firstHold)firstHold=r.status;
    // A lost one-use claim/write ACK must never be followed by a second
    // selection of possibly identical signed packets in the same wake.
    // Independently committed peers from this page remain accounted for.
    if(r.status.includes("NO_REPLAY")||
     Object.keys(r.outcomes??{}).some(s=>s.includes("NO_REPLAY"))){
     mutationUncertain=true;break;
    }
    // One empty or deferred roster page proves nothing about the next
    // independently signed horizon. Always inspect the next bounded page,
    // even after two empty pages: T-6h cannot be starved by empty T-24h
    // or optional T-90m selections. Each page retains its own admission
    // and one-use claim fence. pagesPerWake is hard-bounded at three.
   }
   // A stop after one otherwise successful page does not prove all
   // independently selected horizons were scanned in this wake. Preserve
   // finished PRE evidence, but do not claim complete three-page coverage.
   const interrupted=signal.aborted&&pagesScanned<pagesPerWake;
   const partial=mutationUncertain||interrupted||totals.unstartedClaims>0||
    totals.processed!==totals.verified||totals.verifiedWithoutQueueAck>0||
    totals.rejected>0||totals.conflictingMembers>0||
    firstHold!==null;
   return Object.freeze({status:totals.claimed>0?
    partial?"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED":"PRE_TICK_COMPLETE":
    firstHold??(signal.aborted?"PRE_STOPPED":"NO_DUE_WORK"),
    ...totals,outcomes,providerCalls:0,pagesScanned,
    horizonCounts,featureCoverageByHorizon,sourceFamilyCoverage,
    t6SourceFamilyCoverage,allSixteenSourceSlotsObservedAndReadbackRowsByHorizon,readbackMarginsByHorizon,pageStatuses});
  }finally{active=false}
 };
}
