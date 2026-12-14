/**
 * Real DISPOSABLE local PG16 only. Signed synthetic SOURCE registries precede
 * the externally reviewed day index and are never real provider Contents.
 */
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import pg from "pg";
import {readFileSync} from "node:fs";
import {readP6NonpaidIndexSnapshot} from "../scripts/v39_phase6_nonpaid_source_day_github_runtime_v39.mjs";
import {runP6PrivateEpochExpiryCore} from "../scripts/v39_phase6_private_epoch_expiry_runtime_v39.mjs";
import {inspectP6PrivateExpiryOwner,commissionP6PrivateExpiryDb} from "../scripts/v39_phase6_private_epoch_expiry_owner_commission_v39.mjs";
import {verifyP5PrimaryExpiryActor,runP5PrimaryExpiry,admitP6PrivateExpiryExtension,P6_PRIVATE_EXPIRY_APPLY} from "../scripts/v39_phase5_primary_fids_expiry_github_v39.mjs";
import {reviewPrivateExpiry,reviewP6ClosedEpochMetadataUnderExpiryFence,applyP6ClosedEpochRetirementUnderExpiryFence,APPROVAL as expiryApproval} from "../scripts/v39_phase6_private_epoch_retention_owner_v39.mjs";
import {
 P6_DAY_EPOCH_REVIEW_SCHEMA,P6_DAY_EPOCH_REVIEW_AUDIENCE,
 p6DayEpochReviewPreimage,publishP6DayEpochIndexRevisionOnce,
 readP6DayEpochIndexCurrentPriorOnce,P6_EPOCH_RETIREMENT_REVIEW_SCHEMA,
 p6AdvanceEpochRetirementPreimage,p6AdvanceEpochInventorySha256,prepareP6AdvanceEpochRetirementPlan
} from "../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs";
import {hydrateP6DayEpochFullRegistriesReadOnly}
 from "../server/lib/disruption/phase6DayEpochFullRegistryReadOnce_v39.mjs";
import {publishP6PrivateSourcePostOnce}
 from "../server/lib/disruption/phase6PrivateSourcePostPublisherOnce_v39.mjs";
import {P6_SOURCE_POST_REVIEW_SCHEMA,P6_SOURCE_POST_REVIEW_AUDIENCE,
 signedP6PrivateSourcePostReviewBytes,readP6PrivateSourcePostOnce}
 from "../server/lib/disruption/phase6PrivateSourcePostReadOnce_v39.mjs";
import {readP6StoredPrivateReviewOnce}
 from "../server/lib/disruption/phase6StoredPrivateReviewReadOnce_v39.mjs";
const p="postgresql://phase6_private_publisher_login_ci_epoch:ci-only-day-pub@127.0.0.1:5432/neondb?sslmode=disable";
const r="postgresql://phase6_private_reader_login_ci_epoch:ci-only-day-read@127.0.0.1:5432/neondb?sslmode=disable";
const owner="postgresql://neondb_owner:ci-only-day-real@127.0.0.1:5432/neondb?sslmode=disable";
if(process.env.CI!=="true"||
 process.env.P6_DAY_EPOCH_REAL_DISPOSABLE_ONLY!=="1"||
 process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||
 process.env.RAPIDAPI_KEY||
 process.env.P6_REAL_DISPOSABLE_OWNER_URL!==owner)
 throw Error("HOLD_NOT_EXPLICITLY_LOCAL_DISPOSABLE_NO_PROVIDER");

const hash=b=>createHash("sha256").update(b).digest("hex");
const key=generateKeyPairSync("ed25519");
const pem=key.publicKey.export({format:"pem",type:"spki"}).toString();
const fp=hash(key.publicKey.export({format:"der",type:"spki"}));
const six=x=>x.repeat(64);
const code="f".repeat(40),manifest=six("a"),calendar=six("b"),
 release=six("c"),rights=six("d"),evidence=six("e");
const n=Date.now();
const t=x=>new Date(n+x).toISOString();
const published=t(-15000),committed=t(-20000),reviewed=t(-10000),
 valid=t(1800000),expire=t(5400000),packetExpire=t(7200000),
 notBefore=t(300000),hardLatest=t(4200000);
