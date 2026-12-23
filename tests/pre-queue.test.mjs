import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {createPreFieldProofVerifier,selectedPreFeatureDigest} from "../server/collection/pre.mjs";
import {loadPacketBPolicy,buildCanonicalPreFragment,researchDigest} from "../server/collection/packet.mjs";
import {cfg as policyFixture} from "./packet-fixture.mjs";
import {summarizeRuntimeResult} from "../server/collection/runtime.mjs";
import {PRE_SOURCE_SLOT_COUNTS} from "../server/collection/pre.mjs";
import {readOptionalPreSupplementalWithinWindow,createProductionPreQueue,createProductionPreTick,selectProofBoundPreMaterial,verifyT24WitnessReview,reapProductionPreLeasesOnce,isMemberLocalPreProofRefusal,isIndependentPreflightOnlyHold,isIndependentSourceFenceBusyHold,captureReviewedPreSupplementalRows,snapshotReviewedPreRosterPage,snapshotClaimedPreLeases} from "../server/collection/pre-queue.mjs";
test("F026/F048 W065: stopped and unauthenticated PRE roster never checks out a writer",async()=>{
 let calls=0;const pool={connect:async()=>{calls++;throw Error("forbidden")}},c=new AbortController();
 const queue=createProductionPreQueue({pool,fragmentReader:pool,fragmentReaderLogin:"phase7_pre_reader_fixture",scope:{},authenticatePacket:async()=>false,assertCommissioned:async()=>true,liveAdmission:async()=>true,signal:c.signal});
 const cfg={owner:"ci-owner",allowedHorizons:["T-24h"],limit:2,leaseSeconds:120};
 const r=await queue.claim([{bytes:Buffer.from("untrusted"),packetSha256:"a".repeat(64)}],cfg);
 assert.equal(r.status,"PRE_SIGNED_ROSTER_REJECTED");assert.equal(r.rejected,1);assert.equal(calls,0);
 await assert.rejects(queue.preserve({}),/UNKNOWN_CLAIM/);
 await assert.rejects(queue.claim([],{...cfg,limit:3}),/CLAIM_SCOPE/);
 c.abort();const tick=createProductionPreTick({queue,readReviewedEntries:async()=>{throw Error("forbidden")},...cfg,signal:c.signal});
 assert.equal((await tick()).status,"PRE_STOPPED");assert.equal(calls,0);
});
test("F026/F048 S019: independent PRE wake reports uncertain member separately and continues verified peer",async()=>{
 let reads=0;const queue={claim:async()=>({status:"PRE_CLAIMS_COMMITTED",claimed:2,selected:2,privateClaims:[1,2]}),preserve:async n=>{if(n===1)throw Error("uncertain");return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true}}};
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>{reads++;return []},owner:"ci-owner",allowedHorizons:["T-24h"],limit:2,leaseSeconds:120,signal:new AbortController().signal});
 const r=await tick();assert.equal(reads,1);assert.equal(r.processed,2);assert.equal(r.verified,1);assert.equal(r.outcomes.PRE_EXECUTION_UNKNOWN_NO_REPLAY,1);assert.equal(r.outcomes.PRE_FRAGMENT_VERIFIED,1);
});

test("F026/F048 S019: conflicting authenticated PRE packets never select either version",async()=>{
 const H=x=>x.repeat(64),hash=b=>createHash("sha256").update(b).digest("hex"),scope={manifestSha256:H("a"),rightsSha256:H("b"),approvedCodeSha:"c".repeat(40)};
 function packet(variant){const bytes=Buffer.from(JSON.stringify({schema:"v39.phase5.github-native-t24-pre-witness-reviewed.v1",reviewedCodeSha:scope.approvedCodeSha,witnessReview:{variant},prePermit:{manifestSha256:scope.manifestSha256,queryDigestSha256:H("d"),flightInstanceId:"leg:test:12345",horizon:"T-24h",selectedTNativeUtc:"2026-12-17T00:00:00.000Z",expectedSourcePopulationQueryId:"12345678-1234-4234-9234-123456789012",expectedSourceResponseSha256:H("e"),expectedReviewedSourceRightsSha256:scope.rightsSha256,maxPopulationStalenessSeconds:3600,runDayIndex:18,independentlyReviewedNativeTEvidenceSha256:H("f"),identityEvidenceTier:"PROVIDER_NATIVE_OPERATING_LEG"}}));return {bytes,packetSha256:hash(bytes)}}
 let opened=0;const pool={connect:async()=>{opened++;throw Error("forbidden")}};
 const queue=createProductionPreQueue({pool,fragmentReader:pool,fragmentReaderLogin:"phase7_pre_reader_fixture",scope,authenticatePacket:async()=>true,assertCommissioned:async()=>true,liveAdmission:async()=>true,signal:new AbortController().signal});
 const r=await queue.claim([packet(1),packet(2),packet(1)],{owner:"ci-owner",allowedHorizons:["T-24h"],limit:2,leaseSeconds:120});
 assert.equal(r.status,"PRE_SIGNED_ROSTER_REJECTED");assert.equal(r.conflictingMembers,1);assert.equal(r.rejected,3);assert.equal(opened,0);
 const noTrust=await queue.claim([packet(1)],{owner:"ci-owner",allowedHorizons:["T-24h"],limit:2,leaseSeconds:120});assert.equal(noTrust.status,"PRE_REVIEW_UNAVAILABLE");assert.equal(noTrust.claimed,0);assert.equal(opened,0);
});

test("F026/F048 W065 S029: existing independent Ed25519 field proof binds real values and preserves optional missingness",()=>{
 const keys=generateKeyPairSync("ed25519"),input=structuredClone(policyFixture);
 input.dispositions=input.dispositions.map(d=>d.disposition==="LONG_TERM_RIGHTS_REQUIRED"?{...d,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:d);
 input.review.dispositionsSha256=researchDigest(input.dispositions);
 const policy=loadPacketBPolicy(input,researchDigest(input.review));
 const verify=createPreFieldProofVerifier({policySha256:policy.reviewSha256,reviewerPublicKeyPem:keys.publicKey.export({type:"spki",format:"pem"}).toString(),reviewerFingerprintSha256:createHash("sha256").update(keys.publicKey.export({type:"spki",format:"der"})).digest("hex")});
 const permit={manifestSha256:policy.review.manifestSha256,expectedReviewedSourceRightsSha256:policy.review.rightsSha256,horizon:"T-6h",selectedTNativeUtc:"2026-12-17T12:00:00.000Z"};
 const feature={featureName:"origin_icao",value:"WSSS",informationAvailableAt:new Date("2026-12-17T05:40:00.000Z"),source:"AERODATABOX_FIDS",sourceVersion:"fixture"};
 const proof={schema:"v39.phase7.separate-pre-field-proof.v1",manifestSha256:permit.manifestSha256,rightsSha256:permit.expectedReviewedSourceRightsSha256,policySha256:policy.reviewSha256,permitSha256:researchDigest(permit),issuedAtUtc:"2026-12-17T05:45:00.000Z",validUntilUtc:"2026-12-17T06:00:00.000Z",fields:[{field:"origin_icao",selectedFeatureSha256:selectedPreFeatureDigest(feature),independentEvidenceSha256:researchDigest("synthetic proof")}]};
 const wire=x=>{const bytes=Buffer.from(JSON.stringify(x));return {payloadBase64:bytes.toString("base64"),signatureBase64:sign(null,bytes,keys.privateKey).toString("base64")}};
 const v=verify({permit,policy,wire:wire(proof)}),issued="2026-12-17T05:57:00.000Z",expiry="2026-12-17T07:00:00.000Z";
 assert.deepEqual(v.bindFeatures([feature,{featureName:"origin_metar_wind_kt",value:null}],issued,expiry),{separatelyVerifiedFields:["origin_icao"]});
 assert.throws(()=>v.bindFeatures([{...feature,value:"KJFK"}],issued,expiry),/SELECTED_VALUE_DRIFT/);
 assert.throws(()=>v.bindFeatures([feature],"2026-12-17T06:00:00.000Z",expiry),/LIVE_WINDOW/);
 assert.throws(()=>v.bindFeatures([feature],issued,"2026-12-17T05:59:00.000Z"),/LIVE_WINDOW/);
 assert.throws(()=>verify({permit:{...permit,horizon:"T-90m"},policy,wire:wire(proof)}),/PERMIT/);
 assert.throws(()=>verify({permit,policy,wire:{...wire(proof),signatureBase64:Buffer.alloc(64).toString("base64")}}),/SIGNATURE/);
 assert.throws(()=>verify({permit,policy,wire:wire({...proof,fields:[...proof.fields,...proof.fields]})}),/PERMIT/);
});


test("F026/W065: T24 witness review is exact and cannot substitute a later or conditional identity",()=>{
 const H=x=>x.repeat(64),p={horizon:"T-24h",flightInstanceId:"leg:p5v1:fixture",expectedRestrictedPreWriterRole:"phase5_fids_pre_writer_prod_20261107",expectedSourcePopulationQueryId:"12345678-1234-4234-9234-123456789012",expectedSourceResponseSha256:H("a"),queryDigestSha256:H("b"),reviewedFrameSha256:H("c"),reviewedConfigSha256:H("d"),selectedTNativeUtc:"2026-12-17T00:00:00.000Z",selectedTConfig:{verifiedProviderNativeSchedule:true,milestone:"departure.scheduledTime.utc",version:"v1",artifactHash:H("e")}};
 const w={expectedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",flightInstanceId:p.flightInstanceId,sourcePopulationQueryId:p.expectedSourcePopulationQueryId,expectedSourceResponseSha256:p.expectedSourceResponseSha256,expectedSourceQueryDigestSha256:p.queryDigestSha256,expectedFrameSha256:p.reviewedFrameSha256,expectedConfigSha256:p.reviewedConfigSha256,selectedTNativeUtc:p.selectedTNativeUtc,expectedT24CutoffUtc:"2026-12-16T00:00:00.000Z",expectedSelectedTVersion:p.selectedTConfig.milestone+":"+p.selectedTConfig.version+":"+p.selectedTConfig.artifactHash};
 assert.equal(verifyT24WitnessReview(p,w),true);
 assert.throws(()=>verifyT24WitnessReview(p,{...w,expectedT24CutoffUtc:"2026-12-16T00:00:01.000Z"}),/T24_WITNESS_SCOPE/);
 assert.throws(()=>verifyT24WitnessReview(p,{...w,expectedWitnessOnlyRole:p.expectedRestrictedPreWriterRole}),/T24_WITNESS_SCOPE/);
 assert.throws(()=>verifyT24WitnessReview(p,{...w,reviewedConditionalProtocolSha256:H("f")}),/T24_WITNESS_PROTOCOL/);
 assert.throws(()=>verifyT24WitnessReview({...p,horizon:"T-6h"},w),/T24_WITNESS_SCOPE/);
});

test("F048/W065: verified science, witness and queue acknowledgement are separate counters",async()=>{
 const q={claim:async()=>({status:"PRE_CLAIMS_COMMITTED",claimed:2,selected:2,privateClaims:[1,2]}),preserve:async n=>n===1?{status:"PRE_FRAGMENT_VERIFIED_QUEUE_ACK_UNKNOWN_NO_REPLAY",scientificPreVerified:true,t24WitnessVerified:true,queueAcknowledged:false}:{status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,t24WitnessVerified:false,queueAcknowledged:true}};
 const tick=createProductionPreTick({queue:q,readReviewedEntries:async()=>[],owner:"ci-owner",allowedHorizons:["T-24h"],limit:2,leaseSeconds:120,signal:new AbortController().signal});
 const result=await tick();assert.equal(result.verified,2);assert.equal(result.t24WitnessVerified,1);assert.equal(result.queueAcknowledged,1);assert.equal(result.verifiedWithoutQueueAck,1);
});

// Metadata pins do not activate anything: exact DB match is a separate
// precondition of the actual queue adapter. Historical/default = 180s.
test("W076/S024: existing prospective execution profile is distinct from review lead and strictly manifest-bound",async()=>{
 const {bindProspectiveExecutionProfile,preExecutionWindowMs}=await import("../server/collection/policy.mjs");
 const h=x=>createHash("sha256").update(x).digest("hex"),scope={manifestSha256:h("manifest")};
 const profile={...scope,protocolSha256:h("protocol"),policySha256:h("policy"),reviewSha256:h("review"),reviewerFingerprintSha256:h("reviewer")};
 const p=bindProspectiveExecutionProfile(profile,scope);
 assert.deepEqual(["T-24h","T-6h","T-90m"].map(h=>preExecutionWindowMs(h,p)),[900000,900000,300000]);
 assert.deepEqual(["T-24h","T-6h","T-90m"].map(h=>preExecutionWindowMs(h,null)),[180000,180000,180000]);
 assert.throws(()=>bindProspectiveExecutionProfile({...profile,manifestSha256:h("foreign")},scope),/PROSPECTIVE_EXECUTION_PROFILE_SCOPE/);
 assert.throws(()=>bindProspectiveExecutionProfile({...profile,reviewLeadSeconds:300},scope),/PROSPECTIVE_EXECUTION_PROFILE_SCOPE/);
 assert.throws(()=>bindProspectiveExecutionProfile(null,scope),/PROSPECTIVE_EXECUTION_PROFILE_SCOPE/);
 profile.policySha256=h("drift");assert.notEqual(p.policySha256,profile.policySha256);
});

test("prospective PRE windows require a captured profile and never invoke profile getters",async()=>{
 const {bindProspectiveExecutionProfile,preExecutionWindowMs,prospectiveExecutionProfileArgs}=await import("../server/collection/policy.mjs");
 const h=x=>createHash("sha256").update(x).digest("hex"),scope={manifestSha256:h("manifest")};
 const p={...scope,protocolSha256:h("protocol"),policySha256:h("policy"),reviewSha256:h("review"),reviewerFingerprintSha256:h("reviewer")};
 let gets=0;const accessor={...p};
 Object.defineProperty(accessor,"policySha256",{enumerable:true,get(){gets++;return p.policySha256}});
 assert.throws(()=>bindProspectiveExecutionProfile(accessor,scope),/PROFILE_SCOPE/);assert.equal(gets,0);
 assert.throws(()=>bindProspectiveExecutionProfile(p,{get manifestSha256(){gets++;return scope.manifestSha256}}),/PROFILE_SCOPE/);
 assert.equal(gets,0);
 for(const forged of [p,{...p},Object.create(null)]){
  assert.throws(()=>preExecutionWindowMs("T-6h",forged),/PROFILE_SCOPE/);
  assert.throws(()=>prospectiveExecutionProfileArgs(forged),/PROFILE_SCOPE/);
 }
 const proxy=new Proxy(p,{get(){gets++;throw Error("unexpected property read")}});
 const bound=bindProspectiveExecutionProfile(proxy,scope);
 assert.equal(preExecutionWindowMs("T-6h",bound),900000);
 assert.deepEqual(prospectiveExecutionProfileArgs(bound),Object.values(p));assert.equal(gets,0);
});


test("F026 F048 S019: production PRE preserves verified peers and labels malformed attempted results as partial",async()=>{
 for(const malformed of [null,undefined,{}, {status:"invalid status"},{status:"PRE_FRAGMENT_VERIFIED",queueAcknowledged:true}]){
  let attempted=[];
  const queue={claim:async()=>({status:"PRE_CLAIMS_COMMITTED",claimed:2,selected:2,privateClaims:[1,2]}),preserve:async n=>{attempted.push(n);return n===1?malformed:{status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true}}};
  const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],owner:"ci-owner",allowedHorizons:["T-24h"],limit:2,leaseSeconds:120,signal:new AbortController().signal});
  const r=await tick();assert.equal(r.status,"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED");assert.equal(r.verified,1);assert.equal(r.queueAcknowledged,1);
  assert.deepEqual(r.outcomes,{PRE_EXECUTION_UNKNOWN_NO_REPLAY:1,PRE_FRAGMENT_VERIFIED:1});assert.deepEqual(attempted,[1,2]);
 }
});
test("F048 S019: sparse PRE selection and malformed claimed roster do not invoke preservation",async()=>{
 let claims=0,writes=0,entries=Array(1),selected={status:"PRE_CLAIMS_COMMITTED",claimed:2,privateClaims:[1]};
 const queue={claim:async()=>{claims++;return selected},preserve:async()=>{writes++;throw Error("forbidden")}};
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>entries,owner:"ci-owner",allowedHorizons:["T-24h"],limit:2,leaseSeconds:120,signal:new AbortController().signal});
 const sparse=await tick();
 assert.equal(sparse.status,"PRE_SELECTION_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(sparse.selected,1);assert.equal(sparse.rejected,1);
 assert.equal(sparse.claimed,0);assert.equal(claims,0);
 entries=[];assert.equal((await tick()).status,"PRE_CLAIM_UNKNOWN_NO_REPLAY");assert.equal(claims,1);
 selected={status:"PRE_CLAIMS_COMMITTED",claimed:2,privateClaims:[1,1]};assert.equal((await tick()).status,"PRE_CLAIM_UNKNOWN_NO_REPLAY");assert.equal(writes,0);
 // Different object identities do not make the same durable task distinct.
 selected={status:"PRE_CLAIMS_COMMITTED",claimed:2,privateClaims:[{taskId:"18",generation:"1"},{taskId:"18",generation:"2"}]};
 assert.equal((await tick()).status,"PRE_CLAIM_UNKNOWN_NO_REPLAY");assert.equal(writes,0);
 // The claim actor cannot turn an unidentified object or an accessor into
 // a writer call; the real PG16 queue returns positive string task IDs.
 for(const invalid of [{generation:"1"},{taskId:"0",generation:"1"},{taskId:"invalid",generation:"1"}]){
  selected={status:"PRE_CLAIMS_COMMITTED",claimed:2,privateClaims:[{taskId:"19",generation:"1"},invalid]};
  assert.equal((await tick()).status,"PRE_CLAIM_UNKNOWN_NO_REPLAY");assert.equal(writes,0);
 }
 let getterRuns=0;
 const getterClaim={generation:"1"};
 Object.defineProperty(getterClaim,"taskId",{enumerable:true,get(){getterRuns++;throw Error("claim getter must not execute")}});
 selected={status:"PRE_CLAIMS_COMMITTED",claimed:2,privateClaims:[{taskId:"19",generation:"1"},getterClaim]};
 assert.equal((await tick()).status,"PRE_CLAIM_UNKNOWN_NO_REPLAY");assert.equal(writes,0);assert.equal(getterRuns,0);
});


