/** Additive prospective standalone scope on the existing paired conditional
 * policy. No new source marker, signing key, calendar, approval or activation.
 * Callers must authenticate policy bytes and independently reviewed scope. */
import {createHash} from "node:crypto";
const H=/^[a-f0-9]{64}$/;
const iso=s=>typeof s==="string"&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const hash=o=>createHash("sha256").update(JSON.stringify(o)).digest("hex");
const exact=(o,keys)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).sort().join("|")===keys.slice().sort().join("|");
const hold=()=>{throw Error("HOLD_P6_STANDALONE_PROSPECTIVE_TRANSITION");};
export function readP6StandaloneActivation(p){
 const d=p?.conditionalLaterPermitReview,a=d?.standaloneActivation,v=p?.nativeLaterReview,s=v?.conditionalLaterDayAppendPolicy?.conditionalLaterPreScope;
 if(a===undefined)return undefined;
 const tr=v?.nativeT24PolicyTransition;
 if(!exact(a,["firstRunDayIndex","effectiveUtc","previousPairedDailyPolicySha256"])||
  !Number.isSafeInteger(a.firstRunDayIndex)||a.firstRunDayIndex<=tr?.firstConditionalRunDayIndex||a.firstRunDayIndex>31||
  !Number.isSafeInteger(tr?.firstConditionalRunDayIndex)||!iso(a.effectiveUtc)||!iso(d.validFromUtc)||!iso(d.validUntilUtc)||
  a.effectiveUtc<=d.validFromUtc||a.effectiveUtc>=d.validUntilUtc||
  !H.test(a.previousPairedDailyPolicySha256??"")||!H.test(d.standaloneNoT24ProtocolSha256??"")||
  d.standaloneNoT24ProtocolSha256===d.protocolSha256||s?.independentlyApprovedStandaloneProtocolSha256!==d.standaloneNoT24ProtocolSha256||
  s?.protocolSha256!==d.protocolSha256||s?.externalContentUseReviewSha256!==d.externalContentUseReviewSha256)hold();
 // Reconstruct only the paired predecessor, preserving every other byte.
 const prior=structuredClone(p);
 delete prior.conditionalLaterPermitReview.standaloneActivation;
 prior.conditionalLaterPermitReview.standaloneNoT24ProtocolSha256=null;
 delete prior.nativeLaterReview.conditionalLaterDayAppendPolicy.conditionalLaterPreScope.independentlyApprovedStandaloneProtocolSha256;
 if(hash(prior)!==a.previousPairedDailyPolicySha256)hold();
 return Object.freeze({...a});
}
export function p6StandaloneSourceApproved(p,q){
 const d=p?.conditionalLaterPermitReview;
 if(!H.test(d?.standaloneNoT24ProtocolSha256??"")||d.standaloneNoT24ProtocolSha256===d.protocolSha256)return false;
 const a=readP6StandaloneActivation(p);
 if(!a)return true; // Existing explicitly commissioned initial standalone policy.
 return Number.isSafeInteger(q?.runDayIndex)&&q.runDayIndex>=a.firstRunDayIndex&&q.runDayIndex<=31&&
  iso(q.plannedRequestUtc)&&q.plannedRequestUtc>=a.effectiveUtc&&q.plannedRequestUtc<d.validUntilUtc;
}
/** Construct only from the exact existing paired scope. The protected preview
 * separately authenticates the actual unsigned day and the independent decision. */
export function extendP6PairedConditionalDailyPolicy(p,standalone,activation){
 const d=p?.conditionalLaterPermitReview,s=p?.nativeLaterReview?.conditionalLaterDayAppendPolicy?.conditionalLaterPreScope;
 if(!exact(activation,["firstRunDayIndex","effectiveUtc"])||d?.standaloneNoT24ProtocolSha256!==null||
  Object.hasOwn(d,"standaloneActivation")||!exact(s,["protocolSha256","externalContentUseReviewSha256"])||
  !H.test(standalone??"")||standalone===d.protocolSha256)hold();
 const next=structuredClone(p);
 next.conditionalLaterPermitReview.standaloneNoT24ProtocolSha256=standalone;
 next.conditionalLaterPermitReview.standaloneActivation={...activation,previousPairedDailyPolicySha256:hash(p)};
 // The compiler may share the two-field scope object between T24 and later.
 // Copy the later scope before extending it, exactly as JSON wire decoding does.
 next.nativeLaterReview.conditionalLaterDayAppendPolicy.conditionalLaterPreScope={...s,independentlyApprovedStandaloneProtocolSha256:standalone};
 readP6StandaloneActivation(next);
 return next;
}
