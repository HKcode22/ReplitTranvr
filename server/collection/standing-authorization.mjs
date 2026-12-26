// AUTO-1: one-time owner STANDING AUTHORIZATION for successor cycles, and the pure policy that decides,
// from machine-checked facts only, whether a successor cycle may be admitted. Replaces the per-cycle owner
// signatures (seed witness, rights, calendar, quota shell step). It authorizes nothing by itself: the result
// is an ELIGIBILITY verdict (never a paid GO); the separate protected rollover job acts only on ADMIT.
// Pure: no database, no provider, no network, no clock except the `now` argument.
import {createHash,createPublicKey,verify} from "node:crypto";
const need=(v,c)=>{if(!v)throw Error("UV022_STANDING_AUTH_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
const isoMs=s=>{const n=Date.parse(s);return typeof s==="string"&&Number.isFinite(n)&&new Date(n).toISOString()===s?n:NaN};
export const STANDING_SCHEMA="travnr.uv022.standing-cycle-authorization.v1";
const KEYS=["schema","signedAtUtc","authorizedThroughUtc","firstCycleNumber","maxCycles","rightsReviewSha256","rightsValidUntilUtc","perCycleUnitCap","quotaFloorUnits","generatorSha256","maxGapHours","stopRulesSha256"];
export function validateStandingBody(b){
 need(b&&typeof b==="object"&&!Array.isArray(b)&&Object.keys(b).sort().join("|")===[...KEYS].sort().join("|")&&b.schema===STANDING_SCHEMA,"BODY_SHAPE");
 const signed=isoMs(b.signedAtUtc),through=isoMs(b.authorizedThroughUtc),rights=isoMs(b.rightsValidUntilUtc);
 need(Number.isFinite(signed)&&Number.isFinite(through)&&Number.isFinite(rights)&&through>signed&&through-signed<=400*86400000,"WINDOW");
 need(Number.isInteger(b.firstCycleNumber)&&b.firstCycleNumber>=3&&Number.isInteger(b.maxCycles)&&b.maxCycles>=1&&b.maxCycles<=6,"CYCLE_RANGE");
 need(sha(b.rightsReviewSha256)&&sha(b.generatorSha256)&&sha(b.stopRulesSha256),"DIGESTS");
 need(Number.isInteger(b.perCycleUnitCap)&&b.perCycleUnitCap>=1&&b.perCycleUnitCap<=50000,"UNIT_CAP");
 need(Number.isInteger(b.quotaFloorUnits)&&b.quotaFloorUnits>=1000&&b.quotaFloorUnits<=60000,"QUOTA_FLOOR");
 need(Number.isInteger(b.maxGapHours)&&b.maxGapHours>=0&&b.maxGapHours<=24*14,"GAP");
 return b;
}
export const standingPreimage=b=>Buffer.from(JSON.stringify({schema:"travnr.uv022.standing-cycle-authorization.preimage.v1",body:validateStandingBody(b)}),"utf8");
export function verifyStandingAuthorization({body,signerPublicKeyPem,signatureBase64,excludedSignerFingerprints=[]}){
 need(Array.isArray(excludedSignerFingerprints)&&excludedSignerFingerprints.every(sha),"EXCLUDED");
 const pre=standingPreimage(body),pub=createPublicKey(signerPublicKeyPem);
 need(pub.asymmetricKeyType==="ed25519","KEY_TYPE");
 const fp=hash(pub.export({format:"der",type:"spki"}));need(!excludedSignerFingerprints.includes(fp),"SIGNER_EXCLUDED");
 const sig=Buffer.from(String(signatureBase64),"base64");
 need(sig.length===64&&sig.toString("base64")===signatureBase64&&verify(null,pre,pub,sig)===true,"SIGNATURE_INVALID");
 return Object.freeze({status:"STANDING_AUTHORIZATION_VERIFIED_NO_GO",signerFingerprintSha256:fp,bodySha256:hash(pre),providerCalls:0,databaseWrites:0,paidGo:false});
}
/** Every refusal is a named reason; ADMIT only if the list is empty. Never inferred, never defaulted. */
export function evaluateSuccessorAdmission({auth,cycleNumber,now,remainingProviderUnits,plannedUnits,successorStartUtc,successorEndUtc,rightsReviewSha256,generatorSha256,predecessor}){
 const b=validateStandingBody(auth.body);
 const v=verifyStandingAuthorization(auth);
 const reasons=[],nowMs=now,start=isoMs(successorStartUtc),end=isoMs(successorEndUtc);
 need(Number.isSafeInteger(nowMs)&&Number.isFinite(start)&&Number.isFinite(end)&&end>start,"INPUT");
 if(nowMs<isoMs(b.signedAtUtc))reasons.push("BEFORE_SIGNATURE");
 if(nowMs>isoMs(b.authorizedThroughUtc))reasons.push("AUTHORIZATION_EXPIRED");
 if(!(Number.isInteger(cycleNumber)&&cycleNumber>=b.firstCycleNumber&&cycleNumber<b.firstCycleNumber+b.maxCycles))reasons.push("CYCLE_NUMBER_OUTSIDE_AUTHORIZED_RANGE");
 if(rightsReviewSha256!==b.rightsReviewSha256)reasons.push("RIGHTS_REVIEW_CHANGED");
 if(end>isoMs(b.rightsValidUntilUtc))reasons.push("CYCLE_EXCEEDS_RIGHTS_VALIDITY");
 if(generatorSha256!==b.generatorSha256)reasons.push("GENERATOR_CODE_CHANGED");
 if(!(Number.isInteger(plannedUnits)&&plannedUnits>0&&plannedUnits<=b.perCycleUnitCap))reasons.push("PLAN_EXCEEDS_UNIT_CAP");
 if(!(Number.isInteger(remainingProviderUnits)&&remainingProviderUnits>=0&&remainingProviderUnits-plannedUnits>=b.quotaFloorUnits))reasons.push("QUOTA_BELOW_FLOOR_AFTER_PLAN");
 const pEnd=isoMs(predecessor?.lastServiceEndUtc);
 if(!Number.isFinite(pEnd)||nowMs<pEnd)reasons.push("PREDECESSOR_NOT_ENDED");
 if(predecessor?.authorityEnabled!==false)reasons.push("PREDECESSOR_AUTHORITY_STILL_ENABLED");
 if(Number.isFinite(pEnd)&&(start<pEnd||start-pEnd>b.maxGapHours*3600000))reasons.push("SUCCESSOR_START_GAP_OUT_OF_BOUNDS");
 return Object.freeze({status:reasons.length?"SUCCESSOR_ADMISSION_REFUSED_NO_GO":"SUCCESSOR_ADMISSION_ELIGIBLE_NO_GO",admit:reasons.length===0,reasons:Object.freeze(reasons),signerFingerprintSha256:v.signerFingerprintSha256,standingBodySha256:v.bodySha256,providerCalls:0,databaseWrites:0,paidGo:false});
}
