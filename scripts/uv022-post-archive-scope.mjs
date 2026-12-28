// Only for independently admitted POST archive calls. The caller must first
// authenticate the stable SOURCE trust; this projection creates no signature,
// provider authority, role grant or replacement SOURCE policy.
const sha40=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const sha64=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const need=(ok,tag)=>{if(!ok)throw Error('UV022_POST_ARCHIVE_'+tag)};
export function projectPostArchiveTrust(sourceTrust,env,code){
 need(sha40(code)&&env?.GITHUB_SHA===code&&env.V39_P5_POST_APPROVED_CODE_SHA===code&&env.P6_PRIVATE_POST_STORED_REVIEW_APPROVED==='1'&&env.P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED==='1','CODE_APPROVAL');
 need(sourceTrust?.independentStudyTrustPinsApproved===true&&sha40(sourceTrust.reviewedCodeSha)&&['manifestSha256','calendarSha256','releaseSha256','rightsSha256','dayReviewerFingerprintSha256','queryReviewerFingerprintSha256'].every(k=>sha64(sourceTrust[k]))&&sourceTrust.manifestSha256===env.V39_P5_MANIFEST_SHA256&&sourceTrust.releaseSha256===env.V39_P5_RELEASE_SHA256&&sourceTrust.rightsSha256===env.V39_P5_RIGHTS_SHA256,'SOURCE_SCOPE');
 return Object.freeze({...sourceTrust,reviewedCodeSha:code});
}
// Inputs are the outputs of the existing native signed-route and settlement
// policy validators. This is a cross-contract compatibility check only.
export function assertPostLifecycleAssociation(review,scope,authority,observedAtUtc){
 const p=authority?.scope,r=review?.input?.wire?.review,route=review?.input?.route,pins=review?.reference?.trust?.pins;
 need(p&&r&&route&&pins&&p.manifestSha256===r.manifestSha256&&p.rightsSha256===r.reviewedSourceRightsSha256&&p.reviewedCodeSha===r.reviewedCodeSha&&p.conditionalPolicySha256===r.conditionalPolicySha256&&p.conditionalPolicySha256===pins.expectedConditionalPolicySha256&&Array.isArray(scope?.forbiddenSignerFingerprints)&&scope.forbiddenSignerFingerprints.includes(r.reviewerFingerprintSha256)&&r.reviewerFingerprintSha256!==p.preReviewerFingerprintSha256&&r.reviewerFingerprintSha256!==p.postReviewerFingerprintSha256,'ASSOCIATION_SCOPE');
 const now=Date.parse(observedAtUtc),effective=Date.parse(p.effectiveUtc),end=Date.parse(p.validUntilUtc),projectionEnd=Date.parse(p.projectionAccessNotAfterUtc),routeEnd=Date.parse(route.postDispatchHardLatestUtc);
 need([now,effective,end,projectionEnd,routeEnd].every(Number.isFinite)&&effective<=now&&now<routeEnd&&routeEnd<Math.min(end,projectionEnd),'ASSOCIATION_CLOCK');
 return Object.freeze({status:'POST_LIFECYCLE_POLICY_COMPATIBLE_NO_GO',providerCalls:0,databaseWrites:0,paidGo:false});
}

// A physical original can serve multiple independently qualified PRE groups.
// Keep the existing one-GET limit; this bound applies ONLY to nonpaid
// independent review/settlement. The native per-group one-use marker remains.
export const POST_SETTLEMENT_BATCH_LIMIT=8;
// Matches what one run can settle (four pages of eight). Reviewing only eight a
// run would leave a day's flights unmatched when their answers expire.
export const POST_REVIEW_BATCH_LIMIT=32;
export const POST_PRIVATE_HANDOFF_MAX_BYTES=800000;
export function completePostReviewBatch(x){
 return !!x&&x.status==="DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO"&&
 [x.selected,x.issued,x.alreadyVerified,x.notDue].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=POST_REVIEW_BATCH_LIMIT)&&
 x.unverified===0&&x.issued+x.alreadyVerified+x.notDue===x.selected&&
 Array.isArray(x.privateWires)&&x.privateWires.length===x.issued&&
 Object.getOwnPropertyDescriptor(x,"privateWires")?.enumerable===false&&
 x.providerCalls===0&&x.databaseWrites===0&&x.physicalGateOutVerified===false;
}

// Preserve independently issued peers before expiry even when other rows
// in a completed scan are unresolved. This is never full batch acceptance.
// A STOP, selection outage, malformed count or unevaluated row is a HOLD.
export function preservablePostReviewBatch(x){
 if(completePostReviewBatch(x))return true;
 return !!x&&x.status==="DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO"&&
 [x.selected,x.issued,x.alreadyVerified,x.notDue,x.unverified].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=POST_REVIEW_BATCH_LIMIT)&&
 x.unverified>0&&x.issued+x.alreadyVerified+x.notDue+x.unverified===x.selected&&
 x.unverifiedStages?.notEvaluated===0&&
 Array.isArray(x.privateWires)&&x.privateWires.length===x.issued&&
 Object.getOwnPropertyDescriptor(x,"privateWires")?.enumerable===false&&
 x.providerCalls===0&&x.databaseWrites===0&&x.physicalGateOutVerified===false;
}
