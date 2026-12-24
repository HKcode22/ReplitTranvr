// S080: Current-run detached POST review handoff without minting a signer.
// The review is signed independently BEFORE this GitHub workflow starts.
// This module only binds that approved physical request to the allocated
// GitHub RUN_ID, preserving identical signed bytes and one physical digest.
// Neither publisher nor paid consumer can substitute a stale recovery run.
import {createHash} from "node:crypto";
import {inspectDetachedPostReviewForCustody,existingPostRequestSha} from "../server/collection/production.mjs";

const error=x=>{throw Error("UV022_POST_CURRENT_RUN_"+x)};
const need=(v,c)=>{if(!v)error(c)};
const sha40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const sha64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const runId=x=>typeof x==="string"&&/^[1-9][0-9]{4,24}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
const exact=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype&&
 Object.keys(x).sort().join("|")===keys.slice().sort().join("|");
const keys=["schema","reviewedCodeSha","manifestSha256","rightsSha256","runDayIndex",
 "route","wire","routeTrust","expectedPublisherSessionLogin"];
export const currentRunRoutePackageKeys=Object.freeze([...keys]);
function readCurrentRunSignedPostPackage(e,code,sourceTrust,observedAtUtc){
 need(e&&sha40(code)&&e.GITHUB_SHA===code&&runId(e.GITHUB_RUN_ID)&&e.GITHUB_REF==="refs/heads/phase6b/uv022-clean-restart"&&
  e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.GITHUB_RUN_ATTEMPT==="1","HOST");
 const encoded=e.UV022_POST_REVIEWED_ROUTE_BASE64,digest=e.UV022_POST_REVIEWED_ROUTE_SHA256;
 need(typeof encoded==="string"&&encoded.length>=32&&encoded.length<65536&&
 /^[A-Za-z0-9+/]+={0,2}$/.test(encoded)&&sha64(digest),"PACKAGE");
 const bytes=Buffer.from(encoded,"base64");
 need(bytes.length>=128&&bytes.length<=32768&&bytes.toString("base64")===encoded&&hash(bytes)===digest,"PACKAGE_DIGEST");
 let reviewed;try{reviewed=JSON.parse(bytes.toString("utf8"))}catch{error("JSON")}
 need(exact(reviewed,keys)&&reviewed.schema==="v39.uv022.detached-post-current-run-review.v1"&&
 reviewed.reviewedCodeSha===code&&reviewed.manifestSha256===sourceTrust?.manifestSha256&&
 reviewed.rightsSha256===sourceTrust?.rightsSha256&&
 Number.isInteger(reviewed.runDayIndex)&&reviewed.runDayIndex>=1&&reviewed.runDayIndex<=31&&
 /^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(reviewed.expectedPublisherSessionLogin??"")&&
 reviewed.expectedPublisherSessionLogin!==sourceTrust.expectedReaderSessionLogin,"SCOPE");
 const p=reviewed.routeTrust?.pins,r=reviewed.route,w=reviewed.wire;
 need(p?.independentDetachedGeometryReviewApproved===true&&
 p.expectedManifestSha256===sourceTrust.manifestSha256&&
 p.expectedReviewedCodeSha===code&&
 p.expectedSourceRightsSha256===sourceTrust.rightsSha256&&
 sha64(p.expectedReviewerFingerprintSha256)&&
 ![sourceTrust.dayReviewerFingerprintSha256,sourceTrust.queryReviewerFingerprintSha256].includes(p.expectedReviewerFingerprintSha256)&&
 sha64(r?.requestSha256)&&r.requestSha256===w?.review?.requestSha256&&
 r.manifestSha256===sourceTrust.manifestSha256&&
 r.requestSha256===existingPostRequestSha({
  manifestSha256:r.manifestSha256,providerContractSha256:r.reviewedProviderContractSha256,
  airportIcao:r.airportIcao,plannedSourceFromUtc:r.plannedSourceFromUtc,
  plannedSourceToUtc:r.plannedSourceToUtc,fromLocal:r.fromLocal,toLocal:r.toLocal,
  airportIanaTimezone:r.airportIanaTimezone,dispatchStartUtc:r.postDispatchEarliestUtc,
  dispatchEndUtc:r.postDispatchHardLatestUtc
 }),"PHYSICAL_SCOPE");
 const input={route:r,wire:w,githubRunId:e.GITHUB_RUN_ID};
 // This check is a local hold, NOT independent database clock approval;
 // original stored publisher and paid consumer repeat signature/expiry/
 // geometry/rights checks against their respective restricted DB clocks.
 const proof=inspectDetachedPostReviewForCustody(input,reviewed.routeTrust,observedAtUtc);
 need(proof.status==="DETACHED_POST_CUSTODY_REVIEW_VERIFIED_NO_GO","SIGNED_REVIEW_OR_CUTOFF");
 const reference={runDayIndex:reviewed.runDayIndex,requestSha256:r.requestSha256,
  githubRunId:e.GITHUB_RUN_ID,trust:reviewed.routeTrust};
 return Object.freeze({
  reference:Object.freeze(structuredClone(reference)),
  input:Object.freeze(structuredClone(input)),
  publisherTrust:Object.freeze({...structuredClone(sourceTrust),
   expectedPublisherSessionLogin:reviewed.expectedPublisherSessionLogin}),
  reviewedPackageSha256:digest,providerCalls:0,paidGo:false,
  withinSignedDispatchWindow:proof.withinSignedDispatchWindow,dispatchWindowClosed:proof.dispatchWindowClosed
 });
}
// Preserve the original strict paid-path boundary; only read-only preflight
// and actual same-run custody may inspect a closed, still-valid route.
export function readCurrentRunSignedPostReview(e,code,sourceTrust,observedAtUtc=new Date().toISOString()){
 const p=readCurrentRunSignedPostPackage(e,code,sourceTrust,observedAtUtc);
 need(p.withinSignedDispatchWindow===true,"SIGNED_REVIEW_OR_CUTOFF");
 return Object.freeze({reference:p.reference,input:p.input,publisherTrust:p.publisherTrust,reviewedPackageSha256:p.reviewedPackageSha256,providerCalls:0,paidGo:false});
}
export function inspectCurrentRunSignedPostLifecycle(e,code,trust,observedAtUtc=new Date().toISOString()){
 const p=readCurrentRunSignedPostPackage(e,code,trust,observedAtUtc);
 return Object.freeze({status:p.withinSignedDispatchWindow===true?"REVIEWED_POST_DUE_INTENT_ONLY":p.dispatchWindowClosed===true?"REVIEWED_POST_WINDOW_CLOSED_NO_REPLAY":"REVIEWED_POST_NOT_DUE",due:p.withinSignedDispatchWindow===true,providerCalls:0,databaseWrites:0,paidGo:false});
}
// Locator only. Existing archive/capture reader MUST prove actual custody.
export function readCurrentRunSignedPostRecoveryReference(e,code,trust,observedAtUtc=new Date().toISOString()){
 const p=readCurrentRunSignedPostPackage(e,code,trust,observedAtUtc);
 need(p.withinSignedDispatchWindow===true||p.dispatchWindowClosed===true,"RECOVERY_BEFORE_DISPATCH");
 return structuredClone(p.reference);
}
