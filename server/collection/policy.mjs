// UV022 clean-room offline domain policy. No provider, database, signing, or activation authority.
import {createHash} from "node:crypto";
import {copyBoundedSourceBytes} from "./receipt.mjs";
import {previewP6ConditionalReviewTimingTransition} from "../../scripts/uv022-conditional-review-timing-preview.mjs";
const horizons=Object.freeze(["T-24h","T-6h","T-90m"]);
const sha=/^[a-f0-9]{64}$/;
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===keys.slice().sort().join("|");
const verifiedProfiles=new WeakSet();
// The expected hash must come from independently authenticated prospective
// study configuration, never from the same untrusted input as the bytes.
// This verifies immutable policy binding, not a new independent approval.
export function loadTimingPolicy(bytes,expectedSha256){
 bytes=copyBoundedSourceBytes(bytes,4194304);
 if(!Buffer.isBuffer(bytes)||!sha.test(expectedSha256??"")||createHash("sha256").update(bytes).digest("hex")!==expectedSha256)throw Error("TIMING_POLICY_PIN_MISMATCH");
 const p=JSON.parse(bytes.toString("utf8"));
 if(!exact(p,["manifestSha256","effectiveMs","validUntilMs","reviewLeadSecondsByHorizon"])||!sha.test(p.manifestSha256??"")||
    !exact(p.reviewLeadSecondsByHorizon,horizons)||!horizons.every(h=>Number.isSafeInteger(p.reviewLeadSecondsByHorizon[h])&&p.reviewLeadSecondsByHorizon[h]>=0&&Number.isSafeInteger(p.reviewLeadSecondsByHorizon[h]*1000))||
    clock(p.effectiveMs)>=clock(p.validUntilMs))throw Error("INVALID_TIMING_POLICY");
 const profile=Object.freeze({...p,reviewLeadSecondsByHorizon:Object.freeze({...p.reviewLeadSecondsByHorizon}),sha256:expectedSha256});
 verifiedProfiles.add(profile);return profile;
}
export function timingLeadMs(x,p,now){
 if(!verifiedProfiles.has(p)||!horizons.includes(x.horizon)||x.timingPolicySha256!==p.sha256||x.manifestSha256!==p.manifestSha256)return null;
 const planned=clock(x.plannedRequestMs);
 if(planned<p.effectiveMs||planned>=p.validUntilMs||planned>now||now>=p.validUntilMs)return null;
 return p.reviewLeadSecondsByHorizon[x.horizon]*1000;
}
function clock(x){if(!Number.isSafeInteger(x)||x<0)throw Error("INVALID_CLOCK");return x}

export function assessPre(x,profile){
 const now=clock(x.nowMs),cutoff=clock(x.cutoffMs),available=clock(x.sourceAvailableMs),expiry=clock(x.sourceExpiryMs);
 if(!["T-24h","T-6h","T-90m"].includes(x.horizon))throw Error("INVALID_HORIZON");
 if(x.identityVerified!==true||x.rightsReviewed!==true||x.prospectiveScopeVerified!==true)return "HOLD_EVIDENCE_OR_SCOPE";
 if(available>now||available>cutoff)return "SOURCE_NOT_AS_OF";
 if(now>=expiry)return "SOURCE_EXPIRY";
 if(now>=cutoff)return "CUTOFF_ELAPSED";
 const leadMs=timingLeadMs(x,profile,now);
 if(leadMs===null)return "HOLD_TIMING_POLICY_SCOPE";
 // The earlier real boundary controls. Expiry before cutoff does not by itself veto timely preservation.
 if(Math.min(cutoff,expiry)-now<=leadMs)return "REVIEW_LEAD_MISSED";
 if(x.horizon!=="T-24h"){
  if(x.t24Evidence==="VERIFIED_WITNESS")return "PAIRED_PRE_CANDIDATE";
  if(x.t24Evidence==="VERIFIED_ABSENT"&&x.standaloneScopeReviewed===true)return "STANDALONE_PRE_CANDIDATE";
  return x.t24Evidence==="VERIFIED_ABSENT"?"STANDALONE_SCOPE_MISSING":"T24_EVIDENCE_UNRESOLVED";
 }
 return "T24_PRE_CANDIDATE";
}

