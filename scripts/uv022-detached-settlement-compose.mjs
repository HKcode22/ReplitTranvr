// Builds the settlement settings a cycle's labels need from values the jobs
// already hold: the signed daily policy, the reviewed field rules, the public
// keys and the code that is running. Nothing about a cycle is written here, and
// nothing is composed until the owner has approved the review document.
import {createHash,createPublicKey} from "node:crypto";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {assembleSettlementScope} from "./uv022-owner-settlement-scope-assemble.mjs";

export const ASSOCIATION_REVIEW_PATH="config/phase6b/reviews/detached-association.md";
export const ASSOCIATION_REVIEW_APPROVAL="UV022_ASSOCIATION_REVIEW_APPROVED_SHA256";
export const SETTLEMENT_VALUE_NAMES=Object.freeze(["UV022_POST_SETTLEMENT_SCOPE_BASE64","UV022_POST_SETTLEMENT_SCOPE_SHA256",
 "UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256","UV022_POST_ASSOCIATION_POLICY_SHA256"]);
// A signed link lives at most this long, the ceiling the policy schema allows.
export const LINK_SECONDS=86400;

const need=(ok,code)=>{if(!ok)throw Error("UV022_SETTLEMENT_COMPOSE_"+code)};
const hash=x=>createHash("sha256").update(x).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const text=(b64,code)=>{
 need(typeof b64==="string"&&b64.length>0&&b64.length<200000,code);
 return Buffer.from(b64,"base64").toString("utf8");
};
export const publicKeyFingerprint=pem=>hash(createPublicKey(pem).export({type:"spki",format:"der"}));

export function associationReviewSha256(read=readFileSync){
 return hash(read(fileURLToPath(new URL("../"+ASSOCIATION_REVIEW_PATH,import.meta.url))));
}

/** The four settings, or null when an owner-made set is already stored. */
export function composeSettlementValues({env,code,trust,packetPolicy,preReviewerPublicKeyPem,publisherLogin,read=readFileSync}){
 if(env.UV022_POST_SETTLEMENT_SCOPE_BASE64)return null;
 const reviewSha=associationReviewSha256(read);
 need(env[ASSOCIATION_REVIEW_APPROVAL]===reviewSha,"REVIEW_NOT_APPROVED_BY_OWNER");
 const daily=JSON.parse(text(env.P6_NONPAID_DAILY_POLICY_BASE64,"DAILY_POLICY"));
 need(daily.manifestSha256===trust.manifestSha256&&daily.rightsSha256===trust.rightsSha256,"DAILY_POLICY_IS_ANOTHER_CYCLE");
 const {contract,profile,dispositions,review}=packetPolicy.policy;
 const until=new Date(Math.min(Date.parse(daily.validUntilUtc),Date.parse(contract.researchExpiryUtc))).toISOString();
 const postPem=text(env.P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64,"OUTCOME_PUBLIC_KEY");
 need(publicKeyFingerprint(postPem)===env.P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256,"OUTCOME_PUBLIC_KEY_PIN");
 need(sha(env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256),"PROTOCOL");
 // The key that reviews outcome requests may not also sign a match. Required in
 // every job, so that every job composes the same settings.
 const routeReviewer=JSON.parse(text(env.P6_PRIVATE_POST_REVIEWER_TRUST_BASE64,"ROUTE_REVIEWER")).postReviewerFingerprintSha256;
 need(sha(routeReviewer),"ROUTE_REVIEWER");
 return assembleSettlementScope({
  reviewedCodeSha:code,
  trust:{manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,
   dayReviewerFingerprintSha256:trust.dayReviewerFingerprintSha256,
   queryReviewerFingerprintSha256:trust.queryReviewerFingerprintSha256,
   expectedReaderSessionLogin:trust.expectedReaderSessionLogin},
  packetBReviewSha256:packetPolicy.policySha256,
  conditionalPolicySha256:env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256,
  associationRightsReviewSha256:reviewSha,
  preReviewerPublicKeyPem,postReviewerPublicKeyPem:postPem,
  forbiddenSignerFingerprints:[trust.dayReviewerFingerprintSha256,trust.queryReviewerFingerprintSha256,
   packetPolicy.reviewerFingerprintSha256,env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256,routeReviewer],
  expectedPublisherSessionLogin:publisherLogin,
  effectiveUtc:daily.validFromUtc,validUntilUtc:until,projectionAccessNotAfterUtc:until,
  maximumProjectionSeconds:LINK_SECONDS,
  packetPolicyInput:{contract,profile,dispositions,review},
 }).values;
}
