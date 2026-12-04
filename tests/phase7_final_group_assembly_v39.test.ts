import {describe,it,expect} from "vitest";
import {createHash,randomUUID,generateKeyPairSync,sign} from "node:crypto";
import {verifyPhase7SignedPostSettlement,phase7PostFragmentsDigest} from "../server/lib/disruption/phase7SignedPostReview_v39";
import type {P6PostCommittedScope,P6PostPreservationAnchor} from "../server/lib/disruption/phase6ActualPostOutcomeObservability_v39";
import {assemblePhase7FinalGroupCandidate,P7_ABSENT_PRE_PLACEHOLDER,P7_CANCELLED_SEPARATE_OUTCOME,P7_NO_VERIFIED_LABEL,type Phase7StoredPreFragment} from "../server/lib/disruption/phase7FinalGroupAssembly_v39";
import {buildPhase7DerivedReleasePacket} from "../server/lib/disruption/phase7DerivedReleaseWriter_v39";
import {prepareP7StandaloneT6ConditionalPreDraft,prepareP7StandaloneT6ConditionalBundle,validateP7ConditionalScheduleBundle,validateP7StandaloneT6ConditionalBundle} from "../server/lib/disruption/phase7ConditionalScheduleSettlement_v39";
import {signP6StandaloneT6PreReceipt,signP6StandaloneT6PostReceipt,signP6StandaloneT6SourceFreezeReview,signP6StandaloneT6MissingT24Review,verifyP6StandaloneT6ConditionalPair,standaloneT6ReceiptSha256,
 type P6StandaloneT6SchedulePolicy,type P6StandaloneT6PreReceipt,type P6StandaloneT6PostReceipt,type P6StandaloneT6IndependentReview} from "../server/lib/disruption/phase6StandaloneT6ScheduleReceipts_v39";
