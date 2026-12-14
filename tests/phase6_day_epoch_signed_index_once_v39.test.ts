import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {describe,it,expect} from "vitest";
import {reviewPrivateExpiry,reviewP6ClosedEpochMetadataUnderExpiryFence,APPROVAL as expiryApproval} from "../scripts/v39_phase6_private_epoch_retention_owner_v39.mjs";
import {
 P6_DAY_EPOCH_REVIEW_SCHEMA,P6_DAY_EPOCH_REVIEW_AUDIENCE,
 p6DayEpochReviewPreimage,verifyP6DayEpochExternalReview,
 validateP6DayEpochIndexBytes,
 P6_EPOCH_RETIREMENT_REVIEW_SCHEMA,p6AdvanceEpochRetirementPreimage,p6AdvanceEpochInventorySha256,verifyP6AdvanceEpochRetirementPlan,
 prepareP6AdvanceEpochRetirementPlan,verifyP6AdvanceEpochRetirementMetadata,
 publishP6DayEpochIndexRevisionOnce,readP6DayEpochIndexCurrentPriorOnce
} from "../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs";

const h=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
const key=generateKeyPairSync("ed25519");
const pem=key.publicKey.export({format:"pem",type:"spki"}).toString();
const fingerprint=h(key.publicKey.export({format:"der",type:"spki"}));
const repeat=(x:string)=>x.repeat(64);
const clock="2026-11-14T02:15:00.000Z",
 published="2026-11-14T02:00:00.000Z",
 reviewed="2026-11-14T02:10:00.000Z",
 valid="2026-11-14T04:00:00.000Z",
 expire="2026-11-14T05:00:00.000Z",
 code="f".repeat(40),manifest=repeat("a"),calendar=repeat("b"),
 rights=repeat("c"),release=repeat("d"),evidence=repeat("e"),
 reader="phase6_private_reader_login_ci_mock",
 publisher="phase6_private_publisher_login_ci_mock";
type Entry={lane:string,runDayIndex:number,shardIndex:number,
 filePath:string,fileSha256:string,publishedAtUtc:string,
 notBeforeUtc:string,hardLatestUtc:string,
 reviewEvidenceSha256:string,sourceRegistryFilePath:string|null,
 sourceRegistrySha256:string|null};
