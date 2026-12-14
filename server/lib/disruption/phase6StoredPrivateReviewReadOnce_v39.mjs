/**
 * V0098 stored signed review retrieval. No provider, dispatch, mutation or GO.
 * Reuses the existing PG16 ACL check and #678 dynamic Ed25519 resolver.
 * Select exact committed metadata plus small wire, NOT raw flight payload.
 * Caller must use an independently approved stable trust object and actual
 * signed registry selector; later original byte readers and child gates
 * are mandatory. No caller-supplied signer from row or workflow input.
 */
import {readP6DayEpochRestrictedReaderClock,withP6DayEpochReadSnapshot} from "./phase6DayEpochSignedIndexOnce_v39.mjs";
import {resolveP6DynamicDayReview,resolveP6DynamicSourceQueryReview,resolveP6DynamicPostReview}
 from "./phase6DynamicSourceReviewSelection_v39.mjs";
const INDEX="phase6_private.signed_run_day_index_revision_v39";
const PACKET="phase6_private.frozen_native_packet_v39";
const SHA=/^[a-f0-9]{64}$/;
const PATH=/^data-collection\/phase5\/frozen\/sourceq_[A-Za-z0-9_.-]{8,110}\.json$/;
const POST=/^data-collection\/phase5\/frozen\/post_[A-Za-z0-9_-]{8,110}\.json$/;
const fail=s=>{throw Error("HOLD_P6_STORED_REVIEW_"+s);};
function wireOf(row){
 const b=row?.review_wire_bytes;
 if(!Buffer.isBuffer(b)||b.length<100||b.length>4096)
  fail("ABSENT_OR_OVERSIZE_WIRE_NO_STATIC_FALLBACK");
 try{
  const raw=b.toString("utf8"),wire=JSON.parse(raw);
  if(!Buffer.from(JSON.stringify(wire),"utf8").equals(b))
   fail("NONEXACT_JSON_WIRE_BYTES");
  return wire;
 }catch{fail("INVALID_STORED_WIRE_BYTES");}
}
function time(v){
 const d=v instanceof Date?v:new Date(String(v));
 if(!Number.isFinite(d.getTime()))fail("INVALID_ROW_CLOCK");
 return d.toISOString();
}
function checkRow(row,wire,now,trust){
 const rev=wire?.review;
 if(row.reviewed_code_sha!==trust.reviewedCodeSha||
    row.manifest_sha256!==trust.manifestSha256||
    row.rights_sha256!==trust.rightsSha256||
    time(row.externally_reviewed_at_utc)!==rev?.reviewedAtUtc||
    time(row.retention_not_after_utc)!==rev.retentionNotAfterUtc||
    time(row.committed_at_utc)<rev.reviewedAtUtc||
    time(row.committed_at_utc)>now||
    time(row.retention_not_after_utc)<=now)
  fail("ROW_STUDY_CLOCK_OR_EXPIRY_DRIFT");
}
/** The original V0097 content-free claim survives lawful index deletion.
 * Read it only after a missing current review, under the same restricted
 * role and read-only snapshot. A claim is NOT a retained signature or
 * authority to reconstruct an index. Never read provider payloads here. */
