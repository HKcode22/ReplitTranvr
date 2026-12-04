/** Separate future-only signed receipt path for standalone T6 observation.
 * It reuses the frozen conditional schedule comparator, but carries an
 * independently signed missing-T24 review and never accepts a T24 witness.
 * This module validates receipts only; it does not read source rows, write a
 * database, authorize provider calls, or approve durable settlement.
 */
import {createHash,createPublicKey,sign,verify,type KeyObject} from "node:crypto";
import {measureP5ConditionalScheduleObservationPair,type P5ConditionalSchedulePairPolicy,type P5ConditionalScheduleObservation,type P5ConditionalScheduleWire} from "./phase5ConditionalSignedSchedulePair_v39";

const H=/^[a-f0-9]{64}$/;
const C=/^[a-f0-9]{40}$/;
const hold=(x:string):never=>{throw Error("HOLD_P6_STANDALONE_T6_RECEIPT_"+x)};
const exact=(x:unknown,keys:readonly string[])=>!!x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===keys.slice().sort().join("|");
const matches=(p:RegExp,x:unknown):x is string=>typeof x==="string"&&p.exec(x)?.[0]===x;
const sha=(x:Buffer|string)=>createHash("sha256").update(x).digest("hex");
function clock(x:unknown){if(typeof x!=="string"||!Number.isFinite(Date.parse(x))||new Date(x).toISOString()!==x)hold("CLOCK");return Date.parse(x as string);}
function freezeJson<T>(x:T):T{if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x as Record<string,unknown>))freezeJson(v);Object.freeze(x);}return x;}
const preDomain="HKcode22/ReplitTranvr:STANDALONE_T6_CONDITIONAL_PRE_REVIEW:v1\n";
const postDomain="HKcode22/ReplitTranvr:STANDALONE_T6_CONDITIONAL_POST_REVIEW:v1\n";
const sourceFreezeDomain="HKcode22/ReplitTranvr:STANDALONE_T6_SOURCE_FREEZE_REVIEW:v1\n";
const missingT24Domain="HKcode22/ReplitTranvr:STANDALONE_T6_MISSING_T24_REVIEW:v1\n";

export type P6StandaloneT6SchedulePolicy={
 schema:"v39.phase6.standalone-t6-conditional-schedule-policy.v1";
 reviewedCodeSha:string;
 pairPolicy:P5ConditionalSchedulePairPolicy;
 /** Existing separately approved daily later-without-T24 protocol, not the SOURCE identity protocol. */
 standaloneNoT24ProtocolSha256:string;
 contractSha256:string;
 profileSha256:string;
 sourceFreezeReviewPolicySha256:string;
 missingT24ReviewPolicySha256:string;
 independentReviewerSpkiSha256:string;
 researchExpiryUtc:string;
 firstRunDayIndex:number;
 lastRunDayIndex:number;
 independentSourceFreezeReviewRequired:true;
 independentT24MissingnessReviewRequired:true;
 physicalGateOutApproved:false;
 sourceMappingPersisted:false;
};
export type P6StandaloneT6ScheduleReceiptTrust={policyBytes:Buffer;expectedPolicySha256:string;prePublicKeyPem:string;postPublicKeyPem:string;independentReviewerPublicKeyPem:string};
export type P6StandaloneT6PreReceipt={
 schema:"v39.phase6.standalone-t6-conditional-pre-review.v1";
 policySha256:string;
 t6OriginalPacketSha256:string;
 stage14TaskPacketSha256:string;
 sourceFreezeReviewPolicySha256:string;
 sourceFreezeReviewSha256:string;
 missingT24ReviewPolicySha256:string;
 missingT24ReviewSha256:string;
 missingT24ReviewAsOfUtc:string;
 observation:P5ConditionalScheduleObservation;
};
export type P6StandaloneT6PostReceipt={
 schema:"v39.phase6.standalone-t6-conditional-post-review.v1";
 policySha256:string;
 preReviewSha256:string;
 t6OriginalPacketSha256:string;
 stage14TaskPacketSha256:string;
 sourceFreezeReviewPolicySha256:string;
 sourceFreezeReviewSha256:string;
 missingT24ReviewPolicySha256:string;
 missingT24ReviewSha256:string;
 committedPostScopeSha256:string;
 preAnchorSha256:string;
 fragmentsSha256:string;
 observation:P5ConditionalScheduleObservation;
};
export type P6StandaloneT6PreCommit={receiptSha256:string;issuedAtUtc:string};
export type P6StandaloneT6IndependentReviewKind="SOURCE_FREEZE"|"T24_MISSINGNESS";
export type P6StandaloneT6IndependentReview={schema:"v39.phase6.standalone-t6-independent-review.v1";policySha256:string;kind:P6StandaloneT6IndependentReviewKind;
 reviewPolicySha256:string;artifactSha256:string;t6OriginalPacketSha256:string;stage14TaskPacketSha256:string;manifestSha256:string;runDayIndex:number;sourceQueryIdSha256:string;reviewedAtUtc:string};
