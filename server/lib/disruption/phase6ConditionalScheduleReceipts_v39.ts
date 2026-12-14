/** Prospective conditional schedule receipts. The PRE key signs an original
 * review BEFORE Stage14 commits. The independent POST key later binds that
 * unchanged signature to the actual V0087 commitment and a distinct original.
 * No retrospective PRE signature, physical label, or source-retention grant. */
import {createHash,createPublicKey,sign,verify,type KeyObject} from "node:crypto";
import {measureP5ConditionalScheduleObservationPair,type P5ConditionalSchedulePairPolicy,type P5ConditionalScheduleObservation,type P5ConditionalScheduleWire} from "./phase5ConditionalSignedSchedulePair_v39";
import type {P5WitnessedFrozenReference} from "./phase5ProspectiveProviderScheduleRevisionPrimary_v39";
import type {P5Stage14SingleFlightPrePermit} from "./phase5V0079SingleBoundFlightPreWriter_v39";
import {hashPhase7DurableCandidate as hash} from "./phase7DurableDerivedBundleCandidate_v39";
const H=/^[a-f0-9]{64}$/,C=/^[a-f0-9]{40}$/,ID=/^leg:g5a:[a-f0-9]{64}$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const hold=(s:string):never=>{throw Error("HOLD_P6_CONDITIONAL_RECEIPT_"+s)};
const exact=(x:unknown,keys:readonly string[])=>!!x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===keys.slice().sort().join("|");
const match=(r:RegExp,x:unknown):x is string=>typeof x==="string"&&r.exec(x)?.[0]===x;
export const conditionalScheduleClock=(s:unknown):number=>{if(typeof s!=="string"||!Number.isFinite(Date.parse(s))||new Date(s).toISOString()!==s)return hold("CLOCK");return Date.parse(s)};
const at=conditionalScheduleClock;
const sha=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
const fingerprint=(k:KeyObject)=>sha(k.export({format:"der",type:"spki"}));
export type P6AutomaticConditionalPostTier="WITNESSED_CONDITIONAL"|"STANDALONE_T6";
export type P6AutomaticConditionalPostScope={
 firstEligibleRunDayIndex:number;effectiveUtc:string;validUntilUtc:string;
 approvedTiers:readonly P6AutomaticConditionalPostTier[];independentDispatchReviewSha256:string;
};
export type P6ConditionalSchedulePolicy={
 schema:"v39.phase6.conditional-schedule-production-policy.v1";reviewedCodeSha:string;
 pairPolicy:P5ConditionalSchedulePairPolicy;prePolicySha256:string;postPolicySha256:string;contractSha256:string;profileSha256:string;
 sourceParityReviewSha256:string;reconstructionReviewSha256:string;associationReviewSha256:string;
 conditionalEndpointReviewSha256:string;researchExpiryUtc:string;firstRunDayIndex:number;lastRunDayIndex:number;
 approvedDerivedConditionalTarget:true;physicalGateOutApproved:false;sourceMappingPersisted:false;
 requestPolicy:{schema:"v39.phase6.conditional-post-one-group-request-policy.v1";nativeDelegationSha256:string;
  prearmLeadSeconds:900;dispatchLeadSeconds:300;dispatchWindowSeconds:240;maximumGroupsPerRequest:1;existingV0083OutcomeReservationRequired:true;automaticPostParentApproved:boolean;automaticPostParentScope?:P6AutomaticConditionalPostScope};
};
const policyKeys=["schema","reviewedCodeSha","pairPolicy","prePolicySha256","postPolicySha256","contractSha256","profileSha256","sourceParityReviewSha256","reconstructionReviewSha256","associationReviewSha256","conditionalEndpointReviewSha256","researchExpiryUtc","firstRunDayIndex","lastRunDayIndex","approvedDerivedConditionalTarget","physicalGateOutApproved","sourceMappingPersisted","requestPolicy"];
/** Existing manual-only policy bytes stay identical. A bare true is not
 * a reviewed successor. The existing protected policy commitment binds
 * the explicit prospective scope, tier, dates and independent review.
 * This shape check alone grants no authority to a caller. */
