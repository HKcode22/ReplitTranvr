import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {cfg as fixture,scope as packetScope} from "./packet-fixture.mjs";
import {researchDigest,loadPacketBPolicy,buildCanonicalPreFragment} from "../server/collection/packet.mjs";
import {protectedBranchNativePreHostApproved,nativePreModeApproved,
 parseReviewedNativePrePolicy,reviewedNativePreProofArchive,selectOptionalNativePreProofArchive,nativeStandaloneLaterProtocol,nativePreExitCode,CURRENT_LATER_PRE_CONFIRM,
 runProtectedBranchNativePre} from "../scripts/uv022-branch-pre-runtime.mjs";
const code="a".repeat(40),hash=x=>createHash("sha256").update(x).digest("hex");
const successor=hash("signed successor daily policy");
const commitment=hash(JSON.stringify({schema:"v39.phase5b.conditional-derived-policy-commitment.v1",
 kind:"daily",side:"successor",digest:successor}));
const env=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_JOB:"protected-branch-current-later-pre",
 GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",
 GITHUB_RUN_ID:"50776000011",GITHUB_SHA:code,
 UV022_BRANCH_PRE_CONFIRM:CURRENT_LATER_PRE_CONFIRM,
 P5_CD_GH_PRE_MODE:"PHASE6_APPROVED",
 P5_CD_GH_PRE_APPROVED_CODE_SHA:code,P5_CD_GH_PRE_ARMED:"1",
 P5_CD_GH_PRE_STOP:"0",V39_PHASE6_PROCESS_ARMED:"1",
 V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",
 P6_NONPAID_DAILY_POLICY_SHA256:successor,
 ADB_AUTO_COLLECT:"0"
});
test("I444/T441: original approved paid Phase6 PRE or independently signed nonpaid PRE, without inheriting a global optional peer gate",()=>{
 const armed=env();
 assert.equal(nativePreModeApproved(armed,code),true);
 assert.equal(protectedBranchNativePreHostApproved(armed,code),true);
 const paused={...armed,V39_PHASE6_PROCESS_ARMED:"0"};
 assert.equal(nativePreModeApproved(paused,code),false);
 for(const approval of [
  "v39.nonpaid-pre-preservation.v1:"+code+":"+successor,
  "v39.nonpaid-pre-preservation.commitment.v1:"+code+":"+commitment,
  "v39.nonpaid-pre-preservation.commitment.v2:"+commitment
 ]){
  assert.equal(nativePreModeApproved({...paused,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:approval},code),true);
  assert.equal(protectedBranchNativePreHostApproved({...paused,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:approval},code),true);
 }
 assert.equal(nativePreModeApproved({...paused,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"v39.nonpaid-pre-enroll.v1:"+code+":"+successor},code),false);
 for(const [key,value] of [
  ["GITHUB_REF","refs/heads/main"],
  ["GITHUB_WORKFLOW_REF","other"],
  ["GITHUB_JOB","protected-branch-signed-source-one-get"],
  ["GITHUB_EVENT_NAME","schedule"],
  ["GITHUB_RUN_ATTEMPT","2"],
  ["GITHUB_SHA","b".repeat(40)],
  ["P5_CD_GH_PRE_APPROVED_CODE_SHA","b".repeat(40)],
  ["P5_CD_GH_PRE_STOP","1"],
  ["P5_CD_GH_PRE_ARMED","0"],
  ["P5_CD_GH_PRE_MODE","OTHER"],
  ["V39_PHASE5_FREEZE_SIGNED","0"],
  ["V39_PHASE5_SOURCE_RIGHTS_APPROVED","0"],
  ["P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","0"],
  ["ADB_AUTO_COLLECT","1"],
  ["AERODATABOX_API_KEY","paid"],
  ["RAPIDAPI_KEY","paid"],
  ["DATABASE_URL","admin"],
  ["P5_V39_T24_WITNESS_DATABASE_URL","unrelated"],
  ["P6_PRIVATE_PUBLISHER_DATABASE_URL","unrelated"],
  ["NODE_TLS_REJECT_UNAUTHORIZED","0"],
  ["UV022_BRANCH_PRE_CONFIRM","UV022_DUE_SIGNED_SOURCE_ONE_AUTO"]
 ])assert.equal(protectedBranchNativePreHostApproved({...armed,[key]:value},code),false,key);
});
test("I444/T441: independent existing review and authentic Ed25519 field-proof key are required; no long-term unlicensed raw fields",()=>{
 const existing=structuredClone(fixture);
 existing.dispositions=existing.dispositions.map(x=>x.disposition==="LONG_TERM_RIGHTS_REQUIRED"?
  {...x,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:x);
 existing.review.dispositionsSha256=researchDigest(existing.dispositions);
 existing.reviewSha256=researchDigest(existing.review);
 const {publicKey}=generateKeyPairSync("ed25519");
 const pem=publicKey.export({type:"spki",format:"pem"});
 const t={manifestSha256:existing.review.manifestSha256,rightsSha256:existing.review.rightsSha256};
 const e={P6_PHASE7_PRE_POLICY_BASE64:Buffer.from(JSON.stringify(existing)).toString("base64"),
  P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:existing.reviewSha256,
  P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(pem).toString("base64"),
  P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:hash(publicKey.export({type:"spki",format:"der"}))};
 const verified=parseReviewedNativePrePolicy(e,t);
 assert.equal(verified.policySha256,existing.reviewSha256);
 assert.equal(verified.reviewerPublicKeyPem,pem);
 for(const change of [
  {P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:"b".repeat(64)},
  {P6_PHASE7_PRE_POLICY_BASE64:"not-base64"},
  {P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:"b".repeat(64)},
  {P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from("fake").toString("base64")}
 ])assert.throws(()=>parseReviewedNativePrePolicy({...e,...change},t),/UV022_(?:BRANCH_PRE|PACKET_B)/);
 assert.throws(()=>parseReviewedNativePrePolicy(e,{...t,rightsSha256:"b".repeat(64)}),/UNCOMMISSIONED_PACKET_B_POLICY/);
 const forbidden=structuredClone(existing);
 // Preserve the canonical disposition's outputField=null. Turning an
 // adopted derived-bucket field into a rights-unknown field without also
 // changing the signed transform would be an INVALID POLICY, not a test
 // of legitimate rights-missingness.
 const deniedIndex=forbidden.dispositions.findIndex(x=>
  x.disposition==="PURPOSE_BOUND_REFERENCE_LANE"&&x.outputField===null);
 assert.ok(deniedIndex>=0);
 forbidden.dispositions[deniedIndex].disposition="LONG_TERM_RIGHTS_REQUIRED";
 forbidden.review.dispositionsSha256=researchDigest(forbidden.dispositions);
 forbidden.reviewSha256=researchDigest(forbidden.review);
 // Canonical Packet B lawfully encodes fields with unresolved long-term
 // rights as non-retained/missing. It must not be globally vetoed before
 // independent T6 can preserve its *other* reviewed derived buckets.
 const unresolved=parseReviewedNativePrePolicy({
  ...e,P6_PHASE7_PRE_POLICY_BASE64:Buffer.from(JSON.stringify(forbidden)).toString("base64"),
  P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:forbidden.reviewSha256},t);
 assert.equal(unresolved.policy.dispositions[deniedIndex].disposition,"LONG_TERM_RIGHTS_REQUIRED");
 assert.equal(unresolved.policy.reviewSha256,forbidden.reviewSha256);
 assert.equal(unresolved.policy.dispositions[deniedIndex].outputField,null);
 const deniedField=unresolved.policy.dispositions[deniedIndex].field;
 const rawSensitive="UNLICENSED_SOURCE_CONTENT_SHOULD_NEVER_APPEAR_IN_PACKET_B_9421";
 const sc=packetScope("T-6h");
 // The protected policy parser intentionally returns serializable policy
 // bytes. The canonical writer accepts only the separately branded,
 // independently verified policy from loadPacketBPolicy.
 const reviewed=loadPacketBPolicy(unresolved.policy,unresolved.policySha256);
 const derived=buildCanonicalPreFragment(reviewed,sc,[{
  featureName:deniedField,value:rawSensitive,source:"AERODATABOX_FIDS",
  sourceVersion:"original-source-content",informationAvailableAt:new Date(Date.parse(sc.issuedAtUtc)-1000)
 }]);
 assert.equal(derived.diagnostics[deniedField],"LONG_TERM_RIGHTS_REQUIRED");
 assert.ok(derived.fieldsRequiringRights>=1);
 assert.equal(derived.fullParityCandidate,false);
 assert.equal(derived.scientificLabelQualified,false);
 assert.equal(derived.bytes.toString("utf8").includes(rawSensitive),false,
  "rights-unresolved provider data may not be retained in Packet B");
 assert.equal(JSON.stringify(derived.packet).includes(rawSensitive),false);
 const unapproved=structuredClone(forbidden);
 unapproved.dispositions[deniedIndex].disposition="RAW_ALWAYS_ALLOWED";
 unapproved.review.dispositionsSha256=researchDigest(unapproved.dispositions);
 unapproved.reviewSha256=researchDigest(unapproved.review);
 assert.throws(()=>parseReviewedNativePrePolicy({
  ...e,P6_PHASE7_PRE_POLICY_BASE64:Buffer.from(JSON.stringify(unapproved)).toString("base64"),
  P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:unapproved.reviewSha256},t),/UV022_PACKET_B_/);
});
test("I444/T441: only verified PRE/idle status with zero paid calls exits normally",()=>{
 assert.equal(nativePreExitCode({status:"NO_DUE_WORK",providerCalls:0}),0);
 assert.equal(nativePreExitCode({status:"PRE_TICK_COMPLETE",providerCalls:0,verified:1}),0);
 for(const r of [
  {status:"PRE_TICK_COMPLETE",providerCalls:1},
  {status:"PRE_TICK_COMPLETE"},
  {status:"PRE_ROSTER_PARTIAL_RECONCILIATION_REQUIRED",providerCalls:0},
  {status:"PRE_CLAIM_UNKNOWN_NO_REPLAY",providerCalls:0},
  {status:"PRE_TICK_COMPLETE",providerCalls:0,rosterHeldDomains:2},
  {status:"NO_DUE_WORK",providerCalls:0,deadlineEvidenceHold:true},
  null
 ])assert.equal(nativePreExitCode(r),2);
});
test("I444/T441: branch worker cannot run from CLI without protected owner; no independent T24/paid-GET fallback",async()=>{
 const s=readFileSync("scripts/uv022-branch-pre-runtime.mjs","utf8");
 assert.match(s,/createProductionLaterPreLanes\(/);
 assert.match(s,/\["PRE"\]\)\.PRE/);
 assert.match(s,/allowedHorizons|T-6h\/T-90m|T-6h\/T-90m/i);
 assert.doesNotMatch(s,/gh workflow run|gh api -X POST|CREATE ROLE|DROP TABLE/);
 const r=spawnSync(process.execPath,["scripts/uv022-branch-pre-runtime.mjs","--once"],{
  encoding:"utf8",timeout:9000,env:{PATH:process.env.PATH,HOME:process.env.HOME}});
 assert.equal(r.status,2);
 assert.equal(r.stdout,"");
 assert.match(r.stderr,/UV022_BRANCH_PRE_REFUSED_NO_REPLAY/);
 await assert.rejects(runProtectedBranchNativePre(env()),/UV022_BRANCH_PRE_PROTECTED_PROCESS/);
});
test("I444/T441: same registered branch workflow has exactly one native PRE job with independent protected original signed calendar and no new scheduler",()=>{
 const s=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 if(!/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(s))return;
 const split=s.split("\n  protected-branch-current-later-pre:\n");
 assert.equal(split.length,2);
 const job=split[1];
 assert.match(job,/inputs\.confirm == 'UV022_RUN_SIGNED_T6_T90_PRE_NO_PROVIDER'/);
 assert.match(job,/environment: phase6-protected-runtime/);
 assert.match(job,/node scripts\/uv022-cycle-plan-audit\.mjs/);
 assert.doesNotMatch(job,/\.uv022-original-reviewed-day-plans|sparse-checkout: data-collection\/phase5\/planning/);
 assert.match(job,/node scripts\/uv022-branch-pre-runtime\.mjs --once/);
 assert.match(job,/P6_PHASE7_PRE_POLICY_BASE64: \$\{\{ secrets\.P6_PHASE7_PRE_POLICY_BASE64 \}\}/);
 assert.match(job,/P5_V39_PRE_DATABASE_URL: \$\{\{ secrets\.P5_V39_PRE_DATABASE_URL \}\}/);
 assert.match(job,/AERODATABOX_API_KEY: ''/);
 assert.match(job,/RAPIDAPI_KEY: ''/);
 assert.doesNotMatch(job,/secrets\.AERODATABOX_API_KEY|secrets\.RAPIDAPI_KEY|secrets\.P5_V39_T24_WITNESS_DATABASE_URL/);
 assert.doesNotMatch(s,/^\s*schedule:|^\s*cron:/m);
});

test("I444/T441: existing independent T6/T90 standalone signed waiver is optional and exact scoped",()=>{
 assert.equal(nativeStandaloneLaterProtocol({}),null);
 assert.equal(nativeStandaloneLaterProtocol({P5_CD_GH_STANDALONE_LATER_APPROVED:"0"}),null);
 assert.equal(nativeStandaloneLaterProtocol({P5_CD_GH_STANDALONE_LATER_APPROVED:"0",
  P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256:"an old unrelated pin"}),null,
  "disabled optional standalone waiver cannot veto independent paired/base T6");
 assert.equal(nativeStandaloneLaterProtocol({P5_CD_GH_STANDALONE_LATER_APPROVED:"",
  P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256:"obsolete"}),null);
 assert.equal(nativeStandaloneLaterProtocol({P5_CD_GH_STANDALONE_LATER_APPROVED:"",
  P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256:""}),null);
 const pin=hash("independently signed real standalone-later protocol fixture");
 assert.equal(nativeStandaloneLaterProtocol({
  P5_CD_GH_STANDALONE_LATER_APPROVED:"1",
  P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256:pin
 }),pin);
 for(const e of [
  {P5_CD_GH_STANDALONE_LATER_APPROVED:"1"},
  {P5_CD_GH_STANDALONE_LATER_APPROVED:"1",P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256:"b"},

  {P5_CD_GH_STANDALONE_LATER_APPROVED:"2",P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256:pin}
 ])assert.throws(()=>nativeStandaloneLaterProtocol(e),/UV022_BRANCH_PRE_STANDALONE/);
 const work=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 // Complete-main compatibility overlays the *historical main* workflow
 // by design. Assert new branch-only YAML bindings only on the actual
 // clean branch, without mistaking the intentionally unchanged main for a
 // broken implementation (or weakening any runtime gate).
 if(/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(work))
  assert.match(work,/P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256: \$\{\{ secrets\.P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256 \}\}/);
 const worker=readFileSync("scripts/uv022-branch-pre-runtime.mjs","utf8");
 assert.match(worker,/independentlyApprovedStandaloneProtocolSha256:standalone/);
});

test("I445/T442: authenticate the previously independent V0106 out-of-band PRE_PROOF archive from exact original public signers",()=>{
 const {publicKey:lane}=generateKeyPairSync("ed25519");
 const {publicKey:proof}=generateKeyPairSync("ed25519");
 const {publicKey:day}=generateKeyPairSync("ed25519");
 const {publicKey:query}=generateKeyPairSync("ed25519");
 const fingerprint=k=>hash(k.export({type:"spki",format:"der"}));
 const tr={dayReviewerFingerprintSha256:fingerprint(day),
  queryReviewerFingerprintSha256:fingerprint(query)};
 const field={reviewerFingerprintSha256:fingerprint(proof)};
 const later=hash("real separately reviewed later signed policy fixture");
 const post=hash("separate POST public reviewer fingerprint fixture");
 const cal={policyBytes:Buffer.from(JSON.stringify({nativeLaterReview:{
  laterReviewerFingerprintSha256:later}}))};
 const v={P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:
   Buffer.from(lane.export({type:"spki",format:"pem"})).toString("base64"),
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:fingerprint(lane),
  P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:post};
 const archive=reviewedNativePreProofArchive(v,tr,cal,field);
 const runtimeSource=readFileSync("scripts/uv022-branch-pre-runtime.mjs","utf8");
 assert.match(runtimeSource,/const optionalProofArchive=selectOptionalNativePreProofArchive\(/);
 assert.match(runtimeSource,/const fieldProofArchive=optionalProofArchive\.archive/);
 assert.match(runtimeSource,/trust,scope,calendar,fieldProofTrust,fieldProofArchive,sourceReadTrust/);
 assert.match(readFileSync("server/collection/signed-day.mjs","utf8"),
  /createProductionPreProofBatchReader\(\{\.\.\.fieldProofArchive,pool:readerPool/);
 assert.equal(archive.authorityFingerprintSha256,fingerprint(lane));
 assert.match(archive.authorityPublicKeyPem,/BEGIN PUBLIC KEY/);
 assert.deepEqual(archive.forbiddenSignerFingerprints,[
  tr.dayReviewerFingerprintSha256,tr.queryReviewerFingerprintSha256,later,post]);
 assert.equal(Object.hasOwn(archive,"privateKey"),false);
 assert.equal(reviewedNativePreProofArchive({},tr,cal,field),undefined);
 assert.throws(()=>reviewedNativePreProofArchive({...v,
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:""},tr,cal,field),/UV022_BRANCH_PRE_FIELD_ARCHIVE/);
});
test("I445/T442: unconfigured optional archive does not veto lawful inline-proof T6, but a forged reviewer or shared signer never qualifies archive",()=>{
 const {publicKey:lane}=generateKeyPairSync("ed25519");
 const pem=lane.export({type:"spki",format:"pem"});
 const pin=hash(lane.export({type:"spki",format:"der"}));
 const base={P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:Buffer.from(pem).toString("base64"),
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:pin,
  P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:hash("other post")};
 const tr={dayReviewerFingerprintSha256:hash("day"),queryReviewerFingerprintSha256:hash("query")};
 const field={reviewerFingerprintSha256:hash("proof")};
 const cal=fp=>({policyBytes:Buffer.from(JSON.stringify({nativeLaterReview:{
  laterReviewerFingerprintSha256:fp}}))});
 assert.equal(reviewedNativePreProofArchive(base,tr,cal(undefined),field),undefined);
 assert.equal(reviewedNativePreProofArchive({...base,
  P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:""},tr,cal(hash("later")),field),undefined);
 for(const bad of [
  {...base,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:"a".repeat(64)},
  {...base,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:"wrong"},
  {...base,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:""},
 ])assert.throws(()=>reviewedNativePreProofArchive(bad,tr,cal(hash("later")),field),/UV022_BRANCH_PRE_FIELD_ARCHIVE/);
 assert.throws(()=>reviewedNativePreProofArchive(base,
  {...tr,dayReviewerFingerprintSha256:pin},cal(hash("later")),field),/FIELD_ARCHIVE_SIGNER_SEPARATION/);
 assert.throws(()=>reviewedNativePreProofArchive(base,tr,cal(pin),field),/FIELD_ARCHIVE_SIGNER_SEPARATION/);
 const workflow=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 if(/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(workflow)){
  const j=workflow.split("\n  protected-branch-current-later-pre:\n")[1];
  assert.match(j,/P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64: \$\{\{ secrets\.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64 \}\}/);
  assert.match(j,/P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256: \$\{\{ secrets\.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256 \}\}/);
  assert.match(j,/P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256: \$\{\{ secrets\.P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256 \}\}/);
  assert.doesNotMatch(j,/P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64: \$\{\{ secrets\./);
  assert.doesNotMatch(j,/P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64: \$\{\{ secrets\./);
 }
});

test("S061/T444: disabled/invalid optional signed archive cannot veto a correctly reviewed inline T6; no forged archive",()=>{
 const {publicKey:lane}=generateKeyPairSync("ed25519");
 const fp=k=>hash(k.export({type:"spki",format:"der"}));
 const publicBase64=Buffer.from(lane.export({type:"spki",format:"pem"})).toString("base64");
 const nowReview={dayReviewerFingerprintSha256:hash("day"),
  queryReviewerFingerprintSha256:hash("query")};
 const field={reviewerFingerprintSha256:hash("independent proof")};
 const calendar={policyBytes:Buffer.from(JSON.stringify({
  nativeLaterReview:{laterReviewerFingerprintSha256:hash("later")}}))};
 const approved={P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:publicBase64,
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:fp(lane),
  P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:hash("post")};
 const valid=selectOptionalNativePreProofArchive(approved,nowReview,calendar,field);
 assert.equal(valid.archiveConfigurationHeld,false);
 assert.ok(valid.archive);
 const missing=selectOptionalNativePreProofArchive({},nowReview,calendar,field);
 assert.deepEqual(missing,{archive:undefined,archiveConfigurationHeld:false});
 const invalid=selectOptionalNativePreProofArchive({
  ...approved,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:"f".repeat(64)
 },nowReview,calendar,field);
 assert.deepEqual(invalid,{archive:undefined,archiveConfigurationHeld:true});
 const malformed=selectOptionalNativePreProofArchive({
  ...approved,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:"not-base64"
 },nowReview,calendar,field);
 assert.deepEqual(malformed,{archive:undefined,archiveConfigurationHeld:true});
 for(const result of [
  {status:"PRE_TICK_COMPLETE",providerCalls:0,optionalPreProofArchiveConfigurationHeld:true},
  {status:"NO_DUE_WORK",providerCalls:0,optionalPreProofArchiveConfigurationHeld:true}
 ])assert.equal(nativePreExitCode(result),0,
  "optional unrelated archive unavailability cannot veto separately authenticated inline proof");
 assert.equal(nativePreExitCode({status:"PRE_PROOF_SELECTION_HELD",
  providerCalls:0,optionalPreProofArchiveConfigurationHeld:true}),2,
  "no archive/inline signed proof still cannot silently become a verified PRE");
 const worker=readFileSync("scripts/uv022-branch-pre-runtime.mjs","utf8");
 assert.match(worker,/const optionalProofArchive=selectOptionalNativePreProofArchive\(/);
 assert.match(worker,/optionalPreProofArchiveConfigurationHeld:optionalProofArchive.archiveConfigurationHeld/);
 assert.doesNotMatch(worker,/P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:/);
});

test("G14 optional T24 native witness reuses exact current policy and separately reviewed WITNESS role",async()=>{
 const {selectOptionalNativeT24Witness}=await import("../scripts/uv022-branch-pre-runtime.mjs");
 const {selectBranchConditionalPreScope}=await import("../scripts/uv022-prepare-runtime.mjs");
 const k=generateKeyPairSync("ed25519").publicKey,fp=hash(k.export({type:"spki",format:"der"}));
 const trust={reviewedCodeSha:code,manifestSha256:hash("m"),rightsSha256:hash("r"),calendarSha256:hash("c"),releaseSha256:hash("release"),dayReviewerFingerprintSha256:hash("day"),queryReviewerFingerprintSha256:hash("query")};
 const conditional={schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:trust.rightsSha256,protocolSha256:hash("protocol"),externalContentUseReviewSha256:hash("review")};
 const policy={approvedCodeSha:code,...Object.fromEntries(["manifestSha256","rightsSha256","calendarSha256","releaseSha256"].map(k=>[k,trust[k]])),conditionalPreFeatureReview:conditional,nativeLaterReview:{nativeT24ReviewApproved:true,independentT24WitnessProtocolReviewed:true,reviewedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",laterReviewerFingerprintSha256:fp,laterReviewerPublicKeyPem:k.export({type:"spki",format:"pem"}).toString()}};
 const policyBytes=Buffer.from(JSON.stringify(policy)),calendar={policyBytes,policySha256:hash(policyBytes)};
 const e={...env(),P6_NONPAID_DAILY_POLICY_SHA256:calendar.policySha256,P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:conditional.protocolSha256,P6_PRIVATE_T24_EXECUTION_ENABLED:"1",P6_T24_CUSTODY_ENABLED:"1",P6_T24_CUSTODY_APPROVED:"1",P5_CD_GH_T24_PREPARE_APPROVED:"1",P5_CD_GH_T24_WITNESS_APPROVED:"1",P5_V39_T24_WITNESS_DATABASE_URL:"fixture-only"};
 const table=(relation,insert)=>({relation,select:true,insert,update:false,delete:false,truncate:false});
 const role={actor:"WITNESS",expectedLogin:"phase5_p30_witness_login_20261107",databaseUrlEnv:"P5_V39_T24_WITNESS_DATABASE_URL",tables:[table("clean.flight_snapshots",false),table("clean.phase5_t24_postcommit_witness_v39",true)]};
 const plan={roles:{WITNESS:role}};
 assert.equal(protectedBranchNativePreHostApproved(e,code),true);
 assert.equal(selectOptionalNativeT24Witness(e,calendar,trust,plan).status,"T24_EXECUTION_REVIEW_CONFIGURED");
 assert.equal(selectOptionalNativeT24Witness(e,calendar,trust,{roles:{}}).status,"T24_EXECUTION_CONFIGURATION_HELD");
 for(const key of ["P6_T24_CUSTODY_APPROVED","P5_CD_GH_T24_PREPARE_APPROVED","P5_CD_GH_T24_WITNESS_APPROVED"]){assert.equal(protectedBranchNativePreHostApproved({...e,[key]:"0"},code),false);assert.equal(selectOptionalNativeT24Witness({...e,[key]:"0"},calendar,trust,plan).status,"T24_EXECUTION_CONFIGURATION_HELD")}
 assert.equal(selectOptionalNativeT24Witness({...e,P6_PRIVATE_T24_EXECUTION_ENABLED:"0"},calendar,trust,plan).status,"T24_EXECUTION_DISABLED");
 assert.equal(selectOptionalNativeT24Witness(e,calendar,trust,{roles:{WITNESS:{...role,expectedLogin:"wrong"}}}).status,"T24_EXECUTION_CONFIGURATION_HELD");
 assert.equal(selectOptionalNativeT24Witness(e,calendar,trust,{roles:{WITNESS:{...role,tables:[table("clean.flight_snapshots",true),role.tables[1]]}}}).status,"T24_EXECUTION_CONFIGURATION_HELD");
 assert.deepEqual(selectBranchConditionalPreScope(e,calendar,trust),{protocolSha256:conditional.protocolSha256,externalContentUseReviewSha256:conditional.externalContentUseReviewSha256});
 assert.equal(selectBranchConditionalPreScope({...e,P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:hash("wrong")},calendar,trust),undefined);
});
