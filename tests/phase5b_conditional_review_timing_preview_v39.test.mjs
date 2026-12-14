import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,sign,createHash} from "node:crypto";
import {conditionalReviewTimingPreimage,previewP6ConditionalReviewTimingTransition,compareP6ConditionalReviewTiming} from "../scripts/v39_phase5b_conditional_review_timing_preview_v39.mjs";
const hash=b=>createHash("sha256").update(b).digest("hex"), h=n=>String(n).repeat(64);
const {publicKey,privateKey}=generateKeyPairSync("ed25519");
const activePins={manifestSha256:h(1),rightsSha256:h(2),protocolSha256:h(3),activePolicyCommitmentSha256:h(4),legacyFirstRunDayIndex:5,legacyEffectiveUtc:"2026-12-01T00:00:00.000Z",validUntilUtc:"2027-01-15T00:00:00.000Z"};
const custody={schema:"v39.phase6b.conditional-review-timing-future-custody.v1",manifestSha256:h(1),activePolicyCommitmentSha256:h(4),observedDbClockUtc:"2026-12-14T00:00:00.000Z",runDayIndex:20,genesisAbsent:true,preparedQueryCount:0,preparationOpensUtc:"2026-12-15T00:00:00.000Z",firstRequestUtc:"2026-12-15T03:00:00.000Z",lastServiceWindowEndUtc:"2027-01-01T00:00:00.000Z"};
function fixture(patch={},custodyPatch={}){
 const custodyBytes=Buffer.from(JSON.stringify({...custody,...custodyPatch})),expectedCustodySha256=hash(custodyBytes);
 const reviewBytes=Buffer.from(JSON.stringify({schema:"v39.phase6b.prospective-conditional-review-timing.v1",manifestSha256:h(1),rightsSha256:h(2),protocolSha256:h(3),activePolicyCommitmentSha256:h(4),futureCustodySha256:expectedCustodySha256,firstEligibleRunDayIndex:20,effectiveUtc:"2026-12-14T12:00:00.000Z",validUntilUtc:"2027-01-02T00:00:00.000Z",minimumReviewLeadSeconds:300,independentTimingReviewSha256:h(5),...patch}));
 return {reviewBytes,signature:sign(null,conditionalReviewTimingPreimage(reviewBytes),privateKey),reviewerPublicKey:publicKey,expectedReviewerFingerprintSha256:hash(publicKey.export({format:"der",type:"spki"})),activePins,custodyBytes,expectedCustodySha256};
}
test("exact signed future-only review produces a deterministic inert 300s preview",()=>{
 const a=fixture(),x=previewP6ConditionalReviewTimingTransition(a);
 assert.equal(x.profile.minimumReviewLeadSeconds,300);assert.equal(x.legacyReviewLeadSeconds,900);
 assert.equal(x.legacySignedPacketsUnchanged,true);assert.equal(x.executionEarlyWindowsChanged,false);assert.equal(x.productionActivation,false);
 assert.equal(x.paidGo,false);assert.deepEqual(x,previewP6ConditionalReviewTimingTransition(a));
});
test("tampered independent review is refused",()=>{const a=fixture();assert.throws(()=>previewP6ConditionalReviewTimingTransition({...a,reviewBytes:Buffer.from(a.reviewBytes.toString().replace("300","600"))}),/INDEPENDENT_SIGNATURE/);});
test("independent reviewer must match the externally pinned key",()=>{const a=fixture();assert.throws(()=>previewP6ConditionalReviewTimingTransition({...a,expectedReviewerFingerprintSha256:h(9)}),/INDEPENDENT_SIGNATURE/);});
for(const [name,patch] of Object.entries({native:{firstEligibleRunDayIndex:5},wrongRights:{rightsSha256:h(9)},wrongProtocol:{protocolSha256:h(9)},wrongBase:{activePolicyCommitmentSha256:h(9)},zeroLead:{minimumReviewLeadSeconds:0},unreviewedExtra:{activate:true},expired:{validUntilUtc:"2027-02-01T00:00:00.000Z"}})){
 test("refuse reviewed "+name,()=>assert.throws(()=>previewP6ConditionalReviewTimingTransition(fixture(patch)),/REVIEW_SCOPE/));
}
for(const [name,patch] of Object.entries({alreadyPublished:{genesisAbsent:false},alreadyPrepared:{preparedQueryCount:1},wrongDay:{runDayIndex:21},elapsed:{observedDbClockUtc:"2026-12-14T15:00:00.000Z"},tooLate:{preparationOpensUtc:"2026-12-14T12:00:00.000Z"},shortCoverage:{lastServiceWindowEndUtc:"2027-01-02T00:00:00.000Z"}})){
 test("refuse custody "+name,()=>assert.throws(()=>previewP6ConditionalReviewTimingTransition(fixture({},patch)),/FUTURE_UNSIGNED_CUSTODY/));
}
test("custody bytes cannot be substituted",()=>{const a=fixture();assert.throws(()=>previewP6ConditionalReviewTimingTransition({...a,custodyBytes:Buffer.from(a.custodyBytes.toString().replace("20,","21,"))}),/INPUT_PINS/);});
test("comparison uses identical cutoff and source lifetime, strict boundaries",()=>{
 const a={observedUtc:"2026-12-14T00:00:00.000Z",cutoffUtc:"2026-12-14T00:05:00.000Z",sourceExpiresAtUtc:"2026-12-14T00:20:00.000Z"};
 assert.deepEqual(compareP6ConditionalReviewTiming(a).reviewLeadGeometry,{900:false,600:false,300:false});
 assert.deepEqual(compareP6ConditionalReviewTiming({...a,cutoffUtc:"2026-12-14T00:05:00.001Z"}).reviewLeadGeometry,{900:false,600:false,300:true});
 assert.deepEqual(compareP6ConditionalReviewTiming({...a,cutoffUtc:"2026-12-14T00:10:00.001Z"}).reviewLeadGeometry,{900:false,600:true,300:true});
 assert.deepEqual(compareP6ConditionalReviewTiming({...a,cutoffUtc:"2026-12-14T00:15:00.001Z"}).reviewLeadGeometry,{900:true,600:true,300:true});
 assert.deepEqual(compareP6ConditionalReviewTiming({...a,sourceExpiresAtUtc:a.observedUtc}).reviewLeadGeometry,{900:false,600:false,300:false});
 assert.throws(()=>compareP6ConditionalReviewTiming({...a,observedUtc:"bad"}),/COMPARISON_CLOCK/);
});
