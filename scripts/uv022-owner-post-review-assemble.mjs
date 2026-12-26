// G10: assembles and signs a real detached physical POST route review.
// This is the mechanical half only. It never invents a route (airport,
// time window) or a price/budget/contract review digest -- those are real
// business/operational facts the owner must supply. Given real facts, it
// self-verifies the assembled wire against the same production.mjs
// validator the actual settlement job uses, so a HOLD here means the real
// job would also HOLD. Produces bytes only; installs nothing, calls no
// provider, writes no secret.
import {readFileSync} from "node:fs";
import {createHash, createPrivateKey, createPublicKey, sign} from "node:crypto";
import {isAbsolute} from "node:path";
import {pathToFileURL} from "node:url";
import {detachedPostReviewPreimage, inspectDetachedPostReviewForCustody, existingPostRequestSha} from "../server/collection/production.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_POST_ASSEMBLE_"+c)};
const sha=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const digest=x=>createHash("sha256").update(x).digest("hex");
const fileSha256=p=>digest(readFileSync(p));
const iso=ms=>new Date(ms).toISOString();
// Exact copy of production.mjs's own localMinute: fromLocal/toLocal must be
// bytewise equal to this, computed in the route's own timezone, or the real
// validator rejects the review as FRAME_OR_GEOMETRY_DRIFT.
function localMinute(ms,zone){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,calendar:"iso8601",numberingSystem:"latn",
  year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(ms);
 const at=k=>parts.find(p=>p.type===k)?.value;
 return at("year")+"-"+at("month")+"-"+at("day")+"T"+at("hour")+":"+at("minute");
}

