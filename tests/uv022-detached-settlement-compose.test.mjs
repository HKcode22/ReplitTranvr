import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync} from "node:crypto";
import {existsSync,mkdtempSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {composeSettlementValues,associationReviewSha256,ASSOCIATION_REVIEW_APPROVAL} from "../scripts/uv022-detached-settlement-compose.mjs";
import {runOnce,stageEnvironment,SIGNING_KEY,PUBLIC_KEY} from "../scripts/uv022-pre-attest-once.mjs";

const key=()=>generateKeyPairSync("ed25519");
const b64=x=>Buffer.from(x).toString("base64");

test("nothing is composed without the owner's approval of the review file",()=>{
 assert.match(associationReviewSha256(),/^[a-f0-9]{64}$/);
 assert.throws(()=>composeSettlementValues({env:{},code:"a".repeat(40)}),/REVIEW_NOT_APPROVED_BY_OWNER/);
 assert.throws(()=>composeSettlementValues({env:{[ASSOCIATION_REVIEW_APPROVAL]:"0".repeat(64)},code:"a".repeat(40)}),/REVIEW_NOT_APPROVED_BY_OWNER/);
});

test("an owner-made scope is left alone",()=>{
 assert.equal(composeSettlementValues({env:{UV022_POST_SETTLEMENT_SCOPE_BASE64:"x"}}),null);
});

test("each half runs without the other's secrets and both see the same public key",()=>{
 const env={[SIGNING_KEY]:b64(key().privateKey.export({type:"pkcs8",format:"pem"})),
  P6_PRIVATE_PUBLISHER_DATABASE_URL:"p",V39_P5_SOURCE_DATABASE_URL:"s",P6_PHASE7_POST_SCOPED_DATABASE_URL:"c"};
 const issue=stageEnvironment(env,"--issue"),publish=stageEnvironment(env,"--publish");
 assert.equal(issue.P6_PRIVATE_PUBLISHER_DATABASE_URL,undefined);
 for(const name of [SIGNING_KEY,"V39_P5_SOURCE_DATABASE_URL","P6_PHASE7_POST_SCOPED_DATABASE_URL"])assert.equal(publish[name],undefined);
 assert.equal(publish[PUBLIC_KEY],issue[PUBLIC_KEY]);
 assert.ok(!Buffer.from(publish[PUBLIC_KEY],"base64").toString().includes("PRIVATE"));
});

test("a failed signing half stops the pass, and the handoff file never stays",()=>{
 const dir=mkdtempSync(join(tmpdir(),"attest-"));
 const env={RUNNER_TEMP:dir,GITHUB_RUN_ID:"123456"},file=join(dir,"uv022-pre-attestation-123456.json");
 const modes=[];
 assert.equal(runOnce(env,mode=>{modes.push(mode);writeFileSync(file,"x");return 2}),2);
 assert.deepEqual(modes,["--issue"]);
 assert.equal(existsSync(file),false);
 assert.equal(runOnce(env,mode=>{modes.push(mode);writeFileSync(file,"x");return 0}),0);
 assert.deepEqual(modes,["--issue","--issue","--publish"]);
 assert.equal(existsSync(file),false);
});

// The whole set-up the attestation job runs before it touches a database.
test("composed settings are accepted by the policy checks and the signer rules",async t=>{
 if(import.meta.url.includes("/.uv022-main/"))return t.skip("complete-main overlay: fixtures differ");
 const {preAttestContext,preAttestIssueInput}=await import("../scripts/uv022-pre-attest-execution.mjs");
 const {contract,profile,setup,h}=await import("./packet-fixture.mjs");
 const {researchDigest}=await import("../server/collection/packet.mjs");
 const keys=Object.fromEntries(["day","query","later","lane","proof","post","attest","route"].map(k=>[k,key()]));
 const pem=k=>keys[k].publicKey.export({type:"spki",format:"pem"}).toString();
 const fp=k=>h(keys[k].publicKey.export({type:"spki",format:"der"}));
 const secret=k=>b64(keys[k].privateKey.export({type:"pkcs8",format:"pem"}));
 const code="a".repeat(40),now=Date.now(),iso=x=>new Date(x).toISOString();
 const rules=setup(contract,profile),reviewSha=researchDigest(rules.review);
 const manifest=rules.review.manifestSha256,rights=rules.review.rightsSha256;
 const release=h("release"),calendarSha=h("calendar"),conditional=h("protocol"),standalone=h("standalone"),content=h("content");
 const stable={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:"phase6_private_reader_login_compose",reviewedCodeSha:code,
  manifestSha256:manifest,calendarSha256:calendarSha,releaseSha256:release,rightsSha256:rights,
  dayReviewerFingerprintSha256:fp("day"),dayReviewerPublicKeyPem:pem("day"),queryReviewerFingerprintSha256:fp("query"),queryReviewerPublicKeyPem:pem("query")};
 const dayPlans=Array.from({length:31},(_,i)=>Buffer.from(JSON.stringify({schema:"v39.phase6.reviewed-future-day-source-plan.v1",runDayIndex:i+1,
  templates:Array.from({length:12},()=>({runDayIndex:i+1,horizon:"T-6h",scheduledRequestUtc:iso(now+i*86400000),earliestPlannedCutoffUtc:iso(now+i*86400000+3600000),
   serviceWindowStartUtc:iso(now+i*86400000+21600000),serviceWindowEndUtc:iso(now+i*86400000+25200000)}))})));
 const daily=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:code,
  manifestSha256:manifest,calendarSha256:calendarSha,releaseSha256:release,rightsSha256:rights,validFromUtc:iso(now-86400000),validUntilUtc:iso(now+40*86400000),
  dayPlanSha256s:dayPlans.map((b,i)=>({runDayIndex:i+1,sha256:h(b)})),
  nativeLaterReview:{approved:true,privatePublicationApproved:true,laterReviewerFingerprintSha256:fp("later"),laterReviewerPublicKeyPem:pem("later"),standaloneNoT24ProtocolSha256:standalone,
   frameSha256:h("frame"),configSha256:h("config"),runAndRetentionEvidenceSha256:h("run"),selectedTConfig:{version:"v1",artifactHash:h("time"),semanticsEvidenceSha256:h("time"),verifiedProviderNativeSchedule:true,milestone:"departure.scheduledTime.utc"},
   maximumPopulationStalenessSeconds:10800,maximumPrivateRetentionHours:168,proofReviewLeadSecondsByHorizon:{"T-24h":900,"T-6h":300,"T-90m":300},validFromUtc:iso(now-86400000),validUntilUtc:iso(now+40*86400000)},
  conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:rights,protocolSha256:conditional,externalContentUseReviewSha256:content}}));
 const e={GITHUB_SHA:code,V39_P5_POST_APPROVED_CODE_SHA:code,P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",
  P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:b64(JSON.stringify(stable)),V39_P5_MANIFEST_SHA256:manifest,V39_P5_RELEASE_SHA256:release,V39_P5_RIGHTS_SHA256:rights,V39_P5_PROVIDER_CONTRACT_SHA256:h("provider"),
  P6_PHASE7_PRE_POLICY_BASE64:b64(JSON.stringify({...rules,reviewSha256:reviewSha})),P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:reviewSha,
  P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64:b64(pem("proof")),P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:fp("proof"),
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:b64(pem("lane")),P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:fp("lane"),
  P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64:b64(pem("post")),P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:fp("post"),
  P6_NONPAID_DAILY_POLICY_BASE64:b64(daily),P6_NONPAID_DAILY_POLICY_SHA256:h(daily),
  P5_CD_GH_STANDALONE_LATER_APPROVED:"1",P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256:standalone,P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:conditional,
  [ASSOCIATION_REVIEW_APPROVAL]:associationReviewSha256(),
  P6_PRIVATE_POST_REVIEWER_TRUST_BASE64:b64(JSON.stringify({postReviewerFingerprintSha256:fp("route")})),
  P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64:secret("attest"),[PUBLIC_KEY]:b64(pem("attest"))};
 const ctx=preAttestContext(e,code,{publisherLogin:"phase6_private_publisher_login_compose"});
 assert.equal(ctx.authority.scope.packetBReviewSha256,reviewSha);
 assert.ok(ctx.review.forbiddenSignerFingerprints.includes(fp("route")),"the route reviewer could sign a match");
 const input=preAttestIssueInput(e,ctx,{calendar:{policyBytes:daily,policySha256:h(daily),dayPlans},
  sourceLimits:{manifestSha256:manifest,rightsSha256:rights,rightsNotAfterUtc:iso(now+86400000)}});
 assert.equal(input.scope.conditionalPreScope.protocolSha256,conditional);
});