function source(day:number,shard:number):Entry{
 return{lane:"SOURCE",runDayIndex:day,shardIndex:shard,
  filePath:"data-collection/phase5/frozen/source_day"+day+"_shard"+shard+"_registry.json",
  fileSha256:h(Buffer.from("synthetic-source-"+day+"-"+shard)),
  publishedAtUtc:published,notBeforeUtc:"2026-11-14T02:20:00.000Z",
  hardLatestUtc:"2026-11-14T03:10:00.000Z",
  reviewEvidenceSha256:evidence,sourceRegistryFilePath:null,sourceRegistrySha256:null};
}
function later(src:Entry):Entry{
 return{lane:"LATER_PRE",runDayIndex:src.runDayIndex,shardIndex:3,
  filePath:"data-collection/phase5/frozen/later_day"+src.runDayIndex+"_registry.json",
  fileSha256:h(Buffer.from("synthetic-later-"+src.runDayIndex)),
  publishedAtUtc:published,notBeforeUtc:"2026-11-14T02:30:00.000Z",
  hardLatestUtc:"2026-11-14T03:10:00.000Z",
  reviewEvidenceSha256:evidence,sourceRegistryFilePath:src.filePath,
  sourceRegistrySha256:src.fileSha256};
}
function fixture(day=1,revision=1){
 const a=source(day,1),b=source(day,2);
 const first={
  schema:"v39.phase6.run-day-scoped-append-only-index.v1",
  runDayIndex:day,revision:1,previousIndexSha256:null as string|null,
  manifestSha256:manifest,calendarSha256:calendar,
  reviewedCodeSha:code,reviewedReleaseSha256:release,
  reviewedRightsSha256:rights,entries:[a] as Entry[]
 };
 const priorBytes=Buffer.from(JSON.stringify(first));
 const index=revision===1?first:{
  ...first,revision:2,previousIndexSha256:h(priorBytes),
  entries:[a,b,later(a)]
 };
 const bytes=Buffer.from(JSON.stringify(index));
 const review={
  schema:P6_DAY_EPOCH_REVIEW_SCHEMA,audience:P6_DAY_EPOCH_REVIEW_AUDIENCE,
  runDayIndex:day,indexRevision:revision,indexSha256:h(bytes),
  previousIndexSha256:index.previousIndexSha256,
  reviewedCodeSha:code,manifestSha256:manifest,
  calendarSha256:calendar,releaseSha256:release,
  rightsSha256:rights,externalReviewEvidenceSha256:evidence,
  reviewedAtUtc:reviewed,validUntilUtc:valid,retentionNotAfterUtc:expire,
  reviewerPublicKeyFingerprintSha256:fingerprint
 };
 const wire={review,signatureBase64:sign(null,p6DayEpochReviewPreimage(review),
   key.privateKey).toString("base64")};
 const pins={
  independentExternalReviewerSignaturePinsApproved:true,
  privateDayIndexReadOnlyApproved:true,privateDayIndexPublicationApproved:true,
  expectedReaderSessionLogin:reader,expectedRunDayIndex:day,
  expectedIndexRevision:revision,expectedIndexSha256:h(bytes),
  expectedPreviousIndexSha256:index.previousIndexSha256,
  expectedReviewedCodeSha:code,expectedManifestSha256:manifest,
  expectedCalendarSha256:calendar,expectedReleaseSha256:release,
  expectedRightsSha256:rights,
  expectedExternalReviewEvidenceSha256:evidence,
  expectedReviewerPublicKeyFingerprintSha256:fingerprint
 };
 const scope={
  privateDayIndexStorageApproved:true,
  independentProviderContentsReviewApproved:true,
  existingPaidDispatchApproved:false,
  adbAutoCollect:"0",phase6ProcessArmed:"0",
  expectedPublisherSessionLogin:publisher,
  approvedCodeSha:code,approvedCalendarSha256:calendar,
  approvedRightsSha256:rights,approvedRetentionNotAfterUtc:expire
 };
 const identity=(mode:string,wrong=false,expired=false)=>({
  db:"neondb",version:160016,ro:mode==="publisher"?"off":"on",
  replica:false,actor:wrong?"neondb_owner":
    mode==="publisher"?"phase6_private_frozen_publisher_v39":
      "phase6_private_frozen_reader_v39",
  login:mode==="publisher"?publisher:reader,
  db_now:new Date(expired?"2026-11-18T02:15:00.000Z":clock),
  index_select:true,index_insert:mode==="publisher",
  index_update:false,index_delete:false,
  packet_select:true,packet_insert:mode==="publisher",
  packet_update:false,packet_delete:false,
  login_enabled:true,login_superuser:false,login_createrole:false,
  login_bypassrls:false,group_login:false,group_superuser:false,
  group_bypassrls:false
 });
 const row=(obj:object,raw:Buffer,rev:number)=>({
  run_day_index:day,revision:rev,
  previous_index_sha256:rev===1?null:h(priorBytes),
  content_sha256:h(raw),reviewed_code_sha:code,manifest_sha256:manifest,
  calendar_sha256:calendar,release_sha256:release,rights_sha256:rights,
  external_review_sha256:evidence,externally_reviewed_at_utc:new Date(reviewed),
  retention_not_after_utc:new Date(expire),
  committed_at_utc:new Date("2026-11-14T02:01:00.000Z"),
  payload_bytes:raw
 });
 const prevRow=row(first,priorBytes,1),currentRow=row(index,bytes,revision);
 function mocked(mode:"publisher"|"reader",opts:Record<string,boolean>={}){
  const calls:Array<{sql:string,params:any[]}>=[],marks:string[]=[];
  const client={async query(sql:string,params:any[]=[]){
   calls.push({sql,params});
   if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL")||sql==="ROLLBACK"){
    if(sql.startsWith("BEGIN")&&opts.unknownBegin)throw Error("PRIVATE_BEGIN_SECRET_ERROR");
    if(sql==="ROLLBACK"&&opts.unknownRollback)throw Error("PRIVATE_ROLLBACK_SECRET_ERROR");
    return{rowCount:0,rows:[]};
   }
   if(sql==="COMMIT"){
    if(opts.unknownCommit)throw Error("PRIVATE_COMMIT_SECRET_ERROR");
    return{rowCount:0,rows:[]};
   }
   if(sql.includes("SELECT current_database() AS db"))
    return{rowCount:1,rows:[identity(mode,opts.wrongRole,opts.expired)]};
   if(sql.includes("FROM phase6_private.frozen_native_packet_v39 WHERE")){
    const all=index.entries.map(e=>({
     logical_path:e.filePath,
     run_day_index:opts.wrongPacketDay?day+1:day,
     shard_index:e.shardIndex,
     kind:e.lane==="SOURCE"?"SOURCE_DAY_REGISTRY":
      e.lane==="LATER_PRE"?"LATER_PRE_DAY_REGISTRY":"POST_PACKET",
     content_sha256:e.fileSha256,reviewed_code_sha:code,
     manifest_sha256:manifest,rights_sha256:rights,
     external_review_sha256:evidence,
     retention_not_after_utc:new Date(expire),
     committed_at_utc:new Date("2026-11-14T01:58:00.000Z")
    }));
    const rows=opts.missingPacket?all.slice(0,-1):all;
    return{rowCount:rows.length,rows};
   }
   if(sql.startsWith("SELECT (SELECT COUNT(*)::integer FROM phase6_private.signed_run_day_index_revision_v39"))
    return{rowCount:1,rows:[{n:opts.existingIndex?1:0,claim_n:opts.missingClaimCount?null:opts.existingClaim?1:0}]};
   if(sql.startsWith("SELECT COUNT(*)::integer AS n FROM phase6_private.signed_run_day_index_revision_v39"))
    return{rowCount:1,rows:[{n:0}]};
   if(sql.includes("SELECT run_day_index,revision,previous_index_sha256")){
    const prior={
      ...prevRow,
      run_day_index:opts.wrongPriorDay?day+1:day,
      retention_not_after_utc:
       opts.shortPriorTTL?new Date("2026-11-14T02:45:00.000Z"):
        prevRow.retention_not_after_utc
    };
    const rows=mode==="reader"?
      revision===1?[currentRow]:[currentRow,prior]:[prior];
    return{rowCount:rows.length,rows};
   }
   if(sql.startsWith("INSERT INTO phase6_private.signed_run_day_index_revision_v39")){
    marks.push("ONE_SQL_INDEX_INSERT");return{rowCount:1,rows:[]};
   }
   if(sql==="SELECT clock_timestamp() AS db_now")
    return{rowCount:1,rows:[{db_now:new Date("2026-11-14T02:16:00.000Z")}]};
   throw Error("MOCK_UNEXPECTED_SQL");
  }};
  return{client,calls,marks};
 }
 return {review,wire,pins,scope,index,bytes,priorBytes,mocked};
}
describe("Signed day-epoch private reader and publisher — no provider/GO",()=>{
 it("Ed25519 external signature binds separate day, exact byte SHA and legal review fingerprint",()=>{
  const a=fixture(1),b=fixture(2);
  expect(verifyP6DayEpochExternalReview({
    wire:a.wire,publicKeyPem:pem,pins:a.pins
   }).signatureVerified).toBe(true);
  expect(verifyP6DayEpochExternalReview({
    wire:b.wire,publicKeyPem:pem,pins:b.pins
   }).providerContentsOrDerivedWorksRightsCertifiedHere).toBe(false);
  expect(()=>verifyP6DayEpochExternalReview({
    wire:a.wire,publicKeyPem:pem,pins:b.pins
   })).toThrow(/UNPINNED_WRONG_DAY/);
  expect(()=>verifyP6DayEpochExternalReview({
    wire:{...a.wire,review:{...a.review,rightsSha256:repeat("0")}},
    publicKeyPem:pem,pins:a.pins
   })).toThrow(/HOLD_P6_DAY_EPOCH_INDEX_/);
  expect(()=>verifyP6DayEpochExternalReview({
    wire:{...a.wire,signatureBase64:Buffer.alloc(64).toString("base64")},
    publicKeyPem:pem,pins:a.pins
   })).toThrow(/ED25519_DAY_EPOCH_REVIEW_SIGNATURE_INVALID/);
 });
 it("rejects wrong-day later PRE and forged SOURCE registry SHA",()=>{
  const a=fixture(1,2),p=JSON.parse(a.bytes.toString("utf8"));
  expect(validateP6DayEpochIndexBytes(a.bytes,a.review).entries).toHaveLength(3);
  p.entries[2].runDayIndex=2;
  expect(()=>validateP6DayEpochIndexBytes(Buffer.from(JSON.stringify(p)),a.review))
   .toThrow(/CROSS_DAY/);
  p.entries[2].runDayIndex=1;
  p.entries[2].sourceRegistrySha256=repeat("0");
  expect(()=>validateP6DayEpochIndexBytes(Buffer.from(JSON.stringify(p)),a.review))
   .toThrow(/MISSING_OR_CROSS_DAY_SOURCE/);
 });
 it("genesis of day1 and day2 publishes one signed index with 0 paid or child dispatch",async()=>{
  for(const day of [1,2]){
   const a=fixture(day),db=a.mocked("publisher");
   const out=await publishP6DayEpochIndexRevisionOnce({
    client:db.client,pins:a.pins,wire:a.wire,
    publicKeyPem:pem,indexBytes:a.bytes,scope:a.scope
   });
   expect(out.runDayIndex).toBe(day);
   expect(out.phase6PaidGo).toBe(false);
   expect(db.marks).toEqual(["ONE_SQL_INDEX_INSERT"]);
   expect(db.calls.filter(x=>x.sql.startsWith("SET LOCAL"))).toHaveLength(1);
   expect(db.calls.filter(x=>x.sql.includes("AS claim_n"))).toHaveLength(1);
   expect(db.calls.some(x=>x.sql==="COMMIT")).toBe(true);
  }
 });
 it("append within day admits signed SHA-pinned PRE and SOURCE bundle",async()=>{
  const a=fixture(4,2),db=a.mocked("publisher");
  const out=await publishP6DayEpochIndexRevisionOnce({
   client:db.client,pins:a.pins,wire:a.wire,
   publicKeyPem:pem,indexBytes:a.bytes,scope:a.scope
  });
  expect(out.revision).toBe(2);
  expect(out.registryCount).toBe(3);
  expect(db.marks).toHaveLength(1);
 });
 it("reader uses a read-only role and returns hidden verified private bytes",async()=>{
  for(const rev of [1,2]){
   const a=fixture(1,rev),db=a.mocked("reader");
   const out=await readP6DayEpochIndexCurrentPriorOnce({
    client:db.client,pins:a.pins,wire:a.wire,publicKeyPem:pem
   });
   expect(out.redactedSummary.runDayIndex).toBe(1);
   expect(out.redactedSummary.revision).toBe(rev);
   expect(out.currentIndexBytes).toEqual(a.bytes);
   expect(out.previousIndexBytes).toEqual(rev===2?a.priorBytes:null);
   expect(JSON.stringify(out)).not.toContain("source_day");
   expect(db.calls.some(x=>x.sql.startsWith("INSERT"))).toBe(false);
  }
 });
 it("wrong roles, source from another day, missing packet, expired DB clock always hold",async()=>{
  const a=fixture();
  for(const field of ["wrongRole","missingPacket","wrongPacketDay","expired"]){
   const db=a.mocked("publisher",{[field]:true});
   await expect(publishP6DayEpochIndexRevisionOnce({
    client:db.client,pins:a.pins,wire:a.wire,
    publicKeyPem:pem,indexBytes:a.bytes,scope:a.scope
   })).rejects.toThrow(/HOLD_P6_DAY_EPOCH_INDEX_/);
   expect(db.marks).toHaveLength(0);
   expect(db.calls.some(x=>x.sql==="COMMIT")).toBe(false);
  }
 });
 it("reader refuses a prior revision from the wrong parent day",async()=>{
  const a=fixture(1,2),db=a.mocked("reader",{wrongPriorDay:true});
  await expect(readP6DayEpochIndexCurrentPriorOnce({
   client:db.client,pins:a.pins,wire:a.wire,publicKeyPem:pem
  })).rejects.toThrow(/INDEX_ROW_UNKNOWN_EXPIRED_OR_CROSS_DAY/);
  expect(db.calls.some(x=>x.sql==="ROLLBACK")).toBe(true);
 });
 it("predecessor expiry cannot strand later same-day revision",async()=>{
  const a=fixture(1,2);
  const publisherDb=a.mocked("publisher",{shortPriorTTL:true});
  await expect(publishP6DayEpochIndexRevisionOnce({
    client:publisherDb.client,pins:a.pins,wire:a.wire,
    publicKeyPem:pem,indexBytes:a.bytes,scope:a.scope
  })).rejects.toThrow(/PREVIOUS_DAY_REVISION_SHA_OR_EXPIRY/);
  expect(publisherDb.marks).toHaveLength(0);
  const readerDb=a.mocked("reader",{shortPriorTTL:true});
  await expect(readP6DayEpochIndexCurrentPriorOnce({
    client:readerDb.client,pins:a.pins,wire:a.wire,publicKeyPem:pem
  })).rejects.toThrow(/PREDECESSOR_EXPIRES_BEFORE_CURRENT_DAY_INDEX/);
 });
 it("unknown commit is never replayed or reported as success",async()=>{
  const a=fixture(),db=a.mocked("publisher",{unknownCommit:true});
  await expect(publishP6DayEpochIndexRevisionOnce({
   client:db.client,pins:a.pins,wire:a.wire,
   publicKeyPem:pem,indexBytes:a.bytes,scope:a.scope
  })).rejects.toThrow(/UNKNOWN_COMMIT_INDEPENDENT_READBACK_NEVER_REPLAY/);
  expect(db.marks).toHaveLength(1);
  expect(db.calls.filter(x=>x.sql==="COMMIT")).toHaveLength(1);
  expect(db.calls.filter(x=>x.sql==="ROLLBACK")).toHaveLength(0);
  const n=db.calls.length;
  await expect(publishP6DayEpochIndexRevisionOnce({
   client:db.client,pins:a.pins,wire:a.wire,publicKeyPem:pem,indexBytes:a.bytes,scope:a.scope
  })).rejects.toThrow("PUBLISH_SESSION_UNUSABLE_AFTER_UNKNOWN_TRANSACTION");
  expect(db.calls).toHaveLength(n);
 });
 it("S008/S038 single genesis read refuses existing or uncertain index/claim counts",async()=>{
  const a=fixture();
  for(const [opts,reason] of [
   [{existingIndex:true},"REPEATED_OR_UNCERTAIN_INDEX_REVISION"],
   [{existingClaim:true},"DAY_GENESIS_ALREADY_CLAIMED_NO_REPLAY"],
   [{missingClaimCount:true},"DAY_GENESIS_ALREADY_CLAIMED_NO_REPLAY"]
  ] as const){
   const db=a.mocked("publisher",opts);
   await expect(publishP6DayEpochIndexRevisionOnce({
    client:db.client,pins:a.pins,wire:a.wire,publicKeyPem:pem,indexBytes:a.bytes,scope:a.scope
   })).rejects.toThrow(reason);
   expect(db.calls.filter(x=>x.sql.includes("AS claim_n"))).toHaveLength(1);
   expect(db.marks).toHaveLength(0);
   expect(db.calls.filter(x=>x.sql==="ROLLBACK")).toHaveLength(1);
  }
 });
 it("S037 lost BEGIN receives one cleanup and uncertain rollback quarantines the session",async()=>{
  const a=fixture(),db=a.mocked("publisher",{unknownBegin:true,unknownRollback:true});
  const args={client:db.client,pins:a.pins,wire:a.wire,publicKeyPem:pem,indexBytes:a.bytes,scope:a.scope};
  await expect(publishP6DayEpochIndexRevisionOnce(args)).rejects.toThrow("PUBLISH_ROLLBACK_UNACKNOWLEDGED");
  expect(db.calls.map(x=>x.sql)).toEqual(["BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE","ROLLBACK"]);
  await expect(publishP6DayEpochIndexRevisionOnce(args)).rejects.toThrow("PUBLISH_SESSION_UNUSABLE_AFTER_UNKNOWN_TRANSACTION");
  expect(db.calls).toHaveLength(2);
  const clean=a.mocked("publisher",{unknownBegin:true});
  await expect(publishP6DayEpochIndexRevisionOnce({...args,client:clean.client})).rejects.toThrow("PRIVATE_INDEX_DB_OR_SIGNING_FAILURE_REDACTED");
  expect(clean.calls.map(x=>x.sql)).toEqual(["BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE","ROLLBACK"]);
 });
 it("scope booleans cannot bypass independent rights, armed STOP or code/calendar drift",async()=>{
  const a=fixture(),db=a.mocked("publisher");
  for(const scope of [
   {...a.scope,independentProviderContentsReviewApproved:false},
   {...a.scope,existingPaidDispatchApproved:true},
   {...a.scope,phase6ProcessArmed:"1"},
   {...a.scope,approvedCalendarSha256:repeat("0")}
  ]){
   await expect(publishP6DayEpochIndexRevisionOnce({
    client:db.client,pins:a.pins,wire:a.wire,
    publicKeyPem:pem,indexBytes:a.bytes,scope
   })).rejects.toThrow(/NO_APPROVED_DAY_EPOCH/);
  }
  expect(db.calls).toHaveLength(0);
 });
});

