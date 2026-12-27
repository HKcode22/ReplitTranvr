/**
 * Phase5 P0 Phase6 Day-Epoch signed index issuer/reader candidate.
 * NO production schema, provider call, new worker, child dispatch or paid GO.
 * Works ONLY against independently reviewed, NOT-YET-INSTALLED day-epoch
 * alternative from #658, with the existing V0094 NOLOGIN roles.
 *
 * Unlike the deprecated global V0096 signing format, Ed25519 domain
 * separation binds runDayIndex (1..31) to a distinct bounded index chain.
 * A source registry and all later-PRE/POST registries MUST belong to the
 * same prospective study day. This module does NOT authorize provider
 * Contents use or long-term ML training retention.
 */
import {createHash,createPublicKey,verify} from "node:crypto";

export const P6_DAY_EPOCH_REVIEW_SCHEMA=
 "v39.phase6.day-epoch-index-external-review-ed25519.v1";
export const P6_DAY_EPOCH_REVIEW_AUDIENCE=
 "HKcode22/ReplitTranvr:PHASE6_DAY_EPOCH_INDEX_EXTERNAL_REVIEW";
export const P6_DAY_EPOCH_MODULE_SCHEMA=
 "v39.phase6.day-epoch-private-index-once-no-provider-no-go.v1";
const DOMAIN="HKcode22/ReplitTranvr:PHASE6_DAY_EPOCH_INDEX_EXTERNAL_REVIEW:v1\n";
const TABLE="phase6_private.signed_run_day_index_revision_v39";
const CLAIM="phase6_private.signed_run_day_epoch_claim_v39";
const PACKETS="phase6_private.frozen_native_packet_v39";
const PUB="phase6_private_frozen_publisher_v39";
const READER="phase6_private_frozen_reader_v39";
const LOGPUB=/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/;
const LOGREAD=/^phase6_private_reader_login_[a-z0-9_]{6,50}$/;
const SHA=/^[0-9a-f]{64}$/,CODE=/^[0-9a-f]{40}$/;
const UTC=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const PATH=/^data-collection\/phase5\/frozen\/[A-Za-z0-9_.-]{8,125}\.json$/;
const LANES={SOURCE:"SOURCE_DAY_REGISTRY",
 LATER_PRE:"LATER_PRE_DAY_REGISTRY",POST:"POST_PACKET"};
const MAX7=7*86400000;
const err=c=>{throw Error("HOLD_P6_DAY_EPOCH_INDEX_"+c);};
const sha=b=>createHash("sha256").update(b).digest("hex");
const keys=(x,ks)=>x&&typeof x==="object"&&!Array.isArray(x)&&
 Object.keys(x).sort().join("|")===ks.slice().sort().join("|");
