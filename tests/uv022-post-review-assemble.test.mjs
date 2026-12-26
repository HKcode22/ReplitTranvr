import assert from "node:assert/strict";
import {test} from "node:test";
import {mkdtempSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {generateKeyPairSync,createHash,createPublicKey} from "node:crypto";
import {assembleDetachedPostReview} from "../scripts/uv022-owner-post-review-assemble.mjs";

function fixtureDocs(){
 const dir=mkdtempSync(join(tmpdir(),"uv022-post-review-"));
 const write=(name,text)=>{const p=join(dir,name);writeFileSync(p,text);return p};
 return {
  rightsReviewPath:write("rights.md","# fixture rights review\n"),
  geometryReviewPath:write("geometry.md","# fixture geometry review\n"),
  budgetReviewPath:write("budget.md","# fixture budget review\n"),
  eligibilityReviewPath:write("eligibility.md","# fixture eligibility review\n"),
 };
}
function baseParams(){
 const {privateKey}=generateKeyPairSync("ed25519");
 const expectedReviewerFingerprintSha256=createHash("sha256").update(createPublicKey(privateKey).export({type:"spki",format:"der"})).digest("hex");
 const now=Date.now();
 return {
  reviewerKeyPem:privateKey.export({type:"pkcs8",format:"pem"}),expectedReviewerFingerprintSha256,
  manifestSha256:"a".repeat(64),reviewedCodeSha:"b".repeat(40),conditionalPolicySha256:"c".repeat(64),
  ...fixtureDocs(),
  priceSha256:"d".repeat(64),providerContractSha256:"e".repeat(64),
  route:{airportIcao:"KJFK",plannedSourceFromUtc:new Date(now+3600000).toISOString(),
   plannedSourceToUtc:new Date(now+7200000).toISOString(),
   airportIanaTimezone:"America/New_York",
   postDispatchEarliestUtc:new Date(now+10800000).toISOString(),
   postDispatchHardLatestUtc:new Date(now+10800000+1200000).toISOString()},
  observedAtUtc:new Date(now).toISOString(),githubRunId:"12345678901",
 };
}

test("assembles and self-verifies a real detached POST review from synthetic fixtures",()=>{
 const out=assembleDetachedPostReview(baseParams());
 assert.equal(out.selfVerified.status,"DETACHED_POST_CUSTODY_REVIEW_VERIFIED_NO_GO");
 assert.equal(out.selfVerified.paidGo,false);
 assert.equal(out.selfVerified.providerCalls,0);
 assert.equal(out.input.route.airportIcao,"KJFK");
});

test("refuses without a real price review digest",()=>{
 const p=baseParams();delete p.priceSha256;
 assert.throws(()=>assembleDetachedPostReview(p),/UV022_POST_ASSEMBLE_PRICE_REVIEW_DIGEST_REQUIRED_FROM_OWNER/);
});

test("refuses without a real provider-contract digest",()=>{
 const p=baseParams();delete p.providerContractSha256;
 assert.throws(()=>assembleDetachedPostReview(p),/UV022_POST_ASSEMBLE_PROVIDER_CONTRACT_DIGEST_REQUIRED_FROM_OWNER/);
});

test("refuses a dispatch window that is not in the future",()=>{
 const p=baseParams();p.route.postDispatchEarliestUtc=new Date(Date.now()-3600000).toISOString();
 assert.throws(()=>assembleDetachedPostReview(p),/UV022_POST_ASSEMBLE_DISPATCH_WINDOW_MUST_BE_FUTURE/);
});

test("refuses a non-ed25519 or malformed reviewer key",()=>{
 const p=baseParams();p.reviewerKeyPem="not a key";
 assert.throws(()=>assembleDetachedPostReview(p));
});

test("refuses a missing independent reviewer fingerprint before signing",()=>{
 const p=baseParams();delete p.expectedReviewerFingerprintSha256;
 assert.throws(()=>assembleDetachedPostReview(p),/UV022_POST_ASSEMBLE_REVIEWER_TRUST_FINGERPRINT_REQUIRED/);
});

test("refuses a different Ed25519 signing key from the approved reviewer fingerprint",()=>{
 const p=baseParams();
 p.reviewerKeyPem=generateKeyPairSync("ed25519").privateKey.export({type:"pkcs8",format:"pem"});
 assert.throws(()=>assembleDetachedPostReview(p),/UV022_POST_ASSEMBLE_REVIEWER_KEY_TRUST_MISMATCH/);
});