export async function readP6StoredDayEpochClaimOnce({client,trust,runDayIndex,scope}){
 if(!client||typeof client.query!=="function"||
    trust?.independentStudyTrustPinsApproved!==true||
    scope?.privateStoredReviewReadOnlyApproved!==true||
    scope?.existingPaidDispatchApproved!==false||
    !Number.isSafeInteger(runDayIndex)||runDayIndex<1||runDayIndex>31)
  fail("NO_INDEPENDENT_CLAIM_READ_SCOPE");
 return withP6DayEpochReadSnapshot(client,"review",async()=>{
  const now=await readP6DayEpochRestrictedReaderClock(client,trust.expectedReaderSessionLogin);
  const q=await client.query("SELECT run_day_index,first_committed_at_utc FROM phase6_private.signed_run_day_epoch_claim_v39 WHERE run_day_index=$1",[runDayIndex]);
  if(q?.rowCount===0&&Array.isArray(q.rows)&&q.rows.length===0)return false;
  if(q?.rowCount!==1||!Array.isArray(q.rows)||q.rows.length!==1||
     q.rows[0]?.run_day_index!==runDayIndex||q.rows[0].first_committed_at_utc==null||
     time(q.rows[0].first_committed_at_utc)>now)fail("CLAIM_CUSTODY_DRIFT");
  return true;
 },fail);
}
export async function readP6StoredPrivateReviewOnce({client,trust,selector,scope}){
 if(!client||typeof client.query!=="function"||
    scope?.privateStoredReviewReadOnlyApproved!==true||
    scope?.existingPaidDispatchApproved!==false||
    trust?.independentStudyTrustPinsApproved!==true||
    !Number.isSafeInteger(selector?.runDayIndex)||
    selector.runDayIndex<1||selector.runDayIndex>31)
  fail("NO_INDEPENDENT_READ_SCOPE");
 const s=selector;
 const current=s.kind==="CURRENT_DAY";
 const exact=s.kind==="EXACT_DAY";
 const query=s.kind==="SOURCE_QUERY",post=s.kind==="POST";
 const packet=query||post;
 const expectedKind=post?"POST_PACKET":"SOURCE_QUERY_PACKET";
 if((!current&&!exact&&!packet)||
    (exact&&(!Number.isSafeInteger(s.indexRevision)||s.indexRevision<1||
      s.indexRevision>1024||!SHA.test(s.indexSha256??"")))||
    (packet&&(!(post?POST:PATH).test(s.logicalPath??"")||!SHA.test(s.contentSha256??"")||
      !Number.isSafeInteger(s.shardIndex)||s.shardIndex<1||s.shardIndex>100000)))
  fail("UNMATCHED_EXACT_SELECTOR");
 try{
  return await withP6DayEpochReadSnapshot(client,"review",async()=>{
   const now=await readP6DayEpochRestrictedReaderClock(client,trust.expectedReaderSessionLogin);
   const fields="run_day_index,content_sha256,reviewed_code_sha,manifest_sha256,"+
    "rights_sha256,external_review_sha256,externally_reviewed_at_utc,"+
    "retention_not_after_utc,committed_at_utc,"+
    (current?"CASE WHEN retention_not_after_utc>$2::timestamptz THEN review_wire_bytes ELSE NULL END AS review_wire_bytes":"review_wire_bytes");
   const res=packet?await client.query("SELECT "+fields+
     ",logical_path,shard_index,kind FROM "+PACKET+
     " WHERE logical_path=$1 AND kind=$2",[s.logicalPath,expectedKind]):
    await client.query("SELECT "+fields+
     ",revision,previous_index_sha256,calendar_sha256,release_sha256 FROM "+INDEX+
     " WHERE run_day_index=$1"+(exact?" AND revision=$2":" ORDER BY revision DESC LIMIT 1"),
     exact?[s.runDayIndex,s.indexRevision]:[s.runDayIndex,now]);
   // A missing or expired CURRENT_DAY is local to that day. Corrupt shape,
   // missing exact child references, SQL/ACL or signature failures remain holds.
   // The owner cleanup must delete the whole expired day index atomically;
   // deleting just the head would hide that revision from this reader.
   if(current&&res?.rowCount===0&&Array.isArray(res.rows)&&res.rows.length===0)
    fail("CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED");
   if(res?.rowCount!==1||res.rows?.length!==1)
    fail("EXACT_COMMITTED_REVIEW_NOT_FOUND");
   const row=res.rows[0];
   // CURRENT_DAY only: an expired current head is ordinary unavailable evidence.
   // Never select an earlier revision, read expired wire bytes, or classify a
   // cross-study/malformed result as a missing day. Exact children still refuse.
   if(current){
    if(row.run_day_index!==s.runDayIndex||row.reviewed_code_sha!==trust.reviewedCodeSha||
       row.manifest_sha256!==trust.manifestSha256||row.rights_sha256!==trust.rightsSha256||
       row.calendar_sha256!==trust.calendarSha256||row.release_sha256!==trust.releaseSha256||
       !Number.isSafeInteger(row.revision)||row.revision<1||row.revision>1024||!SHA.test(row.content_sha256??"")||
       !SHA.test(row.external_review_sha256??"")||
       (row.revision===1?row.previous_index_sha256!==null:!SHA.test(row.previous_index_sha256??""))||
       time(row.externally_reviewed_at_utc)>time(row.committed_at_utc)||time(row.committed_at_utc)>now||
       time(row.retention_not_after_utc)<=time(row.committed_at_utc))
     fail("DAY_REVISION_OR_STUDY_SELECTOR_DRIFT");
    if(time(row.retention_not_after_utc)<=now)fail("CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED");
   }
   const wire=wireOf(row);
   checkRow(row,wire,now,trust);
   if(row.run_day_index!==s.runDayIndex)
    fail("CROSS_DAY_REVIEW");
   let result;
   if(packet){
    if(row.kind!==expectedKind||row.logical_path!==s.logicalPath||
       row.shard_index!==s.shardIndex||row.content_sha256!==s.contentSha256)
     fail("QUERY_REGISTRY_SELECTOR_DRIFT");
    result=(post?resolveP6DynamicPostReview:resolveP6DynamicSourceQueryReview)({trust,wires:[wire],
     observedDbClockUtc:now,selector:{runDayIndex:s.runDayIndex,
      shardIndex:s.shardIndex,logicalPath:s.logicalPath,
      contentSha256:s.contentSha256,externalReviewEvidenceSha256:row.external_review_sha256}});
   }else{
    if(row.calendar_sha256!==trust.calendarSha256||
       row.release_sha256!==trust.releaseSha256||
       (exact&&(row.revision!==s.indexRevision||row.content_sha256!==s.indexSha256)))
     fail("DAY_REVISION_OR_STUDY_SELECTOR_DRIFT");
    try{result=resolveP6DynamicDayReview({trust,wires:[wire],
     observedDbClockUtc:now,selector:{runDayIndex:s.runDayIndex,
      indexRevision:row.revision,indexSha256:row.content_sha256,
      previousIndexSha256:row.previous_index_sha256,
      externalReviewEvidenceSha256:row.external_review_sha256}});
    }catch(e){
     // Only translate the actual signed resolver's post-verification expiry
     // refusal. Invalid signatures or future-reviewed wires are hard errors.
     if(current&&e?.message==="HOLD_P6_DYNAMIC_SOURCE_REVIEW_SIGNED_REVIEW_NOT_LIVE_AT_DB_CLOCK"&&
        time(wire.review.reviewedAtUtc)<=now&&time(wire.review.validUntilUtc)<=now)
      fail("CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED");
     throw e;
    }
   }
 
   return result;
  },fail);
 }catch(e){
  const msg=String(e?.message??"");
  if(/^HOLD_P6_STORED_REVIEW_[A-Z0-9_]+$/.test(msg))throw e;
  fail("RESTRICTED_READ_OR_SIGNATURE_HOLD_REDACTED");
 }
}