describe("I254/T251 staged advance index retirement — independent clocks, exact sealed epoch",()=>{
 function retirement(){
  const a=fixture(1,1),b=fixture(1,2);
  const revisions=[a,b].map(f=>({wire:f.wire,pins:f.pins,publicKeyPem:pem,indexBytes:f.bytes}));
  const independent=generateKeyPairSync("ed25519");
  const retirementPublicKeyPem=independent.publicKey.export({format:"pem",type:"spki"}).toString();
  const review={schema:P6_EPOCH_RETIREMENT_REVIEW_SCHEMA,manifestSha256:manifest,calendarSha256:calendar,
   rightsSha256:rights,releaseSha256:release,runDayIndex:1,headRevision:2,headSha256:b.review.indexSha256,
   epochInventorySha256:p6AdvanceEpochInventorySha256(revisions),dependencyClosureEvidenceSha256:repeat("9"),
   reviewerPublicKeyFingerprintSha256:h(independent.publicKey.export({format:"der",type:"spki"})),
   reviewedAtUtc:"2026-11-14T03:30:00.000Z",accessNotAfterUtc:valid,physicalNotAfterUtc:expire,minimumCleanupMarginSeconds:600};
  const signed=(r:typeof review)=>({review:r,signatureBase64:sign(null,p6AdvanceEpochRetirementPreimage(r),independent.privateKey).toString("base64")});
  const retirementPins={independentProspectiveRetirementReviewApproved:true,expectedManifestSha256:manifest,
   expectedCalendarSha256:calendar,expectedRightsSha256:rights,expectedReleaseSha256:release,
   expectedRunDayIndex:1,expectedHeadSha256:review.headSha256,expectedEpochInventorySha256:review.epochInventorySha256,
   expectedDependencyClosureEvidenceSha256:review.dependencyClosureEvidenceSha256,
   expectedReviewerPublicKeyFingerprintSha256:review.reviewerPublicKeyFingerprintSha256,expectedMinimumCleanupMarginSeconds:600};
  const args={revisions,retirementWire:signed(review),retirementPublicKeyPem,retirementPins,observedDbClockUtc:valid};
  return {args,review,signed};
 }
 it("recognizes separately signed access closure before the immutable maximum, but grants no deletion",()=>{
  const {args}=retirement();
  expect(verifyP6AdvanceEpochRetirementPlan(args)).toMatchObject({
   status:"CLOSED_EPOCH_ADVANCE_PLAN_VERIFIED_NO_DELETE",indexRevisions:2,
   accessNotAfterUtc:valid,physicalNotAfterUtc:expire,remainingPhysicalMarginSeconds:3600,
   independentLockedDependencyRecheckRequired:true,physicalDeletionAuthorizedHere:false,databaseWrites:0,providerCalls:0});
  expect(verifyP6AdvanceEpochRetirementPlan({...args,observedDbClockUtc:"2026-11-14T04:50:00.000Z"}).remainingPhysicalMarginSeconds).toBe(600);
 });
 it("refuses early access closure, insufficient planned margin, hard-due or retrospective review",()=>{
  const {args,review,signed}=retirement();
  for(const observedDbClockUtc of ["2026-11-14T03:59:59.999Z",expire])
   expect(()=>verifyP6AdvanceEpochRetirementPlan({...args,observedDbClockUtc})).toThrow("RETIREMENT_CLOCK_OR_MARGIN");
  expect(()=>verifyP6AdvanceEpochRetirementPlan({...args,retirementWire:signed({...review,reviewedAtUtc:valid})})).toThrow("RETIREMENT_CLOCK_OR_MARGIN");
  // Route validity alone does not grant new physical removal permission.
  expect(()=>verifyP6AdvanceEpochRetirementPlan({...args,retirementPins:{...args.retirementPins,independentProspectiveRetirementReviewApproved:false}})).toThrow("RETIREMENT_UNAPPROVED_OR_WRONG_SCOPE");
 });
 it("F015/T251 delayed wake remains urgent before hard maximum, never deletion authority",()=>{
  const {args,review,signed}=retirement();
  for(const observedDbClockUtc of ["2026-11-14T04:50:00.001Z","2026-11-14T04:59:59.999Z"]){
   expect(verifyP6AdvanceEpochRetirementPlan({...args,observedDbClockUtc})).toMatchObject({
    status:"CLOSED_EPOCH_URGENT_PLAN_VERIFIED_NO_DELETE",cleanupMarginMissedAtObservation:true,
    physicalDeletionAuthorizedHere:false,independentLockedDependencyRecheckRequired:true,databaseWrites:0});
   expect(()=>verifyP6AdvanceEpochRetirementPlan({...args,observedDbClockUtc,retirementWire:{...args.retirementWire,signatureBase64:Buffer.alloc(64).toString("base64")}})).toThrow(/RETIREMENT_SIGNATURE/);
  }
  const lateClosure="2026-11-14T04:55:00.000Z";
  expect(()=>verifyP6AdvanceEpochRetirementPlan({...args,retirementWire:signed({...review,accessNotAfterUtc:lateClosure}),observedDbClockUtc:lateClosure})).toThrow(/RETIREMENT_CLOCK_OR_MARGIN/);
  expect(verifyP6AdvanceEpochRetirementPlan({...args,observedDbClockUtc:"2026-11-14T04:50:00.000Z"}).cleanupMarginMissedAtObservation).toBe(false);
 });
 it("F015 W067/H067: verify full chain prospectively, then recheck exact metadata without accessing closed index bytes",()=>{
  const {args,review,signed}=retirement();
  const before="2026-11-14T03:31:00.000Z";
  expect(prepareP6AdvanceEpochRetirementPlan({...args,observedDbClockUtc:before})).toMatchObject({
   status:"PROSPECTIVE_EPOCH_RETIREMENT_PLAN_PREPARED_NO_DELETE",accessClosureReached:false,
   fullIndexByteChainVerifiedHere:true,actualLockedDependencyClosureVerifiedHere:false,physicalDeletionAuthorizedHere:false,databaseWrites:0});
  expect(()=>prepareP6AdvanceEpochRetirementPlan(args)).toThrow("RETIREMENT_CLOCK_OR_MARGIN");
  expect(()=>prepareP6AdvanceEpochRetirementPlan({...args,observedDbClockUtc:"2026-11-14T03:29:59.999Z"})).toThrow("RETIREMENT_CLOCK_OR_MARGIN");
  const revisions=args.revisions.map(({wire,pins,publicKeyPem})=>{
   const v=wire.review;
   return {wire,pins,publicKeyPem,row:{run_day_index:v.runDayIndex,revision:v.indexRevision,previous_index_sha256:v.previousIndexSha256,
    content_sha256:v.indexSha256,reviewed_code_sha:v.reviewedCodeSha,manifest_sha256:v.manifestSha256,calendar_sha256:v.calendarSha256,
    release_sha256:v.releaseSha256,rights_sha256:v.rightsSha256,external_review_sha256:v.externalReviewEvidenceSha256,
    externally_reviewed_at_utc:new Date(v.reviewedAtUtc),retention_not_after_utc:new Date(v.retentionNotAfterUtc),
    committed_at_utc:new Date(clock),review_wire_sha256:h(Buffer.from(JSON.stringify(wire),"utf8"))}};
  });
  const metadata={...args,revisions};
  expect(verifyP6AdvanceEpochRetirementMetadata(metadata)).toMatchObject({
   status:"CLOSED_EPOCH_METADATA_RECHECK_NO_DELETE",accessClosureReached:true,fullIndexByteChainVerifiedHere:false,
   detachedReviewMetadataVerifiedHere:true,actualLockedDependencyClosureVerifiedHere:false,independentLockedDependencyRecheckRequired:true,
   physicalDeletionAuthorizedHere:false,databaseWrites:0});
  expect(verifyP6AdvanceEpochRetirementMetadata({...metadata,observedDbClockUtc:"2026-11-14T04:50:00.001Z"})).toMatchObject({
   status:"CLOSED_EPOCH_URGENT_METADATA_RECHECK_NO_DELETE",cleanupMarginMissedAtObservation:true,physicalDeletionAuthorizedHere:false});
  for(const observedDbClockUtc of [before,expire])expect(()=>verifyP6AdvanceEpochRetirementMetadata({...metadata,observedDbClockUtc})).toThrow("RETIREMENT_CLOCK_OR_MARGIN");
  const rowPatch=(patch:Record<string,unknown>)=>[revisions[0],{...revisions[1],row:{...revisions[1].row,...patch}}];
  for(const bad of [
   {...metadata,revisions:revisions.slice(1)},
   {...metadata,revisions:[...revisions].reverse()},
   {...metadata,revisions:[revisions[0],{...revisions[1],indexBytes:Buffer.from("forbidden closed content")}]},
   {...metadata,revisions:rowPatch({payload_bytes:Buffer.from("forbidden closed content")})},
   {...metadata,revisions:rowPatch({content_sha256:repeat("0")})},
   {...metadata,revisions:rowPatch({previous_index_sha256:repeat("0")})},
   {...metadata,revisions:rowPatch({manifest_sha256:repeat("0")})},
   {...metadata,revisions:rowPatch({review_wire_sha256:repeat("0")})},
   {...metadata,revisions:rowPatch({committed_at_utc:new Date(valid)})},
   {...metadata,revisions:rowPatch({retention_not_after_utc:new Date("2026-11-14T06:00:00.000Z")})},
   {...metadata,retirementWire:{...args.retirementWire,signatureBase64:Buffer.alloc(64).toString("base64")}},
   {...metadata,retirementPins:{...args.retirementPins,expectedDependencyClosureEvidenceSha256:repeat("0")}},
   {...metadata,retirementWire:signed({...review,accessNotAfterUtc:"2026-11-14T03:45:00.000Z"})}
  ])expect(()=>verifyP6AdvanceEpochRetirementMetadata(bad)).toThrow("HOLD_P6_DAY_EPOCH_INDEX_");
 });
 it("I254/T251 actual locked metadata port uses existing expiry fences, exact full-day rows, fresh clock, rollback only",async()=>{
  const {args}=retirement();
  const metadata=args.revisions.map(({wire})=>{
   const v=wire.review;
   return {run_day_index:v.runDayIndex,revision:v.indexRevision,previous_index_sha256:v.previousIndexSha256,
    content_sha256:v.indexSha256,reviewed_code_sha:v.reviewedCodeSha,manifest_sha256:v.manifestSha256,calendar_sha256:v.calendarSha256,
    release_sha256:v.releaseSha256,rights_sha256:v.rightsSha256,external_review_sha256:v.externalReviewEvidenceSha256,
    externally_reviewed_at_utc:new Date(v.reviewedAtUtc),retention_not_after_utc:new Date(v.retentionNotAfterUtc),
    committed_at_utc:new Date(clock),review_wire_sha256:h(Buffer.from(JSON.stringify(wire),"utf8"))};
  });
  const request={...args,revisions:args.revisions.map(({wire,pins,publicKeyPem})=>({wire,pins,publicKeyPem}))};
  delete (request as any).observedDbClockUtc;
  function db(mode="ok"){
   const calls:string[]=[];let clockReads=0;
   const rows=(r:any[])=>({rowCount:r.length,rows:r});
   const c={query:async(sql:string,params?:any[])=>{
    calls.push(sql);
    if(sql==="ROLLBACK"&&mode==="lostRollback")throw Error("lost rollback");
    if(sql==="COMMIT"&&mode==="lostCommit")throw Error("lost commit");
    if(sql.startsWith("BEGIN")&&mode==="lostBegin")throw Error("lost begin");
    if(sql.includes("current_database() db"))return rows([{db:"neondb",actor:"neondb_owner",login:"neondb_owner",ver:160000,replica:false,rolsuper:false,now:new Date(valid)}]);
    if(sql.includes("FROM pg_class"))return rows([{n:3}]);
    if(sql.includes("FROM pg_constraint"))return rows([{n:4}]);
    if(sql.includes("pg_try_advisory_xact_lock_shared"))return rows([{ok:mode!=="sharedBusy"}]);
    if(sql.includes("pg_try_advisory_xact_lock("))return rows([{ok:mode!=="expiryBusy"}]);
    if(sql.includes("FROM clean.adb_phase6_authorization")){expect(params).toEqual([manifest]);return rows(mode==="foreignManifest"?[]:[{manifest_sha256:manifest}]);}
    if(sql.includes("FROM clean.adb_incident_stop"))return rows([{stopped:mode==="stop"}]);
    if(sql.startsWith("LOCK TABLE")&&mode==="lockBusy")throw Error("busy");
    if(sql.startsWith("SELECT run_day_index FROM"))return rows(mode==="missingClaim"?[]:[{run_day_index:1}]);
    // The legacy scope has a different aggregate inventory projection.
    if(sql.startsWith("SELECT run_day_index,revision,content_sha256,retention_not_after_utc FROM"))return rows([]);
    if(sql.startsWith("SELECT run_day_index,revision,")){
     expect(params).toEqual([1]);expect(sql).not.toContain("payload_bytes");expect(sql).not.toContain("manifest_sha256=$");
     expect(sql).toContain("encode(sha256(review_wire_bytes),'hex')");
     return rows(mode==="extra"?[...metadata,metadata[1]]:mode==="wrongWire"?[metadata[0],{...metadata[1],review_wire_sha256:repeat("0")}]:mode==="foreignRow"?[metadata[0],{...metadata[1],manifest_sha256:repeat("0")}]:metadata);
    }
    if(sql.includes("AS private_packets")){
     expect(params).toEqual([1,manifest,valid]);
     expect(sql).not.toMatch(/payload_bytes|review_wire_bytes|logical_path/);
     expect(sql).toContain("WHERE run_day_index=$1");
     return rows(mode==="missingPacketCensus"?[]:[{private_packets:2,foreign_packets:mode==="foreignPacket"?1:0,
      due_packets:mode==="badPacketCensus"?2:1,retained_packets:1}]);
    }
    if(sql.startsWith("WITH task_scope AS MATERIALIZED")){
     expect(params).toEqual([manifest,1,valid]);
     expect(sql).not.toMatch(/payload_bytes|SELECT t.flight_instance_id/);
     expect(sql).toContain("LEFT JOIN clean.phase5_fids_original_binding_v39");
     expect(sql).toContain("run_day_index IS NULL");
     return rows([{source_windows_after_closure:0,target_nonterminal_pre:1,unattributed_nonterminal_pre:2,
      target_quarantined_pre:3,unattributed_quarantined_pre:4,study_outcome_windows_after_closure:mode==="badConsumerCensus"?-1:5,
      target_source_reservations:4,target_source_bound_reservations:1,target_source_unbound_reservations:mode==="badReservationConservation"?2:3,
      target_source_ledger_drift:mode==="ledgerDrift"?1:0,study_outcome_reservations:mode==="badOutcomeReservations"?-1:2}]);
    }
    if(sql==="SELECT clock_timestamp() now"){clockReads++;
     return rows([{now:new Date(mode==="late"&&clockReads===2?expire:mode==="backward"&&clockReads===2?"2026-11-14T03:59:59.999Z":mode==="urgent"&&clockReads===2?"2026-11-14T04:50:00.001Z":valid)}]);}
    return rows([]);
   }};
   return {c,calls};
  }
  for(const mode of ["ok","urgent"]){
   const d=db(mode),v=await reviewP6ClosedEpochMetadataUnderExpiryFence(d.c,request);
   expect(v).toMatchObject({lockedExactMetadataReadVerified:true,claimPreserved:true,locksReleased:true,transactionRolledBack:true,
    actualLockedDependencyClosureVerifiedHere:false,physicalDeletionAuthorizedHere:false,databaseWrites:0,cleanupMarginMissedAtObservation:mode==="urgent"});
   expect(v.privatePacketCensus).toEqual({packetCount:2,duePacketCount:1,retainedPacketCount:1,foreignPacketCount:0});
   expect(v.databaseConsumerCensus).toBeNull();
   expect(d.calls.at(-1)).toBe("ROLLBACK");expect(d.calls.filter(x=>x.startsWith("SELECT run_day_index,revision,"))).toHaveLength(1);
   expect(d.calls.some(x=>/^DELETE |^INSERT |^UPDATE |^COMMIT$/.test(x))).toBe(false);
  }
  const consumers=db();
  const dependencyReview=await reviewP6ClosedEpochMetadataUnderExpiryFence(consumers.c,{...request,includeConsumerCensus:true});
  expect(dependencyReview.databaseConsumerCensus).toEqual({sourceWindowsAfterClosure:0,targetNonterminalPre:1,
   unattributedNonterminalPre:2,targetQuarantinedPre:3,unattributedQuarantinedPre:4,studyOutcomeWindowsAfterClosure:5,
   targetSourceReservations:4,targetSourceBoundReservations:1,targetSourceUnboundReservations:3,studyOutcomeReservations:2,
   postDayAttributionVerifiedHere:false,externalJobDrainVerifiedHere:false});
  expect(dependencyReview.actualLockedDependencyClosureVerifiedHere).toBe(false);
  expect(dependencyReview.physicalDeletionAuthorizedHere).toBe(false);
  const consumerLock=consumers.calls.findIndex(x=>x.startsWith("LOCK TABLE clean.phase5_fids_allowed_query"));
  expect(consumerLock).toBeGreaterThan(consumers.calls.findIndex(x=>x.startsWith("LOCK TABLE phase6_private.")));
  expect(consumers.calls.findIndex(x=>x.startsWith("WITH task_scope AS MATERIALIZED"))).toBeGreaterThan(consumerLock);
  expect(consumers.calls.at(-1)).toBe("ROLLBACK");
  const malformedConsumer=db("badConsumerCensus");
  await expect(reviewP6ClosedEpochMetadataUnderExpiryFence(malformedConsumer.c,{...request,includeConsumerCensus:true})).rejects.toThrow("ADVANCE_DEPENDENCY_CENSUS_INVALID");
  expect(malformedConsumer.calls.at(-1)).toBe("ROLLBACK");
  for(const mode of ["ledgerDrift","badReservationConservation","badOutcomeReservations"]){
   const broken=db(mode);
   await expect(reviewP6ClosedEpochMetadataUnderExpiryFence(broken.c,{...request,includeConsumerCensus:true}))
    .rejects.toThrow(mode==="badOutcomeReservations"?"ADVANCE_DEPENDENCY_CENSUS_INVALID":"ADVANCE_SOURCE_RESERVATION_LEDGER_DRIFT");
   expect(broken.calls.at(-1)).toBe("ROLLBACK");
   expect(broken.calls.some(x=>/^DELETE |^INSERT |^UPDATE |^COMMIT$/.test(x))).toBe(false);
  }
  for(const mode of ["sharedBusy","expiryBusy","foreignManifest","stop","lockBusy","missingClaim","extra","wrongWire","foreignRow","foreignPacket","badPacketCensus","missingPacketCensus","late","backward","lostBegin","lostRollback"]){
   const d=db(mode);await expect(reviewP6ClosedEpochMetadataUnderExpiryFence(d.c,request)).rejects.toThrow();
   expect(d.calls.filter(x=>x==="ROLLBACK")).toHaveLength(1);
   expect(d.calls.some(x=>/^DELETE |^INSERT |^UPDATE |^COMMIT$/.test(x))).toBe(false);
   if(mode==="lostRollback"){
    const n=d.calls.length;await expect(reviewP6ClosedEpochMetadataUnderExpiryFence(d.c,request)).rejects.toThrow("ADVANCE_REVIEW_SESSION_UNAVAILABLE");expect(d.calls).toHaveLength(n);
   }
  }
  // Deliberately overlap the same client while BEGIN is unresolved. The
  // rejected peer must issue neither a SQL command nor a rollback; the
  // first transaction alone owns its fence until the acknowledged rollback.
  const concurrent=db(),originalQuery=concurrent.c.query;
  let releaseBegin!:()=>void;
  const beginGate=new Promise<void>(resolve=>{releaseBegin=resolve;});
  concurrent.c.query=async(sql:string,params?:any[])=>{
   const result=await originalQuery(sql,params);
   if(sql.startsWith("BEGIN"))await beginGate;
   return result;
  };
  const pending=reviewP6ClosedEpochMetadataUnderExpiryFence(concurrent.c,request);
  try{
   await expect(reviewP6ClosedEpochMetadataUnderExpiryFence(concurrent.c,request)).rejects.toThrow("ADVANCE_REVIEW_SESSION_BUSY");
   await expect(reviewPrivateExpiry(concurrent.c)).rejects.toThrow("EXPIRY_SESSION_BUSY");
   expect(concurrent.calls).toHaveLength(1);
   expect(concurrent.calls[0]).toMatch(/^BEGIN/);
  }finally{releaseBegin();}
  expect(await pending).toMatchObject({transactionRolledBack:true,locksReleased:true});
  expect(concurrent.calls.filter(x=>x==="ROLLBACK")).toHaveLength(1);
  expect(await reviewP6ClosedEpochMetadataUnderExpiryFence(concurrent.c,request)).toMatchObject({transactionRolledBack:true,locksReleased:true});
  expect(concurrent.calls.filter(x=>x==="ROLLBACK")).toHaveLength(2);
  // The original due-only review and the prospective metadata review now
  // share one client reservation in both directions, not just one method.
  const legacy=db(),legacyQuery=legacy.c.query;
  let releaseLegacy!:()=>void;
  const legacyGate=new Promise<void>(resolve=>{releaseLegacy=resolve;});
  legacy.c.query=async(sql:string,params?:any[])=>{
   const result=await legacyQuery(sql,params);
   if(sql.startsWith("BEGIN"))await legacyGate;
   return result;
  };
  const pendingLegacy=reviewPrivateExpiry(legacy.c);
  try{
   await expect(reviewPrivateExpiry(legacy.c)).rejects.toThrow("EXPIRY_SESSION_BUSY");
   await expect(reviewP6ClosedEpochMetadataUnderExpiryFence(legacy.c,request)).rejects.toThrow("ADVANCE_REVIEW_SESSION_BUSY");
   expect(legacy.calls).toHaveLength(1);
  }finally{releaseLegacy();}
  expect(await pendingLegacy).toMatchObject({applied:false});
  expect((await reviewP6ClosedEpochMetadataUnderExpiryFence(legacy.c,request)).locksReleased).toBe(true);
  for(const mode of ["lostBegin","lostRollback"]){
   const d=db(mode);
   await expect(reviewPrivateExpiry(d.c)).rejects.toThrow(mode==="lostBegin"?"lost begin":"EXPIRY_ROLLBACK_UNACKNOWLEDGED");
   expect(d.calls.filter(x=>x==="ROLLBACK")).toHaveLength(1);
   if(mode==="lostRollback"){
    const n=d.calls.length;
    await expect(reviewPrivateExpiry(d.c)).rejects.toThrow("EXPIRY_SESSION_UNAVAILABLE");
    await expect(reviewP6ClosedEpochMetadataUnderExpiryFence(d.c,request)).rejects.toThrow("ADVANCE_REVIEW_SESSION_UNAVAILABLE");
    expect(d.calls).toHaveLength(n);
   }
  }
  // A lost COMMIT ACK remains unknown even if a subsequent cleanup ROLLBACK
  // is acknowledged. Neither existing owner path can reuse that client.
  const uncertain=db("lostCommit"),plan=await reviewPrivateExpiry(uncertain.c);
  await expect(reviewPrivateExpiry(uncertain.c,{apply:true,cutoff:plan.cutoff,expectedScopeSha256:plan.scopeSha256,approval:expiryApproval})).rejects.toThrow("COMMIT_UNKNOWN_NO_RETRY");
  expect(uncertain.calls.filter(x=>x==="COMMIT")).toHaveLength(1);
  expect(uncertain.calls.filter(x=>x==="ROLLBACK")).toHaveLength(2);
  const after=uncertain.calls.length;
  await expect(reviewPrivateExpiry(uncertain.c)).rejects.toThrow("EXPIRY_SESSION_UNAVAILABLE");
  await expect(reviewP6ClosedEpochMetadataUnderExpiryFence(uncertain.c,request)).rejects.toThrow("ADVANCE_REVIEW_SESSION_UNAVAILABLE");
  expect(uncertain.calls).toHaveLength(after);
  const injected=db();await expect(reviewP6ClosedEpochMetadataUnderExpiryFence(injected.c,{...request,revisions:args.revisions})).rejects.toThrow("ADVANCE_REVIEW_EXACT_SCOPE");
  expect(injected.calls).toHaveLength(0);
 });
 it("refuses altered evidence, wrong signature, live review, missing ancestor and forged inventory",()=>{
  const {args,review,signed}=retirement();
  const invalid=[
   {...args,retirementWire:{...args.retirementWire,signatureBase64:Buffer.alloc(64).toString("base64")}},
   {...args,retirementPins:{...args.retirementPins,expectedDependencyClosureEvidenceSha256:repeat("0")}},
   {...args,revisions:args.revisions.slice(1)},
   {...args,revisions:[...args.revisions].reverse()},
   {...args,revisions:[args.revisions[0],{...args.revisions[1],indexBytes:Buffer.from("tampered")}]},
   {...args,retirementWire:signed({...review,accessNotAfterUtc:"2026-11-14T03:45:00.000Z"}),observedDbClockUtc:"2026-11-14T03:45:00.000Z"},
   {...args,retirementWire:signed({...review,physicalNotAfterUtc:"2026-11-14T06:00:00.000Z"})}
  ];
  for(const bad of invalid)expect(()=>verifyP6AdvanceEpochRetirementPlan(bad)).toThrow("HOLD_P6_DAY_EPOCH_INDEX_");
 });
});
