/** Independent PRE proof issuance: a genuine separate-lane evidence
 * authority must authenticate its durable readback BEFORE this issuer signs.
 * The native roster publisher/paid worker cannot invent field evidence by
 * hashing the permit or selected ADB value. No new source collection, public
 * artifacts, rights decision, provider request, or permanent source map.
 */
import {createHash,createPublicKey,sign,verify,type KeyObject} from "node:crypto";
import type {PreFeatureInput} from "./preSnapshotBuilder_v3";
import {P5_E_ALLOWED_PRE_FEATURES,type P5EPreField} from "./phase5AmendmentEAsOfFeatureSelectionOffline_v39";
import type {P5Stage14SingleFlightPrePermit} from "./phase5V0079SingleBoundFlightPreWriter_v39";
import type {Phase7CanonicalFieldDisposition} from "./phase7CanonicalFieldParity_v39";
import {isP7StandaloneConditionalT6,phase7SelectedFeatureDigest,verifyPhase7SignedPreFieldProof,type Phase7SignedPreFieldProofWire,type Phase7VerifiedPreFieldProof} from "./phase7SignedPreFieldProof_v39";
import {hashPhase7DurableCandidate} from "./phase7DurableDerivedBundleCandidate_v39";
import {P5_CURRENT_CONDITIONAL_REVIEW_LEAD_SECONDS} from "./phase5ConditionalFidsServiceRecovery_v39";
import {preparePhase7BoundPreFragment,type Phase7BoundPreFragmentInput} from "./phase7PreFragmentTransaction_v39";
const H=/^[a-f0-9]{64}$/;
const digest=(x:unknown):x is string=>typeof x==="string"&&H.test(x)&&!/^([a-f0-9])\1{63}$/.test(x);
const hold=(s:string):never=>{throw Error("HOLD_P7_INDEPENDENT_PRE_ISSUER_"+s);};
const exact=(x:unknown,ks:readonly string[])=>!!x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const clock=(v:string)=>{const t=Date.parse(v);if(!Number.isFinite(t)||new Date(t).toISOString()!==v)hold("CLOCK");return t;};
const fingerprint=(k:KeyObject)=>createHash("sha256").update(k.export({type:"spki",format:"der"})).digest("hex");
const sha=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
const horizonMs={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000} as const;
function bytes(s:unknown,max:number){
 if(typeof s!=="string"||s.length<4||s.length>Math.ceil(max/3)*4||!(/^[A-Za-z0-9+/]+={0,2}$/).test(s))return hold("WIRE_ENCODING");
 const b=Buffer.from(s,"base64");if(b.length>max||b.toString("base64")!==s)hold("WIRE_ENCODING");return b;
}
type Lane="INDEPENDENT_SOURCE_EXACT_LANE"|"PURPOSE_BOUND_REFERENCE_LANE";
type Purpose="independent_research"|"identify"|"link"|"retrieve";
export interface Phase7AuthenticatedLaneReceipt{
 schema:"v39.phase7.independent-pre-lane-readback.v1";
 manifestSha256:string;rightsSha256:string;policySha256:string;permitSha256:string;
 sourceExpiresAtUtc:string;reviewedAtUtc:string;validUntilUtc:string;
 fields:readonly {
  field:P5EPreField;disposition:Lane;purpose:Purpose;fieldReviewSha256:string;
  selectedFeatureSha256:string;durableEvidenceSha256:string;durableReadAtUtc:string;
 }[];
}
/** Real source authority port: independently re-read selected values and the
 * protected, separately signed evidence. A mere asserted set of fields is
 * not a receipt; an empty receipt for present fields is not accepted.
 * This port must be commissioned against the actual lawful lane archive. */
type LaneEvidence={selectedFeatures:readonly PreFeatureInput[];wire:unknown;
 /** Independently reauthenticated actual SOURCE read scope, in memory
  * only. Does not amend a signed wire or activate a new timing policy. */
 minimumReviewLeadSeconds?:number};