export function validateP6AutomaticConditionalPostScope(p:Pick<P6ConditionalSchedulePolicy,"requestPolicy"|"pairPolicy"|"firstRunDayIndex"|"lastRunDayIndex">){
 const r=p?.requestPolicy,s=r?.automaticPostParentScope;
 if(r?.automaticPostParentApproved===false){
  if(s!==undefined||Object.hasOwn(r,"automaticPostParentScope"))hold("AUTOMATIC_PARENT_SCOPE");
  return undefined;
 }
 if(r?.automaticPostParentApproved!==true||!s||
  !exact(s,["firstEligibleRunDayIndex","effectiveUtc","validUntilUtc","approvedTiers","independentDispatchReviewSha256"])||
  !Number.isSafeInteger(s.firstEligibleRunDayIndex)||s.firstEligibleRunDayIndex<=p.firstRunDayIndex||
  s.firstEligibleRunDayIndex>p.lastRunDayIndex||
  at(s.effectiveUtc)<=at(p.pairPolicy.effectiveUtc)||at(s.effectiveUtc)>=at(s.validUntilUtc)||
  at(s.validUntilUtc)>at(p.pairPolicy.expiresUtc)||!match(H,s.independentDispatchReviewSha256)||
  !Array.isArray(s.approvedTiers)||s.approvedTiers.length<1||s.approvedTiers.length>2||
  new Set(s.approvedTiers).size!==s.approvedTiers.length||
  s.approvedTiers.some(x=>x!=="WITNESSED_CONDITIONAL"&&x!=="STANDALONE_T6"))hold("AUTOMATIC_PARENT_SCOPE");
 return s;
}
export function readP6ConditionalSchedulePolicy(bytes:Buffer,expectedSha256:string){
 if(!Buffer.isBuffer(bytes)||bytes.length<100||bytes.length>16000||!match(H,expectedSha256)||sha(bytes)!==expectedSha256)hold("PINNED_POLICY");
 let p:P6ConditionalSchedulePolicy;try{p=JSON.parse(bytes.toString("utf8"))}catch{return hold("POLICY_JSON")}
 const q=p.pairPolicy;
 if(!exact(p,policyKeys)||p.schema!=="v39.phase6.conditional-schedule-production-policy.v1"||!match(C,p.reviewedCodeSha)||
  ![p.prePolicySha256,p.postPolicySha256,p.contractSha256,p.profileSha256,p.sourceParityReviewSha256,p.reconstructionReviewSha256,p.associationReviewSha256,p.conditionalEndpointReviewSha256].every(x=>match(H,x))||
  !exact(q,["schema","manifestSha256","protocolSha256","rightsSha256","effectiveUtc","expiresUtc","preSignerSpkiSha256","postSignerSpkiSha256","endpoint","approvedSeparateTier","witnessedFrozenT24RetimeApproved"])||
  q.schema!=="v39.phase5.conditional-schedule-pair-policy.v1"||q.endpoint!=="PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN"||q.approvedSeparateTier!==true||q.witnessedFrozenT24RetimeApproved!==true||
  ![q.manifestSha256,q.protocolSha256,q.rightsSha256,q.preSignerSpkiSha256,q.postSignerSpkiSha256].every(x=>match(H,x))||q.preSignerSpkiSha256===q.postSignerSpkiSha256||
  at(q.effectiveUtc)>=at(q.expiresUtc)||at(q.expiresUtc)>at(p.researchExpiryUtc)||
  !Number.isSafeInteger(p.firstRunDayIndex)||!Number.isSafeInteger(p.lastRunDayIndex)||p.firstRunDayIndex<1||p.lastRunDayIndex>31||p.firstRunDayIndex>p.lastRunDayIndex||
  p.approvedDerivedConditionalTarget!==true||p.physicalGateOutApproved!==false||p.sourceMappingPersisted!==false||
  !exact(p.requestPolicy,["schema","nativeDelegationSha256","prearmLeadSeconds","dispatchLeadSeconds","dispatchWindowSeconds","maximumGroupsPerRequest","existingV0083OutcomeReservationRequired","automaticPostParentApproved",...(p.requestPolicy?.automaticPostParentApproved===true?["automaticPostParentScope"]:[])])||
  p.requestPolicy.schema!=="v39.phase6.conditional-post-one-group-request-policy.v1"||!match(H,p.requestPolicy.nativeDelegationSha256)||
  p.requestPolicy.prearmLeadSeconds!==900||p.requestPolicy.dispatchLeadSeconds!==300||p.requestPolicy.dispatchWindowSeconds!==240||p.requestPolicy.maximumGroupsPerRequest!==1||
  p.requestPolicy.existingV0083OutcomeReservationRequired!==true||typeof p.requestPolicy.automaticPostParentApproved!=="boolean")hold("EXACT_SEPARATE_POLICY");
 validateP6AutomaticConditionalPostScope(p);
 return Object.freeze(p);
}
export function readP6ConditionalSchedulePolicyFromEnv(env:NodeJS.ProcessEnv){
 const raw=env.P6_CONDITIONAL_POST_POLICY_BASE64??"",bytes=Buffer.from(raw,"base64");
 if(env.P6_CONDITIONAL_POST_RECEIPTS_APPROVED!=="1"||bytes.toString("base64")!==raw)hold("NOT_COMMISSIONED");
 const policy=readP6ConditionalSchedulePolicy(bytes,env.P6_CONDITIONAL_POST_POLICY_SHA256??"");
 if(policy.pairPolicy.manifestSha256!==env.V39_P5_MANIFEST_SHA256||policy.pairPolicy.rightsSha256!==env.V39_P5_RIGHTS_SHA256||
  policy.prePolicySha256!==env.P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256||
  policy.postPolicySha256!==env.P6_PHASE7_POST_PRESERVATION_POLICY_SHA256||
  policy.pairPolicy.preSignerSpkiSha256!==env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256||
  policy.pairPolicy.postSignerSpkiSha256!==env.P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256)hold("PROTECTED_POLICY_PINS");
 return {policy,policySha256:env.P6_CONDITIONAL_POST_POLICY_SHA256!,policyBytes:bytes};
}
export type P6ConditionalPreSourceScope={queryDigestSha256:string;frameSha256:string;configSha256:string;selectedTVersion:string;
 releaseSha256:string;providerContractSha256:string;slot:"HUB"|"MID_A"|"MID_B"|"REGIONAL";
 cohortStartUtc:string;serviceWindowStartUtc:string;serviceWindowEndUtc:string};
