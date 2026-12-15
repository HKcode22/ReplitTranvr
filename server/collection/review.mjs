// Independent, non-paid PRE proof issuer. No publication, reservation,
// credential, queue claim, or scientific authority is created here.
import {createHash,createPublicKey,sign,verify} from "node:crypto";
import {FEATURE_NAMES,selectedPreFeatureDigest,createPreFieldProofVerifier} from "./pre.mjs";
import {loadPacketBPolicy,researchDigest,buildCanonicalPreFragment} from "./packet.mjs";
import {loadTimingPolicy,timingLeadMs} from "./policy.mjs";
const fail=x=>{throw Error("UV022_PRE_REVIEW_"+x)};
const need=(v,x)=>{if(!v)fail(x)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)&&!/^([a-f0-9])\1{63}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const clock=x=>{const t=typeof x==="string"?Date.parse(x):NaN;need(Number.isFinite(t)&&new Date(t).toISOString()===x,"CLOCK");return t};
const fingerprint=k=>hash(k.export({type:"spki",format:"der"}));
const offsets={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
function decode(s,max){
 need(typeof s==="string"&&s.length>=4&&s.length<=Math.ceil(max/3)*4&&/^[A-Za-z0-9+/]+={0,2}$/.test(s),"WIRE");
 const b=Buffer.from(s,"base64");need(b.length<=max&&b.toString("base64")===s,"WIRE");return b;
}
const receiptKeys=["schema","manifestSha256","rightsSha256","policySha256","permitSha256","sourceExpiresAtUtc","reviewedAtUtc","validUntilUtc","fields"];
const fieldKeys=["field","disposition","purpose","fieldReviewSha256","selectedFeatureSha256","durableEvidenceSha256","durableReadAtUtc"];
// Shared digest-only receipt authentication for both the private archive and
// actual proof issuance. Storage metadata is checked by the archive; actual
// selected features and source identity are checked by the issuer.
export function authenticatePreLaneReceipt({permit,policySha256,authorityWire,authorityKey,now}){
 const p=permit;
 need(exact(authorityWire,["payloadBase64","signatureBase64"]),"WIRE");
 const bytes=decode(authorityWire.payloadBase64,20000),signature=decode(authorityWire.signatureBase64,64);
 need(authorityKey?.asymmetricKeyType==="ed25519"&&signature.length===64&&verify(null,bytes,authorityKey,signature),"AUTHORITY_SIGNATURE");
 const r=JSON.parse(bytes.toString("utf8"));
 need(exact(r,receiptKeys)&&r.schema==="v39.phase7.independent-pre-lane-readback.v1"&&[r.manifestSha256,r.rightsSha256,r.policySha256,r.permitSha256].every(sha)&&r.manifestSha256===p.manifestSha256&&r.rightsSha256===p.expectedReviewedSourceRightsSha256&&r.policySha256===policySha256&&r.permitSha256===researchDigest(p)&&Array.isArray(r.fields)&&r.fields.length<=16&&new Set(r.fields.map(f=>f?.field)).size===r.fields.length,"RECEIPT_BINDING");
 const reviewed=clock(r.reviewedAtUtc),valid=clock(r.validUntilUtc),expiry=clock(r.sourceExpiresAtUtc);
 need(Number.isSafeInteger(now)&&reviewed<=now&&now<valid&&valid<=expiry&&valid-reviewed<=86400000,"RECEIPT_CLOCK");
 for(const e of r.fields)need(exact(e,fieldKeys)&&FEATURE_NAMES.includes(e.field)&&[e.fieldReviewSha256,e.selectedFeatureSha256,e.durableEvidenceSha256].every(sha)&&((e.disposition==="INDEPENDENT_SOURCE_EXACT_LANE"&&e.purpose==="independent_research")||(e.disposition==="PURPOSE_BOUND_REFERENCE_LANE"&&["identify","link","retrieve"].includes(e.purpose)))&&clock(e.durableReadAtUtc)<=reviewed,"FIELD_EVIDENCE");
 return {receipt:r,bytes,signature,reviewed,valid,expiry};
}
// The two independent signing identities must also be distinct from the
// existing day/query/later/POST reviewer identities. The caller supplies
// independently pinned configuration, never provider-derived pins.
export function createPreReviewIssuer({policy:input,policySha256,timingPolicyBytes,timingPolicySha256,authorityPublicKeyPem,authorityFingerprintSha256,proofSigningKey,proofReviewerFingerprintSha256,forbiddenSignerFingerprints}){
 const policy=loadPacketBPolicy(input,policySha256),timing=loadTimingPolicy(timingPolicyBytes,timingPolicySha256);
 need(policy.review.manifestSha256===timing.manifestSha256&&policy.dispositions.every(x=>x.disposition!=="LONG_TERM_RIGHTS_REQUIRED"),"POLICY_SCOPE");
 need(typeof authorityPublicKeyPem==="string"&&authorityPublicKeyPem.startsWith("-----BEGIN PUBLIC KEY-----")&&authorityPublicKeyPem.length<=4096&&sha(authorityFingerprintSha256)&&sha(proofReviewerFingerprintSha256)&&Array.isArray(forbiddenSignerFingerprints)&&forbiddenSignerFingerprints.length===4&&forbiddenSignerFingerprints.every(sha)&&new Set(forbiddenSignerFingerprints).size===4,"SIGNER_SCOPE");
 const authority=createPublicKey(authorityPublicKeyPem),proofPublic=proofSigningKey?.type==="private"?createPublicKey(proofSigningKey):null;
 need(authority.asymmetricKeyType==="ed25519"&&proofSigningKey?.asymmetricKeyType==="ed25519"&&proofPublic&&fingerprint(authority)===authorityFingerprintSha256&&fingerprint(proofPublic)===proofReviewerFingerprintSha256&&new Set([...forbiddenSignerFingerprints,authorityFingerprintSha256,proofReviewerFingerprintSha256]).size===6,"DISTINCT_SIGNERS");
 const checkProof=createPreFieldProofVerifier({policySha256,reviewerPublicKeyPem:proofPublic.export({type:"spki",format:"pem"}).toString(),reviewerFingerprintSha256:proofReviewerFingerprintSha256});
 const dispositions=new Map(policy.dispositions.map(d=>[d.field,d]));
 return ({permit,material,authorityWire})=>{
  const p=structuredClone(permit),permitSha256=researchDigest(p);
  need(p&&Object.hasOwn(offsets,p.horizon)&&p.manifestSha256===policy.review.manifestSha256&&p.expectedReviewedSourceRightsSha256===policy.review.rightsSha256&&typeof material?.buildAt==="function"&&Number.isSafeInteger(material.plannedRequestMs),"PERMIT_SCOPE");
  const at=material.observedAtUtc,now=clock(at),cutoff=clock(p.selectedTNativeUtc)-offsets[p.horizon];
  const selected=material.buildAt(at),s=selected?.scope,features=selected?.features;
  need(s&&s.manifestSha256===p.manifestSha256&&s.rightsSha256===p.expectedReviewedSourceRightsSha256&&s.queryDigestSha256===p.queryDigestSha256&&s.populationQueryId===p.expectedSourcePopulationQueryId&&s.sourceResponseSha256===p.expectedSourceResponseSha256&&s.flightInstanceId===p.flightInstanceId&&s.horizon===p.horizon&&s.runDayIndex===p.runDayIndex&&s.selectedNativeTUtc===p.selectedTNativeUtc&&clock(s.cutoffUtc)===cutoff&&s.issuedAtUtc===at,"MATERIAL_BINDING");
  const expiry=clock(s.sourceExpiresAtUtc),lead=timingLeadMs({manifestSha256:p.manifestSha256,timingPolicySha256,plannedRequestMs:material.plannedRequestMs,horizon:p.horizon},timing,now);
  need(lead!==null&&Math.min(cutoff,expiry)-now>lead,"TIMING_SCOPE");
  need(Array.isArray(features)&&features.length<=16&&features.every(f=>FEATURE_NAMES.includes(f?.featureName))&&new Set(features.map(f=>f.featureName)).size===features.length,"FEATURE_SELECTION");
  const {receipt:r,bytes,signature,reviewed,valid}=authenticatePreLaneReceipt({permit:p,policySha256,authorityWire,authorityKey:authority,now});
  need(r.permitSha256===permitSha256&&r.sourceExpiresAtUtc===s.sourceExpiresAtUtc,"RECEIPT_BINDING");
  // Retain the installed receipt lifetime semantics. Earlier-expiry
  // alternatives require compatible prospective publication/SQL adoption.
  need(reviewed<=now&&now<valid&&cutoff<=valid&&valid<=expiry&&valid-reviewed<=86400000&&cutoff-now<=86400000,"RECEIPT_CLOCK");
  const present=features.filter(f=>f.value!==null&&f.value!==undefined&&dispositions.get(f.featureName).disposition!=="REVIEWED_DERIVED_BUCKET");
  need(present.length===r.fields.length&&present.every(f=>r.fields.some(e=>e.field===f.featureName)),"COMPLETE_SEPARATE_EVIDENCE");
  for(const e of r.fields){
   const f=present.find(x=>x.featureName===e?.field),d=dispositions.get(e?.field);
   need(exact(e,fieldKeys)&&f&&d&&e.disposition===d.disposition&&e.fieldReviewSha256===d.reviewSha256&&sha(e.durableEvidenceSha256)&&e.selectedFeatureSha256===selectedPreFeatureDigest(f)&&((e.disposition==="INDEPENDENT_SOURCE_EXACT_LANE"&&e.purpose==="independent_research")||(e.disposition==="PURPOSE_BOUND_REFERENCE_LANE"&&["identify","link","retrieve"].includes(e.purpose)))&&clock(e.durableReadAtUtc)<=reviewed&&f.informationAvailableAt.getTime()<=clock(e.durableReadAtUtc),"FIELD_EVIDENCE");
  }
  // Use the actual Packet B representation, not a second dictionary or
  // inferred complete feature set. Missing optional fields stay missing.
  const draft=buildCanonicalPreFragment(policy,{...s,transformedAtUtc:at},features,{separatelyVerifiedFields:r.fields.map(e=>e.field)});
  need(draft.fullParityCandidate,"FIELD_PARITY");
  const proof={schema:"v39.phase7.separate-pre-field-proof.v1",manifestSha256:p.manifestSha256,rightsSha256:p.expectedReviewedSourceRightsSha256,policySha256,permitSha256,issuedAtUtc:at,validUntilUtc:new Date(cutoff).toISOString(),fields:r.fields.map(e=>({field:e.field,selectedFeatureSha256:e.selectedFeatureSha256,independentEvidenceSha256:researchDigest({receiptSha256:hash(bytes),signatureSha256:hash(signature),field:e.field,evidenceSha256:e.durableEvidenceSha256})}))};
  if(p.horizon==="T-6h"&&p.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE"&&p.reviewedStandaloneLaterNoT24&&!p.reviewedT24WitnessReceipt){
   proof.preparedFragment={packetId:draft.packet.packetId,rowId:draft.packet.rows[0].releaseRowId,packetSha256:draft.packetSha256};
  }
  const raw=Buffer.from(JSON.stringify(proof)),wire=Object.freeze({payloadBase64:raw.toString("base64"),signatureBase64:sign(null,raw,proofSigningKey).toString("base64")});
  // The same verifier used by the existing PRE queue must accept the
  // generated proof and exact selected values before it leaves this actor.
  checkProof({permit:p,wire,policy}).bindFeatures(features,at,s.sourceExpiresAtUtc);
  return wire;
 };
}
// Actual restricted reviewer path. Fetch the existing independently
// signed lane receipt, then read the current original and DB clock. The
// caller still must commission the protected reviewer/archive; no writer
// or paid role, no caller-supplied scientific material, no publication.
export function createProductionPreReviewer({sourcePool,sourceReadTrust,signal,assertCommissioned,readExactSignedLaneReceipt,...config}){
 need(typeof sourcePool?.connect==="function"&&typeof signal?.aborted==="boolean"&&typeof assertCommissioned==="function"&&typeof readExactSignedLaneReceipt==="function"&&sourceReadTrust?.manifestSha256===config.policy?.review?.manifestSha256&&sourceReadTrust?.rightsSha256===config.policy?.review?.rightsSha256,"PRODUCTION_SCOPE");
 const trust=structuredClone(sourceReadTrust),issue=createPreReviewIssuer(config);
 return async permit=>{
  const p=structuredClone(permit);
  if(signal.aborted||await assertCommissioned()!==true)return Object.freeze({status:"PRE_REVIEW_HOLD",issued:0});
  const authorityWire=await readExactSignedLaneReceipt(structuredClone(p));
  if(signal.aborted)return Object.freeze({status:"PRE_REVIEW_STOPPED",issued:0});
  if(await assertCommissioned()!==true||signal.aborted)return Object.freeze({status:"PRE_REVIEW_HOLD",issued:0});
  const {readProductionPreReviewMaterial}=await import("./production.mjs");
  const material=await readProductionPreReviewMaterial({pool:sourcePool,permit:p,sourceReadTrust:trust});
  if(!material||signal.aborted)return Object.freeze({status:"PRE_REVIEW_ORIGINAL_UNAVAILABLE",issued:0});
  const wire=issue({permit:p,material,authorityWire}),result={status:"PRE_FIELD_PROOF_ISSUED",issued:1,providerCalls:0,databaseWrites:0,scientificPreVerified:false};
  Object.defineProperty(result,"privateProof",{value:wire,enumerable:false});return Object.freeze(result);
 };
}