export type P6StandaloneT6IndependentReviewWire={bodyBase64:string;signatureBase64:string};
export type P6StandaloneT6IndependentReviews={sourceFreezeWire:P6StandaloneT6IndependentReviewWire;missingT24Wire:P6StandaloneT6IndependentReviewWire};
export type P6StandaloneT6PairWire={preWire:P5ConditionalScheduleWire;postWire:P5ConditionalScheduleWire;commit:P6StandaloneT6PreCommit;committedPostScopeSha256:string;independentReviews:P6StandaloneT6IndependentReviews};

const policyKeys=["schema","reviewedCodeSha","pairPolicy","standaloneNoT24ProtocolSha256","contractSha256","profileSha256","sourceFreezeReviewPolicySha256","missingT24ReviewPolicySha256","independentReviewerSpkiSha256","researchExpiryUtc","firstRunDayIndex","lastRunDayIndex","independentSourceFreezeReviewRequired","independentT24MissingnessReviewRequired","physicalGateOutApproved","sourceMappingPersisted"] as const;
const pairKeys=["schema","manifestSha256","protocolSha256","rightsSha256","effectiveUtc","expiresUtc","preSignerSpkiSha256","postSignerSpkiSha256","endpoint","approvedSeparateTier"] as const;
const preKeys=["schema","policySha256","t6OriginalPacketSha256","stage14TaskPacketSha256","sourceFreezeReviewPolicySha256","sourceFreezeReviewSha256","missingT24ReviewPolicySha256","missingT24ReviewSha256","missingT24ReviewAsOfUtc","observation"] as const;
const postKeys=["schema","policySha256","preReviewSha256","t6OriginalPacketSha256","stage14TaskPacketSha256","sourceFreezeReviewPolicySha256","sourceFreezeReviewSha256","missingT24ReviewPolicySha256","missingT24ReviewSha256","committedPostScopeSha256","preAnchorSha256","fragmentsSha256","observation"] as const;
const independentReviewKeys=["schema","policySha256","kind","reviewPolicySha256","artifactSha256","t6OriginalPacketSha256","stage14TaskPacketSha256","manifestSha256","runDayIndex","sourceQueryIdSha256","reviewedAtUtc"] as const;
const observationKeys=["schema","lane","manifestSha256","protocolSha256","rightsSha256","runDayIndex","serviceKey","operatorFlightNumber","originIcao","destinationIcao","sourceQueryId","sourceResponseSha256","sourceBodySha256","sourceAvailableUtc","sourceExpiresUtc","sourcePlannedUtc","reviewedAtUtc","scheduledDepartureUtc","firstScheduledDepartureUtc","horizon","preIssueReceiptSha256","preIssuedUtc","postReservationSha256","positiveOperatorUnique","nativeOperatingLegCertified"] as const;
const verifiedPairs=new WeakSet<object>();
const verifiedPreBundles=new WeakSet<object>();