const day=x=>Number.isSafeInteger(x)&&x>=1&&x<=31;
function ts(x){
 if(typeof x!=="string"||!UTC.test(x)||
   !Number.isFinite(Date.parse(x))||new Date(x).toISOString()!==x)
  err("NONEXACT_SIGNED_UTC");
 return Date.parse(x);
}
function clock(x){
 const d=x instanceof Date?x:new Date(String(x));
 if(!Number.isFinite(d.getTime()))err("INVALID_REAL_PG16_CLOCK");
 return d.getTime();
}
export function p6DayEpochReviewPreimage(review){
 if(!keys(review,[
  "schema","audience","runDayIndex","indexRevision",
  "indexSha256","previousIndexSha256","reviewedCodeSha",
  "manifestSha256","calendarSha256","releaseSha256","rightsSha256",
  "externalReviewEvidenceSha256","reviewedAtUtc",
  "validUntilUtc","retentionNotAfterUtc","reviewerPublicKeyFingerprintSha256"
 ]))err("INVALID_REVIEW_CANONICAL_SHAPE");
 return Buffer.concat([Buffer.from(DOMAIN,"utf8"),
  Buffer.from(JSON.stringify(review),"utf8")]);
}
export function verifyP6DayEpochExternalReview({wire,publicKeyPem,pins}){
 const r=wire?.review;
 if(!pins||pins.independentExternalReviewerSignaturePinsApproved!==true||
    !keys(wire,["review","signatureBase64"])||
    !day(r?.runDayIndex)||r?.runDayIndex!==pins.expectedRunDayIndex||
    r.schema!==P6_DAY_EPOCH_REVIEW_SCHEMA||
    r.audience!==P6_DAY_EPOCH_REVIEW_AUDIENCE||
    !Number.isSafeInteger(r.indexRevision)||r.indexRevision<1||
    r.indexRevision>1024||
    r.indexRevision!==pins.expectedIndexRevision||
    !SHA.test(r.indexSha256??"")||
    r.indexSha256!==pins.expectedIndexSha256||
    (r.indexRevision===1?r.previousIndexSha256!==null:
      !SHA.test(r.previousIndexSha256??""))||
    r.previousIndexSha256!==pins.expectedPreviousIndexSha256||
    !CODE.test(r.reviewedCodeSha??"")||
    [
      ["reviewedCodeSha","expectedReviewedCodeSha"],
      ["manifestSha256","expectedManifestSha256"],
      ["calendarSha256","expectedCalendarSha256"],
      ["releaseSha256","expectedReleaseSha256"],
      ["rightsSha256","expectedRightsSha256"],
      ["externalReviewEvidenceSha256","expectedExternalReviewEvidenceSha256"],
      ["reviewerPublicKeyFingerprintSha256","expectedReviewerPublicKeyFingerprintSha256"]
    ].some(([a,b])=>r[a]!==pins[b]||
      !(a==="reviewedCodeSha"?CODE:SHA).test(r[a]??"")))
  err("UNPINNED_WRONG_DAY_OR_STUDY_ED25519_REVIEW");
 const reviewed=ts(r.reviewedAtUtc),valid=ts(r.validUntilUtc),
  expiry=ts(r.retentionNotAfterUtc);
 if(expiry<=reviewed||expiry-reviewed>MAX7||
    valid<=reviewed||valid>expiry)
  err("SIGNED_REVIEW_OR_EXPIRY_OUTSIDE_SEVEN_DAY_BOUND");
 try{
  const key=createPublicKey(publicKeyPem);
  const fingerprint=sha(key.export({type:"spki",format:"der"}));
  const signature=wire.signatureBase64;
  if(key.asymmetricKeyType!=="ed25519"||
     fingerprint!==r.reviewerPublicKeyFingerprintSha256||
     typeof signature!=="string"||
     !/^[A-Za-z0-9+/]{86}==$/.test(signature))
   err("INVALID_ED25519_PUBLIC_KEY_OR_SIGNATURE_FORMAT");
  const sig=Buffer.from(signature,"base64");
  if(sig.length!==64||sig.toString("base64")!==signature||
     !verify(null,p6DayEpochReviewPreimage(r),key,sig))
   err("ED25519_DAY_EPOCH_REVIEW_SIGNATURE_INVALID");
 }catch(e){
  if(String(e?.message??"").startsWith("HOLD_P6_DAY_EPOCH_INDEX_"))throw e;
  err("ED25519_PUBLIC_KEY_INVALID_REDACTED");
 }
 return{review:r,reviewedAtMs:reviewed,
   validUntilMs:valid,retentionNotAfterMs:expiry,
   signatureVerified:true,
   organizationalIndependenceCertifiedHere:false,
   providerContentsOrDerivedWorksRightsCertifiedHere:false};
}
export function validateP6DayEpochIndexBytes(bytes,review){
 if(!Buffer.isBuffer(bytes)||bytes.length<100||bytes.length>1048576)
  err("PRIVATE_INDEX_BYTES_INVALID_SIZE");
 let obj;
 try{obj=JSON.parse(bytes.toString("utf8"));}
 catch{err("PRIVATE_INDEX_BYTES_NOT_JSON");}
 if(!keys(obj,[
  "schema","runDayIndex","revision","previousIndexSha256",
  "manifestSha256","calendarSha256","reviewedCodeSha",
  "reviewedReleaseSha256","reviewedRightsSha256","entries"
 ])||obj.schema!=="v39.phase6.run-day-scoped-append-only-index.v1"||
    obj.runDayIndex!==review.runDayIndex||
    obj.revision!==review.indexRevision||
    obj.previousIndexSha256!==review.previousIndexSha256||
    obj.manifestSha256!==review.manifestSha256||
    obj.calendarSha256!==review.calendarSha256||
    obj.reviewedCodeSha!==review.reviewedCodeSha||
    obj.reviewedReleaseSha256!==review.releaseSha256||
    obj.reviewedRightsSha256!==review.rightsSha256||
    !Array.isArray(obj.entries)||obj.entries.length<1||obj.entries.length>1024)
  err("UNSIGNED_OR_WRONG_DAY_INDEX_PAYLOAD_SHAPE");
 const seenPath=new Set(),seenShard=new Set(),sources=new Map();
 let lastPublication=-Infinity;
 for(const e of obj.entries){
  if(!keys(e,["lane","runDayIndex","shardIndex","filePath",
    "fileSha256","publishedAtUtc","notBeforeUtc","hardLatestUtc",
    "reviewEvidenceSha256","sourceRegistryFilePath",
    "sourceRegistrySha256"])||
    !Object.hasOwn(LANES,e.lane)||
    e.runDayIndex!==review.runDayIndex||
    !Number.isSafeInteger(e.shardIndex)||e.shardIndex<1||
    e.shardIndex>100000||
    !PATH.test(e.filePath??"")||!SHA.test(e.fileSha256??"")||
    !SHA.test(e.reviewEvidenceSha256??"")||
    seenPath.has(e.filePath)||
    seenShard.has([e.lane,e.shardIndex].join(":")))
   err("CROSS_DAY_DUPLICATE_OR_UNPINNED_SHARD");
  const pub=ts(e.publishedAtUtc),
   first=ts(e.notBeforeUtc),last=ts(e.hardLatestUtc);
  if(pub>reviewedEpoch(review)||pub>first||
     pub<lastPublication||first>=last||
     last-first>(e.lane==="POST"?60:180)*60000)
   err("RETROSPECTIVE_OR_INVALID_SHARD_DEADLINE");
  lastPublication=pub;
  seenPath.add(e.filePath);
  seenShard.add([e.lane,e.shardIndex].join(":"));
  if(e.lane==="SOURCE"){
   if(e.sourceRegistryFilePath!==null||e.sourceRegistrySha256!==null)
    err("SOURCE_REGISTRY_SELF_REFERENCE");
   sources.set(e.filePath,e);
  }else if(!PATH.test(e.sourceRegistryFilePath??"")||
   !SHA.test(e.sourceRegistrySha256??""))
   err("NON_SOURCE_SHARD_MISSING_SIGNED_SOURCE");
 }
 for(const e of obj.entries){
  if(e.lane==="SOURCE")continue;
  const source=sources.get(e.sourceRegistryFilePath);
  if(!source||source.fileSha256!==e.sourceRegistrySha256||
     source.runDayIndex!==review.runDayIndex||
     ts(source.publishedAtUtc)>ts(e.publishedAtUtc))
   err("MISSING_OR_CROSS_DAY_SOURCE_PROVENANCE");
 }
 return obj;
}
const reviewedEpoch=r=>ts(r.reviewedAtUtc);
function sameDayPrefix(current,prior){
 if(!prior||
    prior.runDayIndex!==current.runDayIndex||
    prior.revision!==current.revision-1||
    prior.manifestSha256!==current.manifestSha256||
    prior.calendarSha256!==current.calendarSha256||
    prior.reviewedCodeSha!==current.reviewedCodeSha||
    prior.reviewedReleaseSha256!==current.reviewedReleaseSha256||
    prior.reviewedRightsSha256!==current.reviewedRightsSha256||
    !Array.isArray(prior.entries)||
    prior.entries.length>=current.entries.length||
    prior.entries.some((x,i)=>JSON.stringify(x)!==
      JSON.stringify(current.entries[i])))
  err("NON_APPEND_ONLY_SAME_DAY_PREDECESSOR");
}
function validPgId(id,kind,login){
 const publisher=kind==="publisher";
 const group=publisher?PUB:READER;
 const reg=publisher?LOGPUB:LOGREAD;
 if(!id||id.db!=="neondb"||
   Number(id.version)<160000||Number(id.version)>=170000||
   id.ro!==(publisher?"off":"on")||id.replica!==false||
   id.actor!==group||!reg.test(login??"")||id.login!==login||
   id.index_select!==true||id.index_insert!==publisher||
   id.index_update!==false||id.index_delete!==false||
   id.packet_select!==true||id.packet_insert!==publisher||
   id.packet_update!==false||id.packet_delete!==false||
   id.login_enabled!==true||id.login_superuser!==false||
   id.login_createrole!==false||id.login_bypassrls!==false||
   id.group_login!==false||id.group_superuser!==false||
   id.group_bypassrls!==false)
  err("NOT_RESTRICTED_REAL_NEON_PG16_ROLE_OR_ACL");
}
const identitySQL=
 "SELECT current_database() AS db,"+
 "current_setting('server_version_num')::integer AS version,"+
 "current_setting('transaction_read_only') AS ro,"+
 "pg_catalog.pg_is_in_recovery() AS replica,"+
 "current_user AS actor,session_user AS login,clock_timestamp() AS db_now,"+
 "has_table_privilege(current_user,'"+TABLE+"','SELECT') AS index_select,"+
 "has_table_privilege(current_user,'"+TABLE+"','INSERT') AS index_insert,"+
 "has_table_privilege(current_user,'"+TABLE+"','UPDATE') AS index_update,"+
 "has_table_privilege(current_user,'"+TABLE+"','DELETE') AS index_delete,"+
 "has_table_privilege(current_user,'"+PACKETS+"','SELECT') AS packet_select,"+
 "has_table_privilege(current_user,'"+PACKETS+"','INSERT') AS packet_insert,"+
 "has_table_privilege(current_user,'"+PACKETS+"','UPDATE') AS packet_update,"+
 "has_table_privilege(current_user,'"+PACKETS+"','DELETE') AS packet_delete,"+
 "login_role.rolcanlogin AS login_enabled,"+
 "login_role.rolsuper AS login_superuser,"+
 "login_role.rolcreaterole AS login_createrole,"+
 "login_role.rolbypassrls AS login_bypassrls,"+
 "grp.rolcanlogin AS group_login,"+
 "grp.rolsuper AS group_superuser,"+
 "grp.rolbypassrls AS group_bypassrls"+
 " FROM pg_catalog.pg_roles login_role,pg_catalog.pg_roles grp"+
 " WHERE login_role.rolname=session_user AND grp.rolname=current_user";
