import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {createPreReviewIssuer,createProductionPreReviewer} from "../server/collection/review.mjs";
import {createPreFieldProofVerifier,selectedPreFeatureDigest} from "../server/collection/pre.mjs";
import {loadPacketBPolicy,researchDigest,buildCanonicalPreFragment} from "../server/collection/packet.mjs";
import {cfg,h,iso,native} from "./packet-fixture.mjs";
const fingerprint=k=>createHash("sha256").update(k.export({type:"spki",format:"der"})).digest("hex"),pem=k=>k.export({type:"spki",format:"pem"}).toString();
function fixture({conditional=false,lead=900}={}){
 const authority=generateKeyPairSync("ed25519"),reviewer=generateKeyPairSync("ed25519"),policy=structuredClone(cfg);
 policy.dispositions=policy.dispositions.map(d=>d.disposition==="LONG_TERM_RIGHTS_REQUIRED"?{...d,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:d);
 policy.review.dispositionsSha256=researchDigest(policy.dispositions);
 const policySha256=researchDigest(policy.review),cutoff=native-21600000,now=cutoff-1200000,expiry=cutoff+3600000;
 const timingPolicyBytes=Buffer.from(JSON.stringify({manifestSha256:policy.review.manifestSha256,effectiveMs:now-86400000,validUntilMs:expiry,reviewLeadSecondsByHorizon:{"T-24h":lead,"T-6h":lead,"T-90m":lead}}));
 const permit={manifestSha256:policy.review.manifestSha256,expectedReviewedSourceRightsSha256:policy.review.rightsSha256,queryDigestSha256:h("query"),expectedSourcePopulationQueryId:"12345678-1234-4234-9234-123456789012",expectedSourceResponseSha256:h("response"),flightInstanceId:"leg:fixture:1",horizon:"T-6h",runDayIndex:18,selectedTNativeUtc:iso(native),identityEvidenceTier:conditional?"CONDITIONAL_QUERY_FILTERED_SERVICE":"PROVIDER_NATIVE_OPERATING_LEG",...(conditional?{reviewedStandaloneLaterNoT24:{fixture:true}}:{})};
 const scope={manifestSha256:permit.manifestSha256,rightsSha256:permit.expectedReviewedSourceRightsSha256,queryDigestSha256:permit.queryDigestSha256,populationQueryId:permit.expectedSourcePopulationQueryId,sourceResponseSha256:permit.expectedSourceResponseSha256,flightInstanceId:permit.flightInstanceId,horizon:permit.horizon,runDayIndex:18,selectedNativeTUtc:permit.selectedTNativeUtc,cutoffUtc:iso(cutoff),sourceExpiresAtUtc:iso(expiry),issuedAtUtc:iso(now)};
 const features=[{featureName:"origin_icao",value:"WSSS",source:"AERODATABOX_FIDS",sourceVersion:permit.expectedSourceResponseSha256,informationAvailableAt:new Date(now-60000)},{featureName:"reported_pre_departure_status",value:"Expected",source:"AERODATABOX_FIDS",sourceVersion:permit.expectedSourceResponseSha256,informationAvailableAt:new Date(now-60000)},{featureName:"origin_metar_wind_kt",value:null}];
 const material={plannedRequestMs:now-120000,observedAtUtc:iso(now),buildAt:at=>({scope:{...scope,issuedAtUtc:at},features})};
 const receipt={schema:"v39.phase7.independent-pre-lane-readback.v1",manifestSha256:permit.manifestSha256,rightsSha256:permit.expectedReviewedSourceRightsSha256,policySha256,permitSha256:researchDigest(permit),sourceExpiresAtUtc:scope.sourceExpiresAtUtc,reviewedAtUtc:iso(now-10000),validUntilUtc:iso(cutoff),fields:[{field:"origin_icao",disposition:"PURPOSE_BOUND_REFERENCE_LANE",purpose:"identify",fieldReviewSha256:policy.dispositions.find(x=>x.field==="origin_icao").reviewSha256,selectedFeatureSha256:selectedPreFeatureDigest(features[0]),durableEvidenceSha256:h("synthetic independent receipt"),durableReadAtUtc:iso(now-20000)}]};
 const wire=(r=receipt,key=authority.privateKey)=>{const bytes=Buffer.from(JSON.stringify(r));return {payloadBase64:bytes.toString("base64"),signatureBase64:sign(null,bytes,key).toString("base64")}};
 const config={policy,policySha256,timingPolicyBytes,timingPolicySha256:h(timingPolicyBytes),authorityPublicKeyPem:pem(authority.publicKey),authorityFingerprintSha256:fingerprint(authority.publicKey),proofSigningKey:reviewer.privateKey,proofReviewerFingerprintSha256:fingerprint(reviewer.publicKey),forbiddenSignerFingerprints:["day","later","query","post"].map(h)};
 const verify=createPreFieldProofVerifier({policySha256,reviewerPublicKeyPem:pem(reviewer.publicKey),reviewerFingerprintSha256:fingerprint(reviewer.publicKey)}),compiled=loadPacketBPolicy(policy,policySha256);
 return {authority,reviewer,config,permit,material,scope,features,receipt,wire,verify,compiled};
}
test("F026/F048 W064/W065 S008/S038: independent signed receipt issues the actual verified PRE proof, optional fields remain missing",()=>{
 const f=fixture(),issue=createPreReviewIssuer(f.config),wire=issue({permit:f.permit,material:f.material,authorityWire:f.wire()});
 const proof=f.verify({permit:f.permit,wire,policy:f.compiled}),bound=proof.bindFeatures(f.features,f.scope.issuedAtUtc,f.scope.sourceExpiresAtUtc);
 assert.deepEqual(bound,{separatelyVerifiedFields:["origin_icao"]});
 const raw=Buffer.from(wire.payloadBase64,"base64").toString("utf8");assert.ok(!raw.includes("WSSS"));assert.ok(!raw.includes("Expected"));
 const fragment=buildCanonicalPreFragment(f.compiled,{...f.scope,transformedAtUtc:f.scope.issuedAtUtc},f.features,bound);
 assert.equal(fragment.fullParityCandidate,true);assert.equal(fragment.packet.rows[0].missingness.wind_band,true);assert.equal(fragment.packet.rows[0].labelBuckets.delay_band,null);
});
test("W068/W075 S012/S039: standalone conditional T6 proof binds an exact precomputed Packet B, not a physical label",()=>{
 const f=fixture({conditional:true}),wire=createPreReviewIssuer(f.config)({permit:f.permit,material:f.material,authorityWire:f.wire()});
 const bound=f.verify({permit:f.permit,wire,policy:f.compiled}).bindFeatures(f.features,f.scope.issuedAtUtc,f.scope.sourceExpiresAtUtc),p=bound.preparedFragment;
 assert.ok(p);const draft=buildCanonicalPreFragment(f.compiled,{...f.scope,transformedAtUtc:f.scope.issuedAtUtc},f.features,{packetId:p.packetId,rowId:p.rowId,separatelyVerifiedFields:bound.separatelyVerifiedFields});
 assert.equal(draft.packetSha256,p.packetSha256);assert.equal(draft.scientificLabelQualified,false);
});
test("F026/F033/F048 S004/S024: independent issuance refuses foreign receipts, missing real evidence, invalid clocks, signer aliases and late review",()=>{
 const f=fixture(),issue=createPreReviewIssuer(f.config),run=(authorityWire,material=f.material)=>issue({permit:f.permit,material,authorityWire});
 assert.throws(()=>run(f.wire(f.receipt,f.reviewer.privateKey)),/AUTHORITY_SIGNATURE/);
 assert.throws(()=>run(f.wire({...f.receipt,permitSha256:h("foreign permit")})),/RECEIPT_BINDING/);
 assert.throws(()=>run(f.wire({...f.receipt,fields:[]})),/COMPLETE_SEPARATE_EVIDENCE/);
 assert.throws(()=>run(f.wire({...f.receipt,fields:[{...f.receipt.fields[0],selectedFeatureSha256:h("foreign value")}]})),/FIELD_EVIDENCE/);
 assert.throws(()=>run(f.wire({...f.receipt,fields:[{...f.receipt.fields[0],purpose:"independent_research"}]})),/FIELD_EVIDENCE/);
 assert.throws(()=>run(f.wire({...f.receipt,validUntilUtc:f.scope.issuedAtUtc})),/RECEIPT_CLOCK/);
 assert.throws(()=>run(f.wire(),{...f.material,plannedRequestMs:0}),/TIMING_SCOPE/);
 assert.throws(()=>run(f.wire(),{...f.material,buildAt:at=>({scope:{...f.scope,issuedAtUtc:at,populationQueryId:"foreign"},features:f.features})}),/MATERIAL_BINDING/);
 assert.throws(()=>createPreReviewIssuer({...f.config,proofSigningKey:f.authority.privateKey,proofReviewerFingerprintSha256:f.config.authorityFingerprintSha256}),/DISTINCT_SIGNERS/);
 assert.throws(()=>createPreReviewIssuer({...f.config,forbiddenSignerFingerprints:[f.config.authorityFingerprintSha256,...f.config.forbiddenSignerFingerprints.slice(1)]}),/DISTINCT_SIGNERS/);
 const late=fixture({lead:1200});assert.throws(()=>createPreReviewIssuer(late.config)({permit:late.permit,material:late.material,authorityWire:late.wire()}),/TIMING_SCOPE/);
});
test("F048 S019: protected reviewer rejects uncommissioned and stopped work before source or archive access",async()=>{
 const f=fixture();let reads=0,approved=false;const c=new AbortController(),review=createProductionPreReviewer({...f.config,sourcePool:{connect:async()=>{reads++;throw Error("forbidden")}},sourceReadTrust:{manifestSha256:f.permit.manifestSha256,rightsSha256:f.permit.expectedReviewedSourceRightsSha256},signal:c.signal,assertCommissioned:async()=>approved,readExactSignedLaneReceipt:async()=>{reads++;throw Error("forbidden")}});
 assert.equal((await review(f.permit)).status,"PRE_REVIEW_HOLD");approved=true;c.abort();assert.equal((await review(f.permit)).status,"PRE_REVIEW_HOLD");assert.equal(reads,0);
});
