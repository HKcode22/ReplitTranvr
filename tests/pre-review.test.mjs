import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {compareP6ConditionalReviewTiming,conditionalReviewTimingPreimage,previewP6ConditionalReviewTimingTransition} from "../scripts/uv022-conditional-review-timing-preview.mjs";
import {bindConditionalReviewTiming,conditionalReviewFloorMs} from "../server/collection/policy.mjs";
import {createPreReviewIssuer,createProductionPreReviewer,issueReviewedPreProofBatch,selectReviewedSupplementalReadFields} from "../server/collection/review.mjs";
import {createProductionPreLaneArchive,createProductionPreProofReader,createProductionPreReviewPublisher} from "../server/collection/signed-day.mjs";
import {createPreFieldProofVerifier,selectedPreFeatureDigest} from "../server/collection/pre.mjs";
import {reconstructDetachedPreFragment} from "../server/collection/pre-attestation.mjs";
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


test("F026/F048 W064 S008/S038: existing V0106 lane receipt exact archive rejects drift and never returns unacknowledged or expired custody",async()=>{
 const f=fixture(),at=Date.parse(f.scope.issuedAtUtc),day=generateKeyPairSync("ed25519"),query=generateKeyPairSync("ed25519");
 const dayFp=fingerprint(day.publicKey),queryFp=fingerprint(query.publicKey),trust={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:"phase6_private_reader_login_fixture",reviewedCodeSha:"a".repeat(40),manifestSha256:f.permit.manifestSha256,calendarSha256:h("calendar"),releaseSha256:h("release"),rightsSha256:f.permit.expectedReviewedSourceRightsSha256,dayReviewerFingerprintSha256:dayFp,dayReviewerPublicKeyPem:pem(day.publicKey),queryReviewerFingerprintSha256:queryFp};
 const wire=f.wire(),bytes=Buffer.from(JSON.stringify(wire)),hash=x=>createHash("sha256").update(x).digest("hex");
 const logicalPath="data-collection/phase5/frozen/p7review_"+hash(JSON.stringify(["PRE_LANE_RECEIPT",f.permit.runDayIndex,researchDigest(f.permit)]))+".json";
 const base={logical_path:logicalPath,kind:"PHASE7_SIGNED_REVIEW",run_day_index:f.permit.runDayIndex,shard_index:1,reviewed_code_sha:trust.reviewedCodeSha,manifest_sha256:trust.manifestSha256,rights_sha256:trust.rightsSha256,review_wire_bytes:null,content_sha256:hash(bytes),external_review_sha256:hash(Buffer.from(wire.payloadBase64,"base64")),externally_reviewed_at_utc:new Date(f.receipt.reviewedAtUtc),committed_at_utc:new Date(at-5000),retention_not_after_utc:new Date(f.receipt.validUntilUtc),payload_bytes:bytes};
 function setup({row=base,final=at+10,rollbackFail=false,installed=1,badRole=false}={}){
  let reads=0,release=0;
  const c={release(discard){assert.equal(discard,true);release++},async query(sql,args){
   if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL"))return {};
   if(sql==="ROLLBACK"){if(rollbackFail)throw Error("rollback lost");return {}}
   if(sql.startsWith("SELECT current_database")){
    const id={db:"neondb",ver:160016,ro:"on",replica:false,actor:badRole?"neondb_owner":"phase6_private_frozen_reader_v39",login:trust.expectedReaderSessionLogin,now:new Date(reads++?final:at),login_enabled:true,login_super:false,login_createrole:false,login_createdb:false,login_bypass:false,group_login:false,group_super:false,group_bypass:false};
    for(let i=0;i<3;i++){id["acl_"+i+"_select"]=true;for(const p of ["insert","update","delete","truncate"])id["acl_"+i+"_"+p]=false;}
    return {rowCount:1,rows:[id]};
   }
   if(sql.includes("FROM pg_constraint"))return {rowCount:1,rows:[{n:installed}]};
   if(sql.includes("FROM phase6_private.frozen_native_packet_v39")){assert.deepEqual(args,[logicalPath,"PHASE7_SIGNED_REVIEW",65000]);assert.ok(sql.includes("retention_not_after_utc>clock_timestamp()"));return {rowCount:row?1:0,rows:row?[row]:[]}}
   throw Error("unexpected SQL");
  }};
  const read=createProductionPreLaneArchive({pool:{connect:async()=>c},trust,policySha256:f.config.policySha256,authorityPublicKeyPem:f.config.authorityPublicKeyPem,authorityFingerprintSha256:f.config.authorityFingerprintSha256,proofReviewerFingerprintSha256:f.config.proofReviewerFingerprintSha256,forbiddenSignerFingerprints:[dayFp,queryFp,h("later"),h("post")]});
  return {read,release:()=>release};
 }
 const ok=setup();assert.deepEqual(await ok.read(f.permit),wire);assert.equal(ok.release(),1);
 for(const [options,error] of [[{row:null},/PRE_LANE_ARCHIVE_MISSING/],[{row:{...base,reviewed_code_sha:"b".repeat(40)}},/PRE_LANE_ARCHIVE_ROW/],[{row:{...base,external_review_sha256:h("wrong digest")}},/PRE_LANE_ARCHIVE_RECEIPT_DRIFT/],[{row:{...base,retention_not_after_utc:new Date(at),payload_bytes:null}},/PRE_LANE_ARCHIVE_CLOCK/],[{final:at-1},/PRE_LANE_ARCHIVE_FINAL_CLOCK/],[{final:Date.parse(f.receipt.validUntilUtc)},/PRE_LANE_ARCHIVE_FINAL_CLOCK/],[{installed:0},/PRE_LANE_ARCHIVE_SCHEMA/],[{badRole:true},/READER_ROLE/],[{rollbackFail:true},/rollback lost/]]){
  const x=setup(options);await assert.rejects(()=>x.read(f.permit),error);assert.equal(x.release(),1);
 }
});


