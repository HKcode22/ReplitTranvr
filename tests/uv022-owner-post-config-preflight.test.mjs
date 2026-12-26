import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {cfg,h,iso} from "./packet-fixture.mjs";
import {researchDigest} from "../server/collection/packet.mjs";
import {parsePostConfig,postConfigNames,validatePostConfig,validateSettlementOnlyConfig} from "../scripts/uv022-owner-post-config-preflight.mjs";
const seven=postConfigNames.map(k=>k+"=abc").join("\n");
test("G10 owner preflight refuses unrelated or duplicate credential names and empty templates",()=>{
 assert.throws(()=>parsePostConfig("AERODATABOX_API_KEY=abc"),/UNEXPECTED_OR_DUPLICATE_NAME/);
 assert.throws(()=>parsePostConfig(seven+"\nDATABASE_URL=abc"),/UNEXPECTED_OR_DUPLICATE_NAME/);
 assert.throws(()=>parsePostConfig(seven+"\n"+postConfigNames[0]+"=abc"),/UNEXPECTED_OR_DUPLICATE_NAME/);
 assert.throws(()=>parsePostConfig("# template"),/REQUIRED_NAMES_MISSING/);
 assert.throws(()=>parsePostConfig(seven.replace("=abc","=")),/VALUE_FORMAT/);
 assert.equal(Object.keys(parsePostConfig(seven)).length,7);
 assert.throws(()=>validatePostConfig(seven,"a".repeat(40)),/CODE_PIN/);
});

test("G14/G15 settlement-only review uses actual Packet B and Ed25519 verifier, no paid route required",()=>{
 const code="a".repeat(40),policy=structuredClone(cfg),at="2026-12-25T00:00:00.000Z";
 const pre=generateKeyPairSync("ed25519").publicKey,post=generateKeyPairSync("ed25519").publicKey;
 const fp=k=>createHash("sha256").update(k.export({type:"spki",format:"der"})).digest("hex"),pem=k=>k.export({type:"spki",format:"pem"}).toString();
 const assoc={schema:"v39.phase6.detached-conditional-association-policy.v1",manifestSha256:policy.review.manifestSha256,rightsSha256:policy.review.rightsSha256,packetBReviewSha256:researchDigest(policy.review),conditionalPolicySha256:h("conditional"),
 reviewedCodeSha:code,preReviewerFingerprintSha256:fp(pre),postReviewerFingerprintSha256:fp(post),effectiveUtc:"2026-12-24T00:00:00.000Z",validUntilUtc:"2027-01-02T00:00:00.000Z",associationRightsReviewSha256:h("rights-review"),projectionAccessNotAfterUtc:"2027-01-01T00:00:00.000Z",maximumProjectionSeconds:3600,approvedDetachedConditionalAssociation:true,sourceMappingPersisted:false,physicalGateOutApproved:false};
 const encode=(a=assoc,overrides={})=>{
  const aBytes=Buffer.from(JSON.stringify(a));
  const scope={schema:"v39.uv022.detached-post-settlement-owner.v1",reviewedCodeSha:code,manifestSha256:policy.review.manifestSha256,rightsSha256:policy.review.rightsSha256,expectedPublisherSessionLogin:"phase6_private_publisher_login_example11",packetPolicyInput:policy,associationPolicyBase64:aBytes.toString("base64"),preReviewerPublicKeyPem:pem(pre),postReviewerPublicKeyPem:pem(post),forbiddenSignerFingerprints:[h("day"),h("query")],...overrides};
  const b=Buffer.from(JSON.stringify(scope));
  return Object.entries({UV022_POST_SETTLEMENT_SCOPE_BASE64:b.toString("base64"),UV022_POST_SETTLEMENT_SCOPE_SHA256:h(b),UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256:researchDigest(policy.review),UV022_POST_ASSOCIATION_POLICY_SHA256:h(aBytes),V39_P5_POST_APPROVED_CODE_SHA:code}).map(([k,v])=>k+"="+v).join("\n");
 };
 const out=validateSettlementOnlyConfig(encode(),code,at);
 assert.equal(out.names,5);assert.equal(out.routeRequired,false);assert.equal(out.paidGo,false);assert.equal(out.independentReviewVerified,false);
 assert.equal(out.preReviewerFingerprintSha256,fp(pre));assert.equal(out.postReviewerFingerprintSha256,fp(post));assert.equal(out.policyEffectiveNow,true);
 assert.throws(()=>validateSettlementOnlyConfig(encode(),code,"2027-01-01T00:00:00.000Z"),/ASSOCIATION_EXPIRED/);
 assert.throws(()=>validateSettlementOnlyConfig(encode({...assoc,preReviewerFingerprintSha256:fp(post)}),code,at));
 assert.throws(()=>validateSettlementOnlyConfig(encode(assoc,{preReviewerPublicKeyPem:pem(post)}),code,at));
 assert.throws(()=>validateSettlementOnlyConfig(encode(assoc,{forbiddenSignerFingerprints:[h("day"),fp(pre)]}),code,at));
 assert.throws(()=>validateSettlementOnlyConfig(encode({...assoc,approvedDetachedConditionalAssociation:false}),code,at));
 assert.throws(()=>validateSettlementOnlyConfig(encode({...assoc,reviewedCodeSha:"b".repeat(40)}),code,at),/ASSOCIATION_CODE_PIN/);
 assert.throws(()=>validateSettlementOnlyConfig(encode()+"\nUV022_POST_REVIEWED_ROUTE_BASE64=abc",code,at),/UNEXPECTED_OR_DUPLICATE_NAME/);
});