function fingerprint(k:KeyObject){return sha(k.export({format:"der",type:"spki"}) as Buffer);}
function parseObservation(value:unknown,lane:"PRE"|"POST"):P5ConditionalScheduleObservation{
 const x=value as P5ConditionalScheduleObservation;
 if(!exact(x,observationKeys)||x.schema!=="v39.phase5.conditional-schedule-receipt.v1"||x.lane!==lane||x.horizon!=="T-6h"||
  !matches(H,x.manifestSha256)||!matches(H,x.protocolSha256)||!matches(H,x.rightsSha256)||!matches(H,x.sourceResponseSha256)||!matches(H,x.sourceBodySha256)||
  !Number.isSafeInteger(x.runDayIndex)||x.runDayIndex<1||x.runDayIndex>31||typeof x.serviceKey!=="string"||!/^leg:g5a:[a-f0-9]{64}$/.test(x.serviceKey)||
  typeof x.sourceQueryId!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x.sourceQueryId)||
  typeof x.operatorFlightNumber!=="string"||!/^[A-Z0-9]{2}[0-9]{1,4}$/.test(x.operatorFlightNumber)||
  typeof x.originIcao!=="string"||!/^[A-Z]{4}$/.test(x.originIcao)||typeof x.destinationIcao!=="string"||!/^[A-Z]{4}$/.test(x.destinationIcao)||x.originIcao===x.destinationIcao||
  x.positiveOperatorUnique!==true||x.nativeOperatingLegCertified!==false||Object.prototype.hasOwnProperty.call(x,"t24WitnessReceiptSha256"))hold("OBSERVATION_SHAPE");
 for(const k of ["sourceAvailableUtc","sourceExpiresUtc","sourcePlannedUtc","reviewedAtUtc","scheduledDepartureUtc","firstScheduledDepartureUtc"] as const)clock(x[k]);
 return x;
}
function parseWire(w:P5ConditionalScheduleWire,k:KeyObject,domain:string){
 if(!exact(w,["bodyBase64","signatureBase64"])||typeof w.bodyBase64!=="string"||typeof w.signatureBase64!=="string"||w.bodyBase64.length>32768||w.signatureBase64.length>512)hold("WIRE");
 const body=Buffer.from(w.bodyBase64,"base64"),signature=Buffer.from(w.signatureBase64,"base64");
 if(body.length<100||body.toString("base64")!==w.bodyBase64||signature.length!==64||signature.toString("base64")!==w.signatureBase64||!verify(null,Buffer.concat([Buffer.from(domain),body]),k,signature))hold("SIGNATURE");
 try{return JSON.parse(body.toString("utf8")) as unknown;}catch{return hold("WIRE_JSON");}
}
function key(pem:string,expected:string){const k=createPublicKey(pem);if(k.asymmetricKeyType!=="ed25519"||fingerprint(k)!==expected)hold("SIGNER_PIN");return k;}
function assertSigner(k:KeyObject,expected:string){if(k?.type!=="private"||k.asymmetricKeyType!=="ed25519"||fingerprint(createPublicKey(k))!==expected)hold("SIGNER_PIN");}
function signed(value:P6StandaloneT6PreReceipt|P6StandaloneT6PostReceipt|P6StandaloneT6IndependentReview,k:KeyObject,expected:string,domain:string){
 assertSigner(k,expected);const body=Buffer.from(JSON.stringify(value));
 return Object.freeze({bodyBase64:body.toString("base64"),signatureBase64:sign(null,Buffer.concat([Buffer.from(domain),body]),k).toString("base64")});
}
export function standaloneT6ReceiptSha256(w:P5ConditionalScheduleWire){
 if(!exact(w,["bodyBase64","signatureBase64"])||typeof w.bodyBase64!=="string"||typeof w.signatureBase64!=="string")hold("WIRE");
 const body=Buffer.from(w.bodyBase64,"base64"),signature=Buffer.from(w.signatureBase64,"base64");
 if(body.toString("base64")!==w.bodyBase64||signature.toString("base64")!==w.signatureBase64||signature.length!==64)hold("WIRE");
 return sha(Buffer.concat([body,Buffer.from("\n"),signature]));
}
export function readP6StandaloneT6SchedulePolicy(bytes:Buffer,expectedSha256:string):P6StandaloneT6SchedulePolicy{
 if(!Buffer.isBuffer(bytes)||bytes.length<100||bytes.length>16000||!matches(H,expectedSha256)||sha(bytes)!==expectedSha256)hold("PINNED_POLICY");
 let p:P6StandaloneT6SchedulePolicy;try{p=JSON.parse(bytes.toString("utf8"));}catch{return hold("POLICY_JSON");}
 const q=p.pairPolicy;
 if(!exact(p,policyKeys)||p.schema!=="v39.phase6.standalone-t6-conditional-schedule-policy.v1"||!matches(C,p.reviewedCodeSha)||
  ![p.contractSha256,p.profileSha256,p.sourceFreezeReviewPolicySha256,p.missingT24ReviewPolicySha256,p.independentReviewerSpkiSha256,p.standaloneNoT24ProtocolSha256].every(x=>matches(H,x))||
  p.standaloneNoT24ProtocolSha256===q?.protocolSha256||
  !exact(q,pairKeys)||q.schema!=="v39.phase5.conditional-schedule-pair-policy.v1"||q.endpoint!=="PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN"||q.approvedSeparateTier!==true||
  ![q.manifestSha256,q.protocolSha256,q.rightsSha256,q.preSignerSpkiSha256,q.postSignerSpkiSha256].every(x=>matches(H,x))||
  new Set([q.preSignerSpkiSha256,q.postSignerSpkiSha256,p.independentReviewerSpkiSha256]).size!==3||
  clock(q.effectiveUtc)>=clock(q.expiresUtc)||clock(q.expiresUtc)>clock(p.researchExpiryUtc)||
  !Number.isSafeInteger(p.firstRunDayIndex)||!Number.isSafeInteger(p.lastRunDayIndex)||p.firstRunDayIndex<1||p.lastRunDayIndex>31||p.firstRunDayIndex>p.lastRunDayIndex||
  p.independentSourceFreezeReviewRequired!==true||p.independentT24MissingnessReviewRequired!==true||p.physicalGateOutApproved!==false||p.sourceMappingPersisted!==false)hold("EXACT_STANDALONE_POLICY");
 return Object.freeze(p);
}
function policyObservation(p:P6StandaloneT6SchedulePolicy,o:P5ConditionalScheduleObservation,now:string){
 const q=p.pairPolicy,planned=clock(o.sourcePlannedUtc),n=clock(now);
 if(o.manifestSha256!==q.manifestSha256||o.protocolSha256!==q.protocolSha256||o.rightsSha256!==q.rightsSha256||o.runDayIndex<p.firstRunDayIndex||o.runDayIndex>p.lastRunDayIndex||
  planned<clock(q.effectiveUtc)||n>=clock(q.expiresUtc)||n>=clock(o.sourceExpiresUtc)||n<clock(o.reviewedAtUtc))hold("POLICY_OR_LIVE_SCOPE");
}
function preShape(x:unknown,p:P6StandaloneT6SchedulePolicy,policySha256:string){
 const r=x as P6StandaloneT6PreReceipt,o=parseObservation(r?.observation,"PRE"),q=p.pairPolicy;
 if(!exact(r,preKeys)||r.schema!=="v39.phase6.standalone-t6-conditional-pre-review.v1"||r.policySha256!==policySha256||
  ![r.t6OriginalPacketSha256,r.stage14TaskPacketSha256,r.sourceFreezeReviewPolicySha256,r.sourceFreezeReviewSha256,r.missingT24ReviewPolicySha256,r.missingT24ReviewSha256].every(v=>matches(H,v))||
  r.sourceFreezeReviewPolicySha256!==p.sourceFreezeReviewPolicySha256||r.missingT24ReviewPolicySha256!==p.missingT24ReviewPolicySha256||
  o.manifestSha256!==q.manifestSha256||o.protocolSha256!==q.protocolSha256||o.rightsSha256!==q.rightsSha256||o.preIssueReceiptSha256!==null||o.preIssuedUtc!==null||o.postReservationSha256!==null||
  clock(r.missingT24ReviewAsOfUtc)<clock(o.firstScheduledDepartureUtc)-86400000||clock(r.missingT24ReviewAsOfUtc)>=clock(o.firstScheduledDepartureUtc)-21600000||clock(r.missingT24ReviewAsOfUtc)>clock(o.reviewedAtUtc)||
  clock(o.scheduledDepartureUtc)!==clock(o.firstScheduledDepartureUtc)||clock(o.sourcePlannedUtc)>clock(o.sourceAvailableUtc)||clock(o.sourceAvailableUtc)>clock(o.reviewedAtUtc)||
  clock(o.reviewedAtUtc)>=clock(o.firstScheduledDepartureUtc)-21600000||clock(o.sourceExpiresUtc)<=clock(o.firstScheduledDepartureUtc)-21600000||
  clock(o.sourceExpiresUtc)>clock(o.sourceAvailableUtc)+23*3600000)hold("PRE_REVIEW_SCOPE");
 return r;
}
function postShape(x:unknown,p:P6StandaloneT6SchedulePolicy,policySha256:string){
 const r=x as P6StandaloneT6PostReceipt,o=parseObservation(r?.observation,"POST"),q=p.pairPolicy;
 if(!exact(r,postKeys)||r.schema!=="v39.phase6.standalone-t6-conditional-post-review.v1"||r.policySha256!==policySha256||
  ![r.preReviewSha256,r.t6OriginalPacketSha256,r.stage14TaskPacketSha256,r.sourceFreezeReviewPolicySha256,r.sourceFreezeReviewSha256,r.missingT24ReviewPolicySha256,r.missingT24ReviewSha256,r.committedPostScopeSha256,r.preAnchorSha256,r.fragmentsSha256].every(v=>matches(H,v))||
  r.sourceFreezeReviewPolicySha256!==p.sourceFreezeReviewPolicySha256||r.missingT24ReviewPolicySha256!==p.missingT24ReviewPolicySha256||
  o.manifestSha256!==q.manifestSha256||o.protocolSha256!==q.protocolSha256||o.rightsSha256!==q.rightsSha256||o.preIssueReceiptSha256===null||o.preIssuedUtc===null||o.postReservationSha256===null||
  !matches(H,o.preIssueReceiptSha256)||!matches(H,o.postReservationSha256))hold("POST_REVIEW_SCOPE");
 return r;
}
function independentReviewShape(x:unknown,kind:P6StandaloneT6IndependentReviewKind,p:P6StandaloneT6SchedulePolicy,policySha256:string){
 const r=x as P6StandaloneT6IndependentReview;
 if(!exact(r,independentReviewKeys)||r.schema!=="v39.phase6.standalone-t6-independent-review.v1"||r.policySha256!==policySha256||r.kind!==kind||
  !matches(H,r.reviewPolicySha256)||!matches(H,r.artifactSha256)||!matches(H,r.t6OriginalPacketSha256)||!matches(H,r.stage14TaskPacketSha256)||!matches(H,r.manifestSha256)||
  !matches(H,r.sourceQueryIdSha256)||!Number.isSafeInteger(r.runDayIndex)||r.runDayIndex<p.firstRunDayIndex||r.runDayIndex>p.lastRunDayIndex)hold("INDEPENDENT_REVIEW_SHAPE");
 clock(r.reviewedAtUtc);return r;
}
function independentReviewAgainstPre(r:P6StandaloneT6IndependentReview,kind:P6StandaloneT6IndependentReviewKind,pre:P6StandaloneT6PreReceipt){
 const o=pre.observation,expectedPolicy=kind==="SOURCE_FREEZE"?pre.sourceFreezeReviewPolicySha256:pre.missingT24ReviewPolicySha256;
 const expectedArtifact=kind==="SOURCE_FREEZE"?pre.sourceFreezeReviewSha256:pre.missingT24ReviewSha256;
 if(r.reviewPolicySha256!==expectedPolicy||r.artifactSha256!==expectedArtifact||r.t6OriginalPacketSha256!==pre.t6OriginalPacketSha256||r.stage14TaskPacketSha256!==pre.stage14TaskPacketSha256||
  r.manifestSha256!==o.manifestSha256||r.runDayIndex!==o.runDayIndex||r.sourceQueryIdSha256!==sha(o.sourceQueryId))hold("INDEPENDENT_REVIEW_BINDING");
 if(kind==="SOURCE_FREEZE"){
  if(clock(r.reviewedAtUtc)<clock(o.sourceAvailableUtc)||clock(r.reviewedAtUtc)>clock(o.reviewedAtUtc))hold("SOURCE_FREEZE_REVIEW_CLOCK");
 }else if(clock(r.reviewedAtUtc)!==clock(pre.missingT24ReviewAsOfUtc)||clock(r.reviewedAtUtc)>clock(o.reviewedAtUtc))hold("MISSING_T24_REVIEW_CLOCK");
 return r;
}
function parseIndependentReview(w:P6StandaloneT6IndependentReviewWire,k:KeyObject,domain:string){
 const r=parseWire(w,k,domain),body=Buffer.from(w.bodyBase64,"base64").toString("utf8");
 if(JSON.stringify(r)!==body)hold("INDEPENDENT_REVIEW_CANONICAL_JSON");
 return r;
}
function signIndependentReview(trust:P6StandaloneT6ScheduleReceiptTrust,receipt:P6StandaloneT6IndependentReview,signer:KeyObject,now:string,
 kind:P6StandaloneT6IndependentReviewKind){
 const p=readP6StandaloneT6SchedulePolicy(trust.policyBytes,trust.expectedPolicySha256),r=independentReviewShape(receipt,kind,p,trust.expectedPolicySha256);
 if(r.reviewedAtUtc!==now)hold("INDEPENDENT_REVIEW_AUTHORITY_OR_CLOCK");
 const expected=p.independentReviewerSpkiSha256;
 const domain=kind==="SOURCE_FREEZE"?sourceFreezeDomain:missingT24Domain;
 return signed(r,signer,expected,domain);
}
export function signP6StandaloneT6SourceFreezeReview(trust:P6StandaloneT6ScheduleReceiptTrust,receipt:P6StandaloneT6IndependentReview,signer:KeyObject,now:string){
 return signIndependentReview(trust,receipt,signer,now,"SOURCE_FREEZE");
}
export function signP6StandaloneT6MissingT24Review(trust:P6StandaloneT6ScheduleReceiptTrust,receipt:P6StandaloneT6IndependentReview,signer:KeyObject,now:string){
 return signIndependentReview(trust,receipt,signer,now,"T24_MISSINGNESS");
}
export type P6StandaloneT6PreReviewWire={preWire:P5ConditionalScheduleWire;independentReviews:P6StandaloneT6IndependentReviews};
export type P6StandaloneT6PreReviewResult={status:"STANDALONE_T6_PRE_AND_INDEPENDENT_REVIEWS_VERIFIED_NOT_STORED";receiptSha256:string;policySha256:string;providerCalls:0;databaseWrites:0;
 readonly privatePreWire:P5ConditionalScheduleWire;readonly privatePreReceipt:P6StandaloneT6PreReceipt;
 readonly privateIndependentReviews:{sourceFreeze:P6StandaloneT6IndependentReview;missingT24:P6StandaloneT6IndependentReview;sourceFreezeWire:P6StandaloneT6IndependentReviewWire;missingT24Wire:P6StandaloneT6IndependentReviewWire}};