test("F026/F048 S019: a lost PRE claim ACK or inconsistent claim status cannot reach the writer",async()=>{
 let preserves=0,claimResult=new Error("ambiguous lease acknowledgement");
 const queue={claim:async()=>{if(claimResult instanceof Error)throw claimResult;return claimResult},preserve:async()=>{
  preserves++;return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true};
 }};
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],owner:"ci-owner",allowedHorizons:["T-6h"],limit:2,leaseSeconds:120,signal:new AbortController().signal});
 assert.equal((await tick()).status,"PRE_CLAIM_UNKNOWN_NO_REPLAY");assert.equal(preserves,0);
 for(const invalid of [{claimed:0},{status:"PRE_CLAIMS_COMMITTED",claimed:0,privateClaims:[]},
  {status:"HOLD_REVIEW_SCOPE",claimed:1,privateClaims:[1]},
  {status:"PRE_CLAIMS_COMMITTED",claimed:1.5,privateClaims:[1]}]){
  claimResult=invalid;assert.equal((await tick()).status,"PRE_CLAIM_UNKNOWN_NO_REPLAY");assert.equal(preserves,0);
 }
 claimResult={status:"PRE_CLAIMS_COMMITTED",claimed:1,selected:1,privateClaims:[1]};
 const verified=await tick();assert.equal(verified.status,"PRE_TICK_COMPLETE");assert.equal(verified.verified,1);
 assert.equal(verified.queueAcknowledged,1);assert.equal(preserves,1);
});

test("F026/F048 S019: PRE success flags must agree with exact postcommit evidence status",async()=>{
 const invalid=[
  {status:"HOLD_NO_REPLAY",scientificPreVerified:true,queueAcknowledged:true},
  {status:"PRE_FRAGMENT_VERIFIED_QUEUE_ACK_UNKNOWN_NO_REPLAY",scientificPreVerified:true,queueAcknowledged:true},
  {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:false,queueAcknowledged:false},
  {status:"PRE_FRAGMENT_VERIFIED_T24_WITNESS_UNKNOWN_NO_REPLAY",scientificPreVerified:false,t24WitnessVerified:false}
 ];
 for(const bad of invalid){
  const attempted=[];
  const queue={
   claim:async()=>({status:"PRE_CLAIMS_COMMITTED",claimed:2,selected:2,privateClaims:[1,2]}),
   preserve:async n=>{attempted.push(n);return n===1?bad:{status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true}}
  };
  const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],owner:"ci-owner",allowedHorizons:["T-6h"],limit:2,leaseSeconds:120,signal:new AbortController().signal});
  const result=await tick();
  assert.equal(result.status,"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED");
  assert.equal(result.processed,2);assert.equal(result.verified,1);assert.equal(result.queueAcknowledged,1);
  assert.equal(result.outcomes.PRE_EXECUTION_UNKNOWN_NO_REPLAY,1);
  assert.equal(result.outcomes.PRE_FRAGMENT_VERIFIED,1);
  assert.deepEqual(attempted,[1,2]);
 }
});


test("F026/F048 S019/S040: cancelled PRE archive selection never starts a lease claim",async()=>{
 for(const reject of [false,true]){
  const c=new AbortController();let claims=0,preserves=0;
  const queue={claim:async()=>{claims++;throw Error("must not claim")},preserve:async()=>{preserves++;throw Error("must not preserve")}};
  const tick=createProductionPreTick({queue,readReviewedEntries:async()=>{c.abort();if(reject)throw Error("cancelled selection");return []},owner:"ci-owner",allowedHorizons:["T-6h"],limit:2,leaseSeconds:120,signal:c.signal});
  assert.equal((await tick()).status,"PRE_STOPPED");assert.equal(claims,0);assert.equal(preserves,0);
 }
});
test("F048 S019/S040: cancelled PRE claim keeps uncertain mutation visible and known empty claim stops",async()=>{
 for(const status of ["NO_DUE_WORK","PRE_CLAIM_UNKNOWN_NO_REPLAY"]){
  const c=new AbortController();let preserves=0;
  const queue={claim:async()=>{c.abort();return {status,claimed:0,selected:0}},preserve:async()=>{preserves++;throw Error("must not preserve")}};
  const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],owner:"ci-owner",allowedHorizons:["T-6h"],limit:2,leaseSeconds:120,signal:c.signal});
  assert.equal((await tick()).status,status.includes("NO_REPLAY")?status:"PRE_STOPPED");assert.equal(preserves,0);
 }
});

test("F026/F048/S029: a valid signed PRE roster without independent field proof is HOLD, not zero due",async()=>{
 const digest=x=>createHash("sha256").update(x).digest("hex");
 const h=x=>x.repeat(64),keys=generateKeyPairSync("ed25519");
 const policyInput=structuredClone(policyFixture);
 policyInput.dispositions=policyInput.dispositions.map(d=>d.disposition==="LONG_TERM_RIGHTS_REQUIRED"?{...d,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:d);
 policyInput.review.dispositionsSha256=researchDigest(policyInput.dispositions);
 const policy=loadPacketBPolicy(policyInput,researchDigest(policyInput.review));
 const scope={manifestSha256:policy.review.manifestSha256,rightsSha256:policy.review.rightsSha256,approvedCodeSha:"c".repeat(40)};
 const permit={manifestSha256:scope.manifestSha256,queryDigestSha256:h("a"),flightInstanceId:"leg:p5v1:fixture",horizon:"T-24h",selectedTNativeUtc:"2026-12-17T00:00:00.000Z",expectedSourcePopulationQueryId:"12345678-1234-4234-9234-123456789012",expectedSourceResponseSha256:h("b"),expectedReviewedSourceRightsSha256:scope.rightsSha256,maxPopulationStalenessSeconds:3600,runDayIndex:18,independentlyReviewedNativeTEvidenceSha256:h("d"),identityEvidenceTier:"PROVIDER_NATIVE_OPERATING_LEG"};
 const bytes=Buffer.from(JSON.stringify({schema:"v39.phase5.github-native-t24-pre-witness-reviewed.v1",reviewedCodeSha:scope.approvedCodeSha,witnessReview:{notUsedBeforeProof:true},prePermit:permit}));
 let connections=0;
 const port=()=>({connect:async()=>{connections++;throw Error("no database checkout before proof")}});
 const queue=createProductionPreQueue({pool:port(),fragmentReader:port(),fragmentReaderLogin:"phase7_pre_reader_fixture",scope,authenticatePacket:async()=>true,assertCommissioned:async()=>true,liveAdmission:async()=>true,signal:new AbortController().signal,
  sourcePool:port(),sourceReadTrust:{manifestSha256:scope.manifestSha256,rightsSha256:scope.rightsSha256},
  fieldProofTrust:{policy:policyInput,policySha256:policy.reviewSha256,reviewerPublicKeyPem:keys.publicKey.export({type:"spki",format:"pem"}).toString(),reviewerFingerprintSha256:digest(keys.publicKey.export({type:"spki",format:"der"}))}});
 const entry={bytes,packetSha256:digest(bytes)},cfg={owner:"ci-owner",allowedHorizons:["T-24h"],limit:2,leaseSeconds:120};
 const r=await queue.claim([entry],cfg);
 assert.equal(r.status,"PRE_PROOF_SELECTION_HELD");
 assert.equal(r.selected,1);assert.equal(r.claimed,0);assert.equal(r.rejected,1);assert.equal(connections,0);
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[entry],...cfg,signal:new AbortController().signal});
 const observed=await tick();
 assert.equal(observed.status,"PRE_PROOF_SELECTION_HELD");
 assert.equal(observed.selected,1);assert.equal(observed.claimed,0);assert.equal(observed.verified,0);assert.equal(connections,0);
});