// Must be called within an explicit READ ONLY transaction. Reuse the
// original exact-role/ACL checks for the stored-review metadata reader.
export async function readP6DayEpochRestrictedReaderClock(client,login){
 const ident=await client.query(identitySQL);
 if(ident?.rowCount!==1)err("NO_ACTUAL_POSTGRESQL_READER_IDENTITY");
 validPgId(ident.rows[0],"reader",login);
 return new Date(clock(ident.rows[0].db_now)).toISOString();
}
// Existing identity/ACL policy, reused by the metadata-only publisher.
export async function readP6DayEpochRestrictedPublisherClock(client,login){
 const ident=await client.query(identitySQL);
 if(ident?.rowCount!==1)err("NO_ACTUAL_POSTGRESQL_PUBLISHER_IDENTITY");
 validPgId(ident.rows[0],"publisher",login);
 return new Date(clock(ident.rows[0].db_now)).toISOString();
}
const indexSQL=
 "SELECT run_day_index,revision,previous_index_sha256,content_sha256,"+
 "reviewed_code_sha,manifest_sha256,calendar_sha256,"+
 "release_sha256,rights_sha256,external_review_sha256,"+
 "externally_reviewed_at_utc,retention_not_after_utc,"+
 "committed_at_utc,payload_bytes FROM "+TABLE+
 " WHERE run_day_index=$1 AND revision=ANY($2::integer[]) ORDER BY revision DESC";