export function classifySource(x){
 if(x.reserved!==true)return x.originalBound===true?"CONTRADICTORY_ORIGINAL_EVIDENCE":"NOT_RESERVED";
 if(x.persistenceUncertain===true)return "PERSISTENCE_UNCERTAIN_NO_REPLAY";
 if(x.originalBound===true)return x.httpStatus===200&&x.originalVerified===true?"ORIGINAL_BOUND":"CONTRADICTORY_ORIGINAL_EVIDENCE";
 if(x.httpStatus===204)return "PROVIDER_NO_CONTENT";
 if(x.httpStatus===429)return "PROVIDER_RATE_LIMIT";
 if(x.httpStatus===401||x.httpStatus===403)return "PROVIDER_AUTH_REJECTION";
 if(Number.isInteger(x.httpStatus)&&x.httpStatus>=500&&x.httpStatus<=599)return "PROVIDER_SERVER_ERROR";
 if(x.httpStatus===200)return "ORIGINAL_NOT_BOUND";
 return "UNRESOLVED_ACQUISITION_NO_REPLAY";
}

export function reservationScreen(x){
 const now=clock(x.nowMs),start=clock(x.windowStartMs),end=clock(x.windowEndMs);
 if(start>=end)throw Error("INVALID_WINDOW");
 if(x.stop!==false||x.rightsReviewed!==true||x.scopeVerified!==true)return "HOLD_SCOPE_OR_STOP";
 if(!Number.isSafeInteger(x.hardOverdueCount)||x.hardOverdueCount<0)throw Error("INVALID_RETENTION_COUNT");
 if(x.hardOverdueCount>0)return "HOLD_OVERDUE_RETENTION";
 if(x.reservationState!=="NEVER_RESERVED")return "HOLD_NO_REPLAY";
 if(now<start||now>=end)return "OUTSIDE_ORIGINAL_WINDOW";
 if(!Number.isSafeInteger(x.units)||x.units<=0||!Number.isSafeInteger(x.remainingUnits)||!Number.isSafeInteger(x.protectedFloor)||x.protectedFloor<0||x.remainingUnits-x.units<x.protectedFloor)return "HOLD_BUDGET";
 return "CANDIDATE_ONLY_ATOMIC_RESERVATION_REQUIRED";
}

export async function independentTicks(lanes){
 // No lane receives another lane's result as admission. No shared automatic retry.
 const names=Object.keys(lanes);
 const results=await Promise.allSettled(names.map(name=>Promise.resolve().then(()=>lanes[name]())));
 return Object.fromEntries(names.map((name,i)=>[name,results[i].status==="fulfilled"?results[i]:{status:"rejected",reason:"LANE_FAILED_NO_AUTOMATIC_RETRY"}]));
}

