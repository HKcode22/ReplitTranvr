/** Exact private POST packet binding for one prospectively selected D1
 * group. It shares V0083 physical request identity and its no-replay ledger.
 * Conditional timing is never inferred from the native partition policy. */
import {createHash,createPublicKey,verify} from "node:crypto";
import {verifyP5FuturePostReviewedFrame,verifyP5FuturePostPhysicalGeometry,type P5FuturePostPhysicalGeometry,type P5ReviewedFuturePostOneGet} from "./phase5V0083FuturePostOriginalDb_v39";
import {assertP6ConditionalPreReceiptMatchesPermit,verifyP6ProspectiveConditionalPreReceipt,conditionalScheduleClock,type P6ConditionalScheduleReceiptTrust} from "./phase6ConditionalScheduleReceipts_v39";
import {verifyP6StandaloneT6PreAndIndependentReviews,type P6StandaloneT6PreReviewWire,type P6StandaloneT6ScheduleReceiptTrust} from "./phase6StandaloneT6ScheduleReceipts_v39";
import {hashPhase7DurableCandidate as hash} from "./phase7DurableDerivedBundleCandidate_v39";
const H=/^[a-f0-9]{64}$/,hold=(s:string):never=>{throw Error("HOLD_P6_CONDITIONAL_POST_BINDING_"+s)};
const sha=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex"),at=conditionalScheduleClock;
export type P6ConditionalPostSourceBinding={schema:"v39.phase6.conditional-post-source-binding.v1";sourceRegistryPath:string;sourceRegistrySha256:string;
 queryDigestSha256:string;policySha256:string;prePacketSha256:string;prePacketBase64:string;anchorBoundPreRetentionNotAfterUtc:string;assessmentWatermarkUtc:string};
/** The existing signed POST packet can carry a separately reviewed standalone
 * T6 PRE bundle. Public policy/key material and the two independent PRE
 * reviews travel with the packet; the protected receiver re-pins every item
 * to the already compiled daily protocol and reviewer identity. */
export type P6StandaloneT6PostSourceBinding={schema:"v39.phase6.standalone-t6-post-source-binding.v1";sourceRegistryPath:string;sourceRegistrySha256:string;
 queryDigestSha256:string;policySha256:string;policyBase64:string;independentReviewerPublicKeyPem:string;preReviewBase64:string;
 prePacketSha256:string;prePacketBase64:string;pageProjection:any;assessmentWatermarkUtc:string};
const publicFingerprint=(pem:string)=>createHash("sha256").update(createPublicKey(pem).export({format:"der",type:"spki"})).digest("hex");
export function conditionalPhysicalPostRequestSha(p:Pick<P5ReviewedFuturePostOneGet,"manifestSha256"|"reviewedProviderContractSha256"|"airportIcao"|"plannedSourceFromUtc"|"plannedSourceToUtc"|"fromLocal"|"toLocal"|"airportIanaTimezone"|"postDispatchEarliestUtc"|"postDispatchHardLatestUtc">){
 // Deliberately the exact EXISTING physical one-GET identity. A change of
 // tier, anchor, key, policy, day or process cannot create a second charge.
 return sha(JSON.stringify({schema:"v39.phase6.native-post-physical-one-get-key.v1",manifestSha256:p.manifestSha256,
  providerContractSha256:p.reviewedProviderContractSha256,direction:"Departure",airportIcao:p.airportIcao,
  plannedSourceFromUtc:p.plannedSourceFromUtc,plannedSourceToUtc:p.plannedSourceToUtc,fromLocal:p.fromLocal,toLocal:p.toLocal,airportIanaTimezone:p.airportIanaTimezone,
  postDispatchEarliestUtc:p.postDispatchEarliestUtc,postDispatchHardLatestUtc:p.postDispatchHardLatestUtc}));
}
// I255/T252 prospective separation: the exact same physical no-replay
// key can be projected without copying the PRE packet, receipt, member
// identity, selected T, registry path or original source data. Request
// geometry itself may be source-derived; this is NOT a retention-rights
// determination, signed detached authorization or live reservation input.
export type P6ConditionalPhysicalPostRouteProjection=P5FuturePostPhysicalGeometry&{
 schema:"v39.phase6.conditional-physical-post-route-projection.v1";
 manifestSha256:string;reviewedProviderContractSha256:string;requestSha256:string;
};
const physicalProjectionKeys=["schema","manifestSha256","reviewedProviderContractSha256","requestSha256",
 "airportIcao","plannedSourceFromUtc","plannedSourceToUtc","fromLocal","toLocal","airportIanaTimezone",
 "postDispatchEarliestUtc","postDispatchHardLatestUtc"];