export type P6ConditionalPreReceipt={schema:"v39.phase6.conditional-schedule-pre-review.v2";policySha256:string;
 observation:P5ConditionalScheduleObservation;sourceScope:P6ConditionalPreSourceScope};
export type P6ConditionalPostReceipt={schema:"v39.phase6.conditional-schedule-post-review.v2";policySha256:string;
 preReviewSha256:string;committedPostScopeSha256:string;prePacketSha256:string;preAnchorSha256:string;fragmentsSha256:string;witnessSha256:string;observation:P5ConditionalScheduleObservation};
export type P6ConditionalScheduleReceiptTrust={policyBytes:Buffer;expectedPolicySha256:string;prePublicKeyPem:string;postPublicKeyPem:string};
const preDomain="HKcode22/ReplitTranvr:CONDITIONAL_SCHEDULE_PROSPECTIVE_PRE_REVIEW:v2\n";
const postDomain="HKcode22/ReplitTranvr:CONDITIONAL_SCHEDULE_COMMITTED_POST_REVIEW:v2\n";
const observationKeys=["schema","lane","manifestSha256","protocolSha256","rightsSha256","runDayIndex","serviceKey","operatorFlightNumber","originIcao","destinationIcao","sourceQueryId","sourceResponseSha256","sourceBodySha256","sourceAvailableUtc","sourceExpiresUtc","sourcePlannedUtc","reviewedAtUtc","scheduledDepartureUtc","firstScheduledDepartureUtc","horizon","preIssueReceiptSha256","preIssuedUtc","postReservationSha256","positiveOperatorUnique","nativeOperatingLegCertified","t24WitnessReceiptSha256"];
function observation(x:P5ConditionalScheduleObservation){
 if(!exact(x,observationKeys)||x.schema!=="v39.phase5.conditional-schedule-receipt.v1"||!match(ID,x.serviceKey)||!match(UUID,x.sourceQueryId)||
  ![x.manifestSha256,x.protocolSha256,x.rightsSha256,x.sourceResponseSha256,x.sourceBodySha256,x.t24WitnessReceiptSha256].every(v=>match(H,v))||
  !Number.isSafeInteger(x.runDayIndex)||x.runDayIndex<1||x.runDayIndex>31||x.horizon!=="T-6h"||
  !match(/^[A-Z0-9]{2}[0-9]{1,4}$/,x.operatorFlightNumber)||!match(/^[A-Z]{4}$/,x.originIcao)||!match(/^[A-Z]{4}$/,x.destinationIcao)||x.originIcao===x.destinationIcao||
  x.positiveOperatorUnique!==true||x.nativeOperatingLegCertified!==false)hold("EXACT_OBSERVATION");
 for(const k of ["sourceAvailableUtc","sourceExpiresUtc","sourcePlannedUtc","reviewedAtUtc","scheduledDepartureUtc","firstScheduledDepartureUtc"] as const)at(x[k]);
}
function decode(w:P5ConditionalScheduleWire){
 if(!exact(w,["bodyBase64","signatureBase64"])||typeof w.bodyBase64!=="string"||w.bodyBase64.length>32768||typeof w.signatureBase64!=="string")hold("WIRE");
 const body=Buffer.from(w.bodyBase64,"base64"),signature=Buffer.from(w.signatureBase64,"base64");
 if(body.length<100||body.length>24576||body.toString("base64")!==w.bodyBase64||signature.length!==64||signature.toString("base64")!==w.signatureBase64)hold("WIRE");
 let value:any;try{value=JSON.parse(body.toString("utf8"))}catch{return hold("WIRE_JSON")}
 return {body,signature,value};
}
export function conditionalScheduleReceiptSha256(w:P5ConditionalScheduleWire){decode(w);return hash(w)}
function key(pem:string,expected:string){const k=createPublicKey(pem);if(k.asymmetricKeyType!=="ed25519"||fingerprint(k)!==expected)hold("SIGNER_PIN");return k}
function verifyWire(w:P5ConditionalScheduleWire,k:KeyObject,domain:string){const b=decode(w);if(!verify(null,Buffer.concat([Buffer.from(domain),b.body]),k,b.signature))hold("SIGNATURE");return b.value}
function assertSigner(k:KeyObject,expected:string){
 if(k?.type!=="private"||k.asymmetricKeyType!=="ed25519"||fingerprint(createPublicKey(k))!==expected)hold("SIGNER_PIN");
}
function signed(value:P6ConditionalPreReceipt|P6ConditionalPostReceipt,k:KeyObject,domain:string,expected:string){
 assertSigner(k,expected);
 const body=Buffer.from(JSON.stringify(value));return Object.freeze({bodyBase64:body.toString("base64"),signatureBase64:sign(null,Buffer.concat([Buffer.from(domain),body]),k).toString("base64")});
}
// This is the unchanged legacy PAIRED receipt requirement, not the
// independently reviewed base PRE timing profile or POST prearm lead.
const legacyPairedPreReviewLeadSeconds=900;
function preShape(x:P6ConditionalPreReceipt,optionalPair=false,baseReviewLeadSeconds=legacyPairedPreReviewLeadSeconds){
 if(!exact(x,["schema","policySha256","observation","sourceScope"])||x.schema!=="v39.phase6.conditional-schedule-pre-review.v2"||!match(H,x.policySha256))hold("PRE_SHAPE");
 observation(x.observation);const o=x.observation,s=x.sourceScope;
 if(o.lane!=="PRE"||o.preIssueReceiptSha256!==null||o.preIssuedUtc!==null||o.postReservationSha256!==null||
  !exact(s,["queryDigestSha256","frameSha256","configSha256","selectedTVersion","releaseSha256","providerContractSha256","slot","cohortStartUtc","serviceWindowStartUtc","serviceWindowEndUtc"])||
  ![s.queryDigestSha256,s.frameSha256,s.configSha256,s.releaseSha256,s.providerContractSha256].every(v=>match(H,v))||
  typeof s.selectedTVersion!=="string"||s.selectedTVersion.length<10||s.selectedTVersion.length>512||!["HUB","MID_A","MID_B","REGIONAL"].includes(s.slot)||
  at(s.serviceWindowStartUtc)>=at(s.serviceWindowEndUtc)||at(s.cohortStartUtc)>at(s.serviceWindowStartUtc)||at(s.serviceWindowEndUtc)>at(s.cohortStartUtc)+21600000||
  at(o.firstScheduledDepartureUtc)<at(s.serviceWindowStartUtc)||at(o.firstScheduledDepartureUtc)>=at(s.serviceWindowEndUtc))hold("PRE_SOURCE_SCOPE");
 const a=at(o.sourceAvailableUtc),r=at(o.reviewedAtUtc),c=at(o.firstScheduledDepartureUtc)-21600000,e=at(o.sourceExpiresUtc);
 if(!Number.isSafeInteger(baseReviewLeadSeconds)||baseReviewLeadSeconds<120||baseReviewLeadSeconds>3600||
    (!optionalPair&&baseReviewLeadSeconds!==legacyPairedPreReviewLeadSeconds))hold("PRE_REVIEW_LEAD_SCOPE");
 if(at(o.sourcePlannedUtc)>a||a>r||r+baseReviewLeadSeconds*1000>=c||e<=c||e>a+23*3600000)hold("PROSPECTIVE_PRE_REVIEW_CLOCK");
 // The independent base review may eventually use a shorter approved
 // prospective lead. That does not authorize a legacy paired receipt.
 // Keep the exact legacy pair timing AND retention-to-watermark checks
 // for every emitted or consumed wire. Only the optional no-wire path
 // may omit a pair when its additional requirements are not met.
 const pairEligible=r+legacyPairedPreReviewLeadSeconds*1000<c&&e>c+28800000;
 if(!pairEligible&&!optionalPair)hold("PROSPECTIVE_PRE_REVIEW_CLOCK");
 return pairEligible;
}
/** Metadata guard at the existing queue boundary. Cryptography is checked by
 * the independent review page producer and again by the POST consumer. */