test("F026/F048/W065/S019: committed PRE claims remain accountable when cancellation precedes or interrupts preservation",async()=>{
 for(const cancelAt of ["claim","first","last"]){
  const c=new AbortController(),calls=[];
  const queue={claim:async()=>{
   if(cancelAt==="claim")c.abort();
   return {status:"PRE_CLAIMS_COMMITTED",selected:2,claimed:2,privateClaims:[1,2],rejected:0,conflictingMembers:0};
  },preserve:async n=>{
   calls.push(n);
   if(cancelAt==="first"&&n===1||cancelAt==="last"&&n===2)c.abort();
   return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true};
  }};
  const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],owner:"ci-owner",allowedHorizons:["T-6h"],limit:2,leaseSeconds:120,signal:c.signal});
  const result=await tick(),expected=cancelAt==="claim"?0:cancelAt==="first"?1:2;
  assert.equal(result.claimed,2);assert.equal(result.processed,expected);assert.equal(result.verified,expected);
  assert.equal(result.unstartedClaims,2-expected);assert.equal(result.queueAcknowledged,expected);
  assert.equal(result.status,expected===2?"PRE_TICK_COMPLETE":"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED");
  assert.deepEqual(calls,[1,2].slice(0,expected));
 }
});
test("F026/W065/S019: rejected signed PRE peers survive independently successful claims",async()=>{
 const c=new AbortController();let writes=0;
 const queue={claim:async()=>({status:"PRE_CLAIMS_COMMITTED",selected:3,claimed:1,rejected:2,conflictingMembers:1,privateClaims:[1]}),
  preserve:async()=>{writes++;return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true}}};
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],owner:"ci-owner",allowedHorizons:["T-6h"],limit:2,leaseSeconds:120,signal:c.signal});
 const result=await tick();
 assert.equal(writes,1);assert.equal(result.verified,1);assert.equal(result.rejected,2);assert.equal(result.conflictingMembers,1);
 assert.equal(result.status,"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED");
});
test("F026/F048/S019: cancellation cannot hide signed proof hold or rejected zero-claim roster",async()=>{
 for(const status of ["PRE_PROOF_SELECTION_HELD","NO_DUE_WORK"]){
  const c=new AbortController();
  const queue={claim:async()=>{c.abort();return {status,selected:2,claimed:0,rejected:2,conflictingMembers:0,privateClaims:["not-for-logs"]}},
   preserve:async()=>{throw Error("must not preserve")}};
  const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],owner:"ci-owner",allowedHorizons:["T-6h"],limit:2,leaseSeconds:120,signal:c.signal});
  const result=await tick();assert.equal(result.status,"PRE_PROOF_SELECTION_HELD");assert.equal(result.rejected,2);
  assert.equal(Object.hasOwn(result,"privateClaims"),false);
 }
});

function reaperFixture({lostAck=false,invalidRows=false,badGrant=false}={}){
 const calls=[];let releases=0,mutations=0;const one=x=>({rowCount:1,rows:[x]});
 const pool={connect:async()=>({release:x=>{assert.equal(x,true);releases++},query:async(sql,args)=>{
  calls.push(sql);if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL")||sql==="ROLLBACK")return one({});
  if(sql==="COMMIT"){if(lostAck)throw Error("lost ACK");return one({})}
  if(sql.startsWith("SELECT current_database"))return one({db:"neondb",actor:"phase5_fids_pre_writer_prod_20261107",login:"phase5_p30_pre_login_20261107",ver:160016,ro:"off",replica:false,now:new Date(),rolcanlogin:true,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolinherit:false,rolreplication:false});
  if(sql.includes("FROM unnest($1::text[]) AS x(sig)"))return {rowCount:args[0].length,rows:args[0].map(sig=>({sig,owner:"phase5_cd_queue_function_owner_v39",prosecdef:true,proconfig:["search_path=pg_catalog, pg_temp"],allowed:!sig.includes("claim_due"),public_allowed:false}))};
  if(sql.includes("AS")&&sql.includes("task_update")||sql.includes("task_update"))return one({task_insert:false,task_update:badGrant,task_delete:false});
  if(sql.startsWith("SELECT task_id::text,new_state")){mutations++;assert.deepEqual(args,[64]);return {rowCount:2,rows:[{task_id:"1",new_state:"READY"},{task_id:invalidRows?"1":"2",new_state:"QUARANTINED"}]}}
  throw Error("unexpected SQL");
 }})};return {pool,calls,counts:()=>({releases,mutations})};
}
test("F021/I218/T215/S026: independent existing queue reaper reports exact states with no private task IDs in logs",async()=>{
 const f=reaperFixture(),r=await reapProductionPreLeasesOnce({pool:f.pool,assertAdmitted:async()=>true,signal:new AbortController().signal});
 assert.equal(r.readyAfterUnstartedLease,1);assert.equal(r.quarantinedUnknownWrite,1);assert.equal(r.status,"UNKNOWN_WRITE_QUARANTINED_NO_AUTORETRY");
 assert.equal(r.unknownWriteAutomaticallyRetried,false);assert.equal(r.providerCalls,0);assert.equal(r.taskResults.length,2);assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(r)),"taskResults"),false);
 assert.deepEqual(f.counts(),{releases:1,mutations:1});assert.equal(f.calls.filter(x=>x==="COMMIT").length,1);
});
test("F048/S026: reaper refuses revoked admission, wrong grants and ambiguous results without a second mutation",async()=>{
 for(const opts of [{badGrant:true},{invalidRows:true},{lostAck:true}]){
  const f=reaperFixture(opts);await assert.rejects(reapProductionPreLeasesOnce({pool:f.pool,assertAdmitted:async()=>true,signal:new AbortController().signal}),opts.badGrant?/REAPER_DIRECT_MUTATION/:/REAPER_UNKNOWN_NO_REPLAY/);
  assert.deepEqual(f.counts(),{releases:1,mutations:opts.badGrant?0:1});
  if(opts.lostAck)assert.equal(f.calls.filter(x=>x==="ROLLBACK").length,0);
 }
 const f=reaperFixture();let checks=0;
 await assert.rejects(reapProductionPreLeasesOnce({pool:f.pool,assertAdmitted:async()=>++checks===1,signal:new AbortController().signal}),/REAPER_ADMISSION/);
 assert.equal(f.counts().mutations,0);
 const stop=new AbortController();stop.abort();
 await assert.rejects(reapProductionPreLeasesOnce({pool:f.pool,assertAdmitted:async()=>true,signal:stop.signal}),/REAPER_ADMISSION/);
 assert.equal(f.counts().mutations,0);
});

test("F026/F027/S012: scheduled proof isolation accepts only exact member-local pre-claim refusal codes",()=>{
 for(const code of ["HOLD_P7_SIGNED_PRE_PROOF_EXACT_PERMIT","HOLD_P7_SIGNED_PRE_PROOF_PREPARED_FRAGMENT_SCOPE","HOLD_P7_SIGNED_PRE_PROOF_PROSPECTIVE_WINDOW","HOLD_P7_SIGNED_PRE_PROOF_FIELD_SCOPE","REFUSED_P5_CD_GH_TICK_P7_PRESERVATION_PROOF_WRONG_EXACT_PACKET"]){
  assert.equal(isMemberLocalPreProofRefusal(Error(code)),true);
  assert.equal(isMemberLocalPreProofRefusal(Error(code+":private")),false);
  assert.equal(isMemberLocalPreProofRefusal(Object.assign(Error(code),{code:"42501"})),false);
 }
 for(const code of ["HOLD_P7_SIGNED_PRE_PROOF_SIGNATURE","HOLD_P7_SIGNED_PRE_PROOF_PROTECTED_TRUST","HOLD_P7_SIGNED_PRE_PROOF_BASE64","REFUSED_P5_CD_GH_TICK_PHASE6_P7_PRESERVATION_RESOLVER_REQUIRED_BEFORE_QUEUE","transport"]){
  assert.equal(isMemberLocalPreProofRefusal(Error(code)),false);
 }
 assert.equal(isMemberLocalPreProofRefusal("HOLD_P7_SIGNED_PRE_PROOF_EXACT_PERMIT"),false);
});
test("F026/F048: only a fully accounted pre-claim proof hold can leave independent scheduled PRE peers running",()=>{
 const base={schema:"v39.phase5.cd-gh-bounded-pre-tick.v1",status:"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY",preflightHeld:2,claimed:1,verified:1,results:[{taskId:"12",result:"VERIFIED_ON_TIME"}],reaped:[],providerCalls:0,paidProviderCalls:0,tasksEnqueued:0,independentScientificFreezeGranted:false,phase6PaidGoGrantedByTick:false};
 assert.equal(isIndependentPreflightOnlyHold(base),true);
 assert.equal(isIndependentPreflightOnlyHold({...base,claimed:0,verified:0,results:[]}),true);
 for(const bad of [{results:Array(1)},{preflightHeld:0},{preflightHeld:97},{verified:0},{reaped:[{}]},{results:[{taskId:"12",result:"WRITE_STARTED_UNKNOWN_NO_AUTORETRY"}]},{results:[{...base.results[0],confirmedStage14SerializationAbort:true}]},{claimed:2,verified:2,results:[base.results[0],base.results[0]]},{providerCalls:1},{phase6PaidGoGrantedByTick:true}]){
  assert.equal(isIndependentPreflightOnlyHold({...base,...bad}),false);
 }
});

test("F026/S005/S014: optional unavailable supplemental reader never vetoes a verified base PRE result",async()=>{
 const inspected=[];
 const queue={claim:async()=>({status:"PRE_CLAIMS_COMMITTED",claimed:1,selected:1,
  privateClaims:[{taskId:"55"}]}),preserve:async claim=>{inspected.push(claim.taskId);
  return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true,
   optionalSupplementalReaderUnavailable:1};
 }};
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],owner:"fixture",allowedHorizons:["T-6h"],limit:1,leaseSeconds:60,signal:new AbortController().signal});
 const r=await tick();
 assert.equal(r.status,"PRE_TICK_COMPLETE");assert.equal(r.scientificPreVerified,undefined);
 assert.equal(r.verified,1);assert.equal(r.optionalSupplementalReaderUnavailable,1);
 assert.deepEqual(inspected,["55"]);
});

test("F026/S012/S014: proof-mismatched optional weather falls back to lawful missingness without second source/claim/write",()=>{
 const claim={flightInstanceId:"leg:scientific-fixture",manifestSha256:"a".repeat(64),rightsSha256:"b".repeat(64),
  queryDigestSha256:"c".repeat(64),sourceResponseSha256:"d".repeat(64),
  populationQueryId:"e0000000-0000-4000-8000-000000000001",horizon:"T-6h",
  selectedNativeTUtc:"2026-12-17T12:00:00.000Z",cutoffUtc:"2026-12-17T06:00:00.000Z",
  sourceExpiresAtUtc:"2026-12-18T06:00:00.000Z"};
 const stamp="2026-12-17T05:30:00.000Z",calls=[];
 const base={featureName:"origin_icao",value:"WSSS",source:"AERODATABOX_FIDS"},
  supplement={featureName:"origin_metar_wind_kt",value:42,source:"NOAA_METAR"},
  missing={featureName:"origin_metar_wind_kt",value:null,source:null};
 const prepared={buildAt:(at,_claim,omit)=>{calls.push(omit);return {
  scope:{...claim,issuedAtUtc:at},
  features:[base,omit?missing:supplement]
 }}};
 const proof={bindFeatures:(features)=>{
  if(features[1].value!==null)throw Error("UV022_PRE_FIELD_PROOF_SELECTED_VALUE_DRIFT");
  return {separatelyVerifiedFields:["origin_icao"]};
 }};
 const safe=selectProofBoundPreMaterial({prepared,proof,claim,issuedAtUtc:stamp,optionalReceived:true});
 assert.equal(safe.optionalOmitted,true);assert.deepEqual(calls,[false,true]);
 assert.equal(safe.material.features[0],base);assert.equal(safe.material.features[1],missing);
 assert.deepEqual(safe.verifiedFields,{separatelyVerifiedFields:["origin_icao"]});
 assert.throws(()=>selectProofBoundPreMaterial({prepared,proof,claim,issuedAtUtc:stamp}),/SELECTED_VALUE_DRIFT/);
 assert.deepEqual(calls,[false,true,false]);
});
test("F026/F048: optional fallback cannot mask base proof drift or changed member scope",()=>{
 const claim={flightInstanceId:"leg:base",sourceExpiresAtUtc:"2026-12-18T06:00:00.000Z"},time="2026-12-17T05:30:00.000Z";
 let attempts=0;
 const prepared={buildAt:(at,_claim,omit)=>{attempts++;return {
  scope:{...claim,issuedAtUtc:at},
  features:[{featureName:"origin_icao",value:"BAD",source:"AERODATABOX_FIDS"}]
 }}};
 const proof={bindFeatures:()=>{throw Error("UV022_PRE_FIELD_PROOF_SELECTED_VALUE_DRIFT")}};
 assert.throws(()=>selectProofBoundPreMaterial({prepared,proof,claim,issuedAtUtc:time,optionalReceived:true}),/SELECTED_VALUE_DRIFT/);
 assert.equal(attempts,2,"base drift remains a hold after exactly one optional-only fallback");
 const wrong={buildAt:(at,_claim,omit)=>({scope:{...claim,flightInstanceId:"foreign",issuedAtUtc:at},features:[]})};
 assert.throws(()=>selectProofBoundPreMaterial({prepared:wrong,proof,claim,issuedAtUtc:time,optionalReceived:true}),/MATERIAL_CLAIM_BINDING/);
});

