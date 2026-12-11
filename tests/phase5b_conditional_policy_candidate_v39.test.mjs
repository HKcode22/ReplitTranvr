import test from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {readFileSync} from "node:fs";
import {prepareP6ConditionalPolicyCandidate as prepare} from "../scripts/v39_phase5b_conditional_policy_candidate_v39.mjs";
const sha=b=>createHash("sha256").update(b).digest("hex"),buf=x=>Buffer.from(JSON.stringify(x)),h=x=>sha(x);
const key=generateKeyPairSync("ed25519").publicKey,fp=sha(key.export({type:"spki",format:"der"}));
const laterKey=generateKeyPairSync("ed25519"),laterFingerprint=sha(laterKey.publicKey.export({type:"spki",format:"der"}));
const start="2026-11-25T00:00:00.000Z",end="2026-12-30T00:00:00.000Z",now="2026-11-27T00:47:29.055Z",effective="2026-11-28T00:00:00.000Z";
const trust={independentStudyTrustPinsApproved:true,reviewedCodeSha:"a".repeat(40),manifestSha256:h("manifest"),calendarSha256:h("calendar"),rightsSha256:h("rights"),releaseSha256:h("release"),dayReviewerFingerprintSha256:h("day"),queryReviewerFingerprintSha256:h("query"),expectedReaderSessionLogin:"fixture"};
const shared={approvedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,
 configSha256:h("config"),frameSha256:h("frame"),providerContractSha256:h("contract"),reviewedCategoryBudgetSha256:h("budget"),expectedPrepareRole:"fixture",
 budgetReleaseMode:"COST_UPPER_BOUND",reviewed31DaySourceRequestGridSha256:null,reviewedCostEnvelopeSha256:h("cost"),validFromUtc:start,validUntilUtc:end};