export function assembleDetachedPostReview(params){
 const {reviewerKeyPem,expectedReviewerFingerprintSha256,manifestSha256,reviewedCodeSha,conditionalPolicySha256,
  rightsReviewPath,geometryReviewPath,budgetReviewPath,eligibilityReviewPath,
  priceSha256,providerContractSha256,route:routeIn,limits,observedAtUtc,githubRunId}=params;
 need(typeof reviewerKeyPem==="string"&&reviewerKeyPem.includes("PRIVATE KEY"),"KEY_REQUIRED");
 need(sha(expectedReviewerFingerprintSha256),"REVIEWER_TRUST_FINGERPRINT_REQUIRED");
 need(sha(manifestSha256)&&/^[a-f0-9]{40}$/.test(reviewedCodeSha??"")&&sha(conditionalPolicySha256),"IDENTITY_SCOPE");
 need(typeof rightsReviewPath==="string"&&typeof geometryReviewPath==="string"&&
  typeof budgetReviewPath==="string"&&typeof eligibilityReviewPath==="string","DOCUMENT_PATHS_REQUIRED");
 need(sha(priceSha256),"PRICE_REVIEW_DIGEST_REQUIRED_FROM_OWNER");
 need(sha(providerContractSha256),"PROVIDER_CONTRACT_DIGEST_REQUIRED_FROM_OWNER");
 const {airportIcao,plannedSourceFromUtc,plannedSourceToUtc,
  airportIanaTimezone,postDispatchEarliestUtc,postDispatchHardLatestUtc}=routeIn??{};
 need(/^[A-Z]{4}$/.test(airportIcao??""),"AIRPORT_ICAO_REQUIRED");
 need(typeof airportIanaTimezone==="string"&&airportIanaTimezone.length>0,"TIMEZONE_REQUIRED");
 const now=Date.parse(observedAtUtc);
 need(Number.isFinite(now)&&new Date(now).toISOString()===observedAtUtc,"OBSERVED_AT_UTC_REQUIRED");
 const start=Date.parse(postDispatchEarliestUtc),end=Date.parse(postDispatchHardLatestUtc);
 need(Number.isFinite(start)&&Number.isFinite(end)&&now<start&&start<end&&end-start<=1800000,"DISPATCH_WINDOW_MUST_BE_FUTURE_AND_AT_MOST_30_MINUTES");
 const from=Date.parse(plannedSourceFromUtc),to=Date.parse(plannedSourceToUtc);
 need(Number.isFinite(from)&&Number.isFinite(to)&&from<to&&to-from<=21600000,"SOURCE_WINDOW_INVALID");
 need(new Date(start).toISOString().slice(0,10)===new Date(end).toISOString().slice(0,10),"DISPATCH_WINDOW_MUST_BE_SAME_UTC_DAY");
 const fromLocal=localMinute(from,airportIanaTimezone),toLocal=localMinute(to,airportIanaTimezone);

 const key=createPrivateKey(reviewerKeyPem);
 need(key.asymmetricKeyType==="ed25519","REVIEWER_KEY_MUST_BE_ED25519");
 const pub=createPublicKey(key);
 const reviewerFingerprintSha256=digest(pub.export({type:"spki",format:"der"}));
 need(reviewerFingerprintSha256===expectedReviewerFingerprintSha256,"REVIEWER_KEY_TRUST_MISMATCH");

 const rightsSha=fileSha256(rightsReviewPath),geometrySha=fileSha256(geometryReviewPath),
  budgetSha=fileSha256(budgetReviewPath),eligibilitySha=fileSha256(eligibilityReviewPath);

 const requestSha256=existingPostRequestSha({manifestSha256,providerContractSha256,airportIcao,
  plannedSourceFromUtc,plannedSourceToUtc,fromLocal,toLocal,airportIanaTimezone,
  dispatchStartUtc:postDispatchEarliestUtc,dispatchEndUtc:postDispatchHardLatestUtc});

 const reviewedAtUtc=observedAtUtc;
 const sourceAccessNotAfterUtc=iso(start+60000);
 const validUntilUtc=iso(end+60000);
 const routeRetentionNotAfterUtc=iso(end+120000);
 const maximumRouteRetentionNotAfterUtc=iso(now+604800000);
 const policyValidFromUtc=iso(now-60000);
 const policyValidUntilUtc=iso(end+180000);
 const lim=limits??{timeoutMs:30000,maxBodyBytes:1048576,maxRows:500,maxRangeMinutes:180};
 const rightsNotAfterUtc=iso(end+lim.timeoutMs+60000+86400000+60000);

 const r={schema:"v39.phase6.detached-physical-post-review.v1",manifestSha256,reviewedCodeSha,
  requestSha256,conditionalPolicySha256,reviewedSourceRightsSha256:rightsSha,
  reviewedProviderPriceSha256:priceSha256,reviewedCategoryBudgetSha256:budgetSha,
  detachedGeometryRightsReviewSha256:geometrySha,independentEligibilityReviewSha256:eligibilitySha,
  reviewerFingerprintSha256,reviewedAtUtc,sourceAccessNotAfterUtc,validUntilUtc,routeRetentionNotAfterUtc};
 const preimage=detachedPostReviewPreimage(r);
 const signatureBase64=sign(null,preimage,key).toString("base64");

 const route={schema:"v39.phase6.conditional-physical-post-route-projection.v1",manifestSha256,
  reviewedProviderContractSha256:providerContractSha256,requestSha256,airportIcao,
  plannedSourceFromUtc,plannedSourceToUtc,fromLocal,toLocal,airportIanaTimezone,
  postDispatchEarliestUtc,postDispatchHardLatestUtc};

 const trust={pins:{independentDetachedGeometryReviewApproved:true,expectedManifestSha256:manifestSha256,
   expectedReviewedCodeSha:reviewedCodeSha,expectedConditionalPolicySha256:conditionalPolicySha256,
   expectedSourceRightsSha256:rightsSha,expectedProviderPriceSha256:priceSha256,
   expectedCategoryBudgetSha256:budgetSha,expectedDetachedGeometryRightsReviewSha256:geometrySha,
   expectedIndependentEligibilityReviewSha256:eligibilitySha,expectedReviewerFingerprintSha256,
   expectedSourceAccessNotAfterUtc:sourceAccessNotAfterUtc,policyValidFromUtc,policyValidUntilUtc,
   maximumRouteRetentionNotAfterUtc},
  limits:{...lim,rightsNotAfterUtc},providerContractSha256,reviewerPublicKeyPem:pub.export({type:"spki",format:"pem"})};

 const input={route,wire:{review:r,signatureBase64},githubRunId};
 const check=inspectDetachedPostReviewForCustody(input,trust,observedAtUtc);
 need(check.status==="DETACHED_POST_CUSTODY_REVIEW_VERIFIED_NO_GO","SELF_VERIFY_UNEXPECTED_STATUS");
 return Object.freeze({input,trust,selfVerified:check});
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [configPath]=process.argv.slice(2);
  need(typeof configPath==="string"&&isAbsolute(configPath),"USAGE_CONFIG_JSON_PATH");
  const config=JSON.parse(readFileSync(configPath,"utf8"));
  const out=assembleDetachedPostReview(config);
  console.log(JSON.stringify({input:out.input,trust:{...out.trust,reviewerPublicKeyPem:out.trust.reviewerPublicKeyPem},selfVerified:out.selfVerified}));
 }catch(e){console.error(/^UV022_POST_ASSEMBLE_[A-Z_]+$/.test(e?.message??"")?e.message:"UV022_POST_ASSEMBLE_HOLD");process.exitCode=2}
}