test("F026/S014: signed mixed supplemental writer keeps matching wind when another field drifts, without a second source read",()=>{
 const keys=generateKeyPairSync("ed25519"),input=structuredClone(policyFixture);
 input.dispositions=input.dispositions.map(d=>d.disposition==="LONG_TERM_RIGHTS_REQUIRED"?{...d,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:d);
 input.review.dispositionsSha256=researchDigest(input.dispositions);
 const policy=loadPacketBPolicy(input,researchDigest(input.review));
 const verify=createPreFieldProofVerifier({policySha256:policy.reviewSha256,reviewerPublicKeyPem:keys.publicKey.export({type:"spki",format:"pem"}).toString(),reviewerFingerprintSha256:createHash("sha256").update(keys.publicKey.export({type:"spki",format:"der"})).digest("hex")});
 const permit={manifestSha256:policy.review.manifestSha256,expectedReviewedSourceRightsSha256:policy.review.rightsSha256,horizon:"T-6h",selectedTNativeUtc:"2026-12-17T12:00:00.000Z"};
 const claim={manifestSha256:permit.manifestSha256,rightsSha256:permit.expectedReviewedSourceRightsSha256,horizon:permit.horizon,selectedNativeTUtc:permit.selectedTNativeUtc,cutoffUtc:"2026-12-17T06:00:00.000Z",sourceExpiresAtUtc:"2026-12-17T07:00:00.000Z",flightInstanceId:"leg:fixture"};
 const stamp="2026-12-17T05:57:00.000Z",available=new Date("2026-12-17T05:40:00.000Z");
 const base={featureName:"origin_icao",value:"WSSS",informationAvailableAt:available,source:"AERODATABOX_FIDS",sourceVersion:"fixture"};
 const wind={...base,featureName:"origin_metar_wind_kt",value:12,source:"NOAA_METAR"};
 const taf={...base,featureName:"origin_taf_flight_category",value:"VFR",source:"NOAA_TAF"};
 const payload={schema:"v39.phase7.separate-pre-field-proof.v1",manifestSha256:permit.manifestSha256,rightsSha256:permit.expectedReviewedSourceRightsSha256,policySha256:policy.reviewSha256,permitSha256:researchDigest(permit),issuedAtUtc:"2026-12-17T05:45:00.000Z",validUntilUtc:claim.cutoffUtc,fields:[base,wind,taf].map(f=>({field:f.featureName,selectedFeatureSha256:selectedPreFeatureDigest(f),independentEvidenceSha256:researchDigest(f.featureName)}))};
 const signed=p=>{const b=Buffer.from(JSON.stringify(p));return {payloadBase64:b.toString("base64"),signatureBase64:sign(null,b,keys.privateKey).toString("base64")}};
 const proof=verify({permit,policy,wire:signed(payload)});
 let builds=0;
 const prepared={buildAt:at=>{builds++;return {scope:{...claim,runDayIndex:18,issuedAtUtc:at},features:[base,wind,{...taf,value:"IFR"}]}}};
 const result=selectProofBoundPreMaterial({prepared,proof,claim,issuedAtUtc:stamp,optionalReceived:true,policy});
 assert.equal(builds,1);assert.equal(result.optionalOmitted,true);
 assert.equal(result.material.features[1].value,12);assert.equal(result.material.features[2].value,null);
 assert.deepEqual(result.verifiedFields.separatelyVerifiedFields,["origin_icao"]);
 assert.throws(()=>proof.bindFeatures([base,wind,{...taf,value:"IFR"}],stamp,claim.sourceExpiresAtUtc),/SELECTED_VALUE_DRIFT/);
 assert.throws(()=>proof.selectFeatures([{...base,value:"KJFK"},wind,taf],stamp,claim.sourceExpiresAtUtc),/SELECTED_VALUE_DRIFT/);
});
test("F026/F042: signed prepared fragment drift is rejected at PRE preflight",()=>{
 const input=structuredClone(policyFixture);
 input.dispositions=input.dispositions.map(d=>d.disposition==="LONG_TERM_RIGHTS_REQUIRED"?{...d,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:d);
 input.review.dispositionsSha256=researchDigest(input.dispositions);
 const policy=loadPacketBPolicy(input,researchDigest(input.review)),stamp="2026-12-17T05:57:00.000Z";
 const claim={manifestSha256:policy.review.manifestSha256,rightsSha256:policy.review.rightsSha256,horizon:"T-6h",selectedNativeTUtc:"2026-12-17T12:00:00.000Z",cutoffUtc:"2026-12-17T06:00:00.000Z",sourceExpiresAtUtc:"2026-12-17T07:00:00.000Z",flightInstanceId:"leg:fixture"};
 const scope={...claim,runDayIndex:18,issuedAtUtc:stamp,transformedAtUtc:stamp};
 const features=[{featureName:"origin_metar_wind_kt",value:12,source:"NOAA_METAR",sourceVersion:"fixture",informationAvailableAt:new Date("2026-12-17T05:40:00.000Z")}];
 const draft=buildCanonicalPreFragment(policy,scope,features);
 const pin={packetId:draft.packet.packetId,rowId:draft.packet.rows[0].releaseRowId,packetSha256:draft.packetSha256};
 const proof={bindFeatures:()=>({separatelyVerifiedFields:[],preparedFragment:pin})};
 const prepared={buildAt:()=>({scope,features})};
 assert.equal(selectProofBoundPreMaterial({prepared,proof,claim,issuedAtUtc:stamp,policy}).verifiedFields.preparedFragment.packetSha256,draft.packetSha256);
 const drift={buildAt:()=>({scope,features:[{...features[0],value:null,source:null,sourceVersion:null,informationAvailableAt:null}]})};
 assert.throws(()=>selectProofBoundPreMaterial({prepared:drift,proof,claim,issuedAtUtc:stamp,policy}),/PREPARED_FRAGMENT_DRIFT/);
});

const fixtureSha256=bytes=>createHash("sha256").update(bytes).digest("hex");

test("S012/S019/S024/F026: one signed PRE wake advances independently admitted T24, T6 and T90 roster pages",async()=>{
 const names=["T-24h","T-6h","T-90m"],entries=names.map((h,i)=>{
  const bytes=Buffer.from(JSON.stringify({horizon:h,day:18}));
  return {bytes,packetSha256:fixtureSha256(bytes),horizon:h,taskId:String(i+1)};
 });
 const seen=[],claimed=[],written=[];
 const queue={
  claim:async records=>{
   const item=entries.find(e=>e.packetSha256===records[0]?.packetSha256);
   if(!item)return {status:"NO_DUE_WORK",selected:0,claimed:0,rejected:0,conflictingMembers:0};
   claimed.push(item.horizon);
   if(item.horizon==="T-24h")return {status:"PRE_PROOF_SELECTION_HELD",selected:1,
    claimed:0,rejected:1,conflictingMembers:0};
   return {status:"PRE_CLAIMS_COMMITTED",selected:1,claimed:1,rejected:0,conflictingMembers:0,
    privateClaims:[Object.freeze({taskId:item.taskId,horizon:item.horizon})]};
  },
  preserve:async claim=>{
   written.push(claim.horizon);
   return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,
    queueAcknowledged:true,t24WitnessVerified:false};
  }
 };
 const tick=createProductionPreTick({queue,pagesPerWake:3,
  readReviewedEntries:async()=>{const item=entries[seen.length];seen.push(item?.horizon);
   return item?[item]:[]},
  owner:"ci-owner",allowedHorizons:names,limit:2,leaseSeconds:90,
  signal:new AbortController().signal});
 const out=await tick();
 assert.deepEqual(claimed,names);
 assert.deepEqual(written,["T-6h","T-90m"]);
 assert.equal(out.pagesScanned,3);
 assert.equal(out.selected,3);assert.equal(out.claimed,2);
 assert.equal(out.verified,2);assert.equal(out.queueAcknowledged,2);
 assert.equal(out.horizonCounts["T-6h"].verified,1);
 assert.equal(out.horizonCounts["T-90m"].verified,1);
 assert.equal(out.horizonCounts["T-24h"].verified,0);
 assert.equal(out.status,"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED",
  "missing T24 signed proof remains a truthful local hold, not a veto on T6/T90");
 assert.equal(out.providerCalls,0);
});

test("S009/S012/S019: three-page PRE wake never reclaims identical signed packet twice",async()=>{
 const make=i=>{const bytes=Buffer.from(JSON.stringify({task:i}));
  return {bytes,packetSha256:fixtureSha256(bytes)}};
 const a=make(1),b=make(2);let read=0,claims=0,preservation=0;
 const tick=createProductionPreTick({pagesPerWake:3,queue:{
  claim:async records=>{
   claims++;
   return {status:"PRE_CLAIMS_COMMITTED",selected:records.length,claimed:records.length,
    rejected:0,conflictingMembers:0,
    privateClaims:records.map((_,i)=>Object.freeze({taskId:String(claims+i)}))};
  },
  preserve:async()=>{preservation++;return {status:"PRE_FRAGMENT_VERIFIED",
   scientificPreVerified:true,queueAcknowledged:true}}
 },readReviewedEntries:async()=>[[a],[a],[b]][read++]??[],
  owner:"ci-owner",allowedHorizons:["T-6h","T-90m"],limit:2,
  leaseSeconds:60,signal:new AbortController().signal});
 const out=await tick();
 assert.equal(read,3);assert.equal(claims,2);assert.equal(preservation,2);
 assert.equal(out.selected,2);assert.equal(out.verified,2);
 assert.equal(out.status,"PRE_TICK_COMPLETE");
});

test("F048/S012: uncertain durable PRE claim halts further page selection without a second lease",async()=>{
 const bytes=Buffer.from("first-signed-page");
 let reads=0,attempts=0;
 const tick=createProductionPreTick({pagesPerWake:3,
  queue:{claim:async()=>{attempts++;throw Error("lost COMMIT ACK")},
   preserve:async()=>{throw Error("no write before claim proof")}},
  readReviewedEntries:async()=>{reads++;return [{bytes,packetSha256:fixtureSha256(bytes)}]},
  owner:"ci-owner",allowedHorizons:["T-24h","T-6h","T-90m"],
  limit:2,leaseSeconds:60,signal:new AbortController().signal});
 const out=await tick();
 assert.equal(reads,1);assert.equal(attempts,1);
 assert.equal(out.pagesScanned,1);
 assert.equal(out.status,"PRE_CLAIM_UNKNOWN_NO_REPLAY");
 assert.equal(out.providerCalls,0);
});

test("F026/F048/S019: three-page PRE cancellation preserves one committed result and an unstarted lease",async()=>{
 const controller=new AbortController();
 const rows=[1,2].map(id=>{const bytes=Buffer.from("proof"+id);return {bytes,packetSha256:fixtureSha256(bytes)}});
 let reads=0,writes=0;
 const tick=createProductionPreTick({pagesPerWake:3,queue:{
  claim:async()=>({status:"PRE_CLAIMS_COMMITTED",selected:2,claimed:2,
   rejected:0,conflictingMembers:0,
   privateClaims:[{taskId:"1",horizon:"T-6h"},{taskId:"2",horizon:"T-90m"}]}),
  preserve:async()=>{writes++;controller.abort();return {status:"PRE_FRAGMENT_VERIFIED",
   scientificPreVerified:true,queueAcknowledged:true}}
 },readReviewedEntries:async()=>{reads++;return rows},
  owner:"ci-owner",allowedHorizons:["T-6h","T-90m"],
  limit:2,leaseSeconds:60,signal:controller.signal});
 const r=await tick();
 assert.equal(reads,1);assert.equal(writes,1);assert.equal(r.verified,1);
 assert.equal(r.unstartedClaims,1);
 assert.equal(r.horizonCounts["T-90m"].unstartedClaims,1);
 assert.equal(r.status,"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED");
});

test("F026/F048/S012: malformed claimed horizon getter is held without a PRE writer or invocation",async()=>{
 const controller=new AbortController();let getterCalls=0,writeCalls=0,claimCalls=0;
 const claim={taskId:"72"};
 Object.defineProperty(claim,"horizon",{enumerable:true,get(){getterCalls++;throw Error("post-claim getter unsafe")}});
 const bytes=Buffer.from("exact reviewed packet");
 const tick=createProductionPreTick({pagesPerWake:3,
  queue:{claim:async()=>{claimCalls++;return {status:"PRE_CLAIMS_COMMITTED",
   selected:1,claimed:1,rejected:0,conflictingMembers:0,privateClaims:[claim]}},
  preserve:async()=>{writeCalls++;throw Error("no PRE write permitted")}},
  readReviewedEntries:async()=>[{bytes,packetSha256:fixtureSha256(bytes)}],
  owner:"ci-owner",allowedHorizons:["T-24h","T-6h","T-90m"],
  limit:2,leaseSeconds:90,signal:controller.signal});
 const r=await tick();
 assert.equal(r.status,"PRE_CLAIM_UNKNOWN_NO_REPLAY");
 assert.equal(r.pagesScanned,1);assert.equal(claimCalls,1);
 assert.equal(getterCalls,0);assert.equal(writeCalls,0);
});

test("F026/F048/S019: malformed post-lease claim status cannot invoke a getter or begin PRE preservation",async()=>{
 const bytes=Buffer.from("independently reviewed immutable source");
 let getterCalls=0,claims=0,writes=0;
 const claimed={claimed:1,selected:1,rejected:0,conflictingMembers:0,
  privateClaims:[{taskId:"42",horizon:"T-6h"}]};
 Object.defineProperty(claimed,"status",{enumerable:true,get(){
  getterCalls++;return "PRE_CLAIMS_COMMITTED"
 }});
 const tick=createProductionPreTick({queue:{
  claim:async()=>{claims++;return claimed},
  preserve:async()=>{writes++;throw Error("a false claim status must not write")}
 },readReviewedEntries:async()=>[{bytes,packetSha256:fixtureSha256(bytes)}],
 owner:"ci-owner",allowedHorizons:["T-6h"],limit:2,leaseSeconds:90,
 pagesPerWake:3,signal:new AbortController().signal});
 const result=await tick();
 assert.equal(result.status,"PRE_CLAIM_UNKNOWN_NO_REPLAY");
 assert.equal(result.pagesScanned,1);
 assert.equal(getterCalls,0);assert.equal(claims,1);assert.equal(writes,0);
});

test("F026/F048/S019: unsafe post-write ACK is isolated from an independently verified sibling without replay",async()=>{
 const entries=[0,1].map(i=>{
  const bytes=Buffer.from("signed-reviewed-"+i);
  return {bytes,packetSha256:fixtureSha256(bytes)}
 });
 const claims=[{taskId:"101",horizon:"T-6h"},{taskId:"102",horizon:"T-90m"}];
 const ack={scientificPreVerified:true,queueAcknowledged:true};
 let getterCalls=0,writes=0,claimCalls=0;
 Object.defineProperty(ack,"status",{enumerable:true,get(){
  getterCalls++;return "PRE_FRAGMENT_VERIFIED"
 }});
 const tick=createProductionPreTick({queue:{
  claim:async()=>{claimCalls++;return {status:"PRE_CLAIMS_COMMITTED",selected:2,
   claimed:2,rejected:0,conflictingMembers:0,privateClaims:claims}},
  preserve:async claim=>{writes++;
   return claim===claims[0]?ack:{status:"PRE_FRAGMENT_VERIFIED",
    scientificPreVerified:true,queueAcknowledged:true}
  }
 },readReviewedEntries:async()=>entries,
 owner:"ci-owner",allowedHorizons:["T-6h","T-90m"],limit:2,leaseSeconds:90,
 pagesPerWake:3,signal:new AbortController().signal});
 const r=await tick();
 assert.equal(r.status,"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(r.pagesScanned,1);
 assert.equal(r.verified,1);assert.equal(r.queueAcknowledged,1);
 assert.equal(r.horizonCounts["T-6h"].verified,0);
 assert.equal(r.horizonCounts["T-90m"].verified,1);
 assert.equal(r.outcomes.PRE_EXECUTION_UNKNOWN_NO_REPLAY,1);
 assert.equal(getterCalls,0);assert.equal(writes,2);assert.equal(claimCalls,1);
});

test("S008/S012/S019/F026: two leased PRE members cannot starve the remaining signed shard within one wake",async()=>{
 const members=[1,2,3,4,5].map(n=>{
  const bytes=Buffer.from(JSON.stringify({signedFlight:n,originalDay:18}));
  return {bytes,packetSha256:fixtureSha256(bytes)};
 });
 let scans=0,claims=0,writes=0;const selected=[];
 const tick=createProductionPreTick({queue:{
  claim:async entries=>{
   claims++;selected.push(entries.map(x=>x.packetSha256));
   const leased=entries.slice(0,2);
   return {status:leased.length?"PRE_CLAIMS_COMMITTED":"NO_DUE_WORK",
    selected:entries.length,claimed:leased.length,rejected:0,conflictingMembers:0,
    privateClaims:leased.map((x,i)=>({taskId:String(claims*10+i+1),
     packetSha256:x.packetSha256,horizon:i%2?"T-90m":"T-6h"}))}
  },
  preserve:async()=>{writes++;return {status:"PRE_FRAGMENT_VERIFIED",
   scientificPreVerified:true,queueAcknowledged:true}}
 },readReviewedEntries:async()=>{scans++;return members},
 owner:"ci-owner",allowedHorizons:["T-6h","T-90m"],
 limit:2,leaseSeconds:90,pagesPerWake:3,signal:new AbortController().signal});
 const r=await tick();
 assert.equal(scans,3);assert.equal(claims,3);
 assert.deepEqual(selected.map(x=>x.length),[5,3,1],
  "reclaim only as-yet-unclaimed signed packet identities");
 assert.equal(writes,5);assert.equal(r.verified,5);
 assert.equal(r.claimed,5);assert.equal(r.pagesScanned,3);
 assert.equal(r.horizonCounts["T-6h"].verified,3);
 assert.equal(r.horizonCounts["T-90m"].verified,2);
 assert.equal(r.status,"PRE_TICK_COMPLETE");
 assert.equal(r.providerCalls,0);
});

test("F026/F048/S014: optional PRE queue preserves valid METAR and TAF peers around a hostile array index",()=>{
 let reads=0,iterators=0,filters=0;
 const metar={field:"origin_metar_wind_kt",value:14,source:"NOAA_METAR",memberKey:"leg:reviewed"};
 const taf={field:"origin_taf_flight_category",value:"IFR",source:"NOAA_TAF",memberKey:"leg:reviewed"};
 const rows=[metar,null,taf];
 Object.defineProperty(rows,"1",{configurable:true,enumerable:true,
  get(){reads++;throw Error("optional row getter")}});
 Object.defineProperty(rows,Symbol.iterator,{configurable:true,
  get(){iterators++;throw Error("optional iterator getter")}});
 Object.defineProperty(rows,"filter",{configurable:true,
  get(){filters++;throw Error("optional array filter getter")}});
 Object.defineProperty(rows,"unavailableSources",{configurable:true,
  get(){reads++;throw Error("optional receipt count getter")}});
 const got=captureReviewedPreSupplementalRows(rows,["origin_metar_wind_kt","origin_taf_flight_category"]);
 assert.deepEqual(got.receipts.map(x=>x.field),["origin_metar_wind_kt","origin_taf_flight_category"]);
 assert.equal(got.receipts[0].value,14);
 assert.equal(got.receipts[1].value,"IFR");
 assert.equal(got.unavailable,1);
 assert.equal(reads+iterators+filters,0,"no getter may execute after optional source read");
 assert.equal(Object.isFrozen(got.receipts),true);
});

test("F026/F048/S019: broken optional peer or oversized list never erases an independently reviewed sibling",()=>{
 const okay={field:"origin_metar_visibility_m",value:1600,source:"NOAA_METAR"};
 const invalid=new Proxy({field:"origin_metar_wind_kt"},{
  ownKeys(){throw Error("malformed optional row")}
 });
 const good=captureReviewedPreSupplementalRows([invalid,okay],
  ["origin_metar_wind_kt","origin_metar_visibility_m"]);
 assert.equal(good.unavailable,1);
 assert.equal(good.receipts.length,1);
 assert.equal(good.receipts[0].field,"origin_metar_visibility_m");
 assert.equal(captureReviewedPreSupplementalRows([okay],["origin_metar_visibility_m"]).unavailable,0);
 assert.equal(captureReviewedPreSupplementalRows(new Array(49),["origin_metar_visibility_m"]).unavailable,1);
 assert.equal(captureReviewedPreSupplementalRows(null,["origin_metar_visibility_m"]).receipts.length,0);
 const getterTrap=new Proxy([okay],{get(){throw Error("array get forbidden")}});
 const selection=captureReviewedPreSupplementalRows(getterTrap,["origin_metar_visibility_m"]);
 assert.equal(selection.unavailable,0);
 assert.equal(selection.receipts.length,1);
});

test("F026/S014/S019: four optional source failures retain independently valid PRE observations and bounded telemetry",()=>{
 const metar={field:"origin_metar_wind_kt",value:13,source:"NOAA_METAR"};
 const history={field:"airport_congestion_1h",value:0,source:"REVIEWED_HISTORIC_CONTEXT"};
 const values=[metar,history];
 Object.defineProperty(values,"unavailableSources",{value:4,enumerable:false});
 const out=captureReviewedPreSupplementalRows(values,["origin_metar_wind_kt","airport_congestion_1h"]);
 assert.deepEqual(out.receipts.map(x=>x.value),[13,0]);
 assert.equal(out.unavailable,1,"historical affected-member counter remains Boolean");
 assert.equal(out.unavailableSources,4,"retain all four independently missing optional source families");
 assert.equal(Object.isFrozen(out.receipts),true);
 const invalid=[history];Object.defineProperty(invalid,"unavailableSources",{value:5000,enumerable:false});
 const held=captureReviewedPreSupplementalRows(invalid,["airport_congestion_1h"]);
 assert.equal(held.unavailableSources,1,"reject untrusted failure count without losing history receipt");
 assert.equal(held.receipts[0].value,0);
 let metaGetter=0;const accessor=[metar];
 Object.defineProperty(accessor,"unavailableSources",{get(){metaGetter++;throw Error("no getter")},configurable:true});
 const badMeta=captureReviewedPreSupplementalRows(accessor,["origin_metar_wind_kt"]);
 assert.equal(badMeta.unavailableSources,1);
 assert.equal(badMeta.receipts[0].value,13);
 assert.equal(metaGetter,0);
});
test("F026/S014: signed PRE scientific success separately accounts affected members and failed optional source families",async()=>{
 const successes=[
  {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true,
   optionalSupplementalReaderUnavailable:1,optionalSupplementalSourceFailures:4},
  {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true,
   optionalSupplementalReaderUnavailable:1,optionalSupplementalSourceFailures:2}
 ];
 const queue={claim:async()=>({status:"PRE_CLAIMS_COMMITTED",claimed:2,selected:2,
  privateClaims:[{taskId:"901"},{taskId:"902"}]}),
  preserve:async()=>successes.shift()};
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],
  owner:"fixture",allowedHorizons:["T-6h"],limit:2,leaseSeconds:60,
  signal:new AbortController().signal});
 const out=await tick();
 assert.equal(out.status,"PRE_TICK_COMPLETE");
 assert.equal(out.verified,2,"independently verified PRE remains valid");
 assert.equal(out.optionalSupplementalReaderUnavailable,2,"two affected PRE members");
 assert.equal(out.optionalSupplementalSourceFailures,6,"six missing optional source observations");
 assert.equal(out.providerCalls,0);
});

