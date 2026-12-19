/** W076/F033/S024: exact independently reviewed prospective timing design.
 * Preview only. Does NOT install a policy, issue a SOURCE marker, alter a
 * signed cutoff, publish a permit, authorize a writer, or grant paid GO.
 * Existing historical/native production paths remain at their reviewed floors.
 */
import {createHash,createPublicKey,verify} from "node:crypto";
import {copyBoundedSourceBytes} from "../server/collection/receipt.mjs";
const H=/^[a-f0-9]{64}$/;
const hash=b=>createHash("sha256").update(b).digest("hex");
const iso=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const exact=(x,k)=>!!x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===k.slice().sort().join("|");
const hold=x=>{throw Error("HOLD_P6_CONDITIONAL_REVIEW_TIMING_"+x);};
const domain=Buffer.from("P6_CONDITIONAL_REVIEW_TIMING_PREVIEW_V1\n");
export function conditionalReviewTimingPreimage(bytes){return Buffer.concat([domain,bytes]);}
const keys=["schema","manifestSha256","rightsSha256","protocolSha256","activePolicyCommitmentSha256","futureCustodySha256","firstEligibleRunDayIndex","effectiveUtc","validUntilUtc","minimumReviewLeadSeconds","independentTimingReviewSha256"];
const validLeadSeconds=x=>Number.isSafeInteger(x)&&x>=0&&!Object.is(x,-0)&&Number.isSafeInteger(x*1000);
/** Call only with trusted existing active-policy pins and an independently
 * obtained readonly future-day custody observation. Shape validation here
 * does not authenticate a database observation or confer production rights.
 */
