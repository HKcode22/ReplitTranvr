import {describe,it,expect} from "vitest";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {attachPhase7SignedProofBeforeRoster,phase7SelectedFeatureDigest,verifyPhase7SignedPreFieldProof,verifyPhase7SelectedFieldProofs} from "../server/lib/disruption/phase7SignedPreFieldProof_v39";
import {hashPhase7DurableCandidate} from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
import {partitionP7VerifiedProofClock} from "../server/lib/disruption/phase7IndependentPreProofPublication_v39.mjs";
import type {P5Stage14SingleFlightPrePermit} from "../server/lib/disruption/phase5V0079SingleBoundFlightPreWriter_v39";
import type {Phase7CanonicalFieldDisposition} from "../server/lib/disruption/phase7CanonicalFieldParity_v39";
const h=(s:string)=>createHash("sha256").update(s).digest("hex");
function fixture(){
 const p={manifestSha256:h("manifest"),expectedReviewedSourceRightsSha256:h("rights"),horizon:"T-6h",selectedTNativeUtc:"2027-01-02T12:00:00.000Z"} as P5Stage14SingleFlightPrePermit;
 const policy=h("policy"),{privateKey,publicKey}=generateKeyPairSync("ed25519");
 const env={P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:policy,P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:h2(publicKey.export({type:"spki",format:"der"})),
 P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(publicKey.export({type:"spki",format:"pem"})).toString("base64")};
 const feature={featureName:"origin_icao",value:"WSSS",source:"AERODATABOX_FIDS",sourceVersion:"synthetic",informationAvailableAt:new Date("2027-01-02T05:00:00.000Z")};
 const dispositions:Phase7CanonicalFieldDisposition[]=[{field:"origin_icao",disposition:"PURPOSE_BOUND_REFERENCE_LANE",outputField:null,reviewSha256:h("rights scope")}];
 const proof={schema:"v39.phase7.separate-pre-field-proof.v1",manifestSha256:p.manifestSha256,rightsSha256:p.expectedReviewedSourceRightsSha256,policySha256:policy,permitSha256:hashPhase7DurableCandidate(p),issuedAtUtc:"2027-01-02T05:15:00.000Z",validUntilUtc:"2027-01-02T06:00:00.000Z",fields:[{field:"origin_icao",selectedFeatureSha256:phase7SelectedFeatureDigest(feature),independentEvidenceSha256:h("independent fixture")} ]};
 const wire=(x:unknown)=>{const b=Buffer.from(JSON.stringify(x));return {payloadBase64:b.toString("base64"),signatureBase64:sign(null,b,privateKey).toString("base64")}};
 return {p,policy,env,feature,dispositions,proof,wire,privateKey,publicKey};
}
function h2(b:Buffer){return createHash("sha256").update(b).digest("hex")}
describe("signed exact PRE separate-lane field proof",()=>{
 it("binds private proof to signer, permit, selected values and actual DB clock",()=>{
  const f=fixture(),v=verifyPhase7SignedPreFieldProof(f.env,f.p,f.policy,f.dispositions,f.wire(f.proof));
  expect(verifyPhase7SelectedFieldProofs(v,[f.feature],"2027-01-02T05:59:00.000Z","2027-01-02T09:00:00.000Z")).toEqual(["origin_icao"]);
  expect(()=>verifyPhase7SelectedFieldProofs(v,[{...f.feature,value:"YSSY"}],"2027-01-02T05:59:00.000Z","2027-01-02T09:00:00.000Z")).toThrow("SELECTED_VALUE_DRIFT");
  expect(()=>verifyPhase7SelectedFieldProofs(v,[f.feature],"2027-01-02T06:00:00.000Z","2027-01-02T09:00:00.000Z")).toThrow("PROOF_WINDOW");
 });
 it("attaches only genuine exact proof bytes before roster signing, without public receipt leakage",()=>{
  const f=fixture(),packet={schema:"synthetic",prePermit:f.p};
  const packetBytes=Buffer.from(JSON.stringify(packet)),packetSha256=h2(packetBytes),p={packet,packetBytes,packetSha256};
  const wire=f.wire(f.proof),out=attachPhase7SignedProofBeforeRoster(p,f.env,f.policy,f.dispositions,wire);
  expect(out.packetSha256).not.toBe(packetSha256);
  expect(out.packetSha256).toBe(h2(out.packetBytes));
  expect(JSON.parse(out.packetBytes.toString("utf8"))).toEqual({...packet,phase7FieldProof:wire});
  expect(out.packet.prePermit).toEqual(f.p);
  expect(JSON.stringify(out)).not.toContain("payloadBase64");
  expect(()=>attachPhase7SignedProofBeforeRoster({...p,packetBytes:Buffer.from("tampered")},f.env,f.policy,f.dispositions,wire)).toThrow("UNSIGNED_COMPLETION_BYTES");
  expect(()=>attachPhase7SignedProofBeforeRoster(p,f.env,f.policy,f.dispositions,{})).toThrow("PROTECTED_TRUST");
 });
 it("refuses wrong signer, permit, unsigned field and proof beyond cutoff",()=>{
  const f=fixture(),w=f.wire(f.proof);
  expect(()=>verifyPhase7SignedPreFieldProof({...f.env,P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:h("wrong")},f.p,f.policy,f.dispositions,w)).toThrow("SIGNATURE");
  expect(()=>verifyPhase7SignedPreFieldProof(f.env,{...f.p,selectedTNativeUtc:"2027-01-02T13:00:00.000Z"},f.policy,f.dispositions,w)).toThrow("EXACT_PERMIT");
  expect(()=>verifyPhase7SignedPreFieldProof(f.env,f.p,f.policy,[],w)).toThrow("FIELD_SCOPE");
  expect(()=>verifyPhase7SignedPreFieldProof(f.env,f.p,f.policy,f.dispositions,f.wire({...f.proof,validUntilUtc:"2027-01-02T06:00:00.001Z"}))).toThrow("PROSPECTIVE_WINDOW");
 });
});