const day={schema:"v39.phase6.delegated-later-day-append-review-policy.v1",delegatedAutomatedLaterDayAppendApproved:true,approvedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,laterReviewerFingerprintSha256:laterFingerprint,dayReviewerFingerprintSha256:trust.dayReviewerFingerprintSha256,queryReviewerFingerprintSha256:trust.queryReviewerFingerprintSha256,maximumIndexRevision:64,validFromUtc:start,validUntilUtc:end};
const reviewedPlanBytes=Array.from({length:31},(_,i)=>readFileSync(new URL("../data-collection/phase5/planning/phase6-source-day-"+String(i+1).padStart(2,"0")+".json",import.meta.url)));
const dayPlanSha256s=reviewedPlanBytes.map((bytes,i)=>({runDayIndex:i+1,sha256:sha(bytes)}));
const p={...shared,dayPlanSha256s,schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,nativePreFeatureReview:{approved:true,rightsSha256:trust.rightsSha256,externalContentUseReviewSha256:h("native-external")},nativeLaterReview:{approved:true,nativeT24ReviewApproved:true,independentT24WitnessProtocolReviewed:true,reviewedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",laterReviewerFingerprintSha256:laterFingerprint,validFromUtc:start,validUntilUtc:end,frameSha256:shared.frameSha256,configSha256:shared.configSha256,maximumPrivateRetentionHours:24,selectedTConfig:{semanticsEvidenceSha256:h("semantics"),verifiedProviderNativeSchedule:true,milestone:"departure.scheduledTime.utc",version:"v1",artifactHash:h("artifact")},dayAppendPolicy:day}};
const q={...shared,schema:"v39.phase6.delegated-source-review-policy.v1",delegatedAutomatedSourceSigningApproved:true,queryReviewerFingerprintSha256:trust.queryReviewerFingerprintSha256,registryReviewerFingerprintSha256:trust.dayReviewerFingerprintSha256};
const dailyBytes=buf(p),signingBytes=buf(q),transportBytes=buf({schema:"v39.phase6.approved-nonpaid-source-transport-trust.v1",independentTransportAndSigningScopeApproved:true,reviewedMainSha:trust.reviewedCodeSha,dailyPolicySha256:sha(dailyBytes),signingPolicySha256:sha(signingBytes),expectedReaderSessionLogin:trust.expectedReaderSessionLogin,minimumPreparationLeadMinutes:20,maximumPreparationLookaheadMinutes:720});
const baseDigests={daily:sha(dailyBytes),signing:sha(signingBytes),transport:sha(transportBytes)};
const review={schema:"v39.phase5b.prospective-conditional-commissioning-review.v1",ownerDelegatedTechnicalScopeReviewed:true,protocolSha256:h("protocol"),externalContentUseReviewSha256:h("external"),manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,baseDigests,firstEligibleRunDayIndex:5,effectiveUtc:effective,validUntilUtc:end,standaloneNoT24ProtocolSha256:null};
const prospective={runDayIndex:5,firstRequestUtc:"2026-11-29T15:45:00.000Z",preparationOpensUtc:"2026-11-29T03:45:00.000Z",genesisAbsent:true,preparedQueryCount:0};
const proofKey=generateKeyPairSync("ed25519").publicKey;
const publicPins={laneFingerprintSha256:fp,proofFingerprintSha256:sha(proofKey.export({type:"spki",format:"der"})),
 lanePublicKeyBase64:Buffer.from(key.export({type:"spki",format:"pem"})).toString("base64"),
 proofPublicKeyBase64:Buffer.from(proofKey.export({type:"spki",format:"pem"})).toString("base64")};
const inputs={dailyBytes,signingBytes,transportBytes,baseDigests,trust,reviewBytes:buf(review),reviewSha256:sha(buf(review)),publicPins,prospective,observedUtc:now,reviewedPlanBytes};
test("T088 candidate preserves native and budget bytes, exact review and distinct actual public admissions; no install",()=>{
 const x=prepare(inputs),d=JSON.parse(x.privatePolicyBytes.daily),s=JSON.parse(x.privatePolicyBytes.signing),t=JSON.parse(x.privatePolicyBytes.transport);
 assert.deepEqual(d.nativeLaterReview.dayAppendPolicy,day);
 assert.deepEqual(d.nativeLaterReview.conditionalLaterDayAppendPolicy.conditionalLaterPreScope,d.nativeLaterReview.conditionalT24Scope);
 assert.equal(d.conditionalLaterPermitReview.standaloneNoT24ProtocolSha256,null);
 assert.equal(s.conditionalServicePolicy.firstEligibleRunDayIndex,5);assert.equal(s.reviewedCostEnvelopeSha256,q.reviewedCostEnvelopeSha256);
 assert.equal(t.dailyPolicySha256,sha(x.privatePolicyBytes.daily));assert.equal(t.signingPolicySha256,sha(x.privatePolicyBytes.signing));
 assert.equal(x.githubWrites,0);assert.equal(x.paidGo,false);assert.equal(x.protectedActualReadbackVerified,false);
 assert.doesNotMatch(JSON.stringify(x),/privatePolicyBytes|lanePublicKeyBase64/);
});
test("T088 refuses missing separate review, published day, retrospective clock, drifted bytes and reused signer",()=>{
 for(const delta of [{prospective:{...prospective,preparedQueryCount:1}},{prospective:{...prospective,genesisAbsent:false}},{observedUtc:prospective.preparationOpensUtc},{dailyBytes:Buffer.concat([dailyBytes,Buffer.from(" ")])},{publicPins:{...publicPins,proofFingerprintSha256:fp}}])
  assert.throws(()=>prepare({...inputs,...delta}),/HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_/);
 for(const delta of [{ownerDelegatedTechnicalScopeReviewed:false},{standaloneNoT24ProtocolSha256:"unreviewed"},{standaloneNoT24ProtocolSha256:review.protocolSha256},{effectiveUtc:start},{firstEligibleRunDayIndex:4},{rightsSha256:h("wrong")}]){const b=buf({...review,...delta});assert.throws(()=>prepare({...inputs,reviewBytes:b,reviewSha256:sha(b)}),/EXACT_PROSPECTIVE_REVIEW/)}
});

test("S012 explicitly reviewed prospective standalone policy reuses existing later-only admission without changing native or T24 policy",()=>{
 const standalone=h("separate prospective standalone later protocol"),decision={...review,standaloneNoT24ProtocolSha256:standalone};
 const bytes=buf(decision),candidate=prepare({...inputs,reviewBytes:bytes,reviewSha256:sha(bytes)}),
  ordinary=prepare(inputs),d=JSON.parse(candidate.privatePolicyBytes.daily),old=JSON.parse(ordinary.privatePolicyBytes.daily);
 assert.equal(candidate.standaloneNoT24Approved,true);
 assert.equal(candidate.paidGo,false);assert.equal(candidate.githubWrites,0);
 assert.equal(d.conditionalLaterPermitReview.standaloneNoT24ProtocolSha256,standalone);
 assert.deepEqual(d.conditionalT24PermitReview,old.conditionalT24PermitReview);
 assert.deepEqual(d.nativeLaterReview.conditionalT24Scope,old.nativeLaterReview.conditionalT24Scope);
 assert.deepEqual(d.nativeLaterReview.dayAppendPolicy,day);
 assert.equal(d.nativeLaterReview.conditionalLaterDayAppendPolicy.conditionalLaterPreScope.independentlyApprovedStandaloneProtocolSha256,standalone);
 assert.deepEqual(candidate.privatePolicyBytes.signing,ordinary.privatePolicyBytes.signing);
 const base=p6ConditionalCommitment("base",baseDigests),{baseDigests:unused,...rest}=decision;
 const committed=buf({...rest,schema:"v39.phase5b.prospective-conditional-commissioning-commitment-review.v1",basePolicyCommitmentSha256:base});
 const custody={status:"P6_ACTUAL_PROTECTED_CONDITIONAL_POLICY_CUSTODY_READONLY",prospective,observedDbClockUtc:now,basePolicyCommitmentSha256:base,
  exactThreePolicyDigestsValidated:true,exact31PlanPinsValidated:true,canonicalNativePredecessorBytes:true,nativePolicyPresent:true,baseIntervalCoversRemainingStudy:true,publicActorsVerified:true,
  conditionalPolicyFieldState:"ABSENT",signingOrPublishingCapabilityPresent:false,actualConditionalPolicyInstalledVerified:false,actualConditionalPreCommitVerified:false,
  providerCalls:0,databaseWrites:0,githubWrites:0,signaturesIssued:0,phase6PaidGo:false};
 const args={...inputs,custody,reviewBytes:committed,reviewSha256:sha(committed)};
 const recipe=previewP6ConditionalDerivationRecipe(args);
 const derive={reviewBytes:committed,recipe:recipe.recipe,expectedRecipeSha256:recipe.recipeSha256,kind:"daily",baseBytes:dailyBytes,expectedBaseSha256:baseDigests.daily,laneFingerprintSha256:fp};
 assert.deepEqual(deriveP6ConditionalPolicyFromReviewedRecipe(derive),candidate.privatePolicyBytes.daily);
 assert.throws(()=>deriveP6ConditionalPolicyFromReviewedRecipe({...derive,reviewBytes:buf({...rest,standaloneNoT24ProtocolSha256:h("wrong"),schema:"v39.phase5b.prospective-conditional-commissioning-commitment-review.v1",basePolicyCommitmentSha256:base})}),/BASE_BYTES/);
 assert.equal(preview(args).standaloneNoT24Approved,true);
});
test("T089 exact checked-in 31-plan bytes bind preparation clock and cover all prospective conditional days",()=>{
 const result=prepare(inputs);
 const last=Math.max(...reviewedPlanBytes.slice(4).flatMap(b=>JSON.parse(b).templates.map(t=>Date.parse(t.serviceWindowEndUtc))));
 assert.equal(result.reviewedConditionalThroughUtc,new Date(last).toISOString());
 const drift=[...reviewedPlanBytes];drift[4]=Buffer.concat([drift[4],Buffer.from(" ")]);
 assert.throws(()=>prepare({...inputs,reviewedPlanBytes:drift}),/HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_BASE_BYTES/);
 assert.throws(()=>prepare({...inputs,reviewedPlanBytes:reviewedPlanBytes.slice(0,30)}),/REVIEWED_PLAN_PINS/);
 assert.throws(()=>prepare({...inputs,prospective:{...prospective,firstRequestUtc:"2026-11-29T15:46:00.000Z",preparationOpensUtc:"2026-11-29T03:46:00.000Z"}}),/REVIEWED_PLAN_CLOCK/);
 const b=buf({...review,validUntilUtc:"2026-11-30T23:00:00.000Z"});
 assert.throws(()=>prepare({...inputs,reviewBytes:b,reviewSha256:sha(b)}),/REVIEWED_PLAN_INTERVAL/);
});

import {deriveP6NativeT24PolicyTransition,matchesP6T24RegistryPolicyDigest,verifyP6T24PrivateRegistry,p6T24RegistryReviewPreimage} from "../server/lib/disruption/phase6PrivateT24RegistryTransport_v39.mjs";
import {requireP6ConditionalPreflightClock,admitP6ConditionalT24Reviewer,admitP6ConditionalLaterReviewer} from "../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs";
test("T095 exact additive successor retains only earlier native registry digest",()=>{
 const x=prepare(inputs),d=JSON.parse(x.privatePolicyBytes.daily),transition=deriveP6NativeT24PolicyTransition(d);
 assert.equal(transition.previousDailyPolicySha256,baseDigests.daily);
 const trust={expectedT24PolicySha256:x.dailySha256,nativeT24PolicyTransition:transition};
 const old={policySha256:baseDigests.daily,runDayIndex:4};
 assert.equal(matchesP6T24RegistryPolicyDigest(trust,old,false),true);
 assert.equal(matchesP6T24RegistryPolicyDigest(trust,old,true),false);
 assert.equal(matchesP6T24RegistryPolicyDigest(trust,{...old,runDayIndex:5},false),false);
 assert.equal(matchesP6T24RegistryPolicyDigest(trust,{...old,policySha256:h("wrong")},false),false);
 assert.equal(matchesP6T24RegistryPolicyDigest(trust,{...old,policySha256:x.dailySha256,runDayIndex:5},true),true);
 assert.equal(matchesP6T24RegistryPolicyDigest({expectedT24PolicySha256:x.dailySha256},old,false),false);
 assert.throws(()=>deriveP6NativeT24PolicyTransition({...d,frameSha256:h("changed")}),/PREDECESSOR_BYTES_DRIFT/);
 assert.equal(deriveP6NativeT24PolicyTransition(p),undefined);
});
test("T096 earlier native day does not inherit future conditional clock",()=>{
 const d=JSON.parse(prepare(inputs).privatePolicyBytes.daily);
 // Exercise the actual Ed25519 reviewer admissions from the derived policy,
 // not raw JSON lookalikes. Retain the earlier-native compatibility test.
 const env={P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:publicPins.laneFingerprintSha256,
  P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:publicPins.proofFingerprintSha256,
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:publicPins.lanePublicKeyBase64,
  P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:"1"};
 const t=admitP6ConditionalT24Reviewer(env,d,trust),l=admitP6ConditionalLaterReviewer(env,d,trust);
 const scope={nativeT24PolicyTransition:deriveP6NativeT24PolicyTransition(d),c:{selector:{runDayIndex:4},policy:d},
  conditionalT24Reviewer:t,conditionalLaterReviewer:l,conditionalAppendApproval:{policyBytes:buf(l.day)}};
 assert.doesNotThrow(()=>requireP6ConditionalPreflightClock(scope,now,false));
 const marked={...scope,c:{...scope.c,selector:{runDayIndex:5}}};
 assert.doesNotThrow(()=>requireP6ConditionalPreflightClock(marked,now,true));
 assert.throws(()=>requireP6ConditionalPreflightClock({...marked,conditionalLaterReviewer:null},effective,true),/CONDITIONAL_PRESERVATION_CHAIN_NOT_READY/);
 assert.throws(()=>requireP6ConditionalPreflightClock({...marked,conditionalAppendApproval:null},effective,true),/CONDITIONAL_PRESERVATION_CHAIN_NOT_READY/);
 assert.throws(()=>requireP6ConditionalPreflightClock(marked,now,false),/CONDITIONAL_T24_REVIEWER_CLOCK/);
 assert.doesNotThrow(()=>requireP6ConditionalPreflightClock(marked,effective,false));
 assert.throws(()=>requireP6ConditionalPreflightClock(marked,end,false),/CONDITIONAL_T24_REVIEWER_CLOCK/);
 assert.throws(()=>requireP6ConditionalPreflightClock({...scope,nativeT24PolicyTransition:undefined},now,false),/CONDITIONAL_T24_REVIEWER_CLOCK/);
});

import {deriveP6T24QueueTrust} from "../server/lib/disruption/phase6PrivateT24QueueRouting_v39.mjs";
test("T095 actual registry verifier retains an intact Ed25519 native predecessor wire and rejects tampering",()=>{
 const candidate=prepare(inputs),pem=laterKey.publicKey.export({type:"spki",format:"pem"}).toString();
 const oldTrust=deriveP6T24QueueTrust({trust,policyBytes:dailyBytes,expectedPolicySha256:baseDigests.daily,reviewerPublicKeyPem:pem});
 const newTrust=deriveP6T24QueueTrust({trust,policyBytes:candidate.privatePolicyBytes.daily,expectedPolicySha256:candidate.dailySha256,reviewerPublicKeyPem:pem});
 const query=h("query-id"),sourcePath="data-collection/phase5/frozen/source_fixture_01.json",sourceEvidence=h("source-review");
 const source=buf({schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",manifestSha256:trust.manifestSha256,runDayIndex:4,entries:[{expectedQueryDigestSha256:query}]});
 const parsed={runDayIndex:4,manifestSha256:trust.manifestSha256,reviewedCodeSha:trust.reviewedCodeSha,reviewedRightsSha256:trust.rightsSha256,reviewedReleaseSha256:trust.releaseSha256,calendarSha256:trust.calendarSha256,entries:[{lane:"SOURCE",filePath:sourcePath,fileSha256:sha(source),reviewEvidenceSha256:sourceEvidence}]};
 const indexBytes=buf(parsed),index={redactedSummary:{status:"SIGNED_DAY_EPOCH_FULL_REGISTRY_READONLY_NO_DISPATCH",externalEd25519ReviewerVerified:true,restrictedPrivatePg16ReaderVerified:true,providerCalls:0,databaseWrites:0,phase6PaidGo:false,runDayIndex:4,indexSha256:sha(indexBytes)}};
 Object.defineProperties(index,{privateCurrentIndexBytes:{value:indexBytes},privateParsedIndex:{value:parsed},getFrozen:{value:path=>{assert.equal(path,sourcePath);return source;}}});
 const registry={schema:"v39.phase6.native-t24-private-registry.v1",runDayIndex:4,shardIndex:1,reviewedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,sourceRegistryPath:sourcePath,sourceRegistrySha256:sha(source),sourceReviewEvidenceSha256:sourceEvidence,entries:[{filePath:"data-collection/phase5/frozen/t24p_fixture_01.json",packetSha256:h("packet"),flightInstanceId:"leg:native:fixture",queryDigestSha256:query,selectedTNativeUtc:"2026-11-28T12:00:00.000Z",cutoffUtc:"2026-11-27T12:00:00.000Z"}]};
 const registryBytes=buf(registry),reviewWire={schema:"v39.phase6.native-t24-registry-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_T24_NATIVE_PRE_REGISTRY_ONLY",logicalPath:"data-collection/phase5/frozen/t24r_fixture_01.json",runDayIndex:4,shardIndex:1,registrySha256:sha(registryBytes),reviewedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,policySha256:baseDigests.daily,reviewedAtUtc:"2026-11-27T10:00:00.000Z",validUntilUtc:"2026-11-27T13:00:00.000Z",retentionNotAfterUtc:"2026-11-27T14:00:00.000Z",reviewerFingerprintSha256:laterFingerprint};
 const wire={review:reviewWire,signatureBase64:sign(null,p6T24RegistryReviewPreimage(reviewWire),laterKey.privateKey).toString("base64")};
 const args={index,registryBytes,wire,observedDbClockUtc:"2026-11-27T11:00:00.000Z"};
 assert.deepEqual(verifyP6T24PrivateRegistry({...args,trust:oldTrust}).reg,registry);
 assert.deepEqual(verifyP6T24PrivateRegistry({...args,trust:newTrust}).reg,registry);
 assert.throws(()=>verifyP6T24PrivateRegistry({...args,trust:{...newTrust,nativeT24PolicyTransition:undefined}}),/REGISTRY_WIRE_OR_STUDY_SCOPE_DRIFT/);
 assert.throws(()=>verifyP6T24PrivateRegistry({...args,trust:newTrust,wire:{...wire,review:{...reviewWire,policySha256:candidate.dailySha256}}}),/REGISTRY_SIGNATURE_INVALID/);
 assert.throws(()=>verifyP6T24PrivateRegistry({...args,trust:newTrust,observedDbClockUtc:reviewWire.validUntilUtc}),/REGISTRY_SIGNATURE_EXPIRED_OR_FUTURE/);
});

test("T107 candidate validates actual proof public key, not an arbitrary distinct digest",()=>{
 assert.equal(prepare(inputs).paidGo,false);
 const wrong=generateKeyPairSync("ed25519").publicKey;
 for(const delta of [{proofPublicKeyBase64:undefined},{proofPublicKeyBase64:"not-base64"},{proofFingerprintSha256:h("unbound-proof")},
  {proofPublicKeyBase64:Buffer.from(wrong.export({type:"spki",format:"pem"})).toString("base64")},
  {proofPublicKeyBase64:publicPins.lanePublicKeyBase64}])
  assert.throws(()=>prepare({...inputs,publicPins:{...publicPins,...delta}}),/EXISTING_PUBLIC_ACTOR_PINS/);
});

test("T109 candidate must preserve an actually valid native feature review",()=>{
 for(const feature of [undefined,null,{approved:true,rightsSha256:h("wrong"),externalContentUseReviewSha256:h("native-external")},
  {approved:true,rightsSha256:trust.rightsSha256,externalContentUseReviewSha256:"invalid"},
  {...p.nativePreFeatureReview,approved:false}]){
  const changed={...p,nativePreFeatureReview:feature},daily=buf(changed),dailySha=sha(daily);
  const transport=buf({...JSON.parse(transportBytes),dailyPolicySha256:dailySha});
  const digests={...baseDigests,daily:dailySha,transport:sha(transport)};
  const wire=buf({...review,baseDigests:digests});
  assert.throws(()=>prepare({...inputs,dailyBytes:daily,transportBytes:transport,baseDigests:digests,reviewBytes:wire,reviewSha256:sha(wire)}),/EXACT_BASE_POLICY/);
 }
 const result=prepare(inputs);
 assert.deepEqual(JSON.parse(result.privatePolicyBytes.daily).nativePreFeatureReview,p.nativePreFeatureReview);
});

import {previewP6ConditionalCandidateFromCommitment as preview} from "../scripts/v39_phase5b_conditional_policy_candidate_v39.mjs";
test("T117 protected composite review binds actual predecessor, exact decision and prospective plans without private output",()=>{
 const commitment=h(JSON.stringify({schema:"v39.phase5b.custody-base-commitment.v1",...baseDigests}));
 const custody={status:"P6_ACTUAL_PROTECTED_CONDITIONAL_POLICY_CUSTODY_READONLY",prospective,observedDbClockUtc:now,basePolicyCommitmentSha256:commitment,
  exactThreePolicyDigestsValidated:true,exact31PlanPinsValidated:true,canonicalNativePredecessorBytes:true,nativePolicyPresent:true,baseIntervalCoversRemainingStudy:true,publicActorsVerified:true,
  conditionalPolicyFieldState:"ABSENT",signingOrPublishingCapabilityPresent:false,actualConditionalPolicyInstalledVerified:false,actualConditionalPreCommitVerified:false,
  providerCalls:0,databaseWrites:0,githubWrites:0,signaturesIssued:0,phase6PaidGo:false};
 const {baseDigests:unused,...rest}=review;
 const decision={...rest,schema:"v39.phase5b.prospective-conditional-commissioning-commitment-review.v1",basePolicyCommitmentSha256:commitment};
 const bytes=buf(decision),args={...inputs,custody,reviewBytes:bytes,reviewSha256:sha(bytes)};
 const result=preview(args),expected=prepare(inputs);
 assert.equal(result.status,"CONDITIONAL_POLICY_CANDIDATE_PREVIEW_NOT_INSTALLED");
 assert.equal(result.candidateCommitmentSha256,h(JSON.stringify({schema:"v39.phase5b.custody-candidate-commitment.v1",daily:expected.dailySha256,signing:expected.signingSha256,transport:expected.transportSha256})));
 assert.equal(result.actualConditionalPolicyInstalledVerified,false);assert.equal(result.signaturesIssued,0);
 for(const value of [...Object.values(baseDigests),expected.dailySha256,expected.signingSha256,expected.transportSha256])assert(!JSON.stringify(result).includes(value));
 assert.equal(result.privatePolicyBytes,undefined);
 for(const delta of [{custody:{...custody,conditionalPolicyFieldState:"PARTIAL_HOLD"}},{custody:{...custody,basePolicyCommitmentSha256:h("wrong")}},{custody:{...custody,observedDbClockUtc:prospective.preparationOpensUtc}},{custody:{...custody,signingOrPublishingCapabilityPresent:true}},{dailyBytes:Buffer.concat([dailyBytes,Buffer.from(" ")])},{reviewSha256:h("unreviewed")}])
  assert.throws(()=>preview({...args,...delta}),/HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_/);
 const bad=buf({...decision,standaloneNoT24ProtocolSha256:"unapproved"});
 assert.throws(()=>preview({...args,reviewBytes:bad,reviewSha256:sha(bad)}),/EXACT_PROSPECTIVE_REVIEW/);
});


import {admitP6ConditionalInstallAction,verifyP6ConditionalSuccessorReadback,P6_CONDITIONAL_INSTALL_ACTIONS as CA,p6ConditionalCommitment} from "../scripts/v39_phase5b_conditional_policy_install_v39.mjs";
test("T133/S004 exact successor readback preserves native base and refuses retired token writes and unsafe activation",()=>{
 const base=p6ConditionalCommitment("base",baseDigests),{baseDigests:unused,...rest}=review;
 const decision={...rest,schema:"v39.phase5b.prospective-conditional-commissioning-commitment-review.v1",basePolicyCommitmentSha256:base};
 const reviewBytes=buf(decision),reviewSha256=sha(reviewBytes);
 const custody={status:"P6_ACTUAL_PROTECTED_CONDITIONAL_POLICY_CUSTODY_READONLY",prospective,observedDbClockUtc:now,basePolicyCommitmentSha256:base,
  exactThreePolicyDigestsValidated:true,exact31PlanPinsValidated:true,canonicalNativePredecessorBytes:true,nativePolicyPresent:true,baseIntervalCoversRemainingStudy:true,publicActorsVerified:true,
  conditionalPolicyFieldState:"ABSENT",signingOrPublishingCapabilityPresent:false,actualConditionalPolicyInstalledVerified:false,actualConditionalPreCommitVerified:false,
  providerCalls:0,databaseWrites:0,githubWrites:0,signaturesIssued:0,phase6PaidGo:false};
 const args={...inputs,custody,reviewBytes,reviewSha256},pv=preview(args),expected=pv.candidateCommitmentSha256;
 const candidate=prepare(inputs);
 assert.equal(expected,p6ConditionalCommitment("candidate",{daily:candidate.dailySha256,signing:candidate.signingSha256,transport:candidate.transportSha256}));
 assert.equal(pv.privatePolicyBytes,undefined);
 const env={GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:"a".repeat(40),P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"a".repeat(40),
  P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:"STAGE_EXACT_REVIEWED_CONDITIONAL_SUCCESSOR",P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN:"github_pat_"+"a".repeat(64),
  P6_PHASE5B_CONDITIONAL_EXPECTED_CANDIDATE_SHA256:expected,P6_PHASE5B_CONDITIONAL_REVIEW_PROTOCOL_SHA256:decision.protocolSha256,
  P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256:reviewSha256,P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64:reviewBytes.toString("base64")};
 assert.throws(()=>admitP6ConditionalInstallAction(env,"conditional_custody"),/HOLD_P6_CONDITIONAL_INSTALL_ACTION/);
 assert.throws(()=>admitP6ConditionalInstallAction({...env,P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN:""},"conditional_custody"),/HOLD_P6_CONDITIONAL_INSTALL_ACTION/);
 const cp=JSON.parse(candidate.privatePolicyBytes.daily),cq=JSON.parse(candidate.privatePolicyBytes.signing);
 const readbackEnv={...env,P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:CA.VERIFY_STAGED,P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN:"",
  P6_NONPAID_DAILY_POLICY_SHA256:sha(candidate.privatePolicyBytes.daily),P6_NONPAID_SIGNING_POLICY_SHA256:sha(candidate.privatePolicyBytes.signing),
  P6_NONPAID_TRANSPORT_TRUST_SHA256:sha(candidate.privatePolicyBytes.transport),
  P6_PHASE5B_BASE_DAILY_SHA256:baseDigests.daily,P6_PHASE5B_BASE_SIGNING_SHA256:baseDigests.signing,P6_PHASE5B_BASE_TRANSPORT_SHA256:baseDigests.transport,
  P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:"1",P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:decision.protocolSha256,
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:publicPins.lanePublicKeyBase64,
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:publicPins.laneFingerprintSha256,
  P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:publicPins.proofFingerprintSha256};
 const receipt={...custody,conditionalPolicyFieldState:"ALL_FIELDS_PRESENT_NOT_COMMISSIONED_PROOF",conditionalProtocolVarMatchesPolicy:true,conditionalMetadataEnabled:true};
 const read=(e=readbackEnv,patch={})=>verifyP6ConditionalSuccessorReadback({ctx:{p:cp,q:cq,trust,...patch},receipt,review:decision,env:e});
 assert.equal(read().actualConditionalPolicyStagedVerified,true);assert.equal(read().actualConditionalPolicyInstalledVerified,false);
 assert.equal(read({...readbackEnv,P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:CA.VERIFY_ACTIVE,P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256:decision.protocolSha256}).actualConditionalPolicyInstalledVerified,true);
 assert.throws(()=>read({...readbackEnv,P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:CA.VERIFY_ACTIVE}),/ACTIVE_SELECTOR_DRIFT/);
 assert.throws(()=>read({...readbackEnv,P6_NONPAID_SIGNING_POLICY_SHA256:h("wrong")}),/READBACK_COMMITMENT_OR_SCOPE_DRIFT/);
 assert.throws(()=>read({...readbackEnv,P6_PHASE5B_BASE_DAILY_SHA256:h("wrong")}),/READBACK_COMMITMENT_OR_SCOPE_DRIFT/);
 assert.throws(()=>read({...readbackEnv,P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN:env.P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN}),/READBACK_WRITE_CAPABILITY_FORBIDDEN/);
 assert.throws(()=>admitP6ConditionalInstallAction({...env,P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:CA.PREVIEW},"conditional_custody"),/PREVIEW_SCOPE/);
});

import {previewP6ConditionalDerivationRecipe,deriveP6ConditionalPolicyFromReviewedRecipe} from "../scripts/v39_phase5b_conditional_policy_candidate_v39.mjs";
test("T144 tokenless deterministic recipe reproduces exact protected preview bytes without replaying custody clocks",()=>{
 const base=p6ConditionalCommitment("base",baseDigests),{baseDigests:unused,...rest}=review;
 const decision={...rest,schema:"v39.phase5b.prospective-conditional-commissioning-commitment-review.v1",basePolicyCommitmentSha256:base};
 const reviewBytes=buf(decision),reviewSha256=sha(reviewBytes);
 const custody={status:"P6_ACTUAL_PROTECTED_CONDITIONAL_POLICY_CUSTODY_READONLY",prospective,observedDbClockUtc:now,basePolicyCommitmentSha256:base,
  exactThreePolicyDigestsValidated:true,exact31PlanPinsValidated:true,canonicalNativePredecessorBytes:true,nativePolicyPresent:true,baseIntervalCoversRemainingStudy:true,publicActorsVerified:true,
  conditionalPolicyFieldState:"ABSENT",signingOrPublishingCapabilityPresent:false,actualConditionalPolicyInstalledVerified:false,actualConditionalPreCommitVerified:false,
  providerCalls:0,databaseWrites:0,githubWrites:0,signaturesIssued:0,phase6PaidGo:false};
 const args={...inputs,custody,reviewBytes,reviewSha256},pv=preview(args),expected=prepare(inputs);
 const x=previewP6ConditionalDerivationRecipe(args);
 assert.equal(x.recipe.candidateCommitmentSha256,pv.candidateCommitmentSha256);
 assert.deepEqual(x.candidatePreview,pv);
 assert.equal(x.candidatePreview.privatePolicyBytes,undefined);
 assert.equal(x.actualConditionalPolicyInstalledVerified,false);assert.equal(x.githubWrites,0);
 for(const d of [...Object.values(baseDigests),expected.dailySha256,expected.signingSha256,expected.transportSha256,fp])
  assert(!JSON.stringify(x).includes(d));
 const shared={reviewBytes,recipe:x.recipe,expectedRecipeSha256:x.recipeSha256};
 const daily={...shared,kind:"daily",baseBytes:dailyBytes,expectedBaseSha256:baseDigests.daily,laneFingerprintSha256:fp};
 const signing={...shared,kind:"signing",baseBytes:signingBytes,expectedBaseSha256:baseDigests.signing};
 const db=deriveP6ConditionalPolicyFromReviewedRecipe(daily),sb=deriveP6ConditionalPolicyFromReviewedRecipe(signing);
 assert.deepEqual(db,expected.privatePolicyBytes.daily);assert.deepEqual(sb,expected.privatePolicyBytes.signing);
 const transport={...shared,kind:"transport",baseBytes:transportBytes,expectedBaseSha256:baseDigests.transport,derivedDailyBytes:db,derivedSigningBytes:sb};
 assert.deepEqual(deriveP6ConditionalPolicyFromReviewedRecipe(transport),expected.privatePolicyBytes.transport);
 for(const wrong of [{...daily,laneFingerprintSha256:h("wrong actor")},{...daily,expectedRecipeSha256:h("wrong recipe")},
  {...daily,reviewBytes:buf({...decision,firstEligibleRunDayIndex:6})},{...daily,baseBytes:buf({...p,frameSha256:h("wrong frame")}),expectedBaseSha256:sha(buf({...p,frameSha256:h("wrong frame")}))},
  {...transport,derivedDailyBytes:dailyBytes},{...transport,derivedSigningBytes:signingBytes}])
  assert.throws(()=>deriveP6ConditionalPolicyFromReviewedRecipe(wrong),/HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_/);
 assert.throws(()=>previewP6ConditionalDerivationRecipe({...args,custody:{...custody,observedDbClockUtc:prospective.preparationOpensUtc}}),/HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_/);
});

import {deriveP6ConditionalRuntimeEnvironment} from "../scripts/v39_phase5b_conditional_policy_derivation_v39.mjs";
import {admitP5GitHubOneQueryRelease} from "../server/lib/disruption/phase5GitHubOneQueryReleaseAdmission_v39.ts";
import {isolatedP6OriginalOneGetChildEnv} from "../scripts/v39_phase6_private_source_one_original_child_github_v39.mjs";
test("T145 tokenless protected consumers derive only their existing policy, staged and active never overlap",()=>{
 const base=p6ConditionalCommitment("base",baseDigests),{baseDigests:unused,...rest}=review;
 const decision={...rest,schema:"v39.phase5b.prospective-conditional-commissioning-commitment-review.v1",basePolicyCommitmentSha256:base};
 const reviewBytes=buf(decision),reviewSha256=sha(reviewBytes);
 const custody={status:"P6_ACTUAL_PROTECTED_CONDITIONAL_POLICY_CUSTODY_READONLY",prospective,observedDbClockUtc:now,basePolicyCommitmentSha256:base,
  exactThreePolicyDigestsValidated:true,exact31PlanPinsValidated:true,canonicalNativePredecessorBytes:true,nativePolicyPresent:true,baseIntervalCoversRemainingStudy:true,publicActorsVerified:true,
  conditionalPolicyFieldState:"ABSENT",signingOrPublishingCapabilityPresent:false,actualConditionalPolicyInstalledVerified:false,actualConditionalPreCommitVerified:false,
  providerCalls:0,databaseWrites:0,githubWrites:0,signaturesIssued:0,phase6PaidGo:false};
 const x=previewP6ConditionalDerivationRecipe({...inputs,custody,reviewBytes,reviewSha256}),candidate=prepare(inputs);
 const approval=buf({schema:"v39.phase5b.conditional-derivation-approval.v1",reviewBase64:reviewBytes.toString("base64"),recipe:x.recipe,recipeSha256:x.recipeSha256}).toString("base64");
 const daily={P6_NONPAID_DAILY_POLICY_BASE64:dailyBytes.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:baseDigests.daily,
  P6_PHASE5B_DERIVATION_LANE_FINGERPRINT_SHA256:fp,P6_PHASE5B_DERIVATION_EXECUTABLE_SHA:"c".repeat(40),
  GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:"c".repeat(40),
  P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:"",P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:""};
 const active={...daily,P6_PHASE5B_DERIVATION_APPROVAL_BASE64:approval};
 const target="scripts/v39_phase6_private_t24_restartable_enrollment_v39.mjs",full="scripts/v39_phase6_nonpaid_source_day_github_runtime_v39.mjs";
 const a=deriveP6ConditionalRuntimeEnvironment(active,target);
 assert.equal(a.env.P6_NONPAID_DAILY_POLICY_BASE64,candidate.privatePolicyBytes.daily.toString("base64"));assert.equal(a.env.P6_NONPAID_DAILY_POLICY_SHA256,candidate.dailySha256);
 assert.equal(a.env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256,decision.protocolSha256);assert.equal(a.env.P6_CONDITIONAL_LATER_METADATA_READ_ENABLED,"1");
 assert.equal(a.env.P6_NONPAID_SIGNING_POLICY_BASE64,undefined);assert.equal(a.env.P6_NONPAID_TRANSPORT_TRUST_BASE64,undefined);
 assert.equal(a.env.P6_PHASE5B_DERIVATION_APPROVAL_BASE64,undefined);assert.equal(a.maskValues.length,2);
 const inactive=deriveP6ConditionalRuntimeEnvironment(daily,target);assert.equal(inactive.derived,false);assert.equal(inactive.env.P6_NONPAID_DAILY_POLICY_BASE64,daily.P6_NONPAID_DAILY_POLICY_BASE64);
 const all={...daily,P6_NONPAID_SIGNING_POLICY_BASE64:signingBytes.toString("base64"),P6_NONPAID_SIGNING_POLICY_SHA256:baseDigests.signing,
  P6_NONPAID_TRANSPORT_TRUST_BASE64:transportBytes.toString("base64"),P6_NONPAID_TRANSPORT_TRUST_SHA256:baseDigests.transport,
  P6_NONPAID_SOURCE_CONFIRM:"VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",
  P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64:reviewBytes.toString("base64"),P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256:reviewSha256,
  P6_PHASE5B_CONDITIONAL_EXPECTED_CANDIDATE_SHA256:x.recipe.candidateCommitmentSha256,P6_PHASE5B_CONDITIONAL_REVIEW_PROTOCOL_SHA256:decision.protocolSha256};
 // I208/T205: stale selector cannot become native operational fallback.
 for(const key of ["P6_PHASE5B_DERIVATION_LEGACY_SELECTOR","P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256"]){
  assert.throws(()=>deriveP6ConditionalRuntimeEnvironment({...daily,[key]:decision.protocolSha256},target),/DERIVATION_RUNTIME_SCOPE/);
  assert.throws(()=>deriveP6ConditionalRuntimeEnvironment({...all,P6_NONPAID_SOURCE_CONFIRM:"",[key]:decision.protocolSha256},full),/DERIVATION_RUNTIME_SCOPE/);
 }
 const historical=deriveP6ConditionalRuntimeEnvironment({...all,P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:"VERIFY_ACTIVE_CONDITIONAL_SUCCESSOR",
  P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256:decision.protocolSha256},full);
 assert.equal(historical.derived,false);
 assert.equal(historical.env.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256,decision.protocolSha256);
 const stageEnv={...all,P6_PHASE5B_DERIVATION_STAGED_APPROVAL_BASE64:approval,P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:"VERIFY_STAGED_CONDITIONAL_SUCCESSOR"};
 const staged=deriveP6ConditionalRuntimeEnvironment(stageEnv,full);
 assert.equal(staged.env.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256,undefined);
 assert.equal(staged.env.P6_PHASE5B_DERIVATION_READBACK_MODE,"INACTIVE_RECIPE");
 assert.equal(staged.env.P6_NONPAID_TRANSPORT_TRUST_SHA256,candidate.transportSha256);assert.equal(staged.maskValues.length,6);
 const activeEnv={...all,P6_PHASE5B_DERIVATION_APPROVAL_BASE64:approval,P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:"VERIFY_ACTIVE_CONDITIONAL_SUCCESSOR"};
 assert.equal(deriveP6ConditionalRuntimeEnvironment(activeEnv,full).env.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256,decision.protocolSha256);
 assert.equal(deriveP6ConditionalRuntimeEnvironment(activeEnv,full).env.P6_PHASE5B_DERIVATION_READBACK_MODE,"ACTIVE_RECIPE");
 // An owner read-only current custody inspection does not replay the initial
 // commissioning day or invent a new successor review.
 const inspect={...activeEnv,P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:"",
  P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64:"",P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256:"",
  P6_PHASE5B_CONDITIONAL_EXPECTED_CANDIDATE_SHA256:"",P6_PHASE5B_CONDITIONAL_REVIEW_PROTOCOL_SHA256:""};
 const observed=deriveP6ConditionalRuntimeEnvironment(inspect,full);
 assert.equal(observed.env.P6_PHASE5B_DERIVATION_READBACK_MODE,"ACTIVE_RECIPE_CUSTODY_ONLY");
 assert.equal(observed.env.P6_NONPAID_DAILY_POLICY_SHA256,candidate.dailySha256);
 assert.equal(observed.env.P6_NONPAID_SIGNING_POLICY_SHA256,candidate.signingSha256);
 assert.equal(observed.env.P6_NONPAID_TRANSPORT_TRUST_SHA256,candidate.transportSha256);
 assert.equal(observed.env.P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64,"");
 for(const patch of [{GITHUB_ACTOR:"other"},{GITHUB_EVENT_NAME:"schedule"},{P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN:"no"},
  {P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256:reviewSha256},{P6_PHASE5B_CONDITIONAL_EXPECTED_CANDIDATE_SHA256:x.recipe.candidateCommitmentSha256},
  {P6_PHASE5B_CONDITIONAL_REVIEW_PROTOCOL_SHA256:decision.protocolSha256},{P6_PHASE5B_DERIVATION_EXECUTABLE_SHA:"d".repeat(40)}])
  assert.throws(()=>deriveP6ConditionalRuntimeEnvironment({...inspect,...patch},full),/HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_/);
 const hosted={...all,GITHUB_EVENT_NAME:"schedule",P6_NONPAID_SOURCE_CONFIRM:"",
  P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:all.GITHUB_SHA,P6_PHASE5B_DERIVATION_APPROVAL_BASE64:approval};
 const hostedResult=deriveP6ConditionalRuntimeEnvironment(hosted,full);
 assert.equal(hostedResult.derived,true);assert.equal(hostedResult.env.P6_NONPAID_DAILY_POLICY_SHA256,candidate.dailySha256);
 for(const [k,stem] of [["daily","DAILY_POLICY"],["signing","SIGNING_POLICY"],["transport","TRANSPORT_TRUST"]]){
  const prefix="P6_NONPAID_"+stem;
  assert.deepEqual(Buffer.from(hostedResult.env[prefix+"_BASE64"],"base64"),candidate.privatePolicyBytes[k]);
  assert.equal(hostedResult.env[prefix+"_SHA256"],sha(candidate.privatePolicyBytes[k]));
  // A verified recipe does not substitute for per-kind exact predecessor bytes.
  assert.throws(()=>deriveP6ConditionalRuntimeEnvironment({...hosted,[prefix+"_SHA256"]:h("drift "+k)},full),/HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_/);
 }
 const implementation=readFileSync("scripts/v39_phase5b_conditional_policy_derivation_v39.mjs","utf8");
 assert(!implementation.includes("export function deriveWithReviewedRecipe("));
 assert(implementation.includes("return deriveWithReviewedRecipe(input,readReviewedRecipe(input))"));
 for(const bad of [{...hosted,P6_PHASE5B_DERIVATION_APPROVAL_BASE64:""},
  {...hosted,P6_PHASE5B_DERIVATION_APPROVAL_BASE64:"",P6_PHASE5B_DERIVATION_LEGACY_SELECTOR:decision.protocolSha256},
  {...hosted,P6_PHASE5B_DERIVATION_STAGED_APPROVAL_BASE64:approval}]){
  assert.throws(()=>deriveP6ConditionalRuntimeEnvironment(bad,full),/DERIVATION_HOSTED_DAY8_ACTIVE_RECIPE_REQUIRED/);
 }
 assert.equal(deriveP6ConditionalRuntimeEnvironment({...daily,P6_PHASE5B_DERIVATION_READBACK_MODE:"ACTIVE_RECIPE"},target).env.P6_PHASE5B_DERIVATION_READBACK_MODE,undefined);
 for(const bad of [{...active,GITHUB_SHA:"d".repeat(40)},{...active,P6_PHASE5B_DERIVATION_LEGACY_SELECTOR:decision.protocolSha256},
  {...active,P6_PHASE5B_DERIVATION_LANE_FINGERPRINT_SHA256:h("wrong actor")},{...active,P6_NONPAID_DAILY_POLICY_BASE64:""},
  {...active,P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:h("drift")},{...active,P6_PHASE5B_DERIVATION_STAGED_APPROVAL_BASE64:approval}])
  assert.throws(()=>deriveP6ConditionalRuntimeEnvironment(bad,target),/HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_/);
 for(const bad of [{...stageEnv,P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:"STAGE_EXACT_REVIEWED_CONDITIONAL_SUCCESSOR"},{...stageEnv,GITHUB_ACTOR:"other"},
  {...stageEnv,P6_PHASE5B_CONDITIONAL_EXPECTED_CANDIDATE_SHA256:h("drift")},{...activeEnv,P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN:"unapproved"}])
  assert.throws(()=>deriveP6ConditionalRuntimeEnvironment(bad,full),/HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_/);
 assert.throws(()=>deriveP6ConditionalRuntimeEnvironment(stageEnv,target),/DERIVATION_RUNTIME_ACTION/);
});
test("T145 all eight protected consumers use the same tokenless approval and exact in-memory wrapper",()=>{
 for(const name of [".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml",".github/workflows/phase6-private-later-enrollment.yml",".github/workflows/phase5-cd-github-bounded-pre-tick.yml",".github/workflows/phase5-cd-github-one-queued-t24-witness-main-manual.yml",".github/workflows/phase5-one-signed-day-source-child-dispatch.yml",".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml",".github/workflows/phase6-direct-recovery-tick.yml",".github/workflows/phase6-rolling-controller-bounded-session.yml"]){
  const y=readFileSync(name,"utf8");
  assert.match(y,/P6_PHASE5B_DERIVATION_APPROVAL_BASE64:.*vars\.P6_PHASE5B_CONDITIONAL_DERIVATION_APPROVAL_BASE64/,name);
  assert.match(y,/node scripts\/v39_phase5b_conditional_derived_exec_v39\.mjs (npx --no-install tsx|node) scripts\//,name);
  assert.doesNotMatch(y,/secrets\.P6_PHASE5B_DERIVATION_/);
 }
});

test("T145 actual original SOURCE admission receives only the exact tokenless protocol pin, preserving the signed query and native predecessor",()=>{
 const base=p6ConditionalCommitment("base",baseDigests),{baseDigests:unused,...rest}=review;
 const decision={...rest,schema:"v39.phase5b.prospective-conditional-commissioning-commitment-review.v1",basePolicyCommitmentSha256:base};
 const reviewBytes=buf(decision),recipe=previewP6ConditionalDerivationRecipe({...inputs,reviewBytes,reviewSha256:sha(reviewBytes),custody:{
  status:"P6_ACTUAL_PROTECTED_CONDITIONAL_POLICY_CUSTODY_READONLY",prospective,observedDbClockUtc:now,basePolicyCommitmentSha256:base,
  exactThreePolicyDigestsValidated:true,exact31PlanPinsValidated:true,canonicalNativePredecessorBytes:true,nativePolicyPresent:true,baseIntervalCoversRemainingStudy:true,publicActorsVerified:true,
  conditionalPolicyFieldState:"ABSENT",signingOrPublishingCapabilityPresent:false,actualConditionalPolicyInstalledVerified:false,actualConditionalPreCommitVerified:false,
  providerCalls:0,databaseWrites:0,githubWrites:0,signaturesIssued:0,phase6PaidGo:false}});
 const approval=buf({schema:"v39.phase5b.conditional-derivation-approval.v1",reviewBase64:reviewBytes.toString("base64"),recipe:recipe.recipe,recipeSha256:recipe.recipeSha256}).toString("base64");
 const payload={schema:"v39.phase5.github-source-one-query-template.v2",manifestSha256:trust.manifestSha256,queryDigestSha256:h("exact-source-query"),plan:{
  reviewedReleaseSha256:trust.releaseSha256,reviewedProviderRightsSha256:trust.rightsSha256,expectedEarlyDrawSha256:h("frozen-draw"),
  independentlyApprovedSourceAndRetention:true,githubOnlyOwnerApproved:true,
  conditionalService:{protocolSha256:decision.protocolSha256,cohortStartUtc:"2026-11-30T15:45:00.000Z",effectiveUtc:decision.effectiveUtc,reviewedConditionalServiceScope:true},
  sourcePartition:{schema:"v39.phase5.amendment-c.source-segment-partition.v1",verifiedProviderMaxRangeMinutes:240,reviewedProviderRangeEvidenceSha256:h("range")},
  acquisition:{runDayIndex:5,slot:"HUB",horizon:"T-24h",providerQueryDirection:"Departure",apiUnitsPerAttempt:2,maxAttempts:1,
   plannedRequestUtc:prospective.firstRequestUtc,dispatchCutoffUtc:"2026-11-29T15:55:00.000Z"}}};
 const bytes=buf(payload),target="scripts/v39_phase6_private_source_one_original_child_github_v39.mjs";
 const env={P6_PHASE5B_DERIVATION_APPROVAL_BASE64:approval,P6_PHASE5B_DERIVATION_EXECUTABLE_SHA:"c".repeat(40),
  GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:"c".repeat(40),
  GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ID:"12345678912",V39_P5_APPROVED_CODE_SHA:"c".repeat(40),
  P6_PRIVATE_SOURCE_TRANSPORT_INPUT:"stored",P6_PRIVATE_SOURCE_CHILD_RUNTIME_ENTRYPOINT:"1",V39_P5_CHILD_CONFIRM:"ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET",
  V39_P5_MANIFEST_SHA256:trust.manifestSha256,V39_P5_RIGHTS_SHA256:trust.rightsSha256,V39_P5_RELEASE_SHA256:trust.releaseSha256,
  V39_P5_QUERY_DIGEST:payload.queryDigestSha256,V39_P5_SIGNED_QUERY_JSON_SHA256:sha(bytes),P5_SOURCE_BATCH_RUN_DAY_INDEX:"5",
  V39_P5_SOURCE_OWNER_APPROVED:"1",V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",V39_P5_SOURCE_DB_ROLE_REVIEWED:"1",V39_P5_REST_UNIT_PRICE_APPROVED:"2",
  V39_P5_VERIFIED_PROVIDER_MAX_RANGE_MINUTES:"240",V39_P5_VERIFIED_PROVIDER_RANGE_EVIDENCE_SHA256:h("range"),P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:"",
  V39_P5_SOURCE_DATABASE_URL:"postgresql://source_role:fixture@localhost:5432/v39_ci",AERODATABOX_API_KEY:"synthetic-unused-provider-key",
  P6_PRIVATE_READER_DATABASE_URL:"postgresql://reader_role:fixture@localhost:5432/v39_ci"};
 // Reproduce the omitted workflow projection at the real release guard.
 assert.throws(()=>admitP5GitHubOneQueryRelease(isolatedP6OriginalOneGetChildEnv(env),bytes,payload),/UNAPPROVED_CONDITIONAL_SERVICE_PROTOCOL_PIN/);
 const projected=deriveP6ConditionalRuntimeEnvironment(env,target),child=isolatedP6OriginalOneGetChildEnv(projected.env);
 assert.equal(projected.derived,true);assert.deepEqual(projected.maskValues,[]);
 assert.equal(child.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256,decision.protocolSha256);
 assert.equal(child.P6_PRIVATE_READER_DATABASE_URL,undefined);assert.equal(child.P6_PHASE5B_DERIVATION_APPROVAL_BASE64,undefined);
 assert.equal(child.AERODATABOX_API_KEY,env.AERODATABOX_API_KEY);assert.equal(child.V39_P5_SOURCE_DATABASE_URL,env.V39_P5_SOURCE_DATABASE_URL);
 assert.equal(Object.keys(child).some(k=>k.startsWith("P6_NONPAID_")||k.endsWith("_PRIVATE_KEY_BASE64")),false);
 const admitted=admitP5GitHubOneQueryRelease(child,bytes,payload);
 assert.equal(admitted.runDayIndex,5);assert.equal(admitted.approvedOnePhysicalAttempt,true);assert.equal(admitted.phase6Go,false);assert.equal(admitted.actualFlightPreCertified,false);
 assert.deepEqual(buf(payload),bytes); // Original draw, clocks and marker bytes never change.
 assert.throws(()=>admitP5GitHubOneQueryRelease({...child,V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},bytes,payload),/GITHUB_RELEASE_FLAGS_OR_RUN_ID/);
 assert.throws(()=>admitP5GitHubOneQueryRelease({...child,P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:h("other protocol")},bytes,payload),/UNAPPROVED_CONDITIONAL_SERVICE_PROTOCOL_PIN/);
 const native=structuredClone(payload);delete native.plan.conditionalService;native.plan.acquisition.runDayIndex=4;
 const nativeBytes=buf(native),nativeEnv={...child,V39_P5_SIGNED_QUERY_JSON_SHA256:sha(nativeBytes)};
 assert.equal(admitP5GitHubOneQueryRelease(nativeEnv,nativeBytes,native).runDayIndex,4);
 const inactive=deriveP6ConditionalRuntimeEnvironment({...env,P6_PHASE5B_DERIVATION_APPROVAL_BASE64:""},target);
 assert.equal(inactive.derived,false);assert.equal(inactive.env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256,"");
 for(const delta of [{GITHUB_EVENT_NAME:"schedule"},{GITHUB_SHA:"d".repeat(40)},{GITHUB_RUN_ATTEMPT:"2"},
  {P6_PRIVATE_SOURCE_TRANSPORT_INPUT:"true"},{V39_P5_CHILD_CONFIRM:"ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER"},
  {V39_P5_MANIFEST_SHA256:h("other manifest")},{V39_P5_RIGHTS_SHA256:h("other rights")},{P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:h("drift")},
  {P6_PHASE5B_DERIVATION_LEGACY_SELECTOR:decision.protocolSha256},{P6_PHASE5B_DERIVATION_STAGED_APPROVAL_BASE64:approval},
  {P6_NONPAID_DAILY_POLICY_BASE64:dailyBytes.toString("base64")},{P6_NONPAID_QUERY_REVIEWER_PRIVATE_KEY_BASE64:"forbidden"},
  {P6_PRIVATE_LATER_REVIEWER_KEY_BASE64:"forbidden"},{P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:"forbidden"},
  {P6_PRIVATE_PUBLISHER_DATABASE_URL:"forbidden"},{P5_V39_PRE_DATABASE_URL:"forbidden"}])
  assert.throws(()=>deriveP6ConditionalRuntimeEnvironment({...env,...delta},target),/HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_/);
 const badApproval=JSON.parse(Buffer.from(approval,"base64"));badApproval.recipeSha256=h("wrong recipe");
 assert.throws(()=>deriveP6ConditionalRuntimeEnvironment({...env,P6_PHASE5B_DERIVATION_APPROVAL_BASE64:buf(badApproval).toString("base64")},target),/DERIVATION_RECIPE_PIN/);
});

test("T145 the actual paid SOURCE step uses metadata-only tokenless projection before the unchanged one-GET child",()=>{
 const y=readFileSync(".github/workflows/phase5-one-signed-day-source-child-dispatch.yml","utf8");
 const step=y.split("      - name: Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child\n")[1]?.split("      - name:")[0];
 assert(step);assert.match(step,/if:.*success\(\).*ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET/);
 assert.match(step,/P6_PHASE5B_DERIVATION_APPROVAL_BASE64:.*inputs\.private_transport == 'stored'.*vars\.P6_PHASE5B_CONDITIONAL_DERIVATION_APPROVAL_BASE64/);
 assert.match(step,/P6_PHASE5B_DERIVATION_EXECUTABLE_SHA:.*vars\.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA/);
 assert.match(step,/node scripts\/v39_phase5b_conditional_derived_exec_v39\.mjs npx --no-install tsx scripts\/v39_phase6_private_source_one_original_child_github_v39\.mjs/);
 assert.doesNotMatch(step,/P6_NONPAID_|P6_PRIVATE_PUBLISHER_DATABASE_URL:|P5_V39_PRE_DATABASE_URL:|_PRIVATE_KEY_BASE64:|_REVIEWER_KEY_BASE64:/);
 const wrapper=readFileSync("scripts/v39_phase5b_conditional_derived_exec_v39.mjs","utf8");
 assert.match(wrapper,/\["scripts\/v39_phase6_private_source_one_original_child_github_v39\.mjs","npx"\]/);
});

test("I208/T205 operational legacy selection retired; historical custody retained",()=>{
 for(const name of [".github/workflows/phase5-one-signed-day-source-child-dispatch.yml",".github/workflows/phase5-cd-github-bounded-pre-tick.yml",".github/workflows/phase6-private-later-enrollment.yml",".github/workflows/phase5-cd-github-one-queued-t24-witness-main-manual.yml",".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml",".github/workflows/phase6-direct-recovery-tick.yml",".github/workflows/phase6-rolling-controller-bounded-session.yml",".github/workflows/phase6-stored-post-recovery-no-provider.yml"]){
  const y=readFileSync(name,"utf8");
  assert.doesNotMatch(y,/secrets\.P6_PHASE5B_CONDITIONAL_(?:DAILY_POLICY|SIGNING_POLICY|TRANSPORT_TRUST)_(?:BASE64|SHA256)/,name);
  assert.match(y,/P6_PHASE5B_DERIVATION_LEGACY_SELECTOR:.*vars\.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256/,name);
  assert.match(y,/P6_NONPAID_DAILY_POLICY_BASE64:.*secrets\.P6_NONPAID_DAILY_POLICY_BASE64/,name);
  assert.match(y,/P6_PHASE5B_DERIVATION_APPROVAL_BASE64:.*vars\.P6_PHASE5B_CONDITIONAL_DERIVATION_APPROVAL_BASE64/,name);
  if(name.endsWith("phase6-stored-post-recovery-no-provider.yml")){
   for(const mode of ["recovery issue","recovery publish","reviewer start reviewer","recovery settle"])
    assert(y.includes("scripts/v39_phase6_conditional_post_runtime_v39.ts "+mode),name+":"+mode);
  }else assert.match(y,/node scripts\/v39_phase5b_conditional_derived_exec_v39\.mjs/,name);
  assert.equal(y.split("\n").filter(l=>l.includes("vars.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256")&&!l.includes("P6_PHASE5B_DERIVATION_LEGACY_SELECTOR:")).length,0,name);
 }
 const historical=readFileSync(".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml","utf8");
 assert.match(historical,/VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER/);
 const policyLines=historical.split("\n").filter(l=>/^\s+P6_NONPAID_(?:DAILY_POLICY|SIGNING_POLICY|TRANSPORT_TRUST)_(?:BASE64|SHA256):/.test(l));
 assert.equal(policyLines.length,6);
 for(const line of policyLines){
  const key=line.trimStart().split(":")[0];
  const readOnly="inputs.confirm == 'VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER' && (";
  const ordinary="|| inputs.confirm != 'VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER' && secrets."+key+" || '')";
  assert(line.includes(readOnly)&&line.includes(ordinary),key);
  assert(line.indexOf(readOnly)<line.indexOf("secrets.P6_PHASE5B_CONDITIONAL_"),key);
  assert(line.indexOf("secrets.P6_PHASE5B_CONDITIONAL_")<line.indexOf(ordinary),key);
 }
 assert.match(historical,/P6_PHASE5B_DERIVATION_LEGACY_SELECTOR:.*vars\.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256/);
});

test("I208/T205 manual POST and commissioning use only native predecessor inputs and the fixed tokenless wrapper",()=>{
 for(const [name,scopes] of [["phase5-one-signed-future-post-v0083-main-manual.yml",1],["phase5b-conditional-post-commission.yml",2]]){
  const y=readFileSync(".github/workflows/"+name,"utf8"),lines=y.split("\n");
  assert.doesNotMatch(y,/secrets\.P6_PHASE5B_CONDITIONAL_(?:DAILY_POLICY|SIGNING_POLICY|TRANSPORT_TRUST)_(?:BASE64|SHA256)/,name);
  for(const suffix of ["BASE64","SHA256"]){
   const inputs=lines.filter(l=>l.trimStart().startsWith("P6_NONPAID_DAILY_POLICY_"+suffix+":"));
   assert.equal(inputs.length,scopes,name+":"+suffix);
   for(const input of inputs)assert(input.includes("secrets.P6_NONPAID_DAILY_POLICY_"+suffix),name);
  }
  const stale=lines.filter(l=>l.includes("vars.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256"));
  assert.equal(stale.length,scopes,name);for(const line of stale)assert(line.includes("P6_PHASE5B_DERIVATION_LEGACY_SELECTOR:"),name);
  assert.equal(lines.filter(l=>l.trimStart().startsWith("P6_PHASE5B_DERIVATION_APPROVAL_BASE64:")).length,scopes,name);
  for(const mode of name.startsWith("phase5b-")?["commission pre-key","commission post-key","commission verify","publish"]:["reviewer start reviewer","child"])
   assert(y.includes("scripts/v39_phase6_conditional_post_runtime_v39.ts "+mode),name+":"+mode);
 }
 const wrapper=readFileSync("scripts/v39_phase6_conditional_post_runtime_v39.ts","utf8");
 assert.match(wrapper,/deriveP6ConditionalRuntimeEnvironment\(original,targets\[mode\]\)/);
 assert.match(wrapper,/mode==="commission"\|\|mode==="publish"\|\|original\.P6_CONDITIONAL_POST_RECEIPTS_APPROVED==="1"/);
});

import {buildP6ConditionalCommitmentReviewArtifact} from "../scripts/v39_phase5b_conditional_review_metadata_v39.mjs";
test("T232 prospective metadata preserves paired defaults and carries only an explicit distinct reviewed standalone digest",()=>{
 const args={ownerDelegatedTechnicalScopeReviewed:true,protocolSha256:review.protocolSha256,
  externalContentUseReviewSha256:review.externalContentUseReviewSha256,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,
  basePolicyCommitmentSha256:p6ConditionalCommitment("base",baseDigests),firstEligibleRunDayIndex:5,effectiveUtc:effective,validUntilUtc:end,
  reviewedPlanBytes,maximumPreparationLookaheadMinutes:720};
 const ordinary=buildP6ConditionalCommitmentReviewArtifact(args);
 assert.equal(ordinary.review.standaloneNoT24ProtocolSha256,null);
 const digest=h("separate prospective protocol"),next=buildP6ConditionalCommitmentReviewArtifact({...args,standaloneNoT24ProtocolSha256:digest});
 assert.deepEqual(next.review,{...ordinary.review,standaloneNoT24ProtocolSha256:digest});
 assert.equal(next.reviewSha256,sha(Buffer.from(next.reviewBase64,"base64")));
 assert.equal(next.independentApprovalGrantedHere,false);assert.equal(next.actualConditionalPolicyInstalledVerified,false);
 assert.equal(next.phase6PaidGo,false);assert.equal(next.githubWrites,0);
 for(const bad of ["",args.protocolSha256,"unreviewed",42])assert.throws(()=>buildP6ConditionalCommitmentReviewArtifact({...args,standaloneNoT24ProtocolSha256:bad}),/STANDALONE_PROTOCOL_SCOPE/);
 assert.throws(()=>buildP6ConditionalCommitmentReviewArtifact({...args,standaloneNoT24ProtocolSha256:digest,ownerDelegatedTechnicalScopeReviewed:false}),/SCOPE/);
 assert.throws(()=>buildP6ConditionalCommitmentReviewArtifact({...args,standaloneNoT24ProtocolSha256:digest,effectiveUtc:ordinary.preparationOpensUtc}),/WINDOW/);
});

import {previewP6StandaloneSuccessorRecipe} from "../scripts/v39_phase5b_conditional_policy_candidate_v39.mjs";
import {p6StandaloneSourceApproved,readP6StandaloneActivation} from "../server/lib/disruption/phase6ConditionalStandaloneTransition_v39.mjs";
test("F027/S012/S029 active paired policy admits a prospective standalone successor without changing SOURCE signing or prior T24 custody",()=>{
 const base=p6ConditionalCommitment("base",baseDigests),{baseDigests:unused,...rest}=review;
 const prior={...rest,schema:"v39.phase5b.prospective-conditional-commissioning-commitment-review.v1",basePolicyCommitmentSha256:base};
 const oldBytes=buf(prior),oldSha=sha(oldBytes),paired=prepare(inputs);
 const custody={status:"P6_ACTUAL_PROTECTED_CONDITIONAL_POLICY_CUSTODY_READONLY",prospective,observedDbClockUtc:now,basePolicyCommitmentSha256:base,
  exactThreePolicyDigestsValidated:true,exact31PlanPinsValidated:true,canonicalNativePredecessorBytes:true,nativePolicyPresent:true,baseIntervalCoversRemainingStudy:true,publicActorsVerified:true,
  conditionalPolicyFieldState:"ABSENT",signingOrPublishingCapabilityPresent:false,actualConditionalPolicyInstalledVerified:false,actualConditionalPreCommitVerified:false,
  providerCalls:0,databaseWrites:0,githubWrites:0,signaturesIssued:0,phase6PaidGo:false};
 const original=previewP6ConditionalDerivationRecipe({...inputs,custody,reviewBytes:oldBytes,reviewSha256:oldSha});
 const approval=(x,bytes)=>buf({schema:"v39.phase5b.conditional-derivation-approval.v1",reviewBase64:bytes.toString("base64"),recipe:x.recipe,recipeSha256:x.recipeSha256}).toString("base64");
 const activeApprovalBase64=approval(original,oldBytes),firstRunDayIndex=15;
 const first=Math.min(...JSON.parse(reviewedPlanBytes[firstRunDayIndex-1]).templates.map(t=>Date.parse(t.scheduledRequestUtc)));
 const opens=first-720*60000;
 const laterProspective={runDayIndex:firstRunDayIndex,firstRequestUtc:new Date(first).toISOString(),preparationOpensUtc:new Date(opens).toISOString(),genesisAbsent:true,preparedQueryCount:0};
 const observed=new Date(opens-3600000).toISOString(),activation={firstRunDayIndex,effectiveUtc:new Date(opens-1800000).toISOString()};
 const next={...prior,standaloneNoT24ProtocolSha256:h("standalone distinct technical protocol"),standaloneActivation:activation};
 const reviewBytes=buf(next),reviewSha256=sha(reviewBytes);
 const current={...custody,prospective:laterProspective,observedDbClockUtc:observed,conditionalPolicyFieldState:"ALL_FIELDS_PRESENT_NOT_COMMISSIONED_PROOF",conditionalProtocolVarMatchesPolicy:true,conditionalMetadataEnabled:true};
 const args={...inputs,dailyBytes:paired.privatePolicyBytes.daily,signingBytes:paired.privatePolicyBytes.signing,transportBytes:paired.privatePolicyBytes.transport,
  custody:current,activeApprovalBase64,reviewBytes,reviewSha256};
 const result=previewP6StandaloneSuccessorRecipe(args);
 assert.equal(result.candidatePreview.firstEligibleRunDayIndex,15);
 assert.equal(result.candidatePreview.previousPairedPolicyPreserved,true);
 assert.equal(result.actualConditionalPolicyInstalledVerified,false);assert.equal(result.phase6PaidGo,false);
 assert.equal(result.recipe.commitments.signing.successor,original.recipe.commitments.signing.successor);
 const shared={reviewBytes,recipe:result.recipe,expectedRecipeSha256:result.recipeSha256};
 const db=deriveP6ConditionalPolicyFromReviewedRecipe({...shared,kind:"daily",baseBytes:dailyBytes,expectedBaseSha256:baseDigests.daily,laneFingerprintSha256:fp});
 const sb=deriveP6ConditionalPolicyFromReviewedRecipe({...shared,kind:"signing",baseBytes:signingBytes,expectedBaseSha256:baseDigests.signing});
 const tb=deriveP6ConditionalPolicyFromReviewedRecipe({...shared,kind:"transport",baseBytes:transportBytes,expectedBaseSha256:baseDigests.transport,derivedDailyBytes:db,derivedSigningBytes:sb});
 const policy=JSON.parse(db),old=JSON.parse(paired.privatePolicyBytes.daily),tr=deriveP6NativeT24PolicyTransition(policy);
 assert.deepEqual(sb,paired.privatePolicyBytes.signing);
 assert.deepEqual(policy.conditionalT24PermitReview,old.conditionalT24PermitReview);
 assert.deepEqual(policy.nativeLaterReview.conditionalT24Scope,old.nativeLaterReview.conditionalT24Scope);
 assert.equal(Object.hasOwn(policy.nativeLaterReview.conditionalT24Scope,"independentlyApprovedStandaloneProtocolSha256"),false);
 assert.deepEqual(policy.nativeLaterReview.dayAppendPolicy,old.nativeLaterReview.dayAppendPolicy);
 assert.equal(readP6StandaloneActivation(policy).previousPairedDailyPolicySha256,paired.dailySha256);
 assert.equal(tr.previousDailyPolicySha256,baseDigests.daily);
 assert.equal(matchesP6T24RegistryPolicyDigest({expectedT24PolicySha256:sha(db),nativeT24PolicyTransition:tr},{policySha256:paired.dailySha256,runDayIndex:14},true),true);
 assert.equal(matchesP6T24RegistryPolicyDigest({expectedT24PolicySha256:sha(db),nativeT24PolicyTransition:tr},{policySha256:paired.dailySha256,runDayIndex:14},false),true);
 assert.equal(matchesP6T24RegistryPolicyDigest({expectedT24PolicySha256:sha(db),nativeT24PolicyTransition:tr},{policySha256:paired.dailySha256,runDayIndex:15},false),false);
 assert.equal(matchesP6T24RegistryPolicyDigest({expectedT24PolicySha256:sha(db),nativeT24PolicyTransition:tr},{policySha256:paired.dailySha256,runDayIndex:4},true),false);
 assert.equal(matchesP6T24RegistryPolicyDigest({expectedT24PolicySha256:sha(db),nativeT24PolicyTransition:tr},{policySha256:paired.dailySha256,runDayIndex:15},true),false);
 assert.equal(matchesP6T24RegistryPolicyDigest({expectedT24PolicySha256:sha(db),nativeT24PolicyTransition:tr},{policySha256:baseDigests.daily,runDayIndex:4},false),true);
 assert.equal(p6StandaloneSourceApproved(policy,{runDayIndex:14,plannedRequestUtc:laterProspective.firstRequestUtc}),false);
 assert.equal(p6StandaloneSourceApproved(policy,{runDayIndex:15,plannedRequestUtc:observed}),false);
 assert.equal(p6StandaloneSourceApproved(policy,{runDayIndex:15,plannedRequestUtc:laterProspective.firstRequestUtc}),true);
 const tampered=structuredClone(policy);tampered.frameSha256=h("drift");
 assert.throws(()=>readP6StandaloneActivation(tampered),/STANDALONE_PROSPECTIVE_TRANSITION/);
 for(const wrong of [{custody:{...current,prospective:{...laterProspective,genesisAbsent:false}}},{custody:{...current,prospective:{...laterProspective,preparedQueryCount:1}}},
  {custody:{...current,observedDbClockUtc:laterProspective.preparationOpensUtc}},{dailyBytes:Buffer.concat([args.dailyBytes,Buffer.from(" ")])}]){
  assert.throws(()=>previewP6StandaloneSuccessorRecipe({...args,...wrong}),/HOLD_P6_CONDITIONAL_POLICY_CANDIDATE_/);
 }
 for(const wrong of [{...next,rightsSha256:h("changed rights")},{...next,protocolSha256:h("changed core protocol")},{...next,standaloneActivation:{...activation,firstRunDayIndex:5}}]){
  const bytes=buf(wrong);assert.throws(()=>previewP6StandaloneSuccessorRecipe({...args,reviewBytes:bytes,reviewSha256:sha(bytes)}),/STANDALONE_SUCCESSOR_SCOPE/);
 }
 const all={P6_NONPAID_DAILY_POLICY_BASE64:dailyBytes.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:baseDigests.daily,
  P6_NONPAID_SIGNING_POLICY_BASE64:signingBytes.toString("base64"),P6_NONPAID_SIGNING_POLICY_SHA256:baseDigests.signing,
  P6_NONPAID_TRANSPORT_TRUST_BASE64:transportBytes.toString("base64"),P6_NONPAID_TRANSPORT_TRUST_SHA256:baseDigests.transport,
  P6_PHASE5B_DERIVATION_LANE_FINGERPRINT_SHA256:fp,P6_PHASE5B_DERIVATION_EXECUTABLE_SHA:"c".repeat(40),
  GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:"c".repeat(40),
  GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",P6_NONPAID_SOURCE_CONFIRM:"VERIFY_FUTURE_CONDITIONAL_POLICY_CUSTODY_NO_PROVIDER",
  P6_PHASE5B_DERIVATION_APPROVAL_BASE64:activeApprovalBase64,P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64:reviewBytes.toString("base64"),
  P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256:reviewSha256};
 const full="scripts/v39_phase6_nonpaid_source_day_github_runtime_v39.mjs";
 const pv=deriveP6ConditionalRuntimeEnvironment(all,full);
 assert.equal(pv.env.P6_PHASE5B_STANDALONE_PREVIEW_ACTIVE_APPROVAL_BASE64,activeApprovalBase64);
 assert.equal(pv.env.P6_NONPAID_DAILY_POLICY_SHA256,paired.dailySha256);
 const stage={...all,P6_PHASE5B_DERIVATION_STAGED_APPROVAL_BASE64:approval(result,reviewBytes),P6_PHASE5B_CONDITIONAL_INSTALL_ACTION:CA.VERIFY_STAGED,
  P6_PHASE5B_CONDITIONAL_EXPECTED_CANDIDATE_SHA256:result.recipe.candidateCommitmentSha256,P6_PHASE5B_CONDITIONAL_REVIEW_PROTOCOL_SHA256:next.protocolSha256};
 const staged=deriveP6ConditionalRuntimeEnvironment(stage,full);
 assert.equal(staged.env.P6_NONPAID_DAILY_POLICY_SHA256,sha(db));assert.equal(staged.env.P6_NONPAID_TRANSPORT_TRUST_SHA256,sha(tb));
 assert.equal(staged.env.P6_PHASE5B_DERIVATION_READBACK_MODE,"INACTIVE_RECIPE");
 assert.equal(staged.env.P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256,undefined);
 assert.throws(()=>deriveP6ConditionalRuntimeEnvironment({...stage,P6_NONPAID_SOURCE_CONFIRM:"",GITHUB_EVENT_NAME:"schedule"},full),/DERIVATION_RUNTIME_SCOPE/);
});