export function verifyP6ConditionalPhysicalPostRouteProjection(p:P6ConditionalPhysicalPostRouteProjection){
 if(!p||Object.keys(p).sort().join("|")!==physicalProjectionKeys.slice().sort().join("|")||
    p.schema!=="v39.phase6.conditional-physical-post-route-projection.v1"||
    ![p.manifestSha256,p.reviewedProviderContractSha256,p.requestSha256].every(x=>typeof x==="string"&&H.test(x)))
  return hold("PHYSICAL_ROUTE_PROJECTION_SCOPE");
 const g=verifyP5FuturePostPhysicalGeometry(p);
 if(conditionalPhysicalPostRequestSha(p)!==p.requestSha256)return hold("PHYSICAL_ROUTE_REQUEST_IDENTITY");
 return Object.freeze({physicalGeometryVerified:true,physicalRequestIdentityVerified:true,
  chargeDateUtc:g.chargeDateUtc,providerCalls:0,retentionRightsCertifiedHere:false,
  detachedAuthorizationVerified:false,admissionAuthorized:false,phase6PaidGo:false});
}
export function projectP6ConditionalPhysicalPostRoute(p:P5ReviewedFuturePostOneGet):Readonly<P6ConditionalPhysicalPostRouteProjection>{
 // The original producer must still pass the full science/rights frame
 // shape and actual authenticated PRE route before producing this draft.
 verifyP5FuturePostReviewedFrame(p);
 const out:P6ConditionalPhysicalPostRouteProjection={schema:"v39.phase6.conditional-physical-post-route-projection.v1",
  manifestSha256:p.manifestSha256,reviewedProviderContractSha256:p.reviewedProviderContractSha256,requestSha256:p.requestSha256,
  airportIcao:p.airportIcao,plannedSourceFromUtc:p.plannedSourceFromUtc,plannedSourceToUtc:p.plannedSourceToUtc,
  fromLocal:p.fromLocal,toLocal:p.toLocal,airportIanaTimezone:p.airportIanaTimezone,
  postDispatchEarliestUtc:p.postDispatchEarliestUtc,postDispatchHardLatestUtc:p.postDispatchHardLatestUtc};
 verifyP6ConditionalPhysicalPostRouteProjection(out);
 return Object.freeze(out);
}
/** Prospective I255/T252 review format. This is a detached route review,
 * NOT a signed release packet, a V0083 admission, a new production gate or
 * permission to preserve source-derived geometry. The expected pins must
 * come from the separately reviewed policy/rights authority, never from
 * the wire itself. The existing full custody path remains unchanged.
 */
export type P6DetachedPhysicalPostReview={
 schema:"v39.phase6.detached-physical-post-review.v1";
 manifestSha256:string;reviewedCodeSha:string;requestSha256:string;
 conditionalPolicySha256:string;reviewedSourceRightsSha256:string;
 reviewedProviderPriceSha256:string;reviewedCategoryBudgetSha256:string;
 detachedGeometryRightsReviewSha256:string;independentEligibilityReviewSha256:string;
 reviewerFingerprintSha256:string;reviewedAtUtc:string;sourceAccessNotAfterUtc:string;
 validUntilUtc:string;routeRetentionNotAfterUtc:string;
};
export type P6DetachedPhysicalPostReviewPins={
 independentDetachedGeometryReviewApproved:true;
 expectedManifestSha256:string;expectedReviewedCodeSha:string;expectedConditionalPolicySha256:string;
 expectedSourceRightsSha256:string;expectedProviderPriceSha256:string;expectedCategoryBudgetSha256:string;
 expectedDetachedGeometryRightsReviewSha256:string;expectedIndependentEligibilityReviewSha256:string;
 expectedReviewerFingerprintSha256:string;expectedSourceAccessNotAfterUtc:string;
 policyValidFromUtc:string;policyValidUntilUtc:string;maximumRouteRetentionNotAfterUtc:string;
};
const detachedKeys=["schema","manifestSha256","reviewedCodeSha","requestSha256","conditionalPolicySha256",
 "reviewedSourceRightsSha256","reviewedProviderPriceSha256","reviewedCategoryBudgetSha256",
 "detachedGeometryRightsReviewSha256","independentEligibilityReviewSha256","reviewerFingerprintSha256",
 "reviewedAtUtc","sourceAccessNotAfterUtc","validUntilUtc","routeRetentionNotAfterUtc"] as const;
