// The later-records producer, checked against the code that consumes its output:
// the enrollment reader for packets and the proof signer for lane receipts.
import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {laterCycleFacts,laterLeadMs,selectLaterCandidates,buildLaterPacket,buildLaterShard,buildIndexRevision,
 bindReferenceLinkPolicy,buildLaneReceipt,laterTimingPolicyBytes,safeCode,PUBLISH_MARGIN_MS} from "../server/collection/later-producer.mjs";
import {readProductionEnrollmentPacket} from "../server/collection/production.mjs";
import {createPreReviewIssuer} from "../server/collection/review.mjs";
import {createPreFieldProofVerifier} from "../server/collection/pre.mjs";
import {loadPacketBPolicy,researchDigest} from "../server/collection/packet.mjs";
import {verifyP6DayEpochExternalReview} from "../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs";
import {setup,contract,profile,h,iso} from "./packet-fixture.mjs";

const fingerprint=k=>createHash("sha256").update(k.export({type:"spki",format:"der"})).digest("hex");
const pem=k=>k.export({type:"spki",format:"pem"}).toString();
const NOW=Date.parse("2026-12-31T08:00:00.000Z"),SIX=21600000;
const LINKED=["origin_icao","destination_icao","operating_carrier"];

function dailyPolicy(over={}){
 return Buffer.from(JSON.stringify({
  nativeLaterReview:{approved:true,privatePublicationApproved:true,laterReviewerFingerprintSha256:h("later"),
   standaloneNoT24ProtocolSha256:h("standalone"),frameSha256:h("frame"),configSha256:h("config"),
   runAndRetentionEvidenceSha256:h("run"),selectedTConfig:{version:"v1",artifactHash:h("time"),semanticsEvidenceSha256:h("time"),
    verifiedProviderNativeSchedule:true,milestone:"departure.scheduledTime.utc"},
   maximumPopulationStalenessSeconds:10800,maximumPrivateRetentionHours:168,
   proofReviewLeadSecondsByHorizon:{"T-24h":900,"T-6h":300,"T-90m":300},
   validFromUtc:"2026-12-30T00:00:00.000Z",validUntilUtc:"2027-01-31T00:00:00.000Z",...over},
  conditionalPreFeatureReview:{approved:true,protocolSha256:h("conditional"),externalContentUseReviewSha256:h("content")}}));
}
function facts(over){
 const bytes=dailyPolicy(over);
 return laterCycleFacts({dailyPolicyBytes:bytes,dailyPolicySha256:createHash("sha256").update(bytes).digest("hex"),
  standaloneProtocolSha256:h("standalone"),conditionalProtocolSha256:h("conditional")});
}
function candidate({conditional=true,cutoffIn=1800000,flight="1"}={}){
 const cutoff=NOW+cutoffIn,id=conditional?"leg:g5a:"+h("service"+flight):"leg:p5v1:"+h("native"+flight);
 return {manifestSha256:h("manifest"),queryDigestSha256:h("query"),expectedSourcePopulationQueryId:"12345678-1234-4234-9234-123456789012",
  expectedSourceResponseSha256:h("response"),runDayIndex:2,slot:"HUB",horizon:"T-6h",airportIcao:"WSSS",flightInstanceId:id,
  expectedGithubSourceRunId:"12345678910",expectedReviewedReleaseSha256:h("release"),expectedReviewedSourceRightsSha256:h("rights"),
  expectedProviderContractSha256:h("provider"),expectedEarlyDrawSha256:h("draw"),selectedTNativeUtc:iso(cutoff+SIX),cutoffUtc:iso(cutoff),
  sourceAvailableAtUtc:iso(NOW-120000),sourceBoundAtUtc:iso(NOW-110000),sourceExpiresAtUtc:iso(NOW+82800000),
  candidateIdentityTier:conditional?"CONDITIONAL_QUERY_FILTERED_SERVICE":"PROVIDER_NATIVE_OPERATING_LEG",
  ...(conditional?{candidateProtocolSha256:h("conditional"),candidateStableServiceKeySha256:h("service"+flight),
   candidateOperatorFlightNumber:"SQ 123",candidateDestinationIcao:"OMAA"}:{})};
}
const build=c=>buildLaterPacket({candidate:c,facts:facts(),codeSha:"a".repeat(40),builderSha256:h("builder"),builderFrozenAtUtc:iso(NOW-86400000)});
const enrollmentScope=()=>({approvedCodeSha:"a".repeat(40),manifestSha256:h("manifest"),rightsSha256:h("rights"),
 independentlyApprovedStandaloneProtocolSha256:h("standalone"),conditionalPreScope:{protocolSha256:h("conditional")}});