function readRow(row,idx,review,now,expectedSha){
 if(!row||row.run_day_index!==review.runDayIndex||
    row.revision!==idx||row.content_sha256!==expectedSha||
    !Buffer.isBuffer(row.payload_bytes)||
    sha(row.payload_bytes)!==expectedSha||
    row.reviewed_code_sha!==review.reviewedCodeSha||
    row.manifest_sha256!==review.manifestSha256||
    row.calendar_sha256!==review.calendarSha256||
    row.release_sha256!==review.releaseSha256||
    row.rights_sha256!==review.rightsSha256||
    clock(row.retention_not_after_utc)<=now||
    clock(row.committed_at_utc)>now)
  err("INDEX_ROW_UNKNOWN_EXPIRED_OR_CROSS_DAY");
 let obj;
 try{obj=JSON.parse(row.payload_bytes.toString("utf8"));}
 catch{err("INDEX_ROW_INVALID_JSON");}
 // The row still must have only the independently signed day; for older
 // revision, a different reviewedAt is possible, but study pins cannot drift.
 if(obj?.runDayIndex!==review.runDayIndex||obj?.revision!==idx||
   obj?.schema!=="v39.phase6.run-day-scoped-append-only-index.v1")
  err("PREDECESSOR_DAY_OR_SCHEMA_DRIFT");
 return obj;
}
// Existing V0097/V0098 private readers share a caller-owned session.
// A failed rollback acknowledgement is not ordinary missing evidence: the
// same object must never start another read snapshot. The owner of the
// connection retains responsibility for closing it.
const uncertainDayEpochReadClients=new WeakSet();
const readTimeoutSql=Object.freeze({
 packet:"SET LOCAL statement_timeout='12000ms'",
 index:"SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='1500ms'",
 review:"SET LOCAL statement_timeout='8000ms'; SET LOCAL lock_timeout='1200ms'",
 full:"SET LOCAL statement_timeout='18000ms'; SET LOCAL lock_timeout='1500ms'"
});
export async function withP6DayEpochReadSnapshot(client,kind,read,hold){
 if(uncertainDayEpochReadClients.has(client))hold("READ_SESSION_UNUSABLE_AFTER_ROLLBACK");
 if(!Object.hasOwn(readTimeoutSql,kind))hold("INTERNAL_READ_SNAPSHOT_KIND");
 let rollbackAttempted=false;
 const rollback=async()=>{
  rollbackAttempted=true;
  try{await client.query("ROLLBACK");}
  catch{uncertainDayEpochReadClients.add(client);hold("ROLLBACK_UNACKNOWLEDGED");}
 };
 try{
  // Even a rejected BEGIN can have reached PostgreSQL.
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await client.query(readTimeoutSql[kind]);
  const result=await read();
  await rollback();
  return result;
 }catch(e){
  if(!rollbackAttempted)await rollback();
  throw e;
 }
}
// Existing pooled SOURCE and metadata readers share the same acknowledged
// lifecycle. A known-clean rollback permits ordinary release; uncertain
// cleanup or a quarantined client must be physically discarded.
export async function withP6PooledReadSnapshot(pool,kind,read,hold){
 const client=await pool.connect();let discard=false;
 try{return await withP6DayEpochReadSnapshot(client,kind,()=>read(client),reason=>{
  if(reason==="ROLLBACK_UNACKNOWLEDGED"||reason==="READ_SESSION_UNUSABLE_AFTER_ROLLBACK")discard=true;
  return hold(reason);
 });}finally{client.release(discard);}
}
export async function readP6DayEpochIndexCurrentPriorOnce({
 client,pins,wire,publicKeyPem
}){
 if(!client||typeof client.query!=="function"||
    pins?.privateDayIndexReadOnlyApproved!==true||
    !LOGREAD.test(pins.expectedReaderSessionLogin??""))
  err("NO_APPROVED_PRIVATE_DAY_INDEX_READER");
 const signed=verifyP6DayEpochExternalReview({wire,publicKeyPem,pins});
 try{
  return await withP6DayEpochReadSnapshot(client,"index",async()=>{
   const identity=await client.query(identitySQL);
   if(identity?.rowCount!==1)err("NO_ACTUAL_POSTGRESQL_READER_IDENTITY");
   const id=identity.rows[0];
   validPgId(id,"reader",pins.expectedReaderSessionLogin);
   const now=clock(id.db_now);
   if(signed.reviewedAtMs>now||signed.validUntilMs<=now||
      signed.retentionNotAfterMs<=now||
      signed.retentionNotAfterMs>now+MAX7)
    err("PRIVATE_DAY_INDEX_REVIEW_EXPIRED");
   const revision=signed.review.indexRevision;
   const wanted=revision===1?[1]:[revision,revision-1];
   const out=await client.query(indexSQL,[signed.review.runDayIndex,wanted]);
   if(out?.rowCount!==wanted.length||
      !Array.isArray(out.rows)||out.rows.length!==wanted.length)
    err("CURRENT_OR_PRIOR_DAY_INDEX_UNAVAILABLE");
   const row=out.rows[0],prior=out.rows[1]??null;
   if(row.previous_index_sha256!==signed.review.previousIndexSha256||
      row.external_review_sha256!==
        signed.review.externalReviewEvidenceSha256||
      clock(row.retention_not_after_utc)!==signed.retentionNotAfterMs)
    err("CURRENT_DAY_INDEX_REVIEW_ROW_DRIFT");
   const current=readRow(row,revision,signed.review,now,
     signed.review.indexSha256);
   validateP6DayEpochIndexBytes(row.payload_bytes,signed.review);
   let previous=null;
   if(revision>1){
    if(!prior||
       prior.content_sha256!==signed.review.previousIndexSha256||
       prior.revision!==revision-1)
     err("PRIOR_SAME_DAY_SHA_NOT_PRESENT");
    if(clock(prior.retention_not_after_utc)<signed.retentionNotAfterMs)
     err("PREDECESSOR_EXPIRES_BEFORE_CURRENT_DAY_INDEX");
    previous=readRow(prior,revision-1,signed.review,now,
       signed.review.previousIndexSha256);
    sameDayPrefix(current,previous);
   }else if(prior)err("GENESIS_MUST_HAVE_NO_PARENT");
 
   const receipt={
    redactedSummary:Object.freeze({
     schema:P6_DAY_EPOCH_MODULE_SCHEMA,
     status:"SIGNED_SAME_DAY_INDEX_CURRENT_PRIOR_READ_NO_DISPATCH",
     runDayIndex:signed.review.runDayIndex,
     revision,indexSha256:signed.review.indexSha256,
     previousIndexSha256:signed.review.previousIndexSha256,
     entryCount:current.entries.length,
     previousEntryCount:previous?.entries.length??0,
     realDbClockUtc:new Date(now).toISOString(),
     exactRestrictedReaderRoleVerified:true,
     actualAllRegistryBytesRead:false,
     privateByteDeleteAndBackupExpiryCertified:false,
     providerCalls:0,databaseWrites:0,githubDispatches:0,
     phase6PaidGo:false
    })
   };
   Object.defineProperties(receipt,{
    currentIndexBytes:{enumerable:false,value:Buffer.from(row.payload_bytes)},
    previousIndexBytes:{enumerable:false,
       value:prior?Buffer.from(prior.payload_bytes):null},
    currentParsedIndex:{enumerable:false,value:current}
   });
   return Object.freeze(receipt);
  },err);
 }catch(e){
  if(String(e?.message??"").startsWith("HOLD_P6_DAY_EPOCH_INDEX_"))
   throw e;
  err("PRIVATE_DB_OR_REVIEW_FAILURE_REDACTED");
 }
}
// Never reuse a caller-owned publisher session after uncertain cleanup or commit.
const uncertainDayEpochPublishClients=new WeakSet();
export async function publishP6DayEpochIndexRevisionOnce({
 client,pins,wire,publicKeyPem,indexBytes,scope
}){
 if(!client||typeof client.query!=="function"||
    !Buffer.isBuffer(indexBytes)||indexBytes.length<100||
    indexBytes.length>1048576||!scope||
    scope.privateDayIndexStorageApproved!==true||
    scope.independentProviderContentsReviewApproved!==true||
    scope.existingPaidDispatchApproved!==false||
    scope.adbAutoCollect!=="0"||scope.phase6ProcessArmed!=="0"||
    pins?.privateDayIndexPublicationApproved!==true||
    !LOGPUB.test(scope.expectedPublisherSessionLogin??"")||
    scope.approvedCodeSha!==pins.expectedReviewedCodeSha||
    scope.approvedCalendarSha256!==pins.expectedCalendarSha256||
    scope.approvedRightsSha256!==pins.expectedRightsSha256||
    scope.approvedRetentionNotAfterUtc!==wire?.review?.retentionNotAfterUtc||
    sha(indexBytes)!==pins.expectedIndexSha256)
  err("NO_APPROVED_DAY_EPOCH_OR_UNREVIEWED_INDEX_BYTES");
 const signed=verifyP6DayEpochExternalReview({wire,publicKeyPem,pins});
 const current=validateP6DayEpochIndexBytes(indexBytes,signed.review);
 const storedWire=scope.persistVerifiedReviewWire===true?
  Buffer.from(JSON.stringify(wire),"utf8"):null;
 if(storedWire&&(storedWire.length<100||storedWire.length>4096))
  err("STORED_REVIEW_WIRE_SIZE");
 if(uncertainDayEpochPublishClients.has(client))
  err("PUBLISH_SESSION_UNUSABLE_AFTER_UNKNOWN_TRANSACTION");
 let commitAttempted=false;
 try{
  // A rejected BEGIN may have reached PostgreSQL. One cleanup attempt is
  // required on every pre-COMMIT failure, including a lost BEGIN reply.
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE");
  await client.query("SET LOCAL statement_timeout='30000ms'; SET LOCAL lock_timeout='3000ms'");
  const ident=await client.query(identitySQL);
  if(ident?.rowCount!==1)err("NO_ACTUAL_POSTGRESQL_PUBLISHER_IDENTITY");
  const id=ident.rows[0];
  validPgId(id,"publisher",scope.expectedPublisherSessionLogin);
  const now=clock(id.db_now);
  if(signed.reviewedAtMs>now||signed.validUntilMs<=now||
     signed.retentionNotAfterMs<=now||
     signed.retentionNotAfterMs>now+MAX7)
   err("PRIVATE_DAY_INDEX_REVIEW_EXPIRED");
  const paths=current.entries.map(e=>e.filePath);
  const registry=await client.query(
   "SELECT logical_path,run_day_index,shard_index,kind,"+
   "content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,"+
   "external_review_sha256,retention_not_after_utc,committed_at_utc"+
   " FROM "+PACKETS+" WHERE logical_path=ANY($1::text[])",[paths]);
  if(registry?.rowCount!==paths.length||
     !Array.isArray(registry.rows)||registry.rows.length!==paths.length)
   err("MISSING_COMMITTED_INDEXED_SAME_DAY_REGISTRIES");
  const rows=new Map(registry.rows.map(r=>[r.logical_path,r]));
  if(rows.size!==paths.length)err("DUPLICATE_PRIVATE_REGISTRY_PATH");
  for(const e of current.entries){
   const r=rows.get(e.filePath);
   if(!r||r.run_day_index!==signed.review.runDayIndex||
     r.shard_index!==e.shardIndex||r.kind!==LANES[e.lane]||
     r.content_sha256!==e.fileSha256||
     r.reviewed_code_sha!==signed.review.reviewedCodeSha||
     r.manifest_sha256!==signed.review.manifestSha256||
     r.rights_sha256!==signed.review.rightsSha256||
     r.external_review_sha256!==e.reviewEvidenceSha256||
     clock(r.retention_not_after_utc)<signed.retentionNotAfterMs||
     clock(r.committed_at_utc)>ts(e.publishedAtUtc))
    err("UNSIGNED_REGISTRY_STUDY_DAY_RIGHTS_OR_EXPIRY");
  }
  const rev=signed.review.indexRevision;
  // Keep the two immutable genesis tests distinct but read them in the
  // same serializable statement. The append path still needs its predecessor.
  const existing=await client.query(rev===1?
   "SELECT (SELECT COUNT(*)::integer FROM "+TABLE+
   " WHERE run_day_index=$1 AND revision=$2) AS n,"+
   "(SELECT COUNT(*)::integer FROM "+CLAIM+
   " WHERE run_day_index=$1) AS claim_n":
   "SELECT COUNT(*)::integer AS n FROM "+TABLE+
   " WHERE run_day_index=$1 AND revision=$2",
   [signed.review.runDayIndex,rev]);
  if(existing?.rowCount!==1||existing.rows?.[0]?.n!==0)
   err("REPEATED_OR_UNCERTAIN_INDEX_REVISION");
  if(rev===1){
   if(existing.rows[0].claim_n!==0)
    err("DAY_GENESIS_ALREADY_CLAIMED_NO_REPLAY");
  }else{
   const previous=await client.query(indexSQL,[
    signed.review.runDayIndex,[rev-1]]);
   if(previous?.rowCount!==1)
    err("SAME_DAY_PREDECESSOR_NOT_COMMITTED");
   const p=previous.rows[0];
   if(p.content_sha256!==signed.review.previousIndexSha256||
      clock(p.retention_not_after_utc)<=now||
      clock(p.retention_not_after_utc)<signed.retentionNotAfterMs)
    err("PREVIOUS_DAY_REVISION_SHA_OR_EXPIRY");
   const earlier=readRow(p,rev-1,signed.review,now,
     signed.review.previousIndexSha256);
   sameDayPrefix(current,earlier);
  }
  const ins=await client.query(
   "INSERT INTO "+TABLE+
   " (run_day_index,revision,previous_index_sha256,content_sha256,"+
   "reviewed_code_sha,manifest_sha256,calendar_sha256,release_sha256,"+
   "rights_sha256,external_review_sha256,externally_reviewed_at_utc,"+
   "retention_not_after_utc,payload_bytes"+
   (storedWire?",review_wire_bytes)":" )")+
   " VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13"+
   (storedWire?",$14)":")"),
   [signed.review.runDayIndex,rev,signed.review.previousIndexSha256,
    signed.review.indexSha256,signed.review.reviewedCodeSha,
    signed.review.manifestSha256,signed.review.calendarSha256,
    signed.review.releaseSha256,signed.review.rightsSha256,
    signed.review.externalReviewEvidenceSha256,
    signed.review.reviewedAtUtc,signed.review.retentionNotAfterUtc,
    indexBytes,...(storedWire?[storedWire]:[])]);
  if(ins?.rowCount!==1)err("INDEX_INSERT_NOT_CONFIRMED");
  const end=await client.query("SELECT clock_timestamp() AS db_now");
  const endMs=clock(end?.rows?.[0]?.db_now);
  if(end?.rowCount!==1||endMs<now||
     endMs>=signed.validUntilMs||endMs>=signed.retentionNotAfterMs)
   err("SIGNED_REVIEW_EXPIRED_BEFORE_COMMIT");
  commitAttempted=true;
  await client.query("COMMIT");
  return Object.freeze({
   schema:P6_DAY_EPOCH_MODULE_SCHEMA,
   status:"ONE_DAY_INDEX_COMMITTED_SEPARATE_READBACK_REQUIRED_NO_GO",
   runDayIndex:signed.review.runDayIndex,revision:rev,
   indexSha256:signed.review.indexSha256,
   registryCount:paths.length,
   independentPostcommitReadbackRequired:true,
   providerCalls:0,githubDispatches:0,phase6PaidGo:false
  });
 }catch(e){
  if(commitAttempted){
   uncertainDayEpochPublishClients.add(client);
   err("UNKNOWN_COMMIT_INDEPENDENT_READBACK_NEVER_REPLAY");
  }
  try{await client.query("ROLLBACK");}
  catch{
   uncertainDayEpochPublishClients.add(client);
   err("PUBLISH_ROLLBACK_UNACKNOWLEDGED");
  }
  if(String(e?.message??"").startsWith("HOLD_P6_DAY_EPOCH_INDEX_"))
   throw e;
  err("PRIVATE_INDEX_DB_OR_SIGNING_FAILURE_REDACTED");
 }
}