export interface Phase7IndependentPreLaneReader{
 readExactLaneEvidence(permit:Readonly<P5Stage14SingleFlightPrePermit>):Promise<LaneEvidence>;
 /** Optional bounded independent exact page: one immutable source read and
  * one signed lane receipt page, never a caller-provided source cache. */
 readExactLaneEvidencePage?(permits:readonly P5Stage14SingleFlightPrePermit[]):Promise<ReadonlyMap<string,LaneEvidence>>;
 readDatabaseClockUtc():Promise<string>;
}
type Settings={
 env:NodeJS.ProcessEnv;policySha256:string;dispositions:readonly Phase7CanonicalFieldDisposition[];
 evidenceAuthorityPublicKey:KeyObject;proofSigningKey:KeyObject;forbiddenSignerFingerprints:readonly string[];
 reader:Phase7IndependentPreLaneReader;
 preservationPolicy?:Pick<Phase7BoundPreFragmentInput,"contract"|"profile"|"dispositions"|"review"|"reviewSha256">;
};
const fieldKeys=["field","disposition","purpose","fieldReviewSha256","selectedFeatureSha256","durableEvidenceSha256","durableReadAtUtc"] as const;
/** A separate authority receipt may be kept in the existing private signed
 * review mailbox. Only bounded digest/clock metadata is permitted. A valid
 * signature never authorizes storing arbitrary provider content. */