// S024: the EXISTING V0123/V0124 installed profile identity, supplied by
// the protected independently reviewed configuration. These are metadata
// pins, not a signature or a new policy format. The PRE writer must check
// the actual immutable catalog match before any prospective claim.
// Review lead and execution window are deliberately different quantities.
const executionProfiles=new WeakSet();
export function bindProspectiveExecutionProfile(p,scope){
 if(p===undefined)return null;
 const fields=["manifestSha256","protocolSha256","policySha256","reviewSha256","reviewerFingerprintSha256"];
 const invalid=()=>{throw Error("PROSPECTIVE_EXECUTION_PROFILE_SCOPE")};
 try{
  if(!p||typeof p!=="object"||Array.isArray(p)||![Object.prototype,null].includes(Object.getPrototypeOf(p)))return invalid();
  const ds=Object.getOwnPropertyDescriptors(p),keys=Reflect.ownKeys(ds);
  if(keys.length!==fields.length||keys.some(k=>typeof k!=="string"||!fields.includes(k)||
    !ds[k].enumerable||!Object.hasOwn(ds[k],"value")))return invalid();
  const snapshot=Object.fromEntries(fields.map(k=>[k,ds[k].value]));
  const manifest=Object.getOwnPropertyDescriptor(scope??{},"manifestSha256");
  if(!fields.every(k=>typeof snapshot[k]==="string"&&sha.test(snapshot[k])&&!/^([a-f0-9])\1{63}$/.test(snapshot[k]))||
    !manifest||!Object.hasOwn(manifest,"value")||snapshot.manifestSha256!==manifest.value)return invalid();
  Object.freeze(snapshot);executionProfiles.add(snapshot);return snapshot;
 }catch{return invalid()}
}
export function preExecutionWindowMs(horizon,profile){
 if(!horizons.includes(horizon))throw Error("INVALID_HORIZON");
 if(profile!==null&&profile!==undefined&&!executionProfiles.has(profile))throw Error("PROSPECTIVE_EXECUTION_PROFILE_SCOPE");
 return profile===null||profile===undefined?180000:horizon==="T-90m"?300000:900000;
}
export const prospectiveExecutionProfileArgs=p=>{
 if(!executionProfiles.has(p))throw Error("PROSPECTIVE_EXECUTION_PROFILE_SCOPE");
 return [p.manifestSha256,p.protocolSha256,p.policySha256,p.reviewSha256,p.reviewerFingerprintSha256];
};

// Reuse the exact independent future-only review; an operational timing
// JSON digest alone cannot lower the historical conditional floor.
const conditionalTransitions=new WeakSet();
export function bindConditionalReviewTiming(input,expected){
 if(input===undefined)return null;
 const p=previewP6ConditionalReviewTimingTransition(input);
 // Compare the verified signed profile itself. Re-reading caller-owned
 // activePins after verification could substitute a different scope.
 if(!expected||!["manifestSha256","rightsSha256","protocolSha256","activePolicyCommitmentSha256"].every(k=>typeof expected[k]==="string"&&sha.test(expected[k])&&p.profile[k]===expected[k]))throw Error("CONDITIONAL_REVIEW_TIMING_ACTIVE_SCOPE");
 const custodyBytes=copyBoundedSourceBytes(input.custodyBytes,16000);
 if(!custodyBytes||createHash("sha256").update(custodyBytes).digest("hex")!==p.futureCustodySha256)throw Error("CONDITIONAL_REVIEW_TIMING_CUSTODY_DRIFT");
 const c=JSON.parse(custodyBytes.toString("utf8"));
 const profile=Object.freeze({...p.profile,firstRequestMs:Date.parse(c.firstRequestUtc),effectiveMs:Date.parse(p.profile.effectiveUtc),validUntilMs:Date.parse(p.profile.validUntilUtc)});
 conditionalTransitions.add(profile);return profile;
}
export function conditionalReviewFloorMs(profile,{manifestSha256,rightsSha256,protocolSha256,runDayIndex,reviewedAtMs,plannedRequestMs}){
 if(!conditionalTransitions.has(profile)||profile.manifestSha256!==manifestSha256||profile.rightsSha256!==rightsSha256||profile.protocolSha256!==protocolSha256||!Number.isSafeInteger(runDayIndex)||runDayIndex<profile.firstEligibleRunDayIndex||runDayIndex>31||!Number.isSafeInteger(reviewedAtMs)||reviewedAtMs<profile.firstRequestMs||reviewedAtMs>=profile.validUntilMs)return 900000;
 const seconds=profile.minimumReviewLeadSeconds;
 if(!Number.isSafeInteger(seconds)||seconds<0||Object.is(seconds,-0)||!Number.isSafeInteger(seconds*1000))return 900000;
 // The registry has the authenticated review clock; the proof issuer
 // additionally checks the actual committed SOURCE plan.
 if(plannedRequestMs!==undefined&&(!Number.isSafeInteger(plannedRequestMs)||plannedRequestMs<profile.firstRequestMs||plannedRequestMs<profile.effectiveMs||plannedRequestMs>reviewedAtMs))return 900000;
 return seconds*1000;
}