/** Validate the standalone T6 PRE and both independently signed review records
 * before a later POST exists. This is an in-memory verification only. */
export function verifyP6StandaloneT6PreAndIndependentReviews(trust:P6StandaloneT6ScheduleReceiptTrust,wire:P6StandaloneT6PreReviewWire,now:string){
 const p=readP6StandaloneT6SchedulePolicy(trust.policyBytes,trust.expectedPolicySha256),q=p.pairPolicy;
 const preKey=key(trust.prePublicKeyPem,q.preSignerSpkiSha256),reviewerKey=key(trust.independentReviewerPublicKeyPem,p.independentReviewerSpkiSha256);
 if(!exact(wire,["preWire","independentReviews"])||!exact(wire.independentReviews,["sourceFreezeWire","missingT24Wire"]))hold("PRE_REVIEW_PAIR_SHAPE");
 const pre=preShape(parseWire(wire.preWire,preKey,preDomain),p,trust.expectedPolicySha256);
 const sourceFreeze=independentReviewAgainstPre(independentReviewShape(parseIndependentReview(wire.independentReviews.sourceFreezeWire,reviewerKey,sourceFreezeDomain),"SOURCE_FREEZE",p,trust.expectedPolicySha256),"SOURCE_FREEZE",pre);
 const missingT24=independentReviewAgainstPre(independentReviewShape(parseIndependentReview(wire.independentReviews.missingT24Wire,reviewerKey,missingT24Domain),"T24_MISSINGNESS",p,trust.expectedPolicySha256),"T24_MISSINGNESS",pre);
 policyObservation(p,pre.observation,now);
 const result=Object.freeze(Object.defineProperties({status:"STANDALONE_T6_PRE_AND_INDEPENDENT_REVIEWS_VERIFIED_NOT_STORED" as const,
  receiptSha256:standaloneT6ReceiptSha256(wire.preWire),policySha256:trust.expectedPolicySha256,providerCalls:0 as const,databaseWrites:0 as const},
  {privatePreWire:{value:Object.freeze({...wire.preWire})},privatePreReceipt:{value:freezeJson(pre)},
   privateIndependentReviews:{value:freezeJson({sourceFreeze,missingT24,sourceFreezeWire:Object.freeze({...wire.independentReviews.sourceFreezeWire}),missingT24Wire:Object.freeze({...wire.independentReviews.missingT24Wire})})}})) as unknown as P6StandaloneT6PreReviewResult;
 verifiedPreBundles.add(result);return result;
}
export function requireP6StandaloneT6PreReviewResult(result:object){if(!verifiedPreBundles.has(result))hold("VERIFIED_PRE_REVIEW_RESULT_REQUIRED");}
/** Transfer only the signed standalone PRE and its two independent review
 * wires across the existing protected local role boundary. Private parsed
 * receipts stay non-enumerable; the receiver must verify these wires again
 * under its own pinned trust before using them. */
