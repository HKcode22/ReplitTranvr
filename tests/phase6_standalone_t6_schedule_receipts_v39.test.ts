import {createHash,generateKeyPairSync} from "node:crypto";
import {describe,it,expect} from "vitest";
import {signP6StandaloneT6PreReceipt,signP6StandaloneT6PostReceipt,signP6StandaloneT6SourceFreezeReview,signP6StandaloneT6MissingT24Review,
 standaloneT6ReceiptSha256,issueP6StandaloneT6PreReceipt,requireP6StandaloneT6PreReviewResult,verifyP6StandaloneT6ConditionalPair,
 privateP6StandaloneT6PreReviewEnvelope,verifyP6StandaloneT6PreAndIndependentReviews,
 readP6StandaloneT6SchedulePolicy,
 type P6StandaloneT6SchedulePolicy,type P6StandaloneT6PreReceipt,type P6StandaloneT6PostReceipt,type P6StandaloneT6IndependentReview,
 type P6StandaloneT6IndependentReviews} from "../server/lib/disruption/phase6StandaloneT6ScheduleReceipts_v39";

const sha=(x:string|Buffer)=>createHash("sha256").update(x).digest("hex");
const t=(s:string)=>`2035-11-25T${s}:00.000Z`;
function fixture(){
 const a=generateKeyPairSync("ed25519"),b=generateKeyPairSync("ed25519"),c=generateKeyPairSync("ed25519");
 const fp=(k:typeof a.publicKey)=>sha(k.export({type:"spki",format:"der"}));
 const h=(x:string)=>sha(x);
 const p:P6StandaloneT6SchedulePolicy={schema:"v39.phase6.standalone-t6-conditional-schedule-policy.v1",reviewedCodeSha:"0123456789abcdef0123456789abcdef01234567",
  pairPolicy:{schema:"v39.phase5.conditional-schedule-pair-policy.v1",manifestSha256:h("manifest"),protocolSha256:h("protocol"),rightsSha256:h("rights"),effectiveUtc:t("04:00"),expiresUtc:"2035-11-26T00:00:00.000Z",
   preSignerSpkiSha256:fp(a.publicKey),postSignerSpkiSha256:fp(b.publicKey),endpoint:"PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN",approvedSeparateTier:true},
  standaloneNoT24ProtocolSha256:h("standalone protocol"),contractSha256:h("contract"),profileSha256:h("profile"),sourceFreezeReviewPolicySha256:h("source freeze policy"),
  missingT24ReviewPolicySha256:h("missing t24 policy"),independentReviewerSpkiSha256:fp(c.publicKey),
  researchExpiryUtc:"2035-11-30T00:00:00.000Z",firstRunDayIndex:1,lastRunDayIndex:4,independentSourceFreezeReviewRequired:true,
  independentT24MissingnessReviewRequired:true,physicalGateOutApproved:false,sourceMappingPersisted:false};
 const policyBytes=Buffer.from(JSON.stringify(p)),policySha256=sha(policyBytes),trust={policyBytes,expectedPolicySha256:policySha256,
  prePublicKeyPem:a.publicKey.export({type:"spki",format:"pem"}).toString(),postPublicKeyPem:b.publicKey.export({type:"spki",format:"pem"}).toString(),
  independentReviewerPublicKeyPem:c.publicKey.export({type:"spki",format:"pem"}).toString()};
 const common={schema:"v39.phase5.conditional-schedule-receipt.v1" as const,manifestSha256:p.pairPolicy.manifestSha256,protocolSha256:p.pairPolicy.protocolSha256,
  rightsSha256:p.pairPolicy.rightsSha256,runDayIndex:2,serviceKey:`leg:g5a:${h("service")}`,operatorFlightNumber:"SQ78",originIcao:"WSSS",destinationIcao:"YSSY",
  sourceBodySha256:h("pre body"),sourceAvailableUtc:t("05:00"),sourceExpiresUtc:t("23:00"),sourcePlannedUtc:t("04:50"),reviewedAtUtc:t("05:40"),
  scheduledDepartureUtc:t("12:00"),firstScheduledDepartureUtc:t("12:00"),horizon:"T-6h" as const,positiveOperatorUnique:true as const,nativeOperatingLegCertified:false as const};
 const pre:P6StandaloneT6PreReceipt={schema:"v39.phase6.standalone-t6-conditional-pre-review.v1",policySha256,
  t6OriginalPacketSha256:h("t6 original packet"),stage14TaskPacketSha256:h("stage14 task packet"),sourceFreezeReviewPolicySha256:p.sourceFreezeReviewPolicySha256,sourceFreezeReviewSha256:h("source freeze evidence"),
  missingT24ReviewPolicySha256:p.missingT24ReviewPolicySha256,missingT24ReviewSha256:h("missing t24 evidence"),missingT24ReviewAsOfUtc:t("05:30"),
  observation:{...common,lane:"PRE",sourceQueryId:"c23e4567-e89b-42d3-a456-426614174013",sourceResponseSha256:h("pre response"),
   preIssueReceiptSha256:null,preIssuedUtc:null,postReservationSha256:null}};
 const sourceFreezeReview:P6StandaloneT6IndependentReview={schema:"v39.phase6.standalone-t6-independent-review.v1",policySha256,kind:"SOURCE_FREEZE",
  reviewPolicySha256:pre.sourceFreezeReviewPolicySha256,artifactSha256:pre.sourceFreezeReviewSha256,t6OriginalPacketSha256:pre.t6OriginalPacketSha256,stage14TaskPacketSha256:pre.stage14TaskPacketSha256,
  manifestSha256:pre.observation.manifestSha256,runDayIndex:pre.observation.runDayIndex,sourceQueryIdSha256:h(pre.observation.sourceQueryId),reviewedAtUtc:t("05:20")};
 const missingT24Review:P6StandaloneT6IndependentReview={schema:"v39.phase6.standalone-t6-independent-review.v1",policySha256,kind:"T24_MISSINGNESS",
  reviewPolicySha256:pre.missingT24ReviewPolicySha256,artifactSha256:pre.missingT24ReviewSha256,t6OriginalPacketSha256:pre.t6OriginalPacketSha256,stage14TaskPacketSha256:pre.stage14TaskPacketSha256,
  manifestSha256:pre.observation.manifestSha256,runDayIndex:pre.observation.runDayIndex,sourceQueryIdSha256:h(pre.observation.sourceQueryId),reviewedAtUtc:t("05:30")};
 const independentReviews:P6StandaloneT6IndependentReviews={sourceFreezeWire:signP6StandaloneT6SourceFreezeReview(trust,sourceFreezeReview,c.privateKey,t("05:20")),
  missingT24Wire:signP6StandaloneT6MissingT24Review(trust,missingT24Review,c.privateKey,t("05:30"))};
 const preWire=signP6StandaloneT6PreReceipt(trust,pre,a.privateKey,t("05:40"));
 const commit={receiptSha256:h("actual pre commit receipt"),issuedAtUtc:t("05:45")};
 const committedPostScopeSha256=h("committed post scope");
 const post:P6StandaloneT6PostReceipt={schema:"v39.phase6.standalone-t6-conditional-post-review.v1",policySha256,
  preReviewSha256:standaloneT6ReceiptSha256(preWire),t6OriginalPacketSha256:pre.t6OriginalPacketSha256,stage14TaskPacketSha256:pre.stage14TaskPacketSha256,
  sourceFreezeReviewPolicySha256:pre.sourceFreezeReviewPolicySha256,sourceFreezeReviewSha256:pre.sourceFreezeReviewSha256,
  missingT24ReviewPolicySha256:pre.missingT24ReviewPolicySha256,missingT24ReviewSha256:pre.missingT24ReviewSha256,
  committedPostScopeSha256,preAnchorSha256:h("pre anchor"),fragmentsSha256:h("pre fragments"),
  observation:{...common,lane:"POST",sourceQueryId:"c23e4567-e89b-42d3-a456-426614174014",sourceResponseSha256:h("post response"),sourceBodySha256:h("post body"),
   sourceAvailableUtc:t("13:55"),sourceExpiresUtc:"2035-11-26T12:30:00.000Z",sourcePlannedUtc:t("13:50"),reviewedAtUtc:t("14:00"),scheduledDepartureUtc:t("12:25"),
   preIssueReceiptSha256:commit.receiptSha256,preIssuedUtc:commit.issuedAtUtc,postReservationSha256:h("post reservation")}};
 const postWire=signP6StandaloneT6PostReceipt(trust,preWire,post,commit,committedPostScopeSha256,independentReviews,b.privateKey,t("14:00"));
 return {p,policySha256,trust,pre,post,preWire,postWire,commit,committedPostScopeSha256,independentReviews,sourceFreezeReview,missingT24Review,a,b,c};
}