test("cycle facts come only from the pinned, approved daily policy",()=>{
 assert.equal(facts().frameSha256,h("frame"));
 const bytes=dailyPolicy();
 const read=over=>laterCycleFacts({dailyPolicyBytes:bytes,dailyPolicySha256:createHash("sha256").update(bytes).digest("hex"),
  standaloneProtocolSha256:h("standalone"),conditionalProtocolSha256:h("conditional"),...over});
 assert.throws(()=>read({dailyPolicySha256:h("other")}),/DAILY_POLICY_PIN/);
 assert.throws(()=>read({standaloneProtocolSha256:h("other")}),/STANDALONE_PROTOCOL_NOT_APPROVED/);
 assert.throws(()=>read({conditionalProtocolSha256:h("other")}),/CONDITIONAL_PROTOCOL_NOT_IN_POLICY/);
 assert.throws(()=>facts({approved:false}),/LATER_REVIEW_NOT_IN_POLICY/);
 assert.throws(()=>facts({frameSha256:"short"}),/LATER_REVIEW_DIGESTS/);
});

test("F019 only flights that can still be proven are prepared, each once; source age counts from arrival, not binding",()=>{
 const f=facts(),taken=new Set(),good=candidate();
 assert.equal(laterLeadMs(f,"T-6h",true),900000);
 assert.equal(laterLeadMs(f,"T-6h",false),300000);
 const floor=900000+PUBLISH_MARGIN_MS;
 const got=selectLaterCandidates({nowMs:NOW,facts:f,taken,candidates:[good,good,
  candidate({flight:"2",cutoffIn:floor}),
  candidate({flight:"3",conditional:false,cutoffIn:floor}),
  {...candidate({flight:"4"}),horizon:"T-24h"},
  {...candidate({flight:"5"}),candidateProtocolSha256:h("other")},
  {...candidate({flight:"6"}),sourceAvailableAtUtc:iso(NOW-4*3600000)}]});
 assert.equal(got.selected.length,2);
 assert.deepEqual(got.skipped,{otherHorizon:1,alreadyPublished:1,tooLateForProof:1,outsideCycle:0,protocolMismatch:1,sourceTooOld:1});
 assert.equal(selectLaterCandidates({nowMs:NOW,facts:f,taken,candidates:[good]}).selected.length,0);
});

test("the enrollment reader accepts both kinds of produced packet, and nothing looser",async()=>{
 for(const conditional of [true,false]){
  const made=build(candidate({conditional}));
  const entry={bytes:made.bytes,packetSha256:createHash("sha256").update(made.bytes).digest("hex")};
  const parsed=await readProductionEnrollmentPacket(entry,enrollmentScope(),async()=>true);
  assert.equal(parsed.args[3],"T-6h");
  assert.deepEqual(build(candidate({conditional})).bytes,made.bytes);
  const unapproved={...enrollmentScope()};delete unapproved.independentlyApprovedStandaloneProtocolSha256;
  await assert.rejects(readProductionEnrollmentPacket(entry,unapproved,async()=>true),/ENROLLMENT_STANDALONE_APPROVAL/);
 }
});

test("a shard and its index revision stay inside the day's signed review",()=>{
 const keys=generateKeyPairSync("ed25519"),made=[build(candidate()),build(candidate({conditional:false,flight:"2"}))];
 const trust={manifestSha256:h("manifest"),reviewedCodeSha:"a".repeat(40),calendarSha256:h("calendar"),releaseSha256:h("release"),
  rightsSha256:h("rights"),dayReviewerFingerprintSha256:fingerprint(keys.publicKey)};
 const sourceRoute={filePath:"data-collection/phase5/frozen/source_day02.json",fileSha256:h("source")};
 const shard=buildLaterShard({items:made,sourceRoute,runDayIndex:2,shardIndex:3,trust});
 for(const p of [...shard.packets,shard.registry])assert.match(p.path,/^data-collection\/phase5\/frozen\/[A-Za-z0-9_-]{8,100}\.json$/);
 const head={revision:1,sha256:h("head"),validUntilUtc:iso(NOW+7200000),retentionNotAfterUtc:iso(NOW+86400000),
  index:{schema:"v39.phase6.run-day-scoped-append-only-index.v1",runDayIndex:2,revision:1,previousIndexSha256:null,entries:[sourceRoute]}};
 const built=buildIndexRevision({head,shard,sourceRoute,runDayIndex:2,shardIndex:3,trust,atMs:NOW,retentionMs:NOW+86400000,dayKey:keys.privateKey});
 const review=built.wire.review;
 assert.equal(review.indexRevision,2);assert.equal(review.previousIndexSha256,h("head"));
 assert.equal(review.validUntilUtc,head.validUntilUtc);
 assert.ok(Date.parse(built.route.hardLatestUtc)-NOW<=180*60000);
 assert.equal(JSON.parse(built.indexBytes).entries.length,2);
 verifyP6DayEpochExternalReview({wire:built.wire,publicKeyPem:pem(keys.publicKey),pins:{independentExternalReviewerSignaturePinsApproved:true,
  expectedRunDayIndex:2,expectedIndexRevision:2,expectedIndexSha256:review.indexSha256,expectedPreviousIndexSha256:h("head"),
  expectedReviewedCodeSha:trust.reviewedCodeSha,expectedManifestSha256:trust.manifestSha256,expectedCalendarSha256:trust.calendarSha256,
  expectedReleaseSha256:trust.releaseSha256,expectedRightsSha256:trust.rightsSha256,expectedExternalReviewEvidenceSha256:shard.reviewEvidenceSha256,
  expectedReviewerPublicKeyFingerprintSha256:trust.dayReviewerFingerprintSha256}});
 assert.throws(()=>buildIndexRevision({head:{...head,validUntilUtc:iso(NOW)},shard,sourceRoute,runDayIndex:2,shardIndex:3,trust,atMs:NOW,retentionMs:NOW+86400000,dayKey:keys.privateKey}),/DAY_REVIEW_ENDS_BEFORE_THE_CUTOFFS/);
});