test("F026/S012/S019: hostile signed PRE review page isolates a malformed T24 entry and preserves T6/T90",async()=>{
 const make=h=>{const bytes=Buffer.from(JSON.stringify({horizon:h,runDayIndex:18}));
  return {bytes,packetSha256:fixtureSha256(bytes)}};
 const t6=make("T-6h"),t90=make("T-90m"),rows=[null,t6,t90];
 let iterators=0,getters=0,claims=0,writes=0;
 Object.defineProperty(rows,"0",{enumerable:true,configurable:true,
  get(){getters++;throw Error("untrusted T24 index accessor")}});
 Object.defineProperty(rows,Symbol.iterator,{configurable:true,
  get(){iterators++;throw Error("untrusted signed roster iterator")}});
 const packet=capture=>capture.packetSha256;
 const selected=snapshotReviewedPreRosterPage(rows);
 assert.deepEqual(selected.entries.map(packet),[t6.packetSha256,t90.packetSha256]);
 assert.equal(selected.rejected,1);
 assert.equal(getters,0);assert.equal(iterators,0);
 const tick=createProductionPreTick({
  queue:{
   claim:async records=>{
    claims++;
    assert.deepEqual(records.map(packet),[t6.packetSha256,t90.packetSha256]);
    return {status:"PRE_CLAIMS_COMMITTED",selected:records.length,claimed:2,
     rejected:0,conflictingMembers:0,
     privateClaims:[{taskId:"501",packetSha256:t6.packetSha256,horizon:"T-6h"},
      {taskId:"502",packetSha256:t90.packetSha256,horizon:"T-90m"}]};
   },
   preserve:async()=>{writes++;return {status:"PRE_FRAGMENT_VERIFIED",
    scientificPreVerified:true,queueAcknowledged:true}}
  },
  readReviewedEntries:async()=>rows,
  owner:"fixture",allowedHorizons:["T-24h","T-6h","T-90m"],limit:2,
  leaseSeconds:90,signal:new AbortController().signal});
 const out=await tick();
 assert.equal(out.status,"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(out.rejected,1);
 assert.equal(out.verified,2);assert.equal(out.claimed,2);
 assert.equal(out.horizonCounts["T-6h"].verified,1);
 assert.equal(out.horizonCounts["T-90m"].verified,1);
 assert.equal(out.horizonCounts["T-24h"].verified,0);
 assert.equal(claims,1);assert.equal(writes,2);
 assert.equal(getters,0);assert.equal(iterators,0);
 assert.equal(out.providerCalls,0);
});

test("S012/F026: malformed T24 page cannot veto independent signed T6 and T90 in the same bounded wake",async()=>{
 const make=h=>{const bytes=Buffer.from("reviewed-"+h);
  return {bytes,packetSha256:fixtureSha256(bytes)}};
 const valid=[make("T-6h"),make("T-90m")];let scans=0,claims=0,writes=0;
 const tick=createProductionPreTick({
  readReviewedEntries:async()=>[Array(1),[valid[0]],[valid[1]]][scans++]??[],
  queue:{
   claim:async entries=>{
    claims++;
    assert.equal(entries.length,1);
    const index=valid.findIndex(e=>e.packetSha256===entries[0].packetSha256);
    assert.ok(index>=0);
    return {status:"PRE_CLAIMS_COMMITTED",selected:1,claimed:1,
     privateClaims:[{taskId:String(index+9),packetSha256:entries[0].packetSha256,
      horizon:index===0?"T-6h":"T-90m"}]};
   },
   preserve:async()=>{writes++;return {status:"PRE_FRAGMENT_VERIFIED",
    scientificPreVerified:true,queueAcknowledged:true}}
  },
  owner:"fixture",allowedHorizons:["T-24h","T-6h","T-90m"],
  limit:2,leaseSeconds:60,signal:new AbortController().signal,pagesPerWake:3
 });
 const out=await tick();
 assert.equal(scans,3);assert.equal(out.pagesScanned,3);
 assert.equal(claims,2);assert.equal(writes,2);
 assert.equal(out.horizonCounts["T-24h"].verified,0);
 assert.equal(out.horizonCounts["T-6h"].verified,1);
 assert.equal(out.horizonCounts["T-90m"].verified,1);
 assert.equal(out.rejected,1);assert.equal(out.verified,2);
 assert.equal(out.status,"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(out.providerCalls,0);
});
test("F026/F048: PRE review bytes are pinned before V0092 durable lease and not retargetable",async()=>{
 const initial=Buffer.from("immutable reviewed T6 packet");
 const entry={bytes:initial,packetSha256:fixtureSha256(initial)};
 let writes=0;
 const tick=createProductionPreTick({
  queue:{
   claim:async([row])=>{
    initial.fill(0);
    assert.equal(row.packetSha256,fixtureSha256(row.bytes));
    assert.equal(row.bytes.toString(),"immutable reviewed T6 packet");
    return {status:"PRE_CLAIMS_COMMITTED",selected:1,claimed:1,
     privateClaims:[{taskId:"901",packetSha256:row.packetSha256,horizon:"T-6h"}]};
   },
   preserve:async()=>{writes++;return {status:"PRE_FRAGMENT_VERIFIED",
    scientificPreVerified:true,queueAcknowledged:true}}
  },
  readReviewedEntries:async()=>[entry],owner:"fixture",
  allowedHorizons:["T-6h"],limit:1,leaseSeconds:60,
  signal:new AbortController().signal});
 const out=await tick();
 assert.equal(out.verified,1);
 assert.equal(out.status,"PRE_TICK_COMPLETE");
 assert.equal(writes,1);
});
test("F026/F048/S012: invalid PRE page alone never claims a lease or returns clean NO_DUE_WORK",async()=>{
 const bytes=Buffer.from("unreviewed packet bytes");
 const bad={bytes,packetSha256:"a".repeat(64)};
 let claims=0,writes=0;
 const tick=createProductionPreTick({
  queue:{claim:async()=>{claims++;throw Error("invalid packet must not claim")},
   preserve:async()=>{writes++;throw Error("no write")}},
  readReviewedEntries:async()=>[bad],owner:"fixture",
  allowedHorizons:["T-24h","T-6h","T-90m"],limit:2,leaseSeconds:60,
  signal:new AbortController().signal});
 const out=await tick();
 assert.equal(out.status,"PRE_SELECTION_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(out.selected,1);assert.equal(out.rejected,1);
 assert.equal(out.verified,0);assert.equal(out.claimed,0);
 assert.equal(claims,0);assert.equal(writes,0);
});

test("F026/F048/S019: committed PRE claim list cannot execute iterator or getters after durable lease",async()=>{
 const bytes=Buffer.from("signed pre group after exact claim");
 let iterators=0,getters=0,claims=0,writes=0;
 const lease={taskId:"111",horizon:"T-6h",packetSha256:fixtureSha256(bytes)};
 const privateClaims=[lease];
 Object.defineProperty(privateClaims,Symbol.iterator,{configurable:true,get(){
  iterators++;throw Error("post-lease iterator forbidden");
 }});
 const tick=createProductionPreTick({
  queue:{
   claim:async()=>{claims++;return {status:"PRE_CLAIMS_COMMITTED",
    selected:1,claimed:1,privateClaims}},
   preserve:async c=>{writes++;assert.strictEqual(c,lease);
    return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true}}
  },readReviewedEntries:async()=>[{bytes,packetSha256:fixtureSha256(bytes)}],
  owner:"fixture",allowedHorizons:["T-6h"],limit:1,leaseSeconds:60,
  signal:new AbortController().signal});
 const result=await tick();
 assert.equal(result.status,"PRE_TICK_COMPLETE");
 assert.equal(result.verified,1);assert.equal(claims,1);assert.equal(writes,1);
 assert.equal(iterators,0);assert.equal(getters,0);
});
test("F026/F048/S019: invalid private claim slot is a NO_REPLAY hold without another lease or PRE writer",async()=>{
 const bytes=Buffer.from("signed pre group with unsafe post-lease accessor");
 let getterCalls=0,claimCalls=0,writes=0;
 const leases=[null];
 Object.defineProperty(leases,"0",{enumerable:true,configurable:true,get(){
  getterCalls++;throw Error("post-claim getter forbidden");
 }});
 const tick=createProductionPreTick({
  queue:{
   claim:async()=>{claimCalls++;return {status:"PRE_CLAIMS_COMMITTED",
    selected:1,claimed:1,privateClaims:leases}},
   preserve:async()=>{writes++;throw Error("unsafe PRE write")}
  },readReviewedEntries:async()=>[{bytes,packetSha256:fixtureSha256(bytes)}],
  owner:"fixture",allowedHorizons:["T-6h"],limit:1,leaseSeconds:60,
  signal:new AbortController().signal});
 const out=await tick();
 assert.equal(out.status,"PRE_CLAIM_UNKNOWN_NO_REPLAY");
 assert.equal(claimCalls,1);assert.equal(writes,0);assert.equal(getterCalls,0);
 assert.equal(snapshotClaimedPreLeases(leases,1),null);
});


test("I310/T307: bounded queue accounts for reported and unreported PRE feature coverage",async()=>{
 // One durable V0092 claim page admits at most two leases. A synthetic
 // three-claim fixture would be correctly held before any preservation.
 const success={status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true};
 const results=[{...success,canonicalFeatureSlots:16,observedFeatureSlots:13,missingFeatureSlots:3},success];
 const entries=[1,2].map(n=>{const bytes=Buffer.from("immutable signed selection fixture "+n);return {bytes,packetSha256:fixtureSha256(bytes)}});
 const claims=[{taskId:"901",horizon:"T-6h",packetSha256:entries[0].packetSha256},{taskId:"902",horizon:"T-90m",packetSha256:entries[1].packetSha256}];
 const queue={claim:async()=>({status:"PRE_CLAIMS_COMMITTED",claimed:2,selected:2,privateClaims:claims}),
  preserve:async()=>results.shift()};
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>entries,
  owner:"fixture",allowedHorizons:["T-6h","T-90m"],limit:2,leaseSeconds:60,signal:new AbortController().signal});
 const out=await tick();
 assert.equal(out.status,"PRE_TICK_COMPLETE");assert.equal(out.verified,2);
 assert.equal(out.snapshotVectorVerifiedRows,1);assert.equal(out.snapshotObservedFeatureSlots,13);
 assert.equal(out.snapshotMissingFeatureSlots,3);assert.equal(out.snapshotVectorUnreportedRows,1);
 assert.deepEqual(out.featureCoverageByHorizon["T-6h"],{reportedRows:1,unreportedRows:0,observedSlots:13,missingSlots:3});
 assert.deepEqual(out.featureCoverageByHorizon["T-90m"],{reportedRows:0,unreportedRows:1,observedSlots:0,missingSlots:0});
 const safe=summarizeRuntimeResult("PRE",out);
 assert.equal(safe.snapshotVectorVerifiedRows,1);assert.equal(safe.snapshotVectorUnreportedRows,1);
 assert.deepEqual(safe.featureCoverageByHorizon,out.featureCoverageByHorizon);
 // Counts cannot be forged by a malformed getter or mismatched denominator.
 const changed={...out,featureCoverageByHorizon:{...out.featureCoverageByHorizon,
  "T-6h":{...out.featureCoverageByHorizon["T-6h"],missingSlots:4}}};
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",changed),"featureCoverageByHorizon"),false);
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",{...out,snapshotMissingFeatureSlots:4}),"snapshotObservedFeatureSlots"),false);
 let calls=0;
 const hostile={...out.featureCoverageByHorizon};
 Object.defineProperty(hostile,"T-6h",{enumerable:true,get(){calls++;throw Error("forbidden getter")}});
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",{...out,featureCoverageByHorizon:hostile}),"featureCoverageByHorizon"),false);
 assert.equal(calls,0);
});