import {hashPhase7DerivedReleasePacket} from "../server/lib/disruption/phase6DerivedTrainingReleasePacket_v39";
import {hashPhase7DurableCandidate,validateDurableDerivedBundle,type Phase7DurableDerivedBundle,type Phase7DurableBundleApproval} from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
import type {Phase7DerivedReleaseContract,Phase6ReleaseHorizon} from "../server/lib/disruption/phase6DerivedTrainingReleaseContract_v39";
import type {Phase7ReviewedTransformationProfile} from "../server/lib/disruption/phase7ReviewedSourceTransformation_v39";
import type {P5EGateOutFirstCycleInput} from "../server/lib/disruption/phase5AmendmentEGateOutDelayLabel_v39";
const sha=(x:string)=>createHash("sha256").update(x).digest("hex");
const shared={version:"v01",featureDictionarySha256:sha("dictionary"),termsReviewSha256:sha("terms"),derivedWorkReviewSha256:sha("derived")};
const contract:Phase7DerivedReleaseContract={schema:"v39.phase6.phase7-derived-release-contract.v2",...shared,sourceToReleaseMappingExpiryHours:24,researchExpiryUtc:"2027-12-31T00:00:00.000Z",cohortBucketCount:31,features:[{name:"context_bin",bucketCount:3,fieldClass:"approved_derived",transformEvidenceSha256:sha("feature"),nonReconstructable:true}],labels:[{name:"delay_bin",bucketCount:4,fieldClass:"approved_derived",transformEvidenceSha256:sha("label"),nonReconstructable:true}],allowedHorizons:["T-24h","T-6h","T-90m"]};
const profile:Phase7ReviewedTransformationProfile={schema:"v39.phase7.reviewed-source-transformation.v1",...shared,mappingExpiryHours:24,approvedForUse:true,fields:[{sourceField:"airport_congestion_1h",outputField:"context_bin",role:"feature",kind:"numeric_threshold_bucket",bucketCount:3,boundaries:[1,4],categories:null,transformEvidenceSha256:sha("feature"),nonReconstructable:true},{sourceField:"gate_out_delay_minutes",outputField:"delay_bin",role:"label",kind:"numeric_threshold_bucket",bucketCount:4,boundaries:[0,15,60],categories:null,transformEvidenceSha256:sha("label"),nonReconstructable:true}]};
const groupId=randomUUID(),now="2026-11-22T08:00:00.000Z",scope={groupId,associationReviewSha256:sha("synthetic group review"),outcomeReviewSha256:sha("synthetic outcome review"),groupSettlementDue:true};
const pre=(horizon:Phase6ReleaseHorizon):Phase7StoredPreFragment=>{
 const packet=buildPhase7DerivedReleasePacket(contract,[{horizon,cohortBucket:0,split:"train",featureBuckets:{context_bin:1},labelBuckets:{delay_bin:null},missingness:{context_bin:false,delay_bin:true},qualityFlags:0,censoring:"not_due"}]);
 return {groupId,contractSha256:hashPhase7DurableCandidate(contract),profileSha256:hashPhase7DurableCandidate(profile),packetSha256:hashPhase7DerivedReleasePacket(packet),packet};
};
function outcome(horizon:Phase6ReleaseHorizon):P5EGateOutFirstCycleInput{
 const issued=horizon==="T-24h"?"2026-11-21T06:00:00.000Z":horizon==="T-6h"?"2026-11-22T00:00:00.000Z":"2026-11-22T04:30:00.000Z";
 return {schema:"v39.phase5.amendment-e-gateout-first-cycle-candidate.v1",frozenSourceOriginalSha256:sha("synthetic original"),flightInstanceId:"leg:synthetic:one",horizon,selectedNativeTUtc:"2026-11-22T06:00:00.000Z",preIssuedAtUtc:issued,originalSourceAvailableAtUtc:new Date(Date.parse(issued)-1000).toISOString(),operatingLegIdentityExternallyVerified:true,scheduled:{utc:"2026-11-22T06:00:00.000Z",milestone:"SCHEDULED_GATE_OUT",externallyVerifiedGateOutMeaning:true,evidenceSha256:sha("synthetic exact schedule")},outcome:{operation:"OPERATED",event:"ACTUAL_GATE_OUT",actualUtc:"2026-11-22T05:56:15.000Z",firstAvailableAtUtc:"2026-11-22T06:15:00.000Z",externallyVerifiedActualOnly:true,evidenceSha256:sha("synthetic exact actual"),recoveryGraceElapsed:true}};
}
describe("final group assembly preserves actual PRE IDs and conditional primary denominator",()=>{
 it("retains T6-only numerical primary without inventing T24/T90 observations",()=>{
  const f=pre("T-6h"),a=assemblePhase7FinalGroupCandidate(contract,profile,[f],{...scope,evidence:{"T-6h":outcome("T-6h")}},now);
  expect(a.packet.packetId).toBe(groupId);
  expect(a.packet.rows[1].releaseRowId).toBe(f.packet.rows[0].releaseRowId);
  expect(a.packet.rows[1].featureBuckets).toEqual(f.packet.rows[0].featureBuckets);
  expect(a.continuous.rows[0].value).toBe(-3.75);
  expect(a.packet.rows[1].labelBuckets).toEqual({delay_bin:0});
  expect(a.denominator).toMatchObject({primaryPrePresent:true,primaryNumeric:true,pairedT6T90Numerical:false,t24ComparatorNumerical:false});
  for(const r of [a.packet.rows[0],a.packet.rows[2]]){expect(r.qualityFlags&P7_ABSENT_PRE_PLACEHOLDER).toBe(P7_ABSENT_PRE_PLACEHOLDER);expect(r.censoring).toBe("missing");expect(r.featureBuckets.context_bin).toBeNull();}
  expect(a.association.approvedForUse).toBe(false);
  expect(JSON.stringify(a)).not.toMatch(/leg:synthetic|2026-11-22|synthetic original/);
  // Separate synthetic review tests compatibility with the existing sink.
  const b:Phase7DurableDerivedBundle={schema:"v39.phase7.durable-derived-bundle.v1",packet:a.packet,paired:{...a.association,schema:"v39.phase7.paired-derived-association-reviewed.v1",approvedForUse:true},continuous:a.continuous};
  const review:Phase7DurableBundleApproval={schema:"v39.phase7.durable-derived-bundle-independent-review.v1",contractSha256:hashPhase7DurableCandidate(contract),bundleSha256:hashPhase7DurableCandidate(b),sourceParityReviewSha256:sha("synthetic parity"),reconstructionReviewSha256:sha("synthetic reconstruction"),fieldReviewSha256:sha("synthetic field"),associationReviewSha256:scope.associationReviewSha256,continuousTargetReviewSha256:sha("synthetic target review"),approvedForDurableStorage:true,sourceMappingPersisted:false,minTargetMinutes:-60,maxTargetMinutes:1440};
  expect(validateDurableDerivedBundle(contract,b,review,new Date(now)).rowCount).toBe(3);
 });
 it("does not manufacture a T6 label from T90 when primary PRE was absent",()=>{
  const a=assemblePhase7FinalGroupCandidate(contract,profile,[pre("T-90m")],{...scope,evidence:{"T-90m":outcome("T-90m")}},now);
  expect(a.denominator.primaryPrePresent).toBe(false);expect(a.continuous.rows[0].value).toBeNull();expect(a.continuous.rows[0].censoring).toBe("missing");
 });
 it("censors runway proxy and records cancellation separately",()=>{
  const f=pre("T-6h"),e=outcome("T-6h");
  const runway={...e,outcome:{...e.outcome,event:"ACTUAL_WHEELS_OFF" as const}};
  expect(assemblePhase7FinalGroupCandidate(contract,profile,[f],{...scope,evidence:{"T-6h":runway}},now).continuous.rows[0].value).toBeNull();
  const cancelled={...e,outcome:{...e.outcome,operation:"CONFIRMED_CANCELLED" as const,event:"NO_EVENT" as const,actualUtc:null}};
  const a=assemblePhase7FinalGroupCandidate(contract,profile,[f],{...scope,evidence:{"T-6h":cancelled}},now);
  expect(a.packet.rows[1].qualityFlags&P7_CANCELLED_SEPARATE_OUTCOME).toBe(P7_CANCELLED_SEPARATE_OUTCOME);
  expect(a.continuous.rows[0].value).toBeNull();
 });
 it("rejects malformed database group identifiers before assembly",()=>{
  const f=pre("T-6h");
  for(const groupId of ["not-a-uuid","00000000-0000-1000-8000-000000000000","00000000-0000-4000-0000-000000000000"]){
   expect(()=>assemblePhase7FinalGroupCandidate(contract,profile,[{...f,groupId}],{...scope,groupId,evidence:{}},now)).toThrow("PHASE7_FINAL_GROUP_REJECTED:scope");
  }
 });
 it("rejects duplicate/different groups, future outcomes, mismatched legs, absent-horizon evidence and early finalization",()=>{
  const f=pre("T-6h"),t=pre("T-90m"),e=outcome("T-6h"),q=outcome("T-90m");
  expect(()=>assemblePhase7FinalGroupCandidate(contract,profile,[f,f],{...scope,evidence:{}},now)).toThrow();
  expect(()=>assemblePhase7FinalGroupCandidate(contract,profile,[f,{...t,groupId:randomUUID()}],{...scope,evidence:{}},now)).toThrow();
  expect(()=>assemblePhase7FinalGroupCandidate(contract,profile,[f],{...scope,evidence:{"T-6h":{...e,outcome:{...e.outcome,firstAvailableAtUtc:"2026-11-22T08:00:00.001Z"}}}},now)).toThrow();
  expect(()=>assemblePhase7FinalGroupCandidate(contract,profile,[f,t],{...scope,evidence:{"T-6h":e,"T-90m":{...q,flightInstanceId:"leg:synthetic:other"}}},now)).toThrow();
  expect(()=>assemblePhase7FinalGroupCandidate(contract,profile,[f],{...scope,evidence:{"T-90m":q}},now)).toThrow();
  expect(()=>assemblePhase7FinalGroupCandidate(contract,profile,[f],{...scope,groupSettlementDue:false,evidence:{}},now)).toThrow();
 });
});