/**
 * I254/T251 staged structural component. Verify a separately approved,
 * prospective retirement plan for an entire immutable index epoch.
 * Existing reader validity and physical maximum are NOT interchangeable.
 * This is a planning verifier, NOT a deletion port or live DB attestation.
 * The future locked cleanup must re-read every exact row and all actual
 * dependencies, enforce STOP/actor/clock, and independently verify COMMIT.
 * Packet cleanup, POST separation and activation are deliberately not here.
 */
export const P6_EPOCH_RETIREMENT_REVIEW_SCHEMA="v39.phase6.closed-index-epoch-retirement-review.v1";
const RETIREMENT_DOMAIN="HKcode22/ReplitTranvr:PHASE6_CLOSED_INDEX_EPOCH_RETIREMENT:v1\n";
const retirementKeys=["schema","manifestSha256","calendarSha256","rightsSha256","releaseSha256",
 "runDayIndex","headRevision","headSha256","epochInventorySha256","dependencyClosureEvidenceSha256",
 "reviewerPublicKeyFingerprintSha256","reviewedAtUtc","accessNotAfterUtc","physicalNotAfterUtc",
 "minimumCleanupMarginSeconds"];
export function p6AdvanceEpochRetirementPreimage(review){
 if(!keys(review,retirementKeys))err("RETIREMENT_REVIEW_SHAPE");
 return Buffer.concat([Buffer.from(RETIREMENT_DOMAIN,"utf8"),Buffer.from(JSON.stringify(review),"utf8")]);
}
// Exact, ordered chain commitment. No source-bearing bytes are returned
// or copied into a durable cleanup receipt.
function retirementInventory(revisions){
 return sha(Buffer.from(JSON.stringify(revisions.map(x=>({
  revision:x.wire.review.indexRevision,indexSha256:x.wire.review.indexSha256,
  validUntilUtc:x.wire.review.validUntilUtc,
  retentionNotAfterUtc:x.wire.review.retentionNotAfterUtc
 }))),"utf8"));
}
export function p6AdvanceEpochInventorySha256(revisions){
 if(!Array.isArray(revisions)||revisions.length<1||revisions.length>1024)err("RETIREMENT_INVENTORY_SIZE");
 return retirementInventory(revisions);
}
// The same independently signed plan is authenticated before access closure
// and later using only immutable row/review metadata. The metadata path
// cannot attest a content read, a DB lock, actual dependency closure or
// deletion. Its caller must still acquire the existing deletion fence and
// perform the actual dependency and independent post-COMMIT readbacks.
const retirementMetadataKeys=["run_day_index","revision","previous_index_sha256","content_sha256","reviewed_code_sha",
 "manifest_sha256","calendar_sha256","release_sha256","rights_sha256","external_review_sha256",
 "externally_reviewed_at_utc","retention_not_after_utc","committed_at_utc","review_wire_sha256"];