const detachedDomain="HKcode22/ReplitTranvr:DETACHED_PHYSICAL_POST_REVIEW:v1\n";
function exactDetachedObject(x:unknown,k:readonly string[]){
 return !!x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===[...k].sort().join("|");
}
export function p6DetachedPhysicalPostReviewPreimage(r:P6DetachedPhysicalPostReview){
 if(!exactDetachedObject(r,detachedKeys))return hold("DETACHED_REVIEW_SHAPE");
 // Fixed field order: the same signed review survives ordinary JSON IPC.
 return Buffer.from(detachedDomain+JSON.stringify(detachedKeys.map(k=>r[k])),"utf8");
}
export function verifyP6DetachedPhysicalPostReview(
 route:P6ConditionalPhysicalPostRouteProjection,
 wire:{review:P6DetachedPhysicalPostReview;signatureBase64:string},
 pins:P6DetachedPhysicalPostReviewPins,reviewerPublicKeyPem:string,observedAtUtc:string){
 const geometry=verifyP6ConditionalPhysicalPostRouteProjection(route),r=wire?.review;
 if(!pins||pins.independentDetachedGeometryReviewApproved!==true||
    !exactDetachedObject(wire,["review","signatureBase64"])||!exactDetachedObject(r,detachedKeys)||
    r.schema!=="v39.phase6.detached-physical-post-review.v1"||
    ![r.manifestSha256,r.requestSha256,r.conditionalPolicySha256,r.reviewedSourceRightsSha256,
      r.reviewedProviderPriceSha256,r.reviewedCategoryBudgetSha256,r.detachedGeometryRightsReviewSha256,
      r.independentEligibilityReviewSha256,r.reviewerFingerprintSha256].every(x=>typeof x==="string"&&H.test(x))||
    typeof r.reviewedCodeSha!=="string"||!/^[a-f0-9]{40}$/.test(r.reviewedCodeSha)||
    r.manifestSha256!==route.manifestSha256||r.manifestSha256!==pins.expectedManifestSha256||
    r.requestSha256!==route.requestSha256||r.reviewedCodeSha!==pins.expectedReviewedCodeSha||
    r.conditionalPolicySha256!==pins.expectedConditionalPolicySha256||r.reviewedSourceRightsSha256!==pins.expectedSourceRightsSha256||
    r.reviewedProviderPriceSha256!==pins.expectedProviderPriceSha256||r.reviewedCategoryBudgetSha256!==pins.expectedCategoryBudgetSha256||
    r.detachedGeometryRightsReviewSha256!==pins.expectedDetachedGeometryRightsReviewSha256||
    r.independentEligibilityReviewSha256!==pins.expectedIndependentEligibilityReviewSha256||
    r.reviewerFingerprintSha256!==pins.expectedReviewerFingerprintSha256||
    r.sourceAccessNotAfterUtc!==pins.expectedSourceAccessNotAfterUtc)hold("DETACHED_REVIEW_SCOPE");
 const now=at(observedAtUtc),reviewed=at(r.reviewedAtUtc),sourceEnd=at(r.sourceAccessNotAfterUtc),
  valid=at(r.validUntilUtc),retention=at(r.routeRetentionNotAfterUtc),
  effective=at(pins.policyValidFromUtc),policyEnd=at(pins.policyValidUntilUtc),
  maximum=at(pins.maximumRouteRetentionNotAfterUtc),start=at(route.postDispatchEarliestUtc),end=at(route.postDispatchHardLatestUtc);
 // The independent review must have occurred while the original evidence
 // was still accessible and BEFORE the physical dispatch. The separate
 // right must cover the complete unchanged dispatch window; no extension
 // of the original evidence or of the independently pinned policy maximum.
 if(effective>=policyEnd||reviewed<effective||reviewed>now||reviewed>=sourceEnd||
    reviewed>=start||now> end||now>=valid||end>=valid||valid>policyEnd||
    valid>retention||retention>maximum)hold("DETACHED_REVIEW_CLOCK_OR_RETENTION");
 try{
  const key=createPublicKey(reviewerPublicKeyPem),sig=Buffer.from(wire.signatureBase64,"base64");
  if(key.asymmetricKeyType!=="ed25519"||sha(key.export({format:"der",type:"spki"}))!==pins.expectedReviewerFingerprintSha256||
     typeof wire.signatureBase64!=="string"||sig.length!==64||sig.toString("base64")!==wire.signatureBase64||
     !verify(null,p6DetachedPhysicalPostReviewPreimage(r),key,sig))hold("DETACHED_REVIEW_SIGNATURE");
 }catch{return hold("DETACHED_REVIEW_SIGNATURE")}
 // Return redacted proof disposition only. No original bytes or identity,
 // no live clock attestation, no reservation key minting, no paid authority.
 return Object.freeze({status:"DETACHED_PHYSICAL_POST_REVIEW_VERIFIED_NO_GO",
  chargeDateUtc:geometry.chargeDateUtc,detachedAuthorizationVerified:true,
  originalAccessWindowClosed:now>=sourceEnd,withinSignedDispatchWindow:now>=start&&now<=end,
  originalRetentionExtended:false,actualDatabaseClockVerifiedHere:false,
  productionRightsCommissionedHere:false,admissionAuthorized:false,providerCalls:0,databaseWrites:0,phase6PaidGo:false});
}
export function readP6ConditionalPostBinding(packet:any,trust:P6ConditionalScheduleReceiptTrust,now:string,runId:string){
 const b=packet?.conditionalPostSourceBinding as P6ConditionalPostSourceBinding;
 if(!b||Object.keys(b).sort().join("|")!==["schema","sourceRegistryPath","sourceRegistrySha256","queryDigestSha256","policySha256","prePacketSha256","prePacketBase64","anchorBoundPreRetentionNotAfterUtc","assessmentWatermarkUtc"].sort().join("|")||
  b.schema!=="v39.phase6.conditional-post-source-binding.v1"||packet.nativePostSourceBinding!==undefined||
  packet.schema!=="v39.phase5.github-future-post-reviewed-release.v1"||packet.independentSourceContentsUseAndRESTReleaseAttested!==true||
  ![b.sourceRegistrySha256,b.queryDigestSha256,b.policySha256,b.prePacketSha256].every(x=>typeof x==="string"&&H.test(x))||b.policySha256!==trust.expectedPolicySha256||
  !/^data-collection\/phase5\/frozen\/source_[A-Za-z0-9_.-]{8,125}\.json$/.test(b.sourceRegistryPath)||typeof b.prePacketBase64!=="string"||b.prePacketBase64.length>94000)hold("EXACT_SIGNED_BINDING");
 const bytes=Buffer.from(b.prePacketBase64,"base64");if(bytes.length<300||bytes.length>70000||bytes.toString("base64")!==b.prePacketBase64||sha(bytes)!==b.prePacketSha256)hold("ORIGINAL_PRE_BYTES");
 const prePacket=JSON.parse(bytes.toString("utf8"));
 if(prePacket.schema!=="v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1"||prePacket.reviewedCodeSha!==packet.approvedCodeSha)hold("ORIGINAL_PRE_PACKET");
 assertP6ConditionalPreReceiptMatchesPermit(prePacket.conditionalSchedulePreReceipt,prePacket.prePermit);
 const {policy,receipt:pre}=verifyP6ProspectiveConditionalPreReceipt(trust,prePacket.conditionalSchedulePreReceipt,now),o=pre.observation,s=pre.sourceScope,p={...packet.reviewed,githubRunId:runId} as P5ReviewedFuturePostOneGet;
 const f=verifyP5FuturePostReviewedFrame(p),W=at(o.firstScheduledDepartureUtc)+7200000;
 if(policy.reviewedCodeSha!==packet.approvedCodeSha||p.manifestSha256!==o.manifestSha256||p.reviewedSourceRightsSha256!==o.rightsSha256||p.runDayIndex!==o.runDayIndex||
  p.flightInstanceId!==o.serviceKey||p.expectedSelectedTNativeUtc!==o.firstScheduledDepartureUtc||p.airportIcao!==o.originIcao||p.slot!==s.slot||p.reviewedFrameSha256!==s.frameSha256||
  p.reviewedProviderContractSha256!==s.providerContractSha256||p.plannedSourceFromUtc!==s.serviceWindowStartUtc||p.plannedSourceToUtc!==s.serviceWindowEndUtc||
  b.queryDigestSha256!==s.queryDigestSha256||b.anchorBoundPreRetentionNotAfterUtc!==o.sourceExpiresUtc||at(b.assessmentWatermarkUtc)!==W||
  f.start!==W-policy.requestPolicy.dispatchLeadSeconds*1000||f.end!==f.start+policy.requestPolicy.dispatchWindowSeconds*1000||f.end>=W||
  at(o.sourceExpiresUtc)<=W||p.requestSha256!==conditionalPhysicalPostRequestSha(p))hold("FROZEN_CONDITIONAL_REQUEST_SCOPE");
 return {binding:b,prePacketBytes:bytes,pre,policy,packet:p,assessmentWatermarkUtc:b.assessmentWatermarkUtc};
}

