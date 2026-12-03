import {createHash,generateKeyPairSync} from "node:crypto";
import {describe,it,expect} from "vitest";
import {signP6StandaloneT6PreReceipt,signP6StandaloneT6PostReceipt,standaloneT6ReceiptSha256,verifyP6StandaloneT6ConditionalPair,
 type P6StandaloneT6SchedulePolicy,type P6StandaloneT6PreReceipt,type P6StandaloneT6PostReceipt} from "../server/lib/disruption/phase6StandaloneT6ScheduleReceipts_v39";

const sha=(x:string|Buffer)=>createHash("sha256").update(x).digest("hex");
const t=(s:string)=>`2035-11-25T${s}:00.000Z`;
function fixture(){
 const a=generateKeyPairSync("ed25519"),b=generateKeyPairSync("ed25519");
 const fp=(k:typeof a.publicKey)=>sha(k.export({type:"spki",format:"der"}));
 const h=(x:string)=>sha(x);
 const p:P6StandaloneT6SchedulePolicy={schema:"v39.phase6.standalone-t6-conditional-schedule-policy.v1",reviewedCodeSha:"0123456789abcdef0123456789abcdef01234567",
  pairPolicy:{schema:"v39.phase5.conditional-schedule-pair-policy.v1",manifestSha256:h("manifest"),protocolSha256:h("protocol"),rightsSha256:h("rights"),effectiveUtc:t("04:00"),expiresUtc:"2035-11-26T00:00:00.000Z",
   preSignerSpkiSha256:fp(a.publicKey),postSignerSpkiSha256:fp(b.publicKey),endpoint:"PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN",approvedSeparateTier:true},
  contractSha256:h("contract"),profileSha256:h("profile"),sourceFreezeReviewPolicySha256:h("source freeze policy"),missingT24ReviewPolicySha256:h("missing t24 policy"),
  researchExpiryUtc:"2035-11-30T00:00:00.000Z",firstRunDayIndex:1,lastRunDayIndex:4,independentSourceFreezeReviewRequired:true,
  independentT24MissingnessReviewRequired:true,physicalGateOutApproved:false,sourceMappingPersisted:false};
 const policyBytes=Buffer.from(JSON.stringify(p)),policySha256=sha(policyBytes),trust={policyBytes,expectedPolicySha256:policySha256,
  prePublicKeyPem:a.publicKey.export({type:"spki",format:"pem"}).toString(),postPublicKeyPem:b.publicKey.export({type:"spki",format:"pem"}).toString()};
 const common={schema:"v39.phase5.conditional-schedule-receipt.v1" as const,manifestSha256:p.pairPolicy.manifestSha256,protocolSha256:p.pairPolicy.protocolSha256,
  rightsSha256:p.pairPolicy.rightsSha256,runDayIndex:2,serviceKey:`leg:g5a:${h("service")}`,operatorFlightNumber:"SQ78",originIcao:"WSSS",destinationIcao:"YSSY",
  sourceBodySha256:h("pre body"),sourceAvailableUtc:t("05:00"),sourceExpiresUtc:t("23:00"),sourcePlannedUtc:t("04:50"),reviewedAtUtc:t("05:04"),
  scheduledDepartureUtc:t("12:00"),firstScheduledDepartureUtc:t("12:00"),horizon:"T-6h" as const,positiveOperatorUnique:true as const,nativeOperatingLegCertified:false as const};
 const pre:P6StandaloneT6PreReceipt={schema:"v39.phase6.standalone-t6-conditional-pre-review.v1",policySha256,
  t6OriginalPacketSha256:h("t6 original packet"),sourceFreezeReviewPolicySha256:p.sourceFreezeReviewPolicySha256,sourceFreezeReviewSha256:h("source freeze evidence"),
  missingT24ReviewPolicySha256:p.missingT24ReviewPolicySha256,missingT24ReviewSha256:h("missing t24 evidence"),missingT24ReviewAsOfUtc:t("05:30"),
  observation:{...common,lane:"PRE",sourceQueryId:"c23e4567-e89b-42d3-a456-426614174013",sourceResponseSha256:h("pre response"),
   preIssueReceiptSha256:null,preIssuedUtc:null,postReservationSha256:null}};
 const preWire=signP6StandaloneT6PreReceipt(trust,pre,a.privateKey,t("05:04"));
 const commit={receiptSha256:h("actual pre commit receipt"),issuedAtUtc:t("05:05")};
 const committedPostScopeSha256=h("committed post scope");
 const post:P6StandaloneT6PostReceipt={schema:"v39.phase6.standalone-t6-conditional-post-review.v1",policySha256,
  preReviewSha256:standaloneT6ReceiptSha256(preWire),t6OriginalPacketSha256:pre.t6OriginalPacketSha256,
  sourceFreezeReviewPolicySha256:pre.sourceFreezeReviewPolicySha256,sourceFreezeReviewSha256:pre.sourceFreezeReviewSha256,
  missingT24ReviewPolicySha256:pre.missingT24ReviewPolicySha256,missingT24ReviewSha256:pre.missingT24ReviewSha256,
  committedPostScopeSha256,preAnchorSha256:h("pre anchor"),fragmentsSha256:h("pre fragments"),
  observation:{...common,lane:"POST",sourceQueryId:"c23e4567-e89b-42d3-a456-426614174014",sourceResponseSha256:h("post response"),sourceBodySha256:h("post body"),
   sourceAvailableUtc:t("13:55"),sourceExpiresUtc:"2035-11-26T12:30:00.000Z",sourcePlannedUtc:t("13:50"),reviewedAtUtc:t("14:00"),scheduledDepartureUtc:t("12:25"),
   preIssueReceiptSha256:commit.receiptSha256,preIssuedUtc:commit.issuedAtUtc,postReservationSha256:h("post reservation")}};
 const postWire=signP6StandaloneT6PostReceipt(trust,preWire,post,commit,committedPostScopeSha256,b.privateKey,t("14:00"));
 return {p,policySha256,trust,pre,post,preWire,postWire,commit,committedPostScopeSha256,a,b};
}