test("F026/F048 S008/S038: PRE proof publisher requires distinct restricted pools and commissioned scope before checkout",async()=>{
 const f=fixture(),day=generateKeyPairSync("ed25519"),query=generateKeyPairSync("ed25519");
 const dayFp=fingerprint(day.publicKey),queryFp=fingerprint(query.publicKey);
 const trust={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:"phase6_private_reader_login_fixture",expectedPublisherSessionLogin:"phase6_private_publisher_login_fixture",reviewedCodeSha:"a".repeat(40),manifestSha256:f.permit.manifestSha256,calendarSha256:h("calendar"),releaseSha256:h("release"),rightsSha256:f.permit.expectedReviewedSourceRightsSha256,dayReviewerFingerprintSha256:dayFp,dayReviewerPublicKeyPem:pem(day.publicKey),queryReviewerFingerprintSha256:queryFp};
 let connections=0;
 const pool=()=>({connect:async()=>{connections++;throw Error("forbidden checkout")}});
 const c=new AbortController(),writerPool=pool(),readerPool=pool(),config={trust,policy:f.config.policy,policySha256:f.config.policySha256,authorityPublicKeyPem:f.config.authorityPublicKeyPem,authorityFingerprintSha256:f.config.authorityFingerprintSha256,proofReviewerFingerprintSha256:f.config.proofReviewerFingerprintSha256,proofReviewerPublicKeyPem:pem(f.reviewer.publicKey),forbiddenSignerFingerprints:[dayFp,queryFp,h("later"),h("post")],writerPool,readerPool,signal:c.signal,assertCommissioned:async()=>false};
 const wire=createPreReviewIssuer(f.config)({permit:f.permit,material:f.material,authorityWire:f.wire()});
 const publish=createProductionPreReviewPublisher(config);
 assert.equal((await publish({kind:"PRE_PROOF",permit:f.permit,wire})).status,"PRE_REVIEW_PUBLISH_HOLD");
 assert.throws(()=>createProductionPreReviewPublisher({...config,readerPool:writerPool}),/PUBLISHER_SCOPE/);
 assert.throws(()=>createProductionPreReviewPublisher({...config,trust:{...trust,expectedPublisherSessionLogin:"neondb_owner"}}),/PUBLISHER_LOGIN/);
 assert.throws(()=>createProductionPreProofReader({...config,pool:readerPool,proofReviewerPublicKeyPem:pem(f.authority.publicKey)}),/KEY_PIN/);
 c.abort();assert.equal((await createProductionPreReviewPublisher({...config,assertCommissioned:async()=>true})({kind:"PRE_PROOF",permit:f.permit,wire})).status,"PRE_REVIEW_PUBLISH_HOLD");
 assert.equal(connections,0);
});

