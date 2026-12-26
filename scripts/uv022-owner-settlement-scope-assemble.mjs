// G15-3: mechanical assembler for the four protected POST settlement values
// (UV022_POST_SETTLEMENT_SCOPE_BASE64/_SHA256, _POLICY_REVIEW_SHA256,
// _ASSOCIATION_POLICY_SHA256). It invents nothing: every policy field, document
// digest, key and time window is supplied by the owner in a config file. It
// derives fingerprints from the supplied PUBLIC keys, checks distinctness and
// the window, builds the exact wire, and self-verifies it with the same
// readValidatedPostSettlementScope the protected settlement job uses.
// Reads no secret, calls no provider or database, installs nothing.
import {readFileSync} from "node:fs";
import {createHash, createPublicKey} from "node:crypto";
import {pathToFileURL} from "node:url";
import {readValidatedPostSettlementScope} from "./uv022-branch-post-settlement-runtime.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_SETTLEMENT_ASSEMBLE_"+c)};
const sha=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const h=b=>createHash("sha256").update(b).digest("hex");
const iso=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
export function fingerprintOfPublicPem(pem){
 const k=createPublicKey(pem);need(k.asymmetricKeyType==="ed25519","KEY_TYPE");
 return h(k.export({type:"spki",format:"der"}));
}
export function assembleSettlementScope(c){
 need(c&&typeof c==="object","CONFIG");
 const {reviewedCodeSha,trust,packetBReviewSha256,conditionalPolicySha256,associationRightsReviewSha256,
  preReviewerPublicKeyPem,postReviewerPublicKeyPem,forbiddenSignerFingerprints,expectedPublisherSessionLogin,
  effectiveUtc,validUntilUtc,projectionAccessNotAfterUtc,maximumProjectionSeconds,packetPolicyInput}=c;
 need(/^[0-9a-f]{40}$/.test(reviewedCodeSha??""),"CODE_SHA");
 need(trust&&[trust.manifestSha256,trust.rightsSha256,trust.dayReviewerFingerprintSha256,trust.queryReviewerFingerprintSha256].every(sha)&&typeof trust.expectedReaderSessionLogin==="string","TRUST");
 need([packetBReviewSha256,conditionalPolicySha256,associationRightsReviewSha256].every(sha),"DOCUMENT_DIGESTS");
 need([effectiveUtc,validUntilUtc,projectionAccessNotAfterUtc].every(iso)&&Date.parse(effectiveUtc)<Date.parse(validUntilUtc)&&Date.parse(projectionAccessNotAfterUtc)>=Date.parse(effectiveUtc),"WINDOW");
 need(Number.isInteger(maximumProjectionSeconds)&&maximumProjectionSeconds>=1&&maximumProjectionSeconds<=86400,"PROJECTION_SECONDS");
 need(packetPolicyInput&&typeof packetPolicyInput==="object"&&!Array.isArray(packetPolicyInput),"PACKET_POLICY_INPUT");
 const pre=fingerprintOfPublicPem(preReviewerPublicKeyPem),post=fingerprintOfPublicPem(postReviewerPublicKeyPem);
 const forbidden=[...new Set(forbiddenSignerFingerprints)];
 need(Array.isArray(forbiddenSignerFingerprints)&&forbidden.length>=2&&forbidden.every(sha),"FORBIDDEN_SHAPE");
 need(forbidden.includes(trust.dayReviewerFingerprintSha256)&&forbidden.includes(trust.queryReviewerFingerprintSha256),"FORBIDDEN_MUST_INCLUDE_SOURCE_REVIEWERS");
 need(new Set([pre,post,trust.dayReviewerFingerprintSha256,trust.queryReviewerFingerprintSha256]).size===4,"SIGNERS_NOT_DISTINCT");
 need(!forbidden.includes(pre)&&!forbidden.includes(post),"ACTOR_IN_FORBIDDEN_LIST");
 const policy={schema:"v39.phase6.detached-conditional-association-policy.v1",manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,packetBReviewSha256,conditionalPolicySha256,reviewedCodeSha,preReviewerFingerprintSha256:pre,postReviewerFingerprintSha256:post,effectiveUtc,validUntilUtc,associationRightsReviewSha256,projectionAccessNotAfterUtc,maximumProjectionSeconds,approvedDetachedConditionalAssociation:true,sourceMappingPersisted:false,physicalGateOutApproved:false};
 const policyBytes=Buffer.from(JSON.stringify(policy));
 const scope={associationPolicyBase64:policyBytes.toString("base64"),expectedPublisherSessionLogin,forbiddenSignerFingerprints:forbidden,manifestSha256:trust.manifestSha256,packetPolicyInput,postReviewerPublicKeyPem,preReviewerPublicKeyPem,reviewedCodeSha,rightsSha256:trust.rightsSha256,schema:"v39.uv022.detached-post-settlement-owner.v1"};
 const scopeBytes=Buffer.from(JSON.stringify(scope));
 const env={UV022_POST_SETTLEMENT_SCOPE_BASE64:scopeBytes.toString("base64"),UV022_POST_SETTLEMENT_SCOPE_SHA256:h(scopeBytes),UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256:packetBReviewSha256,UV022_POST_ASSOCIATION_POLICY_SHA256:h(policyBytes)};
 readValidatedPostSettlementScope(env,reviewedCodeSha,trust);
 return {status:"SETTLEMENT_SCOPE_ASSEMBLED_SELF_VERIFIED_NO_GO",values:env,preFingerprintSha256:pre,postFingerprintSha256:post,providerCalls:0,databaseWrites:0,paidGo:false};
}
if(import.meta.url===pathToFileURL(process.argv[1]??"").href){
 const r=assembleSettlementScope(JSON.parse(readFileSync(process.argv[2],"utf8")));
 console.log(JSON.stringify(r,null,1));
}
