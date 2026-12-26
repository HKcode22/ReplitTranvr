// G10 owner-side shape bridge. A preview digest must be independently reviewed
// and installed before the protected issuer can consume these bytes.
import {createHash} from "node:crypto";
import {inspectDetachedPostReviewForCustody} from "../server/collection/production.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_POST_DRAFT_PREVIEW_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const sha40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
const exact=(x,keys)=>x&&Object.getPrototypeOf(x)===Object.prototype&&
 Object.keys(x).sort().join("|")===keys.slice().sort().join("|");

export function previewApprovedPostDraft({assembledReviews,sourceTrust,reviewedCodeSha,
 runDayIndex,expectedPublisherSessionLogin,observedAtUtc}){
 need(Array.isArray(assembledReviews)&&assembledReviews.length>=1&&assembledReviews.length<=12,"COUNT");
 need(sha40(reviewedCodeSha)&&sha(sourceTrust?.manifestSha256)&&sha(sourceTrust?.rightsSha256)&&
  Number.isInteger(runDayIndex)&&runDayIndex>=1&&runDayIndex<=31&&
  /^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(expectedPublisherSessionLogin??"")&&
  typeof observedAtUtc==="string"&&Number.isFinite(Date.parse(observedAtUtc))&&
  new Date(Date.parse(observedAtUtc)).toISOString()===observedAtUtc,"SCOPE");
 const seen=new Set(),entries=[];
 for(const assembled of assembledReviews){
  need(exact(assembled,["input","trust","selfVerified"]),"ASSEMBLY_SHAPE");
  const {input,trust}=assembled,route=input?.route,review=input?.wire?.review;
  need(route?.manifestSha256===sourceTrust.manifestSha256&&
   review?.manifestSha256===sourceTrust.manifestSha256&&
   review.reviewedSourceRightsSha256===sourceTrust.rightsSha256&&
   review.reviewedCodeSha===reviewedCodeSha&&sha(route.requestSha256)&&
   !seen.has(route.requestSha256),"SOURCE_BINDING_OR_DUPLICATE");
  const proof=inspectDetachedPostReviewForCustody(input,trust,observedAtUtc);
  need(proof.status==="DETACHED_POST_CUSTODY_REVIEW_VERIFIED_NO_GO"&&
   !proof.withinSignedDispatchWindow&&!proof.dispatchWindowClosed,"SIGNED_PROSPECTIVE_REVIEW");
  seen.add(route.requestSha256);
  entries.push({schema:"v39.uv022.detached-post-current-run-review.v1",reviewedCodeSha,
   manifestSha256:sourceTrust.manifestSha256,rightsSha256:sourceTrust.rightsSha256,
   runDayIndex,route,wire:{review},routeTrust:trust,expectedPublisherSessionLogin});
 }
 const bytes=Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-route-draft-inventory.v1",entries}));
 need(bytes.length>=128&&bytes.length<=36000,"SIZE");
 return Object.freeze(Object.defineProperty({status:"POST_DRAFT_PREVIEW_NOT_APPROVED_NO_GO",
  count:entries.length,draftSha256:hash(bytes),providerCalls:0,databaseWrites:0,
  signaturesIssued:0,paidGo:false,commissioned:false},"privateDraftBytes",
  {value:bytes,enumerable:false}));
}