test("I311/T308: signed PRE preserves exact source-family missingness counts across independent horizons",async()=>{
 const signed=[1,2].map(n=>{const bytes=Buffer.from("signed source coverage "+n);return {bytes,packetSha256:fixtureSha256(bytes)}});
 const names=Object.keys(PRE_SOURCE_SLOT_COUNTS),complete=Object.fromEntries(names.map(n=>[n,{observedSlots:PRE_SOURCE_SLOT_COUNTS[n],missingSlots:0}]));
 const partial=Object.fromEntries(names.map(n=>[n,{observedSlots:n==="AERODATABOX_FIDS"?6:0,missingSlots:n==="AERODATABOX_FIDS"?0:PRE_SOURCE_SLOT_COUNTS[n]}]));
 const success={status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true,canonicalFeatureSlots:16};
 let reads=0;
 const queue={claim:async()=>({status:"PRE_CLAIMS_COMMITTED",claimed:2,selected:2,privateClaims:[
  {taskId:"901",horizon:"T-6h",packetSha256:signed[0].packetSha256},
  {taskId:"902",horizon:"T-90m",packetSha256:signed[1].packetSha256}]}),
 preserve:async()=>++reads===1?{...success,observedFeatureSlots:16,missingFeatureSlots:0,
  exactSelectedSourceValueReadback:true,observedReadbackSelectedSlots:16,sourceFamilyCoverage:complete}:
  {...success,observedFeatureSlots:6,missingFeatureSlots:10,
   exactSelectedSourceValueReadback:true,observedReadbackSelectedSlots:6,sourceFamilyCoverage:partial}};
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>signed,owner:"fixture",
  allowedHorizons:["T-6h","T-90m"],limit:2,leaseSeconds:60,signal:new AbortController().signal});
 const out=await tick();
 assert.equal(out.status,"PRE_TICK_COMPLETE");assert.equal(out.sourceFamilyCoverageReportedRows,2);
 assert.equal(out.snapshotVectorVerifiedRows,2);assert.equal(out.snapshotObservedFeatureSlots,22);
 assert.equal(out.selectedSourceVersionReadbackRows,2);
 assert.equal(out.selectedSourceVersionObservedSlots,22);
 assert.equal(out.allSixteenSourceSlotsObservedAndReadbackRows,1);
 assert.deepEqual(out.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon,{
  "T-24h":0,"T-6h":1,"T-90m":0,UNATTRIBUTED:0});
 assert.deepEqual(out.sourceFamilyCoverage.AERODATABOX_FIDS,{observedSlots:12,missingSlots:0});
 assert.deepEqual(out.sourceFamilyCoverage.NOAA_METAR,{observedSlots:2,missingSlots:2});
 assert.deepEqual(out.sourceFamilyCoverage.REVIEWED_HISTORIC_CONTEXT,{observedSlots:4,missingSlots:4});
 const report=summarizeRuntimeResult("PRE",out);
 assert.deepEqual(report.sourceFamilyCoverage,out.sourceFamilyCoverage);
 assert.equal(report.sourceFamilyCoverageReportedRows,2);
 assert.equal(report.t6SourceFamilyCoverageReportedRows,1);
 assert.deepEqual({...report.t6SourceFamilyCoverage},complete);
 assert.equal(report.allSixteenSourceSlotsObservedAndReadbackRows,1);
 const forgedT6={...out,t6SourceFamilyCoverage:{...out.t6SourceFamilyCoverage,
  NOAA_METAR:{observedSlots:0,missingSlots:2}}};
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",forgedT6),
  "t6SourceFamilyCoverage"),false);
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",{...out,
  t6SourceFamilyCoverageReportedRows:2}),"t6SourceFamilyCoverage"),false);
 let t6GetterCalls=0;
 const malformedT6={...out.t6SourceFamilyCoverage};
 Object.defineProperty(malformedT6,"NOAA_METAR",{enumerable:true,
  get(){t6GetterCalls++;throw Error("never evaluate source telemetry getter")}});
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",{...out,
  t6SourceFamilyCoverage:malformedT6}),"t6SourceFamilyCoverage"),false);
 assert.equal(t6GetterCalls,0);
 assert.deepEqual({...report.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon},
  out.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon);
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",{...out,
  allSixteenSourceSlotsObservedAndReadbackRowsByHorizon:{
   ...out.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon,"T-90m":1}
 }),"allSixteenSourceSlotsObservedAndReadbackRowsByHorizon"),false,
 "A partial T90 PRE cannot inherit the fully observed T6 row");
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",{...out,
  allSixteenSourceSlotsObservedAndReadbackRowsByHorizon:{
   ...out.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon,"T-6h":0}
 }),"allSixteenSourceSlotsObservedAndReadbackRowsByHorizon"),false,
 "Cross-horizon tallies must equal exact full-source readback totals");
 let horizonGetterCalls=0;
 const hostileFull={...out.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon};
 Object.defineProperty(hostileFull,"T-6h",{enumerable:true,
  get(){horizonGetterCalls++;throw Error("never execute untrusted reporting getter")}});
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",{...out,
  allSixteenSourceSlotsObservedAndReadbackRowsByHorizon:hostileFull}),
  "allSixteenSourceSlotsObservedAndReadbackRowsByHorizon"),false);
 assert.equal(horizonGetterCalls,0);
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",{...out,
  allSixteenSourceSlotsObservedAndReadbackRows:2}),"allSixteenSourceSlotsObservedAndReadbackRows"),false);
 const broken={...out,sourceFamilyCoverage:{...out.sourceFamilyCoverage,
  NOAA_METAR:{observedSlots:4,missingSlots:1}}};
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",broken),"sourceFamilyCoverage"),false);
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",broken),"allSixteenSourceSlotsObservedAndReadbackRows"),false);
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",{...out,sourceFamilyCoverageReportedRows:3}),"sourceFamilyCoverage"),false);
 let calls=0;const hostile={...out.sourceFamilyCoverage};
 Object.defineProperty(hostile,"NOAA_METAR",{enumerable:true,get(){calls++;throw Error("do not evaluate")}});
 assert.equal(Object.hasOwn(summarizeRuntimeResult("PRE",{...out,sourceFamilyCoverage:hostile}),"sourceFamilyCoverage"),false);
 assert.equal(calls,0);
});