export function previewP6ConditionalReviewTimingTransition({reviewBytes,signature,reviewerPublicKey,expectedReviewerFingerprintSha256,activePins,custodyBytes,expectedCustodySha256}){
 // Parse, hash and verify the same private byte snapshots. Caller-owned
 // Buffers can have overridden methods or share mutable backing memory.
 if(!Buffer.isBuffer(reviewBytes)||reviewBytes.length<100||reviewBytes.length>16000||
    !Buffer.isBuffer(signature)||signature.length!==64||!Buffer.isBuffer(custodyBytes)||custodyBytes.length<100||custodyBytes.length>16000)hold("INPUT_PINS");
 reviewBytes=copyBoundedSourceBytes(reviewBytes,16000);
 signature=copyBoundedSourceBytes(signature,64);
 custodyBytes=copyBoundedSourceBytes(custodyBytes,16000);
 if(!Buffer.isBuffer(reviewBytes)||reviewBytes.length<100||reviewBytes.length>16000||!Buffer.isBuffer(signature)||signature.length!==64||
    !Buffer.isBuffer(custodyBytes)||custodyBytes.length<100||custodyBytes.length>16000||!H.test(expectedCustodySha256??"")||hash(custodyBytes)!==expectedCustodySha256||
    !H.test(expectedReviewerFingerprintSha256??""))hold("INPUT_PINS");
 let pub,d,c;try{pub=reviewerPublicKey?.type==="public"?reviewerPublicKey:createPublicKey(reviewerPublicKey);d=JSON.parse(reviewBytes.toString("utf8"));c=JSON.parse(custodyBytes.toString("utf8"));}catch{hold("INPUT_FORMAT");}
 if(pub.asymmetricKeyType!=="ed25519"||hash(pub.export({format:"der",type:"spki"}))!==expectedReviewerFingerprintSha256||
    !verify(null,conditionalReviewTimingPreimage(reviewBytes),pub,signature))hold("INDEPENDENT_SIGNATURE");
 const pk=["manifestSha256","rightsSha256","protocolSha256","activePolicyCommitmentSha256","legacyFirstRunDayIndex","legacyEffectiveUtc","validUntilUtc"];
 if(!exact(activePins,pk)||!pk.slice(0,4).every(k=>H.test(activePins[k]??""))||
    !Number.isSafeInteger(activePins.legacyFirstRunDayIndex)||activePins.legacyFirstRunDayIndex<1||activePins.legacyFirstRunDayIndex>31||
    !iso(activePins.legacyEffectiveUtc)||!iso(activePins.validUntilUtc)||activePins.legacyEffectiveUtc>=activePins.validUntilUtc)hold("ACTIVE_POLICY_PINS");
 if(!exact(d,keys)||d.schema!=="v39.phase6b.prospective-conditional-review-timing.v1"||!pk.slice(0,4).every(k=>d[k]===activePins[k])||
    !H.test(d.independentTimingReviewSha256??"")||d.futureCustodySha256!==expectedCustodySha256||
    !validLeadSeconds(d.minimumReviewLeadSeconds)||!Number.isSafeInteger(d.firstEligibleRunDayIndex)||d.firstEligibleRunDayIndex<=activePins.legacyFirstRunDayIndex||d.firstEligibleRunDayIndex>31||
    !iso(d.effectiveUtc)||!iso(d.validUntilUtc)||d.effectiveUtc<=activePins.legacyEffectiveUtc||d.effectiveUtc>=d.validUntilUtc||d.validUntilUtc>activePins.validUntilUtc)hold("REVIEW_SCOPE");
 if(!exact(c,["schema","manifestSha256","activePolicyCommitmentSha256","observedDbClockUtc","runDayIndex","genesisAbsent","preparedQueryCount","preparationOpensUtc","firstRequestUtc","lastServiceWindowEndUtc"])||
    c.schema!=="v39.phase6b.conditional-review-timing-future-custody.v1"||c.manifestSha256!==d.manifestSha256||c.activePolicyCommitmentSha256!==d.activePolicyCommitmentSha256||
    c.runDayIndex!==d.firstEligibleRunDayIndex||c.genesisAbsent!==true||c.preparedQueryCount!==0||
    ![c.observedDbClockUtc,c.preparationOpensUtc,c.firstRequestUtc,c.lastServiceWindowEndUtc].every(iso)||
    c.observedDbClockUtc>d.effectiveUtc||d.effectiveUtc>=c.preparationOpensUtc||c.preparationOpensUtc>=c.firstRequestUtc||c.firstRequestUtc>=c.lastServiceWindowEndUtc||c.lastServiceWindowEndUtc>=d.validUntilUtc)hold("FUTURE_UNSIGNED_CUSTODY");
 const profile=Object.freeze({manifestSha256:d.manifestSha256,rightsSha256:d.rightsSha256,protocolSha256:d.protocolSha256,activePolicyCommitmentSha256:d.activePolicyCommitmentSha256,firstEligibleRunDayIndex:d.firstEligibleRunDayIndex,effectiveUtc:d.effectiveUtc,validUntilUtc:d.validUntilUtc,minimumReviewLeadSeconds:d.minimumReviewLeadSeconds,independentTimingReviewSha256:d.independentTimingReviewSha256});
 return Object.freeze({status:"CONDITIONAL_REVIEW_TIMING_PREVIEW_NOT_ACTIVE",reviewSha256:hash(reviewBytes),futureCustodySha256:expectedCustodySha256,profile,profileSha256:hash(JSON.stringify(profile)),legacyReviewLeadSeconds:900,legacySignedPacketsUnchanged:true,executionEarlyWindowsChanged:false,productionActivation:false,providerCalls:0,databaseWrites:0,paidGo:false});
}
/** Same prospective row and same clocks for 0/90/300/600/900 comparison.
 * Geometry only: not a preservation receipt, an eligibility certification,
 * an estimate of actual improvement, a runtime default, or permission to
 * replay old rows. The operational value comes from the authenticated review.
 */
export function compareP6ConditionalReviewTiming({observedUtc,cutoffUtc,sourceExpiresAtUtc}){
 if(![observedUtc,cutoffUtc,sourceExpiresAtUtc].every(iso))hold("COMPARISON_CLOCK");
 const observed=Date.parse(observedUtc),cutoff=Date.parse(cutoffUtc),expiry=Date.parse(sourceExpiresAtUtc),delta=Math.min(cutoff,expiry)-observed;
 const sourceLive=observed<expiry,cutoffLive=observed<cutoff;
 return Object.freeze({remainingMilliseconds:delta,sourceLive,cutoffLive,reviewLeadGeometry:Object.freeze(Object.fromEntries([0,90,300,600,900].map(n=>[n,sourceLive&&cutoffLive&&delta>n*1000]))),productionActivation:false});
}