test("W064/W065: automatic review refuses uncommissioned roster and invalid archive without issuing a replacement",async()=>{
 const f=fixture(),signal=new AbortController().signal,scope={approvedCodeSha:"a".repeat(40),manifestSha256:f.permit.manifestSha256,rightsSha256:f.permit.expectedReviewedSourceRightsSha256,independentlyApprovedStandaloneProtocolSha256:h("standalone policy")};
 const p={...f.permit,identityEvidenceTier:"PROVIDER_NATIVE_OPERATING_LEG",independentlyReviewedNativeTEvidenceSha256:h("native review"),maxPopulationStalenessSeconds:600,reviewedStandaloneLaterNoT24:{schema:"v39.phase5.standalone-later-asof-no-t24.v1",reviewedProtocolSha256:scope.independentlyApprovedStandaloneProtocolSha256,reviewedOriginalResponseSha256:f.permit.expectedSourceResponseSha256,reviewedNativeTSemanticsSha256:h("native review"),missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",independentLaterAsOfAndMissingnessReviewAttested:true}};
 const makeEntry=(permit,extra={})=>{const bytes=Buffer.from(JSON.stringify({schema:"v39.phase5.github-standalone-later-pre-asof-reviewed.v2",reviewedCodeSha:scope.approvedCodeSha,prePermit:permit,...extra}));return {bytes,packetSha256:createHash("sha256").update(bytes).digest("hex")}};
 let reads=0,issued=0;
 const entries=[makeEntry(p),makeEntry({...p,flightInstanceId:"leg:fixture:2"},{phase7FieldProof:null}),makeEntry({...p,flightInstanceId:"leg:fixture:3"}),makeEntry({...p,flightInstanceId:"leg:fixture:4"})];
 const config={input:{readReviewedEntries:async()=>{reads++;return entries},authenticatePacket:async()=>({authenticated:true,validUntilMs:Date.parse(p.selectedTNativeUtc)-21600000})},scope,readExistingProof:async permit=>{if(permit.flightInstanceId.endsWith(":1"))throw Error("archive unverified");if(permit.flightInstanceId.endsWith(":3"))return {existing:true};return null},reviewer:async()=>{issued++;return {status:"PRE_REVIEW_ROSTER_EXPIRED",issued:0}},assertCommissioned:async()=>true,signal,limit:8};
 assert.equal((await issueReviewedPreProofBatch({...config,assertCommissioned:async()=>false})).status,"PRE_REVIEW_HOLD");assert.equal(reads,0);
 const result=await issueReviewedPreProofBatch(config);assert.equal(result.processed,3);assert.equal(result.alreadyVerified,1);assert.equal(result.unverified,2);assert.equal(result.issued,0);assert.equal(issued,1);
 assert.equal(result.rejected,0);assert.equal(result.databaseWrites,0);
 let snapshots=0;
 const batched={...config,readExistingProof:async()=>{throw Error("no per-member fallback")},readExistingProofBatch:async permits=>{
  snapshots++;assert.equal(permits.length,3);
  return new Map([[researchDigest(permits[0]),"UNVERIFIED"],[researchDigest(permits[1]),"VERIFIED"],[researchDigest(permits[2]),"ABSENT"]]);
 }};
 const b=await issueReviewedPreProofBatch(batched);
 assert.equal(snapshots,1);assert.equal(b.alreadyVerified,1);assert.equal(b.unverified,2);assert.equal(issued,2);
 const unknown=await issueReviewedPreProofBatch({...batched,readExistingProofBatch:async()=>{throw Error("archive unavailable")}});
 assert.equal(unknown.unverified,3);assert.equal(unknown.issued,0);assert.equal(issued,2);
 const omitted=await issueReviewedPreProofBatch({...batched,readExistingProofBatch:async()=>new Map()});
 assert.equal(omitted.unverified,3);assert.equal(issued,2);
 const beforeReads=reads;
 const firstHold=await issueReviewedPreProofBatch({...batched,assertCommissioned:async()=>{throw Error("fixture commissioning read unavailable")}});
 assert.equal(firstHold.status,"PRE_REVIEW_COMMISSIONING_UNAVAILABLE");assert.equal(firstHold.issued,0);assert.equal(reads,beforeReads);
 let checks=0;
 const midHold=await issueReviewedPreProofBatch({...batched,assertCommissioned:async()=>{if(++checks===2)throw Error("fixture commissioning read unavailable");return true}});
 assert.equal(midHold.status,"PRE_REVIEW_COMMISSIONING_UNAVAILABLE");assert.equal(midHold.issued,0);assert.equal(midHold.processed,0);
 const next=await issueReviewedPreProofBatch(batched);
 assert.equal(next.alreadyVerified,1);assert.equal(next.unverified,2);assert.equal(issued,3);
 // Authentication may await while the caller changes its original buffer.
 // The archive lookup must use the exact packet that was authenticated.
 const changing=makeEntry(p);let lookedUp;
 const stable=await issueReviewedPreProofBatch({...config,
  input:{readReviewedEntries:async()=>[changing],authenticatePacket:async()=>{
   changing.bytes.fill(0);return {authenticated:true,validUntilMs:Date.parse(p.selectedTNativeUtc)-21600000};
  }},
  readExistingProof:async permit=>{lookedUp=permit;return {existing:true}},
  readExistingProofBatch:undefined
 });
 assert.equal(stable.alreadyVerified,1);assert.equal(lookedUp.flightInstanceId,p.flightInstanceId);
});

test("S024 W076/F033: authenticated prospective review lead is configurable; legacy and execution timing stay distinct",()=>{
 const protocol=h("fixture conditional protocol"),activeDailyPolicySha256=h("fixture daily policy"),leads=[0,90,300,600,900];
 let lastReview,lastSigner,lastActivePins,lastPermit,lastPlanned,lastExpiry,lastReviewAt,lastInput,lastConfig;const cases=[];
 for(const seconds of leads){
  const f=fixture({conditional:true,lead:seconds}),permit={...f.permit,reviewedProtocolAmendmentSha256:protocol},receipt={...f.receipt,permitSha256:researchDigest(permit)};
  const cutoff=Date.parse(f.scope.cutoffUtc),planned=f.material.plannedRequestMs,effective=planned-120000,expiry=Date.parse(f.scope.sourceExpiresAtUtc),reviewAt=cutoff-seconds*1000-1;
  const material={...f.material,observedAtUtc:iso(reviewAt)},signer=generateKeyPairSync("ed25519");
  const activePins={manifestSha256:permit.manifestSha256,rightsSha256:permit.expectedReviewedSourceRightsSha256,protocolSha256:protocol,activePolicyCommitmentSha256:activeDailyPolicySha256,legacyFirstRunDayIndex:5,legacyEffectiveUtc:iso(effective-86400000),validUntilUtc:iso(expiry+1000)};
  const custodyBytes=Buffer.from(JSON.stringify({schema:"v39.phase6b.conditional-review-timing-future-custody.v1",manifestSha256:permit.manifestSha256,activePolicyCommitmentSha256:activeDailyPolicySha256,observedDbClockUtc:iso(effective-1000),runDayIndex:18,genesisAbsent:true,preparedQueryCount:0,preparationOpensUtc:iso(effective+1000),firstRequestUtc:iso(planned),lastServiceWindowEndUtc:iso(reviewAt+1200000)}));
  const reviewBytes=Buffer.from(JSON.stringify({schema:"v39.phase6b.prospective-conditional-review-timing.v1",manifestSha256:permit.manifestSha256,rightsSha256:permit.expectedReviewedSourceRightsSha256,protocolSha256:protocol,activePolicyCommitmentSha256:activeDailyPolicySha256,futureCustodySha256:h(custodyBytes),firstEligibleRunDayIndex:18,effectiveUtc:iso(effective),validUntilUtc:iso(expiry),minimumReviewLeadSeconds:seconds,independentTimingReviewSha256:h("fixture reviewed timing "+seconds)}));
  const prospectiveConditionalReview={reviewBytes,signature:sign(null,conditionalReviewTimingPreimage(reviewBytes),signer.privateKey),reviewerPublicKey:signer.publicKey,expectedReviewerFingerprintSha256:fingerprint(signer.publicKey),activePins,custodyBytes,expectedCustodySha256:h(custodyBytes)};
  const preview=previewP6ConditionalReviewTimingTransition(prospectiveConditionalReview);
  assert.equal(preview.status,"CONDITIONAL_REVIEW_TIMING_PREVIEW_NOT_ACTIVE");assert.equal(preview.productionActivation,false);
  assert.equal(preview.profile.minimumReviewLeadSeconds,seconds);
  const profile=bindConditionalReviewTiming(prospectiveConditionalReview,activePins),scope={manifestSha256:permit.manifestSha256,rightsSha256:permit.expectedReviewedSourceRightsSha256,protocolSha256:protocol,runDayIndex:18,reviewedAtMs:reviewAt,plannedRequestMs:planned};
  assert.equal(conditionalReviewFloorMs(profile,scope),seconds*1000);
  const config={...f.config,activeDailyPolicySha256,conditionalProtocolSha256:protocol,prospectiveConditionalReview},input={permit,material,authorityWire:f.wire(receipt)},issue=createPreReviewIssuer(config);
  assert.ok(issue(input).signatureBase64,`signed ${seconds}s review admits with 1ms beyond its exact boundary`);
  assert.throws(()=>issue({...input,material:{...material,observedAtUtc:iso(cutoff-seconds*1000)}}),/TIMING_SCOPE/,`exact ${seconds}s boundary remains exclusive`);
  cases.push({seconds,prospectiveConditionalReview,signer,activePins,permit,planned,expiry,reviewAt,input,config,cutoff});
  lastReview=prospectiveConditionalReview;lastSigner=signer;lastActivePins=activePins;lastPermit=permit;lastPlanned=planned;lastExpiry=expiry;lastReviewAt=reviewAt;lastInput=input;lastConfig=config;
 }
 // The proof issuer keeps the stricter of two already authenticated bounds:
 // the per-horizon operational timing policy and the independent review.
 for(const [profileLead,policyLead] of [[300,600],[600,300]]){
  const c=cases.find(x=>x.seconds===profileLead),timing=JSON.parse(c.config.timingPolicyBytes.toString("utf8"));
  timing.reviewLeadSecondsByHorizon={"T-24h":policyLead,"T-6h":policyLead,"T-90m":policyLead};
  const timingPolicyBytes=Buffer.from(JSON.stringify(timing)),config={...c.config,timingPolicyBytes,timingPolicySha256:h(timingPolicyBytes)},issue=createPreReviewIssuer(config);
  assert.ok(issue({...c.input,material:{...c.input.material,observedAtUtc:iso(c.cutoff-600001)}}).signatureBase64,`the 600s stricter bound admits at 600s + 1ms (${profileLead}/${policyLead})`);
  assert.throws(()=>issue({...c.input,material:{...c.input.material,observedAtUtc:iso(c.cutoff-600000)}}),/TIMING_SCOPE/,`the 600s stricter bound remains exclusive (${profileLead}/${policyLead})`);
 }
 // A missing prospective signature retains the legacy 900s floor; the
 // historical 900/900/300 PRE execution windows are not this review lead.
 const fallback=fixture({conditional:true,lead:0}),late={...fallback.material,observedAtUtc:iso(Date.parse(fallback.scope.cutoffUtc)-600000)};
 assert.throws(()=>createPreReviewIssuer({...fallback.config,activeDailyPolicySha256,conditionalProtocolSha256:protocol})({permit:{...fallback.permit,reviewedProtocolAmendmentSha256:protocol},material:late,authorityWire:fallback.wire({...fallback.receipt,permitSha256:researchDigest({...fallback.permit,reviewedProtocolAmendmentSha256:protocol})})}),/TIMING_SCOPE/);
 for(const seconds of [-1,1.5,Number.MAX_SAFE_INTEGER]){
  const reviewBytes=Buffer.from(JSON.stringify({...JSON.parse(lastReview.reviewBytes.toString("utf8")),minimumReviewLeadSeconds:seconds}));
  const invalid={...lastReview,reviewBytes,signature:sign(null,conditionalReviewTimingPreimage(reviewBytes),lastSigner.privateKey)};
  assert.throws(()=>previewP6ConditionalReviewTimingTransition(invalid),/HOLD_P6_CONDITIONAL_REVIEW_TIMING_REVIEW_SCOPE/);
 }
 const negativeZeroBytes=Buffer.from(lastReview.reviewBytes.toString("utf8").replace('"minimumReviewLeadSeconds":900','"minimumReviewLeadSeconds":-0'));
 const negativeZero={...lastReview,reviewBytes:negativeZeroBytes,signature:sign(null,conditionalReviewTimingPreimage(negativeZeroBytes),lastSigner.privateKey)};
 assert.throws(()=>previewP6ConditionalReviewTimingTransition(negativeZero),/HOLD_P6_CONDITIONAL_REVIEW_TIMING_REVIEW_SCOPE/);
 for(const bad of [{activeDailyPolicySha256:h("different daily policy")},{conditionalProtocolSha256:h("different protocol")},{prospectiveConditionalReview:{...lastReview,signature:Buffer.alloc(64)}}]){
  assert.throws(()=>createPreReviewIssuer({...lastConfig,...bad})(lastInput),/CONDITIONAL_TIMING_PROFILE_INVALID/);
 }
 const profile=bindConditionalReviewTiming(lastReview,lastActivePins),scope={manifestSha256:lastPermit.manifestSha256,rightsSha256:lastPermit.expectedReviewedSourceRightsSha256,protocolSha256:protocol,runDayIndex:18,reviewedAtMs:lastReviewAt,plannedRequestMs:lastPlanned};
 const spoofedReview=Buffer.from(lastReview.reviewBytes),spoofedCustody=Buffer.from(lastReview.custodyBytes);
 spoofedReview.toString=()=>JSON.stringify({...JSON.parse(lastReview.reviewBytes.toString("utf8")),minimumReviewLeadSeconds:0});
 spoofedCustody.toString=()=>JSON.stringify({...JSON.parse(lastReview.custodyBytes.toString("utf8")),genesisAbsent:false});
 spoofedReview.valueOf=()=>Buffer.from("{}");
 spoofedCustody.valueOf=()=>Buffer.from("{}");
 const captured=previewP6ConditionalReviewTimingTransition({...lastReview,reviewBytes:spoofedReview,custodyBytes:spoofedCustody});
 assert.equal(captured.profile.minimumReviewLeadSeconds,900,"only the signed bytes determine the review");
 assert.equal(captured.profile.activePolicyCommitmentSha256,lastActivePins.activePolicyCommitmentSha256);
 const foreignPins={...lastActivePins,manifestSha256:h("foreign manifest")};
 let pinReads=0;
 const changingPins=new Proxy(lastReview,{get(t,k,r){return k==="activePins"&&++pinReads>1?foreignPins:Reflect.get(t,k,r)}});
 assert.throws(()=>bindConditionalReviewTiming(changingPins,foreignPins),/CONDITIONAL_REVIEW_TIMING_ACTIVE_SCOPE/,
  "the expected scope must match the signed profile, not a second caller-supplied pin read");
 let custodyReads=0;
 const changingCustody=new Proxy(lastReview,{get(t,k,r){return k==="custodyBytes"&&++custodyReads>1?Buffer.from("substituted custody"):Reflect.get(t,k,r)}});
 assert.throws(()=>bindConditionalReviewTiming(changingCustody,lastActivePins),/CONDITIONAL_REVIEW_TIMING_CUSTODY_DRIFT/);
 assert.equal(conditionalReviewFloorMs(profile,scope),900000);
 assert.equal(conditionalReviewFloorMs(profile,{...scope,runDayIndex:17}),900000);
 assert.equal(conditionalReviewFloorMs({...profile},scope),900000);
 assert.equal(conditionalReviewFloorMs(profile,{...scope,reviewedAtMs:lastExpiry}),900000);
 const nativeF=fixture({lead:300});
 assert.ok(createPreReviewIssuer({...nativeF.config,prospectiveConditionalReview:lastReview})({permit:nativeF.permit,material:nativeF.material,authorityWire:nativeF.wire()}).signatureBase64);
 const cutoff=Date.parse("2026-12-16T00:00:00.000Z"),geometry=compareP6ConditionalReviewTiming({observedUtc:iso(cutoff-60000),cutoffUtc:iso(cutoff),sourceExpiresAtUtc:iso(cutoff+3600000)});
 assert.equal(geometry.remainingMilliseconds,60000);assert.equal(geometry.cutoffLive,true);
 assert.deepEqual(geometry.reviewLeadGeometry,{0:true,90:false,300:false,600:false,900:false});
 const expiryLimited=compareP6ConditionalReviewTiming({observedUtc:iso(cutoff-300000),cutoffUtc:iso(cutoff+3600000),sourceExpiresAtUtc:iso(cutoff-210000)});
 assert.equal(expiryLimited.remainingMilliseconds,90000);assert.equal(expiryLimited.sourceLive,true);
 assert.deepEqual(expiryLimited.reviewLeadGeometry,{0:true,90:false,300:false,600:false,900:false});
 const expired=compareP6ConditionalReviewTiming({observedUtc:iso(cutoff),cutoffUtc:iso(cutoff+3600000),sourceExpiresAtUtc:iso(cutoff)});
 assert.equal(expired.sourceLive,false);assert.equal(expired.cutoffLive,true);assert.ok(Object.values(expired.reviewLeadGeometry).every(x=>x===false));
});

test("F026/S014: actual independent proof issuer preserves reviewed derived wind, isolates unsigned or changed optional peers",()=>{
 const f=fixture(),at=Date.parse(f.scope.issuedAtUtc);
 const wind={featureName:"origin_metar_wind_kt",value:12,source:"NOAA_METAR",sourceVersion:"verified-weather-original",informationAvailableAt:new Date(at-30000)};
 const other={featureName:"origin_taf_flight_category",value:"IFR",source:"NOAA_TAF",sourceVersion:"optional-unsigned-taf",informationAvailableAt:new Date(at-30000)};
 const receipt={...f.receipt,fields:[...f.receipt.fields,{field:wind.featureName,disposition:"REVIEWED_DERIVED_BUCKET",purpose:"independent_research",fieldReviewSha256:f.config.policy.dispositions.find(x=>x.field===wind.featureName).reviewSha256,selectedFeatureSha256:selectedPreFeatureDigest(wind),durableEvidenceSha256:h("independent NOAA custody"),durableReadAtUtc:iso(at-20000)}]};
 const input=[...f.features.filter(x=>x.featureName!==wind.featureName),wind,other];
 const issue=createPreReviewIssuer(f.config),material={...f.material,buildAt:stamp=>({scope:{...f.scope,issuedAtUtc:stamp},features:input})};
 const wire=issue({permit:f.permit,material,authorityWire:f.wire(receipt)});
 const proof=f.verify({permit:f.permit,wire,policy:f.compiled});
 assert.deepEqual(proof.reviewedSupplementalFields,[wind.featureName]);
 const selected=input.map(x=>x===other?{featureName:x.featureName,value:null,source:null,sourceVersion:null,informationAvailableAt:null}:x);
 const bound=proof.bindFeatures(selected,f.scope.issuedAtUtc,f.scope.sourceExpiresAtUtc);
 assert.deepEqual(bound.separatelyVerifiedFields,["origin_icao"]);
 const draft=buildCanonicalPreFragment(f.compiled,{...f.scope,transformedAtUtc:f.scope.issuedAtUtc},selected,bound);
 assert.equal(draft.packet.rows[0].featureBuckets.wind_band,1);
 assert.equal(draft.fullParityCandidate,true);
 const changed={...material,buildAt:stamp=>({scope:{...f.scope,issuedAtUtc:stamp},features:input.map(x=>x===wind?{...wind,value:35}:x)})};
 const rejected=f.verify({permit:f.permit,wire:issue({permit:f.permit,material:changed,authorityWire:f.wire(receipt)}),policy:f.compiled});
 assert.deepEqual(rejected.reviewedSupplementalFields,[]);
});
test("S201: optional source outage refuses the member with no proof; genuine absence proceeds",async()=>{
 const f=fixture(),at=Date.parse(f.scope.issuedAtUtc);
 const wind={featureName:"origin_metar_wind_kt",value:12,source:"NOAA_METAR",sourceVersion:"verified-weather-original",informationAvailableAt:new Date(at-30000)};
 const receipt={...f.receipt,fields:[...f.receipt.fields,{field:wind.featureName,disposition:"REVIEWED_DERIVED_BUCKET",purpose:"independent_research",fieldReviewSha256:f.config.policy.dispositions.find(x=>x.field===wind.featureName).reviewSha256,selectedFeatureSha256:selectedPreFeatureDigest(wind),durableEvidenceSha256:h("independent NOAA custody"),durableReadAtUtc:iso(at-20000)}]};
 const authorityWire=f.wire(receipt);
 const partial=[];Object.defineProperty(partial,"unavailableSources",{value:1,enumerable:false});
 const reviewWith=(extra,connect)=>createProductionPreReviewer({...f.config,...extra,sourcePool:{connect},sourceReadTrust:{manifestSha256:f.permit.manifestSha256,rightsSha256:f.permit.expectedReviewedSourceRightsSha256},signal:new AbortController().signal,assertCommissioned:async()=>true,readExactSignedLaneReceipt:async()=>authorityWire});
 const outages=[
  ["reader throws",{readReviewedSupplemental:async()=>{throw Error("peer down")}}],
  ["no reader configured",{}],
  ["partial source outage",{readReviewedSupplemental:async()=>partial}],
  ["malformed reader result",{readReviewedSupplemental:async()=>"not rows"}]
 ];
 for(const [name,extra] of outages){
  let reads=0;
  const out=await reviewWith(extra,async()=>{reads++;throw Error("forbidden")})(f.permit);
  assert.equal(out.status,"PRE_REVIEW_SUPPLEMENTAL_UNAVAILABLE",name);assert.equal(out.issued,0,name);assert.equal(reads,0,name);
 }
 // A reader that answers with no row is genuine absence: it passes the outage
 // gate and reaches the material read, which refuses this fixture's historical
 // scope before any source access. The outage gate never returns a status here.
 const absentOut=await reviewWith({readReviewedSupplemental:async()=>[]},async()=>{throw Error("forbidden")})(f.permit).catch(e=>({threw:String(e?.message??e)}));
 assert.notEqual(absentOut.status,"PRE_REVIEW_SUPPLEMENTAL_UNAVAILABLE","genuine absence is not an outage");
 assert.equal(absentOut.threw,"UV022_PRODUCTION_PRE_HISTORICAL_READ_SCOPE","genuine absence reaches the material read");
});
test("F026/F042: standalone conditional exact packet remains base-bound until supplemental attestation is connected",()=>{
 const f=fixture({conditional:true}),at=Date.parse(f.scope.issuedAtUtc),wind={featureName:"origin_metar_wind_kt",value:12,source:"NOAA_METAR",sourceVersion:"verified-weather-original",informationAvailableAt:new Date(at-30000)};
 const receipt={...f.receipt,fields:[...f.receipt.fields,{field:wind.featureName,disposition:"REVIEWED_DERIVED_BUCKET",purpose:"independent_research",fieldReviewSha256:f.config.policy.dispositions.find(x=>x.field===wind.featureName).reviewSha256,selectedFeatureSha256:selectedPreFeatureDigest(wind),durableEvidenceSha256:h("independent NOAA custody"),durableReadAtUtc:iso(at-20000)}]};
 const material={...f.material,buildAt:stamp=>({scope:{...f.scope,issuedAtUtc:stamp},features:f.features.map(x=>x.featureName===wind.featureName?wind:x)})};
 const wire=createPreReviewIssuer(f.config)({permit:f.permit,material,authorityWire:f.wire(receipt)});
 const proof=f.verify({permit:f.permit,wire,policy:f.compiled}),bound=proof.bindFeatures(f.features,f.scope.issuedAtUtc,f.scope.sourceExpiresAtUtc);
 assert.deepEqual(proof.reviewedSupplementalFields,[]);
 assert.ok(bound.preparedFragment);
 const draft=buildCanonicalPreFragment(f.compiled,{...f.scope,transformedAtUtc:f.scope.issuedAtUtc},f.features,{packetId:bound.preparedFragment.packetId,rowId:bound.preparedFragment.rowId,separatelyVerifiedFields:bound.separatelyVerifiedFields});
 assert.equal(draft.packetSha256,bound.preparedFragment.packetSha256);
});

test("F026/F042: exact detached attestation reconstructs independently signed stable weather; missing or drifted proof cannot certify it",()=>{
 const f=fixture({conditional:true}),at=Date.parse(f.scope.issuedAtUtc);
 const wind={featureName:"origin_metar_wind_kt",value:12,source:"NOAA_METAR",sourceVersion:"verified-weather-original",informationAvailableAt:new Date(at-30000)};
 const features=f.features.map(x=>x.featureName===wind.featureName?wind:x);
 const baseWire=createPreReviewIssuer(f.config)({permit:f.permit,material:f.material,authorityWire:f.wire()});
 const raw=JSON.parse(Buffer.from(baseWire.payloadBase64,"base64").toString());
 raw.fields.push({field:wind.featureName,selectedFeatureSha256:selectedPreFeatureDigest(wind),independentEvidenceSha256:h("fixture independent weather evidence")});
 const pin=raw.preparedFragment;
 const draft=buildCanonicalPreFragment(f.compiled,{...f.scope,transformedAtUtc:f.scope.issuedAtUtc},features,{packetId:pin.packetId,rowId:pin.rowId,separatelyVerifiedFields:["origin_icao"]});
 raw.preparedFragment.packetSha256=draft.packetSha256;
 const bytes=Buffer.from(JSON.stringify(raw)),wire={payloadBase64:bytes.toString("base64"),signatureBase64:sign(null,bytes,f.reviewer.privateKey).toString("base64")};
 const proof=f.verify({permit:f.permit,wire,policy:f.compiled}),now=iso(at+1000);
 const material=values=>({...f.material,observedAtUtc:now,buildAt:stamp=>({scope:{...f.scope,issuedAtUtc:stamp},features:values})});
 const r=reconstructDetachedPreFragment({proof,packetPolicy:f.compiled,material:material(features)});
 assert.equal(r.draft.packetSha256,draft.packetSha256);assert.equal(r.draft.packet.rows[0].featureBuckets.wind_band,1);
 assert.equal(r.draft.scientificLabelQualified,false);
 const missing=features.map(x=>x===wind?{featureName:wind.featureName,value:null,source:null,sourceVersion:null,informationAvailableAt:null}:x);
 assert.throws(()=>reconstructDetachedPreFragment({proof,packetPolicy:f.compiled,material:material(missing)}),/SIGNED_FIELD_READBACK_MISSING/);
 assert.throws(()=>reconstructDetachedPreFragment({proof,packetPolicy:f.compiled,material:material(features.map(x=>x===wind?{...wind,value:13}:x))}),/SELECTED_VALUE_DRIFT/);
 // A same-bucket value drift is still rejected by the signed exact digest.
 assert.equal(buildCanonicalPreFragment(f.compiled,{...f.scope,transformedAtUtc:f.scope.issuedAtUtc},features.map(x=>x===wind?{...wind,value:13}:x),{packetId:pin.packetId,rowId:pin.rowId,separatelyVerifiedFields:["origin_icao"]}).packetSha256,draft.packetSha256);
});


test("I288/T285: PRE issuer, writer and attestation use the same isolated optional receipt projection",async()=>{
 const {captureReviewedPreSupplementalRows:shared}=await import("../server/collection/receipt.mjs");
 const {captureReviewedPreSupplementalRows:writer}=await import("../server/collection/pre-queue.mjs");
 assert.equal(writer,shared);
 const good={field:"airport_congestion_1h",value:0,source:"REVIEWED_HISTORIC_CONTEXT"},rows=[null,good];let invoked=0;
 Object.defineProperty(rows,"0",{enumerable:true,get(){invoked++;throw Error("bad optional peer")}});
 Object.defineProperty(rows,"filter",{get(){invoked++;throw Error("no filter")}});
 const r=shared(rows,["airport_congestion_1h"]);assert.equal(r.receipts.length,1);assert.equal(r.receipts[0].value,0);assert.equal(r.unavailable,1);assert.equal(invoked,0);
});

test("I297/T294: genuine independently signed stable supplemental standalone proof survives writer and detached reconstruction",async()=>{
 const {selectProofBoundPreMaterial}=await import("../server/collection/pre-queue.mjs");
 const f=fixture({conditional:true}),at=Date.parse(f.scope.issuedAtUtc);
 const wind={featureName:"origin_metar_wind_kt",value:12,source:"NOAA_METAR",sourceVersion:"verified-weather-original",informationAvailableAt:new Date(at-30000)};
 const age={featureName:"prior_aircraft_adsb_position_age_seconds",value:30,source:"ADSB_LOL",sourceVersion:"verified-adsb-position",informationAvailableAt:new Date(at-30000)};
 const signed=(v)=>{const d=f.config.policy.dispositions.find(x=>x.field===v.featureName);return {field:v.featureName,disposition:d.disposition,purpose:d.disposition==="PURPOSE_BOUND_REFERENCE_LANE"?"identify":"independent_research",fieldReviewSha256:d.reviewSha256,selectedFeatureSha256:selectedPreFeatureDigest(v),durableEvidenceSha256:h("independent "+v.featureName),durableReadAtUtc:iso(at-20000)}};
 const wire=f.wire({...f.receipt,fields:[...f.receipt.fields,signed(wind),signed(age)]});
 const all=[...f.features.filter(x=>x.featureName!==wind.featureName),wind,age];
 const material={...f.material,buildAt:stamp=>({scope:{...f.scope,issuedAtUtc:stamp},features:all})};
 const readFields=allowPreparedSupplemental=>selectReviewedSupplementalReadFields({permit:f.permit,policySha256:f.config.policySha256,authorityWire:wire,authorityKey:f.authority.publicKey,allowPreparedSupplemental});
 assert.deepEqual(readFields(false),[]);
 assert.deepEqual(readFields(true),[wind.featureName]);
 const signedProof=createPreReviewIssuer({...f.config,allowPreparedSupplemental:true})({permit:f.permit,material,authorityWire:wire});
 const proof=f.verify({permit:f.permit,wire:signedProof,policy:f.compiled});
 assert.deepEqual(proof.reviewedSupplementalFields,[wind.featureName]);
 const stable=all.map(x=>x===age?{featureName:age.featureName,value:null,source:null,sourceVersion:null,informationAvailableAt:null}:x);
 const now=iso(at+1000),prepared={...f.material,observedAtUtc:now,buildAt:stamp=>({scope:{...f.scope,issuedAtUtc:stamp},features:stable})};
 const written=selectProofBoundPreMaterial({prepared,proof,claim:f.scope,issuedAtUtc:now,optionalReceived:true,policy:f.compiled});
 assert.equal(written.material.features.find(x=>x.featureName===wind.featureName).value,12);
 const attestation=reconstructDetachedPreFragment({proof,packetPolicy:f.compiled,material:prepared});
 assert.equal(attestation.draft.packetSha256,written.verifiedFields.preparedFragment.packetSha256);
 assert.equal(attestation.draft.packet.rows[0].featureBuckets.wind_band,1);
 const changed={...prepared,buildAt:stamp=>({scope:{...f.scope,issuedAtUtc:stamp},features:stable.map(x=>x===wind?{...wind,value:13}:x)})};
 assert.throws(()=>selectProofBoundPreMaterial({prepared:changed,proof,claim:f.scope,issuedAtUtc:now,optionalReceived:true,policy:f.compiled}),/PREPARED_FRAGMENT_DRIFT/);
 assert.throws(()=>reconstructDetachedPreFragment({proof,packetPolicy:f.compiled,material:changed}),/SELECTED_VALUE_DRIFT/);
});
test("I297/T294: invalid lane authority cannot reach optional or original reads even with a configured source",async()=>{
 const f=fixture();let optional=0,original=0;
 const review=createProductionPreReviewer({...f.config,sourcePool:{connect:async()=>{original++;throw Error("not allowed")}},sourceReadTrust:{manifestSha256:f.permit.manifestSha256,rightsSha256:f.permit.expectedReviewedSourceRightsSha256},signal:new AbortController().signal,assertCommissioned:async()=>true,readExactSignedLaneReceipt:async()=>f.wire(f.receipt,f.reviewer.privateKey),readReviewedSupplemental:async()=>{optional++;return []}});
 await assert.rejects(review(f.permit),/AUTHORITY_SIGNATURE/);
 assert.deepEqual([optional,original],[0,0]);
});