describe("S012 standalone T6 signed conditional receipts",()=>{
 it("binds separate PRE and POST signers, committed T6, and independently reviewed missing T24 without a witness",()=>{
  const f=fixture(),out=verifyP6StandaloneT6ConditionalPair(f.trust,{preWire:f.preWire,postWire:f.postWire,commit:f.commit,committedPostScopeSha256:f.committedPostScopeSha256},t("14:01"));
  expect(out).toMatchObject({status:"OBSERVED_REVISION_GE_15_MIN",conditionalTierOnly:true,physicalGateOutCertified:false,
   trainingPublicationAuthorized:false,providerCalls:0,databaseWrites:0,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED"});
  expect(out.privatePrimaryBinaryOutcome).toBe(1);
  expect(JSON.stringify(out)).not.toContain("privatePrimaryBinaryOutcome");
  expect(Object.isFrozen(out.privatePreReceipt)).toBe(true);
  expect(Object.isFrozen(out.privatePreReceipt.observation)).toBe(true);
  expect(Reflect.set(out.privatePostReceipt.observation,"sourceResponseSha256",sha("mutated"))).toBe(false);
  expect(Object.keys(JSON.parse(Buffer.from(f.preWire.bodyBase64,"base64").toString("utf8")).observation)).not.toContain("t24WitnessReceiptSha256");
  expect(JSON.stringify(out)).not.toMatch(/SQ78|serviceKey|scheduledRevisionMinutes/);
 });
 it("preserves an observed sub-threshold schedule update as a true zero",()=>{
  const f=fixture(),post={...f.post,observation:{...f.post.observation,scheduledDepartureUtc:t("12:14")}};
  const postWire=signP6StandaloneT6PostReceipt(f.trust,f.preWire,post,f.commit,f.committedPostScopeSha256,f.b.privateKey,t("14:00"));
  const out=verifyP6StandaloneT6ConditionalPair(f.trust,{preWire:f.preWire,postWire,commit:f.commit,committedPostScopeSha256:f.committedPostScopeSha256},t("14:01"));
  expect(out.status).toBe("OBSERVED_REVISION_LT_15_MIN");expect(out.privatePrimaryBinaryOutcome).toBe(0);
 });
 it("rejects a different missing-T24 review, source baseline, commit, or wire signature",()=>{
  const f=fixture();
  expect(()=>signP6StandaloneT6PostReceipt(f.trust,f.preWire,{...f.post,missingT24ReviewSha256:sha("different missingness claim")},f.commit,
   f.committedPostScopeSha256,f.b.privateKey,t("14:00"))).toThrow(/PAIR_BINDING/);
  expect(()=>verifyP6StandaloneT6ConditionalPair(f.trust,{preWire:f.preWire,postWire:f.postWire,commit:{...f.commit,receiptSha256:sha("different commit")},committedPostScopeSha256:f.committedPostScopeSha256},t("14:01"))).toThrow(/PAIR_BINDING/);
  expect(()=>signP6StandaloneT6PreReceipt(f.trust,{...f.pre,sourceFreezeReviewPolicySha256:sha("wrong policy")} as any,f.a.privateKey,t("05:04"))).toThrow(/PRE_REVIEW_SCOPE/);
 });
 it("rejects a T24 witness field and T24 evidence attested before its natural cutoff",()=>{
  const f=fixture(),withWitness={...f.pre,observation:{...f.pre.observation,t24WitnessReceiptSha256:sha("fabricated witness")}};
  expect(()=>signP6StandaloneT6PreReceipt(f.trust,withWitness as any,f.a.privateKey,t("05:04"))).toThrow(/OBSERVATION_SHAPE/);
  expect(()=>signP6StandaloneT6PreReceipt(f.trust,{...f.pre,missingT24ReviewAsOfUtc:"2035-11-24T11:00:00.000Z"} as any,f.a.privateKey,t("05:04"))).toThrow(/PRE_REVIEW_SCOPE/);
  expect(()=>signP6StandaloneT6PreReceipt(f.trust,f.pre,f.b.privateKey,t("05:04"))).toThrow(/SIGNER_PIN/);
 });
});
