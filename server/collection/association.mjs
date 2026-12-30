// S039/W075: prospective detached conditional association under the existing
// independent PRE/POST reviewers. No policy is generated or activated here.
// A signed PRE attestation commits the actual cutoff-safe readback and exact
// temporary member projection before original expiry. Only opaque evidence
// digests leave that purpose-bound lane; no extended raw custody or physical
// label. Existing historical receipt verifiers are intentionally unchanged.
import {createHash,createPublicKey,sign,verify} from "node:crypto";
import {researchDigest,buildStandaloneConditionalBundle,validateCanonicalConditionalBundle,requireDetachedAssociationEvidence} from "./packet.mjs";
import {requireActualDetachedPreEvidence} from "./pre-attestation.mjs";
import {T24_WORDINGS} from "./t24-wording.mjs";
// An answer is matched once its flight is two hours past departure. It can have
// arrived up to two hours before that, and the matching job may run later, so it
// stays usable for six hours (never past its own deletion time). The signed match
// itself is still good for ten minutes only.
export const POST_ANSWER_USABLE_MS=21600000;
const need=(v,s)=>{if(!v)throw Error("UV022_DETACHED_ASSOCIATION_"+s)};
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const hash=x=>createHash("sha256").update(x).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)&&!/^([a-f0-9])\1{63}$/.test(x);
const uuid=x=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
const clock=x=>{const n=typeof x==="string"?Date.parse(x):NaN;need(Number.isFinite(n)&&new Date(n).toISOString()===x,"CLOCK");return n};
const fp=k=>hash(k.export({type:"spki",format:"der"}));
const PRE="HKcode22/ReplitTranvr:DETACHED_CONDITIONAL_PRE_ASSOCIATION:v1\n",POST="HKcode22/ReplitTranvr:DETACHED_CONDITIONAL_SETTLEMENT:v1\n";
const reference=x=>exact(x,["rowId","groupId","packetSha256","horizon"])&&uuid(x.rowId)&&uuid(x.groupId)&&sha(x.packetSha256)&&x.horizon==="T-6h";
const freeze=x=>{if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
const b64=(s,max)=>{need(typeof s==="string"&&s.length<=Math.ceil(max/3)*4&&s.length>0,"WIRE");const b=Buffer.from(s,"base64");need(b.length<=max&&b.toString("base64")===s,"WIRE");return b};
const preFields=["schema","policySha256","runDayIndex","reference","memberSha256","preCommitReceiptSha256","preReceiptSha256","sourceFreezeReviewSha256","missingT24ReviewSha256","preTaskVerifiedAtUtc","originalSourceExpiresAtUtc","reviewedAtUtc","validUntilUtc"];
// The separately reviewed future POST route need not exist at PRE time.
// Bind all PRE member fields except that later independently signed frame.
const projectionKeys=["packetId","horizon","identityReviewed","rightsReviewed","conditionalScopeReviewed","latestAsOfReviewed","manifestSha256","originIcao","destinationIcao","flightNumber","providerRecordKey","preOpportunityId","preOriginalSha256","firstScheduledDepartureMs","asOfScheduledDepartureMs","preAvailableMs","preVerifiedMs","associationExpiryMs"];
export function detachedPreMemberDigest(member){
 need(exact(member,projectionKeys)||exact(member,[...projectionKeys,"postFrameSha256"])&&sha(member.postFrameSha256),"PRE_PROJECTION_SHAPE");
 const p=Object.fromEntries(projectionKeys.map(k=>[k,member[k]]));
 need(uuid(p.packetId)&&p.horizon==="T-6h"&&[p.identityReviewed,p.rightsReviewed,p.conditionalScopeReviewed,p.latestAsOfReviewed].every(x=>x===true)&&sha(p.manifestSha256)&&/^[A-Z]{4}$/.test(p.originIcao)&&/^[A-Z]{4}$/.test(p.destinationIcao)&&p.originIcao!==p.destinationIcao&&/^[A-Z0-9]{2}[0-9]{1,4}$/.test(p.flightNumber)&&p.providerRecordKey===null&&sha(p.preOpportunityId)&&sha(p.preOriginalSha256)&&[p.firstScheduledDepartureMs,p.asOfScheduledDepartureMs,p.preAvailableMs,p.preVerifiedMs,p.associationExpiryMs].every(Number.isSafeInteger),"PRE_PROJECTION_SCOPE");
 return researchDigest(p);
}
const assocFields=["policySha256","reviewEvidenceSha256","preReceiptSha256","postReceiptSha256","preCommitReceiptSha256","committedPostScopeSha256","sourceFreezeReviewSha256","missingT24ReviewSha256","originalPacketSha256","missingT24Class","value"];
const postFields=["schema","policySha256","runDayIndex","reference","association","bundleSha256","reviewedAtUtc","validUntilUtc","sourceMappingPersisted","physicalGateOutApproved"];
function openWire(w,key,domain){
 need(exact(w,["payloadBase64","signatureBase64"]),"WIRE");
 const bytes=b64(w.payloadBase64,16000),sig=b64(w.signatureBase64,64);
 need(sig.length===64&&verify(null,Buffer.concat([Buffer.from(domain),bytes]),key,sig),"SIGNATURE");
 const receipt=JSON.parse(bytes.toString("utf8"));
 need(Buffer.from(JSON.stringify(receipt)).equals(bytes),"WIRE_BYTES");
 return {receipt,bytes,signature:sig};
}
function key(pem,pin){
 need(typeof pem==="string"&&pem.startsWith("-----BEGIN PUBLIC KEY-----")&&pem.length<=4096,"KEY");
 const k=createPublicKey(pem);need(k.asymmetricKeyType==="ed25519"&&fp(k)===pin,"KEY_PIN");return k;
}
// An actual approved prospective policy must be supplied by the existing
// protected caller, pinned independently of any selected record or signer.
export function createDetachedSettlementAuthority({packetPolicy,policyBytes,expectedPolicySha256,preReviewerPublicKeyPem,postReviewerPublicKeyPem,forbiddenSignerFingerprints}){
 need(Buffer.isBuffer(policyBytes)&&policyBytes.length>=100&&policyBytes.length<=16000&&sha(expectedPolicySha256)&&hash(policyBytes)===expectedPolicySha256,"POLICY_PIN");
 const p=freeze(JSON.parse(policyBytes.toString("utf8")));
 need(exact(p,["schema","manifestSha256","rightsSha256","packetBReviewSha256","conditionalPolicySha256","reviewedCodeSha","preReviewerFingerprintSha256","postReviewerFingerprintSha256","effectiveUtc","validUntilUtc","associationRightsReviewSha256","projectionAccessNotAfterUtc","maximumProjectionSeconds","approvedDetachedConditionalAssociation","sourceMappingPersisted","physicalGateOutApproved"])&&p.schema==="v39.phase6.detached-conditional-association-policy.v1"&&[p.manifestSha256,p.rightsSha256,p.packetBReviewSha256,p.conditionalPolicySha256,p.preReviewerFingerprintSha256,p.postReviewerFingerprintSha256,p.associationRightsReviewSha256].every(sha)&&/^[a-f0-9]{40}$/.test(p.reviewedCodeSha)&&p.manifestSha256===packetPolicy?.review?.manifestSha256&&p.rightsSha256===packetPolicy.review.rightsSha256&&p.packetBReviewSha256===packetPolicy.reviewSha256&&p.approvedDetachedConditionalAssociation===true&&p.sourceMappingPersisted===false&&p.physicalGateOutApproved===false,"POLICY_SCOPE");
 const effective=clock(p.effectiveUtc),expiry=clock(p.validUntilUtc),researchEnd=clock(packetPolicy.contract.researchExpiryUtc),projectionEnd=clock(p.projectionAccessNotAfterUtc);
 need(Number.isInteger(p.maximumProjectionSeconds)&&p.maximumProjectionSeconds>=1&&p.maximumProjectionSeconds<=86400&&effective<projectionEnd&&projectionEnd<=expiry,"PROJECTION_RIGHTS_SCOPE");
 need(effective<expiry&&expiry<=researchEnd&&Array.isArray(forbiddenSignerFingerprints)&&forbiddenSignerFingerprints.length>=2&&forbiddenSignerFingerprints.every(sha)&&new Set([...forbiddenSignerFingerprints,p.preReviewerFingerprintSha256,p.postReviewerFingerprintSha256]).size===forbiddenSignerFingerprints.length+2,"POLICY_ACTORS");
 const preKey=key(preReviewerPublicKeyPem,p.preReviewerFingerprintSha256),postKey=key(postReviewerPublicKeyPem,p.postReviewerFingerprintSha256);
 const checkPre=(item,wire,now)=>{
  const {receipt:x,bytes,signature}=openWire(wire,preKey,PRE),m=item.member;
  need((exact(x,preFields)||exact(x,[...preFields,"missingT24Class"])&&x.missingT24Class===T24_WORDINGS[1].missingT24Class)&&x.schema==="v39.phase6.detached-conditional-pre-association.v1"&&x.policySha256===expectedPolicySha256&&Number.isInteger(x.runDayIndex)&&x.runDayIndex>=1&&x.runDayIndex<=31&&reference(x.reference)&&researchDigest(x.reference)===researchDigest(item.reference)&&[x.memberSha256,x.preCommitReceiptSha256,x.preReceiptSha256,x.sourceFreezeReviewSha256,x.missingT24ReviewSha256].every(sha)&&x.memberSha256===detachedPreMemberDigest(m),"PRE_BINDING");
  const reviewed=clock(x.reviewedAtUtc),until=clock(x.validUntilUtc),preCommit=clock(x.preTaskVerifiedAtUtc),sourceExpiry=clock(x.originalSourceExpiresAtUtc),cutoff=m.firstScheduledDepartureMs-21600000;
  need(m.manifestSha256===p.manifestSha256&&m.horizon==="T-6h"&&m.packetId===x.reference.groupId&&m.firstScheduledDepartureMs===m.asOfScheduledDepartureMs&&Number.isSafeInteger(m.preAvailableMs)&&m.preAvailableMs>=effective&&m.preAvailableMs<=preCommit&&m.preVerifiedMs===preCommit&&preCommit<=reviewed&&reviewed<cutoff&&reviewed<sourceExpiry&&sourceExpiry<=m.preAvailableMs+82800000&&m.associationExpiryMs===until&&until>m.firstScheduledDepartureMs+7200000&&reviewed<=now&&now<until&&until<=Math.min(expiry,researchEnd,projectionEnd,reviewed+p.maximumProjectionSeconds*1000),"PRE_CLOCK_OR_RIGHTS");
  return {receipt:freeze(x),bytes,signature,reviewed,valid:until,until};
 };
 const issuePre=({evidence,preSigningKey})=>{
  const e=requireActualDetachedPreEvidence(evidence),now=clock(e.reviewedAtUtc),cutoff=e.firstScheduledDepartureMs-21600000,W=e.firstScheduledDepartureMs+7200000,sourceExpiry=clock(e.sourceExpiresAtUtc);
  need(preSigningKey?.type==="private"&&preSigningKey.asymmetricKeyType==="ed25519"&&fp(createPublicKey(preSigningKey))===p.preReviewerFingerprintSha256,"PRE_ISSUER");
  need(e.manifestSha256===p.manifestSha256&&e.rightsSha256===p.rightsSha256&&effective<=e.preAvailableMs&&e.preAvailableMs<=e.preVerifiedMs&&e.preVerifiedMs<=now&&now<Math.min(cutoff,sourceExpiry)&&reference(e.reference),"PRE_ACTUAL_SCOPE");
  const until=Math.min(expiry,researchEnd,projectionEnd,now+p.maximumProjectionSeconds*1000);
  if(until<=W)return Object.freeze({status:"DETACHED_PRE_PROJECTION_RIGHTS_DO_NOT_REACH_W",issued:0,providerCalls:0,databaseWrites:0});
  const member=freeze({packetId:e.reference.groupId,horizon:"T-6h",identityReviewed:true,rightsReviewed:true,conditionalScopeReviewed:true,latestAsOfReviewed:true,manifestSha256:e.manifestSha256,originIcao:e.originIcao,destinationIcao:e.destinationIcao,flightNumber:e.flightNumber,providerRecordKey:null,preOpportunityId:e.preOpportunityId,preOriginalSha256:e.preOriginalSha256,firstScheduledDepartureMs:e.firstScheduledDepartureMs,asOfScheduledDepartureMs:e.firstScheduledDepartureMs,preAvailableMs:e.preAvailableMs,preVerifiedMs:e.preVerifiedMs,associationExpiryMs:until});
  // preVerifiedMs is the durable VERIFIED_ON_TIME task ACK clock, an
  // upper bound on its independently observed PRE readback, not a
  // reconstructed earlier observation. Signing uses the actual later read.
  const receipt={schema:"v39.phase6.detached-conditional-pre-association.v1",policySha256:expectedPolicySha256,runDayIndex:e.runDayIndex,reference:e.reference,memberSha256:detachedPreMemberDigest(member),preCommitReceiptSha256:e.preCommitReceiptSha256,preReceiptSha256:e.preReceiptSha256,sourceFreezeReviewSha256:e.sourceFreezeReviewSha256,missingT24ReviewSha256:e.missingT24ReviewSha256,...(e.missingT24Class?{missingT24Class:e.missingT24Class}:{}),preTaskVerifiedAtUtc:new Date(e.preVerifiedMs).toISOString(),originalSourceExpiresAtUtc:e.sourceExpiresAtUtc,reviewedAtUtc:e.reviewedAtUtc,validUntilUtc:new Date(until).toISOString()};
  const bytes=Buffer.from(JSON.stringify(receipt)),wire=Object.freeze({payloadBase64:bytes.toString("base64"),signatureBase64:sign(null,Buffer.concat([Buffer.from(PRE),bytes]),preSigningKey).toString("base64")});
  checkPre({member,reference:e.reference},wire,now);
  const out={status:"ACTUAL_DETACHED_PRE_ATTESTATION_ISSUED_NO_GO",issued:1,providerCalls:0,databaseWrites:0,physicalGateOutVerified:false};
  Object.defineProperties(out,{privateWire:{value:wire,enumerable:false},privateMember:{value:member,enumerable:false},privateReference:{value:freeze({reference:e.reference,runDayIndex:e.runDayIndex}),enumerable:false}});return Object.freeze(out);
 };
 const checkSettlement=(ref,wire,now)=>{
  const checked=openWire(wire,postKey,POST),x=checked.receipt,a=x.association;
  need(exact(x,postFields)&&x.schema==="v39.phase6.detached-conditional-settlement.v1"&&x.policySha256===expectedPolicySha256&&reference(x.reference)&&exact(ref,["reference","runDayIndex"])&&researchDigest(ref.reference)===researchDigest(x.reference)&&ref.runDayIndex===x.runDayIndex&&Number.isInteger(x.runDayIndex)&&x.runDayIndex>=1&&x.runDayIndex<=31&&sha(x.bundleSha256)&&x.sourceMappingPersisted===false&&x.physicalGateOutApproved===false&&exact(a,assocFields)&&assocFields.filter(k=>k.endsWith("Sha256")).every(k=>sha(a[k]))&&a.policySha256===p.conditionalPolicySha256&&a.originalPacketSha256===x.reference.packetSha256&&a.preReceiptSha256!==a.postReceiptSha256&&a.missingT24Class==="HONEST_T24_UNOBSERVED_NOT_BACKFILLED"&&[0,1].includes(a.value),"SETTLEMENT_BINDING");
  const reviewed=clock(x.reviewedAtUtc),valid=clock(x.validUntilUtc);
  need(effective<=reviewed&&reviewed<=now&&now<valid&&valid<=Math.min(expiry,researchEnd,reviewed+600000),"SETTLEMENT_CLOCK");
  return {receipt:freeze(x),bytes:checked.bytes,reviewed,valid,approvalSha256:hash(Buffer.concat([checked.bytes,Buffer.from("\n"),checked.signature]))};
 };
 const issue=({evidence,reference:ref,preWire,postSigningKey})=>{
  const items=requireDetachedAssociationEvidence(evidence);
  need(reference(ref)&&postSigningKey?.type==="private"&&postSigningKey.asymmetricKeyType==="ed25519"&&fp(createPublicKey(postSigningKey))===p.postReviewerFingerprintSha256,"ISSUER");
  const item=items.find(z=>researchDigest(z.reference)===researchDigest(ref));
  need(item&&item.fragment.packet.rows.length===1,"RETAINED_EVIDENCE");
  const row=item.fragment.packet.rows[0],m=item.member,o=item.postOriginal,delta=item.draft.privateDeltaMs,now=clock(o.observedAtUtc),available=clock(o.availableAtUtc),postExpiry=clock(o.sourceExpiresAtUtc),watermark=m.firstScheduledDepartureMs+7200000;
  const verifiedPre=checkPre(item,preWire,now),pre=verifiedPre.receipt;
  need(evidence.observedAtUtc===o.observedAtUtc&&row.horizon==="T-6h"&&row.releaseRowId===ref.rowId&&item.fragment.groupId===ref.groupId&&item.fragment.packetSha256===ref.packetSha256&&pre.runDayIndex===row.cohortBucket+1&&o.manifestSha256===p.manifestSha256&&o.rightsSha256===p.rightsSha256&&o.reviewedCodeSha===p.reviewedCodeSha&&o.conditionalPolicySha256===p.conditionalPolicySha256&&o.frameSha256===m.postFrameSha256&&o.originalSha256!==m.preOriginalSha256&&[o.originalSha256,o.responseSha256,o.requestSha256,o.reservationSha256].every(sha)&&uuid(o.originalId)&&available<=watermark&&watermark<=now&&now-available<=POST_ANSWER_USABLE_MS&&now<postExpiry&&Number.isSafeInteger(delta)&&item.draft.outcomeDraft.value===(Math.abs(delta)>=900000?1:0)&&item.draft.physicalGateOutVerified===false,"ACTUAL_POST_EVIDENCE");
  // Same signed access ceiling for approval and one-shot attempt marker.
  // A restart cannot refresh this validity or recover expired source data.
  const valid=Math.min(verifiedPre.until,expiry,researchEnd,postExpiry,available+POST_ANSWER_USABLE_MS,now+600000);
  need(now<valid,"POST_AUTHORITY_EXPIRED");
  const postDigest=researchDigest({original:o,draft:item.draft,reference:ref}),preDigest=hash(Buffer.concat([verifiedPre.bytes,Buffer.from("\n"),verifiedPre.signature]));
  const association={policySha256:p.conditionalPolicySha256,reviewEvidenceSha256:researchDigest({detachedPolicySha256:expectedPolicySha256,preAssociationSha256:preDigest,postEvidenceSha256:postDigest}),preReceiptSha256:pre.preReceiptSha256,postReceiptSha256:postDigest,preCommitReceiptSha256:pre.preCommitReceiptSha256,committedPostScopeSha256:researchDigest(o),sourceFreezeReviewSha256:pre.sourceFreezeReviewSha256,missingT24ReviewSha256:pre.missingT24ReviewSha256,originalPacketSha256:ref.packetSha256,missingT24Class:pre.missingT24Class??T24_WORDINGS[0].missingT24Class,value:item.draft.outcomeDraft.value};
  const bundle=buildStandaloneConditionalBundle(packetPolicy,item.fragment,association);
  const receipt={schema:"v39.phase6.detached-conditional-settlement.v1",policySha256:expectedPolicySha256,runDayIndex:row.cohortBucket+1,reference:structuredClone(ref),association,bundleSha256:bundle.bundleSha256,reviewedAtUtc:o.observedAtUtc,validUntilUtc:new Date(valid).toISOString(),sourceMappingPersisted:false,physicalGateOutApproved:false};
  const bytes=Buffer.from(JSON.stringify(receipt)),wire=Object.freeze({payloadBase64:bytes.toString("base64"),signatureBase64:sign(null,Buffer.concat([Buffer.from(POST),bytes]),postSigningKey).toString("base64")});
  const checked=checkSettlement({reference:ref,runDayIndex:receipt.runDayIndex},wire,now);
  const result={status:"DETACHED_CONDITIONAL_SETTLEMENT_REVIEW_ISSUED_NO_GO",providerCalls:0,databaseWrites:0,physicalGateOutVerified:false,durableCommitVerified:false};
  Object.defineProperties(result,{privateWire:{value:wire,enumerable:false},privateReference:{value:freeze({reference:structuredClone(ref),runDayIndex:receipt.runDayIndex}),enumerable:false},privateApprovalSha256:{value:checked.approvalSha256,enumerable:false}});return Object.freeze(result);
 };
 const assemble=(ref,wire,fragment,now)=>{
  const c=checkSettlement(ref,wire,now),x=c.receipt;
  need(fragment?.groupId===x.reference.groupId&&fragment.packetSha256===x.reference.packetSha256&&fragment.packet.rows[0].releaseRowId===x.reference.rowId&&fragment.packet.rows[0].cohortBucket+1===x.runDayIndex,"SETTLEMENT_FRAGMENT");
  const built=buildStandaloneConditionalBundle(packetPolicy,fragment,x.association),v=validateCanonicalConditionalBundle(packetPolicy,built.bundle);
  need(v.bundleSha256===x.bundleSha256,"SETTLEMENT_BUNDLE_DIGEST");
  return freeze({bundle:built.bundle,approvalSha256:c.approvalSha256,reviewedAtUtc:x.reviewedAtUtc,authorityExpiresAtUtc:x.validUntilUtc});
 };
 return Object.freeze({scope:p,policySha256:expectedPolicySha256,issuePre,verifyPre:checkPre,issue,verifySettlement:checkSettlement,assemble});
}