function registry(day,shard){
 const path="data-collection/phase5/frozen/source_day"+
  day+"_shard"+shard+"_registry.json";
 const payload=Buffer.from(JSON.stringify({
  schema:"TEST_SYNTHETIC_SOURCE_NO_PROVIDER",
  day,shard,synthetic:true,
  filler:"x".repeat(200)
 }));
 return{path,payload,entry:{
  lane:"SOURCE",runDayIndex:day,shardIndex:shard,
  filePath:path,fileSha256:hash(payload),publishedAtUtc:published,
  notBeforeUtc:notBefore,hardLatestUtc:hardLatest,
  reviewEvidenceSha256:evidence,sourceRegistryFilePath:null,
  sourceRegistrySha256:null
 }};
}
const dbOwner=new pg.Client({connectionString:owner});
await dbOwner.connect();
async function insertRegistry(d,retention=packetExpire){
 const res=await dbOwner.query(
  "INSERT INTO phase6_private.frozen_native_packet_v39 "+
  "(logical_path,run_day_index,shard_index,kind,content_sha256,"+
  "reviewed_code_sha,manifest_sha256,rights_sha256,"+
  "external_review_sha256,externally_reviewed_at_utc,"+
  "retention_not_after_utc,committed_at_utc,payload_bytes)"+
  " VALUES($1,$2,$3,'SOURCE_DAY_REGISTRY',$4,$5,$6,$7,$8,$9,$10,$11,$12)",
  [d.path,d.entry.runDayIndex,d.entry.shardIndex,hash(d.payload),
   code,manifest,rights,evidence,reviewed,retention,committed,d.payload]);
 assert.equal(res.rowCount,1);
}
function indexPacket(day,revision,entries,previousBytes){
 const index={
  schema:"v39.phase6.run-day-scoped-append-only-index.v1",
  runDayIndex:day,revision,
  previousIndexSha256:previousBytes?hash(previousBytes):null,
  manifestSha256:manifest,calendarSha256:calendar,
  reviewedCodeSha:code,reviewedReleaseSha256:release,
  reviewedRightsSha256:rights,entries
 };
 const bytes=Buffer.from(JSON.stringify(index));
 const review={
  schema:P6_DAY_EPOCH_REVIEW_SCHEMA,
  audience:P6_DAY_EPOCH_REVIEW_AUDIENCE,
  runDayIndex:day,indexRevision:revision,indexSha256:hash(bytes),
  previousIndexSha256:index.previousIndexSha256,
  reviewedCodeSha:code,manifestSha256:manifest,
  calendarSha256:calendar,releaseSha256:release,
  rightsSha256:rights,externalReviewEvidenceSha256:evidence,
  reviewedAtUtc:reviewed,validUntilUtc:valid,
  retentionNotAfterUtc:expire,reviewerPublicKeyFingerprintSha256:fp
 };
 const wire={review,signatureBase64:sign(null,
   p6DayEpochReviewPreimage(review),key.privateKey).toString("base64")};
 const pins={
  independentExternalReviewerSignaturePinsApproved:true,
  privateDayIndexPublicationApproved:true,privateDayIndexReadOnlyApproved:true,
  expectedRunDayIndex:day,expectedIndexRevision:revision,
  expectedIndexSha256:hash(bytes),
  expectedPreviousIndexSha256:index.previousIndexSha256,
  expectedReviewedCodeSha:code,expectedManifestSha256:manifest,
  expectedCalendarSha256:calendar,expectedReleaseSha256:release,
  expectedRightsSha256:rights,
  expectedExternalReviewEvidenceSha256:evidence,
  expectedReviewerPublicKeyFingerprintSha256:fp,
  expectedReaderSessionLogin:"phase6_private_reader_login_ci_epoch"
 };
 const scope={
  privateDayIndexStorageApproved:true,
  independentProviderContentsReviewApproved:true,
  existingPaidDispatchApproved:false,adbAutoCollect:"0",
  phase6ProcessArmed:"0",expectedPublisherSessionLogin:"phase6_private_publisher_login_ci_epoch",
  approvedCodeSha:code,approvedCalendarSha256:calendar,
  approvedRightsSha256:rights,
  approvedRetentionNotAfterUtc:expire,persistVerifiedReviewWire:true
 };
 return{bytes,wire,pins,scope,review};
}
const pub=new pg.Client({connectionString:p});
const read=new pg.Client({connectionString:r});
await pub.connect();await read.connect();
try{
 await pub.query("SET ROLE phase6_private_frozen_publisher_v39");
 await read.query("SET ROLE phase6_private_frozen_reader_v39");
 const census=async()=>{
  const actual=await readP6NonpaidIndexSnapshot(read,{trust:{expectedReaderSessionLogin:"phase6_private_reader_login_ci_epoch"}});
  const legacy=(await read.query("SELECT d AS run_day_index,"+
   "(SELECT count(*)::int FROM phase6_private.signed_run_day_epoch_claim_v39 c WHERE c.run_day_index=d) AS claim_n,"+
   "(SELECT count(*)::int FROM phase6_private.signed_run_day_index_revision_v39 i WHERE i.run_day_index=d) AS index_n "+
   "FROM generate_series(1,31) d ORDER BY d")).rows;
  assert.deepEqual(actual.rows,legacy);
  assert.equal(actual.rows.length,31);
  return actual.rows;
 };
 const empty=await census();
 assert.ok(empty.every(x=>x.claim_n===0&&x.index_n===0));
 const d1=registry(1,1),d2=registry(1,2),d31=registry(31,1);
 await insertRegistry(d1);await insertRegistry(d2);await insertRegistry(d31);
 const first=indexPacket(1,1,[d1.entry],null);
 const inserted=await publishP6DayEpochIndexRevisionOnce({
  client:pub,pins:first.pins,wire:first.wire,publicKeyPem:pem,
  indexBytes:first.bytes,scope:first.scope
 });
 assert.equal(inserted.revision,1);
 const firstRead=await readP6DayEpochIndexCurrentPriorOnce({
  client:read,pins:first.pins,wire:first.wire,publicKeyPem:pem
 });
 assert.deepEqual(firstRead.currentIndexBytes,first.bytes);
 assert.equal(firstRead.redactedSummary.runDayIndex,1);
 const second=indexPacket(1,2,[d1.entry,d2.entry],first.bytes);
 const out=await publishP6DayEpochIndexRevisionOnce({
  client:pub,pins:second.pins,wire:second.wire,publicKeyPem:pem,
  indexBytes:second.bytes,scope:second.scope
 });
 assert.equal(out.revision,2);
 const secondRead=await readP6DayEpochIndexCurrentPriorOnce({
  client:read,pins:second.pins,wire:second.wire,publicKeyPem:pem
 });
 assert.deepEqual(secondRead.currentIndexBytes,second.bytes);
 assert.deepEqual(secondRead.previousIndexBytes,first.bytes);
 assert.equal(secondRead.redactedSummary.entryCount,2);
 const trust={independentStudyTrustPinsApproved:true,
  expectedReaderSessionLogin:"phase6_private_reader_login_ci_epoch",
  reviewedCodeSha:code,manifestSha256:manifest,calendarSha256:calendar,
  releaseSha256:release,rightsSha256:rights,
  dayReviewerFingerprintSha256:fp,dayReviewerPublicKeyPem:pem,
  queryReviewerFingerprintSha256:fp,queryReviewerPublicKeyPem:pem};
 const scope={privateStoredReviewReadOnlyApproved:true,existingPaidDispatchApproved:false};
 const stored=await readP6StoredPrivateReviewOnce({client:read,trust,scope,
  selector:{kind:"CURRENT_DAY",runDayIndex:1}});
 await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust,scope,
  selector:{kind:"CURRENT_DAY",runDayIndex:2}}),/CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED/);
 // S037: actual restricted PG16 transaction with injected lost acknowledgments.
 // The underlying ROLLBACK is delivered; only the application ACK is lost.
 const cleanupCalls=[];
 const uncertainReader={query:async(sql,...args)=>{
  cleanupCalls.push(sql);
  const value=await read.query(sql,...args);
  if(sql==="ROLLBACK")throw Error("synthetic lost rollback ACK");
  return value;
 }};
 await assert.rejects(readP6StoredPrivateReviewOnce({client:uncertainReader,trust,scope,
  selector:{kind:"CURRENT_DAY",runDayIndex:2}}),/HOLD_P6_STORED_REVIEW_ROLLBACK_UNACKNOWLEDGED/);
 assert.equal(cleanupCalls.filter(q=>q==="ROLLBACK").length,1);
 const failedLength=cleanupCalls.length;
 await assert.rejects(readP6StoredPrivateReviewOnce({client:uncertainReader,trust,scope,
  selector:{kind:"CURRENT_DAY",runDayIndex:1}}),/READ_SESSION_UNUSABLE_AFTER_ROLLBACK/);
 assert.equal(cleanupCalls.length,failedLength);
 const beginCalls=[];let loseBegin=true;
 const beginReader={query:async(sql,...args)=>{
  beginCalls.push(sql);
  const value=await read.query(sql,...args);
  if(loseBegin&&sql.startsWith("BEGIN")){loseBegin=false;throw Error("synthetic lost begin ACK");}
  return value;
 }};
 await assert.rejects(readP6StoredPrivateReviewOnce({client:beginReader,trust,scope,
  selector:{kind:"CURRENT_DAY",runDayIndex:1}}),/RESTRICTED_READ_OR_SIGNATURE_HOLD_REDACTED/);
 assert.deepEqual(beginCalls,["BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY","ROLLBACK"]);
 assert.equal((await readP6StoredPrivateReviewOnce({client:beginReader,trust,scope,
  selector:{kind:"CURRENT_DAY",runDayIndex:1}})).pins.expectedIndexRevision,2);
 console.log("S037_ACTUAL_PG16_READ_CLEANUP_ACK_NO_MISSING_DAY_CONTINUATION_PASS");

 assert.equal(stored.pins.expectedIndexRevision,2);
 assert.deepEqual(stored.wire,second.wire);
 const old=await readP6StoredPrivateReviewOnce({client:read,trust,scope,
  selector:{kind:"EXACT_DAY",runDayIndex:1,indexRevision:1,indexSha256:first.review.indexSha256}});
 assert.deepEqual(old.wire,first.wire);
 const again=await readP6DayEpochIndexCurrentPriorOnce({
  client:read,pins:stored.pins,wire:stored.wire,publicKeyPem:stored.publicKeyPem});
 assert.deepEqual(again.currentIndexBytes,second.bytes);
 assert.equal(JSON.stringify(stored).includes(second.wire.signatureBase64),false);
 await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust,scope,
  selector:{kind:"EXACT_DAY",runDayIndex:1,indexRevision:1,indexSha256:six("9")}}),
  /DAY_REVISION_OR_STUDY_SELECTOR_DRIFT/);
 // Atomic signed query publication and dynamic lookup use the original
 // publisher and reader, with private detached review stored on same row.
 const qPath="data-collection/phase5/frozen/sourceq_synthetic_day01.json";
 const qBytes=Buffer.from(JSON.stringify({synthetic:true,filler:"q".repeat(200)}));
 const qReview={schema:P6_SOURCE_POST_REVIEW_SCHEMA,audience:P6_SOURCE_POST_REVIEW_AUDIENCE,
  kind:"SOURCE_QUERY_PACKET",logicalPath:qPath,contentSha256:hash(qBytes),
  reviewedCodeSha:code,manifestSha256:manifest,rightsSha256:rights,
  runDayIndex:1,shardIndex:1,externalReviewEvidenceSha256:evidence,
  reviewedAtUtc:reviewed,retentionNotAfterUtc:expire,validUntilUtc:valid,
  reviewerPublicKeyFingerprintSha256:fp};
 const qWire={review:qReview,signatureBase64:sign(null,
  signedP6PrivateSourcePostReviewBytes(qReview),key.privateKey).toString("base64")};
 const qPins={independentExternalReviewerSignaturePinsApproved:true,
  privateSourcePostPublishApproved:true,expectedKind:"SOURCE_QUERY_PACKET",
  expectedLogicalPath:qPath,expectedContentSha256:hash(qBytes),
  expectedReviewedMainSha:code,expectedManifestSha256:manifest,
  expectedRightsSha256:rights,expectedExternalReviewEvidenceSha256:evidence,
  expectedReviewerPublicKeyFingerprintSha256:fp,expectedRunDayIndex:1,expectedShardIndex:1};
 await publishP6PrivateSourcePostOnce({client:pub,pins:qPins,wire:qWire,
  reviewerPublicKeyPem:pem,packetBytes:qBytes,scope:{
   privateStoragePublicationApproved:true,separateProviderContentRightsReviewApproved:true,
   existingChildOrPaidDispatchApproved:false,adbAutoCollect:"0",phase6ProcessArmed:"0",
   approvedMainCodeSha:code,expectedPublisherSessionLogin:"phase6_private_publisher_login_ci_epoch",
   approvedRetentionNotAfterUtc:expire,reviewedRightsSha256:rights,
   externalReviewEvidenceSha256:evidence,expectedSourceDayRegistryLogicalPath:null,
   expectedSourceDayRegistrySha256:null,persistVerifiedReviewWire:true
 }});
 const qSelector={kind:"SOURCE_QUERY",runDayIndex:1,shardIndex:1,
  logicalPath:qPath,contentSha256:hash(qBytes)};
 const qStored=await readP6StoredPrivateReviewOnce({client:read,trust,scope,selector:qSelector});
 assert.deepEqual(qStored.wire,qWire);
 const verified=await readP6PrivateSourcePostOnce(read,qStored.pins,qStored.wire,qStored.publicKeyPem);
 assert.deepEqual(verified.privateBytes,qBytes);
 await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust,scope,
  selector:{...qSelector,shardIndex:2}}),/QUERY_REGISTRY_SELECTOR_DRIFT/);
 await assert.rejects(pub.query("UPDATE phase6_private.frozen_native_packet_v39 SET review_wire_bytes=NULL WHERE logical_path=$1",[qPath]));
 const removedQuery=await dbOwner.query("DELETE FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[qPath]);
 assert.equal(removedQuery.rowCount,1);
 await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust,scope,selector:qSelector}),
  /EXACT_COMMITTED_REVIEW_NOT_FOUND/);
 // The existing V0098/V0099 transport also stores POST wires. Test
 // exact independent signer, precommitted SOURCE registry, authentic byte
 // readback, cross-kind refusal and missing-after-deletion behavior.
 const pk=generateKeyPairSync("ed25519"),postPem=pk.publicKey.export({format:"pem",type:"spki"}).toString(),
  postFp=hash(pk.publicKey.export({format:"der",type:"spki"}));
 const postPath="data-collection/phase5/frozen/post_synthetic_day01.json";
 const postBytes=Buffer.from(JSON.stringify({synthetic:true,filler:"p".repeat(300)}));
 const postReview={...qReview,kind:"POST_PACKET",logicalPath:postPath,
  contentSha256:hash(postBytes),shardIndex:3,reviewerPublicKeyFingerprintSha256:postFp};
 const postWire={review:postReview,signatureBase64:sign(null,signedP6PrivateSourcePostReviewBytes(postReview),pk.privateKey).toString("base64")};
 await publishP6PrivateSourcePostOnce({client:pub,pins:{...qPins,expectedKind:"POST_PACKET",
  expectedLogicalPath:postPath,expectedContentSha256:hash(postBytes),expectedShardIndex:3,
  expectedReviewerPublicKeyFingerprintSha256:postFp},wire:postWire,reviewerPublicKeyPem:postPem,
  packetBytes:postBytes,scope:{privateStoragePublicationApproved:true,separateProviderContentRightsReviewApproved:true,
   existingChildOrPaidDispatchApproved:false,adbAutoCollect:"0",phase6ProcessArmed:"0",
   approvedMainCodeSha:code,expectedPublisherSessionLogin:"phase6_private_publisher_login_ci_epoch",
   approvedRetentionNotAfterUtc:expire,reviewedRightsSha256:rights,externalReviewEvidenceSha256:evidence,
   expectedSourceDayRegistryLogicalPath:d1.path,expectedSourceDayRegistrySha256:hash(d1.payload),
   persistVerifiedReviewWire:true}});
 const postTrust={...trust,independentPostReviewerPinsApproved:true,
  postReviewerFingerprintSha256:postFp,postReviewerPublicKeyPem:postPem};
 const postSelector={kind:"POST",runDayIndex:1,shardIndex:3,logicalPath:postPath,contentSha256:hash(postBytes)};
 const postStored=await readP6StoredPrivateReviewOnce({client:read,trust:postTrust,scope,selector:postSelector});
 assert.deepEqual(postStored.wire,postWire);
 const postVerified=await readP6PrivateSourcePostOnce(read,postStored.pins,postStored.wire,postStored.publicKeyPem);
 assert.deepEqual(postVerified.privateBytes,postBytes);
 assert.equal(postVerified.redactedSummary.kind,"POST_PACKET");
 assert.equal(JSON.stringify(postStored).includes(postWire.signatureBase64),false);
 await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust,scope,selector:postSelector}));
 await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust:postTrust,scope,
  selector:{...postSelector,kind:"SOURCE_QUERY"}}),/UNMATCHED_EXACT_SELECTOR/);
 await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust:postTrust,scope,
  selector:{...postSelector,runDayIndex:2}}),/CROSS_DAY_REVIEW/);
 const postRemoved=await dbOwner.query("DELETE FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[postPath]);
 assert.equal(postRemoved.rowCount,1);
 await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust:postTrust,scope,selector:postSelector}),
  /EXACT_COMMITTED_REVIEW_NOT_FOUND/);
 // After publishing r2, the r1 signature is still cryptographically valid.
 // A planner must refuse it; an already-admitted, exact immutable child
 // may still read r1, so new publication does not strand in-flight work.
 await assert.rejects(hydrateP6DayEpochFullRegistriesReadOnly({
  client:read,pins:first.pins,wire:first.wire,publicKeyPem:pem,
  scope:{privateDayRegistryReadOnlyApproved:true,
   existingPaidDispatchApproved:false,requireCurrentRevisionForPlanning:true}
 }),/STALE_OR_MISSING_DAY_REVISION_FOR_PLANNING/);
 const historical=await hydrateP6DayEpochFullRegistriesReadOnly({
  client:read,pins:first.pins,wire:first.wire,publicKeyPem:pem,
  scope:{privateDayRegistryReadOnlyApproved:true,
   existingPaidDispatchApproved:false}
 });
 assert.equal(historical.redactedSummary.indexRevision,1);
 const currentPlanning=await hydrateP6DayEpochFullRegistriesReadOnly({
  client:read,pins:second.pins,wire:second.wire,publicKeyPem:pem,
  scope:{privateDayRegistryReadOnlyApproved:true,
   existingPaidDispatchApproved:false,requireCurrentRevisionForPlanning:true}
 });
 assert.equal(currentPlanning.redactedSummary.indexRevision,2);
 // Physically SELECT both protected SOURCE bytes using the same restricted
 // reader group and one day-scoped signed index. Never print the payload.
 // S038 real PG16: count and transport must share one bounded SQL
 // response. Inspect only metadata/counters, never private bytes in logs.
 const registryTransportCalls=[];
 const transportReader={query:async(sql,...args)=>{
  const value=await read.query(sql,...args);
  if(sql.includes("WITH registry_bounds AS MATERIALIZED")){
   registryTransportCalls.push({bound:args[0][1],rows:value.rowCount});
  }else assert.ok(!sql.includes("sum(octet_length(payload_bytes))"),"no separate aggregate round trip");
  return value;
 }};
 const hydrated=await hydrateP6DayEpochFullRegistriesReadOnly({
  client:transportReader,pins:second.pins,wire:second.wire,publicKeyPem:pem,
  scope:{privateDayRegistryReadOnlyApproved:true,
   existingPaidDispatchApproved:false}
 });
 assert.deepEqual(registryTransportCalls,[{bound:32*1024*1024,rows:2}]);
 // The actual SQL must not transfer any private bytes when its guard
 // refuses. Lower only the disposable test's bound, not runtime policy.
 let deniedTransfers=0;
 const deniedReader={query:async(sql,...args)=>{
  if(!sql.includes("WITH registry_bounds AS MATERIALIZED"))return read.query(sql,...args);
  const value=await read.query(sql,[args[0][0],1]);
  deniedTransfers++;
  assert.equal(value.rowCount,1);
  assert.equal(value.rows[0].bounded_n,2);
  assert.equal(value.rows[0].logical_path,null);
  assert.equal(value.rows[0].payload_bytes,null);
  return value;
 }};
 await assert.rejects(hydrateP6DayEpochFullRegistriesReadOnly({
  client:deniedReader,pins:second.pins,wire:second.wire,publicKeyPem:pem,
  scope:{privateDayRegistryReadOnlyApproved:true,existingPaidDispatchApproved:false}
 }),/PRIVATE_DAY_REGISTRY_SET_MISSING/);
 assert.equal(deniedTransfers,1);
 console.log("S038_ACTUAL_PG16_BOUNDED_REGISTRY_TRANSPORT_SINGLE_RESPONSE_NO_DENIED_PAYLOAD_PASS");
 assert.equal(hydrated.redactedSummary.privateRegistryCount,2);
 assert.equal(hydrated.redactedSummary.actualPrivateRegistryBytesRead,true);
 assert.equal(hydrated.redactedSummary.githubChildDispatches,0);
 assert.deepEqual(hydrated.getFrozen(d1.path),d1.payload);
 assert.deepEqual(hydrated.getFrozen(d2.path),d2.payload);
 assert.deepEqual(Object.keys(hydrated),["redactedSummary"]);
 assert.equal(JSON.stringify(hydrated).includes(d1.path),false);
 assert.equal(JSON.stringify(hydrated).includes("TEST_SYNTHETIC_SOURCE"),false);
 assert.throws(()=>hydrated.getFrozen("unreviewed"),
  /UNSIGNED_PRIVATE_REGISTRY_LOOKUP/);
 await assert.rejects(hydrateP6DayEpochFullRegistriesReadOnly({
  client:read,pins:second.pins,wire:second.wire,publicKeyPem:pem,
  scope:{privateDayRegistryReadOnlyApproved:false,
   existingPaidDispatchApproved:false}
 }),/NO_EXPLICIT_READONLY_APPROVAL/);
 const day31=indexPacket(31,1,[d31.entry],null);
 await publishP6DayEpochIndexRevisionOnce({
  client:pub,pins:day31.pins,wire:day31.wire,
  publicKeyPem:pem,indexBytes:day31.bytes,scope:day31.scope
 });
 const laterDay=await readP6DayEpochIndexCurrentPriorOnce({
  client:read,pins:day31.pins,wire:day31.wire,publicKeyPem:pem
 });
 assert.equal(laterDay.redactedSummary.runDayIndex,31);
 const populated=await census();
 assert.deepEqual(populated[0],{run_day_index:1,claim_n:1,index_n:2});
 assert.deepEqual(populated[30],{run_day_index:31,claim_n:1,index_n:1});
 assert.ok(populated.slice(1,30).every(x=>x.claim_n===0&&x.index_n===0));
 const day31Bytes=await hydrateP6DayEpochFullRegistriesReadOnly({
  client:read,pins:day31.pins,wire:day31.wire,publicKeyPem:pem,
  scope:{privateDayRegistryReadOnlyApproved:true,
   existingPaidDispatchApproved:false}
 });
 assert.equal(day31Bytes.redactedSummary.runDayIndex,31);
 assert.deepEqual(day31Bytes.getFrozen(d31.path),d31.payload);
 // Two short-lived test-only day epochs, published through the genuine
 // publisher. Expire the current head while a previous revision is live.
 // The planner must never select that old live revision while the expired
 // head still exists. A separately admitted exact child may still read it.
 const shortA=registry(3,1),shortB=registry(3,2),shortC=registry(4,1);
 for(const x of [shortA,shortB,shortC]){
  x.entry.notBeforeUtc=t(-14000);x.entry.hardLatestUtc=t(-11000);
  await insertRegistry(x);
 }
 const sa=indexPacket(3,1,[shortA.entry],null);
 await publishP6DayEpochIndexRevisionOnce({client:pub,pins:sa.pins,wire:sa.wire,publicKeyPem:pem,indexBytes:sa.bytes,scope:sa.scope});
 const sb=indexPacket(3,2,[shortA.entry,shortB.entry],sa.bytes),sc=indexPacket(4,1,[shortC.entry],null);
 const localClock=new Date((await dbOwner.query("SELECT clock_timestamp() AS t")).rows[0].t).getTime();
 const shortValid=new Date(localClock+2500).toISOString(),shortRetention=new Date(localClock+4500).toISOString();
 for(const [x,ttl] of [[sb,shortRetention],[sc,expire]]){
  x.review.validUntilUtc=shortValid;x.review.retentionNotAfterUtc=ttl;
  x.wire.signatureBase64=sign(null,p6DayEpochReviewPreimage(x.review),key.privateKey).toString("base64");
  x.scope.approvedRetentionNotAfterUtc=ttl;
  await publishP6DayEpochIndexRevisionOnce({client:pub,pins:x.pins,wire:x.wire,publicKeyPem:pem,indexBytes:x.bytes,scope:x.scope});
 }
 await new Promise(resolve=>setTimeout(resolve,Math.max(0,Date.parse(shortValid)-Date.now()+100)));
 // Independently verified signature expiry is a localized unavailable day,
 // even while its physical storage lifetime remains live.
 for(const day of [3,4])await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust,scope,
  selector:{kind:"CURRENT_DAY",runDayIndex:day}}),/CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED/);
 await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust,scope,selector:{kind:"EXACT_DAY",runDayIndex:3,
  indexRevision:2,indexSha256:sb.review.indexSha256}}),/RESTRICTED_READ_OR_SIGNATURE_HOLD_REDACTED/);
 await new Promise(resolve=>setTimeout(resolve,Math.max(0,Date.parse(shortRetention)-Date.now()+100)));
 await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust,scope,selector:{kind:"CURRENT_DAY",runDayIndex:3}}),
  /CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED/);
 const retainedPrior=await readP6StoredPrivateReviewOnce({client:read,trust,scope,selector:{kind:"EXACT_DAY",runDayIndex:3,
  indexRevision:1,indexSha256:sa.review.indexSha256}});
 assert.equal(retainedPrior.pins.expectedIndexRevision,1);
 await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust:{...trust,rightsSha256:six("0")},scope,
  selector:{kind:"CURRENT_DAY",runDayIndex:3}}),/DAY_REVISION_OR_STUDY_SELECTOR_DRIFT/);
 const liveNext=await readP6StoredPrivateReviewOnce({client:read,trust,scope,selector:{kind:"CURRENT_DAY",runDayIndex:31}});
 assert.equal(liveNext.pins.expectedRunDayIndex,31);
 console.log("P6_CURRENT_DAY_VERIFIED_EXPIRED_HEAD_LOCAL_SKIP_NO_PREVIOUS_FALLBACK_REAL_PG16_PASS");
 // Redacted exact expiry scope: expired head of day3 must retire both
 // revisions together; day31 and its unexpired packet must survive.
 const expiredPacket=registry(3,9);
 await insertRegistry(expiredPacket,t(-1000));
 // Disposable proof of a bounded due-only private cleanup transaction.
 // Reuse the same signed epoch fixtures, preserve existing tested owner
 // path by rolling back all proof effects before proceeding below.
 await dbOwner.query("BEGIN");
 try{
  await dbOwner.query("SET LOCAL p6_review.disposable='1'");
  await dbOwner.query("SET LOCAL statement_timeout='10000ms'");
  await dbOwner.query("CREATE TEMP TABLE p6_review_temp_init(n int) ON COMMIT DROP");
  await dbOwner.query(readFileSync("data-collection/phase5/review-tools/p6_private_due_only_candidate_NOT_FOR_INSTALL.sql","utf8"));
  const secondDue=registry(3,10);
  await insertRegistry(secondDue,t(-1000));
  const otherPath="data-collection/phase5/frozen/source_ci_foreign_due_registry.json";
  const otherManifest="1".repeat(64);
  await dbOwner.query(
   "INSERT INTO phase6_private.frozen_native_packet_v39 "+
   "(logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,committed_at_utc,payload_bytes) "+
   "SELECT $1,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,$2,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,committed_at_utc,payload_bytes "+
   "FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$3",
   [otherPath,otherManifest,expiredPacket.path]);
  const proof=async(limit,m=manifest)=>(await dbOwner.query(
   "SELECT pg_temp.p6_review_private_due_only($1,$2) AS v",[m,limit])).rows[0].v;
  for(const [m,l] of [[manifest,0],[manifest,129],["bad",1],[null,1]]){
   await dbOwner.query("SAVEPOINT bad_scope");
   await assert.rejects(proof(l,m),/INVALID_DISPOSABLE_SCOPE/);
   await dbOwner.query("ROLLBACK TO SAVEPOINT bad_scope");
   await dbOwner.query("RELEASE SAVEPOINT bad_scope");
  }
  const count=async(sql,args=[])=>(await dbOwner.query(sql,args)).rows[0].n;
  const claimN=await count("SELECT count(*)::int n FROM phase6_private.signed_run_day_epoch_claim_v39");
  const a=await proof(1);
  assert.deepEqual(a,{status:"DISPOSABLE_PRIVATE_DUE_ONLY_IN_TX_NOT_COMMIT_PROOF",
   packets:1,indexRevisions:2,earlierIndexRevisionsRetired:1,claimsPreserved:claimN,
   remainingDuePackets:1,remainingExpiredHeads:0,providerCalls:0,phase6PaidGo:false});
  const b=await proof(1);
  assert.equal(b.packets,1);assert.equal(b.indexRevisions,0);
  assert.equal(b.remainingDuePackets,0);
  const c=await proof(1);
  assert.equal(c.packets,0);assert.equal(c.indexRevisions,0);
  for(const path of [shortA.path,d31.path,otherPath])
   assert.equal(await count("SELECT count(*)::int n FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[path]),1);
  assert.equal(await count("SELECT count(*)::int n FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=3"),0);
  assert.equal(await count("SELECT count(*)::int n FROM phase6_private.signed_run_day_epoch_claim_v39"),claimN);
  assert.equal(await count("SELECT count(*)::int n FROM phase6_private.signed_run_day_epoch_claim_v39 WHERE run_day_index=3"),1);
  assert.equal(await count("SELECT count(*)::int n FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=31"),1);
  console.log("P6_PRIVATE_BOUNDED_DUE_ONLY_DISPOSABLE_TX_PROOF_PASS_NO_PRODUCTION_GRANT");
 }finally{await dbOwner.query("ROLLBACK");}
 const plan=await reviewPrivateExpiry(dbOwner);
 assert.equal(plan.closedDays,1);
 assert.equal(plan.indexRevisions,2);
 assert.equal(plan.earlierLiveIndexRevisionsRetired,1);
 assert.equal(plan.expiredPackets,1);
 assert.equal(plan.applied,false);
 await assert.rejects(reviewPrivateExpiry(dbOwner,{apply:true,cutoff:plan.cutoff,expectedScopeSha256:"0".repeat(64),approval:expiryApproval}),/REVIEWED_SCOPE_DRIFT/);
 await assert.rejects(reviewPrivateExpiry(dbOwner,{apply:true,cutoff:plan.cutoff,expectedScopeSha256:plan.scopeSha256}),/EXPLICIT_SCOPE_APPROVAL/);
 const applied=await reviewPrivateExpiry(dbOwner,{apply:true,cutoff:plan.cutoff,expectedScopeSha256:plan.scopeSha256,approval:expiryApproval});
 assert.equal(applied.indexRevisions,2);assert.equal(applied.expiredPackets,1);assert.equal(applied.claimDeletes,0);
 assert.equal((await dbOwner.query('SELECT count(*)::int n FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1',[expiredPacket.path])).rows[0].n,0);
 assert.equal((await dbOwner.query('SELECT count(*)::int n FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1',[shortA.path])).rows[0].n,1);
 assert.equal((await dbOwner.query('SELECT count(*)::int n FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1',[d31.path])).rows[0].n,1);
 await assert.rejects(readP6StoredPrivateReviewOnce({client:read,trust,scope,selector:{kind:"CURRENT_DAY",runDayIndex:3}}),/CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED/);
 await assert.rejects(publishP6DayEpochIndexRevisionOnce({client:pub,pins:sa.pins,wire:sa.wire,publicKeyPem:pem,indexBytes:sa.bytes,scope:sa.scope}),/DAY_GENESIS_ALREADY_CLAIMED_NO_REPLAY/);
 assert.equal((await readP6StoredPrivateReviewOnce({client:read,trust,scope,selector:{kind:"CURRENT_DAY",runDayIndex:31}})).pins.expectedRunDayIndex,31);
 const afterExpiry=await reviewPrivateExpiry(dbOwner,{cutoff:plan.cutoff});
 assert.equal(afterExpiry.indexRevisions,0);assert.equal(afterExpiry.expiredPackets,0);assert.equal(afterExpiry.claimsPreserved,plan.claimsPreserved);
 console.log("P6_EXPIRED_HEAD_ATOMIC_CLOSE_NO_FALLBACK_EXACT_REVIEWED_SCOPE_PG16_PASS");
 // An immutable day1 owner deletion removes its bytes without affecting
 // day31: this proof still requires a separate proper expiry reviewer.
 const removed=await dbOwner.query(
  "DELETE FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=1");
 assert.equal(removed.rowCount,2);
 const afterDelete=await census();
 assert.deepEqual(afterDelete[0],{run_day_index:1,claim_n:1,index_n:0});
 assert.deepEqual(afterDelete[30],{run_day_index:31,claim_n:1,index_n:1});
 console.log("P6_NONPAID_GROUPED_31_DAY_INDEX_CENSUS_REAL_RESTRICTED_PG16_PARITY_PASS");
 await assert.rejects(publishP6DayEpochIndexRevisionOnce({
  client:pub,pins:first.pins,wire:first.wire,
  publicKeyPem:pem,indexBytes:first.bytes,scope:first.scope
 }),/DAY_GENESIS_ALREADY_CLAIMED_NO_REPLAY/);
 const still=await readP6DayEpochIndexCurrentPriorOnce({
  client:read,pins:day31.pins,wire:day31.wire,publicKeyPem:pem
 });
 assert.equal(still.redactedSummary.runDayIndex,31);
 // A still-valid signed index is NOT sufficient when a referenced original
 // has disappeared: the full read must fail closed, without any paid call.
 const missing=await dbOwner.query(
  "DELETE FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",
  [d31.path]);
 assert.equal(missing.rowCount,1);
 let missingTransfers=0;
 const missingReader={query:async(sql,...args)=>{
  const result=await read.query(sql,...args);
  if(sql.includes("WITH registry_bounds AS MATERIALIZED")){
   missingTransfers++;
   assert.equal(result.rowCount,1);
   assert.equal(result.rows[0].bounded_n,0);
   assert.equal(result.rows[0].logical_path,null);
   assert.equal(result.rows[0].payload_bytes,null);
  }
  return result;
 }};
 await assert.rejects(hydrateP6DayEpochFullRegistriesReadOnly({
  client:missingReader,pins:day31.pins,wire:day31.wire,publicKeyPem:pem,
  scope:{privateDayRegistryReadOnlyApproved:true,
   existingPaidDispatchApproved:false}
 }),/INCOMPLETE_OR_OVERSIZE_PRIVATE_DAY_REGISTRY_SET/);
 assert.equal(missingTransfers,1);
 // Exercise the staged function-only candidate on the *actual* B0062
 // schema plus existing V0101 private tables. The old owner tests above
 // remain unchanged. All logins and authorization below are CI-only.
 const baseline=readFileSync("migrations/baseline/B0062__v39_schema_baseline_20261001.sql","utf8")
  .split(/\r?\n/).filter(l=>!/^\\(?:un)?restrict /.test(l)).join("\n");
 assert.equal((await dbOwner.query("SELECT to_regnamespace('clean') IS NULL v")).rows[0].v,true);
 assert.equal(baseline.split("\n").some(l=>l.startsWith("\\")),false);
 await dbOwner.query(baseline);
 await dbOwner.query("RESET search_path");
 await dbOwner.query(readFileSync("migrations/staged/V0079__phase5_fids_31day_physical_attempt_and_original_binding_v39.sql","utf8"));
 await dbOwner.query(readFileSync("migrations/staged/V0103__phase5_bounded_primary_fids_expiry_inert_v39.sql","utf8"));
 const W="phase5_primary_fids_expiry_prod20261116",R="phase5_retention_reader_prod20261114",pw="ci-only-private-expiry";
 await dbOwner.query("CREATE ROLE "+W+" LOGIN NOINHERIT PASSWORD '"+pw+"'; CREATE ROLE "+R+" LOGIN NOINHERIT PASSWORD '"+pw+"'");
 await dbOwner.query("GRANT USAGE ON SCHEMA clean TO "+W+","+R);
 await dbOwner.query("GRANT EXECUTE ON FUNCTION clean.phase5_primary_fids_expiry_sweep_v39(integer),clean.phase5_primary_fids_expiry_stop_v39(text) TO "+W);
 await dbOwner.query("GRANT EXECUTE ON FUNCTION clean.phase5_primary_fids_expiry_status_v39(),clean.phase5_primary_fids_expiry_receipt_v39(text) TO "+R);
 await dbOwner.query("GRANT SELECT(expires_at_utc,deletion_verified_at_utc,content_class,storage_kind,retention_hours) ON clean.provider_content_blob_ref TO "+R);
 const staged=readFileSync("migrations/staged/V0105__phase6_bounded_private_epoch_expiry_inert_v39.sql","utf8");
 await dbOwner.query(staged);
 const base="clean.phase6_private_epoch_expiry_";
 const funcs=[base+"status_v39(text)",base+"receipt_v39(text,text)",base+"sweep_v39(text,integer)",base+"stop_v39(text)"];
 for(const actor of [W,R]){
  const result=await dbOwner.query("SELECT has_function_privilege($1,x,'EXECUTE') allowed FROM unnest($2::text[]) AS x",[actor,funcs]);
  assert(result.rows.every(q=>q.allowed===false));
 }
 // Existing role names only, separate connection sessions, no raw tables or
 // application roles. Production V0105 does not contain any of these grants.
 const inertReview=await inspectP6PrivateExpiryOwner(dbOwner,staged);
 assert.equal(inertReview.privateState,"INERT");
 await dbOwner.query("DROP FUNCTION "+funcs.join(","));
 const absentReview=await inspectP6PrivateExpiryOwner(dbOwner,staged);
 assert.deepEqual(absentReview,{...inertReview,privateState:"ABSENT"});
 await assert.rejects(commissionP6PrivateExpiryDb(dbOwner,staged,inertReview),/REVIEW_DRIFT_OR_ALREADY_GRANTED/);
 // Simulate an error on the second grant: actual function creation and
 // first grant are rolled back in the same disposable PostgreSQL transaction.
 const failSecondGrant={query:async(...a)=>{
  if(typeof a[0]==="string"&&a[0].startsWith("GRANT EXECUTE ON FUNCTION ")&&a[0].endsWith(" TO "+W))
   throw Error("CI_SECOND_GRANT_FAILURE");
  return dbOwner.query(...a);
 }};
 await assert.rejects(commissionP6PrivateExpiryDb(failSecondGrant,staged,absentReview),/CI_SECOND_GRANT_FAILURE/);
 assert.deepEqual(await inspectP6PrivateExpiryOwner(dbOwner,staged),absentReview);
 const commissioned=await commissionP6PrivateExpiryDb(dbOwner,staged,absentReview);
 assert.equal(commissioned.functionsInstalled,4);
 assert.equal(commissioned.functionGrants,4);
 assert.equal(commissioned.newRoles,0);
 assert.equal(commissioned.privateContentWrites,0);
 assert.deepEqual(await inspectP6PrivateExpiryOwner(dbOwner,staged),{...absentReview,privateState:"GRANTED"});
 await assert.rejects(commissionP6PrivateExpiryDb(dbOwner,staged,absentReview),/REVIEW_DRIFT_OR_ALREADY_GRANTED/);
 console.log("P6_V0105_OWNER_ATOMIC_FUNCTION_AND_GRANT_COMMISSION_ROLLBACK_NO_REPLAY_PG16_PASS");
 const w=new pg.Client({connectionString:"postgresql://"+W+":"+pw+"@127.0.0.1:5432/neondb?sslmode=disable"});
 const rr=new pg.Client({connectionString:"postgresql://"+R+":"+pw+"@127.0.0.1:5432/neondb?sslmode=disable",options:"-c default_transaction_read_only=on"});
 await w.connect();await rr.connect();
 try{
  const s=async(m=manifest)=>(await rr.query("SELECT "+base+"status_v39($1) v",[m])).rows[0].v;
  const sw=async(l=1,m=manifest)=>(await w.query("SELECT "+base+"sweep_v39($1,$2) v",[m,l])).rows[0].v;
  const rc=async(id,m=manifest)=>(await rr.query("SELECT "+base+"receipt_v39($1,$2) v",[m,id])).rows[0].v;
  await assert.rejects(s(),/MANIFEST_MISMATCH/);
  await assert.rejects(sw(),/MANIFEST_MISMATCH/);
  await dbOwner.query("INSERT INTO clean.adb_phase6_authorization(authorization_id,manifest_sha256,calendar_hash,config_hash,code_sha,schema_version,phase6_start_date,alert_cap_per_parent_day,unsettled_burst_margin_credits,protected_alert_floor,enabled,predecessor_evidence_ids,revoked_at_utc) VALUES('CI-ONLY-PRIVATE-EXPIRY',$1,$2,$3,$4,'v39',CURRENT_DATE,1900,0,1000,false,'[\"CI-ONLY\"]'::jsonb,clock_timestamp())",[manifest,calendar,release,code]);
  await assert.rejects(sw(1,six("0")),/MANIFEST_MISMATCH/);
  await assert.rejects(sw(129),/INVALID_SCOPE/);
  await assert.rejects(rr.query("SELECT "+base+"sweep_v39($1,1)",[manifest]),{code:"42501"});
  await assert.rejects(w.query("SELECT "+base+"status_v39($1)",[manifest]),{code:"42501"});
  await assert.rejects(w.query("SELECT payload_bytes FROM phase6_private.frozen_native_packet_v39"),{code:"42501"});
  await assert.rejects(rr.query("SELECT value FROM clean.adb_collection_meta"),{code:"42501"});
  await assert.rejects(w.query("DELETE FROM phase6_private.signed_run_day_epoch_claim_v39"),{code:"42501"});
  // I254/T251: exercise the new closed-epoch metadata port on the actual
  // existing schema and primary, not a mock of PostgreSQL lock semantics.
  // Real synthetic signed publication, prospective preparation, closed
  // access, competing locks and independent byte/claim preservation.
  // No early physical deletion is authorized by this regression.
  {
   const advanceDay=(await dbOwner.query("SELECT d FROM generate_series(5,30) d WHERE NOT EXISTS(SELECT 1 FROM phase6_private.signed_run_day_epoch_claim_v39 c WHERE c.run_day_index=d) AND NOT EXISTS(SELECT 1 FROM phase6_private.frozen_native_packet_v39 q WHERE q.run_day_index=d) ORDER BY d LIMIT 1")).rows[0]?.d;
   assert(Number.isInteger(advanceDay));
   const original=registry(advanceDay,1);
   original.entry.notBeforeUtc=t(-14000);original.entry.hardLatestUtc=t(-11000);
   await insertRegistry(original);
   const idx=indexPacket(advanceDay,1,[original.entry],null);
   const dbNow=async()=>new Date((await dbOwner.query("SELECT clock_timestamp() t")).rows[0].t).toISOString();
   const start=Date.parse(await dbNow());
   const access=new Date(start+8000).toISOString(),hard=new Date(start+1800000).toISOString();
   idx.review.validUntilUtc=access;idx.review.retentionNotAfterUtc=hard;
   idx.scope.approvedRetentionNotAfterUtc=hard;
   idx.wire.signatureBase64=sign(null,p6DayEpochReviewPreimage(idx.review),key.privateKey).toString("base64");
   await publishP6DayEpochIndexRevisionOnce({client:pub,pins:idx.pins,wire:idx.wire,publicKeyPem:pem,indexBytes:idx.bytes,scope:idx.scope});
   const independent=generateKeyPairSync("ed25519");
   const retirementPublicKeyPem=independent.publicKey.export({format:"pem",type:"spki"}).toString();
   const material=[{wire:idx.wire,pins:idx.pins,publicKeyPem:pem,indexBytes:idx.bytes}];
   const retirementReview={schema:P6_EPOCH_RETIREMENT_REVIEW_SCHEMA,manifestSha256:manifest,calendarSha256:calendar,
    rightsSha256:rights,releaseSha256:release,runDayIndex:advanceDay,headRevision:1,headSha256:idx.review.indexSha256,
    epochInventorySha256:p6AdvanceEpochInventorySha256(material),dependencyClosureEvidenceSha256:six("9"),
    reviewerPublicKeyFingerprintSha256:hash(independent.publicKey.export({format:"der",type:"spki"})),
    reviewedAtUtc:await dbNow(),accessNotAfterUtc:access,physicalNotAfterUtc:hard,minimumCleanupMarginSeconds:600};
   const retirementWire={review:retirementReview,signatureBase64:sign(null,p6AdvanceEpochRetirementPreimage(retirementReview),independent.privateKey).toString("base64")};
   const retirementPins={independentProspectiveRetirementReviewApproved:true,expectedManifestSha256:manifest,expectedCalendarSha256:calendar,
    expectedRightsSha256:rights,expectedReleaseSha256:release,expectedRunDayIndex:advanceDay,expectedHeadSha256:retirementReview.headSha256,
    expectedEpochInventorySha256:retirementReview.epochInventorySha256,expectedDependencyClosureEvidenceSha256:retirementReview.dependencyClosureEvidenceSha256,
    expectedReviewerPublicKeyFingerprintSha256:retirementReview.reviewerPublicKeyFingerprintSha256,expectedMinimumCleanupMarginSeconds:600};
   const proof={retirementWire,retirementPins,retirementPublicKeyPem};
   const prepared=prepareP6AdvanceEpochRetirementPlan({...proof,revisions:material,observedDbClockUtc:await dbNow()});
   assert.equal(prepared.fullIndexByteChainVerifiedHere,true);assert.equal(prepared.physicalDeletionAuthorizedHere,false);
   const request={...proof,revisions:material.map(({wire,pins,publicKeyPem})=>({wire,pins,publicKeyPem}))};
   await assert.rejects(reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,request),/RETIREMENT_CLOCK_OR_MARGIN/);
   // Wait on the actual primary clock, not an altered process clock or an
   // artificial supplied observedAt. Bound the sleep to this test's 8s span.
   const remaining=Date.parse(access)-Date.parse(await dbNow());
   if(remaining>0)await dbOwner.query("SELECT pg_sleep($1::double precision)",[(remaining+50)/1000]);
   const counts=async()=> (await read.query("SELECT (SELECT count(*)::int FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$1) revisions,(SELECT count(*)::int FROM phase6_private.signed_run_day_epoch_claim_v39 WHERE run_day_index=$1) claims,(SELECT count(*)::int FROM phase6_private.frozen_native_packet_v39 WHERE run_day_index=$1) packets",[advanceDay])).rows[0];
   const before=await counts();assert.deepEqual(before,{revisions:1,claims:1,packets:1});
   // Same real client: a second asynchronous review must refuse before
   // touching the first transaction's locks or issuing a second BEGIN.
   const pendingReview=reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,request);
   await assert.rejects(reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,request),/ADVANCE_REVIEW_SESSION_BUSY/);
   await assert.rejects(reviewPrivateExpiry(dbOwner),/EXPIRY_SESSION_BUSY/);
   const result=await pendingReview;
   assert.equal(result.lockedExactMetadataReadVerified,true);
   assert.equal(result.transactionRolledBack,true);
   assert.deepEqual(result.privatePacketCensus,{packetCount:1,duePacketCount:0,retainedPacketCount:1,foreignPacketCount:0});
   assert.equal(result.databaseConsumerCensus,null);
   assert.equal(result.actualLockedDependencyClosureVerifiedHere,false);
   assert.equal(result.physicalDeletionAuthorizedHere,false);
   assert.equal(result.databaseWrites,0);
   assert.equal(result.cleanupMarginMissedAtObservation,false);
   assert.deepEqual(await counts(),before);
   const pendingLegacy=reviewPrivateExpiry(dbOwner);
   await assert.rejects(reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,request),/ADVANCE_REVIEW_SESSION_BUSY/);
   assert.equal((await pendingLegacy).applied,false);
   assert.deepEqual(await counts(),before);
   await w.query("BEGIN");
   try{
    await w.query("SELECT pg_advisory_xact_lock(390015,106)");
    await assert.rejects(reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,request),/ADVANCE_EXPIRY_FENCE/);
   }finally{await w.query("ROLLBACK");}
   await pub.query("BEGIN");
   try{
    await pub.query("LOCK TABLE phase6_private.frozen_native_packet_v39 IN ROW EXCLUSIVE MODE");
    await assert.rejects(reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,request),{code:"55P03"});
   }finally{await pub.query("ROLLBACK");}
   const invalid={...request,retirementWire:{...retirementWire,signatureBase64:Buffer.alloc(64).toString("base64")}};
   await assert.rejects(reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,invalid),/RETIREMENT_SIGNATURE/);
   // Recover only the rolled-back read transaction, not any mutation.
   assert.equal((await reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,request)).locksReleased,true);
   assert.deepEqual(await counts(),before);
   // Exercise the optional dependency census against actual V0079/V0083/
   // V0087 relations, not a SQL mock. All migrations and fixtures below
   // are local disposable test data; none grants a production actor.
   for(const migration of [
    "V0082__phase5_seven_rest_categories_exposed_partition_hold_v39.sql",
    "V0083__phase5_nonfids_five_category_physical_rest_reservation_v39.sql",
    "V0087__phase5_cd_durable_per_flight_horizon_queue_v39.sql"
   ])await dbOwner.query(readFileSync("migrations/staged/"+migration,"utf8"));
   const emptyConsumers={sourceWindowsAfterClosure:0,targetNonterminalPre:0,
    unattributedNonterminalPre:0,targetQuarantinedPre:0,unattributedQuarantinedPre:0,
    studyOutcomeWindowsAfterClosure:0,targetSourceReservations:0,targetSourceBoundReservations:0,
    targetSourceUnboundReservations:0,studyOutcomeReservations:0,postDayAttributionVerifiedHere:false,
    externalJobDrainVerifiedHere:false};
   const censusRequest={...request,includeConsumerCensus:true};
   assert.deepEqual((await reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,censusRequest)).databaseConsumerCensus,emptyConsumers);
   // A distinct disposable epoch with genuine signed index and retained
   // registry. Both can retire together ONLY with independently reviewed
   // exact packet scope, no outstanding consumers and stopped authority.
   const closedDay=(await dbOwner.query("SELECT d FROM generate_series(5,30) d WHERE NOT EXISTS(SELECT 1 FROM phase6_private.signed_run_day_epoch_claim_v39 c WHERE c.run_day_index=d) AND NOT EXISTS(SELECT 1 FROM phase6_private.frozen_native_packet_v39 q WHERE q.run_day_index=d) ORDER BY d LIMIT 1")).rows[0].d;
   const closedRegistry=registry(closedDay,1);
   closedRegistry.entry.notBeforeUtc=t(-14000);closedRegistry.entry.hardLatestUtc=t(-11000);
   await insertRegistry(closedRegistry);
   const closedIndex=indexPacket(closedDay,1,[closedRegistry.entry],null);
   const closedStart=Date.parse(await dbNow());
   const closedAccess=new Date(closedStart+8000).toISOString(),closedHard=new Date(closedStart+1800000).toISOString();
   closedIndex.review.validUntilUtc=closedAccess;closedIndex.review.retentionNotAfterUtc=closedHard;
   closedIndex.scope.approvedRetentionNotAfterUtc=closedHard;
   closedIndex.wire.signatureBase64=sign(null,p6DayEpochReviewPreimage(closedIndex.review),key.privateKey).toString("base64");
   await publishP6DayEpochIndexRevisionOnce({client:pub,pins:closedIndex.pins,wire:closedIndex.wire,publicKeyPem:pem,indexBytes:closedIndex.bytes,scope:closedIndex.scope});
   const closedMaterial=[{wire:closedIndex.wire,pins:closedIndex.pins,publicKeyPem:pem,indexBytes:closedIndex.bytes}];
   const closedReview={...retirementReview,runDayIndex:closedDay,headSha256:closedIndex.review.indexSha256,
    epochInventorySha256:p6AdvanceEpochInventorySha256(closedMaterial),reviewedAtUtc:await dbNow(),accessNotAfterUtc:closedAccess,physicalNotAfterUtc:closedHard};
   const closedProof={retirementWire:{review:closedReview,signatureBase64:sign(null,p6AdvanceEpochRetirementPreimage(closedReview),independent.privateKey).toString("base64")},
    retirementPublicKeyPem,retirementPins:{...retirementPins,expectedRunDayIndex:closedDay,expectedHeadSha256:closedReview.headSha256,
     expectedEpochInventorySha256:closedReview.epochInventorySha256,expectedPacketRightsReviewSha256:six("8")}};
   assert.equal(prepareP6AdvanceEpochRetirementPlan({...closedProof,revisions:closedMaterial,observedDbClockUtc:await dbNow()}).fullIndexByteChainVerifiedHere,true);
   const left=Date.parse(closedAccess)-Date.parse(await dbNow());if(left>0)await dbOwner.query("SELECT pg_sleep($1::double precision)",[(left+50)/1000]);
   // Disposable V0079 ledger fixture: one irreversibly reserved SOURCE
   // request on the closed day, without a persisted original. No GET,
   // provider credentials or production reservation is involved.
   const retiredChargeDay=new Date(Date.parse(closedAccess)-2*86400000).toISOString().slice(0,10);
   const retiredDispatch=retiredChargeDay+"T01:00:00.000Z",retiredLatest=retiredChargeDay+"T01:02:00.000Z",retiredCutoff=retiredChargeDay+"T01:05:00.000Z";
   const retiredQuery=createHash("sha256").update("disposable-terminal-source-query").digest("hex");
   const retiredReservation=createHash("sha256").update([manifest,retiredQuery,"123456789","1"].join("|")).digest("hex");
   const retiredServiceStart=retiredChargeDay+"T07:05:00.000Z";
   // The actual V0082 INSERT trigger stays enabled. Construct its full
   // exact calendar, partition and seven-category budget prerequisites
   // instead of bypassing the guard for the disposable historical row.
   await dbOwner.query("INSERT INTO clean.adb_phase6_calendar_day(run_day_index,budget_day_id,calendar_hash,config_hash,date_utc,utc_slot,time_class,window_shape,evaluation_partition,draw_type,slot_regions,anchor_icao,pair_airport_set,frozen_draw_seed,scheduled_start_utc,active_duration_minutes,frame_hash) VALUES($1,'P5-CI-TERMINAL',$2,$3,$4::date,'CI','CI','up-to-6h','CI','NEW_TEMPLATE',$5::jsonb,'WSSS',NULL,'terminal-source-ci',$6::timestamptz,360,$7)",[closedDay,calendar,release,retiredChargeDay,JSON.stringify({HUB:"ASIA",MID_A:"MIDDLE_EAST",MID_B:"SOUTH_AMERICA",REGIONAL:"NORTH_AMERICA"}),retiredServiceStart,six("7")]);
   await dbOwner.query("INSERT INTO clean.phase5_fids_cycle_budget_v39(manifest_sha256,cycle_api_ceiling,other_category_reserved_units,protected_api_floor_units,physically_reserved_units) VALUES($1,1000,100,0,2)",[manifest]);
   await dbOwner.query("INSERT INTO clean.phase5_fids_seven_rest_release_v39(manifest_sha256,reviewed_source_request_grid_sha256,reviewed_provider_range_sha256,verified_provider_max_range_minutes,reviewed_category_budget_sha256) VALUES($1,$2,$3,360,$4)",[manifest,six("4"),six("5"),six("6")]);
   await dbOwner.query("INSERT INTO clean.phase5_fids_day_budget_v39(manifest_sha256,run_day_index,budget_day_utc,calendar_hash,config_hash,frame_hash,early_draw_sha256,daily_api_ceiling,daily_other_reserved_units,daily_source_reserved_units) VALUES($1,$2,$3::date,$4,$5,$6,$7,100,0,2)",[manifest,closedDay,retiredChargeDay,calendar,release,six("7"),six("8")]);
   await dbOwner.query("INSERT INTO clean.phase5_fids_utc_charge_budget_v39(manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units,physically_reserved_units) VALUES($1,$2::date,100,0,2)",[manifest,retiredChargeDay]);
   await dbOwner.query("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,github_run_id,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,provider_api_version,fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc,last_reserved_attempt,state) VALUES($1,$2,$3,'ci-closed-terminal-source','HUB','T-6h','WSSS',$4,$5,$6,$7,'123456789',$8::timestamptz,$8::timestamptz+interval '6 hours','15:05','21:05','Asia/Singapore','ci','ci',$9::timestamptz,$10::date,$11::timestamptz,$12::timestamptz,1,'ACTIVE')",
    [retiredQuery,manifest,closedDay,six("8"),release,rights,six("9"),retiredServiceStart,retiredDispatch,retiredChargeDay,retiredLatest,retiredCutoff]);
   await dbOwner.query("INSERT INTO clean.phase5_fids_exact_query_partition_v39(query_digest,manifest_sha256,segment_index,partition_index,window_shape,rest_category,reviewed_provider_range_sha256) VALUES($1,$2,1,1,'up-to-6h','FIDS_BASE_UNITS',$3)",[retiredQuery,manifest,six("5")]);
   for(const category of ["FIDS_BASE_UNITS","FIDS_SPLIT_UNITS","FIDS_RETRY_UNIT_BUDGET","VALIDATION_UNIT_BUDGET","OUTCOME_REST_UNIT_BUDGET","HISTORY_BOOTSTRAP_UNIT_BUDGET","DIAGNOSTIC_UNIT_BUDGET"]){
    const planned=category==="FIDS_BASE_UNITS"?2:0;
    await dbOwner.query("INSERT INTO clean.phase5_fids_cycle_rest_category_cap_v39(manifest_sha256,category,ceiling_units) VALUES($1,$2,$3)",[manifest,category,planned]);
    await dbOwner.query("INSERT INTO clean.phase5_fids_utc_rest_category_budget_v39(manifest_sha256,charge_day_utc,category,planned_units) VALUES($1,$2::date,$3,$4)",[manifest,retiredChargeDay,category,planned]);
   }
   await dbOwner.query("INSERT INTO clean.phase5_fids_physical_attempt_v39(reservation_sha256,query_digest,manifest_sha256,github_run_id,committed_at_utc,observed_selected_at_utc,charged_utc_date) VALUES($1,$2,$3,'123456789',$4::timestamptz,$4::timestamptz,$5::date)",
    [retiredReservation,retiredQuery,manifest,retiredDispatch,retiredChargeDay]);
   assert.equal((await dbOwner.query("SELECT physically_reserved_units FROM clean.phase5_fids_utc_rest_category_budget_v39 WHERE manifest_sha256=$1 AND charge_day_utc=$2::date AND category='FIDS_BASE_UNITS'",[manifest,retiredChargeDay])).rows[0].physically_reserved_units,2);
   const closedMetadataRequest={...closedProof,revisions:closedMaterial.map(({wire,pins,publicKeyPem})=>({wire,pins,publicKeyPem})),includeConsumerCensus:true,includeOutcomeAttributionInventory:true};
   const terminalCensus=await reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,closedMetadataRequest);
   assert.equal(terminalCensus.databaseConsumerCensus.targetSourceReservations,1);
   assert.equal(terminalCensus.databaseConsumerCensus.targetSourceBoundReservations,0);
   assert.equal(terminalCensus.databaseConsumerCensus.targetSourceUnboundReservations,1);
   assert.equal(terminalCensus.sourceTerminalInventory.length,1);
   const terminalRow=terminalCensus.sourceTerminalInventory[0];
   assert.match(terminalRow.ledgerRowSha256,/^[a-f0-9]{64}$/);
   assert.equal(terminalRow.latestRelevantUtc,retiredLatest);
   assert.equal((await reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,closedMetadataRequest)).sourceTerminalInventory[0].ledgerRowSha256,terminalRow.ledgerRowSha256);
   const inv=(await dbOwner.query("SELECT count(*)::int n,min(retention_not_after_utc) earliest,encode(sha256(convert_to(COALESCE(jsonb_agg(jsonb_build_array(logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,external_review_sha256,to_char(externally_reviewed_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),to_char(retention_not_after_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),to_char(committed_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US')) ORDER BY logical_path COLLATE \"C\"),'[]'::jsonb)::text,'UTF8')),'hex') digest FROM phase6_private.frozen_native_packet_v39 WHERE run_day_index=$1",[closedDay])).rows[0];
   assert.equal(inv.n,1);
   const finalReview={schema:"v39.phase6.closed-index-final-closure.v1",manifestSha256:manifest,runDayIndex:closedDay,headRevision:1,
    headSha256:closedReview.headSha256,dependencyClosureEvidenceSha256:closedReview.dependencyClosureEvidenceSha256,reviewedAtUtc:await dbNow(),
    externalDrainEvidenceSha256:six("7"),allAffectedJobsTerminal:true,allConsumersClosed:true,packetInventorySha256:inv.digest,packetCount:1,
    packetAccessNotAfterUtc:closedAccess,packetPhysicalNotAfterUtc:new Date(inv.earliest).toISOString(),packetRightsReviewSha256:six("8"),
    packetEarlyRetirementApproved:true,operationId:"P6-ADVANCE-12345678-1234-1234-1234-123456789abc"};
   const signedFinal=x=>({review:x,signatureBase64:sign(null,Buffer.from("HKcode22/ReplitTranvr:PHASE6_CLOSED_INDEX_FINAL_CLOSURE:v1\n"+JSON.stringify(x)),independent.privateKey).toString("base64")});
   const signedTerminal=x=>({review:x,signatureBase64:sign(null,Buffer.from("HKcode22/ReplitTranvr:PHASE6_CLOSED_INDEX_FINAL_CLOSURE:v2\n"+JSON.stringify(x)),independent.privateKey).toString("base64")});
   const terminalReview={...finalReview,schema:"v39.phase6.closed-index-final-closure.v2",outcomeDayAttribution:[],
    sourceTerminalClosure:[{ledgerRowSha256:terminalRow.ledgerRowSha256,disposition:"TERMINAL_NO_QUALIFIED_SOURCE_NO_REPLAY",
     independentTerminalEvidenceSha256:createHash("sha256").update("disposable independent terminal evidence").digest("hex"),
     terminalConfirmedAtUtc:finalReview.reviewedAtUtc,allPrivateConsumersClosed:true,noReplay:true}]};
   const closedRequest={...closedProof,revisions:closedMaterial.map(({wire,pins,publicKeyPem})=>({wire,pins,publicKeyPem})),finalClosureWire:signedTerminal(terminalReview)};
   const closedCounts=async()=> (await read.query("SELECT (SELECT count(*)::int FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$1) revisions,(SELECT count(*)::int FROM phase6_private.signed_run_day_epoch_claim_v39 WHERE run_day_index=$1) claims,(SELECT count(*)::int FROM phase6_private.frozen_native_packet_v39 WHERE run_day_index=$1) packets",[closedDay])).rows[0];
   const independentReceiptReader=new pg.Client({connectionString:owner,options:"-c default_transaction_read_only=on"});
   await independentReceiptReader.connect();
   try{
    assert.deepEqual(await closedCounts(),{revisions:1,claims:1,packets:1});
    await assert.rejects(applyP6ClosedEpochRetirementUnderExpiryFence(dbOwner,independentReceiptReader,{...closedRequest,finalClosureWire:signedFinal(finalReview)}),/CONSUMERS_REMAIN/);
    await assert.rejects(applyP6ClosedEpochRetirementUnderExpiryFence(dbOwner,independentReceiptReader,{...closedRequest,finalClosureWire:signedTerminal({...terminalReview,sourceTerminalClosure:[{...terminalReview.sourceTerminalClosure[0],ledgerRowSha256:six("0")}]})}),/SOURCE_TERMINAL_CLOSURE_INCOMPLETE/);
    await assert.rejects(applyP6ClosedEpochRetirementUnderExpiryFence(dbOwner,independentReceiptReader,{...closedRequest,finalClosureWire:signedTerminal({...terminalReview,packetInventorySha256:six("0")})}),/PACKET_INVENTORY_DRIFT/);
    assert.deepEqual(await closedCounts(),{revisions:1,claims:1,packets:1});
    const retired=await applyP6ClosedEpochRetirementUnderExpiryFence(dbOwner,independentReceiptReader,closedRequest);
    assert.equal(retired.committedAggregateReceiptFound,true);assert.equal(retired.independentConnectionVerified,true);
    assert.equal(retired.commitAcknowledged,true);assert.equal(retired.committedBeforePhysicalDeadlineVerified,true);
    assert.equal(retired.independentRestrictedActorVerified,false);assert.equal(retired.packetDeletes,1);assert.equal(retired.indexRevisions,1);
    assert.equal(retired.backupOrPitrVerified,false);assert.deepEqual(await closedCounts(),{revisions:0,claims:1,packets:0});
    const immutable=(await dbOwner.query("SELECT (SELECT count(*)::int FROM clean.phase5_fids_physical_attempt_v39 WHERE reservation_sha256=$1) reservations,(SELECT count(*)::int FROM clean.phase5_fids_original_binding_v39 WHERE reservation_sha256=$1) originals,(SELECT last_reserved_attempt FROM clean.phase5_fids_allowed_query_v39 WHERE query_digest=$2) attempt",[retiredReservation,retiredQuery])).rows[0];
    assert.deepEqual(immutable,{reservations:1,originals:0,attempt:1});
    assert(!JSON.stringify(retired).includes(terminalRow.ledgerRowSha256));
    await assert.rejects(applyP6ClosedEpochRetirementUnderExpiryFence(dbOwner,independentReceiptReader,closedRequest),/ADVANCE_INVENTORY_DRIFT/);
    assert.deepEqual(await closedCounts(),{revisions:0,claims:1,packets:0});
   }finally{await independentReceiptReader.end();}
   console.log("P6_I254_T251_W067_DISPOSABLE_PG16_TERMINAL_SOURCE_CLOSURE_AND_COMMITTED_RETIREMENT_PASS");
   console.log("P6_I254_T251_DISPOSABLE_PG16_COUPLED_ADVANCE_RETIREMENT_COMMITTED_RECEIPT_PASS");

   // A genuine V0087 READY task without a matching original is unresolved,
   // not proof that this day has drained. Its prospective times obey the
   // real immutable registration trigger.
   await dbOwner.query(
    "INSERT INTO clean.phase5_cd_pre_task_v39 (manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,prediction_cutoff_utc,packet_sha256,source_population_query_id,source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc) "+
    "VALUES($1,'ci-retirement-unattributed','T-6h',$2::timestamptz+interval '6 hours',$2::timestamptz,$3,'ci-unknown-source',$4,$5,$2::timestamptz+interval '1 hour')",
    [manifest,new Date(Date.parse(access)+600000).toISOString(),six("2"),six("3"),rights]);
   // UTC charge day is derived from the synthetic future dispatch date,
   // rather than the day of the test runner (including around midnight).
   const chargeDay=new Date(Date.parse(access)+86400000).toISOString().slice(0,10);
   // Cycle budget already exists from the closed-day terminal SOURCE fixture.
   // The immutable seven-category release was inserted for the earlier terminal SOURCE fixture.
   await dbOwner.query("INSERT INTO clean.phase5_fids_day_budget_v39(manifest_sha256,run_day_index,budget_day_utc,calendar_hash,config_hash,frame_hash,early_draw_sha256,daily_api_ceiling,daily_other_reserved_units) VALUES($1,$2,$3::date,$4,$5,$6,$7,100,0)",[manifest,advanceDay,chargeDay,calendar,release,six("7"),six("8")]);
   const dispatch=chargeDay+"T01:00:00.000Z",latest=chargeDay+"T01:02:00.000Z",cutoff=chargeDay+"T01:05:00.000Z";
   await dbOwner.query("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,github_run_id,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,provider_api_version,fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc) VALUES($1,$2,$3,'ci-retirement-source','HUB','T-6h','TEST',$4,$5,$6,$7,'123456789',$8::timestamptz,$8::timestamptz+interval '12 hours','07:00','13:00','UTC','ci','ci',$9::timestamptz,$10::date,$11::timestamptz,$12::timestamptz)",
    [six("a"),manifest,advanceDay,six("8"),release,rights,six("9"),dispatch,dispatch,chargeDay,latest,cutoff]);
   await dbOwner.query("INSERT INTO clean.phase5_other_rest_reviewed_call_v39(request_sha256,manifest_sha256,rest_category,planned_charge_day_utc,earliest_dispatch_utc,hard_latest_dispatch_utc,github_run_id,rights_review_sha256,provider_price_sha256,reviewed_request_context_sha256,reviewed_category_budget_sha256,api_units_per_get) VALUES($1,$2,'OUTCOME_REST_UNIT_BUDGET',$3::date,$4::timestamptz,$5::timestamptz,'123456789',$6,$7,$8,$9,2)",
    [six("b"),manifest,chargeDay,dispatch,latest,rights,six("c"),six("d"),six("6")]);
   const actual=await reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,censusRequest);
   assert.deepEqual(actual.databaseConsumerCensus,{...emptyConsumers,sourceWindowsAfterClosure:1,unattributedNonterminalPre:1,studyOutcomeWindowsAfterClosure:1});
   // Disposable-only deliberately inconsistent flag: actual physical ledger
   // is still empty. The locked review must refuse rather than certify closure.
   await dbOwner.query("UPDATE clean.phase5_fids_allowed_query_v39 SET last_reserved_attempt=1 WHERE query_digest=$1",[six("a")]);
   try{
    await assert.rejects(reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,censusRequest),/ADVANCE_SOURCE_RESERVATION_LEDGER_DRIFT/);
   }finally{
    await dbOwner.query("UPDATE clean.phase5_fids_allowed_query_v39 SET last_reserved_attempt=0 WHERE query_digest=$1",[six("a")]);
   }
   assert.equal(actual.actualLockedDependencyClosureVerifiedHere,false);
   assert.equal(actual.physicalDeletionAuthorizedHere,false);
   assert.deepEqual(await counts(),before);
   // The existing SHARE NOWAIT census must hold immediately when an actual
   // queue writer owns a conflicting table lock, and release its own locks.
   const blocker=new pg.Client({connectionString:owner});
   await blocker.connect();
   try{
    await blocker.query("BEGIN");
    await blocker.query("LOCK TABLE clean.phase5_cd_pre_task_v39 IN ROW EXCLUSIVE MODE");
    await assert.rejects(reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,censusRequest),{code:"55P03"});
   }finally{await blocker.query("ROLLBACK");await blocker.end();}
   assert.deepEqual((await reviewP6ClosedEpochMetadataUnderExpiryFence(dbOwner,censusRequest)).databaseConsumerCensus,actual.databaseConsumerCensus);
   assert.deepEqual(await counts(),before);
   console.log("P6_I254_T251_REAL_PG16_CROSS_LANE_DEPENDENCY_CENSUS_NO_DELETE_PASS");
   console.log("P6_I254_T251_REAL_PG16_LOCKED_METADATA_REVIEW_NO_DELETE_PASS");
  }
  const free=(await dbOwner.query("SELECT d FROM generate_series(5,30) d WHERE NOT EXISTS(SELECT 1 FROM phase6_private.signed_run_day_epoch_claim_v39 c WHERE c.run_day_index=d) AND NOT EXISTS(SELECT 1 FROM phase6_private.frozen_native_packet_v39 q WHERE q.run_day_index=d) ORDER BY d LIMIT 1")).rows[0]?.d;
  assert(Number.isInteger(free));
  const a=registry(free,1),b=registry(free,2);
  for(const x of [a,b]){
   x.entry.notBeforeUtc=t(-14000);x.entry.hardLatestUtc=t(-11000);await insertRegistry(x);
  }
  const first=indexPacket(free,1,[a.entry],null);
  await publishP6DayEpochIndexRevisionOnce({client:pub,pins:first.pins,wire:first.wire,publicKeyPem:pem,indexBytes:first.bytes,scope:first.scope});
  const last=indexPacket(free,2,[a.entry,b.entry],first.bytes);
  const clock=new Date((await dbOwner.query("SELECT clock_timestamp() t")).rows[0].t).getTime();
  const until=new Date(clock+4500).toISOString();
  last.review.validUntilUtc=new Date(clock+2500).toISOString();last.review.retentionNotAfterUtc=until;
  last.wire.signatureBase64=sign(null,p6DayEpochReviewPreimage(last.review),key.privateKey).toString("base64");
  last.scope.approvedRetentionNotAfterUtc=until;
  await publishP6DayEpochIndexRevisionOnce({client:pub,pins:last.pins,wire:last.wire,publicKeyPem:pem,indexBytes:last.bytes,scope:last.scope});
  await new Promise(resolve=>setTimeout(resolve,Math.max(0,Date.parse(until)-Date.now()+100)));
  const due1=registry(free,9),due2=registry(free,10);
  await insertRegistry(due1,t(-1000));await insertRegistry(due2,t(-1000));
  const foreign="data-collection/phase5/frozen/source_ci_v0105_foreign_due.json";
  await dbOwner.query(
   "INSERT INTO phase6_private.frozen_native_packet_v39 (logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,committed_at_utc,payload_bytes) "+
   "SELECT $1,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,$2,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,committed_at_utc,payload_bytes FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$3",
   [foreign,six("1"),due1.path]);
  const pre=await s();
  assert.equal(pre.duePackets,2);assert.equal(pre.expiredHeads,1);assert.equal(pre.foreignDuePackets,1);
  // Publication conflict refuses immediately rather than waiting or changing work.
  await pub.query("BEGIN");
  try{
   await pub.query("LOCK TABLE phase6_private.frozen_native_packet_v39 IN ROW EXCLUSIVE MODE");
   await assert.rejects(sw(),{code:"55P03"});
  }finally{await pub.query("ROLLBACK");}
  assert.equal((await s()).duePackets,2);
  // A real rollback must erase the aggregate commit marker and all changes.
  await w.query("BEGIN");
  const partial=await sw();
  assert.equal(partial.packets,1);assert.equal(partial.indexRevisions,2);assert.equal(partial.earlierIndexRevisionsRetired,1);
  assert.equal((await rc(partial.runId)).committedAggregateReceiptFound,false);
  await w.query("ROLLBACK");
  assert.equal((await rc(partial.runId)).committedAggregateReceiptFound,false);
  assert.equal((await s()).duePackets,2);assert.equal((await s()).expiredHeads,1);
  // Actual independent post-COMMIT aggregate receipt, followed by bounded recovery.
  const result=await sw();
  const receipt=await rc(result.runId);
  assert.equal(receipt.committedAggregateReceiptFound,true);
  for(const k of ["runId","observedAtUtc","packets","indexRevisions","earlierIndexRevisionsRetired","claimsPreserved","remainingDuePackets","remainingExpiredHeads"])assert.equal(receipt[k],result[k]);
  assert.equal(result.packets,1);assert.equal(result.indexRevisions,2);assert.equal(result.remainingDuePackets,1);
  await assert.rejects(rc(result.runId,six("0")),/RECEIPT_SCOPE_DRIFT/);
  assert.equal((await sw()).packets,1);
  const empty=await sw();assert.equal(empty.packets,0);assert.equal(empty.indexRevisions,0);
  assert.equal((await rc(empty.runId)).committedAggregateReceiptFound,false);
  const post=await s();assert.equal(post.duePackets,0);assert.equal(post.expiredHeads,0);
  assert.equal(post.claims,pre.claims);assert.equal(post.foreignDuePackets,1);
  for(const path of [a.path,b.path,foreign])assert.equal((await dbOwner.query("SELECT count(*)::int n FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[path])).rows[0].n,1);
  assert.equal((await dbOwner.query("SELECT count(*)::int n FROM phase6_private.signed_run_day_epoch_claim_v39 WHERE run_day_index=$1",[free])).rows[0].n,1);
  assert.equal((await dbOwner.query("SELECT count(*)::int n FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$1",[free])).rows[0].n,0);
  await assert.rejects(publishP6DayEpochIndexRevisionOnce({client:pub,pins:first.pins,wire:first.wire,publicKeyPem:pem,indexBytes:first.bytes,scope:first.scope}),/DAY_GENESIS_ALREADY_CLAIMED_NO_REPLAY/);
  const receiptText=(await dbOwner.query("SELECT value FROM clean.adb_collection_meta WHERE key LIKE 'phase6_private_expiry:%'")).rows.map(x=>x.value).join("|");
  assert(!receiptText.includes(a.path)&&!receiptText.includes(hash(a.payload))&&!receiptText.includes("filler"));
  // Runtime core on fresh distinct real sessions: verify-only is inert,
  // lost actual COMMIT ACK is recovered by the independent aggregate marker,
  // not a blind replay. A zero-work return does not fabricate such a marker.
  const wp=new pg.Pool({connectionString:"postgresql://"+W+":"+pw+"@127.0.0.1:5432/neondb?sslmode=disable",max:1});
  const rp=new pg.Pool({connectionString:"postgresql://"+R+":"+pw+"@127.0.0.1:5432/neondb?sslmode=disable",max:1,options:"-c default_transaction_read_only=on"});
  try{
   const extra=registry(free,11);await insertRegistry(extra,t(-1000));
   // Exact existing primary verifier: production TLS is never bypassed by
   // its actual CLI. Here enable only its original hard-coded disposable
   // fixture gate for this local test call, restoring env immediately.
   const saved={db:process.env.DATABASE_URL,gate:process.env.V39_P5_PRIMARY_FIDS_DISPOSABLE_PG16};
   const restore=(k,v)=>v===undefined?delete process.env[k]:process.env[k]=v;
   try{
    process.env.DATABASE_URL="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable";
    process.env.V39_P5_PRIMARY_FIDS_DISPOSABLE_PG16="1";
    const vo={test:true,role:W,owner:"neondb_owner"};
    await assert.rejects(verifyP5PrimaryExpiryActor(w,"writer",vo),/EXCESS_DEFINER_OR_SEQUENCE_AUTHORITY/);
    await verifyP5PrimaryExpiryActor(w,"writer",{...vo,privateExpiry:true});
    await verifyP5PrimaryExpiryActor(rr,"reader",{test:true,role:R,owner:"neondb_owner",privateExpiry:true});
    const wrTransition={...vo,privateCommission:true},rdTransition={test:true,role:R,owner:"neondb_owner",privateCommission:true};
    const transitions={writer:wp,reader:rp,apply:false,verifyOptions:{writer:wrTransition,reader:rdTransition}};
    assert.equal((await runP5PrimaryExpiry(transitions)).privateCommissionState,"GRANTED");
    // Revoke exactly the four grants, then demonstrate unchanged primary
    // operation through the inert catalog state. No simulator for the ACL.
    await dbOwner.query("REVOKE EXECUTE ON FUNCTION "+funcs.slice(0,2).join(",")+" FROM "+R+"; REVOKE EXECUTE ON FUNCTION "+funcs.slice(2).join(",")+" FROM "+W);
    try{
     assert.equal((await runP5PrimaryExpiry(transitions)).privateCommissionState,"INERT");
     await assert.rejects(verifyP5PrimaryExpiryActor(w,"writer",{...vo,privateExpiry:true}),/EXACT_FUNCTION_BODY_OR_GRANT_DRIFT/);
     // Partial authority is never accepted as the transition state.
     await dbOwner.query("GRANT EXECUTE ON FUNCTION "+funcs[2]+" TO "+W);
     try{await assert.rejects(verifyP5PrimaryExpiryActor(w,"writer",wrTransition),/EXACT_FUNCTION_BODY_OR_GRANT_DRIFT/);}
     finally{await dbOwner.query("REVOKE EXECUTE ON FUNCTION "+funcs[2]+" FROM "+W);}
     // No V0105 functions at all is the only other allowed transition state.
     await dbOwner.query("DROP FUNCTION "+funcs.join(","));
     assert.equal((await runP5PrimaryExpiry(transitions)).privateCommissionState,"ABSENT");
     await dbOwner.query(staged);
     assert.equal((await runP5PrimaryExpiry(transitions)).privateCommissionState,"INERT");
     const i=await inspectP6PrivateExpiryOwner(dbOwner,staged);
     const c=await commissionP6PrivateExpiryDb(dbOwner,staged,i);
     assert.equal(c.functionsInstalled,0);assert.equal(c.functionGrants,4);
     assert.equal((await runP5PrimaryExpiry(transitions)).privateCommissionState,"GRANTED");
    }finally{
     await dbOwner.query("GRANT EXECUTE ON FUNCTION "+funcs.slice(0,2).join(",")+" TO "+R+"; GRANT EXECUTE ON FUNCTION "+funcs.slice(2).join(",")+" TO "+W);
    }
    assert.equal((await runP5PrimaryExpiry(transitions)).privateCommissionState,"GRANTED");
    console.log("P6_PRIVATE_COMMISSION_TRANSITION_ABSENT_INERT_GRANTED_PARTIAL_REFUSED_REAL_PG16_PASS");
    await dbOwner.query("GRANT EXECUTE ON FUNCTION "+funcs[0]+" TO "+W);
    try{await assert.rejects(verifyP5PrimaryExpiryActor(w,"writer",{...vo,privateExpiry:true}),/EXACT_FUNCTION_BODY_OR_GRANT_DRIFT/);}
    finally{await dbOwner.query("REVOKE EXECUTE ON FUNCTION "+funcs[0]+" FROM "+W);}
    const primary=await runP5PrimaryExpiry({writer:wp,reader:rp,apply:false,verifyOptions:{
     writer:{...vo,privateExpiry:true},reader:{test:true,role:R,owner:"neondb_owner",privateExpiry:true}
    }});
    assert.equal(primary.status,"PRIMARY_FIDS_VERIFY_ONLY_NO_WRITES");assert.equal(primary.databaseWrites,0);
    assert.equal(primary.before.liveOriginals,0);
   }finally{restore("DATABASE_URL",saved.db);restore("V39_P5_PRIMARY_FIDS_DISPOSABLE_PG16",saved.gate);}
   const flags={P6_PRIVATE_EPOCH_EXPIRY_MODE:"APPLY_DUE_ONLY",P6_PRIVATE_EPOCH_EXPIRY_MANIFEST_SHA256:manifest,P6_PRIVATE_EPOCH_EXPIRY_APPROVAL:P6_PRIVATE_EXPIRY_APPLY};
   assert.deepEqual(admitP6PrivateExpiryExtension({},true),{enabled:false,apply:false});
   assert.deepEqual(admitP6PrivateExpiryExtension({P6_PRIVATE_EPOCH_EXPIRY_MODE:"COMMISSION_VERIFY_ONLY"},true),{enabled:false,commission:true,apply:false});
   assert.throws(()=>admitP6PrivateExpiryExtension({...flags,P6_PRIVATE_EPOCH_EXPIRY_MODE:"COMMISSION_VERIFY_ONLY"},true),/TRANSITION_CONFIG_DRIFT/);
   assert.deepEqual(admitP6PrivateExpiryExtension(flags,false),{enabled:true,apply:false,manifest});
   assert.deepEqual(admitP6PrivateExpiryExtension(flags,true),{enabled:true,apply:true,manifest});
   assert.throws(()=>admitP6PrivateExpiryExtension({...flags,P6_PRIVATE_EPOCH_EXPIRY_APPROVAL:""},true),/EXACT_SCOPE_REQUIRED/);
   assert.throws(()=>admitP6PrivateExpiryExtension({...flags,P6_PRIVATE_EPOCH_EXPIRY_MODE:"OFF"},true),/OFF_CONFIG_DRIFT/);
   console.log("P6_V0105_EXISTING_PRIMARY_EXACT_EIGHT_FUNCTION_ACL_AND_OPTIONAL_MODE_PG16_PASS");
   const options={writer:wp,reader:rp,manifest,limit:1,maxBatches:1};
   const verify=await runP6PrivateEpochExpiryCore(options);
   assert.equal(verify.status,"PRIVATE_EXPIRY_VERIFY_ONLY_NO_WRITES");assert.equal(verify.before.duePackets,1);
   assert.equal(verify.deadlineDueObservedAtInitialRead,true);
   assert.equal((await s()).duePackets,1);
   let lost=0,attempts=0;
   const simulatedWriter={connect:async()=>{
    const c=await wp.connect();
    return {query:async(...args)=>{
     if(typeof args[0]==="string"&&args[0].includes("sweep_v39"))attempts++;
     const answer=await c.query(...args);
     if(args[0]==="COMMIT"){lost++;throw Error("CI_LOST_ACK_AFTER_REAL_COMMIT");}
     return answer;
    },release:e=>c.release(e)};
   }};
   const recovered=await runP6PrivateEpochExpiryCore({...options,apply:true,writer:simulatedWriter});
   assert.equal(lost,1);assert.equal(attempts,1);
   assert.equal(recovered.status,"PRIVATE_EXPIRY_BACKLOG_REMAINS"); // foreign due remains deliberately outside scope
   assert.equal(recovered.after.duePackets,0);
   assert.equal(recovered.deadlineDueObservedAtInitialRead,true);
   assert.equal(recovered.receipts.length,1);assert.equal(recovered.receipts[0].commitAck,false);
   assert.equal(recovered.receipts[0].independentAggregateReceiptVerified,true);
   assert.equal(recovered.after.deletionStopUnresolved,false);
   assert.equal((await runP6PrivateEpochExpiryCore({...options,apply:true})).receipts.length,0);
  }finally{await wp.end();await rp.end();}
  console.log("P6_PRIVATE_EXPIRY_RUNTIME_LOST_COMMIT_ACK_INDEPENDENT_RECEIPT_NO_REPLAY_PASS");
  assert.equal((await w.query("SELECT "+base+"stop_v39($1) v",[result.runId])).rows[0].v,true);
  assert.equal((await s()).deletionStopUnresolved,true);
  await assert.rejects(sw(),/DELETION_STOP/);
  console.log("P6_V0105_STAGED_FUNCTION_ONLY_B0062_V0101_ACTUAL_COMMIT_RECEIPT_AND_STOP_PG16_PASS");
 }finally{await w.end();await rr.end();}
 console.log(JSON.stringify({
  status:"P6_DAY_EPOCH_REAL_RESTRICTED_PG16_PUBLISH_READ_PASS",
  signedDayIndices:[1,31],sourceRegistries:3,
  day1RevisionsBeforeOwnerDeletion:2,
  day31SurvivesDay1PrivateByteDeletion:true,
  immutableDay1ClaimPreventsGenesisReplay:true,
  realExternalEd25519SignatureVerified:true,
  realPg16SourceRoleIsolation:true,
  dayEpochPrivateFullRegistryHydrationVerified:true,
  missingSignedRegistryRefused:true,
  productionDatabaseWrites:0,providerCalls:0,
  phase6PaidGo:false
 }));
}finally{
 await pub.end();await read.end();await dbOwner.end();
}