// Field rules in which every flight identifier has a link-only lane.
function linkedRules(){
 const dispositions=setup().dispositions.map(d=>d.disposition!=="LONG_TERM_RIGHTS_REQUIRED"?d:
  {...d,disposition:LINKED.includes(d.field)?"PURPOSE_BOUND_REFERENCE_LANE":"INDEPENDENT_SOURCE_EXACT_LANE"});
 const rules=setup(contract,profile,dispositions);
 return {rules,policySha256:researchDigest(rules.review)};
}
function storedLinkRules(rules){
 return {schema:"v39.phase7.pre-reference-link-purpose-policy.v1",termsReviewSha256:rules.profile.termsReviewSha256,
  independentPurposeReviewSha256:h("purpose"),scope:"SINGLE_ORIGINAL_MEMBER_LINK_ONLY",allowSubstituteCompilation:false,
  allowPerFlightTrainingLink:false,fields:LINKED.map(field=>({field,purpose:"link",kind:"airport_icao",
   fieldReviewSha256:rules.dispositions.find(d=>d.field===field).reviewSha256}))};
}

test("the stored link rules are restated for the cycle without changing what may be linked",()=>{
 const {rules,policySha256}=linkedRules(),stored=storedLinkRules(rules);
 const bound=bindReferenceLinkPolicy({stored,policy:rules,policySha256,facts:facts()});
 assert.deepEqual(Object.fromEntries(bound.fields.map(f=>[f.field,f.kind])),
  {origin_icao:"airport_icao",destination_icao:"airport_icao",operating_carrier:"airline_icao"});
 assert.equal(bound.validUntilUtc,facts().validUntilUtc);
 assert.throws(()=>bindReferenceLinkPolicy({stored:{...stored,fields:stored.fields.slice(1)},policy:rules,policySha256,facts:facts()}),/REFERENCE_POLICY_FIELDS/);
 assert.throws(()=>bindReferenceLinkPolicy({stored:{...stored,termsReviewSha256:h("other")},policy:rules,policySha256,facts:facts()}),/REFERENCE_POLICY_TERMS/);
 assert.throws(()=>bindReferenceLinkPolicy({stored:{...stored,allowPerFlightTrainingLink:true},policy:rules,policySha256,facts:facts()}),/REFERENCE_POLICY/);
});

