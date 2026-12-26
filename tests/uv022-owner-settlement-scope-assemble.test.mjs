import {test} from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync} from "node:crypto";
import {assembleSettlementScope,fingerprintOfPublicPem} from "../scripts/uv022-owner-settlement-scope-assemble.mjs";
const pem=()=>generateKeyPairSync("ed25519").publicKey.export({type:"spki",format:"pem"});
const d=c=>c.repeat(64);
const base=()=>({reviewedCodeSha:"a".repeat(40),
 trust:{manifestSha256:d("1"),rightsSha256:d("2"),dayReviewerFingerprintSha256:d("3"),queryReviewerFingerprintSha256:d("4"),expectedReaderSessionLogin:"phase6_private_reader_login_abcdef"},
 packetBReviewSha256:d("5"),conditionalPolicySha256:d("6"),associationRightsReviewSha256:d("7"),
 preReviewerPublicKeyPem:pem(),postReviewerPublicKeyPem:pem(),forbiddenSignerFingerprints:[d("3"),d("4")],
 expectedPublisherSessionLogin:"phase6_private_publisher_login_abcdef",
 effectiveUtc:"2027-01-01T00:00:00.000Z",validUntilUtc:"2027-03-01T00:00:00.000Z",projectionAccessNotAfterUtc:"2027-03-01T00:00:00.000Z",maximumProjectionSeconds:3600,packetPolicyInput:{fixture:true}});
test("G15-3 assembler builds a wire that the real validator accepts, fixture only",()=>{
 const r=assembleSettlementScope(base());
 assert.equal(r.status,"SETTLEMENT_SCOPE_ASSEMBLED_SELF_VERIFIED_NO_GO");assert.equal(r.paidGo,false);
 assert.equal(Object.keys(r.values).length,4);
});
test("G15-3 assembler refuses shared signers, missing source forbids, bad windows and a bad code sha",()=>{
 const same=base();same.postReviewerPublicKeyPem=same.preReviewerPublicKeyPem;
 assert.throws(()=>assembleSettlementScope(same),/SIGNERS_NOT_DISTINCT/);
 const nf=base();nf.forbiddenSignerFingerprints=[d("3"),d("9")];
 assert.throws(()=>assembleSettlementScope(nf),/MUST_INCLUDE_SOURCE/);
 const w=base();w.validUntilUtc=w.effectiveUtc;assert.throws(()=>assembleSettlementScope(w),/WINDOW/);
 const s=base();s.maximumProjectionSeconds=0;assert.throws(()=>assembleSettlementScope(s),/PROJECTION_SECONDS/);
 const c=base();c.reviewedCodeSha="xyz";assert.throws(()=>assembleSettlementScope(c),/CODE_SHA/);
 const p=base();p.preReviewerPublicKeyPem=pem();p.forbiddenSignerFingerprints=[d("3"),d("4"),fingerprintOfPublicPem(p.preReviewerPublicKeyPem)];
 assert.throws(()=>assembleSettlementScope(p),/ACTOR_IN_FORBIDDEN/);
});