describe("independent exact POST settlement wire (synthetic signer only)",()=>{
 it("authenticates binding and reproducible bytes, rejects wrong source/group/signature/time",()=>{
  const fragment=pre("T-6h"),e=outcome("T-6h"),s={...scope,evidence:{"T-6h":e}};
  const ids={continuousPacketId:randomUUID(),missingPreRows:{"T-24h":randomUUID(),"T-90m":randomUUID()}};
  const a=assemblePhase7FinalGroupCandidate(contract,profile,[fragment],s,now,ids);
  expect(assemblePhase7FinalGroupCandidate(contract,profile,[fragment],s,now,ids)).toEqual(a);
  expect(()=>assemblePhase7FinalGroupCandidate(contract,profile,[fragment],s,now,{...ids,continuousPacketId:fragment.packet.rows[0].releaseRowId})).toThrow("reviewer-opaque-ids");
  const b:Phase7DurableDerivedBundle={schema:"v39.phase7.durable-derived-bundle.v1",packet:a.packet,paired:{...a.association,schema:"v39.phase7.paired-derived-association-reviewed.v1",approvedForUse:true},continuous:a.continuous};
  const approval:Phase7DurableBundleApproval={schema:"v39.phase7.durable-derived-bundle-independent-review.v1",contractSha256:hashPhase7DurableCandidate(contract),bundleSha256:hashPhase7DurableCandidate(b),sourceParityReviewSha256:sha("parity"),reconstructionReviewSha256:sha("reconstruction"),fieldReviewSha256:sha("fields"),associationReviewSha256:s.associationReviewSha256,continuousTargetReviewSha256:sha("target"),approvedForDurableStorage:true,sourceMappingPersisted:false,minTargetMinutes:-60,maxTargetMinutes:1440};
  const anchor:P6PostPreservationAnchor={manifestSha256:sha("manifest"),rightsSha256:sha("rights"),queryDigestSha256:sha("query"),snapshotId:"42",runDayIndex:1,airportIcao:"WSSS",frameSha256:sha("frame"),flightInstanceId:e.flightInstanceId,horizon:e.horizon,selectedNativeTUtc:e.selectedNativeTUtc,preIssuedAtUtc:e.preIssuedAtUtc,originalSourceAvailableAtUtc:e.originalSourceAvailableAtUtc,sourceExpiresAtUtc:"2026-11-22T20:00:00.000Z",sourceResponseSha256:e.frozenSourceOriginalSha256,ambiguousIdentity:false};
  const committed={packet:{manifestSha256:anchor.manifestSha256,reviewedSourceRightsSha256:anchor.rightsSha256,runDayIndex:1,airportIcao:"WSSS",reviewedFrameSha256:anchor.frameSha256},populationQueryId:randomUUID(),responseSha256:sha("synthetic post"),normalizedMembers:1,reservationSha256:sha("reservation")} as P6PostCommittedScope;
  const {privateKey,publicKey}=generateKeyPairSync("ed25519"),policySha256=sha("protected policy");
  const env={P6_PHASE7_POST_PRESERVATION_POLICY_SHA256:policySha256,P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:createHash("sha256").update(publicKey.export({format:"der",type:"spki"})).digest("hex"),P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(publicKey.export({format:"pem",type:"spki"})).toString("base64")};
  const payload={schema:"v39.phase7.exact-post-group-settlement.v1",policySha256,manifestSha256:anchor.manifestSha256,rightsSha256:anchor.rightsSha256,anchorSha256:hashPhase7DurableCandidate(anchor),committedPostSha256:hashPhase7DurableCandidate(committed),fragmentsSha256:phase7PostFragmentsDigest([fragment]),reviewedAtUtc:now,validUntilUtc:"2026-11-22T09:00:00.000Z",releasedAtUtc:now,scope:s,assemblyIds:ids,approval};
  const wireFor=(p:unknown)=>{const raw=Buffer.from(JSON.stringify(p));return {payloadBase64:raw.toString("base64"),signatureBase64:sign(null,raw,privateKey).toString("base64")}};
  const args={env,wire:wireFor(payload),committed,anchor,fragments:[fragment],contract,profile,observedDbClockUtc:"2026-11-22T08:01:00.000Z"};
  expect(verifyPhase7SignedPostSettlement(args).bundle).toEqual(b);
  expect(()=>verifyPhase7SignedPostSettlement({...args,committed:{...committed,responseSha256:sha("wrong")}})).toThrow("EXACT_SCOPE");
  expect(()=>verifyPhase7SignedPostSettlement({...args,anchor:{...anchor,ambiguousIdentity:true}})).toThrow("EXACT_SCOPE");
  expect(()=>verifyPhase7SignedPostSettlement({...args,observedDbClockUtc:payload.validUntilUtc})).toThrow("LIVE_SETTLEMENT_WINDOW");
  expect(()=>verifyPhase7SignedPostSettlement({...args,wire:wireFor({...payload,approval:{...approval,bundleSha256:sha("wrong")}})})).toThrow("exact-reviewed-bundle-bytes");
  expect(()=>verifyPhase7SignedPostSettlement({...args,wire:{...args.wire,signatureBase64:Buffer.alloc(64).toString("base64")}})).toThrow("SIGNATURE");
 });
});