test("the produced lane receipt is accepted by the proof signer and its proof verifies",()=>{
 const f=facts(),{rules,policySha256}=linkedRules();
 const authority=generateKeyPairSync("ed25519"),reviewer=generateKeyPairSync("ed25519");
 for(const conditional of [true,false]){
  const permit={...build(candidate({conditional})).prePermit,manifestSha256:rules.review.manifestSha256,
   expectedReviewedSourceRightsSha256:rules.review.rightsSha256};
  const cutoff=Date.parse(permit.selectedTNativeUtc)-SIX,expiry=NOW+82800000;
  const scope={manifestSha256:permit.manifestSha256,rightsSha256:permit.expectedReviewedSourceRightsSha256,
   queryDigestSha256:permit.queryDigestSha256,populationQueryId:permit.expectedSourcePopulationQueryId,
   sourceResponseSha256:permit.expectedSourceResponseSha256,flightInstanceId:permit.flightInstanceId,horizon:"T-6h",runDayIndex:2,
   selectedNativeTUtc:permit.selectedTNativeUtc,cutoffUtc:iso(cutoff),sourceExpiresAtUtc:iso(expiry),issuedAtUtc:iso(NOW)};
  const seen={source:"AERODATABOX_FIDS",sourceVersion:permit.expectedSourceResponseSha256,informationAvailableAt:new Date(NOW-60000)};
  const features=[{featureName:"origin_icao",value:"WSSS",...seen},{featureName:"destination_icao",value:"OMAA",...seen},
   {featureName:"operating_carrier",value:"SIA",...seen},{featureName:"reported_pre_departure_status",value:"Expected",...seen},
   {featureName:"origin_metar_wind_kt",value:null}];
  const material={plannedRequestMs:NOW-180000,observedAtUtc:iso(NOW),buildAt:at=>({scope:{...scope,issuedAtUtc:at},features})};
  const linkPolicy=bindReferenceLinkPolicy({stored:storedLinkRules(rules),policy:rules,policySha256,facts:f});
  const authorityWire=buildLaneReceipt({permit,material,policy:rules,policySha256,linkPolicy,authorityKey:authority.privateKey});
  const text=Buffer.from(authorityWire.payloadBase64,"base64").toString("utf8");
  for(const value of ["WSSS","OMAA","SIA","Expected"])assert.ok(!text.includes(value),"a flight value left the source read: "+value);
  const timingPolicyBytes=laterTimingPolicyBytes({facts:f,manifestSha256:rules.review.manifestSha256});
  const issue=createPreReviewIssuer({policy:rules,policySha256,timingPolicyBytes,
   timingPolicySha256:createHash("sha256").update(timingPolicyBytes).digest("hex"),authorityPublicKeyPem:pem(authority.publicKey),
   authorityFingerprintSha256:fingerprint(authority.publicKey),proofSigningKey:reviewer.privateKey,
   proofReviewerFingerprintSha256:fingerprint(reviewer.publicKey),forbiddenSignerFingerprints:["day","query","later","post"].map(h),
   conditionalProtocolSha256:h("conditional")});
  const wire=issue({permit,material,authorityWire});
  const verify=createPreFieldProofVerifier({policySha256,reviewerPublicKeyPem:pem(reviewer.publicKey),
   reviewerFingerprintSha256:fingerprint(reviewer.publicKey)});
  const bound=verify({permit,wire,policy:loadPacketBPolicy(rules,policySha256)}).bindFeatures(features,scope.issuedAtUtc,scope.sourceExpiresAtUtc);
  assert.deepEqual([...bound.separatelyVerifiedFields].sort(),[...LINKED].sort());
 }
});

test("a field with a value and no approved lane stops the receipt",()=>{
 const f=facts(),{rules,policySha256}=linkedRules();
 const permit={...build(candidate()).prePermit,manifestSha256:rules.review.manifestSha256};
 const cutoff=Date.parse(permit.selectedTNativeUtc)-SIX;
 const material={observedAtUtc:iso(NOW),buildAt:()=>({scope:{sourceExpiresAtUtc:iso(cutoff+3600000)},features:[
  {featureName:"scheduled_arrival_utc",value:iso(cutoff+SIX),source:"AERODATABOX_FIDS",sourceVersion:h("response"),informationAvailableAt:new Date(NOW)}]})};
 const linkPolicy=bindReferenceLinkPolicy({stored:storedLinkRules(rules),policy:rules,policySha256,facts:f});
 assert.throws(()=>buildLaneReceipt({permit,material,policy:rules,policySha256,linkPolicy,authorityKey:generateKeyPairSync("ed25519").privateKey}),
  /NO_APPROVED_LANE_FOR_FIELD/);
});

test("logged failures are codes, never messages that could quote a stored value",()=>{
 assert.equal(safeCode(Error("UV022_LATER_PRODUCER_CLOCK")),"UV022_LATER_PRODUCER_CLOCK");
 assert.equal(safeCode(Error('duplicate key value "WSSS" violates')),"UNCLASSIFIED");
 assert.equal(safeCode({message:"secret value here",code:"23505"}),"POSTGRES_23505");
});

test("a cycle with 24-hour records on never claims none was observed",()=>{
 const make=over=>buildLaterPacket({candidate:candidate(),facts:facts(over),codeSha:"a".repeat(40),
  builderSha256:h("builder"),builderFrozenAtUtc:iso(NOW-86400000)}).prePermit.reviewedStandaloneLaterNoT24;
 assert.equal(make().missingT24Class,"HONEST_T24_UNOBSERVED_NOT_BACKFILLED");
 const on=make({nativeT24ReviewApproved:true});
 assert.equal(on.missingT24Class,"T24_NOT_READ_BY_THIS_RECORD");
 assert.equal(on.schema,"v39.phase5.standalone-later-asof-t24-not-read.v1");
});