export function privateP6StandaloneT6PreReviewEnvelope(result:P6StandaloneT6PreReviewResult):P6StandaloneT6PreReviewWire{
 requireP6StandaloneT6PreReviewResult(result);
 return Object.freeze({preWire:Object.freeze({...result.privatePreWire}),independentReviews:Object.freeze({
  sourceFreezeWire:Object.freeze({...result.privateIndependentReviews.sourceFreezeWire}),
  missingT24Wire:Object.freeze({...result.privateIndependentReviews.missingT24Wire})
 })});
}
/** Issue then independently re-verify a PRE receipt and the two review wires.
 * The returned receipt remains private for a later approved storage adapter. */
export function issueP6StandaloneT6PreReceipt(trust:P6StandaloneT6ScheduleReceiptTrust,receipt:P6StandaloneT6PreReceipt,
 independentReviews:P6StandaloneT6IndependentReviews,signer:KeyObject,now:string){
 const preWire=signP6StandaloneT6PreReceipt(trust,receipt,signer,now);
 const verified=verifyP6StandaloneT6PreAndIndependentReviews(trust,{preWire,independentReviews},now);
 requireP6StandaloneT6PreReviewResult(verified);
 return verified;
}
export type P6StandaloneT6ReceiptResult={status:string;endpoint:string;conditionalTierOnly:true;physicalGateOutCertified:false;trainingPublicationAuthorized:false;providerCalls:0;databaseWrites:0;missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED";readonly privatePrimaryBinaryOutcome:0|1;readonly privatePreReceipt:P6StandaloneT6PreReceipt;readonly privatePostReceipt:P6StandaloneT6PostReceipt;readonly privatePreWire:P5ConditionalScheduleWire;readonly privatePostWire:P5ConditionalScheduleWire;readonly privateCommit:P6StandaloneT6PreCommit;readonly privatePreReview:P6StandaloneT6PreReviewResult;readonly privateIndependentReviews:{sourceFreeze:P6StandaloneT6IndependentReview;missingT24:P6StandaloneT6IndependentReview;sourceFreezeWire:P6StandaloneT6IndependentReviewWire;missingT24Wire:P6StandaloneT6IndependentReviewWire}};
/** Verify two independently signed future receipts and the actual PRE commit.
 * Source acquisition and durable settlement are separate operations. */
export function verifyP6StandaloneT6ConditionalPair(trust:P6StandaloneT6ScheduleReceiptTrust,wire:P6StandaloneT6PairWire,now:string){
 const p=readP6StandaloneT6SchedulePolicy(trust.policyBytes,trust.expectedPolicySha256),q=p.pairPolicy;
 const postKey=key(trust.postPublicKeyPem,q.postSignerSpkiSha256);
 if(!exact(wire,["preWire","postWire","commit","committedPostScopeSha256","independentReviews"])||!exact(wire.independentReviews,["sourceFreezeWire","missingT24Wire"]))hold("PAIR_SHAPE");
 const preBundle=verifyP6StandaloneT6PreAndIndependentReviews(trust,{preWire:wire.preWire,independentReviews:wire.independentReviews},now);
 requireP6StandaloneT6PreReviewResult(preBundle);
 const pre=preBundle.privatePreReceipt;
 const post=postShape(parseWire(wire.postWire,postKey,postDomain),p,trust.expectedPolicySha256);
 const sourceFreeze=preBundle.privateIndependentReviews.sourceFreeze,missingT24=preBundle.privateIndependentReviews.missingT24;
 if(!wire.commit||!exact(wire.commit,["receiptSha256","issuedAtUtc"])||
  !matches(H,wire.committedPostScopeSha256)||!matches(H,wire.commit.receiptSha256)||
  post.preReviewSha256!==standaloneT6ReceiptSha256(wire.preWire)||post.committedPostScopeSha256!==wire.committedPostScopeSha256||
  post.t6OriginalPacketSha256!==pre.t6OriginalPacketSha256||post.stage14TaskPacketSha256!==pre.stage14TaskPacketSha256||post.sourceFreezeReviewPolicySha256!==pre.sourceFreezeReviewPolicySha256||post.sourceFreezeReviewSha256!==pre.sourceFreezeReviewSha256||
  post.missingT24ReviewPolicySha256!==pre.missingT24ReviewPolicySha256||post.missingT24ReviewSha256!==pre.missingT24ReviewSha256||
  post.observation.preIssueReceiptSha256!==wire.commit.receiptSha256||post.observation.preIssuedUtc!==wire.commit.issuedAtUtc)hold("PAIR_BINDING");
 const postObs=post.observation;
 policyObservation(p,postObs,now);
 const committedAt=clock(wire.commit.issuedAtUtc),cutoff=clock(pre.observation.firstScheduledDepartureUtc)-21600000;
 if(committedAt<clock(pre.observation.reviewedAtUtc)||committedAt>=cutoff||clock(postObs.reviewedAtUtc)-clock(postObs.sourceAvailableUtc)>600000||clock(now)-clock(postObs.reviewedAtUtc)>120000)hold("COMMIT_OR_POST_FRESHNESS");
 const boundPre={...pre.observation,preIssueReceiptSha256:wire.commit.receiptSha256,preIssuedUtc:wire.commit.issuedAtUtc};
 const measured=measureP5ConditionalScheduleObservationPair(q,boundPre,postObs,now);
 const primaryBinaryOutcome=measured.status==="OBSERVED_REVISION_GE_15_MIN"?1:measured.status==="OBSERVED_REVISION_LT_15_MIN"?0:hold("OUTCOME_NOT_OBSERVED");
 const result=Object.freeze(Object.defineProperties({status:measured.status,endpoint:measured.endpoint,conditionalTierOnly:true as const,physicalGateOutCertified:false as const,
  trainingPublicationAuthorized:false as const,providerCalls:0 as const,databaseWrites:0 as const,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED" as const,
  receiptSha256:standaloneT6ReceiptSha256(wire.postWire),preReviewSha256:standaloneT6ReceiptSha256(wire.preWire),committedPostScopeSha256:wire.committedPostScopeSha256},
  {privatePrimaryBinaryOutcome:{value:primaryBinaryOutcome},privatePreReceipt:{value:freezeJson(pre)},privatePostReceipt:{value:freezeJson(post)},
   privatePreWire:{value:Object.freeze({...wire.preWire})},privatePostWire:{value:Object.freeze({...wire.postWire})},privateCommit:{value:Object.freeze({...wire.commit})},
   privatePreReview:{value:preBundle},
   privateIndependentReviews:{value:freezeJson({sourceFreeze,missingT24,sourceFreezeWire:Object.freeze({...wire.independentReviews.sourceFreezeWire}),missingT24Wire:Object.freeze({...wire.independentReviews.missingT24Wire})})}})) as unknown as P6StandaloneT6ReceiptResult;
 verifiedPairs.add(result);return result;
}
export function requireP6StandaloneT6ReceiptPair(result:object){if(!verifiedPairs.has(result))hold("VERIFIED_PAIR_REQUIRED");}
export function signP6StandaloneT6PreReceipt(trust:P6StandaloneT6ScheduleReceiptTrust,receipt:P6StandaloneT6PreReceipt,signer:KeyObject,now:string){
 const p=readP6StandaloneT6SchedulePolicy(trust.policyBytes,trust.expectedPolicySha256);
 preShape(receipt,p,trust.expectedPolicySha256);if(receipt.observation.reviewedAtUtc!==now)hold("PRE_REVIEW_AUTHORITY_OR_CLOCK");
 policyObservation(p,receipt.observation,now);return signed(receipt,signer,p.pairPolicy.preSignerSpkiSha256,preDomain);
}
export function signP6StandaloneT6PostReceipt(trust:P6StandaloneT6ScheduleReceiptTrust,preWire:P5ConditionalScheduleWire,receipt:P6StandaloneT6PostReceipt,
 commit:P6StandaloneT6PreCommit,committedPostScopeSha256:string,independentReviews:P6StandaloneT6IndependentReviews,signer:KeyObject,now:string){
 const p=readP6StandaloneT6SchedulePolicy(trust.policyBytes,trust.expectedPolicySha256);
 if(receipt.observation.reviewedAtUtc!==now||receipt.preReviewSha256!==standaloneT6ReceiptSha256(preWire)||receipt.committedPostScopeSha256!==committedPostScopeSha256)hold("POST_REVIEW_AUTHORITY_OR_CLOCK");
 const wire=signed(receipt,signer,p.pairPolicy.postSignerSpkiSha256,postDomain);
 verifyP6StandaloneT6ConditionalPair(trust,{preWire,postWire:wire,commit,committedPostScopeSha256,independentReviews},now);
 return wire;
}