export function assertP7IndependentLaneReceiptMetadata(x:unknown): asserts x is Phase7AuthenticatedLaneReceipt{
 const v=x as Phase7AuthenticatedLaneReceipt;
 if(!exact(v,["schema","manifestSha256","rightsSha256","policySha256","permitSha256","sourceExpiresAtUtc","reviewedAtUtc","validUntilUtc","fields"])||
  v.schema!=="v39.phase7.independent-pre-lane-readback.v1"||
  ![v.manifestSha256,v.rightsSha256,v.policySha256,v.permitSha256].every(digest)||
  !Array.isArray(v.fields)||v.fields.length>16)hold("LANE_METADATA");
 const reviewed=clock(v.reviewedAtUtc),until=clock(v.validUntilUtc),expiry=clock(v.sourceExpiresAtUtc),seen=new Set<string>();
 if(reviewed>=until||until>expiry||until-reviewed>86400000)hold("LANE_METADATA_CLOCK");
 for(const f of v.fields){
  if(!exact(f,fieldKeys)||!P5_E_ALLOWED_PRE_FEATURES.includes(f.field)||seen.has(f.field)||
   ![f.fieldReviewSha256,f.selectedFeatureSha256,f.durableEvidenceSha256].every(digest)||
   (f.disposition==="INDEPENDENT_SOURCE_EXACT_LANE"?f.purpose!=="independent_research":
    f.disposition!=="PURPOSE_BOUND_REFERENCE_LANE"||!["identify","link","retrieve"].includes(f.purpose))||
   clock(f.durableReadAtUtc)>reviewed)hold("FIELD_EVIDENCE_OR_PURPOSE");
  seen.add(f.field);
 }
}
export function createPhase7IndependentPreProofPort(d:Settings){
 const {env,policySha256,dispositions,reader}=d;
 if(env.P6_PHASE7_PRE_PROOF_ISSUER_APPROVED!=="1"||env.AERODATABOX_API_KEY||env.RAPIDAPI_KEY||env.AERODATABOX_WEBHOOK_SECRET||
  env.DATABASE_URL||env.V39_DATABASE_RUNTIME_URL||env.P5_V39_OTHER_REST_RESERVE_DATABASE_URL||env.P5_V39_PRE_DATABASE_URL||
  env.P6_PRIVATE_PUBLISHER_DATABASE_URL||env.P6_PHASE7_POST_BUNDLE_WRITER_DATABASE_URL||
  !digest(policySha256)||policySha256!==env.P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256||
  typeof reader?.readExactLaneEvidence!=="function"||typeof reader?.readDatabaseClockUtc!=="function"||
  !Array.isArray(dispositions)||new Set(dispositions.map(x=>x.field)).size!==dispositions.length||
  dispositions.some(x=>!digest(x.reviewSha256)||x.disposition==="LONG_TERM_RIGHTS_REQUIRED"))hold("ISSUER_SCOPE");
 const authority=d.evidenceAuthorityPublicKey,signer=d.proofSigningKey;
 if(authority?.type!=="public"||authority.asymmetricKeyType!=="ed25519"||signer?.type!=="private"||signer.asymmetricKeyType!=="ed25519")hold("KEY_TYPES");
 const fp=fingerprint(authority),proofFp=fingerprint(createPublicKey(signer));
 if(fp===proofFp||fp!==env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256||
  proofFp!==env.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256||
  [...d.forbiddenSignerFingerprints].some(x=>x===fp||x===proofFp))hold("DISTINCT_PINNED_ISSUERS");
 const byField=new Map(dispositions.map(x=>[x.field,x]));
 async function one(p:Readonly<P5Stage14SingleFlightPrePermit>,prepared?:LaneEvidence,pageClock?:string):Promise<{wire:Phase7SignedPreFieldProofWire;sourceExpiresAtMs:number}>{
  const permitSha=hashPhase7DurableCandidate(p);
  if(!digest(permitSha)||p.manifestSha256!==env.V39_P5_MANIFEST_SHA256||p.expectedReviewedSourceRightsSha256!==env.V39_P5_RIGHTS_SHA256||
    !Object.hasOwn(horizonMs,p.horizon))hold("PERMIT_SCOPE");
  const cutoff=clock(p.selectedTNativeUtc)-horizonMs[p.horizon];
  const result=prepared??await reader.readExactLaneEvidence(Object.freeze(structuredClone(p)));
  if(!result||!exact(result.wire,["payloadBase64","signatureBase64"])||!Array.isArray(result.selectedFeatures)||
    result.selectedFeatures.length>16||new Set(result.selectedFeatures.map(f=>f.featureName)).size!==result.selectedFeatures.length)hold("EVIDENCE_WIRE_OR_SELECTION");
  const w=result.wire as {payloadBase64:string;signatureBase64:string},raw=bytes(w.payloadBase64,20000),sig=bytes(w.signatureBase64,64);
  if(sig.length!==64||!verify(null,raw,authority,sig))hold("LANE_SIGNATURE");
  const x:unknown=JSON.parse(raw.toString("utf8"));
  assertP7IndependentLaneReceiptMetadata(x);
  if(!exact(x,["schema","manifestSha256","rightsSha256","policySha256","permitSha256","sourceExpiresAtUtc","reviewedAtUtc","validUntilUtc","fields"])||
   x.schema!=="v39.phase7.independent-pre-lane-readback.v1"||x.manifestSha256!==p.manifestSha256||
   x.rightsSha256!==p.expectedReviewedSourceRightsSha256||x.policySha256!==policySha256||x.permitSha256!==permitSha||
   !Array.isArray(x.fields)||x.fields.length>16||new Set(x.fields.map(f=>f.field)).size!==x.fields.length)hold("EXACT_LANE_RECEIPT");
  const at=pageClock??await reader.readDatabaseClockUtc(),now=clock(at),reviewed=clock(x.reviewedAtUtc),expiry=clock(x.sourceExpiresAtUtc),until=clock(x.validUntilUtc);
  const conditional=p.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE";
  const floor=conditional?P5_CURRENT_CONDITIONAL_REVIEW_LEAD_SECONDS:900;
  const lead=result.minimumReviewLeadSeconds??floor;
  if(!Number.isSafeInteger(lead)||lead<floor||lead>3600||(!conditional&&lead!==floor))hold("EXACT_REVIEW_LEAD_SCOPE");
  if(reviewed>now||now>=until||cutoff<=now+lead*1000||cutoff>until||until>expiry||cutoff-now>86400000||
    until-reviewed>86400000)hold("PROSPECTIVE_LANE_CLOCK");
  const present=result.selectedFeatures.filter(f=>{
   const disp=byField.get(f.featureName as P5EPreField);
   if(!disp)hold("UNREVIEWED_SELECTED_FIELD");
   return f.value!==null&&f.value!==undefined&&disp!.disposition!=="REVIEWED_DERIVED_BUCKET";
  });
  const presentByField=new Map(present.map(f=>[f.featureName,f]));
  if(presentByField.size!==x.fields.length||x.fields.some(e=>!presentByField.has(e.field)))hold("COMPLETE_SEPARATE_LANE_DENOMINATOR");
  for(const e of x.fields){
   const f=presentByField.get(e.field),disp=byField.get(e.field);
   if(!exact(e,fieldKeys)||!f||!disp||e.disposition!==disp.disposition||e.fieldReviewSha256!==disp.reviewSha256||
    !digest(e.durableEvidenceSha256)||e.selectedFeatureSha256!==phase7SelectedFeatureDigest(f)||
    (e.disposition==="INDEPENDENT_SOURCE_EXACT_LANE"?e.purpose!=="independent_research":
     e.disposition!=="PURPOSE_BOUND_REFERENCE_LANE"||!["identify","link","retrieve"].includes(e.purpose))||
    clock(e.durableReadAtUtc)>reviewed||!f.informationAvailableAt||f.informationAvailableAt.getTime()>clock(e.durableReadAtUtc))hold("FIELD_EVIDENCE_OR_PURPOSE");
  }
  // Hash the exact signed independent receipt and its individual scope,
  // not the original provider field alone. The existing writer again
  // checks the actual selected value at its Stage14 transaction clock.
  // Every field binds the same already authenticated receipt and signature.
  // Hash each immutable byte string once rather than once per field.
  const receiptSha256=sha(raw),signatureSha256=sha(sig);
  const proof:Phase7VerifiedPreFieldProof={schema:"v39.phase7.separate-pre-field-proof.v1",
   manifestSha256:p.manifestSha256,rightsSha256:p.expectedReviewedSourceRightsSha256,policySha256,permitSha256:permitSha,
   issuedAtUtc:at,validUntilUtc:new Date(cutoff).toISOString(),fields:x.fields.map(e=>({
    field:e.field,selectedFeatureSha256:e.selectedFeatureSha256,
    independentEvidenceSha256:hashPhase7DurableCandidate({receiptSha256,signatureSha256,field:e.field,evidenceSha256:e.durableEvidenceSha256})}))};
  if(isP7StandaloneConditionalT6(p)){
   // Exact source/field verification above has already authenticated these
   // inputs. Prepare once, before roster signing and Stage14 issuance.
   // Only the commitment enters the existing expiring signed proof.
   const policy=d.preservationPolicy;
   if(!policy||policy.reviewSha256!==policySha256)hold("STANDALONE_PRESERVATION_POLICY");
   const fragment=preparePhase7BoundPreFragment({...policy!,manifestSha256:p.manifestSha256,
    rightsSha256:p.expectedReviewedSourceRightsSha256,queryDigestSha256:p.queryDigestSha256,runDayIndex:p.runDayIndex,
    horizon:p.horizon,selectedNativeTUtc:p.selectedTNativeUtc,cutoffUtc:proof.validUntilUtc,issuedAtUtc:at,
    sourceExpiresAtUtc:x.sourceExpiresAtUtc,features:result.selectedFeatures,separatelyVerifiedFields:proof.fields.map(f=>f.field)},at);
   proof.preparedFragment={packetId:fragment.packetId,rowId:fragment.rowId,packetSha256:fragment.packetSha256};
  }
  const rawProof=Buffer.from(JSON.stringify(proof)),wire={payloadBase64:rawProof.toString("base64"),signatureBase64:sign(null,rawProof,signer).toString("base64")};
  verifyPhase7SignedPreFieldProof(env,p,policySha256,dispositions,wire);
  return Object.freeze({wire:Object.freeze(wire),sourceExpiresAtMs:expiry});
 }
 return Object.freeze({
  async readExactPermitProofs(permits:readonly P5Stage14SingleFlightPrePermit[]){
   if(!Array.isArray(permits)||permits.length<1||permits.length>96)hold("PERMIT_BATCH");
   const keys=permits.map(hashPhase7DurableCandidate);
   if(new Set(keys).size!==keys.length)hold("DUPLICATE_PERMIT");
   const wires=new Map<string,Phase7SignedPreFieldProofWire>();
   if(typeof reader.readExactLaneEvidencePage==="function"){
    const prepared=await reader.readExactLaneEvidencePage(Object.freeze(permits.map(p=>Object.freeze(structuredClone(p)))));
    if(!(prepared instanceof Map)||prepared.size!==keys.length||keys.some(k=>!prepared.has(k)))hold("EXACT_INDEPENDENT_LANE_PAGE");
    const at=await reader.readDatabaseClockUtc();
    let earliestSourceExpiry=Infinity;
    for(let i=0;i<permits.length;i++){
     const issued=await one(permits[i],prepared.get(keys[i])!,at);
     earliestSourceExpiry=Math.min(earliestSourceExpiry,issued.sourceExpiresAtMs);
     wires.set(keys[i],issued.wire);
    }
    const end=clock(await reader.readDatabaseClockUtc());
    // Every wire was signed prospectively against the genuine issuance
    // clock and complete independent evidence above. For a conditional
    // page, the existing publisher MUST authenticate the full exact set,
    // then partition expired/insufficient-lead members at its newer DB
    // clock. An already signed proof with an elapsed prediction cutoff
    // is inert; it cannot issue a task. Do not veto live peers solely
    // because this cutoff elapsed during proof completion.
    // Never return any private wire past the earliest authenticated source
    // expiry. Native/mixed pages keep their complete 900s contract.
    const conditional=permits.every(p=>p.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE");
    if(end<clock(at)||end>=earliestSourceExpiry||
      (!conditional&&permits.some(p=>clock(p.selectedTNativeUtc)-horizonMs[p.horizon]<=end+900000)))
     hold("PAGE_COMPLETION_CLOCK");
   }else{
    // Legacy single evidence reader remains available for exact individual
    // use; autonomous production supplies the independent page port.
    for(let i=0;i<permits.length;i++)wires.set(keys[i],(await one(permits[i])).wire);
   }
   return wires;
  }
 });
}
