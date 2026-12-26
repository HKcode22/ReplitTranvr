import assert from "node:assert/strict";
import {test} from "node:test";
import {mkdtempSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash,createPublicKey,generateKeyPairSync} from "node:crypto";
import {assembleDetachedPostReview} from "../scripts/uv022-owner-post-review-assemble.mjs";
import {previewApprovedPostDraft} from "../scripts/uv022-post-review-draft-preview.mjs";
import {issueApprovedDetachedPostInventory} from "../scripts/uv022-post-draft-issuer.mjs";

const hash=x=>createHash("sha256").update(x).digest("hex");
const code="b".repeat(40),manifest="a".repeat(64);
const at="2026-12-26T12:00:00.000Z";
const publisher="phase6_private_publisher_login_reviewed11";
function fixture(){
 const dir=mkdtempSync(join(tmpdir(),"uv022-post-bridge-"));
 const file=(n,v)=>{const p=join(dir,n);writeFileSync(p,v);return p};
 const rights=file("rights.md","reviewed synthetic source rights\n");
 const key=generateKeyPairSync("ed25519").privateKey;
 const publicKey=createPublicKey(key),fingerprint=hash(publicKey.export({format:"der",type:"spki"}));
 const sourceTrust={manifestSha256:manifest,rightsSha256:hash("reviewed synthetic source rights\n"),
  independentStudyTrustPinsApproved:true,reviewedCodeSha:code,
  dayReviewerFingerprintSha256:"1".repeat(64),queryReviewerFingerprintSha256:"2".repeat(64)};
 const params={reviewerKeyPem:key.export({type:"pkcs8",format:"pem"}),
  expectedReviewerFingerprintSha256:fingerprint,manifestSha256:manifest,reviewedCodeSha:code,
  conditionalPolicySha256:"c".repeat(64),rightsReviewPath:rights,
  geometryReviewPath:file("geometry.md","synthetic geometry\n"),
  budgetReviewPath:file("budget.md","synthetic budget\n"),
  eligibilityReviewPath:file("eligibility.md","synthetic eligibility\n"),
  priceSha256:"d".repeat(64),providerContractSha256:"e".repeat(64),
  route:{airportIcao:"KJFK",airportIanaTimezone:"America/New_York",
   plannedSourceFromUtc:"2026-12-26T13:00:00.000Z",plannedSourceToUtc:"2026-12-26T14:00:00.000Z",
   postDispatchEarliestUtc:"2026-12-26T15:00:00.000Z",postDispatchHardLatestUtc:"2026-12-26T15:20:00.000Z"},
  observedAtUtc:at,githubRunId:"51898346177"};
 return {assembled:assembleDetachedPostReview(params),sourceTrust,key,fingerprint};
}
function preview(f){return previewApprovedPostDraft({assembledReviews:[f.assembled],sourceTrust:f.sourceTrust,
 reviewedCodeSha:code,runDayIndex:2,expectedPublisherSessionLogin:publisher,observedAtUtc:at})}

test("signed owner review bridges to the exact protected draft issuer without granting admission",()=>{
 const f=fixture(),out=preview(f),draft=JSON.parse(out.privateDraftBytes.toString());
 assert.equal(out.status,"POST_DRAFT_PREVIEW_NOT_APPROVED_NO_GO");
 assert.equal(out.paidGo,false);
 assert.equal(draft.entries[0].wire.signatureBase64,undefined);
 assert.equal(draft.entries[0].route.requestSha256,f.assembled.input.route.requestSha256);
 const postReviewerTrust={independentPostReviewerPinsApproved:true,
  postReviewerFingerprintSha256:f.fingerprint,
  postReviewerPublicKeyPem:f.assembled.trust.reviewerPublicKeyPem};
 const issued=issueApprovedDetachedPostInventory({draftBytes:out.privateDraftBytes,
  expectedDraftSha256:out.draftSha256,sourceTrust:f.sourceTrust,postReviewerTrust,
  postReviewerKey:f.key,reviewedCodeSha:code,githubRunId:"51898346177",observedAtUtc:at});
 assert.equal(issued.issued,1);
 assert.equal(issued.providerCalls,0);
 assert.equal(issued.databaseWrites,0);
 assert.equal(issued.paidGo,false);
});

test("bridge refuses drifted source rights and code, duplicate route, and elapsed review",()=>{
 const f=fixture();
 assert.throws(()=>preview({...f,sourceTrust:{...f.sourceTrust,rightsSha256:"f".repeat(64)}}),/SOURCE_BINDING/);
 assert.throws(()=>previewApprovedPostDraft({assembledReviews:[f.assembled],sourceTrust:f.sourceTrust,
  reviewedCodeSha:"f".repeat(40),runDayIndex:2,expectedPublisherSessionLogin:publisher,
  observedAtUtc:at}),/SOURCE_BINDING/);
 assert.throws(()=>previewApprovedPostDraft({assembledReviews:[f.assembled,f.assembled],sourceTrust:f.sourceTrust,
  reviewedCodeSha:code,runDayIndex:2,expectedPublisherSessionLogin:publisher,
  observedAtUtc:at}),/DUPLICATE/);
 assert.throws(()=>previewApprovedPostDraft({assembledReviews:[f.assembled],sourceTrust:f.sourceTrust,
  reviewedCodeSha:code,runDayIndex:2,expectedPublisherSessionLogin:publisher,
  observedAtUtc:"2026-12-26T15:01:00.000Z"}),/SIGNED_PROSPECTIVE_REVIEW/);
});

test("bridge rejects a changed signed review before preparing draft bytes",()=>{
 const f=fixture(),changed=structuredClone(f.assembled);
 changed.input.wire.review.reviewedCategoryBudgetSha256="f".repeat(64);
 assert.throws(()=>previewApprovedPostDraft({assembledReviews:[changed],sourceTrust:f.sourceTrust,
  reviewedCodeSha:code,runDayIndex:2,expectedPublisherSessionLogin:publisher,
  observedAtUtc:at}));
});
