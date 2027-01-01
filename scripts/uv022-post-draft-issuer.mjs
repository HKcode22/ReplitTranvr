// G10 nonpaid reviewer-side bridge: approved exact draft bytes -> existing
// UV022 detached signed inventory wire. No DB, provider, dispatch or secret
// install. This is a callable issuer, not an approval or a production feed.
// The protected caller must obtain the expected digest from independent
// review custody, not derive it from the untrusted draft at admission.
import {RELEASE_REF} from "./uv022-release-branch.mjs";
import {createHash,createPublicKey,sign} from "node:crypto";
import {detachedPostReviewPreimage,inspectDetachedPostReviewForCustody} from "../server/collection/production.mjs";
import {currentRunRoutePackageKeys,inspectReviewedPostRouteInventory} from "./uv022-branch-post-current-run-review.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_POST_DRAFT_ISSUER_"+c)};
const hash=b=>createHash("sha256").update(b).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const exact=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const fp=k=>hash(k.export({type:"spki",format:"der"}));
const utc=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
export function issueApprovedDetachedPostInventory({draftBytes,expectedDraftSha256,sourceTrust,postReviewerTrust,postReviewerKey,reviewedCodeSha,githubRunId,observedAtUtc,skipElapsed=false}){
 need(Buffer.isBuffer(draftBytes)&&draftBytes.length>=128&&draftBytes.length<=80000&&sha(expectedDraftSha256)&&hash(draftBytes)===expectedDraftSha256,"APPROVED_BYTES");
 need(typeof reviewedCodeSha==="string"&&/^[a-f0-9]{40}$/.test(reviewedCodeSha)&&typeof githubRunId==="string"&&/^[1-9][0-9]{4,24}$/.test(githubRunId)&&utc(observedAtUtc),"CLOCK_OR_CODE");
 need(sourceTrust?.independentStudyTrustPinsApproved===true&&sourceTrust.reviewedCodeSha===reviewedCodeSha&&["manifestSha256","rightsSha256","dayReviewerFingerprintSha256","queryReviewerFingerprintSha256"].every(k=>sha(sourceTrust[k]))&&sourceTrust.dayReviewerFingerprintSha256!==sourceTrust.queryReviewerFingerprintSha256,"SOURCE_TRUST");
 need(exact(postReviewerTrust,["independentPostReviewerPinsApproved","postReviewerFingerprintSha256","postReviewerPublicKeyPem"])&&postReviewerTrust.independentPostReviewerPinsApproved===true&&sha(postReviewerTrust.postReviewerFingerprintSha256)&&![sourceTrust.dayReviewerFingerprintSha256,sourceTrust.queryReviewerFingerprintSha256].includes(postReviewerTrust.postReviewerFingerprintSha256),"REVIEWER_TRUST");
 const pub=createPublicKey(postReviewerTrust.postReviewerPublicKeyPem);
 need(pub.asymmetricKeyType==="ed25519"&&fp(pub)===postReviewerTrust.postReviewerFingerprintSha256&&postReviewerKey?.type==="private"&&postReviewerKey.asymmetricKeyType==="ed25519"&&fp(createPublicKey(postReviewerKey))===fp(pub),"SIGNER_MATCH");
 let draft;
 try{draft=JSON.parse(draftBytes.toString("utf8"))}catch{need(false,"JSON")}
 need(exact(draft,["schema","entries"])&&draft.schema==="v39.uv022.detached-post-route-draft-inventory.v1"&&Array.isArray(draft.entries)&&draft.entries.length>=1&&draft.entries.length<=20,"INVENTORY");
 need(typeof skipElapsed==="boolean","SCHEDULE_MODE");
 const now=Date.parse(observedAtUtc),seen=new Set(),entries=[];let elapsed=0;
 for(const item of draft.entries){
  need(exact(item,currentRunRoutePackageKeys)&&item.schema==="v39.uv022.detached-post-current-run-review.v1"&&exact(item.wire,["review"])&&item.reviewedCodeSha===reviewedCodeSha&&item.manifestSha256===sourceTrust.manifestSha256&&item.rightsSha256===sourceTrust.rightsSha256,"DRAFT_SCOPE");
  const r=item.wire.review,p=item.routeTrust?.pins,route=item.route;
  need(r&&p&&route&&sha(route.requestSha256)&&!seen.has(route.requestSha256)&&r.requestSha256===route.requestSha256&&p.expectedReviewerFingerprintSha256===fp(pub)&&r.reviewerFingerprintSha256===fp(pub)&&item.routeTrust.reviewerPublicKeyPem===postReviewerTrust.postReviewerPublicKeyPem,"DRAFT_REVIEWER_OR_DUPLICATE");
  // A producer may issue future reviews only. Do not mint a new signature
  // for a dispatch window that has already opened or for elapsed source use.
  need(utc(r.reviewedAtUtc)&&utc(route.postDispatchEarliestUtc)&&utc(r.sourceAccessNotAfterUtc)&&Date.parse(r.reviewedAtUtc)<=now,"PROSPECTIVE_ONLY");
  seen.add(route.requestSha256);
  if(now>=Date.parse(route.postDispatchEarliestUtc)||now>=Date.parse(r.sourceAccessNotAfterUtc)){
   need(skipElapsed,"PROSPECTIVE_ONLY");elapsed++;continue;
  }
  const wire={review:r,signatureBase64:sign(null,detachedPostReviewPreimage(r),postReviewerKey).toString("base64")};
  const proof=inspectDetachedPostReviewForCustody({route,wire,githubRunId},item.routeTrust,observedAtUtc);
  need(proof.status==="DETACHED_POST_CUSTODY_REVIEW_VERIFIED_NO_GO"&&!proof.withinSignedDispatchWindow&&!proof.dispatchWindowClosed,"NATIVE_VERIFIER");
  entries.push({...item,wire});
 }
 const raw=Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-route-inventory.v1",entries}));
 need(raw.length<=80000,"OUTPUT_SIZE");
 const pin=hash(raw);
 // Existing consumer, not a parallel approval implementation. The real
 // runner ID is only verifier context and is never persisted in this wire.
 const e={GITHUB_SHA:reviewedCodeSha,GITHUB_RUN_ID:githubRunId,GITHUB_REF:RELEASE_REF,GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",UV022_POST_REVIEWED_ROUTE_BASE64:raw.toString("base64"),UV022_POST_REVIEWED_ROUTE_SHA256:pin};
 if(entries.length){const verified=inspectReviewedPostRouteInventory(e,reviewedCodeSha,sourceTrust,observedAtUtc);
  need(verified.selected===entries.length&&verified.future===entries.length&&verified.unverified===0,"CONSUMER_PARITY");}
 need(entries.length+elapsed===draft.entries.length,"SCHEDULE_ACCOUNTING");
 const out={status:entries.length?"APPROVED_DRAFT_SIGNED_INVENTORY_VERIFIED_NO_GO":"NO_NEW_PROSPECTIVE_DRAFTS_NO_GO",issued:entries.length,...(skipElapsed?{elapsed}:{}),inventorySha256:pin,providerCalls:0,databaseWrites:0,paidGo:false,commissioned:false};
 return Object.freeze(Object.defineProperty(out,"privateInventoryBytes",{value:raw,enumerable:false}));
}