import {createPhase7IndependentPreProofPort,type Phase7AuthenticatedLaneReceipt} from "../server/lib/disruption/phase7IndependentPreProofIssuer_v39";
describe("independent source-lane receipt into exact PRE proof",()=>{
 function setup(){
  const f=fixture(),lane=generateKeyPairSync("ed25519"),laneFp=h2(lane.publicKey.export({type:"spki",format:"der"}));
  const env={...f.env,V39_P5_MANIFEST_SHA256:f.p.manifestSha256,V39_P5_RIGHTS_SHA256:f.p.expectedReviewedSourceRightsSha256,
   P6_PHASE7_PRE_PROOF_ISSUER_APPROVED:"1",P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:laneFp};
  const receipt:Phase7AuthenticatedLaneReceipt={schema:"v39.phase7.independent-pre-lane-readback.v1",
   manifestSha256:f.p.manifestSha256,rightsSha256:f.p.expectedReviewedSourceRightsSha256,
   policySha256:f.policy,permitSha256:hashPhase7DurableCandidate(f.p),sourceExpiresAtUtc:"2027-01-02T09:00:00.000Z",
   reviewedAtUtc:"2027-01-02T05:10:00.000Z",validUntilUtc:"2027-01-02T06:00:00.000Z",
   fields:[{field:"origin_icao",disposition:"PURPOSE_BOUND_REFERENCE_LANE",purpose:"link",fieldReviewSha256:f.dispositions[0].reviewSha256,
    selectedFeatureSha256:phase7SelectedFeatureDigest(f.feature),durableEvidenceSha256:h("independent durable evidence"),durableReadAtUtc:"2027-01-02T05:05:00.000Z"}]};
  const signed=(v:unknown,key=lane.privateKey)=>{const b=Buffer.from(JSON.stringify(v));return {payloadBase64:b.toString("base64"),signatureBase64:sign(null,b,key).toString("base64")}};
  const reader=(v:unknown=receipt,features=[f.feature],key=lane.privateKey)=>({
   readExactLaneEvidence:async()=>({selectedFeatures:features,wire:signed(v,key)}),
   readDatabaseClockUtc:async()=>"2027-01-02T05:15:00.000Z"});
  const args={env,policySha256:f.policy,dispositions:f.dispositions,evidenceAuthorityPublicKey:lane.publicKey,
   proofSigningKey:f.privateKey,forbiddenSignerFingerprints:[],reader:reader()};
  return {f,env,lane,receipt,reader,args};
 }
 it("produces the existing exact PRE proof wire from independently authenticated lane readback",async()=>{
  const x=setup(),port=createPhase7IndependentPreProofPort(x.args),w=await port.readExactPermitProofs([x.f.p]);
  const proof=verifyPhase7SignedPreFieldProof(x.env,x.f.p,x.f.policy,x.f.dispositions,w.get(hashPhase7DurableCandidate(x.f.p)));
  expect(verifyPhase7SelectedFieldProofs(proof,[x.f.feature],"2027-01-02T05:59:00.000Z","2027-01-02T09:00:00.000Z")).toEqual(["origin_icao"]);
  expect(proof.fields[0].independentEvidenceSha256).not.toBe(x.receipt.fields[0].durableEvidenceSha256);
  await expect(port.readExactPermitProofs([x.f.p,x.f.p])).rejects.toThrow("DUPLICATE_PERMIT");
 });
 it("S008/S037: reuses the authenticated receipt digest without changing any exact per-field proof commitment",async()=>{
  const x=setup();
  const second={...x.f.feature,featureName:"destination_icao",value:"YSSY"};
  const disposition:Phase7CanonicalFieldDisposition={...x.f.dispositions[0],field:"destination_icao",reviewSha256:h("second rights scope")};
  const dispositions=[...x.f.dispositions,disposition],receipt:Phase7AuthenticatedLaneReceipt={...x.receipt,fields:[...x.receipt.fields,{...x.receipt.fields[0],field:"destination_icao",fieldReviewSha256:disposition.reviewSha256,selectedFeatureSha256:phase7SelectedFeatureDigest(second),durableEvidenceSha256:h("second independent evidence")}]};
  const lane=await x.reader(receipt,[x.f.feature,second]).readExactLaneEvidence();
  const reader={...x.reader(),readExactLaneEvidence:async()=>lane};
  const port=createPhase7IndependentPreProofPort({...x.args,dispositions,reader});
  const result=await port.readExactPermitProofs([x.f.p]);
  const proof=verifyPhase7SignedPreFieldProof(x.env,x.f.p,x.f.policy,dispositions,result.get(hashPhase7DurableCandidate(x.f.p)));
  const receiptSha256=h2(Buffer.from(lane.wire.payloadBase64,"base64")),signatureSha256=h2(Buffer.from(lane.wire.signatureBase64,"base64"));
  expect(proof.fields.map(f=>f.independentEvidenceSha256)).toEqual(receipt.fields.map(e=>hashPhase7DurableCandidate({receiptSha256,signatureSha256,field:e.field,evidenceSha256:e.durableEvidenceSha256})));
  const missing=createPhase7IndependentPreProofPort({...x.args,dispositions,reader:{...reader,readExactLaneEvidence:async()=>({...lane,selectedFeatures:[second]})}});
  await expect(missing.readExactPermitProofs([x.f.p])).rejects.toThrow("COMPLETE_SEPARATE_LANE_DENOMINATOR");
 });
 it("issues a bounded exact page using one independent page read and two fresh completion clocks, with no per-permit SQL fallback",async()=>{
  const x=setup(),p2={...x.f.p,flightInstanceId:"leg:second-synthetic"};
  const permits=[x.f.p,p2],keys=permits.map(hashPhase7DurableCandidate);
  let pages=0,clocks=0;
  // The fixture reader's signature wire is asynchronous. Construct the exact
  // signed map before invocation using the real independent key.
  const signed=new Map<string,{selectedFeatures:typeof x.f.feature[];wire:unknown}>();
  for(const k of keys)signed.set(k,await x.reader({...x.receipt,permitSha256:k}).readExactLaneEvidence());
  const actual=createPhase7IndependentPreProofPort({...x.args,reader:{
   async readExactLaneEvidence(){throw Error("MUST_NOT_REQUERY_SINGLE");},
   async readExactLaneEvidencePage(p){pages++;expect(p.map(hashPhase7DurableCandidate)).toEqual(keys);return signed;},
   readDatabaseClockUtc:async()=>{clocks++;return "2027-01-02T05:15:00.000Z";}
  }});
  const wires=await actual.readExactPermitProofs(permits);
  expect(wires.size).toBe(2);expect(pages).toBe(1);expect(clocks).toBe(2);
  for(const [i,k] of keys.entries())expect(verifyPhase7SignedPreFieldProof(x.env,permits[i],x.f.policy,x.f.dispositions,wires.get(k)).permitSha256).toBe(k);
  const bad=createPhase7IndependentPreProofPort({...x.args,reader:{...x.reader(),readExactLaneEvidencePage:async()=>new Map([[keys[0],signed.get(keys[0])!]])}});
  await expect(bad.readExactPermitProofs(permits)).rejects.toThrow("EXACT_INDEPENDENT_LANE_PAGE");
 });
 it("F026: a prospectively issued conditional proof losing lead at completion cannot veto a still-live peer",async()=>{
  const x=setup();
  for(const mode of ["conditional","native","mixed","initial-lead","cutoff","all-cutoffs","source-expired","regressed","bad-peer"]){
   const first={...x.f.p,...(mode==="native"?{}:{identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE" as const})};
   const second={...x.f.p,flightInstanceId:"leg:second-synthetic",selectedTNativeUtc:mode==="cutoff"?"2027-01-02T12:30:00.000Z":"2027-01-02T12:02:00.000Z",
    ...(mode==="native"||mode==="mixed"?{}:{identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE" as const})};
   const permits=[first,second],keys=permits.map(hashPhase7DurableCandidate);
   const signed=new Map<string,Awaited<ReturnType<ReturnType<typeof x.reader>["readExactLaneEvidence"]>>>();
   for(const [i,k] of keys.entries())signed.set(k,await x.reader({...x.receipt,permitSha256:k,
    validUntilUtc:i===0?"2027-01-02T06:00:00.000Z":mode==="cutoff"?"2027-01-02T06:30:00.000Z":"2027-01-02T06:02:00.000Z"},
    [x.f.feature],mode==="bad-peer"&&i===0?x.f.privateKey:x.lane.privateKey).readExactLaneEvidence());
   let reads=0;
   const actual=createPhase7IndependentPreProofPort({...x.args,reader:{
    async readExactLaneEvidence(){throw Error("MUST_NOT_REQUERY_SINGLE");},
    async readExactLaneEvidencePage(){return signed;},
    readDatabaseClockUtc:async()=>++reads===1?(mode==="initial-lead"?"2027-01-02T05:45:00.000Z":"2027-01-02T05:15:00.000Z"):
     mode==="cutoff"?"2027-01-02T06:00:00.000Z":mode==="all-cutoffs"?"2027-01-02T06:02:00.000Z":
     mode==="source-expired"?"2027-01-02T09:00:00.000Z":mode==="regressed"?"2027-01-02T05:14:59.000Z":"2027-01-02T05:45:00.000Z"
   }});
   if(!["conditional","cutoff","all-cutoffs"].includes(mode)){
    await expect(actual.readExactPermitProofs(permits)).rejects.toThrow(mode==="initial-lead"?"PROSPECTIVE_LANE_CLOCK":mode==="bad-peer"?"LANE_SIGNATURE":"PAGE_COMPLETION_CLOCK");
    continue;
   }
   const wires=await actual.readExactPermitProofs(permits);
   expect(wires.size).toBe(2);expect(reads).toBe(2);
   const verified=permits.map((p,i)=>({key:keys[i],horizon:p.horizon,selectedTNativeUtc:p.selectedTNativeUtc,
    proof:verifyPhase7SignedPreFieldProof(x.env,p,x.f.policy,x.f.dispositions,wires.get(keys[i]))}));
   expect(verified.every(r=>r.proof.issuedAtUtc==="2027-01-02T05:15:00.000Z")).toBe(true);
   const fresh=mode==="cutoff"?"2027-01-02T06:00:00.000Z":mode==="all-cutoffs"?"2027-01-02T06:02:00.000Z":"2027-01-02T05:45:00.000Z";
   expect(partitionP7VerifiedProofClock(verified,fresh)).toMatchObject(mode==="conditional"?{
    eligibleKeys:[keys[1]],heldCount:1,expiredProofCount:0,insufficientLeadCount:1
   }:mode==="cutoff"?{
    eligibleKeys:[keys[1]],heldCount:1,expiredProofCount:1,insufficientLeadCount:0
   }:{
    eligibleKeys:[],heldCount:2,expiredProofCount:2,insufficientLeadCount:0
   });
  }
 });
 it("F033/S024 W076/H076 T253: exact conditional evidence lead reaches proof signing without a native fallback",async()=>{
  const x=setup(),p={...x.f.p,identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE" as const};
  const receipt={...x.receipt,permitSha256:hashPhase7DurableCandidate(p)};
  const at="2027-01-02T05:41:40.000Z"; // 1100 seconds before the unchanged cutoff
  const port=(lead:number)=>createPhase7IndependentPreProofPort({...x.args,reader:{
   async readExactLaneEvidence(){return {...await x.reader(receipt).readExactLaneEvidence(),minimumReviewLeadSeconds:lead};},
   readDatabaseClockUtc:async()=>at
  }});
  expect((await port(900).readExactPermitProofs([p])).size).toBe(1);
  await expect(port(1200).readExactPermitProofs([p])).rejects.toThrow("PROSPECTIVE_LANE_CLOCK");
  for(const lead of [299,300,600,899,900.5,3601,NaN])
   await expect(port(lead).readExactPermitProofs([p])).rejects.toThrow("EXACT_REVIEW_LEAD_SCOPE");
  const native=createPhase7IndependentPreProofPort({...x.args,reader:{
   async readExactLaneEvidence(){return {...await x.reader().readExactLaneEvidence(),minimumReviewLeadSeconds:1200};},
   readDatabaseClockUtc:async()=>at
  }});
  await expect(native.readExactPermitProofs([x.f.p])).rejects.toThrow("EXACT_REVIEW_LEAD_SCOPE");
 });
 it("does not sign for an omitted present field, wrong issuer, changed value, late source or training use of reference-only data",async()=>{
  const x=setup();
  const fail=(reader:ReturnType<typeof x.reader>)=>createPhase7IndependentPreProofPort({...x.args,reader}).readExactPermitProofs([x.f.p]);
  await expect(fail(x.reader({...x.receipt,fields:[]}))).rejects.toThrow("COMPLETE_SEPARATE_LANE_DENOMINATOR");
  await expect(fail(x.reader(x.receipt,[{...x.f.feature,value:"YSSY"}]))).rejects.toThrow("FIELD_EVIDENCE_OR_PURPOSE");
  await expect(fail(x.reader(x.receipt,[x.f.feature],x.f.privateKey))).rejects.toThrow("LANE_SIGNATURE");
  await expect(fail(x.reader({...x.receipt,fields:[{...x.receipt.fields[0],purpose:"independent_research"}]}))).rejects.toThrow("FIELD_EVIDENCE_OR_PURPOSE");
  await expect(fail(x.reader({...x.receipt,validUntilUtc:"2027-01-02T05:58:00.000Z"}))).rejects.toThrow("PROSPECTIVE_LANE_CLOCK");
  expect(()=>createPhase7IndependentPreProofPort({...x.args,env:{...x.env,AERODATABOX_API_KEY:"synthetic"}})).toThrow("ISSUER_SCOPE");
  expect(()=>createPhase7IndependentPreProofPort({...x.args,forbiddenSignerFingerprints:[x.env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256]})).toThrow("DISTINCT_PINNED_ISSUERS");
 });
});

import {recomputeP7ExactSelectedFeatures} from "../server/lib/disruption/phase7IndependentPreSourceReader_v39";
import type {P5EReviewedSupplementalBundle} from "../server/lib/disruption/phase5AmendmentESignedSupplementalFeatures_v39";
describe("independent source reader exact Stage14 feature selection",()=>{
 it("recomputes route and native source presence, rejects a signed permit that silently omits or alters a real field",()=>{
  const flight="leg:synthetic-member",originalHash=h("source"),purpose=h("purpose"),query="12345678-1234-4123-8123-123456789abc",at="2027-01-02T05:00:00.000Z";
  const observation={flightInstanceId:flight,field:"operating_carrier" as const,value:"SIA",source:"AERODATABOX_FIDS" as const,sourceRecordId:originalHash,observedAtUtc:at,availableAtUtc:at,rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW" as const};
  const bundle=(observations:P5EReviewedSupplementalBundle["observations"]):P5EReviewedSupplementalBundle=>({schema:"v39.phase5.e-signed-source-supplement.v1",flightInstanceId:flight,populationQueryId:query,originalResponseSha256:originalHash,externalSourceAndContentsReviewReceiptSha256:purpose,fields:["operating_carrier","scheduled_arrival_utc","provider_revised_departure_utc","reported_pre_departure_status"],observations,observationsSha256:h(JSON.stringify(observations))});
  const o=bundle([observation]),p={...fixture().p,flightInstanceId:flight,expectedSourcePopulationQueryId:query,expectedSourceResponseSha256:originalHash,airportIcao:"WSSS",reviewedSupplementalFeatureBundle:o};
  const read={normalizedMember:{analytic_identity_id:flight,population_query_id:query,response_hash:originalHash,dep_airport_icao:"WSSS",arr_airport_icao:"YSSY",available_at:new Date(at)},observedDbClockUtc:"2027-01-02T05:15:00.000Z",sourceExpiresAtUtc:"2027-01-02T09:00:00.000Z"};
  const x=recomputeP7ExactSelectedFeatures(p,o,read,purpose);
  expect(x.selectedCount).toBe(3);
  expect(x.privateSelectedFeatures.filter(f=>f.value!==null).map(f=>f.featureName)).toEqual(["origin_icao","destination_icao","operating_carrier"]);
  expect(JSON.stringify(x)).not.toContain("WSSS");
  expect(()=>recomputeP7ExactSelectedFeatures({...p,reviewedSupplementalFeatureBundle:bundle([])},o,read,purpose)).toThrow("FIDS_FEATURE_DRIFT");
  expect(()=>recomputeP7ExactSelectedFeatures({...p,reviewedSupplementalFeatureBundle:bundle([{...observation,value:"QFA"}])},o,read,purpose)).toThrow("FIDS_FEATURE_DRIFT");
  expect(()=>recomputeP7ExactSelectedFeatures(p,o,{...read,sourceExpiresAtUtc:"2027-01-02T05:59:59.000Z"},purpose)).toThrow("LIVE_EXACT_ROUTE");
 });
});