describe("S012 standalone T6 signed conditional receipts",()=>{
 it("binds separate PRE/POST and independent source/missing-T24 reviewers without a T24 witness",()=>{
  const f=fixture(),out=verifyP6StandaloneT6ConditionalPair(f.trust,{preWire:f.preWire,postWire:f.postWire,commit:f.commit,committedPostScopeSha256:f.committedPostScopeSha256,independentReviews:f.independentReviews},t("14:01"));
  const issuedPre=issueP6StandaloneT6PreReceipt(f.trust,f.pre,f.independentReviews,f.a.privateKey,t("05:40"));
  requireP6StandaloneT6PreReviewResult(issuedPre);
  expect(issuedPre.status).toBe("STANDALONE_T6_PRE_AND_INDEPENDENT_REVIEWS_VERIFIED_NOT_STORED");
  expect(issuedPre.databaseWrites).toBe(0);
  expect(Object.keys(issuedPre)).not.toContain("privatePreWire");
  expect(()=>requireP6StandaloneT6PreReviewResult({...issuedPre})).toThrow(/VERIFIED_PRE_REVIEW_RESULT_REQUIRED/);
  expect(out).toMatchObject({status:"OBSERVED_REVISION_GE_15_MIN",conditionalTierOnly:true,physicalGateOutCertified:false,
   trainingPublicationAuthorized:false,providerCalls:0,databaseWrites:0,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED"});
  expect(out.privatePrimaryBinaryOutcome).toBe(1);
  expect(JSON.stringify(out)).not.toContain("privatePrimaryBinaryOutcome");
  expect(Object.isFrozen(out.privatePreReceipt)).toBe(true);
  expect(Object.isFrozen(out.privatePreReceipt.observation)).toBe(true);
  expect(Object.isFrozen(out.privateIndependentReviews)).toBe(true);
  expect(out.privateIndependentReviews.sourceFreeze.kind).toBe("SOURCE_FREEZE");
  expect(out.privateIndependentReviews.missingT24.kind).toBe("T24_MISSINGNESS");
  expect(Reflect.set(out.privatePostReceipt.observation,"sourceResponseSha256",sha("mutated"))).toBe(false);
  expect(Object.keys(JSON.parse(Buffer.from(f.preWire.bodyBase64,"base64").toString("utf8")).observation)).not.toContain("t24WitnessReceiptSha256");
  expect(JSON.stringify(out)).not.toMatch(/SQ78|serviceKey|scheduledRevisionMinutes/);
 });
 it("round-trips only signed standalone review wires across the protected process boundary",()=>{
  const f=fixture(),issued=issueP6StandaloneT6PreReceipt(f.trust,f.pre,f.independentReviews,f.a.privateKey,t("05:40")),
   envelope=privateP6StandaloneT6PreReviewEnvelope(issued),transported=JSON.parse(JSON.stringify(envelope)),
   reverified=verifyP6StandaloneT6PreAndIndependentReviews(f.trust,transported,t("14:01"));
  requireP6StandaloneT6PreReviewResult(reverified);
  expect(Object.keys(envelope).sort()).toEqual(["independentReviews","preWire"]);
  expect(Object.keys(envelope.independentReviews).sort()).toEqual(["missingT24Wire","sourceFreezeWire"]);
  expect(JSON.stringify(envelope)).not.toContain("privatePreReceipt");
  expect(reverified.privatePreReceipt.stage14TaskPacketSha256).toBe(f.pre.stage14TaskPacketSha256);
  expect(reverified.privateIndependentReviews.sourceFreeze.kind).toBe("SOURCE_FREEZE");
  expect(reverified.privateIndependentReviews.missingT24.kind).toBe("T24_MISSINGNESS");
  const altered={...transported,independentReviews:{...transported.independentReviews,missingT24Wire:transported.independentReviews.sourceFreezeWire}};
  expect(()=>verifyP6StandaloneT6PreAndIndependentReviews(f.trust,altered,t("14:01"))).toThrow(/SIGNATURE/);
  expect(()=>privateP6StandaloneT6PreReviewEnvelope({...issued})).toThrow(/VERIFIED_PRE_REVIEW_RESULT_REQUIRED/);
 });
 it("preserves an observed sub-threshold schedule update as a true zero",()=>{
  const f=fixture(),post={...f.post,observation:{...f.post.observation,scheduledDepartureUtc:t("12:14")}};
  const postWire=signP6StandaloneT6PostReceipt(f.trust,f.preWire,post,f.commit,f.committedPostScopeSha256,f.independentReviews,f.b.privateKey,t("14:00"));
  const out=verifyP6StandaloneT6ConditionalPair(f.trust,{preWire:f.preWire,postWire,commit:f.commit,committedPostScopeSha256:f.committedPostScopeSha256,independentReviews:f.independentReviews},t("14:01"));
  expect(out.status).toBe("OBSERVED_REVISION_LT_15_MIN");expect(out.privatePrimaryBinaryOutcome).toBe(0);
 });
 it("rejects a different missing-T24 review, source baseline, commit, or wire signature",()=>{
  const f=fixture();
  expect(()=>signP6StandaloneT6PostReceipt(f.trust,f.preWire,{...f.post,missingT24ReviewSha256:sha("different missingness claim")},f.commit,
   f.committedPostScopeSha256,f.independentReviews,f.b.privateKey,t("14:00"))).toThrow(/PAIR_BINDING/);
  expect(()=>signP6StandaloneT6PostReceipt(f.trust,f.preWire,{...f.post,stage14TaskPacketSha256:sha("different stage14 packet")},f.commit,
   f.committedPostScopeSha256,f.independentReviews,f.b.privateKey,t("14:00"))).toThrow(/PAIR_BINDING/);
  expect(()=>verifyP6StandaloneT6ConditionalPair(f.trust,{preWire:f.preWire,postWire:f.postWire,commit:{...f.commit,receiptSha256:sha("different commit")},committedPostScopeSha256:f.committedPostScopeSha256,independentReviews:f.independentReviews},t("14:01"))).toThrow(/PAIR_BINDING/);
  expect(()=>signP6StandaloneT6PreReceipt(f.trust,{...f.pre,sourceFreezeReviewPolicySha256:sha("wrong policy")} as any,f.a.privateKey,t("05:40"))).toThrow(/PRE_REVIEW_SCOPE/);
 });
 it("rejects a T24 witness field and T24 evidence attested before its natural cutoff",()=>{
  const f=fixture(),withWitness={...f.pre,observation:{...f.pre.observation,t24WitnessReceiptSha256:sha("fabricated witness")}};
  expect(()=>signP6StandaloneT6PreReceipt(f.trust,withWitness as any,f.a.privateKey,t("05:40"))).toThrow(/OBSERVATION_SHAPE/);
  expect(()=>signP6StandaloneT6PreReceipt(f.trust,{...f.pre,missingT24ReviewAsOfUtc:"2035-11-24T11:00:00.000Z"} as any,f.a.privateKey,t("05:40"))).toThrow(/PRE_REVIEW_SCOPE/);
  expect(()=>signP6StandaloneT6PreReceipt(f.trust,f.pre,f.b.privateKey,t("05:40"))).toThrow(/SIGNER_PIN/);
 });
 it("requires distinct reviewer keys and source-bound attestations before PRE",()=>{
  const f=fixture();
  const aliasedPolicy={...f.p,independentReviewerSpkiSha256:f.p.pairPolicy.preSignerSpkiSha256},aliasedBytes=Buffer.from(JSON.stringify(aliasedPolicy));
  expect(()=>readP6StandaloneT6SchedulePolicy(aliasedBytes,sha(aliasedBytes))).toThrow(/EXACT_STANDALONE_POLICY/);
  for(const protocol of [undefined,f.p.pairPolicy.protocolSha256,"malformed"]){
   const bytes=Buffer.from(JSON.stringify({...f.p,standaloneNoT24ProtocolSha256:protocol}));
   expect(()=>readP6StandaloneT6SchedulePolicy(bytes,sha(bytes))).toThrow(/EXACT_STANDALONE_POLICY/);
  }
  expect(()=>signP6StandaloneT6SourceFreezeReview(f.trust,f.sourceFreezeReview,f.a.privateKey,t("05:20"))).toThrow(/SIGNER_PIN/);
  expect(()=>signP6StandaloneT6MissingT24Review(f.trust,f.missingT24Review,f.b.privateKey,t("05:30"))).toThrow(/SIGNER_PIN/);
  const late={...f.missingT24Review,reviewedAtUtc:t("05:41")};
  const lateReviews={...f.independentReviews,missingT24Wire:signP6StandaloneT6MissingT24Review(f.trust,late,f.c.privateKey,t("05:41"))};
  expect(()=>verifyP6StandaloneT6ConditionalPair(f.trust,{preWire:f.preWire,postWire:f.postWire,commit:f.commit,committedPostScopeSha256:f.committedPostScopeSha256,independentReviews:lateReviews},t("14:01"))).toThrow(/MISSING_T24_REVIEW_CLOCK/);
  const tampered={...f.independentReviews,sourceFreezeWire:{...f.independentReviews.sourceFreezeWire,signatureBase64:f.independentReviews.missingT24Wire.signatureBase64}};
  expect(()=>verifyP6StandaloneT6ConditionalPair(f.trust,{preWire:f.preWire,postWire:f.postWire,commit:f.commit,committedPostScopeSha256:f.committedPostScopeSha256,independentReviews:tampered},t("14:01"))).toThrow(/SIGNATURE/);
  const wrongArtifact={...f.sourceFreezeReview,artifactSha256:sha("different source freeze artifact")};
  const rebound={...f.independentReviews,sourceFreezeWire:signP6StandaloneT6SourceFreezeReview(f.trust,wrongArtifact,f.c.privateKey,t("05:20"))};
  expect(()=>verifyP6StandaloneT6ConditionalPair(f.trust,{preWire:f.preWire,postWire:f.postWire,commit:f.commit,committedPostScopeSha256:f.committedPostScopeSha256,independentReviews:rebound},t("14:01"))).toThrow(/INDEPENDENT_REVIEW_BINDING/);
  expect(()=>verifyP6StandaloneT6ConditionalPair(f.trust,{preWire:f.preWire,postWire:f.postWire,commit:f.commit,committedPostScopeSha256:f.committedPostScopeSha256} as any,t("14:01"))).toThrow(/PAIR_SHAPE/);
 });
});
