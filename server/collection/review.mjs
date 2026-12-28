// Independent, non-paid PRE proof issuer. No publication, reservation,
// credential, queue claim, or scientific authority is created here.
import {createHash,createPublicKey,sign,verify} from "node:crypto";
import {FEATURE_NAMES,PRE_FEATURE_SOURCES,selectedPreFeatureDigest,createPreFieldProofVerifier} from "./pre.mjs";
import {suppliedHere} from "./derived-features.mjs";
import {bindReviewedPreSupplementalConnection} from "./adsb-pre.mjs";
import {captureReviewedPreSupplementalRows,copyBoundedSourceBytes} from "./receipt.mjs";
import {loadPacketBPolicy,researchDigest,buildCanonicalPreFragment} from "./packet.mjs";
import {loadTimingPolicy,timingLeadMs,bindConditionalReviewTiming,conditionalReviewFloorMs} from "./policy.mjs";
const fail=x=>{throw Error("UV022_PRE_REVIEW_"+x)};
const need=(v,x)=>{if(!v)fail(x)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)&&!/^([a-f0-9])\1{63}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const clock=x=>{const t=typeof x==="string"?Date.parse(x):NaN;need(Number.isFinite(t)&&new Date(t).toISOString()===x,"CLOCK");return t};
const fingerprint=k=>hash(k.export({type:"spki",format:"der"}));
const offsets={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
const optionalField=f=>FEATURE_NAMES.includes(f)&&PRE_FEATURE_SOURCES[f]!=="AERODATABOX_FIDS";
const fixedStandalone=p=>p.horizon==="T-6h"&&p.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE"&&p.reviewedStandaloneLaterNoT24&&!p.reviewedT24WitnessReceipt;
const missingFeature=f=>({featureName:f.featureName,value:null,informationAvailableAt:null,source:null,sourceVersion:null});
const evidencePurpose=e=>(e.disposition==="INDEPENDENT_SOURCE_EXACT_LANE"&&e.purpose==="independent_research")||
 (e.disposition==="PURPOSE_BOUND_REFERENCE_LANE"&&["identify","link","retrieve"].includes(e.purpose))||
 (optionalField(e.field)&&e.disposition==="REVIEWED_DERIVED_BUCKET"&&e.purpose==="independent_research");
function decode(s,max){
 need(typeof s==="string"&&s.length>=4&&s.length<=Math.ceil(max/3)*4&&/^[A-Za-z0-9+/]+={0,2}$/.test(s),"WIRE");
 const b=Buffer.from(s,"base64");need(b.length<=max&&b.toString("base64")===s,"WIRE");return b;
}
const receiptKeys=["schema","manifestSha256","rightsSha256","policySha256","permitSha256","sourceExpiresAtUtc","reviewedAtUtc","validUntilUtc","fields"];
const fieldKeys=["field","disposition","purpose","fieldReviewSha256","selectedFeatureSha256","durableEvidenceSha256","durableReadAtUtc"];
// Shared digest-only receipt authentication for both the private archive and
// actual proof issuance. Storage metadata is checked by the archive; actual
// selected features and source identity are checked by the issuer.
function inspectPreLaneReceipt({permit,policySha256,authorityWire,authorityKey}){
 const p=permit;
 need(exact(authorityWire,["payloadBase64","signatureBase64"]),"WIRE");
 const bytes=decode(authorityWire.payloadBase64,20000),signature=decode(authorityWire.signatureBase64,64);
 need(authorityKey?.asymmetricKeyType==="ed25519"&&signature.length===64&&verify(null,bytes,authorityKey,signature),"AUTHORITY_SIGNATURE");
 const r=JSON.parse(bytes.toString("utf8"));
 need(exact(r,receiptKeys)&&r.schema==="v39.phase7.independent-pre-lane-readback.v1"&&[r.manifestSha256,r.rightsSha256,r.policySha256,r.permitSha256].every(sha)&&r.manifestSha256===p.manifestSha256&&r.rightsSha256===p.expectedReviewedSourceRightsSha256&&r.policySha256===policySha256&&r.permitSha256===researchDigest(p)&&Array.isArray(r.fields)&&r.fields.length<=16&&new Set(r.fields.map(f=>f?.field)).size===r.fields.length,"RECEIPT_BINDING");
 const reviewed=clock(r.reviewedAtUtc),valid=clock(r.validUntilUtc),expiry=clock(r.sourceExpiresAtUtc);
 need(reviewed<valid&&valid<=expiry&&valid-reviewed<=86400000,"RECEIPT_CLOCK");
 for(const e of r.fields)need(exact(e,fieldKeys)&&FEATURE_NAMES.includes(e.field)&&[e.fieldReviewSha256,e.selectedFeatureSha256,e.durableEvidenceSha256].every(sha)&&evidencePurpose(e)&&clock(e.durableReadAtUtc)<=reviewed,"FIELD_EVIDENCE");
 return {receipt:r,bytes,signature,reviewed,valid,expiry};
}
export function authenticatePreLaneReceipt({now,...input}){
 const inspected=inspectPreLaneReceipt(input);
 need(Number.isSafeInteger(now)&&inspected.reviewed<=now&&now<inspected.valid,"RECEIPT_CLOCK");
 return inspected;
}
// Prepared standalone packets are immutable across separate issuer, writer
// and attestation clocks. Position age is calculated at actual issue and
// cannot be reused at a different clock. Stable signed fields can be
// reconstructed; stale or changed evidence must still fail exact readback.
const preparedSupplementalField=f=>optionalField(f)&&f!=="prior_aircraft_adsb_position_age_seconds";
export function selectReviewedSupplementalReadFields({permit,policySha256,authorityWire,authorityKey,allowPreparedSupplemental=false}){
 const {receipt:r}=inspectPreLaneReceipt({permit,policySha256,authorityWire,authorityKey});
 if(fixedStandalone(permit)&&!allowPreparedSupplemental)return [];
 return FEATURE_NAMES.filter(f=>optionalField(f)&&(!fixedStandalone(permit)||preparedSupplementalField(f))&&r.fields.some(e=>e.field===f));
}
// The two independent signing identities must also be distinct from the
// existing day/query/later/POST reviewer identities. The caller supplies
// independently pinned configuration, never provider-derived pins.
export function createPreReviewIssuer({policy:input,policySha256,timingPolicyBytes,timingPolicySha256,authorityPublicKeyPem,authorityFingerprintSha256,proofSigningKey,proofReviewerFingerprintSha256,forbiddenSignerFingerprints,prospectiveConditionalReview,activeDailyPolicySha256,conditionalProtocolSha256,allowPreparedSupplemental=false}){
 const policy=loadPacketBPolicy(input,policySha256),timing=loadTimingPolicy(timingPolicyBytes,timingPolicySha256);
 need(policy.review.manifestSha256===timing.manifestSha256&&policy.dispositions.every(x=>x.disposition!=="LONG_TERM_RIGHTS_REQUIRED"),"POLICY_SCOPE");
 need(typeof authorityPublicKeyPem==="string"&&authorityPublicKeyPem.startsWith("-----BEGIN PUBLIC KEY-----")&&authorityPublicKeyPem.length<=4096&&sha(authorityFingerprintSha256)&&sha(proofReviewerFingerprintSha256)&&Array.isArray(forbiddenSignerFingerprints)&&forbiddenSignerFingerprints.length===4&&forbiddenSignerFingerprints.every(sha)&&new Set(forbiddenSignerFingerprints).size===4,"SIGNER_SCOPE");
 const authority=createPublicKey(authorityPublicKeyPem),proofPublic=proofSigningKey?.type==="private"?createPublicKey(proofSigningKey):null;
 need(authority.asymmetricKeyType==="ed25519"&&proofSigningKey?.asymmetricKeyType==="ed25519"&&proofPublic&&fingerprint(authority)===authorityFingerprintSha256&&fingerprint(proofPublic)===proofReviewerFingerprintSha256&&new Set([...forbiddenSignerFingerprints,authorityFingerprintSha256,proofReviewerFingerprintSha256]).size===6,"DISTINCT_SIGNERS");
 const checkProof=createPreFieldProofVerifier({policySha256,reviewerPublicKeyPem:proofPublic.export({type:"spki",format:"pem"}).toString(),reviewerFingerprintSha256:proofReviewerFingerprintSha256});
 const dispositions=new Map(policy.dispositions.map(d=>[d.field,d]));
 let transition=null,transitionInvalid=false;
 try{transition=bindConditionalReviewTiming(prospectiveConditionalReview,{manifestSha256:policy.review.manifestSha256,rightsSha256:policy.review.rightsSha256,protocolSha256:conditionalProtocolSha256,activePolicyCommitmentSha256:activeDailyPolicySha256})}catch{transitionInvalid=true;}
 return ({permit,material,authorityWire})=>{
  const p=structuredClone(permit),permitSha256=researchDigest(p);
  need(p&&Object.hasOwn(offsets,p.horizon)&&p.manifestSha256===policy.review.manifestSha256&&p.expectedReviewedSourceRightsSha256===policy.review.rightsSha256&&typeof material?.buildAt==="function"&&Number.isSafeInteger(material.plannedRequestMs),"PERMIT_SCOPE");
  const at=material.observedAtUtc,now=clock(at),cutoff=clock(p.selectedTNativeUtc)-offsets[p.horizon];
  const selected=material.buildAt(at),s=selected?.scope;let features=selected?.features;
  need(s&&s.manifestSha256===p.manifestSha256&&s.rightsSha256===p.expectedReviewedSourceRightsSha256&&s.queryDigestSha256===p.queryDigestSha256&&s.populationQueryId===p.expectedSourcePopulationQueryId&&s.sourceResponseSha256===p.expectedSourceResponseSha256&&s.flightInstanceId===p.flightInstanceId&&s.horizon===p.horizon&&s.runDayIndex===p.runDayIndex&&s.selectedNativeTUtc===p.selectedTNativeUtc&&clock(s.cutoffUtc)===cutoff&&s.issuedAtUtc===at,"MATERIAL_BINDING");
  const expiry=clock(s.sourceExpiresAtUtc),configuredLead=timingLeadMs({manifestSha256:p.manifestSha256,timingPolicySha256,plannedRequestMs:material.plannedRequestMs,horizon:p.horizon},timing,now);
  const conditional=p.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE";
  if(conditional)need(!transitionInvalid,"CONDITIONAL_TIMING_PROFILE_INVALID");
  const floor=conditional?conditionalReviewFloorMs(transition,{manifestSha256:p.manifestSha256,rightsSha256:p.expectedReviewedSourceRightsSha256,protocolSha256:p.reviewedProtocolAmendmentSha256,runDayIndex:p.runDayIndex,reviewedAtMs:now,plannedRequestMs:material.plannedRequestMs}):0;
  need(configuredLead!==null&&Math.min(cutoff,expiry)-now>Math.max(configuredLead,floor),"TIMING_SCOPE");
  need(Array.isArray(features)&&features.length<=16&&features.every(f=>FEATURE_NAMES.includes(f?.featureName))&&new Set(features.map(f=>f.featureName)).size===features.length,"FEATURE_SELECTION");
  const {receipt:r,bytes,signature,reviewed,valid}=authenticatePreLaneReceipt({permit:p,policySha256,authorityWire,authorityKey:authority,now});
  need(r.permitSha256===permitSha256&&r.sourceExpiresAtUtc===s.sourceExpiresAtUtc,"RECEIPT_BINDING");
  // Retain the installed receipt lifetime semantics. Earlier-expiry
  // alternatives require compatible prospective publication/SQL adoption.
  need(reviewed<=now&&now<valid&&cutoff<=valid&&valid<=expiry&&valid-reviewed<=86400000&&cutoff-now<=86400000,"RECEIPT_CLOCK");
  // Base reference/exact evidence is mandatory. Optional observations
  // survive individually only when the signed receipt matches their bytes.
  // A commissioned supplemental reader may supply stable standalone fields.
  // Exact prepared bytes remain binding across writer and detached reader.
  const base=features.filter(f=>!optionalField(f.featureName)&&f.value!==null&&f.value!==undefined&&dispositions.get(f.featureName).disposition!=="REVIEWED_DERIVED_BUCKET");
  const baseEvidence=r.fields.filter(e=>!optionalField(e.field));
  need(base.length===baseEvidence.length&&base.every(f=>baseEvidence.some(e=>e.field===f.featureName)),"COMPLETE_SEPARATE_EVIDENCE");
  const matches=(e,f)=>{
   const d=dispositions.get(e?.field);
   return !!(exact(e,fieldKeys)&&f&&d&&e.disposition===d.disposition&&e.fieldReviewSha256===d.reviewSha256&&
    sha(e.durableEvidenceSha256)&&evidencePurpose(e)&&e.selectedFeatureSha256===selectedPreFeatureDigest(f)&&
    clock(e.durableReadAtUtc)<=reviewed&&f.informationAvailableAt.getTime()<=clock(e.durableReadAtUtc));
  };
  for(const e of baseEvidence)need(matches(e,base.find(f=>f.featureName===e.field)),"FIELD_EVIDENCE");
  const selectedEvidence=[...baseEvidence];
  features=features.map(f=>{
   if(!optionalField(f.featureName)||f.value===null||f.value===undefined)return f;
   if(fixedStandalone(p)&&(!allowPreparedSupplemental||!preparedSupplementalField(f.featureName)))return missingFeature(f);
   const e=r.fields.find(x=>x.field===f.featureName);
   try{
    if(e&&f.source===PRE_FEATURE_SOURCES[f.featureName]&&matches(e,f)){
     selectedEvidence.push(e);return f;
    }
   }catch{/* Optional malformed evidence is local missingness. */}
   return missingFeature(f);
  });
  // Use the actual Packet B representation, not a second dictionary or
  // inferred complete feature set. Missing optional fields stay missing.
  const draft=buildCanonicalPreFragment(policy,{...s,transformedAtUtc:at},features,{separatelyVerifiedFields:selectedEvidence.filter(e=>e.disposition!=="REVIEWED_DERIVED_BUCKET").map(e=>e.field)});
  need(draft.fullParityCandidate,"FIELD_PARITY");
  const proof={schema:"v39.phase7.separate-pre-field-proof.v1",manifestSha256:p.manifestSha256,rightsSha256:p.expectedReviewedSourceRightsSha256,policySha256,permitSha256,issuedAtUtc:at,validUntilUtc:new Date(cutoff).toISOString(),fields:selectedEvidence.map(e=>({field:e.field,selectedFeatureSha256:e.selectedFeatureSha256,independentEvidenceSha256:researchDigest({receiptSha256:hash(bytes),signatureSha256:hash(signature),field:e.field,evidenceSha256:e.durableEvidenceSha256})}))};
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
export function createProductionPreReviewer({sourcePool,sourceReadTrust,signal,assertCommissioned,readExactSignedLaneReceipt,readReviewedSupplemental,reviewedSupplementalSources,...config}){
 need(typeof sourcePool?.connect==="function"&&typeof signal?.aborted==="boolean"&&typeof assertCommissioned==="function"&&typeof readExactSignedLaneReceipt==="function"&&sourceReadTrust?.manifestSha256===config.policy?.review?.manifestSha256&&sourceReadTrust?.rightsSha256===config.policy?.review?.rightsSha256,"PRODUCTION_SCOPE");
 const trust=structuredClone(sourceReadTrust);
 let supplementalReader;try{supplementalReader=bindReviewedPreSupplementalConnection({readReviewedSupplemental,reviewedSupplementalSources})}catch{/* Optional configuration cannot veto base review. */}
 // Existing owner commissioning and configured independent reader are
 // required. No new signing authority, source request or policy override.
 const allowPreparedSupplemental=typeof supplementalReader==="function";
 // Inputs worked out from the original itself need no separate reader.
 const issue=createPreReviewIssuer({...config,conditionalProtocolSha256:trust.conditionalProtocolSha256,allowPreparedSupplemental:true});
 const authorityKey=createPublicKey(config.authorityPublicKeyPem);
 return async (permit,reviewNotAfterMs=null)=>{
  need(reviewNotAfterMs===null||Number.isSafeInteger(reviewNotAfterMs)&&reviewNotAfterMs>0,"PRODUCTION_ROSTER_FENCE");
  const p=structuredClone(permit);
  if(signal.aborted||await assertCommissioned()!==true)return Object.freeze({status:"PRE_REVIEW_HOLD",issued:0});
  const authorityWire=await readExactSignedLaneReceipt(structuredClone(p));
  if(signal.aborted)return Object.freeze({status:"PRE_REVIEW_STOPPED",issued:0});
  if(await assertCommissioned()!==true||signal.aborted)return Object.freeze({status:"PRE_REVIEW_HOLD",issued:0});
  // Authenticate exact authority bytes BEFORE optional source access.
  // The actual DB clock is checked again by the issuer after original read.
  const wanted=selectReviewedSupplementalReadFields({permit:p,policySha256:config.policySha256,
   authorityWire,authorityKey,allowPreparedSupplemental:true}).filter(f=>supplementalReader||!suppliedHere(f));
  const {readProductionPreReviewMaterial}=await import("./production.mjs");
  let supplemental=[];
  if(wanted.length){
   // S201: an outage is not absence. A signed reviewed field can be read only
   // through the configured reader. A missing reader, a thrown read, or a
   // partial or malformed source result refuses this member with no proof, so
   // no proof certifies an outage as absence. Other members are unaffected.
   // A reader that answers with no row for the field is genuine absence.
   const refused=Object.freeze({status:"PRE_REVIEW_SUPPLEMENTAL_UNAVAILABLE",issued:0});
   if(!supplementalReader)return refused;
   try{
    const claim=Object.freeze({flightInstanceId:p.flightInstanceId,selectedNativeTUtc:p.selectedTNativeUtc,
     manifestSha256:p.manifestSha256,rightsSha256:p.expectedReviewedSourceRightsSha256,horizon:p.horizon,
     cutoffUtc:new Date(clock(p.selectedTNativeUtc)-offsets[p.horizon]).toISOString()});
    const values=await supplementalReader({claim,permit:structuredClone(p),fieldNames:wanted,signal});
    const captured=captureReviewedPreSupplementalRows(values,wanted);
    if(captured.unavailable!==0)return refused;
    supplemental=captured.receipts;
   }catch{
    return signal.aborted?Object.freeze({status:"PRE_REVIEW_STOPPED",issued:0}):refused;
   }
  }
  if(signal.aborted)return Object.freeze({status:"PRE_REVIEW_STOPPED",issued:0});
  if(await assertCommissioned()!==true||signal.aborted)return Object.freeze({status:"PRE_REVIEW_HOLD",issued:0});
  const material=await readProductionPreReviewMaterial({pool:sourcePool,permit:p,sourceReadTrust:trust,supplemental});
  if(!material||signal.aborted)return Object.freeze({status:"PRE_REVIEW_ORIGINAL_UNAVAILABLE",issued:0});
  // The actual original read may finish after owner revocation. No signature on stale admission.
  if(await assertCommissioned()!==true||signal.aborted)return Object.freeze({status:"PRE_REVIEW_HOLD",issued:0});
  if(reviewNotAfterMs!==null&&clock(material.observedAtUtc)>=reviewNotAfterMs)return Object.freeze({status:"PRE_REVIEW_ROSTER_EXPIRED",issued:0});
  const wire=issue({permit:p,material,authorityWire}),result={status:"PRE_FIELD_PROOF_ISSUED",issued:1,providerCalls:0,databaseWrites:0,scientificPreVerified:false};
  Object.defineProperty(result,"privateProof",{value:wire,enumerable:false});return Object.freeze(result);
 };
}

 // Exact signed roster selection and independent proof issuance only.
 // Existing proof (including an invalid or unverified retained row)
 // never authorizes replacing it. An archive read failure is not absence.
 // Each independent member is evaluated with its existing evidence;
 // no shared scientific write, paid request, or automatic publication.
 export async function issueReviewedPreProofBatch({input,scope,readExistingProof,readExistingProofBatch,reviewer,assertCommissioned,signal,limit}){
  need(typeof input?.readReviewedEntries==="function"&&typeof input?.authenticatePacket==="function"&&(typeof readExistingProof==="function"||typeof readExistingProofBatch==="function")&&typeof reviewer==="function"&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean"&&Number.isSafeInteger(limit)&&limit>=1&&limit<=96,"REVIEW_SWEEP_SCOPE");
  const result={status:"PRE_REVIEW_SWEEP_COMPLETE",selected:0,processed:0,issued:0,alreadyVerified:0,unverified:0,rejected:0,providerCalls:0,databaseWrites:0,scientificPreVerified:false},wires=[];
  const finish=status=>{result.status=status;Object.defineProperty(result,"privateProofs",{value:Object.freeze(wires),enumerable:false});return Object.freeze(result)};
  if(signal.aborted)return finish("PRE_REVIEW_STOPPED");
  try{if(await assertCommissioned()!==true||signal.aborted)return finish("PRE_REVIEW_HOLD")}
  catch{return finish("PRE_REVIEW_COMMISSIONING_UNAVAILABLE")}
  let entries;try{entries=await input.readReviewedEntries({limit,signal})}catch{return finish("PRE_REVIEW_ROSTER_UNAVAILABLE")}
  need(Array.isArray(entries)&&entries.length<=limit,"REVIEW_SWEEP_COUNT");result.selected=entries.length;
  const {readProductionEnrollmentPacket}=await import("./production.mjs");
  const eligible=new Map(),conflicts=new Set();
  for(const e of entries){
   try{
    const bytes=copyBoundedSourceBytes(e?.bytes,1048576),packetSha256=e?.packetSha256;
    need(bytes,"REVIEW_SWEEP_ENROLLMENT_BYTES");
    const x=await readProductionEnrollmentPacket({bytes,packetSha256},scope,packet=>input.authenticatePacket(packet)),p=JSON.parse(bytes.toString("utf8"));
    need(Number.isSafeInteger(x.reviewNotAfterMs)&&x.reviewNotAfterMs>0,"REVIEW_SWEEP_ROSTER_FENCE");
    if(conflicts.has(x.key)){result.rejected++;continue}
    if(eligible.has(x.key)){
     if(eligible.get(x.key).x.packetSha256!==x.packetSha256){eligible.delete(x.key);conflicts.add(x.key);result.rejected+=2}else result.rejected++;
     continue;
    }
    eligible.set(x.key,{x,p});
   }catch{result.rejected++}
  }
  // One authenticated bounded archive snapshot rather than N TLS/catalog
  // checkouts. No missing map entry or failed batch permits reissuance.
  const missing=[...eligible.values()].filter(({p})=>!Object.hasOwn(p,"phase7FieldProof"));
  let presence=null;
  if(typeof readExistingProofBatch==="function"&&missing.length&&!signal.aborted){
   try{
    const result=await readExistingProofBatch(missing.map(({p})=>structuredClone(p.prePermit)),signal);
    presence=result instanceof Map?result:new Map();
   }catch{presence=new Map()}
  }
  for(const {x,p} of missing){
   if(signal.aborted)break;
   try{if(await assertCommissioned()!==true||signal.aborted)return finish("PRE_REVIEW_HOLD")}
   catch{return finish("PRE_REVIEW_COMMISSIONING_UNAVAILABLE")}
   result.processed++;
   if(presence!==null){
    const state=presence.get(researchDigest(p.prePermit));
    if(state==="VERIFIED"){result.alreadyVerified++;continue}
    if(state!=="ABSENT"){result.unverified++;continue}
   }else{
    let prior;try{prior=await readExistingProof(structuredClone(p.prePermit))}catch{result.unverified++;continue}
    if(prior!==null){if(prior!==undefined)result.alreadyVerified++;else result.unverified++;continue}
   }
   if(signal.aborted)break;
   try{
    const issued=await reviewer(structuredClone(p.prePermit),Math.min(x.reviewNotAfterMs,x.cutoff));
    if(issued?.status==="PRE_FIELD_PROOF_ISSUED"&&issued.issued===1&&issued.privateProof&&!signal.aborted){wires.push(Object.freeze({kind:"PRE_PROOF",permit:structuredClone(p.prePermit),wire:issued.privateProof}));result.issued++}
    else result.unverified++;
   }catch{result.unverified++}
  }
  return finish(signal.aborted?"PRE_REVIEW_STOPPED":result.unverified||result.rejected?"PRE_REVIEW_SWEEP_PARTIAL":entries.length?"PRE_REVIEW_SWEEP_COMPLETE":"NO_DUE_WORK");
 }