describe("T214 S012 future-only independent T6 PRE-derived draft (no POST or DB)",()=>{
 const approved=sha("synthetic distinct prospective standalone protocol"),sourceSha=sha("original source"),nativeSha=sha("native T external review");
 const choice=()=>({horizon:"T-6h" as const,expectedSourceResponseSha256:sourceSha,
  independentlyReviewedNativeTEvidenceSha256:nativeSha,reviewedStandaloneLaterNoT24:{
   schema:"v39.phase5.standalone-later-asof-no-t24.v1" as const,reviewedProtocolSha256:approved,
   reviewedOriginalResponseSha256:sourceSha,reviewedNativeTSemanticsSha256:nativeSha,
   missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED" as const,
   independentLaterAsOfAndMissingnessReviewAttested:true as const}});
 const args=()=>({review:choice(),independentlyApprovedProtocolSha256:approved,expectedProfileSha256:hashPhase7DurableCandidate(profile)});
 it("preserves original T6 features and opaque identifiers without inventing T24, outcome or settlement",()=>{
  const f=pre("T-6h"),prior=JSON.stringify(f),draft=prepareP7StandaloneT6ConditionalPreDraft(contract,f,args()),r=draft.packet.rows[0];
  expect(draft.packet.packetId).toBe(f.groupId);expect(draft.packet.rows).toHaveLength(1);
  expect(r.horizon).toBe("T-6h");expect(r.releaseRowId).toBe(f.packet.rows[0].releaseRowId);
  expect(r.featureBuckets).toEqual(f.packet.rows[0].featureBuckets);expect(r.missingness).toEqual(f.packet.rows[0].missingness);
  expect(r.split).toBe(f.packet.rows[0].split);expect(r.cohortBucket).toBe(f.packet.rows[0].cohortBucket);
  expect(r.censoring).toBe("censored");expect(r.qualityFlags&P7_NO_VERIFIED_LABEL).toBe(P7_NO_VERIFIED_LABEL);
  expect(r.labelBuckets).toEqual({delay_bin:null});
  expect(draft.standalone).toMatchObject({primaryHorizon:"T-6h",missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",approvedForUse:false});
  expect(draft.conditional).toMatchObject({value:null,postReceiptAuthenticatedHere:false,physicalGateOutCertified:false});
  expect(draft).toMatchObject({databaseWrites:0,providerCalls:0,approvedForDurableStorage:false,settlementAuthorized:false,sourceMappingPersisted:false});
  expect(JSON.stringify(draft)).not.toContain(sourceSha);expect(JSON.stringify(f)).toBe(prior);
  expect(()=>validateP7ConditionalScheduleBundle(contract,draft as any)).toThrow("BUNDLE_SHAPE");
 });
 it("keeps the draft hash and non-admission metadata immutable after creation",()=>{
  const draft=prepareP7StandaloneT6ConditionalPreDraft(contract,pre("T-6h"),args()),r=draft.packet.rows[0];
  const originalHash=hashPhase7DerivedReleasePacket(draft.packet);
  expect([draft,draft.packet,draft.packet.rows,r,r.featureBuckets,r.labelBuckets,r.missingness,
   draft.standalone,draft.conditional].every(x=>Object.isFrozen(x))).toBe(true);
  expect(Reflect.set(r.featureBuckets,"context_bin",999)).toBe(false);
  expect(Reflect.set(draft.standalone,"approvedForUse",true)).toBe(false);
  expect(Reflect.set(draft.conditional,"value",1)).toBe(false);
  expect(hashPhase7DerivedReleasePacket(draft.packet)).toBe(originalHash);
  expect(draft).toMatchObject({approvedForDurableStorage:false,settlementAuthorized:false,databaseWrites:0,providerCalls:0});
 });
 it("is deterministic for the same genuine fragment and cannot be mistaken for witnessed version",()=>{
  const f=pre("T-6h"),a=prepareP7StandaloneT6ConditionalPreDraft(contract,f,args());
  expect(prepareP7StandaloneT6ConditionalPreDraft(contract,f,args())).toEqual(a);
  expect(a.standalone.packetSha256).toBe(hashPhase7DerivedReleasePacket(a.packet));
 });
 it("rejects all missing, aliased, mismatched or retroactive standalone review",()=>{
  const f=pre("T-6h"),s=args();
  for(const changed of [
   {...s,independentlyApprovedProtocolSha256:sha("different prospective protocol")},
   {...s,review:{...s.review,horizon:"T-90m" as const}},
   {...s,review:{...s.review,reviewedT24WitnessReceipt:{receiptSha256:sha("witness")}}},
   {...s,review:{...s.review,reviewedStandaloneLaterNoT24:undefined}},
   {...s,review:{...s.review,reviewedStandaloneLaterNoT24:{...s.review.reviewedStandaloneLaterNoT24,reviewedOriginalResponseSha256:sha("other")}}},
   {...s,review:{...s.review,reviewedStandaloneLaterNoT24:{...s.review.reviewedStandaloneLaterNoT24,independentLaterAsOfAndMissingnessReviewAttested:false as const}}}
  ])expect(()=>prepareP7StandaloneT6ConditionalPreDraft(contract,f,changed as any)).toThrow();
 });
 it("rejects altered durability, foreign cohort, nonexistent group, physical label or T24 instead of backfilling",()=>{
  const f=pre("T-6h"),r=f.packet.rows[0],args0=args();
  const alter=(patch:Partial<typeof f>)=>({...f,...patch});
  for(const v of [
   alter({groupId:"not-a-uuid"}),alter({contractSha256:sha("different contract")}),
   alter({profileSha256:sha("different profile")}),alter({packetSha256:sha("different packet")}),
   alter({packet:{...f.packet,rows:[{...r,horizon:"T-24h" as const}]}}),
   alter({packet:{...f.packet,rows:[{...r,censoring:"observed" as const}]}}),
   alter({packet:{...f.packet,rows:[{...r,labelBuckets:{delay_bin:1}}]}}),
   alter({packet:{...f.packet,rows:[{...r,qualityFlags:P7_NO_VERIFIED_LABEL}]}}),
   alter({packet:{...f.packet,rows:[r,r]}})
  ])expect(()=>prepareP7StandaloneT6ConditionalPreDraft(contract,v,args0)).toThrow();
 });
});

describe("S012 signed standalone T6 outcome bundle preparation (in memory only)",()=>{
 const H=(x:string)=>sha(x),stamp=(hhmm:string)=>`2026-11-22T${hhmm}:00.000Z`;
 function signedOutcome(fragment:Phase7StoredPreFragment){
  const a=generateKeyPairSync("ed25519"),b=generateKeyPairSync("ed25519"),c=generateKeyPairSync("ed25519"),fp=(k:typeof a.publicKey)=>createHash("sha256").update(k.export({type:"spki",format:"der"})).digest("hex");
  const policy:P6StandaloneT6SchedulePolicy={schema:"v39.phase6.standalone-t6-conditional-schedule-policy.v1",reviewedCodeSha:"0123456789abcdef0123456789abcdef01234567",
   pairPolicy:{schema:"v39.phase5.conditional-schedule-pair-policy.v1",manifestSha256:H("manifest"),protocolSha256:H("protocol"),rightsSha256:H("rights"),effectiveUtc:stamp("04:00"),expiresUtc:"2026-11-23T00:00:00.000Z",
    preSignerSpkiSha256:fp(a.publicKey),postSignerSpkiSha256:fp(b.publicKey),endpoint:"PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN",approvedSeparateTier:true},
   standaloneNoT24ProtocolSha256:H("standalone protocol"),contractSha256:hashPhase7DurableCandidate(contract),profileSha256:hashPhase7DurableCandidate(profile),sourceFreezeReviewPolicySha256:H("freeze policy"),missingT24ReviewPolicySha256:H("missing T24 policy"),
   independentReviewerSpkiSha256:fp(c.publicKey),researchExpiryUtc:contract.researchExpiryUtc,firstRunDayIndex:1,lastRunDayIndex:4,
   independentSourceFreezeReviewRequired:true,independentT24MissingnessReviewRequired:true,physicalGateOutApproved:false,sourceMappingPersisted:false};
  const policyBytes=Buffer.from(JSON.stringify(policy)),policySha256=H(policyBytes),trust={policyBytes,expectedPolicySha256:policySha256,
   prePublicKeyPem:a.publicKey.export({type:"spki",format:"pem"}).toString(),postPublicKeyPem:b.publicKey.export({type:"spki",format:"pem"}).toString(),
   independentReviewerPublicKeyPem:c.publicKey.export({type:"spki",format:"pem"}).toString()};
  const originalPacketSha=hashPhase7DerivedReleasePacket(fragment.packet),serviceKey=`leg:g5a:${H("service")}`;
  const common={schema:"v39.phase5.conditional-schedule-receipt.v1" as const,manifestSha256:policy.pairPolicy.manifestSha256,protocolSha256:policy.pairPolicy.protocolSha256,
   rightsSha256:policy.pairPolicy.rightsSha256,runDayIndex:2,serviceKey,operatorFlightNumber:"SQ78",originIcao:"WSSS",destinationIcao:"YSSY",
   sourceBodySha256:H("pre body"),sourceAvailableUtc:stamp("05:00"),sourceExpiresUtc:stamp("23:00"),sourcePlannedUtc:stamp("04:50"),reviewedAtUtc:stamp("05:40"),
   scheduledDepartureUtc:stamp("12:00"),firstScheduledDepartureUtc:stamp("12:00"),horizon:"T-6h" as const,positiveOperatorUnique:true as const,nativeOperatingLegCertified:false as const};
  const pre:P6StandaloneT6PreReceipt={schema:"v39.phase6.standalone-t6-conditional-pre-review.v1",policySha256,t6OriginalPacketSha256:originalPacketSha,stage14TaskPacketSha256:H("Stage14 source task packet"),
   sourceFreezeReviewPolicySha256:policy.sourceFreezeReviewPolicySha256,sourceFreezeReviewSha256:H("freeze evidence"),missingT24ReviewPolicySha256:policy.missingT24ReviewPolicySha256,
   missingT24ReviewSha256:H("missing T24 evidence"),missingT24ReviewAsOfUtc:stamp("05:30"),observation:{...common,lane:"PRE",sourceQueryId:"c23e4567-e89b-42d3-a456-426614174013",
    sourceResponseSha256:H("pre response"),preIssueReceiptSha256:null,preIssuedUtc:null,postReservationSha256:null}};
  const freeze:P6StandaloneT6IndependentReview={schema:"v39.phase6.standalone-t6-independent-review.v1",policySha256,kind:"SOURCE_FREEZE",reviewPolicySha256:pre.sourceFreezeReviewPolicySha256,
   artifactSha256:pre.sourceFreezeReviewSha256,t6OriginalPacketSha256:originalPacketSha,stage14TaskPacketSha256:pre.stage14TaskPacketSha256,manifestSha256:pre.observation.manifestSha256,runDayIndex:2,
   sourceQueryIdSha256:H(pre.observation.sourceQueryId),reviewedAtUtc:stamp("05:20")};
  const missing:P6StandaloneT6IndependentReview={schema:"v39.phase6.standalone-t6-independent-review.v1",policySha256,kind:"T24_MISSINGNESS",reviewPolicySha256:pre.missingT24ReviewPolicySha256,
   artifactSha256:pre.missingT24ReviewSha256,t6OriginalPacketSha256:originalPacketSha,stage14TaskPacketSha256:pre.stage14TaskPacketSha256,manifestSha256:pre.observation.manifestSha256,runDayIndex:2,
   sourceQueryIdSha256:H(pre.observation.sourceQueryId),reviewedAtUtc:stamp("05:30")};
  const independentReviews={sourceFreezeWire:signP6StandaloneT6SourceFreezeReview(trust,freeze,c.privateKey,stamp("05:20")),
   missingT24Wire:signP6StandaloneT6MissingT24Review(trust,missing,c.privateKey,stamp("05:30"))};
  const preWire=signP6StandaloneT6PreReceipt(trust,pre,a.privateKey,stamp("05:40")),commit={receiptSha256:H("T6 PRE commit"),issuedAtUtc:stamp("05:45")},committedPostScopeSha256=H("committed T6 POST scope");
  const preAnchor:P6PostPreservationAnchor={manifestSha256:policy.pairPolicy.manifestSha256,rightsSha256:policy.pairPolicy.rightsSha256,queryDigestSha256:H("query"),snapshotId:"42",runDayIndex:2,
   airportIcao:"WSSS",frameSha256:H("frame"),flightInstanceId:serviceKey,horizon:"T-6h",selectedNativeTUtc:stamp("12:00"),preIssuedAtUtc:commit.issuedAtUtc,
   originalSourceAvailableAtUtc:pre.observation.sourceAvailableUtc,sourceExpiresAtUtc:pre.observation.sourceExpiresUtc,sourceResponseSha256:pre.observation.sourceResponseSha256,ambiguousIdentity:false};
  const post:P6StandaloneT6PostReceipt={schema:"v39.phase6.standalone-t6-conditional-post-review.v1",policySha256,preReviewSha256:standaloneT6ReceiptSha256(preWire),
   t6OriginalPacketSha256:originalPacketSha,stage14TaskPacketSha256:pre.stage14TaskPacketSha256,sourceFreezeReviewPolicySha256:pre.sourceFreezeReviewPolicySha256,sourceFreezeReviewSha256:pre.sourceFreezeReviewSha256,
   missingT24ReviewPolicySha256:pre.missingT24ReviewPolicySha256,missingT24ReviewSha256:pre.missingT24ReviewSha256,committedPostScopeSha256,preAnchorSha256:hashPhase7DurableCandidate(preAnchor),
   fragmentsSha256:hashPhase7DurableCandidate([fragment]),observation:{...common,lane:"POST",sourceQueryId:"c23e4567-e89b-42d3-a456-426614174014",
    sourceResponseSha256:H("post response"),sourceBodySha256:H("post body"),sourceAvailableUtc:stamp("13:55"),sourceExpiresUtc:"2026-11-23T12:00:00.000Z",sourcePlannedUtc:stamp("13:50"),
    reviewedAtUtc:stamp("14:00"),scheduledDepartureUtc:stamp("12:25"),preIssueReceiptSha256:commit.receiptSha256,preIssuedUtc:commit.issuedAtUtc,postReservationSha256:H("reservation")}};
  const postWire=signP6StandaloneT6PostReceipt(trust,preWire,post,commit,committedPostScopeSha256,independentReviews,b.privateKey,stamp("14:00"));
  const result=verifyP6StandaloneT6ConditionalPair(trust,{preWire,postWire,commit,committedPostScopeSha256,independentReviews},"2026-11-22T14:01:00.000Z");
  return {trust,result,preAnchor,fragment,fragments:[fragment] as const,post,serviceKey,contract};
 }
 it("binds signed T6 outcome and actual PRE fragment into a censored non-physical envelope",()=>{
  const fragment=pre("T-6h"),f=signedOutcome(fragment),candidate=prepareP7StandaloneT6ConditionalBundle(f);
  expect(validateP7StandaloneT6ConditionalBundle(contract,candidate.bundle)).toMatchObject({packetId:groupId,rowCount:1,bundleSha256:candidate.bundleSha256});
  expect(candidate).toMatchObject({status:"P7_STANDALONE_T6_SIGNED_CONDITIONAL_BUNDLE_PREPARED_NOT_STORED",providerCalls:0,databaseWrites:0,
   sourceMappingPersisted:false,trainingPublicationAuthorized:false,physicalGateOutCertified:false});
  expect(candidate.bundle.packet.rows).toHaveLength(1);expect(candidate.bundle.packet.rows[0]).toMatchObject({horizon:"T-6h",censoring:"censored",qualityFlags:P7_NO_VERIFIED_LABEL});
  expect(candidate.bundle.paired.schema).toBe("v39.phase7.standalone-t6-receipt-pair-association.v1");
  expect(candidate.bundle.conditional.rows).toEqual([{releaseRowId:fragment.packet.rows[0].releaseRowId,value:1,censoring:"observed"}]);
  expect(JSON.stringify(candidate)).not.toContain(f.serviceKey);expect(JSON.stringify(candidate)).not.toContain("sourceQueryId");
  expect(Object.isFrozen(candidate.bundle.packet.rows[0].featureBuckets)).toBe(true);
 });
 it("rejects altered original PRE, anchor, fragment custody, policy or conditional bytes",()=>{
  const f=signedOutcome(pre("T-6h")),base=prepareP7StandaloneT6ConditionalBundle(f);
  expect(()=>prepareP7StandaloneT6ConditionalBundle({...f,fragment:{...f.fragment,profileSha256:sha("wrong profile")}})).toThrow(/POLICY_BINDING/);
  expect(()=>prepareP7StandaloneT6ConditionalBundle({...f,preAnchor:{...f.preAnchor,ambiguousIdentity:true}})).toThrow(/SIGNED_CUSTODY_DIGESTS/);
  expect(()=>prepareP7StandaloneT6ConditionalBundle({...f,fragments:[{...f.fragment,packetSha256:sha("wrong packet")}]})).toThrow(/SIGNED_CUSTODY_DIGESTS/);
  expect(()=>prepareP7StandaloneT6ConditionalBundle({...f,trust:{...f.trust,expectedPolicySha256:sha("wrong policy")}})).toThrow(/PINNED_POLICY/);
  expect(()=>validateP7StandaloneT6ConditionalBundle(contract,{...base.bundle,conditional:{...base.bundle.conditional,physicalGateOutCertified:true}} as any)).toThrow(/STANDALONE_CONDITIONAL_BINDING/);
  expect(()=>validateP7StandaloneT6ConditionalBundle(contract,{...base.bundle,conditional:{...base.bundle.conditional,rows:[{...base.bundle.conditional.rows[0],value:2}]}} as any)).toThrow(/STANDALONE_CONDITIONAL_BINDING/);
 });
});