function verifyRetirementMetadataRow(x,v,signed,now){
 const m=x.row;
 if(Object.hasOwn(x,"indexBytes")||!keys(m,retirementMetadataKeys)||
    m.run_day_index!==v.runDayIndex||m.revision!==v.indexRevision||
    m.previous_index_sha256!==v.previousIndexSha256||m.content_sha256!==v.indexSha256||
    m.reviewed_code_sha!==v.reviewedCodeSha||m.manifest_sha256!==v.manifestSha256||
    m.calendar_sha256!==v.calendarSha256||m.release_sha256!==v.releaseSha256||m.rights_sha256!==v.rightsSha256||
    m.external_review_sha256!==v.externalReviewEvidenceSha256||
    clock(m.externally_reviewed_at_utc)!==signed.reviewedAtMs||
    clock(m.retention_not_after_utc)!==signed.retentionNotAfterMs||
    clock(m.committed_at_utc)<signed.reviewedAtMs||clock(m.committed_at_utc)>=signed.validUntilMs||
    clock(m.committed_at_utc)>now||
    m.review_wire_sha256!==sha(Buffer.from(JSON.stringify(x.wire),"utf8")))
  err("RETIREMENT_EXACT_METADATA_ROW_DRIFT");
}
function verifyP6AdvanceEpochRetirementPlanCore({revisions,retirementWire,retirementPublicKeyPem,
 retirementPins,observedDbClockUtc}={},mode="closed-full"){
 const preparing=mode==="prepare",metadataOnly=mode==="closed-metadata";
 const r=retirementWire?.review;
 if(!retirementPins||retirementPins.independentProspectiveRetirementReviewApproved!==true||
    !keys(retirementWire,["review","signatureBase64"])||!keys(r,retirementKeys)||
    r.schema!==P6_EPOCH_RETIREMENT_REVIEW_SCHEMA||
    !day(r.runDayIndex)||r.runDayIndex!==retirementPins.expectedRunDayIndex||
    !Array.isArray(revisions)||revisions.length<1||revisions.length>1024||
    r.headRevision!==revisions.length||
    !["manifestSha256","calendarSha256","rightsSha256","releaseSha256","headSha256",
      "epochInventorySha256","dependencyClosureEvidenceSha256","reviewerPublicKeyFingerprintSha256"].every(k=>SHA.test(r[k]??""))||
    r.manifestSha256!==retirementPins.expectedManifestSha256||
    r.calendarSha256!==retirementPins.expectedCalendarSha256||
    r.rightsSha256!==retirementPins.expectedRightsSha256||
    r.releaseSha256!==retirementPins.expectedReleaseSha256||
    r.dependencyClosureEvidenceSha256!==retirementPins.expectedDependencyClosureEvidenceSha256||
    r.reviewerPublicKeyFingerprintSha256!==retirementPins.expectedReviewerPublicKeyFingerprintSha256||
    r.headSha256!==retirementPins.expectedHeadSha256||
    r.epochInventorySha256!==retirementPins.expectedEpochInventorySha256)
  err("RETIREMENT_UNAPPROVED_OR_WRONG_SCOPE");
 const now=ts(observedDbClockUtc),reviewed=ts(r.reviewedAtUtc),access=ts(r.accessNotAfterUtc),hard=ts(r.physicalNotAfterUtc),
  margin=r.minimumCleanupMarginSeconds;
 // A new review cannot retroactively close access or convert an already
 // late deletion into on-time compliance.
 if(!Number.isSafeInteger(margin)||margin<1||margin>86400||
    margin!==retirementPins.expectedMinimumCleanupMarginSeconds||
    reviewed>now||reviewed>=access||access>=hard||
    hard-access<margin*1000||now>=hard||(preparing?now>=access:now<access))
  err("RETIREMENT_CLOCK_OR_MARGIN");
 // The planned minimum margin must have been present at access closure.
 // An unexpectedly delayed wake before the immutable maximum is urgent,
 // not an excuse to stop planning lawful cleanup. Retain explicit margin
 // miss evidence; this verifier still cannot authorize any deletion.
 const signature=retirementWire.signatureBase64;
 try{
  const key=createPublicKey(retirementPublicKeyPem);
  if(key.asymmetricKeyType!=="ed25519"||sha(key.export({type:"spki",format:"der"}))!==r.reviewerPublicKeyFingerprintSha256||
     typeof signature!=="string"||!/^[A-Za-z0-9+/]{86}==$/.test(signature))err("RETIREMENT_SIGNATURE");
  const sig=Buffer.from(signature,"base64");
  if(sig.length!==64||sig.toString("base64")!==signature||!verify(null,p6AdvanceEpochRetirementPreimage(r),key,sig))
   err("RETIREMENT_SIGNATURE");
 }catch{err("RETIREMENT_SIGNATURE");}
 let prior=null,priorReview=null,priorSha=null,earliest=Infinity;
 for(const [i,x] of revisions.entries()){
  const signed=verifyP6DayEpochExternalReview({wire:x?.wire,publicKeyPem:x?.publicKeyPem,pins:x?.pins});
  const v=signed.review;
  if(v.indexRevision!==i+1||v.previousIndexSha256!==priorSha||v.runDayIndex!==r.runDayIndex||
     v.manifestSha256!==r.manifestSha256||v.calendarSha256!==r.calendarSha256||
     v.rightsSha256!==r.rightsSha256||v.releaseSha256!==r.releaseSha256||
     signed.reviewedAtMs>reviewed||signed.validUntilMs>access||signed.retentionNotAfterMs<=now||
     preparing&&signed.validUntilMs<=now||
     priorReview&&(v.reviewedCodeSha!==priorReview.review.reviewedCodeSha||
      signed.reviewedAtMs<priorReview.reviewedAtMs||signed.retentionNotAfterMs>priorReview.retentionNotAfterMs))
   err("RETIREMENT_CHAIN_OR_LIVE_REVIEW");
  if(metadataOnly){
   // This consumes exact metadata and detached signed reviews, never
   // old index/registry payload bytes. The separately reviewed inventory
   // commitment binds every original content hash and signed lifetime.
   verifyRetirementMetadataRow(x,v,signed,now);
  }else{
   if(!Buffer.isBuffer(x.indexBytes)||sha(x.indexBytes)!==v.indexSha256)err("RETIREMENT_CHAIN_OR_LIVE_REVIEW");
   const index=validateP6DayEpochIndexBytes(x.indexBytes,v);
   if(prior)sameDayPrefix(index,prior);
   if(index.entries.some(e=>ts(e.hardLatestUtc)>access))err("RETIREMENT_LIVE_INDEX_ROUTE");
   prior=index;
  }
  earliest=Math.min(earliest,signed.retentionNotAfterMs);
  priorReview=signed;priorSha=v.indexSha256;
 }
 if(priorSha!==r.headSha256||earliest!==hard||retirementInventory(revisions)!==r.epochInventorySha256)
  err("RETIREMENT_INVENTORY_OR_MAXIMUM_DRIFT");
 const marginMissed=hard-now<margin*1000;
 return Object.freeze({status:preparing?"PROSPECTIVE_EPOCH_RETIREMENT_PLAN_PREPARED_NO_DELETE":
  metadataOnly?(marginMissed?"CLOSED_EPOCH_URGENT_METADATA_RECHECK_NO_DELETE":"CLOSED_EPOCH_METADATA_RECHECK_NO_DELETE"):
  marginMissed?"CLOSED_EPOCH_URGENT_PLAN_VERIFIED_NO_DELETE":"CLOSED_EPOCH_ADVANCE_PLAN_VERIFIED_NO_DELETE",
  ...(preparing||metadataOnly?{accessClosureReached:!preparing,fullIndexByteChainVerifiedHere:!metadataOnly,
   actualLockedDependencyClosureVerifiedHere:false,detachedReviewMetadataVerifiedHere:metadataOnly}:{}),
  cleanupMarginMissedAtObservation:marginMissed,
  runDayIndex:r.runDayIndex,indexRevisions:revisions.length,
  observedDbClockUtc,accessNotAfterUtc:r.accessNotAfterUtc,physicalNotAfterUtc:r.physicalNotAfterUtc,
  minimumCleanupMarginSeconds:margin,remainingPhysicalMarginSeconds:Math.floor((hard-now)/1000),
  independentLockedDependencyRecheckRequired:true,physicalDeletionAuthorizedHere:false,
  databaseWrites:0,providerCalls:0,phase6PaidGo:false});
}

/** Original full-byte verifier retained for its existing scoped callers. */
export function verifyP6AdvanceEpochRetirementPlan(args){return verifyP6AdvanceEpochRetirementPlanCore(args);}
/** Authenticate the prospective plan while every supplied index review is
 * still within its own access window. This is not permission to delete. */
export function prepareP6AdvanceEpochRetirementPlan(args){return verifyP6AdvanceEpochRetirementPlanCore(args,"prepare");}
/** Recheck the exact signed plan against ordered immutable metadata after
 * access closure, with no index payload read. Inputs must later be obtained
 * under the existing locked deletion boundary; this function alone neither
 * authenticates a DB session nor authorizes any physical mutation. */
export function verifyP6AdvanceEpochRetirementMetadata(args){return verifyP6AdvanceEpochRetirementPlanCore(args,"closed-metadata");}