/** Authenticate the standalone PRE/review wires in the same signed POST
 * packet. The bundle itself supplies no authority: its protocol, contract,
 * profile and signer identities must match the already compiled reviews. */
export function readP6StandaloneT6PostBinding(packet:any,compiled:any,now:string,runId:string){
 const b=packet?.standaloneT6PostSourceBinding as P6StandaloneT6PostSourceBinding;
 const keys=["schema","sourceRegistryPath","sourceRegistrySha256","queryDigestSha256","policySha256","policyBase64","independentReviewerPublicKeyPem","preReviewBase64","prePacketSha256","prePacketBase64","pageProjection","assessmentWatermarkUtc"];
 if(!b||Object.keys(b).sort().join("|")!==keys.slice().sort().join("|")||b.schema!=="v39.phase6.standalone-t6-post-source-binding.v1"||
  packet.conditionalPostSourceBinding!==undefined||packet.nativePostSourceBinding!==undefined||packet.schema!=="v39.phase5.github-future-post-reviewed-release.v1"||
  packet.independentSourceContentsUseAndRESTReleaseAttested!==true||![b.sourceRegistrySha256,b.queryDigestSha256,b.policySha256,b.prePacketSha256].every(x=>typeof x==="string"&&H.test(x))||
  !/^data-collection\/phase5\/frozen\/source_[A-Za-z0-9_.-]{8,125}\.json$/.test(b.sourceRegistryPath)||typeof b.policyBase64!=="string"||b.policyBase64.length>22000||
  typeof b.independentReviewerPublicKeyPem!=="string"||b.independentReviewerPublicKeyPem.length>3000||typeof b.preReviewBase64!=="string"||b.preReviewBase64.length>24000||
  typeof b.prePacketBase64!=="string"||b.prePacketBase64.length>94000||!b.pageProjection||typeof b.pageProjection!=="object")hold("EXACT_STANDALONE_BINDING");
 const policyBytes=Buffer.from(b.policyBase64,"base64"),prePacketBytes=Buffer.from(b.prePacketBase64,"base64"),reviewBytes=Buffer.from(b.preReviewBase64,"base64");
 if(policyBytes.toString("base64")!==b.policyBase64||policyBytes.length>16000||sha(policyBytes)!==b.policySha256||
  prePacketBytes.toString("base64")!==b.prePacketBase64||prePacketBytes.length<300||prePacketBytes.length>70000||sha(prePacketBytes)!==b.prePacketSha256||
  reviewBytes.toString("base64")!==b.preReviewBase64||reviewBytes.length<100||reviewBytes.length>18000)hold("STANDALONE_BINDING_BYTES");
 let preReviewWire:P6StandaloneT6PreReviewWire;try{preReviewWire=JSON.parse(reviewBytes.toString("utf8"));}catch{return hold("STANDALONE_PRE_REVIEW_JSON");}
 const reviewerFingerprint=publicFingerprint(b.independentReviewerPublicKeyPem),prePublicKeyPem=compiled.trust.prePublicKeyPem,postPublicKeyPem=compiled.trust.postPublicKeyPem,
  policy=JSON.parse(policyBytes.toString("utf8")),q=policy?.pairPolicy,daily=compiled.dailyPolicy.conditionalLaterPermitReview,p=compiled.policy;
 const trust:P6StandaloneT6ScheduleReceiptTrust={policyBytes,expectedPolicySha256:b.policySha256,prePublicKeyPem,postPublicKeyPem,independentReviewerPublicKeyPem:b.independentReviewerPublicKeyPem};
 if(reviewerFingerprint!==compiled.preProofReviewerFingerprintSha256||policy?.reviewedCodeSha!==p.reviewedCodeSha||
  policy?.standaloneNoT24ProtocolSha256!==daily?.standaloneNoT24ProtocolSha256||!policy?.standaloneNoT24ProtocolSha256||
  policy?.contractSha256!==hash(compiled.prePolicy.contract)||policy?.profileSha256!==hash(compiled.prePolicy.profile)||
  policy?.researchExpiryUtc!==compiled.prePolicy.contract.researchExpiryUtc||policy?.independentReviewerSpkiSha256!==compiled.preProofReviewerFingerprintSha256||
  q?.manifestSha256!==p.pairPolicy.manifestSha256||q?.rightsSha256!==p.pairPolicy.rightsSha256||
  q?.preSignerSpkiSha256!==publicFingerprint(prePublicKeyPem)||q?.postSignerSpkiSha256!==publicFingerprint(postPublicKeyPem)||
  conditionalScheduleClock(q?.effectiveUtc)<conditionalScheduleClock(p.pairPolicy.effectiveUtc)||conditionalScheduleClock(q?.expiresUtc)>conditionalScheduleClock(p.pairPolicy.expiresUtc))
  hold("STANDALONE_POLICY_NOT_PINNED_TO_COMPILED_SCOPE");
 const preReview=verifyP6StandaloneT6PreAndIndependentReviews(trust,preReviewWire,now),o=preReview.privatePreReceipt.observation,
  page=b.pageProjection,payload={...packet.reviewed,githubRunId:runId} as P5ReviewedFuturePostOneGet,W=conditionalScheduleClock(o.firstScheduledDepartureUtc)+7200000;
 const f=verifyP5FuturePostReviewedFrame(payload);
 if(page.status!=="ACTUAL_CONDITIONAL_T6_POST_PRE_CANDIDATE_PAGE_NO_GO"||page.providerCalls!==0||page.databaseWrites!==0||page.postPacketsIssued!==0||page.phase6PaidGo!==false||
  !Array.isArray(page.privateCandidates)||page.privateCandidates.length!==1||!Array.isArray(page.privateDecisions)||page.privateDecisions.length!==1||
  page.runDayIndex!==o.runDayIndex||page.privateSourceScope?.queryDigestSha256!==b.queryDigestSha256||
  page.privateSourceRegistryPath!==b.sourceRegistryPath||page.privateSourceRegistrySha256!==b.sourceRegistrySha256||
  page.privateCandidates[0]?.expectedPacketSha256!==b.prePacketSha256||page.privateCandidates[0]?.expectedT24ReceiptSha256!==undefined||
  page.privateCandidates[0]?.flightInstanceId!==payload.flightInstanceId||page.privateCandidates[0]?.expectedSelectedTNativeUtc!==payload.expectedSelectedTNativeUtc||
  page.privateDecisions[0]?.flightInstanceId!==payload.flightInstanceId||
  page.privateDecisions[0]?.status!=="ACTUAL_RETAINED_CONDITIONAL_T6_FOR_POST_REVIEW"||
  payload.manifestSha256!==o.manifestSha256||payload.reviewedSourceRightsSha256!==o.rightsSha256||payload.runDayIndex!==o.runDayIndex||
  payload.flightInstanceId!==o.serviceKey||payload.expectedSelectedTNativeUtc!==o.firstScheduledDepartureUtc||payload.airportIcao!==o.originIcao||
  f.start!==W-p.requestPolicy.dispatchLeadSeconds*1000||f.end!==f.start+p.requestPolicy.dispatchWindowSeconds*1000||f.end>=W||
  b.queryDigestSha256!==page.privateSourceScope.queryDigestSha256||conditionalScheduleClock(b.assessmentWatermarkUtc)!==W||
  payload.requestSha256!==conditionalPhysicalPostRequestSha(payload))hold("STANDALONE_POST_REQUEST_SCOPE");
 return {binding:b,trust,preReview,preReviewWire,prePacketBytes,page,policy,packet:payload,assessmentWatermarkUtc:b.assessmentWatermarkUtc};
}