test("I327/T324: bounded multi-page PRE counts fully observed source originals independently for T6 and T90",async()=>{
 const packets=[0,1].map(i=>{const bytes=Buffer.from("full-source-horizon-page-"+i);return {
  bytes,packetSha256:fixtureSha256(bytes)}});
 const coverage=Object.fromEntries(Object.entries(PRE_SOURCE_SLOT_COUNTS).map(([k,n])=>[
  k,{observedSlots:n,missingSlots:0}
 ]));
 let selectedPages=0,preserved=0;
 const queue={
  claim:async entries=>{
   selectedPages++;
   const first=entries[0],h=first.packetSha256===packets[0].packetSha256?"T-6h":"T-90m";
   return {status:"PRE_CLAIMS_COMMITTED",selected:entries.length,claimed:1,
    privateClaims:[{taskId:String(911+selectedPages),horizon:h,packetSha256:first.packetSha256}]};
  },
  preserve:async()=>{
   preserved++;
   return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true,
    canonicalFeatureSlots:16,observedFeatureSlots:16,missingFeatureSlots:0,
    exactSelectedSourceValueReadback:true,observedReadbackSelectedSlots:16,
    sourceFamilyCoverage:coverage};
  }
 };
 const tick=createProductionPreTick({queue,pagesPerWake:2,owner:"reviewed-horizon",
  allowedHorizons:["T-6h","T-90m"],limit:2,leaseSeconds:60,
  readReviewedEntries:async()=>packets,signal:new AbortController().signal});
 const out=await tick();
 assert.equal(out.status,"PRE_TICK_COMPLETE");
 assert.equal(out.pagesScanned,2);assert.equal(selectedPages,2);assert.equal(preserved,2);
 assert.equal(out.verified,2);assert.equal(out.allSixteenSourceSlotsObservedAndReadbackRows,2);
 assert.deepEqual(out.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon,{
  "T-24h":0,"T-6h":1,"T-90m":1,UNATTRIBUTED:0});
 const report=summarizeRuntimeResult("PRE",out);
 assert.deepEqual({...report.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon},
  out.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon);
 assert.equal(report.featureCoverageByHorizon["T-6h"].reportedRows,1);
 assert.equal(report.featureCoverageByHorizon["T-90m"].reportedRows,1);
 assert.equal(report.sourceFamilyCoverageReportedRows,2);
 assert.equal(report.t6SourceFamilyCoverageReportedRows,1);
 assert.deepEqual({...report.t6SourceFamilyCoverage},coverage);
 assert.equal(report.releaseReady,undefined);
 assert.equal(report.actualPhysicalLabelsIndependentlyCertified,undefined);
});

test("I328/T325: missing T6 NOAA/ADS-B remains missing despite complete T90 supplemental originals",async()=>{
 const bytes=["t6-primary-partial","t90-update-complete"].map(v=>Buffer.from(v));
 const packets=bytes.map(v=>({bytes:v,packetSha256:fixtureSha256(v)}));
 const full=Object.fromEntries(Object.entries(PRE_SOURCE_SLOT_COUNTS).map(([k,n])=>[
  k,{observedSlots:n,missingSlots:0}]));
 const t6=Object.fromEntries(Object.entries(PRE_SOURCE_SLOT_COUNTS).map(([k,n])=>[
  k,{observedSlots:k==="AERODATABOX_FIDS"?n:0,
   missingSlots:k==="AERODATABOX_FIDS"?0:n}]));
 let done=0;
 const queue={
  claim:async()=>({status:"PRE_CLAIMS_COMMITTED",claimed:2,selected:2,
   privateClaims:[{taskId:"941",horizon:"T-6h",packetSha256:packets[0].packetSha256},
    {taskId:"942",horizon:"T-90m",packetSha256:packets[1].packetSha256}]}),
  preserve:async()=>{
   const primary=done++===0;
   return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,
    queueAcknowledged:true,canonicalFeatureSlots:16,
    observedFeatureSlots:primary?6:16,missingFeatureSlots:primary?10:0,
    exactSelectedSourceValueReadback:true,observedReadbackSelectedSlots:primary?6:16,
    sourceFamilyCoverage:primary?t6:full};
  }
 };
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>packets,
  owner:"reviewed-source",allowedHorizons:["T-6h","T-90m"],limit:2,
  leaseSeconds:60,signal:new AbortController().signal});
 const actual=await tick(),publicReport=summarizeRuntimeResult("PRE",actual);
 assert.equal(actual.status,"PRE_TICK_COMPLETE");
 assert.equal(publicReport.allSixteenSourceSlotsObservedAndReadbackRows,1);
 assert.deepEqual({...publicReport.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon},{
  "T-24h":0,"T-6h":0,"T-90m":1,UNATTRIBUTED:0});
 assert.equal(publicReport.t6SourceFamilyCoverageReportedRows,1);
 assert.deepEqual({...publicReport.t6SourceFamilyCoverage},t6);
 assert.deepEqual(publicReport.sourceFamilyCoverage.NOAA_METAR,
  {observedSlots:PRE_SOURCE_SLOT_COUNTS.NOAA_METAR,
   missingSlots:PRE_SOURCE_SLOT_COUNTS.NOAA_METAR});
 assert.equal(publicReport.t6SourceFamilyCoverage.NOAA_METAR.observedSlots,0);
 assert.equal(publicReport.t6SourceFamilyCoverage.ADSB_LOL.observedSlots,0);
 assert.equal(publicReport.featureCoverageByHorizon["T-6h"].missingSlots,10);
 assert.equal(publicReport.featureCoverageByHorizon["T-90m"].missingSlots,0);
 assert.equal(publicReport.sourceRightsIndependentlyVerifiedHere,undefined);
});


test("F026/F048: contradictory PRE signed queue selection counts HOLD after a lease instead of starting the writer",async()=>{
 for(const selected of [-1,0,0.5,Infinity,Number.MAX_SAFE_INTEGER+1]){
  let claims=0,preserves=0;
  const queue={
   claim:async()=>{claims++;return {status:"PRE_CLAIMS_COMMITTED",claimed:1,selected,privateClaims:[{taskId:"37"}]}},
   preserve:async()=>{preserves++;throw Error("must not write under contradictory lease ACK")}
  };
  const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],owner:"fixture",allowedHorizons:["T-6h"],limit:1,leaseSeconds:60,signal:new AbortController().signal});
  const out=await tick();
  assert.equal(out.status,"PRE_CLAIM_UNKNOWN_NO_REPLAY");
  assert.equal(claims,1);assert.equal(preserves,0);
 }
});

test("S012/S019 Phase6B: two empty PRE pages cannot suppress third-page independently eligible T6",async()=>{
 const bytes=Buffer.from("separate signed T6 after two empty pages"),
  packetSha256=fixtureSha256(bytes);
 let scans=0,claims=0,preserves=0;
 const tick=createProductionPreTick({pagesPerWake:3,
  readReviewedEntries:async()=>++scans===3?[{bytes,packetSha256}]:[],
  queue:{
   claim:async entries=>{
    claims++;
    if(entries.length===0)return {status:"NO_DUE_WORK",selected:0,claimed:0,rejected:0,conflictingMembers:0};
    assert.equal(entries.length,1);
    assert.equal(entries[0].packetSha256,packetSha256);
    return {status:"PRE_CLAIMS_COMMITTED",selected:1,claimed:1,
     privateClaims:[{taskId:"519",packetSha256,horizon:"T-6h"}]};
   },
   preserve:async claim=>{
    preserves++;assert.equal(claim.horizon,"T-6h");
    return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,
     queueAcknowledged:true,t24WitnessVerified:false};
   }
  },
  owner:"phase6b-fixture",allowedHorizons:["T-24h","T-6h","T-90m"],
  limit:1,leaseSeconds:60,signal:new AbortController().signal});
 const r=await tick();
 assert.equal(scans,3);assert.equal(claims,1,"empty signed pages must not issue a durable lease");assert.equal(preserves,1);
 assert.equal(r.pagesScanned,3);
 assert.equal(r.status,"PRE_TICK_COMPLETE");
 assert.equal(r.verified,1);
 assert.equal(r.horizonCounts["T-6h"].verified,1);
 assert.equal(r.providerCalls,0);
});