/** Shared planning read for POST producer and dispatcher. One bounded fresh
 * read after a classified append/retirement race; no retry of writes, no
 * alternate signer, and no classification of corrupt or unknown reads as idle.
 * The supplied hydration callback remains responsible for actual independent
 * signature, ACL, byte and semantic validation. Returns null only for the
 * exact current-day absence disposition; callers retain their own claim proof.
 */
export async function readP6CurrentDayWithHydration(client,trust,runDayIndex,{
 readReview=readP6StoredPrivateReviewOnce,hydrate
}={}){
 if(typeof hydrate!=="function")fail("CURRENT_DAY_HYDRATION_REQUIRED");
 const scope={privateStoredReviewReadOnlyApproved:true,existingPaidDispatchApproved:false};
 const current=async()=>{
  try{return await readReview({client,trust,scope,selector:{kind:"CURRENT_DAY",runDayIndex}});}
  catch(e){
   if(e?.message!=="HOLD_P6_STORED_REVIEW_CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED")throw e;
   return null;
  }
 };
 const full=signed=>hydrate({client,pins:signed.pins,wire:signed.wire,publicKeyPem:signed.publicKeyPem,
  scope:{privateDayRegistryReadOnlyApproved:true,existingPaidDispatchApproved:false,requireCurrentRevisionForPlanning:true}});
 let signed=await current();
 if(!signed)return null;
 let hydrated;
 try{hydrated=await full(signed);}
 catch(e){
  if(!["HOLD_P6_DAY_EPOCH_FULL_REGISTRY_STALE_OR_MISSING_DAY_REVISION_FOR_PLANNING",
    "HOLD_P6_DAY_EPOCH_INDEX_CURRENT_OR_PRIOR_DAY_INDEX_UNAVAILABLE"].includes(e?.message))throw e;
  const next=await current();
  if(!next)return null;
  if(next.wire?.review?.runDayIndex!==runDayIndex||
     !Number.isSafeInteger(next.wire?.review?.indexRevision)||
     next.wire.review.indexRevision<=signed.wire?.review?.indexRevision)throw e;
  signed=next;
  hydrated=await full(signed);
 }
 return {signed,hydrated};
}
