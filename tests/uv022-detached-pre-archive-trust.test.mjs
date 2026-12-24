import {test} from "node:test";
import assert from "node:assert/strict";
import {bindDetachedPreAttestationArchiveTrust} from "../server/collection/signed-day.mjs";
const t={reviewedCodeSha:"a".repeat(40),manifestSha256:"1".repeat(64),rightsSha256:"2".repeat(64),calendarSha256:"3".repeat(64),cycleNamespace:1,expectedReaderSessionLogin:"original_reader",dayReviewerFingerprintSha256:"4".repeat(64),queryReviewerFingerprintSha256:"5".repeat(64)};
test("S161 original roster trust and current association archive code remain separate without changing original study scope",()=>{
 const next={...t,reviewedCodeSha:"b".repeat(40)};
 const p=bindDetachedPreAttestationArchiveTrust(t,next);
 assert.equal(p.reviewedCodeSha,next.reviewedCodeSha);assert.equal(t.reviewedCodeSha,"a".repeat(40));assert.notEqual(p,next);
 assert.deepEqual(bindDetachedPreAttestationArchiveTrust(t),t);
 for(const k of Object.keys(t).filter(k=>k!=="reviewedCodeSha"))assert.throws(()=>bindDetachedPreAttestationArchiveTrust(t,{...next,[k]:"changed"}),/DETACHED_PRE_ARCHIVE_STUDY_DRIFT/);
 assert.throws(()=>bindDetachedPreAttestationArchiveTrust(t,{...next,extra:true}),/DETACHED_PRE_ARCHIVE_STUDY_DRIFT/);
 assert.throws(()=>bindDetachedPreAttestationArchiveTrust(t,{...next,reviewedCodeSha:"bad"}),/DETACHED_PRE_ARCHIVE_CODE/);
});