test("C+D/S019 independent signed later PRE peer can continue only on proven source-busy before WRITE_STARTED",()=>{
 const base={schema:"v39.phase5.cd-gh-bounded-pre-tick.v1",
  status:"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY",
  claimed:2,verified:1,preflightHeld:0,
  results:[{taskId:"815",result:"CLAIMED_NOT_STARTED",failureCategory:"SOURCE_FENCE:BUSY_AFTER_CLAIM_BEFORE_WRITE"},
   {taskId:"816",result:"VERIFIED_ON_TIME"}],
  reaped:[],providerCalls:0,paidProviderCalls:0,tasksEnqueued:0,
  independentScientificFreezeGranted:false,phase6PaidGoGrantedByTick:false};
 assert.equal(isIndependentSourceFenceBusyHold(base),true);
 assert.equal(isIndependentSourceFenceBusyHold({...base,claimed:1,verified:0,results:[base.results[0]]}),true);
 for(const bad of [
  {results:[{...base.results[0],result:"WRITE_STARTED_UNKNOWN_NO_AUTORETRY"},base.results[1]]},
  {results:[{...base.results[0],failureCategory:"SOURCE_FENCE:STOP_AFTER_CLAIM_BEFORE_WRITE"},base.results[1]]},
  {results:[{...base.results[0],confirmedStage14SerializationAbort:true},base.results[1]]},
  {claimed:2,verified:2},{preflightHeld:1},{reaped:[{taskId:"817",state:"QUARANTINED"}]},
  {results:[base.results[0],base.results[0]]},{providerCalls:1},
  {phase6PaidGoGrantedByTick:true},{status:"COMPLETED_WITH_PROSPECTIVE_EVIDENCE_OR_RECORDED_MISSINGNESS"}
 ])assert.equal(isIndependentSourceFenceBusyHold({...base,...bad}),false);
});

test("PRE roster authenticates the private bytes actually handed to the reviewer",()=>{
 const original=Buffer.from("signed original"),substitute=Buffer.from("substituted bytes");
 let calls=0;
 original.valueOf=()=>{calls++;return substitute};
 const pin=createHash("sha256").update(original).digest("hex");
 const page=snapshotReviewedPreRosterPage([{bytes:original,packetSha256:pin}]);
 assert.equal(page.rejected,0);
 assert.equal(page.entries[0].bytes.toString(),"signed original");
 assert.equal(createHash("sha256").update(page.entries[0].bytes).digest("hex"),pin);
 assert.equal(calls,0);
 original.fill(0);
 assert.equal(page.entries[0].bytes.toString(),"signed original");
 assert.equal(snapshotReviewedPreRosterPage([{bytes:original,packetSha256:pin}]).rejected,1);
});

test("PRE enrollment verifies the copied packet before calling its independent reviewer",async()=>{
 const {readProductionEnrollmentPacket}=await import("../server/collection/production.mjs");
 const bytes=Buffer.from("signed original"),pin=createHash("sha256").update(bytes).digest("hex");
 let invoked=0;
 bytes.valueOf=()=>Buffer.from("substituted bytes");
 const scope={manifestSha256:"a".repeat(64),rightsSha256:"b".repeat(64),approvedCodeSha:"c".repeat(40)};
 await assert.rejects(readProductionEnrollmentPacket({bytes,packetSha256:pin},scope,async input=>{
  invoked++;
  assert.equal(input.bytes.toString(),"signed original");
  assert.equal(createHash("sha256").update(input.bytes).digest("hex"),pin);
  throw Error("review held");
 }),/review held/);
 assert.equal(invoked,1);
 await assert.rejects(readProductionEnrollmentPacket({bytes,packetSha256:"d".repeat(64)},scope,async()=>{
  invoked++;return true;
 }),/ENROLLMENT_PACKET_PIN/);
 assert.equal(invoked,1);
});

test("PRE postcommit cutoff and expiry margins remain separate by independently claimed horizon",async()=>{
 const {summarizeRuntimeResult}=await import("../server/collection/runtime.mjs");
 let page=0;const hs=["T-24h","T-6h","T-90m"];
 const queue={
  claim:async()=>{const i=page++;return {status:"PRE_CLAIMS_COMMITTED",selected:1,claimed:1,
   privateClaims:[{taskId:String(i+1),horizon:hs[i]}]}},
  preserve:async c=>({status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true,
   readbackCutoffMarginMs:c.horizon==="T-6h"?120:300,readbackExpiryMarginMs:900})
 };
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>{const bytes=Buffer.from("fixture page "+page);return [{bytes,packetSha256:createHash("sha256").update(bytes).digest("hex")}]},owner:"ci-owner",
  allowedHorizons:hs,limit:2,leaseSeconds:120,signal:new AbortController().signal,pagesPerWake:3});
 const result=await tick();
 for(const h of hs)assert.deepEqual(result.readbackMarginsByHorizon[h],{
  samples:1,minimumCutoffMarginMs:h==="T-6h"?120:300,minimumExpiryMarginMs:900});
 assert.deepEqual(summarizeRuntimeResult("PRE",result).readbackMarginsByHorizon,result.readbackMarginsByHorizon);
 const bad={...result,readbackMarginsByHorizon:{...result.readbackMarginsByHorizon,
  "T-6h":{samples:2,minimumCutoffMarginMs:1,minimumExpiryMarginMs:1}}};
 assert.equal(summarizeRuntimeResult("PRE",bad).readbackMarginsByHorizon,undefined);
});

test("PRE margin telemetry does not turn missing or invalid observations into zero margins",async()=>{
 let page=0;const queue={
  claim:async()=>({status:"PRE_CLAIMS_COMMITTED",selected:1,claimed:1,
   privateClaims:[{taskId:String(++page),horizon:"T-6h"}]}),
  preserve:async()=>({status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true,
   readbackCutoffMarginMs:0,readbackExpiryMarginMs:900})
 };
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],owner:"ci-owner",
  allowedHorizons:["T-6h"],limit:1,leaseSeconds:120,signal:new AbortController().signal});
 const r=await tick();assert.equal(r.verified,1);
 assert.deepEqual(r.readbackMarginsByHorizon["T-6h"],{samples:0,minimumCutoffMarginMs:null,minimumExpiryMarginMs:null});
});

test("Optional PRE read yields before the native custody reserve and cancels a slow reader",async()=>{
 const parent=new AbortController();let child,reads=0;
 const read=async ({signal})=>{
  reads++;child=signal;
  return new Promise((resolve,reject)=>signal.addEventListener("abort",()=>reject(Error("late read")), {once:true}));
 };
 const args={signal:parent.signal};
 assert.equal(await readOptionalPreSupplementalWithinWindow(read,args,Date.now()+13999),null);
 assert.equal(reads,0,"no optional read starts inside the reserved window");
 assert.equal(await readOptionalPreSupplementalWithinWindow(read,args,Date.now()+14500),null);
 assert.equal(reads,1);assert.equal(child.aborted,true);assert.equal(parent.signal.aborted,false);
 const rows=[{field:"origin_metar_wind_kt"}];
 assert.equal(await readOptionalPreSupplementalWithinWindow(async()=>rows,args,Date.now()+30000),rows);
 const pending=readOptionalPreSupplementalWithinWindow(read,args,Date.now()+30000);
 await Promise.resolve();parent.abort();
 assert.equal(await pending,null);assert.equal(child.aborted,true);
});

test("PRE proof archive read cannot exhaust the native cutoff or cancel an independent lane",async()=>{
 const {readPreProofBatchWithinWindow}=await import("../server/collection/pre.mjs");
 const parent=new AbortController();let child,reads=0;
 const stalled=async (_,signal)=>{
  reads++;child=signal;
  return new Promise((resolve,reject)=>signal.addEventListener("abort",()=>reject(Error("late")), {once:true}));
 };
 assert.equal(await readPreProofBatchWithinWindow(stalled,[{}],parent.signal,Date.now()+1999),null);
 assert.equal(reads,0);
 assert.equal(await readPreProofBatchWithinWindow(stalled,[{}],parent.signal,Date.now()+2200),null);
 assert.equal(child.aborted,true);assert.equal(parent.signal.aborted,false);
 const good=new Map([["proof",1]]);
 assert.equal(await readPreProofBatchWithinWindow(async()=>good,[{}],parent.signal,Date.now()+30000),good);
 const pending=readPreProofBatchWithinWindow(stalled,[{}],parent.signal,Date.now()+30000);
 await Promise.resolve();parent.abort();
 assert.equal(await pending,null);assert.equal(child.aborted,true);
});

test("F026/F027 S019: distinct leased PRE horizons do not wait on a slow witness peer",async()=>{
 const signal=new AbortController().signal;
 const claims=[{taskId:"1",horizon:"T-24h"},{taskId:"2",horizon:"T-6h"}];
 let releaseWitness,primaryStarted;
 const witness=new Promise(resolve=>{releaseWitness=resolve});
 const primary=new Promise(resolve=>{primaryStarted=resolve});
 const calls=[];
 const queue={
  claim:async()=>({status:"PRE_CLAIMS_COMMITTED",selected:2,claimed:2,privateClaims:claims}),
  preserve:async claim=>{
   calls.push(claim.horizon);
   if(claim.horizon==="T-24h")await witness;
   else primaryStarted();
   return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true};
  }
 };
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],owner:"ci-owner",
  allowedHorizons:["T-24h","T-6h"],limit:2,leaseSeconds:120,signal});
 const result=tick();
 let timer;
 try{
  await Promise.race([primary,new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Error("primary blocked by witness")),1000);
  })]);
  assert.deepEqual(calls,["T-24h","T-6h"]);
 }finally{clearTimeout(timer);releaseWitness()}
 const r=await result;
 assert.equal(r.verified,2);
 assert.equal(r.horizonCounts["T-6h"].verified,1);
 assert.equal(r.horizonCounts["T-24h"].verified,1);
});

test("same-horizon PRE claims retain serial cancellation behavior",async()=>{
 const controller=new AbortController(),calls=[];
 const claims=[{taskId:"1",horizon:"T-6h"},{taskId:"2",horizon:"T-6h"}];
 const queue={claim:async()=>({status:"PRE_CLAIMS_COMMITTED",selected:2,claimed:2,privateClaims:claims}),
  preserve:async claim=>{calls.push(claim.taskId);controller.abort();
   return {status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,queueAcknowledged:true}}};
 const tick=createProductionPreTick({queue,readReviewedEntries:async()=>[],owner:"ci-owner",
  allowedHorizons:["T-6h"],limit:2,leaseSeconds:120,signal:controller.signal});
 const r=await tick();
 assert.deepEqual(calls,["1"]);assert.equal(r.verified,1);assert.equal(r.unstartedClaims,1);
});

test("F026/S019: witness catalog discovery yields before an independent PRE write reserve",async()=>{
 const {readPreWitnessAdmissionWithinWindow}=await import("../server/collection/pre.mjs");
 const parent=new AbortController();let calls=0,child;
 const stalled=async signal=>{calls++;child=signal;return new Promise(resolve=>
  signal.addEventListener("abort",()=>resolve(true),{once:true}))};
 assert.equal(await readPreWitnessAdmissionWithinWindow(stalled,parent.signal,Date.now()+13999,12000),false);
 assert.equal(calls,0);
 assert.equal(await readPreWitnessAdmissionWithinWindow(stalled,parent.signal,Date.now()+14200,12000),false);
 assert.equal(calls,1);assert.equal(child.aborted,true);assert.equal(parent.signal.aborted,false);
 assert.equal(await readPreWitnessAdmissionWithinWindow(async()=>true,parent.signal,Date.now()+30000),true);
 assert.equal(await readPreWitnessAdmissionWithinWindow(async()=>true,parent.signal,Date.now()+4000),true);
 assert.equal(await readPreWitnessAdmissionWithinWindow(async()=>({ready:true}),parent.signal,Date.now()+30000),false);
 const pending=readPreWitnessAdmissionWithinWindow(stalled,parent.signal,Date.now()+30000);
 await Promise.resolve();parent.abort();
 assert.equal(await pending,false);
});


test("S101: original direct Phase7 fragment reader is admitted on its distinct port, never substitutes the PRE writer",async()=>{
 let calls=0;const make=()=>({connect:async()=>{calls++;throw Error("forbidden")}});
 const pool=make(),fragmentReader=make(),fragmentReaderLogin="phase7_pre_reader_prod20261120";
 const cfg={pool,fragmentReader,fragmentReaderLogin,scope:{},authenticatePacket:async()=>false,assertCommissioned:async()=>false,liveAdmission:async()=>false,signal:new AbortController().signal};
 const queue=createProductionPreQueue(cfg);
 assert.equal((await queue.claim([],{owner:"ci-owner",allowedHorizons:["T-6h"],limit:2,leaseSeconds:120})).status,"NO_DUE_WORK");
 assert.equal(calls,0);
 assert.throws(()=>createProductionPreQueue({...cfg,fragmentReader:pool}),/UV022_PRE_QUEUE_CONFIG/);
 assert.throws(()=>createProductionPreQueue({...cfg,fragmentReaderLogin:"phase5_p30_pre_login_20261107"}),/UV022_PRE_QUEUE_CONFIG/);
 assert.throws(()=>createProductionPreQueue({...cfg,fragmentReaderLogin:""}),/UV022_PRE_QUEUE_CONFIG/);
});