export function assertP6ConditionalPreReceiptMatchesPermit(w:P5ConditionalScheduleWire,p:P5Stage14SingleFlightPrePermit){
 const x=decode(w).value as P6ConditionalPreReceipt;preShape(x);
 assertPrePermit(x,p);return x;
}
function assertPrePermit(x:P6ConditionalPreReceipt,p:P5Stage14SingleFlightPrePermit){
 const o=x.observation,s=x.sourceScope;
 if(p.horizon!=="T-6h"||p.identityEvidenceTier!=="CONDITIONAL_QUERY_FILTERED_SERVICE"||!p.reviewedT24WitnessReceipt||p.reviewedStandaloneLaterNoT24||
  o.manifestSha256!==p.manifestSha256||o.rightsSha256!==p.expectedReviewedSourceRightsSha256||o.protocolSha256!==p.reviewedProtocolAmendmentSha256||
  o.runDayIndex!==p.runDayIndex||o.serviceKey!==p.flightInstanceId||o.operatorFlightNumber!==p.expectedOperatorFlightNumber||o.originIcao!==p.airportIcao||o.destinationIcao!==p.expectedDestinationIcao||
  o.sourceQueryId.toLowerCase()!==p.expectedSourcePopulationQueryId.toLowerCase()||o.sourceResponseSha256!==p.expectedSourceResponseSha256||o.firstScheduledDepartureUtc!==p.selectedTNativeUtc||
  o.t24WitnessReceiptSha256!==p.reviewedT24WitnessReceipt.receiptSha256||s.queryDigestSha256!==p.queryDigestSha256||s.frameSha256!==p.reviewedFrameSha256||s.configSha256!==p.reviewedConfigSha256||
  s.selectedTVersion!==p.selectedTConfig.milestone+":"+p.selectedTConfig.version+":"+p.selectedTConfig.artifactHash||s.releaseSha256!==p.expectedReviewedReleaseSha256||s.providerContractSha256!==p.expectedProviderContractSha256||s.slot!==p.slot)hold("PRE_PERMIT_DRIFT");
}
function policyObservation(p:P6ConditionalSchedulePolicy,x:P5ConditionalScheduleObservation,now:string,optionalPair=false){
 const q=p.pairPolicy,n=at(now);
 // Identity, original custody and the actual review clock remain binding
 // even for a PRE whose optional pair will not be issued.
 if(x.manifestSha256!==q.manifestSha256||x.rightsSha256!==q.rightsSha256||x.protocolSha256!==q.protocolSha256||
  n>=at(x.sourceExpiresUtc)||n<at(x.reviewedAtUtc))hold("POLICY_OBSERVATION_SCOPE");
 const applies=x.runDayIndex>=p.firstRunDayIndex&&x.runDayIndex<=p.lastRunDayIndex&&
  at(q.effectiveUtc)<=at(x.sourcePlannedUtc)&&n<at(q.expiresUtc);
 if(!applies&&!optionalPair)hold("POLICY_OBSERVATION_SCOPE");
 return applies;
}
/** Called only by the independent PRE lane after its actual SOURCE read. */
function checkPreSigning(p:P6ConditionalSchedulePolicy,policySha256:string,x:P6ConditionalPreReceipt,actualDbClockUtc:string,optionalPair=false){
 const applies=policyObservation(p,x.observation,actualDbClockUtc,optionalPair);
 if(x.policySha256!==policySha256||x.observation.reviewedAtUtc!==actualDbClockUtc)hold("ORIGINAL_PRE_REVIEW_CLOCK");
 return applies;
}
export function signP6ProspectiveConditionalPreReceipt(p:P6ConditionalSchedulePolicy,policySha256:string,x:P6ConditionalPreReceipt,signer:KeyObject,actualDbClockUtc:string){
 preShape(x);checkPreSigning(p,policySha256,x,actualDbClockUtc);
 return signed(x,signer,preDomain,p.pairPolicy.preSignerSpkiSha256);
}
/** Only the optional PRE pair issuer uses this branch. Do not suppress
 * invalid review metadata, identity, malformed policy or signer errors.
 * A known non-applicable optional date/lifetime/legacy pair lead is not
 * a failed independently admitted base PRE. The producer supplies the
 * lead from its actual timed SOURCE read. This parameter grants no PRE
 * admission and cannot reduce the timing requirement of a signed pair.
 * An absent wire carries no POST authority or observed negative label. */
export function signP6ProspectiveConditionalPreReceiptIfRetained(p:P6ConditionalSchedulePolicy,policySha256:string,x:P6ConditionalPreReceipt,signer:KeyObject,actualDbClockUtc:string,permit:P5Stage14SingleFlightPrePermit,baseReviewLeadSeconds=legacyPairedPreReviewLeadSeconds){
 const pairEligible=preShape(x,true,baseReviewLeadSeconds);
 const applies=checkPreSigning(p,policySha256,x,actualDbClockUtc,true);
 assertPrePermit(x,permit);
 // Base PRE is independently admitted by the existing caller. The optional
 // paired outcome cannot exist when its reviewed date range excludes this
 // original, or its policy expires at/before the immutable T+2h watermark.
 // Return no wire, never a renewed policy, synthetic label or paid authority.
 const policyCoversWatermark=at(p.pairPolicy.expiresUtc)>at(x.observation.firstScheduledDepartureUtc)+7200000;
 if(!pairEligible||!applies||!policyCoversWatermark){assertSigner(signer,p.pairPolicy.preSignerSpkiSha256);return undefined;}
 return signed(x,signer,preDomain,p.pairPolicy.preSignerSpkiSha256);
}
export function verifyP6ProspectiveConditionalPreReceipt(t:P6ConditionalScheduleReceiptTrust,w:P5ConditionalScheduleWire,now:string){
 const p=readP6ConditionalSchedulePolicy(t.policyBytes,t.expectedPolicySha256),x=verifyWire(w,key(t.prePublicKeyPem,p.pairPolicy.preSignerSpkiSha256),preDomain) as P6ConditionalPreReceipt;
 preShape(x);policyObservation(p,x.observation,now);if(x.policySha256!==t.expectedPolicySha256)hold("PRE_POLICY");return {policy:p,receipt:x};
}
export type P6ActualConditionalPreCommit={receiptSha256:string;issuedAtUtc:string};
export function verifyP6ConditionalCommittedSchedulePair(t:P6ConditionalScheduleReceiptTrust,preWire:P5ConditionalScheduleWire,postWire:P5ConditionalScheduleWire,
 actualCommit:P6ActualConditionalPreCommit,committedPostScopeSha256:string,now:string,witness:P5WitnessedFrozenReference){
 const {policy:p,receipt:pre}=verifyP6ProspectiveConditionalPreReceipt(t,preWire,now),post=verifyWire(postWire,key(t.postPublicKeyPem,p.pairPolicy.postSignerSpkiSha256),postDomain) as P6ConditionalPostReceipt;
 if(!exact(post,["schema","policySha256","preReviewSha256","committedPostScopeSha256","prePacketSha256","preAnchorSha256","fragmentsSha256","witnessSha256","observation"])||post.schema!=="v39.phase6.conditional-schedule-post-review.v2"||
  post.policySha256!==t.expectedPolicySha256||post.preReviewSha256!==conditionalScheduleReceiptSha256(preWire)||post.committedPostScopeSha256!==committedPostScopeSha256||![committedPostScopeSha256,post.prePacketSha256,post.preAnchorSha256,post.fragmentsSha256,post.witnessSha256].every(x=>match(H,x))||
  !exact(actualCommit,["receiptSha256","issuedAtUtc"])||!match(H,actualCommit.receiptSha256))hold("ACTUAL_COMMIT_BINDING");
 observation(post.observation);policyObservation(p,post.observation,now);
 if(post.observation.preIssueReceiptSha256!==actualCommit.receiptSha256||post.observation.preIssuedUtc!==actualCommit.issuedAtUtc||
  at(post.observation.reviewedAtUtc)-at(post.observation.sourceAvailableUtc)>600000||at(now)-at(post.observation.reviewedAtUtc)>120000)hold("POST_REVIEW_FRESHNESS_OR_COMMIT");
 // This binding is an actual independently read database receipt. The PRE
 // signature remains the original precommit review; no replacement is made.
 const boundPre={...pre.observation,preIssueReceiptSha256:actualCommit.receiptSha256,preIssuedUtc:actualCommit.issuedAtUtc};
 const measured=measureP5ConditionalScheduleObservationPair(p.pairPolicy,boundPre,post.observation,now,witness);
 return Object.freeze(Object.defineProperties({...measured},{privateCandidate:{value:measured.privateCandidate},privateSignedPostReceipt:{value:post}})) as typeof measured&{readonly privateSignedPostReceipt:P6ConditionalPostReceipt};
}
export function signP6CommittedConditionalPostReceipt(t:P6ConditionalScheduleReceiptTrust,preWire:P5ConditionalScheduleWire,post:P6ConditionalPostReceipt,
 actualCommit:P6ActualConditionalPreCommit,signer:KeyObject,actualDbClockUtc:string,witness:P5WitnessedFrozenReference){
 const p=readP6ConditionalSchedulePolicy(t.policyBytes,t.expectedPolicySha256);
 if(post.observation.reviewedAtUtc!==actualDbClockUtc)hold("ORIGINAL_POST_REVIEW_CLOCK");
 const wire=signed(post,signer,postDomain,p.pairPolicy.postSignerSpkiSha256);
 verifyP6ConditionalCommittedSchedulePair(t,preWire,wire,actualCommit,post.committedPostScopeSha256,actualDbClockUtc,witness);
 return wire;
}
